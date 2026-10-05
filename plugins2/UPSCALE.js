// plugins2/UPSCALE.js
// Image Upscaler — API: whiteshadow-x-api.onrender.com (/api/ai/imgupscale)
// Usage: reply to an image with  .upscale  /  .upscale 2  /  .upscale 4
//        or  .upscale <image_url> [scale]

const { cmd } = require('../command');
const axios = require('axios');
const FormData = require('form-data');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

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

// Render free tier eka idle unama sleep wenawa (cold start = 30-60s). Boot eke + minute 10n 10ta ping karala awake rakinawa.
const KEEP_WARM = true;
const WARM_URL = 'https://whiteshadow-x-api.onrender.com/';
const WARM_EVERY_MS = 10 * 60 * 1000;

const LINE = '━━━━━━━━━━━━━━━';
const FOOT = '\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ';

// ============================================
// ===== HELPERS =====
// ============================================
async function warmUp() {
    try { await axios.get(WARM_URL, { timeout: 60000, validateStatus: () => true }); } catch (e) {}
}
if (KEEP_WARM) {
    warmUp();
    setInterval(warmUp, WARM_EVERY_MS).unref();
}


// Message eke (quoted / own) image eka thiyenawada kiyala balala, {msg, kind} return karanawa
function getImageSource(src) {
    if (!src || !src.msg) return null;
    const type = src.type === 'viewOnceMessage' ? src.msg.type : src.type;

    if (type === 'imageMessage') return { msg: src.msg, kind: 'image' };
    if (type === 'documentMessage' && String(src.msg.mimetype || '').startsWith('image/')) {
        return { msg: src.msg, kind: 'document' };
    }
    return null;
}

// Direct stream eken download — temp file nathuwa (lib/msg.js eke download() eka "undefined.jpg" ekata liyanawa)
async function downloadImage(source) {
    const stream = await downloadContentFromMessage(source.msg, source.kind);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
}

// Upload hosts — ekak fail unoth (e.g. catbox eka Heroku IP block karala 412 denawa) next ekata yanawa
const UPLOAD_HOSTS = [
    {
        name: 'litterbox',
        run: async (buffer) => {
            const form = new FormData();
            form.append('reqtype', 'fileupload');
            form.append('time', '1h');
            form.append('fileToUpload', buffer, 'image.jpg');
            const res = await axios.post('https://litterbox.catbox.moe/resources/internals/api.php', form, {
                headers: { ...form.getHeaders(), 'User-Agent': UA }, timeout: 45000
            });
            return typeof res.data === 'string' ? res.data.trim() : '';
        }
    },
    {
        name: 'catbox',
        run: async (buffer) => {
            const form = new FormData();
            form.append('reqtype', 'fileupload');
            form.append('fileToUpload', buffer, 'image.jpg');
            const res = await axios.post('https://catbox.moe/user/api.php', form, {
                headers: { ...form.getHeaders(), 'User-Agent': UA }, timeout: 45000
            });
            return typeof res.data === 'string' ? res.data.trim() : '';
        }
    },
    {
        name: 'uguu',
        run: async (buffer) => {
            const form = new FormData();
            form.append('files[]', buffer, { filename: 'image.jpg', contentType: 'image/jpeg' });
            const res = await axios.post('https://uguu.se/upload', form, {
                headers: { ...form.getHeaders(), 'User-Agent': UA }, timeout: 45000
            });
            const d = res.data;
            return d && d.files && d.files[0] ? d.files[0].url : '';
        }
    },
    {
        name: 'tmpfiles',
        run: async (buffer) => {
            const form = new FormData();
            form.append('file', buffer, { filename: 'image.jpg', contentType: 'image/jpeg' });
            const res = await axios.post('https://tmpfiles.org/api/v1/upload', form, {
                headers: { ...form.getHeaders(), 'User-Agent': UA }, timeout: 45000
            });
            const u = res.data && res.data.data && res.data.data.url;
            return u ? u.replace('tmpfiles.org/', 'tmpfiles.org/dl/') : '';
        }
    }
];

