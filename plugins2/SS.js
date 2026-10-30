// plugins2/SS.js — Website screenshot  (API: supunofc.site /api/convert/sswe)
// ─────────────────────────────────────────────────────────────────────────────
//  .ss <url>      → screenshot of the site (https:// is optional)
//
//  The API may answer with the image itself, a JSON link, or a base64 image —
//  all three are handled, and the result is verified to be a real image.
//  Key: env SUPUN_API_KEY / config.SUPUN_API_KEY, else the built-in one below.
//
//  Fixed vs old version:
//   • moved to the new API (old xwolf key/endpoint removed)
//   • URL without "https://" was rejected → auto-added
//   • the loading message was left behind on the "no image" path → always cleaned up
//   • API "url" field (just echoes the site) was never mistaken for the image
//   • image send failure falls back to sending as a document
//   • retry on network / 5xx, per-user cooldown, readable errors
// ─────────────────────────────────────────────────────────────────────────────
const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

const API_URL = 'https://supunofc.site/api/convert/sswe';
const API_KEY = process.env.SUPUN_API_KEY || config.SUPUN_API_KEY || 'supun_fa8f9f6d251aa68d23bd659d3397eded';
const MAX_BYTES = 20 * 1024 * 1024;
const COOLDOWN_MS = 5000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// ───────────── fonts ─────────────
const SMALL_CAPS = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
const sc = (t) => String(t).split('').map((c) => SMALL_CAPS[c.toLowerCase()] || c).join('');
const bar = (p, w = 14) => { const f = Math.round((p / 100) * w); return '▰'.repeat(f) + '▱'.repeat(Math.max(0, w - f)); };

// ───────────── helpers ─────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (s, n = 60) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const imgKind = (b) => {
    if (!Buffer.isBuffer(b) || b.length < 12) return null;
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: 'image/png', ext: 'png' };
    if (b[0] === 0xff && b[1] === 0xd8) return { mime: 'image/jpeg', ext: 'jpg' };
    if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
    if (b.toString('ascii', 0, 3) === 'GIF') return { mime: 'image/gif', ext: 'gif' };
    return null;
};
const parseJson = (buf) => { try { return JSON.parse(buf.toString('utf8')); } catch (_) { return null; } };

function normalizeUrl(input) {
    let u = String(input || '').trim().replace(/^[<\[(]+|[>\])]+$/g, '');
    const m = u.match(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?/i);
    if (!m) return null;
    u = m[0].replace(/[)\]>,.]+$/, '');
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { const p = new URL(u); return /^https?:$/.test(p.protocol) ? p.href : null; } catch (_) { return null; }
}

