// plugins/react.js — 💎 PRO COMMAND (v3 - fixed)
const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

let mongoose = null;
try { mongoose = require('mongoose'); } catch (_) {}

// ============================================
// ===== CONFIG =====
// ============================================
const API_URL = 'https://wp-react-hub.vercel.app/api/submit';
const SITE_URL = 'https://wp-react-hub.vercel.app';

const DEFAULT_COUNT = 350;
const DEFAULT_EMOJIS = ['❤️', '🔥'];
const MAX_COUNT = 5000;
const MAX_EMOJIS = 5;

// ===== PRO CONFIG =====
const BOT_NUMBER = '94760610432';
const ADMIN_NUMBER = '94765480861';
const UNLIMITED_PRO_NUMBERS = ['94760610432', '94765480861'];
const ADMIN_DM_ONLY = true;
// ".react id" දීලා ඔයාගේ LID එක දැනගෙන මෙතනට දාන්න (උදා: ['123456789012345'])
const ADMIN_LIDS = [];
const PRO_PRICE = 'Rs. 100';
const COOLDOWN_MS = 30 * 1000;
const DAILY_LIMIT = 20;
const SWEEP_EVERY_MS = 30 * 60 * 1000;
const LOG_KEEP = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const TZ = 'Asia/Colombo';
const TZ_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const DB_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DB_DIR, 'treact_pro.json');

let activeConn = null;
const busy = new Set(); // per-user lock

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
        console.error('❌ React model error:', e.message);
        return null;
    }
}

function fileRead() {
    try {
        if (!fs.existsSync(DB_FILE)) return {};
        return JSON.parse(fs.readFileSync(DB_FILE, 'utf8') || '{}');
    } catch (e) {
        console.error('❌ React file read error:', e.message);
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
        console.error('❌ React file write error:', e.message);
    }
}

function stripDoc(d) {
    if (!d) return {};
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
    if (!num) return null;
    const M = getModel();
    if (M) {
        const d = await M.findOne({ number: num }).lean();
        return d ? stripDoc(d) : null;
    }
    return fileRead()[num] || null;
}

// Only updates the given fields (never overwrites the whole record)
async function dbPatch(num, fields) {
    const M = getModel();
    if (M) {
        await M.updateOne({ number: num }, { $set: { number: num, ...fields } }, { upsert: true });
        return;
    }
    const db = fileRead();
    db[num] = { ...(db[num] || {}), ...fields };
    fileWrite(db);
}

async function dbDelete(num) {
    const M = getModel();
    if (M) {
        await M.deleteOne({ number: num });
        return;
    }
    const db = fileRead();
    delete db[num];
    fileWrite(db);
}

