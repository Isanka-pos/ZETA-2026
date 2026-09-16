// plugins/ytdl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_TOKEN = 'aWK0z4';
const API_BASE = 'https://whiteshadow-x-api.onrender.com/api/download/ytdlfast';
const DEFAULT_VIDEO_QUALITY = '360p';
const MAX_WHATSAPP_SIZE = 100 * 1024 * 1024; // 100MB

// ============================================
// ===== STYLISH FONT HELPER (Small Caps) =====
// ============================================
const SMALL_CAPS_MAP = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ',
    i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ',
    q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x',
    y: 'ʏ', z: 'ᴢ'
};

function sc(text) {
    return String(text)
        .toLowerCase()
        .split('')
        .map(ch => SMALL_CAPS_MAP[ch] || ch)
        .join('');
}

// ============================================
// ===== MAIN COMMAND: .ytdl =====
// ============================================

cmd({
    pattern: 'ytdl',
    desc: 'Download YouTube videos & audio directly to WhatsApp',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== No URL =====
        if (!query) {
            return reply(`📥 *ʏᴏᴜᴛᴜʙᴇ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ*

ᴜꜱᴀɢᴇ:
${prefix}ytdl <ʏᴏᴜᴛᴜʙᴇ ᴜʀʟ>
${prefix}ytdl <ʏᴏᴜᴛᴜʙᴇ ᴜʀʟ> audio

ᴇxᴀᴍᴘʟᴇꜱ:
${prefix}ytdl https://youtu.be/M7y9sIvMGjw
${prefix}ytdl https://youtu.be/M7y9sIvMGjw audio

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

        // ===== Parse arguments =====
        let url = query;
        let type = 'video'; // default

        if (/ (audio|mp3)$/i.test(query)) {
            type = 'audio';
            url = query.replace(/ (audio|mp3)$/i, '').trim();
        }

        // ===== Validate YouTube URL =====
        const youtubeRegex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)/;
        if (!youtubeRegex.test(url)) {
            return reply(`❌ *ɪɴᴠᴀʟɪᴅ ʏᴏᴜᴛᴜʙᴇ ᴜʀʟ*

ᴘʟᴇᴀꜱᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ʏᴏᴜᴛᴜʙᴇ ʟɪɴᴋ.

ᴇxᴀᴍᴘʟᴇ:
${prefix}ytdl https://youtu.be/M7y9sIvMGjw`);
        }

        await conn.sendPresenceUpdate('composing', from);
        const loading = await reply(`⏳ *ꜰᴇᴛᴄʜɪɴɢ ᴠɪᴅᴇᴏ ᴅᴇᴛᴀɪʟꜱ...*`);

        try {
            // ===== Fetch download links =====
            const apiUrl = `${API_BASE}?url=${encodeURIComponent(url)}&apitoken=${API_TOKEN}`;
            const { data } = await axios.get(apiUrl, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                timeout: 30000
            });

            if (!data?.success) {
                throw new Error('Failed to fetch download data from API.');
            }

            const { metadata, result } = data;

            // ===== Pick the right link =====
            let pick = null;

            if (type === 'audio') {
                const audioList = result?.audio || [];
                pick = audioList.find(a => a.format === 'm4a') || audioList[0];
            } else {
                const videoList = result?.video || [];
                pick = videoList.find(v => v.quality?.includes(DEFAULT_VIDEO_QUALITY) && v.format === 'mp4')
                    || videoList.find(v => v.format === 'mp4')
                    || videoList[0];
            }

            if (!pick?.url) {
                throw new Error('No downloadable link found for this video.');
            }

            // ===== Update loading message =====
            await conn.sendMessage(from, {
                text: `📥 *ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ...*\n📌 ${metadata?.title || 'Video'}`,
                edit: loading.key
            }).catch(() => {});

            // ===== Download file =====
            const fileBuffer = await downloadFile(pick.url);
            const fileSize = fileBuffer.length;

            // ===== Check file size =====
            if (fileSize > MAX_WHATSAPP_SIZE) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`📥 *ᴅᴏᴡɴʟᴏᴀᴅ ʟɪɴᴋ*

${pick.url}

📌 *ᴛɪᴛʟᴇ:* ${metadata?.title || 'N/A'}
📦 *ꜱɪᴢᴇ:* ${formatFileSize(fileSize)}

⚠️ ꜰɪʟᴇ ɪꜱ ʟᴀʀɢᴇʀ ᴛʜᴀɴ 100ᴍʙ (ᴡʜᴀᴛꜱᴀᴘᴘ ʟɪᴍɪᴛ)
💡 ᴏᴘᴇɴ ɪɴ ʙʀᴏᴡꜱᴇʀ ᴛᴏ ᴅᴏᴡɴʟᴏᴀᴅ
⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
            }

            // ===== Send media =====
            const caption = `✅ *ᴅᴏᴡɴʟᴏᴀᴅᴇᴅ!*

📌 *ᴛɪᴛʟᴇ:* ${metadata?.title || 'N/A'}
⏱️ *ᴅᴜʀᴀᴛɪᴏɴ:* ${metadata?.duration || 'N/A'}
📦 *ꜱɪᴢᴇ:* ${formatFileSize(fileSize)}
🎞️ *ǫᴜᴀʟɪᴛʏ:* ${pick.quality || 'N/A'}

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

            if (type === 'audio') {
                await conn.sendMessage(from, {
                    audio: fileBuffer,
                    mimetype: 'audio/mp4',
                    caption
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    video: fileBuffer,
                    caption
                }, { quoted: mek });
            }

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ YouTube Download Error:', error);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            return reply(`❌ *ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ*

${error.message}

ᴘʟᴇᴀꜱᴇ ᴛʀʏ ᴀɢᴀɪɴ ᴏʀ ᴜꜱᴇ ᴀ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴠɪᴅᴇᴏ.
⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

    } catch (error) {
        console.error('❌ YTDL ERROR:', error);
        return reply(`❌ *ᴇʀʀᴏʀ:* ${error.message}`);
    }
});

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

async function downloadFile(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'video/mp4, audio/mp4, */*'
            },
            timeout: 180000, // 3 minutes
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024)
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

function formatFileSize(bytes) {
    if (!bytes) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

