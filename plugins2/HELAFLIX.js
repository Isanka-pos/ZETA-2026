// plugins2/HELAFLIX-TV.js  —  📺 HELAFLIX TV SERIES (v1)
// API : api.chamindu.site  (/api/v1/movies/helaflix/tv/{search|info|dl})
//
// Flow:
//   .helatv Wolfblood      → search results
//   .helatv 1              → series info + episode list
//   .helatv 5              → episode 5 (sent as a video document)
//   .helatv 5 link         → episode 5 direct link only
//
// Memory safe: episodes are STREAMED to a temp file (never loaded into RAM) and
// sent from disk, then deleted — safe for the Heroku 460MB heap / R14 limits.
// Extra deps අවශ්‍ය නෑ (axios + node core only).

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pipeline } = require('stream/promises');
const config = require('../config');

// ============================================
// ===== CONFIG =====
// ============================================
const API_BASE = 'https://api.chamindu.site/api/v1/movies/helaflix/tv';
const API_KEY = process.env.CHAMINDU_API_KEY || 'chama_api_3daf60150f2638c85758346a13162706';

const MAX_FILE_BYTES = 1500 * 1024 * 1024;   // above this → link only
const MAX_CONCURRENT = 2;                    // simultaneous downloads (whole bot)
const STALL_MS = 60 * 1000;                  // no data for this long → abort
const PROGRESS_EVERY_MS = 8 * 1000;          // progress message edit interval
const PENDING_TTL_MS = 10 * 60 * 1000;       // selection session lifetime
const PENDING_MAX = 200;                     // max sessions kept in RAM
const SEARCH_COOLDOWN_MS = 4 * 1000;
const DL_COOLDOWN_MS = 15 * 1000;
const MAX_SEARCH_SHOW = 15;
const MAX_EP_SHOW = 60;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

const TMP_DIR = path.join(os.tmpdir(), 'zeta-helatv');
try { fs.mkdirSync(TMP_DIR, { recursive: true }); } catch (_) {}
// remove leftovers from a previous crash / restart
try {
    const now = Date.now();
    for (const f of fs.readdirSync(TMP_DIR)) {
        const fp = path.join(TMP_DIR, f);
        try { if (now - fs.statSync(fp).mtimeMs > 30 * 60 * 1000) fs.unlinkSync(fp); } catch (_) {}
    }
} catch (_) {}

// ============================================
// ===== FONTS =====
// ============================================
const mono = (text) => {
    const U = Array.from('𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉');
    const L = Array.from('𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣');
    const D = Array.from('𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿');
    return Array.from(String(text)).map(ch => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return U[c - 65];
        if (c >= 97 && c <= 122) return L[c - 97];
        if (c >= 48 && c <= 57) return D[c - 48];
        return ch;
    }).join('');
};
const SMALL = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
    n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};
const small = (t) => Array.from(String(t)).map(ch => SMALL[ch.toLowerCase()] || ch).join('');

const LINE = '━━━━━━━━━━━━━━━';
const FOOT = `\n\n⚡ ${small('powered by zeta-md')}`;

// ============================================
// ===== HELPERS =====
// ============================================
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const truncate = (s, n) => {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

function fmtSize(bytes) {
    if (!bytes || bytes < 0) return 'Unknown';
    if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2) + ' GB';
    if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}

function bar(pct) {
    const full = Math.max(0, Math.min(10, Math.round(pct / 10)));
    return '▰'.repeat(full) + '▱'.repeat(10 - full);
}

function safeName(s) {
    return String(s || 'episode')
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80) || 'episode';
}

function isHttpUrl(s) {
    try { const u = new URL(String(s)); return u.protocol === 'http:' || u.protocol === 'https:'; }
    catch (_) { return false; }
}

function isGoogleHost(u) {
    try {
        const h = new URL(u).hostname;
        return /(^|\.)google\.com$/.test(h) || /(^|\.)googleusercontent\.com$/.test(h);
    } catch (_) { return false; }
}

