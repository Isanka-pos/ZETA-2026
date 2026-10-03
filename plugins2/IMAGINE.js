// plugins/imagine.js  —  💎 PRO COMMAND (v2)
// Bot number : 94760610432 (connected number)
// Admin       : 94763353368 (only this number can add/remove PRO — via DM to the bot number)
// Price       : Rs. 80 / month (exact calendar month)
//
// Storage : MongoDB (mongoose) when connected  →  fallback data/imagine_pro.json
//           (SEPARATE from treact PRO — own collection / own file)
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
const API_URL = 'https://api.kurox.site/api/v1/ai-image';
const API_KEY = process.env.KUROX_API_KEY || 'kx_8cb4ac8c6a0295197785813b36271647';

const DEFAULT_MODEL = 'flux';
const ALLOWED_MODELS = ['flux', 'sdxl', 'sd3'];
const MAX_PROMPT = 500;

// ===== PRO CONFIG =====
const BOT_NUMBER = '94760610432';     // number the bot is connected with (free PRO use, no management)
const ADMIN_NUMBER = '94763353368';   // ONLY this number can manage PRO + shown as "Buy PRO" contact
const ADMIN_DM_ONLY = true;           // admin commands work only in private chat with the bot number
const ADMIN_LIDS = [];                // OPTIONAL fallback: paste admin's LID digits here (get it from `.imagine id`)
const PRO_PRICE = 'Rs. 80';
const PRO_PRICE_NUM = 80;
const COOLDOWN_MS = 20 * 1000;        // per-user cooldown
const DAILY_LIMIT = 30;               // successful images / day for PRO users (owner unlimited)
const SWEEP_EVERY_MS = 30 * 60 * 1000; // expiry-notice sweeper interval
const LOG_KEEP = 5;                   // history entries kept per user
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const DB_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DB_DIR, 'imagine_pro.json');

// ============================================
// ===== MONO FONT =====
// ============================================
const mono = (text) => {
    const map = {
        'A': '𝙰', 'B': '𝙱', 'C': '𝙲', 'D': '𝙳', 'E': '𝙴', 'F': '𝙵', 'G': '𝙶',
        'H': '𝙷', 'I': '𝙸', 'J': '𝙹', 'K': '𝙺', 'L': '𝙻', 'M': '𝙼', 'N': '𝙽',
        'O': '𝙾', 'P': '𝙿', 'Q': '𝚀', 'R': '𝚁', 'S': '𝚂', 'T': '𝚃', 'U': '𝚄',
        'V': '𝚅', 'W': '𝚆', 'X': '𝚇', 'Y': '𝚈', 'Z': '𝚉',
        'a': '𝚊', 'b': '𝚋', 'c': '𝚌', 'd': '𝚍', 'e': '𝚎', 'f': '𝚏', 'g': '𝚐',
        'h': '𝚑', 'i': '𝚒', 'j': '𝚓', 'k': '𝚔', 'l': '𝚕', 'm': '𝚖', 'n': '𝚗',
        'o': '𝚘', 'p': '𝚙', 'q': '𝚚', 'r': '𝚛', 's': '𝚜', 't': '𝚝', 'u': '𝚞',
        'v': '𝚟', 'w': '𝚠', 'x': '𝚡', 'y': '𝚢', 'z': '𝚣',
        '0': '𝟶', '1': '𝟷', '2': '𝟸', '3': '𝟹', '4': '𝟺',
        '5': '𝟻', '6': '𝟼', '7': '𝟽', '8': '𝟾', '9': '𝟿'
    };
    return String(text).split('').map(char => map[char] || char).join('');
};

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
        ProModel = mongoose.models.ImagineProUser || mongoose.model('ImagineProUser', schema, 'imaginepro');
        return ProModel;
    } catch (e) {
        console.error('❌ Imagine model error:', e.message);
        return null;
    }
}

