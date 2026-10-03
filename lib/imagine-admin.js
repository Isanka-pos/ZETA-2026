// imagine-admin.js — ADMIN-ONLY web panel for the .imagine PRO plugin (plugins2/IMAGINE.js)
//
// Mounted in pair.js:
//
//     app.use('/imagine', require('./lib/imagine-admin')({ getConn }));
//
// Open  https://<your-app>/imagine  and enter the admin key.
//
// Admin key (first one that is set wins):
//   IMAGINE_ADMIN_KEY  →  ADMIN_KEY (env)  →  config.ADMIN_KEY   (same key as /dashboard)
//
// Options: require('./lib/imagine-admin')({ adminKey, plugin, pluginPath, htmlFile, getConn })
//   getConn: () => baileysSocket   (lets the panel send WhatsApp DMs / broadcasts even before
//                                   anyone has used .imagine since the last restart)

'use strict';

const express = require('express');
const crypto = require('crypto');
const path = require('path');

const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRING_MS = 3 * DAY_MS;
const MAX_FAILS = 8;                  // wrong keys allowed per IP …
const LOCK_MS = 15 * 60 * 1000;       // … before that IP is locked for 15 minutes
const BROADCAST_GAP_MS = 1500;        // delay between broadcast DMs (anti-ban)
const BROADCAST_MAX = 500;

