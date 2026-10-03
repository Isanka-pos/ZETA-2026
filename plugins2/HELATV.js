// plugins2/HELAFLIX-TV.js  —  📺 HELAFLIX TV SERIES (v2 · PRO)
// API : api.chamindu.site  (/api/v1/movies/helaflix/tv/{search|info|dl})
//
// ✨ v2 NEW
//   • Interactive buttons  (native-flow list + quick-reply + url/copy)  → auto fallback: legacy buttons → plain text
//   • Episode pagination, link-mode toggle, "Next episode" button after every download
//   • Resume-capable downloader (HTTP Range) + auto retry + speed / ETA progress
//   • Download queue (instead of "busy" rejection), per-user lock, cooldowns
//   • API response cache (search / info / dl) → faster + fewer API hits
//   • Send as document OR video  (.helatv 5 video)  · real extension detect (mp4/mkv/webm)
//
// Flow:
//   .helatv Wolfblood      → search results (list button)
//   .helatv 1              → series info + episode list
//   .helatv 5              → episode 5 download
//   .helatv 5 link         → direct link only
//   .helatv 5 video        → send as playable video instead of document
//   .helatv list | pg 2 | mode | last | help
//
// Button clicks: every button id is a normal command string (e.g. ".helatv 5"),
// so your main handler must convert button replies into the message body
// (buttonsResponseMessage / listResponseMessage / interactiveResponseMessage) —
// same as the other button plugins in your bot.
//
// Env (optional):
//   CHAMINDU_API_KEY      api key
//   HELATV_BUTTON_MODE    native (default) | legacy | text
//   HELATV_SEND_AS        document (default) | video

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pipeline } = require('stream/promises');
const config = require('../config');

// ============================================
// ===== CONFIG =====
// ============================================
const API_BASE = 'https://api.chamindu.site/api/v1/movies/helaflix/tv';
const API_KEY = process.env.CHAMINDU_API_KEY || 'chama_api_3daf60150f2638c85758346a13162706';

const BUTTON_MODE = String(process.env.HELATV_BUTTON_MODE || config.HELATV_BUTTON_MODE || 'native').toLowerCase();
const DEFAULT_SEND_AS = String(process.env.HELATV_SEND_AS || config.HELATV_SEND_AS || 'document').toLowerCase();

const MAX_FILE_BYTES = 1500 * 1024 * 1024;   // above this → link only
const MAX_CONCURRENT = 2;                    // simultaneous downloads (whole bot)
const MAX_QUEUE = 6;                         // waiting users allowed in queue
const DL_RETRIES = 3;                        // resume attempts per download
const STALL_MS = 60 * 1000;                  // no data for this long → abort attempt
const PROGRESS_EVERY_MS = 8 * 1000;          // progress message edit interval
const PENDING_TTL_MS = 10 * 60 * 1000;       // selection session lifetime
const PENDING_MAX = 200;                     // max sessions kept in RAM
const SEARCH_COOLDOWN_MS = 4 * 1000;
const DL_COOLDOWN_MS = 15 * 1000;
const MAX_SEARCH_SHOW = 15;
const EP_PAGE = 10;                          // episodes per page

const CACHE_TTL = { search: 10 * 60 * 1000, info: 10 * 60 * 1000, dl: 3 * 60 * 1000 };
const CACHE_MAX = 120;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

