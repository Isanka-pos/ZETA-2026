// plugins/song.js

const { cmd } = require("../command");
const axios = require('axios');
const https = require('https');
const http = require('http');
const config = require('../config');
const { mp3ToVoiceNote, generateWaveform, estimateDuration } = require('../lib/voice');

const API_KEY = 'wxa_f_1aee13e60b';
const SEARCH_API = 'https://apix.wolvarex.com/api/music/ytmp3-search';
const DL_API = 'https://apix.wolvarex.com/api/music/ytmp3-download';
const MAX_WA_BYTES = 60 * 1024 * 1024;

// ============================================
// ===== ACTIVE SESSIONS =====
// ============================================
const activeSongs = new Map();

function setSession(jid, data) {
    activeSongs.set(jid, { ...data, expiresAt: Date.now() + 45000 });
}
function getSession(jid) {
    const s = activeSongs.get(jid);
    if (!s) return null;
    if (Date.now() > s.expiresAt) {
        activeSongs.delete(jid);
        return null;
    }
    return s;
}
function clearSession(jid) { activeSongs.delete(jid); }

// ============================================
// ===== HELPERS =====
// ============================================
function sanitizeFileName(name) {
    return (name || 'song')
        .replace(/[\/\\:*?"<>|]/g, '')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .trim().substring(0, 50) || 'song';
}

function downloadBuffer(url, redirects = 0) {
    return new Promise((resolve, reject) => {
        if (redirects > 6) return reject(new Error('Too many redirects'));
        const lib = url.startsWith('https') ? https : http;
        const req = lib.get(url, {
            timeout: 180000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                Accept: 'audio/mpeg,audio/*,*/*',
                'Accept-Encoding': 'identity',
                Referer: 'https://www.youtube.com/',
            },
        }, (res) => {
            if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
                res.resume();
                return downloadBuffer(res.headers.location, redirects + 1).then(resolve, reject);
            }
            const chunks = [];
            let total = 0;
            res.on('data', (c) => {
                chunks.push(c);
                total += c.length;
                if (total > MAX_WA_BYTES + 8 * 1024 * 1024) {
                    req.destroy();
                    reject(new Error('File too large'));
                }
            });
            res.on('end', () => resolve({
                status: res.statusCode || 0,
                contentType: String(res.headers['content-type'] || ''),
                buffer: Buffer.concat(chunks),
            }));
            res.on('error', reject);
        });
        req.on('timeout', () => { req.destroy(); reject(new Error('Download timeout')); });
        req.on('error', reject);
    });
}

async function searchTracks(query) {
    const res = await axios.get(SEARCH_API, {
        params: { q: query, provider: 'ytmp3', key: API_KEY },
        timeout: 45000,
        validateStatus: () => true,
    });
    if (res.status !== 200 || !res.data) throw new Error(`Search HTTP ${res.status}`);
    if (res.data.success === false) throw new Error(res.data.message || 'Search failed');
    return Array.isArray(res.data.tracks) ? res.data.tracks : [];
}

async function getDownloadUrl(id, youtubeURL) {
    const res = await axios.get(DL_API, {
        params: { id, url: youtubeURL, provider: 'ytmp3', key: API_KEY },
        timeout: 60000,
        validateStatus: () => true,
    });
    if (res.status !== 200 || !res.data) throw new Error(`DL HTTP ${res.status}`);
    if (res.data.success === false) throw new Error(res.data.message || 'DL failed');
    const direct = res.data.directURL || res.data.downloadURL || res.data.proxyURL;
    if (!direct) throw new Error('No download URL in response');
    return { url: direct, title: res.data.title || null };
}

