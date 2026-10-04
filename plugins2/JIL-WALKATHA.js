// plugins2/JILKATHA.js — 📖 JILKATHA STORY READER
// API : api.kcey.online (/api/jilkatha/{search|story|txt|pdf})
// No aliases. Buttons work via direct listener.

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
const HARDCODED_BUTTON_MODE = 'auto';

const API_BASE = 'https://api.kcey.online/api/jilkatha';

const API_KEY = String(
    process.env.KCEY_API_KEY ||
    (config && config.KCEY_API_KEY) ||
    HARDCODED_API_KEY
);
const BUTTON_MODE = String(
    process.env.JK_BUTTON_MODE ||
    (config && config.JK_BUTTON_MODE) ||
    HARDCODED_BUTTON_MODE
).toLowerCase();

const CMD_NAME = 'jilkatha';
const DEFAULT_PREFIX = (config && config.PREFIX) || '.';

// ============================================
// ===== LIMITS =====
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
const SELECT_COOLDOWN_MS = 2 * 1000;
const DL_COOLDOWN_MS = 15 * 1000;
const MAX_SEARCH_SHOW = 15;
const TXT_CHUNK_SIZE = 3500;

const CACHE_TTL = {
    search: 10 * 60 * 1000,
    story: 10 * 60 * 1000,
    txt: 10 * 60 * 1000,
    pdf: 5 * 60 * 1000
};
const CACHE_MAX = 120;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

