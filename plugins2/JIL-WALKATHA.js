// plugins2/JILKATHA.js — 📖 JILKATHA STORY READER
// API : api.kcey.online (/api/jilkatha/{search|story|txt|pdf})
//
// Simple: search → pick story → pick action (read txt / download pdf / link)

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('../config') || {};

// ============================================
// ===== 👇 SETTINGS (මෙතනින් වෙනස් කරන්න) 👇 =====
// ============================================
const HARDCODED_API_KEY = 'kcey_b1996245b13ef54fd0dc172be6b2177d1ab3';
const HARDCODED_BUTTON_MODE = 'auto';   // 'auto' | 'menu' | 'native' | 'legacy' | 'text'

// ============================================
// ===== Priority: ENV → config.js → hardcoded =====
// ============================================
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
    await fs.ensureDir(path.dirname(dest));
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
                const chunks = []; let n = 0;
                for await (const c of res.data) {
                    chunks.push(c);
                    n += c.length;
                    if (n > 200000) { res.data.destroy(); break; }
                }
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
                writer.on('finish', resolve);
                writer.on('error', reject);
                res.data.on('error', reject);
                res.data.pipe(writer);
            });
            clearInterval(watchdog);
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
            }) });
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
    const limits = [btns.length, 5, 3].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
    for (const lim of limits) {
        try { return await conn.sendMessage(from, buildPayload(btns.slice(0, lim)), { quoted: mek }); }
        catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('menu-style buttons failed');
}
async function sendPlain(conn, from, mek, spec) {
    let text = spec.text;
    const cmds = spec.buttons.filter(b => b.type === 'reply');
    if (cmds.length) text += `\n\n⌨️ *${small('quick commands')}:*\n` + cmds.map(b => `• ${b.text} → ${b.id}`).join('\n');
    const lists = spec.buttons.filter(b => b.type === 'list');
    for (const L of lists) {
        const rows = [];
        for (const s of L.sections) for (const r of s.rows) rows.push(r);
        if (rows.length) text += `\n\n📋 *${small('or type')}:*\n` + rows.map(r => `• ${r.title} → ${r.id}`).join('\n');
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
        `• ${prefix}jk <keyword>    → search\n` +
        `• ${prefix}jk <n>          → select story\n\n` +
        `*${small('actions')}:*\n` +
        `• 📖 Read Story (TXT)\n` +
        `• 📄 Download PDF\n` +
        `• 🔗 Open in Browser\n\n` +
        `*${small('example')}:*\n` +
        `• ${prefix}jk mage\n` +
        `• ${prefix}jk 1\n\n` +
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
    if (info.url) t += `${mono('Source')} : ${small('kcey api')}\n`;
    t += `\n👇 *Select Action* බටන් එකෙන් තෝරන්න`;
    return t;
}
function txtHeader(title, story) {
    const parts = Math.ceil(story.length / TXT_CHUNK_SIZE);
    return `📖 *${mono('STORY LOADING')}*\n${LINE}\n\n📝 *${truncate(title, 50)}*\n` +
        `📊 *${mono('Chars')}* : ${mono(String(story.length))}\n` +
        `📄 *${mono('Parts')}* : ${mono(String(parts))}`;
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'jilkatha',
    alias: ['', ''],
    desc: '📖 Jilkatha Sinhala wal katha search & read (18+)',
    category: 'download',
    react: '📖',
    dontAddCommandList: true,
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, prefix: PX }) => {
    const prefix = PX || (config && config.PREFIX) || '.';
    const P = (sub) => `${prefix}jk ${sub}`;
    const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];
    const key = `${from}:${userId}`;
    const words = (args || []).map(String).filter(Boolean);
    const first = words[0] || '';
    const sub = first.toLowerCase();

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

    // ---------- SHOW STORY ACTIONS ----------
    const showActions = async (state, loading) => {
        setPending(key, state);
        const title = state.info?.title || state.title || 'Story';
        const storyUrl = state.info?.url || state.item?.url || '#';
        const btns = [
            { type: 'reply', text: '📖 Read Story (TXT)', id: P('read') },
            { type: 'reply', text: '📄 Download PDF', id: P('pdf') },
            { type: 'reply', text: '🔗 Open in Browser', id: P('link') },
            { type: 'reply', text: '🔄 New Search', id: P('help') }
        ];
        const spec = {
            text: storyText(state),
            footer: FOOTER,
            buttons: btns,
            image: state.item?.cover || state.info?.cover || null
        };
        return finishWith(loading, spec);
    };

    // ---------- READ TXT ----------
    const doRead = async (state, loading) => {
        if (!state) return fail(loading, `❌ Session expire වෙලා. නැවත search කරන්න.`);
        const left = coolLeft('dl', userId, DL_COOLDOWN_MS);
        if (left) return fail(loading, `⏱️ තව *${left}s* ඉන්න.`);
        if (busyUsers.has(userId)) return fail(loading, `⏳ කලින් request එක තාම process වෙනවා.`);
        busyUsers.add(userId);
        coolSet('dl', userId);
        try {
            await react('⏳');
            const slug = state.info?.slug || state.item?.slug;
            if (!slug) throw new Error('Slug එක නෑ');
            if (loading) await edit(loading, `📖 *${mono('FETCHING STORY...')}*\n${LINE}\n\n${truncate(state.info?.title || state.title, 50)}`);
            const res = await axios.get(`${API_BASE}/txt`, {
                params: { slug, key: API_KEY },
                timeout: 60000,
                responseType: 'text',
                validateStatus: () => true,
                headers: { 'User-Agent': UA, 'Accept': 'text/plain,*/*' }
            });
            if (res.status >= 400) throw new Error(`API HTTP ${res.status}`);
            let story = typeof res.data === 'string' ? res.data : String(res.data || '');
            if (!story || story.length < 50) throw new Error('Story content එක empty');
            // Clean HTML
            story = decodeHtml(story)
                .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n')
                .replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();
            await edit(loading, txtHeader(state.info?.title || state.title, story));
            const chunks = [];
            for (let i = 0; i < story.length; i += TXT_CHUNK_SIZE) {
                chunks.push(story.substring(i, i + TXT_CHUNK_SIZE));
            }
            for (let i = 0; i < chunks.length; i++) {
                const header = `📖 *Part ${i + 1}/${chunks.length}*\n\n`;
                await conn.sendMessage(from, { text: header + chunks[i] }, { quoted: i === 0 ? mek : undefined });
                if (i < chunks.length - 1) await sleep(1200);
            }
            await del(loading);
            await sendUI(conn, from, mek, {
                text: `✅ *${mono('STORY END')}*\n${LINE}\n\n📝 ${truncate(state.info?.title || state.title, 50)}\n📄 ${chunks.length} parts`,
                buttons: [
                    { type: 'reply', text: '📄 Download PDF', id: P('pdf') },
                    { type: 'reply', text: '🔗 Open Source', id: P('link') }
                ]
            });
            await react('✅');
        } catch (e) {
            console.error('[JILKATHA] read error:', e.message);
            await fail(loading, `❌ *${mono('READ FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
            await react('❌');
        } finally {
            busyUsers.delete(userId);
        }
    };

    // ---------- DOWNLOAD PDF ----------
    const doPdf = async (state, loading) => {
        if (!state) return fail(loading, `❌ Session expire වෙලා. නැවත search කරන්න.`);
        const left = coolLeft('dl', userId, DL_COOLDOWN_MS);
        if (left) return fail(loading, `⏱️ තව *${left}s* ඉන්න.`);
        if (busyUsers.has(userId)) return fail(loading, `⏳ කලින් request එක තාම process වෙනවා.`);
        busyUsers.add(userId);
        coolSet('dl', userId);

        let release = null;
        let tmpPath = null;
        try {
            await react('⏳');
            const slug = state.info?.slug || state.item?.slug;
            if (!slug) throw new Error('Slug එක නෑ');

            if (loading) await edit(loading, `📄 *${mono('DOWNLOADING PDF...')}*\n${LINE}\n\n${truncate(state.info?.title || state.title, 50)}`);

            release = await acquireSlot();
            const safe = safeName(state.info?.title || state.title || 'story');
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
                if (loading) edit(loading,
                    `📥 *${mono('DOWNLOADING PDF...')}*\n${LINE}\n\n📝 ${truncate(state.info?.title || state.title, 50)}\n\n` +
                    `${total ? bar(pct) + ' ' + pct + '%' : '▰▱▱▱▱▱▱▱▱▱'}\n` +
                    `💾 ${fmtSize(got)}${total ? ' / ' + fmtSize(total) : ''}\n` +
                    `⚡ ${speed > 0 ? fmtSize(speed) + '/s' : '-'}` +
                    (attempt > 0 ? `\n♻️ Resumed` : '')
                ).catch(() => {});
            });

            // Verify it's a PDF
            const fd = await fs.open(tmpPath, 'r');
            const magic = Buffer.alloc(5);
            await fd.read(magic, 0, 5, 0);
            await fd.close();
            if (magic.toString('utf8') !== '%PDF-') {
                throw new Error('File eka PDF ekak nemei (error page)');
            }

            if (loading) await edit(loading, `📤 *${mono('UPLOADING...')}*\n${LINE}\n\n📝 ${truncate(state.info?.title || state.title, 50)}\n💾 ${fmtSize(bytes)}`);

            await conn.sendMessage(from, {
                document: { url: tmpPath },
                mimetype: 'application/pdf',
                fileName: `${safe}.pdf`,
                caption:
                    `✅ *${mono('PDF READY')}*\n${LINE}\n\n` +
                    `📝 ${truncate(state.info?.title || state.title, 60)}\n` +
                    `${mono('Size')} : ${mono(fmtSize(bytes))}` +
                    FOOT
            }, { quoted: mek });

            await del(loading);
            await react('✅');
        } catch (e) {
            console.error('[JILKATHA] pdf error:', e.message);
            await fail(loading, `❌ *${mono('PDF FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
            await react('❌');
        } finally {
            rmQuiet(tmpPath);
            if (release) release();
            busyUsers.delete(userId);
        }
    };

    // ---------- SHOW LINK ----------
    const doLink = async (state, loading) => {
        if (!state) return fail(loading, `❌ Session expire වෙලා.`);
        const storyUrl = state.info?.url || state.item?.url;
        if (!storyUrl) return fail(loading, `❌ URL එක නෑ.`);
        await finishWith(loading, {
            text: `🔗 *${mono('SOURCE LINK')}*\n${LINE}\n\n📝 ${truncate(state.info?.title || state.title, 50)}\n\n${storyUrl}`,
            buttons: [
                { type: 'reply', text: '📖 Read TXT', id: P('read') },
                { type: 'reply', text: '📄 PDF', id: P('pdf') }
            ]
        });
    };

    // ---------- HANDLE STORY ----------
    const handleStory = async (state, n) => {
        const maxN = Math.min(state.items.length, MAX_SEARCH_SHOW);
        if (n < 1 || n > maxN) return reply(`❌ වැරදි number එකක්. 1 - ${maxN} අතර දෙන්න.`);
        const left = coolLeft('search', userId, SEARCH_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        coolSet('search', userId);
        const picked = state.items[n - 1];
        if (!picked || !picked.slug) return reply(`❌ Result එකේ slug එකක් නෑ.`);
        await react('⏳');
        const loading = await reply(`📡 *${mono('LOADING STORY...')}*\n${LINE}\n\n${truncate(picked.title, 50)}`);
        try {
            const data = await api('story', { slug: picked.slug }, picked.slug);
            const info = data.data || data;
            const st = {
                type: 'story',
                title: info.title || picked.title,
                info: { ...info, slug: picked.slug, url: picked.url || info.url },
                item: picked,
                lastAction: null
            };
            await showActions(st, loading);
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[JILKATHA] story error:', e.message);
            await fail(loading, `❌ *${mono('FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
            await react('❌');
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
            `මුලින්ම *${prefix}jk <keyword>* කියලා search කරන්න.`
        );

        // ===== ACTIONS =====
        if (/^(read|txt|story)$/.test(sub)) {
            if (!state0 || state0.type !== 'story') return needSession();
            return await doRead(state0, null);
        }
        if (/^(pdf|dl|download)$/.test(sub)) {
            if (!state0 || state0.type !== 'story') return needSession();
            return await doPdf(state0, null);
        }
        if (/^(link|url|open)$/.test(sub)) {
            if (!state0 || state0.type !== 'story') return needSession();
            return await doLink(state0, null);
        }
        if (/^(list|ls)$/.test(sub)) {
            if (!state0 || state0.type !== 'search') return needSession();
            return await sendUI(conn, from, mek, {
                text: searchText(state0.query, state0.items),
                buttons: [{ type: 'list', title: '📂 Select Story', sections: [{
                    title: 'Search Results',
                    rows: state0.items.slice(0, MAX_SEARCH_SHOW).map((it, i) => ({
                        id: P(String(i + 1)),
                        title: `${i + 1}. ${truncate(decodeHtml(it.title || 'Unknown'), 50)}`,
                        description: ''
                    }))
                }] }]
            });
        }

        // ===== NUMBER =====
        const isNumber = /^\d{1,3}$/.test(first);
        if (isNumber) {
            if (!state0) return needSession();
            const n = parseInt(first, 10);
            if (state0.type === 'search') return await handleStory(state0, n);
            return;
        }

        // ===== TEXT SEARCH =====
        const query = words.join(' ').trim();
        if (query.length < 2) return reply(`❌ Keyword එක අකුරු 2කට වඩා දෙන්න.`);
        const left = coolLeft('search', userId, SEARCH_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        coolSet('search', userId);
        await react('🔎');
        const loading = await reply(`🔎 *${mono('SEARCHING...')}*\n${LINE}\n\n${mono(truncate(query, 40))}`);
        try {
            const data = await api('search', { q: query }, query);
            const items = (Array.isArray(data) ? data : (data.items || data.results || [])).filter(x => x && x.slug);
            if (!items.length) {
                await fail(loading, `📭 *${mono('NO RESULTS')}*\n${LINE}\n\n"${truncate(query, 40)}" සඳහා කිසිවක් හම්බුණේ නෑ.\n\nවෙන keywords වලින් try කරන්න.` + FOOT);
                await react('❌'); return;
            }
            setPending(key, { type: 'search', items, query });
            const shown = items.slice(0, MAX_SEARCH_SHOW);
            await finishWith(loading, {
                text: searchText(query, items),
                buttons: [{ type: 'list', title: '📂 Select Story', sections: [{
                    title: 'Search Results',
                    rows: shown.map((it, i) => ({
                        id: P(String(i + 1)),
                        title: `${i + 1}. ${truncate(decodeHtml(it.title || 'Unknown'), 50)}`,
                        description: ''
                    }))
                }] }]
            });
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[JILKATHA] search error:', e.message);
            await fail(loading, `❌ *${mono('SEARCH FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}\n\nපස්සේ නැවත try කරන්න.` + FOOT);
            await react('❌');
        }
    } catch (error) {
        console.error('❌ JILKATHA Error (safe):', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

module.exports = {
    safeName, bar, fmtSize, fmtDur, downloadToFile, toNativeButtons
};
