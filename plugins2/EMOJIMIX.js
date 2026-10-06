// plugins2/EMOJIMIX.js
// Emoji Mix — API: supunofc.site (/api/convert/convert/emojimix)
//
// Usage:
//   .emojimix 😍💗            -> sticker
//   .emojimix 😍+💗           -> sticker
//   .emojimix 😍 💗 img       -> normal image ekak widihata
//   (emoji 2k thiyena message ekakata reply karala)  .emojimix

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

let config = {};
try { config = require('../config'); } catch (e) {}

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://supunofc.site/api/convert/convert/emojimix';
const API_KEY =
    process.env.EMOJIMIX_API_KEY ||
    config.EMOJIMIX_API_KEY ||
    'supun-9ecbf7stws7v39309xb6sgfc';

const PACK_NAME = 'ZETA MD';
const PACK_AUTHOR = 'Emoji Mix';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

const API_TIMEOUT = 45000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;   // result image size guard
const CACHE_MAX = 60;                      // same combo ekak aye aye ahanakota API hit karanne nae
const USER_COOLDOWN_MS = 3000;             // spam guard (per user)

const LINE = '━━━━━━━━━━━━━━━';
const FOOT = '\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ';

let ffmpegPath = 'ffmpeg';
try { ffmpegPath = require('ffmpeg-static') || 'ffmpeg'; } catch (e) { /* system ffmpeg */ }

// ============================================
// ===== SMALL UTILITIES =====
// ============================================
const cache = new Map();          // key -> { png, webp }
const inflight = new Map();       // key -> Promise (same combo ekata dedupe)
const lastUse = new Map();        // sender -> timestamp

function cacheSet(key, val) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, val);
}

function isPng(b) {
    return Buffer.isBuffer(b) && b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
}
function isWebp(b) {
    return Buffer.isBuffer(b) && b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
}
function isJpeg(b) {
    return Buffer.isBuffer(b) && b.length > 3 && b[0] === 0xff && b[1] === 0xd8;
}
function isImage(b) { return isPng(b) || isWebp(b) || isJpeg(b); }

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ============================================
// ===== EMOJI PARSING =====
// ============================================
const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

function extractEmojis(text) {
    const str = String(text || '');
    let parts;
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        parts = Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(str), s => s.segment);
    } else {
        parts = Array.from(str);
    }
    return parts.filter(g => EMOJI_RE.test(g));
}

function textOfQuoted(q) {
    if (!q) return '';
    const msg = q.msg;
    if (typeof msg === 'string') return msg;
    return (
        (msg && (msg.text || msg.caption || msg.conversation)) ||
        q.text || q.body || ''
    );
}

// ============================================
// ===== API =====
// ============================================
function describeApiError(json, status) {
    const m = json && (json.message || json.error || json.msg);
    if (m && typeof m === 'string') return m;
    return `HTTP ${status}`;
}

async function requestMix(a, b) {
    const url = `${API_BASE}?emoji=${encodeURIComponent(a + b)}&apikey=${API_KEY}`;

    let lastErr;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const res = await axios.get(url, {
                headers: { 'User-Agent': UA, 'Accept': 'application/json' },
                timeout: API_TIMEOUT,
                validateStatus: () => true
            });

            // Server busy / gateway — retry
            if ([502, 503, 504, 429].includes(res.status) && attempt < 2) {
                await sleep(2500);
                continue;
            }

            let json = res.data;
            if (typeof json === 'string') {
                try { json = JSON.parse(json); } catch (e) { json = null; }
            }

            if (!json || typeof json !== 'object') {
                throw new Error(`API invalid response (HTTP ${res.status})`);
            }
            if (res.status === 401 || res.status === 403) {
                throw new Error('API key invalid / blocked');
            }

            const r = json.result;
            const ok = json.success !== false && r && (r.url || r.image);
            if (!ok) {
                const err = new Error(describeApiError(json, res.status));
                err.unsupported = true;      // combo eka support nae kiyala handle karanna
                throw err;
            }
            return r;
        } catch (e) {
            lastErr = e;
            if (e.unsupported) throw e;
            if (attempt < 2) await sleep(2000);
        }
    }
    throw lastErr;
}

async function fetchPng(result) {
    // 1) url eken download
    if (result.url && /^https?:\/\//i.test(result.url)) {
        try {
            const img = await axios.get(result.url, {
                headers: { 'User-Agent': UA },
                responseType: 'arraybuffer',
                timeout: 30000,
                maxContentLength: MAX_IMAGE_BYTES,
                validateStatus: () => true
            });
            const buf = Buffer.from(img.data);
            if (img.status === 200 && isImage(buf)) return buf;
        } catch (e) {
            console.log('⚠️ EMOJIMIX url download failed, trying base64:', e.message);
        }
    }

    // 2) base64 fallback
    if (typeof result.image === 'string') {
        const b64 = result.image.replace(/^data:image\/[a-z+.-]+;base64,/i, '');
        const buf = Buffer.from(b64, 'base64');
        if (isImage(buf)) return buf;
    }

    throw new Error('Could not get the image from API');
}