async function uploadImage(buffer) {
    const errors = [];
    for (const host of UPLOAD_HOSTS) {
        try {
            const link = await host.run(buffer);
            if (link && /^https?:\/\//i.test(link)) return link;
            errors.push(`${host.name}: bad response`);
        } catch (e) {
            const st = e.response && e.response.status;
            errors.push(`${host.name}: ${st ? 'HTTP ' + st : e.message}`);
        }
        console.log('⚠️ UPSCALE upload fallback ->', errors[errors.length - 1]);
    }
    throw new Error('Upload failed (' + errors.join(' | ') + ')');
}

// API eken image buffer ekak hari JSON ({url / result ...}) ekak hari enna puluwan — dekama handle karanawa
async function callUpscale(imageUrl, scale) {
    const apiUrl =
        `${API_BASE}?url=${encodeURIComponent(imageUrl)}&scale=${scale}&apitoken=${API_TOKEN}`;

    const doReq = () => axios.get(apiUrl, {
        headers: { 'User-Agent': UA, 'Accept': 'image/*,application/json' },
        responseType: 'arraybuffer',
        timeout: 180000,
        validateStatus: () => true
    });

    let res = await doReq();
    // Server sleep nam 502/503/504 enawa — ekapaara aye try
    if ([502, 503, 504].includes(res.status)) {
        await new Promise(r => setTimeout(r, 4000));
        res = await doReq();
    }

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
        timeout: 120000,
        validateStatus: () => true
    });
    if (img.status !== 200) throw new Error(`Result download failed (HTTP ${img.status})`);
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
        const imgSource = getImageSource(quoted) || getImageSource(m);
        const hasImage = !!imgSource;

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

        const t0 = Date.now();
        const elapsed = () => Math.round((Date.now() - t0) / 1000);
        const ticker = setInterval(() => {
            if (!loading || !loading.key) return;
            conn.sendMessage(from, {
                text:
                    `🔄 *ᴜᴘꜱᴄᴀʟɪɴɢ...*\n${LINE}\n\n` +
                    `📈 ꜱᴄᴀʟᴇ: *${scale}x*\n` +
                    `⏱️ ᴇʟᴀᴘꜱᴇᴅ: *${elapsed()}s*\n` +
                    `⏳ ꜱᴇʀᴠᴇʀ ᴇᴋᴀ ꜱʟᴏᴡ ᴡᴇɴᴀ ꜱᴜʟᴜ ᴘᴏᴅᴅᴀᴋ ɪɴɴᴀ`,
                edit: loading.key
            }).catch(() => {});
        }, 10000);

        try {
            let imageUrl = url;

            // ===== Download + upload to get a public URL =====
            if (!imageUrl) {
                const media = await downloadImage(imgSource);
                if (!media || media.length < 100) {
                    throw new Error('Failed to download image');
                }
                imageUrl = await uploadImage(media);
            }
            const tUpload = elapsed();

            // ===== Upscale =====
            const outBuffer = await callUpscale(imageUrl, scale);
            console.log(`⏱️ UPSCALE timing: upload ${tUpload}s, api ${elapsed() - tUpload}s, total ${elapsed()}s`);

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
            clearInterval(ticker);
            // Preview eka issellama yawala, document eka passe (parallel nathuwa — preview eka kalin enna)
            await conn.sendMessage(from, { image: outBuffer, caption: caption + `\n⏱️ ᴛɪᴍᴇ: *${elapsed()}s*` }, { quoted: mek });
            conn.sendMessage(from, {
                document: outBuffer,
                mimetype: 'image/png',
                fileName: `upscaled_${scale}x_${Date.now()}.png`
            }, { quoted: mek }).catch(() => {});

            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});
            if (loading && loading.key) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            }

        } catch (error) {
            clearInterval(ticker);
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