function fileRead() {
    try {
        if (!fs.existsSync(DB_FILE)) return {};
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8') || '{}');
    } catch (e) {
        console.error('❌ Imagine file read error:', e.message);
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
        console.error('❌ Imagine file write error:', e.message);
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
// Per-user daily limit (web panel can override; falls back to DAILY_LIMIT)
function limitOf(rec) {
    const n = rec && parseInt(rec.dailyLimit, 10);
    return n > 0 ? n : DAILY_LIMIT;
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

// ---- LID (@lid) → phone number resolving ----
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

async function addPro(num, months, days, amount) {
    const rec = (await dbGet(num)) || {};
    const now = Date.now();
    const base = rec.expiry && rec.expiry > now ? rec.expiry : now; // renew before expiry = stacks
    rec.expiry = days ? base + days * DAY_MS : addMonths(base, months);
    rec.addedAt = rec.addedAt || now;
    rec.updatedAt = now;
    rec.paidMonths = (rec.paidMonths || 0) + (days ? 0 : months);
    // revenue tracking (legacy users: seed from paidMonths first)
    if (typeof rec.revenue !== 'number') rec.revenue = (rec.paidMonths - (days ? 0 : months)) * PRO_PRICE_NUM;
    const paid = (typeof amount === 'number' && amount >= 0) ? amount : (days ? 0 : months * PRO_PRICE_NUM);
    rec.revenue += paid;
    rec.payments = [{ at: now, amount: paid, months: days ? 0 : months, days: days || 0 }, ...(rec.payments || [])].slice(0, 50);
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
        console.error('Imagine DM error:', e.message);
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
                    `ඔයාගේ *imagine PRO* plan එක expire වුණා (${fmtDate(rec.expiry)}).\n\n` +
                    `🔁 Renew කරන්න (${PRO_PRICE} / month):\nwa.me/${ADMIN_NUMBER}`);
            } else if (left > 0 && left <= DAY_MS && !rec.n1) {
                rec.n1 = true; rec.n3 = true; changed = true;
                await dm(num,
                    `⚠️ *ᴘʀᴏ ᴇxᴘɪʀɪɴɢ ꜱᴏᴏɴ*\n━━━━━━━━━━━━━━━\n\n` +
                    `ඔයාගේ imagine PRO plan එක *${fmtLeft(left)}* කින් expire වෙනවා (${fmtDate(rec.expiry)}).\n\n` +
                    `🔁 Renew: wa.me/${ADMIN_NUMBER}`);
            } else if (left > DAY_MS && left <= 3 * DAY_MS && !rec.n3) {
                rec.n3 = true; changed = true;
                await dm(num,
                    `🔔 *ᴘʀᴏ ʀᴇᴍɪɴᴅᴇʀ*\n━━━━━━━━━━━━━━━\n\n` +
                    `ඔයාගේ imagine PRO plan එක *${fmtLeft(left)}* කින් expire වෙනවා (${fmtDate(rec.expiry)}).\n\n` +
                    `🔁 Renew: wa.me/${ADMIN_NUMBER}`);
            }
            if (changed) await dbSet(num, rec);
        }
    } catch (e) {
        console.error('Imagine sweep error:', e.message);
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
// ===== IMAGE HELPERS =====
// ============================================
function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

// Parse flags from message
function parseArgs(args) {
    const options = {
        prompt: '',
        width: 1024,
        height: 1024,
        model: DEFAULT_MODEL,
        seed: Math.floor(Math.random() * 1000000)
    };

    const promptParts = [];

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        if (arg === '--width' || arg === '-w') {
            options.width = parseInt(args[++i], 10) || 1024;
        } else if (arg === '--height' || arg === '-h') {
            options.height = parseInt(args[++i], 10) || 1024;
        } else if (arg === '--model' || arg === '-m') {
            options.model = String(args[++i] || DEFAULT_MODEL).toLowerCase();
        } else if (arg === '--seed' || arg === '-s') {
            options.seed = parseInt(args[++i], 10) || 42;
        } else {
            promptParts.push(arg);
        }
    }

    options.prompt = promptParts.join(' ').trim();

    if (!ALLOWED_MODELS.includes(options.model)) options.model = DEFAULT_MODEL;

    // Clamp dimensions
    options.width = Math.min(2048, Math.max(256, options.width));
    options.height = Math.min(2048, Math.max(256, options.height));

    return options;
}

