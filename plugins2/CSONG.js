// plugins2/CSONG.js  —  ZETA MINI  •  .csong  (Channel Song)
//
//   .csong <channel jid | channel link> <song name | youtube link>
//
// Flow: search (Wolvarex API) → audio link → stream to disk →
//       TTS intro + song → ogg/opus voice-note → post to WhatsApp channel.
//
// API  : apix.wolvarex.com  (lib/wolvarex-music.js — key: env WOLVAREX_MUSIC_KEY)

const { cmd } = require('../command');
const config = require('../config');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const wolf = require('../lib/wolvarex-music');

// ═══════════════════════════ CONFIG ═══════════════════════════
const MAX_SECONDS = 15 * 60;          // longer songs are refused (RAM / CPU safety)
const MAX_AUDIO_BYTES = 45 * 1024 * 1024;
const INTRO_TEXT = 'Powered by ZETA MD WhatsApp Bot';
const DEFAULT_THUMBNAIL = 'https://files.catbox.moe/rtv1a4.jpg';
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36';

const DEFAULT_TEMPLATE =
`╭─❀───────────❀─╮
   🍃 𝑵𝒐𝒘 𝑷𝒍𝒂𝒚𝒊𝒏𝒈 🍃
╰─❀───────────❀─╯

 🌸 𝑻𝒊𝒕𝒍𝒆    : {title}
 🫧 𝑫𝒖𝒓𝒂𝒕𝒊𝒐𝒏 : {duration}
 🦋 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 : {author}
 🛰️ 𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝑩𝒚 : 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊

 🔗 {videoUrl}

┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
   🕊️ 𝑬𝒏𝒋𝒐𝒚 𝒚𝒐𝒖𝒓 𝒎𝒖𝒔𝒊𝒄
┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈`;

// ═══════════════════════════ HELPERS ═══════════════════════════
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// ASCII → bold-italic math letters (keeps the bot's usual look)
function fancy(text) {
    return String(text).replace(/[A-Za-z]/g, (c) => {
        const code = c.charCodeAt(0);
        return String.fromCodePoint(code <= 90 ? 0x1D468 + (code - 65) : 0x1D482 + (code - 97));
    });
}

const YT_RE = /(?:youtube\.com|youtu\.be|music\.youtube\.com)/i;
function extractVideoId(u) {
    const m = String(u || '').match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
    return m ? m[1] : null;
}
function normYtUrl(u) {
    const id = extractVideoId(u);
    return id ? `https://www.youtube.com/watch?v=${id}` : String(u || '').trim();
}

