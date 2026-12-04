// lib/gems.js
// ─────────────────────────────────────────────────────────────────────────────
// 💎 GEM wallet + BOOST limits + single-use orders   (used by plugins2/BOOST.js
//    and lib/gem-admin.js)
//
// Anti-abuse design (why "bypass / hack" wont work):
//   • Wallet is keyed by the SENDER's number taken from the WhatsApp message
//     (mek.key) — never from text the user typed.
//   • Gems are only ever ADDED by the platform owner (command) or the admin
//     panel (secret key). There is no user→user transfer, no public "add".
//   • Spending is ONE atomic Mongo update ({gems:{$gte:cost}} + $inc), so two
//     fast taps / parallel requests can never spend the same gems twice or
//     push the balance below 0.
//   • Daily limits are ONE atomic counter per (channel, kind). The slot is
//     claimed BEFORE any work starts, so spamming cannot race past the cap.
//   • Paid orders use a random single-use token stored only in server memory
//     (bound to the user + channel + price, 3 min TTL). Typing ".bok <guess>"
//     or forwarding an old button cannot confirm someone else's order.
//   • Per-user lock + cooldown + daily order cap.
//   • Every gem change is written to an audit ledger (GemTx).
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const mongoose = require('mongoose');
const crypto = require('crypto');

const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : d; };

// ── 🔧 Prices / limits (change here OR with env vars) ────────────────────────
const CONFIG = {
    // gems per ONE boost run
    COST: {
        follow:   int(process.env.BOOST_COST_FOLLOW, 100),
        question: int(process.env.BOOST_COST_QUESTION, 5),
        react:    int(process.env.BOOST_COST_REACT, 0),    // free (limited per day)
        poll:     int(process.env.BOOST_COST_POLL, 0)      // free (limited per day)
    },
    // max sessions used by ONE boost run  (user can ask for fewer, never more)
    SIZE: {
        follow:   int(process.env.BOOST_SIZE_FOLLOW, 50),
        question: int(process.env.BOOST_SIZE_QUESTION, 30),
        react:    int(process.env.BOOST_SIZE_REACT, 50),
        poll:     int(process.env.BOOST_SIZE_POLL, 50)
    },
    // free kinds: max boost runs per channel per 24h, then locked until the 24h window ends
    DAILY_LIMIT: {
        poll:  int(process.env.BOOST_LIMIT_POLL, 10)
        // follow / question are paid → no daily cap (gems are the limit)
        // react is limited PER USER instead (REACT.USER_DAILY below)
    },
    // 🌐 React Boost = external web API (reactions do not use the users' linked numbers)
    REACT: {
        USER_DAILY: int(process.env.BOOST_REACT_USER_DAILY, 5),   // uses per user per 24h
        DEFAULT_COUNT: int(process.env.BOOST_REACT_COUNT, 100),   // reactions when the user gives no number
        MAX_COUNT: int(process.env.BOOST_REACT_MAX, 500)          // max reactions per use
    },
    WINDOW_MS: 24 * 60 * 60 * 1000,
    USER_COOLDOWN_MS: int(process.env.BOOST_USER_COOLDOWN_SEC, 20) * 1000,
    USER_DAILY_ORDERS: int(process.env.BOOST_USER_DAILY_ORDERS, 40),
    ORDER_TTL_MS: 3 * 60 * 1000,
    MAX_GRANT: int(process.env.GEM_MAX_GRANT, 100000),      // safety cap per single grant
    WELCOME_GEMS: int(process.env.BOOST_WELCOME_GEMS, 500)  // 🎁 free gems for every NEW user, once (0 = off)
};

// ── Models ───────────────────────────────────────────────────────────────────
const GemSchema = new mongoose.Schema({
    number: { type: String, unique: true, index: true },
    gems:   { type: Number, default: 0, min: 0 },
    spent:  { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});
const Gem = mongoose.models.Gem || mongoose.model('Gem', GemSchema);

const GemTxSchema = new mongoose.Schema({
    number: { type: String, index: true },
    delta:  Number,
    balance: Number,
    reason: String,
    by:     String,
    at:     { type: Date, default: Date.now, index: true }
});
const GemTx = mongoose.models.GemTx || mongoose.model('GemTx', GemTxSchema);

const WindowSchema = new mongoose.Schema({
    channel: String,
    kind:    String,
    start:   Number,
    count:   { type: Number, default: 0 }
});
WindowSchema.index({ channel: 1, kind: 1 }, { unique: true });
const BoostWindow = mongoose.models.BoostWindow || mongoose.model('BoostWindow', WindowSchema);

const BoostLogSchema = new mongoose.Schema({
    number: String, kind: String, channel: String, post: String,
    requested: Number, ok: Number, failed: Number, cost: Number,
    at: { type: Date, default: Date.now, index: true }
});
const BoostLog = mongoose.models.BoostLog || mongoose.model('BoostLog', BoostLogSchema);

const OptOutSchema = new mongoose.Schema({ sessionId: { type: String, unique: true } });
const BoostOptOut = mongoose.models.BoostOptOut || mongoose.model('BoostOptOut', OptOutSchema);

// ── helpers ──────────────────────────────────────────────────────────────────
const digits = (v) => String(v || '').replace(/[^0-9]/g, '');
const asAmount = (v) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 && n <= CONFIG.MAX_GRANT ? n : null;
};

