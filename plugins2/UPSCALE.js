// plugins/UPSCALE.js — 🎬 IMAGE UPSCALER (KCeY API)
// Reply to a photo → upscale to 2x / 4x
// API: api.kcey.online (/api/upscale?url=...&scale=4&key=...)

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');

let config = {};
try { config = require('../config') || {}; } catch (_) {}

// ============================================
// ===== SETTINGS =====
// ============================================
const HARDCODED_API_KEY = 'kcey_b1996245b13ef54fd0dc172be6b2177d1ab3';
const DEFAULT_SCALE = 4; // 2 or 4

const API_BASE = 'https://api.kcey.online/api/upscale';
const API_KEY = String(
    process.env.KCEY_API_KEY ||
    (config && config.KCEY_API_KEY) ||
    HARDCODED_API_KEY
);

// ============================================
// ===== LIMITS =====
// ============================================
const MAX_FILE_BYTES = 20 * 1024 * 1024;      // 20MB
const COOLDOWN_MS = 20 * 1000;                 // 20s per user
const MAX_CONCURRENT = 2;
const MAX_QUEUE = 5;
const TMP_DIR = path.join(os.tmpdir(), 'zeta-upscale');

try { fs.mkdirSync(TMP_DIR, { recursive: true }); } catch (_) {}
try {
    const now = Date.now();
    for (const f of fs.readdirSync(TMP_DIR)) {
        const fp = path.join(TMP_DIR, f);
        try { if (now - fs.statSync(fp).mtimeMs > 30 * 60 * 1000) fs.unlinkSync(fp); } catch (_) {}
    }
} catch (_) {}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';
const LINE = '━━━━━━━━━━━━━━━━━━';
const FOOTER = '⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ';

// ============================================
// ===== FONTS =====
// ============================================
const SMALL = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
    n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};
const small = (t) => Array.from(String(t)).map(ch => SMALL[ch.toLowerCase()] || ch).join('');
const mono = (text) => {
    const U = Array.from('𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉');
    const L = Array.from('𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣');
    const D = Array.from('𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿');
    return Array.from(String(text)).map(ch => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return U[c - 65];
        if (c >= 97 && c <= 122) return L[c - 97];
        if (c >= 48 && c <= 57) return D[c - 48];
        return ch;
    }).join('');
};

// ============================================
// ===== HELPERS =====
// ============================================
const truncate = (s, n) => {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
};
function fmtSize(bytes) {
    if (!bytes || bytes < 0) return 'Unknown';
    if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(2) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}
function rmQuiet(f) { try { if (f) fs.unlinkSync(f); } catch (_) {} }
function ensureDirSync(dir) { try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {} }

// ============================================
// ===== STATE =====
// ============================================
const cooldowns = new Map();
const busyUsers = new Set();

function coolLeft(user, ms) {
    const left = (cooldowns.get(user) || 0) + ms - Date.now();
    return left > 0 ? Math.ceil(left / 1000) : 0;
}
function coolSet(user) {
    if (cooldowns.size > 400) {
        const now = Date.now();
        for (const [k, t] of cooldowns) if (now - t > 120000) cooldowns.delete(k);
    }
    cooldowns.set(user, Date.now());
}

let activeJobs = 0;
const waiters = [];
function makeRelease() {
    let done = false;
    return () => {
        if (done) return;
        done = true;
        const next = waiters.shift();
        if (next) next(makeRelease());
        else activeJobs = Math.max(0, activeJobs - 1);
    };
}
function acquireSlot() {
    if (activeJobs < MAX_CONCURRENT) { activeJobs++; return Promise.resolve(makeRelease()); }
    if (waiters.length >= MAX_QUEUE) {
        return Promise.reject(new Error('Queue පිරිලා. ටිකකින් නැවත try කරන්න.'));
    }
    return new Promise(resolve => waiters.push(resolve));
}

