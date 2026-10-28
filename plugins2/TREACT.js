// plugins/treact.js  —  💎 PRO COMMAND (v2)
// Bot number : 94760610432 (connected number)
// Admin       : 94763353368 (only this number can add/remove PRO — via DM to the bot number)
// Price       : Rs. 100 / month (exact calendar month)
//
// Storage : MongoDB (mongoose) when connected  →  fallback data/treact_pro.json
// Expiry  : exact calendar month (30 Sep 10:00 → 30 Oct 10:00), checked on every use
//           + background sweeper that DMs users (3 days / 1 day / expired)

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const config = require('../config');

let mongoose = null;
try { mongoose = require('mongoose'); } catch (_) {}

// ============================================
// ===== CONFIG =====
// ============================================
const API_URL = 'https://wp-react-hub.vercel.app/api/submit';
const SITE_URL = 'https://wp-react-hub.vercel.app';

const DEFAULT_COUNT = 350;
const DEFAULT_EMOJIS = ['❤️', '🔥'];
const ALLOWED_COUNTS = [10, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500];
const MAX_EMOJIS = 6;

// ===== PRO CONFIG =====
const BOT_NUMBER = '94760610432';     // number the bot is connected with (free PRO use, no management)
const ADMIN_NUMBER = '94765480861';   // ONLY this number can manage PRO + shown as "Buy PRO" contact
const ADMIN_DM_ONLY = true;           // admin commands work only in private chat with the bot number
const ADMIN_LIDS = [];                // OPTIONAL fallback: paste admin's LID digits here (get it from `.treact id`)
const PRO_PRICE = 'Rs. 100';
const COOLDOWN_MS = 30 * 1000;        // per-user cooldown
const DAILY_LIMIT = 20;               // successful requests / day for PRO users (owner unlimited)
const SWEEP_EVERY_MS = 30 * 60 * 1000; // expiry-notice sweeper interval
const LOG_KEEP = 5;                   // history entries kept per user
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const DB_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DB_DIR, 'treact_pro.json');

// ============================================
// ===== STORAGE LAYER (Mongo → JSON fallback) =====
// ============================================
let ProModel = null;
function getModel() {
    try {
        if (!mongoose || mongoose.connection.readyState !== 1) return null;
        if (ProModel) return ProModel;
        const schema = new mongoose.Schema(
            { number: { type: String, unique: true, index: true } },
            { strict: false, versionKey: false }
        );
        ProModel = mongoose.models.TReactPro || mongoose.model('TReactPro', schema);
        return ProModel;
    } catch (e) {
        console.error('❌ TReact model error:', e.message);
        return null;
    }
}

function fileRead() {
    try {
        if (!fs.existsSync(DB_FILE)) return {};
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8') || '{}');
    } catch (e) {
        console.error('❌ TReact file read error:', e.message);
        return {};
    }
}
function fileWrite(db) {
    try {
        if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
        const tmp = DB_FILE + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
        fs.renameSync(tmp, DB_FILE);
    } catch (e) {
        console.error('❌ TReact file write error:', e.message);
    }
}

function stripDoc(d) {
    const { _id, number, ...rest } = d;
    return rest;
}

async function dbAll() {
    const M = getModel();
    if (M) {
        const docs = await M.find({}).lean();
        const out = {};
        docs.forEach(d => { out[d.number] = stripDoc(d); });
        return out;
    }
    return fileRead();
}
async function dbGet(num) {
    const M = getModel();
    if (M) {
        const d = await M.findOne({ number: num }).lean();
        return d ? stripDoc(d) : null;
    }
    return fileRead()[num] || null;
}
async function dbSet(num, rec) {
    const M = getModel();
    if (M) {
        await M.findOneAndUpdate({ number: num }, { $set: { ...rec, number: num } }, { upsert: true });
        return;
    }
    const db = fileRead();
    db[num] = rec;
    fileWrite(db);
}
async function dbDel(num) {
    const M = getModel();
    if (M) {
        const r = await M.deleteOne({ number: num });
        return r.deletedCount > 0;
    }
    const db = fileRead();
    if (!db[num]) return false;
    delete db[num];
    fileWrite(db);
    return true;
}

// ============================================
// ===== DATE / TIME HELPERS =====
// ============================================
// Exact calendar-month add (clamps 31 Jan + 1 month → 28/29 Feb)
function addMonths(ts, n) {
    const d = new Date(ts);
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + n);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
    return d.getTime();
}