// ============================================
// ===== HELPERS =====
// ============================================
function extractDigits(jidOrNum = '') {
    return String(jidOrNum || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

// 0765480861 -> 94765480861
function normalizeNumber(raw = '') {
    let d = extractDigits(raw);
    if (d.length === 10 && d.startsWith('0')) d = '94' + d.slice(1);
    if (d.length === 9) d = '94' + d;
    return d;
}

function addExactCalendarMonth(fromMs = Date.now()) {
    const d = new Date(fromMs);
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
    return d.getTime();
}

function fmtDate(ms) {
    try { return new Date(ms).toLocaleString('en-GB', { timeZone: TZ }); }
    catch (_) { return new Date(ms).toLocaleString(); }
}

// Sri Lanka day key (resets at 12:00 AM Colombo time)
function getTodayKey() {
    return new Date(Date.now() + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

function normalizeChannelUrl(raw) {
    const m = String(raw || '').match(
        /https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([^\s/?#]+)\/(\d+)/i
    );
    return m ? `https://whatsapp.com/channel/${m[1]}/${m[2]}` : null;
}

function splitEmojis(str = '') {
    const out = [];
    if (!str) return out;
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
        for (const { segment } of seg.segment(str)) {
            if (/\p{Extended_Pictographic}/u.test(segment)) out.push(segment);
        }
    } else {
        const found = str.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu);
        if (found) out.push(...found);
    }
    return out;
}

function parseOptions(tokens) {
    let count = DEFAULT_COUNT;
    const emojiParts = [];
    for (const tok of tokens) {
        if (/^\d+$/.test(tok)) count = Number(tok);
        else emojiParts.push(tok);
    }
    const emojis = splitEmojis(emojiParts.join(' '));
    return { count, emojis: emojis.length ? emojis : DEFAULT_EMOJIS };
}

// Collect every possible ID (phone number + LID) of the sender
function collectIds(conn, mek, m, sender, isGroup) {
    const key = mek?.key || m?.key || {};
    const ids = new Set();
    const add = v => { const d = extractDigits(v); if (d) ids.add(d); };

    if (key.fromMe) {
        add(conn?.user?.id);
        add(conn?.user?.lid);
        add(BOT_NUMBER);
    } else {
        add(sender);
        if (isGroup) {
            add(key.participant);
            add(key.participantAlt);
            add(key.participantPn);
        } else {
            add(key.remoteJid);
            add(key.remoteJidAlt);
            add(key.senderPn);
        }
        add(m?.senderLid);
        add(m?.sender);
    }
    return [...ids];
}

function isAdminUser(ids, isGroup) {
    if (ADMIN_DM_ONLY && isGroup) return false;
    return ids.some(id => id === ADMIN_NUMBER || ADMIN_LIDS.includes(id));
}

function hasUnlimitedProAccess(ids) {
    return ids.some(id => UNLIMITED_PRO_NUMBERS.includes(id) || ADMIN_LIDS.includes(id));
}

// ============================================
// ===== API CLIENT =====
// ============================================
async function submitChannelReacts(postUrl, count = DEFAULT_COUNT, emojis = DEFAULT_EMOJIS) {
    const cleanUrl = normalizeChannelUrl(postUrl);
    if (!cleanUrl) {
        return { ok: false, error: 'Invalid WhatsApp Channel post link. Format: https://whatsapp.com/channel/<id>/<post>' };
    }

    const numCount = Number(count);
    if (!Number.isInteger(numCount) || numCount < 1 || numCount > MAX_COUNT) {
        return { ok: false, error: `Reaction count must be an integer between 1 and ${MAX_COUNT}.` };
    }

    const cleanEmojis = [...new Set((Array.isArray(emojis) ? emojis : []).map(e => String(e).trim()).filter(Boolean))]
        .slice(0, MAX_EMOJIS);
    if (!cleanEmojis.length) {
        return { ok: false, error: `Select at least one emoji (max ${MAX_EMOJIS}).` };
    }

    try {
        const res = await axios.post(
            API_URL,
            { url: cleanUrl, count: numCount, emojis: cleanEmojis },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Referer': SITE_URL + '/',
                    'Origin': SITE_URL,
                    'User-Agent': 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36'
                },
                timeout: 25000
            }
        );

        const data = (res.data && typeof res.data === 'object') ? res.data : {};
        return {
            ok: true,
            message: data.message || 'Your Request Has Been Submitted',
            url: cleanUrl,
            count: numCount,
            emojis: cleanEmojis
        };
    } catch (err) {
        const d = err?.response?.data;
        let serverMsg = null;
        if (d && typeof d === 'object') {
            serverMsg = d.error || d.message;
            if (serverMsg && typeof serverMsg !== 'string') serverMsg = JSON.stringify(serverMsg);
        } else if (typeof d === 'string' && d.trim() && !d.trim().startsWith('<')) {
            serverMsg = d;
        }
        if (serverMsg) serverMsg = serverMsg.slice(0, 200);

        let fallback;
        if (err?.response) fallback = `WP React HUB server error (HTTP ${err.response.status}).`;
        else if (err?.code === 'ECONNABORTED') fallback = 'WP React HUB server timed out. Try again later.';
        else fallback = 'Could not reach WP React HUB server. Please try again later.';

        console.error('❌ React API error:', err?.response?.status, err?.message);
        return { ok: false, error: serverMsg || fallback };
    }
}

// ============================================
// ===== COMMAND HANDLER =====
// ============================================
cmd({
    pattern: 'react',
    alias: ['reactch', 'chreact'],
    desc: 'Send reactions to a WhatsApp Channel post (PRO)',
    category: 'tools',
    filename: __filename
}, async (conn, mek, m, { from, sender, isGroup, args = [], q = '', reply }) => {
    try {
        if (conn && conn.sendMessage) activeConn = conn;

        const ids = collectIds(conn, mek, m, sender, isGroup);
        const subCmd = String(args[0] || '').toLowerCase();

        if (subCmd === 'id') {
            return reply(`🆔 Your IDs:\n${ids.length ? ids.map(i => `• ${i}`).join('\n') : 'N/A'}`);
        }

        // ===== Admin: .react add <num> | del <num> | list =====
        if (['add', 'del', 'remove', 'list'].includes(subCmd)) {
            if (!isAdminUser(ids, isGroup)) return reply('⛔ Admin only (via DM to bot).');

            if (subCmd === 'list') {
                const all = await dbAll();
                const entries = Object.entries(all);
                if (!entries.length) return reply('📭 No PRO users found.');
                const lines = entries.map(([num, rec]) =>
                    `• ${num} → ${rec.expiresAt ? fmtDate(rec.expiresAt) : 'No expiry'}`);
                return reply(`💎 *PRO Users (${entries.length})*\n\n${lines.join('\n')}`);
            }

            const targetNum = normalizeNumber(args[1] || '');
            if (!targetNum || targetNum.length < 8 || targetNum.length > 15) {
                return reply('❌ Provide a valid phone number.\nExample: .react add 94771234567');
            }

            if (subCmd === 'add') {
                const existing = await dbGet(targetNum);
                const baseTime = existing?.expiresAt && existing.expiresAt > Date.now()
                    ? existing.expiresAt : Date.now();
                const expiresAt = addExactCalendarMonth(baseTime);
                await dbPatch(targetNum, {
                    active: true,
                    addedAt: existing?.addedAt || Date.now(),
                    expiresAt,
                    dailyDate: existing?.dailyDate || getTodayKey(),
                    dailyCount: existing?.dailyCount || 0,
                    logs: existing?.logs || [],
                    // reset notification flags so reminders work again after renewal
                    notified3d: false,
                    notified1d: false,
                    notifiedExpired: false
                });
                return reply(`✅ Added PRO for *${targetNum}*\n📅 Expires: ${fmtDate(expiresAt)}`);
            }

            // del / remove
            await dbDelete(targetNum);
            return reply(`🗑️ Removed PRO for *${targetNum}*.`);
        }

        // ===== Find sender's PRO record =====
        const unlimitedPro = hasUnlimitedProAccess(ids);
        let rec = null;
        let recKey = ids[0] || '';
        for (const id of ids) {
            const r = await dbGet(id);
            if (r) { rec = r; recKey = id; break; }
        }

        if (subCmd === 'status' || subCmd === 'me') {
            if (unlimitedPro) return reply('👑 *Unlimited PRO*');
            if (!rec?.expiresAt) return reply('❌ You do not have an active PRO plan.');
            const left = Math.max(0, rec.expiresAt - Date.now());
            return reply(`💎 *PRO Status*\n📅 Expires: ${fmtDate(rec.expiresAt)}\n⏳ Left: ${Math.ceil(left / DAY_MS)} day(s)`);
        }

        if (!unlimitedPro) {
            if (!rec || !rec.expiresAt || Date.now() >= rec.expiresAt) {
                return reply(
                    `💎 *WP React HUB PRO Required*\n\n` +
                    `Price: *${PRO_PRICE} / month* (exact calendar month)\n` +
                    `Contact Admin: *${ADMIN_NUMBER}*`
                );
            }
        }

        // ===== Parse input =====
        const tokens = String(q || '').split(/\s+/).filter(Boolean);
        const urlToken = tokens.find(t => /whatsapp\.com\/channel\//i.test(t));
        const postUrl = urlToken ? normalizeChannelUrl(urlToken) : null;
        if (!postUrl) {
            return reply(
                `📌 *Usage:*\n` +
                `.react <channel_post_link> [count] [emojis]\n\n` +
                `Example:\n` +
                `.react https://whatsapp.com/channel/0029VaXXXX/123 250 ❤️ 🔥`
            );
        }
        const restTokens = tokens.filter(t => t !== urlToken);
        const { count, emojis } = parseOptions(restTokens);

        // ===== Per-user lock + limits =====
        const lockKey = recKey || from;
        if (busy.has(lockKey)) return reply('⏳ Your previous request is still processing.');
        busy.add(lockKey);

        try {
            const now = Date.now();
            if (!unlimitedPro && rec?.lastUsedAt && now - rec.lastUsedAt < COOLDOWN_MS) {
                const waitSec = Math.ceil((COOLDOWN_MS - (now - rec.lastUsedAt)) / 1000);
                return reply(`⏳ Please wait *${waitSec}s* before sending another request.`);
            }

            const todayKey = getTodayKey();
            const usedToday = rec?.dailyDate === todayKey ? (rec.dailyCount || 0) : 0;
            if (!unlimitedPro && usedToday >= DAILY_LIMIT) {
                return reply(`🚫 Daily PRO limit reached (${DAILY_LIMIT}/${DAILY_LIMIT} today).`);
            }

            const result = await submitChannelReacts(postUrl, count, emojis);
            if (!result.ok) return reply(`❌ ${result.error}`);

            if (!unlimitedPro && recKey) {
                const nextLogs = [
                    { url: result.url, count: result.count, emojis: result.emojis, at: Date.now() },
                    ...(rec?.logs || [])
                ].slice(0, LOG_KEEP);

                const patch = {
                    lastUsedAt: Date.now(),
                    dailyDate: todayKey,
                    dailyCount: usedToday + 1,
                    logs: nextLogs
                };
                if (!isGroup && from) patch.jid = from; // for sweeper notifications
                await dbPatch(recKey, patch);
            }

            return reply(
                `✅ *${result.message}*\n\n` +
                `🔗 *Post:* ${result.url}\n` +
                `🔢 *Count:* ${result.count}\n` +
                `🎭 *Emojis:* ${result.emojis.join(' ')}\n` +
                (!unlimitedPro ? `📊 *Today:* ${usedToday + 1}/${DAILY_LIMIT}` : `👑 *Mode:* Unlimited PRO`)
            );
        } finally {
            busy.delete(lockKey);
        }
    } catch (err) {
        console.error('❌ react command error:', err);
        return reply('❌ Unexpected error while processing `.react`.');
    }
});

// ============================================
// ===== BACKGROUND EXPIRY SWEEPER =====
// ============================================
if (global.__treactSweeper) clearInterval(global.__treactSweeper);

global.__treactSweeper = setInterval(async () => {
    try {
        if (!activeConn || !activeConn.sendMessage) return;
        const all = await dbAll();
        const now = Date.now();

        for (const [num, rec] of Object.entries(all)) {
            if (UNLIMITED_PRO_NUMBERS.includes(num)) continue;
            if (!rec?.expiresAt) continue;

            const jid = rec.jid || `${num}@s.whatsapp.net`;
            const remaining = rec.expiresAt - now;

            try {
                if (remaining <= 0 && !rec.notifiedExpired) {
                    await activeConn.sendMessage(jid, {
                        text: `⚠️ Your *WP React HUB PRO* subscription has expired.\nRenew for *${PRO_PRICE}/month* via *${ADMIN_NUMBER}*.`
                    });
                    await dbPatch(num, { notifiedExpired: true });
                } else if (remaining > 0 && remaining <= DAY_MS && !rec.notified1d) {
                    await activeConn.sendMessage(jid, {
                        text: `⏰ Reminder: Your *WP React HUB PRO* expires in *less than 24 hours*.`
                    });
                    await dbPatch(num, { notified1d: true });
                } else if (remaining > DAY_MS && remaining <= 3 * DAY_MS && !rec.notified3d) {
                    await activeConn.sendMessage(jid, {
                        text: `🔔 Reminder: Your *WP React HUB PRO* expires in *3 days*.`
                    });
                    await dbPatch(num, { notified3d: true });
                }
            } catch (e) {
                console.error(`❌ React sweeper send error (${num}):`, e.message);
            }
        }
    } catch (e) {
        console.error('❌ React sweeper error:', e.message);
    }
}, SWEEP_EVERY_MS);

if (global.__treactSweeper.unref) global.__treactSweeper.unref();