// ── wallet ───────────────────────────────────────────────────────────────────
async function balance(number) {
    const n = digits(number);
    if (!n) return 0;
    const d = await Gem.findOne({ number: n }).lean();
    return d ? d.gems : 0;
}

/**
 * 🎁 Welcome bonus: a number that has no wallet yet gets CONFIG.WELCOME_GEMS, exactly once.
 * One atomic upsert ($setOnInsert) → two parallel commands can never give it twice, and a number that
 * already has a wallet (old user / admin grant) is never touched.
 * returns the amount given (0 = not a new user / bonus off).
 */
async function ensureWelcome(number) {
    const n = digits(number);
    const amount = CONFIG.WELCOME_GEMS;
    if (!amount || !n || n.length < 7 || n.length > 16) return 0;
    try {
        const r = await Gem.findOneAndUpdate(
            { number: n },
            { $setOnInsert: { number: n, gems: amount, spent: 0, createdAt: new Date() } },
            { upsert: true, new: true, includeResultMetadata: true }
        );
        const created = !!(r && r.lastErrorObject && r.lastErrorObject.updatedExisting === false);
        if (!created) return 0;
        await GemTx.create({ number: n, delta: amount, balance: amount, reason: 'welcome-bonus', by: 'system' }).catch(() => {});
        return amount;
    } catch (e) {
        if (!(e && e.code === 11000)) console.error('[GEMS] welcome bonus error:', e && e.message);   // 11000 = lost a race, someone else created it
        return 0;
    }
}