function fmtDate(ts) {
    return new Date(ts).toLocaleString('en-GB', {
        timeZone: 'Asia/Colombo',
        year: 'numeric', month: 'short', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: true
    });
}

function fmtLeft(ms) {
    if (ms <= 0) return '0m';
    const d = Math.floor(ms / DAY_MS);
    const h = Math.floor((ms % DAY_MS) / HOUR_MS);
    const m = Math.floor((ms % HOUR_MS) / 60000);
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
}

function todayStr() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
}
function usedToday(rec) {
    return rec && rec.dayDate === todayStr() ? (rec.dayCount || 0) : 0;
}

// ============================================
// ===== IDENTITY HELPERS =====
// ============================================
function toNumber(jid = '') {
    return String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
}
function normalizeNumber(n) {
    let d = String(n || '').replace(/\D/g, '');
    if (d.length === 10 && d.startsWith('0')) d = '94' + d.slice(1); // 07XXXXXXXX → 947XXXXXXXX
    return d;
}

// Collect every JID that could identify the sender (handles @lid too)
function senderJids(mek, conn, ctxSender) {
    const k = mek.key || {};
    if (k.fromMe) return [conn.user?.id || conn.user?.jid].filter(Boolean); // remoteJid = chat partner, not sender
    const c = [];
    c.push(ctxSender, k.participantPn, k.participantAlt, k.senderPn, k.remoteJidAlt, k.participant, k.remoteJid);
    return c.filter(j => j && !/@(g\.us|broadcast|newsletter)$/.test(String(j)));
}
function pickPrimaryNumber(jids) {
    const pn = jids.find(j => String(j).endsWith('@s.whatsapp.net'));
    return toNumber(pn || jids[0] || '');
}

// ---- LID (@lid) → phone number resolving (new WhatsApp accounts hide the phone number) ----
async function lidToPn(conn, lidJid) {
    try {
        const lm = conn.signalRepository?.lidMapping;
        if (lm?.getPNForLID) {
            const pn = await lm.getPNForLID(`${toNumber(lidJid)}@lid`);
            if (pn) return toNumber(pn);
        }
    } catch (_) {}
    return null;
}
async function adminLid(conn) {
    try {
        const lm = conn.signalRepository?.lidMapping;
        if (lm?.getLIDForPN) {
            const l = await lm.getLIDForPN(`${ADMIN_NUMBER}@s.whatsapp.net`);
            if (l) return toNumber(l);
        }
    } catch (_) {}
    return null;
}

// Returns every identifier of the sender + whether it is the admin
async function resolveIdentity(mek, conn, ctxSender) {
    const raw = senderJids(mek, conn, ctxSender).map(String);
    const phones = [];
    const lids = [];
    const push = (arr, n) => { if (n && !arr.includes(n)) arr.push(n); };
    for (const j of raw) {
        const n = toNumber(j);
        if (!n) continue;
        if (j.endsWith('@lid')) {
            push(lids, n);
            push(phones, await lidToPn(conn, j));
        } else {
            push(phones, n);
        }
    }
    const all = [...phones, ...lids];
    let isAdmin = all.includes(ADMIN_NUMBER) || all.some(n => ADMIN_LIDS.includes(n));
    if (!isAdmin && lids.length) {
        const al = await adminLid(conn);
        if (al && lids.includes(al)) isAdmin = true;
    }
    return { raw, phones, lids, all, primary: phones[0] || lids[0] || '', isAdmin };
}

// Target: @mention → replied user → typed number
function resolveTarget(mek, tokens) {
    const ctx = mek.message?.extendedTextMessage?.contextInfo;
    if (ctx?.mentionedJid?.length) return toNumber(ctx.mentionedJid[0]);
    if (ctx?.participant && ctx?.quotedMessage) return toNumber(ctx.participant);
    const tok = tokens.find(t => normalizeNumber(t).length >= 9);
    return tok ? normalizeNumber(tok) : null;
}

// Duration tokens: "2" / "2m" → months, "10d" → days (trial). Default 1 month.
function resolveDuration(tokens) {
    for (const t of tokens) {
        let mt = /^(\d{1,2})m?$/i.exec(t);
        if (mt && parseInt(mt[1], 10) > 0) return { months: parseInt(mt[1], 10), days: 0 };
        let dt = /^(\d{1,3})d$/i.exec(t);
        if (dt && parseInt(dt[1], 10) > 0) return { months: 0, days: parseInt(dt[1], 10) };
    }
    return { months: 1, days: 0 };
}