// ============================================
// ===== MEDIA DOWNLOAD =====
// ============================================
async function downloadMedia(conn, mediaMsg, kind) {
    ensureDirSync(TMP_DIR);
    const ext = kind === 'image' ? 'jpg' : 'mp4';
    const dest = path.join(TMP_DIR, `in_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`);
    rmQuiet(dest);

    try {
        const stream = await conn.downloadMediaMessage(
            { message: { [kind === 'image' ? 'imageMessage' : 'videoMessage']: mediaMsg } },
            'buffer',
            {},
            {}
        );

        if (Buffer.isBuffer(stream)) {
            fs.writeFileSync(dest, stream);
        } else if (stream && typeof stream.pipe === 'function') {
            await new Promise((resolve, reject) => {
                const ws = fs.createWriteStream(dest);
                stream.pipe(ws);
                ws.on('finish', resolve);
                ws.on('error', reject);
                stream.on('error', reject);
            });
        } else {
            throw new Error('Media download failed');
        }

        const size = fs.statSync(dest).size;
        if (size < 100) throw new Error('Downloaded file empty');
        return { path: dest, bytes: size };
    } catch (e) {
        rmQuiet(dest);
        throw e;
    }
}

// ============================================
// ===== UPLOAD TO TEMP HOST =====
// ============================================
// KCeY API needs a URL. We use tmpfiles.org or 0x0.st as free temp host.
async function uploadToTempHost(filePath) {
    const fileBuf = fs.readFileSync(filePath);

    // Try 0x0.st first (reliable, no auth)
    try {
        const FormData = require('form-data');
        const form = new FormData();
        form.append('file', fileBuf, { filename: path.basename(filePath) });

        const res = await axios.post('https://0x0.st', form, {
            headers: { ...form.getHeaders(), 'User-Agent': UA },
            timeout: 60000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            validateStatus: () => true
        });

        if (res.status < 400 && typeof res.data === 'string' && res.data.trim().startsWith('http')) {
            return res.data.trim();
        }
    } catch (_) {}

    // Fallback: tmpfiles.org
    try {
        const FormData = require('form-data');
        const form = new FormData();
        form.append('file', fileBuf, { filename: path.basename(filePath) });

        const res = await axios.post('https://tmpfiles.org/api/v1/upload', form, {
            headers: { ...form.getHeaders(), 'User-Agent': UA },
            timeout: 60000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            validateStatus: () => true
        });

        if (res.status < 400 && res.data?.data?.url) {
            // convert to direct link
            return String(res.data.data.url).replace('tmpfiles.org/', 'tmpfiles.org/dl/');
        }
    } catch (_) {}

    // Fallback: catbox.moe
    try {
        const FormData = require('form-data');
        const form = new FormData();
        form.append('reqtype', 'fileupload');
        form.append('fileToUpload', fileBuf, { filename: path.basename(filePath) });

        const res = await axios.post('https://catbox.moe/user/api.php', form, {
            headers: { ...form.getHeaders(), 'User-Agent': UA },
            timeout: 60000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            validateStatus: () => true
        });

        if (res.status < 400 && typeof res.data === 'string' && res.data.trim().startsWith('http')) {
            return res.data.trim();
        }
    } catch (_) {}

    throw new Error('Temp upload failed. Host එකට connect වෙන්න බෑ.');
}

// ============================================
// ===== KCEY API =====
// ============================================
async function callUpscale(imageUrl, scale) {
    const res = await axios.get(API_BASE, {
        params: { url: imageUrl, scale: String(scale), key: API_KEY },
        timeout: 120000,
        maxRedirects: 10,
        responseType: 'arraybuffer',
        validateStatus: () => true,
        headers: {
            'User-Agent': UA,
            'Accept': 'image/*,application/json,*/*'
        }
    });

    const ct = String(res.headers['content-type'] || '').toLowerCase();
    const isJson = ct.includes('application/json') || ct.includes('text/');

    if (res.status >= 400) {
        let msg = `HTTP ${res.status}`;
        if (isJson) {
            try {
                const j = JSON.parse(Buffer.from(res.data).toString('utf8'));
                msg = j.message || j.error || msg;
            } catch (_) {}
        }
        const err = new Error('API: ' + truncate(typeof msg === 'string' ? msg : JSON.stringify(msg), 140));
        err.status = res.status;
        throw err;
    }

    // JSON response → contains URL
    if (isJson) {
        const txt = Buffer.from(res.data).toString('utf8');
        let j = null;
        try { j = JSON.parse(txt); } catch (_) {}
        if (j) {
            if (j.success === false) throw new Error('API: ' + (j.message || j.error || 'failed'));
            const url = j.url || j.result || j.output || j.image || j.data?.url || j.data?.result || j.data?.output;
            if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
                return { type: 'url', value: url };
            }
            if (typeof j.data === 'string' && /^https?:\/\//i.test(j.data)) {
                return { type: 'url', value: j.data };
            }
        }
        throw new Error('API response invalid: ' + truncate(txt, 100));
    }

    // Binary image response
    if (ct.startsWith('image/') || Buffer.isBuffer(res.data) && res.data.length > 1000) {
        const buf = Buffer.from(res.data);
        // check image magic bytes
        const isJpg = buf[0] === 0xFF && buf[1] === 0xD8;
        const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47;
        const isWebp = buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
        if (isJpg || isPng || isWebp) {
            return { type: 'buffer', value: buf, mime: ct || 'image/jpeg' };
        }
    }

    throw new Error('API එකෙන් image එකක් ලැබුණේ නෑ');
}

