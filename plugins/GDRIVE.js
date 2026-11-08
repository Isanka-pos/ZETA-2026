// plugins2/GDRIVE.js — 📁 GOOGLE DRIVE DOWNLOADER  (.gdrive)
// API : subverse-apis.vercel.app  (/api/gdrive, header: x-api-key)
//
// Usage:
//   .gdrive https://drive.google.com/file/d/<id>/view     → file එක download වෙලා document එකක් විදිහට එනවා
//   .gdrive <link> -l                                     → file info + direct link එක විතරක් (download නැතුව)
//   link එකක් තියෙන message එකකට reply කරලත් පුළුවන්
//
// Key priority:  ENV SUBVERSE_API_KEY → config.js (SUBVERSE_API_KEY) → HARDCODED_API_KEY

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
let config = {};
try { config = require('../config') || {}; } catch (_) { /* optional */ }

// ============================================
// ===== SETTINGS =====
// ============================================
const HARDCODED_API_KEY = 'lsk_FPH2cd3FQW6YqKH6J0W3PnQD';
const API_BASE = String(process.env.SUBVERSE_API_BASE || config.SUBVERSE_API_BASE || 'https://subverse-apis.vercel.app').replace(/\/+$/, '');
const API_KEY = String(process.env.SUBVERSE_API_KEY || config.SUBVERSE_API_KEY || HARDCODED_API_KEY);
const ENDPOINT = `${API_BASE}/api/gdrive`;

// API එකේ query param නම (docs නැති නිසා) — පිළිවෙළට try කරනවා
const PARAM_NAMES = ['url', 'link', 'q'];

const MAX_BYTES = 1.9 * 1024 * 1024 * 1024;   // WhatsApp ~2GB limit
const MAX_CONCURRENT = 2;
const DL_ATTEMPTS = 2;
const API_TIMEOUT_MS = 25000;
const IDLE_MS = 75 * 1000;
const PROGRESS_EVERY_MS = 7 * 1000;
const COOLDOWN_MS = 8 * 1000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const FOOTER = '> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ*';
const LINE = '━━━━━━━━━━━━━━━━━━━━━━';
const TMP_PREFIX = 'gdrive_';

