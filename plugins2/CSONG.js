// plugins2/CSONG.js  —  ZETA MINI  •  .csong  (Channel Song)
//
//   .csong <channel jid | channel link> <song name | youtube link>
//
// Flow: search (Chamindu API) → info → audio link → stream to disk →
//       TTS intro + song → ogg/opus voice-note → post to WhatsApp channel.
//
// API  : https://api.chamindu.site/api/v1/youtube
//   GET /search?q=...&api_key=...   → { status, data:[{id,title,duration,channel,thumbnail,url}] }
//   GET /info?url=...&api_key=...   → { title, duration, thumbnail, channel, audio_formats:[{api_fmt:'mp3'}...] }
//   GET <DL_CANDIDATES>             → audio link (see DL_CANDIDATES below)

const { cmd } = require('../command');
const config = require('../config');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

// ═══════════════════════════ CONFIG ═══════════════════════════
const API_BASE = 'https://api.chamindu.site/api/v1/youtube';

// Primary key first. A key is skipped automatically when the API says it is
// invalid / blocked (HTTP 401/403) and the next one is tried.
// Override with env CHAMINDU_API_KEY if you prefer not to hardcode it.
const API_KEYS = [...new Set([
    process.env.CHAMINDU_API_KEY,
    'chama_api_fe055e2847d7d9d25325bfd215dd1d99',
    'chama_api_6bdb015646021d0c939a188d16ebf1e9'
].filter(Boolean))];

// /info only lists formats (api_fmt: mp3, m4a ...) — the download endpoint is
// not documented, so these are tried in order and the first one that returns a
// usable link is remembered. If you know the exact endpoint, put it FIRST.
const DL_CANDIDATES = [
    { path: 'mp3',      params: (u) => ({ url: u }) },
    { path: 'download', params: (u) => ({ url: u, format: 'mp3' }) },
    { path: 'download', params: (u) => ({ url: u, fmt: 'mp3' }) },
    { path: 'audio',    params: (u) => ({ url: u }) }
];

// Last-resort provider (the one the old plugin used). Set to '' to disable.
const XWOLF_KEY = 'wxa_f_1aee13e60b';
const XWOLF_SEARCH = 'https://apis.xwolf.space/api/music/ytmp3-search';
const XWOLF_DOWNLOAD = 'https://apis.xwolf.space/api/music/ytmp3-download';

const MAX_SECONDS = 15 * 60;          // longer songs are refused (RAM / CPU safety)
const MAX_AUDIO_BYTES = 45 * 1024 * 1024;
const INTRO_TEXT = 'Powered by ZETA MD WhatsApp Bot';
const DEFAULT_THUMBNAIL = 'https://files.catbox.moe/rtv1a4.jpg';
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36';

const DEFAULT_TEMPLATE =
`╭─❀───────────❀─╮
   🍃 𝑵𝒐𝒘 𝑷𝒍𝒂𝒚𝒊𝒏𝒈 🍃
╰─❀───────────❀─╯

 🌸 𝑻𝒊𝒕𝒍𝒆    : {title}
 🫧 𝑫𝒖𝒓𝒂𝒕𝒊𝒐𝒏 : {duration}
 🦋 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 : {author}
 🛰️ 𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝑩𝒚 : 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊

 🔗 {videoUrl}

┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
   🕊️ 𝑬𝒏𝒋𝒐𝒚 𝒚𝒐𝒖𝒓 𝒎𝒖𝒔𝒊𝒄
┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈`;

// ═══════════════════════════ HELPERS ═══════════════════════════
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

// ASCII → bold-italic math letters (keeps the bot's usual look)
function fancy(text) {
    return String(text).replace(/[A-Za-z]/g, (c) => {
        const code = c.charCodeAt(0);
        return String.fromCodePoint(code <= 90 ? 0x1D468 + (code - 65) : 0x1D482 + (code - 97));
    });
}

const YT_RE = /(?:youtube\.com|youtu\.be|music\.youtube\.com)/i;
function extractVideoId(u) {
    const m = String(u || '').match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
    return m ? m[1] : null;
}
function normYtUrl(u) {
    const id = extractVideoId(u);
    return id ? `https://www.youtube.com/watch?v=${id}` : String(u || '').trim();
}

