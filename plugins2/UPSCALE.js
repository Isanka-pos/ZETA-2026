// plugins2/UPSCALE.js
// Image Upscaler — API: whiteshadow-x-api.onrender.com (/api/ai/imgupscale)
// Usage: reply to an image with  .upscale  /  .upscale 2  /  .upscale 4
//        or  .upscale <image_url> [scale]

const { cmd } = require('../command');
const axios = require('axios');
const FormData = require('form-data');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

let config = {};
try { config = require('../config'); } catch (e) {}

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://whiteshadow-x-api.onrender.com/api/ai/imgupscale';
const API_TOKEN =
    process.env.UPSCALE_API_TOKEN ||
    config.UPSCALE_API_TOKEN ||
    'aWK0z4';

const ALLOWED_SCALES = [2, 3, 4];
const DEFAULT_SCALE = 2;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

const LINE = '━━━━━━━━━━━━━━━';
const FOOT = '\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ';

// ============================================
// ===== HELPERS =====
// ============================================
async function uploadToCatbox(buffer) {
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('fileToUpload', buffer, 'image.jpg');

    const res = await axios.post('https://catbox.moe/user/api.php', form, {
        headers: form.getHeaders(),
        timeout: 30000
    });

    if (!res.data || typeof res.data !== 'string' || !res.data.startsWith('http')) {
        throw new Error('Image upload failed');
    }
    return res.data.trim();
}

// API eken image buffer ekak hari JSON ({url / result ...}) ekak hari enna puluwan — dekama handle karanawa
async function callUpscale(imageUrl, scale) {
    const apiUrl =
        `${API_BASE}?url=${encodeURIComponent(imageUrl)}&scale=${scale}&apitoken=${API_TOKEN}`;

    const res = await axios.get(apiUrl, {
        headers: { 'User-Agent': UA, 'Accept': 'image/*,application/json' },
        responseType: 'arraybuffer',
        timeout: 180000,
        validateStatus: () => true
    });

    const ctype = String(res.headers['content-type'] || '').toLowerCase();
    const buf = Buffer.from(res.data);

    // Direct image response
    if (ctype.startsWith('image/') && res.status === 200) return buf;

    // JSON response
    let json = null;
    try { json = JSON.parse(buf.toString('utf8')); } catch (e) {}

    if (!json) throw new Error(`API error (HTTP ${res.status})`);

    const pick = (o) => o && (o.url || o.result || o.image || o.output || o.upscaled || o.upscaled_url || o.imageUrl || o.image_url);
    let outUrl = pick(json) || pick(json.data) || pick(json.result);
    if (outUrl && typeof outUrl === 'object') outUrl = pick(outUrl);

    if (!outUrl || typeof outUrl !== 'string') {
        throw new Error(json.message || json.error || `API error (HTTP ${res.status})`);
    }

    const img = await axios.get(outUrl, {
        headers: { 'User-Agent': UA },
        responseType: 'arraybuffer',
        timeout: 120000
    });
    return Buffer.from(img.data);
}

function parseArgs(args) {
    let scale = DEFAULT_SCALE;
    let url = null;

    for (const a of args) {
        if (/^https?:\/\/\S+$/i.test(a)) {
            url = a;
        } else {
            const n = parseInt(String(a).replace(/x$/i, ''), 10);
            if (!isNaN(n)) scale = n;
        }
    }
    return { scale, url };
}

