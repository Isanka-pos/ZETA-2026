// plugins2/YT-SUPUN.js — YouTube downloader (Supun API: supunofc.site /api/download/yt-down)
// ─────────────────────────────────────────────────────────────────────────────
//  .ytv  <url | name>          → info card + quality list (buttons)   alias: .ytmp4
//  .ytv_get <quality> <id>     → used by the buttons (720p / 480p / 360p / audio ...)
//  .yta  <url | name>          → audio (m4a) straight away
//
//  • URL ekak nathnam name eken YouTube search karala first result eka gannawa
//  • 360p = audio+video ekama file ekak.  720p / 480p / 240p / 144p walata video & audio wenama enawa
//    → ffmpeg (copy, re-encode nathi) walin merge karala yawanawa, ethakota sound ekath thiyenawa
//  • File eka /tmp ekata stream karanawa (RAM eka bayak na), yawala delete karanawa
//  • Optional env:  SUPUN_API_KEY   (default key ekak ethulatama thiyenawa)
// ─────────────────────────────────────────────────────────────────────────────
const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const config = require('../config');

const API_URL = 'https://supunofc.site/api/download/yt-down';
const API_KEY = process.env.SUPUN_API_KEY || 'supun_76067d8715e4a766855fe5314d80cf89';
const MAX_VIDEO_BYTES = 150 * 1024 * 1024;   // ඊට වඩා ලොකු නම් download කරන්නෙ නෑ
const MAX_AUDIO_BYTES = 60 * 1024 * 1024;
const DOC_THRESHOLD = 60 * 1024 * 1024;      // ඊට වඩා ලොකු video → document widihata
const FOOTER = '© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MUXED_ITAGS = new Set(['18', '22', '37', '59', '43']);   // video + audio ekatama thiyena itags

let FFMPEG = 'ffmpeg';
try { const p = require('ffmpeg-static'); if (p) FFMPEG = p; } catch (_) {}