// ============================================
// ===== DOWNLOAD + SEND (Voice + Image) =====
// ============================================
async function downloadAndSend({ conn, mek, from, item, prefix }) {
    const loading = await conn.sendMessage(from,
        { text: '📥 *Song prepare වෙමින්...*' }, { quoted: mek });

    try {
        await conn.sendMessage(from,
            { text: '🔗 *Download link ලබාගනිමින්...*', edit: loading.key }).catch(() => {});

        const dl = await getDownloadUrl(item.id, item.youtubeURL);

        await conn.sendMessage(from,
            { text: '⬇️ *MP3 download කරමින්...*', edit: loading.key }).catch(() => {});

        const { status, buffer } = await downloadBuffer(dl.url);

        if (status !== 200 || buffer.length < 5000) {
            throw new Error(`Download fail HTTP ${status} size ${buffer.length}`);
        }

        const isMP3 =
            (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) ||
            (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);

        if (!isMP3) throw new Error('Downloaded file is not a valid MP3');

        const title = dl.title || item.title || 'Song';
        const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);

        if (buffer.length > MAX_WA_BYTES) {
            return conn.sendMessage(from, {
                text: `❌ File ලොකුයි (*${sizeMB} MB*). WhatsApp limit 60MB.`,
                edit: loading.key,
            });
        }

        // ===== 1. IMAGE + CAPTION (Screenshot එකේ වගේ) =====
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        const thumb = item.thumbnail;
        const caption =
            `🌸 *Now Playing* 🌸\n\n` +
            `🎧 *Title* : ${String(title).slice(0, 60)}\n\n` +
            `⏱️ *Duration* : ${item.duration || 'N/A'}\n` +
            `👁️ *Views* : ${item.views || 'N/A'}\n` +
            `👤 *Channel* : ${String(item.artist || 'Unknown').slice(0, 40)}\n` +
            `🕒 *Uploaded* : ${item.uploaded || 'N/A'}\n\n` +
            `🔗 ${item.youtubeURL || ''}\n\n` +
            `✨ *Enjoy your music* 🎧\n` +
            `╰☆彡 *LØVƐŁƴ VIBE* 🌸 彡☆`;

        if (thumb && /^https?:\/\//i.test(thumb)) {
            try {
                await conn.sendMessage(from, {
                    image: { url: thumb },
                    caption,
                }, { quoted: mek });
            } catch (_) {
                await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});
            }
        } else {
            await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});
        }

        // ===== 2. VOICE NOTE (PTT) =====
        await conn.sendMessage(from,
            { text: '🎙️ *Voice note එක හදමින්...*', edit: loading.key }).catch(() => {});

        let voiceBuffer;
        try {
            voiceBuffer = await mp3ToVoiceNote(buffer);
        } catch (convErr) {
            console.error('[SONG] Voice conversion fail:', convErr.message);
            // Fallback: normal audio විදිහට යවනවා
            return conn.sendMessage(from, {
                text: `⚠️ Voice note conversion fail.\nNormal audio විදිහට යවනවා...`,
            }).then(() => conn.sendMessage(from, {
                audio: buffer,
                mimetype: 'audio/mpeg',
                fileName: `${sanitizeFileName(title)}.mp3`,
                ptt: false,
            }, { quoted: mek })).catch(() => {});
        }

        const duration = item.duration_seconds || estimateDuration(buffer);
        const waveform = generateWaveform(64, title.length);

        // ==========================================================
        // ===== SEND AS PTT VOICE NOTE (screenshot වගේ) =====
        // ==========================================================
        await conn.sendMessage(from, {
            audio: voiceBuffer,
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true,
            waveform: waveform,
            seconds: duration,
        }, { quoted: mek });

        console.log('[SONG] ✅ Voice note sent');

    } catch (err) {
        console.error('Song Download Error:', err.message);
        await conn.sendMessage(from, {
            text: `❌ Song download fail.\n\n\`${err.message}\``,
            edit: loading.key,
        }).catch(() => {});
    }
}

