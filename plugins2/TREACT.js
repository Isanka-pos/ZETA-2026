// plugins/treact.js — 💎 TReact PRO v2 (bug-fixed, web-app synced)
// Bot    : 94760610432
// Admin  : 94765480861  (DM only — manage PRO)
// Price  : Rs. 100 / month

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const config = require('../config');

let mongoose = null;
try { mongoose = require('mongoose'); } catch (_) {}

// ============================================
// ===== CONFIG (synced with wp-react-hub) =====
// ============================================
const API_URL = 'https://wp-react-hub.vercel.app/api/submit';
const SITE_URL = 'https://wp-react-hub.vercel.app';

const CHANNEL_URL_REGEX =
    /^https?:\/\/(www\.)?whatsapp\.com\/channel\/[^\/]+\/\d+\/?$/;
const ALLOWED_EMOJIS = ['👍','❤️','😂','😮','😢','🙏','🔥','🎉','😍','👏','💯','🤩'];
const MAX_EMOJIS = 5;
const MIN_COUNT = 1;
const MAX_COUNT = 5000;
const PER_CHANNEL_DAILY_LIMIT = 5;

const DEFAULT_COUNT = 100;
const DEFAULT_EMOJIS = ['👍'];

// ===== PRO CONFIG =====
const BOT_NUMBER   = '94760610432';
const ADMIN_NUMBER = '94765480861';
const ADMIN_DM_ONLY = true;
const ADMIN_LIDS    = [];
const PRO_PRICE     = 'Rs. 100';
const COOLDOWN_MS   = 30 * 1000;
const DAILY_LIMIT   = 20;
const SWEEP_EVERY_MS = 30 * 60 * 1000;
const LOG_KEEP      = 5;
const DAY_MS  = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const DB_DIR  = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DB_DIR, 'treact_pro.json');

// ============================================
// ===== STORAGE (Mongo → JSON fallback) =====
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
        await M.updateOne(
            { number: num },
            { $set: { number: num, ...rec } },
            { upsert: true }
        );
        return;
    }
    const db = fileRead();
    db[num] = rec;
    fileWrite(db);
}
async function dbDel(num) {
    const M = getModel();
    if (M) { await M.deleteOne({ number: num }); return; }
    const db = fileRead();
    delete db[num];
    fileWrite(db);
}

// ============================================
// ===== HELPERS =====
// ============================================
function normalizeNumber(jid) {
    if (!jid) return '';
    return String(jid).replace(/[^0-9]/g, '').replace(/^0+/, '');
}
function senderNumberOf(sender) {
    return normalizeNumber(sender);
}
function isAdmin(sender, isDm) {
    if (ADMIN_DM_ONLY && !isDm) return false;
    const n = senderNumberOf(sender);
    if (n === ADMIN_NUMBER) return true;
    if (ADMIN_LIDS.length && ADMIN_LIDS.includes(n)) return true;
    return false;
}
function isBotNumber(sender) {
    return senderNumberOf(sender) === BOT_NUMBER;
}

function todayKey() { return new Date().toISOString().slice(0, 10); }

