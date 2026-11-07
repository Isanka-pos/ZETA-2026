// plugins2/CINESUBZ.js — 📺 CINESUBZ TV SERIES  (.cinesub)
// API : api.chamindu.site  (/api/v1/movies/cinesubz/tv/{search|info|dl}  +  pay_link resolver)
//
// Flow:  .cinesub avatar
//          → search results (number reply)
//          → episode list   (number reply, n / p = next / prev page)
//          → quality list   (number reply)
//          → file download වෙලා WhatsApp එකට document (video) විදිහට upload වෙනවා ✅
//
// Direct use:
//   .cinesub <tvshows url>    → episode list
//   .cinesub <episodes url>   → quality list
//
// API key priority:  ENV CHAMINDU_API_KEY → movie-apis.js (CHAMINDU_KEY) → HARDCODED_API_KEY

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');

let movieApis = {};
try { movieApis = require('../movie-apis') || {}; } catch (_) { /* optional */ }

// ============================================
// ===== SETTINGS =====
// ============================================
const HARDCODED_API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';

const API_BASE = String(process.env.CHAMINDU_API_BASE || movieApis.CHAMINDU_BASE || 'https://api.chamindu.site/api/v1/movies').replace(/\/+$/, '');
const API_KEY = String(process.env.CHAMINDU_API_KEY || movieApis.CHAMINDU_KEY || HARDCODED_API_KEY);

const EP = {
    search: `${API_BASE}/cinesubz/tv/search`,
    info: `${API_BASE}/cinesubz/tv/info`,
    dl: `${API_BASE}/cinesubz/tv/dl`
};

// ============================================
// ===== LIMITS =====
// ============================================
const MAX_BYTES = 1.9 * 1024 * 1024 * 1024;   // WhatsApp ~2GB limit
const MAX_CONCURRENT = 2;                      // bot එකේ එකවර downloads
const DL_ATTEMPTS = 3;
const IDLE_MS = 75 * 1000;                     // data නොආවොත් stall
const PROGRESS_EVERY_MS = 7 * 1000;
const PENDING_TTL_MS = 10 * 60 * 1000;
const PENDING_MAX = 300;
const MAX_SEARCH_SHOW = 15;
const EP_PAGE = 30;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const REFERER = 'https://cinesubz.lk/';

const FOOTER = '> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ*';
const LINE = '━━━━━━━━━━━━━━━━━━━━━━';
const TMP_PREFIX = 'cinesub_';

// ============================================
// ===== STATE =====
// ============================================
const pending = new Map();        // bot message id -> state
const busyChats = new Set();
const registered = new WeakSet(); // conn objects with listener
let activeDownloads = 0;

function setPending(id, data) {
    if (!id) return;
    const old = pending.get(id);
    if (old?.timer) clearTimeout(old.timer);
    if (pending.size >= PENDING_MAX) {
        const first = pending.keys().next().value;
        const o = pending.get(first);
        if (o?.timer) clearTimeout(o.timer);
        pending.delete(first);
    }
    const timer = setTimeout(() => pending.delete(id), PENDING_TTL_MS);
    if (timer.unref) timer.unref();
    pending.set(id, { ...data, timer });
}
function dropPending(id) {
    const s = pending.get(id);
    if (s?.timer) clearTimeout(s.timer);
    pending.delete(id);
}

// stale tmp files (crash වුණාම ඉතුරු වෙන ඒවා) clean කරනවා
try {
    const now = Date.now();
    for (const f of fs.readdirSync(os.tmpdir())) {
        if (!f.startsWith(TMP_PREFIX)) continue;
        const p = path.join(os.tmpdir(), f);
        try { if (now - fs.statSync(p).mtimeMs > 60 * 60 * 1000) fs.unlinkSync(p); } catch (_) {}
    }
} catch (_) {}