// ============================================
// ===== PRO LOGIC =====
// ============================================
async function getInfo(num) {
    if (num === ADMIN_NUMBER || num === BOT_NUMBER) return { owner: true, active: true, rec: null, id: num };
    const rec = await dbGet(num);
    if (!rec) return { active: false, rec: null, id: num };
    if (rec.banned) return { active: false, banned: true, rec, id: num };
    const left = (rec.expiry || 0) - Date.now();
    if (left > 0) return { active: true, left, expiry: rec.expiry, rec, id: num };
    return { active: false, expired: !!rec.expiry, expiry: rec.expiry, rec, id: num };
}

// Try every identifier of the sender (phone number first, then LID)
async function getInfoAny(ids) {
    let fallback = null;
    for (const id of ids) {
        const inf = await getInfo(id);
        if (inf.owner || inf.active || inf.banned) return inf;
        if (!fallback || (inf.rec && !fallback.rec)) fallback = inf;
    }
    return fallback || { active: false, rec: null, id: ids[0] || '' };
}

async function addPro(num, months, days) {
    const rec = (await dbGet(num)) || {};
    const now = Date.now();
    const base = rec.expiry && rec.expiry > now ? rec.expiry : now; // renew before expiry = stacks
    rec.expiry = days ? base + days * DAY_MS : addMonths(base, months);
    rec.addedAt = rec.addedAt || now;
    rec.updatedAt = now;
    rec.paidMonths = (rec.paidMonths || 0) + (days ? 0 : months);
    rec.banned = false;
    rec.n3 = false; rec.n1 = false; rec.nx = false;   // reset notice flags
    rec.uses = rec.uses || 0;
    rec.log = rec.log || [];
    await dbSet(num, rec);
    return rec;
}

async function recordUse(num, entry, ok) {
    if (num === ADMIN_NUMBER || num === BOT_NUMBER) return;
    const rec = (await dbGet(num)) || {};
    const t = todayStr();
    if (ok) {
        rec.uses = (rec.uses || 0) + 1;
        rec.dayCount = (rec.dayDate === t ? (rec.dayCount || 0) : 0) + 1;
        rec.dayDate = t;
    }
    rec.lastUsed = Date.now();
    rec.log = [{ ...entry, ok, at: Date.now() }, ...(rec.log || [])].slice(0, LOG_KEEP);
    await dbSet(num, rec);
}

// ============================================
// ===== EXPIRY SWEEPER (DM notices) =====
// ============================================
let botConn = null;
let sweeperStarted = false;

async function dm(num, text) {
    try {
        if (!botConn) return false;
        await botConn.sendMessage(`${num}@s.whatsapp.net`, { text });
        return true;
    } catch (e) {
        console.error('TReact DM error:', e.message);
        return false;
    }
}

async function sweep() {
    try {
        const db = await dbAll();
        const now = Date.now();
        for (const [num, rec] of Object.entries(db)) {
            if (!rec.expiry || rec.banned) continue;
            const left = rec.expiry - now;
            let changed = false;

            if (left <= 0 && !rec.nx) {
                rec.nx = true; rec.n1 = true; rec.n3 = true; changed = true;
                await dm(num,
                    `⛔ *ᴘʀᴏ ᴇxᴘɪʀᴇᴅ*\n━━━━━━━━━━━━━━━\n\n` +
                    `ඔයාගේ *treact PRO* plan එක expire වුණා (${fmtDate(rec.expiry)}).\n\n` +
                    `🔁 Renew කරන්න (${PRO_PRICE} / month):\nwa.me/${ADMIN_NUMBER}`);
            } else if (left > 0 && left <= DAY_MS && !rec.n1) {
                rec.n1 = true; rec.n3 = true; changed = true;
                await dm(num,
                    `⚠️ *ᴘʀᴏ ᴇxᴘɪʀɪɴɢ ꜱᴏᴏɴ*\n━━━━━━━━━━━━━━━\n\n` +
                    `ඔයාගේ PRO plan එක *${fmtLeft(left)}* කින් expire වෙනවා (${fmtDate(rec.expiry)}).\n\n` +
                    `🔁 Renew: wa.me/${ADMIN_NUMBER}`);
            } else if (left > DAY_MS && left <= 3 * DAY_MS && !rec.n3) {
                rec.n3 = true; changed = true;
                await dm(num,
                    `🔔 *ᴘʀᴏ ʀᴇᴍɪɴᴅᴇʀ*\n━━━━━━━━━━━━━━━\n\n` +
                    `ඔයාගේ PRO plan එක *${fmtLeft(left)}* කින් expire වෙනවා (${fmtDate(rec.expiry)}).\n\n` +
                    `🔁 Renew: wa.me/${ADMIN_NUMBER}`);
            }
            if (changed) await dbSet(num, rec);
        }
    } catch (e) {
        console.error('TReact sweep error:', e.message);
    }
}