// "3:18" | "1:02:03" | 198 | "198"  →  seconds (0 = unknown)
function parseDuration(d) {
    if (d == null || d === '') return 0;
    if (typeof d === 'number') return d > 0 ? Math.round(d) : 0;
    const s = String(d).trim();
    if (/^\d+$/.test(s)) return Number(s);
    if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').reduce((a, b) => a * 60 + Number(b), 0);
    return 0;
}
function fmtDuration(sec) {
    if (!sec) return 'N/A';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const mm = h ? String(m).padStart(2, '0') : String(m);
    return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`;
}

// function replacers → "$&", "$1" etc. inside a title can no longer corrupt the caption
function fillTemplate(tpl, v) {
    const map = {
        title: v.title, duration: v.duration, views: v.views || 'N/A',
        author: v.author, channel: v.author, ago: v.ago || 'N/A', videoUrl: v.videoUrl
    };
    return String(tpl).replace(/\{(title|duration|views|author|channel|ago|videoUrl)\}/g, (_, k) => String(map[k] ?? ''));
}

// per-bot-number settings (.csong caption set from mypanel → CSONG_MSG)
async function getUserSettings(botNumber2) {
    try {
        const jid = String(botNumber2 || '').split('@')[0].split(':')[0] + '@s.whatsapp.net';
        const cached = global.settingsCache && global.settingsCache.get(jid);
        if (cached) return cached;
        const Model = mongoose.models.UserSettings;
        if (!Model) return {};
        return (await Model.findOne({ jid }).lean()) || {};
    } catch (_) { return {}; }
}

// ═══════════════════════════ API LAYER ═══════════════════════════
class ApiError extends Error {
    constructor(msg, extra = {}) { super(msg); Object.assign(this, extra); }
}

// GET <API_BASE>/<endpoint> with key-rotation + retry on 429/5xx
let keyStart = 0; // stick to the last key that worked (saves a 401 round-trip per call)
async function apiGet(endpoint, params = {}, { timeout = 30000, retries = 2 } = {}) {
    let lastErr;
    const order = API_KEYS.map((_, i) => i);
    order.unshift(...order.splice(keyStart, 1));
    for (const ki of order) {
        const key = API_KEYS[ki];
        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                const res = await axios.get(`${API_BASE}/${endpoint}`, {
                    params: { ...params, api_key: key },
                    timeout,
                    headers: { 'User-Agent': UA, Accept: 'application/json' },
                    validateStatus: () => true
                });
                if (res.status === 401 || res.status === 403) {
                    lastErr = new ApiError(`API key rejected (HTTP ${res.status})`, { keyProblem: true });
                    break; // next key
                }
                if (res.status === 404) throw new ApiError(`Endpoint /${endpoint} not found`, { fatal: true, notFound: true });
                if (res.status === 429) throw new ApiError('API rate limit, try again shortly');
                if (res.status >= 500) throw new ApiError(`API server error (HTTP ${res.status})`);
                if (res.status !== 200 || res.data == null) throw new ApiError(`API HTTP ${res.status}`, { fatal: true });
                const d = res.data;
                if (d.status === false || d.success === false || d.error) {
                    const msg = clip(d.message || d.error || 'API returned failure', 120);
                    if (/api.?key|unauthori[sz]ed|forbidden|quota|expired|limit exceeded/i.test(msg)) {
                        lastErr = new ApiError(msg, { keyProblem: true });
                        break; // next key
                    }
                    throw new ApiError(msg, { fatal: true });
                }
                keyStart = ki;
                return d;
            } catch (e) {
                lastErr = e;
                if (e.fatal) throw e;
                if (attempt < retries) await sleep(700 * (attempt + 1));
            }
        }
    }
    throw lastErr || new ApiError('API request failed');
}

function normItem(t) {
    if (!t || typeof t !== 'object') return null;
    const id = t.id || t.videoId || t.video_id;
    let url = t.url || t.link || t.videoUrl || t.youtubeURL;
    if (!url && id && /^[\w-]{11}$/.test(String(id))) url = `https://www.youtube.com/watch?v=${id}`;
    if (!url || !YT_RE.test(url)) return null;
    const ch = t.channel || t.author || t.artist || '';
    return {
        id: extractVideoId(url) || id,
        url: normYtUrl(url),
        title: clip(t.title || t.name || 'Unknown', 120),
        seconds: parseDuration(t.duration),
        author: clip(typeof ch === 'object' ? (ch.name || ch.title || '') : ch, 60) || 'Unknown',
        thumbnail: t.thumbnail || t.thumb || (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null)
    };
}

