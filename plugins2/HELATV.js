// plugins2/HELAFLIX-TV.js — 📺 HELAFLIX TV SERIES (v7 · SAFE · HARDCODED)
// API : api.chamindu.site (/api/v1/movies/helaflix/tv/{search|info|dl})
//
// ✨ Settings ඔක්කොම මේ FILE එකේම තියෙනවා — ENV file එකක් ඕන නෑ.
//    ENV/config.js එකක් තිබුනොත් ඒක auto override වෙනවා (priority: ENV → config → hardcoded).

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pipeline } = require('stream/promises');
const { spawnSync, spawn } = require('child_process');
const config = require('../config') || {};

// optional — archiver for zip bundle
let archiverLib = null;
try { archiverLib = require('archiver'); } catch (_) { archiverLib = null; }

// ============================================
// ===== 👇 HARDCODED SETTINGS (මෙතනින් වෙනස් කරන්න) 👇 =====
// ============================================
const HARDCODED_API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const HARDCODED_BUTTON_MODE = 'auto';      // 'auto' | 'menu' | 'native' | 'legacy' | 'text'
const HARDCODED_SEND_AS = 'document';      // 'document' | 'video'
const HARDCODED_ALERTS = 'on';             // 'on' | 'off'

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

const ALERTS_ENABLED = String(
    process.env.HELATV_ALERTS ||
    (config && config.HELATV_ALERTS) ||
    HARDCODED_ALERTS
).toLowerCase() !== 'off';

// ============================================
// ===== LIMITS & INTERNALS (ඕන නම් වෙනස් කරන්න) =====
// ============================================
const MAX_FILE_BYTES = 1500 * 1024 * 1024;   // per-file download cap (1.5GB)
const MAX_CONCURRENT = 2;                    // simultaneous global downloads
const MAX_QUEUE = 6;                         // queue depth
const DL_RETRIES = 3;
const STALL_MS = 60 * 1000;
const PROGRESS_EVERY_MS = 8 * 1000;
const PENDING_TTL_MS = 10 * 60 * 1000;       // session lifetime
const PENDING_MAX = 200;
const SEARCH_COOLDOWN_MS = 4 * 1000;
const DL_COOLDOWN_MS = 15 * 1000;
const MAX_SEARCH_SHOW = 15;
const EP_CHUNK = 10;                         // rows per list-section

const WATCHLIST_MAX = 50;
const STATS_RECENT_MAX = 100;
const STATS_DISPLAY_MAX = 10;
const STATS_FAV_MAX = 5;

const ZIP_MAX_EPISODES = 3;
const ZIP_MAX_FILE_BYTES = 800 * 1024 * 1024;
const ZIP_MAX_TOTAL_BYTES = 1800 * 1024 * 1024;

const ALERT_SCAN_INTERVAL_MS = 60 * 60 * 1000;
const ALERT_SCAN_MAX_USERS = 5;
const ALERT_SCAN_MAX_SERIES_PER_USER = 5;
const ALERT_API_GAP_MS = 3000;

