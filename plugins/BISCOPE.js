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
const API_KEY = String(process.env.SUBVERSE_API_KEY || config.SUBVERSE_API_KEY || 'lsk_FPH2cd3FQW6YqKH6J0W3PnQD');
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

// API එකේ real shape එක: result.downloads[ { id, label, kind, host, type, url, select } ]
//   select = API එකම file එක resolve කරලා දෙන link එක (&pick=N)  ← මුලින්ම මේක try කරනවා
//   url    = baiscope.lk download page එක                         ← fallback
function collectDownloads(data, pageUrl) {
    const lists = [];
    const walk = (node, key = '', depth = 0) => {
        if (depth > 6 || node == null) return;
        if (Array.isArray(node)) {
            if (/^(downloads?|links|dl_links)$/i.test(key) && node.length && node.every(isObj) && node.some((x) => isHttp(x.url) || isHttp(x.select))) lists.push(node);
            node.forEach((n) => walk(n, key, depth + 1));
        } else if (isObj(node)) {
            for (const [k, v] of Object.entries(node)) if (v && typeof v === 'object') walk(v, k, depth + 1);
        }
    };
    walk(data);

    if (lists.length) {
        let items = lists[0].map((x, i) => ({
            id: pick(x, 'id') ?? i + 1,
            label: stripHtml(String(pick(x, 'label', 'name', 'title') || '')),
            kind: String(pick(x, 'kind') || '').toLowerCase(),
            size: String(pick(x, 'size', 'file_size') || ''),
            sources: [...new Set([x.select, x.url].filter(isHttp).map((u) => u.trim()))],
            structured: true
        })).filter((x) => x.sources.length);
        const subs = items.filter((x) => x.kind === 'subtitle');
        return subs.length ? subs : items;
    }
    // shape එක නොහඳුනන වුණොත් generic scan එක
    return collectFiles(data, pageUrl).map((f, i) => ({ id: i + 1, label: f.label, size: f.size, sources: [f.url], structured: false }));
}

// ============================================
// ===== FILE FETCH =====
// baiscope.lk/download/... වගේ link එකක් real subtitle file එකක් වෙනකල් follow කරනවා:
//   redirects (cookies + Referer එක්ක) → HTML page එකක් නම් ඇතුලේ තියෙන download link / form / JS redirect
// ============================================
const MIME = {
    zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
    srt: 'application/x-subrip', ass: 'text/x-ssa', ssa: 'text/x-ssa', vtt: 'text/vtt', sub: 'text/plain'
};
const MAX_HOPS = 8;        // එක request එකක redirect hops
const FETCH_BUDGET = 10;   // එක file එකකට උපරිම requests
const MAX_DEPTH = 3;

class FetchError extends Error {}
const isApiUrl = (u) => String(u).startsWith(API_BASE);

const BROWSER_HEADERS = {
    'User-Agent': UA,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9,si;q=0.8'
};

// file extension එක magic bytes වලින් හොයනවා (Content-Type එක වැරදි වුණත් වැඩ කරන්න)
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

