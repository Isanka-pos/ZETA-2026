// lib/wolvarex-music.js — shared YouTube-MP3 API client (apix.wolvarex.com) for .song and .csong
//
//   Search   : GET /api/music/ytmp3-net-search?q=<text>&provider=ytmp3&key=<KEY>
//              -> { success, tracks:[{ id, title, artist, duration:"3:35", thumbnail, youtubeURL, downloadURL }] }
//   Download : GET /api/music/ytmp3-net-download?id=<videoId>&provider=ytmp3&key=<KEY>
//              -> { success, title, proxyURL, ... }   (proxyURL = the mp3 file)
//
// Key: env WOLVAREX_MUSIC_KEY  /  config.WOLVAREX_MUSIC_KEY  /  built-in default below.

const axios = require('axios');
let config = {};
try { config = require('../config'); } catch (_) {}

const BASE = 'https://apix.wolvarex.com/api/music';
const API_KEY = process.env.WOLVAREX_MUSIC_KEY || config.WOLVAREX_MUSIC_KEY || 'wxa_f_26c1633298';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

const YT_RE = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i;
const isYtUrl = (s) => YT_RE.test(String(s || ''));
const extractVideoId = (s) => { const m = String(s || '').match(YT_RE); return m ? m[1] : null; };
const normYtUrl = (s) => { const id = extractVideoId(s); return id ? `https://www.youtube.com/watch?v=${id}` : String(s || '').trim(); };

// "3:18" | "1:02:03" | 198 -> seconds (0 = unknown)
function parseDuration(d) {
    if (d == null || d === '') return 0;
    if (typeof d === 'number') return d > 0 ? Math.round(d) : 0;
    const s = String(d).trim();
    if (/^\d+$/.test(s)) return Number(s);
    if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(':').reduce((a, b) => a * 60 + Number(b), 0);
    return 0;
}

class ApiError extends Error {
    constructor(msg, extra = {}) { super(msg); Object.assign(this, extra); }
}

async function apiGet(endpoint, params = {}, { timeout = 30000, retries = 2 } = {}) {
    let lastErr;
    for (let i = 0; i <= retries; i++) {
        try {
            const res = await axios.get(`${BASE}/${endpoint}`, {
                params: { ...params, provider: 'ytmp3', key: API_KEY },
                timeout, headers: { 'User-Agent': UA, Accept: 'application/json' }, validateStatus: () => true
            });
            if (res.status === 401 || res.status === 403) throw new ApiError(`API key rejected (HTTP ${res.status})`, { fatal: true, keyProblem: true });
            if (res.status === 429) throw new ApiError('API rate limit — try again in a moment');
            if (res.status >= 500) throw new ApiError(`API server error (HTTP ${res.status})`);
            if (res.status !== 200 || res.data == null || typeof res.data !== 'object') throw new ApiError(`API HTTP ${res.status}`);
            const d = res.data;
            if (d.success === false || d.error) {
                const msg = clip(d.message || d.error || 'API returned failure', 140);
                if (/api.?key|unauthori[sz]ed|forbidden|quota|expired|limit exceeded/i.test(msg)) throw new ApiError(msg, { fatal: true, keyProblem: true });
                throw new ApiError(msg);
            }
            return d;
        } catch (e) {
            lastErr = e;
            if (e.fatal || i === retries) break;
            await sleep(800 * (i + 1));
        }
    }
    throw lastErr || new ApiError('API request failed');
}

function normTrack(t) {
    if (!t || typeof t !== 'object') return null;
    const id = t.id || extractVideoId(t.youtubeURL || t.url || '');
    if (!id || !/^[\w-]{11}$/.test(String(id))) return null;
    const secs = parseDuration(t.duration);
    return {
        id: String(id),
        url: `https://www.youtube.com/watch?v=${id}`,
        title: clip(t.title || 'Untitled', 110),
        artist: clip(t.artist || t.channel || 'Unknown', 50),
        duration: t.duration ? String(t.duration) : 'N/A',
        seconds: secs,
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        thumbnailAlt: t.thumbnail || null
    };
}

async function search(q, limit = 8) {
    const d = await apiGet('ytmp3-net-search', { q: String(q).trim() }, { timeout: 30000 });
    const list = [d.tracks, d.results, d.data, d.items].find(Array.isArray) || [];
    const seen = new Set();
    return list.map(normTrack).filter((x) => x && !seen.has(x.id) && seen.add(x.id)).slice(0, limit);
}

// all http(s) audio links in a download response, best first
function pickLinks(d) {
    const out = [];
    const add = (u) => { if (typeof u === 'string' && /^https?:\/\//i.test(u) && !YT_RE.test(u) && !out.includes(u)) out.push(u); };
    const layers = [d, d && d.data, d && d.result].filter((x) => x && typeof x === 'object' && !Array.isArray(x));
    for (const o of layers) {
        for (const k of ['proxyURL', 'proxyUrl', 'directURL', 'directUrl', 'downloadURL', 'downloadUrl', 'download_url', 'url', 'link', 'mp3', 'audio']) add(o[k]);
    }
    // the proxy wraps the real file as base64 in ?u64= -> keep it as a fallback if the proxy itself fails
    for (const l of [...out]) {
        try {
            const m = l.match(/[?&]u64=([^&]+)/);
            if (m) add(Buffer.from(decodeURIComponent(m[1]), 'base64').toString('utf8'));
        } catch (_) {}
    }
    return out;
}

async function getDownload(id) {
    if (!id) throw new ApiError('Invalid video id');
    const d = await apiGet('ytmp3-net-download', { id }, { timeout: 75000, retries: 2 });
    const links = pickLinks(d);
    if (!links.length) throw new ApiError('API gave no audio link');
    return { title: d.title ? clip(d.title, 120) : undefined, links, raw: d };
}

module.exports = { search, getDownload, pickLinks, normTrack, parseDuration, extractVideoId, normYtUrl, isYtUrl, apiGet, ApiError, clip, API_KEY };