// ============================================
// ===== MAIN COMMAND: .upscale =====
// ============================================
cmd({
    pattern: 'upscale',
    desc: 'Upscale image quality (2x / 4x)',
    category: 'tools',
    react: '🔍',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '.';
        const { scale, url } = parseArgs(args || []);

        if (!ALLOWED_SCALES.includes(scale)) {
            return reply(
                `❌ *ɪɴᴠᴀʟɪᴅ ꜱᴄᴀʟᴇ*\n${LINE}\n\n` +
                `ʏᴏᴜ ɢᴀᴠᴇ: *${scale}*\n` +
                `ᴀʟʟᴏᴡᴇᴅ: ${ALLOWED_SCALES.map(s => s + 'x').join(' • ')}\n\n` +
                `*ᴇxᴀᴍᴘʟᴇ:*\n${prefix}upscale 4` +
                FOOT
            );
        }

        // ===== Find image source (quoted > own message) =====
        const quoted = (m.quoted && Object.keys(m.quoted).length > 0) ? m.quoted : null;
        const src = quoted || m;

        const hasImage = !!(src && (
            src.imageMessage ||
            (src.documentMessage && src.documentMessage.mimetype?.startsWith('image/'))
        ));

        if (!hasImage && !url) {
            return reply(
                `🔍 *ɪᴍᴀɢᴇ ᴜᴘꜱᴄᴀʟᴇʀ*\n${LINE}\n\n` +
                `*ᴜꜱᴀɢᴇ:*\n` +
                `${prefix}upscale  _(image ekakata reply)_\n` +
                `${prefix}upscale 2\n` +
                `${prefix}upscale 4\n` +
                `${prefix}upscale <image_url> 4\n\n` +
                `*ꜱᴄᴀʟᴇꜱ:*\n` +
                `${ALLOWED_SCALES.map(s => s + 'x').join(' • ')}\n\n` +
                `*ᴅᴇꜰᴀᴜʟᴛ:*\n${DEFAULT_SCALE}x` +
                FOOT
            );
        }

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } }).catch(() => {});
        const loading = await reply(
            `🔄 *ᴜᴘꜱᴄᴀʟɪɴɢ...*\n${LINE}\n\n` +
            `📈 ꜱᴄᴀʟᴇ: *${scale}x*\n` +
            `⏳ ᴘʟᴇᴀꜱᴇ ᴡᴀɪᴛ, ᴍᴀʏ ᴛᴀᴋᴇ ᴀ ᴡʜɪʟᴇ`
        );

        try {
            let imageUrl = url;

            // ===== Download + upload to get a public URL =====
            if (!imageUrl) {
                const media = await downloadMediaMessage(src, 'buffer', {});
                if (!media || media.length < 100) {
                    throw new Error('Failed to download image');
                }
                imageUrl = await uploadToCatbox(Buffer.from(media));
            }

            // ===== Upscale =====
            const outBuffer = await callUpscale(imageUrl, scale);

            if (!outBuffer || outBuffer.length < 100) {
                throw new Error('Empty result from API');
            }

            const sizeMB = (outBuffer.length / (1024 * 1024)).toFixed(2);
            const caption =
                `✅ *ɪᴍᴀɢᴇ ᴜᴘꜱᴄᴀʟᴇᴅ!*\n${LINE}\n\n` +
                `📈 ꜱᴄᴀʟᴇ: *${scale}x*\n` +
                `📦 ꜱɪᴢᴇ: *${sizeMB} MB*` +
                FOOT;

            // Preview (WhatsApp compress karanawa) + original quality document ekak
            await conn.sendMessage(from, { image: outBuffer, caption }, { quoted: mek });
            await conn.sendMessage(from, {
                document: outBuffer,
                mimetype: 'image/png',
                fileName: `upscaled_${scale}x_${Date.now()}.png`
            }, { quoted: mek }).catch(() => {});

            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});
            if (loading && loading.key) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            }

        } catch (error) {
            console.error('❌ UPSCALE ERROR:', error);
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
            await reply(
                `❌ *ᴜᴘꜱᴄᴀʟᴇ ꜰᴀɪʟᴇᴅ*\n${LINE}\n\n` +
                `\`${error.message}\`\n\n` +
                `*ᴛɪᴘꜱ:*\n` +
                `• Valid image ekak denna\n` +
                `• Podi image ekak / kuda scale ekak try karanna\n` +
                `• API eka busy wenna puluwan, poddak inna` +
                FOOT
            );
        }

    } catch (error) {
        console.error('❌ UPSCALE ERROR:', error);
        return reply(`❌ *ᴇʀʀᴏʀ*\n${LINE}\n\n\`${error.message}\`` + FOOT);
    }
});
