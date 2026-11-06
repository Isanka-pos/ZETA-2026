'use strict';
/**
 * 🎛️ ZETA BOT CONTROL — platform-owner tools for the multi-session bot
 *
 *  stop(number)    → disconnects that user's bot WITHOUT logging it out (no re-pairing needed later)
 *  start(number)   → brings it back online
 *  restart(number) → stop + start
 *  list()          → every paired bot with its state (online / connecting / stopped / offline)
 *
 * A stopped bot stays stopped after a server restart / redeploy (flag stored in MongoDB) and can not be
 * revived by auto-reconnect or /pair until the owner starts it again.
 */

const HISTORY_LIMIT = 20;
const STOP_NOTIFY_TIMEOUT_MS = 6000;
const START_WAIT_MS = 35000;

const digits = (x) => String(x || '').replace(/[^0-9]/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

/** "0771234567" / "+94 77 123 4567" / "771234567" → "94771234567"  (null if it does not look like a phone number) */
function normalizeNumber(raw) {
    let n = digits(raw);
    if (!n) return null;
    if (n.length === 10 && n[0] === '0') n = '94' + n.slice(1);      // Sri Lankan local format
    else if (n.length === 9 && n[0] === '7') n = '94' + n;           // 77xxxxxxx
    return n.length >= 8 && n.length <= 15 ? n : null;
}

function createBotControl(deps) {
    const {
        mongoose, Pair, cleanupSession, saveSession, activeSockets, getSessionPath,
        isProtectedNumber = () => false, log = (...a) => console.log('[botcontrol]', ...a)
    } = deps;

    const suspended = new Set();        // sessionIds
    const busy = new Set();             // sessionIds with a stop/start in progress
    let loaded = false;

    // ── storage ──
    let Ctl = null;
    if (mongoose && mongoose.Schema) {
        const schema = new mongoose.Schema({
            sessionId: { type: String, required: true, unique: true },
            number: String,
            suspended: { type: Boolean, default: false },
            by: String, reason: String, at: Date,
            history: { type: [{ action: String, by: String, reason: String, at: Date, _id: false }], default: [] }
        });
        Ctl = mongoose.models.BotControl || mongoose.model('BotControl', schema);
    }
    const dbReady = () => !!Ctl && (!mongoose.connection || mongoose.connection.readyState === 1);
    async function db(fn) { try { return dbReady() ? await fn() : null; } catch (e) { log('db error:', e.message); return null; } }

    async function load() {
        if (loaded) return suspended.size;
        const rows = await db(() => Ctl.find({ suspended: true }, { sessionId: 1 }).lean().maxTimeMS(5000));
        if (rows) { rows.forEach((r) => suspended.add(r.sessionId)); loaded = true; }
        else if (!dbReady()) loaded = false;      // try again on next call (Mongo not connected yet)
        return suspended.size;
    }

    async function record(sessionId, number, isSuspended, action, by, reason) {
        const at = new Date();
        const res = await db(() => Ctl.updateOne(
            { sessionId },
            {
                $set: { sessionId, number, suspended: isSuspended, by: by || '', reason: reason || '', at },
                $push: { history: { $each: [{ action, by: by || '', reason: reason || '', at }], $slice: -HISTORY_LIMIT } }
            },
            { upsert: true }
        ));
        return res !== null;
    }

    const isSuspended = (sessionId) => suspended.has(sessionId);
    const isOnline = (sessionId) => !!(activeSockets[sessionId] && activeSockets[sessionId].user);

    async function sessionExists(sessionId) {
        if (activeSockets[sessionId]) return true;
        const Session = mongoose && mongoose.models && mongoose.models.Session;
        if (Session) {
            const doc = await db(() => Session.findOne({ sessionId }, { sessionId: 1 }).lean().maxTimeMS(5000));
            if (doc) return true;
        }
        return suspended.has(sessionId);
    }

    // ── stop ──
    async function stop(rawNumber, opts) {
        opts = opts || {};
        const number = normalizeNumber(rawNumber);
        if (!number) return { ok: false, code: 'BAD_NUMBER' };
        if (isProtectedNumber(number)) return { ok: false, code: 'PROTECTED', number };
        const sessionId = `dina_${number}`;
        if (busy.has(sessionId)) return { ok: false, code: 'BUSY', number };
        busy.add(sessionId);
        try {
            await load();
            if (!(await sessionExists(sessionId))) return { ok: false, code: 'NOT_FOUND', number };
            const wasOnline = isOnline(sessionId);
            if (suspended.has(sessionId) && !activeSockets[sessionId]) return { ok: false, code: 'ALREADY_STOPPED', number };

            // flag first → auto-reconnect / restore can never revive it from now on
            suspended.add(sessionId);
            const persisted = await record(sessionId, number, true, 'stop', opts.by, opts.reason);

            // tell the user (best effort) while the socket is still alive
            const sock = activeSockets[sessionId];
            let notified = false;
            if (sock && sock.user && opts.notifyText && opts.skipNotify !== true) {
                try { await withTimeout(sock.sendMessage(`${number}@s.whatsapp.net`, { text: opts.notifyText }), STOP_NOTIFY_TIMEOUT_MS); notified = true; } catch (_) { /* ignore */ }
            }

            // keep credentials (NO logout) → user stays linked and can be started again later
            const path = getSessionPath(sessionId);
            try { await saveSession(sessionId, path); } catch (_) { /* ignore */ }
            cleanupSession(sessionId, path);
            log(`stopped ${sessionId} by ${opts.by || '?'}${opts.reason ? ' — ' + opts.reason : ''}`);
            return { ok: true, code: 'STOPPED', number, wasOnline, notified, persisted };
        } finally { busy.delete(sessionId); }
    }

    // ── start ──
    async function start(rawNumber, opts) {
        opts = opts || {};
        const number = normalizeNumber(rawNumber);
        if (!number) return { ok: false, code: 'BAD_NUMBER' };
        const sessionId = `dina_${number}`;
        if (busy.has(sessionId)) return { ok: false, code: 'BUSY', number };
        busy.add(sessionId);
        try {
            await load();
            if (!suspended.has(sessionId) && activeSockets[sessionId]) {
                return { ok: false, code: 'ALREADY_RUNNING', number, connected: isOnline(sessionId) };
            }
            if (!(await sessionExists(sessionId))) return { ok: false, code: 'NOT_FOUND', number };

            const wasSuspended = suspended.delete(sessionId);
            const persisted = await record(sessionId, number, false, 'start', opts.by, '');
            try {
                await Pair(number);
            } catch (e) {
                if (wasSuspended) suspended.add(sessionId);
                return { ok: false, code: 'START_FAILED', number, error: e && e.message };
            }

            const t0 = Date.now();
            while (Date.now() - t0 < (opts.waitMs || START_WAIT_MS)) {
                if (isOnline(sessionId)) break;
                await sleep(1000);
            }
            const connected = isOnline(sessionId);
            if (connected && opts.notifyText) {
                activeSockets[sessionId].sendMessage(`${number}@s.whatsapp.net`, { text: opts.notifyText }).catch(() => {});
            }
            log(`started ${sessionId} by ${opts.by || '?'} (connected: ${connected})`);
            return { ok: true, code: connected ? 'STARTED' : 'STARTING', number, connected, wasSuspended, persisted };
        } finally { busy.delete(sessionId); }
    }

    async function restart(rawNumber, opts) {
        opts = opts || {};
        const number = normalizeNumber(rawNumber);
        if (!number) return { ok: false, code: 'BAD_NUMBER' };
        const sessionId = `dina_${number}`;
        if (activeSockets[sessionId] || !suspended.has(sessionId)) {
            const s = await stop(number, { by: opts.by, reason: 'restart', skipNotify: true });
            if (!s.ok && s.code !== 'ALREADY_STOPPED') return s;
            await sleep(1500);
        }
        return start(number, { by: opts.by, waitMs: opts.waitMs, notifyText: opts.notifyText });
    }

    // ── overview ──
    async function list() {
        await load();
        const rows = new Map();
        const Session = mongoose && mongoose.models && mongoose.models.Session;
        if (Session) {
            const docs = await db(() => Session.find({}, { sessionId: 1 }).lean().limit(2000).maxTimeMS(8000));
            (docs || []).forEach((d) => d.sessionId && rows.set(d.sessionId, true));
        }
        Object.keys(activeSockets).forEach((id) => rows.set(id, true));
        suspended.forEach((id) => rows.set(id, true));

        const out = [...rows.keys()].filter((id) => id.startsWith('dina_')).map((id) => {
            const sock = activeSockets[id];
            const state = suspended.has(id) ? 'stopped' : (sock && sock.user ? 'online' : (sock ? 'connecting' : 'offline'));
            return { sessionId: id, number: id.replace('dina_', ''), state, name: (sock && sock.user && sock.user.name) || '' };
        });
        const order = { online: 0, connecting: 1, offline: 2, stopped: 3 };
        out.sort((a, b) => order[a.state] - order[b.state] || a.number.localeCompare(b.number));
        return out;
    }

    async function status(rawNumber) {
        const number = normalizeNumber(rawNumber);
        if (!number) return null;
        const sessionId = `dina_${number}`;
        await load();
        const exists = await sessionExists(sessionId);
        if (!exists) return { number, exists: false };
        const sock = activeSockets[sessionId];
        const state = suspended.has(sessionId) ? 'stopped' : (sock && sock.user ? 'online' : (sock ? 'connecting' : 'offline'));
        const doc = await db(() => Ctl.findOne({ sessionId }).lean().maxTimeMS(5000));
        return { number, exists: true, state, name: (sock && sock.user && sock.user.name) || '', control: doc || null };
    }

    return { load, stop, start, restart, list, status, isSuspended, normalizeNumber, suspendedIds: () => [...suspended] };
}

module.exports = { createBotControl, normalizeNumber };