async function searchTracks(q) {
    const d = await apiGet('search', { q });
    const list = [d.data, d.results, d.result, d.items].find(Array.isArray) || [];
    const seen = new Set();
    return list.map(normItem).filter((x) => x && !seen.has(x.url) && seen.add(x.url));
}

// metadata enrich — never fatal
async function getInfo(url) {
    try {
        const d = await apiGet('info', { url }, { timeout: 30000, retries: 1 });
        const o = (d.data && typeof d.data === 'object' && !Array.isArray(d.data)) ? d.data : d;
        const ch = o.channel || o.author || o.uploader;
        return {
            title: o.title,
            author: typeof ch === 'object' ? (ch && (ch.name || ch.title)) : ch,
            thumbnail: o.thumbnail || o.thumb,
            seconds: parseDuration(o.duration)
        };
    } catch (e) {
        console.log('[csong] info skipped:', e.message);
        return {};
    }
}

const LINK_KEYS = ['download_url', 'downloadUrl', 'downloadURL', 'direct_url', 'directURL', 'dl_url', 'mp3', 'mp3_url', 'audio_url', 'audio', 'link', 'url'];
// find an http(s) media link in any common response shape
function pickLink(d) {
    const layers = [d, d && d.data, d && d.result, d && d.data && d.data.data].filter((x) => x && typeof x === 'object' && !Array.isArray(x));
    for (const o of layers) {
        for (const k of LINK_KEYS) {
            const v = o[k];
            if (typeof v === 'string' && /^https?:\/\//i.test(v) && !YT_RE.test(v)) return v;
        }
    }
    return null;
}

let workingDl = 0; // index of the last candidate that worked
async function resolveAudioLink(url) {
    const order = DL_CANDIDATES.map((_, i) => i);
    order.unshift(...order.splice(workingDl, 1));
    let lastErr;
    for (const i of order) {
        const c = DL_CANDIDATES[i];
        try {
            const d = await apiGet(c.path, c.params(url), { timeout: 75000, retries: 1 });
            const link = pickLink(d);
            if (link) {
                if (workingDl !== i) console.log(`[csong] download endpoint → /${c.path}`, c.params(url));
                workingDl = i;
                return link;
            }
            lastErr = new ApiError(`/${c.path} gave no audio link`);
        } catch (e) { lastErr = e; }
    }
    // fallback provider
    if (XWOLF_KEY) {
        try {
            const id = extractVideoId(url);
            const dl = await axios.get(XWOLF_DOWNLOAD, {
                params: { id, url, provider: 'ytmp3', key: XWOLF_KEY }, timeout: 45000, headers: { 'User-Agent': UA }
            });
            const l = dl.data && dl.data.success && (dl.data.directURL || dl.data.downloadURL);
            if (l) return l;
        } catch (e) { console.log('[csong] xwolf fallback failed:', e.message); }
    }
    throw lastErr || new ApiError('No download link available');
}

// stream → disk (no big in-memory buffers; the bot runs with a 300MB heap)
async function downloadToFile(link, dest) {
    const res = await axios.get(link, {
        responseType: 'stream', timeout: 60000, maxRedirects: 6, validateStatus: () => true,
        headers: { 'User-Agent': UA, Accept: 'audio/*,*/*', Referer: 'https://www.youtube.com/' }
    });
    if (res.status !== 200) { res.data.destroy(); throw new Error(`Audio file HTTP ${res.status}`); }
    const ct = String(res.headers['content-type'] || '');
    if (/text\/html|application\/json/i.test(ct)) { res.data.destroy(); throw new Error('Download link did not return audio'); }
    if (Number(res.headers['content-length'] || 0) > MAX_AUDIO_BYTES) { res.data.destroy(); throw new Error('Audio file too large'); }

    await new Promise((resolve, reject) => {
        let size = 0;
        const ws = fs.createWriteStream(dest);
        const killer = setTimeout(() => res.data.destroy(new Error('Download timeout')), 150000);
        const done = (err) => { clearTimeout(killer); err ? reject(err) : resolve(); };
        res.data.on('data', (c) => { size += c.length; if (size > MAX_AUDIO_BYTES) res.data.destroy(new Error('Audio file too large')); });
        res.data.on('error', (e) => { ws.destroy(); done(e); });
        ws.on('error', done);
        ws.on('finish', () => done());
        res.data.pipe(ws);
    });
    if (!fs.existsSync(dest) || fs.statSync(dest).size < 20 * 1024) throw new Error('Downloaded audio is empty');
}

async function fetchBuffer(url, minBytes = 2048) {
    try {
        const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 15000, headers: { 'User-Agent': UA }, validateStatus: () => true });
        if (r.status === 200 && r.data && r.data.byteLength >= minBytes) return Buffer.from(r.data);
    } catch (_) {}
    return null;
}
async function getThumbnail(track) {
    const tries = [];
    if (track.id) tries.push(`https://i.ytimg.com/vi/${track.id}/maxresdefault.jpg`);
    if (track.thumbnail) tries.push(track.thumbnail);
    tries.push(DEFAULT_THUMBNAIL);
    for (const u of tries) { const b = await fetchBuffer(u); if (b) return b; }
    return null;
}

