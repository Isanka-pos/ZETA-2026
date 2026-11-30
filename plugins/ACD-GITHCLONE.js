// plugins/GITHUB.js — 🐙 GitHub Repo ZIP Downloader (isanka-api.vercel.app)
// Usage:  .github https://github.com/user/repo
//         .github user/repo main        (branch / tag / commit is optional)
//         .github branches user/repo     (list branches and tags)
const { cmd } = require('../command');

// ============================================
// ===== CONFIG =====
// ============================================
const API = (process.env.ISANKA_API || 'https://isanka-api.vercel.app').replace(/\/+$/, '');
const API_KEY = process.env.ISANKA_API_KEY || 'af';     // only if you set API_KEY on the API server
const TIMEOUT_MS = 25000;
const MAX_UNPACKED_KB = 400 * 1024;                   // ~400 MB repo (the ZIP is smaller); bigger ones are refused
const COOLDOWN_MS = 8000;

const lastUse = new Map();                            // sender -> timestamp

// ============================================
// ===== HELPERS =====
// ============================================
const digits = (j) => String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');

async function callApi(path, params) {
    const qs = new URLSearchParams(params);
    if (API_KEY) qs.set('apikey', API_KEY);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    try {
        const r = await fetch(`${API}${path}?${qs}`, { signal: ctl.signal });
        let j = null;
        try { j = await r.json(); } catch { /* not json */ }
        if (!r.ok || !j || j.status === false) throw new Error((j && j.error) || `API error (${r.status})`);
        return j;
    } catch (e) {
        if (e.name === 'AbortError') throw new Error('The API did not answer in time, try again.');
        throw e;
    } finally {
        clearTimeout(timer);
    }
}

// finds a repo link / user/repo inside the command text or inside the replied message
function pickTarget(q, mek) {
    const text = String(q || '').trim();
    const fromText = text.match(/(?:https?:\/\/|git@)?(?:www\.)?github\.com[/:][^\s]+|\b[\w.-]+\/[\w.-]+\b/i);
    if (fromText) return { url: fromText[0], rest: text.replace(fromText[0], '').trim() };

    const ctx = Object.values(mek?.message || {}).find((v) => v && v.contextInfo)?.contextInfo;
    const quoted = ctx?.quotedMessage;
    const qt = quoted?.conversation || quoted?.extendedTextMessage?.text || '';
    const m = qt.match(/(?:https?:\/\/|git@)?(?:www\.)?github\.com[/:][^\s]+/i);
    return m ? { url: m[0], rest: text } : null;
}

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

