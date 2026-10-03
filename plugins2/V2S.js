// plugins2/VID2STICKER.js  —  🎞️ VIDEO → STICKER (v1)
// API      : apix.wolvarex.com  (/api/converter/video-to-sticker)
// Fallback : local ffmpeg (fluent-ffmpeg + ffmpeg-static) — API fail උනොත් auto switch
//
// Usage:
//   • Video / GIF එකකට reply කරලා  .v2s
//   • Video එකක caption එකේ        .v2s
//   • Direct video URL එකක්         .v2s https://site.com/video.mp4
//
// Extra deps අවශ්‍ය නෑ (Node 20+ native fetch/FormData/Blob පාවිච්චි කරනවා).

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../config');
const { downloadContentFromMessage, getContentType } = require('@whiskeysockets/baileys');

let ffmpeg = null;
try {
    ffmpeg = require('fluent-ffmpeg');
    try { ffmpeg.setFfmpegPath(require('ffmpeg-static')); } catch (_) { /* system ffmpeg */ }
} catch (_) { ffmpeg = null; }

// ============================================
// ===== CONFIG =====
// ============================================
const API_URL = 'https://apix.wolvarex.com/api/converter/video-to-sticker';
const API_KEY = process.env.WOLVAREX_API_KEY || 'wxa_f_d740bfbf95';

const MAX_INPUT_BYTES = 25 * 1024 * 1024;   // download / upload cap
const MAX_SECONDS = 30;                     // longer videos rejected (WhatsApp sticker is ~10s anyway)
const TRIM_SECONDS = 9;                     // local fallback trims to this
const MAX_STICKER_BYTES = 1000 * 1024;      // WhatsApp animated sticker soft limit (~1MB)
const API_TIMEOUT = 90 * 1000;
const UPLOAD_TIMEOUT = 45 * 1000;
const COOLDOWN_MS = 8 * 1000;
const PRUNE_AT = 300;                       // cooldown map size before pruning (memory safety)

const TMP_DIR = path.join(os.tmpdir(), 'zeta-v2s');
try { fs.mkdirSync(TMP_DIR, { recursive: true }); } catch (_) {}

// ============================================
// ===== FONTS =====
// ============================================
const mono = (text) => {
    const up = '𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉';
    const lo = '𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣';
    const dg = '𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿';
    const U = Array.from(up), L = Array.from(lo), D = Array.from(dg);
    return Array.from(String(text)).map(ch => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return U[c - 65];
        if (c >= 97 && c <= 122) return L[c - 97];
        if (c >= 48 && c <= 57) return D[c - 48];
        return ch;
    }).join('');
};

const SMALL = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
    n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};
const small = (text) => Array.from(String(text)).map(ch => SMALL[ch.toLowerCase()] || ch).join('');

const LINE = '━━━━━━━━━━━━━━━';
const FOOT = `\n\n⚡ ${small('powered by zeta-md')}`;