// "3:18" | "1:02:03" | 198 | "198"  →  seconds (0 = unknown)
function parseDuration(d) {
    if (d == null || d === '') return 0;
    if (typeof d === 'number') return d > 0 ? Math.round(d) : 0;
    const s = String(d).trim();
    if (/^\d+$/.test(s)) return Number(s);
    if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').reduce((a, b) => a * 60 + Number(b), 0);
    return 0;
}
function fmtDuration(sec) {
    if (!sec) return 'N/A';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = h ? String(m).padStart(2, '0') : String(m);
    return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`;
}

// function replacers → "$&", "$1" etc. inside a title can no longer corrupt the caption
function fillTemplate(tpl, v) {
    const map = {
        title: v.title, duration: v.duration, views: v.views || 'N/A',
        author: v.author, channel: v.author, ago: v.ago || 'N/A', videoUrl: v.videoUrl
    };
    return String(tpl).replace(/\{(title|duration|views|author|channel|ago|videoUrl)\}/g, (_, k) => String(map[k] ?? ''));
}

// per-bot-number settings (.csong caption set from mypanel → CSONG_MSG)
async function getUserSettings(botNumber2) {
    try {
        const jid = String(botNumber2 || '').split('@')[0].split(':')[0] + '@s.whatsapp.net';
        const cached = global.settingsCache && global.settingsCache.get(jid);
        if (cached) return cached;
        const Model = mongoose.models.UserSettings;
        if (!Model) return {};
        return (await Model.findOne({ jid }).lean()) || {};
    } catch (_) { return {}; }
}

// ═══════════════════════════ API LAYER ═══════════════════════════
class ApiError extends Error {
    constructor(msg, extra = {}) { super(msg); Object.assign(this, extra); }
}

function normItem(t) {
    const x = wolf.normTrack(t);
    if (!x) return null;
    return { id: x.id, url: x.url, title: clip(x.title, 120), seconds: x.seconds, author: clip(x.artist, 60), thumbnail: x.thumbnail };
}

async function searchTracks(q) {
    return (await wolf.search(q, 15)).map(normItem).filter(Boolean);
}

// no separate info endpoint needed — the search result already has title/artist/duration
async function getInfo() { return {}; }

// every audio link the API returned (proxy first, real file as fallback)
async function resolveAudioLinks(url) {
    try {
        const d = await wolf.getDownload(wolf.extractVideoId(url));
        return d.links;
    } catch (e) {
        if (e.keyProblem) e.keyProblem = true;
        throw e;
    }
}
async function resolveAudioLink(url) { return (await resolveAudioLinks(url))[0]; }

// stream → disk (no big in-memory buffers; the bot runs with a 300MB heap)
async function downloadToFile(link, dest) {
    const res = await axios.get(link, {
        responseType: 'stream', timeout: 60000, maxRedirects: 6, validateStatus: () => true,
        headers: { 'User-Agent': UA, Accept: 'audio/*,*/*', Referer: 'https://www.youtube.com/' }
    });
    if (res.status !== 200) { res.data.destroy(); throw new Error(`Audio file HTTP ${res.status}`); }
    const ct = String(res.headers['content-type'] || '');
    if (/text\/html|application\/json/i.test(ct)) { res.data.destroy(); throw new Error('Download link did not return audio'); }
    if (Number(res.headers['content-length'] || 0) > MAX_AUDIO_BYTES) { res.data.destroy(); throw new Error('Audio file too large'); }

    await new Promise((resolve, reject) => {
        let size = 0;
        const ws = fs.createWriteStream(dest);
        const killer = setTimeout(() => res.data.destroy(new Error('Download timeout')), 150000);
        const done = (err) => { clearTimeout(killer); err ? reject(err) : resolve(); };
        res.data.on('data', (c) => { size += c.length; if (size > MAX_AUDIO_BYTES) res.data.destroy(new Error('Audio file too large')); });
        res.data.on('error', (e) => { ws.destroy(); done(e); });
        ws.on('error', done);
        ws.on('finish', () => done());
        res.data.pipe(ws);
    });
    if (!fs.existsSync(dest) || fs.statSync(dest).size < 20 * 1024) throw new Error('Downloaded audio is empty');
}

async function fetchBuffer(url, minBytes = 2048) {
    try {
        const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true });
        if (r.status === 200 && r.data && r.data.byteLength >= minBytes) return Buffer.from(r.data);
    } catch (_) {}
    return null;
}
async function getThumbnail(track) {
    const tries = [];
    if (track.id) tries.push(`https://i.ytimg.com/vi/${track.id}/maxresdefault.jpg`);
    if (track.thumbnail) tries.push(track.thumbnail);
    tries.push(DEFAULT_THUMBNAIL);
    for (const u of tries) { const b = await fetchBuffer(u); if (b) return b; }
    return null;
}

// ═══════════════════════════ FFMPEG ═══════════════════════════
function getFfmpeg() {
    const ffmpeg = require('fluent-ffmpeg');
    for (const mod of ['@ffmpeg-installer/ffmpeg', 'ffmpeg-static']) {
        try {
            const p = mod === 'ffmpeg-static' ? require(mod) : require(mod).path;
            if (p && fs.existsSync(p)) { ffmpeg.setFfmpegPath(p); break; }
        } catch (_) {}
    }
    return ffmpeg;
}

function buildVoiceNote({ introPath, songPath, outPath }) {
    const ffmpeg = getFfmpeg();
    return new Promise((resolve, reject) => {
        const c = ffmpeg();
        // aresample/aformat → intro (TTS) and song always share rate + layout, so concat never fails
        const norm = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
        if (introPath) {
            c.input(introPath).input(songPath).complexFilter([
                `[0:a]${norm},volume=2.0[a0]`,
                `[1:a]${norm}[a1]`,
                '[a0][a1]concat=n=2:v=0:a=1[out]'
            ], ['out']);
        } else {
            c.input(songPath).audioFilters(norm);
        }
        c.noVideo()
            .audioCodec('libopus').audioBitrate('64k').audioFrequency(48000)
            .outputOptions(['-map_metadata', '-1', '-vbr', 'on', '-application', 'audio'])
            .format('ogg')
            .on('end', () => { clearTimeout(timer); resolve(); })
            .on('error', (e) => { clearTimeout(timer); reject(e); })
            .save(outPath);
        const timer = setTimeout(() => { try { c.kill('SIGKILL'); } catch (_) {} reject(new Error('ffmpeg timeout')); }, 180000);
    });
}