// ============================================
// ===== HELPERS =====
// ============================================
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const pick = (o, ...keys) => {
    for (const k of keys) if (o && o[k] != null && o[k] !== '' && o[k] !== 'N/A') return o[k];
    return null;
};
const mb = (b) => (b / 1024 / 1024).toFixed(1);
const bar = (p) => '▰'.repeat(Math.round(p / 10)) + '▱'.repeat(10 - Math.round(p / 10));
const safeName = (s) => String(s).replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
const cleanTitle = (t = '') => String(t)
    .split('|')[0]
    .replace(/Sinhala\s*Subtitles?/ig, '')
    .replace(/සිංහල උපසිරසි.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

function parseSize(s = '') {
    const m = String(s).replace(/,/g, '').match(/([\d.]+)\s*(GB|MB|KB)/i);
    if (!m) return 0;
    return parseFloat(m[1]) * { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[m[2].toUpperCase()];
}

// api.chamindu.site URL එකක් නම් api_key එක අපේ key එකෙන් replace කරනවා
function withOurKey(u) {
    try {
        const url = new URL(u);
        if (/(^|\.)chamindu\.site$/i.test(url.hostname)) {
            url.searchParams.set('api_key', API_KEY);
            return url.toString();
        }
    } catch (_) {}
    return u;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ============================================
// ===== API =====
// ============================================
async function api(endpoint, q) {
    let lastErr;
    for (let i = 0; i < 3; i++) {
        try {
            const { data } = await axios.get(endpoint, {
                params: { q, api_key: API_KEY },
                timeout: 30000,
                headers: { 'User-Agent': UA, Accept: 'application/json' }
            });
            const res = typeof data === 'string' ? JSON.parse(data) : data;
            if (!res || res.status === false || res.success === false) {
                throw new Error(res?.message || res?.error || 'API error');
            }
            return res;
        } catch (e) {
            lastErr = e;
            const code = e.response?.status;
            if (code === 401 || code === 403 || code === 404) break; // retry කරලා වැඩක් නෑ
            await sleep(800 * (i + 1));
        }
    }
    throw lastErr;
}

// ---- search: { data: [ {title, link, image|thumbnail, year, type} ] }
function normalizeSearch(res) {
    const d = res.data ?? res;
    let arr = Array.isArray(d) ? d : null;
    if (!arr) for (const k of ['results', 'result', 'shows', 'tvshows', 'data', 'items']) if (Array.isArray(d?.[k])) { arr = d[k]; break; }
    return (arr || []).map((x) => ({
        title: cleanTitle(pick(x, 'title', 'name')),
        image: pick(x, 'image', 'thumbnail', 'poster', 'img'),
        link: pick(x, 'link', 'url'),
        year: pick(x, 'year')
    })).filter((x) => x.title && typeof x.link === 'string' && /^https?:/i.test(x.link));
}

// ---- episodes: response shape එක මොකක් වුණත් (/episodes/ link තියෙන ඔක්කොම objects)
const EP_RE = /\/episodes?\//i;
function epKey(url) {
    const slug = String(url).toLowerCase();
    const m = slug.match(/s(\d{1,2})e(\d{1,3})/) || slug.match(/(\d{1,2})x(\d{1,3})/);
    return m ? parseInt(m[1], 10) * 1000 + parseInt(m[2], 10) : null;
}
function epTitle(node, url) {
    let t = pick(node, 'title', 'name', 'episode', 'label', 'episode_title');
    const slug = decodeURIComponent(String(url).split('?')[0].replace(/\/+$/, '').split('/').pop() || '');
    const se = slug.match(/s(\d{1,2})e(\d{1,3})/i) || slug.match(/(\d{1,2})x(\d{1,3})/i);
    const code = se ? `S${String(se[1]).padStart(2, '0')}E${String(se[2]).padStart(2, '0')}` : '';
    if (t == null || /^\d+$/.test(String(t).trim())) {
        t = code || (t != null ? `Episode ${String(t).trim()}` : slug.replace(/-/g, ' '));
    }
    t = String(t).replace(/\s+/g, ' ').trim();
    if (code && !new RegExp(code, 'i').test(t)) t = `${code} • ${t}`;
    return t;
}
function extractEpisodes(node, out = [], seen = new Set(), depth = 0) {
    if (depth > 8) return out;
    if (Array.isArray(node)) { node.forEach((n) => extractEpisodes(n, out, seen, depth + 1)); return out; }
    if (node && typeof node === 'object') {
        const url = [node.link, node.url, node.href, node.episode_url, node.download_page_url]
            .find((v) => typeof v === 'string' && EP_RE.test(v));
        if (url && !seen.has(url)) { seen.add(url); out.push({ title: epTitle(node, url), url }); }
        for (const v of Object.values(node)) if (v && typeof v === 'object') extractEpisodes(v, out, seen, depth + 1);
    }
    return out;
}
function sortEpisodes(eps) {
    if (eps.every((e) => epKey(e.url) != null)) return [...eps].sort((a, b) => epKey(a.url) - epKey(b.url));
    return eps;
}

// ---- seasons (episodes list එක නැතුව seasons ටික විතරක් ආවොත්)
function extractSeasons(node, selfUrl, out = [], seen = new Set(), depth = 0) {
    if (depth > 8) return out;
    if (Array.isArray(node)) { node.forEach((n) => extractSeasons(n, selfUrl, out, seen, depth + 1)); return out; }
    if (node && typeof node === 'object') {
        const url = [node.link, node.url, node.href].find((v) => typeof v === 'string' && /\/tvshows\//i.test(v));
        if (url && url !== selfUrl && !seen.has(url)) {
            seen.add(url);
            let t = pick(node, 'title', 'name', 'season', 'label');
            if (t == null || /^\d+$/.test(String(t).trim())) {
                const m = url.match(/s(?:eason)?[-_]?(\d{1,2})/i);
                t = m ? `Season ${parseInt(m[1], 10)}` : (t != null ? `Season ${t}` : url.split('/').filter(Boolean).pop());
            }
            out.push({ title: cleanTitle(t), url });
        }
        for (const v of Object.values(node)) if (v && typeof v === 'object') extractSeasons(v, selfUrl, out, seen, depth + 1);
    }
    return out;
}

function normalizeInfo(res, selfUrl) {
    const d = res.data ?? res;
    const obj = Array.isArray(d) ? {} : d;
    const episodes = sortEpisodes(extractEpisodes(d));
    const seasons = episodes.length ? [] : extractSeasons(d, selfUrl);
    return {
        episodes, seasons,
        title: cleanTitle(pick(obj, 'title', 'name') || ''),
        image: pick(obj, 'thumbnail', 'image', 'poster'),
        year: pick(obj, 'year', 'release_date'),
        rating: pick(obj, 'imdb_rating', 'rating', 'imdb'),
        lang: pick(obj, 'language'),
        desc: pick(obj, 'description', 'plot', 'synopsis')
    };
}

// ---- dl: data = [ {quality, size, language, pay_link, link} ]
function normalizeDl(res) {
    const d = res.data ?? res;
    let raw = Array.isArray(d) ? d : null;
    if (!raw) for (const k of ['downloads', 'download', 'dl_links', 'download_links', 'links', 'data']) if (Array.isArray(d?.[k])) { raw = d[k]; break; }
    const links = [];
    for (const x of raw || []) {
        if (!x || typeof x !== 'object') continue;
        const pay = pick(x, 'pay_link', 'direct_link', 'download_link', 'dl_link');
        const page = pick(x, 'link', 'url', 'href');
        if (!pay && !page) continue;
        links.push({
            quality: String(pick(x, 'quality', 'label', 'name') || 'Download').replace(/\s+/g, ' ').trim(),
            size: String(pick(x, 'size') || ''),
            lang: String(pick(x, 'language', 'lang') || ''),
            pay: typeof pay === 'string' ? pay : null,
            page: typeof page === 'string' ? page : null
        });
    }
    return { links, title: cleanTitle(pick(res.data && !Array.isArray(res.data) ? res.data : {}, 'title', 'name') || ''), image: pick(res.data && !Array.isArray(res.data) ? res.data : {}, 'thumbnail', 'image', 'poster') };
}

// ============================================
// ===== LINK RESOLVER  (pay_link → real video stream) =====
// ============================================
const FILE_CT = /^(video\/|application\/(octet-stream|x-matroska|x-mkv|zip|x-zip-compressed|force-download|vnd\.rar|x-rar-compressed|x-7z-compressed))/i;
const FILE_EXT = /\.(mp4|mkv|avi|webm|mov|m4v)(\?|#|$)/i;
const JUNK_EXT = /\.(jpe?g|png|gif|webp|svg|ico|css|js|woff2?|ttf|map|json)(\?|#|$)/i;
const MANUAL_RE = /(t\.me|telegram\.me|mega\.nz|mega\.co\.nz|drive\.google\.com|docs\.google\.com)/i;

function classify(u) {
    const pd = String(u).match(/pixeldrain\.(?:com|dev)\/(?:u|api\/file)\/([A-Za-z0-9]+)/i);
    if (pd) return `https://pixeldrain.com/api/file/${pd[1]}?download`;
    return u;
}

// URL එකක් GET කරලා: file එකක් නම් stream එක, නැත්නම් body text එක
async function probe(url) {
    const resp = await axios.get(withOurKey(url), {
        responseType: 'stream',
        timeout: 45000,
        maxRedirects: 8,
        headers: { 'User-Agent': UA, Referer: REFERER, Accept: '*/*' },
        validateStatus: (s) => s >= 200 && s < 400
    });
    const ct = String(resp.headers['content-type'] || '');
    const cd = String(resp.headers['content-disposition'] || '');
    const finalUrl = resp.request?.res?.responseUrl || url;
    const looksHtmlOrJson = /(text\/|application\/json|application\/xhtml)/i.test(ct);

    if (!looksHtmlOrJson && (FILE_CT.test(ct) || /attachment/i.test(cd) || FILE_EXT.test(finalUrl))) {
        return { kind: 'file', resp, finalUrl };
    }

    // body එක (max 1.5MB) කියවනවා
    const chunks = []; let size = 0;
    await new Promise((resolve) => {
        resp.data.on('data', (c) => { size += c.length; if (size <= 1.5 * 1024 * 1024) chunks.push(c); else resp.data.destroy(); });
        resp.data.on('end', resolve);
        resp.data.on('close', resolve);
        resp.data.on('error', resolve);
    });
    return { kind: 'body', text: Buffer.concat(chunks).toString('utf8'), finalUrl, ct };
}

const KEY_WEIGHT = [
    [/direct/i, 60], [/download/i, 50], [/^url$/i, 25], [/link/i, 20], [/file/i, 15], [/src|source/i, 15]
];
// JSON / HTML body එකෙන් candidate URLs ටික (score එකත් එක්ක)
function collectCandidates(text, selfUrl) {
    const found = new Map(); // url -> score
    const add = (u, score) => {
        if (typeof u !== 'string') return;
        u = u.replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
        if (!/^https?:\/\//i.test(u) || JUNK_EXT.test(u) || u === selfUrl) return;
        if (/(google-analytics|googletagmanager|facebook\.com|twitter\.com|fonts\.g|gravatar|wp\.com|schema\.org|w3\.org)/i.test(u)) return;
        let s = score;
        if (/pixeldrain/i.test(u)) s += 100;
        if (FILE_EXT.test(u)) s += 90;
        if (/(cloudflarestorage|r2\.dev|googleusercontent|bunny|b-cdn|storage|cdn|ddl|download)/i.test(u)) s += 30;
        if (MANUAL_RE.test(u)) s -= 80;
        found.set(u, Math.max(found.get(u) ?? -1e9, s));
    };

    let json = null;
    try { json = JSON.parse(text); } catch (_) {}
    if (json) {
        const walk = (node, key = '', depth = 0) => {
            if (depth > 8) return;
            if (typeof node === 'string') {
                let w = 0;
                for (const [re, v] of KEY_WEIGHT) if (re.test(key)) { w = Math.max(w, v); }
                add(node, w);
            } else if (Array.isArray(node)) node.forEach((n) => walk(n, key, depth + 1));
            else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, k, depth + 1);
        };
        walk(json);
    } else {
        // HTML / plain text
        for (const m of text.matchAll(/https?:\\?\/\\?\/[^\s"'<>\\)]+(?:\\\/[^\s"'<>\\)]*)*/g)) add(m[0], 0);
        for (const m of text.matchAll(/http-equiv=["']refresh["'][^>]*content=["'][^"']*url=([^"']+)/ig)) add(m[1], 80);
        for (const m of text.matchAll(/(?:location(?:\.href)?\s*=\s*|window\.open\()\s*["']([^"']+)["']/ig)) add(m[1], 70);
        for (const m of text.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>[^<]*(?:download|direct)[^<]*</ig)) add(m[1], 60);
    }
    return [...found.entries()].sort((a, b) => b[1] - a[1]).map(([u, s]) => ({ url: u, score: s }));
}

// start URL එකෙන් පටන් අරන් real file stream එක හොයනවා (depth 3 දක්වා)
async function resolveToFile(startUrl, ctx, depth = 0) {
    if (depth > 3 || ctx.visited.has(startUrl) || ctx.budget-- <= 0) return null;
    ctx.visited.add(startUrl);

    let p;
    try { p = await probe(classify(startUrl)); }
    catch (e) { ctx.lastErr = e.message; return null; }

    if (p.kind === 'file') return { resp: p.resp, url: p.finalUrl };

    const cands = collectCandidates(p.text, startUrl);
    for (const c of cands) if (c.score < 0 && MANUAL_RE.test(c.url)) ctx.manual.add(c.url);

    for (const c of cands.filter((x) => !MANUAL_RE.test(x.url)).slice(0, 6)) {
        const r = await resolveToFile(c.url, ctx, depth + 1);
        if (r) return r;
    }
    return null;
}

// quality item එකට: pay_link → page link ඒ පිළිවෙළට try කරනවා
async function openFileStream(item) {
    const ctx = { visited: new Set(), manual: new Set(), budget: 14, lastErr: '' };
    for (const u of [item.pay, item.page].filter(Boolean)) {
        const r = await resolveToFile(u, ctx, 0);
        if (r) return { ...r, manual: [...ctx.manual] };
    }
    return { resp: null, manual: [...ctx.manual], lastErr: ctx.lastErr };
}

// ============================================
// ===== SEND HELPERS =====
// ============================================
async function sendCard(conn, from, quoted, text, image) {
    if (image) {
        try { return await conn.sendMessage(from, { image: { url: image }, caption: text }, { quoted }); }
        catch (_) { /* poster fail unoth text */ }
    }
    return conn.sendMessage(from, { text }, { quoted });
}

async function showQualities(ctx, { title, image, links }) {
    const { conn, from, quoted, reply } = ctx;
    const list = links.slice(0, 30);
    if (!list.length) return reply('❌ Download links හම්බුණේ නැහැ.');

    let text = `╭━━〔 📺 *𝗖𝗜𝗡𝗘𝗦𝗨𝗕𝗭* 〕━━⬣\n┃\n┃ 📝 *${clip(title, 60)}*\n┃\n╰${LINE}⬣\n\n📥 *𝗦𝗘𝗟𝗘𝗖𝗧 𝗤𝗨𝗔𝗟𝗜𝗧𝗬:*\n`;
    list.forEach((l, i) => {
        const big = parseSize(l.size) > MAX_BYTES ? ' ⚠️>2GB' : '';
        text += `*${i + 1}.* 🎞 ${clip(l.quality, 40)}${l.size ? `  •  💾 ${l.size}` : ''}${l.lang ? `  •  🗣 ${clip(l.lang, 18)}` : ''}${big}\n`;
    });
    text += `\n${LINE}\n📌 *Number එකට reply කරන්න*\n\n${FOOTER}`;

    const sent = await sendCard(conn, from, quoted, text, image);
    setPending(sent?.key?.id, { type: 'quality', conn, title, image, links: list });
}

async function showEpisodes(ctx, { title, image, episodes, page = 0 }) {
    const { conn, from, quoted } = ctx;
    const pages = Math.max(1, Math.ceil(episodes.length / EP_PAGE));
    page = Math.min(Math.max(page, 0), pages - 1);
    const start = page * EP_PAGE;
    const slice = episodes.slice(start, start + EP_PAGE);

    let text = `╭━━〔 📺 *𝗘𝗣𝗜𝗦𝗢𝗗𝗘𝗦* 〕━━⬣\n┃\n┃ 🎬 *${clip(title, 60)}*\n┃ 📦 Total: ${episodes.length}${pages > 1 ? `  •  📄 Page ${page + 1}/${pages}` : ''}\n┃\n╰${LINE}⬣\n\n`;
    slice.forEach((e, i) => { text += `*${start + i + 1}.* ${clip(e.title || `Episode ${start + i + 1}`, 60)}\n`; });
    text += `\n${LINE}\n📌 *Episode number එකට reply කරන්න*`;
    if (pages > 1) {
        const nav = [];
        if (page + 1 < pages) nav.push('➡️ *n* = next');
        if (page > 0) nav.push('⬅️ *p* = previous');
        text += `\n${nav.join('  |  ')}`;
    }
    text += `\n\n${FOOTER}`;

    const sent = await sendCard(conn, from, quoted, text, page === 0 ? image : null);
    setPending(sent?.key?.id, { type: 'episodes', conn, title, image, episodes, page });
}

async function showSeasons(ctx, { title, image, seasons }) {
    const { conn, from, quoted } = ctx;
    let text = `╭━━〔 📺 *𝗦𝗘𝗔𝗦𝗢𝗡𝗦* 〕━━⬣\n┃\n┃ 🎬 *${clip(title, 60)}*\n┃\n╰${LINE}⬣\n\n`;
    seasons.slice(0, 30).forEach((s, i) => { text += `*${i + 1}.* ${clip(s.title, 60)}\n`; });
    text += `\n${LINE}\n📌 *Season number එකට reply කරන්න*\n\n${FOOTER}`;
    const sent = await sendCard(conn, from, quoted, text, image);
    setPending(sent?.key?.id, { type: 'seasons', conn, title, image, seasons: seasons.slice(0, 30) });
}

// tvshows page එකක් open කරනවා → episodes (නැත්නම් seasons)
async function openShow(ctx, { title, image, url }) {
    const res = await api(EP.info, url);
    const info = normalizeInfo(res, url);
    const t = info.title || title || 'Series';
    const img = info.image || image;
    if (info.episodes.length) return showEpisodes(ctx, { title: t, image: img, episodes: info.episodes });
    if (info.seasons.length) return showSeasons(ctx, { title: t, image: img, seasons: info.seasons });
    return ctx.reply('❌ මේ show එකේ episodes list එක ගන්න බැරි වුණා.\n\n💡 Episode link එක කෙලින්ම දෙන්න:\n.cinesub https://cinesubz.lk/episodes/<episode>/');
}

async function openEpisode(ctx, { title, image, url }) {
    const res = await api(EP.dl, url);
    const dl = normalizeDl(res);
    return showQualities(ctx, { title: title || dl.title || epTitle({}, url), image: image || dl.image, links: dl.links });
}

// ============================================
// ===== DOWNLOAD → UPLOAD =====
// ============================================
const MIME = { mp4: 'video/mp4', mkv: 'video/x-matroska', avi: 'video/x-msvideo', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4', zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed' };

async function downloadAndSend(ctx, { title, item }) {
    const { conn, from, quoted, reply } = ctx;

    if (parseSize(item.size) > MAX_BYTES) {
        return reply(`⚠️ File එක (${item.size}) WhatsApp limit (2GB) එකට වඩා ලොකුයි. පොඩි quality එකක් තෝරන්න.`);
    }
    if (busyChats.has(from)) return reply('⏳ මේ chat එකේ තව download එකක් run වෙනවා. ඉවර වුණාම try කරන්න.');
    if (activeDownloads >= MAX_CONCURRENT) return reply('⏳ Bot එකේ downloads busy. විනාඩියකින් ආයෙ try කරන්න.');

    busyChats.add(from);
    activeDownloads++;

    const head = `📺 *${clip(title, 60)}*\n✨ ${item.quality}  •  💾 ${item.size || 'N/A'}`;
    let tmpFile = null;

    const progress = await conn.sendMessage(from, {
        text: `╭━━〔 ⏳ *𝗚𝗘𝗧𝗧𝗜𝗡𝗚 𝗟𝗜𝗡𝗞* 〕━━⬣\n\n${head}\n\n🔎 Download link එක හොයනවා...\n\n${FOOTER}`
    }, { quoted });
    const edit = (text) => conn.sendMessage(from, { text, edit: progress.key }).catch(() => {});

    try {
        let done = false, lastErr = '', manual = [];

        for (let attempt = 1; attempt <= DL_ATTEMPTS && !done; attempt++) {
            let resp = null;
            try {
                const opened = await openFileStream(item);
                manual = opened.manual || manual;
                resp = opened.resp;
                if (!resp) { lastErr = opened.lastErr || 'Direct file link එක හම්බුණේ නැහැ'; throw new Error(lastErr); }

                const total = parseInt(resp.headers['content-length'] || '0', 10);
                if (total > MAX_BYTES) { resp.data.destroy(); const e = new Error('File size WhatsApp limit එකට වඩා වැඩියි'); e.fatal = true; throw e; }

                const cd = String(resp.headers['content-disposition'] || '');
                const hint = (cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i) || [])[1] || String(opened.url).split('?')[0];
                const ext = ((String(hint).match(/\.(mp4|mkv|avi|webm|mov|m4v|zip|rar|7z)$/i) || [])[1] || 'mp4').toLowerCase();

                tmpFile = path.join(os.tmpdir(), `${TMP_PREFIX}${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);

                let loaded = 0, lastEdit = 0;
                await new Promise((resolve, reject) => {
                    const out = fs.createWriteStream(tmpFile);
                    let idle;
                    const resetIdle = () => {
                        clearTimeout(idle);
                        idle = setTimeout(() => resp.data.destroy(new Error('Download stalled (data එන්නේ නැහැ)')), IDLE_MS);
                    };
                    resetIdle();
                    resp.data.on('data', (chunk) => {
                        loaded += chunk.length;
                        resetIdle();
                        if (loaded > MAX_BYTES) return resp.data.destroy(new Error('File size WhatsApp limit එකට වඩා වැඩියි'));
                        const now = Date.now();
                        if (now - lastEdit > PROGRESS_EVERY_MS) {
                            lastEdit = now;
                            const pct = total ? Math.min(99, Math.floor((loaded / total) * 100)) : 0;
                            edit(`╭━━〔 ⏳ *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${total ? bar(pct) + ` ${pct}%` : '📡 Downloading...'}\n📦 ${mb(loaded)} MB${total ? ` / ${mb(total)} MB` : ''}${attempt > 1 ? `\n🔁 Attempt ${attempt}/${DL_ATTEMPTS}` : ''}\n\n${FOOTER}`);
                        }
                    });
                    resp.data.on('error', (e) => { clearTimeout(idle); out.destroy(); reject(e); });
                    resp.data.on('aborted', () => { clearTimeout(idle); out.destroy(); reject(new Error('Connection aborted')); });
                    out.on('error', (e) => { clearTimeout(idle); reject(e); });
                    out.on('finish', () => { clearTimeout(idle); resolve(); });
                    resp.data.pipe(out);
                });

                const got = fs.statSync(tmpFile).size;
                if (got < 1024 * 1024) throw new Error('Download වුණ file එක හරි නැහැ (too small)');
                if (total && got < total) throw new Error(`Incomplete download (${mb(got)}/${mb(total)} MB)`);
                done = true;
            } catch (e) {
                lastErr = e.message;
                try { resp?.data?.destroy(); } catch (_) {}
                if (tmpFile) { try { fs.unlinkSync(tmpFile); } catch (_) {} tmpFile = null; }
                console.error(`[CINESUBZ] attempt ${attempt}/${DL_ATTEMPTS} failed:`, e.message);
                if (e.fatal) break;
                if (attempt < DL_ATTEMPTS) {
                    await edit(`╭━━〔 🔁 *𝗥𝗘𝗧𝗥𝗬𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n⚠️ ${clip(e.message, 80)}\n🔁 Attempt ${attempt + 1}/${DL_ATTEMPTS}...\n\n${FOOTER}`);
                    await sleep(2500);
                }
            }
        }

        if (!done) {
            let msg = `❌ *Download failed*\n\n${head}\n\n⚠️ ${clip(lastErr || 'Unknown error', 120)}`;
            if (manual.length) msg += `\n\n🔗 *Manual link:*\n${manual.slice(0, 3).join('\n')}`;
            else if (item.page) msg += `\n\n🔗 *Page link:*\n${item.page}`;
            await edit(`${msg}\n\n${FOOTER}`);
            return;
        }

        await edit(`╭━━〔 📤 *𝗨𝗣𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${bar(100)} 100%\n📤 WhatsApp එකට upload වෙනවා...\n\n${FOOTER}`);

        const ext = path.extname(tmpFile).slice(1) || 'mp4';
        await conn.sendMessage(from, {
            document: { url: tmpFile },
            mimetype: MIME[ext] || 'video/mp4',
            fileName: `${safeName(title).slice(0, 60)}_${safeName(item.quality).slice(0, 20)}.${ext}`,
            caption: `╭━━〔 ✅ *𝗗𝗢𝗡𝗘* 〕━━⬣\n\n${head}\n\n${FOOTER}`
        }, { quoted });

        await edit(`✅ *Upload complete!*\n\n${head}`);
    } catch (err) {
        console.error('[CINESUBZ] download/send failed:', err.message);
        await edit(`❌ *Failed*\n\n${head}\n\n⚠️ ${clip(err.message, 120)}\n\n${FOOTER}`);
    } finally {
        busyChats.delete(from);
        activeDownloads = Math.max(0, activeDownloads - 1);
        if (tmpFile) fs.unlink(tmpFile, () => {});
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
            const choice = parseInt(word, 10);
            const from = msg.key.remoteJid;
            const ctx = {
                conn, from, quoted: msg,
                reply: (t) => conn.sendMessage(from, { text: t }, { quoted: msg })
            };

            // episodes page next / previous
            if (state.type === 'episodes' && ['n', 'next', 'p', 'prev', 'previous'].includes(word)) {
                const dir = word.startsWith('n') ? 1 : -1;
                dropPending(replyId);
                return showEpisodes(ctx, { title: state.title, image: state.image, episodes: state.episodes, page: state.page + dir });
            }
            if (!Number.isFinite(choice) || !/^\d+$/.test(word)) return;

            if (state.type === 'search') {
                const item = state.results[choice - 1];
                if (!item) return ctx.reply('❌ වැරදි number එකක්.');
                dropPending(replyId);
                await ctx.reply(`⏳ *${clip(item.title, 50)}* details ගන්නවා...`);
                try { await openShow(ctx, { title: item.title, image: item.image, url: item.link }); }
                catch (e) { console.error('[CINESUBZ] openShow:', e.message); ctx.reply('❌ Details ගන්න බැරි වුණා. පස්සේ try කරන්න.'); }
                return;
            }

            if (state.type === 'seasons') {
                const s = state.seasons[choice - 1];
                if (!s) return ctx.reply('❌ වැරදි number එකක්.');
                dropPending(replyId);
                await ctx.reply(`⏳ *${clip(s.title, 50)}* episodes ගන්නවා...`);
                try {
                    const info = normalizeInfo(await api(EP.info, s.url), s.url);
                    if (!info.episodes.length) return ctx.reply('❌ Episodes හම්බුණේ නැහැ.');
                    await showEpisodes(ctx, { title: `${state.title} - ${s.title}`, image: state.image || info.image, episodes: info.episodes });
                } catch (e) { console.error('[CINESUBZ] season:', e.message); ctx.reply('❌ Episodes ගන්න බැරි වුණා.'); }
                return;
            }

            if (state.type === 'episodes') {
                const ep = state.episodes[choice - 1];
                if (!ep) return ctx.reply('❌ වැරදි episode number එකක්.');
                await ctx.reply(`⏳ *${clip(ep.title || 'Episode ' + choice, 50)}* links ගන්නවා...`);
                try {
                    await openEpisode(ctx, { title: `${state.title} - ${ep.title || 'Episode ' + choice}`, image: state.image, url: ep.url });
                } catch (e) { console.error('[CINESUBZ] episode dl:', e.message); ctx.reply('❌ Links ගන්න බැරි වුණා.'); }
                return;
            }

            if (state.type === 'quality') {
                const item = state.links[choice - 1];
                if (!item) return ctx.reply('❌ වැරදි number එකක්.');
                await downloadAndSend(ctx, { title: state.title, item });
            }
        } catch (err) {
            console.error('[CINESUBZ] listener error:', err.message);
        }
    });
}

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'cinesub',
    alias: ['cinesubz'],
    desc: '📺 Cinesubz TV series search & episode download',
    category: 'download',
    react: '📺',
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        registerListener(conn);
        const query = String(q || '').trim();
        if (!query) {
            return reply(`📺 *CINESUBZ TV*\n\nSeries නමක් දෙන්න.\n\nExample: .cinesub avatar\n\nනැත්නම් link එකක්:\n.cinesub https://cinesubz.lk/tvshows/...\n.cinesub https://cinesubz.lk/episodes/...`);
        }

        const ctx = { conn, from, quoted: mek, reply };

        // link කෙලින්ම දුන්නොත්
        if (/^https?:\/\/\S+/i.test(query)) {
            if (/\/episodes?\//i.test(query)) {
                await reply('⏳ Episode links ගන්නවා...');
                return await openEpisode(ctx, { title: '', image: null, url: query });
            }
            await reply('⏳ Series details ගන්නවා...');
            return await openShow(ctx, { title: '', image: null, url: query });
        }

        const results = normalizeSearch(await api(EP.search, query)).slice(0, MAX_SEARCH_SHOW);
        if (!results.length) return reply('❌ කිසිවක් හම්බුණේ නැහැ.');

        let text = `╭━━〔 📺 *𝗖𝗜𝗡𝗘𝗦𝗨𝗕𝗭 𝗧𝗩* 〕━━⬣\n┃\n┃ 🔎 *${clip(query, 40)}*\n┃\n`;
        results.forEach((r, i) => {
            const yr = r.year && !r.title.includes(String(r.year)) ? ` (${r.year})` : '';
            text += `┃ ${String(i + 1).padStart(2, '0')} │ ${clip(r.title, 60)}${yr}\n`;
        });
        text += `┃\n╰${LINE}⬣\n👇 *Number එකට reply කරන්න*\n\n${FOOTER}`;

        const first = results.find((r) => r.image);
        const sent = await sendCard(conn, from, mek, text, first?.image);
        setPending(sent?.key?.id, { type: 'search', conn, results });
    } catch (e) {
        console.error('[CINESUBZ] command error:', e.message);
        const code = e.response?.status;
        if (code === 401 || code === 403) return reply('❌ API key එක වැරදියි / expire වෙලා. CHAMINDU_API_KEY check කරන්න.');
        reply('❌ Search failed. පස්සේ නැවත try කරන්න.');
    }
});