// ───────────── helpers ─────────────
const YT_RE = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i;
const clip = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const safeName = (t) => (String(t || 'video').replace(/[\/\\:*?"<>|]/g, '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim().slice(0, 60) || 'video');
const fmtDur = (t) => {
    t = Number(t); if (!Number.isFinite(t) || t <= 0) return 'N/A';
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = Math.floor(t % 60);
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};
const mb = (b) => (b / 1024 / 1024).toFixed(1) + ' MB';
const itagOf = (u) => { try { return new URL(u).searchParams.get('itag') || ''; } catch (_) { return ''; } };
const tmpFile = (ext) => path.join(os.tmpdir(), `ytsupun_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);
const rm = (...files) => files.forEach((f) => { if (f) fs.unlink(f, () => {}); });

async function safeEdit(conn, from, key, text) {
    if (!key) return;
    try { await conn.sendMessage(from, { text, edit: key }); }
    catch (_) { try { await conn.sendMessage(from, { text }); } catch (__) {} }
}
async function safeDelete(conn, from, key) { if (key) { try { await conn.sendMessage(from, { delete: key }); } catch (_) {} } }

const busy = new Set();

// ───────────── resolve: url | search text → videoId (+ title from search) ─────────────
async function resolveInput(input) {
    const q = String(input || '').trim();
    const m = q.match(YT_RE);
    if (m) return { id: m[1] };
    if (/^[\w-]{11}$/.test(q)) return { id: q };
    const yts = require('yt-search');
    const r = await yts(q);
    const v = r && r.videos && r.videos[0];
    if (!v) throw new Error('Search results ekak hamu una na');
    return { id: v.videoId, title: v.title, author: v.author && v.author.name, views: v.views, ago: v.ago };
}

async function lookupMeta(id) {          // title / channel (API eke title null enawa)
    try {
        const yts = require('yt-search');
        const v = await yts({ videoId: id });
        if (v) return { title: v.title, author: v.author && v.author.name, views: v.views, ago: v.ago };
    } catch (_) {}
    return {};
}

// ───────────── API ─────────────
async function callApi(id) {
    const url = `https://www.youtube.com/watch?v=${id}`;
    let lastErr;
    for (let i = 0; i < 2; i++) {
        try {
            const r = await axios.get(API_URL, { params: { url, apikey: API_KEY }, timeout: 60000, validateStatus: () => true, headers: { 'User-Agent': UA } });
            const d = r.data;
            if (r.status === 200 && d && d.success && d.result) return normalize(d, id);
            lastErr = new Error((d && (d.message || d.error)) || `API HTTP ${r.status}`);
        } catch (e) { lastErr = e; }
        await new Promise((res) => setTimeout(res, 1200));
    }
    throw lastErr || new Error('API error');
}

function normalize(d, id) {
    const res = d.result || {};
    const desc = String((d.data && d.data.description) || '');
    const videos = (res.videoStreams || []).filter((s) => s && s.downloadUrl && s.extension === 'mp4')
        .map((s) => {
            const it = itagOf(s.downloadUrl);
            return { res: String(s.resolution || '').toLowerCase(), url: s.downloadUrl, size: Number(s.fileSize) || 0, muxed: MUXED_ITAGS.has(it), itag: it };
        })
        .filter((s) => /^\d{3,4}p$/.test(s.res));
    // resolution ekakata ekak (muxed ekata priority)
    const byRes = new Map();
    for (const v of videos) { const o = byRes.get(v.res); if (!o || (v.muxed && !o.muxed)) byRes.set(v.res, v); }
    const list = [...byRes.values()].sort((a, b) => parseInt(b.res) - parseInt(a.res));

    const audios = (res.audioStreams || []).filter((s) => s && s.downloadUrl)
        .map((s) => ({ url: s.downloadUrl, ext: s.extension, size: Number(s.fileSize) || 0 }));
    const seen = new Set();
    const audioUniq = audios.filter((a) => (seen.has(a.url) ? false : seen.add(a.url)));
    const m4a = audioUniq.find((a) => a.ext === 'm4a') || null;
    const any = m4a || audioUniq[0] || null;

    return {
        id,
        title: res.title || null,
        thumb: res.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        duration: Number(res.durationSeconds) || 0,
        descTitle: desc.split('\n')[0],
        videos: list,
        audio: any,
        audioM4a: m4a
    };
}

// ───────────── download / merge ─────────────
async function downloadTo(url, dest, maxBytes) {
    const res = await axios.get(url, {
        responseType: 'stream', timeout: 0, maxRedirects: 6, validateStatus: () => true,
        headers: { 'User-Agent': UA, Accept: '*/*', Referer: 'https://www.youtube.com/' }
    });
    if (res.status !== 200 && res.status !== 206) {
        try { res.data.destroy(); } catch (_) {}
        throw new Error(res.status === 403
            ? 'YouTube link eka 403 (link eka API server eke IP ekata withrai wada karanne)'
            : `Download HTTP ${res.status}`);
    }
    const len = Number(res.headers['content-length']) || 0;
    if (len && len > maxBytes) { try { res.data.destroy(); } catch (_) {} throw new Error(`File eka loku (${mb(len)})`); }
    await new Promise((resolve, reject) => {
        const out = fs.createWriteStream(dest);
        let got = 0;
        res.data.on('data', (c) => { got += c.length; if (got > maxBytes) { res.data.destroy(new Error(`File eka loku (>${mb(maxBytes)})`)); } });
        res.data.on('error', (e) => { out.destroy(); reject(e); });
        out.on('error', reject);
        out.on('finish', resolve);
        res.data.pipe(out);
    });
    const size = fs.statSync(dest).size;
    if (size < 5000) throw new Error('Downloaded file eka hariyata nathi (empty)');
    return size;
}

function mergeAV(videoPath, audioPath, out) {
    return new Promise((resolve, reject) => {
        const p = spawn(FFMPEG, ['-y', '-i', videoPath, '-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', '-shortest', out], { stdio: ['ignore', 'ignore', 'pipe'] });
        let err = '';
        p.stderr.on('data', (d) => { err += d.toString().slice(-400); });
        const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch (_) {} reject(new Error('ffmpeg merge timeout')); }, 180000);
        p.on('error', (e) => { clearTimeout(timer); reject(new Error('ffmpeg run wenne na: ' + e.message)); });
        p.on('close', (code) => { clearTimeout(timer); code === 0 ? resolve() : reject(new Error('ffmpeg merge fail: ' + clip(err, 120))); });
    });
}

// ───────────── info card ─────────────
let btnLib; function lib() { if (btnLib === undefined) { try { btnLib = require('../lib/buttons'); } catch (_) { btnLib = null; } } return btnLib; }

async function sendCard(conn, from, mek, info, meta, prefix) {
    const title = clip(meta.title || info.title || info.descTitle || 'YouTube Video', 70);
    const lines = info.videos.map((v) => `▫️ *${v.res}*${v.size ? ` — ${mb(v.size)}` : ''}${v.muxed ? '' : ' 🔀'}`).join('\n');
    const text =
        `╭──〔 🎬 *𝒁𝑬𝑻𝑨 𝒀𝑻* 〕──╮\n│\n` +
        `│ 📌 *${title}*\n` +
        (meta.author ? `│ 👤 ${clip(meta.author, 40)}\n` : '') +
        `│ ⏱ ${fmtDur(info.duration)}\n` +
        (meta.views ? `│ 👁 ${Number(meta.views).toLocaleString('en-US')} views\n` : '') +
        `│\n╰────────────────╯\n\n` +
        (lines ? `*Qualities:*\n${lines}\n${info.videos.some((v) => !v.muxed) ? '_🔀 = video + audio merge wenawa (tikak late)_\n' : ''}\n` : '') +
        `👇 _Quality ekak select karanna_\n> ${FOOTER}`;

    const rows = info.videos.map((v) => ({
        title: `🎬 ${v.res}`,
        description: v.size ? mb(v.size) : 'MP4',
        id: `${prefix}ytv_get ${v.res} ${info.id}`
    }));
    const buttons = [];
    if (rows.length) buttons.push({ type: 'list', title: '🎬 Select Quality', sections: [{ title: 'Video (MP4)', rows }] });
    if (info.audio) buttons.push({ type: 'reply', text: '🎧 Audio (M4A)', id: `${prefix}ytv_get audio ${info.id}` });

    const L = lib();
    if (L && typeof L.sendInteractive === 'function' && buttons.length) {
        try { return await L.sendInteractive(conn, from, { text, footer: FOOTER, image: info.thumb, buttons }, mek); }
        catch (e) { console.log('[YT-SUPUN] interactive failed → text:', e.message); }
    }
    const cmdLines = info.videos.map((v) => `${prefix}ytv_get ${v.res} ${info.id}`).concat(info.audio ? [`${prefix}ytv_get audio ${info.id}`] : []).join('\n');
    const plain = text + '\n\n' + cmdLines;
    try { return await conn.sendMessage(from, { image: { url: info.thumb }, caption: plain }, { quoted: mek }); }
    catch (_) { return conn.sendMessage(from, { text: plain }, { quoted: mek }); }
}

// ───────────── send audio / video ─────────────
async function doAudio(conn, from, mek, info, meta, skey) {
    const a = info.audio;
    if (!a) throw new Error('Audio link ekak API eken awe na');
    await safeEdit(conn, from, skey, '⬇️ *Audio download karamin...*');
    const ext = a.ext === 'm4a' ? 'm4a' : 'webm';
    const f = tmpFile(ext);
    try {
        const size = await downloadTo(a.url, f, MAX_AUDIO_BYTES);
        const title = meta.title || info.title || info.descTitle || 'audio';
        const fileName = `${safeName(title)}.${ext}`;
        await safeDelete(conn, from, skey);
        if (ext === 'm4a') {
            try { await conn.sendMessage(from, { audio: { url: f }, mimetype: 'audio/mp4', fileName, ptt: false }, { quoted: mek }); return; }
            catch (e) { console.error('[YT-SUPUN] audio send failed → document:', e.message); }
        }
        await conn.sendMessage(from, { document: { url: f }, mimetype: ext === 'm4a' ? 'audio/mp4' : 'audio/webm', fileName, caption: `🎧 ${clip(title, 60)} • ${mb(size)}` }, { quoted: mek });
    } finally { rm(f); }
}

async function doVideo(conn, from, mek, info, meta, quality, skey) {
    const v = info.videos.find((x) => x.res === quality);
    if (!v) throw new Error(`${quality} quality eka thiyenne na (${info.videos.map((x) => x.res).join(', ') || 'none'})`);
    if (v.size && v.size > MAX_VIDEO_BYTES) throw new Error(`${quality} file eka loku (${mb(v.size)}). Podi quality ekak select karanna`);

    const files = [];
    try {
        await safeEdit(conn, from, skey, `⬇️ *${quality} video download karamin...*`);
        const vf = tmpFile('mp4'); files.push(vf);
        await downloadTo(v.url, vf, MAX_VIDEO_BYTES);

        let finalPath = vf;
        if (!v.muxed) {
            // video only → audio ekath ekka merge
            const a = info.audioM4a || info.audio;
            if (!a) throw new Error('Audio link ekak nathi nisa sound ekka merge karanna bari una');
            await safeEdit(conn, from, skey, '🎧 *Audio download karamin...*');
            const af = tmpFile(a.ext === 'm4a' ? 'm4a' : 'webm'); files.push(af);
            await downloadTo(a.url, af, MAX_AUDIO_BYTES);
            await safeEdit(conn, from, skey, '🔀 *Video + audio merge karamin...*');
            const out = tmpFile('mp4'); files.push(out);
            await mergeAV(vf, af, out);
            finalPath = out;
        }

        const size = fs.statSync(finalPath).size;
        const title = meta.title || info.title || info.descTitle || 'video';
        const fileName = `${safeName(title)}.mp4`;
        const caption = `🎬 *${clip(title, 60)}*\n📺 ${quality} • 📦 ${mb(size)}\n> ${FOOTER}`;
        await safeEdit(conn, from, skey, '📤 *Upload karamin...*');
        if (size > DOC_THRESHOLD) {
            await conn.sendMessage(from, { document: { url: finalPath }, mimetype: 'video/mp4', fileName, caption }, { quoted: mek });
        } else {
            try { await conn.sendMessage(from, { video: { url: finalPath }, mimetype: 'video/mp4', fileName, caption }, { quoted: mek }); }
            catch (e) {
                console.error('[YT-SUPUN] video send failed → document:', e.message);
                await conn.sendMessage(from, { document: { url: finalPath }, mimetype: 'video/mp4', fileName, caption }, { quoted: mek });
            }
        }
        await safeDelete(conn, from, skey);
    } finally { rm(...files); }
}

// ───────────── shared runner (busy guard + error messages) ─────────────
async function run(conn, from, mek, sender, label, fn) {
    if (busy.has(sender)) { return conn.sendMessage(from, { text: '⏳ Ihala download eka wenawa, tikak inna.' }, { quoted: mek }); }
    busy.add(sender);
    const status = await conn.sendMessage(from, { text: `🔎 *${label}...*` }, { quoted: mek }).catch(() => null);
    const skey = status && status.key;
    try { await fn(skey); }
    catch (err) {
        console.error('[YT-SUPUN] error:', err && err.message);
        await safeEdit(conn, from, skey, `❌ *Fail una*\n\n_${clip(err && err.message, 180)}_`);
        if (!skey) await conn.sendMessage(from, { text: `❌ ${clip(err && err.message, 180)}` }, { quoted: mek }).catch(() => {});
    } finally { busy.delete(sender); }
}

// ───────────── commands ─────────────
cmd({
    pattern: 'ytv',
    alias: ['ytmp4', 'ytvideo'],
    desc: 'YouTube video download (quality select)',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const prefix = config.PREFIX || '.';
    const input = String(q || '').trim();
    if (!input) return reply(`🎬 *YOUTUBE VIDEO*\n\n💡 ${prefix}ytv https://youtu.be/xxxxxxxxxxx\n💡 ${prefix}ytv <song / video name>\n💡 ${prefix}yta <name | url>  → audio\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ ᴍɪɴɪ`);
    await run(conn, from, mek, sender, 'Video info ganimin', async (skey) => {
        const r = await resolveInput(input);
        const [info, meta0] = await Promise.all([callApi(r.id), r.title ? Promise.resolve(r) : lookupMeta(r.id)]);
        await safeDelete(conn, from, skey);
        await sendCard(conn, from, mek, info, meta0 || {}, prefix);
    });
});

cmd({
    pattern: 'ytv_get',
    desc: 'YouTube download (button callback)',
    category: 'download',
    dontAddCommandList: true,
    filename: __filename
},
async (conn, mek, m, { from, args, reply, sender }) => {
    const prefix = config.PREFIX || '.';
    const quality = String((args && args[0]) || '').toLowerCase();
    const idm = String((args && args[1]) || '').match(/[\w-]{11}/);
    if (!quality || !idm) return reply(`❌ Use: ${prefix}ytv_get <720p|480p|360p|audio> <videoId>`);
    const id = idm[0];
    await run(conn, from, mek, sender, 'Link eka ganimin', async (skey) => {
        const [info, meta] = await Promise.all([callApi(id), lookupMeta(id)]);   // fresh links (expire wenawa)
        if (quality === 'audio') return doAudio(conn, from, mek, info, meta, skey);
        return doVideo(conn, from, mek, info, meta, quality, skey);
    });
});

cmd({
    pattern: 'yta',
    alias: ['ytaudio', 'ytm4a'],
    desc: 'YouTube audio download (M4A)',
    category: 'download',
    react: '🎧',
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const prefix = config.PREFIX || '.';
    const input = String(q || '').trim();
    if (!input) return reply(`🎧 *YOUTUBE AUDIO*\n\n💡 ${prefix}yta <name | youtube url>`);
    await run(conn, from, mek, sender, 'Audio info ganimin', async (skey) => {
        const r = await resolveInput(input);
        const [info, meta] = await Promise.all([callApi(r.id), r.title ? Promise.resolve(r) : lookupMeta(r.id)]);
        return doAudio(conn, from, mek, info, meta || {}, skey);
    });
});

module.exports = { _test: { normalize, itagOf } };