const TMP_DIR = path.join(os.tmpdir(), 'zeta-jilkatha');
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
const LINE = '━━━━━━━━━━━━━━━━━━';
const FOOTER = `⚡ ${small('powered by zeta-md')}`;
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
    return String(s || 'story').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
        .replace(/\s+/g, ' ').trim().slice(0, 80) || 'story';
}
function isHttpUrl(s) {
    try { const u = new URL(String(s)); return u.protocol === 'http:' || u.protocol === 'https:'; }
    catch (_) { return false; }
}
function decodeHtml(s) {
    return String(s)
        .replace(/&#8211;/g, '–').replace(/&#8216;/g, "'").replace(/&#8217;/g, "'")
        .replace(/&#8220;/g, '"').replace(/&#8221;/g, '"').replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(parseInt(n, 10)))
        .replace(/&nbsp;/g, ' ').trim();
}
function rmQuiet(f) { try { if (f) fs.unlinkSync(f); } catch (_) {} }
function ensureDirSync(dir) { try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {} }
function safeJsonParse(s) { try { return JSON.parse(s); } catch (_) { return null; } }
function extractStoryText(data) {
    if (data == null) return '';
    if (Buffer.isBuffer(data)) return data.toString('utf8');
    if (typeof data === 'string') {
        const trimmed = data.trim();
        if ((trimmed.startsWith('{') && trimmed.endsWith('}')) ||
            (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
            const j = safeJsonParse(trimmed);
            if (j) {
                if (Array.isArray(j)) return j.join('\n');
                const v = j.text || j.content || j.story || j.data?.text || j.data?.content || j.data?.story || j.data;
                if (typeof v === 'string') return v;
                if (v && typeof v === 'object') {
                    const n = v.text || v.content || v.story;
                    if (typeof n === 'string') return n;
                }
            }
        }
        return data;
    }
    if (typeof data === 'object') {
        const v = data.text || data.content || data.story || data.data?.text || data.data?.content || data.data?.story || data.data;
        if (typeof v === 'string') return v;
    }
    return '';
}

// ============================================
// ===== STATE =====
// ============================================
const pending = new Map();
const cooldowns = new Map();
const busyUsers = new Set();
const cache = new Map();
const seenButtonMsgs = new Map();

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
                params: { ...(q || {}), key: API_KEY },
                timeout: 60000,
                validateStatus: () => true,
                headers: { 'User-Agent': UA, 'Accept': 'application/json,text/plain,*/*' }
            });
            const d = res.data;
            if (res.status >= 400) {
                const msg = (d && (d.message || d.error)) || `HTTP ${res.status}`;
                const err = new Error('API: ' + truncate(typeof msg === 'string' ? msg : JSON.stringify(msg), 90));
                err.noRetry = res.status >= 400 && res.status < 500;
                throw err;
            }
            if (!d || typeof d !== 'object') throw new Error('API response invalid');
            return d;
        } catch (e) {
            lastErr = e;
            if (e.noRetry) break;
            if (i === 0) await sleep(1200);
        }
    }
    throw lastErr || new Error('API request failed');
}
async function api(endpoint, q, cacheKey) {
    const k = `${endpoint}:${cacheKey || JSON.stringify(q)}`;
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
async function downloadToFile(url, dest, onProgress) {
    ensureDirSync(path.dirname(dest));
    rmQuiet(dest);
    let got = 0, total = 0, lastErr = null;
    for (let attempt = 0; attempt <= DL_RETRIES; attempt++) {
        let watchdog = null;
        try {
            const res = await axios({
                url, method: 'GET', responseType: 'stream', timeout: 60000, maxRedirects: 10,
                maxContentLength: Infinity, maxBodyLength: Infinity,
                validateStatus: () => true,
                headers: {
                    'User-Agent': UA,
                    'Accept': '*/*',
                    'Accept-Language': 'en-US,en;q=0.9',
                    ...(got > 0 ? { Range: `bytes=${got}-` } : {})
                }
            });
            if (res.status >= 400) {
                res.data.destroy();
                const err = new Error(`File server HTTP ${res.status}`);
                err.status = res.status;
                err.fatal = res.status >= 400 && res.status < 500 && res.status !== 416 && res.status !== 429;
                throw err;
            }
            const ct = String(res.headers['content-type'] || '').toLowerCase();
            if (ct.includes('text/html')) {
                res.data.destroy();
                throw Object.assign(new Error('Server returned HTML instead of file'), { fatal: true });
            }
            let append = got > 0;
            if (append && res.status !== 206) { got = 0; append = false; }
            if (res.status === 206) {
                const m = String(res.headers['content-range'] || '').match(/\/(\d+)$/);
                if (m) total = parseInt(m[1], 10);
            } else {
                total = parseInt(res.headers['content-length'] || '0', 10) || 0;
            }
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
                if (got > MAX_FILE_BYTES) res.data.destroy(Object.assign(new Error('Exceeds size limit'), { code: 'TOO_BIG', size: got, fatal: true }));
                if (onProgress) { try { onProgress(got, total, attempt); } catch (_) {} }
            });
            const writer = fs.createWriteStream(dest, { flags: append ? 'a' : 'w' });
            await new Promise((resolve, reject) => {
                const onErr = (e) => { try { writer.destroy(); } catch (_) {} reject(e); };
                writer.on('finish', resolve);
                writer.on('error', onErr);
                res.data.on('error', onErr);
                res.data.pipe(writer);
            });
            clearInterval(watchdog); watchdog = null;
            if (total && got < total) throw new Error('Incomplete download');
            if (got < 100) throw Object.assign(new Error('Downloaded file empty'), { fatal: true });
            return { bytes: got };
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
// ===== BUTTON ENGINE =====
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
            out.push({ name: 'single_select', buttonParamsJson: JSON.stringify({
                title: truncate(b.title || 'Select', 25),
                sections: (b.sections || []).map(s => ({
                    title: truncate(s.title || 'Results', 24),
                    rows: (s.rows || []).map(r => ({
                        header: '',
                        title: truncate(r.title, 60),
                        description: truncate(r.description || '', 72),
                        id: r.id
                    }))
                }))
            }) });
        }
    }
    return out;
}
async function sendNative(conn, from, mek, spec, withImage) {
    const B = getBaileys();
    if (!B || typeof conn.relayMessage !== 'function') throw new Error('native unavailable');
    const { generateWAMessageFromContent, proto, prepareWAMessageMedia } = B;
    if (!generateWAMessageFromContent || !proto?.Message?.InteractiveMessage) throw new Error('proto unavailable');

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
async function sendMenuButtons(conn, from, mek, spec) {
    const btns = [];
    for (const b of spec.buttons) {
        if (b.type === 'reply') {
            btns.push({ buttonId: b.id, buttonText: { displayText: truncate(b.text, 25) }, type: 1 });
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
    const seen = new Set();
    const limits = [btns.length, 5, 3].filter(v => {
        if (v <= 0 || seen.has(v)) return false;
        seen.add(v);
        return v <= btns.length;
    });
    for (const lim of limits) {
        try { return await conn.sendMessage(from, buildPayload(btns.slice(0, lim)), { quoted: mek }); }
        catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('menu-style buttons failed');
}
async function sendPlain(conn, from, mek, spec, prefix) {
    let text = spec.text;
    const pfx = prefix || DEFAULT_PREFIX;
    const cmds = spec.buttons.filter(b => b.type === 'reply');
    if (cmds.length) {
        text += `\n\n⌨️ *${small('quick commands')}:*\n` +
            cmds.map(b => `• ${b.text} → ${pfx}${CMD_NAME} ${b.cmd || b.action || ''}`.trim()).join('\n');
    }
    const lists = spec.buttons.filter(b => b.type === 'list');
    for (const L of lists) {
        const rows = [];
        for (const s of L.sections) for (const r of s.rows) rows.push(r);
        if (rows.length) {
            text += `\n\n📋 *${small('or type')}:*\n` +
                rows.map((r, i) => `• ${truncate(r.title, 40)} → ${pfx}${CMD_NAME} ${r.action || (i + 1)}`).join('\n');
        }
    }
    text += `\n\n${spec.footer || FOOTER}`;
    if (spec.image && isHttpUrl(spec.image)) {
        try { return await conn.sendMessage(from, { image: { url: spec.image }, caption: text }, { quoted: mek }); } catch (_) {}
    }
    return conn.sendMessage(from, { text }, { quoted: mek });
}
async function sendUI(conn, from, mek, spec, prefix) {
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
            return await sendPlain(conn, from, mek, spec, prefix);
        } catch (e) {
            console.error(`[JILKATHA] ${mode} send failed:`, e.message);
        }
    }
    return null;
}

// ============================================
// ===== TEXT BUILDERS =====
// ============================================
function helpText(prefix) {
    return (
        `📖 *${mono('JILKATHA STORY READER')}*\n${LINE}\n\n` +
        `*${small('usage')}:*\n` +
        `• ${prefix}${CMD_NAME} <keyword>    → search\n` +
        `• ${prefix}${CMD_NAME} <n>          → select story\n` +
        `• ${prefix}${CMD_NAME} read         → read story\n` +
        `• ${prefix}${CMD_NAME} pdf          → download PDF\n` +
        `• ${prefix}${CMD_NAME} link         → source link\n\n` +
        `*${small('example')}:*\n` +
        `• ${prefix}${CMD_NAME} mage\n` +
        `• ${prefix}${CMD_NAME} 1\n\n` +
        `⚠️ *18+ content* — වැඩිහිටියන්ට පමණයි\n\n` +
        `• Session ${PENDING_TTL_MS / 60000}m · Cooldown ${DL_COOLDOWN_MS / 1000}s\n` +
        `• ${fmtSize(MAX_FILE_BYTES)} ට වැඩි files → link only` +
        FOOT
    );
}
function searchText(query, items) {
    const shown = items.slice(0, MAX_SEARCH_SHOW);
    let t = `📖 *${mono('JILKATHA SEARCH')}*\n${LINE}\n\n` +
        `${mono('Query')} : ${mono(truncate(query, 40))}\n` +
        `${mono('Found')} : ${mono(String(items.length))}\n\n`;
    shown.forEach((it, i) => {
        t += `*${i + 1}.* ${truncate(decodeHtml(it.title || 'Unknown'), 60)}\n`;
    });
    t += `\n👇 *Select Story* බටන් එකෙන් තෝරන්න`;
    return t;
}
function storyText(state) {
    const info = state.info || {};
    let t = `📖 *${mono('STORY INFO')}*\n${LINE}\n\n`;
    t += `📝 *${truncate(info.title || state.title || 'Unknown', 70)}*\n\n`;
    if (info.slug) t += `${mono('Slug')} : ${mono(truncate(info.slug, 50))}\n`;
    t += `\n👇 *Select Action* බටන් එකෙන් තෝරන්න`;
    return t;
}
function txtHeader(title, story) {
    const parts = Math.ceil(story.length / TXT_CHUNK_SIZE);
    return `📖 *${mono('STORY LOADING')}*\n${LINE}\n\n📝 *${truncate(title, 50)}*\n` +
        `📊 *${mono('Chars')}* : ${mono(String(story.length))}\n` +
        `📄 *${mono('Parts')}* : ${mono(String(parts))}`;
}
function noSessionMsg(prefix) {
    return `⌛ Active session එකක් නෑ (expire වෙලා).\n\nමුලින්ම *${prefix}${CMD_NAME} <keyword>* කියලා search කරන්න.`;
}

// ============================================
// ===== BUTTON TOKENS =====
// ============================================
// Unique tokens the main command handler won't recognize (no prefix)
// Format: JK_<ACTION> or JK_SEL_<n>
const BTN = {
    READ: 'JK_READ',
    PDF:  'JK_PDF',
    LINK: 'JK_LINK',
    HELP: 'JK_HELP',
    SEL:  (n) => `JK_SEL_${n}`
};
function parseButtonToken(id) {
    if (!id || typeof id !== 'string') return null;
    const s = id.trim();
    if (!s.startsWith('JK_')) return null;
    const rest = s.slice(3);
    if (/^SEL_(\d{1,3})$/.test(rest)) return { action: 'select', n: parseInt(rest.slice(4), 10) };
    if (/^(READ|TXT|STORY)$/.test(rest)) return { action: 'read' };
    if (/^(PDF|DL|DOWNLOAD)$/.test(rest)) return { action: 'pdf' };
    if (/^(LINK|URL|OPEN)$/.test(rest)) return { action: 'link' };
    if (/^(HELP|NEW|SEARCH)$/.test(rest)) return { action: 'help' };
    return null;
}

// ============================================
// ===== CONTEXT FACTORY =====
// ============================================
function makeCtx(conn, mek, from, senderId, prefix) {
    const userId = String(senderId || mek.key?.participant || from || '').split('@')[0].split(':')[0];
    const key = `${from}:${userId}`;
    const pfx = prefix || DEFAULT_PREFIX;
    return {
        conn, mek, from, userId, key, prefix: pfx,
        react: (e) => conn.sendMessage(from, { react: { text: e, key: mek.key } }).catch(() => {}),
        edit: async (msg, text) => {
            try { if (msg?.key) await conn.sendMessage(from, { text, edit: msg.key }); } catch (_) {}
        },
        del: async (msg) => {
            if (msg?.key) await conn.sendMessage(from, { delete: msg.key }).catch(() => {});
        },
        reply: (text) => conn.sendMessage(from, { text }, { quoted: mek }).catch(() => {})
    };
}

// ============================================
// ===== ACTION HANDLERS (module-level) =====
// ============================================
async function failSend(ctx, loading, text) {
    if (loading?.key) {
        try { await ctx.conn.sendMessage(ctx.from, { text, edit: loading.key }); return; } catch (_) {}
    }
    await ctx.reply(text);
}
async function finishWith(ctx, loading, spec) {
    const sent = await sendUI(ctx.conn, ctx.from, ctx.mek, spec, ctx.prefix);
    if (sent) await ctx.del(loading);
    else if (loading) await failSend(ctx, loading, spec.text + FOOT);
    else await ctx.reply(spec.text + FOOT);
    return sent;
}

async function showActions(ctx, session, loading) {
    setPending(ctx.key, session);
    const btns = [
        { type: 'reply', text: '📖 Read Story (TXT)', id: BTN.READ, cmd: 'read' },
        { type: 'reply', text: '📄 Download PDF', id: BTN.PDF, cmd: 'pdf' },
        { type: 'reply', text: '🔗 Open in Browser', id: BTN.LINK, cmd: 'link' },
        { type: 'reply', text: '🔄 New Search', id: BTN.HELP, cmd: 'help' }
    ];
    return finishWith(ctx, loading, {
        text: storyText(session),
        footer: FOOTER,
        buttons: btns,
        image: session.item?.cover || session.info?.cover || null
    });
}

async function doRead(ctx, session, loading) {
    if (!session) return failSend(ctx, loading, `❌ Session expire වෙලා. නැවත search කරන්න.`);
    const left = coolLeft('dl', ctx.userId, DL_COOLDOWN_MS);
    if (left) return failSend(ctx, loading, `⏱️ තව *${left}s* ඉන්න.`);
    if (busyUsers.has(ctx.userId)) return failSend(ctx, loading, `⏳ කලින් request එක තාම process වෙනවා.`);
    busyUsers.add(ctx.userId);
    coolSet('dl', ctx.userId);
    try {
        await ctx.react('⏳');
        const slug = session.info?.slug || session.item?.slug;
        if (!slug) throw new Error('Slug එක නෑ');
        if (loading) await ctx.edit(loading, `📖 *${mono('FETCHING STORY...')}*\n${LINE}\n\n${truncate(session.info?.title || session.title, 50)}`);

        const res = await axios.get(`${API_BASE}/txt`, {
            params: { slug, key: API_KEY },
            timeout: 60000,
            responseType: 'text',
            transformResponse: [(d) => d],
            validateStatus: () => true,
            headers: { 'User-Agent': UA, 'Accept': 'text/plain,*/*' }
        });
        if (res.status >= 400) throw new Error(`API HTTP ${res.status}`);

        let story = extractStoryText(res.data);
        if (!story || story.length < 50) throw new Error('Story content එක empty');
        story = decodeHtml(story)
            .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n')
            .replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();

        await ctx.edit(loading, txtHeader(session.info?.title || session.title, story));
        const chunks = [];
        for (let i = 0; i < story.length; i += TXT_CHUNK_SIZE) {
            chunks.push(story.substring(i, i + TXT_CHUNK_SIZE));
        }
        for (let i = 0; i < chunks.length; i++) {
            const header = `📖 *Part ${i + 1}/${chunks.length}*\n\n`;
            try {
                await ctx.conn.sendMessage(ctx.from, { text: header + chunks[i] }, { quoted: i === 0 ? ctx.mek : undefined });
            } catch (err) {
                console.error(`[JILKATHA] part ${i + 1} failed:`, err.message);
            }
            if (i < chunks.length - 1) await sleep(1200);
        }
        await ctx.del(loading);
        await sendUI(ctx.conn, ctx.from, ctx.mek, {
            text: `✅ *${mono('STORY END')}*\n${LINE}\n\n📝 ${truncate(session.info?.title || session.title, 50)}\n📄 ${chunks.length} parts`,
            buttons: [
                { type: 'reply', text: '📄 Download PDF', id: BTN.PDF, cmd: 'pdf' },
                { type: 'reply', text: '🔗 Open Source', id: BTN.LINK, cmd: 'link' }
            ]
        }, ctx.prefix);
        await ctx.react('✅');
    } catch (e) {
        console.error('[JILKATHA] read error:', e.message);
        await failSend(ctx, loading, `❌ *${mono('READ FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
        await ctx.react('❌');
    } finally {
        busyUsers.delete(ctx.userId);
    }
}

async function doPdf(ctx, session, loading) {
    if (!session) return failSend(ctx, loading, `❌ Session expire වෙලා. නැවත search කරන්න.`);
    const left = coolLeft('dl', ctx.userId, DL_COOLDOWN_MS);
    if (left) return failSend(ctx, loading, `⏱️ තව *${left}s* ඉන්න.`);
    if (busyUsers.has(ctx.userId)) return failSend(ctx, loading, `⏳ කලින් request එක තාම process වෙනවා.`);
    busyUsers.add(ctx.userId);
    coolSet('dl', ctx.userId);

    let release = null;
    let tmpPath = null;
    try {
        await ctx.react('⏳');
        const slug = session.info?.slug || session.item?.slug;
        if (!slug) throw new Error('Slug එක නෑ');
        if (loading) await ctx.edit(loading, `📄 *${mono('DOWNLOADING PDF...')}*\n${LINE}\n\n${truncate(session.info?.title || session.title, 50)}`);

        release = await acquireSlot();
        const safe = safeName(session.info?.title || session.title || 'story');
        tmpPath = path.join(TMP_DIR, `${safe}_${Date.now()}.pdf`);
        const pdfUrl = `${API_BASE}/pdf?slug=${encodeURIComponent(slug)}&key=${API_KEY}`;

        let lastEdit = 0, lastBytes = 0, lastTime = Date.now(), speed = 0;
        const { bytes } = await downloadToFile(pdfUrl, tmpPath, (got, total, attempt) => {
            const now = Date.now();
            if (now - lastEdit < PROGRESS_EVERY_MS) return;
            const dt = (now - lastTime) / 1000;
            if (dt > 0) speed = speed ? speed * 0.6 + ((got - lastBytes) / dt) * 0.4 : (got - lastBytes) / dt;
            lastEdit = now; lastTime = now; lastBytes = got;
            const pct = total ? Math.floor((got / total) * 100) : 0;
            if (loading) ctx.edit(loading,
                `📥 *${mono('DOWNLOADING PDF...')}*\n${LINE}\n\n📝 ${truncate(session.info?.title || session.title, 50)}\n\n` +
                `${total ? bar(pct) + ' ' + pct + '%' : '▰▱▱▱▱▱▱▱▱▱'}\n` +
                `💾 ${fmtSize(got)}${total ? ' / ' + fmtSize(total) : ''}\n` +
                `⚡ ${speed > 0 ? fmtSize(speed) + '/s' : '-'}` +
                (attempt > 0 ? `\n♻️ Resumed` : '')
            ).catch(() => {});
        });

        const fd = await fs.promises.open(tmpPath, 'r');
        try {
            const magic = Buffer.alloc(5);
            await fd.read(magic, 0, 5, 0);
            if (magic.toString('utf8') !== '%PDF-') {
                throw new Error('File eka PDF ekak nemei (error page)');
            }
        } finally {
            await fd.close().catch(() => {});
        }

        if (loading) await ctx.edit(loading, `📤 *${mono('UPLOADING...')}*\n${LINE}\n\n📝 ${truncate(session.info?.title || session.title, 50)}\n💾 ${fmtSize(bytes)}`);

        await ctx.conn.sendMessage(ctx.from, {
            document: fs.readFileSync(tmpPath),
            mimetype: 'application/pdf',
            fileName: `${safe}.pdf`,
            caption:
                `✅ *${mono('PDF READY')}*\n${LINE}\n\n` +
                `📝 ${truncate(session.info?.title || session.title, 60)}\n` +
                `${mono('Size')} : ${mono(fmtSize(bytes))}` +
                FOOT
        }, { quoted: ctx.mek });

        await ctx.del(loading);
        await ctx.react('✅');
    } catch (e) {
        console.error('[JILKATHA] pdf error:', e.message);
        await failSend(ctx, loading, `❌ *${mono('PDF FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
        await ctx.react('❌');
    } finally {
        rmQuiet(tmpPath);
        if (release) release();
        busyUsers.delete(ctx.userId);
    }
}

async function doLink(ctx, session, loading) {
    if (!session) return failSend(ctx, loading, `❌ Session expire වෙලා.`);
    const storyUrl = session.info?.url || session.item?.url;
    if (!storyUrl) return failSend(ctx, loading, `❌ URL එක නෑ.`);
    await finishWith(ctx, loading, {
        text: `🔗 *${mono('SOURCE LINK')}*\n${LINE}\n\n📝 ${truncate(session.info?.title || session.title, 50)}\n\n${storyUrl}`,
        buttons: [
            { type: 'reply', text: '📖 Read TXT', id: BTN.READ, cmd: 'read' },
            { type: 'reply', text: '📄 PDF', id: BTN.PDF, cmd: 'pdf' }
        ]
    });
}

async function handleStory(ctx, session, n) {
    const maxN = Math.min(session.items.length, MAX_SEARCH_SHOW);
    if (n < 1 || n > maxN) return ctx.reply(`❌ වැරදි number එකක්. 1 - ${maxN} අතර දෙන්න.`);
    const left = coolLeft('select', ctx.userId, SELECT_COOLDOWN_MS);
    if (left) return ctx.reply(`⏱️ තව *${left}s* ඉන්න.`);
    coolSet('select', ctx.userId);

    const picked = session.items[n - 1];
    if (!picked || !picked.slug) return ctx.reply(`❌ Result එකේ slug එකක් නෑ.`);
    await ctx.react('⏳');
    const loading = await ctx.reply(`📡 *${mono('LOADING STORY...')}*\n${LINE}\n\n${truncate(picked.title, 50)}`);
    try {
        const data = await api('story', { slug: picked.slug }, picked.slug);
        const info = data.data || data;
        const st = {
            type: 'story',
            title: info.title || picked.title,
            info: { ...info, slug: picked.slug, url: picked.url || info.url },
            item: picked
        };
        await showActions(ctx, st, loading);
        await ctx.react('✅');
    } catch (e) {
        cooldowns.delete(`select:${ctx.userId}`);
        console.error('[JILKATHA] story error:', e.message);
        await failSend(ctx, loading, `❌ *${mono('FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
        await ctx.react('❌');
    }
}

async function handleSearch(ctx, query) {
    if (query.length < 2) return ctx.reply(`❌ Keyword එක අකුරු 2කට වඩා දෙන්න.`);
    const left = coolLeft('search', ctx.userId, SEARCH_COOLDOWN_MS);
    if (left) return ctx.reply(`⏱️ තව *${left}s* ඉන්න.`);
    coolSet('search', ctx.userId);
    await ctx.react('🔎');
    const loading = await ctx.reply(`🔎 *${mono('SEARCHING...')}*\n${LINE}\n\n${mono(truncate(query, 40))}`);
    try {
        const data = await api('search', { q: query }, query);
        const items = (Array.isArray(data) ? data : (data.items || data.results || [])).filter(x => x && x.slug);
        if (!items.length) {
            await failSend(ctx, loading, `📭 *${mono('NO RESULTS')}*\n${LINE}\n\n"${truncate(query, 40)}" සඳහා කිසිවක් හම්බුණේ නෑ.\n\nවෙන keywords වලින් try කරන්න.` + FOOT);
            await ctx.react('❌'); return;
        }
        setPending(ctx.key, { type: 'search', items, query });
        const shown = items.slice(0, MAX_SEARCH_SHOW);
        await finishWith(ctx, loading, {
            text: searchText(query, items),
            buttons: [{ type: 'list', title: '📂 Select Story', sections: [{
                title: 'Search Results',
                rows: shown.map((it, i) => ({
                    id: BTN.SEL(i + 1),
                    action: String(i + 1),
                    title: `${i + 1}. ${truncate(decodeHtml(it.title || 'Unknown'), 50)}`,
                    description: ''
                }))
            }] }]
        });
        await ctx.react('✅');
    } catch (e) {
        cooldowns.delete(`search:${ctx.userId}`);
        console.error('[JILKATHA] search error:', e.message);
        await failSend(ctx, loading, `❌ *${mono('SEARCH FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}\n\nපස්සේ නැවත try කරන්න.` + FOOT);
        await ctx.react('❌');
    }
}

// ============================================
// ===== BUTTON LISTENER =====
// ============================================
const BTN_INSTALLED = Symbol.for('jilkatha.btnInstalled');

function extractButtonId(msg) {
    const m = msg.message || {};
    if (m.buttonsResponseMessage?.selectedButtonId) return m.buttonsResponseMessage.selectedButtonId;
    if (m.templateButtonReplyMessage?.selectedId) return m.templateButtonReplyMessage.selectedId;
    if (m.listResponseMessage?.singleSelectReply?.selectedRowId) return m.listResponseMessage.singleSelectReply.selectedRowId;
    const native = m.interactiveResponseMessage?.nativeFlowResponseMessage;
    if (native?.paramsJson) {
        const j = safeJsonParse(native.paramsJson);
        if (j?.id) return j.id;
    }
    return null;
}

async function routeButtonAction(ctx, parsed) {
    const session = pending.get(ctx.key);
    if (parsed.action === 'help') {
        return ctx.reply(helpText(ctx.prefix));
    }
    if (parsed.action === 'read') {
        if (!session || session.type !== 'story') return ctx.reply(noSessionMsg(ctx.prefix));
        return doRead(ctx, session, null);
    }
    if (parsed.action === 'pdf') {
        if (!session || session.type !== 'story') return ctx.reply(noSessionMsg(ctx.prefix));
        return doPdf(ctx, session, null);
    }
    if (parsed.action === 'link') {
        if (!session || session.type !== 'story') return ctx.reply(noSessionMsg(ctx.prefix));
        return doLink(ctx, session, null);
    }
    if (parsed.action === 'select') {
        if (!session || session.type !== 'search') return ctx.reply(noSessionMsg(ctx.prefix));
        return handleStory(ctx, session, parsed.n);
    }
}

function installButtonListener(conn) {
    if (!conn || !conn.ev) return;
    if (conn[BTN_INSTALLED]) return;
    conn[BTN_INSTALLED] = true;

    conn.ev.on('messages.upsert', async (evt) => {
        try {
            if (evt.type !== 'notify') return;
            for (const msg of evt.messages || []) {
                if (!msg.message || msg.key?.fromMe) continue;

                const buttonId = extractButtonId(msg);
                if (!buttonId) continue;

                const parsed = parseButtonToken(buttonId);
                if (!parsed) continue;

                // Dedup
                const mid = msg.key.id;
                if (mid) {
                    if (seenButtonMsgs.has(mid)) continue;
                    seenButtonMsgs.set(mid, Date.now());
                    if (seenButtonMsgs.size > 500) {
                        const now = Date.now();
                        for (const [k, t] of seenButtonMsgs) {
                            if (now - t > 60000) seenButtonMsgs.delete(k);
                        }
                    }
                }

                const from = msg.key.remoteJid;
                const sender = msg.key.participant || msg.key.remoteJid;
                const ctx = makeCtx(conn, msg, from, sender, DEFAULT_PREFIX);

                console.log(`[JILKATHA] Button: ${buttonId} → ${parsed.action}${parsed.n ? ' #' + parsed.n : ''} | ${ctx.userId}`);
                await routeButtonAction(ctx, parsed);
            }
        } catch (e) {
            console.error('[JILKATHA] button listener error:', e.message);
        }
    });
    console.log('[JILKATHA] ✅ Button listener installed');
}

// ============================================
// ===== MAIN CMD (no aliases) =====
// ============================================
cmd({
    pattern: CMD_NAME,
    desc: '📖 Jilkatha Sinhala wal katha search & read (18+)',
    category: 'download',
    react: '📖',
    dontAddCommandList: true,
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, prefix: PX }) => {
    // Install button listener once per connection
    installButtonListener(conn);

    const prefix = PX || DEFAULT_PREFIX;
    const ctx = makeCtx(conn, mek, from, sender, prefix);
    const words = (args || []).map(String).filter(Boolean);
    const first = words[0] || '';
    const sub = first.toLowerCase();

    try {
        // No args → help
        if (!words.length || /^(help|h|\?)$/i.test(sub)) {
            return reply(helpText(prefix));
        }

        const session = pending.get(ctx.key);
        const needSession = () => reply(noSessionMsg(prefix));

        // ===== ACTIONS =====
        if (/^(read|txt|story)$/.test(sub)) {
            if (!session || session.type !== 'story') return needSession();
            return await doRead(ctx, session, null);
        }
        if (/^(pdf|dl|download)$/.test(sub)) {
            if (!session || session.type !== 'story') return needSession();
            return await doPdf(ctx, session, null);
        }
        if (/^(link|url|open)$/.test(sub)) {
            if (!session || session.type !== 'story') return needSession();
            return await doLink(ctx, session, null);
        }
        if (/^(list|ls)$/.test(sub)) {
            if (!session || session.type !== 'search') return needSession();
            return await sendUI(conn, from, mek, {
                text: searchText(session.query, session.items),
                buttons: [{ type: 'list', title: '📂 Select Story', sections: [{
                    title: 'Search Results',
                    rows: session.items.slice(0, MAX_SEARCH_SHOW).map((it, i) => ({
                        id: BTN.SEL(i + 1),
                        action: String(i + 1),
                        title: `${i + 1}. ${truncate(decodeHtml(it.title || 'Unknown'), 50)}`,
                        description: ''
                    }))
                }] }]
            }, prefix);
        }

        // ===== NUMBER =====
        if (/^\d{1,3}$/.test(first)) {
            if (!session) return needSession();
            const n = parseInt(first, 10);
            if (session.type === 'search') return await handleStory(ctx, session, n);
            return;
        }

        // ===== TEXT SEARCH =====
        const query = words.join(' ').trim();
        return await handleSearch(ctx, query);
    } catch (error) {
        console.error('❌ JILKATHA Error:', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

module.exports = {
    safeName, bar, fmtSize, fmtDur, downloadToFile, toNativeButtons,
    parseButtonToken, extractButtonId
};