const TRENDING_CACHE_MS = 30 * 60 * 1000;
const GENRE_CACHE_MS = 30 * 60 * 1000;
const CACHE_TTL = {
    search: 10 * 60 * 1000,
    info: 10 * 60 * 1000,
    dl: 3 * 60 * 1000,
    trending: TRENDING_CACHE_MS,
    genre: GENRE_CACHE_MS,
    similar: TRENDING_CACHE_MS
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

const STORE_DIR = path.join(__dirname, '..', 'data');
try { fs.mkdirSync(STORE_DIR, { recursive: true }); } catch (_) {}
const STORE_FILE = path.join(STORE_DIR, 'helatv-watchlist.json');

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
const FOOTER = `⚡ ${small('powered by zeta-md')} • ${small('helaflix tv v7')}`;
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
function rmDirQuiet(d) { try { if (d) fs.rmSync(d, { recursive: true, force: true }); } catch (_) {} }
function epNum(ep) {
    const n = Number(ep && ep.episode_number);
    return Number.isFinite(n) ? String(n).padStart(2, '0') : '??';
}
function topEntries(obj, n) {
    try {
        return Object.entries(obj || {})
            .sort((a, b) => (b[1] || 0) - (a[1] || 0))
            .slice(0, n);
    } catch (_) { return []; }
}

// ============================================
// ===== SAFE JSON STORE =====
// ============================================
const store = {
    data: { users: {} },
    dirty: false, saving: false, loaded: false,
    load() {
        if (this.loaded) return;
        this.loaded = true;
        try {
            if (fs.existsSync(STORE_FILE)) {
                const raw = fs.readFileSync(STORE_FILE, 'utf8');
                const j = JSON.parse(raw);
                if (j && typeof j === 'object' && j.users && typeof j.users === 'object') {
                    this.data = j;
                }
            }
        } catch (e) {
            console.error('[HELATV] store load failed (safe):', e.message);
            this.data = { users: {} };
        }
    },
    markDirty() { this.dirty = true; },
    async save() {
        if (!this.dirty || this.saving) return;
        this.saving = true;
        try {
            const tmp = STORE_FILE + '.tmp';
            await fs.promises.writeFile(tmp, JSON.stringify(this.data), 'utf8');
            await fs.promises.rename(tmp, STORE_FILE);
            this.dirty = false;
        } catch (e) {
            console.error('[HELATV] store save failed (safe):', e.message);
        } finally { this.saving = false; }
    },
    getUser(userId) {
        this.load();
        const u = this.data.users[userId] || (this.data.users[userId] = {});
        if (!Array.isArray(u.list)) u.list = [];
        if (!u.stats || typeof u.stats !== 'object') {
            u.stats = { downloads: 0, bytes: 0, recent: [], genres: {}, series: {} };
        }
        const s = u.stats;
        if (!Array.isArray(s.recent)) s.recent = [];
        if (!s.genres || typeof s.genres !== 'object') s.genres = {};
        if (!s.series || typeof s.series !== 'object') s.series = {};
        if (typeof s.downloads !== 'number' || s.downloads < 0) s.downloads = 0;
        if (typeof s.bytes !== 'number' || s.bytes < 0) s.bytes = 0;
        if (!u.alerts || typeof u.alerts !== 'object') {
            u.alerts = { enabled: false, notifyJid: null, baseline: {} };
        }
        const a = u.alerts;
        if (!a.baseline || typeof a.baseline !== 'object') a.baseline = {};
        if (typeof a.enabled !== 'boolean') a.enabled = false;
        return u;
    }
};
const flushTimer = setInterval(() => store.save().catch(() => {}), 5000);
if (flushTimer.unref) flushTimer.unref();
process.on('SIGTERM', () => { try { store.save().catch(() => {}); } catch (_) {} });

// ============================================
// ===== OPTIONAL DEPS =====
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
async function apiSafe(endpoint, q) {
    try { return await api(endpoint, q); }
    catch (e) {
        console.error(`[HELATV] optional api "${endpoint}" failed (safe):`, e.message);
        return null;
    }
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
async function downloadToFile(url, dest, onProgress, maxBytes = MAX_FILE_BYTES) {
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
            if (total > maxBytes) {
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
                if (got > maxBytes) {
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

// ============================================
// ===== PARSERS =====
// ============================================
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
function parseZipSpec(str) {
    try {
        const s = String(str || '').trim();
        if (!s) return null;
        if (/^\d{1,3}-\d{1,3}$/.test(s)) {
            const [a, b] = s.split('-').map(Number);
            const from = Math.min(a, b), to = Math.max(a, b);
            if (to - from + 1 > ZIP_MAX_EPISODES) return null;
            const nums = [];
            for (let i = from; i <= to; i++) nums.push(i);
            return nums;
        }
        if (/^\d{1,3}(,\d{1,3})+$/.test(s)) {
            const nums = s.split(',').map(Number).filter(n => n > 0).slice(0, ZIP_MAX_EPISODES);
            return nums.length >= 2 ? nums : null;
        }
        return null;
    } catch (_) { return null; }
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
    if (!btns.length) throw new Error('no buttons for menu style');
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
    if (!B || typeof conn.relayMessage !== 'function') throw new Error('native buttons unavailable');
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
        `📺 *${mono('HELAFLIX TV')}* ${small('v7')}\n${LINE}\n\n` +
        `*${small('search & download')}:*\n` +
        `• ${prefix}helatv <name>       → search\n` +
        `• ${prefix}helatv <n>          → pick / episode\n` +
        `• ${prefix}helatv <n> link     → direct link\n` +
        `• ${prefix}helatv <n> video    → send as video\n` +
        `• ${prefix}helatv <n> 720p     → pick quality\n` +
        `• ${prefix}helatv <n> audio    → mp3 (ffmpeg)\n` +
        `• ${prefix}helatv <n> sub si   → + subtitle\n` +
        `• ${prefix}helatv <n> thumb    → + poster\n\n` +
        `*${small('zip bundle')}* (max ${ZIP_MAX_EPISODES}):\n` +
        `• ${prefix}helatv zip 1-3   ·  zip 1,2,3\n\n` +
        `*${small('share')}:*\n` +
        `• ${prefix}helatv share  ·  share 5\n\n` +
        `*${small('stats')}:*\n` +
        `• ${prefix}helatv stats  ·  stats reset\n\n` +
        `*${small('alerts')}:*\n` +
        `• ${prefix}helatv alerts on  ·  off  ·  alerts\n\n` +
        `*${small('watchlist')}:*\n` +
        `• ${prefix}helatv watch  ·  mylist  ·  continue  ·  unwatch\n\n` +
        `*${small('discovery')}:*\n` +
        `• ${prefix}helatv trending  ·  genre action  ·  similar\n\n` +
        `*${small('navigation')}:*\n` +
        `• ${prefix}helatv list  ·  last` + FOOT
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
function statsText(u) {
    const s = u.stats;
    let t = `📊 *${mono('YOUR STATS')}*\n${LINE}\n\n` +
        `${mono('Downloads')} : ${mono(String(s.downloads))}\n` +
        `${mono('Data Used')} : ${mono(fmtSize(s.bytes))}\n` +
        `${mono('Series')} : ${mono(String(Object.keys(s.series).length))}\n` +
        `${mono('Watchlist')} : ${mono(String(u.list.length))}\n`;
    const genres = topEntries(s.genres, STATS_FAV_MAX);
    if (genres.length) {
        t += `\n🎭 *${small('top genres')}:*\n`;
        genres.forEach(([g, c], i) => { t += `${i + 1}. ${truncate(g, 30)} (${c})\n`; });
    }
    const series = topEntries(s.series, STATS_FAV_MAX);
    if (series.length) {
        t += `\n📺 *${small('most watched')}:*\n`;
        series.forEach(([n, c], i) => { t += `${i + 1}. ${truncate(n, 40)} — ${c} ep\n`; });
    }
    const recent = Array.isArray(s.recent) ? s.recent.slice(0, STATS_DISPLAY_MAX) : [];
    if (recent.length) {
        t += `\n🔥 *${small('recent downloads')}:*\n`;
        recent.forEach((r, i) => { t += `${i + 1}. ${truncate(r.title || '?', 40)} — ${fmtSize(r.bytes || 0)}\n`; });
    }
    if (!s.downloads) t += `\n${small('no downloads yet')} — එකක් try කරන්න! 🎬`;
    return t;
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'helatv',
    desc: '📺 Helaflix TV series search & episode download (v7)',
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

    registerConn(conn);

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

    const trackDownload = (uid, info) => {
        try {
            if (!uid || !info) return;
            const u = store.getUser(uid);
            const s = u.stats;
            const bytes = Math.max(0, Number(info.bytes) || 0);
            s.downloads = (s.downloads || 0) + 1;
            s.bytes = (s.bytes || 0) + bytes;
            const rec = {
                title: truncate(info.title || '?', 60),
                series: info.series ? truncate(String(info.series), 60) : null,
                ep: info.ep != null ? Number(info.ep) : null,
                bytes,
                quality: info.quality ? String(info.quality).slice(0, 20) : null,
                ts: Date.now()
            };
            s.recent.unshift(rec);
            if (s.recent.length > STATS_RECENT_MAX) s.recent.length = STATS_RECENT_MAX;
            if (info.series) {
                const k = String(info.series).trim().slice(0, 80);
                if (k) s.series[k] = (s.series[k] || 0) + 1;
            }
            if (Array.isArray(info.genres)) {
                for (const g of info.genres) {
                    if (typeof g === 'string' && g.trim()) {
                        const k = g.trim().slice(0, 30);
                        s.genres[k] = (s.genres[k] || 0) + 1;
                    }
                }
            }
            store.markDirty();
        } catch (e) { console.error('[HELATV] trackDownload (safe):', e.message); }
    };

    const updateWatchProgress = (uid, state, epNumber) => {
        try {
            const u = store.getUser(uid);
            const title = String(state.title || '').trim();
            if (!title) return;
            const item = u.list.find(x => x && x.title === title);
            if (!item) return;
            item.lastEp = epNumber;
            item.updatedAt = Date.now();
            store.markDirty();
        } catch (e) { console.error('[HELATV] watch update (safe):', e.message); }
    };
    const addToWatchlist = (uid, state) => {
        try {
            const u = store.getUser(uid);
            const title = String(state.title || '').trim();
            const link = state.seriesLink || state.info?.link || null;
            if (!title) return { ok: false, msg: 'Title නෑ' };
            const existing = u.list.find(x => x && x.title === title);
            if (existing) return { ok: false, msg: 'දැනටමත් watchlist එකේ තියෙනවා' };
            if (u.list.length >= WATCHLIST_MAX) return { ok: false, msg: `Watchlist max ${WATCHLIST_MAX}ක් — පරණ එකක් remove කරන්න` };
            u.list.unshift({
                title, link,
                lastEp: state.lastEp || null,
                addedAt: Date.now(),
                updatedAt: Date.now()
            });
            if (u.alerts && Array.isArray(state.episodes)) {
                u.alerts.baseline[title] = state.episodes.length;
            }
            store.markDirty();
            store.save().catch(() => {});
            return { ok: true };
        } catch (e) {
            console.error('[HELATV] watch add (safe):', e.message);
            return { ok: false, msg: 'Save කරන්න බැරි උනා' };
        }
    };
    const removeFromWatchlist = (uid, name) => {
        try {
            const u = store.getUser(uid);
            const q = String(name || '').toLowerCase();
            const before = u.list.length;
            u.list = u.list.filter(x => !(x && String(x.title || '').toLowerCase().includes(q)));
            const removed = before - u.list.length;
            if (removed) { store.markDirty(); store.save().catch(() => {}); }
            return removed;
        } catch (_) { return 0; }
    };
    const findWatchItem = (uid, name) => {
        try {
            const u = store.getUser(uid);
            const q = String(name || '').toLowerCase();
            return u.list.find(x => x && String(x.title || '').toLowerCase().includes(q)) || null;
        } catch (_) { return null; }
    };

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
        if (eps.length > 1) buttons.push({ type: 'reply', text: '⭐ Watchlist', id: P('watch') });
        const spec = { text: seriesText(state, withInfo), footer: FOOTER, buttons };
        if (withInfo) spec.image = state.info?.thumbnail || state.thumb || null;
        return finishWith(loading, spec);
    };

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
            const u = store.getUser(userId);
            const wItem = u.list.find(x => x && x.title === st.title);
            if (wItem && u.alerts) {
                u.alerts.baseline[st.title] = episodes.length;
                store.markDirty();
            }
            await showEpisodes(st, true, loading);
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[HELATV] info error:', e.message);
            await fail(loading, `❌ *${mono('FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
            await react('❌');
        }
    };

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
                updateWatchProgress(userId, state, n);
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

            updateWatchProgress(userId, state, n);
            trackDownload(userId, {
                title: niceTitle,
                series: state.title,
                ep: n,
                bytes,
                quality,
                genres: state.info?.categories || []
            });

            const nextEp = state.episodes.find(e => e.episode_number > n);
            const nav = [];
            if (nextEp) nav.push({ type: 'reply', text: `⏭️ Next (Ep ${epNum(nextEp)})`, id: P(String(nextEp.episode_number)) });
            nav.push({ type: 'reply', text: '📋 Episode List', id: P('list') });
            nav.push({ type: 'reply', text: '⭐ Watchlist', id: P('watch') });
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

    const handleZipBundle = async (state, nums) => {
        if (!state || !Array.isArray(state.episodes)) return;
        if (!archiverLib) {
            return reply(
                `❌ *${mono('ZIP NOT AVAILABLE')}*\n${LINE}\n\n` +
                `Server එකේ \`archiver\` package එක install කරලා නෑ.\n\n` +
                `Install: \`npm i archiver\`\n\n` +
                `එතකන් \`${P('5')}\` වගේ එකින් එක download කරන්න.`
            );
        }
        if (!Array.isArray(nums) || nums.length < 2) {
            return reply(`❌ ZIP bundle එකට අඩුම තරමේ episodes 2ක් ඕන.\nඋදා: *${P('zip 1-3')}*  ·  *${P('zip 1,2,3')}*`);
        }
        if (nums.length > ZIP_MAX_EPISODES) return reply(`⚠️ ZIP max ${ZIP_MAX_EPISODES} episodes.`);
        const valid = nums.filter(n => state.episodes.some(e => e.episode_number === n));
        if (valid.length < 2) {
            return reply(`❌ Valid episodes අඩුයි. Series එකේ episodes: ${state.episodes[0].episode_number} - ${state.episodes[state.episodes.length - 1].episode_number}`);
        }
        if (busyUsers.has(userId)) return reply(`⏳ ඔයාගේ කලින් request එක තාම process වෙනවා.`);
        const left = coolLeft('dl', userId, DL_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);

        busyUsers.add(userId);
        coolSet('dl', userId);
        setPending(key, state);

        const loading = await reply(
            `📦 *${mono('ZIP BUNDLE STARTED')}*\n${LINE}\n\n` +
            `📺 ${truncate(state.title, 50)}\n` +
            `${mono('Episodes')} : ${mono(valid.map(n => String(n).padStart(2, '0')).join(', '))}\n\n` +
            `⏳ හැම episode එකක්ම download කරලා zip කරනවා...`
        );
        await react('📦');

        const workDir = path.join(TMP_DIR, `zip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        const zipPath = workDir + '.zip';
        let release = null;
        let totalBytes = 0;
        const downloaded = [];

        try {
            fs.mkdirSync(workDir, { recursive: true });
            release = await acquireSlot();

            for (let i = 0; i < valid.length; i++) {
                const n = valid[i];
                const ep = state.episodes.find(e => e.episode_number === n);
                const epLabel = `Ep ${String(n).padStart(2, '0')}`;
                await edit(loading,
                    `📦 *${mono('ZIP BUNDLE')}* — ${i + 1}/${valid.length}\n${LINE}\n\n` +
                    `📺 ${truncate(state.title, 50)}\n🎞️ ${epLabel}\n` +
                    `💾 ${mono('total so far')}: ${fmtSize(totalBytes)}`
                );

                const dl = await api('dl', ep.download_page_url);
                const link = dl?.download_link;
                if (!link || !isHttpUrl(link)) throw new Error(`${epLabel}: download link නෑ`);

                const niceTitle = dl.title || `${state.title} ${epLabel}`;
                const tmpFile = path.join(workDir, `${String(n).padStart(2, '0')}_${safeName(niceTitle)}.mp4`);

                const { bytes, ext } = await downloadToFile(link, tmpFile, (got, total) => {
                    if (Math.random() > 0.15) return;
                    const pct = total ? Math.floor((got / total) * 100) : 0;
                    if (loading) {
                        edit(loading,
                            `📦 *${mono('ZIP BUNDLE')}* — ${i + 1}/${valid.length}\n${LINE}\n\n` +
                            `📺 ${truncate(state.title, 40)}\n🎞️ ${epLabel}\n\n` +
                            `${total ? bar(pct) + ' ' + pct + '%' : '▰▱▱▱▱▱▱▱▱▱'}\n` +
                            `💾 ${fmtSize(got)}${total ? ' / ' + fmtSize(total) : ''}`
                        ).catch(() => {});
                    }
                }, ZIP_MAX_FILE_BYTES);

                if (bytes > ZIP_MAX_FILE_BYTES) throw Object.assign(new Error(`${epLabel} too large`), { code: 'TOO_BIG' });
                totalBytes += bytes;
                if (totalBytes > ZIP_MAX_TOTAL_BYTES) {
                    throw Object.assign(new Error(`Total size ${fmtSize(totalBytes)} exceeds ZIP limit (${fmtSize(ZIP_MAX_TOTAL_BYTES)})`), { code: 'TOO_BIG' });
                }
                let finalTmp = tmpFile;
                if (ext && ext !== 'mp4') {
                    finalTmp = tmpFile.replace(/\.mp4$/, '.' + ext);
                    try { fs.renameSync(tmpFile, finalTmp); } catch (_) { finalTmp = tmpFile; }
                }
                downloaded.push({ file: finalTmp, bytes, ep: n, title: niceTitle });
            }

            await edit(loading,
                `🗜️ *${mono('CREATING ZIP...')}*\n${LINE}\n\n📺 ${truncate(state.title, 50)}\n` +
                `📦 ${valid.length} episodes · ${fmtSize(totalBytes)}`
            );

            await new Promise((resolve, reject) => {
                const output = fs.createWriteStream(zipPath);
                const archive = archiverLib('zip', { zlib: { level: 0 } });
                let settled = false;
                const finish = (err) => { if (settled) return; settled = true; if (err) reject(err); else resolve(); };
                output.on('close', () => finish(null));
                output.on('error', (err) => finish(err));
                archive.on('warning', (err) => { if (err.code !== 'ENOENT') console.error('[HELATV] archiver warn:', err.message); });
                archive.on('error', (err) => finish(err));
                archive.pipe(output);
                for (const d of downloaded) {
                    try { archive.file(d.file, { name: path.basename(d.file) }); } catch (_) {}
                }
                archive.finalize().catch(finish);
                setTimeout(() => finish(new Error('ZIP creation timeout')), 8 * 60 * 1000).unref?.();
            });

            let zipSize = 0;
            try { zipSize = fs.statSync(zipPath).size; } catch (_) {}
            if (!zipSize) throw new Error('ZIP creation failed (empty)');

            await edit(loading,
                `📤 *${mono('UPLOADING ZIP...')}*\n${LINE}\n\n📺 ${truncate(state.title, 50)}\n` +
                `📦 ${valid.length} eps · ${fmtSize(zipSize)}`
            );

            const zipName = `${safeName(state.title)}_Ep${valid[0]}-${valid[valid.length - 1]}.zip`;
            const caption =
                `📦 *${mono('ZIP BUNDLE READY')}*\n${LINE}\n\n` +
                `📺 ${truncate(state.title, 60)}\n` +
                `${mono('Episodes')} : ${mono(valid.map(n => String(n).padStart(2, '0')).join(', '))}\n` +
                `${mono('Files')} : ${mono(String(downloaded.length))}\n` +
                `${mono('Size')} : ${mono(fmtSize(zipSize))}` + FOOT;

            await conn.sendMessage(from, {
                document: { url: zipPath },
                mimetype: 'application/zip',
                fileName: zipName,
                caption
            }, { quoted: mek });

            await del(loading);
            await react('✅');

            trackDownload(userId, {
                title: `${state.title} ZIP (${valid.length} eps)`,
                series: state.title,
                ep: null,
                bytes: totalBytes,
                quality: 'zip',
                genres: state.info?.categories || []
            });
            updateWatchProgress(userId, state, valid[valid.length - 1]);
        } catch (e) {
            console.error('[HELATV] zip error:', e.message);
            cooldowns.delete(`dl:${userId}`);
            const tooBig = e.code === 'TOO_BIG';
            const text =
                `❌ *${mono(tooBig ? 'ZIP TOO LARGE' : 'ZIP FAILED')}*\n${LINE}\n\n` +
                `${mono(truncate(e.message, 160))}\n\n` +
                `${small('tip')}: ${P('5')} වගේ එකින් එක download කරන්න.`;
            await fail(loading, text);
            await react('❌');
        } finally {
            rmDirQuiet(workDir);
            rmQuiet(zipPath);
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

        // ===== ALERTS =====
        if (sub === 'alerts' || sub === 'alert') {
            const u = store.getUser(userId);
            const arg = (words[1] || '').toLowerCase();
            if (arg === 'on' || arg === 'enable') {
                if (!ALERTS_ENABLED) return reply('⚠️ Alerts admin විසින් disable කරලා තියෙනවා.');
                if (!u.list.length) return reply(`📭 Watchlist එකේ series නෑ. මුලින්ම *${P('watch')}* කරන්න.`);
                u.alerts.enabled = true;
                let jid = null;
                try {
                    const rawSender = String(mek.key?.participant || sender || '');
                    if (rawSender.includes('@')) jid = rawSender;
                    else jid = `${userId}@s.whatsapp.net`;
                } catch (_) { jid = `${userId}@s.whatsapp.net`; }
                u.alerts.notifyJid = jid;
                store.markDirty(); store.save().catch(() => {});
                return reply(
                    `🔔 *${mono('ALERTS ON')}*\n${LINE}\n\n` +
                    `Watchlist එකේ series වලට අලුත් episodes එනකොට මට කියන්නම්.\n` +
                    `Check interval: පැයකට සැරයක්\n\n` +
                    `Off කරන්න: *${P('alerts off')}*`
                );
            }
            if (arg === 'off' || arg === 'disable') {
                u.alerts.enabled = false;
                store.markDirty(); store.save().catch(() => {});
                return reply(`🔕 *${mono('ALERTS OFF')}*`);
            }
            return reply(
                `🔔 *${mono('ALERTS')}*\n${LINE}\n\n` +
                `${mono('Status')} : ${u.alerts.enabled ? '🟢 On' : '🔴 Off'}\n` +
                `${mono('Watchlist')} : ${u.list.length} series\n\n` +
                `Toggle: *${P('alerts on')}* · *${P('alerts off')}*`
            );
        }

        // ===== STATS =====
        if (sub === 'stats' || sub === 'mystats') {
            const u = store.getUser(userId);
            if ((words[1] || '').toLowerCase() === 'reset') {
                u.stats = { downloads: 0, bytes: 0, recent: [], genres: {}, series: {} };
                store.markDirty(); store.save().catch(() => {});
                return reply(`🗑️ *${mono('STATS RESET')}*\n\nඔයාගේ stats reset කරා.`);
            }
            return reply(statsText(u));
        }

        // ===== SHARE =====
        if (sub === 'share') {
            const argN = words[1];
            if (argN && /^\d{1,3}$/.test(argN)) {
                if (!state0 || state0.type !== 'episodes') return needSession();
                const n = parseInt(argN, 10);
                const ep = state0.episodes.find(e => e.episode_number === n);
                if (!ep) return reply(`❌ Episode ${n} නෑ.`);
                await react('📤');
                const loading = await reply(`📡 *${mono('RESOLVING...')}*`);
                try {
                    const dl = await api('dl', ep.download_page_url);
                    const link = dl?.download_link;
                    if (!link || !isHttpUrl(link)) throw new Error('Link එක හම්බුණේ නෑ');
                    const title = dl.title || `${state0.title} Ep ${epNum(ep)}`;
                    const shareText =
                        `📺 *${mono('HELAFLIX TV')}*\n${LINE}\n\n` +
                        `🎬 *${truncate(title, 70)}*\n` +
                        `${mono('Quality')} : ${mono(dl.quality || ep.quality || '-')}\n` +
                        `${mono('Size')} : ${mono(dl.size || ep.size || '-')}\n` +
                        (ep.runtime ? `${mono('Runtime')} : ${mono(ep.runtime)}\n` : '') +
                        `\n🔗 *Link:*\n${link}\n\n` +
                        `${small('shared via zeta-md')}`;
                    await del(loading);
                    await conn.sendMessage(from, { text: shareText }, { quoted: mek });
                    await react('✅');
                } catch (e) {
                    await fail(loading, `❌ ${truncate(e.message, 120)}`);
                    await react('❌');
                }
                return;
            }
            if (!state0 || state0.type !== 'episodes') return needSession();
            const info = state0.info || {};
            const shareText =
                `📺 *${mono('HELAFLIX TV')}*\n${LINE}\n\n` +
                `🎬 *${truncate(state0.title, 70)}*\n` +
                (info.year ? `${mono('Year')} : ${mono(String(info.year))}\n` : '') +
                (info.imdb_rating ? `${mono('IMDb')} : ⭐ ${mono(String(info.imdb_rating))}\n` : '') +
                (info.quality ? `${mono('Quality')} : ${mono(String(info.quality))}\n` : '') +
                (info.language ? `${mono('Language')} : ${mono(String(info.language))}\n` : '') +
                `${mono('Episodes')} : ${mono(String(state0.episodes.length))}\n` +
                (info.description ? `\n📝 ${truncate(info.description, 220)}\n` : '') +
                `\n${small('search on zeta-md')}: \`${prefix}helatv ${truncate(state0.title, 30)}\`\n\n` +
                `${small('shared via zeta-md')}`;
            await conn.sendMessage(from, { text: shareText }, { quoted: mek });
            await react('📤');
            return;
        }

        // ===== WATCHLIST =====
        if (sub === 'mylist' || sub === 'wl' || sub === 'watchlist') {
            const u = store.getUser(userId);
            if (!u.list.length) {
                return reply(`⭐ *${mono('WATCHLIST')}*\n${LINE}\n\nEmpty — series එකක් search කරලා, ඊට පස්සේ *${P('watch')}* කියලා add කරන්න.`);
            }
            let t = `⭐ *${mono('MY WATCHLIST')}*  (${u.list.length}/${WATCHLIST_MAX})\n${LINE}\n\n`;
            const rows = [];
            u.list.slice(0, 15).forEach((x, i) => {
                const last = x.lastEp ? `Ep ${String(x.lastEp).padStart(2, '0')}` : 'not started';
                t += `*${i + 1}.* ${truncate(x.title, 55)}\n    ┗ ${last}\n`;
                rows.push({ id: P(`continue ${i + 1}`), title: truncate(x.title, 55), description: `Continue from ${last}` });
            });
            const buttons = [];
            if (rows.length) buttons.push({ type: 'list', title: '▶️ Continue Watching', sections: [{ title: 'Your List', rows }] });
            buttons.push({ type: 'reply', text: '🗑️ Remove', id: P('unwatch') });
            return finishWith(null, { text: t, buttons });
        }
        if (sub === 'watch' || sub === 'add') {
            if (!state0 || state0.type !== 'episodes') return needSession();
            const r = addToWatchlist(userId, state0);
            return reply(r.ok
                ? `⭐ *${mono('ADDED')}*\n${LINE}\n\n${truncate(state0.title, 60)}\n\n${small('now you can use')}: *${P('continue')}*`
                : `⚠️ ${r.msg}`);
        }
        if (sub === 'unwatch' || sub === 'remove' || sub === 'rm') {
            const name = words.slice(1).join(' ').trim();
            if (!name) {
                const u = store.getUser(userId);
                if (!u.list.length) return reply('📭 Watchlist empty.');
                const rows = u.list.slice(0, 15).map((x, i) => ({
                    id: P(`rm ${i + 1}`), title: truncate(x.title, 55), description: 'Tap to remove'
                }));
                return finishWith(null, {
                    text: `🗑️ *${mono('REMOVE FROM WATCHLIST')}*\n${LINE}\n\nRemove කරන්න ඕන එක තෝරන්න.`,
                    buttons: [{ type: 'list', title: '🗑️ Select to Remove', sections: [{ title: 'Your List', rows }] }]
                });
            }
            if (/^\d{1,3}$/.test(name)) {
                const i = parseInt(name, 10) - 1;
                const u = store.getUser(userId);
                if (i < 0 || i >= u.list.length) return reply('❌ වැරදි index එකක්');
                const removed = u.list.splice(i, 1)[0];
                store.markDirty(); store.save().catch(() => {});
                return reply(`🗑️ *${mono('REMOVED')}*\n\n${truncate(removed.title, 60)}`);
            }
            const n = removeFromWatchlist(userId, name);
            return reply(n ? `🗑️ *${mono('REMOVED')}* — ${n} item(s)` : `❓ "${truncate(name, 40)}" watchlist එකේ නෑ`);
        }
        if (sub === 'continue' || sub === 'resume' || sub === 'cw') {
            let item = null;
            const arg = words.slice(1).join(' ').trim();
            if (arg) {
                if (/^\d{1,3}$/.test(arg)) {
                    const u = store.getUser(userId);
                    const i = parseInt(arg, 10) - 1;
                    item = (i >= 0 && i < u.list.length) ? u.list[i] : null;
                } else item = findWatchItem(userId, arg);
            }
            if (!item) {
                const u = store.getUser(userId);
                if (!u.list.length) return reply(`📭 Watchlist empty. Series එකක් *${P('watch')}* කරන්න.`);
                item = u.list[0];
            }
            if (!item.link) return reply('❌ මේ item එකට link එකක් නෑ. නැවත search කරලා add කරන්න.');
            await react('⏳');
            const loading = await reply(`📡 *${mono('LOADING...')}*\n\n${truncate(item.title, 55)}`);
            try {
                const info = await api('info', item.link);
                let episodes = (Array.isArray(info?.episodes) ? info.episodes : []).filter(e => e && e.download_page_url);
                if (!episodes.length) throw new Error('Episodes නෑ');
                episodes = episodes.map((e, i) => {
                    const num = Number(e.episode_number);
                    return Object.assign({}, e, { episode_number: Number.isFinite(num) && num > 0 ? num : i + 1 });
                }).sort((a, b) => a.episode_number - b.episode_number);
                const st = {
                    type: 'episodes',
                    title: info.title || item.title,
                    info, episodes,
                    thumb: item.thumb,
                    lastEp: item.lastEp,
                    seriesLink: item.link
                };
                const u = store.getUser(userId);
                if (u.alerts) { u.alerts.baseline[st.title] = episodes.length; store.markDirty(); }
                await del(loading);
                await showEpisodes(st, true, null);
                await react('✅');
            } catch (e) {
                await fail(loading, `❌ ${truncate(e.message, 120)}`);
                await react('❌');
            }
            return;
        }

        // ===== DISCOVERY =====
        if (sub === 'trending' || sub === 'hot' || sub === 'popular') {
            await react('🔥');
            const loading = await reply(`🔥 *${mono('LOADING TRENDING...')}*`);
            const data = await apiSafe('trending', '');
            if (!Array.isArray(data) || !data.length) {
                await fail(loading, `⚠️ *${mono('TRENDING UNAVAILABLE')}*\n${LINE}\n\nAPI එකේ trending endpoint එක නෑ.` + FOOT);
                await react('❌'); return;
            }
            const items = data.filter(x => x && x.link).slice(0, MAX_SEARCH_SHOW);
            setPending(key, { type: 'search', items, query: '🔥 trending' });
            await finishWith(loading, {
                text: searchText('🔥 trending', items),
                buttons: [{ type: 'list', title: '📂 Select Series', sections: [{
                    title: 'Trending Now',
                    rows: items.map((it, i) => ({
                        id: P(String(i + 1)),
                        title: `${i + 1}. ${truncate(it.title || '?', 50)}`,
                        description: Array.isArray(it.categories) ? it.categories.join(' • ') : ''
                    }))
                }] }]
            });
            await react('✅'); return;
        }
        if (sub === 'genre' || sub === 'category' || sub === 'cat') {
            const g = words.slice(1).join(' ').trim();
            if (!g) return reply(`❌ Genre එක දෙන්න. උදා: *${P('genre action')}*`);
            await react('🎬');
            const loading = await reply(`🎬 *${mono('LOADING GENRE...')}*\n\n${truncate(g, 40)}`);
            const data = await apiSafe('genre', g);
            if (!Array.isArray(data) || !data.length) {
                await fail(loading, `⚠️ *${mono('GENRE UNAVAILABLE')}*\n${LINE}\n\n"${truncate(g, 30)}" සඳහා results නෑ.` + FOOT);
                await react('❌'); return;
            }
            const items = data.filter(x => x && x.link).slice(0, MAX_SEARCH_SHOW);
            setPending(key, { type: 'search', items, query: `🎬 ${g}` });
            await finishWith(loading, {
                text: searchText(`🎬 ${g}`, items),
                buttons: [{ type: 'list', title: '📂 Select Series', sections: [{
                    title: `Genre · ${truncate(g, 20)}`,
                    rows: items.map((it, i) => ({
                        id: P(String(i + 1)),
                        title: `${i + 1}. ${truncate(it.title || '?', 50)}`,
                        description: Array.isArray(it.categories) ? it.categories.join(' • ') : ''
                    }))
                }] }]
            });
            await react('✅'); return;
        }
        if (sub === 'similar' || sub === 'related') {
            if (!state0 || state0.type !== 'episodes') return needSession();
            await react('🔍');
            const loading = await reply(`🔍 *${mono('FINDING SIMILAR...')}*`);
            const data = await apiSafe('similar', state0.seriesLink || state0.title);
            if (!Array.isArray(data) || !data.length) {
                await fail(loading, `⚠️ *${mono('SIMILAR UNAVAILABLE')}*\n${LINE}\n\nSimilar endpoint එක නෑ.` + FOOT);
                await react('❌'); return;
            }
            const items = data.filter(x => x && x.link).slice(0, MAX_SEARCH_SHOW);
            setPending(key, { type: 'search', items, query: `similar to ${state0.title}` });
            await finishWith(loading, {
                text: `🔍 *${mono('SIMILAR SERIES')}*\n${LINE}\n\nBased on: ${truncate(state0.title, 50)}\n\n` + searchText('', items),
                buttons: [{ type: 'list', title: '📂 Select Series', sections: [{
                    title: 'Similar',
                    rows: items.map((it, i) => ({
                        id: P(String(i + 1)),
                        title: `${i + 1}. ${truncate(it.title || '?', 50)}`,
                        description: Array.isArray(it.categories) ? it.categories.join(' • ') : ''
                    }))
                }] }]
            });
            await react('✅'); return;
        }

        // ===== ZIP =====
        if (sub === 'zip') {
            if (!state0 || state0.type !== 'episodes') return needSession();
            const specStr = words.slice(1).join(' ');
            const nums = parseZipSpec(specStr);
            if (!nums) return reply(`❌ ZIP format: \`${P('zip 1-3')}\` · \`${P('zip 1,2,3')}\`\nMax ${ZIP_MAX_EPISODES} episodes.`);
            return await handleZipBundle(state0, nums);
        }

        // Inline zip: "1-3" or "1,2,3"
        if (!/^\d{1,3}$/.test(first)) {
            const inlineZip = parseZipSpec(first);
            if (inlineZip) {
                if (!state0) return needSession();
                if (state0.type === 'episodes') return await handleZipBundle(state0, inlineZip);
                return needSession();
            }
        }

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
                await fail(loading, `📭 *${mono('NO RESULTS')}*\n${LINE}\n\n"${truncate(query, 40)}" සඳහා කිසිවක් හම්බුණේ නෑ.` + FOOT);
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
            await fail(loading, `❌ *${mono('SEARCH FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
            await react('❌');
        }
    } catch (error) {
        console.error('❌ HELAFLIX-TV Error (safe):', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

// ============================================
// ===== BACKGROUND ALERTS SCANNER (safe) =====
// ============================================
let globalConn = null;
let scannerBusy = false;

function registerConn(conn) {
    if (!conn) return;
    if (!globalConn) globalConn = conn;
}

async function runScanner() {
    if (scannerBusy) return;
    if (!globalConn) return;
    if (!ALERTS_ENABLED) return;
    scannerBusy = true;
    try {
        store.load();
        const users = Object.entries(store.data.users || {});
        let processed = 0;
        for (const [uid, u] of users) {
            if (processed >= ALERT_SCAN_MAX_USERS) break;
            if (!u || !u.alerts || !u.alerts.enabled) continue;
            if (!Array.isArray(u.list) || !u.list.length) continue;
            if (!u.alerts.notifyJid) continue;
            processed++;

            let seriesChecked = 0;
            for (const item of u.list) {
                if (seriesChecked >= ALERT_SCAN_MAX_SERIES_PER_USER) break;
                if (!item || !item.link || !item.title) continue;
                seriesChecked++;
                try {
                    const info = await apiRaw('info', item.link);
                    const episodes = (Array.isArray(info?.episodes) ? info.episodes : []).filter(e => e && e.download_page_url);
                    const count = episodes.length;
                    const baseline = u.alerts.baseline[item.title];
                    if (typeof baseline === 'number' && count > baseline) {
                        const newEps = episodes
                            .map(e => Number(e.episode_number))
                            .filter(n => Number.isFinite(n) && n > 0)
                            .sort((a, b) => a - b)
                            .slice(baseline);
                        const text =
                            `🔔 *${mono('NEW EPISODES')}*\n${LINE}\n\n` +
                            `📺 *${truncate(item.title, 60)}*\n\n` +
                            `🎞️ ${newEps.map(n => `Ep ${String(n).padStart(2, '0')}`).join(' · ')}\n\n` +
                            `Download කරන්න: \`${(config && config.PREFIX) || '.'}helatv continue\`` + FOOT;
                        try { await globalConn.sendMessage(u.alerts.notifyJid, { text }); }
                        catch (e) { console.error('[HELATV] alert send (safe):', e.message); }
                    }
                    if (typeof baseline !== 'number' || count > baseline) {
                        u.alerts.baseline[item.title] = count;
                        store.markDirty();
                    }
                } catch (e) {
                    console.error('[HELATV] alert check (safe):', item.title, e.message);
                }
                await sleep(ALERT_API_GAP_MS);
            }
        }
        if (processed) await store.save().catch(() => {});
    } catch (e) {
        console.error('[HELATV] scanner (safe):', e.message);
    } finally {
        scannerBusy = false;
    }
}

const startupTimer = setTimeout(() => { runScanner().catch(() => {}); }, 5 * 60 * 1000);
if (startupTimer.unref) startupTimer.unref();
const scanTimer = setInterval(() => { runScanner().catch(() => {}); }, ALERT_SCAN_INTERVAL_MS);
if (scanTimer.unref) scanTimer.unref();

module.exports = {
    parseConfirmUrl, safeName, bar, fmtSize, fmtDur, detectExt,
    downloadToFile, openStream, toNativeButtons,
    parseEpisodeFlags, parseZipSpec, findSubtitleUrl, hasFfmpeg,
    runScanner
};