// ============================================
// ===== STICKER (png -> webp 512x512 + exif) =====
// ============================================
function runFfmpeg(args, timeoutMs = 25000) {
    return new Promise((resolve, reject) => {
        let proc;
        try {
            proc = spawn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
        } catch (e) { return reject(e); }

        let stderr = '';
        const timer = setTimeout(() => {
            try { proc.kill('SIGKILL'); } catch (e) {}
            reject(new Error('ffmpeg timeout'));
        }, timeoutMs);

        proc.stderr.on('data', d => { stderr += d.toString(); if (stderr.length > 4000) stderr = stderr.slice(-2000); });
        proc.on('error', e => { clearTimeout(timer); reject(e); });
        proc.on('close', code => {
            clearTimeout(timer);
            code === 0 ? resolve() : reject(new Error('ffmpeg failed: ' + stderr.slice(-300)));
        });
    });
}

function buildExif(pack, author) {
    const json = Buffer.from(JSON.stringify({
        'sticker-pack-id': 'zeta-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        'sticker-pack-name': pack,
        'sticker-pack-publisher': author,
        'emojis': ['😍']
    }), 'utf8');
    const head = Buffer.from([
        0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
        0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00
    ]);
    head.writeUInt32LE(json.length, 14);
    return Buffer.concat([head, json]);
}

