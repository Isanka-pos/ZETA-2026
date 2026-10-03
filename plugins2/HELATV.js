// plugins2/HELAFLIX-TV.js — 📺 HELAFLIX TV SERIES (v8 · SEARCH & DOWNLOAD)
// API : api.chamindu.site (/api/v1/movies/helaflix/tv/{search|info|dl})
//
// Clean version — ONLY search & download. No store, no alerts, no zip, no discovery.
// Settings are hardcoded below (ENV optional, auto-overrides if present).

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pipeline } = require('stream/promises');
const { spawnSync, spawn } = require('child_process');
const config = require('../config') || {};

// ============================================
// ===== 👇 HARDCODED SETTINGS (මෙතනින් වෙනස් කරන්න) 👇 =====
// ============================================
const HARDCODED_API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const HARDCODED_BUTTON_MODE = 'auto';      // 'auto' | 'menu' | 'native' | 'legacy' | 'text'
const HARDCODED_SEND_AS = 'document';      // 'document' | 'video'

// ============================================
// ===== Priority: ENV → config.js → hardcoded =====
// ============================================
const API_BASE = 'https://api.chamindu.site/api/v1/movies/helaflix/tv';

const API_KEY = String(
    process.env.CHAMINDU_API_KEY ||
    (config && config.CHAMINDU_API_KEY) ||
    HARDCODED_API_KEY
);
const BUTTON_MODE = String(
    process.env.HELATV_BUTTON_MODE ||
    (config && config.HELATV_BUTTON_MODE) ||
    HARDCODED_BUTTON_MODE
).toLowerCase();
const DEFAULT_SEND_AS = String(
    process.env.HELATV_SEND_AS ||
    (config && config.HELATV_SEND_AS) ||
    HARDCODED_SEND_AS
).toLowerCase();

// ============================================
// ===== LIMITS & INTERNALS =====
// ============================================
const MAX_FILE_BYTES = 1500 * 1024 * 1024;
const MAX_CONCURRENT = 2;
const MAX_QUEUE = 6;
const DL_RETRIES = 3;
const STALL_MS = 60 * 1000;
const PROGRESS_EVERY_MS = 8 * 1000;
const PENDING_TTL_MS = 10 * 60 * 1000;
const PENDING_MAX = 200;
const SEARCH_COOLDOWN_MS = 4 * 1000;
const DL_COOLDOWN_MS = 15 * 1000;
const MAX_SEARCH_SHOW = 15;
const EP_CHUNK = 10;

const CACHE_TTL = {
    search: 10 * 60 * 1000,
    info: 10 * 60 * 1000,
    dl: 3 * 60 * 1000
};
const CACHE_MAX = 120;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

const TMP_DIR = path.join(os.tmpdir(), 'zeta-helatv');
try { fs.mkdirSync(TMP_DIR, { recursive: true }); } catch (_) {}
try {
    const now = Date.now();
    for (const f of fs.readdirSync(TMP_DIR)) {
        const fp = path.join(TMP_DIR, f);
        try { if (now - fs.statSync(fp).mtimeMs > 30 * 60 * 1000) fs.unlinkSync(fp); } catch (_) {}
    }
} catch (_) {}

// ============================================
// ===== FONTS =====
// ============================================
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
const SMALL = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
    n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};
const small = (t) => Array.from(String(t)).map(ch => SMALL[ch.toLowerCase()] || ch).join('');

const LINE = '━━━━━━━━━━━━━━━━━━';
const FOOTER = `⚡ ${small('powered by zeta-md')} • ${small('helaflix tv v8')}`;
const FOOT = `\n\n${FOOTER}`;

// ============================================
// ===== HELPERS =====
// ============================================
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const truncate = (s, n) => {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
};
function fmtSize(bytes) {
    if (!bytes || bytes < 0) return 'Unknown';
    if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2) + ' GB';
    if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}