function channelIdOf(url) {
    const m = String(url).match(/whatsapp\.com\/channel\/([^\/]+)\//);
    return m ? m[1] : null;
}

function fmtDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

function isProActive(rec) {
    if (!rec) return false;
    if (!rec.pro) return false;
    if (!rec.expiresAt) return false;
    return new Date(rec.expiresAt).getTime() > Date.now();
}

function addCalendarMonth(fromTs) {
    const d = new Date(fromTs);
    const day = d.getDate();
    d.setMonth(d.getMonth() + 1);
    if (d.getDate() < day) d.setDate(0); // handle month-end overflow
    return d.getTime();
}

// ============================================
// ===== VALIDATION (matches web app) =====
// ============================================
function validateReactInput(rawUrl, rawCount, rawEmojis) {
    const url = String(rawUrl || '').trim();
    if (!CHANNEL_URL_REGEX.test(url)) {
        return {
            ok: false,
            error:
                '❌ Invalid link.\nFormat: https://whatsapp.com/channel/<id>/<post>'
        };
    }

    const count = Number(rawCount);
    if (!Number.isInteger(count) || count < MIN_COUNT || count > MAX_COUNT) {
        return {
            ok: false,
            error: `❌ Count must be a whole number between ${MIN_COUNT} and ${MAX_COUNT}.`
        };
    }

    let emojis = Array.isArray(rawEmojis) ? rawEmojis : [];
    emojis = [...new Set(emojis)].filter(e => ALLOWED_EMOJIS.includes(e));
    if (emojis.length === 0) {
        return {
            ok: false,
            error: `❌ Pick at least one emoji.\nAllowed: ${ALLOWED_EMOJIS.join(' ')}`
        };
    }
    if (emojis.length > MAX_EMOJIS) {
        return {
            ok: false,
            error: `❌ Max ${MAX_EMOJIS} emojis allowed. You picked ${emojis.length}.`
        };
    }
    return { ok: true, url, count, emojis };
}

// ============================================
// ===== API CALLER =====
// ============================================
async function submitReacts(url, count, emojis) {
    try {
        const res = await axios.post(
            API_URL,
            { url, count, emojis },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Origin': SITE_URL,
                    'Referer': SITE_URL + '/',
                    'User-Agent': 'Mozilla/5.0 (compatible; TReact/2.0)'
                },
                timeout: 30000,
                validateStatus: () => true
            }
        );
        const data = res.data || {};
        if (res.status >= 200 && res.status < 300 && !data.error) {
            return {
                ok: true,
                message: data.message || 'Your Request Has Been Submitted'
            };
        }
        return { ok: false, error: data.error || `HTTP ${res.status}` };
    } catch (e) {
        return {
            ok: false,
            error:
                'Could not reach the server. Please try again later. (' +
                (e.code || e.message) + ')'
        };
    }
}

// ============================================
// ===== CHANNEL LIMIT =====
// ============================================
function checkChannelLimit(rec, url) {
    const ch = channelIdOf(url);
    if (!ch) return { ok: false, error: 'Invalid channel link.' };
    const today = todayKey();
    const limits = rec.channelLimits || {};
    const entry = limits[ch] || { day: today, n: 0 };
    if (entry.day !== today) { entry.day = today; entry.n = 0; }
    if (entry.n >= PER_CHANNEL_DAILY_LIMIT) {
        return {
            ok: false,
            error: `❌ This channel already got ${PER_CHANNEL_DAILY_LIMIT} requests today. Try again tomorrow.`
        };
    }
    return { ok: true, channelId: ch, entry, limits };
}

// ============================================
// ===== SWEEPER (expiry notices) =====
// ============================================
async function sweeper() {
    try {
        const all = await dbAll();
        const now = Date.now();
        for (const num of Object.keys(all)) {
            const rec = all[num];
            if (!rec.pro || !rec.expiresAt) continue;
            const exp = new Date(rec.expiresAt).getTime();
            const diff = exp - now;
            const notices = rec.notices || {};

            if (diff <= 0 && !notices.expired) {
                notices.expired = true;
                rec.notices = notices;
                await dbSet(num, rec);
                sendDM(num, `⌛ Your TReact PRO has *expired*.\nRenew for ${PRO_PRICE}/month → contact ${ADMIN_NUMBER}.`);
            } else if (diff > 0 && diff <= DAY_MS && !notices.d1) {
                notices.d1 = true;
                rec.notices = notices;
                await dbSet(num, rec);
                sendDM(num, `⚠️ TReact PRO expires in *less than 1 day*.\nRenew for ${PRO_PRICE}/month → ${ADMIN_NUMBER}.`);
            } else if (diff > DAY_MS && diff <= 3 * DAY_MS && !notices.d3) {
                notices.d3 = true;
                rec.notices = notices;
                await dbSet(num, rec);
                sendDM(num, `🔔 TReact PRO expires in *3 days*.\nRenew for ${PRO_PRICE}/month → ${ADMIN_NUMBER}.`);
            }
        }
    } catch (e) {
        console.error('❌ TReact sweeper:', e.message);
    }
}
let sweeperTimer = null;
function startSweeper() {
    if (sweeperTimer) return;
    sweeperTimer = setInterval(sweeper, SWEEP_EVERY_MS);
    setTimeout(sweeper, 5000);
}
startSweeper();