// ═══════════════════════════ FFMPEG ═══════════════════════════
function getFfmpeg() {
    const ffmpeg = require('fluent-ffmpeg');
    for (const mod of ['@ffmpeg-installer/ffmpeg', 'ffmpeg-static']) {
        try {
            const p = mod === 'ffmpeg-static' ? require(mod) : require(mod).path;
            if (p && fs.existsSync(p)) { ffmpeg.setFfmpegPath(p); break; }
        } catch (_) {}
    }
    return ffmpeg;
}

function buildVoiceNote({ introPath, songPath, outPath }) {
    const ffmpeg = getFfmpeg();
    return new Promise((resolve, reject) => {
        const c = ffmpeg();
        // aresample/aformat → intro (TTS) and song always share rate + layout, so concat never fails
        const norm = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
        if (introPath) {
            c.input(introPath).input(songPath).complexFilter([
                `[0:a]${norm},volume=2.0[a0]`,
                `[1:a]${norm}[a1]`,
                '[a0][a1]concat=n=2:v=0:a=1[out]'
            ], ['out']);
        } else {
            c.input(songPath).audioFilters(norm);
        }
        c.noVideo()
            .audioCodec('libopus').audioBitrate('64k').audioFrequency(48000)
            .outputOptions(['-map_metadata', '-1', '-vbr', 'on', '-application', 'audio'])
            .format('ogg')
            .on('end', () => { clearTimeout(timer); resolve(); })
            .on('error', (e) => { clearTimeout(timer); reject(e); })
            .save(outPath);
        const timer = setTimeout(() => { try { c.kill('SIGKILL'); } catch (_) {} reject(new Error('ffmpeg timeout')); }, 180000);
    });
}

// ═══════════════════════════ NEWSLETTER SENDER ═══════════════════════════
// Throws on failure (the old version returned null and still said "Sent!").
async function sendNewsletterMedia(sock, jid, media, type, caption = '', options = {}) {
    const { generateWAMessage, encodeNewsletterMessage, unixTimestampSeconds, generateMessageID } = await import('@whiskeysockets/baileys');

    let content;
    if (type === 'image') content = { image: media, caption };
    else if (type === 'audio') {
        content = { audio: media, ptt: !!options.ptt, mimetype: 'audio/ogg; codecs=opus' };
        if (options.ptt) {
            content.waveform = new Uint8Array(options.waveform && options.waveform.length
                ? options.waveform
                : [0, 0, 50, 100, 150, 200, 150, 100, 50, 0, 120, 180, 250, 180, 120, 0]);
        }
    } else throw new Error(`Unsupported newsletter media type: ${type}`);

    const fullMsg = await generateWAMessage(jid, content, {
        logger: sock.logger,
        userJid: sock.user.id,
        upload: async (readStream, opts) => sock.waUploadToServer(readStream, { ...opts, newsletter: true })
    });

    const msgId = generateMessageID();
    const encodedBytes = encodeNewsletterMessage(fullMsg.message);
    await sock.sendNode({
        tag: 'message',
        attrs: { to: jid, id: msgId, type: 'media' },
        content: [{ tag: 'plaintext', attrs: { mediatype: type }, content: encodedBytes }]
    });
    return { key: { remoteJid: jid, fromMe: true, id: msgId }, message: fullMsg.message, messageTimestamp: unixTimestampSeconds() };
}