const TMP_DIR = path.join(os.tmpdir(), 'zeta-helatv');
try { fs.mkdirSync(TMP_DIR, { recursive: true }); } catch (_) {}
// remove leftovers from a previous crash / restart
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
const FOOTER = `⚡ ${small('powered by zeta-md')} • ${small('helaflix tv v2')}`;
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
    return String(s || 'episode')
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80) || 'episode';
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
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x3D;/gi, '=').replace(/&#61;/g, '=');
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

// ============================================
// ===== STATE =====
// ============================================
const pending = new Map();           // `${chat}:${user}` -> session
const cooldowns = new Map();         // `${kind}:${user}` -> ts
const busyUsers = new Set();
const cache = new Map();             // `${kind}:${q}` -> { t, v }

function setPending(key, state) {
    const old = pending.get(key);
    if (old?.timer) clearTimeout(old.timer);
    if (pending.size >= PENDING_MAX && !pending.has(key)) {
        const first = pending.keys().next().value;
        const f = pending.get(first);
        if (f?.timer) clearTimeout(f.timer);
        pending.delete(first);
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

// ----- download slots + queue -----
let activeDownloads = 0;
const waiters = [];

function makeRelease() {
    let done = false;
    return () => {
        if (done) return;
        done = true;
        const next = waiters.shift();
        if (next) next(makeRelease());   // hand the slot over
        else activeDownloads = Math.max(0, activeDownloads - 1);
    };
}
function queuePosition() {
    return activeDownloads >= MAX_CONCURRENT ? waiters.length + 1 : 0;
}
function acquireSlot() {
    if (activeDownloads < MAX_CONCURRENT) {
        activeDownloads++;
        return Promise.resolve(makeRelease());
    }
    if (waiters.length >= MAX_QUEUE) {
        return Promise.reject(Object.assign(new Error('Download queue පිරිලා. විනාඩියකින් නැවත try කරන්න.'), { code: 'QUEUE_FULL' }));
    }
    return new Promise(resolve => waiters.push(resolve));
}

// ============================================
// ===== API (+ cache) =====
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
// ===== DOWNLOAD (stream → temp file, resumable) =====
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

// Google Drive "can't scan for viruses" page → confirm URL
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
        responseType: 'stream',
        timeout: 60000,
        maxRedirects: 5,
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
            if (append && res.status !== 206) { got = 0; append = false; }   // server ignored Range → restart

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
                if (onProgress) onProgress(got, total, attempt);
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
            // resume from what is really on disk
            try { got = e.status === 416 ? 0 : fs.statSync(dest).size; } catch (_) { got = 0; }
        }
    }
    throw lastErr || new Error('Download failed');
}

function rmQuiet(f) { try { if (f) fs.unlinkSync(f); } catch (_) {} }

// ============================================
// ===== BUTTON ENGINE =====
// spec = { text, footer, image?, buttons:[
//    {type:'reply', text, id}
//    {type:'list',  title, sections:[{title, rows:[{id,title,description}]}]}
//    {type:'url',   text, url}
//    {type:'copy',  text, code} ] }
// native-flow  →  legacy buttons/list  →  plain text
// ============================================
let baileysLib = null;
function getBaileys() {
    if (baileysLib !== null) return baileysLib || null;
    for (const name of ['@whiskeysockets/baileys', 'baileys', '@adiwajshing/baileys']) {
        try { baileysLib = require(name); return baileysLib; } catch (_) {}
    }
    baileysLib = false;
    return null;
}

function toNativeButtons(buttons) {
    const out = [];
    for (const b of buttons) {
        if (b.type === 'reply') {
            out.push({ name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: truncate(b.text, 25), id: b.id }) });
        } else if (b.type === 'list') {
            out.push({
                name: 'single_select',
                buttonParamsJson: JSON.stringify({
                    title: truncate(b.title, 25),
                    sections: b.sections.map(s => ({
                        title: truncate(s.title, 24),
                        rows: s.rows.map(r => ({
                            header: '',
                            title: truncate(r.title, 60),
                            description: truncate(r.description || '', 72),
                            id: r.id
                        }))
                    }))
                })
            });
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
    const content = {
        viewOnceMessage: {
            message: {
                messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
                interactiveMessage: IM.create({
                    body: IM.Body.create({ text: spec.text }),
                    footer: IM.Footer.create({ text: spec.footer || FOOTER }),
                    header: IM.Header.create(header),
                    nativeFlowMessage: IM.NativeFlowMessage.create({ buttons: toNativeButtons(spec.buttons), messageParamsJson: '' })
                })
            }
        }
    };
    const msg = generateWAMessageFromContent(from, content, { quoted: mek, userJid: conn.user?.id });
    await conn.relayMessage(from, msg.message, { messageId: msg.key.id });
    return msg;
}