function ensureSweeper(conn) {
    botConn = conn; // always keep the latest connection (reconnect-safe)
    if (sweeperStarted) return;
    sweeperStarted = true;
    setTimeout(sweep, 10 * 1000);
    const t = setInterval(sweep, SWEEP_EVERY_MS);
    if (t.unref) t.unref();
}

// ============================================
// ===== BOT HELPERS =====
// ============================================
function splitEmojis(input) {
    if (!input) return [];
    try {
        if (typeof Intl !== 'undefined' && Intl.Segmenter) {
            const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
            return Array.from(segmenter.segment(input))
                .map(s => s.segment.trim())
                .filter(s => s && s !== ',');
        }
    } catch (_) {}
    return input.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
}

function isValidChannelUrl(url) {
    return /^https?:\/\/(www\.)?whatsapp\.com\/channel\//i.test(url);
}

function closestAllowedCount(n) {
    return ALLOWED_COUNTS.reduce((a, b) =>
        Math.abs(b - n) < Math.abs(a - n) ? b : a
    );
}

async function callApi(payload) {
    let last;
    for (let i = 0; i < 2; i++) {            // 1 retry on network / 5xx
        try {
            const res = await axios.post(API_URL, payload, {
                timeout: 60000,
                headers: {
                    'Content-Type': 'application/json',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json, text/plain, */*',
                    'Origin': SITE_URL,
                    'Referer': SITE_URL + '/'
                },
                validateStatus: () => true
            });
            if (res.status < 500) return res;
            last = res;
        } catch (e) {
            last = { status: 0, data: { error: e.message } };
        }
        await new Promise(r => setTimeout(r, 2000));
    }
    return last;
}

const cooldowns = new Map();
const inProgress = new Set();

// ============================================
// ===== MESSAGES =====
// ============================================
const FOOT = `\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

function buyMsg() {
    return (
        `💎 *ᴘʀᴏ ᴘʟᴀɴ*\n━━━━━━━━━━━━━━━\n\n` +
        `💰 මාසෙකට: *${PRO_PRICE}*\n` +
        `🔢 Reactions 500 දක්වා\n` +
        `😀 Emojis ${MAX_EMOJIS} ක් දක්වා\n` +
        `📆 දවසකට requests ${DAILY_LIMIT}\n` +
        `🔔 Expire වෙන්න කලින් DM reminder\n\n` +
        `📞 *Buy PRO:* wa.me/${ADMIN_NUMBER}` + FOOT
    );
}

function notProMsg(prefix, info) {
    if (info.banned) {
        return `🚫 *ʙʟᴏᴄᴋᴇᴅ*\n\nඔයාට treact use කරන්න බෑ. Owner ට කතා කරන්න: wa.me/${ADMIN_NUMBER}`;
    }
    return (
        `🚫 *ᴘʀᴏ ᴄᴏᴍᴍᴀɴᴅ*\n━━━━━━━━━━━━━━━\n\n` +
        (info.expired
            ? `⚠️ ඔයාගේ *PRO* plan එක *${fmtDate(info.expiry)}* දිනට expire වෙලා!\n\n`
            : `⚠️ මේ command එක *PRO users* ලට විතරයි!\n\n`) +
        `💎 මාසෙකට: *${PRO_PRICE}*\n` +
        `💳 සල්ලි ගෙවලා PRO ගන්නකම් *${prefix}treact* වැඩ කරන්නේ නෑ.\n\n` +
        `📞 *Buy PRO:* wa.me/${ADMIN_NUMBER}` + FOOT
    );
}

function helpMsg(prefix, isOwner) {
    let t =
        `❤️ *ᴛʀᴇᴀᴄᴛ — ᴡᴘ ʀᴇᴀᴄᴛ ʜᴜʙ* 💎 *PRO*\n━━━━━━━━━━━━━━━\n\n` +
        `*ᴜꜱᴀɢᴇ:*\n${prefix}treact <url> [count] [emojis]\n\n` +
        `*ᴇxᴀᴍᴘʟᴇꜱ:*\n` +
        `• ${prefix}treact <url>\n` +
        `• ${prefix}treact <url> 350\n` +
        `• ${prefix}treact <url> 350 ❤️ 🔥 💀\n\n` +
        `*ᴅᴇꜰᴀᴜʟᴛꜱ:*\n` +
        `• Count: ${DEFAULT_COUNT}\n` +
        `• Emojis: ${DEFAULT_EMOJIS.join(' ')} (max ${MAX_EMOJIS})\n` +
        `• Daily limit: ${DAILY_LIMIT}\n\n` +
        `*ᴜꜱᴇʀ ᴄᴏᴍᴍᴀɴᴅꜱ:*\n` +
        `• ${prefix}treact status — plan / expiry / usage\n` +
        `• ${prefix}treact history — last ${LOG_KEEP} requests\n` +
        `• ${prefix}treact buy — price & contact\n` +
        `• ${prefix}treact id — detected number / id\n`;
    if (isOwner) {
        t +=
            `\n*ᴀᴅᴍɪɴ ᴏɴʟʏ (ʙᴏᴛ ɴᴜᴍʙᴇʀ ᴇᴋᴀᴛᴀ DM):*\n` +
            `• ${prefix}treact add <number|@tag|reply> [months]\n` +
            `   (eg: add 94771234567 2 → 2 months, add 94771234567 7d → 7 days trial)\n` +
            `• ${prefix}treact remove <number|@tag|reply>\n` +
            `• ${prefix}treact check <number|@tag|reply>\n` +
            `• ${prefix}treact ban / unban <number|@tag|reply>\n` +
            `• ${prefix}treact list — all PRO users\n` +
            `• ${prefix}treact stats — totals & revenue\n`;
    }
    t += `\n⚠️ *Channel description එකේ "Reactions" keyword එක තියෙන්න ඕන!*` + FOOT;
    return t;
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'treact',
    alias: ['treactpro'],
    desc: '💎 PRO: Send reactions to a WhatsApp channel post via WP React HUB',
    category: 'tools',
    react: '❤️',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender: ctxSender }) => {
    const prefix = config.PREFIX || '.';

    try {
        ensureSweeper(conn);

        // ===== Identify sender =====
        const ident = await resolveIdentity(mek, conn, ctxSender);
        const isOwner = ident.isAdmin;                                   // admin
        const effNum = isOwner ? ADMIN_NUMBER : ident.primary;
        const isGroup = String(from || '').endsWith('@g.us');
        const getMyInfo = async () => isOwner
            ? { owner: true, active: true, rec: null, id: ADMIN_NUMBER }
            : getInfoAny(ident.all);

        const raw = (q || '').trim();
        const parts = raw.split(/\s+/).filter(Boolean);
        const sub = (parts[0] || '').toLowerCase();

        // ============================================
        // ===== OWNER SUB-COMMANDS =====
        // ============================================
        const OWNER_SUBS = ['add', 'extend', 'remove', 'del', 'check', 'ban', 'unban', 'list', 'stats'];
        if (OWNER_SUBS.includes(sub)) {
            if (!isOwner) {
                console.log('[treact] admin check failed → ids:', ident.raw.join(', '), '| numbers:', ident.all.join(', '));
                return reply(`❌ *ᴀᴅᴍɪɴ ᴏɴʟʏ*\n\nමේ command එක use කරන්න පුළුවන් bot admin ට විතරයි.`);
            }
            if (ADMIN_DM_ONLY && isGroup) {
                return reply(`🔒 Admin commands use කරන්න පුළුවන් bot number (${BOT_NUMBER}) එකට *private chat* එකෙන් විතරයි.`);
            }

            // ---- LIST ----
            if (sub === 'list') {
                const db = await dbAll();
                const now = Date.now();
                const entries = Object.entries(db).filter(([, r]) => r.expiry);
                if (!entries.length) return reply(`📭 PRO users කවුරුත් නෑ.`);
                entries.sort((a, b) => b[1].expiry - a[1].expiry);
                const lines = entries.map(([n, r], i) => {
                    const left = r.expiry - now;
                    const st = r.banned ? '🚫 banned' : left > 0 ? `✅ ${fmtLeft(left)} left` : '❌ expired';
                    return `${i + 1}. wa.me/${n}\n   ${st} • ${fmtDate(r.expiry)}`;
                });
                return reply(`💎 *ᴘʀᴏ ᴜꜱᴇʀꜱ (${entries.length})*\n━━━━━━━━━━━━━━━\n\n` + lines.join('\n\n'));
            }

            // ---- STATS ----
            if (sub === 'stats') {
                const db = await dbAll();
                const now = Date.now();
                let active = 0, expired = 0, banned = 0, months = 0, uses = 0;
                Object.values(db).forEach(r => {
                    if (r.banned) banned++;
                    else if (r.expiry > now) active++;
                    else if (r.expiry) expired++;
                    months += r.paidMonths || 0;
                    uses += r.uses || 0;
                });
                return reply(
                    `📊 *ᴛʀᴇᴀᴄᴛ ꜱᴛᴀᴛꜱ*\n━━━━━━━━━━━━━━━\n\n` +
                    `✅ Active: *${active}*\n` +
                    `❌ Expired: *${expired}*\n` +
                    `🚫 Banned: *${banned}*\n` +
                    `📆 Paid months: *${months}*\n` +
                    `💰 Revenue: *Rs. ${months * 100}*\n` +
                    `🚀 Total requests: *${uses}*\n` +
                    `🗄️ Storage: *${getModel() ? 'MongoDB' : 'JSON file'}*` + FOOT
                );
            }

            // ---- Commands needing a target ----
            const rest = parts.slice(1);
            const target = resolveTarget(mek, rest);
            if (!target) {
                return reply(
                    `❌ User කෙනෙක් දෙන්න.\n\n` +
                    `• ${prefix}treact ${sub} 94771234567\n` +
                    `• ${prefix}treact ${sub} @tag\n` +
                    `• Reply කරලා ${prefix}treact ${sub}`
                );
            }
            if (target === ADMIN_NUMBER || target === BOT_NUMBER) {
                return reply(`👑 මේ number එකට permanent PRO තියෙනවා.`);
            }

            // ---- ADD / EXTEND ----
            if (sub === 'add' || sub === 'extend') {
                const dur = resolveDuration(rest.filter(t => normalizeNumber(t) !== target));
                const rec = await addPro(target, dur.months, dur.days);
                const label = dur.days ? `${dur.days} day(s)` : `${dur.months} month(s)`;
                dm(target,
                    `🎉 *ᴘʀᴏ ᴀᴄᴛɪᴠᴀᴛᴇᴅ!*\n━━━━━━━━━━━━━━━\n\n` +
                    `ඔයාගේ *treact PRO* plan එක activate වුණා ✅\n` +
                    `📅 Duration: *${label}*\n` +
                    `⏳ Expires: *${fmtDate(rec.expiry)}*\n\n` +
                    `Help: ${prefix}treact` + FOOT);
                return reply(
                    `✅ *ᴘʀᴏ ᴀᴅᴅᴇᴅ!*\n━━━━━━━━━━━━━━━\n\n` +
                    `👤 wa.me/${target}\n` +
                    `📅 Duration: *${label}*\n` +
                    `⏳ Expires: *${fmtDate(rec.expiry)}*` + FOOT
                );
            }

            // ---- REMOVE ----
            if (sub === 'remove' || sub === 'del') {
                const done = await dbDel(target);
                return reply(done
                    ? `🗑️ *ᴘʀᴏ ʀᴇᴍᴏᴠᴇᴅ*\n\n👤 wa.me/${target}`
                    : `⚠️ wa.me/${target} list එකේ නෑ.`);
            }

            // ---- BAN / UNBAN ----
            if (sub === 'ban') {
                const rec = (await dbGet(target)) || { expiry: 0, log: [] };
                rec.banned = true;
                await dbSet(target, rec);
                return reply(`🚫 wa.me/${target} block කළා.`);
            }
            if (sub === 'unban') {
                const rec = await dbGet(target);
                if (!rec || !rec.banned) return reply(`⚠️ wa.me/${target} banned නෑ.`);
                rec.banned = false;
                await dbSet(target, rec);
                return reply(`✅ wa.me/${target} unblock කළා.`);
            }

            // ---- CHECK ----
            if (sub === 'check') {
                const inf = await getInfo(target);
                if (inf.banned) return reply(`🚫 wa.me/${target} — banned`);
                if (inf.active) {
                    return reply(
                        `✅ *ᴘʀᴏ ᴀᴄᴛɪᴠᴇ*\n\n👤 wa.me/${target}\n` +
                        `⏳ Left: *${fmtLeft(inf.left)}*\n📅 Expires: ${fmtDate(inf.expiry)}\n` +
                        `🚀 Requests: ${inf.rec.uses || 0} (today ${usedToday(inf.rec)}/${DAILY_LIMIT})`
                    );
                }
                return reply(inf.expired
                    ? `❌ wa.me/${target} — PRO expired (${fmtDate(inf.expiry)})`
                    : `❌ wa.me/${target} — PRO නෑ.`);
            }
        }

        // ============================================
        // ===== PUBLIC SUB-COMMANDS =====
        // ============================================
        if (sub === 'id' || sub === 'whoami') {
            const pinfo = await getMyInfo();
            return reply(
                `🆔 *ᴅᴇᴛᴇᴄᴛᴇᴅ ɪᴅ*\n━━━━━━━━━━━━━━━\n\n` +
                `JIDs: ${ident.raw.join(', ') || '-'}\n` +
                `Numbers: ${ident.all.join(', ') || '-'}\n` +
                `Admin: ${isOwner ? '✅' : '❌'}\n` +
                `PRO: ${pinfo.active ? '✅' : '❌'}`
            );
        }

        if (sub === 'buy' || sub === 'price' || sub === 'plan') {
            return reply(buyMsg());
        }

        if (sub === 'status' || sub === 'me') {
            const inf = await getMyInfo();
            if (inf.owner) return reply(`👑 *Owner* — permanent PRO, unlimited.`);
            if (inf.active) {
                return reply(
                    `💎 *ᴘʀᴏ ᴀᴄᴛɪᴠᴇ*\n━━━━━━━━━━━━━━━\n\n` +
                    `⏳ Time left: *${fmtLeft(inf.left)}*\n` +
                    `📅 Expires: *${fmtDate(inf.expiry)}*\n` +
                    `📆 Today: *${usedToday(inf.rec)}/${DAILY_LIMIT}*\n` +
                    `🚀 Total requests: *${inf.rec.uses || 0}*` + FOOT
                );
            }
            return reply(notProMsg(prefix, inf));
        }

        // ============================================
        // ===== 🔒 PRO GATE =====
        // ============================================
        const info = await getMyInfo();
        if (!info.active) {
            return reply(notProMsg(prefix, info));
        }

        const myId = info.id || effNum;   // the id this user's PRO record is stored under

        if (sub === 'history') {
            if (info.owner) return reply(`👑 Owner requests log කරන්නේ නෑ.`);
            const log = info.rec.log || [];
            if (!log.length) return reply(`📭 තාම requests නෑ.`);
            const lines = log.map((l, i) =>
                `${i + 1}. ${l.ok ? '✅' : '❌'} ${l.count} × ${(l.emojis || []).join('')}\n` +
                `   ${String(l.url || '').slice(0, 45)}\n   ${fmtDate(l.at)}`);
            return reply(`📜 *ʜɪꜱᴛᴏʀʏ*\n━━━━━━━━━━━━━━━\n\n` + lines.join('\n\n'));
        }

        // ===== No input → help =====
        if (!raw) {
            return reply(helpMsg(prefix, isOwner));
        }

        // ===== Parse args =====
        const url = parts[0];
        if (!isValidChannelUrl(url)) {
            return reply(
                `❌ *ɪɴᴠᴀʟɪᴅ ᴜʀʟ*\n\n` +
                `WhatsApp channel post URL එකක් දෙන්න.\n\n` +
                `Example:\nhttps://whatsapp.com/channel/xxxxx/yyy`
            );
        }

        let count = DEFAULT_COUNT;
        if (parts[1] && /^\d+$/.test(parts[1])) {
            const given = parseInt(parts[1], 10);
            count = ALLOWED_COUNTS.includes(given) ? given : closestAllowedCount(given);
        }

        let emojis = [...DEFAULT_EMOJIS];
        const emojiStart = parts[1] && /^\d+$/.test(parts[1]) ? 2 : 1;
        const emojiStr = parts.slice(emojiStart).join(' ');
        if (emojiStr) {
            const parsed = splitEmojis(emojiStr);
            if (parsed.length > 0) emojis = parsed.slice(0, MAX_EMOJIS);
        }

        // ===== Limits (owner bypass) =====
        if (!info.owner) {
            if (usedToday(info.rec) >= DAILY_LIMIT) {
                return reply(`📛 *ᴅᴀɪʟʏ ʟɪᴍɪᴛ*\n\nඅද requests ${DAILY_LIMIT} ම use කරලා. හෙට නැවත try කරන්න.`);
            }
            const wait = COOLDOWN_MS - (Date.now() - (cooldowns.get(myId) || 0));
            if (wait > 0) {
                return reply(`⏳ *ᴄᴏᴏʟᴅᴏᴡɴ*\n\nතව *${Math.ceil(wait / 1000)}s* කින් නැවත try කරන්න.`);
            }
        }
        if (inProgress.has(myId)) {
            return reply(`⏳ ඔයාගේ කලින් request එක තාම process වෙනවා. ටිකක් ඉන්න.`);
        }

        inProgress.add(myId);
        cooldowns.set(myId, Date.now());
        let loading = null;

        try {
            loading = await reply(
                `⏳ *ꜱᴇɴᴅɪɴɢ ʀᴇǫᴜᴇꜱᴛ...*\n━━━━━━━━━━━━━━━\n` +
                `🔗 ${url.length > 50 ? url.slice(0, 50) + '...' : url}\n` +
                `🔢 Count: ${count}\n` +
                `😀 Emojis: ${emojis.join(' ')}`
            );

            const res = await callApi({ url, count, emojis });

            if (loading?.key) await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            const ok = res && res.status === 200 && res.data && !res.data.error;
            await recordUse(myId, { url, count, emojis }, ok).catch(() => {});

            if (ok) {
                // fresh info for accurate remaining time
                const left = info.owner ? Infinity : (info.expiry - Date.now());
                const warn = (!info.owner && left <= 3 * DAY_MS)
                    ? `\n⚠️ *PRO expire වෙන්න ${fmtLeft(left)} ක් විතරයි!* Renew: wa.me/${ADMIN_NUMBER}\n`
                    : '';
                const usedNow = info.owner ? null : usedToday(info.rec) + 1;
                return reply(
                    `✅ *ʀᴇǫᴜᴇꜱᴛ ꜱᴜʙᴍɪᴛᴛᴇᴅ!*\n━━━━━━━━━━━━━━━\n\n` +
                    `🔗 *URL:*\n${url.slice(0, 60)}${url.length > 60 ? '...' : ''}\n\n` +
                    `🔢 *Count:* ${count}\n` +
                    `😀 *Emojis:* ${emojis.join(' ')}\n` +
                    (usedNow ? `📆 *Today:* ${usedNow}/${DAILY_LIMIT}\n` : '') +
                    `\n⏳ Reactions යැවීම process වෙමින්...\n` +
                    `(ටික වෙලාවකින් channel post එක check කරන්න)\n` +
                    warn + FOOT
                );
            }

            cooldowns.delete(myId); // failed → no cooldown penalty
            const errMsg = res?.data?.error || res?.data?.message || `HTTP ${res?.status}`;
            return reply(
                `❌ *ʀᴇǫᴜᴇꜱᴛ ꜰᴀɪʟᴇᴅ*\n━━━━━━━━━━━━━━━\n\n` +
                `${errMsg}\n\n` +
                `📌 *ᴄʜᴇᴄᴋ:*\n` +
                `• URL එක valid ද?\n` +
                `• Channel description එකේ *"Reactions"* keyword එක තියෙනවද?\n` +
                `• Server busy ද?\n\n` +
                `(Failed request එක daily limit එකට ගණන් වෙන්නේ නෑ)`
            );
        } finally {
            inProgress.delete(myId);
        }

    } catch (err) {
        console.error('❌ TReact Error:', err.message);
        return reply(`❌ *ᴇʀʀᴏʀ:* ${err.message}`);
    }
});

// ============================================
// ===== EXPORTS (used by treact-admin.js web panel) =====
// ============================================
module.exports = {
    store: { dbAll, dbGet, dbSet, dbDel, getModel },
    addPro,
    getInfo,
    dm,
    setConn: (c) => { if (c) botConn = c; },
    hasConn: () => !!botConn,
    normalizeNumber,
    usedToday,
    fmtDate,
    config: { ADMIN_NUMBER, BOT_NUMBER, PRO_PRICE, DAILY_LIMIT }
};
