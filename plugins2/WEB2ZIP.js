// plugins2/WEB2ZIP.js — Website → ZIP  (API: supunofc.site /api/convert/web2zip/dl)
// ─────────────────────────────────────────────────────────────────────────────
//  .web2zip <url>     (owner only)  — also works by replying to a message that has a link
//
//  API returns either the raw ZIP or JSON with a download link — both handled.
//  Key: env SUPUN_API_KEY / config.SUPUN_API_KEY, else the built-in one below.
//
//  Fixed vs old version:
//   • moved to the new API (old sasa-dev-api key/endpoint removed)
//   • API key was printed in logs → no longer logged
//   • "https://" missing links failed → auto-added
//   • downloaded file is verified to be a real ZIP (PK header) — JSON/HTML errors are not sent as .zip
//   • no temp file (it was read back into RAM twice) → sent straight from memory, 50MB cap
//   • retry on network / 5xx, readable error messages, per-user cooldown
// ─────────────────────────────────────────────────────────────────────────────
const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

const API_URL = 'https://supunofc.site/api/convert/web2zip/dl';
const API_KEY = process.env.SUPUN_API_KEY || config.SUPUN_API_KEY || 'supun_fa8f9f6d251aa68d23bd659d3397eded';
const MAX_BYTES = 50 * 1024 * 1024;       // keeps the 512MB dyno safe
const COOLDOWN_MS = 8000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// ───────────── fonts ─────────────
const MAPS = (() => {
    const mk = (up, lo, digits) => {
        const m = {};
        [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].forEach((c, i) => { m[c] = [...up][i]; });
        [...'abcdefghijklmnopqrstuvwxyz'].forEach((c, i) => { m[c] = [...lo][i]; });
        if (digits) [...'0123456789'].forEach((c, i) => { m[c] = [...digits][i]; });
        return m;
    };
    return {
        bold: mk('𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙', '𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳', '𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗'),
        italic: mk('𝑨𝑩𝑪𝑫𝑬𝑭𝑮𝑯𝑰𝑱𝑲𝑳𝑴𝑵𝑶𝑷𝑸𝑹𝑺𝑻𝑼𝑽𝑾𝑿𝒀𝒁', '𝒂𝒃𝒄𝒅𝒆𝒇𝒈𝒉𝒊𝒋𝒌𝒍𝒎𝒏𝒐𝒑𝒒𝒓𝒔𝒕𝒖𝒗𝒘𝒙𝒚𝒛')
    };
})();
const conv = (map) => (t) => String(t).split('').map((c) => map[c] || c).join('');
const bold = conv(MAPS.bold);
const italic = conv(MAPS.italic);
const mono = (t) => '`' + t + '`';

// ───────────── helpers ─────────────
const clip = (s, n = 60) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isZip = (b) => Buffer.isBuffer(b) && b.length > 22 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07);
const human = (n) => { if (!n) return '0 B'; const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; } return `${n.toFixed(2)} ${u[i]}`; };

function normalizeUrl(input) {
    let u = String(input || '').trim().replace(/^[<\[(]+|[>\])]+$/g, '');
    const m = u.match(/(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?/i);
    if (!m) return null;
    u = m[0].replace(/[)\]>,.]+$/, '');
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try { const p = new URL(u); return /^https?:$/.test(p.protocol) ? p.href : null; } catch (_) { return null; }
}
function safeHost(url) { try { return new URL(url).hostname.replace(/[^a-z0-9.-]/gi, '_'); } catch (_) { return 'site'; } }
const parseJson = (buf) => { try { return JSON.parse(buf.toString('utf8')); } catch (_) { return null; } };