// ============================================
// ===== DM helper (best-effort) =====
// ============================================
let sockRef = null;
async function sendDM(number, text) {
    try {
        const sock = sockRef;
        if (!sock) return;
        const jid = number + '@s.whatsapp.net';
        await sock.sendMessage(jid, { text });
    } catch (e) {
        console.error('❌ DM error →', number, e.message);
    }
}

// ============================================
// ===== MAIN COMMAND =====
// ============================================
cmd({
    pattern: 'treact',
    alias: ['react', 'treacts'],
    desc: 'Send WhatsApp channel post reacts (PRO)',
    category: 'tools',
    react: '💎',
    filename: __filename
}, async (sock, m, args, { from, sender, isGroup, reply, body }) => {
    try {
        sockRef = sock;

        const senderNum = senderNumberOf(sender);
        const isDm = !isGroup;
        const admin = isAdmin(sender, isDm);

        // ---------- ADMIN SUBCOMMANDS ----------
        const sub = (args[0] || '').toLowerCase();

        // .treact id  → for finding LID
        if (sub === 'id') {
            let lid = '';
            try {
                const jid = m.key.participant || m.key.remoteJid || '';
                lid = (jid.split('@')[0] || '').split(':')[0];
            } catch (_) {}
            return reply(
                `🆔 Your info\n` +
                `• Number: ${senderNum}\n` +
                `• LID: ${lid}\n` +
                `• DM: ${isDm ? 'yes' : 'no'}\n` +
                `• Admin: ${admin ? 'yes' : 'no'}`
            );
        }

        if (sub === 'add' || sub === 'remove' || sub === 'list' || sub === 'extend') {
            if (!admin) return reply('⛔ Admin only (DM the bot number).');

            if (sub === 'list') {
                const all = await dbAll();
                const entries = Object.entries(all).filter(([, r]) => r.pro);
                if (!entries.length) return reply('📭 No PRO users.');
                const lines = entries.map(([n, r]) =>
                    `• ${n} — ${isProActive(r) ? '✅' : '❌'} ${fmtDate(r.expiresAt)}`
                );
                return reply(`📋 PRO users (${entries.length})\n\n` + lines.join('\n'));
            }

            const target = normalizeNumber(args[1]);
            if (!target || target.length < 8) {
                return reply(`Usage: .treact ${sub} <number>`);
            }

            if (sub === 'add') {
                const now = Date.now();
                const rec = (await dbGet(target)) || {};
                rec.pro = true;
                rec.expiresAt = addCalendarMonth(now);
                rec.addedAt = now;
                rec.notices = {};
                await dbSet(target, rec);
                return reply(`✅ PRO added: ${target}\nExpires: ${fmtDate(rec.expiresAt)}`);
            }

            if (sub === 'extend') {
                const rec = await dbGet(target);
                if (!rec || !rec.pro) return reply('❌ User is not PRO.');
                const base = isProActive(rec) ? new Date(rec.expiresAt).getTime() : Date.now();
                rec.expiresAt = addCalendarMonth(base);
                rec.notices = {};
                await dbSet(target, rec);
                return reply(`✅ Extended: ${target}\nExpires: ${fmtDate(rec.expiresAt)}`);
            }

            if (sub === 'remove') {
                const rec = await dbGet(target);
                if (!rec) return reply('❌ Not found.');
                rec.pro = false;
                rec.removedAt = Date.now();
                await dbSet(target, rec);
                return reply(`🗑️ PRO removed: ${target}`);
            }
        }

        // ---------- BUY INFO ----------
        if (sub === 'buy' || sub === 'price' || sub === 'pro') {
            return reply(
                `💎 *TReact PRO*\n\n` +
                `• ${PRO_PRICE} / month\n` +
                `• Unlimited-ish (${DAILY_LIMIT}/day)\n` +
                `• Exact calendar-month validity\n\n` +
                `📞 Contact admin: wa.me/${ADMIN_NUMBER}\n` +
                `Then admin adds you via .treact add <number>`
            );
        }

        // ---------- HELP / USAGE ----------
        if (!args[0] || sub === 'help') {
            return reply(
                `💎 *TReact*\n\n` +
                `*.treact <url> [count] [emojis...]*\n` +
                `• url: whatsapp.com/channel/<id>/<post>\n` +
                `• count: 1–${MAX_COUNT} (default ${DEFAULT_COUNT})\n` +
                `• emojis: up to ${MAX_EMOJIS}, from:\n  ${ALLOWED_EMOJIS.join(' ')}\n\n` +
                `Example:\n.treact https://whatsapp.com/channel/XXXX/123 350 ❤️ 🔥\n\n` +
                `PRO: ${PRO_PRICE}/month → wa.me/${ADMIN_NUMBER}\n` +
                `Your plan: ${isProActive(await dbGet(senderNum)) ? '✅ PRO' : '🆓 Free'}`
            );
        }

        // ---------- SENDING (PRO gating) ----------
        // bot number & admin have free use
        const freePass = isBotNumber(senderNum) || admin;
        const rec = (await dbGet(senderNum)) || {};
        const proActive = isProActive(rec);
        if (!freePass && !proActive) {
            return reply(
                `⛔ This command is PRO only.\n\n` +
                `💎 ${PRO_PRICE}/month\n` +
                `📞 wa.me/${ADMIN_NUMBER}\n\n` +
                `After payment, admin will add you via .treact add <your-number>.`
            );
        }

        // cooldown
        const now = Date.now();
        if (!freePass && rec.lastUsedAt && now - rec.lastUsedAt < COOLDOWN_MS) {
            const sec = Math.ceil((COOLDOWN_MS - (now - rec.lastUsedAt)) / 1000);
            return reply(`⏳ Please wait ${sec}s before next request.`);
        }

        // daily limit
        const today = todayKey();
        if (!freePass) {
            const daily = rec.daily || { day: today, n: 0 };
            if (daily.day !== today) { daily.day = today; daily.n = 0; }
            if (daily.n >= DAILY_LIMIT) {
                return reply(`⛔ Daily limit reached (${DAILY_LIMIT}/day). Try again tomorrow.`);
            }
            rec.daily = daily;
        }

        // ---- parse input ----
        const rawUrl = args[0];
        const rawCount = args[1] ? Number(args[1]) : DEFAULT_COUNT;
        const rawEmojis = args.slice(2).length ? args.slice(2) : DEFAULT_EMOJIS;

        const v = validateReactInput(rawUrl, rawCount, rawEmojis);
        if (!v.ok) return reply(v.error);

        // channel limit
        const chk = checkChannelLimit(rec, v.url);
        if (!chk.ok) return reply(chk.error);

        // ---- call API ----
        await reply('⏳ Sending reacts…');
        const r = await submitReacts(v.url, v.count, v.emojis);

        if (!r.ok) {
            return reply('❌ ' + r.error);
        }

        // ---- on success: persist counters ----
        chk.entry.n += 1;
        chk.limits[chk.channelId] = chk.entry;
        rec.channelLimits = chk.limits;
        rec.lastUsedAt = Date.now();
        if (!freePass && rec.daily) rec.daily.n += 1;

        rec.log = Array.isArray(rec.log) ? rec.log : [];
        rec.log.unshift({
            at: Date.now(),
            url: v.url,
            count: v.count,
            emojis: v.emojis
        });
        rec.log = rec.log.slice(0, LOG_KEEP);

        await dbSet(senderNum, rec);

        return reply(
            `✅ ${r.message}\n\n` +
            `🔗 ${v.url}\n` +
            `🔢 ${v.count} reacts\n` +
            `😀 ${v.emojis.join(' ')}`
        );
    } catch (e) {
        console.error('❌ TReact cmd error:', e);
        try { await m.reply('❌ Internal error: ' + e.message); } catch (_) {}
    }
});