async function generateImage(options) {
    const params = new URLSearchParams({
        apiKey: API_KEY,
        prompt: options.prompt,
        width: String(options.width),
        height: String(options.height),
        model: options.model,
        seed: String(options.seed),
        format: 'json'
    });

    const res = await axios.get(`${API_URL}?${params.toString()}`, {
        headers: {
            'X-API-KEY': API_KEY,
            'Accept': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 120000,
        validateStatus: () => true
    });

    console.log('📦 Imagine status:', res.status);

    if (res.status !== 200) {
        throw new Error(res.data?.message || `HTTP ${res.status}`);
    }
    return res.data;
}

function extractImageUrl(data) {
    if (!data) return null;

    if (typeof data === 'string' && data.startsWith('http')) return data;
    if (data.url) return data.url;
    if (data.image) return data.image;
    if (data.imageUrl) return data.imageUrl;
    if (data.image_url) return data.image_url;
    if (data.data) {
        if (typeof data.data === 'string' && data.data.startsWith('http')) return data.data;
        if (data.data.url) return data.data.url;
        if (data.data.image) return data.data.image;
        if (data.data.imageUrl) return data.data.imageUrl;
        if (data.data.image_url) return data.data.image_url;
        if (Array.isArray(data.data) && data.data[0]) {
            const first = data.data[0];
            if (typeof first === 'string') return first;
            if (first.url) return first.url;
            if (first.image) return first.image;
        }
    }
    if (data.result) {
        if (typeof data.result === 'string' && data.result.startsWith('http')) return data.result;
        if (data.result.url) return data.result.url;
        if (data.result.image) return data.result.image;
        if (data.result.imageUrl) return data.result.imageUrl;
    }
    if (Array.isArray(data) && data[0]) {
        const first = data[0];
        if (typeof first === 'string') return first;
        if (first.url) return first.url;
        if (first.image) return first.image;
    }

    const str = JSON.stringify(data);
    const urlMatch = str.match(/https?:\/\/[^\s"']+\.(?:jpg|jpeg|png|webp|gif)/i);
    if (urlMatch) return urlMatch[0];

    return null;
}

const cooldowns = new Map();
const inProgress = new Set();

// ============================================
// ===== MESSAGES =====
// ============================================
const FOOT = `\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

function buyMsg() {
    return (
        `💎 *ɪᴍᴀɢɪɴᴇ ᴘʀᴏ ᴘʟᴀɴ*\n━━━━━━━━━━━━━━━\n\n` +
        `💰 මාසෙකට: *${PRO_PRICE}*\n` +
        `🎨 AI images — flux / sdxl / sd3\n` +
        `📐 Size 2048px දක්වා\n` +
        `📆 දවසකට images ${DAILY_LIMIT}\n` +
        `🔔 Expire වෙන්න කලින් DM reminder\n\n` +
        `📞 *Buy PRO:* wa.me/${ADMIN_NUMBER}` + FOOT
    );
}

function notProMsg(prefix, info) {
    if (info.banned) {
        return `🚫 *ʙʟᴏᴄᴋᴇᴅ*\n\nඔයාට imagine use කරන්න බෑ. Owner ට කතා කරන්න: wa.me/${ADMIN_NUMBER}`;
    }
    return (
        `🚫 *ᴘʀᴏ ᴄᴏᴍᴍᴀɴᴅ*\n━━━━━━━━━━━━━━━\n\n` +
        (info.expired
            ? `⚠️ ඔයාගේ *PRO* plan එක *${fmtDate(info.expiry)}* දිනට expire වෙලා!\n\n`
            : `⚠️ මේ command එක *PRO users* ලට විතරයි!\n\n`) +
        `💎 මාසෙකට: *${PRO_PRICE}*\n` +
        `💳 සල්ලි ගෙවලා PRO ගන්නකම් *${prefix}imagine* වැඩ කරන්නේ නෑ.\n\n` +
        `📞 *Buy PRO:* wa.me/${ADMIN_NUMBER}` + FOOT
    );
}

function helpMsg(prefix, isOwner) {
    let t =
        `${mono('AI IMAGE GENERATOR')} 🎨 💎 *PRO*\n━━━━━━━━━━━━━━━\n\n` +
        `*ᴜꜱᴀɢᴇ:*\n${prefix}imagine <prompt> [options]\n\n` +
        `*ᴇxᴀᴍᴘʟᴇꜱ:*\n` +
        `• ${prefix}imagine futuristic car in tokyo\n` +
        `• ${prefix}imagine cute cat, anime style\n` +
        `• ${prefix}imagine car --width 1920 --height 1080\n` +
        `• ${prefix}imagine cat --model sdxl --seed 42\n\n` +
        `*ᴏᴘᴛɪᴏɴꜱ:*\n` +
        `• --width <px>   (default 1024)\n` +
        `• --height <px>  (default 1024)\n` +
        `• --model <name> (${ALLOWED_MODELS.join(' / ')})\n` +
        `• --seed <number> (random)\n\n` +
        `*ᴅᴇꜰᴀᴜʟᴛꜱ:*\n` +
        `• Model: ${DEFAULT_MODEL}\n` +
        `• Daily limit: ${DAILY_LIMIT}\n` +
        `• Generate time: 10-30 seconds\n\n` +
        `*ᴜꜱᴇʀ ᴄᴏᴍᴍᴀɴᴅꜱ:*\n` +
        `• ${prefix}imagine status — plan / expiry / usage\n` +
        `• ${prefix}imagine history — last ${LOG_KEEP} images\n` +
        `• ${prefix}imagine buy — price & contact\n` +
        `• ${prefix}imagine id — detected number / id\n`;
    if (isOwner) {
        t +=
            `\n*ᴀᴅᴍɪɴ ᴏɴʟʏ (ʙᴏᴛ ɴᴜᴍʙᴇʀ ᴇᴋᴀᴛᴀ DM):*\n` +
            `• ${prefix}imagine add <number|@tag|reply> [months]\n` +
            `   (eg: add 94771234567 2 → 2 months, add 94771234567 7d → 7 days trial)\n` +
            `• ${prefix}imagine remove <number|@tag|reply>\n` +
            `• ${prefix}imagine check <number|@tag|reply>\n` +
            `• ${prefix}imagine ban / unban <number|@tag|reply>\n` +
            `• ${prefix}imagine list — all PRO users\n` +
            `• ${prefix}imagine stats — totals & revenue\n`;
    }
    t += FOOT;
    return t;
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'imagine',
    desc: '💎 PRO: Generate AI images with Kurox',
    category: 'ai',
    react: '🎨',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender: ctxSender }) => {
    const prefix = config.PREFIX || '.';

    try {
        ensureSweeper(conn);

        // ===== Identify sender =====
        const ident = await resolveIdentity(mek, conn, ctxSender);
        const isOwner = ident.isAdmin;
        const effNum = isOwner ? ADMIN_NUMBER : ident.primary;
        const isGroup = String(from || '').endsWith('@g.us');
        const getMyInfo = async () => isOwner
            ? { owner: true, active: true, rec: null, id: ADMIN_NUMBER }
            : getInfoAny(ident.all);

        const raw = (q || '').trim();
        const parts = raw.split(/\s+/).filter(Boolean);
        const sub = (parts[0] || '').toLowerCase();

        // ============================================
        // ===== OWNER SUB-COMMANDS (admin only; for others the word is just a prompt) =====
        // ============================================
        const OWNER_SUBS = ['add', 'extend', 'remove', 'del', 'check', 'ban', 'unban', 'list', 'stats'];
        if (isOwner && OWNER_SUBS.includes(sub)) {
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
                let active = 0, expired = 0, banned = 0, months = 0, uses = 0, revenue = 0;
                Object.values(db).forEach(r => {
                    if (r.banned) banned++;
                    else if (r.expiry > now) active++;
                    else if (r.expiry) expired++;
                    months += r.paidMonths || 0;
                    revenue += typeof r.revenue === 'number' ? r.revenue : (r.paidMonths || 0) * PRO_PRICE_NUM;
                    uses += r.uses || 0;
                });
                return reply(
                    `📊 *ɪᴍᴀɢɪɴᴇ ꜱᴛᴀᴛꜱ*\n━━━━━━━━━━━━━━━\n\n` +
                    `✅ Active: *${active}*\n` +
                    `❌ Expired: *${expired}*\n` +
                    `🚫 Banned: *${banned}*\n` +
                    `📆 Paid months: *${months}*\n` +
                    `💰 Revenue: *Rs. ${revenue}*\n` +
                    `🎨 Total images: *${uses}*\n` +
                    `🗄️ Storage: *${getModel() ? 'MongoDB' : 'JSON file'}*` + FOOT
                );
            }

            // ---- Commands needing a target ----
            const rest = parts.slice(1);
            const target = resolveTarget(mek, rest);
            if (!target) {
                return reply(
                    `❌ User කෙනෙක් දෙන්න.\n\n` +
                    `• ${prefix}imagine ${sub} 94771234567\n` +
                    `• ${prefix}imagine ${sub} @tag\n` +
                    `• Reply කරලා ${prefix}imagine ${sub}`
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
                    `ඔයාගේ *imagine PRO* plan එක activate වුණා ✅\n` +
                    `📅 Duration: *${label}*\n` +
                    `⏳ Expires: *${fmtDate(rec.expiry)}*\n\n` +
                    `Help: ${prefix}imagine` + FOOT);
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
                        `🎨 Images: ${inf.rec.uses || 0} (today ${usedToday(inf.rec)}/${limitOf(inf.rec)})`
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
                    `📆 Today: *${usedToday(inf.rec)}/${limitOf(inf.rec)}*\n` +
                    `🎨 Total images: *${inf.rec.uses || 0}*` + FOOT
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
            if (!log.length) return reply(`📭 තාම images නෑ.`);
            const lines = log.map((l, i) =>
                `${i + 1}. ${l.ok ? '✅' : '❌'} ${l.model || ''} ${l.width || ''}x${l.height || ''}\n` +
                `   ${truncate(l.prompt, 45)}\n   ${fmtDate(l.at)}`);
            return reply(`📜 *ʜɪꜱᴛᴏʀʏ*\n━━━━━━━━━━━━━━━\n\n` + lines.join('\n\n'));
        }

        // ===== No input → help =====
        if (!raw) {
            return reply(helpMsg(prefix, isOwner));
        }

        // ===== Parse options =====
        const options = parseArgs(parts);

        if (!options.prompt || options.prompt.length < 3) {
            return reply(`❌ ${mono('Prompt too short')}\n\n${mono('Please provide a detailed description.')}\n\n${mono('Example')} :\n${prefix}imagine futuristic car in tokyo`);
        }
        if (options.prompt.length > MAX_PROMPT) {
            options.prompt = options.prompt.substring(0, MAX_PROMPT);
        }

        // ===== Limits (owner bypass) =====
        if (!info.owner) {
            if (usedToday(info.rec) >= limitOf(info.rec)) {
                return reply(`📛 *ᴅᴀɪʟʏ ʟɪᴍɪᴛ*\n\nඅද images ${limitOf(info.rec)} ම use කරලා. හෙට නැවත try කරන්න.`);
            }
            const wait = COOLDOWN_MS - (Date.now() - (cooldowns.get(myId) || 0));
            if (wait > 0) {
                return reply(`⏳ *ᴄᴏᴏʟᴅᴏᴡɴ*\n\nතව *${Math.ceil(wait / 1000)}s* කින් නැවත try කරන්න.`);
            }
        }
        if (inProgress.has(myId)) {
            return reply(`⏳ ඔයාගේ කලින් image එක තාම generate වෙනවා. ටිකක් ඉන්න.`);
        }

        inProgress.add(myId);
        cooldowns.set(myId, Date.now());
        let loading = null;
        const logEntry = { prompt: options.prompt, width: options.width, height: options.height, model: options.model };

        try {
            loading = await reply(
                `${mono('GENERATING IMAGE')} 🎨\n\n` +
                `${mono('Prompt')} : ${mono(truncate(options.prompt, 50))}\n` +
                `${mono('Size')} : ${mono(`${options.width}x${options.height}`)}\n` +
                `${mono('Model')} : ${mono(options.model)}\n` +
                `${mono('Seed')} : ${mono(String(options.seed))}\n\n` +
                `${mono('Please wait... 10-30 seconds')}`
            );

            const startTime = Date.now();
            const result = await generateImage(options);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
            const imageUrl = extractImageUrl(result);

            if (!imageUrl) throw new Error('No image URL found in response');

            await recordUse(myId, logEntry, true).catch(() => {});

            const left = info.owner ? Infinity : (info.expiry - Date.now());
            const warn = (!info.owner && left <= 3 * DAY_MS)
                ? `\n⚠️ *PRO expire වෙන්න ${fmtLeft(left)} ක් විතරයි!* Renew: wa.me/${ADMIN_NUMBER}`
                : '';
            const usedNow = info.owner ? null : usedToday(info.rec) + 1;

            const caption =
                `${mono('IMAGE GENERATED')} ✅\n\n` +
                `${mono('Prompt')} : ${mono(truncate(options.prompt, 60))}\n` +
                `${mono('Size')} : ${mono(`${options.width}x${options.height}`)}\n` +
                `${mono('Model')} : ${mono(options.model)}\n` +
                `${mono('Seed')} : ${mono(String(options.seed))}\n` +
                `${mono('Time')} : ${mono(elapsed + 's')}\n` +
                (usedNow ? `${mono('Today')} : ${mono(`${usedNow}/${limitOf(info.rec)}`)}\n` : '') +
                warn + FOOT;

            await conn.sendMessage(from, {
                image: { url: imageUrl },
                caption
            }, { quoted: mek });

            if (loading?.key) await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await conn.sendMessage(from, { react: { text: '🎨', key: mek.key } }).catch(() => {});

        } catch (error) {
            console.error('❌ Imagine Generate Error:', error.message);

            cooldowns.delete(myId); // failed → no cooldown penalty
            await recordUse(myId, logEntry, false).catch(() => {});

            const errorMsg =
                `${mono('GENERATION FAILED')} ❌\n\n` +
                `${mono(truncate(error.message, 100))}\n\n` +
                `${mono('Tips')} :\n` +
                `• ${mono('Try a different prompt')}\n` +
                `• ${mono('Reduce image size')}\n` +
                `• ${mono('Try again in a moment')}\n\n` +
                `(Failed request එක daily limit එකට ගණන් වෙන්නේ නෑ)`;

            try {
                if (!loading?.key) throw new Error('no loading msg');
                await conn.sendMessage(from, { text: errorMsg, edit: loading.key });
            } catch (_) {
                await reply(errorMsg);
            }
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        } finally {
            inProgress.delete(myId);
        }

    } catch (err) {
        console.error('❌ IMAGINE ERROR:', err.message);
        return reply(`❌ ${mono('Error')} : ${mono(err.message)}`);
    }
});

// ============================================
// ===== EXPORTS (used by lib/imagine-admin.js web panel) =====
// ============================================
module.exports = {
    store: { dbAll, dbGet, dbSet, dbDel, getModel },
    addPro,
    getInfo,
    dm,
    // the panel hands over the live socket, which also starts the expiry-notice sweeper
    setConn: (c) => { if (c) ensureSweeper(c); },
    hasConn: () => !!botConn,
    normalizeNumber,
    usedToday,
    limitOf,
    fmtDate,
    fmtLeft,
    config: { ADMIN_NUMBER, BOT_NUMBER, PRO_PRICE, PRO_PRICE_NUM, DAILY_LIMIT, COOLDOWN_MS, ALLOWED_MODELS }
};