async function grant(number, amount, by = 'admin', reason = 'grant') {
    const n = digits(number);
    const a = asAmount(amount);
    if (!n || n.length < 7 || n.length > 16) throw new Error('invalid number');
    if (!a) throw new Error(`amount must be a whole number 1-${CONFIG.MAX_GRANT}`);
    const d = await Gem.findOneAndUpdate({ number: n }, { $inc: { gems: a } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    await GemTx.create({ number: n, delta: a, balance: d.gems, reason, by: String(by).slice(0, 60) });
    return d.gems;
}

/** take gems away (admin correction). Never goes below 0. */
async function take(number, amount, by = 'admin', reason = 'take') {
    const n = digits(number);
    const a = asAmount(amount);
    if (!n || !a) throw new Error('invalid number / amount');
    const d = await Gem.findOneAndUpdate({ number: n, gems: { $gte: a } }, { $inc: { gems: -a } }, { new: true });
    if (!d) throw new Error('user has fewer gems than that');
    await GemTx.create({ number: n, delta: -a, balance: d.gems, reason, by: String(by).slice(0, 60) });
    return d.gems;
}

/** atomic spend. returns new balance, or null if not enough gems. */
async function spend(number, amount, reason) {
    const n = digits(number);
    if (!n || !Number.isInteger(amount) || amount <= 0) return null;
    const d = await Gem.findOneAndUpdate(
        { number: n, gems: { $gte: amount } },
        { $inc: { gems: -amount, spent: amount } },
        { new: true }
    );
    if (!d) return null;
    await GemTx.create({ number: n, delta: -amount, balance: d.gems, reason: reason || 'spend', by: 'system' }).catch(() => {});
    return d.gems;
}

async function refund(number, amount, reason) {
    const n = digits(number);
    if (!n || !Number.isInteger(amount) || amount <= 0) return;
    const d = await Gem.findOneAndUpdate({ number: n }, { $inc: { gems: amount, spent: -amount } }, { new: true });
    if (d) await GemTx.create({ number: n, delta: amount, balance: d.gems, reason: reason || 'refund', by: 'system' }).catch(() => {});
}

async function history(number, limit = 10) {
    return GemTx.find({ number: digits(number) }).sort({ at: -1 }).limit(limit).lean();
}

async function topHolders(limit = 50) {
    return Gem.find({}).sort({ gems: -1 }).limit(limit).lean();
}

// ── daily windows (per channel + kind) ───────────────────────────────────────
/**
 * Atomically claim ONE run. {ok:true,used,left} or {ok:false,unlockAt}
 * `scope` can be a channel jid, or "user:<number>" for per-user caps.
 */
async function claimSlot(scope, kind, limit, windowMs = CONFIG.WINDOW_MS) {
    const now = Date.now();
    // 1) window finished → reset it
    await BoostWindow.updateOne({ channel: scope, kind, start: { $lte: now - windowMs } }, { $set: { start: now, count: 0 } });
    // 2) make sure it exists (unique index → ignore the race)
    await BoostWindow.updateOne({ channel: scope, kind }, { $setOnInsert: { start: now, count: 0 } }, { upsert: true }).catch(() => {});
    // 3) take a slot only if under the limit
    const w = await BoostWindow.findOneAndUpdate({ channel: scope, kind, count: { $lt: limit } }, { $inc: { count: 1 } }, { new: true });
    if (w) return { ok: true, used: w.count, left: Math.max(0, limit - w.count), unlockAt: w.start + windowMs };
    const cur = await BoostWindow.findOne({ channel: scope, kind }).lean();
    return { ok: false, unlockAt: (cur ? cur.start : now) + windowMs };
}

async function releaseSlot(scope, kind) {
    await BoostWindow.updateOne({ channel: scope, kind, count: { $gt: 0 } }, { $inc: { count: -1 } }).catch(() => {});
}

async function slotStatus(scope, kind, limit, windowMs = CONFIG.WINDOW_MS) {
    const now = Date.now();
    const w = await BoostWindow.findOne({ channel: scope, kind }).lean();
    if (!w || now - w.start >= windowMs) return { used: 0, left: limit, unlockAt: null };
    return { used: w.count, left: Math.max(0, limit - w.count), unlockAt: w.start + windowMs };
}

// ── single-use orders (memory only) ──────────────────────────────────────────
const orders = new Map();   // token -> order
function newOrder(o) {
    for (const [t, v] of orders) if (v.exp < Date.now()) orders.delete(t);
    for (const [t, v] of orders) if (v.number === o.number) orders.delete(t);   // only ONE open order per user
    const token = crypto.randomBytes(5).toString('hex');
    orders.set(token, { ...o, exp: Date.now() + CONFIG.ORDER_TTL_MS });
    return token;
}
/** takes the order out (single use). null if missing / expired / belongs to someone else */
function takeOrder(token, number) {
    const o = orders.get(String(token || '').toLowerCase());
    if (!o) return null;
    if (o.exp < Date.now()) { orders.delete(token); return null; }
    if (o.number !== digits(number)) return null;      // someone else's token → untouched
    orders.delete(token);
    return o;
}
function dropOrder(token, number) {
    const o = orders.get(String(token || '').toLowerCase());
    if (o && o.number === digits(number)) { orders.delete(token); return true; }
    return false;
}

// ── per-user lock / cooldown ─────────────────────────────────────────────────
const busy = new Set();
const lastRun = new Map();
function lockUser(number) {
    const n = digits(number);
    if (busy.has(n)) return { ok: false, why: 'busy' };
    const wait = (lastRun.get(n) || 0) + CONFIG.USER_COOLDOWN_MS - Date.now();
    if (wait > 0) return { ok: false, why: 'cooldown', waitMs: wait };
    busy.add(n);
    return { ok: true };
}
function unlockUser(number, ran = true) {
    const n = digits(number);
    busy.delete(n);
    if (ran) {
        lastRun.set(n, Date.now());
        if (lastRun.size > 5000) lastRun.delete(lastRun.keys().next().value);
    }
}

// ── logs ─────────────────────────────────────────────────────────────────────
const logBoost = (d) => BoostLog.create(d).catch(() => {});
const recentBoosts = (limit = 50) => BoostLog.find({}).sort({ at: -1 }).limit(limit).lean();

// ── session opt-out (a session owner can leave the boost pool) ───────────────
let optOut = new Set();
async function loadOptOut() {
    try { optOut = new Set((await BoostOptOut.find({}).lean()).map(x => x.sessionId)); } catch (_) {}
}
async function setOptOut(sessionId, off) {
    if (off) await BoostOptOut.updateOne({ sessionId }, { $set: { sessionId } }, { upsert: true });
    else await BoostOptOut.deleteOne({ sessionId });
    await loadOptOut();
}
const isOptedOut = (sessionId) => optOut.has(sessionId);
global.__boostOptedOut = isOptedOut;      // pair.js uses this so opted-out sessions skip user channels
if (mongoose.connection.readyState === 1) loadOptOut();
else mongoose.connection.once('open', loadOptOut);

function fmtLeft(ms) {
    const s = Math.max(1, Math.round(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h ? `${h}h ${m}m` : (m ? `${m}m ${s % 60}s` : `${s}s`);
}

module.exports = {
    CONFIG, digits, asAmount, fmtLeft,
    balance, ensureWelcome, grant, take, spend, refund, history, topHolders,
    claimSlot, releaseSlot, slotStatus,
    newOrder, takeOrder, dropOrder, lockUser, unlockUser,
    logBoost, recentBoosts, setOptOut, isOptedOut
};
