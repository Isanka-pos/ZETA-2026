// plugins/ytdl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_BASE = 'https://hashu-apis-production.up.railway.app/api/ytdl';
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
${prefix}ytdl https://youtu.be/f2-oPDix69U
${prefix}ytdl https://youtu.be/f2-oPDix69U audio

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

        // ===== Parse arguments =====
        let url = query;
        let type = 'Mp4'; // default video

        if (/ (audio|mp3)$/i.test(query)) {
            type = 'Mp3';
            url = query.replace(/ (audio|mp3)$/i, '').trim();
        }

        // ===== Validate YouTube URL =====
        const youtubeRegex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)/;
        if (!youtubeRegex.test(url)) {
            return reply(`❌ *ɪɴᴠᴀʟɪᴅ ʏᴏᴜᴛᴜʙᴇ ᴜʀʟ*

ᴘʟᴇᴀꜱᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ʏᴏᴜᴛᴜʙᴇ ʟɪɴᴋ.

ᴇxᴀᴍᴘʟᴇ:
${prefix}ytdl https://youtu.be/f2-oPDix69U`);
        }

        await conn.sendPresenceUpdate('composing', from);
        const loading = await reply(`⏳ *ꜰᴇᴛᴄʜɪɴɢ ᴠɪᴅᴇᴏ ᴅᴇᴛᴀɪʟꜱ...*`);

        try {
            // ===== Fetch download link =====
            const apiUrl = `${API_BASE}?apiKey=${API_KEY}&text=${encodeURIComponent(url)}&type=${type}`;
            const { data } = await axios.get(apiUrl, { timeout: 60000 });

            if (!data?.success || !data?.results?.direct_link) {
                throw new Error(data?.message || 'Failed to fetch download link from API.');
            }

            const { title, duration, uploader, quality, direct_link } = data.results;

            // ===== Update loading message =====
            await conn.sendMessage(from, {
                text: `📥 *ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ...*\n📌 ${title}`,
                edit: loading.key
            }).catch(() => {});

            // ===== Download file =====
            const fileBuffer = await downloadFile(direct_link);
            const fileSize = fileBuffer.length;

            // ===== Check file size =====
            if (fileSize > MAX_WHATSAPP_SIZE) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`📥 *ᴅᴏᴡɴʟᴏᴀᴅ ʟɪɴᴋ*

${direct_link}

📌 *ᴛɪᴛʟᴇ:* ${title}
📦 *ꜱɪᴢᴇ:* ${formatFileSize(fileSize)}

⚠️ ꜰɪʟᴇ ɪꜱ ʟᴀʀɢᴇʀ ᴛʜᴀɴ 100ᴍʙ (ᴡʜᴀᴛꜱᴀᴘᴘ ʟɪᴍɪᴛ)
💡 ᴏᴘᴇɴ ɪɴ ʙʀᴏᴡꜱᴇʀ ᴛᴏ ᴅᴏᴡɴʟᴏᴀᴅ
⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
            }

            // ===== Send media =====
            const caption = `✅ *ᴅᴏᴡɴʟᴏᴀᴅᴇᴅ!*

📌 *ᴛɪᴛʟᴇ:* ${title}
⏱️ *ᴅᴜʀᴀᴛɪᴏɴ:* ${duration || 'N/A'}
👤 *ᴜᴘʟᴏᴀᴅᴇʀ:* ${uploader || 'N/A'}
📦 *ꜱɪᴢᴇ:* ${formatFileSize(fileSize)}
🎞️ *ǫᴜᴀʟɪᴛʏ:* ${quality || 'N/A'}

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

            if (type === 'Mp3') {
                await conn.sendMessage(from, {
                    audio: fileBuffer,
                    mimetype: 'audio/mpeg',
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
                'Accept': 'video/mp4, audio/mpeg, */*'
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