// ============================================
// ===== MAIN CMD: .song <query> =====
// ============================================
cmd({
    pattern: "song",
    desc: "Search & download song (voice note)",
    category: "download",
    react: "🎵",
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const prefix = config.PREFIX || ".";
    const args = q ? q.trim().split(/\s+/) : [];

    if (!args.length) {
        return reply(
            `⚡ *සින්දුවේ නම දාන්න*\n\n` +
            `💡 \`${prefix}song dannawada mawa\`\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }

    const query = args.join(' ').trim();
    const loading = await conn.sendMessage(from,
        { text: '🔍 *Song හොයමින්...*' }, { quoted: mek });

    try {
        const tracks = await searchTracks(query);

        const cleaned = tracks
            .filter((t) => t && t.id && t.youtubeURL)
            .slice(0, 10)
            .map((t, i) => ({
                index: i + 1,
                id: t.id,
                title: t.title || 'Untitled',
                artist: t.artist || 'Unknown',
                duration: t.duration || 'N/A',
                thumbnail: t.thumbnail || null,
                youtubeURL: t.youtubeURL,
                views: t.views || null,
                uploaded: t.uploaded || null,
            }));

        if (!cleaned.length) {
            return conn.sendMessage(from, {
                text: '❌ Results හමු නොවීය.',
                edit: loading.key,
            });
        }

        // ===== List text =====
        let list = `╭──〔 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑼𝑺𝑰𝑪* 〕──╮\n│\n│  🔎 *${query.slice(0, 40)}*\n│\n`;
        cleaned.forEach((item) => {
            list +=
                `│  *${item.index}.* ${String(item.title).slice(0, 40)}\n` +
                `│      👤 ${String(item.artist).slice(0, 28)}\n` +
                `│      ⏱ ${item.duration}\n│\n`;
        });
        list += `│  👇 *Number එකක් reply කරන්න (1-${cleaned.length})*\n│  ⏳ 45 sec\n╰──────────────────╯`;

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        const searchButtons = cleaned.map((item) => ({
            buttonId: `${prefix}song_pick ${item.index}`,
            buttonText: { displayText: `${item.index}. ${item.title.slice(0, 18)}` },
            type: 1
        }));
        searchButtons.push({
            buttonId: `${prefix}song_cancel`,
            buttonText: { displayText: '❌ 𝐂𝐀𝐍𝐂𝐄𝐋' },
            type: 1
        });

        let sentMsg;
        try {
            if (cleaned[0].thumbnail && /^https?:\/\//i.test(cleaned[0].thumbnail)) {
                sentMsg = await conn.sendMessage(from, {
                    image: { url: cleaned[0].thumbnail },
                    caption: list,
                    footer: "© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍",
                    buttons: searchButtons,
                    headerType: 4
                }, { quoted: mek });
            } else {
                sentMsg = await conn.sendMessage(from, {
                    text: list,
                    footer: "© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍",
                    buttons: searchButtons,
                    headerType: 1
                }, { quoted: mek });
            }
        } catch (btnErr) {
            console.log('[SONG] buttons failed →', btnErr.message);
            sentMsg = await conn.sendMessage(from, { text: list }, { quoted: mek });
        }

        setSession(sender, {
            results: cleaned,
            query,
            sentMsgId: sentMsg?.key?.id,
            from,
            mek,
            prefix,
        });

    } catch (err) {
        console.error('Song Search Error:', err.message);
        await conn.sendMessage(from, {
            text: `❌ \`${err.message}\``,
            edit: loading.key,
        }).catch(() => {});
    }
});

// ============================================
// ===== PICK HANDLERS =====
// ============================================
cmd({
    pattern: "song_pick",
    dontAddCommandList: true,
    category: "",
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const num = parseInt((q || '').trim(), 10);
    await handlePick(conn, mek, from, sender, num, reply);
});

cmd({
    pattern: "song_cancel",
    dontAddCommandList: true,
    category: "",
    filename: __filename
},
async (conn, mek, m, { from, reply, sender }) => {
    clearSession(sender);
    return reply('❌ *Search cancelled.*');
});

async function handlePick(conn, mek, from, sender, num, reply) {
    const session = getSession(sender);
    if (!session) {
        return reply('⏳ *Session expire වුණා.* ආයෙ `.song` යවන්න.');
    }
    if (!num || num < 1 || num > session.results.length) {
        return reply(`❌ 1 සහ ${session.results.length} අතර number එකක් දෙන්න.`);
    }
    clearSession(sender);
    const item = session.results[num - 1];
    return downloadAndSend({ conn, mek, from, item, prefix: session.prefix });
}

// ===== Number-only fallback (1-10) =====
for (const n of [1,2,3,4,5,6,7,8,9,10]) {
    cmd({
        pattern: String(n),
        dontAddCommandList: true,
        category: "download",
        filename: __filename
    },
    async (conn, mek, m, { from, reply, sender }) => {
        const session = getSession(sender);
        if (!session) return;
        return handlePick(conn, mek, from, sender, n, reply);
    });
    }