function decodeHtml(s) {
    return String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x3D;/gi, '=').replace(/&#61;/g, '=');
}

// ============================================
// ===== STATE =====
// ============================================
const pending = new Map();           // `${chat}:${user}` -> session
const cooldowns = new Map();         // `${kind}:${user}` -> ts
const busyUsers = new Set();
let activeDownloads = 0;

function setPending(key, state) {
    const old = pending.get(key);
    if (old?.timer) clearTimeout(old.timer);
    if (pending.size >= PENDING_MAX && !pending.has(key)) {
        const first = pending.keys().next().value;
        const f = pending.get(first);
        if (f?.timer) clearTimeout(f.timer);
        pending.delete(first);
    }
    state.timer = setTimeout(() => pending.delete(key), PENDING_TTL_MS);
    if (state.timer.unref) state.timer.unref();
    pending.set(key, state);
}

function coolLeft(kind, user, ms) {
    const left = (cooldowns.get(`${kind}:${user}`) || 0) + ms - Date.now();
    return left > 0 ? Math.ceil(left / 1000) : 0;
}
function coolSet(kind, user) {
    if (cooldowns.size > 400) {
        const now = Date.now();
        for (const [k, t] of cooldowns) if (now - t > 60000) cooldowns.delete(k);
    }
    cooldowns.set(`${kind}:${user}`, Date.now());
}

// ============================================
// ===== API =====
// ============================================
async function api(endpoint, q) {
    let lastErr = null;
    for (let i = 0; i < 2; i++) {
        try {
            const res = await axios.get(`${API_BASE}/${endpoint}`, {
                params: { q, api_key: API_KEY },
                timeout: 45000,
                validateStatus: () => true,
                headers: { 'User-Agent': UA, 'Accept': 'application/json' }
            });
            const d = res.data;
            if (res.status >= 400 || !d || typeof d !== 'object' || d.status === false) {
                const msg = (d && (d.message || d.error)) || `HTTP ${res.status}`;
                const err = new Error('API: ' + truncate(typeof msg === 'string' ? msg : JSON.stringify(msg), 90));
                err.noRetry = res.status >= 400 && res.status < 500;
                throw err;
            }
            return d.data;
        } catch (e) {
            lastErr = e;
            if (e.noRetry) break;
            if (i === 0) await sleep(1200);
        }
    }
    throw lastErr || new Error('API request failed');
}

// ============================================
// ===== DOWNLOAD (stream → temp file) =====
// ============================================
async function readLimited(stream, limit) {
    const chunks = [];
    let n = 0;
    for await (const c of stream) {
        chunks.push(c);
        n += c.length;
        if (n >= limit) { stream.destroy(); break; }
    }
    return Buffer.concat(chunks).toString('utf8');
}

// Google Drive "can't scan for viruses" page → confirm URL
function parseConfirmUrl(html, baseUrl) {
    try {
        const form = html.match(/<form[^>]+action="([^"]+)"[^>]*>([\s\S]*?)<\/form>/i);
        if (form) {
            const u = new URL(decodeHtml(form[1]), baseUrl);
            for (const tag of form[2].match(/<input\b[^>]*>/gi) || []) {
                const name = tag.match(/\bname="([^"]*)"/i);
                const val = tag.match(/\bvalue="([^"]*)"/i);
                if (name) u.searchParams.set(decodeHtml(name[1]), val ? decodeHtml(val[1]) : '');
            }
            return u.toString();
        }
        const href = html.match(/href="(\/uc\?export=download[^"]+)"/i);
        if (href) return new URL(decodeHtml(href[1]), baseUrl).toString();
    } catch (_) {}
    return null;
}