// ---- fancy fonts ----
const SC = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
const sc = (t) => String(t).replace(/[a-z]/gi, (c) => SC[c.toLowerCase()]);                       // ꜱᴍᴀʟʟ ᴄᴀᴘꜱ
const bd = (t) => String(t).replace(/[A-Za-z0-9]/g, (c) => {                                    // 𝗦𝗮𝗻𝘀 𝗯𝗼𝗹𝗱
    const n = c.charCodeAt(0);
    if (n >= 65 && n <= 90) return String.fromCodePoint(0x1D5D4 + n - 65);
    if (n >= 97 && n <= 122) return String.fromCodePoint(0x1D5EE + n - 97);
    return String.fromCodePoint(0x1D7EC + n - 48);
});
const cut = (t, n) => (String(t).length > n ? String(t).slice(0, n - 1).trimEnd() + '…' : String(t));
const FOOT = `> ${sc('owner by isanka malith')}`;

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'github',
    alias: ['gitzip', 'gitdl'],
    desc: 'Download any public GitHub repository as a ZIP',
    category: 'download',
    filename: __filename
}, async (conn, mek, m, { from, sender, q = '', reply }) => {
    try {
        const help =
            `╭━━━〔 🐙 ${bd('GITHUB ZIP')} 〕━━━⬣\n` +
            `┃\n` +
            `┃ 📥 *.github* https://github.com/user/repo\n` +
            `┃ 📥 *.github* user/repo main\n` +
            `┃ 🌿 *.github branches* user/repo\n` +
            `┃\n` +
            `┃ ${sc('branch / tag / commit is optional')}\n` +
            `╰━━━━━━━━━━━━━━━━━━⬣\n\n${FOOT}`;

        const text = String(q || '').trim();

        // ---- .github branches <repo> ----
        const bm = text.match(/^(?:branches|branch|tags)\s+(.+)$/i);
        if (bm) {
            const t = pickTarget(bm[1], mek);
            if (!t) return reply(help);
            const j = await callApi('/api/github/branches', { url: t.url });
            const list = (a) => (a.length ? a.slice(0, 40).map((x) => `• ${x}`).join('\n') : '—');
            return reply(
                `╭━━━〔 🌿 ${bd('BRANCHES')} 〕━━━⬣\n` +
                `┃ 📦 *${j.repo}*\n` +
                `┃ ⭐ ${sc('default')} : *${j.default_branch}*\n` +
                `┃\n` +
                `┃ 🌿 ${sc('branches')}\n${list(j.branches).split('\n').map((x) => '┃ ' + x).join('\n')}\n` +
                `┃\n` +
                `┃ 🏷️ ${sc('tags')}\n${list(j.tags).split('\n').map((x) => '┃ ' + x).join('\n')}\n` +
                `╰━━━━━━━━━━━━━━━━━━⬣\n\n` +
                `${sc('use')} : *.github ${j.repo} <branch>*\n\n${FOOT}`
            );
        }

        // ---- .github <repo> [ref] ----
        const t = pickTarget(text, mek);
        if (!t) return reply(help);
        const ref = (t.rest.split(/\s+/)[0] || '').trim();

        const now = Date.now();
        const who = digits(sender) || from;
        if (now - (lastUse.get(who) || 0) < COOLDOWN_MS) return reply(`⏳ ${sc('please wait a few seconds before the next download')}`);
        lastUse.set(who, now);
        if (lastUse.size > 500) lastUse.delete(lastUse.keys().next().value);

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } }).catch(() => {});

        const params = { url: t.url };
        if (ref) params.ref = ref;
        const j = await callApi('/api/github', params);
        const r = j.repo || {};

        if (r.size_kb && r.size_kb > MAX_UNPACKED_KB) {
            return reply(`❌ *${r.full_name}* ${sc('is too large')} (${(r.size_kb / 1024).toFixed(0)} MB) ${sc('to send on whatsapp')}.`);
        }

        const caption =
            `╭━━━〔 🐙 ${bd('GITHUB ZIP')} 〕━━━⬣\n` +
            `┃\n` +
            `┃ 📦 *${r.full_name}*\n` +
            (r.description ? `┃ 📝 _${cut(r.description, 150)}_\n` : '') +
            `┃\n` +
            `┃ 🌿 ${sc('branch')} : *${j.ref}*\n` +
            (r.language ? `┃ 💻 ${sc('language')} : *${r.language}*\n` : '') +
            (r.stars != null ? `┃ ⭐ ${sc('stars')} : *${fmt(r.stars)}*   🍴 ${sc('forks')} : *${fmt(r.forks)}*\n` : '') +
            (r.size_kb ? `┃ 📦 ${sc('size')} : *${(r.size_kb / 1024).toFixed(1)} MB* ${sc('(unpacked)')}\n` : '') +
            `┃ 🔗 ${sc('link')} : ${r.url}\n` +
            `┃\n` +
            `╰━━━━━━━━━━━━━━━━━━⬣\n\n${FOOT}`;

        // the bot downloads the ZIP straight from GitHub (codeload), so Vercel's response size limit never applies
        await conn.sendMessage(
            from,
            {
                document: { url: j.download.direct },
                mimetype: 'application/zip',
                fileName: j.download.filename,
                caption
            },
            { quoted: mek }
        );
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});
    } catch (err) {
        console.error('[github] error:', err);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        return reply(`❌ ${sc('error')} : ${err?.message || err}`);
    }
});