function makeChunk(fourcc, data) {
    const h = Buffer.alloc(8);
    h.write(fourcc, 0, 4, 'ascii');
    h.writeUInt32LE(data.length, 4);
    return Buffer.concat([h, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
}

// EXIF chunk (+ VP8X nathnam) insert karanawa. Kisima awlak unoth original buffer eka return karanawa.
function addExif(webp, pack, author) {
    try {
        if (!isWebp(webp)) return webp;
        const exif = buildExif(pack, author);

        const chunks = [];
        let off = 12;
        while (off + 8 <= webp.length) {
            const id = webp.toString('ascii', off, off + 4);
            const size = webp.readUInt32LE(off + 4);
            const end = off + 8 + size;
            if (end > webp.length) break;
            chunks.push({ id, data: webp.subarray(off + 8, end) });
            off = end + (size % 2);
        }
        if (!chunks.length) return webp;

        const body = chunks.filter(c => c.id !== 'EXIF');
        const vp8x = body.find(c => c.id === 'VP8X');
        let rest;

        if (vp8x) {
            const d = Buffer.from(vp8x.data);
            d[0] |= 0x08;
            rest = body.map(c => (c === vp8x ? { id: 'VP8X', data: d } : c));
        } else {
            const img = body.find(c => c.id === 'VP8 ' || c.id === 'VP8L');
            if (!img) return webp;
            let w, h, alpha = body.some(c => c.id === 'ALPH');
            if (img.id === 'VP8L') {
                const bits = img.data.readUInt32LE(1);
                w = (bits & 0x3fff) + 1;
                h = ((bits >>> 14) & 0x3fff) + 1;
                if ((bits >>> 28) & 1) alpha = true;
            } else {
                w = img.data.readUInt16LE(6) & 0x3fff;
                h = img.data.readUInt16LE(8) & 0x3fff;
            }
            if (!w || !h) return webp;
            const d = Buffer.alloc(10);
            d[0] = 0x08 | (alpha ? 0x10 : 0);
            d.writeUIntLE(w - 1, 4, 3);
            d.writeUIntLE(h - 1, 7, 3);
            rest = [{ id: 'VP8X', data: d }, ...body];
        }

        const out = [...rest, { id: 'EXIF', data: exif }].map(c => makeChunk(c.id, c.data));
        const payload = Buffer.concat([Buffer.from('WEBP', 'ascii'), ...out]);
        const riff = Buffer.alloc(8);
        riff.write('RIFF', 0, 4, 'ascii');
        riff.writeUInt32LE(payload.length, 4);
        return Buffer.concat([riff, payload]);
    } catch (e) {
        console.error('[EMOJIMIX] exif failed:', e.message);
        return webp;
    }
}

async function pngToSticker(png) {
    const id = `${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const inFile = path.join(os.tmpdir(), `emx_${id}.png`);
    const outFile = path.join(os.tmpdir(), `emx_${id}.webp`);

    try {
        fs.writeFileSync(inFile, png);
        await runFfmpeg([
            '-y', '-loglevel', 'error',
            '-i', inFile,
            '-vf', 'scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,format=rgba,' +
                   'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000',
            '-c:v', 'libwebp', '-lossless', '0', '-quality', '85',
            '-compression_level', '6', '-preset', 'default', '-an', '-vsync', '0',
            outFile
        ]);
        const webp = fs.readFileSync(outFile);
        if (!isWebp(webp)) throw new Error('Invalid webp output');
        return addExif(webp, PACK_NAME, PACK_AUTHOR);
    } finally {
        for (const f of [inFile, outFile]) { try { fs.unlinkSync(f); } catch (e) {} }
    }
}

// ============================================
// ===== CORE: mix (cache + dedupe) =====
// ============================================
async function getMix(a, b, needSticker) {
    const key = `${a}|${b}`;
    let entry = cache.get(key);

    if (!entry) {
        let p = inflight.get(key);
        if (!p) {
            p = (async () => {
                const r = await requestMix(a, b);
                const png = await fetchPng(r);
                return { png, webp: null };
            })();
            inflight.set(key, p);
            p.then(() => inflight.delete(key), () => inflight.delete(key));
        }
        entry = await p;
        cacheSet(key, entry);
    }

    if (needSticker && !entry.webp) {
        try {
            entry.webp = await pngToSticker(entry.png);
        } catch (e) {
            console.error('⚠️ EMOJIMIX sticker convert failed:', e.message);
            entry.webp = null;
        }
    }
    return entry;
}

// ============================================
// ===== COMMAND: .emojimix =====
// ============================================
cmd({
    pattern: 'emojimix',
    desc: 'Mix two emojis into one sticker',
    category: 'fun',
    react: '😍',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    try {
        const prefix = config.PREFIX || '.';
        const raw = Array.isArray(args) ? args.join(' ') : String(args || '');

        // "img" flag — sticker nathuwa normal image ekak widihata
        const asImage = /(^|\s)(img|image|photo)(\s|$)/i.test(raw);
        const argText = raw.replace(/(^|\s)(img|image|photo)(?=\s|$)/ig, ' ');

        let emojis = extractEmojis(argText);

        // Args wala emoji nathnam — reply karapu message eke text eken
        if (emojis.length < 2) {
            const qText = textOfQuoted(m && m.quoted);
            const fromQuote = extractEmojis(qText);
            if (emojis.length === 0) emojis = fromQuote;
            else if (fromQuote.length) emojis = emojis.concat(fromQuote);
        }

        if (emojis.length < 2) {
            return reply(
                `😍 *ᴇᴍᴏᴊɪ ᴍɪx*\n${LINE}\n\n` +
                `*ᴜꜱᴀɢᴇ:*\n` +
                `${prefix}emojimix 😍💗\n` +
                `${prefix}emojimix 😍+💗\n` +
                `${prefix}emojimix 😍 💗 img\n\n` +
                `_Emoji 2k denna. Nathnam emoji 2k thiyena message ekakata reply karanna._\n\n` +
                `*ɴᴏᴛᴇ:*\n` +
                `• Default eka sticker\n` +
                `• \`img\` damma nam image ekak` +
                FOOT
            );
        }

        const [e1, e2] = emojis;

        // spam guard
        const who = sender || (m && m.sender) || from;
        const now = Date.now();
        if (now - (lastUse.get(who) || 0) < USER_COOLDOWN_MS) {
            return reply(`⏳ *ᴘʟᴇᴀꜱᴇ ᴡᴀɪᴛ ᴀ ꜱᴇᴄᴏɴᴅ*${FOOT}`);
        }
        lastUse.set(who, now);
        if (lastUse.size > 500) lastUse.delete(lastUse.keys().next().value);

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } }).catch(() => {});

        try {
            const entry = await getMix(e1, e2, !asImage);

            if (!asImage && entry.webp) {
                await conn.sendMessage(from, { sticker: entry.webp }, { quoted: mek });
            } else {
                // image mode, nathnam sticker convert fail unoth image ekak yawanawa
                const caption =
                    `😍 *ᴇᴍᴏᴊɪ ᴍɪx*\n${LINE}\n\n` +
                    `${e1} + ${e2}` +
                    FOOT;
                const mime = isPng(entry.png) ? 'image/png' : isWebp(entry.png) ? 'image/webp' : 'image/jpeg';
                if (mime === 'image/webp') {
                    await conn.sendMessage(from, { sticker: entry.png }, { quoted: mek });
                } else {
                    await conn.sendMessage(from, { image: entry.png, caption, mimetype: mime }, { quoted: mek });
                }
            }

            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

        } catch (error) {
            console.error('❌ EMOJIMIX ERROR:', error.message);
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});

            if (error.unsupported) {
                return reply(
                    `❌ *ᴄᴏᴍʙᴏ ɴᴏᴛ ꜱᴜᴘᴘᴏʀᴛᴇᴅ*\n${LINE}\n\n` +
                    `${e1} + ${e2}\n\n` +
                    `_Me emoji deka mix karannaba. Wenath emoji ekak try karanna._` +
                    FOOT
                );
            }

            return reply(
                `❌ *ᴇᴍᴏᴊɪ ᴍɪx ꜰᴀɪʟᴇᴅ*\n${LINE}\n\n` +
                `\`${error.message}\`\n\n` +
                `*ᴛɪᴘꜱ:*\n` +
                `• Poddak inna aye try karanna\n` +
                `• Normal emoji 2k use karanna (skin-tone emoji walata support nae)` +
                FOOT
            );
        }

    } catch (error) {
        console.error('❌ EMOJIMIX ERROR:', error);
        return reply(`❌ *ᴇʀʀᴏʀ*\n${LINE}\n\n\`${error.message}\`` + FOOT);
    }
});
