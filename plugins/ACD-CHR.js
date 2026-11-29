// plugins/react.js — 💎 PRO COMMAND (v2)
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
const MAX_EMOJIS = 5; // matches web UI max 5 emojis

// ===== PRO CONFIG =====
const BOT_NUMBER = '94760610432';
const ADMIN_NUMBER = '94765480861';
const ADMIN_DM_ONLY = true;
const ADMIN_LIDS = [];
const PRO_PRICE = 'Rs. 100';
const COOLDOWN_MS = 30 * 1000;
const DAILY_LIMIT = 20;
const SWEEP_EVERY_MS = 30 * 60 * 1000;
const LOG_KEEP = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const DB_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DB_DIR, 'treact_pro.json');
const CHANNEL_POST_REGEX = /^https?:\/\/(www\.)?whatsapp\.com\/channel\/[^/]+\/\d+\/?$/;

let activeConn = null;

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
// ===== HELPERS & ENDPOINT CLIENT =====
// ============================================
function extractDigits(jidOrNum = '') {
    return String(jidOrNum).split('@')[0].split(':')[0].replace(/\D/g, '');
}

function addExactCalendarMonth(fromMs = Date.now()) {
    const d = new Date(fromMs);
    const targetMonth = d.getMonth() + 1;
    d.setMonth(targetMonth);
    if (d.getMonth() !== ((targetMonth % 12) + 12) % 12) {
        d.setDate(0);
    }
    return d.getTime();
}

function normalizeChannelUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!CHANNEL_POST_REGEX.test(trimmed)) return null;
    return trimmed.replace(/\/+$/, '');
}

async function submitChannelReacts(postUrl, count = DEFAULT_COUNT, emojis = DEFAULT_EMOJIS) {
    const cleanUrl = normalizeChannelUrl(postUrl);
    if (!cleanUrl) {
        return {
            ok: false,
            error: 'Invalid WhatsApp Channel post link. Format: https://whatsapp.com/channel/<id>/<post>'
        };
    }

    const numCount = Number(count);
    if (!Number.isInteger(numCount) || numCount < 1 || numCount > MAX_COUNT) {
        return {
            ok: false,
            error: `Reaction count must be an integer between 1 and ${MAX_COUNT}.`
        };
    }

    const cleanEmojis = Array.isArray(emojis)
        ? [...new Set(emojis.map(e => String(e).trim()).filter(Boolean))].slice(0, MAX_EMOJIS)
        : [];

    if (!cleanEmojis.length) {
        return {
            ok: false,
            error: `Select at least one emoji (max ${MAX_EMOJIS}).`
        };
    }

    try {
        const res = await axios.post(
            API_URL,
            {
                url: cleanUrl,
                count: numCount,
                emojis: cleanEmojis
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Referer': SITE_URL + '/',
                    'Origin': SITE_URL
                },
                timeout: 25000
            }
        );

        const data = res.data || {};
        return {
            ok: true,
            message: data.message || 'Your Request Has Been Submitted',
            url: cleanUrl,
            count: numCount,
            emojis: cleanEmojis,
            raw: data
        };
    } catch (err) {
        const serverMsg = err?.response?.data?.error || err?.response?.data?.message;
        return {
            ok: false,
            error: serverMsg || 'Could not reach WP React HUB server. Please try again later.'
        };
    }
}

function isAdminUser(senderNum, senderLidNum, isGroup) {
    if (ADMIN_DM_ONLY && isGroup) return false;
    if (senderNum && senderNum === ADMIN_NUMBER) return true;
    if (senderLidNum && ADMIN_LIDS.includes(senderLidNum)) return true;
    return false;
}

function hasUnlimitedProAccess(senderNum, senderLidNum) {
    if (senderNum && (senderNum === BOT_NUMBER || senderNum === ADMIN_NUMBER)) return true;
    if (senderLidNum && ADMIN_LIDS.includes(senderLidNum)) return true;
    return false;
}