// ═══════════════════════════ NEWSLETTER SENDER ═══════════════════════════
// Throws on failure (the old version returned null and still said "Sent!").
async function sendNewsletterMedia(sock, jid, media, type, caption = '', options = {}) {
    const { generateWAMessage, encodeNewsletterMessage, unixTimestampSeconds, generateMessageID } = await import('@whiskeysockets/baileys');

    let content;
    if (type === 'image') content = { image: media, caption };
    else if (type === 'audio') {
        content = { audio: media, ptt: !!options.ptt, mimetype: 'audio/ogg; codecs=opus' };
        if (options.ptt) {
            content.waveform = new Uint8Array(options.waveform && options.waveform.length
                ? options.waveform
                : [0, 0, 50, 100, 150, 200, 150, 100, 50, 0, 120, 180, 250, 180, 120, 0]);
        }
    } else throw new Error(`Unsupported newsletter media type: ${type}`);

    const fullMsg = await generateWAMessage(jid, content, {
        logger: sock.logger,
        userJid: sock.user.id,
        upload: async (readStream, opts) => sock.waUploadToServer(readStream, { ...opts, newsletter: true })
    });

    const msgId = generateMessageID();
    const encodedBytes = encodeNewsletterMessage(fullMsg.message);
    await sock.sendNode({
        tag: 'message',
        attrs: { to: jid, id: msgId, type: 'media' },
        content: [{ tag: 'plaintext', attrs: { mediatype: type }, content: encodedBytes }]
    });
    return { key: { remoteJid: jid, fromMe: true, id: msgId }, message: fullMsg.message, messageTimestamp: unixTimestampSeconds() };
}

async function resolveChannelJid(conn, raw) {
    if (/@newsletter$/i.test(raw)) return raw;
    const m = String(raw).match(/whatsapp\.com\/channel\/([\w-]+)/i);
    if (!m) return null;
    if (typeof conn.newsletterMetadata !== 'function') throw new Error('Channel links are not supported here, use the channel JID (xxxx@newsletter)');
    const meta = await conn.newsletterMetadata('invite', m[1]).catch(() => null);
    if (!meta || !meta.id) throw new Error('Could not find that channel from the link');
    return meta.id;
}

// ═══════════════════════════ COMMAND ═══════════════════════════
const busy = new Set();

const USAGE =
`╭─❀───────────❀─╮
   🍃 ${fancy('Channel Song')} 🍃
╰─❀───────────❀─╯

 📌 ${fancy('Usage')}   : .csong <channel jid | channel link> <song name | youtube link>
 📌 ${fancy('Example')} : .csong 120363409995383814@newsletter Shape of You
 📌 ${fancy('Example')} : .csong https://whatsapp.com/channel/xxxx Pahasara Sitha Laga`;

