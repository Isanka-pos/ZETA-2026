// ZETA accounts: register, WhatsApp verification, login, forgot password.
// The verification codes are sent and checked by the HASHU OTP server (its public API):
//   POST {HASHU_OTP_URL}/otp/v1/send    { number }            -> { requestId }
//   POST {HASHU_OTP_URL}/otp/v1/verify  { requestId, code }   -> { verified }
// Settings live in config.js (env variables of the same name still override them):
//   HASHU_OTP_KEY   required. API key (otp_live_...) from the Hashu site (/start or /otp)
//   HASHU_OTP_URL   Hashu server URL
//   SESSION_SECRET  long random text, keeps users signed in across redeploys
//   LOCK_NUMBER     true = a user can only pair the number they verified
const crypto = require('crypto'), { promisify } = require('util'), path = require('path'), axios = require('axios'), mongoose = require('mongoose');
const scrypt = promisify(crypto.scrypt), S = mongoose.Schema;

let OTP_URL = '', OTP_KEY = '';   // filled in by mount() from config.js
const PAGES = path.join(__dirname, '..', 'public');
const COOKIE = 'zeta_acct', SESSION_MS = 14 * 864e5;

const Account = mongoose.models.ZetaAccount || mongoose.model('ZetaAccount', new S({
    name: String,
    number: { type: String, unique: true, index: true },
    salt: String, passHash: String,
    verified: { type: Boolean, default: false },
    otpRequestId: String, lastCodeAt: { type: Date, default: 0 },          // register / resend code
    resetRequestId: String, lastResetAt: { type: Date, default: 0 },       // forgot-password code
    sv: { type: Number, default: 0 },                                      // session version: bump to sign out every device
    purgeAt: { type: Date, index: { expires: 0 } }                         // unverified accounts vanish after 1h
}, { timestamps: true }));

// ── helpers ──
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const E = (res, code, error, extra) => res.status(code).json({ success: false, error, ...extra });
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.log('[zeta-auth]', e.message); E(res, 500, 'server_error'); });
const hashPw = async (pw, salt) => (await scrypt(pw, salt, 64)).toString('hex');
const DUMMY_SALT = crypto.randomBytes(16).toString('hex');
const norm = v => {                                        // digits only; 0771234567 becomes 94771234567
    let n = String(v || '').replace(/\D/g, '');
    if (/^0\d{9}$/.test(n)) n = '94' + n.slice(1);
    return n.length >= 9 && n.length <= 15 ? n : null;
};
const mask = n => n.slice(0, 3) + '*'.repeat(Math.max(0, n.length - 6)) + n.slice(-3);

const buckets = new Map();
const hit = (k, max, win) => { const now = Date.now(), b = (buckets.get(k) || []).filter(t => now - t < win); if (b.length >= max) { buckets.set(k, b); return false; } b.push(now); buckets.set(k, b); return true; };
setInterval(() => { const now = Date.now(); for (const [k, v] of buckets) if (!v.some(t => now - t < 3600e3)) buckets.delete(k); }, 600e3).unref();

// ── Hashu OTP API ──
async function otp(route, body) {
    if (!OTP_KEY) { console.log('[zeta-auth] HASHU_OTP_KEY is not set. Put it in config.js (HASHU_OTP_KEY).'); return { success: false, error: 'service_unavailable' }; }
    try {
        const r = await axios.post(OTP_URL + route, body, { headers: { 'x-api-key': OTP_KEY }, timeout: 25000, validateStatus: () => true });
        return r.data && typeof r.data === 'object' ? r.data : { success: false, error: 'service_unavailable' };
    } catch (e) { console.log('[zeta-auth] Hashu OTP server unreachable:', e.message); return { success: false, error: 'service_unavailable' }; }
}
// errors the user can act on pass through; everything else (bad key, no credits, bot offline...) is logged for the owner and shown generically
const PASS = new Set(['wait_before_resend', 'number_rate_limited', 'not_on_whatsapp', 'invalid_number', 'wrong_code', 'code_expired', 'too_many_attempts', 'request_not_found', 'already_used', 'invalid_code_format']);
function relay(res, d) {
    const e = d.error || 'service_unavailable';
    if (PASS.has(e)) return E(res, e === 'wrong_code' ? 400 : e === 'not_on_whatsapp' ? 422 : 429, e, { retryAfter: d.retryAfter, attemptsLeft: d.attemptsLeft });
    console.log('[zeta-auth] OTP server said:', e, '(check HASHU_OTP_KEY, credits and that a bot session is online on the Hashu server)');
    return E(res, 503, 'service_unavailable');
}

