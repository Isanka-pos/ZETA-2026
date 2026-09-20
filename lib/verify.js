// lib/verify.js
// ─────────────────────────────────────────────────────────────
// Number verification gate.
//   • Website  : /verify  (public/verify.html) — user enters number, taps Verify
//   • API      : POST /api/verify  { number }
//   • Plugins  : const { isVerified, resolveSenderNumber, VERIFY_URL } = require('../lib/verify');
// Verified numbers are stored in MongoDB (collection: verifiedusers).
// ─────────────────────────────────────────────────────────────
const path = require('path');
const mongoose = require('mongoose');
const NodeCache = require('node-cache');
const config = require('../config');

// ── MODEL ──
const VerifiedUserSchema = new mongoose.Schema({
    number: { type: String, unique: true, required: true },
    verifiedAt: { type: Date, default: Date.now },
    // WhatsApp @lid ids linked to this number (for senders whose phone number WhatsApp hides)
    lids: { type: [String], default: [] }
});
const VerifiedUser = mongoose.models.VerifiedUser || mongoose.model('VerifiedUser', VerifiedUserSchema);

// ── VERIFY LINK (shown in the warning message) ──
// Priority: VERIFY_BASE_URL > APP_URL > Railway auto domain > PANEL_BASE_URL host > config.APP_URL > config.PANEL_BASE_URL host
function toOrigin(u) {
    try { return new URL(u).origin; } catch (_) { return ''; }
}
const BASE_URL =
    toOrigin(process.env.VERIFY_BASE_URL || '') ||
    toOrigin(process.env.APP_URL || '') ||
    (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '') ||
    toOrigin(process.env.PANEL_BASE_URL || '') ||
    toOrigin(config.APP_URL || '') ||
    toOrigin(config.PANEL_BASE_URL || '');
const VERIFY_URL = `${BASE_URL || 'https://<your-app-domain>'}/verify`;

// ── NUMBER HELPERS ──
function cleanNumber(raw) {
    let n = String(raw || '').replace(/[^0-9]/g, '');
    if (n.startsWith('00')) n = n.slice(2); // 0094... → 94...
    return n;
}
// E.164: 8–15 digits, cannot start with 0 (country code is required)
function validNumber(n) {
    return /^[1-9][0-9]{7,14}$/.test(n);
}
function jidToNumber(jid) {
    return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
}

// ── CACHE (so every command doesn't hit Mongo) ──
const cache = new NodeCache({ stdTTL: 300, checkperiod: 120, useClones: false });

async function isVerified(number) {
    const n = cleanNumber(number);
    if (!n) return false;
    const hit = cache.get(n);
    if (hit !== undefined) return hit;
    const doc = await VerifiedUser.findOne({ number: n }).select('_id').lean();
    const ok = !!doc;
    cache.set(n, ok, ok ? 300 : 20);
    return ok;
}

async function verifyNumber(number) {
    const n = cleanNumber(number);
    let already = false;
    try {
        // upsert: returns the old doc if it existed, null if it was just created
        const prev = await VerifiedUser.findOneAndUpdate(
            { number: n },
            { $setOnInsert: { verifiedAt: new Date() } },
            { upsert: true }
        ).lean();
        already = !!prev;
    } catch (e) {
        if (e && e.code === 11000) already = true; // two taps at once
        else throw e;
    }
    cache.set(n, true, 300);
    return { number: n, already };
}

// Is this @lid user linked to a verified number?
async function isLidVerified(lidUser) {
    const u = jidToNumber(lidUser);
    if (!u) return false;
    const ck = `lid:${u}`;
    const hit = cache.get(ck);
    if (hit !== undefined) return hit;
    const doc = await VerifiedUser.findOne({ lids: u }).select('_id').lean();
    const ok = !!doc;
    cache.set(ck, ok, ok ? 300 : 20);
    return ok;
}