module.exports = function imagineAdmin(opts = {}) {
    const imagine = opts.plugin || require(opts.pluginPath || '../plugins2/IMAGINE.js');
    if (!imagine || !imagine.store || !imagine.addPro) {
        throw new Error('imagine-admin: plugins2/IMAGINE.js must export { store, addPro, ... }');
    }
    const { store, addPro, dm, normalizeNumber, usedToday, limitOf, setConn } = imagine;
    const CFG = imagine.config;
    const PRICE_NUM = CFG.PRO_PRICE_NUM || parseInt(String(CFG.PRO_PRICE).replace(/\D/g, ''), 10) || 80;
    const htmlFile = opts.htmlFile || path.join(__dirname, 'imagine-admin.html');

    let appConfig = {};
    try { appConfig = require('../config'); } catch (_) {}
    const getKey = () =>
        opts.adminKey || process.env.IMAGINE_ADMIN_KEY || process.env.ADMIN_KEY || appConfig.ADMIN_KEY || '';

    const router = express.Router();

    // ---------- security headers ----------
    router.use((req, res, next) => {
        res.set({
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
            'X-Frame-Options': 'DENY',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer'
        });
        next();
    });
    router.use(express.json({ limit: '20kb' }));

    // ---------- auth (constant-time key check + brute-force lockout) ----------
    const sha = s => crypto.createHash('sha256').update(String(s)).digest();
    const keyOk = (provided, real) => crypto.timingSafeEqual(sha(provided), sha(real));

    // Last X-Forwarded-For entry = the address your host's proxy actually saw (can't be spoofed by the client)
    function clientIp(req) {
        const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
        return xff.length ? xff[xff.length - 1] : (req.socket && req.socket.remoteAddress) || 'unknown';
    }

    const fails = new Map();
    const sweepFails = setInterval(() => {
        const now = Date.now();
        for (const [ip, f] of fails) if (now - f.first > LOCK_MS && f.lockedUntil < now) fails.delete(ip);
    }, 10 * 60 * 1000);
    if (sweepFails.unref) sweepFails.unref();

    const sleep = ms => new Promise(r => setTimeout(r, ms));

    function syncConn() {
        try {
            if (typeof opts.getConn === 'function') {
                const c = opts.getConn();
                if (c && typeof c.sendMessage === 'function') setConn(c);
            } else if (!(imagine.hasConn && imagine.hasConn()) && global.conn && typeof global.conn.sendMessage === 'function') {
                setConn(global.conn);
            }
        } catch (_) {}
    }

    async function auth(req, res, next) {
        const real = getKey();
        if (!real) {
            return res.status(503).json({ success: false, error: 'Admin key not configured. Set ADMIN_KEY (or IMAGINE_ADMIN_KEY) on the server.' });
        }
        const ip = clientIp(req);
        const now = Date.now();
        let f = fails.get(ip);
        if (f && f.lockedUntil > now) {
            const mins = Math.ceil((f.lockedUntil - now) / 60000);
            return res.status(429).json({ success: false, error: `Too many wrong attempts. Try again in ${mins} min.` });
        }
        if (!keyOk(req.get('x-admin-key') || '', real)) {
            if (!f || now - f.first > LOCK_MS) f = { n: 0, first: now, lockedUntil: 0 };
            f.n++;
            if (f.n >= MAX_FAILS) f.lockedUntil = now + LOCK_MS;
            fails.set(ip, f);
            await sleep(500);            // slows down guessing, even across many IPs
            return res.status(401).json({ success: false, error: 'Invalid key.' });
        }
        fails.delete(ip);
        syncConn();
        next();
    }

    const wrap = fn => (req, res) =>
        Promise.resolve(fn(req, res)).catch(e => {
            console.error('❌ imagine-admin error:', e && e.message);
            res.status(500).json({ success: false, error: 'Server error' });
        });

    // ---------- helpers ----------
    const isProtected = n => n === CFG.ADMIN_NUMBER || n === CFG.BOT_NUMBER;

    function cleanNumber(raw) {
        const n = normalizeNumber(String(raw || ''));
        return /^\d{9,20}$/.test(n) ? n : null;
    }

    function statusOf(rec, now) {
        if (rec.banned) return 'banned';
        if (!rec.expiry) return 'none';
        const left = rec.expiry - now;
        if (left <= 0) return 'expired';
        return left <= EXPIRING_MS ? 'expiring' : 'active';
    }

    const revenueOf = rec => (typeof rec.revenue === 'number' ? rec.revenue : (rec.paidMonths || 0) * PRICE_NUM);

    function summarize(number, rec, now) {
        return {
            number,
            status: statusOf(rec, now),
            banned: !!rec.banned,
            expiry: rec.expiry || 0,
            addedAt: rec.addedAt || 0,
            paidMonths: rec.paidMonths || 0,
            revenue: revenueOf(rec),
            uses: rec.uses || 0,
            lastUsed: rec.lastUsed || 0,
            today: usedToday(rec),
            dailyLimit: limitOf(rec),
            customLimit: !!(parseInt(rec.dailyLimit, 10) > 0),
            note: rec.note || ''
        };
    }

    const botConnected = () => !!(imagine.hasConn && imagine.hasConn());

    // ---------- page ----------
    router.get('/', (req, res) => {
        res.type('html').sendFile(htmlFile, err => {
            if (err && !res.headersSent) res.status(500).send('imagine-admin.html not found next to imagine-admin.js');
        });
    });

    // ---------- API (all require the admin key) ----------
    router.get('/api/ping', auth, (req, res) =>
        res.json({ success: true, botConnected: botConnected(), config: CFG }));

    router.get('/api/overview', auth, wrap(async (req, res) => {
        const db = await store.dbAll();
        const now = Date.now();
        const o = { active: 0, expiring: 0, expired: 0, banned: 0, paidMonths: 0, uses: 0, today: 0, revenue: 0, total: 0 };
        const byMonth = {};
        const dayKey = ts => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' }).slice(0, 7);
        for (const rec of Object.values(db)) {
            const st = statusOf(rec, now);
            o.total++;
            if (st === 'active') o.active++;
            else if (st === 'expiring') { o.active++; o.expiring++; }
            else if (st === 'expired') o.expired++;
            else if (st === 'banned') o.banned++;
            o.paidMonths += rec.paidMonths || 0;
            o.uses += rec.uses || 0;
            o.today += usedToday(rec);
            o.revenue += revenueOf(rec);
            for (const p of rec.payments || []) {
                const k = dayKey(p.at);
                byMonth[k] = (byMonth[k] || 0) + (p.amount || 0);
            }
        }
        // last 6 calendar months (Asia/Colombo), oldest → newest
        const months = [];
        const base = new Date(dayKey(now) + '-01T00:00:00Z');
        for (let i = 5; i >= 0; i--) {
            const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - i, 1));
            const k = d.toISOString().slice(0, 7);
            months.push({ month: k, amount: byMonth[k] || 0 });
        }
        res.json({
            success: true, ...o,
            revenueByMonth: months,
            storage: store.getModel() ? 'MongoDB' : 'JSON file',
            botConnected: botConnected(),
            config: CFG
        });
    }));

    router.get('/api/users', auth, wrap(async (req, res) => {
        const db = await store.dbAll();
        const now = Date.now();
        const users = Object.entries(db).map(([n, rec]) => summarize(n, rec, now));
        res.json({ success: true, users });
    }));

    router.get('/api/user', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.query.number);
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        const rec = await store.dbGet(number);
        if (!rec) return res.status(404).json({ success: false, error: 'User not found.' });
        res.json({
            success: true,
            user: { ...summarize(number, rec, Date.now()), log: rec.log || [], payments: rec.payments || [] }
        });
    }));

    router.post('/api/grant', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        if (!number) return res.status(400).json({ success: false, error: 'Enter a valid number, e.g. 947XXXXXXXX.' });
        if (isProtected(number)) {
            return res.status(400).json({ success: false, error: 'That number already has permanent PRO.' });
        }

        const months = parseInt(req.body.months, 10) || 0;
        const days = parseInt(req.body.days, 10) || 0;
        if (!((months >= 1 && months <= 24 && !days) || (days >= 1 && days <= 365 && !months))) {
            return res.status(400).json({ success: false, error: 'Choose 1–24 months or 1–365 days.' });
        }

        // optional custom amount (discount / free). Empty → default price × months (trial days = 0)
        let amount;
        if (req.body.amount !== undefined && req.body.amount !== null && req.body.amount !== '') {
            amount = Number(req.body.amount);
            if (!Number.isFinite(amount) || amount < 0 || amount > 100000) {
                return res.status(400).json({ success: false, error: 'Amount must be a number between 0 and 100000.' });
            }
        }

        const existing = await store.dbGet(number);
        if (existing && existing.banned) {
            return res.status(400).json({ success: false, error: 'This user is banned. Unban them first, then grant PRO.' });
        }

        const rec = await addPro(number, months, days, amount);
        let delivered = false;
        if (req.body.notify) {
            const label = days ? `${days} day(s)` : `${months} month(s)`;
            delivered = await dm(number,
                `🎉 *ᴘʀᴏ ᴀᴄᴛɪᴠᴀᴛᴇᴅ!*\n━━━━━━━━━━━━━━━\n\n` +
                `ඔයාගේ *imagine PRO* plan එක activate වුණා ✅\n` +
                `📅 Duration: *${label}*\n` +
                `⏳ Expires: *${imagine.fmtDate(rec.expiry)}*\n\n` +
                `Help: ${appConfig.PREFIX || '.'}imagine\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }
        res.json({ success: true, number, expiry: rec.expiry, delivered });
    }));

    router.post('/api/revoke', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        const done = await store.dbDel(number);
        if (!done) return res.status(404).json({ success: false, error: 'User not found.' });
        res.json({ success: true });
    }));

    router.post('/api/ban', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        if (isProtected(number)) return res.status(400).json({ success: false, error: 'You cannot ban this number.' });
        const rec = (await store.dbGet(number)) || { expiry: 0, log: [] };
        rec.banned = true;
        await store.dbSet(number, rec);
        res.json({ success: true });
    }));

    router.post('/api/unban', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        const rec = await store.dbGet(number);
        if (!rec) return res.status(404).json({ success: false, error: 'User not found.' });
        rec.banned = false;
        await store.dbSet(number, rec);
        res.json({ success: true });
    }));

    router.post('/api/reset-today', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        const rec = await store.dbGet(number);
        if (!rec) return res.status(404).json({ success: false, error: 'User not found.' });
        rec.dayCount = 0;
        await store.dbSet(number, rec);
        res.json({ success: true });
    }));

    // custom per-user daily limit (0 / empty = back to default)
    router.post('/api/set-limit', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        const limit = parseInt(req.body.limit, 10) || 0;
        if (limit < 0 || limit > 1000) return res.status(400).json({ success: false, error: 'Limit must be 0–1000 (0 = default).' });
        const rec = await store.dbGet(number);
        if (!rec) return res.status(404).json({ success: false, error: 'User not found.' });
        rec.dailyLimit = limit;
        await store.dbSet(number, rec);
        res.json({ success: true, dailyLimit: limitOf(rec) });
    }));

    router.post('/api/note', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        const rec = await store.dbGet(number);
        if (!rec) return res.status(404).json({ success: false, error: 'User not found.' });
        rec.note = String((req.body && req.body.note) || '').slice(0, 200);
        await store.dbSet(number, rec);
        res.json({ success: true });
    }));

    // ---------- WhatsApp DM / broadcast ----------
    router.post('/api/message', auth, wrap(async (req, res) => {
        const number = cleanNumber(req.body && req.body.number);
        const text = String((req.body && req.body.text) || '').trim();
        if (!number) return res.status(400).json({ success: false, error: 'Invalid number.' });
        if (!text || text.length > 1000) return res.status(400).json({ success: false, error: 'Message must be 1–1000 characters.' });
        if (!botConnected()) return res.status(503).json({ success: false, error: 'Bot is not connected yet — try again in a moment.' });
        const delivered = await dm(number, text);
        res.json({ success: true, delivered });
    }));

    const bc = { running: false, total: 0, sent: 0, failed: 0, startedAt: 0, finishedAt: 0 };

    router.post('/api/broadcast', auth, wrap(async (req, res) => {
        const text = String((req.body && req.body.text) || '').trim();
        const audience = String((req.body && req.body.audience) || 'active');
        if (!text || text.length > 1000) return res.status(400).json({ success: false, error: 'Message must be 1–1000 characters.' });
        if (!['active', 'expiring', 'expired'].includes(audience)) {
            return res.status(400).json({ success: false, error: 'Audience must be active, expiring or expired.' });
        }
        if (bc.running) return res.status(409).json({ success: false, error: 'A broadcast is already running.' });
        if (!botConnected()) return res.status(503).json({ success: false, error: 'Bot is not connected yet — try again in a moment.' });

        const db = await store.dbAll();
        const now = Date.now();
        const targets = Object.entries(db)
            .filter(([, rec]) => {
                const st = statusOf(rec, now);
                if (audience === 'active') return st === 'active' || st === 'expiring';
                return st === audience;
            })
            .map(([n]) => n)
            .slice(0, BROADCAST_MAX);
        if (!targets.length) return res.status(404).json({ success: false, error: 'No users in that group.' });

        Object.assign(bc, { running: true, total: targets.length, sent: 0, failed: 0, startedAt: now, finishedAt: 0 });
        res.json({ success: true, queued: targets.length });

        (async () => {
            for (const n of targets) {
                const ok = await dm(n, text).catch(() => false);
                if (ok) bc.sent++; else bc.failed++;
                await sleep(BROADCAST_GAP_MS);
            }
            bc.running = false;
            bc.finishedAt = Date.now();
        })();
    }));

    router.get('/api/broadcast/status', auth, (req, res) => res.json({ success: true, ...bc }));

    // ---------- errors (bad JSON etc.) ----------
    router.use((err, req, res, next) => {
        if (res.headersSent) return next(err);
        res.status(400).json({ success: false, error: 'Bad request' });
    });

    return router;
};