async function sendLegacy(conn, from, mek, spec, withImage) {
    const list = spec.buttons.find(b => b.type === 'list');
    if (list) {
        return conn.sendMessage(from, {
            text: spec.text,
            footer: spec.footer || FOOTER,
            title: '',
            buttonText: truncate(list.title, 20),
            sections: list.sections.map(s => ({
                title: truncate(s.title, 24),
                rows: s.rows.map(r => ({ title: truncate(r.title, 24), description: truncate(r.description || '', 72), rowId: r.id }))
            }))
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
    if (cmds.length) {
        text += `\n\n⌨️ *${small('quick commands')}:*\n` + cmds.map(b => `• ${b.text} → ${b.id}`).join('\n');
    }
    text += `\n\n${spec.footer || FOOTER}`;
    if (spec.image && isHttpUrl(spec.image)) {
        try { return await conn.sendMessage(from, { image: { url: spec.image }, caption: text }, { quoted: mek }); } catch (_) {}
    }
    return conn.sendMessage(from, { text }, { quoted: mek });
}

async function sendUI(conn, from, mek, spec) {
    const chain = BUTTON_MODE === 'text' ? ['plain'] : BUTTON_MODE === 'legacy' ? ['legacy', 'plain'] : ['native', 'legacy', 'plain'];
    for (const mode of chain) {
        try {
            if (mode === 'native') {
                try { return await sendNative(conn, from, mek, spec, true); }
                catch (e) { if (!spec.image) throw e; return await sendNative(conn, from, mek, spec, false); }
            }
            if (mode === 'legacy') {
                try { return await sendLegacy(conn, from, mek, spec, true); }
                catch (e) { if (!spec.image) throw e; return await sendLegacy(conn, from, mek, spec, false); }
            }
            return await sendPlain(conn, from, mek, spec);
        } catch (e) {
            console.error(`[HELATV] ${mode} send failed:`, e.message);
        }
    }
    return null;
}

// ============================================
// ===== TEXT BUILDERS =====
// ============================================
function helpText(prefix) {
    return (
        `📺 *${mono('HELAFLIX TV')}* ${small('v2 pro')}\n${LINE}\n\n` +
        `*${small('usage')}:*\n` +
        `• ${prefix}helatv <series name>  → search\n` +
        `• ${prefix}helatv <number>  → series / episode තෝරන්න\n` +
        `• ${prefix}helatv <ep> link  → direct link විතරක්\n` +
        `• ${prefix}helatv <ep> video  → video එකක් විදිහට\n` +
        `• ${prefix}helatv list  → episode list\n` +
        `• ${prefix}helatv pg <n>  → episode page\n` +
        `• ${prefix}helatv mode  → download / link mode\n` +
        `• ${prefix}helatv last  → latest episode\n\n` +
        `*${small('example')}:*\n` +
        `• ${prefix}helatv wolfblood\n` +
        `• ${prefix}helatv 1\n` +
        `• ${prefix}helatv 5\n\n` +
        `*${small('notes')}:*\n` +
        `• Session එක විනාඩි ${PENDING_TTL_MS / 60000}ක් active\n` +
        `• ${fmtSize(MAX_FILE_BYTES)} ට වැඩි files වලට link එක දෙනවා\n` +
        `• Download cooldown : ${DL_COOLDOWN_MS / 1000}s\n` +
        `• Connection කැඩුණොත් auto resume වෙනවා ♻️` + FOOT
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

function epNum(ep) { return String(ep.episode_number).padStart(2, '0'); }

function seriesText(state, slice, page, pages, withInfo) {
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
    t += `*${small('episodes')}* (${page + 1}/${pages}) • ${state.linkMode ? '🔗 Link mode' : '⬇️ Download mode'}\n`;
    slice.forEach(ep => {
        const meta = [ep.runtime, ep.quality, ep.size].filter(Boolean).join(' • ');
        t += `*${epNum(ep)}* ┃ ${meta || '-'}\n`;
    });
    t += `\n👇 *Select Episode* බටන් එකෙන් තෝරන්න`;
    return t;
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'helatv',
    desc: '📺 Helaflix TV series search & episode download (v2)',
    category: 'download',
    react: '📺',
    dontAddCommandList: true,   // menu / list එකේ පෙන්නන්නේ නෑ (command එක තාම වැඩ කරනවා)
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    const prefix = config.PREFIX || '.';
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
    // send interactive message, then remove the "loading..." message
    const finishWith = async (loading, spec) => {
        const sent = await sendUI(conn, from, mek, spec);
        if (sent) await del(loading);
        else await fail(loading, spec.text + FOOT);
        return sent;
    };

    // ---------- episode list / page renderer ----------
    const showEpisodes = async (state, page, withInfo, loading) => {
        const pages = Math.max(1, Math.ceil(state.episodes.length / EP_PAGE));
        page = Math.max(0, Math.min(pages - 1, page));
        state.page = page;
        setPending(key, state);

        const slice = state.episodes.slice(page * EP_PAGE, (page + 1) * EP_PAGE);
        const suffix = state.linkMode ? ' link' : '';
        const buttons = [{
            type: 'list',
            title: state.linkMode ? '🔗 Select Episode' : '🎞️ Select Episode',
            sections: [{
                title: `Episodes ${epNum(slice[0])} - ${epNum(slice[slice.length - 1])}`,
                rows: slice.map(ep => ({
                    id: P(`${ep.episode_number}${suffix}`),
                    title: `Episode ${epNum(ep)}`,
                    description: [ep.runtime, ep.quality, ep.size].filter(Boolean).join(' • ') || (state.linkMode ? 'Get link' : 'Download')
                }))
            }]
        }];
        if (page > 0) buttons.push({ type: 'reply', text: '⬅️ Prev Page', id: P(`pg ${page}`) });
        if (page < pages - 1) buttons.push({ type: 'reply', text: 'Next Page ➡️', id: P(`pg ${page + 2}`) });
        buttons.push({ type: 'reply', text: state.linkMode ? '⬇️ Download Mode' : '🔗 Link Mode', id: P('mode') });

        const spec = {
            text: seriesText(state, slice, page, pages, withInfo),
            footer: FOOTER,
            buttons
        };
        if (withInfo) spec.image = state.info?.thumbnail || state.thumb || null;
        return finishWith(loading, spec);
    };

    // ---------- series picker ----------
    const handleSeries = async (state, n) => {
        if (n < 1 || n > Math.min(state.items.length, MAX_SEARCH_SHOW)) {
            return reply(`❌ වැරදි number එකක්. 1 - ${Math.min(state.items.length, MAX_SEARCH_SHOW)} අතර දෙන්න.`);
        }
        const left = coolLeft('search', userId, SEARCH_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        coolSet('search', userId);

        const picked = state.items[n - 1];
        await react('⏳');
        const loading = await reply(`📡 *${mono('LOADING SERIES...')}*\n${LINE}\n\n${truncate(picked.title, 60)}`);

        try {
            const info = await api('info', picked.link);
            let episodes = (Array.isArray(info?.episodes) ? info.episodes : []).filter(e => e && e.download_page_url);
            if (!episodes.length) throw new Error('Episodes කිසිවක් හම්බුණේ නෑ');
            episodes = episodes
                .map((e, i) => Object.assign({}, e, { episode_number: e.episode_number != null && !isNaN(Number(e.episode_number)) ? Number(e.episode_number) : i + 1 }))
                .sort((a, b) => a.episode_number - b.episode_number);

            const st = {
                type: 'episodes',
                title: info.title || picked.title,
                info, episodes,
                thumb: picked.thumbnail,
                page: 0, linkMode: false, lastEp: null
            };
            await showEpisodes(st, 0, true, loading);
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[HELATV] info error:', e.message);
            await fail(loading, `❌ *${mono('FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
            await react('❌');
        }
    };

    // ---------- episode download / link ----------
    const handleEpisode = async (state, n, linkOnly, fmtFlag) => {
        const ep = state.episodes.find(e => e.episode_number === n);
        if (!ep) {
            const nums = state.episodes.map(e => e.episode_number);
            return reply(`❌ Episode ${n} නෑ. (${nums[0]} - ${nums[nums.length - 1]} අතර දෙන්න)`);
        }
        if (busyUsers.has(userId)) {
            return reply(`⏳ ඔයාගේ කලින් request එක තාම process වෙනවා. පොඩ්ඩක් ඉන්න.`);
        }
        const kind = linkOnly ? 'search' : 'dl';
        const left = coolLeft(kind, userId, linkOnly ? SEARCH_COOLDOWN_MS : DL_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න, ඊට පස්සේ try කරන්න.`);

        busyUsers.add(userId);
        coolSet(kind, userId);
        setPending(key, state);   // refresh session TTL

        let release = null;
        let tmpPath = null;
        let loading = null;
        let link = null;
        const epLabel = `Episode ${epNum(ep)}`;
        const sendAs = fmtFlag || (DEFAULT_SEND_AS === 'video' ? 'video' : 'document');

        try {
            await react('⏳');
            loading = await reply(
                `📡 *${mono('RESOLVING LINK...')}*\n${LINE}\n\n` +
                `📺 ${truncate(state.title, 50)}\n🎞️ ${epLabel}`
            );

            const dl = await api('dl', ep.download_page_url);
            link = dl?.download_link;
            if (!link || !isHttpUrl(link)) throw new Error('Download link එක හම්බුණේ නෑ');
            const niceTitle = dl.title || `${state.title} ${epLabel}`;
            const quality = dl.quality || ep.quality || '-';
            const sizeTxt = dl.size || ep.size || '-';

            // ----- link only -----
            if (linkOnly) {
                await finishWith(loading, {
                    text:
                        `🔗 *${mono('DOWNLOAD LINK')}*\n${LINE}\n\n` +
                        `📺 ${truncate(niceTitle, 60)}\n` +
                        `${mono('Quality')} : ${mono(quality)}\n` +
                        `${mono('Size')} : ${mono(sizeTxt)}\n\n` +
                        `${link}`,
                    buttons: [
                        { type: 'url', text: '🌐 Open Link', url: link },
                        { type: 'copy', text: '📋 Copy Link', code: link },
                        { type: 'reply', text: '⬇️ Download Here', id: P(String(n)) }
                    ]
                });
                await react('✅');
                return;
            }

            // ----- queue -----
            const qpos = queuePosition();
            if (qpos) {
                await edit(loading, `🚦 *${mono('IN QUEUE')}*\n${LINE}\n\n📺 ${truncate(niceTitle, 50)}\n${mono('Position')} : ${mono(String(qpos))}\n\nඔයාගේ වාරය එනකම් ඉන්න...`);
            }
            release = await acquireSlot();

            // ----- full download -----
            tmpPath = path.join(TMP_DIR, `helatv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.part`);

            const head = `📺 ${truncate(niceTitle, 50)}`;
            let lastEdit = 0, lastBytes = 0, lastTime = Date.now(), speed = 0;
            await edit(loading, `📥 *${mono('DOWNLOADING...')}*\n${LINE}\n\n${head}\n${bar(0)} 0%`);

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
                edit(loading,
                    `📥 *${mono('DOWNLOADING...')}*\n${LINE}\n\n${head}\n\n` +
                    `${total ? bar(pct) + ' ' + pct + '%' : '▰▱▱▱▱▱▱▱▱▱'}\n` +
                    `💾 ${fmtSize(got)}${total ? ' / ' + fmtSize(total) : ''}\n` +
                    `⚡ ${speed > 0 ? fmtSize(speed) + '/s' : '-'}   ⏳ ${eta}` +
                    (attempt > 0 ? `\n♻️ Resumed (try ${attempt + 1})` : '')
                );
            });

            await edit(loading, `📤 *${mono('UPLOADING TO WHATSAPP...')}*\n${LINE}\n\n${head}\n💾 ${mono(fmtSize(bytes))}`);

            const fileName = `${safeName(niceTitle)}.${ext}`;
            const mimetype = MIME[ext] || 'video/mp4';
            const caption =
                `✅ *${mono('EPISODE READY')}*\n${LINE}\n\n` +
                `📺 ${truncate(niceTitle, 60)}\n` +
                `${mono('Quality')} : ${mono(quality)}\n` +
                `${mono('Size')} : ${mono(fmtSize(bytes))}\n` +
                `${mono('Runtime')} : ${mono(ep.runtime || '-')}` + FOOT;

            // mp4 can be sent as a playable video; mkv/avi/webm must stay documents
            if (sendAs === 'video' && ext === 'mp4') {
                await conn.sendMessage(from, { video: { url: tmpPath }, mimetype, fileName, caption }, { quoted: mek });
            } else {
                await conn.sendMessage(from, { document: { url: tmpPath }, mimetype, fileName, caption }, { quoted: mek });
            }

            await del(loading);
            state.lastEp = n;
            setPending(key, state);
            await react('✅');

            // ----- next-step buttons -----
            const nextEp = state.episodes.find(e => e.episode_number > n);
            const nav = [];
            if (nextEp) nav.push({ type: 'reply', text: `⏭️ Next (Ep ${epNum(nextEp)})`, id: P(String(nextEp.episode_number)) });
            nav.push({ type: 'reply', text: '📋 Episode List', id: P('list') });
            nav.push({ type: 'reply', text: '🔗 Get Link', id: P(`${n} link`) });
            await sendUI(conn, from, mek, {
                text: `🎉 *${mono('DONE')}*\n${LINE}\n\n📺 ${truncate(state.title, 50)}\n🎞️ ${epLabel} ලැබුණා!\n\nඊළඟට මොකක්ද කරන්නේ? 👇`,
                buttons: nav
            });
        } catch (e) {
            console.error('[HELATV] episode error:', e.message);
            cooldowns.delete(`${kind}:${userId}`);
            const tooBig = e.code === 'TOO_BIG';
            const text =
                `❌ *${mono(tooBig ? 'FILE TOO LARGE' : e.code === 'QUEUE_FULL' ? 'QUEUE FULL' : 'DOWNLOAD FAILED')}*\n${LINE}\n\n` +
                `${mono(truncate(e.message, 140))}` +
                (link && isHttpUrl(link) ? `\n\n🔗 *${small('direct link')}:*\n${link}\n\nBrowser එකෙන් download කරගන්න පුළුවන්.` : '');
            if (link && isHttpUrl(link)) {
                const btns = [];
                if (!tooBig && e.code !== 'QUEUE_FULL') btns.push({ type: 'reply', text: '🔄 Retry', id: P(String(n)) });
                btns.push({ type: 'url', text: '🌐 Open Link', url: link });
                btns.push({ type: 'copy', text: '📋 Copy Link', code: link });
                await finishWith(loading, { text, buttons: btns });
            } else {
                await fail(loading, text + FOOT);
            }
            await react('❌');
        } finally {
            rmQuiet(tmpPath);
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

        // ----- navigation commands (episode session) -----
        if (/^(list|ls|eps|episodes)$/.test(sub)) {
            if (!state0 || state0.type !== 'episodes') return needSession();
            return await showEpisodes(state0, state0.page || 0, false, null);
        }
        if (/^(pg|page|p)$/.test(sub)) {
            if (!state0 || state0.type !== 'episodes') return needSession();
            const pgN = parseInt(flags[0], 10);
            if (!pgN) return reply(`❌ Page number එක දෙන්න. උදා: *${P('pg 2')}*`);
            return await showEpisodes(state0, pgN - 1, false, null);
        }
        if (sub === 'mode') {
            if (!state0 || state0.type !== 'episodes') return needSession();
            state0.linkMode = !state0.linkMode;
            return await showEpisodes(state0, state0.page || 0, false, null);
        }
        if (/^(last|latest|new)$/.test(sub)) {
            if (!state0 || state0.type !== 'episodes') return needSession();
            const lastN = state0.episodes[state0.episodes.length - 1].episode_number;
            const linkOnly = flags.includes('link') || state0.linkMode;
            const fmt = flags.includes('video') ? 'video' : flags.includes('doc') ? 'document' : null;
            return await handleEpisode(state0, lastN, linkOnly, fmt);
        }

        // ----- number → select search result / episode -----
        const isNumber = words.length <= 3 && /^\d{1,3}$/.test(first);
        if (isNumber) {
            if (!state0) return needSession();
            const n = parseInt(first, 10);

            if (state0.type === 'search') return await handleSeries(state0, n);

            if (state0.type === 'episodes') {
                const linkOnly = flags.some(f => /^(l|link|url)$/.test(f));
                const fmt = flags.includes('video') ? 'video' : flags.some(f => /^(doc|document|file)$/.test(f)) ? 'document' : null;
                return await handleEpisode(state0, n, linkOnly, fmt);
            }
            return;
        }

        // ----- text → search -----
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
                await react('❌');
                return;
            }
            setPending(key, { type: 'search', items, query });
            const shown = items.slice(0, MAX_SEARCH_SHOW);
            await finishWith(loading, {
                text: searchText(query, items),
                buttons: [{
                    type: 'list',
                    title: '📂 Select Series',
                    sections: [{
                        title: 'Search Results',
                        rows: shown.map((it, i) => ({
                            id: P(String(i + 1)),
                            title: `${i + 1}. ${truncate(it.title || 'Unknown', 50)}`,
                            description: Array.isArray(it.categories) ? it.categories.join(' • ') : ''
                        }))
                    }]
                }]
            });
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[HELATV] search error:', e.message);
            await fail(loading, `❌ *${mono('SEARCH FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}\n\nපස්සේ නැවත try කරන්න.` + FOOT);
            await react('❌');
        }
    } catch (error) {
        console.error('❌ HELAFLIX-TV Error:', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

// exported for tests only
module.exports = { parseConfirmUrl, safeName, bar, fmtSize, fmtDur, detectExt, downloadToFile, openStream, toNativeButtons };
