// plugins/ig.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_TOKEN = 'aWK0z4';
const API_BASE = 'https://whiteshadow-x-api.onrender.com/api/download/ig';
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
// ===== MAIN COMMAND: .ig =====
// ============================================

cmd({
    pattern: 'igdl',
    desc: 'Download Instagram photos & videos',
    category: 'download',
    react: '📷',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';
        const url = args[0]?.trim();

        // ===== No URL =====
        if (!url) {
            return reply(`📷 *ɪɴꜱᴛᴀɢʀᴀᴍ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ*

ᴜꜱᴀɢᴇ:
${prefix}igdl <ɪɴꜱᴛᴀɢʀᴀᴍ ᴜʀʟ>

ᴇxᴀᴍᴘʟᴇ:
${prefix}igdl https://www.instagram.com/p/DYXNVTNE04J/

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

        // ===== Validate Instagram URL =====
        const igRegex = /(?:instagram\.com)\/(?:p|reel|reels|tv)\//i;
        if (!igRegex.test(url)) {
            return reply(`❌ *ɪɴᴠᴀʟɪᴅ ɪɴꜱᴛᴀɢʀᴀᴍ ᴜʀʟ*

ᴘʟᴇᴀꜱᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ɪɴꜱᴛᴀɢʀᴀᴍ ᴘᴏꜱᴛ, ʀᴇᴇʟ ᴏʀ ᴛᴠ ʟɪɴᴋ.

ᴇxᴀᴍᴘʟᴇ:
${prefix}igdl https://www.instagram.com/p/DYXNVTNE04J/`);
        }

        await conn.sendPresenceUpdate('composing', from);
        const loading = await reply(`⏳ *ꜰᴇᴛᴄʜɪɴɢ ɪɴꜱᴛᴀɢʀᴀᴍ ᴍᴇᴅɪᴀ...*`);

        try {
            // ===== Fetch media links =====
            const apiUrl = `${API_BASE}?url=${encodeURIComponent(url)}&apitoken=${API_TOKEN}`;
            const { data } = await axios.get(apiUrl, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                timeout: 30000
            });

            if (!data?.success || !Array.isArray(data.result) || data.result.length === 0) {
                throw new Error('No media found for this link.');
            }

            const mediaList = data.result;

            await conn.sendMessage(from, {
                text: `📥 *ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ ${mediaList.length} ɪᴛᴇᴍ${mediaList.length > 1 ? 's' : ''}...*`,
                edit: loading.key
            }).catch(() => {});

            // ===== Download & send each media item =====
            let sentCount = 0;
            for (let i = 0; i < mediaList.length; i++) {
                const item = mediaList[i];
                if (!item?.url) continue;

                try {
                    const { buffer, contentType } = await downloadFile(item.url);

                    if (buffer.length > MAX_WHATSAPP_SIZE) {
                        await conn.sendMessage(from, {
                            text: `⚠️ *ɪᴛᴇᴍ ${i + 1} ᴛᴏᴏ ʟᴀʀɢᴇ (${formatFileSize(buffer.length)}), ꜱᴋɪᴘᴘᴇᴅ*`
                        }).catch(() => {});
                        continue;
                    }

                    const isVideo = contentType.startsWith('video') || item.type === 'video';
                    const caption = sentCount === 0
                        ? `✅ *ɪɴꜱᴛᴀɢʀᴀᴍ ᴅᴏᴡɴʟᴏᴀᴅ*\n\n📦 *ꜱɪᴢᴇ:* ${formatFileSize(buffer.length)}\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
                        : undefined;

                    if (isVideo) {
                        await conn.sendMessage(from, { video: buffer, caption }, { quoted: mek });
                    } else {
                        await conn.sendMessage(from, { image: buffer, caption }, { quoted: mek });
                    }

                    sentCount++;
                } catch (itemError) {
                    console.error(`❌ IG item ${i + 1} error:`, itemError.message);
                }
            }

            if (sentCount === 0) {
                throw new Error('Failed to download any media item.');
            }

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ Instagram Download Error:', error);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            return reply(`❌ *ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ*

${error.message}

ᴘʟᴇᴀꜱᴇ ᴄʜᴇᴄᴋ ᴛʜᴇ ʟɪɴᴋ ᴀɴᴅ ᴛʀʏ ᴀɢᴀɪɴ.
⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

    } catch (error) {
        console.error('❌ IG ERROR:', error);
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
                'Accept': 'video/mp4, image/jpeg, image/png, */*'
            },
            timeout: 120000, // 2 minutes
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024)
        });

        return {
            buffer: Buffer.from(res.data),
            contentType: res.headers['content-type'] || ''
        };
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