async function fetchResultAsBuffer(result) {
    if (result.type === 'buffer') return { buffer: result.value, mime: result.mime };
    if (result.type === 'url') {
        const res = await axios.get(result.value, {
            responseType: 'arraybuffer',
            timeout: 120000,
            maxRedirects: 10,
            validateStatus: () => true,
            headers: { 'User-Agent': UA, 'Accept': 'image/*' }
        });
        if (res.status >= 400) throw new Error(`Result download failed (HTTP ${res.status})`);
        const buf = Buffer.from(res.data);
        const ct = String(res.headers['content-type'] || 'image/jpeg').split(';')[0];
        if (!ct.startsWith('image/')) throw new Error('Result එක image එකක් නෙවෙයි');
        return { buffer: buf, mime: ct };
    }
    throw new Error('Unknown result type');
}

// ============================================
// ===== HELP =====
// ============================================
function helpText(prefix) {
    return (
        `🎬 *${mono('IMAGE UPSCALER')}*\n${LINE}\n\n` +
        `*${small('how to use')}:*\n` +
        `1️⃣ photo එකකට *reply* කරන්න\n` +
        `2️⃣ ${prefix}upscale type කරන්න\n\n` +
        `*${small('scales')}:*\n` +
        `• ${prefix}upscale       → 4x (default)\n` +
        `• ${prefix}upscale 2     → 2x\n` +
        `• ${prefix}upscale 4     → 4x\n\n` +
        `*${small('limits')}:*\n` +
        `• Max size : ${mono(fmtSize(MAX_FILE_BYTES))}\n` +
        `• Cooldown : ${mono(COOLDOWN_MS / 1000 + 's')}\n\n` +
        `*${small('aliases')}:* ${prefix}hd · ${prefix}4k · ${prefix}enhance` +
        `\n\n${FOOTER}`
    );
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'upscale',
    alias: ['hd', '4k', 'enhance', 'remini'],
    desc: '🎬 Upscale replied photo using KCeY API',
    category: 'tools',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, prefix: PX }) => {
    const prefix = PX || (config && config.PREFIX) || '.';
    const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];

    const react = (e) => conn.sendMessage(from, { react: { text: e, key: mek.key } }).catch(() => {});
    const edit = async (msg, text) => {
        try { if (msg?.key) await conn.sendMessage(from, { text, edit: msg.key }); } catch (_) {}
    };
    const del = async (msg) => {
        if (msg?.key) await conn.sendMessage(from, { delete: msg.key }).catch(() => {});
    };

    try {
        const words = (args || []).map(String).filter(Boolean);
        const first = (words[0] || '').toLowerCase();

        // ===== Help =====
        if (/^(help|h|\?)$/.test(first)) {
            return reply(helpText(prefix));
        }

        // ===== Parse scale =====
        let scale = DEFAULT_SCALE;
        if (words[0] && /^[24]$/.test(words[0])) {
            scale = parseInt(words[0], 10);
        }

        // ===== Get quoted media =====
        const ctxInfo = m.msg?.contextInfo || m.message?.extendedTextMessage?.contextInfo;
        if (!ctxInfo?.quotedMessage) {
            return reply(
                `❌ *${mono('NO MEDIA')}*\n${LINE}\n\n` +
                `Photo එකකට *reply* කරලා ${prefix}upscale කරන්න.\n\n` +
                `උදා: photo එකට reply → ${prefix}upscale 4` +
                `\n\n${FOOTER}`
            );
        }

        const qMsg = ctxInfo.quotedMessage;
        const imageMsg = qMsg.imageMessage;

        if (!imageMsg) {
            return reply(
                `❌ *${mono('NOT AN IMAGE')}*\n${LINE}\n\n` +
                `Reply කරපු එකේ photo එකක් නෑ.\n` +
                `(video, sticker, text වැඩ කරන්නේ නෑ)` +
                `\n\n${FOOTER}`
            );
        }

        // ===== Cooldown =====
        const left = coolLeft(userId, COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        if (busyUsers.has(userId)) return reply(`⏳ කලින් request එක තාම process වෙනවා.`);

        // ===== File size =====
        const fileSize = imageMsg.fileLength
            ? (typeof imageMsg.fileLength === 'number' ? imageMsg.fileLength : parseInt(imageMsg.fileLength, 10))
            : 0;
        if (fileSize > MAX_FILE_BYTES) {
            return reply(
                `❌ *${mono('FILE TOO BIG')}*\n${LINE}\n\n` +
                `Size : ${mono(fmtSize(fileSize))}\n` +
                `Max  : ${mono(fmtSize(MAX_FILE_BYTES))}` +
                `\n\n${FOOTER}`
            );
        }

        busyUsers.add(userId);
        coolSet(userId);

        await react('⏳');
        const loading = await reply(
            `🎬 *${mono('UPSCALING...')}*\n${LINE}\n\n` +
            `📊 Scale : ${mono(scale + 'x')}\n` +
            `⏳ Photo එක download කරනවා...`
        );

        let release = null;
        let localPath = null;

        try {
            release = await acquireSlot();

            // ===== Download from WhatsApp =====
            const dl = await downloadMedia(conn, imageMsg, 'image');
            localPath = dl.path;

            await edit(loading,
                `🎬 *${mono('UPSCALING...')}*\n${LINE}\n\n` +
                `📊 Scale : ${mono(scale + 'x')}\n` +
                `📦 Size : ${mono(fmtSize(dl.bytes))}\n` +
                `☁️ Upload කරනවා...`
            );

            // ===== Upload to temp host =====
            await react('📤');
            const imageUrl = await uploadToTempHost(localPath);

            await edit(loading,
                `🎬 *${mono('UPSCALING...')}*\n${LINE}\n\n` +
                `📊 Scale : ${mono(scale + 'x')}\n` +
                `📦 Size : ${mono(fmtSize(dl.bytes))}\n` +
                `🎨 AI එකෙන් upscale කරනවා...`
            );

            // ===== Call KCeY API =====
            await react('🎨');
            const result = await callUpscale(imageUrl, scale);
            const final = await fetchResultAsBuffer(result);

            // ===== Send back =====
            const caption =
                `✅ *${mono('UPSCALE DONE')}*\n${LINE}\n\n` +
                `📊 Scale : ${mono(scale + 'x')}\n` +
                `📦 Size : ${mono(fmtSize(final.buffer.length))}\n\n` +
                `${FOOTER}`;

            await conn.sendMessage(from, {
                image: final.buffer,
                mimetype: final.mime || 'image/jpeg',
                caption
            }, { quoted: mek });

            await del(loading);
            await react('✅');

        } catch (e) {
            console.error('[UPSCALE] error:', e.message);
            let msg = e.message || 'Unknown error';
            if (e.status === 401 || e.status === 403) msg = 'API key එක වැරදි හෝ expire';
            else if (e.status === 429) msg = 'Rate limit — ටිකකින් නැවත try කරන්න';
            else if (/ENOTFOUND|ETIMEDOUT|ECONNREFUSED/.test(msg)) msg = 'Network error — internet check කරන්න';

            await edit(loading,
                `❌ *${mono('FAILED')}*\n${LINE}\n\n${mono(truncate(msg, 150))}\n\n${FOOTER}`
            ).catch(() => {});
            await react('❌');
        } finally {
            rmQuiet(localPath);
            if (release) release();
            busyUsers.delete(userId);
        }

    } catch (error) {
        console.error('❌ UPSCALE outer error:', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

module.exports = {
    helpText,
    callUpscale,
    uploadToTempHost
};
