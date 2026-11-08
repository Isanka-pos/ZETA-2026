// plugins2/BAISCOPE.js — 📝 BAISCOPE SINHALA SUBTITLES  (.baiscope)
// API : subverse-apis.vercel.app  (/api/search | /api/latest | /api/details | /api/download, header: x-api-key)
//
// Usage:
//   .baiscope wandavision          → search → number reply → details card + subtitle file
//   .baiscope latest               → අලුත්ම subtitles
//   .baiscope <baiscope.lk link>   → කෙලින්ම details + subtitle file
//
// Key priority:  ENV SUBVERSE_API_KEY → config.js (SUBVERSE_API_KEY) → HARDCODED_API_KEY

const { cmd } = require('../command');
const axios = require('axios');
let config = {};
try { config = require('../config') || {}; } catch (_) { /* optional */ }

// ============================================
// ===== SETTINGS =====
// ============================================
const HARDCODED_API_KEY = 'lsk_FPH2cd3FQW6YqKH6J0W3PnQD';
const API_BASE = String(process.env.SUBVERSE_API_BASE || config.SUBVERSE_API_BASE || 'https://subverse-apis.vercel.app').replace(/\/+$/, '');
const API_KEY = String(process.env.SUBVERSE_API_KEY || config.SUBVERSE_API_KEY || HARDCODED_API_KEY);
const SITE = 'baiscope';

const MAX_LIST = 20;                          // search / latest results
const MAX_FILE_BYTES = 40 * 1024 * 1024;      // subtitle files පොඩියි; 40MB ඉහළම සීමාව
const API_TIMEOUT_MS = 25000;
const FILE_TIMEOUT_MS = 60000;
const PENDING_TTL_MS = 10 * 60 * 1000;
const PENDING_MAX = 300;
const COOLDOWN_MS = 3000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const REFERER = 'https://baiscope.lk/';

const FOOTER = '> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ*';
const LINE = '━━━━━━━━━━━━━━━━━━━━━━';

// ============================================
// ===== SMALL HELPERS =====
// ============================================
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const isHttp = (s) => typeof s === 'string' && /^https?:\/\/\S+$/i.test(s.trim());
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

