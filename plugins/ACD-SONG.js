// plugins/ACD-SONG.js — ZETA MINI song downloader (Chamindu API)
// ─────────────────────────────────────────────────────────────────────────────
//  .song <name | youtube url>   → search → pick (list / buttons / reply a number) → MP3
//  Search : GET /api/v1/youtube/search?q=...&api_key=...
//  Info   : GET /api/v1/youtube/info?url=...&api_key=...   (title / thumb / duration + audio link)
//  Audio  : link from /info; if /info has none → fallback GET /api/v1/youtube/mp3?url=...
//
//  Fixed vs old version:
//   • bare "1".."10" commands never fired (commands need the prefix) → now an on:'body' listener
//   • legacy buttonId buttons (not shown on new WhatsApp) → native list / quick_reply buttons
//   • session was 45s and stored per sender → 3 min, per chat+sender, auto-cleaned
//   • no retry / no debug info → API retry + readable error messages
//   • edit/delete of a message that was already deleted crashed → guarded
//   • same user spamming .song ran many downloads at once → one download per user
// ─────────────────────────────────────────────────────────────────────────────
const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// API key: env CHAMA_API_KEY / config.CHAMA_API_KEY first, else the built-in one
const API_KEY = process.env.CHAMA_API_KEY || config.CHAMA_API_KEY || 'chama_api_fe055e2847d7d9d25325bfd215dd1d99';
const API_BASE = 'https://api.chamindu.site/api/v1/youtube';
const MAX_BYTES = 60 * 1024 * 1024;          // WhatsApp audio safe limit
const SESSION_MS = 3 * 60 * 1000;            // search list valid for 3 min
const MAX_RESULTS = 8;
const FOOTER = '© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// ───────────── sessions (key = chat + sender) ─────────────
const sessions = new Map();
const busy = new Set();
const keyOf = (from, sender) => `${from}|${sender}`;
function setSession(k, data) { sessions.set(k, { ...data, expiresAt: Date.now() + SESSION_MS }); }
function getSession(k) {
    const s = sessions.get(k);
    if (!s) return null;
    if (Date.now() > s.expiresAt) { sessions.delete(k); return null; }
    return s;
}
setInterval(() => {
    const now = Date.now();
    for (const [k, s] of sessions) if (now > s.expiresAt) sessions.delete(k);
}, 60 * 1000).unref();