// Link an @lid user to an ALREADY verified number. Returns false if that number isn't verified.
async function linkLid(number, lidUser) {
    const n = cleanNumber(number);
    const u = jidToNumber(lidUser);
    if (!n || !u) return false;
    const doc = await VerifiedUser.findOneAndUpdate({ number: n }, { $addToSet: { lids: u } }).lean();
    if (!doc) return false; // number not verified on the website
    cache.set(`lid:${u}`, true, 300);
    return true;
}

// ── SENDER → PHONE NUMBER ──
// Newer WhatsApp accounts arrive as "<id>@lid" (mostly in groups). We try to map
// that back to the real phone number. Returns null when it can't be resolved.
function pnFromParticipants(participants, sender) {
    const su = jidToNumber(sender);
    if (!su || !Array.isArray(participants)) return null;
    for (const p of participants) {
        if (!p || typeof p !== 'object') continue;
        if (jidToNumber(p.id) !== su && jidToNumber(p.lid) !== su) continue;
        const pn = [p.phoneNumber, p.jid, p.pn, p.id].find(j => typeof j === 'string' && j.endsWith('@s.whatsapp.net'));
        if (pn) return jidToNumber(pn);
    }
    return null;
}

async function resolveSenderNumber(conn, mek, sender, participants) {
    const s = String(sender || '');
    if (!s.endsWith('@lid')) return jidToNumber(s);

    // 1) PN that WhatsApp attached to the message itself
    const key = (mek && mek.key) || {};
    const alt = [key.participantAlt, key.remoteJidAlt, key.participantPn, key.senderPn, mek && mek.participantPn]
        .find(j => typeof j === 'string' && j.endsWith('@s.whatsapp.net'));
    if (alt) return jidToNumber(alt);

    // 2) group metadata (participants carry { id: lid, phoneNumber })
    const fromGroup = pnFromParticipants(participants, s);
    if (fromGroup) return fromGroup;

    // 3) Baileys' stored LID → PN mapping
    try {
        const map = conn && conn.signalRepository && conn.signalRepository.lidMapping;
        if (map && typeof map.getPNForLID === 'function') {
            const pn = await map.getPNForLID(s);
            if (pn) return jidToNumber(pn);
        }
    } catch (_) { /* fall through */ }
    return null; // phone number hidden / unknown
}

// ── RATE LIMIT (per IP, in memory) ──
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 20;
const hits = new Map();
function clientIp(req) {
    const xf = req.headers['x-forwarded-for'];
    return (xf ? String(xf).split(',')[0].trim() : (req.socket && req.socket.remoteAddress)) || 'unknown';
}
function rateLimited(ip) {
    const now = Date.now();
    let h = hits.get(ip);
    if (!h || h.reset <= now) { h = { count: 0, reset: now + RATE_WINDOW_MS }; hits.set(ip, h); }
    h.count++;
    return h.count > RATE_MAX;
}
setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
}, 5 * 60 * 1000).unref();

// ── ROUTES ──
function registerRoutes(app) {
    app.get('/verify', (req, res) => {
        res.sendFile(path.join(__dirname, '..', 'public', 'verify.html'));
    });

    app.post('/api/verify', async (req, res) => {
        if (rateLimited(clientIp(req))) {
            return res.status(429).json({ success: false, error: 'Too many attempts. ටිකක් ඉඳලා ආයෙ try කරන්න.' });
        }
        const n = cleanNumber(req.body && req.body.number);
        if (!validNumber(n)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid number. Country code එක්ක දාන්න (0 න් පටන් ගන්න එපා). e.g. 94771234567'
            });
        }
        try {
            const r = await verifyNumber(n);
            return res.json({ success: true, number: r.number, already: r.already });
        } catch (e) {
            console.error('❌ /api/verify error:', e.message);
            return res.status(500).json({ success: false, error: 'Server error. ටිකක් ඉඳලා ආයෙ try කරන්න.' });
        }
    });
}

module.exports = {
    VerifiedUser,
    VERIFY_URL,
    cleanNumber,
    validNumber,
    jidToNumber,
    isVerified,
    isLidVerified,
    linkLid,
    verifyNumber,
    resolveSenderNumber,
    registerRoutes
};

