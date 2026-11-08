// plugins2/SHORTURL.js — 🔗 URL SHORTENER  (.shorturl)
// API : subverse-apis.vercel.app  (/api/short, header: x-api-key)
//
// Usage:
//   .shorturl https://example.com/very/long/link
//   .shorturl <link>        (නැත්නම් link එකක් තියෙන message එකකට reply කරලා .shorturl)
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
const API_KEY = String(process.env.SUBVERSE_API_KEY || config.SUBVERSE_API_KEY || HARDCODED_API_KEY);
const ENDPOINT = `${API_BASE}/api/short`;

// API එකේ query param නම (docs නැති නිසා) — පිළිවෙළට try කරනවා
const PARAM_NAMES = ['url', 'link', 'q'];

const TIMEOUT_MS = 25000;
const COOLDOWN_MS = 3000;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const FOOTER = '> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ*';
const LINE = '━━━━━━━━━━━━━━━━━━━━━━';

// ============================================
// ===== HELPERS =====
// ============================================
const cooldowns = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clip = (s, n) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

function cooldownLeft(userId) {
    const last = cooldowns.get(userId) || 0;
    const left = COOLDOWN_MS - (Date.now() - last);
    return left > 0 ? Math.ceil(left / 1000) : 0;
}
function markCooldown(userId) {
    cooldowns.set(userId, Date.now());
    if (cooldowns.size > 500) {
        const cutoff = Date.now() - COOLDOWN_MS * 4;
        for (const [k, v] of cooldowns) if (v < cutoff) cooldowns.delete(k);
    }
}