function pick(o, ...keys) {
    if (!isObj(o)) return null;
    for (const k of keys) {
        const v = o[k];
        if (v != null && v !== '' && v !== 'N/A' && typeof v !== 'object') return v;
    }
    return null;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
function decodeEntities(s) {
    return String(s)
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
        .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
        .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}
const stripHtml = (s) => decodeEntities(String(s).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function cleanTitle(t) {
    return decodeEntities(String(t ?? ''))
        .replace(/\s*[|–—-]?\s*(Sinhala\s*Sub(title)?s?|සිංහල\s*උප).*$/is, '')
        .replace(/\s+/g, ' ')
        .trim();
}

const safeFileName = (s) => String(s || 'subtitle').replace(/[\\/:*?"<>|\r\n]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 100) || 'subtitle';

// ============================================
// ===== PENDING REPLIES (number select) =====
// ============================================
const pending = new Map();         // bot message id -> state
const registered = new WeakSet();  // conn objects with listener
const cooldowns = new Map();
const busy = new Set();            // chats currently delivering

function setPending(id, data) {
    if (!id) return;
    const old = pending.get(id);
    if (old?.timer) clearTimeout(old.timer);
    if (pending.size >= PENDING_MAX) {
        const first = pending.keys().next().value;
        clearTimeout(pending.get(first)?.timer);
        pending.delete(first);
    }
    const timer = setTimeout(() => pending.delete(id), PENDING_TTL_MS);
    if (timer.unref) timer.unref();
    pending.set(id, { ...data, timer });
}
function cooldownLeft(userId) {
    const left = COOLDOWN_MS - (Date.now() - (cooldowns.get(userId) || 0));
    return left > 0 ? Math.ceil(left / 1000) : 0;
}
function markCooldown(userId) {
    cooldowns.set(userId, Date.now());
    if (cooldowns.size > 500) {
        const cutoff = Date.now() - COOLDOWN_MS * 4;
        for (const [k, v] of cooldowns) if (v < cutoff) cooldowns.delete(k);
    }
}

// ============================================
// ===== API CLIENT =====
// ============================================
class ApiError extends Error {}

const errorText = (d) => {
    if (!d) return '';
    if (typeof d === 'string') return d.slice(0, 120);
    const m = d.message || d.error || d.msg || d.detail;
    return typeof m === 'string' ? m.slice(0, 120) : '';
};

async function api(endpoint, params = {}) {
    let res;
    for (let attempt = 0; attempt < 2; attempt++) {
        try {
            res = await axios.get(`${API_BASE}/api/${endpoint}`, {
                params: { ...params, site: SITE },
                headers: { 'x-api-key': API_KEY, Accept: 'application/json', 'User-Agent': UA },
                timeout: API_TIMEOUT_MS,
                validateStatus: () => true
            });
            if (res.status >= 500 && attempt === 0) { await sleep(1000); continue; }
            break;
        } catch (e) {
            if (attempt === 1) throw new ApiError(e.code === 'ECONNABORTED' ? 'API එක respond කළේ නෑ (timeout)' : `Network error: ${e.message}`);
            await sleep(1000);
        }
    }

    let data = res.data;
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch (_) { /* plain text */ } }

    if (res.status === 401 || res.status === 403) throw new ApiError('API key එක වැරදියි / expire වෙලා');
    if (res.status === 429) throw new ApiError('API rate limit එක ඉවරයි. පොඩ්ඩකින් try කරන්න');
    if (res.status >= 400 || data?.success === false || data?.status === false || data?.status === 'error') {
        throw new ApiError(errorText(data) || `API error (${res.status})`);
    }
    return data;
}

// ============================================
// ===== RESPONSE NORMALIZERS =====
// API එකේ response shape එක docs නැති නිසා ඕනම layout එකක් handle වෙන්න tolerant විදිහට ලියලා තියෙන්නේ
// ============================================
const URL_KEYS = ['url', 'link', 'href', 'permalink', 'post_url', 'page_url'];
const urlOf = (x) => {
    const v = pick(x, ...URL_KEYS);
    return isHttp(v) ? String(v).trim() : null;
};

// response එකේ තියෙන පළමු "post list" එක (title + url තියෙන objects array)
function findList(data) {
    const queue = [data];
    while (queue.length) {
        const n = queue.shift();
        if (Array.isArray(n)) {
            if (n.length && n.every(isObj) && n.some(urlOf)) return n;
            n.forEach((x) => queue.push(x));
        } else if (isObj(n)) {
            Object.values(n).forEach((v) => { if (v && typeof v === 'object') queue.push(v); });
        }
    }
    return [];
}

function normalizeItems(data) {
    const seen = new Set();
    const out = [];
    for (const x of findList(data)) {
        const url = urlOf(x);
        const title = cleanTitle(pick(x, 'title', 'name', 'heading', 'post_title'));
        if (!url || !title || seen.has(url)) continue;
        seen.add(url);
        const image = pick(x, 'image', 'thumbnail', 'thumb', 'poster', 'img', 'cover');
        out.push({
            title, url,
            image: isHttp(image) ? image : null,
            date: pick(x, 'date', 'published', 'posted', 'time', 'uploaded', 'created_at')
        });
    }
    return out;
}

const asText = (v) => {
    if (v == null) return null;
    if (Array.isArray(v)) {
        const parts = v.map((i) => (isObj(i) ? pick(i, 'name', 'title', 'label') : i)).filter((i) => i != null && typeof i !== 'object');
        return parts.length ? parts.join(', ') : null;
    }
    return typeof v === 'object' ? null : String(v);
};

const FIELDS = [
    ['📅', 'Released', /^(year|release(d)?(_?date)?)$/i],
    ['⭐', 'Rating', /^(imdb_?rating|rating|imdb)$/i],
    ['🎭', 'Genre', /^(genres?|categories|category)$/i],
    ['🎬', 'Type', /^type$/i],
    ['🗣', 'Language', /^language$/i],
    ['⏱', 'Runtime', /^(runtime|duration)$/i],
    ['✍️', 'Subtitle by', /^(sub(title)?_?by|translator|translated_?by|author|uploader)$/i],
    ['🗓', 'Posted', /^(date|published|posted|uploaded|updated)$/i]
];

function normalizeDetails(data, fallback) {
    const root = isObj(data?.data) ? data.data : isObj(data?.result) ? data.result : isObj(data) ? data : {};
    // එක level එකක් ඇතුලටත් බලනවා (info / details / meta)
    const scopes = [root, ...['info', 'details', 'meta', 'metadata'].map((k) => root[k]).filter(isObj)];

    const fields = [];
    for (const [icon, label, re] of FIELDS) {
        let val = null;
        for (const s of scopes) {
            const k = Object.keys(s).find((key) => re.test(key));
            if (k) { val = asText(s[k]); if (val) break; }
        }
        if (val) fields.push({ icon, label, value: clip(stripHtml(val), 80) });
    }

    let desc = null;
    for (const s of scopes) { desc = pick(s, 'description', 'plot', 'synopsis', 'overview', 'excerpt', 'content'); if (desc) break; }

    let image = null;
    for (const s of scopes) { const v = pick(s, 'image', 'thumbnail', 'poster', 'cover', 'thumb', 'img'); if (isHttp(v)) { image = v; break; } }

    return {
        title: cleanTitle(pick(root, 'title', 'name', 'heading') || fallback?.title || ''),
        image: image || fallback?.image || null,
        desc: desc ? clip(stripHtml(desc), 380) : null,
        fields
    };
}

// ---- download response → file link candidates
const FILE_LINK_KEY = /^(download(_?(url|link))?|dl(_?(url|link))?|direct(_?(url|link))?|file(_?(url|link))?|url|link|href|src)$/i;
const keyRank = (k) => (/direct/i.test(k) ? 4 : /download|^dl/i.test(k) ? 3 : /file/i.test(k) ? 2 : 1);
const ARCHIVE_EXT = /\.(zip|srt|rar|7z|ass|ssa|vtt|sub)(\?|#|$)/i;
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|svg|ico)(\?|#|$)/i;

function collectFiles(data, pageUrl) {
    const found = new Map(); // url -> { url, label, size, score }

    const add = (url, label, size, rank) => {
        url = String(url).replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
        if (!isHttp(url) || url === pageUrl || IMAGE_EXT.test(url)) return;
        let score = rank * 10;
        if (ARCHIVE_EXT.test(url)) score += 60;
        const prev = found.get(url);
        if (!prev || score > prev.score) found.set(url, { url, label: label ? stripHtml(label) : '', size: size ? String(size) : '', score });
    };

    const walk = (node, depth = 0) => {
        if (depth > 8 || node == null) return;
        if (Array.isArray(node)) {
            node.forEach((n) => (typeof n === 'string' ? add(n, '', '', 1) : walk(n, depth + 1)));
            return;
        }
        if (!isObj(node)) return;

        let best = null;
        for (const [k, v] of Object.entries(node)) {
            if (typeof v === 'string' && isHttp(v) && FILE_LINK_KEY.test(k) && (!best || keyRank(k) > keyRank(best.k))) best = { k, v };
        }
        if (best) add(best.v, pick(node, 'name', 'title', 'label', 'filename', 'file_name', 'quality', 'format'), pick(node, 'size', 'file_size'), keyRank(best.k));
        for (const v of Object.values(node)) if (v && typeof v === 'object') walk(v, depth + 1);
    };
    walk(data);

    return [...found.values()].sort((a, b) => b.score - a.score);
}

// ============================================
// ===== FILE FETCH =====
// ============================================
const MIME = {
    zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
    srt: 'application/x-subrip', ass: 'text/x-ssa', ssa: 'text/x-ssa', vtt: 'text/vtt', sub: 'text/plain'
};

// file extension එක magic bytes වලින් හොයනවා (name එකේ ext එකක් නැති වුණොත් වැදගත්)
function sniffExt(buf) {
    if (buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b) return 'zip';
    if (buf.length > 4 && buf.slice(0, 4).toString('latin1') === 'Rar!') return 'rar';
    if (buf.length > 4 && buf[0] === 0x37 && buf[1] === 0x7a) return '7z';
    const head = buf.slice(0, 2000).toString('utf8');
    if (/\d+:\d+:\d+[,.]\d+\s*-->/.test(head)) return 'srt';
    if (/^\s*WEBVTT/.test(head)) return 'vtt';
    if (/\[Script Info\]/i.test(head)) return 'ass';
    return null;
}

const looksLikeHtml = (buf, ct) => /text\/html/i.test(ct) || /^\s*<(!doctype|html|head|body)/i.test(buf.slice(0, 200).toString('utf8'));

// URL එකෙන් file එක ගන්නවා. HTML/JSON page එකක් ආවොත් ඇතුලේ තියෙන file link එකට hop එකක් (depth 2 දක්වා)
async function fetchFile(url, depth = 0, visited = new Set()) {
    if (depth > 2 || visited.has(url)) return null;
    visited.add(url);

    const resp = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: FILE_TIMEOUT_MS,
        maxRedirects: 8,
        maxContentLength: MAX_FILE_BYTES,
        maxBodyLength: MAX_FILE_BYTES,
        headers: { 'User-Agent': UA, Referer: REFERER, Accept: '*/*' },
        validateStatus: (s) => s >= 200 && s < 400
    });
    const buf = Buffer.from(resp.data);
    const ct = String(resp.headers['content-type'] || '');
    if (!buf.length) return null;

    if (looksLikeHtml(buf, ct) || /json/i.test(ct)) {
        const text = buf.toString('utf8');
        let next = [];
        try { next = collectFiles(JSON.parse(text), url).map((f) => f.url); } catch (_) {
            const hrefs = [...text.matchAll(/(?:href|src)=["']([^"']+)["']/gi)].map((m) => m[1]);
            next = hrefs.filter((h) => ARCHIVE_EXT.test(h) && isHttp(h)).concat(hrefs.filter((h) => /download/i.test(h) && isHttp(h)));
        }
        for (const n of next.slice(0, 4)) {
            const r = await fetchFile(n, depth + 1, visited).catch(() => null);
            if (r) return r;
        }
        return null;
    }

    const cd = String(resp.headers['content-disposition'] || '');
    let name = (cd.match(/filename\*=(?:UTF-8'')?([^;]+)/i) || [])[1] || (cd.match(/filename="?([^";]+)"?/i) || [])[1] || '';
    try { name = decodeURIComponent(String(name)); } catch (_) { /* keep raw */ }
    const urlName = decodeURIComponent(String(url).split(/[?#]/)[0].split('/').pop() || '');

    const nameExt = (String(name || urlName).match(/\.([a-z0-9]{2,4})$/i) || [])[1]?.toLowerCase();
    const ext = MIME[nameExt] ? nameExt : (sniffExt(buf) || nameExt || 'zip');
    return { buf, ext, name: String(name || '').replace(/\.[a-z0-9]{2,4}$/i, '') };
}

// ============================================
// ===== MESSAGE BUILDERS =====
// ============================================
async function sendCard(conn, from, quoted, text, image) {
    if (image) {
        try { return await conn.sendMessage(from, { image: { url: image }, caption: text }, { quoted }); }
        catch (_) { /* poster load fail → text only */ }
    }
    return conn.sendMessage(from, { text }, { quoted });
}

async function showList(ctx, { heading, query, items, type }) {
    const { conn, from, quoted } = ctx;
    const list = items.slice(0, MAX_LIST);

    let text = `╭━━〔 📝 *𝗕𝗔𝗜𝗦𝗖𝗢𝗣𝗘* 〕━━⬣\n┃\n┃ ${heading}${query ? ` *${clip(query, 40)}*` : ''}\n┃ 📦 ${list.length} result${list.length === 1 ? '' : 's'}\n┃\n`;
    list.forEach((it, i) => {
        text += `┃ ${String(i + 1).padStart(2, '0')} │ ${clip(it.title, 62)}\n`;
    });
    text += `┃\n╰${LINE}⬣\n👇 *Number එකට reply කරන්න*\n\n${FOOTER}`;

    const withImage = list.find((x) => x.image);
    const sent = await sendCard(conn, from, quoted, text, withImage?.image);
    setPending(sent?.key?.id, { type, conn, items: list });
}

function detailsCaption(d, item) {
    const title = d.title || item.title || 'Subtitle';
    let text = `╭━━〔 📝 *𝗦𝗨𝗕𝗧𝗜𝗧𝗟𝗘* 〕━━⬣\n┃\n┃ 🎬 *${clip(title, 70)}*\n┃\n`;
    for (const f of d.fields) text += `┃ ${f.icon} ${f.label}: ${f.value}\n`;
    if (d.fields.length) text += '┃\n';
    if (d.desc) text += `┃ ${d.desc.replace(/\n/g, ' ')}\n┃\n`;
    text += `╰${LINE}⬣\n\n${FOOTER}`;
    return text;
}

// ============================================
// ===== DELIVERY (details + subtitle file) =====
// ============================================
async function sendOneFile(ctx, file, title) {
    const { conn, from, quoted } = ctx;
    const got = await fetchFile(file.url);
    if (!got) throw new Error('File එක ගන්න බැරි වුණා');

    const base = safeFileName(file.label || got.name || title);
    await conn.sendMessage(from, {
        document: got.buf,
        mimetype: MIME[got.ext] || 'application/octet-stream',
        fileName: `${base}.${got.ext}`,
        caption: `✅ *${clip(title, 60)}*\n\n${FOOTER}`
    }, { quoted });
}

// files ලැයිස්තුවෙන් පළමු වැඩ කරන එක යවනවා
async function sendFirstWorking(ctx, files, title) {
    let lastErr = null;
    for (const f of files) {
        try { await sendOneFile(ctx, f, title); return true; }
        catch (e) { lastErr = e; console.error('[BAISCOPE] file failed:', f.url, '-', e.message); }
    }
    if (lastErr) console.error('[BAISCOPE] all candidates failed');
    return false;
}

async function deliver(ctx, item) {
    const { conn, from, quoted, reply } = ctx;
    if (busy.has(from)) return reply('⏳ මේ chat එකේ තව request එකක් run වෙනවා. ඉවර වුණාම try කරන්න.');
    busy.add(from);

    const progress = await conn.sendMessage(from, { text: `⏳ *${clip(item.title || 'Subtitle', 50)}* ලබාගන්නවා...` }, { quoted }).catch(() => null);
    const clear = () => progress?.key && conn.sendMessage(from, { delete: progress.key }).catch(() => {});

    try {
        const [detRes, dlRes] = await Promise.allSettled([
            api('details', { url: item.url }),
            api('download', { url: item.url })
        ]);

        if (dlRes.status === 'rejected') throw dlRes.reason;

        const details = normalizeDetails(detRes.status === 'fulfilled' ? detRes.value : null, item);
        const title = details.title || item.title || 'Subtitle';
        const files = collectFiles(dlRes.value, item.url);

        await clear();
        // details endpoint fail වුණාම හිස් card එකක් යවන්නේ නෑ — file එකේ caption එකේ title එක තියෙනවා
        if (details.fields.length || details.desc || details.image) {
            await sendCard(conn, from, quoted, detailsCaption(details, item), details.image);
        }

        if (!files.length) {
            return reply(`❌ මේකට subtitle file එකක් හම්බුණේ නැහැ.\n\n🔗 ${item.url}`);
        }

        // labels හැම එකකටම වෙනස් නම් → තෝරන්න දෙනවා; නැත්නම් mirrors ලෙස සලකලා පිළිවෙළට try කරනවා
        const distinct = new Set(files.map((f) => f.label).filter(Boolean)).size;
        if (files.length > 1 && distinct === files.length) {
            let text = `╭━━〔 📥 *𝗙𝗜𝗟𝗘𝗦* 〕━━⬣\n┃\n`;
            files.slice(0, 15).forEach((f, i) => {
                text += `┃ ${String(i + 1).padStart(2, '0')} │ ${clip(f.label, 50)}${f.size ? `  •  ${f.size}` : ''}\n`;
            });
            text += `┃\n╰${LINE}⬣\n👇 *Number එකට reply කරන්න* (සියල්ලම ඕන නම් *all*)\n\n${FOOTER}`;
            const sent = await conn.sendMessage(from, { text }, { quoted });
            setPending(sent?.key?.id, { type: 'files', conn, files: files.slice(0, 15), title, url: item.url });
            return;
        }

        const ok = await sendFirstWorking(ctx, files, title);
        if (!ok) {
            await reply(`⚠️ File එක auto download කරන්න බැරි වුණා. Link එකෙන් ගන්න:\n\n${files.slice(0, 3).map((f) => f.url).join('\n')}`);
        }
    } catch (e) {
        console.error('[BAISCOPE] deliver:', e.message);
        await clear();
        await reply(`❌ *Failed*\n\n⚠️ ${clip(e.message, 140)}\n\n${FOOTER}`);
    } finally {
        busy.delete(from);
    }
}

// ============================================
// ===== REPLY LISTENER (session එකකට එක පාරයි) =====
// ============================================
function registerListener(conn) {
    if (registered.has(conn)) return;
    registered.add(conn);

    conn.ev.on('messages.upsert', async ({ messages }) => {
        try {
            const msg = messages?.[0];
            if (!msg?.message) return;
            const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
            if (!replyId || !text) return;

            const state = pending.get(replyId);
            if (!state || state.conn !== conn) return; // වෙන session එකක card එකක්

            const word = String(text).trim().toLowerCase();
            const from = msg.key.remoteJid;
            const ctx = { conn, from, quoted: msg, reply: (t) => conn.sendMessage(from, { text: t }, { quoted: msg }) };

            if (state.type === 'files' && word === 'all') {
                if (busy.has(from)) return ctx.reply('⏳ තව request එකක් run වෙනවා.');
                busy.add(from);
                try {
                    let sent = 0;
                    for (const f of state.files.slice(0, 8)) {
                        try { await sendOneFile(ctx, f, state.title); sent++; }
                        catch (e) { console.error('[BAISCOPE] all/file failed:', e.message); }
                    }
                    if (!sent) await ctx.reply(`⚠️ Files auto download කරන්න බැරි වුණා.\n\n🔗 ${state.url}`);
                } finally { busy.delete(from); }
                return;
            }

            if (!/^\d+$/.test(word)) return;
            const n = parseInt(word, 10);

            if (state.type === 'search' || state.type === 'latest') {
                const item = state.items[n - 1];
                if (!item) return ctx.reply('❌ වැරදි number එකක්.');
                return deliver(ctx, item);
            }

            if (state.type === 'files') {
                const f = state.files[n - 1];
                if (!f) return ctx.reply('❌ වැරදි number එකක්.');
                if (busy.has(from)) return ctx.reply('⏳ තව request එකක් run වෙනවා.');
                busy.add(from);
                try {
                    await sendOneFile(ctx, f, state.title);
                } catch (e) {
                    console.error('[BAISCOPE] file pick failed:', e.message);
                    await ctx.reply(`⚠️ File එක auto download කරන්න බැරි වුණා.\n\n🔗 ${f.url}`);
                } finally { busy.delete(from); }
            }
        } catch (err) {
            console.error('[BAISCOPE] listener error:', err.message);
        }
    });
}

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'baiscope',
    alias: ['', ''],
    desc: '📝 Baiscope Sinhala subtitles search & download',
    category: 'download',
    react: '📝',
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const prefix = (config && config.PREFIX) || '.';
    try {
        registerListener(conn);
        const query = String(q || '').trim();
        const ctx = { conn, from, quoted: mek, reply };

        if (!query) {
            return reply(
                `╭━━〔 📝 *𝗕𝗔𝗜𝗦𝗖𝗢𝗣𝗘* 〕━━⬣\n┃\n` +
                `┃ 📌 *Usage*\n` +
                `┃ ${prefix}baiscope <name>     search\n` +
                `┃ ${prefix}baiscope latest     අලුත්ම subtitles\n` +
                `┃ ${prefix}baiscope <link>     කෙලින්ම download\n┃\n` +
                `┃ 💡 ${prefix}baiscope wandavision\n┃\n` +
                `╰${LINE}⬣\n\n${FOOTER}`
            );
        }

        const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];
        const left = cooldownLeft(userId);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        markCooldown(userId);

        // ---- link එකක්
        const linkMatch = query.match(/https?:\/\/[^\s<>"']+/i);
        if (linkMatch) {
            const url = linkMatch[0].replace(/[),.;!?]+$/, '');
            if (!/baiscope\.lk/i.test(url)) return reply('❌ baiscope.lk link එකක් විතරයි support කරන්නේ.');
            return await deliver(ctx, { title: '', url, image: null });
        }

        // ---- latest
        if (/^(latest|new|නව|අලුත්)$/i.test(query)) {
            const items = normalizeItems(await api('latest'));
            if (!items.length) return reply('❌ Latest list එක හම්බුණේ නැහැ.');
            return await showList(ctx, { heading: '🆕 Latest subtitles', query: '', items, type: 'latest' });
        }

        // ---- search
        const items = normalizeItems(await api('search', { q: query }));
        if (!items.length) return reply(`❌ *${clip(query, 40)}* සඳහා කිසිවක් හම්බුණේ නැහැ.`);
        await showList(ctx, { heading: '🔎', query, items, type: 'search' });
    } catch (e) {
        console.error('[BAISCOPE] command:', e.message);
        reply(`❌ *Failed*\n\n⚠️ ${clip(e.message, 140)}\n\n${FOOTER}`);
    }
});