function mount(app, { config = {} } = {}) {
    app.set('trust proxy', 1);
    OTP_URL = String(process.env.HASHU_OTP_URL || config.HASHU_OTP_URL || 'https://hashu-verefy-sites-production.up.railway.app').replace(/\/+$/, '');
    OTP_KEY = String(process.env.HASHU_OTP_KEY || config.HASHU_OTP_KEY || '').trim();
    const SECRET = process.env.SESSION_SECRET || config.SESSION_SECRET || crypto.createHash('sha256').update('zeta-session:' + (process.env.MONGODB_URI || config.MONGODB_URI || '') + OTP_KEY).digest('hex');
    const mac = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
    const sign = (o, ttl) => { const p = Buffer.from(JSON.stringify({ ...o, exp: Date.now() + ttl })).toString('base64url'); return p + '.' + mac(p); };
    const readTok = tok => { try { const [p, s] = String(tok).split('.'); if (!p || !s || !eq(mac(p), s)) return null; const o = JSON.parse(Buffer.from(p, 'base64url')); return o.exp > Date.now() ? o : null; } catch (e) { return null; } };
    const cookieOf = req => { const m = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '=')); return m ? m.slice(COOKIE.length + 1) : ''; };
    const setCookie = (req, res, v, ttl) => res.append('Set-Cookie', `${COOKIE}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(ttl / 1000)}${req.secure ? '; Secure' : ''}`);
    const signIn = (req, res, a) => setCookie(req, res, sign({ id: String(a._id), sv: a.sv || 0 }, SESSION_MS), SESSION_MS);
    const account = async req => { const o = readTok(cookieOf(req)); if (!o) return null; const d = await Account.findById(o.id).lean().catch(() => null); return d && d.verified && (d.sv || 0) === (o.sv || 0) ? d : null; };
    const OWNER = String(config.OWNER_NUMBER || '').replace(/\D/g, '');
    const LOCK = process.env.ZETA_LOCK_NUMBER !== undefined ? process.env.ZETA_LOCK_NUMBER !== '0' : config.LOCK_NUMBER !== false;

    // send a code through Hashu and remember its requestId on the account
    async function sendCode(acct, field, stampField) {
        const d = await otp('/otp/v1/send', { number: acct.number });
        if (!d.success) return d;
        await Account.updateOne({ _id: acct._id }, { [field]: d.requestId, [stampField]: new Date() });
        return d;
    }

    app.post('/auth/register', wrap(async (req, res) => {
        if (!hit('reg:' + req.ip, 10, 3600e3)) return E(res, 429, 'too_many_requests');
        const name = String(req.body.name || '').trim().replace(/\s+/g, ' '), number = norm(req.body.number), pw = String(req.body.password || '');
        if (name.length < 2 || name.length > 40) return E(res, 400, 'invalid_name');
        if (!number) return E(res, 400, 'invalid_number');
        if (pw.length < 8 || pw.length > 72) return E(res, 400, 'weak_password');
        let a = await Account.findOne({ number });
        if (a && a.verified) return E(res, 409, 'number_registered');
        const salt = crypto.randomBytes(16).toString('hex'), passHash = await hashPw(pw, salt), purgeAt = new Date(Date.now() + 3600e3);
        a = a
            ? await Account.findOneAndUpdate({ _id: a._id }, { name, salt, passHash, purgeAt }, { new: true })
            : await Account.create({ name, number, salt, passHash, purgeAt }).catch(async e => e.code === 11000 ? Account.findOne({ number }) : Promise.reject(e));
        if (a.verified) return E(res, 409, 'number_registered');
        const d = await sendCode(a, 'otpRequestId', 'lastCodeAt');
        if (!d.success) return relay(res, d);
        res.json({ success: true, number: mask(number), expiresIn: d.expiresIn || 300 });
    }));

    app.post('/auth/resend', wrap(async (req, res) => {
        if (!hit('rs:' + req.ip, 15, 3600e3)) return E(res, 429, 'too_many_requests');
        const number = norm(req.body.number), a = number && await Account.findOne({ number });
        if (!a || a.verified) return E(res, 404, 'request_not_found');
        const d = await sendCode(a, 'otpRequestId', 'lastCodeAt');
        return d.success ? res.json({ success: true, expiresIn: d.expiresIn || 300 }) : relay(res, d);
    }));

    app.post('/auth/verify', wrap(async (req, res) => {
        if (!hit('vf:' + req.ip, 30, 600e3)) return E(res, 429, 'too_many_requests');
        const number = norm(req.body.number), code = String(req.body.code || '').trim();
        const a = number && await Account.findOne({ number });
        if (!a || a.verified || !a.otpRequestId) return E(res, 404, 'request_not_found');
        const d = await otp('/otp/v1/verify', { requestId: a.otpRequestId, code });
        if (!d.success || !d.verified) return relay(res, d);
        await Account.updateOne({ _id: a._id }, { verified: true, $unset: { purgeAt: 1, otpRequestId: 1 } });
        signIn(req, res, a);
        res.json({ success: true, name: a.name });
    }));

    app.post('/auth/login', wrap(async (req, res) => {
        if (!hit('li:' + req.ip, 20, 600e3)) return E(res, 429, 'too_many_requests');
        const number = norm(req.body.number), pw = String(req.body.password || '');
        const a = number && await Account.findOne({ number });
        const h = await hashPw(pw.slice(0, 72), a ? a.salt : DUMMY_SALT);       // same work whether the number exists or not
        if (!a || !eq(h, a.passHash)) return E(res, 401, 'invalid_login');
        if (!a.verified) return E(res, 403, 'not_verified');
        signIn(req, res, a);
        res.json({ success: true, name: a.name });
    }));

    app.post('/auth/forgot', wrap(async (req, res) => {
        if (!hit('fg:' + req.ip, 10, 3600e3)) return E(res, 429, 'too_many_requests');
        const number = norm(req.body.number); if (!number) return E(res, 400, 'invalid_number');
        const a = await Account.findOne({ number });
        if (a && a.verified) { const d = await sendCode(a, 'resetRequestId', 'lastResetAt'); if (!d.success) return relay(res, d); }
        res.json({ success: true });                                              // same answer whether or not the number is registered
    }));

    app.post('/auth/reset', wrap(async (req, res) => {
        if (!hit('rt:' + req.ip, 20, 600e3)) return E(res, 429, 'too_many_requests');
        const number = norm(req.body.number), code = String(req.body.code || '').trim(), pw = String(req.body.password || '');
        if (pw.length < 8 || pw.length > 72) return E(res, 400, 'weak_password');
        const a = number && await Account.findOne({ number });
        if (!a || !a.verified || !a.resetRequestId) return E(res, 404, 'request_not_found');
        const d = await otp('/otp/v1/verify', { requestId: a.resetRequestId, code });
        if (!d.success || !d.verified) return relay(res, d);
        const salt = crypto.randomBytes(16).toString('hex');
        const n = await Account.findOneAndUpdate({ _id: a._id }, { salt, passHash: await hashPw(pw, salt), $inc: { sv: 1 }, $unset: { resetRequestId: 1 } }, { new: true });
        signIn(req, res, n);
        res.json({ success: true });
    }));

    app.get('/auth/me', wrap(async (req, res) => {
        const a = await account(req); if (!a) return E(res, 401, 'not_logged_in');
        res.json({ success: true, name: a.name, number: a.number, locked: LOCK && a.number !== OWNER });
    }));
    app.post('/auth/logout', (req, res) => { setCookie(req, res, '', 0); res.json({ success: true }); });

    console.log(`[zeta-auth] ready. OTP server: ${OTP_URL}. ${OTP_KEY ? 'API key set.' : 'WARNING: HASHU_OTP_KEY is empty in config.js, codes cannot be sent.'}`);

    // ── page gate: "/" is the login page until signed in, then the pairing app ──
    function gate(req, res, next) {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        let p; try { p = path.posix.normalize(decodeURIComponent(req.path)).toLowerCase().replace(/\/+$/, '') || '/'; } catch (e) { return res.status(400).end(); }
        if (!['/', '/index.html', '/login', '/login.html'].includes(p)) return next();
        account(req).then(a => {
            res.set('Cache-Control', 'no-store');
            if (p === '/') return res.sendFile(path.join(PAGES, a ? 'index.html' : 'login.html'));
            res.redirect('/');                                                    // /index.html, /login, /login.html all point to "/"
        }).catch(next);
    }

    // protects GET /pair: must be signed in, and (unless unlocked) can only pair the number they verified
    function requirePair(req, res, next) {
        account(req).then(a => {
            if (!a) return res.status(401).json({ error: 'Please sign in first.', login: true });
            const asked = norm(req.query.number);
            if (LOCK && a.number !== OWNER && asked !== a.number) return res.status(403).json({ error: 'You can only link the number you verified.' });
            if (asked) req.query.number = asked;
            next();
        }).catch(next);
    }
    return { gate, requirePair, account };
}

module.exports = { mount };