cmd({
    pattern: 'csong',
    alias: ['cs'],
    desc: 'Search, download and post a song to a WhatsApp channel (with TTS intro)',
    category: 'tools',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, botNumber2 }) => {
    const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const tempDir = path.join(__dirname, '../tmp');
    const files = ['mp3', 'intro.mp3', 'ogg'].map((e) => path.join(tempDir, `csong_${unique}.${e}`));
    const [songPath, introPath, oggPath] = files;
    const lockKey = sender || from;
    let statusKey = null;
    let locked = false; // only the run that took the lock may release it

    // one editable status message instead of 4 separate replies
    const status = async (text) => {
        try {
            if (!statusKey) {
                const sent = await conn.sendMessage(from, { text }, { quoted: mek });
                statusKey = sent && sent.key;
            } else {
                await conn.sendMessage(from, { text, edit: statusKey });
            }
        } catch (_) { try { await reply(text); } catch (__) {} }
    };
    const react = (emoji) => conn.sendMessage(from, { react: { text: emoji, key: mek.key } }).catch(() => {});

    try {
        if (!args || args.length < 2) return reply(USAGE);
        if (busy.has(lockKey)) return reply(`⏳ ${fancy('Previous song is still processing, please wait...')}`);

        const channelJid = await resolveChannelJid(conn, args[0]);
        if (!channelJid) {
            return reply(`🌙 ${fancy('Invalid channel JID / link!')}\n\n 📌 ${fancy('Example')} : 120363409995383814@newsletter`);
        }
        const query = args.slice(1).join(' ').trim();
        if (!query) return reply(USAGE);

        busy.add(lockKey);
        locked = true;
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        // ── 1. find the track ──────────────────────────────
        await status(`🔍 ${fancy('Searching for')} *${clip(query, 60)}*... 🍃`);
        let track;
        if (YT_RE.test(query)) {
            const url = normYtUrl(query.split(/\s+/).find((w) => YT_RE.test(w)));
            const id = extractVideoId(url);
            if (!id) throw new Error('Invalid YouTube link');
            track = { id, url, title: 'Unknown', seconds: 0, author: 'Unknown', thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
        } else {
            const results = await searchTracks(query);
            if (!results.length) { await react('❌'); return status(`🌙 ${fancy('No results found!')}`); }
            // prefer the first result that is not absurdly long
            track = results.find((r) => !r.seconds || r.seconds <= MAX_SECONDS) || results[0];
        }

        const info = await getInfo(track.url);
        if (info.title) track.title = clip(info.title, 120);
        if (info.author) track.author = clip(info.author, 60);
        if (info.thumbnail) track.thumbnail = info.thumbnail;
        if (!track.seconds && info.seconds) track.seconds = info.seconds;

        if (track.seconds && track.seconds > MAX_SECONDS) {
            await react('❌');
            return status(`🌙 ${fancy('Song is too long')} (${fmtDuration(track.seconds)}). ${fancy('Max')} ${MAX_SECONDS / 60} ${fancy('minutes')}.`);
        }

        // ── 2. download ────────────────────────────────────
        await status(`🌸 ${fancy('Found')}: *${track.title}*\n⬇️ ${fancy('Downloading...')}`);
        const links = await resolveAudioLinks(track.url);
        let dlErr = null;
        for (const link of links) {
            try { await downloadToFile(link, songPath); dlErr = null; break; } catch (e) { dlErr = e; }
        }
        if (dlErr) throw dlErr;

        // ── 3. TTS intro + convert ─────────────────────────
        await status(`🎧 ${fancy('Converting & preparing voice note...')}`);
        let hasIntro = false;
        try {
            const tts = await axios.get(
                `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(INTRO_TEXT)}&tl=en&client=tw-ob`,
                { responseType: 'arraybuffer', timeout: 15000, headers: { 'User-Agent': UA } }
            );
            if (tts.data && tts.data.byteLength > 500) { fs.writeFileSync(introPath, Buffer.from(tts.data)); hasIntro = true; }
        } catch (e) { console.log('[csong] TTS intro skipped:', e.message); }
        await buildVoiceNote({ introPath: hasIntro ? introPath : null, songPath, outPath: oggPath });

        // ── 4. post to channel ─────────────────────────────
        await status(`📤 ${fancy('Posting to channel...')}`);
        const settings = await getUserSettings(botNumber2);
        const template = (settings.CSONG_MSG && String(settings.CSONG_MSG).trim()) || DEFAULT_TEMPLATE;
        const caption = fillTemplate(template, {
            title: track.title,
            duration: fmtDuration(track.seconds),
            author: track.author,
            videoUrl: track.url
        });

        const thumb = await getThumbnail(track);
        if (thumb) {
            await sendNewsletterMedia(conn, channelJid, thumb, 'image', caption);
            await sleep(1500);
        } else {
            await conn.sendMessage(channelJid, { text: caption }); // no image available → caption as text
        }
        await sendNewsletterMedia(conn, channelJid, fs.readFileSync(oggPath), 'audio', '', { ptt: true });

        await react('✅');
        await status(
            `╭─❀───────────❀─╮\n` +
            `   🍃 ${fancy('Sent!')} 🍃\n` +
            `╰─❀───────────❀─╯\n\n` +
            ` 🎶 ${track.title}\n` +
            ` ⏱️ ${fmtDuration(track.seconds)}\n` +
            ` 📢 ${fancy('Channel')} : ${channelJid}\n\n` +
            ` 🦋 ${fancy('Song sent successfully!')} 🎉`
        );
    } catch (e) {
        console.error('[csong] Error:', e);
        await react('❌');
        let why;
        if (e.code === 'ECONNABORTED' || /timeout/i.test(e.message || '')) why = `⏱️ ${fancy('Request timeout. Try again!')}`;
        else if (e.keyProblem) why = `🔑 ${fancy('API key problem. Tell the bot owner.')}`;
        else why = `⚠️ ${clip(e.message || 'Please try again later.', 160)}`;
        await status(`╭─❀───────────❀─╮\n   🍃 ${fancy('Error')} 🍃\n╰─❀───────────❀─╯\n\n ${why}`);
    } finally {
        if (locked) busy.delete(lockKey);
        for (const f of files) { try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {} }
    }
});

// exported for test-csong-api.js (pair.js ignores the return value of require())
module.exports = { _t: { parseDuration, fmtDuration, fillTemplate, normItem, extractVideoId, normYtUrl, searchTracks, getInfo, resolveAudioLink, resolveAudioLinks } };