const looksLikeHtml = (buf, ct) => /text\/html/i.test(ct) || /^\s*<(!doctype|html|head|body)/i.test(buf.slice(0, 300).toString('utf8'));
const looksLikeJson = (buf, ct) => /json/i.test(ct) || /^\s*[{[]/.test(buf.slice(0, 5).toString('utf8'));

function absorbCookies(jar, headers) {
    for (const c of [].concat(headers['set-cookie'] || [])) {
        const pair = String(c).split(';')[0];
        const i = pair.indexOf('=');
        if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
}
const cookieHeader = (jar) => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');

// redirects අතින් follow කරනවා — cookies සහ Referer හැම hop එකකම යවන්න
async function request(url, { method = 'GET', body = null, referer, jar }) {
    let current = url;
    let ref = referer;
    for (let hop = 0; hop < MAX_HOPS; hop++) {
        const headers = { ...BROWSER_HEADERS };
        if (ref) headers.Referer = ref;
        if (isApiUrl(current)) { headers['x-api-key'] = API_KEY; headers.Accept = '*/*'; }
        const ck = cookieHeader(jar);
        if (ck) headers.Cookie = ck;
        if (body) headers['Content-Type'] = 'application/x-www-form-urlencoded';

        let resp;
        try {
            resp = await axios({
                url: current, method, data: body, headers,
                responseType: 'arraybuffer', maxRedirects: 0, validateStatus: () => true,
                timeout: FILE_TIMEOUT_MS, maxContentLength: MAX_FILE_BYTES, maxBodyLength: MAX_FILE_BYTES
            });
        } catch (e) {
            if (/maxContentLength/i.test(e.message)) throw new FetchError('File එක ලොකු වැඩියි');
            throw new FetchError(e.code === 'ECONNABORTED' ? 'Site එක respond කළේ නෑ (timeout)' : `Network error: ${e.message}`);
        }
        absorbCookies(jar, resp.headers);

        const loc = resp.headers.location;
        if ([301, 302, 303, 307, 308].includes(resp.status) && loc) {
            ref = current;
            current = new URL(loc, current).href;
            method = 'GET'; body = null;
            continue;
        }
        return { status: resp.status, headers: resp.headers, buf: Buffer.from(resp.data), url: current };
    }
    throw new FetchError('Redirects වැඩියි (loop එකක්)');
}

// ---- HTML page එකකින් download candidates (relative links ඇතුළුව)
const attr = (s, name) => {
    const m = String(s).match(new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
    return m ? (m[1] ?? m[2] ?? m[3]) : null;
};
const JUNK_URL = /\.(css|js|jpe?g|png|gif|webp|svg|ico|woff2?|ttf|map)(\?|#|$)/i;

function extractCandidates(html, base) {
    const found = new Map();
    const add = (raw, score, extra = {}) => {
        if (!raw) return;
        raw = decodeEntities(String(raw)).trim();
        if (!raw || raw.startsWith('#') || /^(javascript|mailto|tel|data):/i.test(raw)) return;
        let u;
        try { u = new URL(raw, base).href; } catch (_) { return; }
        if (!/^https?:/i.test(u) || JUNK_URL.test(u) || u === base) return;
        const method = extra.method || 'GET';
        const key = `${method} ${u} ${extra.body || ''}`;
        if (ARCHIVE_EXT.test(u)) score += 30;
        const prev = found.get(key);
        if (!prev || score > prev.score) found.set(key, { method, url: u, body: extra.body || null, score });
    };

    // <meta http-equiv="refresh" content="0;url=...">
    for (const m of html.matchAll(/<meta[^>]+http-equiv=["']?refresh["']?[^>]*content=["'][^"']*url=([^"'>\s]+)/gi)) add(m[1], 90);

    // <a href> — file extension / "download" වචනය තියෙන ඒවා
    for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
        const href = attr(m[1], 'href');
        if (!href) continue;
        let score = 0;
        if (ARCHIVE_EXT.test(href)) score += 80;
        if (/download/i.test(href)) score += 40;
        if (/download|බාගත|dl/i.test(stripHtml(m[2])) || /download/i.test(m[1])) score += 30;
        if (score > 0) add(href, score);
    }

    // data-href / data-url / data-link / data-download
    for (const m of html.matchAll(/data-(?:href|url|link|download|file)\s*=\s*["']([^"']+)["']/gi)) add(m[1], 55);

    // JS redirects: location.href = '...', window.open('...')
    for (const m of html.matchAll(/(?:location(?:\.href)?\s*=|location\.(?:assign|replace)\(|window\.open\()\s*["'`]([^"'`]+)["'`]/gi)) add(m[1], 70);

    // quote ඇතුලේ තියෙන ඕනම .zip/.rar/.7z/.srt path එකක් (absolute / protocol-relative / root-relative)
    for (const m of html.matchAll(/["'`]((?:https?:)?\/[^"'`\s<>]+?\.(?:zip|rar|7z|srt)(?:\?[^"'`\s<>]*)?)["'`]/gi)) add(m[1], 85);

    // <form> (POST / GET) — download button එක form submit එකක් නම්
    for (const m of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
        const hit = /download|dl/i.test(m[1]) || /download|බාගත/i.test(stripHtml(m[2])) || /download/i.test(attr(m[1], 'action') || '');
        if (!hit) continue;
        const params = new URLSearchParams();
        for (const inp of m[2].matchAll(/<input\b([^>]*)>/gi)) {
            const name = attr(inp[1], 'name');
            if (name) params.set(name, decodeEntities(attr(inp[1], 'value') || ''));
        }
        const method = String(attr(m[1], 'method') || 'GET').toUpperCase();
        const action = attr(m[1], 'action') || base;
        if (method === 'POST') add(action, 60, { method: 'POST', body: params.toString() });
        else { try { const u = new URL(decodeEntities(action), base); params.forEach((v, k) => u.searchParams.set(k, v)); add(u.href, 55); } catch (_) { /* skip */ } }
    }

    return [...found.values()].sort((a, b) => b.score - a.score);
}

const pageTitle = (html) => stripHtml((String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
const headerName = (headers) => {
    const cd = String(headers['content-disposition'] || '');
    let name = (cd.match(/filename\*=(?:UTF-8'')?([^;]+)/i) || [])[1] || (cd.match(/filename="?([^";]+)"?/i) || [])[1] || '';
    try { name = decodeURIComponent(String(name)); } catch (_) { /* keep raw */ }
    return String(name).trim();
};

function toFile(r) {
    const name = headerName(r.headers);
    const urlName = decodeURIComponent(String(r.url).split(/[?#]/)[0].split('/').pop() || '');
    const nameExt = (String(name || urlName).match(/\.([a-z0-9]{2,4})$/i) || [])[1]?.toLowerCase();
    const ext = MIME[nameExt] ? nameExt : (sniffExt(r.buf) || nameExt || 'zip');
    return { buf: r.buf, ext, name: name.replace(/\.[a-z0-9]{2,4}$/i, '') };
}

// candidate එකක් open කරලා: file එකක් නම් return, page එකක් නම් ඇතුලේ තියෙන links follow
async function resolveFile(cand, ctx, depth = 0) {
    const key = `${cand.method} ${cand.url} ${cand.body || ''}`;
    if (depth > MAX_DEPTH || ctx.visited.has(key) || ctx.budget <= 0) return null;
    ctx.visited.add(key);
    ctx.budget--;

    let r;
    try { r = await request(cand.url, { method: cand.method, body: cand.body, referer: cand.referer || ctx.referer, jar: ctx.jar }); }
    catch (e) { ctx.net = ctx.net || e.message; return null; }

    const ct = String(r.headers['content-type'] || '');
    const asText = () => r.buf.toString('utf8');

    if (r.status >= 400) {
        const text = asText();
        if (!ctx.http) ctx.http = { status: r.status, cloudflare: /cloudflare|just a moment|attention required|cf-chl/i.test(text) || /cloudflare/i.test(String(r.headers.server || '')) };
        return null;
    }
    if (!r.buf.length) return null;

    // 1) magic bytes → ඒක file එකක් (Content-Type වැරදි වුණත්)
    if (sniffExt(r.buf)) return toFile(r);

    const html = looksLikeHtml(r.buf, ct);
    const json = !html && looksLikeJson(r.buf, ct);

    // 2) attachment / binary content-type → file එකක් ලෙස සලකනවා
    if (!html && !json && (/attachment/i.test(String(r.headers['content-disposition'] || '')) || /^(application\/(octet-stream|zip|x-zip|x-rar|vnd\.rar|x-7z)|text\/plain)/i.test(ct))) {
        return toFile(r);
    }

    // 3) page එකක් → ඇතුලේ තියෙන links
    const text = asText();
    ctx.page = { url: r.url, status: r.status, ct: ct.split(';')[0] || '?', title: html ? pageTitle(text) : '', snippet: stripHtml(text).slice(0, 300) };

    let cands = [];
    if (json) {
        try {
            const j = JSON.parse(text);
            if (j && (j.status === false || j.success === false || j.error)) ctx.apiError = errorText(j) || 'API error';
            cands = collectFiles(j, r.url).map((f) => ({ method: 'GET', url: f.url, body: null }));
        } catch (_) { /* not json */ }
    } else {
        cands = extractCandidates(text, r.url);
    }
    for (const c of cands.slice(0, 5)) {
        const f = await resolveFile({ ...c, referer: r.url }, ctx, depth + 1);
        if (f) return f;
    }
    return null;
}

function explainFailure(ctx) {
    if (ctx.apiError) return ctx.apiError;
    if (ctx.http?.cloudflare) return 'Site එක bot access block කරනවා (Cloudflare protection)';
    if (ctx.http) return `Site එක HTTP ${ctx.http.status} දුන්නා`;
    if (ctx.page) return `Download page එකේ file link එකක් හම්බුණේ නෑ (${ctx.page.status} • ${ctx.page.ct}${ctx.page.title ? ` • "${clip(ctx.page.title, 40)}"` : ''})`;
    if (ctx.net) return ctx.net;
    return 'File එක ගන්න බැරි වුණා';
}

// post page එක පළමුව open කරලා cookies ගන්නවා (සමහර WP download links වලට ඕන)
async function seedCookies(jar, pageUrl) {
    if (!pageUrl || !/^https?:/i.test(pageUrl)) return;
    try { await request(pageUrl, { referer: REFERER, jar }); } catch (_) { /* optional */ }
}

async function fetchFile(url, referer) {
    const viaApi = isApiUrl(url);
    const ctx = { jar: new Map(), visited: new Set(), budget: FETCH_BUDGET, referer: viaApi ? undefined : (referer || REFERER), http: null, page: null, net: '', apiError: '' };
    if (!viaApi) await seedCookies(ctx.jar, referer);
    const file = await resolveFile({ method: 'GET', url, referer: ctx.referer }, ctx, 0);
    if (file) return file;

    const reason = explainFailure(ctx);
    console.error(`[BAISCOPE] fetch failed: ${url} — ${reason}${ctx.page?.snippet ? ` | page: ${ctx.page.snippet}` : ''}`);
    throw new FetchError(reason);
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
const GENERIC_LABEL = /^(download|file|link|subtitle)?\s*#?\d*$/i;
const pageUrls = (files) => [...new Set([].concat(files).flatMap((f) => f.sources).filter((u) => !isApiUrl(u)))];

// file එකකට sources කිහිපයක් තියෙන්න පුළුවන්: [API select link, baiscope.lk page] — පිළිවෙළට try කරනවා
async function sendOneFile(ctx, file, title, referer, multi = false) {
    const { conn, from, quoted } = ctx;
    let got = null;
    const reasons = [];
    for (const src of file.sources) {
        try { got = await fetchFile(src, referer); break; }
        catch (e) { reasons.push(file.sources.length > 1 ? `${isApiUrl(src) ? 'API' : 'Site'}: ${e.message}` : e.message); }
    }
    if (!got) throw new Error(reasons.join('  •  ') || 'File එක ගන්න බැරි වුණා');

    // "Download" වගේ generic label එකක් file name එකට දාන්නේ නෑ
    const labelName = file.label && !GENERIC_LABEL.test(file.label) ? file.label : '';
    const base = safeFileName(got.name || labelName || `${title}${multi ? `_${file.id}` : ''}`);
    try {
        await conn.sendMessage(from, {
            document: got.buf,
            mimetype: MIME[got.ext] || 'application/octet-stream',
            fileName: `${base}.${got.ext}`,
            caption: `✅ *${clip(title, 60)}*\n\n${FOOTER}`
        }, { quoted });
    } catch (e) {
        throw new Error(`WhatsApp upload failed: ${e.message}`);
    }
}

// files ලැයිස්තුවෙන් පළමු වැඩ කරන එක යවනවා. අසාර්ථක නම් අන්තිම හේතුව return කරනවා
async function sendFirstWorking(ctx, files, title, referer) {
    let reason = '';
    for (const f of files) {
        try { await sendOneFile(ctx, f, title, referer); return { ok: true }; }
        catch (e) { reason = e.message; console.error('[BAISCOPE] file failed:', f.sources.join(' | '), '-', e.message); }
    }
    return { ok: false, reason };
}

const failText = (reason, urls) =>
    `⚠️ File එක auto download කරන්න බැරි වුණා.\n\n` +
    `🔎 ${clip(reason || 'Unknown error', 220)}\n\n` +
    `💡 Browser එකෙන් link එක open කරලා ගන්න:\n${[].concat(urls).filter(Boolean).slice(0, 3).join('\n')}`;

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

        const details = normalizeDetails(detRes.status === 'fulfilled' ? detRes.value : dlRes.value, item);
        const title = details.title || item.title || 'Subtitle';
        const files = collectDownloads(dlRes.value, item.url);

        await clear();
        // details endpoint fail වුණාම හිස් card එකක් යවන්නේ නෑ — file එකේ caption එකේ title එක තියෙනවා
        if (details.fields.length || details.desc || details.image) {
            await sendCard(conn, from, quoted, detailsCaption(details, item), details.image);
        }

        if (!files.length) {
            return reply(`❌ මේකට subtitle file එකක් හම්බුණේ නැහැ.\n\n🔗 ${item.url}`);
        }

        // API එක files කිහිපයක් (pick=1,2,…) දුන්නොත් → තෝරන්න දෙනවා.
        // shape එක නොහඳුනන generic scan එකක් නම්: labels හැම එකකටම වෙනස් නම් විතරක් picker; නැත්නම් mirrors ලෙස පිළිවෙළට try කරනවා
        const distinct = new Set(files.map((f) => f.label).filter(Boolean)).size;
        const askPick = files.length > 1 && (files[0].structured || distinct === files.length);
        if (askPick) {
            const shown = files.slice(0, 15);
            const nameOf = (f) => (f.label && !GENERIC_LABEL.test(f.label) ? f.label : `${f.label || 'File'} #${f.id}`);
            let text = `╭━━〔 📥 *𝗙𝗜𝗟𝗘𝗦* 〕━━⬣\n┃\n`;
            shown.forEach((f, i) => {
                text += `┃ ${String(i + 1).padStart(2, '0')} │ ${clip(nameOf(f), 50)}${f.size ? `  •  ${f.size}` : ''}\n`;
            });
            text += `┃\n╰${LINE}⬣\n👇 *Number එකට reply කරන්න* (සියල්ලම ඕන නම් *all*)\n\n${FOOTER}`;
            const sent = await conn.sendMessage(from, { text }, { quoted });
            setPending(sent?.key?.id, { type: 'files', conn, files: shown, title, url: item.url });
            return;
        }

        const res = await sendFirstWorking(ctx, files, title, item.url);
        if (!res.ok) await reply(failText(res.reason, pageUrls(files)));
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
                    let reason = '';
                    for (const f of state.files.slice(0, 8)) {
                        try { await sendOneFile(ctx, f, state.title, state.url, true); sent++; }
                        catch (e) { reason = e.message; console.error('[BAISCOPE] all/file failed:', e.message); }
                    }
                    if (!sent) await ctx.reply(failText(reason, pageUrls(state.files)));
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
                    await sendOneFile(ctx, f, state.title, state.url, state.files.length > 1);
                } catch (e) {
                    console.error('[BAISCOPE] file pick failed:', e.message);
                    await ctx.reply(failText(e.message, pageUrls(f)));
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