async function resolveChannelJid(conn, raw) {
    if (/@newsletter$/i.test(raw)) return raw;
    const m = String(raw).match(/whatsapp\.com\/channel\/([\w-]+)/i);
    if (!m) return null;
    if (typeof conn.newsletterMetadata !== 'function') throw new Error('Channel links are not supported here, use the channel JID (xxxx@newsletter)');
    const meta = await conn.newsletterMetadata('invite', m[1]).catch(() => null);
    if (!meta || !meta.id) throw new Error('Could not find that channel from the link');
    return meta.id;
}

// ═══════════════════════════ COMMAND ═══════════════════════════
const busy = new Set();

const USAGE =
`╭─❀───────────❀─╮
   🍃 ${fancy('Channel Song')} 🍃
╰─❀───────────❀─╯

 📌 ${fancy('Usage')}   : .csong <channel jid | channel link> <song name | youtube link>
 📌 ${fancy('Example')} : .csong 120363409995383814@newsletter Shape of You
 📌 ${fancy('Example')} : .csong https://whatsapp.com/channel/xxxx Pahasara Sitha Laga`;

cmd({
    pattern: 'csong',
    alias: ['cs'],
    desc: 'Search, download and post a song to a WhatsApp channel (with TTS intro)',
    category: 'tools',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, botNumber2 }) => {
    const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const tempDir = path.join(__dirname, '../tmp');
    const files = ['mp3', 'intro.mp3', 'ogg'].map((e) => path.join(tempDir, `csong_${unique}.${e}`));
    const [songPath, introPath, oggPath] = files;
    const lockKey = sender || from;
    let statusKey = null;
    let locked = false; // only the run that took the lock may release it

    // one editable status message instead of 4 separate replies
    const status = async (text) => {
        try {
            if (!statusKey) {
                const sent = await conn.sendMessage(from, { text }, { quoted: mek });
                statusKey = sent && sent.key;
            } else {
                await conn.sendMessage(from, { text, edit: statusKey });
            }
        } catch (_) { try { await reply(text); } catch (__) {} }
    };
    const react = (emoji) => conn.sendMessage(from, { react: { text: emoji, key: mek.key } }).catch(() => {});

    try {
        if (!args || args.length < 2) return reply(USAGE);
        if (busy.has(lockKey)) return reply(`⏳ ${fancy('Previous song is still processing, please wait...')}`);

        const channelJid = await resolveChannelJid(conn, args[0]);
        if (!channelJid) {
            return reply(`🌙 ${fancy('Invalid channel JID / link!')}\n\n 📌 ${fancy('Example')} : 120363409995383814@newsletter`);
        }
        const query = args.slice(1).join(' ').trim();
        if (!query) return reply(USAGE);

        busy.add(lockKey);
        locked = true;
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        // ── 1. find the track ──────────────────────────────
        await status(`🔍 ${fancy('Searching for')} *${clip(query, 60)}*... 🍃`);
        let track;
        if (YT_RE.test(query)) {
            const url = normYtUrl(query.split(/\s+/).find((w) => YT_RE.test(w)));
            const id = extractVideoId(url);
            if (!id) throw new Error('Invalid YouTube link');
            track = { id, url, title: 'Unknown', seconds: 0, author: 'Unknown', thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
        } else {
            const results = await searchTracks(query);
            if (!results.length) { await react('❌'); return status(`🌙 ${fancy('No results found!')}`); }
            // prefer the first result that is not absurdly long
            track = results.find((r) => !r.seconds || r.seconds <= MAX_SECONDS) || results[0];
        }

        const info = await getInfo(track.url);
        if (info.title) track.title = clip(info.title, 120);
        if (info.author) track.author = clip(info.author, 60);
        if (info.thumbnail) track.thumbnail = info.thumbnail;
        if (!track.seconds && info.seconds) track.seconds = info.seconds;

        if (track.seconds && track.seconds > MAX_SECONDS) {
            await react('❌');
            return status(`🌙 ${fancy('Song is too long')} (${fmtDuration(track.seconds)}). ${fancy('Max')} ${MAX_SECONDS / 60} ${fancy('minutes')}.`);
        }

        // ── 2. download ────────────────────────────────────
        await status(`🌸 ${fancy('Found')}: *${track.title}*\n⬇️ ${fancy('Downloading...')}`);
        const link = await resolveAudioLink(track.url);
        await downloadToFile(link, songPath);

        // ── 3. TTS intro + convert ─────────────────────────
        await status(`🎧 ${fancy('Converting & preparing voice note...')}`);
        let hasIntro = false;
        try {
            const tts = await axios.get(
                `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(INTRO_TEXT)}&tl=en&client=tw-ob`,
                { responseType: 'arraybuffer', timeout: 15000, headers: { 'User-Agent': UA } }
            );
            if (tts.data && tts.data.byteLength > 500) { fs.writeFileSync(introPath, Buffer.from(tts.data)); hasIntro = true; }
        } catch (e) { console.log('[csong] TTS intro skipped:', e.message); }
        await buildVoiceNote({ introPath: hasIntro ? introPath : null, songPath, outPath: oggPath });

        // ── 4. post to channel ─────────────────────────────
        await status(`📤 ${fancy('Posting to channel...')}`);
        const settings = await getUserSettings(botNumber2);
        const template = (settings.CSONG_MSG && String(settings.CSONG_MSG).trim()) || DEFAULT_TEMPLATE;
        const caption = fillTemplate(template, {
            title: track.title,
            duration: fmtDuration(track.seconds),
            author: track.author,
            videoUrl: track.url
        });

        const thumb = await getThumbnail(track);
        if (thumb) {
            await sendNewsletterMedia(conn, channelJid, thumb, 'image', caption);
            await sleep(1500);
        } else {
            await conn.sendMessage(channelJid, { text: caption }); // no image available → caption as text
        }
        await sendNewsletterMedia(conn, channelJid, fs.readFileSync(oggPath), 'audio', '', { ptt: true });

        await react('✅');
        await status(
            `╭─❀───────────❀─╮\n` +
            `   🍃 ${fancy('Sent!')} 🍃\n` +
            `╰─❀───────────❀─╯\n\n` +
            ` 🎶 ${track.title}\n` +
            ` ⏱️ ${fmtDuration(track.seconds)}\n` +
            ` 📢 ${fancy('Channel')} : ${channelJid}\n\n` +
            ` 🦋 ${fancy('Song sent successfully!')} 🎉`
        );
    } catch (e) {
        console.error('[csong] Error:', e);
        await react('❌');
        let why;
        if (e.code === 'ECONNABORTED' || /timeout/i.test(e.message || '')) why = `⏱️ ${fancy('Request timeout. Try again!')}`;
        else if (e.keyProblem) why = `🔑 ${fancy('API key problem. Tell the bot owner.')}`;
        else why = `⚠️ ${clip(e.message || 'Please try again later.', 160)}`;
        await status(`╭─❀───────────❀─╮\n   🍃 ${fancy('Error')} 🍃\n╰─❀───────────❀─╯\n\n ${why}`);
    } finally {
        if (locked) busy.delete(lockKey);
        for (const f of files) { try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (_) {} }
    }
});

// exported for test-csong-api.js (pair.js ignores the return value of require())
module.exports = { _t: { parseDuration, fmtDuration, fillTemplate, pickLink, normItem, extractVideoId, normYtUrl, searchTracks, getInfo, resolveAudioLink, apiGet, DL_CANDIDATES } };