// text එකකින් URL එකක් ගන්නවා (www.example.com / example.com/x වගේ ඒවත් https:// දාලා)
function extractUrl(text) {
    if (!text) return null;
    const t = String(text).trim();
    let m = t.match(/https?:\/\/[^\s<>"']+/i);
    if (m) return m[0].replace(/[),.;!?]+$/, '');
    m = t.match(/\b((?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s<>"']*)?)/i);
    if (m && !/\s/.test(m[1])) return 'https://' + m[1].replace(/[),.;!?]+$/, '');
    return null;
}

function isValidHttpUrl(u) {
    try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:'; }
    catch (_) { return false; }
}

// ============================================
// ===== API =====
// ============================================
class ApiError extends Error {
    constructor(message, fatal = false) { super(message); this.fatal = fatal; }
}

const KEY_WEIGHT = [
    [/^short_?url$/i, 100], [/^short(ened)?(_?link)?$/i, 95], [/short/i, 80],
    [/^result$/i, 50], [/^link$/i, 30], [/^url$/i, 20]
];

// response එකේ ඕනම තැනක short link එක හොයනවා
function findShortUrl(data, original) {
    const found = new Map();
    const walk = (node, key = '', depth = 0) => {
        if (depth > 8 || node == null) return;
        if (typeof node === 'string') {
            const s = node.trim();
            if (!/^https?:\/\/\S+$/i.test(s) || s === original) return;
            let w = 0;
            for (const [re, v] of KEY_WEIGHT) if (re.test(key)) w = Math.max(w, v);
            if (s.length < String(original).length) w += 10;
            found.set(s, Math.max(found.get(s) ?? -1, w));
        } else if (Array.isArray(node)) node.forEach((n) => walk(n, key, depth + 1));
        else if (typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, k, depth + 1);
    };
    walk(data);
    const best = [...found.entries()].sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : null;
}

function errorMessage(data) {
    if (!data) return '';
    if (typeof data === 'string') return data.slice(0, 120);
    const m = data.message || data.error || data.msg || data.detail;
    return typeof m === 'string' ? m.slice(0, 120) : '';
}

async function shorten(longUrl) {
    let lastMsg = '';
    for (const param of PARAM_NAMES) {
        let res;
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                res = await axios.get(ENDPOINT, {
                    params: { [param]: longUrl },
                    headers: { 'x-api-key': API_KEY, Accept: 'application/json', 'User-Agent': UA },
                    timeout: TIMEOUT_MS,
                    validateStatus: () => true
                });
                if (res.status >= 500 && attempt === 0) { await sleep(1000); continue; }
                break;
            } catch (e) {
                if (attempt === 1) throw new ApiError(e.code === 'ECONNABORTED' ? 'API එක respond කළේ නෑ (timeout)' : `Network error: ${e.message}`);
                await sleep(1000);
            }
        }

        const { status } = res;
        let data = res.data;
        if (typeof data === 'string') { try { data = JSON.parse(data); } catch (_) { /* plain text */ } }

        if (status === 401 || status === 403) throw new ApiError('API key එක වැරදියි / expire වෙලා', true);
        if (status === 429) throw new ApiError('API rate limit එක ඉවරයි. පොඩ්ඩකින් try කරන්න', true);

        const apiSaidNo = data?.success === false || data?.status === false || data?.status === 'error';
        if (status < 400 && !apiSaidNo) {
            const short = findShortUrl(data, longUrl);
            if (short) return short;
            throw new ApiError('API එකෙන් short link එකක් ආවේ නෑ');
        }
        // API එක නිසි පිළිතුරක් (200) දුන්නා, හැබැයි "බෑ" කියලා → අනිත් param නම් try කරලා වැඩක් නෑ
        if (status < 400) throw new ApiError(errorMessage(data) || 'Short link එක හදන්න බැරි වුණා');
        // 400/404/422 → param නම වැරදි වෙන්න පුළුවන්, ඊළඟ එක try කරනවා
        if (!lastMsg) lastMsg = errorMessage(data) || `API error (${status})`;
    }
    throw new ApiError(lastMsg || 'Short link එක හදන්න බැරි වුණා');
}

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'shorturl',
    alias: ['', ''],
    desc: '🔗 Long link එකක් short කරන්න',
    category: 'tools',
    react: '🔗',
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    const prefix = (config && config.PREFIX) || '.';
    const react = (e) => conn.sendMessage(from, { react: { text: e, key: mek.key } }).catch(() => {});

    try {
        const quotedText = m?.quoted && (m.quoted.text || m.quoted.caption || m.quoted.conversation || m.quoted.body);
        const target = extractUrl(q) || extractUrl(quotedText);

        if (!target || !isValidHttpUrl(target)) {
            return reply(
                `╭━━〔 🔗 *𝗨𝗥𝗟 𝗦𝗛𝗢𝗥𝗧𝗘𝗡𝗘𝗥* 〕━━⬣\n┃\n` +
                `┃ 📌 *Usage*\n` +
                `┃ ${prefix}shorturl <link>\n` +
                `┃ link එකක් තියෙන message එකකට reply කරලත් පුළුවන්\n┃\n` +
                `┃ 💡 ${prefix}shorturl https://example.com/long/link\n┃\n` +
                `╰${LINE}⬣\n\n${FOOTER}`
            );
        }

        const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];
        const left = cooldownLeft(userId);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        markCooldown(userId);

        await react('⏳');
        const t0 = Date.now();
        const short = await shorten(target);
        const secs = ((Date.now() - t0) / 1000).toFixed(1);

        await reply(
            `╭━━〔 🔗 *𝗟𝗜𝗡𝗞 𝗦𝗛𝗢𝗥𝗧𝗘𝗡𝗘𝗗* 〕━━⬣\n┃\n` +
            `┃ 🌐 *Original*\n┃ ${clip(target, 70)}\n┃\n` +
            `┃ ✂️ *Short link*\n┃ ${short}\n┃\n` +
            `┃ ⚡ ${secs}s\n┃\n` +
            `╰${LINE}⬣\n\n${FOOTER}`
        );
        await react('✅');
    } catch (e) {
        console.error('[SHORTURL]', e.message);
        await react('❌');
        reply(`❌ *Short කරන්න බැරි වුණා*\n\n⚠️ ${clip(e.message, 140)}\n\n${FOOTER}`);
    }
});