// candidates from a JSON body: base64 first, then links (image-ish keys first), never the site itself
function collectImages(obj, target) {
    const b64 = [], hi = [], lo = [];
    const pref = /(screenshot|image|img|result|download|file|link|url)/i;
    (function walk(o, key, depth) {
        if (depth > 5 || o == null) return;
        if (typeof o === 'string') {
            if (/^data:image\/[a-z]+;base64,/i.test(o)) b64.push(o.split(',')[1]);
            else if (/base64/i.test(key) && o.length > 200) b64.push(o);
            else if (/^https?:\/\//i.test(o) && o.replace(/\/$/, '') !== String(target).replace(/\/$/, '')) (pref.test(key) ? hi : lo).push(o);
        } else if (Array.isArray(o)) o.forEach((x) => walk(x, key, depth + 1));
        else if (typeof o === 'object') Object.keys(o).forEach((k) => walk(o[k], k, depth + 1));
    })(obj, '', 0);
    return { b64: [...new Set(b64)], links: [...new Set([...hi, ...lo])] };
}

async function httpGet(url, { params, timeout, retries = 1 }) {
    let last;
    for (let i = 0; i <= retries; i++) {
        try {
            const res = await axios.get(url, {
                params, timeout, responseType: 'arraybuffer', validateStatus: () => true,
                maxContentLength: MAX_BYTES, maxBodyLength: MAX_BYTES, maxRedirects: 5,
                headers: { 'User-Agent': UA, Accept: 'image/*, application/json, */*' }
            });
            if (res.status >= 500 && i < retries) { await sleep(1200); continue; }
            return { status: res.status, buf: Buffer.from(res.data || []) };
        } catch (e) {
            last = e;
            if (/maxContentLength|maxBodyLength/i.test(e.message)) throw new Error('Screenshot is too large');
            if (i < retries) await sleep(1200);
        }
    }
    throw new Error(last && last.code === 'ECONNABORTED' ? 'API timed out — try again' : `Network error: ${last && last.message}`);
}

function apiProblem(status, json) {
    const msg = json && (json.message || json.error || json.msg);
    if (status === 401 || status === 403) return 'API key invalid / expired';
    if (status === 429) return 'API rate limit — try again in a minute';
    if (status >= 400) return `API error ${status}${msg ? ': ' + clip(msg, 120) : ''}`;
    if (json && (json.status === false || json.success === false || json.error)) return clip(msg || 'API returned failure', 140);
    return null;
}

async function takeScreenshot(target) {
    const r = await httpGet(API_URL, { params: { url: target, apikey: API_KEY }, timeout: 70000 });
    if (r.status < 400 && imgKind(r.buf)) return r.buf;                  // raw image

    const json = parseJson(r.buf);
    const problem = apiProblem(r.status, json);
    if (problem) throw new Error(problem);
    if (!json) throw new Error('API returned an unexpected response');

    const { b64, links } = collectImages(json, target);
    for (const s of b64) { const buf = Buffer.from(s, 'base64'); if (imgKind(buf)) return buf; }
    for (const link of links.slice(0, 4)) {
        try { const d = await httpGet(link, { timeout: 40000 }); if (d.status === 200 && imgKind(d.buf)) return d.buf; } catch (_) {}
    }
    throw new Error(clip(json.message || 'No screenshot image in API response', 140));
}

// ───────────── command ─────────────
const lastUse = new Map();
const running = new Set();

cmd({
    pattern: 'ss',
    desc: 'Take a high quality screenshot of any website',
    category: 'tools',
    react: '📸',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    const prefix = config.PREFIX || '.';
    let added = false;
    try {
        let raw = args.join(' ').replace(/(^|\s)-[mf](?=\s|$)/g, ' ').trim();      // old -m / -f flags are ignored
        if (!raw && m && m.quoted) raw = m.quoted.text || m.quoted.caption || m.quoted.body || '';
        if (!raw) {
            return reply(
                `📸 ${sc('screenshot tool')}\n\n${sc('usage')}:\n${prefix}ss <url>\n\n${sc('example')}:\n${prefix}ss https://example.com\n${prefix}ss google.com\n\n${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ ✨`
            );
        }
        const target = normalizeUrl(raw);
        if (!target) return reply(`❌ ${sc('invalid url')}. ${sc('example')}: ${prefix}ss https://example.com`);

        if (running.has(sender)) return reply('⏳ Ihala screenshot eka gannawa, tikak inna.');
        const wait = (lastUse.get(sender) || 0) + COOLDOWN_MS - Date.now();
        if (wait > 0) return reply(`⏳ Tikak inna (${Math.ceil(wait / 1000)}s).`);
        lastUse.set(sender, Date.now());
        running.add(sender); added = true;

        const loading = await conn.sendMessage(from, {
            text: `📸 ${sc('capturing screenshot')}...\n\n🔗 ${clip(target, 70)}\n${bar(35)} 35%\n⚡ ${sc('rendering')}...`
        }, { quoted: mek }).catch(() => null);
        const clean = () => loading ? conn.sendMessage(from, { delete: loading.key }).catch(() => {}) : null;

        const started = Date.now();
        try {
            const img = await takeScreenshot(target);
            const kind = imgKind(img);
            const secs = ((Date.now() - started) / 1000).toFixed(2);
            const caption =
                `📸 ${sc('screenshot ready')} ✅\n${bar(100)} 100%\n\n` +
                `🔗 ${sc('url')}: ${clip(target, 80)}\n` +
                `🖼️ ${sc('format')}: ${kind.ext.toUpperCase()}\n` +
                `📦 ${sc('size')}: ${(img.length / 1024).toFixed(0)} KB\n` +
                `⚡ ${sc('speed')}: ${secs}s\n\n✨ ${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ`;

            await clean();
            try {
                await conn.sendMessage(from, { image: img, caption }, { quoted: mek });
            } catch (e1) {
                console.error('[SS] image send failed → document:', e1.message);
                await conn.sendMessage(from, { document: img, mimetype: kind.mime, fileName: `screenshot.${kind.ext}`, caption }, { quoted: mek });
            }
        } catch (err) {
            console.error('[SS]', err.message);
            await clean();
            await reply(`❌ ${sc('screenshot failed')}: ${clip(err.message, 160)}`);
        }
    } catch (error) {
        console.error('[SS] fatal:', error);
        reply(`❌ ${sc('error')}: ${error.message}`).catch(() => {});
    } finally {
        if (added) running.delete(sender);
    }
});