// ============================================
// ===== STATE / HELPERS =====
// ============================================
const busyChats = new Set();
const cooldowns = new Map();
let activeDownloads = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const mb = (b) => (b / 1024 / 1024).toFixed(1);
const bar = (p) => '▰'.repeat(Math.round(p / 10)) + '▱'.repeat(10 - Math.round(p / 10));
const fmtSize = (b) => {
    if (!b || !isFinite(b)) return 'N/A';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0; let n = Number(b);
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${u[i]}`;
};
function parseSize(v) {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return v;
    const s = String(v).replace(/,/g, '').trim();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    const m = s.match(/([\d.]+)\s*(TB|GB|MB|KB|B)/i);
    if (!m) return 0;
    return parseFloat(m[1]) * { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 }[m[2].toUpperCase()];
}
const safeFileName = (s) => String(s || 'file').replace(/[\\/:*?"<>|\r\n]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file';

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

// crash වුණාම ඉතුරු වෙන tmp files clean කරනවා
try {
    const now = Date.now();
    for (const f of fs.readdirSync(os.tmpdir())) {
        if (!f.startsWith(TMP_PREFIX)) continue;
        const p = path.join(os.tmpdir(), f);
        try { if (now - fs.statSync(p).mtimeMs > 60 * 60 * 1000) fs.unlinkSync(p); } catch (_) {}
    }
} catch (_) {}

// ============================================
// ===== LINK PARSING =====
// ============================================
function extractUrl(text) {
    if (!text) return null;
    const m = String(text).match(/https?:\/\/[^\s<>"']+/i);
    return m ? m[0].replace(/[),.;!?]+$/, '') : null;
}
function getDriveId(u) {
    if (!/(drive|docs)\.google\.com/i.test(u)) return null;
    const m = u.match(/\/(?:file|document|presentation|spreadsheets)\/d\/([\w-]{10,})/i)
        || u.match(/[?&]id=([\w-]{10,})/i)
        || u.match(/\/d\/([\w-]{10,})/i);
    return m ? m[1] : null;
}
const isFolder = (u) => /drive\.google\.com\/(?:drive\/)?(?:u\/\d+\/)?folders\//i.test(u);

// ============================================
// ===== API =====
// ============================================
class ApiError extends Error {
    constructor(message, fatal = false) { super(message); this.fatal = fatal; }
}
const errorMessage = (d) => {
    if (!d) return '';
    if (typeof d === 'string') return d.slice(0, 120);
    const m = d.message || d.error || d.msg || d.detail;
    return typeof m === 'string' ? m.slice(0, 120) : '';
};

async function callApi(driveUrl) {
    let lastMsg = '';
    for (const param of PARAM_NAMES) {
        let res;
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                res = await axios.get(ENDPOINT, {
                    params: { [param]: driveUrl },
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

        if (res.status === 401 || res.status === 403) throw new ApiError('API key එක වැරදියි / expire වෙලා', true);
        if (res.status === 429) throw new ApiError('API rate limit එක ඉවරයි. පොඩ්ඩකින් try කරන්න', true);

        const apiSaidNo = data?.success === false || data?.status === false || data?.status === 'error';
        if (res.status < 400 && !apiSaidNo && data && typeof data === 'object') return data;
        // API එක නිසි පිළිතුරක් (200) දුන්නා, හැබැයි "බෑ" කියලා → අනිත් param නම් try කරලා වැඩක් නෑ
        if (res.status < 400) throw new ApiError(errorMessage(data) || 'File info ගන්න බැරි වුණා');
        // 400/404/422 → param නම වැරදි වෙන්න පුළුවන්, ඊළඟ එක try කරනවා
        if (!lastMsg) lastMsg = errorMessage(data) || `API error (${res.status})`;
    }
    throw new ApiError(lastMsg || 'API එකෙන් response එකක් ආවේ නෑ');
}

// response shape එක මොකක් වුණත් (flat / data:{} / data:[]) file info + download link candidates ගන්නවා
const NAME_KEYS = /^(file_?name|name|title|filename)$/i;
const SIZE_KEYS = /^(size|file_?size|filesize|bytes|length)$/i;
const MIME_KEYS = /^(mime_?type|mime|content_?type|file_?type|type|extension|ext)$/i;
const THUMB_KEYS = /^(thumb(nail)?|image|icon|poster|preview)$/i;
const LINK_WEIGHT = [
    [/direct/i, 70], [/download/i, 60], [/^dl/i, 40], [/^url$/i, 20], [/link/i, 20], [/src|source/i, 10]
];

function parseApiData(data, driveUrl) {
    const meta = { name: null, size: 0, mime: null, thumb: null };
    const links = new Map();

    const addLink = (u, key) => {
        u = String(u).replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
        if (!/^https?:\/\/\S+$/i.test(u) || u === driveUrl) return;
        if (/\.(jpe?g|png|gif|webp|svg|ico)(\?|$)/i.test(u) || THUMB_KEYS.test(key)) return;
        let w = 0;
        for (const [re, v] of LINK_WEIGHT) if (re.test(key)) w = Math.max(w, v);
        if (/googleusercontent\.com|drive\.usercontent\.google\.com|uc\?.*export=download/i.test(u)) w += 40;
        if (/drive\.google\.com\/file\/d\/.*\/(view|preview)/i.test(u)) w -= 60;   // view page, file නෙවෙයි
        links.set(u, Math.max(links.get(u) ?? -1e9, w));
    };

    const walk = (node, key = '', depth = 0) => {
        if (depth > 8 || node == null) return;
        if (Array.isArray(node)) { node.forEach((n) => walk(n, key, depth + 1)); return; }
        if (typeof node === 'object') { for (const [k, v] of Object.entries(node)) walk(v, k, depth + 1); return; }
        if (typeof node === 'string' || typeof node === 'number') {
            if (!meta.name && NAME_KEYS.test(key) && typeof node === 'string' && !/^https?:/i.test(node)) meta.name = node.trim();
            else if (!meta.size && SIZE_KEYS.test(key)) meta.size = parseSize(node);
            else if (!meta.mime && MIME_KEYS.test(key) && typeof node === 'string' && /\//.test(node)) meta.mime = node.trim();
            else if (!meta.thumb && THUMB_KEYS.test(key) && /^https?:/i.test(String(node))) meta.thumb = String(node);
            if (typeof node === 'string' && /^https?:\/\//i.test(node)) addLink(node, key);
        }
    };
    walk(data);

    const ranked = [...links.entries()].filter(([, w]) => w > -40).sort((a, b) => b[1] - a[1]).map(([u]) => u);
    return { meta, links: ranked };
}

// ============================================
// ===== DOWNLOAD =====
// ============================================
const MIME_BY_EXT = {
    mp4: 'video/mp4', mkv: 'video/x-matroska', webm: 'video/webm', avi: 'video/x-msvideo', mov: 'video/quicktime',
    mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg',
    pdf: 'application/pdf', zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
    apk: 'application/vnd.android.package-archive', txt: 'text/plain',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};

async function openStream(url) {
    const resp = await axios.get(url, {
        responseType: 'stream',
        timeout: 45000,
        maxRedirects: 8,
        headers: { 'User-Agent': UA, Accept: '*/*' },
        validateStatus: (s) => s >= 200 && s < 400
    });
    const ct = String(resp.headers['content-type'] || '');
    if (/text\/html/i.test(ct)) { resp.data.destroy(); throw new Error('HTML page එකක් ආවා (file එක නෙවෙයි)'); }
    return resp;
}

// candidate links ටික පිළිවෙළට try කරලා, file stream එකක් දෙන පළමු එක ගන්නවා
async function openFirstWorking(candidates) {
    let lastErr = 'Direct download link එක හම්බුණේ නැහැ';
    for (const url of candidates) {
        try { return { resp: await openStream(url), url }; }
        catch (e) { lastErr = e.message; }
    }
    throw new Error(lastErr);
}

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'gdrive',
    alias: ['gdl', 'gdown'],
    desc: '📁 Google Drive file එකක් download කරන්න',
    category: 'download',
    react: '📁',
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const prefix = (config && config.PREFIX) || '.';
    const react = (e) => conn.sendMessage(from, { react: { text: e, key: mek.key } }).catch(() => {});

    const quotedText = m?.quoted && (m.quoted.text || m.quoted.caption || m.quoted.conversation || m.quoted.body);
    const link = extractUrl(q) || extractUrl(quotedText);
    const linkOnly = /(^|\s)(-l|--link|link)(\s|$)/i.test(String(q || '').replace(link || '', ''));

    if (!link) {
        return reply(
            `╭━━〔 📁 *𝗚𝗢𝗢𝗚𝗟𝗘 𝗗𝗥𝗜𝗩𝗘* 〕━━⬣\n┃\n` +
            `┃ 📌 *Usage*\n` +
            `┃ ${prefix}gdrive <drive link>\n` +
            `┃ ${prefix}gdrive <drive link> -l   (link එක විතරක්)\n┃\n` +
            `┃ 💡 ${prefix}gdrive https://drive.google.com/file/d/xxxx/view\n┃\n` +
            `╰${LINE}⬣\n\n${FOOTER}`
        );
    }
    if (isFolder(link)) return reply('❌ Folder links support නෑ. Single file link එකක් දෙන්න.');
    if (!/(drive|docs)\.google\.com/i.test(link)) return reply('❌ මේක Google Drive link එකක් නෙවෙයි.');

    const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];
    const left = cooldownLeft(userId);
    if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);

    if (busyChats.has(from)) return reply('⏳ මේ chat එකේ තව download එකක් run වෙනවා. ඉවර වුණාම try කරන්න.');
    if (!linkOnly && activeDownloads >= MAX_CONCURRENT) return reply('⏳ Bot එකේ downloads busy. විනාඩියකින් ආයෙ try කරන්න.');
    markCooldown(userId);

    busyChats.add(from);
    const counted = !linkOnly;
    if (counted) activeDownloads++;

    let tmpFile = null;
    let progress = null;
    const edit = async (text) => {
        if (!progress?.key) { progress = await conn.sendMessage(from, { text }, { quoted: mek }).catch(() => null); return; }
        await conn.sendMessage(from, { text, edit: progress.key }).catch(() => {});
    };

    try {
        await react('⏳');
        await edit(`╭━━〔 📁 *𝗚𝗢𝗢𝗚𝗟𝗘 𝗗𝗥𝗜𝗩𝗘* 〕━━⬣\n\n🔎 File info ගන්නවා...\n\n${FOOTER}`);

        // ---- 1) API → file info + links
        const data = await callApi(link);
        const { meta, links } = parseApiData(data, link);

        // API link නැති වුණොත් / fail වුණොත් fallback: Drive ගේ own direct link එක
        const id = getDriveId(link);
        const candidates = [...links];
        if (id) {
            candidates.push(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`);
            candidates.push(`https://drive.google.com/uc?export=download&id=${id}&confirm=t`);
        }

        const name = safeFileName(meta.name || (id ? `gdrive_${id}` : 'gdrive_file'));
        const sizeBytes = meta.size || 0;
        const info =
            `📄 *${clip(name, 60)}*\n` +
            `💾 ${sizeBytes ? fmtSize(sizeBytes) : 'N/A'}` +
            `${meta.mime ? `  •  🧩 ${clip(meta.mime, 40)}` : ''}`;

        // ---- link only mode
        if (linkOnly) {
            await edit(
                `╭━━〔 📁 *𝗙𝗜𝗟𝗘 𝗜𝗡𝗙𝗢* 〕━━⬣\n\n${info}\n\n` +
                `🔗 *Direct link*\n${candidates[0] || link}\n\n${FOOTER}`
            );
            return await react('✅');
        }

        if (sizeBytes > MAX_BYTES) {
            await edit(
                `⚠️ *File එක WhatsApp limit (2GB) එකට වඩා ලොකුයි*\n\n${info}\n\n` +
                `🔗 *Link*\n${candidates[0] || link}\n\n${FOOTER}`
            );
            return await react('⚠️');
        }
        if (!candidates.length) throw new Error('Download link එකක් හම්බුණේ නැහැ');

        // ---- 2) download (retry)
        let done = false, lastErr = '', finalMime = meta.mime, finalName = name;

        for (let attempt = 1; attempt <= DL_ATTEMPTS && !done; attempt++) {
            let resp = null;
            try {
                const opened = await openFirstWorking(candidates);
                resp = opened.resp;

                const total = parseInt(resp.headers['content-length'] || '0', 10) || sizeBytes;
                if (total > MAX_BYTES) { resp.data.destroy(); const e = new Error('File size WhatsApp limit එකට වඩා වැඩියි'); e.fatal = true; throw e; }

                // filename: API → content-disposition
                const cd = String(resp.headers['content-disposition'] || '');
                const cdName = (cd.match(/filename\*=(?:UTF-8'')?([^;]+)/i) || [])[1] || (cd.match(/filename="?([^";]+)"?/i) || [])[1];
                if (!meta.name && cdName) { try { finalName = safeFileName(decodeURIComponent(cdName)); } catch (_) { finalName = safeFileName(cdName); } }
                if (!finalMime) finalMime = String(resp.headers['content-type'] || '').split(';')[0] || null;

                const ext = ((finalName.match(/\.([a-z0-9]{2,5})$/i) || [])[1] || 'bin').toLowerCase();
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
                            edit(
                                `╭━━〔 ⏳ *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${info}\n\n` +
                                `${total ? `${bar(pct)} ${pct}%` : '📡 Downloading...'}\n` +
                                `📦 ${mb(loaded)} MB${total ? ` / ${mb(total)} MB` : ''}` +
                                `${attempt > 1 ? `\n🔁 Attempt ${attempt}/${DL_ATTEMPTS}` : ''}\n\n${FOOTER}`
                            );
                        }
                    });
                    resp.data.on('error', (e) => { clearTimeout(idle); out.destroy(); reject(e); });
                    resp.data.on('aborted', () => { clearTimeout(idle); out.destroy(); reject(new Error('Connection aborted')); });
                    out.on('error', (e) => { clearTimeout(idle); reject(e); });
                    out.on('finish', () => { clearTimeout(idle); resolve(); });
                    resp.data.pipe(out);
                });

                const got = fs.statSync(tmpFile).size;
                if (got === 0) throw new Error('Download වුණ file එක හිස්');
                if (total && got < total) throw new Error(`Incomplete download (${mb(got)}/${mb(total)} MB)`);
                done = true;
            } catch (e) {
                lastErr = e.message;
                try { resp?.data?.destroy(); } catch (_) {}
                if (tmpFile) { try { fs.unlinkSync(tmpFile); } catch (_) {} tmpFile = null; }
                console.error(`[GDRIVE] attempt ${attempt}/${DL_ATTEMPTS} failed:`, e.message);
                if (e.fatal) break;
                if (attempt < DL_ATTEMPTS) {
                    await edit(`╭━━〔 🔁 *𝗥𝗘𝗧𝗥𝗬𝗜𝗡𝗚* 〕━━⬣\n\n${info}\n\n⚠️ ${clip(e.message, 80)}\n🔁 Attempt ${attempt + 1}/${DL_ATTEMPTS}...\n\n${FOOTER}`);
                    await sleep(2500);
                }
            }
        }

        if (!done) {
            await edit(
                `❌ *Download failed*\n\n${info}\n\n⚠️ ${clip(lastErr || 'Unknown error', 120)}\n\n` +
                `💡 File එක "Anyone with the link" public ද බලන්න.\n🔗 ${link}\n\n${FOOTER}`
            );
            return await react('❌');
        }

        // ---- 3) upload
        await edit(`╭━━〔 📤 *𝗨𝗣𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${info}\n\n${bar(100)} 100%\n📤 WhatsApp එකට upload වෙනවා...\n\n${FOOTER}`);

        const ext = ((finalName.match(/\.([a-z0-9]{2,5})$/i) || [])[1] || '').toLowerCase();
        const mimetype = MIME_BY_EXT[ext] || (finalMime && finalMime !== 'application/octet-stream' ? finalMime : 'application/octet-stream');

        await conn.sendMessage(from, {
            document: { url: tmpFile },
            mimetype,
            fileName: finalName,
            caption: `╭━━〔 ✅ *𝗗𝗢𝗡𝗘* 〕━━⬣\n\n${info}\n\n${FOOTER}`
        }, { quoted: mek });

        await edit(`✅ *Upload complete!*\n\n${info}`);
        await react('✅');
    } catch (e) {
        console.error('[GDRIVE]', e.message);
        await react('❌');
        await edit(`❌ *Failed*\n\n⚠️ ${clip(e.message, 140)}\n\n${FOOTER}`);
    } finally {
        busyChats.delete(from);
        if (counted) activeDownloads = Math.max(0, activeDownloads - 1);
        if (tmpFile) fs.unlink(tmpFile, () => {});
    }
});