async function openStream(url, depth = 0) {
    let target = url;
    if (depth === 0 && isGoogleHost(target) && !/[?&]confirm=/.test(target)) {
        target += (target.includes('?') ? '&' : '?') + 'confirm=t';
    }
    const res = await axios.get(target, {
        responseType: 'stream',
        timeout: 60000,
        maxRedirects: 5,
        validateStatus: () => true,
        headers: { 'User-Agent': UA, 'Accept': '*/*' }
    });
    if (res.status >= 400) {
        res.data.destroy();
        throw new Error(`File server returned HTTP ${res.status}`);
    }
    const ctype = String(res.headers['content-type'] || '').toLowerCase();
    if (ctype.includes('text/html')) {
        const html = await readLimited(res.data, 300 * 1024);
        if (/quota exceeded|too many users|download quota/i.test(html)) {
            throw new Error('Google Drive download quota exceeded — පස්සේ try කරන්න');
        }
        if (depth < 2) {
            const next = parseConfirmUrl(html, target);
            if (next) return openStream(next, depth + 1);
        }
        throw new Error('Download link blocked / expired (HTML page returned)');
    }
    return res;
}

async function downloadToFile(url, dest, onProgress) {
    const res = await openStream(url, 0);
    const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
    if (total > MAX_FILE_BYTES) {
        res.data.destroy();
        const err = new Error(`File too large (${fmtSize(total)})`);
        err.code = 'TOO_BIG';
        err.size = total;
        throw err;
    }
    let got = 0;
    let lastData = Date.now();
    const watchdog = setInterval(() => {
        if (Date.now() - lastData > STALL_MS) res.data.destroy(new Error('Download stalled'));
    }, 5000);
    res.data.on('data', (c) => {
        got += c.length;
        lastData = Date.now();
        if (got > MAX_FILE_BYTES) res.data.destroy(Object.assign(new Error('File exceeds size limit'), { code: 'TOO_BIG', size: got }));
        if (onProgress) onProgress(got, total);
    });
    try {
        await pipeline(res.data, fs.createWriteStream(dest));
    } finally {
        clearInterval(watchdog);
    }
    if (got < 1024) throw new Error('Downloaded file is empty');
    if (total && got < total) throw new Error('Download incomplete (connection dropped)');
    return got;
}

function rmQuiet(f) { try { if (f) fs.unlinkSync(f); } catch (_) {} }

// ============================================
// ===== TEXT BUILDERS =====
// ============================================
function helpText(prefix) {
    return (
        `📺 *${mono('HELAFLIX TV')}*\n${LINE}\n\n` +
        `*${small('usage')}:*\n` +
        `• ${prefix}helatv <series name>\n` +
        `• ${prefix}helatv <number>   (search result / episode තෝරන්න)\n` +
        `• ${prefix}helatv <ep> link  (direct link විතරක්)\n\n` +
        `*${small('example')}:*\n` +
        `• ${prefix}helatv wolfblood\n` +
        `• ${prefix}helatv 1\n` +
        `• ${prefix}helatv 5\n\n` +
        `*${small('notes')}:*\n` +
        `• Session එක විනාඩි ${PENDING_TTL_MS / 60000}ක් active\n` +
        `• ${fmtSize(MAX_FILE_BYTES)} ට වැඩි files වලට link එක දෙනවා\n` +
        `• Cooldown : ${DL_COOLDOWN_MS / 1000}s (downloads)` +
        FOOT
    );
}

function searchText(query, items, prefix) {
    const shown = items.slice(0, MAX_SEARCH_SHOW);
    let t = `🔎 *${mono('SEARCH RESULTS')}*\n${LINE}\n\n` +
        `${mono('Query')} : ${mono(truncate(query, 40))}\n` +
        `${mono('Found')} : ${mono(String(items.length))}\n\n`;
    shown.forEach((it, i) => {
        const cats = Array.isArray(it.categories) && it.categories.length ? `\n    ┗ ${truncate(it.categories.join(' • '), 40)}` : '';
        t += `*${i + 1}.* ${truncate(it.title || 'Unknown', 60)}${cats}\n`;
    });
    t += `\n👉 *${prefix}helatv <number>* කියලා series එක තෝරන්න` + FOOT;
    return t;
}