// find http(s) links in a JSON body (preferred keys first), skipping the site we asked about
function collectLinks(obj, skip) {
    const pref = /(download|zip|file|link|result|url)/i;
    const hi = [], lo = [];
    (function walk(o, key, depth) {
        if (depth > 5 || o == null) return;
        if (typeof o === 'string') {
            if (/^https?:\/\//i.test(o) && o !== skip) (pref.test(key) ? hi : lo).push(o);
        } else if (Array.isArray(o)) o.forEach((x) => walk(x, key, depth + 1));
        else if (typeof o === 'object') Object.keys(o).forEach((k) => walk(o[k], k, depth + 1));
    })(obj, '', 0);
    return [...new Set([...hi, ...lo])];
}

async function httpGet(url, { params, timeout, retries = 1 }) {
    let last;
    for (let i = 0; i <= retries; i++) {
        try {
            const res = await axios.get(url, {
                params, timeout, responseType: 'arraybuffer', validateStatus: () => true,
                maxContentLength: MAX_BYTES + 1024 * 1024, maxBodyLength: MAX_BYTES + 1024 * 1024, maxRedirects: 5,
                headers: { 'User-Agent': UA, Accept: 'application/zip, application/json, */*' }
            });
            if (res.status >= 500 && i < retries) { await sleep(1500); continue; }
            return { status: res.status, buf: Buffer.from(res.data || []), ct: String(res.headers['content-type'] || '').toLowerCase() };
        } catch (e) {
            last = e;
            if (/maxContentLength|maxBodyLength/i.test(e.message)) throw new Error(`File is too big (limit ${human(MAX_BYTES)})`);
            if (i < retries) await sleep(1500);
        }
    }
    throw new Error(last && last.code === 'ECONNABORTED' ? 'API timed out — the site may be too large' : `Network error: ${last && last.message}`);
}

function apiProblem(status, json) {
    const msg = json && (json.message || json.error || json.msg);
    if (status === 401 || status === 403) return 'API key invalid / expired';
    if (status === 429) return 'API rate limit — try again in a minute';
    if (status >= 400) return `API error ${status}${msg ? ': ' + clip(msg, 120) : ''}`;
    if (json && (json.status === false || json.success === false || json.error)) return clip(msg || 'API returned failure', 140);
    return null;
}

async function makeZip(targetUrl) {
    const r = await httpGet(API_URL, { params: { url: targetUrl, apikey: API_KEY }, timeout: 150000 });
    if (isZip(r.buf)) return r.buf;                                   // raw ZIP

    const json = parseJson(r.buf);
    const problem = apiProblem(r.status, json);
    if (problem) throw new Error(problem);
    if (!json) throw new Error('API returned an unexpected response');

    const links = collectLinks(json, targetUrl);
    if (!links.length) throw new Error(clip(json.message || 'No download link in API response', 140));
    let lastErr;
    for (const link of links.slice(0, 4)) {
        try {
            const d = await httpGet(link, { timeout: 180000 });
            if (d.status === 200 && isZip(d.buf)) return d.buf;
            lastErr = new Error(d.status !== 200 ? `ZIP download HTTP ${d.status}` : 'Downloaded file is not a valid ZIP');
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Could not download the ZIP');
}

// ───────────── command ─────────────
const lastUse = new Map();
const running = new Set();

cmd({
    pattern: 'web2zip',
    desc: 'Download a website as a ZIP file (Owner only)',
    category: 'owner',
    react: '🗜️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isOwner }) => {
    const prefix = config.PREFIX || '.';
    let added = false;
    try {
        if (!isOwner) {
            return reply(`🔒 *${bold('OWNER ONLY COMMAND')}*\n\n❌ ඔබට මෙම command එක භාවිතා කිරීමට අවසර නැත.\n\n${italic('Powered by ZETA MD')}`);
        }

        let input = args.join(' ').trim();
        if (!input && m && m.quoted) input = m.quoted.text || m.quoted.caption || m.quoted.body || '';
        if (!input) {
            return reply(`🗜️ *${bold('WEBSITE TO ZIP')}* 🔒\n\n${bold('Usage:')}\n${mono(`${prefix}web2zip <website_url>`)}\n\n${bold('Example:')}\n${mono(`${prefix}web2zip https://example.com`)}\n\n• Website source files fetch karanawa\n• .zip ekak widihata ethanatama yawanawa\n• Link ekak reply karath hari\n\n⚡ ${italic('Powered by ZETA MD')}`);
        }
        const target = normalizeUrl(input);
        if (!target) return reply(`❌ *${bold('Valid website URL එකක් දෙන්න')}*\n${mono(`${prefix}web2zip https://example.com`)}`);

        if (running.has(sender)) return reply('⏳ Ihala zip eka hadenawa, tikak inna.');
        const wait = (lastUse.get(sender) || 0) + COOLDOWN_MS - Date.now();
        if (wait > 0) return reply(`⏳ Tikak inna (${Math.ceil(wait / 1000)}s).`);
        lastUse.set(sender, Date.now());
        running.add(sender); added = true;

        const loading = await conn.sendMessage(from, {
            text: `🗜️ *${bold('PACKING WEBSITE')}*\n\n🌐 ${bold('URL')}: ${italic(clip(target, 50))}\n\n⏳ ${italic('Fetching and zipping... this may take a while.')}`
        }, { quoted: mek }).catch(() => null);

        const started = Date.now();
        try {
            const zip = await makeZip(target);
            if (zip.length > MAX_BYTES) throw new Error(`ZIP is too big (${human(zip.length)}, limit ${human(MAX_BYTES)})`);

            const name = `${safeHost(target)}-${Date.now()}.zip`;
            const secs = ((Date.now() - started) / 1000).toFixed(1);
            if (loading) await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await conn.sendMessage(from, {
                document: zip, mimetype: 'application/zip', fileName: name,
                caption: `✅ *${bold('WEBSITE ZIPPED')}*\n\n🌐 ${bold('URL')}: ${italic(clip(target, 50))}\n📦 ${bold('File')}: ${italic(name)}\n💾 ${bold('Size')}: ${human(zip.length)}\n⏱️ ${bold('Time')}: ${secs}s\n\n⚡ ${italic('Powered by ZETA MD')}`
            }, { quoted: mek });
            conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});
        } catch (err) {
            console.error('[WEB2ZIP]', err.message);
            const text = `❌ *${bold('Failed to zip website')}*\n\n${mono(clip(err.message, 200))}\n\n💡 ${italic('Site eka public nam / loku nathnam aye try karanna')}\n\n⚡ ${italic('Powered by ZETA MD')}`;
            if (loading) { try { await conn.sendMessage(from, { text, edit: loading.key }); } catch (_) { await reply(text); } }
            else await reply(text);
            conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        }
    } catch (error) {
        console.error('[WEB2ZIP] fatal:', error);
        reply(`❌ ${error.message}`).catch(() => {});
    } finally {
        if (added) running.delete(sender);
    }
});