// ───────────── helpers ─────────────
const clip = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const safeName = (t) => (String(t || 'song').replace(/[\/\\:*?"<>|]/g, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim().slice(0, 60) || 'song');
const YT_RE = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i;
const isYtUrl = (s) => YT_RE.test(String(s || ''));
const normYtUrl = (s) => { const m = String(s).match(YT_RE); return m ? `https://www.youtube.com/watch?v=${m[1]}` : s; };
const pick = (o, keys) => { for (const k of keys) { const v = o && o[k]; if (v !== undefined && v !== null && v !== '') return v; } return undefined; };

function fmtDuration(d) {
    if (d === undefined || d === null || d === '') return 'N/A';
    if (typeof d === 'object') d = pick(d, ['timestamp', 'text', 'seconds', 'duration']);
    if (typeof d === 'number' || /^\d+$/.test(String(d))) {
        const t = Number(d); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
        return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
    }
    return String(d);
}

async function safeEdit(conn, from, key, text) {
    if (!key) return;
    try { await conn.sendMessage(from, { text, edit: key }); }
    catch (_) { try { await conn.sendMessage(from, { text }); } catch (__) {} }
}
async function safeDelete(conn, from, key) { if (key) { try { await conn.sendMessage(from, { delete: key }); } catch (_) {} } }

// ───────────── API layer (with retry + readable errors) ─────────────
async function apiGet(path, params, { timeout = 45000, retries = 2 } = {}) {
    let lastErr;
    for (let i = 0; i <= retries; i++) {
        try {
            const res = await axios.get(`${API_BASE}/${path}`, {
                params: { ...params, api_key: API_KEY },
                timeout, headers: { 'User-Agent': UA, Accept: 'application/json' },
                validateStatus: () => true
            });
            if (res.status === 401 || res.status === 403) throw Object.assign(new Error('API key invalid / expired (HTTP ' + res.status + ')'), { fatal: true });
            if (res.status === 404 && path === 'mp3') throw Object.assign(new Error('mp3 endpoint not available on this API'), { fatal: true });
            if (res.status === 429) throw new Error('API rate limit — try again in a moment');
            if (res.status >= 500) throw new Error('API server error (HTTP ' + res.status + ')');
            if (res.status !== 200 || res.data == null) throw new Error('API HTTP ' + res.status);
            const d = res.data;
            if (d.status === false || d.success === false || d.error) throw new Error(clip(d.message || d.error || 'API returned failure', 120));
            return d;
        } catch (e) {
            lastErr = e;
            if (e.fatal || i === retries) break;
            await new Promise((r) => setTimeout(r, 800 * (i + 1)));
        }
    }
    throw lastErr || new Error('API request failed');
}

// accept many response shapes: data[], data.results[], results[], result[], items[]
function extractList(d) {
    const cands = [d, d.data, d.result, d.results, d.items, d.videos, d.data && d.data.results, d.data && d.data.items, d.data && d.data.videos, d.result && d.result.results];
    for (const c of cands) if (Array.isArray(c) && c.length) return c;
    return [];
}
function normItem(t) {
    if (!t || typeof t !== 'object') return null;
    let url = pick(t, ['url', 'link', 'videoUrl', 'video_url', 'youtubeURL', 'webpage_url', 'watch_url']);
    const id = pick(t, ['id', 'videoId', 'video_id']);
    if (!url && id && /^[\w-]{11}$/.test(String(id))) url = `https://www.youtube.com/watch?v=${id}`;
    if (!url || !isYtUrl(url)) return null;
    const author = pick(t, ['channel', 'author', 'artist', 'uploader', 'channelTitle']);
    return {
        title: clip(pick(t, ['title', 'name']) || 'Untitled', 90),
        url: normYtUrl(url),
        duration: fmtDuration(pick(t, ['duration', 'timestamp', 'length', 'lengthSeconds', 'duration_string'])),
        thumbnail: pick(t, ['thumbnail', 'thumb', 'image', 'thumbnail_url', 'cover']),
        artist: clip(typeof author === 'object' ? (author.name || author.title || '') : (author || 'Unknown'), 40),
        views: pick(t, ['views', 'view_count', 'viewCount'])
    };
}
async function searchTracks(q) {
    const d = await apiGet('search', { q }, { timeout: 30000 });
    const seen = new Set();
    return extractList(d).map(normItem).filter((x) => x && !seen.has(x.url) && seen.add(x.url)).slice(0, MAX_RESULTS);
}

// /info → metadata (+ maybe audio link); every field optional
async function getInfo(url) {
    const d = await apiGet('info', { url }, { timeout: 40000 });
    const o = (d.data && typeof d.data === 'object' && !Array.isArray(d.data)) ? d.data : (d.result && typeof d.result === 'object' ? d.result : d);
    const audioFromFormats = () => {
        const f = pick(o, ['formats', 'audio_formats', 'audios']);
        if (!Array.isArray(f)) return undefined;
        const a = f.find((x) => x && (x.url || x.download_url) && /audio|mp3|m4a/i.test(JSON.stringify([x.type, x.mimeType, x.ext, x.format, x.quality, x.mime])));
        return a && (a.url || a.download_url);
    };
    return {
        title: pick(o, ['title', 'name']),
        thumbnail: pick(o, ['thumbnail', 'thumb', 'image', 'thumbnail_url']),
        duration: pick(o, ['duration', 'timestamp', 'length', 'lengthSeconds', 'duration_string']),
        author: (() => { const a = pick(o, ['channel', 'author', 'uploader', 'artist']); return typeof a === 'object' ? (a.name || a.title) : a; })(),
        audioUrl: pick(o, ['mp3', 'mp3_url', 'audio', 'audio_url', 'download_url', 'downloadUrl', 'direct_url']) || audioFromFormats()
    };
}
// fallback endpoint (same API family as /youtube/mp4)
async function getMp3Link(url) {
    const d = await apiGet('mp3', { url }, { timeout: 70000 });
    const o = (d.data && typeof d.data === 'object') ? d.data : d;
    const link = pick(o, ['download_url', 'downloadUrl', 'direct_url', 'url', 'mp3', 'audio_url', 'link']);
    if (!link || !/^https?:\/\//i.test(String(link))) throw new Error('API gave no audio link');
    return { link, title: pick(o, ['title']) };
}

async function fetchAudio(link) {
    const res = await axios.get(link, {
        responseType: 'arraybuffer', timeout: 180000,
        maxContentLength: MAX_BYTES + 8 * 1024 * 1024, maxBodyLength: MAX_BYTES + 8 * 1024 * 1024,
        maxRedirects: 6, validateStatus: () => true,
        headers: { 'User-Agent': UA, Accept: 'audio/*,*/*', Referer: 'https://www.youtube.com/' }
    });
    if (res.status !== 200) throw new Error('Audio file HTTP ' + res.status);
    const buf = Buffer.from(res.data);
    if (buf.length < 5000) throw new Error('Audio file too small / empty');
    return buf;
}
function audioKind(b) {
    if ((b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return { mime: 'audio/mpeg', ext: 'mp3' };
    if (b.slice(4, 8).toString() === 'ftyp') return { mime: 'audio/mp4', ext: 'm4a' };
    if (b.slice(0, 4).toString() === 'OggS') return { mime: 'audio/ogg; codecs=opus', ext: 'ogg' };
    return null;
}

// ───────────── send helpers ─────────────
let btnLib; function lib() { if (btnLib === undefined) { try { btnLib = require('../lib/buttons'); } catch (_) { btnLib = null; } } return btnLib; }

async function sendResultList(conn, from, mek, q, items, prefix) {
    const head = `╭──〔 🎵 *𝒁𝑬𝑻𝑨 𝑺𝑶𝑵𝑮* 〕──╮\n│ 🔎 *${clip(q, 40)}*\n│ 📦 ${items.length} results\n╰────────────────╯`;
    const lines = items.map((it, i) => `*${i + 1}.* ${clip(it.title, 55)}\n     👤 ${clip(it.artist, 28)}  ⏱ ${it.duration}`).join('\n\n');
    const tail = `\n\n👇 _List eken select karanna, nathnam *1-${items.length}* reply karanna_ (3 min)`;
    const text = `${head}\n\n${lines}${tail}`;
    const L = lib();
    const interactive = {
        text, footer: FOOTER, image: items[0] && items[0].thumbnail,
        buttons: [
            { type: 'list', title: '🎵 Select Song', sections: [{ title: 'Results', rows: items.map((it, i) => ({ title: `${i + 1}. ${clip(it.title, 40)}`, description: `${clip(it.artist, 24)} • ${it.duration}`, id: `${prefix}song_pick ${i + 1}` })) }] },
            { type: 'reply', text: '❌ Cancel', id: `${prefix}song_cancel` }
        ]
    };
    if (L && typeof L.sendInteractive === 'function') {
        try { return await L.sendInteractive(conn, from, interactive, mek); }
        catch (e) { console.log('[SONG] interactive failed → text:', e.message); }
    }
    if (interactive.image) { try { return await conn.sendMessage(from, { image: { url: interactive.image }, caption: text }, { quoted: mek }); } catch (_) {} }
    return conn.sendMessage(from, { text }, { quoted: mek });
}

// ───────────── core: download + send ─────────────
async function downloadAndSend(conn, from, mek, item, prefix) {
    const status = await conn.sendMessage(from, { text: '🔎 *Song info ganimin...*' }, { quoted: mek }).catch(() => null);
    const skey = status && status.key;
    try {
        // 1) info (non-fatal — search data is enough to continue)
        let info = {};
        try { info = await getInfo(item.url); } catch (e) { console.log('[SONG] info failed (continuing):', e.message); }
        const title = info.title || item.title || 'Song';
        const thumb = info.thumbnail || item.thumbnail;
        const duration = fmtDuration(info.duration !== undefined ? info.duration : item.duration);
        const artist = info.author || item.artist || 'Unknown';

        // 2) audio link: /info first, then /mp3
        await safeEdit(conn, from, skey, '🔗 *Download link ganimin...*');
        let link = info.audioUrl && /^https?:\/\//i.test(String(info.audioUrl)) ? info.audioUrl : null;
        let buffer = null, lastErr;
        const tryLink = async (l) => { try { buffer = await fetchAudio(l); return true; } catch (e) { lastErr = e; return false; } };
        if (link) await safeEdit(conn, from, skey, '⬇️ *MP3 download karamin...*');
        if (!(link && await tryLink(link))) {
            const r = await getMp3Link(item.url);   // throws readable error if API fails
            await safeEdit(conn, from, skey, '⬇️ *MP3 download karamin...*');
            if (!(await tryLink(r.link))) throw lastErr || new Error('Download failed');
        }

        // 3) validate + size
        const kind = audioKind(buffer);
        if (!kind) throw new Error('Downloaded file is not valid audio');
        const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);
        if (buffer.length > MAX_BYTES) { return safeEdit(conn, from, skey, `❌ File eka loku (*${sizeMB} MB*). WhatsApp limit ${Math.round(MAX_BYTES / 1048576)}MB.`); }

        // 4) info card + audio
        const caption = `╭───「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑼𝑺𝑰𝑪* 」───╮\n│\n│ 📌 *Title*    ›  ${clip(title, 60)}\n│ 👤 *Artist*   ›  ${clip(artist, 40)}\n│ ⏱ *Duration* ›  ${duration}\n│ 📦 *Size*     ›  ${sizeMB} MB\n│\n╰──────────────────────╯\n> ${FOOTER}`;
        await safeDelete(conn, from, skey);
        let sentCard = false;
        if (thumb && /^https?:\/\//i.test(String(thumb))) {
            try { await conn.sendMessage(from, { image: { url: thumb }, caption }, { quoted: mek }); sentCard = true; } catch (_) {}
        }
        if (!sentCard) await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});

        const fileName = `${safeName(title)}.${kind.ext}`;
        try {
            await conn.sendMessage(from, { audio: buffer, mimetype: kind.mime, fileName, ptt: false }, { quoted: mek });
        } catch (e1) {
            console.error('[SONG] audio send failed → document:', e1.message);
            await conn.sendMessage(from, { document: buffer, mimetype: kind.mime, fileName, caption: '🎵 ' + clip(title, 50) }, { quoted: mek });
        }
    } catch (err) {
        console.error('[SONG] error:', err.message);
        await safeEdit(conn, from, skey, `❌ *Song download fail una*\n\n_${clip(err.message, 160)}_\n\nAye try karanna: ${prefix}song <name>`);
        if (!skey) await conn.sendMessage(from, { text: `❌ Song download fail: ${clip(err.message, 160)}` }, { quoted: mek }).catch(() => {});
    }
}

async function startPick(conn, mek, from, sender, num, reply) {
    const k = keyOf(from, sender);
    const s = getSession(k);
    if (!s) return reply('⏳ *Session expire una.* Aye `.song <name>` yawanna.');
    if (!Number.isInteger(num) || num < 1 || num > s.results.length) return reply(`❌ 1 - ${s.results.length} athara number ekak denna.`);
    if (busy.has(sender)) return reply('⏳ Ihala song eka download wenawa, tikak inna.');
    sessions.delete(k);
    busy.add(sender);
    try { await downloadAndSend(conn, from, mek, s.results[num - 1], s.prefix); }
    finally { busy.delete(sender); }
}

// ───────────── commands ─────────────
cmd({
    pattern: 'song',
    alias: ['mp3', 'ytmp3', 'audio'],
    desc: 'Search & download song (MP3)',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const prefix = config.PREFIX || '.';
    const query = String(q || '').trim();
    if (!query) return reply(`🎵 *SONG DOWNLOADER*\n\n💡 ${prefix}song dannawada mawa\n💡 ${prefix}song https://youtu.be/xxxxxxxxxxx\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ ᴍɪɴɪ`);
    if (busy.has(sender)) return reply('⏳ Ihala song eka download wenawa, tikak inna.');

    // direct YouTube link → download immediately
    if (isYtUrl(query)) {
        busy.add(sender);
        try { return await downloadAndSend(conn, from, mek, { title: 'Song', url: normYtUrl(query), duration: 'N/A', artist: 'Unknown' }, prefix); }
        finally { busy.delete(sender); }
    }

    const loading = await conn.sendMessage(from, { text: '🔍 *Song hoyamin...*' }, { quoted: mek }).catch(() => null);
    try {
        const items = await searchTracks(query);
        if (!items.length) return safeEdit(conn, from, loading && loading.key, '❌ Results hamu unee na. Wena nam ekak try karanna.');
        await safeDelete(conn, from, loading && loading.key);
        await sendResultList(conn, from, mek, query, items, prefix);
        setSession(keyOf(from, sender), { results: items, query, prefix });
    } catch (err) {
        console.error('[SONG] search error:', err.message);
        await safeEdit(conn, from, loading && loading.key, `❌ *Search fail una*\n\n_${clip(err.message, 160)}_`);
    }
});

cmd({ pattern: 'song_pick', dontAddCommandList: true, category: 'download', filename: __filename },
async (conn, mek, m, { from, q, reply, sender }) => startPick(conn, mek, from, sender, parseInt(String(q || '').trim(), 10), reply));

cmd({ pattern: 'song_cancel', dontAddCommandList: true, category: 'download', filename: __filename },
async (conn, mek, m, { from, reply, sender }) => { sessions.delete(keyOf(from, sender)); return reply('❌ *Search cancelled.*'); });

// plain number reply ("1", "2" …) while a search session is open
cmd({ on: 'body', dontAddCommandList: true, filename: __filename },
async (conn, mek, m, { from, body, sender, isCmd, reply }) => {
    try {
        if (isCmd || mek.key.fromMe) return;
        const t = String(body || '').trim();
        if (!/^\d{1,2}$/.test(t)) return;
        if (!getSession(keyOf(from, sender))) return;      // no open search → ignore silently
        await startPick(conn, mek, from, sender, parseInt(t, 10), reply);
    } catch (e) { console.error('[SONG] pick handler:', e.message); }
});