function infoText(info, episodes, prefix) {
    let t = `📺 *${mono('SERIES INFO')}*\n${LINE}\n\n` +
        `🎬 *${truncate(info.title || 'Unknown', 70)}*\n\n` +
        (info.year ? `${mono('Year')} : ${mono(String(info.year))}\n` : '') +
        (info.imdb_rating ? `${mono('IMDb')} : ${mono(String(info.imdb_rating))}\n` : '') +
        (info.quality ? `${mono('Quality')} : ${mono(String(info.quality))}\n` : '') +
        (info.language ? `${mono('Language')} : ${truncate(info.language, 30)}\n` : '') +
        `${mono('Episodes')} : ${mono(String(episodes.length))}\n`;
    if (info.description) t += `\n📝 ${truncate(info.description, 280)}\n`;
    if (info.trailer) t += `\n🎞️ ${mono('Trailer')} : ${info.trailer}\n`;

    t += `\n*${small('episodes')}:*\n`;
    episodes.slice(0, MAX_EP_SHOW).forEach((ep, i) => {
        const n = String(ep.episode_number != null ? ep.episode_number : i + 1).padStart(2, '0');
        const meta = [ep.runtime, ep.quality, ep.size].filter(Boolean).join(' • ');
        t += `*${n}* ┃ ${meta}\n`;
    });
    if (episodes.length > MAX_EP_SHOW) t += `… +${episodes.length - MAX_EP_SHOW} more\n`;
    t += `\n👉 *${prefix}helatv <episode number>* → download\n` +
        `👉 *${prefix}helatv <episode number> link* → link විතරක්` + FOOT;
    return t;
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'helatv',
    desc: '📺 Helaflix TV series search & episode download',
    category: 'download',
    react: '📺',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    const prefix = config.PREFIX || '.';
    const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];
    const key = `${from}:${userId}`;
    const words = (args || []).map(String).filter(Boolean);
    const first = words[0] || '';

    const react = (e) => conn.sendMessage(from, { react: { text: e, key: mek.key } }).catch(() => {});
    const edit = async (msg, text) => {
        try { if (msg?.key) await conn.sendMessage(from, { text, edit: msg.key }); } catch (_) {}
    };
    const fail = async (loading, text) => {
        if (loading?.key) {
            try { await conn.sendMessage(from, { text, edit: loading.key }); return; } catch (_) {}
        }
        await reply(text).catch(() => {});
    };

    try {
        if (!words.length || /^(help|h|\?)$/i.test(first)) return reply(helpText(prefix));

        const isNumber = words.length <= 2 && /^\d{1,3}$/.test(first);

        // =====================================================
        // ===== NUMBER → select search result / episode =====
        // =====================================================
        if (isNumber) {
            const state = pending.get(key);
            if (!state) {
                return reply(
                    `⌛ Active session එකක් නෑ (expire වෙලා).\n\n` +
                    `මුලින්ම *${prefix}helatv <series name>* කියලා search කරන්න.`
                );
            }
            const n = parseInt(first, 10);

            // ---------- pick a series ----------
            if (state.type === 'search') {
                if (n < 1 || n > Math.min(state.items.length, MAX_SEARCH_SHOW)) {
                    return reply(`❌ වැරදි number එකක්. 1 - ${Math.min(state.items.length, MAX_SEARCH_SHOW)} අතර දෙන්න.`);
                }
                const left = coolLeft('search', userId, SEARCH_COOLDOWN_MS);
                if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
                coolSet('search', userId);

                const picked = state.items[n - 1];
                await react('⏳');
                const loading = await reply(`📡 *${mono('LOADING SERIES...')}*\n${LINE}\n\n${truncate(picked.title, 60)}`);

                try {
                    const info = await api('info', picked.link);
                    const episodes = Array.isArray(info?.episodes) ? info.episodes.filter(e => e && e.download_page_url) : [];
                    if (!episodes.length) throw new Error('Episodes කිසිවක් හම්බුණේ නෑ');

                    setPending(key, { type: 'episodes', title: info.title || picked.title, info, episodes });
                    const text = infoText(info, episodes, prefix);
                    const thumb = info.thumbnail || picked.thumbnail;

                    let sent = false;
                    if (thumb && isHttpUrl(thumb)) {
                        try {
                            await conn.sendMessage(from, { image: { url: thumb }, caption: text }, { quoted: mek });
                            sent = true;
                        } catch (_) { /* thumbnail failed → plain text below */ }
                    }
                    if (sent) {
                        if (loading?.key) await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    } else {
                        await fail(loading, text);
                    }
                    await react('✅');
                } catch (e) {
                    cooldowns.delete(`search:${userId}`);
                    console.error('[HELATV] info error:', e.message);
                    await fail(loading, `❌ *${mono('FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}` + FOOT);
                    await react('❌');
                }
                return;
            }

            // ---------- pick an episode ----------
            if (state.type === 'episodes') {
                const linkOnly = /^(l|link|url)$/i.test(words[1] || '');
                const ep = state.episodes.find(e => Number(e.episode_number) === n);
                if (!ep) {
                    const nums = state.episodes.map(e => e.episode_number).filter(x => x != null);
                    return reply(`❌ Episode ${n} නෑ. (${nums[0]} - ${nums[nums.length - 1]} අතර දෙන්න)`);
                }

                if (busyUsers.has(userId)) {
                    return reply(`⏳ ඔයාගේ කලින් request එක තාම process වෙනවා. පොඩ්ඩක් ඉන්න.`);
                }
                if (!linkOnly && activeDownloads >= MAX_CONCURRENT) {
                    return reply(`🚦 දැන් downloads ${activeDownloads}ක් run වෙනවා. විනාඩියකින් නැවත try කරන්න.`);
                }
                const kind = linkOnly ? 'search' : 'dl';
                const left = coolLeft(kind, userId, linkOnly ? SEARCH_COOLDOWN_MS : DL_COOLDOWN_MS);
                if (left) return reply(`⏱️ තව *${left}s* ඉන්න, ඊට පස්සේ try කරන්න.`);

                busyUsers.add(userId);
                coolSet(kind, userId);
                let counted = false;
                let tmpPath = null;
                let loading = null;
                let link = null;
                const epLabel = `Episode ${String(ep.episode_number).padStart(2, '0')}`;

                try {
                    await react('⏳');
                    loading = await reply(
                        `📡 *${mono('RESOLVING LINK...')}*\n${LINE}\n\n` +
                        `📺 ${truncate(state.title, 50)}\n🎞️ ${epLabel}`
                    );

                    const dl = await api('dl', ep.download_page_url);
                    link = dl?.download_link;
                    if (!link || !isHttpUrl(link)) throw new Error('Download link එක හම්බුණේ නෑ');
                    const niceTitle = dl.title || `${state.title} ${epLabel}`;

                    // ----- link only -----
                    if (linkOnly) {
                        await fail(loading,
                            `🔗 *${mono('DOWNLOAD LINK')}*\n${LINE}\n\n` +
                            `📺 ${truncate(niceTitle, 60)}\n` +
                            `${mono('Quality')} : ${mono(dl.quality || ep.quality || '-')}\n` +
                            `${mono('Size')} : ${mono(dl.size || ep.size || '-')}\n\n` +
                            `${link}` + FOOT
                        );
                        await react('✅');
                        return;
                    }

                    // ----- full download -----
                    activeDownloads++;
                    counted = true;
                    tmpPath = path.join(TMP_DIR, `helatv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp4`);

                    let lastEdit = 0;
                    const head = `📺 ${truncate(niceTitle, 50)}`;
                    await edit(loading, `📥 *${mono('DOWNLOADING...')}*\n${LINE}\n\n${head}\n${bar(0)} 0%`);

                    const bytes = await downloadToFile(link, tmpPath, (got, total) => {
                        const now = Date.now();
                        if (now - lastEdit < PROGRESS_EVERY_MS) return;
                        lastEdit = now;
                        const pct = total ? Math.floor((got / total) * 100) : 0;
                        edit(loading,
                            `📥 *${mono('DOWNLOADING...')}*\n${LINE}\n\n${head}\n` +
                            `${total ? bar(pct) + ' ' + pct + '%' : fmtSize(got)}\n` +
                            `${fmtSize(got)}${total ? ' / ' + fmtSize(total) : ''}`
                        );
                    });

                    await edit(loading, `📤 *${mono('UPLOADING TO WHATSAPP...')}*\n${LINE}\n\n${head}\n${mono(fmtSize(bytes))}`);

                    const fileName = safeName(niceTitle) + '.mp4';
                    await conn.sendMessage(from, {
                        document: { url: tmpPath },
                        mimetype: 'video/mp4',
                        fileName,
                        caption:
                            `✅ *${mono('EPISODE READY')}*\n${LINE}\n\n` +
                            `📺 ${truncate(niceTitle, 60)}\n` +
                            `${mono('Quality')} : ${mono(dl.quality || ep.quality || '-')}\n` +
                            `${mono('Size')} : ${mono(fmtSize(bytes))}\n` +
                            `${mono('Runtime')} : ${mono(ep.runtime || '-')}` + FOOT
                    }, { quoted: mek });

                    if (loading?.key) await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    await react('✅');
                } catch (e) {
                    console.error('[HELATV] episode error:', e.message);
                    cooldowns.delete(`${kind}:${userId}`);
                    let text =
                        `❌ *${mono(e.code === 'TOO_BIG' ? 'FILE TOO LARGE' : 'DOWNLOAD FAILED')}*\n${LINE}\n\n` +
                        `${mono(truncate(e.message, 140))}`;
                    if (link && isHttpUrl(link)) {
                        text += `\n\n🔗 *${small('direct link')}:*\n${link}\n\nBrowser එකෙන් download කරගන්න පුළුවන්.`;
                    }
                    await fail(loading, text + FOOT);
                    await react('❌');
                } finally {
                    rmQuiet(tmpPath);
                    if (counted) activeDownloads = Math.max(0, activeDownloads - 1);
                    busyUsers.delete(userId);
                    if (typeof global.gc === 'function') { try { global.gc(); } catch (_) {} }
                }
                return;
            }
            return;
        }

        // =====================================================
        // ===== TEXT → search =====
        // =====================================================
        const query = words.join(' ').trim();
        if (query.length < 2) return reply(`❌ Series නම අකුරු 2කට වඩා දෙන්න.`);

        const left = coolLeft('search', userId, SEARCH_COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        coolSet('search', userId);

        await react('🔎');
        const loading = await reply(`🔎 *${mono('SEARCHING...')}*\n${LINE}\n\n${mono(truncate(query, 40))}`);

        try {
            const data = await api('search', query);
            const items = (Array.isArray(data) ? data : []).filter(x => x && x.link);
            if (!items.length) {
                await fail(loading, `📭 *${mono('NO RESULTS')}*\n${LINE}\n\n"${truncate(query, 40)}" සඳහා කිසිවක් හම්බුණේ නෑ.\n\nවෙන keywords වලින් try කරන්න.` + FOOT);
                await react('❌');
                return;
            }
            setPending(key, { type: 'search', items, query });
            await fail(loading, searchText(query, items, prefix));
            await react('✅');
        } catch (e) {
            cooldowns.delete(`search:${userId}`);
            console.error('[HELATV] search error:', e.message);
            await fail(loading, `❌ *${mono('SEARCH FAILED')}*\n${LINE}\n\n${mono(truncate(e.message, 120))}\n\nපස්සේ නැවත try කරන්න.` + FOOT);
            await react('❌');
        }
    } catch (error) {
        console.error('❌ HELAFLIX-TV Error:', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

// exported for tests only
module.exports = { parseConfirmUrl, safeName, bar, fmtSize, downloadToFile, openStream };