const truncate = (s, n) => {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

// ============================================
// ===== SMALL UTILS =====
// ============================================
const cooldowns = new Map();
const inProgress = new Set();

function pruneCooldowns() {
    if (cooldowns.size < PRUNE_AT) return;
    const now = Date.now();
    for (const [k, t] of cooldowns) if (now - t > COOLDOWN_MS) cooldowns.delete(k);
}

function tmpFile(ext) {
    return path.join(TMP_DIR, `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);
}
function rmQuiet(...files) {
    for (const f of files) { try { if (f) fs.unlinkSync(f); } catch (_) {} }
}

function isWebp(buf) {
    return Buffer.isBuffer(buf) && buf.length > 12 &&
        buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
}

function isHttpUrl(s) {
    try { const u = new URL(String(s).trim()); return u.protocol === 'http:' || u.protocol === 'https:'; }
    catch (_) { return false; }
}

function fmtSize(bytes) {
    if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}

function findUrlDeep(obj, depth = 0) {
    if (depth > 4 || obj == null) return null;
    if (typeof obj === 'string') return isHttpUrl(obj) ? obj : null;
    if (Array.isArray(obj)) {
        for (const v of obj) { const r = findUrlDeep(v, depth + 1); if (r) return r; }
        return null;
    }
    if (typeof obj === 'object') {
        for (const key of ['url', 'result', 'download_url', 'downloadUrl', 'sticker', 'data', 'link', 'output']) {
            if (key in obj) { const r = findUrlDeep(obj[key], depth + 1); if (r) return r; }
        }
        for (const v of Object.values(obj)) { const r = findUrlDeep(v, depth + 1); if (r) return r; }
    }
    return null;
}

// ============================================
// ===== SOURCE DETECTION (own msg / quoted msg) =====
// ============================================
function unwrap(message) {
    let msg = message;
    for (let i = 0; i < 5 && msg; i++) {
        const t = getContentType(msg);
        if (!t) break;
        if (t === 'ephemeralMessage' || t === 'viewOnceMessage' || t === 'viewOnceMessageV2' ||
            t === 'viewOnceMessageV2Extension' || t === 'documentWithCaptionMessage') {
            msg = msg[t]?.message;
        } else break;
    }
    return msg || null;
}

function pickMedia(message) {
    const msg = unwrap(message);
    if (!msg) return null;
    const type = getContentType(msg);
    const node = msg[type];
    if (!node) return null;
    if (type === 'videoMessage') return { kind: 'video', node, dl: 'video', seconds: node.seconds || 0 };
    if (type === 'imageMessage') return { kind: 'image', node, dl: 'image' };
    if (type === 'documentMessage' && /^(video|image)\//.test(node.mimetype || '')) {
        return { kind: node.mimetype.startsWith('video/') ? 'video' : 'image', node, dl: 'document' };
    }
    return null;
}

function findSource(mek) {
    const top = unwrap(mek.message);
    if (!top) return null;
    // 1) the command message itself is a video/image (caption command)
    const own = pickMedia(top);
    if (own) return own;
    // 2) quoted message
    const type = getContentType(top);
    const ctx = top[type]?.contextInfo;
    if (ctx?.quotedMessage) return pickMedia(ctx.quotedMessage);
    return null;
}

async function downloadNode(src) {
    const stream = await downloadContentFromMessage(src.node, src.dl);
    const chunks = [];
    let total = 0;
    for await (const chunk of stream) {
        total += chunk.length;
        if (total > MAX_INPUT_BYTES) throw new Error(`File too large (max ${fmtSize(MAX_INPUT_BYTES)})`);
        chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (!buf.length) throw new Error('Empty media (download failed)');
    return buf;
}

async function downloadUrl(url) {
    const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 45000,
        maxContentLength: MAX_INPUT_BYTES,
        maxBodyLength: MAX_INPUT_BYTES,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    });
    const buf = Buffer.from(res.data);
    if (!buf.length) throw new Error('Empty response from URL');
    return buf;
}

// ============================================
// ===== UPLOAD (buffer → public URL) =====
// ============================================
async function uploadCatbox(buf, name) {
    const fd = new FormData();
    fd.append('reqtype', 'fileupload');
    fd.append('fileToUpload', new Blob([buf]), name);
    const r = await fetch('https://catbox.moe/user/api.php', {
        method: 'POST', body: fd, signal: AbortSignal.timeout(UPLOAD_TIMEOUT)
    });
    const t = (await r.text()).trim();
    if (!r.ok || !isHttpUrl(t)) throw new Error('catbox: ' + truncate(t, 60));
    return t;
}

async function uploadLitterbox(buf, name) {
    const fd = new FormData();
    fd.append('reqtype', 'fileupload');
    fd.append('time', '1h');
    fd.append('fileToUpload', new Blob([buf]), name);
    const r = await fetch('https://litterbox.catbox.moe/resources/internals/api.php', {
        method: 'POST', body: fd, signal: AbortSignal.timeout(UPLOAD_TIMEOUT)
    });
    const t = (await r.text()).trim();
    if (!r.ok || !isHttpUrl(t)) throw new Error('litterbox: ' + truncate(t, 60));
    return t;
}

async function uploadAny(buf, name) {
    const errs = [];
    for (const fn of [uploadCatbox, uploadLitterbox]) {
        try { return await fn(buf, name); } catch (e) { errs.push(e.message); }
    }
    throw new Error('Upload failed (' + errs.join(' | ') + ')');
}

// ============================================
// ===== API CONVERT =====
// ============================================
async function apiConvert(videoUrl) {
    const res = await axios.get(API_URL, {
        params: { url: videoUrl, key: API_KEY },
        responseType: 'arraybuffer',
        timeout: API_TIMEOUT,
        maxContentLength: 30 * 1024 * 1024,
        validateStatus: () => true,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'image/webp,application/json,*/*'
        }
    });

    const buf = Buffer.from(res.data || []);
    const ctype = String(res.headers?.['content-type'] || '').toLowerCase();

    if (isWebp(buf)) return buf;                       // direct webp binary

    // JSON / text response
    let json = null;
    try { json = JSON.parse(buf.toString('utf8')); } catch (_) {}

    if (res.status >= 400 || (json && (json.status === false || json.success === false || json.error))) {
        const msg = (json && (json.message || json.error || json.msg)) || `HTTP ${res.status}`;
        throw new Error('API: ' + truncate(typeof msg === 'string' ? msg : JSON.stringify(msg), 80));
    }

    const link = findUrlDeep(json);
    if (link) {
        const out = await downloadUrl(link);
        if (isWebp(out)) return out;
        // some APIs return gif/mp4 link — let the fallback handle it
        throw new Error('API returned a non-webp file');
    }

    throw new Error(`API: unexpected response (${ctype || 'unknown'})`);
}

// ============================================
// ===== LOCAL FFMPEG FALLBACK =====
// ============================================
function runFfmpeg(input, output, { video, quality, fps, seconds }) {
    return new Promise((resolve, reject) => {
        if (!ffmpeg) return reject(new Error('ffmpeg not available'));
        const filters = [
            'scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos',
            'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
            'format=yuva420p'
        ];
        if (video) filters.unshift(`fps=${fps}`);
        const cmdl = ffmpeg(input);
        if (video) cmdl.inputOptions(['-t', String(seconds)]);
        const opts = [
            '-vf', filters.join(','),
            '-c:v', 'libwebp',
            '-quality', String(quality),
            '-compression_level', '6',
            '-preset', video ? 'default' : 'picture',
            '-loop', '0',
            '-an',
            '-vsync', '0'
        ];
        if (video) opts.push('-t', String(seconds));
        else opts.push('-frames:v', '1');
        cmdl.outputOptions(opts)
            .format('webp')
            .on('end', resolve)
            .on('error', (e) => reject(new Error('ffmpeg: ' + truncate(e.message, 80))))
            .save(output);
    });
}

async function localConvert(buf, kind) {
    const inFile = tmpFile(kind === 'image' ? 'img' : 'mp4');
    const outFile = tmpFile('webp');
    try {
        fs.writeFileSync(inFile, buf);
        const video = kind !== 'image';
        const attempts = video
            ? [
                { quality: 60, fps: 15, seconds: TRIM_SECONDS },
                { quality: 45, fps: 12, seconds: TRIM_SECONDS },
                { quality: 30, fps: 10, seconds: 7 },
                { quality: 20, fps: 8, seconds: 6 }
            ]
            : [{ quality: 80, fps: 1, seconds: 1 }];

        let last = null;
        for (const a of attempts) {
            rmQuiet(outFile);
            await runFfmpeg(inFile, outFile, { video, ...a });
            const out = fs.readFileSync(outFile);
            last = out;
            if (isWebp(out) && out.length <= MAX_STICKER_BYTES) return out;
        }
        if (isWebp(last)) return last;   // best effort even if slightly big
        throw new Error('ffmpeg produced invalid output');
    } finally {
        rmQuiet(inFile, outFile);
    }
}

// ============================================
// ===== HELP =====
// ============================================
function helpText(prefix) {
    return (
        `🎞️ *${mono('VIDEO TO STICKER')}*\n${LINE}\n\n` +
        `*${small('usage')}:*\n` +
        `• Video / GIF එකකට reply කරලා *${prefix}v2s*\n` +
        `• Video එකක caption එකේ *${prefix}v2s*\n` +
        `• ${prefix}v2s <video url>\n\n` +
        `*${small('limits')}:*\n` +
        `• Max duration : ${MAX_SECONDS}s (sticker එක ~${TRIM_SECONDS}s වලට trim වෙනවා)\n` +
        `• Max size     : ${fmtSize(MAX_INPUT_BYTES)}\n` +
        `• Cooldown     : ${COOLDOWN_MS / 1000}s` +
        FOOT
    );
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'v2s',
    desc: '🎞️ Video / GIF → animated sticker',
    category: 'convert',
    react: '🎞️',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    const prefix = config.PREFIX || '.';
    const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];
    const arg = (q || '').trim();
    let loading = null;
    let locked = false;

    const setStatus = async (text) => {
        try {
            if (loading?.key) await conn.sendMessage(from, { text, edit: loading.key });
            else loading = await reply(text);
        } catch (_) { /* status edits are cosmetic */ }
    };

    try {
        if (/^(help|h|\?)$/i.test(arg)) return reply(helpText(prefix));

        // ----- find input -----
        const urlArg = isHttpUrl(arg.split(/\s+/)[0]) ? arg.split(/\s+/)[0] : null;
        const src = urlArg ? null : findSource(mek);

        if (!urlArg && !src) return reply(helpText(prefix));

        if (src && src.kind === 'video' && src.seconds > MAX_SECONDS) {
            return reply(
                `❌ *${mono('VIDEO TOO LONG')}*\n\n` +
                `${mono('Duration')} : ${mono(src.seconds + 's')}\n` +
                `${mono('Max')} : ${mono(MAX_SECONDS + 's')}\n\n` +
                `Video එක කෙටි කරලා නැවත try කරන්න.` + FOOT
            );
        }

        // ----- guards -----
        if (inProgress.has(userId)) {
            return reply(`⏳ ඔයාගේ කලින් request එක තාම process වෙනවා. පොඩ්ඩක් ඉන්න.`);
        }
        const wait = (cooldowns.get(userId) || 0) + COOLDOWN_MS - Date.now();
        if (wait > 0) {
            return reply(`⏱️ තව *${Math.ceil(wait / 1000)}s* ඉන්න, ඊට පස්සේ try කරන්න.`);
        }
        inProgress.add(userId);
        locked = true;
        pruneCooldowns();
        cooldowns.set(userId, Date.now());

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } }).catch(() => {});
        const t0 = Date.now();

        // ----- STEP 1: get media -----
        let buffer = null;       // raw input (for upload / fallback)
        let publicUrl = urlArg;  // url for API
        const kind = src ? src.kind : 'video';

        await setStatus(`🎞️ *${mono('PROCESSING')}*\n${LINE}\n\n📥 ${mono('Downloading media...')}`);

        if (src) {
            buffer = await downloadNode(src);
        }

        // image input → API is video-only, go local directly
        let sticker = null;
        const errors = [];

        if (kind === 'video') {
            // ----- STEP 2: API -----
            try {
                if (!publicUrl) {
                    await setStatus(`🎞️ *${mono('PROCESSING')}*\n${LINE}\n\n📤 ${mono('Uploading video...')}`);
                    publicUrl = await uploadAny(buffer, 'video.mp4');
                }
                await setStatus(`🎞️ *${mono('PROCESSING')}*\n${LINE}\n\n🪄 ${mono('Converting to sticker...')}`);
                sticker = await apiConvert(publicUrl);
            } catch (e) {
                errors.push(e.message);
                console.error('[V2S] API path failed:', e.message);
            }
        }

        // ----- STEP 3: local fallback -----
        if (!sticker) {
            try {
                await setStatus(`🎞️ *${mono('PROCESSING')}*\n${LINE}\n\n⚙️ ${mono('Backup converter running...')}`);
                if (!buffer) buffer = await downloadUrl(publicUrl);
                sticker = await localConvert(buffer, kind);
            } catch (e) {
                errors.push(e.message);
                console.error('[V2S] fallback failed:', e.message);
            }
        }

        if (!sticker || !isWebp(sticker)) {
            throw new Error(errors.length ? errors.join(' → ') : 'Conversion failed');
        }

        // ----- STEP 4: send -----
        await conn.sendMessage(from, { sticker }, { quoted: mek });

        const secs = ((Date.now() - t0) / 1000).toFixed(1);
        await conn.sendMessage(from, {
            text:
                `✅ *${mono('STICKER READY')}*\n${LINE}\n\n` +
                `${mono('Size')} : ${mono(fmtSize(sticker.length))}\n` +
                `${mono('Time')} : ${mono(secs + 's')}` + FOOT
        }, { quoted: mek }).catch(() => {});

        if (loading?.key) await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

    } catch (error) {
        console.error('❌ VID2STICKER Error:', error.message);
        cooldowns.delete(userId); // failed → no cooldown penalty

        const errorMsg =
            `❌ *${mono('CONVERSION FAILED')}*\n${LINE}\n\n` +
            `${mono(truncate(error.message, 140))}\n\n` +
            `*${small('tips')}:*\n` +
            `• ${mono('Use a shorter video')}\n` +
            `• ${mono('Try mp4 / gif format')}\n` +
            `• ${mono('Try again in a moment')}` + FOOT;

        try {
            if (!loading?.key) throw new Error('no loading msg');
            await conn.sendMessage(from, { text: errorMsg, edit: loading.key });
        } catch (_) {
            await reply(errorMsg).catch(() => {});
        }
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
    } finally {
        if (locked) inProgress.delete(userId);
    }
});

// exported for tests only
module.exports = { isWebp, findUrlDeep, mono, small, localConvert };