function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec));
    if (sec >= 3600) return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m`;
    if (sec >= 60) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
    return `${sec}s`;
}
function bar(pct) {
    const full = Math.max(0, Math.min(10, Math.round(pct / 10)));
    return '▰'.repeat(full) + '▱'.repeat(10 - full);
}
function safeName(s) {
    return String(s || 'episode').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, 80) || 'episode';
}
function isHttpUrl(s) {
    try { const u = new URL(String(s)); return u.protocol === 'http:' || u.protocol === 'https:'; }
    catch (_) { return false; }
}
function isGoogleHost(u) {
    try {
        const h = new URL(u).hostname;
        return /(^|\.)google\.com$/.test(h) || /(^|\.)googleusercontent\.com$/.test(h);
    } catch (_) { return false; }
}
function decodeHtml(s) {
    return String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&#x3D;/gi, '=').replace(/&#61;/g, '=');
}
const MIME = { mp4: 'video/mp4', mkv: 'video/x-matroska', webm: 'video/webm', avi: 'video/x-msvideo' };
function detectExt(res) {
    const cd = String(res.headers['content-disposition'] || '');
    const m = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    if (m) {
        const e = path.extname(decodeURIComponent(m[1])).slice(1).toLowerCase();
        if (MIME[e]) return e;
    }
    const ct = String(res.headers['content-type'] || '').toLowerCase();
    if (ct.includes('matroska')) return 'mkv';
    if (ct.includes('webm')) return 'webm';
    if (ct.includes('x-msvideo')) return 'avi';
    return 'mp4';
}
function rmQuiet(f) { try { if (f) fs.unlinkSync(f); } catch (_) {} }
function epNum(ep) {
    const n = Number(ep && ep.episode_number);
    return Number.isFinite(n) ? String(n).padStart(2, '0') : '??';
}

// ============================================
// ===== OPTIONAL DEP (ffmpeg) =====
// ============================================
let FFMPEG_OK = null;
function hasFfmpeg() {
    if (FFMPEG_OK !== null) return FFMPEG_OK;
    try {
        const r = spawnSync('ffmpeg', ['-version'], { timeout: 3000, stdio: 'ignore' });
        FFMPEG_OK = r.status === 0;
    } catch (_) { FFMPEG_OK = false; }
    return FFMPEG_OK;
}

// ============================================
// ===== STATE =====
// ============================================
const pending = new Map();
const cooldowns = new Map();
const busyUsers = new Set();
const cache = new Map();

function setPending(key, state) {
    const old = pending.get(key);
    if (old?.timer) clearTimeout(old.timer);
    if (pending.size >= PENDING_MAX && !pending.has(key)) {
        const firstK = pending.keys().next().value;
        const f = pending.get(firstK);
        if (f?.timer) clearTimeout(f.timer);
        pending.delete(firstK);
    }
    state.timer = setTimeout(() => pending.delete(key), PENDING_TTL_MS);
    if (state.timer.unref) state.timer.unref();
    pending.set(key, state);
}
function coolLeft(kind, user, ms) {
    const left = (cooldowns.get(`${kind}:${user}`) || 0) + ms - Date.now();
    return left > 0 ? Math.ceil(left / 1000) : 0;
}
function coolSet(kind, user) {
    if (cooldowns.size > 400) {
        const now = Date.now();
        for (const [k, t] of cooldowns) if (now - t > 60000) cooldowns.delete(k);
    }
    cooldowns.set(`${kind}:${user}`, Date.now());
}

let activeDownloads = 0;
const waiters = [];
function makeRelease() {
    let done = false;
    return () => {
        if (done) return;
        done = true;
        const next = waiters.shift();
        if (next) next(makeRelease());
        else activeDownloads = Math.max(0, activeDownloads - 1);
    };
}
function queuePosition() { return activeDownloads >= MAX_CONCURRENT ? waiters.length + 1 : 0; }
function acquireSlot() {
    if (activeDownloads < MAX_CONCURRENT) { activeDownloads++; return Promise.resolve(makeRelease()); }
    if (waiters.length >= MAX_QUEUE) {
        return Promise.reject(Object.assign(new Error('Download queue පිරිලා. විනාඩියකින් නැවත try කරන්න.'), { code: 'QUEUE_FULL' }));
    }
    return new Promise(resolve => waiters.push(resolve));
}

// ============================================
// ===== API =====
// ============================================
async function apiRaw(endpoint, q) {
    let lastErr = null;
    for (let i = 0; i < 2; i++) {
        try {
            const res = await axios.get(`${API_BASE}/${endpoint}`, {
                params: { q, api_key: API_KEY },
                timeout: 45000,
                validateStatus: () => true,
                headers: { 'User-Agent': UA, 'Accept': 'application/json' }
            });
            const d = res.data;
            if (res.status >= 400 || !d || typeof d !== 'object' || d.status === false) {
                const msg = (d && (d.message || d.error)) || `HTTP ${res.status}`;
                const err = new Error('API: ' + truncate(typeof msg === 'string' ? msg : JSON.stringify(msg), 90));
                err.noRetry = res.status >= 400 && res.status < 500;
                throw err;
            }
            return d.data;
        } catch (e) {
            lastErr = e;
            if (e.noRetry) break;
            if (i === 0) await sleep(1200);
        }
    }
    throw lastErr || new Error('API request failed');
}
async function api(endpoint, q) {
    const k = `${endpoint}:${q}`;
    const hit = cache.get(k);
    if (hit && Date.now() - hit.t < (CACHE_TTL[endpoint] || 60000)) return hit.v;
    const v = await apiRaw(endpoint, q);
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(k, { t: Date.now(), v });
    return v;
}

// ============================================
// ===== DOWNLOAD =====
// ============================================
async function readLimited(stream, limit) {
    const chunks = [];
    let n = 0;
    for await (const c of stream) {
        chunks.push(c);
        n += c.length;
        if (n >= limit) { stream.destroy(); break; }
    }
    return Buffer.concat(chunks).toString('utf8');
}
function parseConfirmUrl(html, baseUrl) {
    try {
        const form = html.match(/<form[^>]+action="([^"]+)"[^>]*>([\s\S]*?)<\/form>/i);
        if (form) {
            const u = new URL(decodeHtml(form[1]), baseUrl);
            for (const tag of form[2].match(/<input\b[^>]*>/gi) || []) {
                const name = tag.match(/\bname="([^"]*)"/i);
                const val = tag.match(/\bvalue="([^"]*)"/i);
                if (name) u.searchParams.set(decodeHtml(name[1]), val ? decodeHtml(val[1]) : '');
            }
            return u.toString();
        }
        const href = html.match(/href="(\/uc\?export=download[^"]+)"/i);
        if (href) return new URL(decodeHtml(href[1]), baseUrl).toString();
    } catch (_) {}
    return null;
}
async function openStream(url, depth = 0, extra = {}) {
    let target = url;
    if (depth === 0 && isGoogleHost(target) && !/[?&]confirm=/.test(target)) {
        target += (target.includes('?') ? '&' : '?') + 'confirm=t';
    }
    const res = await axios.get(target, {
        responseType: 'stream', timeout: 60000, maxRedirects: 5,
        validateStatus: () => true,
        headers: Object.assign({ 'User-Agent': UA, 'Accept': '*/*' }, extra)
    });
    if (res.status >= 400) {
        res.data.destroy();
        const err = new Error(`File server returned HTTP ${res.status}`);
        err.status = res.status;
        err.fatal = res.status >= 400 && res.status < 500 && res.status !== 416 && res.status !== 429;
        throw err;
    }
    const ctype = String(res.headers['content-type'] || '').toLowerCase();
    if (ctype.includes('text/html')) {
        const html = await readLimited(res.data, 300 * 1024);
        if (/quota exceeded|too many users|download quota/i.test(html)) {
            throw Object.assign(new Error('Google Drive download quota exceeded — පස්සේ try කරන්න'), { fatal: true });
        }
        if (depth < 2) {
            const next = parseConfirmUrl(html, target);
            if (next) return openStream(next, depth + 1, extra);
        }
        throw Object.assign(new Error('Download link blocked / expired (HTML page returned)'), { fatal: true });
    }
    return res;
}
async function downloadToFile(url, dest, onProgress) {
    let got = 0, total = 0, ext = 'mp4', lastErr = null;
    rmQuiet(dest);
    for (let attempt = 0; attempt <= DL_RETRIES; attempt++) {
        let watchdog = null;
        try {
            const res = await openStream(url, 0, got > 0 ? { Range: `bytes=${got}-` } : {});
            let append = got > 0;
            if (append && res.status !== 206) { got = 0; append = false; }
            if (res.status === 206) {
                const m = String(res.headers['content-range'] || '').match(/\/(\d+)$/);
                if (m) total = parseInt(m[1], 10);
            } else {
                total = parseInt(res.headers['content-length'] || '0', 10) || 0;
            }
            if (attempt === 0) ext = detectExt(res);
            if (total > MAX_FILE_BYTES) {
                res.data.destroy();
                throw Object.assign(new Error(`File too large (${fmtSize(total)})`), { code: 'TOO_BIG', size: total, fatal: true });
            }
            let lastData = Date.now();
            watchdog = setInterval(() => {
                if (Date.now() - lastData > STALL_MS) res.data.destroy(new Error('Download stalled'));
            }, 5000);
            res.data.on('data', (c) => {
                got += c.length;
                lastData = Date.now();
                if (got > MAX_FILE_BYTES) {
                    res.data.destroy(Object.assign(new Error('File exceeds size limit'), { code: 'TOO_BIG', size: got, fatal: true }));
                }
                if (onProgress) { try { onProgress(got, total, attempt); } catch (_) {} }
            });
            await pipeline(res.data, fs.createWriteStream(dest, { flags: append ? 'a' : 'w' }));
            clearInterval(watchdog);
            if (total && got < total) throw new Error('Download incomplete (connection dropped)');
            if (got < 1024) throw Object.assign(new Error('Downloaded file is empty'), { fatal: true });
            return { bytes: got, ext };
        } catch (e) {
            lastErr = e;
            if (watchdog) clearInterval(watchdog);
            if (e.fatal || e.code === 'TOO_BIG' || attempt === DL_RETRIES) throw e;
            await sleep(2000 * (attempt + 1));
            try { got = e.status === 416 ? 0 : fs.statSync(dest).size; } catch (_) { got = 0; }
        }
    }
    throw lastErr || new Error('Download failed');
}

// ============================================
// ===== OPTIONAL HELPERS =====
// ============================================
async function downloadBuffer(url, maxBytes = 5 * 1024 * 1024, timeoutMs = 20000) {
    try {
        if (!isHttpUrl(url)) return null;
        const res = await axios.get(url, {
            responseType: 'arraybuffer', timeout: timeoutMs, maxRedirects: 5,
            maxContentLength: maxBytes, validateStatus: () => true,
            headers: { 'User-Agent': UA }
        });
        if (res.status >= 400) return null;
        const buf = Buffer.from(res.data);
        if (!buf.length || buf.length > maxBytes) return null;
        return buf;
    } catch (e) {
        console.error('[HELATV] downloadBuffer (safe):', e.message);
        return null;
    }
}
async function extractMp3(srcPath, dstPath) {
    if (!hasFfmpeg()) return null;
    return new Promise((resolve) => {
        try {
            const p = spawn('ffmpeg', ['-y', '-i', srcPath, '-vn', '-acodec', 'libmp3lame', '-ab', '128k', dstPath], { stdio: 'ignore' });
            const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (_) {} resolve(null); }, 5 * 60 * 1000);
            p.on('error', () => { clearTimeout(t); resolve(null); });
            p.on('close', (code) => {
                clearTimeout(t);
                try { if (code === 0 && fs.existsSync(dstPath) && fs.statSync(dstPath).size > 1024) return resolve(dstPath); } catch (_) {}
                resolve(null);
            });
        } catch (e) { console.error('[HELATV] extractMp3 (safe):', e.message); resolve(null); }
    });
}
async function attachThumbnail(srcPath, posterPath, outPath) {
    if (!hasFfmpeg()) return null;
    return new Promise((resolve) => {
        try {
            const p = spawn('ffmpeg', ['-y', '-i', srcPath, '-i', posterPath,
                '-map', '0', '-map', '1', '-c', 'copy',
                '-disposition:v:1', 'attached_pic', outPath], { stdio: 'ignore' });
            const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (_) {} resolve(null); }, 90 * 1000);
            p.on('error', () => { clearTimeout(t); resolve(null); });
            p.on('close', (code) => {
                clearTimeout(t);
                try { if (code === 0 && fs.existsSync(outPath) && fs.statSync(outPath).size > 1024) return resolve(outPath); } catch (_) {}
                resolve(null);
            });
        } catch (e) { console.error('[HELATV] attachThumbnail (safe):', e.message); resolve(null); }
    });
}
function findSubtitleUrl(obj, wantLang) {
    if (!obj || typeof obj !== 'object') return null;
    try {
        const keys = ['subtitles', 'subtitle', 'subs', 'captions', 'captions_list'];
        for (const k of keys) {
            const v = obj[k];
            if (!v) continue;
            if (typeof v === 'string' && isHttpUrl(v)) return v;
            if (Array.isArray(v)) {
                for (const it of v) {
                    if (typeof it === 'string' && isHttpUrl(it)) return it;
                    if (it && typeof it === 'object') {
                        const lang = String(it.language || it.lang || it.label || '').toLowerCase();
                        const url = it.url || it.link || it.file;
                        if (typeof url === 'string' && isHttpUrl(url) && (!wantLang || lang.includes(wantLang))) return url;
                    }
                }
            }
            if (typeof v === 'object' && !Array.isArray(v)) {
                for (const lang of Object.keys(v)) {
                    const url = v[lang];
                    if (typeof url === 'string' && isHttpUrl(url) && (!wantLang || lang.toLowerCase().includes(wantLang))) return url;
                }
            }
        }
    } catch (_) {}
    return null;
}
function parseEpisodeFlags(flags) {
    const o = {};
    const fl = Array.isArray(flags) ? flags : [];
    if (fl.some(x => /^(l|link|url)$/.test(x))) o.linkOnly = true;
    if (fl.includes('video')) o.sendAs = 'video';
    else if (fl.some(x => /^(doc|document|file)$/.test(x))) o.sendAs = 'document';
    for (const q of ['480p', '720p', '1080p', '2160p', '4k']) {
        if (fl.includes(q)) { o.quality = q; break; }
    }
    if (fl.some(x => /^(audio|mp3|song)$/.test(x))) o.audio = true;
    if (fl.some(x => /^(thumb|poster|cover)$/.test(x))) o.thumb = true;
    const si = fl.indexOf('sub');
    if (si >= 0) {
        const nx = fl[si + 1];
        if (nx && /^(si|sin|sinhala|en|eng|english)$/.test(nx)) o.sub = nx.slice(0, 2);
        else o.sub = true;
    }
    if (fl.indexOf('subs') >= 0) o.sub = true;
    return o;
}

// ============================================
// ===== BUTTON ENGINE =====
// ============================================
async function sendMenuButtons(conn, from, mek, spec) {
    const btns = [];
    for (const b of spec.buttons) {
        if (b.type === 'reply') {
            btns.push({ buttonId: b.id, buttonText: { displayText: truncate(b.text, 25) }, type: 1 });
        } else if (b.type === 'url') {
            btns.push({ buttonId: b.url, buttonText: { displayText: truncate(b.text, 25) }, type: 2, url: b.url });
        } else if (b.type === 'copy') {
            btns.push({ buttonId: b.code, buttonText: { displayText: truncate(b.text, 25) }, type: 1 });
        } else if (b.type === 'list') {
            const rows = [];
            for (const s of b.sections) for (const r of s.rows) rows.push(r);
            for (const r of rows.slice(0, 3)) {
                btns.push({ buttonId: r.id, buttonText: { displayText: truncate(r.title, 25) }, type: 1 });
            }
        }
    }
    if (!btns.length) throw new Error('no buttons');
    const buildPayload = (buttons) => {
        const hasImage = spec.image && isHttpUrl(spec.image);
        if (hasImage) return { image: { url: spec.image }, caption: spec.text, footer: spec.footer || FOOTER, buttons, headerType: 4 };
        return { text: spec.text, footer: spec.footer || FOOTER, buttons, headerType: 1 };
    };
    let lastErr = null;
    const limits = [btns.length, 5, 3].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
    for (const lim of limits) {
        try { return await conn.sendMessage(from, buildPayload(btns.slice(0, lim)), { quoted: mek }); }
        catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('menu-style buttons failed');
}

let baileysLib = null;
function getBaileys() {
    if (baileysLib !== null) return baileysLib || null;
    for (const name of ['@whiskeysockets/baileys', 'baileys', '@adiwajshing/baileys']) {
        try { baileysLib = require(name); return baileysLib; } catch (_) {}
    }
    baileysLib = false; return null;
}
function toNativeButtons(buttons) {
    const out = [];
    for (const b of buttons) {
        if (b.type === 'reply') {
            out.push({ name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: truncate(b.text, 25), id: b.id }) });
        } else if (b.type === 'list') {
            out.push({ name: 'single_select', buttonParamsJson: JSON.stringify({
                title: truncate(b.title, 25),
                sections: b.sections.map(s => ({
                    title: truncate(s.title, 24),
                    rows: s.rows.map(r => ({ header: '', title: truncate(r.title, 60), description: truncate(r.description || '', 72), id: r.id }))
                }))
            }) });
        } else if (b.type === 'url') {
            out.push({ name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: truncate(b.text, 25), url: b.url, merchant_url: b.url }) });
        } else if (b.type === 'copy') {
            out.push({ name: 'cta_copy', buttonParamsJson: JSON.stringify({ display_text: truncate(b.text, 25), copy_code: b.code }) });
        }
    }
    return out;
}
async function sendNative(conn, from, mek, spec, withImage) {
    const B = getBaileys();
    if (!B || typeof conn.relayMessage !== 'function') throw new Error('native unavailable');
    const { generateWAMessageFromContent, proto, prepareWAMessageMedia } = B;
    let header = { title: '', subtitle: '', hasMediaAttachment: false };
    if (withImage && spec.image && isHttpUrl(spec.image)) {
        const media = await prepareWAMessageMedia({ image: { url: spec.image } }, { upload: conn.waUploadToServer });
        header = { title: '', subtitle: '', hasMediaAttachment: true, imageMessage: media.imageMessage };
    }
    const IM = proto.Message.InteractiveMessage;
    const content = { viewOnceMessage: { message: {
        messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
        interactiveMessage: IM.create({
            body: IM.Body.create({ text: spec.text }),
            footer: IM.Footer.create({ text: spec.footer || FOOTER }),
            header: IM.Header.create(header),
            nativeFlowMessage: IM.NativeFlowMessage.create({ buttons: toNativeButtons(spec.buttons), messageParamsJson: '' })
        })
    } } };
    const msg = generateWAMessageFromContent(from, content, { quoted: mek, userJid: conn.user?.id });
    await conn.relayMessage(from, msg.message, { messageId: msg.key.id });
    return msg;
}
async function sendLegacy(conn, from, mek, spec, withImage) {
    const list = spec.buttons.find(b => b.type === 'list');
    if (list) {
        return conn.sendMessage(from, {
            text: spec.text, footer: spec.footer || FOOTER, title: '',
            buttonText: truncate(list.title, 20),
            sections: list.sections.map(s => ({ title: truncate(s.title, 24), rows: s.rows.map(r => ({
                title: truncate(r.title, 24), description: truncate(r.description || '', 72), rowId: r.id
            })) }))
        }, { quoted: mek });
    }
    const replies = spec.buttons.filter(b => b.type === 'reply').slice(0, 3);
    if (!replies.length) throw new Error('no legacy buttons');
    const buttons = replies.map(b => ({ buttonId: b.id, buttonText: { displayText: truncate(b.text, 20) }, type: 1 }));
    if (withImage && spec.image && isHttpUrl(spec.image)) {
        return conn.sendMessage(from, { image: { url: spec.image }, caption: spec.text, footer: spec.footer || FOOTER, buttons, headerType: 4 }, { quoted: mek });
    }
    return conn.sendMessage(from, { text: spec.text, footer: spec.footer || FOOTER, buttons, headerType: 1 }, { quoted: mek });
}
async function sendPlain(conn, from, mek, spec) {
    let text = spec.text;
    const cmds = spec.buttons.filter(b => b.type === 'reply');
    if (cmds.length) text += `\n\n⌨️ *${small('quick commands')}:*\n` + cmds.map(b => `• ${b.text} → ${b.id}`).join('\n');
    const lists = spec.buttons.filter(b => b.type === 'list');
    for (const L of lists) {
        const rows = [];
        for (const s of L.sections) for (const r of s.rows) rows.push(r);
        if (rows.length) text += `\n\n📋 *${small('or type')}:*\n` + rows.map(r => `• ${r.title}`).join('\n');
    }
    text += `\n\n${spec.footer || FOOTER}`;
    if (spec.image && isHttpUrl(spec.image)) {
        try { return await conn.sendMessage(from, { image: { url: spec.image }, caption: text }, { quoted: mek }); } catch (_) {}
    }
    return conn.sendMessage(from, { text }, { quoted: mek });
}
async function sendUI(conn, from, mek, spec) {
    const hasList = spec.buttons.some(b => b.type === 'list');
    const hasImage = spec.image && isHttpUrl(spec.image);
    let chain;
    if (BUTTON_MODE === 'text') chain = ['plain'];
    else if (BUTTON_MODE === 'menu') chain = ['menu', 'plain'];
    else if (BUTTON_MODE === 'native') chain = ['native', 'menu', 'plain'];
    else if (BUTTON_MODE === 'legacy') chain = ['legacy', 'menu', 'plain'];
    else if (hasList) chain = ['native', 'menu', 'legacy', 'plain'];
    else chain = ['menu', 'native', 'legacy', 'plain'];

    for (const mode of chain) {
        try {
            if (mode === 'menu') return await sendMenuButtons(conn, from, mek, spec);
            if (mode === 'native') {
                try { return await sendNative(conn, from, mek, spec, true); }
                catch (e) {
                    if (hasImage) { try { return await sendNative(conn, from, mek, spec, false); } catch (_) {} }
                    throw e;
                }
            }
            if (mode === 'legacy') {
                try { return await sendLegacy(conn, from, mek, spec, true); }
                catch (e) {
                    if (hasImage) { try { return await sendLegacy(conn, from, mek, spec, false); } catch (_) {} }
                    throw e;
                }
            }
            return await sendPlain(conn, from, mek, spec);
        } catch (e) { console.error(`[HELATV] ${mode} send failed:`, e.message); }
    }
    return null;
}

// ============================================
// ===== TEXT BUILDERS =====
// ============================================
function helpText(prefix) {
    return (
        `📺 *${mono('HELAFLIX TV')}* ${small('v8')}\n${LINE}\n\n` +
        `*${small('usage')}:*\n` +
        `• ${prefix}helatv <name>       → search\n` +
        `• ${prefix}helatv <n>          → pick series / episode\n` +
        `• ${prefix}helatv <n> link     → direct link\n` +
        `• ${prefix}helatv <n> video    → send as video\n` +
        `• ${prefix}helatv <n> 720p     → pick quality\n` +
        `• ${prefix}helatv <n> audio    → mp3 (ffmpeg)\n` +
        `• ${prefix}helatv <n> sub si   → + subtitle\n` +
        `• ${prefix}helatv <n> thumb    → + poster\n\n` +
        `*${small('navigation')}:*\n` +
        `• ${prefix}helatv list  ·  last\n\n` +
        `*${small('example')}:*\n` +
        `• ${prefix}helatv wolfblood\n` +
        `• ${prefix}helatv 1\n` +
        `• ${prefix}helatv 5\n\n` +
        `*${small('notes')}:*\n` +
        `• Session ${PENDING_TTL_MS / 60000}m · Cooldown ${DL_COOLDOWN_MS / 1000}s\n` +
        `• ${fmtSize(MAX_FILE_BYTES)} ට වැඩි files → link only\n` +
        `• Auto-resume ♻️` + FOOT
    );
}
function searchText(query, items) {
    const shown = items.slice(0, MAX_SEARCH_SHOW);
    let t = `🔎 *${mono('SEARCH RESULTS')}*\n${LINE}\n\n` +
        `${mono('Query')} : ${mono(truncate(query, 40))}\n` +
        `${mono('Found')} : ${mono(String(items.length))}\n\n`;
    shown.forEach((it, i) => {
        const cats = Array.isArray(it.categories) && it.categories.length ? `\n    ┗ ${truncate(it.categories.join(' • '), 40)}` : '';
        t += `*${i + 1}.* ${truncate(it.title || 'Unknown', 60)}${cats}\n`;
    });
    t += `\n👇 *Select Series* බටන් එකෙන් තෝරන්න`;
    return t;
}
function seriesText(state, withInfo) {
    const info = state.info || {};
    const eps = state.episodes;
    let t = '';
    if (withInfo) {
        t += `📺 *${mono('SERIES INFO')}*\n${LINE}\n\n` +
            `🎬 *${truncate(info.title || state.title || 'Unknown', 70)}*\n\n` +
            (info.year ? `${mono('Year')} : ${mono(String(info.year))}\n` : '') +
            (info.imdb_rating ? `${mono('IMDb')} : ⭐ ${mono(String(info.imdb_rating))}\n` : '') +
            (info.quality ? `${mono('Quality')} : ${mono(String(info.quality))}\n` : '') +
            (info.language ? `${mono('Language')} : ${truncate(info.language, 30)}\n` : '') +
            `${mono('Episodes')} : ${mono(String(eps.length))}\n`;
        if (info.description) t += `\n📝 ${truncate(info.description, 260)}\n`;
        if (info.trailer) t += `\n🎞️ ${mono('Trailer')} : ${info.trailer}\n`;
        t += `\n`;
    } else {
        t += `🎞️ *${mono('EPISODE LIST')}*\n${LINE}\n\n📺 *${truncate(state.title, 60)}*\n\n`;
    }
    t += `${mono('Total Episodes')} : ${mono(String(eps.length))}\n`;
    if (eps.length) t += `${mono('Range')} : Ep ${mono(epNum(eps[0]))} - ${mono(epNum(eps[eps.length - 1]))}\n`;
    t += `\n👇 *Select Episode* බටන් එකෙන් තෝරන්න`;
    return t;
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'helatv',
    desc: '📺 Helaflix TV series search & episode download (v8)',
    category: 'download',
    react: '📺',
    dontAddCommandList: true,
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    const prefix = (config && config.PREFIX) || '.';
    const P = (sub) => `${prefix}helatv ${sub}`;
    const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];
    const key = `${from}:${userId}`;
    const words = (args || []).map(String).filter(Boolean);
    const first = words[0] || '';
    const sub = first.toLowerCase();
    const flags = words.slice(1).map(w => w.toLowerCase());

    const react = (e) => conn.sendMessage(from, { react: { text: e, key: mek.key } }).catch(() => {});
    const edit = async (msg, text) => {
        try { if (msg?.key) await conn.sendMessage(from, { text, edit: msg.key }); } catch (_) {}
    };
    const del = async (msg) => { if (msg?.key) await conn.sendMessage(from, { delete: msg.key }).catch(() => {}); };
    const fail = async (loading, text) => {
        if (loading?.key) {
            try { await conn.sendMessage(from, { text, edit: loading.key }); return; } catch (_) {}
        }
        await reply(text).catch(() => {});
    };
    const finishWith = async (loading, spec) => {
        const sent = await sendUI(conn, from, mek, spec);
        if (sent) await del(loading);
        else if (loading) await fail(loading, spec.text + FOOT);
        else await reply(spec.text + FOOT).catch(() => {});
        return sent;
    };

    // ---------- EPISODE LIST RENDERER ----------
    const showEpisodes = async (state, withInfo, loading) => {
        if (!state || !Array.isArray(state.episodes) || !state.episodes.length) {
            return fail(loading, `❌ *${mono('NO EPISODES')}*\n${LINE}\n\nමේ series එකට episodes හම්බුණේ නෑ.`);
        }
        setPending(key, state);
        const eps = state.episodes;
        const sections = [];
        for (let i = 0; i < eps.length; i += EP_CHUNK) {
            const chunk = eps.slice(i, i + EP_CHUNK);
            if (!chunk.length) continue;
            sections.push({
                title: `Episodes ${epNum(chunk[0])} - ${epNum(chunk[chunk.length - 1])}`,
                rows: chunk.map(ep => ({
                    id: P(String(ep.episode_number)),
                    title: `Episode ${epNum(ep)}`,
                    description: [ep.runtime, ep.quality, ep.size].filter(Boolean).join(' • ') || 'Download'
                }))
            });
        }
        const buttons = [{ type: 'list', title: '🎞️ Select Episode', sections }];
        const spec = { text: seriesText(state, withInfo), footer: FOOTER, buttons };
        if (withInfo) spec.image = state.info?.thumbnail || state.thumb || null;
        return finishWith(loading, spec);
    };

    // ---------- SERIES PICKER ----------
    const handleSeries = async (state, n) => {
        if (!state || !Array.isArray(state.items)) return;
        const maxN = Math.min(state.items.length, MAX_SEARCH_SHOW);
        if (n < 1 || n > maxN) return reply(`❌ වැරදි number එකක්. 1 - ${maxN} අතර දෙන්න.`);
        const left = coolLeft('search', userId, SEARCH_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        coolSet('search', userId);
        const picked = state.items[n - 1];
        if (!picked || !picked.link) return reply(`❌ Result එකේ link එකක් නෑ.`);
        await react('⏳');
        const loading = await reply(`📡 *${mono('LOADING SERIES...')}*\n${LINE}\n\n${truncate(picked.title, 60)}`);
        try {
            const info = await api('info', picked.link);
            let episodes = (Array.isArray(info?.episodes) ? info.episodes : []).filter(e => e && e.download_page_url);
            if (!episodes.length) throw new Error('Episodes කිසිවක් හම්බුණේ නෑ');
            episodes = episodes.map((e, i) => {
                const num = Number(e.episode_number);
                return Object.assign({}, e, { episode_number: Number.isFinite(num) && num > 0 ? num : i + 1 });
            }).sort((a, b) => a.episode_number - b.episode_number);
            const st = {
                type: 'episodes',
                title: info.title || picked.title,
                info, episodes,
                thumb: picked.thumbnail,
                lastEp: null,
                seriesLink: picked.link
            };
            await showEpisodes(st, true, loading);
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[HELATV] info error:', e.message);
            await fail(loading, `❌ *${mono('FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
            await react('❌');
        }
    };

    // ---------- EPISODE DOWNLOAD ----------
    const handleEpisode = async (state, n, opts) => {
        opts = opts || {};
        const linkOnly = !!opts.linkOnly;
        const fmtFlag = opts.sendAs || null;
        const qualityWanted = opts.quality || null;
        const wantAudio = !!opts.audio;
        const wantSub = opts.sub || null;
        const wantThumb = !!opts.thumb;

        if (!state || !Array.isArray(state.episodes)) return { ok: false, n, error: 'no state' };
        const ep = state.episodes.find(e => e.episode_number === n);
        if (!ep) {
            const nums = state.episodes.map(e => e.episode_number);
            reply(`❌ Episode ${n} නෑ. (${nums[0]} - ${nums[nums.length - 1]} අතර දෙන්න)`);
            return { ok: false, n, error: 'not found' };
        }
        if (busyUsers.has(userId)) {
            reply(`⏳ ඔයාගේ කලින් request එක තාම process වෙනවා. පොඩ්ඩක් ඉන්න.`);
            return { ok: false, n, error: 'busy' };
        }
        const kind = linkOnly ? 'search' : 'dl';
        const left = coolLeft(kind, userId, linkOnly ? SEARCH_COOLDOWN_MS : DL_COOLDOWN_MS);
        if (left) {
            reply(`⏱️ තව *${left}s* ඉන්න, ඊට පස්සේ try කරන්න.`);
            return { ok: false, n, error: 'cooldown' };
        }

        busyUsers.add(userId);
        coolSet(kind, userId);
        setPending(key, state);

        let release = null;
        let tmpPath = null, mp3Path = null, thumbPath = null;
        let loading = null;
        let link = null;
        const epLabel = `Episode ${epNum(ep)}`;
        const sendAs = fmtFlag || (DEFAULT_SEND_AS === 'video' ? 'video' : 'document');

        try {
            await react('⏳');
            loading = await reply(`📡 *${mono('RESOLVING LINK...')}*\n${LINE}\n\n📺 ${truncate(state.title, 50)}\n🎞️ ${epLabel}`);

            const dl = await api('dl', ep.download_page_url);
            link = dl?.download_link;
            if (!link || !isHttpUrl(link)) throw new Error('Download link එක හම්බුණේ නෑ');

            const niceTitle = dl.title || `${state.title} ${epLabel}`;
            const quality = qualityWanted || dl.quality || ep.quality || '-';
            const sizeTxt = dl.size || ep.size || '-';

            if (linkOnly) {
                await finishWith(loading, {
                    text: `🔗 *${mono('DOWNLOAD LINK')}*\n${LINE}\n\n` +
                        `📺 ${truncate(niceTitle, 60)}\n` +
                        `${mono('Quality')} : ${mono(quality)}\n` +
                        `${mono('Size')} : ${mono(sizeTxt)}\n\n${link}`,
                    buttons: [
                        { type: 'url', text: '🌐 Open Link', url: link },
                        { type: 'copy', text: '📋 Copy Link', code: link },
                        { type: 'reply', text: '⬇️ Download Here', id: P(String(n)) }
                    ]
                });
                await react('✅');
                return { ok: true, n };
            }

            const qpos = queuePosition();
            if (qpos && loading) {
                await edit(loading, `🚦 *${mono('IN QUEUE')}*\n${LINE}\n\n📺 ${truncate(niceTitle, 50)}\n${mono('Position')} : ${mono(String(qpos))}\n\nඔයාගේ වාරය එනකම් ඉන්න...`);
            }
            release = await acquireSlot();

            tmpPath = path.join(TMP_DIR, `helatv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.part`);
            const head = `📺 ${truncate(niceTitle, 50)}`;
            let lastEdit = 0, lastBytes = 0, lastTime = Date.now(), speed = 0;
            if (loading) await edit(loading, `📥 *${mono('DOWNLOADING...')}*\n${LINE}\n\n${head}\n${bar(0)} 0%`);

            const { bytes, ext } = await downloadToFile(link, tmpPath, (got, total, attempt) => {
                const now = Date.now();
                if (now - lastEdit < PROGRESS_EVERY_MS) return;
                const dt = (now - lastTime) / 1000;
                if (dt > 0) {
                    const inst = (got - lastBytes) / dt;
                    speed = speed ? speed * 0.6 + inst * 0.4 : inst;
                }
                lastEdit = now; lastTime = now; lastBytes = got;
                const pct = total ? Math.floor((got / total) * 100) : 0;
                const eta = total && speed > 0 ? fmtDur((total - got) / speed) : '-';
                if (loading) {
                    edit(loading,
                        `📥 *${mono('DOWNLOADING...')}*\n${LINE}\n\n${head}\n\n` +
                        `${total ? bar(pct) + ' ' + pct + '%' : '▰▱▱▱▱▱▱▱▱▱'}\n` +
                        `💾 ${fmtSize(got)}${total ? ' / ' + fmtSize(total) : ''}\n` +
                        `⚡ ${speed > 0 ? fmtSize(speed) + '/s' : '-'}   ⏳ ${eta}` +
                        (attempt > 0 ? `\n♻️ Resumed (try ${attempt + 1})` : '')
                    ).catch(() => {});
                }
            });

            let finalPath = tmpPath;
            let finalMime = MIME[ext] || 'video/mp4';
            let finalName = `${safeName(niceTitle)}.${ext}`;
            let usedThumb = false;

            if (wantAudio) {
                if (!hasFfmpeg()) {
                    if (loading) await edit(loading, `⚠️ ${mono('FFMPEG NOT AVAILABLE')}\n\nVideo එක document විදිහට යවනවා.`);
                    await sleep(1500);
                } else {
                    mp3Path = tmpPath + '.mp3';
                    const out = await extractMp3(tmpPath, mp3Path);
                    if (out) { finalPath = mp3Path; finalMime = 'audio/mpeg'; finalName = `${safeName(niceTitle)}.mp3`; }
                    else { rmQuiet(mp3Path); mp3Path = null; }
                }
            }

            if (wantThumb && !wantAudio && (ext === 'mp4' || ext === 'mkv')) {
                const posterUrl = state.info?.thumbnail || state.thumb;
                const posterBuf = posterUrl ? await downloadBuffer(posterUrl, 2 * 1024 * 1024) : null;
                if (posterBuf && hasFfmpeg()) {
                    thumbPath = tmpPath + '.jpg';
                    let wrote = false;
                    try { fs.writeFileSync(thumbPath, posterBuf); wrote = true; } catch (_) { thumbPath = null; }
                    if (wrote && thumbPath) {
                        const out2 = tmpPath + '.thumbed.' + ext;
                        const ok2 = await attachThumbnail(tmpPath, thumbPath, out2);
                        if (ok2) {
                            usedThumb = true; finalPath = out2;
                            try { rmQuiet(tmpPath); } catch (_) {}
                            tmpPath = out2;
                        } else rmQuiet(out2);
                    }
                }
            }

            let subBuf = null;
            if (wantSub) {
                const wantLang = typeof wantSub === 'string' ? wantSub : null;
                const subUrl = findSubtitleUrl(dl, wantLang) || findSubtitleUrl(state.info, wantLang);
                if (subUrl) {
                    const b = await downloadBuffer(subUrl, 2 * 1024 * 1024);
                    if (b) {
                        subBuf = { buf: b, url: subUrl, name: `${safeName(niceTitle)}${wantLang ? '.' + wantLang : ''}.srt` };
                    }
                }
            }

            if (loading) await edit(loading, `📤 *${mono('UPLOADING TO WHATSAPP...')}*\n${LINE}\n\n${head}\n💾 ${mono(fmtSize(bytes))}`);

            const caption =
                `✅ *${mono('EPISODE READY')}*\n${LINE}\n\n` +
                `📺 ${truncate(niceTitle, 60)}\n` +
                `${mono('Quality')} : ${mono(quality)}\n` +
                `${mono('Size')} : ${mono(fmtSize(bytes))}\n` +
                `${mono('Runtime')} : ${mono(ep.runtime || '-')}` +
                (wantAudio && finalMime === 'audio/mpeg' ? `\n🎵 ${mono('Extracted audio')}` : '') +
                (usedThumb ? `\n🖼️ ${mono('Poster attached')}` : '') +
                FOOT;

            if (sendAs === 'video' && finalMime.startsWith('video/') && finalPath.endsWith('.mp4')) {
                await conn.sendMessage(from, { video: { url: finalPath }, mimetype: finalMime, fileName: finalName, caption }, { quoted: mek });
            } else if (finalMime === 'audio/mpeg') {
                await conn.sendMessage(from, { audio: { url: finalPath }, mimetype: 'audio/mpeg', fileName: finalName, ptt: false }, { quoted: mek });
                await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});
            } else {
                await conn.sendMessage(from, { document: { url: finalPath }, mimetype: finalMime, fileName: finalName, caption }, { quoted: mek });
            }

            if (subBuf) {
                try {
                    await conn.sendMessage(from, {
                        document: subBuf.buf, mimetype: 'application/x-subrip', fileName: subBuf.name,
                        caption: `📝 ${mono('Subtitle')}`
                    }, { quoted: mek });
                } catch (e) { console.error('[HELATV] subtitle send (safe):', e.message); }
            }

            if (loading) await del(loading);
            state.lastEp = n;
            setPending(key, state);
            await react('✅');

            const nextEp = state.episodes.find(e => e.episode_number > n);
            const nav = [];
            if (nextEp) nav.push({ type: 'reply', text: `⏭️ Next (Ep ${epNum(nextEp)})`, id: P(String(nextEp.episode_number)) });
            nav.push({ type: 'reply', text: '📋 Episode List', id: P('list') });
            await sendUI(conn, from, mek, {
                text: `🎉 *${mono('DONE')}*\n${LINE}\n\n📺 ${truncate(state.title, 50)}\n🎞️ ${epLabel} ලැබුණා!\n\nඊළඟට මොකක්ද කරන්නේ? 👇`,
                buttons: nav
            });

            return { ok: true, n, bytes };
        } catch (e) {
            console.error('[HELATV] episode error:', e.message);
            cooldowns.delete(`${kind}:${userId}`);
            const tooBig = e.code === 'TOO_BIG';
            const queueFull = e.code === 'QUEUE_FULL';
            const text =
                `❌ *${mono(tooBig ? 'FILE TOO LARGE' : queueFull ? 'QUEUE FULL' : 'DOWNLOAD FAILED')}*\n${LINE}\n\n` +
                `${mono(truncate(e.message, 140))}` +
                (link && isHttpUrl(link) ? `\n\n🔗 *${small('direct link')}:*\n${link}\n\nBrowser එකෙන් download කරගන්න පුළුවන්.` : '');
            if (link && isHttpUrl(link)) {
                const btns = [];
                if (!tooBig && !queueFull) btns.push({ type: 'reply', text: '🔄 Retry', id: P(String(n)) });
                btns.push({ type: 'url', text: '🌐 Open Link', url: link });
                btns.push({ type: 'copy', text: '📋 Copy Link', code: link });
                await finishWith(loading, { text, buttons: btns });
            } else {
                await fail(loading, text + FOOT);
            }
            await react('❌');
            return { ok: false, n, error: e.message };
        } finally {
            rmQuiet(tmpPath); rmQuiet(mp3Path); rmQuiet(thumbPath);
            if (release) release();
            busyUsers.delete(userId);
            if (typeof global.gc === 'function') { try { global.gc(); } catch (_) {} }
        }
    };

    // =====================================================
    // ===== ROUTER =====
    // =====================================================
    try {
        if (!words.length || /^(help|h|\?)$/i.test(sub)) {
            return reply(helpText(prefix));
        }

        const state0 = pending.get(key);
        const needSession = () => reply(
            `⌛ Active session එකක් නෑ (expire වෙලා).\n\n` +
            `මුලින්ම *${prefix}helatv <series name>* කියලා search කරන්න.`
        );

        // ===== NAVIGATION =====
        if (/^(list|ls|eps|episodes)$/.test(sub)) {
            if (!state0 || state0.type !== 'episodes') return needSession();
            return await showEpisodes(state0, false, null);
        }
        if (/^(last|latest|new)$/.test(sub)) {
            if (!state0 || state0.type !== 'episodes') return needSession();
            if (!state0.episodes.length) return reply('❌ Episodes නෑ.');
            const lastN = state0.episodes[state0.episodes.length - 1].episode_number;
            const opts = parseEpisodeFlags(flags);
            return await handleEpisode(state0, lastN, opts);
        }

        // ===== NUMBER =====
        const isNumber = words.length <= 6 && /^\d{1,3}$/.test(first);
        if (isNumber) {
            if (!state0) return needSession();
            const n = parseInt(first, 10);
            if (state0.type === 'search') return await handleSeries(state0, n);
            if (state0.type === 'episodes') {
                const opts = parseEpisodeFlags(flags);
                return await handleEpisode(state0, n, opts);
            }
            return;
        }

        // ===== TEXT SEARCH =====
        const query = words.join(' ').trim();
        if (query.length < 2) return reply(`❌ Series නම අකුරු 2කට වඩා දෙන්න.`);
        const left = coolLeft('search', userId, SEARCH_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        coolSet('search', userId);
        await react('🔎');
        const loading = await reply(`🔎 *${mono('SEARCHING...')}*\n${LINE}\n\n${mono(truncate(query, 40))}`);
        try {
            const data = await api('search', query);
            const items = (Array.isArray(data) ? data : []).filter(x => x && x.link);
            if (!items.length) {
                await fail(loading, `📭 *${mono('NO RESULTS')}*\n${LINE}\n\n"${truncate(query, 40)}" සඳහා කිසිවක් හම්බුණේ නෑ.\n\nවෙන keywords වලින් try කරන්න.` + FOOT);
                await react('❌'); return;
            }
            setPending(key, { type: 'search', items, query });
            const shown = items.slice(0, MAX_SEARCH_SHOW);
            await finishWith(loading, {
                text: searchText(query, items),
                buttons: [{ type: 'list', title: '📂 Select Series', sections: [{
                    title: 'Search Results',
                    rows: shown.map((it, i) => ({
                        id: P(String(i + 1)),
                        title: `${i + 1}. ${truncate(it.title || 'Unknown', 50)}`,
                        description: Array.isArray(it.categories) ? it.categories.join(' • ') : ''
                    }))
                }] }]
            });
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[HELATV] search error:', e.message);
            await fail(loading, `❌ *${mono('SEARCH FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}\n\nපස්සේ නැවත try කරන්න.` + FOOT);
            await react('❌');
        }
    } catch (error) {
        console.error('❌ HELAFLIX-TV Error (safe):', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

module.exports = {
    parseConfirmUrl, safeName, bar, fmtSize, fmtDur, detectExt,
    downloadToFile, openStream, toNativeButtons,
    parseEpisodeFlags, findSubtitleUrl, hasFfmpeg
};