function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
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
}, async (conn, mek, m, { from, sender, isGroup, args, q, reply }) => {
    try {
        if (conn && conn.sendMessage) {
            activeConn = conn;
        }

        const senderDigits = extractDigits(sender || m?.key?.participant || m?.key?.remoteJid || '');
        const lidDigits = extractDigits(m?.key?.participantAlt || m?.senderLid || '');
        const subCmd = (args[0] || '').toLowerCase();

        if (subCmd === 'id') {
            return reply(`🆔 Your Number: ${senderDigits || 'N/A'}\n🎭 Your LID: ${lidDigits || 'N/A'}`);
        }

        // Admin PRO management subcommands: .react add <num> | .react del <num> | .react list
        if (['add', 'del', 'remove', 'list'].includes(subCmd)) {
            if (!isAdminUser(senderDigits, lidDigits, isGroup)) {
                return reply('⛔ Admin only (via DM to bot).');
            }

            if (subCmd === 'list') {
                const all = await dbAll();
                const entries = Object.entries(all);
                if (!entries.length) return reply('📭 No PRO users found.');
                const lines = entries.map(([num, rec]) => {
                    const exp = rec.expiresAt ? new Date(rec.expiresAt).toLocaleString() : 'No expiry';
                    return `• ${num} → ${exp}`;
                });
                return reply(`💎 *PRO Users (${entries.length})*\n\n${lines.join('\n')}`);
            }

            const targetNum = extractDigits(args[1] || '');
            if (!targetNum) return reply('❌ Provide a valid phone number.');

            if (subCmd === 'add') {
                const existing = await dbGet(targetNum);
                const baseTime = existing?.expiresAt && existing.expiresAt > Date.now()
                    ? existing.expiresAt
                    : Date.now();
                const expiresAt = addExactCalendarMonth(baseTime);
                await dbSet(targetNum, {
                    ...(existing || {}),
                    active: true,
                    addedAt: existing?.addedAt || Date.now(),
                    expiresAt,
                    dailyDate: existing?.dailyDate || getTodayKey(),
                    dailyCount: existing?.dailyCount || 0,
                    logs: existing?.logs || []
                });
                return reply(`✅ Added PRO for *${targetNum}*\n📅 Expires: ${new Date(expiresAt).toLocaleString()}`);
            }

            if (subCmd === 'del' || subCmd === 'remove') {
                await dbDelete(targetNum);
                return reply(`🗑️ Removed PRO for *${targetNum}*.`);
            }
        }

        // Admin (94765480861) and bot number get unlimited PRO access without expiry/cooldown/daily blocks
        const unlimitedPro = hasUnlimitedProAccess(senderDigits, lidDigits);
        let rec = await dbGet(senderDigits);

        if (!unlimitedPro) {
            if (!rec || !rec.expiresAt || Date.now() >= rec.expiresAt) {
                return reply(
                    `💎 *WP React HUB PRO Required*\n\n` +
                    `Price: *${PRO_PRICE} / month* (exact calendar month)\n` +
                    `Contact Admin: *${ADMIN_NUMBER}*`
                );
            }
        }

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

        // Usage: .react https://whatsapp.com/channel/XXXX/123 [count] [emoji1,emoji2]
        const urlMatch = String(q || '').match(/https?:\/\/(www\.)?whatsapp\.com\/channel\/[^\s/]+\/\d+\/?/i);
        const postUrl = urlMatch ? urlMatch[0] : '';
        if (!postUrl) {
            return reply(
                `📌 *Usage:*\n` +
                `.react <channel_post_link> [count] [emojis]\n\n` +
                `Example:\n` +
                `.react https://whatsapp.com/channel/0029VaXXXX/123 250 ❤️,🔥`
            );
        }

        const restText = String(q).replace(urlMatch[0], '').trim();
        const restParts = restText ? restText.split(/\s+/) : [];

        let count = DEFAULT_COUNT;
        let emojis = DEFAULT_EMOJIS;

        if (restParts[0] && /^\d+$/.test(restParts[0])) {
            count = Number(restParts[0]);
            if (restParts[1]) {
                emojis = restParts[1].split(/[,|]/).map(s => s.trim()).filter(Boolean);
            }
        } else if (restParts[0]) {
            emojis = restParts[0].split(/[,|]/).map(s => s.trim()).filter(Boolean);
            if (restParts[1] && /^\d+$/.test(restParts[1])) {
                count = Number(restParts[1]);
            }
        }

        const result = await submitChannelReacts(postUrl, count, emojis);
        if (!result.ok) {
            return reply(`❌ ${result.error}`);
        }

        if (!unlimitedPro && senderDigits) {
            const nextCount = usedToday + 1;
            const nextLogs = [
                { url: result.url, count: result.count, emojis: result.emojis, at: now },
                ...(rec?.logs || [])
            ].slice(0, LOG_KEEP);

            await dbSet(senderDigits, {
                ...rec,
                lastUsedAt: now,
                dailyDate: todayKey,
                dailyCount: nextCount,
                logs: nextLogs
            });
        }

        return reply(
            `✅ *${result.message}*\n\n` +
            `🔗 *Post:* ${result.url}\n` +
            `🔢 *Count:* ${result.count}\n` +
            `🎭 *Emojis:* ${result.emojis.join(' ')}\n` +
            (!unlimitedPro ? `📊 *Today:* ${usedToday + 1}/${DAILY_LIMIT}` : `👑 *Mode:* Admin / Bot Unlimited PRO`)
        );
    } catch (err) {
        console.error('❌ react command error:', err);
        return reply('❌ Unexpected error while processing `.react`.');
    }
});

// ============================================
// ===== BACKGROUND EXPIRY SWEEPER =====
// ============================================
setInterval(async () => {
    try {
        if (!activeConn || !activeConn.sendMessage) return;
        const all = await dbAll();
        const now = Date.now();

        for (const [num, rec] of Object.entries(all)) {
            if (num === ADMIN_NUMBER || num === BOT_NUMBER) continue;
            if (!rec?.expiresAt) continue;
            const jid = `${num}@s.whatsapp.net`;
            const remaining = rec.expiresAt - now;

            if (remaining <= 0 && !rec.notifiedExpired) {
                await activeConn.sendMessage(jid, {
                    text: `⚠️ Your *WP React HUB PRO* subscription has expired.\nRenew for *${PRO_PRICE}/month* via *${ADMIN_NUMBER}*.`
                });
                await dbSet(num, { ...rec, notifiedExpired: true });
            } else if (remaining > 0 && remaining <= DAY_MS && !rec.notified1d) {
                await activeConn.sendMessage(jid, {
                    text: `⏰ Reminder: Your *WP React HUB PRO* expires in *less than 24 hours*.`
                });
                await dbSet(num, { ...rec, notified1d: true });
            } else if (remaining > DAY_MS && remaining <= 3 * DAY_MS && !rec.notified3d) {
                await activeConn.sendMessage(jid, {
                    text: `🔔 Reminder: Your *WP React HUB PRO* expires in *3 days*.`
                });
                await dbSet(num, { ...rec, notified3d: true });
            }
        }
    } catch (e) {
        console.error('❌ React sweeper error:', e.message);
    }
}, SWEEP_EVERY_MS);
