// treact-admin.js — ADMIN-ONLY web panel for the treact PRO plugin
//
// Mount it in the Express server your bot already runs (same place your dashboard routes live):
//
//     app.use('/treact', require('./treact-admin')());
//
// Then open  https://<your-app>/treact  and enter the admin key.
//
// Admin key: DEFAULT_KEY below. To change it without editing code, set the env var
//   TREACT_ADMIN_KEY   (if set, it is used instead of DEFAULT_KEY)
//
// Files (put treact-admin.js + treact-admin.html in the project root, next to plugins/):
//   plugins/treact.js  (updated version — exports the PRO store)
//   treact-admin.js    (this file)
//   treact-admin.html  (the page)
//
// Options: require('./treact-admin')({ adminKey, pluginPath, htmlFile, getConn })
//   getConn: () => baileysSocket   (optional — lets the panel send WhatsApp DMs even before
//                                   anyone has used .treact since the last restart.
//                                   If omitted, global.conn is used when it exists.)

'use strict';

const express = require('express');
const crypto = require('crypto');
const path = require('path');

const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRING_MS = 3 * DAY_MS;
const DEFAULT_KEY = 'Isanka#000';    // admin key for the panel
const MAX_FAILS = 8;                 // wrong keys allowed per IP …
const LOCK_MS = 15 * 60 * 1000;      // … before that IP is locked for 15 minutes

module.exports = function treactAdmin(opts = {}) {
    const treact = opts.plugin || require(opts.pluginPath || './plugins/treact.js');
    if (!treact || !treact.store || !treact.addPro) {
        throw new Error('treact-admin: plugins/treact.js must be the updated version that exports { store, addPro, ... }');
    }
    const { store, addPro, dm, normalizeNumber, usedToday, setConn } = treact;
    const CFG = treact.config;
    const PRICE_NUM = parseInt(String(CFG.PRO_PRICE).replace(/\D/g, ''), 10) || 100;
    const htmlFile = opts.htmlFile || path.join(__dirname, 'treact-admin.html');

    const getKey = () => opts.adminKey || process.env.TREACT_ADMIN_KEY || DEFAULT_KEY;

    const router = express.Router();

    // ---------- security headers ----------
    router.use((req, res, next) => {
        res.set({
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
            'X-Frame-Options': 'DENY',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'no-referrer',
            'X-Treact-Panel': '1'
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

    async function auth(req, res, next) {
        const real = getKey();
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
        try {
            if (typeof opts.getConn === 'function') {
                const c = opts.getConn();
                if (c && typeof c.sendMessage === 'function') setConn(c);
            } else if (!(treact.hasConn && treact.hasConn()) && global.conn && typeof global.conn.sendMessage === 'function') {
                setConn(global.conn);      // fallback only when the plugin has no connection yet
            }
        } catch (_) {}
        next();
    }

    const wrap = fn => (req, res) =>
        Promise.resolve(fn(req, res)).catch(e => {
            console.error('❌ treact-admin error:', e && e.message);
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

    function summarize(number, rec, now) {
        return {
            number,
            status: statusOf(rec, now),
            banned: !!rec.banned,
            expiry: rec.expiry || 0,
            addedAt: rec.addedAt || 0,
            paidMonths: rec.paidMonths || 0,
            uses: rec.uses || 0,
            lastUsed: rec.lastUsed || 0,
            today: usedToday(rec),
            dailyLimit: CFG.DAILY_LIMIT
        };
    }

    // ---------- page ----------
    router.get('/', (req, res) => {
        res.type('html').sendFile(htmlFile, err => {
            if (err && !res.headersSent) res.status(500).send('treact-admin.html not found next to treact-admin.js');
        });
    });

    // ---------- API (all require the admin key) ----------
    router.get('/api/ping', auth, (req, res) => res.json({ success: true }));

    router.get('/api/overview', auth, wrap(async (req, res) => {
        const db = await store.dbAll();
        const now = Date.now();
        const o = { active: 0, expiring: 0, expired: 0, banned: 0, paidMonths: 0, uses: 0, today: 0 };
        for (const rec of Object.values(db)) {
            const st = statusOf(rec, now);
            if (st === 'active') o.active++;
            else if (st === 'expiring') { o.active++; o.expiring++; }
            else if (st === 'expired') o.expired++;
            else if (st === 'banned') o.banned++;
            o.paidMonths += rec.paidMonths || 0;
            o.uses += rec.uses || 0;
            o.today += usedToday(rec);
        }
        res.json({
            success: true, ...o,
            revenue: o.paidMonths * PRICE_NUM,
            storage: store.getModel() ? 'MongoDB' : 'JSON file'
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
        res.json({ success: true, user: { ...summarize(number, rec, Date.now()), log: rec.log || [] } });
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

        const existing = await store.dbGet(number);
        if (existing && existing.banned) {
            return res.status(400).json({ success: false, error: 'This user is banned. Unban them first, then grant PRO.' });
        }

        const rec = await addPro(number, months, days);
        let delivered = false;
        if (req.body.notify) {
            const label = days ? `${days} day(s)` : `${months} month(s)`;
            delivered = await dm(number,
                `🎉 *ᴘʀᴏ ᴀᴄᴛɪᴠᴀᴛᴇᴅ!*\n━━━━━━━━━━━━━━━\n\n` +
                `ඔයාගේ *treact PRO* plan එක activate වුණා ✅\n` +
                `📅 Duration: *${label}*\n` +
                `⏳ Expires: *${treact.fmtDate(rec.expiry)}*\n\n` +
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

    // ---------- errors (bad JSON etc.) ----------
    router.use((err, req, res, next) => {
        if (res.headersSent) return next(err);
        res.status(400).json({ success: false, error: 'Bad request' });
    });

    return router;
};
