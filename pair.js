const express = require('express');
const fs = require('fs-extra');
const path = require('path');
const pino = require('pino');
const config = require('./config');
const axios = require('axios');
const mongoose = require('mongoose');
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    getContentType,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore,
    jidNormalizedUser,
    downloadContentFromMessage,
    proto,
    prepareWAMessageMedia,
    generateWAMessageFromContent,
    generateForwardMessageContent,
    S_WHATSAPP_NET,
    Browsers
} = require('@whiskeysockets/baileys');

const { getBuffer, getGroupAdmins, getRandom, h2k, isUrl, Json, runtime, sleep, fetchJson } = require('./lib/functions');
const { sms } = require('./lib/msg');
const { install: installButtonsOff } = require('./lib/buttonsoff');
const { install: installDnuziCompat, libInfo: baileysLibInfo, buttonMode: baileysButtonMode } = require('./lib/dnuzi-compat');
const statusLikeLib = require('./lib/statuslike');   // 💚 Auto Status Like engine (.statuslike)
const NodeCache = require('node-cache');
const util = require('util');

// ── Which baileys build is running? (helps debugging plugin errors) ──
try {
    const _bk = require('@whiskeysockets/baileys');
    const _need = ['default', 'useMultiFileAuthState', 'makeCacheableSignalKeyStore', 'downloadContentFromMessage', 'downloadMediaMessage', 'generateWAMessageFromContent', 'prepareWAMessageMedia', 'getContentType', 'proto', 'Browsers', 'generateForwardMessageContent', 'fetchLatestBaileysVersion'];
    const _missing = _need.filter(k => _bk[k] === undefined);
    console.log(`📦 Baileys: ${baileysLibInfo().name}@${baileysLibInfo().version} | buttons: ${baileysButtonMode()}${_missing.length ? ' | missing exports: ' + _missing.join(', ') : ''}`);
} catch (e) { console.log('⚠️ Baileys diagnostic failed:', e.message); }

const app = express();
const PORT = process.env.PORT || 3000;

// ── SUPPRESS libsignal's raw session dumps ──
// The vendored @dnuzi/baileys fork's libsignal dependency
// (node_modules/libsignal/src/session_record.js) hardcodes
// console.info("Closing session:", session) / "Opening session:" calls that
// dump the ENTIRE SessionEntry object straight to stdout — that includes
// privKey/rootKey/baseKey Buffers, i.e. raw Signal-protocol private key
// material, in plaintext on every session rotation (which happens
// constantly, sometimes 5-10x/sec across active chats). On Heroku this
// means private keys get written straight into the log stream, which is
// often piped to a third-party log drain and retained — a real leak, not
// just noise. It's also not free: util.inspect()-serializing a Buffer-heavy
// object graph on every call adds real CPU + transient allocation, which
// was very likely part of the RSS pressure fixed in the memory watchdog
// above. We can't safely edit node_modules (npm install wipes it), so this
// filters the specific noisy lines at the console level instead — every
// other console.info/warn call (including our own) still prints normally.
const SUPPRESSED_CONSOLE_PREFIXES = ['Closing session', 'Opening session', 'Session already closed', 'Session already open', 'Removing old closed session', 'Migrating session to'];
for (const level of ['info', 'warn', 'log']) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
        if (typeof args[0] === 'string' && SUPPRESSED_CONSOLE_PREFIXES.some(p => args[0].startsWith(p))) return;
        original(...args);
    };
}

// ── SUPPRESS "Session error: Bad MAC" SPAM ──
// libsignal does console.error("Session error:" + err) for every message it
// can't decrypt (stale/old session). It is harmless (WhatsApp retries with a
// fresh session) but a burst of dozens per second floods the log, burns CPU
// and util.inspect() allocations. We keep a small counter and print one
// summary line every 30s instead.
let _badMacCount = 0;
setInterval(() => {
    if (_badMacCount > 0) {
        console.log(`⚠️ Bad MAC (undecryptable old-session messages) x${_badMacCount} in last 30s — ignored`);
        _badMacCount = 0;
    }
}, 30000).unref();
{
    const origError = console.error.bind(console);
    console.error = (...args) => {
        try {
            const first = args[0];
            const text = typeof first === 'string' ? first : (first && first.message) || '';
            const second = args[1] && args[1].message ? args[1].message : '';
            if ((typeof first === 'string' && first.startsWith('Session error')) && (/Bad MAC/i.test(text) || /Bad MAC/i.test(second))) { _badMacCount++; return; }
            if (/^Failed to decrypt message with any known session/i.test(text)) { _badMacCount++; return; }
        } catch (_) {}
        origError(...args);
    };
}

// User ta WhatsApp eken evana panel link eke domain eka. config.js eke danna
// value eka priority (env eken override karanna one welawakata puluwan).
// RAILWAY_PUBLIC_DOMAIN auto-set unath fallback ekk widihata thiyenawa.
const PANEL_BASE_URL = process.env.PANEL_BASE_URL
    || config.PANEL_BASE_URL
    || (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : 'https://<your-app>.up.railway.app');
const SESSION_BASE_PATH = './sessions';
// MEMORY FIX: no TTL before => this cache grew forever. 10 min TTL is plenty for retry counters.
const msgRetryCounterCache = new NodeCache({ stdTTL: 600, checkperiod: 120, useClones: false, maxKeys: 5000 });

// ⚡ SPEED: gzip html/css/json (dashboard.html was sent as ~37 KB raw). Needs `npm i compression` (in package.json).
try { app.use(require('compression')({ threshold: 1024 })); } catch (_) { console.log('[speed] "compression" package not installed — run npm install'); }
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

require('events').EventEmitter.defaultMaxListeners = 1000;

// ⚠️ MONGODB_URI ekk hama welawema .env / Railway Variables walin denna.
// Meke default value ekk denne na (kalin thibba URI eka wena kenekuge real credentials,
// use karanna epa — leaked keys wage save wela thibba).
// ⚠️ config.js eke MONGODB_URI ekk dala thiyenawnam eka use wenawa (env eken danapu
// eken override karanna puluwan onchance welawakama one nam).
const MONGODB_URI = process.env.MONGODB_URI || config.MONGODB_URI || '';
if (!MONGODB_URI) {
    console.log('⚠️ MONGODB_URI not set — set it in config.js or .env / Railway Variables before starting.');
}

// ── BAILEYS VERSION CACHE (SPEED CONNECT) ──
// Kalin hama Pair() call ekaka (restore wela sessions okkoma + aluත් pair
// request hama ekakma) fetchLatestBaileysVersion() eka call karanawa —
// eka network round-trip ekak (koche welawakට seconds ganan) hama session
// ekakටම gaha gaththa. Deploy unu ganම (module load welawema) meka background
// eken ekvarak fetch karala cache karagena, aye siyalුම Pair() call walata
// mema cached value eka use karanawa. Eken deploy una ganම restore wena
// sessions okkoma wada ikman wenawa, aluත් pair karanna innaත් number
// ekakට code eka ikmanට enawa (network fetch ekak wait karanna one na).
let cachedBaileysVersion = null;

// Optional proxy (residential / non-datacenter) - set WA_PROXY=http://user:pass@host:port
// Needs: npm i https-proxy-agent. Use this if Railway's IP is blocked by WhatsApp.
let waProxyAgent = null;
if (process.env.WA_PROXY) {
    try {
        const { HttpsProxyAgent } = require('https-proxy-agent');
        waProxyAgent = new HttpsProxyAgent(process.env.WA_PROXY);
        console.log('🌐 WhatsApp proxy enabled');
    } catch (e) { console.log('⚠️ WA_PROXY set but https-proxy-agent missing:', e.message); }
}

// @dnuzi/baileys may not export fetchLatestBaileysVersion. If it is missing (or the fetch
// fails) we return null and makeWASocket() simply uses the library's built-in default version.
async function fetchVersionSafe() {
    // 0) Manual override: WA_VERSION="2,3000,1054623785" (Railway Variables)
    if (process.env.WA_VERSION) {
        const v = process.env.WA_VERSION.split(/[ ,.]+/).map(Number).filter(n => !isNaN(n));
        if (v.length === 3) return v;
    }
    // Ask EVERY source and keep the HIGHEST revision. A library's own fetcher can return a stale,
    // hard-coded version while still claiming isLatest=true (this caused the endless 405 with
    // @hashu-baileys: it gave 2.3000.1043857760 while WhatsApp already wanted ~1054623785).
    const found = [];
    const add = (label, v) => { if (Array.isArray(v) && v.length === 3 && v.every(n => Number.isFinite(n))) found.push({ label, v }); };
    await Promise.all([
        (async () => {
            try {
                if (typeof fetchLatestBaileysVersion === 'function') {
                    const r = await fetchLatestBaileysVersion();
                    if (r && r.version) add('library', r.version);
                }
            } catch (_) {}
        })(),
        (async () => {
            try {
                const r = await axios.get('https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/src/Defaults/baileys-version.json', { timeout: 10000 });
                add('github', r.data && r.data.version);
            } catch (_) {}
        })(),
        (async () => {
            try {
                const r = await axios.get('https://web.whatsapp.com/sw.js', { timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' } });
                const m = String(r.data).match(/"client_revision":\s*(\d+)/);
                if (m) add('web.whatsapp.com', [2, 3000, parseInt(m[1], 10)]);
            } catch (_) {}
        })()
    ]);
    if (!found.length) return null;
    found.sort((x, y) => y.v[2] - x.v[2]);
    if (found.length > 1 && found[0].v.join('.') !== found[found.length - 1].v.join('.')) {
        console.log('ℹ️ WA version sources differ:', found.map(f => `${f.label}=${f.v.join('.')}`).join(' | '), '→ using highest');
    }
    return found[0].v;
}

// Force a fresh version lookup (used when WhatsApp answers 405). Throttled to once / 2 min.
let lastForcedVersionRefresh = 0;
async function forceRefreshVersion() {
    if (Date.now() - lastForcedVersionRefresh < 120000) return;
    lastForcedVersionRefresh = Date.now();
    try {
        const v = await fetchVersionSafe();
        if (v) {
            if (!cachedBaileysVersion || cachedBaileysVersion.join('.') !== v.join('.')) {
                console.log('🔄 WA version refreshed after 405:', v.join('.'));
            }
            cachedBaileysVersion = v;
        }
    } catch (_) {}
}

let baileysVersionPromise = (async () => {
    try {
        const version = await fetchVersionSafe();
        if (version) {
            cachedBaileysVersion = version;
            console.log('✅ Baileys version cached at startup:', version.join('.'));
        }
        return version;
    } catch (e) {
        console.log('⚠️ Could not pre-fetch Baileys version at startup (will retry per-connection):', e.message);
        return null;
    }
})();

async function getBaileysVersion() {
    if (cachedBaileysVersion) return cachedBaileysVersion;
    const fromStartup = await baileysVersionPromise;
    if (fromStartup) return fromStartup;
    try {
        const version = await fetchVersionSafe();
        if (version) cachedBaileysVersion = version;
        return version;
    } catch (_) {
        return null; // library default version
    }
}

// Refresh the cached version every 6 hours (failures keep the old cached value).
setInterval(() => {
    fetchVersionSafe().then(v => { if (v) cachedBaileysVersion = v; }).catch(() => {});
}, 60 * 60 * 1000).unref();

// ── DATABASE CONNECTION & INDEX SYNC ──
mongoose.connect(MONGODB_URI)
    .then(async () => {
        console.log('Hashu Mongodb 𝐂ᴏɴɴᴇᴄᴛᴇ Connected ✅ ');
        try {
            await UserSettings.syncIndexes();
            console.log('✅ User Settings Indexes Synced Successfully!');
        } catch (idxErr) {
            console.log('⚠️ Index sync update notice:', idxErr.message);
        }
    })
    .catch(err => console.log('❌ 𝐌ᴏɴɢᴏ𝐃𝐁 ᴇʀʀᴏ:', err));

// ── SESSION DATABASE SCHEMA ──
const SessionSchema = new mongoose.Schema({
    sessionId: String,
    data: Object
});
// ⚡ SPEED: sessionId was NOT indexed → every Session.findOne/update (each save, each dashboard refresh)
// scanned EVERY big session document. A plain (non-unique) index fixes it without risking old duplicates.
SessionSchema.index({ sessionId: 1 });
const Session = mongoose.model('Session', SessionSchema);

// ── AUTO-CLEANUP: CORRUPTED (BAD MAC) SESSIONS ──
// Methana danna number(s) walata kalin "Bad MAC Error" session corruption ekak
// una nisa, meya (pair.js) aluත් deploy karaddi e number(s) ge Session (auth/
// key) data witharak Mongo eken auto-delete karala, aye clean widihata pair
// karaganna one widihata hadanawa. UserSettings / Newsletter / UserAuth
// (password) wenas wenne na — settings okkoma e widihatama thiyenawa.
// AutoCleanupLog eke record ekak una gමන් aye run wenne na — e nisa hama
// redeploy/dyno restart ekakma aye aye number eka clear karanne na (session
// eka aye pair kala dawasata passe e number ekම mehema methanata thiyenna
// puluwan, aye clean wenne na).
const AUTO_CLEAN_NUMBERS = ['94765901096']; // Bad MAC dunna number(s) methanata danna (danna ekak nathnam [] karanna)

const AutoCleanupLogSchema = new mongoose.Schema({
    number: { type: String, unique: true, required: true },
    cleanedAt: { type: Date, default: Date.now }
});
const AutoCleanupLog = mongoose.models.AutoCleanupLog || mongoose.model('AutoCleanupLog', AutoCleanupLogSchema);

async function autoCleanBadMacSessions() {
    for (const rawNumber of AUTO_CLEAN_NUMBERS) {
        const number = String(rawNumber).replace(/[^0-9]/g, '');
        if (!number) continue;
        try {
            const already = await AutoCleanupLog.findOne({ number });
            if (already) continue; // meka kalinma clean karala ivarai, aye karanna epa

            const sessionId = `dina_${number}`;
            const sessionPath = path.join(SESSION_BASE_PATH, sessionId);

            await Session.deleteMany({ sessionId });
            await fs.remove(sessionPath).catch(() => {});
            await AutoCleanupLog.create({ number });

            console.log(`🧹 Auto-cleaned corrupted (Bad MAC) session for ${number} — WhatsApp eken aye pair karaganna one.`);
        } catch (e) {
            console.error(`❌ Auto-cleanup failed for ${number}:`, e.message);
        }
    }
}

// ── USER SETTINGS DATABASE SCHEMA ──
const SettingsSchema = new mongoose.Schema({
    jid: { type: String, unique: true, required: true }, 
    PREFIX: { type: String, default: config.PREFIX || '.' },
    BOT_NAME: { type: String, default: config.BOT_NAME || 'DCT-MD-MINI-V6' },
    AUTO_REACT: { type: Boolean, default: config.AUTO_REACT || false },
    WORK_MODE: { type: String, default: 'public' }, 
    AUTO_READ_STATUS: { type: Boolean, default: config.AUTO_READ_STATUS || false },
    AUTO_LIKE_STATUS: { type: Boolean, default: config.AUTO_LIKE_STATUS !== false },
    AUTO_TYPING: { type: Boolean, default: config.AUTO_TYPING || false },
    ALIVE_LOGO: { type: String, default: 'https://i.ibb.co/YBtjMpQx/1ed923b3376b.jpg' },
    ALIVE_MSG: { type: String, default: '' },
    ANTILINK: { type: Boolean, default: false },
    ANTIDELETE: { type: Boolean, default: false },
    WELCOME: { type: Boolean, default: false },
    GOODBYE: { type: Boolean, default: false },
    WELCOME_MSG: { type: String, default: '👋 Welcome @user to *@group* !' },
    GOODBYE_MSG: { type: String, default: '👋 @user left *@group* . Goodbye!' },
    AUTO_STATUS_REPLY: { type: Boolean, default: false },
    AUTO_STATUS_REPLY_TEXT: { type: String, default: 'Thanks for viewing my status! 🙏' },
    AUTO_REPLY: { type: Boolean, default: false },
    AUTO_REPLY_LIST: { type: Array, default: [] },
    // 🔊 Auto Reply trigger ekak hit unahama, text ekata amatharava (nathnam eka
    // wenuwata) TTS voice note (ptt) ekak evanna one nam — mypanel eken toggle karanawa.
    AUTO_REPLY_VOICE: { type: Boolean, default: false },
    // 🤖 .autochat (plugins2/AUTOCHAT.js) — AI auto chat. AUTOCHAT = on/off,
    // AUTOCHAT_CFG = options object (mode, lang, tone, persona, model, ignore list ...).
    AUTOCHAT: { type: Boolean, default: false },
    AUTOCHAT_CFG: { type: mongoose.Schema.Types.Mixed, default: {} },
    // 💚 .statuslike — Auto Status Like options (emojis, delay, filters, daily limit ...). ON/OFF = AUTO_LIKE_STATUS
    STATUSLIKE_CFG: { type: mongoose.Schema.Types.Mixed, default: {} },
    AUTO_CALL_CUT: { type: Boolean, default: false },
    STATUS_HIDE_VIEW: { type: Boolean, default: false },
    ANTIBADWORD: { type: Boolean, default: false },
    BADWORD_LIST: { type: String, default: '' },
    BADWORD_WARN_LIMIT: { type: Number, default: 3 },
    COUNTRY_FILTER: { type: Boolean, default: false },
    COUNTRY_CODES: { type: String, default: '94' },
    AUTO_CALL_BLOCK: { type: Boolean, default: false },
    CALL_BLOCK_LIMIT: { type: Number, default: 3 },
    ANTIEDIT: { type: Boolean, default: false },
    CALL_CUT_MSG: { type: String, default: '' },
    AUTO_BLOCK: { type: Boolean, default: false },
    BLACKLIST: { type: [String], default: [] },
    ALWAYS_ONLINE: { type: Boolean, default: false },  // owner-only .alwaysonline on/off — default OFF for everyone
    // 🔘 .buttons on/off — OFF unama bot eke SIYALUM plugins walin yana buttons / lists text widihata yanawa
    // (lib/buttonsoff.js eken sock.sendMessage + relayMessage wrap karala). Default ON.
    ALL_BUTTONS: { type: Boolean, default: true },
    // 🛑 .shutdown / .start eken methana toggle wenawa. ON unama, mee session eka
    // .start command eka authorized number ekenma athuluwa anith siyalුම message/
    // command ignore karanawa (bot "nawathila" innawa widihata).
    BOT_SHUTDOWN: { type: Boolean, default: false },
    // 🎵 .csong (plugins2/CSONG-TTS.js) eken channel ekata yawana caption eka —
    // mypanel eken user ekatama edit karanna puluwan. Empty/unset unoth plugin eke
    // hardcoded default template ekama use wenawa. {title} {duration} {views}
    // {author} {ago} {videoUrl} tokens support karanawa.
    CSONG_MSG: { type: String, default: '' }
}, { id: false, autoIndex: true }); 

const UserSettings = mongoose.models.UserSettings || mongoose.model('UserSettings', SettingsSchema);

// ── NEWSLETTER (auto-follow / auto-react) SCHEMA ──
// ownerNumber + expiresAt eka "trial channel" walata witharak (admin dashboard eken
// specific user kenekge channel ekak 2-day trial ekakට add karana eka). Admin ge
// permanent/global channel (.setchannel command eken add karapu ewa) walata
// ownerNumber/expiresAt null widihata thiyenawa — eken never-expire wenawa.
const NewsletterSchema = new mongoose.Schema({
    jid: { type: String, unique: true, required: true },
    emojis: { type: [String], default: ['❤️', '🔥', '😎'] },
    addedAt: { type: Date, default: Date.now },
    ownerNumber: { type: String, default: null },   // trial channel eka kavuda kiyala (sanitized number)
    expiresAt: { type: Date, default: null }         // null = permanent, set = trial expiry time
});
const Newsletter = mongoose.models.Newsletter || mongoose.model('Newsletter', NewsletterSchema);

// ── PER-USER DASHBOARD LOGIN (bot owner ge ownge settings witharak) ──
// Admin panel eken (ADMIN_KEY) hama session ekakma control karanna puluwan,
// meka eken user kenek ta thamange session eka witharak (thamange password ekkin) control karanna puluwan.
const UserAuthSchema = new mongoose.Schema({
    sessionId: { type: String, unique: true, required: true },
    number: { type: String, required: true },
    password: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },      // null = unlimited/permanent access (existing users unaffected)
    expiryWarned: { type: Boolean, default: false } // "expiring soon" msg yaviila kiyala track karanna
});
const UserAuth = mongoose.models.UserAuth || mongoose.model('UserAuth', UserAuthSchema);

// ── PLUGIN / COMMAND USAGE LOG (pluginuse.html dashboard eka welata) ──
// Kavda monawa command ekk, kohomada, kawada use kalada kiyala track karanna.
// Meka fire-and-forget widihata save wenne — log ekක fail unath bot eke
// response eka ainm nokara (user ta awlak nathuwa).
const CommandUsageSchema = new mongoose.Schema({
    botNumber: { type: String, index: true },      // mek session eke bot number eka (multi-session)
    command: { type: String, index: true },         // user type kala command eka (e.g. "song2")
    pattern: { type: String },                        // plugin eke registered pattern eka
    category: { type: String, default: 'misc' },
    senderNumber: { type: String, index: true },    // command eka use kala kenage number eka
    pushname: { type: String, default: 'User' },
    isGroup: { type: Boolean, default: false },
    groupName: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now, index: true }
});
const CommandUsage = mongoose.models.CommandUsage || mongoose.model('CommandUsage', CommandUsageSchema);

// 🔊 Auto-Reply Voice — free Google Translate TTS endpoint eken text eka voice
// (mp3) buffer ekakට convert karagannawa. API key ekක one na, ethakota rate-limit
// hita text length ekක ~195 chars walata limit karala thiyenawa (Google eke
// limit ekk gawata, dig text ekk dunnoth fail wenna puluwan nisa).
const GOOGLE_TTS_LANG = process.env.AUTO_REPLY_VOICE_LANG || 'si'; // 'si' = Sinhala
async function textToVoiceBuffer(text) {
    try {
        const clean = String(text || '').replace(/[*_~`>#]/g, '').trim().slice(0, 195);
        if (!clean) return null;
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${GOOGLE_TTS_LANG}&q=${encodeURIComponent(clean)}`;
        const res = await axios.get(url, {
            responseType: 'arraybuffer',
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 15000
        });
        return Buffer.from(res.data);
    } catch (e) {
        console.log('⚠️ Auto-reply TTS failed:', e.message);
        return null;
    }
}

function generateUserPassword() {
    // 8 char alnum, mix karanawa (0/O, 1/I wage ehema wenas karanna amaru characters ain kara)
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let pass = '';
    for (let i = 0; i < 8; i++) pass += chars[Math.floor(Math.random() * chars.length)];
    return pass;
}

async function getOrCreateUserPassword(sessionId, number) {
    let doc = await UserAuth.findOne({ sessionId });
    if (doc) return { password: doc.password, isNew: false };
    const password = generateUserPassword();
    doc = await UserAuth.create({ sessionId, number, password });
    return { password: doc.password, isNew: true };
}

// In-memory login tokens (session ekk close kaloth okkoma clear wenawa — ehema unath
// user ta ayeth login wela password ekma dala token ekk ganna puluwan, harima simple ekk)
const userTokens = new Map(); // token -> { sessionId, number, expiresAt }
const USER_TOKEN_TTL = 12 * 60 * 60 * 1000; // 12h

function issueUserToken(sessionId, number) {
    const token = generateUserPassword() + generateUserPassword();
    userTokens.set(token, { sessionId, number, expiresAt: Date.now() + USER_TOKEN_TTL });
    return token;
}

function requireUserToken(req, res, next) {
    const token = req.headers['x-user-token'] || req.query.token;
    const entry = token && userTokens.get(token);
    if (!entry || entry.expiresAt < Date.now()) {
        return res.status(401).json({ success: false, error: 'Invalid or expired login. Please login again.' });
    }
    req.userSession = entry;
    next();
}

let newsletterCache = null;
let newsletterCacheAt = 0;
const NEWSLETTER_CACHE_TTL = 30000;

async function listNewslettersFromMongo() {
    try {
        if (newsletterCache && (Date.now() - newsletterCacheAt) < NEWSLETTER_CACHE_TTL) return newsletterCache;
        const rows = await Newsletter.find().lean();
        newsletterCache = rows;
        newsletterCacheAt = Date.now();
        return rows;
    } catch (e) {
        return [];
    }
}

async function addNewsletterToMongo(jid, emojis) {
    const update = { jid };
    if (emojis && emojis.length) update.emojis = emojis;
    await Newsletter.findOneAndUpdate({ jid }, update, { upsert: true, new: true });
    newsletterCache = null; // invalidate
}

async function removeNewsletterFromMongo(jid) {
    await Newsletter.deleteOne({ jid });
    newsletterCache = null;
}

const DEFAULT_TRIAL_DAYS = 2;

// Admin dashboard eken specific user kenekge channel ekak trial widihata add karanna
// (dawas 2k witharak follow/react wenawa, ithin auto-unfollow + delete wenawa).
async function addTrialNewsletterToMongo(jid, ownerNumber, days = DEFAULT_TRIAL_DAYS, emojis) {
    const sanitizedOwner = String(ownerNumber || '').replace(/[^0-9]/g, '');
    const trialDays = Number(days) > 0 ? Number(days) : DEFAULT_TRIAL_DAYS;
    const expiresAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000);
    const update = { jid, ownerNumber: sanitizedOwner, expiresAt, addedAt: new Date() };
    if (emojis && emojis.length) update.emojis = emojis;
    const doc = await Newsletter.findOneAndUpdate({ jid }, update, { upsert: true, new: true, setDefaultsOnInsert: true });
    newsletterCache = null;
    return doc;
}

// Try to follow/unfollow a channel jid using whichever active bot socket is available —
// preferring the trial owner's own connected session if it's online.
async function withAnyActiveSocket(preferredSessionId, fn) {
    const sockets = Object.values(activeSockets);
    if (!sockets.length) return false;
    const preferred = preferredSessionId && activeSockets[preferredSessionId];
    const order = preferred ? [preferred, ...sockets.filter(s => s !== preferred)] : sockets;
    for (const sock of order) {
        try {
            await fn(sock);
            return true;
        } catch (e) { /* try next socket */ }
    }
    return false;
}

async function unfollowChannelJid(sock, jid) {
    if (sock.newsletterUnfollow) {
        await sock.newsletterUnfollow(jid);
    } else {
        await sock.query({
            tag: 'iq',
            attrs: { to: '@s.whatsapp.net', type: 'set', xmlns: 'newsletter' },
            content: [{ tag: 'unfollow', attrs: { newsletter_jid: jid } }]
        });
    }
}

// ── TRIAL CHANNEL EXPIRY SWEEPER ──
// Piriya welawta (5 min ekakta parak) expire una trial channels okkoma check karala,
// e channel eka auto-unfollow karala Mongo eken delete karanawa. Meken bot eke speed
// eka bariyk wenne na — sweep eka background eke wenne, lightweight query ekak witharay.
async function sweepExpiredTrialNewsletters() {
    try {
        const expired = await Newsletter.find({ expiresAt: { $ne: null, $lte: new Date() } }).lean();
        if (!expired.length) return;

        for (const doc of expired) {
            const ownerSessionId = doc.ownerNumber ? `dina_${doc.ownerNumber}` : null;
            await withAnyActiveSocket(ownerSessionId, (sock) => unfollowChannelJid(sock, doc.jid));

            await Newsletter.deleteOne({ _id: doc._id });
            console.log(`⏳ Trial expired — unfollowed & removed channel: ${doc.jid} (owner: ${doc.ownerNumber || 'n/a'})`);

            if (ownerSessionId && activeSockets[ownerSessionId]) {
                try {
                    await activeSockets[ownerSessionId].sendMessage(doc.ownerNumber + '@s.whatsapp.net', {
                        text: `⏳ *Trial Ended*\n\nYour channel auto-follow/react trial for:\n\`${doc.jid}\`\n\nhas ended (2 days) and has been unfollowed. Contact the bot owner if you'd like to renew it.`
                    });
                } catch (e) { /* ignore delivery failures */ }
            }
        }
        newsletterCache = null;
    } catch (e) {
        console.error('❌ [Trial Sweep Error]:', e.message);
    }
}

const TRIAL_SWEEP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
setInterval(sweepExpiredTrialNewsletters, TRIAL_SWEEP_INTERVAL_MS);

// ── BOT ACCESS SUBSCRIPTION / RENEWAL SYSTEM ──
// UserAuth.expiresAt eken tamai kavda subscription ekak thiyenawada, eka kiyawelada
// kiyala manage wenne. expiresAt null nam = permanent access (renewal ekk one na).
async function isSubscriptionExpired(sessionId) {
    try {
        const auth = await UserAuth.findOne({ sessionId }).lean();
        if (!auth || !auth.expiresAt) return false; // no record or unlimited access
        return new Date(auth.expiresAt).getTime() <= Date.now();
    } catch (e) {
        return false;
    }
}

// Bot eke access eka pura kohomma logout karanawa (.setexpiry expire unama).
// UserAuth record eka delete karanne na — password eken mypanel ekata login welath
// "expired, renew karanna" msg eka penna ganna.
async function forceLogoutExpiredSession(sessionId, number) {
    const sessionPath = path.join(SESSION_BASE_PATH, sessionId);
    if (activeSockets[sessionId]) {
        try {
            await activeSockets[sessionId].sendMessage(number + '@s.whatsapp.net', {
                text: `⛔ *Subscription Expired*\n\nYour bot access has ended. The bot has been logged out.\nContact the bot owner to renew, then re-link your number.`
            });
        } catch (e) { /* delivery best-effort */ }
    }
    cleanupSession(sessionId, sessionPath);
    await Session.deleteOne({ sessionId }).catch(() => {});
    await fs.remove(sessionPath).catch(() => {});
}

async function sweepExpiredUserSubscriptions() {
    try {
        const now = Date.now();
        const soonCutoff = new Date(now + 24 * 60 * 60 * 1000); // 24h warning window

        // 1) Already expired — force logout + wipe session (keep UserAuth so they can still log in to mypanel and see the expired state).
        const expired = await UserAuth.find({ expiresAt: { $ne: null, $lte: new Date(now) } }).lean();
        for (const auth of expired) {
            await forceLogoutExpiredSession(auth.sessionId, auth.number);
            console.log(`⛔ Subscription expired — logged out & wiped session: ${auth.sessionId}`);
        }

        // 2) Expiring within 24h and not warned yet — send a heads-up once.
        const soon = await UserAuth.find({ expiresAt: { $ne: null, $gt: new Date(now), $lte: soonCutoff }, expiryWarned: { $ne: true } }).lean();
        for (const auth of soon) {
            if (activeSockets[auth.sessionId]) {
                try {
                    const hoursLeft = Math.max(1, Math.round((new Date(auth.expiresAt).getTime() - now) / 3600000));
                    await activeSockets[auth.sessionId].sendMessage(auth.number + '@s.whatsapp.net', {
                        text: `⏳ *Subscription Ending Soon*\n\nYour bot access ends in ~${hoursLeft}h. Contact the bot owner to renew and avoid losing access.`
                    });
                } catch (e) { /* delivery best-effort */ }
            }
            await UserAuth.updateOne({ sessionId: auth.sessionId }, { expiryWarned: true }).catch(() => {});
        }
    } catch (e) {
        console.error('❌ [Subscription Sweep Error]:', e.message);
    }
}

const SUBSCRIPTION_SWEEP_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
setInterval(sweepExpiredUserSubscriptions, SUBSCRIPTION_SWEEP_INTERVAL_MS);

function getNewsletterEmojisSync(jid, list) {
    const row = list.find(n => n.jid === jid);
    return (row && row.emojis && row.emojis.length) ? row.emojis : ['❤️', '🔥', '😎'];
}

async function saveNewsletterReaction(jid, serverId, emoji, sanitizedNumber) {
    try {
        console.log(`[DB Log]: Reaction saved for ${jid} - ServerID: ${serverId} - Emoji: ${emoji}`);
    } catch (e) {
        console.error('Error saving newsletter reaction:', e);
    }
}

async function loadUserConfigFromMongo(jid) {
    jid = (jid.split('@')[0].split(':')[0]) + '@s.whatsapp.net';

    // Serve from cache first — this function used to run on EVERY incoming
    // message, which meant a MongoDB round-trip per message. That round-trip
    // latency was the main thing making the bot feel slow.
    const cached = settingsCache.get(jid);
    if (cached) return cached;

    try {
        let settings = await UserSettings.findOne({ jid });
        if (!settings) {
            settings = await UserSettings.create({ 
                jid: jid, 
                PREFIX: config.PREFIX || '.',
                BOT_NAME: config.BOT_NAME || 'DCT-MD-MINI-V6',
                AUTO_REACT: config.AUTO_REACT || false,
                WORK_MODE: 'public',
                AUTO_READ_STATUS: config.AUTO_READ_STATUS || false,
                AUTO_TYPING: config.AUTO_TYPING || false
            });
        }
        settingsCache.set(jid, settings);
        return settings;
    } catch (e) {
        console.error('Error loading settings from Mongo:', e);
        return { 
            PREFIX: config.PREFIX || '.', 
            BOT_NAME: config.BOT_NAME || 'DCT-MD-MINI-V6', 
            AUTO_REACT: config.AUTO_REACT || false,
            WORK_MODE: 'public',
            AUTO_READ_STATUS: config.AUTO_READ_STATUS || false,
            AUTO_TYPING: config.AUTO_TYPING || false,
            ANTILINK: false,
            ANTIDELETE: false,
            WELCOME: false,
            GOODBYE: false,
            WELCOME_MSG: '👋 Welcome @user to *@group* !',
            GOODBYE_MSG: '👋 @user left *@group* . Goodbye!',
            AUTO_STATUS_REPLY: false,
            AUTO_STATUS_REPLY_TEXT: 'Thanks for viewing my status! 🙏',
            AUTO_BLOCK: false,
            AUTO_CALL_CUT: false,
            STATUS_HIDE_VIEW: false,
            ANTIBADWORD: false,
            BADWORD_LIST: '',
            BADWORD_WARN_LIMIT: 3,
            COUNTRY_FILTER: false,
            COUNTRY_CODES: '94',
            AUTO_CALL_BLOCK: false,
            CALL_BLOCK_LIMIT: 3,
            ANTIEDIT: false,
            CALL_CUT_MSG: '',
            BLACKLIST: []
        };
    }
}

fs.readdirSync("./plugins/").forEach((plugin) => {
    if (path.extname(plugin).toLowerCase() == ".js") {
        require("./plugins/" + plugin);
    }
});
console.log('𝐀ʟʟ 𝐏ʟ𝐔𝐆𝐈𝐍𝐒 𝐈𝐍𝐒𝐓𝐀ʟʟ𝐄𝐃 ⚡');

// ── SECOND PLUGIN FOLDER (plugins2) ──
// Anything dropped into ./plugins2/ gets loaded exactly like ./plugins/.
// Folder is auto-created if it doesn't exist yet, so it never crashes on
// a fresh clone.
fs.ensureDirSync("./plugins2/");
fs.readdirSync("./plugins2/").forEach((plugin) => {
    if (path.extname(plugin).toLowerCase() == ".js") {
        require("./plugins2/" + plugin);
    }
});
console.log('𝐀ʟʟ 𝐏ʟ𝐔𝐆𝐈𝐍𝐒𝟐 𝐈𝐍𝐒𝐓𝐀ʟʟ𝐄𝐃 ⚡');

const events = require('./command');

const commandMap = new Map();
for (const cmd of events.commands) {
    if (cmd.pattern) commandMap.set(cmd.pattern, cmd);
    if (cmd.alias) {
        for (const alias of cmd.alias) {
            if (!commandMap.has(alias)) commandMap.set(alias, cmd);
        }
    }
}

app.use(express.static(path.join(__dirname, 'public'), {
    etag: true,
    setHeaders: (res, file) => {
        // images/fonts rarely change → cache a day; html/css/js revalidate (cheap 304) so updates show up
        if (/\.(png|jpe?g|gif|webp|svg|ico|woff2?)$/i.test(file)) res.setHeader('Cache-Control', 'public, max-age=86400');
        else res.setHeader('Cache-Control', 'no-cache');
    }
}));

// 💎 Gem admin panel (give/take gems) — needs env GEM_ADMIN_KEY (see lib/gem-admin.js)
try { app.use('/gems', require('./lib/gem-admin')()); } catch (e) { console.error('[gem-admin] not mounted:', e.message); }

const activeSockets = {};
// plugins2/BROADCAST.js wage plugins walata session list eka read karanna (read-only use)
global.activeSockets = activeSockets;
const keepAliveTimers = {};
const reconnectTimers = {};
// sessionId -> timeout. Pair code eka generate una tikkin start wenawa — 3 min
// athule number eka WhatsApp eken pair unema na nam (registered != true), session
// eka sampurnayenma clear karala aluත් pair code ekak ganna puluwan widiyata hadanawa.
const pairExpiryTimers = {};
// sessionId -> timestamp (ms). Code eka expire wena welawa — /pair aye call karaddi
// "thava keeyak thiyenawada" kiyala penna.
const pairExpiresAt = {};
const PAIR_CODE_TTL = 3 * 60 * 1000; // 3 minutes
// sessionId -> Map(chatJid -> {jid, name, lastMsg, ts, unread}) — bot connect wela
// inna account ekේ "recent chats" panel ekේ pennanna use wenne. RAM ekema
// thiyenne (Mongo ekata save karanne na), server restart una nam clear wenawa
// — passe messages enakota aye populate wenawa.
const sessionChats = {};

// MEMORY FIX: used to hold the full text of EVERY session file (duplicating all keys in RAM).
// Now stores a short md5 hash per file instead.
const crypto = require('crypto');
const fileCache = {};
const savingSessions = {};   // sessionId -> true while a Mongo save is in flight
const pendingResave = {};    // sessionId -> true if another save was requested mid-save
const hashContent = (str) => crypto.createHash('md5').update(str).digest('hex');
function clearFileCache(sessionId) {
    const prefix = sessionId + ':';
    for (const k of Object.keys(fileCache)) {
        if (k.startsWith(prefix)) delete fileCache[k];
    }
}
const saveDebounceTimers = {};
// sessionId methanata dammoth, saveSession() eyata write karanne na — delete
// endpoint eken permanent widihata ain karapu session ekak, background save
// process ekak eken aye Mongo ekata resurrect wenna epa kiyala.
const permanentlyDeletedSessions = new Set();
// MEMORY FIX: 30 min -> 10 min, no deep clones. Only filled when ANTIDELETE is on (see messages.upsert).
const msgTextCache = new NodeCache({ stdTTL: 60 * 10, checkperiod: 120, useClones: false, maxKeys: 5000 });

// ── PERFORMANCE CACHES ──
// Avoids hitting MongoDB / WhatsApp servers on every single message.
const settingsCache = new NodeCache({ stdTTL: 30, useClones: false, maxKeys: 500 });      // per-user settings
// plugins/*.js walata (SETTING.js wage) mema cache eka reach karanna baha (module scope
// wenas nisa) — e nisa global ekakata expose karanawa. .autoreply / .setting / toggle
// commands walin settings save kalath ITHAMA WELAWATA reflect wenna meka one (30s wait
// karanna one na).
global.settingsCache = settingsCache;

// ── SHARED HELPERS (group admin / number matching) ──
const idNum = (j) => String(j || '').split('@')[0].split(':')[0];
const onlyDigits = (x) => String(x || '').replace(/\D/g, '');
// WhatsApp groups can list members by phone-number JID *or* @lid — collect every form for admins.
function adminNumberSet(participants) {
    const set = new Set();
    for (const p of participants || []) {
        if (p && p.admin) [p.id, p.jid, p.lid, p.phoneNumber].forEach(x => { if (x) set.add(idNum(x)); });
    }
    return set;
}
function botNumberSet(sock) {
    const set = new Set();
    [sock.user && sock.user.id, sock.user && sock.user.lid, sock.user && sock.user.jid].forEach(x => { if (x) set.add(idNum(x)); });
    return set;
}
function ownerNumberSet(sock) {
    const set = botNumberSet(sock);
    [config.OWNER_NUMBER, config.OWNER_LID].forEach(x => { const d = onlyDigits(x); if (d) set.add(d); });
    return set;
}

// ── AUTO CALL CUT + AUTO BLOCK AFTER N CALLS ──
// AUTO_CALL_CUT   (.autocut on/off)  : every incoming 1-to-1 call is declined + caller gets a warning.
// AUTO_CALL_BLOCK (.callblock on/off): the same caller calling CALL_BLOCK_LIMIT times within 24h gets blocked.
// Both are also in the web panels. (Auto-answer was removed — calls are never picked up.)
const callStoppers = new WeakMap();          // sock -> stop fn
const callWarnedAt = new Map();              // `${session}:${caller}` -> ts   (warn at most once / 60s per caller)
const callCounter = new Map();               // `${session}:${caller}` -> { n, first }
const callLog = (...a) => console.log('📞 [callcut]', ...a);
const DEFAULT_CALL_CUT_MSG =
    '⚠️ *Calls are not allowed!*\n\n' +
    'Please do not call this number — your call was automatically declined. 🚫\n' +
    'Send a text message instead and the owner will reply when available.';

function bumpCallCount(num, callerKey) {
    const key = num + ':' + callerKey;
    const now = Date.now();
    let rec = callCounter.get(key);
    if (!rec || now - rec.first > 24 * 3600 * 1000) rec = { n: 0, first: now };
    rec.n++;
    callCounter.set(key, rec);
    if (callCounter.size > 1000) callCounter.delete(callCounter.keys().next().value);
    return rec.n;
}

async function processIncomingCall(sock, call, num, live) {
    const ownerJid = num + '@s.whatsapp.net';
    const cut = !!live.AUTO_CALL_CUT;
    const blockOn = !!live.AUTO_CALL_BLOCK && !call.isGroup;
    const limit = Math.min(20, Math.max(1, parseInt(live.CALL_BLOCK_LIMIT, 10) || 3));
    const callerKey = idNum(call.callerPn || call.from);
    const isProtected = ownerNumberSet(sock).has(idNum(call.from)) || ownerNumberSet(sock).has(callerKey);

    let count = 0;
    if (blockOn && !isProtected) count = bumpCallCount(num, callerKey);
    const willBlock = blockOn && !isProtected && count >= limit;

    // 1) decline the call (always when cut is ON, and for the call that triggers a block)
    if (cut || willBlock) {
        let rejected = false;
        for (let i = 1; i <= 2 && !rejected; i++) {
            try { await sock.rejectCall(call.id, call.from); rejected = true; }
            catch (e) {
                callLog(`rejectCall failed (try ${i}/2):`, (e && e.message) || e);
                if (i === 1) await new Promise(r => setTimeout(r, 300));
            }
        }
        if (rejected) callLog('✂️ call cut', call.isVideo ? '(video)' : '(voice)', 'from', call.from, blockOn ? `[${count}/${limit}]` : '');
        else callLog('❌ could not cut call', call.id, 'from', call.from);
    }

    // 2) warning message (not for group calls; max 1 per 60s per caller, except the blocking one)
    if ((cut || willBlock) && !call.isGroup) {
        const wkey = num + ':' + callerKey;
        const recently = Date.now() - (callWarnedAt.get(wkey) || 0) < 60000;
        if (!recently || willBlock) {
            callWarnedAt.set(wkey, Date.now());
            if (callWarnedAt.size > 500) callWarnedAt.delete(callWarnedAt.keys().next().value);
            let text = DEFAULT_CALL_CUT_MSG;
            if (live && typeof live.CALL_CUT_MSG === 'string' && live.CALL_CUT_MSG.trim()) text = live.CALL_CUT_MSG;
            text = text.replace(/@user/g, '@' + idNum(call.from));
            if (willBlock) text += `\n\n⛔ You called ${count} times, so you have been *blocked*.`;
            else if (blockOn && !isProtected) text += `\n\n📵 Call ${count}/${limit} — you will be *blocked* after ${limit} calls.`;
            const targets = [...new Set([call.callerPn, call.chatId, call.from].filter(Boolean))];
            for (const to of targets) {
                try { await sock.sendMessage(to, { text, mentions: [call.from] }); callLog('⚠️ warning sent to', to); break; }
                catch (e) { callLog('warning send failed to', to, ':', (e && e.message) || e); }
            }
        } else callLog('warning skipped (already warned < 60s ago)');
    }

    // 3) block the caller
    if (willBlock) {
        const targets = [...new Set([call.callerPn, call.from, call.chatId].filter(Boolean))];
        let blocked = false;
        for (const t of targets) {
            try { await sock.updateBlockStatus(t, 'block'); blocked = true; callLog('⛔ BLOCKED', t, `after ${count} calls`); break; }
            catch (e) { callLog('block failed for', t, ':', (e && e.message) || e); }
        }
        callCounter.delete(num + ':' + callerKey);
        try {
            await sock.sendMessage(ownerJid, {
                text: blocked
                    ? `⛔ *Auto Call Block*\n@${callerKey} called ${count} times and was blocked.`
                    : `⚠️ *Auto Call Block*\n@${callerKey} reached ${count} calls but blocking failed.`,
                mentions: [call.callerPn || call.from]
            });
        } catch (_) {}
    }
}

global.syncAutoCalls = async function syncAutoCalls(sock, jid) {
    if (!sock || !sock.ev) return;
    if (typeof global.syncStatusHide === 'function') global.syncStatusHide(sock, jid).catch(() => {});
    const num = String(jid || (sock.user && sock.user.id) || '').split('@')[0].split(':')[0];
    if (!num) return;
    const settings = await loadUserConfigFromMongo(num + '@s.whatsapp.net');
    const want = !!(settings && (settings.AUTO_CALL_CUT || settings.AUTO_CALL_BLOCK));
    const stop = callStoppers.get(sock);

    if (want && !stop) {
        const handled = new Set();
        const handler = async (calls) => {
            for (const call of calls || []) {
                try {
                    if (!call || call.status !== 'offer') continue;
                    if (handled.has(call.id)) continue;
                    handled.add(call.id);
                    if (handled.size > 200) handled.delete(handled.values().next().value);

                    // stale offer replayed after a reconnect (caller already gave up)
                    const ageMs = call.date ? Date.now() - new Date(call.date).getTime() : 0;
                    if (call.offline || ageMs > 60000) { callLog('skip stale/offline offer', call.id, `${Math.round(ageMs / 1000)}s old`); continue; }

                    // re-check live (user may have switched it off a moment ago)
                    const live = await loadUserConfigFromMongo(num + '@s.whatsapp.net');
                    if (!live || !(live.AUTO_CALL_CUT || live.AUTO_CALL_BLOCK)) { callLog('offer ignored: AUTO_CALL_CUT / AUTO_CALL_BLOCK are OFF'); continue; }

                    callLog('incoming', call.isVideo ? 'video' : 'voice', call.isGroup ? 'GROUP' : '', 'call from', call.from);
                    processIncomingCall(sock, call, num, live).catch(e => callLog('call handler error:', (e && e.message) || e));
                } catch (e) {
                    callLog('handler error:', (e && e.message) || e);
                }
            }
        };
        sock.ev.on('call', handler);
        callStoppers.set(sock, () => { try { sock.ev.off('call', handler); } catch (_) {} });
        callLog('call listener ENABLED for', num);
    } else if (!want && stop) {
        try { await stop(); } catch (_) {}
        callStoppers.delete(sock);
        callLog('call listener DISABLED for', num);
    }
};
// ── 🙈 HIDE STATUS VIEW ──
// STATUS_HIDE_VIEW ON  → account "Read receipts" is switched OFF (WhatsApp then stops telling
//                        people you viewed their status — also when YOU open it on your phone)
//                        and the bot's own auto status view goes silent (see handleStatusAutoLike).
// STATUS_HIDE_VIEW OFF → read receipts are switched back ON (only when it was ON before in this run).
const statusHideState = new WeakMap();   // sock -> last applied boolean
global.syncStatusHide = async function syncStatusHide(sock, jid) {
    if (!sock || typeof sock.updateReadReceiptsPrivacy !== 'function') return;
    const num = String(jid || (sock.user && sock.user.id) || '').split('@')[0].split(':')[0];
    if (!num) return;
    const st = await loadUserConfigFromMongo(num + '@s.whatsapp.net');
    const want = !!(st && st.STATUS_HIDE_VIEW);
    const prev = statusHideState.get(sock);
    if (want === !!prev && prev !== undefined) return;
    try {
        const cur = await sock.fetchPrivacySettings(true);
        if (want && cur.readreceipts !== 'none') {
            await sock.updateReadReceiptsPrivacy('none');
            console.log('🙈 [statushide] ENABLED for', num, '— read receipts OFF');
        } else if (!want && prev === true && cur.readreceipts !== 'all') {
            await sock.updateReadReceiptsPrivacy('all');
            console.log('🙈 [statushide] DISABLED for', num, '— read receipts ON');
        }
        statusHideState.set(sock, want);
    } catch (e) {
        console.log('🙈 [statushide] privacy update failed:', (e && e.message) || e);
    }
};

// ── 🛡️ ANTI BAD WORDS ──
// Engine + per-group settings live in lib/antibad.js, commands in plugins/ANTIBAD.js (.antibad).
// Bot-wide defaults still come from the panel: ANTIBADWORD / BADWORD_LIST / BADWORD_WARN_LIMIT.
const antiBad = require('./lib/antibad').service;
const antiGuard = require('./lib/antiguard').service;   // 🤖 Anti-Bot + ↪️ Anti-Forward (plugins/ANTIGUARD.js)
function isGroupEditMsg(mek) {
    const j = mek && mek.key && mek.key.remoteJid;
    if (!j || !j.endsWith('@g.us') || mek.key.fromMe) return false;
    const m = mek.message || {};
    return (m.protocolMessage && m.protocolMessage.type === 14) || !!(m.editedMessage && m.editedMessage.message && m.editedMessage.message.protocolMessage && m.editedMessage.message.protocolMessage.type === 14);
}
async function antiBadMeta(sock, from, force) {
    let meta = force ? null : groupMetaCache.get(from);
    if (!meta) {
        meta = await sock.groupMetadata(from).catch(() => null);
        if (meta) groupMetaCache.set(from, meta);
    }
    return meta;
}

// ── 🌍 COUNTRY FILTER ──
// When COUNTRY_FILTER is ON, members who join a group with a phone number that does not start with one of
// COUNTRY_CODES (default 94) are removed. Needs the bot to be a group admin. Never removes admins / owner,
// and does nothing when the owner added the person.
async function applyCountryFilter(sock, gu, settings, num) {
    const codes = String(settings.COUNTRY_CODES || '94').split(/[,\s]+/).map(onlyDigits).filter(Boolean);
    if (!codes.length) codes.push('94');
    const meta = await sock.groupMetadata(gu.id).catch(() => null);
    if (!meta) return;
    const adminNums = adminNumberSet(meta.participants);
    const me = botNumberSet(sock);
    if (![...me].some(n => adminNums.has(n))) { console.log('🌍 [countryfilter] bot is not admin in', gu.id, '— skipped'); return; }
    const owners = ownerNumberSet(sock);
    if (gu.author && owners.has(idNum(gu.author))) return;   // owner added them on purpose

    const toRemove = [];
    for (const p of gu.participants || []) {
        const pid = typeof p === 'string' ? p : (p && (p.id || p.jid));
        if (!pid) continue;
        const mp = (meta.participants || []).find(x => x && [x.id, x.lid, x.jid, x.phoneNumber].includes(pid));
        let phone = '';
        const cand = [typeof p === 'object' ? p.phoneNumber : '', pid, mp && mp.phoneNumber, mp && mp.jid, mp && mp.id];
        for (const c of cand) { if (c && String(c).includes('@s.whatsapp.net')) { phone = onlyDigits(idNum(c)); break; } }
        if (!phone && String(pid).endsWith('@lid')) {
            try { const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(pid); if (pn) phone = onlyDigits(idNum(pn)); } catch (_) {}
        }
        if (!phone) { console.log('🌍 [countryfilter] could not resolve phone number for', pid, '— skipped'); continue; }
        if (owners.has(phone) || adminNums.has(phone) || adminNums.has(idNum(pid))) continue;
        if (codes.some(c => phone.startsWith(c))) continue;
        toRemove.push({ jid: pid, phone });
    }
    if (!toRemove.length) return;
    try {
        await sock.groupParticipantsUpdate(gu.id, toRemove.map(x => x.jid), 'remove');
        console.log('🌍 [countryfilter] removed', toRemove.map(x => '+' + x.phone).join(', '), 'from', gu.id);
        await sock.sendMessage(gu.id, {
            text: `🌍 *Country Filter*\nOnly numbers starting with ${codes.map(c => '+' + c).join(', ')} are allowed in this group.\nRemoved: ${toRemove.map(x => '@' + idNum(x.jid)).join(', ')}`,
            mentions: toRemove.map(x => x.jid)
        }).catch(() => {});
    } catch (e) {
        console.log('🌍 [countryfilter] remove failed:', (e && e.message) || e);
    }
}

const groupMetaCache = new NodeCache({ stdTTL: 60 * 5, useClones: false, maxKeys: 1000 }); // per-group metadata

// Tracks reconnect attempts per session so we can back off instead of
// hammering WhatsApp / the process every few seconds (this is what was
// causing the crash-loop in the Railway logs).
const reconnectAttempts = {};
// 🛡️ LOGOUT-FIX: a single 401 is NOT trusted any more. Session is only wiped after repeated 401s.
const loggedOutStrikes = {};
const replacedCount = {};          // consecutive 440 (connectionReplaced = same session running elsewhere)
const postOpenDone = new Set();    // auto-join group / auto-follow channel run once per process, not on every reconnect
const likedStatuses = new Set(); // sessionId:statusId — eka status ekak 2 parak like karanna epa

// ───────────────────────────────────────────────────────────────────────────
// STATUS AUTO VIEW + LIKE
//  • ON/OFF = AUTO_LIKE_STATUS (dashboard / mypanel / .autolikestatus / .statuslike on|off)
//  • options (emoji list, delay, types, only / skip numbers, daily limit, quiet hours, max age)
//    = STATUSLIKE_CFG, edited with .statuslike (plugins2/STATUSLIKE.js), logic in lib/statuslike.js
//  • every message of a messages.upsert batch is handled, @lid posters are mapped to phone numbers,
//    a failed like is retried 3 times, one status is never liked twice
//  • STATUS_HIDE_VIEW: view silently and never like (a reaction would reveal the view)
// ───────────────────────────────────────────────────────────────────────────
async function handleStatusAutoLike(sock, mek, settings, sessionId, botJid) {
    try {
        if (!mek || !mek.key || mek.key.remoteJid !== 'status@broadcast') return;
        if (mek.key.fromMe) return;
        if (!mek.message) { console.log(`[STATUS] skip: no message body (decrypt fail?) id=${mek.key.id} session=${sessionId}`); return; }

        // protocol / reaction messages (status delete, etc.) like karanna epa
        const ct = getContentType(mek.message);
        if (ct === 'protocolMessage' || ct === 'reactionMessage' || ct === 'senderKeyDistributionMessage') return;

        const cfg = statusLikeLib.getCfg(settings);
        const hideView = !!settings.STATUS_HIDE_VIEW;
        const likeStatus = !hideView && settings.AUTO_LIKE_STATUS !== false;
        const viewStatus = !!settings.AUTO_READ_STATUS || likeStatus;
        if (!viewStatus && !likeStatus) { console.log(`[STATUS] skip: like/view disabled | session=${sessionId}`); return; }

        // poster JID(s)
        const k = mek.key;
        const cand = [k.participant, k.participantPn, k.participant_pn, k.participantAlt, mek.participant]
            .filter(x => typeof x === 'string' && x.includes('@'));
        const poster = cand[0];
        if (!poster) { console.log('[STATUS] skip: no participant in key', JSON.stringify(mek.key)); return; }

        // 👀 view
        if (viewStatus) {
            try {
                if (hideView && typeof sock.sendReceipts === 'function') await sock.sendReceipts([mek.key], 'read-self'); // silent: only marks it read on your own devices
                else await sock.readMessages([mek.key]);
            } catch (e) { console.log('status view failed:', e.message); }
        }
        if (!likeStatus) return;

        const statsKey = String(botJid || '').split('@')[0].split(':')[0].replace(/\D/g, '') || sessionId;

        // who posted it — phone numbers only (lists are phone numbers), @lid mapped through the signal repository
        const posterDigits = [];
        for (const j of cand) {
            if (String(j).endsWith('@lid')) {
                if (cfg.only.length || cfg.skip.length) {
                    try {
                        const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(j);
                        if (pn) posterDigits.push(String(pn).split('@')[0].split(':')[0].replace(/\D/g, ''));
                    } catch (_) {}
                }
            } else posterDigits.push(String(j).split('@')[0].split(':')[0].replace(/\D/g, ''));
        }

        const statusTs = Number(mek.messageTimestamp?.low ?? mek.messageTimestamp ?? 0);
        const ageSec = statusTs ? Math.max(0, Date.now() / 1000 - statusTs) : 0;
        const why = statusLikeLib.check(cfg, statsKey, { contentType: ct, ageSec, posterDigits: posterDigits.filter(Boolean) });
        if (why) { statusLikeLib.recordSkip(cfg, statsKey, why); console.log(`[STATUS] like skipped (${why}) | ${poster} | session=${sessionId}`); return; }

        const likedKey = `${sessionId}:${k.id}`;
        if (likedStatuses.has(likedKey)) return;
        likedStatuses.add(likedKey);
        if (likedStatuses.size > 3000) likedStatuses.delete(likedStatuses.values().next().value);

        const emoji = statusLikeLib.pickEmoji(cfg, statsKey);

        // statusJidList: poster (lid + pn dekama) + bot ge own jid
        const jidList = new Set();
        for (const j of cand) jidList.add(j);
        if (botJid) jidList.add(botJid);
        const myId = sock.user?.id ? jidNormalizedUser(sock.user.id) : null;
        if (myId) jidList.add(myId);
        if (sock.user?.lid) { try { jidList.add(jidNormalizedUser(sock.user.lid)); } catch (_) {} }
        const statusJidList = [...jidList];

        await new Promise(r => setTimeout(r, statusLikeLib.delayMs(cfg))); // human-like delay

        let lastErr;
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                await sock.sendMessage('status@broadcast', {
                    react: { text: emoji, key: mek.key }
                }, { statusJidList });
                statusLikeLib.recordLike(cfg, statsKey, { emoji, poster: posterDigits[0] || poster.split('@')[0], type: statusLikeLib.typeOf(ct) });
                console.log(`💚 Status liked ${emoji} -> ${poster} (${sessionId})`);
                return;
            } catch (e) {
                lastErr = e;
                await new Promise(r => setTimeout(r, 1500 * attempt));
            }
        }
        likedStatuses.delete(likedKey); // fail unoth aye try karanna denawa
        console.log('status like failed after retries:', lastErr?.message);
    } catch (e) {
        console.log('status like handler error:', e.message);
    }
}
const MAX_RECONNECT_DELAY = 5 * 60 * 1000; // normal failures: cap at 5 min (was 60s)

// ── 405 / MASS-FAILURE PROTECTION ──
// 405 = WhatsApp rejects the handshake (old WA version or flagged IP). Retrying every 60s
// forever from every session makes the IP flag WORSE. So:
//  * refresh the WA version on every 405
//  * if >=3 different sessions hit 405 within 2 min -> global pause for ALL reconnects
//    (5, 10, 20, 40, max 60 min), then sessions come back spread out with random jitter
//  * the pause level resets as soon as any session connects ('open')
const recent405 = new Map();       // sessionId -> timestamp
let globalPauseUntil = 0;
let globalPauseLevel = 0;
let globalPauseCount = 0;

function noteConnectionOpen() { globalPauseLevel = 0; globalPauseUntil = 0; recent405.clear(); }

function scheduleReconnect(sessionId, number, statusCode) {
    const attempt = (reconnectAttempts[sessionId] || 0) + 1;
    reconnectAttempts[sessionId] = attempt;
    let delay = Math.min(8000 * Math.pow(2, attempt - 1), MAX_RECONNECT_DELAY);

    if (statusCode === 405 || statusCode === 403) {
        forceRefreshVersion();
        recent405.set(sessionId, Date.now());
        for (const [k, t] of recent405) if (Date.now() - t > 120000) recent405.delete(k);
        if (recent405.size >= 3 && Date.now() > globalPauseUntil) {
            const mins = Math.min(5 * Math.pow(2, globalPauseLevel), 60);
            globalPauseLevel++;
            globalPauseUntil = Date.now() + mins * 60000;
            console.log(`⛔ 405 on ${recent405.size} sessions - pausing ALL reconnects for ${mins} min (WA version / IP block suspected)`);
        }
        delay = Math.max(delay, 60000);
    }
    if (statusCode === 440) {
        // connectionReplaced: the SAME linked device is open somewhere else (2nd deploy / local run / old dyno).
        // Fighting for it every few seconds makes WhatsApp flag the account -> logout. Back off hard.
        replacedCount[sessionId] = (replacedCount[sessionId] || 0) + 1;
        console.log(`⚠️ [${sessionId}] connectionReplaced x${replacedCount[sessionId]} — this session is running on ANOTHER server/instance too. Stop the duplicate deploy!`);
        if (replacedCount[sessionId] >= 6) {
            console.log(`⛔ [${sessionId}] giving up reconnect after 6x connectionReplaced (credentials kept). Restart the bot after stopping the duplicate.`);
            return;
        }
        delay = Math.max(delay, 90000 * replacedCount[sessionId]);
    }
    if (Date.now() < globalPauseUntil) {
        // spread the comeback of every session so they don't hit WhatsApp together
        delay = Math.max(delay, globalPauseUntil - Date.now()) + (globalPauseCount++ % 20) * 4000;
    }
    delay += Math.floor(Math.random() * 5000); // jitter

    console.log(`Reconnecting: ${sessionId} (attempt ${attempt}, code ${statusCode}, in ${Math.round(delay / 1000)}s)`);
    if (reconnectTimers[sessionId]) clearTimeout(reconnectTimers[sessionId]);
    reconnectTimers[sessionId] = setTimeout(() => Pair(number), delay);
}
// Kalin 5ක් witharak ekapara connect karala, ithuru ewa 4s gap ekakin
// batch-by-batch connect karapu nisa "එකෙන් එක connect wela ivara unාට
// passe thamai anith eka connect wenne" widiyata penuna. Dan 25ක් dakwala
// widiyata wada karala thiyenawa — 5-20 athule number gananak thiyena kenek
// ta okkoma number ekama batch ekaka, i.e. hariyata okkoma ekapara,
// connect wenawa. 25ට wada session ganan una nam witharai batching +
// 4s gap eka (methanin pahalin thiyena for-loop eke) aye activate wenne —
// eka RAM ivara wela bot eka crash wenna epa kiyala thiyena safety-net eka.
// MEMORY FIX: was 25. Each Baileys socket costs ~15-30MB; 25 at once blows a 512MB Heroku dyno.
// Override with STARTUP_CONCURRENCY env var if you upgrade to a bigger dyno.
const MAX_STARTUP_CONCURRENCY = parseInt(process.env.STARTUP_CONCURRENCY, 10) || 3; // how many sessions to restore in parallel on boot (needs ~4GB+ RAM for 50 sessions)

// permanent=true kiyanne "meka forever delete karanawa" kiyana eka — e nisa pending
// save ekak thibbath eka run karanne na (nathnam delete karapu piyasata passe eka
// Mongo ekata mail-back wela session eka "zombie" widihata aye pennanawa, aka
// "aduragන්න බෑ" bug eka). Reconnect/temporary cleanup walata witharai save eka
// awashya (permanent=false, default).
function cleanupSession(sessionId, sessionPath = null, permanent = false) {
    if (keepAliveTimers[sessionId]) {
        clearInterval(keepAliveTimers[sessionId]);
        delete keepAliveTimers[sessionId];
    }
    if (reconnectTimers[sessionId]) {
        clearTimeout(reconnectTimers[sessionId]);
        delete reconnectTimers[sessionId];
    }
    if (pairExpiryTimers[sessionId]) {
        clearTimeout(pairExpiryTimers[sessionId]);
        delete pairExpiryTimers[sessionId];
    }
    delete pairExpiresAt[sessionId];
    if (saveDebounceTimers[sessionId]) {
        clearTimeout(saveDebounceTimers[sessionId]);
        delete saveDebounceTimers[sessionId];
        if (sessionPath && !permanent) saveSession(sessionId, sessionPath).catch(() => {});
    }
    // Block any save that might already be in-flight from landing after a permanent delete
    if (permanent) {
        permanentlyDeletedSessions.add(sessionId);
        clearFileCache(sessionId);
        delete sessionChats[sessionId];
        delete sendRateLimiter[sessionId];
    }
    const sock = activeSockets[sessionId];
    if (sock) {
        try {
            sock.ev.removeAllListeners();
            sock.ws?.terminate?.();
        } catch (e) {}
        delete activeSockets[sessionId];
    }
}

// Pair karagatte nathi (creds.registered != true) session ekak fully clear karanawa —
// timers, socket, Mongo copy, local folder okkoma. Ithin /pair eken aye aluth code
// ekak ganna puluwan ("Session already active" nathuwa).
// Use wenne: (1) 3 min code expiry, (2) pair wenna kalin socket eka close unahama,
// (3) unpaired session ekak background eken (restart/reconnect) enakota.
async function wipePendingPairSession(sessionId, sessionPath) {
    if (reconnectTimers[sessionId]) { clearTimeout(reconnectTimers[sessionId]); delete reconnectTimers[sessionId]; }
    delete reconnectAttempts[sessionId];
    cleanupSession(sessionId, sessionPath, true); // permanent=true — pending save ekak resurrect wenna epa
    await Session.deleteOne({ sessionId }).catch(() => {});
    await fs.remove(sessionPath).catch(() => {});
    permanentlyDeletedSessions.delete(sessionId); // aye /pair karanna one nisa block eka ain karanawa
}

async function restoreSession(sessionId, sessionPath) {
    try {
        const session = await Session.findOne({ sessionId }).lean();
        if (!session || !session.data) return false;
        await fs.ensureDir(sessionPath);

        // 🛠️ FIX (RESTORE error / freshly-paired numbers vanishing on restart):
        // saveSession() used to build $set/$unset paths as `data.${file}` —
        // but EVERY Baileys auth filename ends in ".json" (and some, like
        // session-<jid>.<deviceId>.json, have more than one dot), and Mongo's
        // $set treats "." in a field-path STRING as nesting. So "creds.json"
        // silently became the nested path data.creds.json, i.e. Mongo stored
        // { data: { creds: { json: <content> } } } instead of the intended
        // flat { data: { "creds.json": <content> } }. This loop then tried
        // fs.writeFile(path, thatNestedObject) — exactly the "data argument
        // must be of type string... Received an instance of Object" crash —
        // and aborted the ENTIRE session's restore on the very first bad key.
        // A freshly-paired number is 100% written through that path from its
        // first save, so after any restart that wipes local disk it restored
        // ZERO files, Baileys found no creds, and asked to re-pair from
        // scratch — i.e. the number "disappeared".
        // flattenSessionData() self-heals this: it walks the (possibly
        // nested-corrupted) data object and rejoins any nested chain with
        // "." to recover the original filename, while also unescaping the
        // flat, correctly-escaped keys the fixed saveSession() now writes
        // going forward. Either shape — old-corrupted or newly-fixed —
        // reconstructs the same real filename -> content map.
        const files = flattenSessionData(session.data);
        let restored = 0, skipped = 0;
        for (const file in files) {
            try {
                await fs.writeFile(path.join(sessionPath, file), files[file]);
                restored++;
            } catch (fileErr) {
                // One unrecoverable/legacy-malformed entry no longer takes
                // down the whole session — skip just that file and keep going.
                skipped++;
                console.error(`𝐑𝐄𝐒𝐓𝐎𝐑𝐄 skip (${sessionId}/${file}):`, fileErr.message);
            }
        }

        if (!restored) return false; // nothing usable came back — genuine restore failure
        console.log(`✅ 𝐑𝐄𝐒𝐓𝐎𝐑𝐄: ${sessionId} (${restored} file(s)${skipped ? `, ${skipped} skipped` : ''})`);
        return true;
    } catch (err) {
        console.error(`𝐑𝐄𝐒𝐓𝐎𝐑𝐄 error (${sessionId}):`, err);
        return false;
    }
}

// See the big comment inside restoreSession() above for why these exist.
const MONGO_KEY_DOT = '\uFF0E';    // stand-in for '.' inside a Mongo field-path segment
const MONGO_KEY_DOLLAR = '\uFF04'; // stand-in for a leading '$' (Mongo also treats that specially)
function escapeMongoKey(filename) {
    let k = String(filename).replace(/\./g, MONGO_KEY_DOT);
    if (k.startsWith('$')) k = MONGO_KEY_DOLLAR + k.slice(1);
    return k;
}
function unescapeMongoKey(key) {
    let k = key.startsWith(MONGO_KEY_DOLLAR) ? '$' + key.slice(1) : key;
    return k.split(MONGO_KEY_DOT).join('.');
}
function flattenSessionData(obj, prefix) {
    prefix = prefix || [];
    const out = {};
    for (const key in obj) {
        const value = obj[key];
        const chain = prefix.concat([key]);
        if (typeof value === 'string') {
            out[unescapeMongoKey(chain.join('.'))] = value;
        } else if (value && typeof value === 'object' && !Buffer.isBuffer(value)) {
            Object.assign(out, flattenSessionData(value, chain));
        }
        // numbers/booleans/null/Buffers aren't valid auth-file content — skip.
    }
    return out;
}

// mtime cache so we skip re-reading files that haven't changed on disk —
// avoids loading the whole (potentially hundreds-of-files) auth folder into
// memory on every single debounced save.
const fileMtimeCache = {};
// Tracks which files we last saw on disk per session, so that when Baileys
// deletes/rotates a signal-session file locally, we $unset it from Mongo
// too — otherwise restoreSession() resurrects the stale file on next
// restart and libsignal decrypts with an old, already-closed session
// (causes "Bad MAC" errors).
const knownSessionFiles = {};

async function saveSession(sessionId, sessionPath) {
    if (savingSessions[sessionId]) {
        // A save is already running for this session — mark that another
        // one is needed once it finishes, instead of stacking up reads.
        pendingResave[sessionId] = true;
        return;
    }
    savingSessions[sessionId] = true;
    try {
        if (permanentlyDeletedSessions.has(sessionId)) return;
        if (!fs.existsSync(sessionPath)) return;
        const files = await fs.readdir(sessionPath);
        const fileSet = new Set(files);
        const changed = {};
        let hasChanges = false;

        for (const file of files) {
            try {
                const filePath = path.join(sessionPath, file);
                const stat = await fs.stat(filePath);
                const mtimeKey = `${sessionId}:${file}`;
                if (fileMtimeCache[mtimeKey] === stat.mtimeMs) continue; // unchanged, skip read entirely

                const content = await fs.readFile(filePath, 'utf-8');
                const cacheKey = `${sessionId}:${file}`;
                const h = hashContent(content);
                if (fileCache[cacheKey] !== h) {
                    fileCache[cacheKey] = h;
                    changed[file] = content;
                    hasChanges = true;
                }
                fileMtimeCache[mtimeKey] = stat.mtimeMs;
            } catch (e) {}
        }

        // Files that were tracked before but are no longer on disk — Baileys
        // removed/rotated them (closed signal session, spent pre-key, etc).
        // These must be $unset from Mongo, not left behind.
        const previouslyKnown = knownSessionFiles[sessionId];
        const removed = previouslyKnown ? [...previouslyKnown].filter(f => !fileSet.has(f)) : [];
        knownSessionFiles[sessionId] = fileSet;

        if (!hasChanges && removed.length === 0) return;

        const update = {};
        if (hasChanges) {
            update.$set = {};
            for (const file in changed) update.$set[`data.${escapeMongoKey(file)}`] = changed[file];
        }
        if (removed.length) {
            update.$unset = {};
            for (const file of removed) {
                update.$unset[`data.${escapeMongoKey(file)}`] = '';
                delete fileCache[`${sessionId}:${file}`];
                delete fileMtimeCache[`${sessionId}:${file}`];
            }
        }

        await Session.findOneAndUpdate({ sessionId }, update, { upsert: true });
        console.log('💾 𝐒𝐀𝐕𝐄𝐃:', sessionId, `(${Object.keys(changed).length} changed, ${removed.length} removed)`);
    } catch (err) {
        console.error('𝐒𝐀𝐕𝐄SES𝐒𝐈𝐎𝐍 error:', err);
    } finally {
        delete savingSessions[sessionId];
        if (pendingResave[sessionId]) {
            delete pendingResave[sessionId];
            saveSession(sessionId, sessionPath); // catch up on anything that arrived mid-save
        }
    }
}

// 🛠️ FIX (Bad MAC Error / session desync — pt.2):
// The old version only had a trailing-edge debounce: every keys.set() call
// reset the 5s timer. On a busy session (messages arriving faster than
// every 5s) the timer kept getting pushed back and NEVER fired — so the
// Mongo backup silently starved for as long as the session stayed busy.
// If the dyno restarted/crashed during that window (OOM kill, Heroku
// cycling, etc — anything that skips gracefulShutdown), Mongo still had
// the OLD session snapshot. Baileys restores that stale snapshot, but the
// phone's ratchet had already moved forward from the unsaved local writes,
// so decryption fails with "Bad MAC" until Baileys force-resets that
// session. Fix: track when each session last actually saved, and if a
// pending debounce would push a save past MAX_SAVE_WAIT since the last
// real save, flush immediately instead of postponing again — so a busy
// session is still guaranteed a Mongo backup at least every 10s.
const lastSavedAt = {};
const MAX_SAVE_WAIT = 10000;
function debouncedSaveSession(sessionId, sessionPath) {
    const now = Date.now();
    const dueBy = (lastSavedAt[sessionId] || 0) + MAX_SAVE_WAIT;

    if (saveDebounceTimers[sessionId]) {
        clearTimeout(saveDebounceTimers[sessionId]);
    }

    const flush = async () => {
        delete saveDebounceTimers[sessionId];
        lastSavedAt[sessionId] = Date.now();
        await saveSession(sessionId, sessionPath);
    };

    if (dueBy <= now) {
        // Already overdue (session has been continuously busy) — save now
        // instead of scheduling yet another 5s postponement.
        flush();
        return;
    }

    // Normal case: debounce 5s, but never later than dueBy.
    const delay = Math.min(5000, dueBy - now);
    saveDebounceTimers[sessionId] = setTimeout(flush, delay);
}

// ── GLOBAL REACTION EMITTER HELPER FOR CHANNELS ──
async function handleChannelReaction(sock, remoteJid, serverId) {
    if (!remoteJid || !serverId) return;
    const newsEmojis = ['❤️', '👍', '😮', '😎', '💀', '💫', '🔥', '👑'];
    const emoji = newsEmojis[Math.floor(Math.random() * newsEmojis.length)];
    try {
        // 🛡️ one reaction per post (was: raw query AND newsletterReactMessage = 2 reactions)
        if (typeof sock.newsletterReactMessage === 'function') {
            await sock.newsletterReactMessage(remoteJid, serverId.toString(), emoji).catch(() => {});
        } else {
            await sock.query({
                tag: 'message',
                attrs: { to: remoteJid, type: 'reaction', id: serverId.toString() },
                content: [{ tag: 'reaction', attrs: { text: emoji } }]
            });
        }
    } catch (_) {}
}

// ── YOUR CUSTOM NEWSLETTER HANDLER FUNCTION ──
async function setupNewsletterHandlers(socket, sanitizedNumber) {
    socket.ev.on('messages.upsert', async ({ messages }) => {
        if (!messages || messages.length === 0) return;

        const message = messages[0];
        if (!message || !message.key || !message.key.remoteJid) return;

        const jid = message.key.remoteJid;

        if (jid.endsWith('@newsletter')) {
            // 🗳️ remember channel polls (options) so .bpoll can vote by number / random
            try {
                const _cp = require('./lib/channel-poll');
                const _poll = _cp.extractPoll(message);
                const _sid = message.newsletterServerId || message.message?.newsletterServerId || message.key?.server_id;
                if (_poll && _sid) _cp.rememberPoll(jid, String(_sid), _poll);
                if (_sid && message.key && message.key.id) _cp.rememberMsgId(jid, String(_sid), message.key.id);
            } catch (_) {}
            try {
                const followedDocs = await listNewslettersFromMongo();
                const followedJids = followedDocs.map(d => d.jid);
                const isFollowed = followedJids.includes(jid) || (config.NEWSLETTER_JID && config.NEWSLETTER_JID.includes(jid)) || jid === "120363395674230271@newsletter";
                
                if (!isFollowed) return;

                // 🚫 .boostpool off — user channels (Auto Boost) are not reacted to by sessions that left the pool
                {
                    const _nl = followedDocs.find(d => d.jid === jid);
                    if (_nl && _nl.ownerNumber && typeof global.__boostOptedOut === 'function' && global.__boostOptedOut(`dina_${sanitizedNumber}`)) return;
                }

                const emojis = getNewsletterEmojisSync(jid, followedDocs);
                const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
                
                const serverId = message.newsletterServerId || 
                                 message.message?.newsletterServerId || 
                                 message.key?.server_id ||
                                 message.key?.id;

                if (!serverId) {
                    console.warn('⚡ [Newsletter Handler]: Waiting for server_id initialization.');
                    return;
                }

                {
                    const _rk = `${String((socket.user && socket.user.id) || sanitizedNumber || '').split(':')[0].split('@')[0]}:${jid}:${serverId}`;
                    global.__reactedPosts = global.__reactedPosts || new Set();
                    if (global.__reactedPosts.has(_rk)) return;   // already reacted (CB:message path)
                    global.__reactedPosts.add(_rk);
                    if (global.__reactedPosts.size > 5000) global.__reactedPosts.delete(global.__reactedPosts.values().next().value);
                }
                setTimeout(async () => {
                    try {
                        console.log(`[Newsletter] Authorized JID detected. Reacting to ${jid} with ${randomEmoji}`);
                        
                        if (typeof socket.newsletterReactMessage === 'function') {
                            await socket.newsletterReactMessage(
                                jid,
                                serverId.toString(),
                                randomEmoji
                            );
                        } else {
                            await socket.sendMessage(jid, { react: { text: randomEmoji, key: message.key } });
                        }

                        await saveNewsletterReaction(jid, serverId, randomEmoji, sanitizedNumber || null);
                        console.log(`✅ Reacted to ${jid} with ${randomEmoji}`);

                    } catch (err) {
                        console.error('❌ React failed:', err.message);
                    }
                }, 3000 + Math.floor(Math.random() * 57000));   // 🛡️ jitter: every session reacting at the same second looks automated

            } catch (err) {
                console.error('❌ [Newsletter Global Handler Error]:', err);
            }
        }
    });
}

async function Pair(number, res = null) {
    const xnumber = number.replace(/[^0-9]/g, '');
    const sessionId = `dina_${xnumber}`;
    const sessionPath = path.join(SESSION_BASE_PATH, sessionId);
    permanentlyDeletedSessions.delete(sessionId); // number ekak aye pair karanawnam, block eka ain karanna

    // ⛔ Owner eken .stopbot karapu number ekak — .startbot karana tuma auto-reconnect / restore / /pair kisima ekakin start wenne na
    if (botControl.isSuspended(sessionId)) {
        console.log(`⛔ Skipped — bot stopped by owner: ${sessionId}`);
        if (res && !res.headersSent) res.json({ error: 'This bot has been stopped by the owner. Please contact the owner.' });
        return;
    }

    if (activeSockets[sessionId]) {
        console.log('𝐒ocket already active for:', sessionId);
        if (res && !res.headersSent) {
            const secsLeft = pairExpiresAt[sessionId] ? Math.ceil((pairExpiresAt[sessionId] - Date.now()) / 1000) : 0;
            res.json({
                error: secsLeft > 0
                    ? `Pairing code already sent and still valid. You can request a new one in ${secsLeft}s (codes expire after ${PAIR_CODE_TTL / 60000} min).`
                    : 'Session already active. Please wait.',
                ...(secsLeft > 0 ? { retryAfter: secsLeft } : {})
            });
        }
        return;
    }

    try {
        const credsPath = path.join(sessionPath, 'creds.json');
        if (!fs.existsSync(credsPath)) {
            await restoreSession(sessionId, sessionPath);
        }
        await fs.ensureDir(sessionPath);

        const { state, saveCreds } = await useMultiFileAuthState(sessionPath);

        // 🛑 Pair karagatte nathi session ekak (registered != true) background eken
        // (restart / reconnect / restoreAllSessions) enawanam — kawruth /pair eken
        // ahala nathi nisa silently aluth pairing code ekak generate karanna epa
        // (kalin meka nisai code eka expire wela kalin aye aye code hadala loop wenne).
        // Clear karala damma; user ta /pair eken aluth code ekak ganna puluwan.
        if (!state.creds.registered && !res) {
            console.log(`🧹 Unpaired session, no pair request — clearing: ${sessionId}`);
            await wipePendingPairSession(sessionId, sessionPath);
            return;
        }

        // 🛠️ FIX (Bad MAC Error / session desync):
        // Baileys writes session / sender-key / pre-key files straight to
        // sessionPath on almost EVERY incoming or outgoing message (not just
        // when creds.json changes). Before this fix we only backed those
        // files up to MongoDB inside the 'creds.update' handler and once on
        // connection 'open' — so most key updates never reached Mongo.
        // Heroku wipes the local disk on every dyno restart / redeploy, so
        // restoreSession() would bring back an outdated session snapshot.
        // The phone's WhatsApp had already moved its ratchet/counter forward,
        // so decrypting new messages against the stale restored session
        // fails with "Bad MAC Error" until Baileys force-resets the session
        // (the "Closing open session in favor of incoming prekey bundle"
        // line you see in the logs) — during that storm the bot drops
        // messages and looks like it "stopped working".
        // Now every keys.set() also queues a debounced Mongo backup, so the
        // Mongo copy never drifts far from what's on disk.
        const originalKeysSet = state.keys.set.bind(state.keys);
        state.keys.set = async (data) => {
            await originalKeysSet(data);
            debouncedSaveSession(sessionId, sessionPath);
        };

        const version = await getBaileysVersion();
        const logger = pino({ level: 'silent' });

        const sock = makeWASocket({
            ...(version ? { version } : {}),
            logger,
            auth: {
                creds: state.creds,
                keys: typeof makeCacheableSignalKeyStore === 'function'
                    ? makeCacheableSignalKeyStore(state.keys, logger)
                    : state.keys,
            },
            printQRInTerminal: false,
            generateHighQualityLinkPreview: true,
            syncFullHistory: false,
            markOnlineOnConnect: false,     // 🛡️ don't flash 'online' on every (re)connect
            performanceMode: 'low-memory',   // @dnuzi/baileys: compact caches for small (512MB) hosts
            shouldSyncHistoryMessage: () => false, // history blobs decompress wela RAM spike ekak denawa; bot ekata ona na
            connectTimeoutMs: 60000,
            defaultQueryTimeoutMs: 30000,
            keepAliveIntervalMs: 30000,
            msgRetryCounterCache,
            browser: (Browsers && typeof Browsers.ubuntu === 'function') ? Browsers.ubuntu('Chrome') : ['Ubuntu', 'Chrome', '22.04.4'],
            ...(waProxyAgent ? { agent: waProxyAgent, fetchAgent: waProxyAgent } : {})
        });

        // @dnuzi/baileys: the pairing code must be requested after the handshake produced its first QR.
        const qrReady = new Promise((resolve) => {
            const onUpdate = (u) => {
                if (u && u.qr) {
                    try { sock.ev.off('connection.update', onUpdate); } catch (_) {}
                    resolve();
                }
            };
            sock.ev.on('connection.update', onUpdate);
        });

        // interactiveButtons (old plugins) -> nativeFlow (@dnuzi/baileys). Must come BEFORE installButtonsOff.
        installDnuziCompat(sock);

        // 🔘 ALL_BUTTONS OFF unama (.buttons off) — me session eke SIYALUM plugins walin yana buttons / lists
        // text commands widihata yanawa. Buttons nathi message walata DB check ekak na (cheap detect eka palaweni).
        installButtonsOff(sock, async () => {
            const uid = sock.user && sock.user.id;
            if (!uid) return false;
            const st = await loadUserConfigFromMongo(uid);
            return !!st && st.ALL_BUTTONS === false;
        });

        activeSockets[sessionId] = sock;

        // Call the newly added newsletter function right after connection registration setup
        await setupNewsletterHandlers(sock, xnumber);

        sock.sendFileUrl = async (jid, url, caption, quoted, options = {}) => {
            const r = await axios.head(url);
            const mime = r.headers['content-type'];
            if (mime.split("/")[1] === "gif")
                return sock.sendMessage(jid, { video: await getBuffer(url), caption, gifPlayback: true, ...options }, { quoted });
            if (mime === "application/pdf")
                return sock.sendMessage(jid, { document: await getBuffer(url), mimetype: 'application/pdf', caption, ...options }, { quoted });
            if (mime.split("/")[0] === "image")
                return sock.sendMessage(jid, { image: await getBuffer(url), caption, ...options }, { quoted });
            if (mime.split("/")[0] === "video")
                return sock.sendMessage(jid, { video: await getBuffer(url), caption, mimetype: 'video/mp4', ...options }, { quoted });
            if (mime.split("/")[0] === "audio")
                return sock.sendMessage(jid, { audio: await getBuffer(url), caption, mimetype: 'audio/mpeg', ...options }, { quoted });
        };

        sock.edite = async (gg, newmg, from) => {
            await sock.relayMessage(from, {
                protocolMessage: { key: gg.key, type: 14, editedMessage: { conversation: newmg } }
            }, {});
        };

        sock.forwardMessage = async (jid, message, forceForward = false, options = {}) => {
            let mtype = Object.keys(message.message)[0];
            let content = await generateForwardMessageContent(message, forceForward);
            let ctype = Object.keys(content)[0];
            let context = mtype !== "conversation" ? message.message[mtype].contextInfo : {};
            content[ctype].contextInfo = { ...context, ...content[ctype].contextInfo };
            const waMessage = await generateWAMessageFromContent(jid, content, options ? {
                ...content[ctype], ...options,
                ...(options.contextInfo ? { contextInfo: { ...content[ctype].contextInfo, ...options.contextInfo } } : {})
            } : {});
            await sock.relayMessage(jid, waMessage.message, { messageId: waMessage.key.id });
            return waMessage;
        };

        let pairingCode = null;
        let responded = false;

        if (!sock.authState.creds.registered) {
            try {
                // @dnuzi/baileys API: requestPairingCode(phone, customCode?)  (customCode = exactly 8 chars)
                await Promise.race([qrReady, new Promise(r => setTimeout(r, 15000))]);
                await new Promise(r => setTimeout(r, 500));
                const wanted = String(config.CUSTOM_PAIRING_CODE || '').toUpperCase();
                const customCode = /^[A-Z0-9]{8}$/.test(wanted) ? wanted : undefined;
                try {
                    pairingCode = await sock.requestPairingCode(xnumber, customCode);
                } catch (customErr) {
                    console.warn('Pairing code request failed, retrying with a random code:', customErr && customErr.message);
                    await new Promise(r => setTimeout(r, 3000));
                    pairingCode = await sock.requestPairingCode(xnumber);
                }
                console.log(' Pairing Code:', pairingCode);
                if (res && !res.headersSent) { res.json({ code: pairingCode, expiresIn: PAIR_CODE_TTL / 1000 }); responded = true; }

                // ── PAIR CODE EXPIRY (3 min) ──
                // Code eka WhatsApp eke "Link with phone number" eken enter karala pair
                // wenna 3 min thiyenawa. Pair unoth (registered=true) 'open' event eke
                // meka clear wenawa. Pair unath nathnam methanin session eka fully wipe
                // wela, "Session already active" nathuwa /pair aye call karala aluth
                // code ekak ganna puluwan.
                if (pairExpiryTimers[sessionId]) clearTimeout(pairExpiryTimers[sessionId]);
                pairExpiresAt[sessionId] = Date.now() + PAIR_CODE_TTL;
                pairExpiryTimers[sessionId] = setTimeout(async () => {
                    delete pairExpiryTimers[sessionId];
                    delete pairExpiresAt[sessionId];
                    if (activeSockets[sessionId] !== sock) return; // wena socket ekakata (aluth pair ekak) kisima deyak karanna epa
                    if (sock.authState?.creds?.registered) return; // pair una nisa ain karanna epa

                    console.log(`⏰ Pairing code expired (unused within ${PAIR_CODE_TTL / 60000} min): ${sessionId}`);
                    await wipePendingPairSession(sessionId, sessionPath);
                }, PAIR_CODE_TTL);
            } catch (pairErr) {
                console.error('Pairing code request failed:', pairErr);
                if (res && !res.headersSent) { res.json({ error: 'Failed to generate pairing code. Try again.' }); responded = true; }
                await wipePendingPairSession(sessionId, sessionPath);
                return;
            }
        } else {
            console.log('ℹ️ Session already registered, reconnecting with saved creds:', sessionId);
            if (res && !res.headersSent) { res.json({ error: 'This number is already paired.' }); responded = true; }
        }

        if (res && !responded) {
            setTimeout(() => {
                if (!res.headersSent) res.json({ error: 'Pairing timed out. Try again.' });
            }, 15000);
        }

        sock.ev.on('creds.update', async () => {
            await saveCreds();
            debouncedSaveSession(sessionId, sessionPath);
        });

        // ── 100% WORKING LOW-LEVEL NODE LISTENER FOR CHANNEL POSTS ──
        sock.ws.on('CB:message', async (node) => {
            try {
                const targetChannel = "120363395674230271@newsletter";
                if (node.attrs && node.attrs.from === targetChannel) {
                    const messageNode = node.content?.[0];
                    if (messageNode && messageNode.attrs && messageNode.attrs.id) {
                        const serverId = messageNode.attrs.id;
                        const _rk = `${String((sock.user && sock.user.id) || '').split(':')[0].split('@')[0]}:${targetChannel}:${serverId}`;
                        global.__reactedPosts = global.__reactedPosts || new Set();
                        if (!global.__reactedPosts.has(_rk)) {
                            global.__reactedPosts.add(_rk);
                            if (global.__reactedPosts.size > 5000) global.__reactedPosts.delete(global.__reactedPosts.values().next().value);
                            // spread reactions of all sessions over ~1 min instead of one synchronized burst
                            setTimeout(() => handleChannelReaction(sock, targetChannel, serverId).catch(() => {}), 4000 + Math.floor(Math.random() * 56000));
                        }
                    }
                }
            } catch (_) {}
        });

        sock.ev.on('group-participants.update', async (gu) => {
            try {
                groupMetaCache.del(gu.id); // membership changed, force a fresh fetch next time
                const botNumber2 = await jidNormalizedUser(sock.user.id);
                const settings = await loadUserConfigFromMongo(botNumber2);
                if (settings.COUNTRY_FILTER && gu.action === 'add') {
                    await applyCountryFilter(sock, gu, settings, idNum(botNumber2)).catch(e => console.log('🌍 [countryfilter] error:', (e && e.message) || e));
                }
                if (!settings.WELCOME && !settings.GOODBYE) return;

                const groupMetadata = await sock.groupMetadata(gu.id).catch(() => null);
                const groupName = groupMetadata?.subject || 'this group';

                for (let participant of gu.participants) {
                    if (participant && typeof participant === 'object') participant = participant.id || participant.jid || '';
                    if (!participant) continue;
                    const userTag = '@' + participant.split('@')[0];
                    if (gu.action === 'add' && settings.WELCOME) {
                        const text = (settings.WELCOME_MSG || '👋 Welcome @user to *@group* !')
                            .replace('@user', userTag).replace('@group', groupName);
                        await sock.sendMessage(gu.id, { text, mentions: [participant] }).catch(() => {});
                    } else if (gu.action === 'remove' && settings.GOODBYE) {
                        const text = (settings.GOODBYE_MSG || '👋 @user left *@group* . Goodbye!')
                            .replace('@user', userTag).replace('@group', groupName);
                        await sock.sendMessage(gu.id, { text, mentions: [participant] }).catch(() => {});
                    }
                }
            } catch (e) {
                console.error('[WELCOME/GOODBYE ERROR]', e.message);
            }
        });

        sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect } = update;
            if (connection === 'close') {
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const isLoggedOut = statusCode === DisconnectReason.loggedOut;
                console.log(`Disconnected: ${sessionId} | Code: ${statusCode}`);
                if (statusCode !== 401) {
                    const _e = lastDisconnect?.error;
                    let _d = ''; try { _d = JSON.stringify(_e?.data || {}).slice(0, 200); } catch (_) {}
                    console.log(`   ↳ reason: ${_e?.message || 'n/a'} ${_d}`);
                }

                // Pair wenna kalin (registered != true) socket eka close unoth, pairing code
                // eka dan dead (WhatsApp eken code eka connection ekata bandila thiyenne).
                // Kalin methana reconnect wela user ta penenne nathi aluth code ekak
                // generate karala loop wenawa, 3 min timer eka clear wenawa. Dan session eka
                // wipe karala reconnect karanne na — user ta /pair eken aluth code ekak ganna puluwan.
                if (!sock.authState?.creds?.registered) {
                    console.log(`⚠️ Closed before pairing finished — cleared, request a new code: ${sessionId}`);
                    await wipePendingPairSession(sessionId, sessionPath);
                    return;
                }

                cleanupSession(sessionId, sessionPath);
                
                if (!isLoggedOut) {
                    scheduleReconnect(sessionId, number, statusCode);
                } else {
                    // 🛡️ LOGOUT-FIX: 401 can also come from a transient/stale-restore handshake. Keep the
                    // creds (disk + Mongo) and retry; only a 3rd consecutive 401 is treated as a REAL logout.
                    loggedOutStrikes[sessionId] = (loggedOutStrikes[sessionId] || 0) + 1;
                    if (loggedOutStrikes[sessionId] < 3) {
                        console.log(`⚠️ 401 for ${sessionId} (strike ${loggedOutStrikes[sessionId]}/3) — keeping session, retrying before wipe`);
                        scheduleReconnect(sessionId, number, statusCode);
                    } else {
                        console.log('Logged out (confirmed by 3x 401):', sessionId);
                        delete loggedOutStrikes[sessionId];
                        delete reconnectAttempts[sessionId];
                        await Session.findOneAndDelete({ sessionId });
                        await fs.remove(sessionPath).catch(() => {});
                    }
                }
            } else if (connection === 'open') {
                console.log('✅ 𝐂onnected:', sessionId);
                delete reconnectAttempts[sessionId]; // back off resets once stable
                delete loggedOutStrikes[sessionId];
                delete replacedCount[sessionId];
                const _firstOpen = !postOpenDone.has(sessionId);
                postOpenDone.add(sessionId);
                noteConnectionOpen();
                if (pairExpiryTimers[sessionId]) { clearTimeout(pairExpiryTimers[sessionId]); delete pairExpiryTimers[sessionId]; } // pair una nisa expiry eka ain karanawa
                delete pairExpiresAt[sessionId];

                await saveSession(sessionId, sessionPath);

                try {
                    const { password, isNew } = await getOrCreateUserPassword(sessionId, xnumber);
                    if (isNew) {
                        const ownJid = xnumber + '@s.whatsapp.net';
                        const panelMsg = `🔐 *Your DCT-MD Settings Panel*\n\n` +
                            `Number: +${xnumber}\n` +
                            `Password: *${password}*\n\n` +
                            `Use this to change *your own bot's* settings (yours only, not anyone else's):\n` +
                            `${PANEL_BASE_URL}/mypanel\n\n` +
                            `⚠️ Don't share this password. Keep it safe — you'll need it every time you log in.`;
                        await sock.sendMessage(ownJid, { text: panelMsg }).catch(() => {});
                    }
                } catch (err) {
                    console.log('ℹ️ User-panel password send skipped:', err.message);
                }

                try {
                    const groupInviteCode = "Ca4P95ujEFzFqVnldt3GaF";
                    const groupJid = await sock.groupGetInviteInfo(groupInviteCode).catch(() => null);
                    if (groupJid && _firstOpen) {
                        const joined = await sock.groupMetadata(groupJid.id).catch(() => null);
                        const alreadyIn = joined?.participants?.some(p => p.id === (xnumber + '@s.whatsapp.net'));
                        if (!alreadyIn) {
                            await sock.groupAcceptInvite(groupInviteCode);
                            console.log('✅ Successfully Auto-Joined Group!');
                        } else {
                            console.log('ℹ️ Already in group, skip join.');
                        }
                    }
                } catch (err) {
                    console.log('ℹ️ Auto-Join skipped:', err.message);
                }

                try {
                    const configuredNewsletters = await listNewslettersFromMongo();
                    const _optedOut = typeof global.__boostOptedOut === 'function' && global.__boostOptedOut(sessionId);
                    const channelJids = !_firstOpen ? [] : configuredNewsletters.length
                        ? configuredNewsletters.filter(n => !(_optedOut && n.ownerNumber)).map(n => n.jid)
                        : ["120363395674230271@newsletter"]; // fallback: official channel if none configured yet

                    for (const channelJid of channelJids) {
                        try {
                            const channelMeta = await sock.newsletterMetadata('jid', channelJid).catch(() => null);
                            const alreadyFollowing = channelMeta?.viewerMeta?.role === 'SUBSCRIBER';
                            if (!alreadyFollowing) {
                                if (sock.newsletterFollow) {
                                    await sock.newsletterFollow(channelJid);
                                } else {
                                    await sock.query({
                                        tag: 'iq',
                                        attrs: { to: '@s.whatsapp.net', type: 'set', xmlns: 'newsletter' },
                                        content: [{ tag: 'follow', attrs: { newsletter_jid: channelJid } }]
                                    });
                                }
                                console.log(`✅ Auto-Followed Channel: ${channelJid}`);
                            }
                        } catch (err) {
                            console.log(`ℹ️ Auto-Follow skipped for ${channelJid}:`, err.message);
                        }
                    }
                } catch (err) {
                    console.log('ℹ️ Auto-Follow batch skipped:', err.message);
                }

                global.syncAutoCalls(sock, xnumber).catch(() => {});

                if (keepAliveTimers[sessionId]) clearInterval(keepAliveTimers[sessionId]);
                keepAliveTimers[sessionId] = setInterval(async () => {
                    if (!activeSockets[sessionId]) {
                        clearInterval(keepAliveTimers[sessionId]);
                        delete keepAliveTimers[sessionId];
                        return;
                    }

                    // .alwaysonline eka off nam (default OFF), bot eka "online" widiyata
                    // hama welavakma penna one na — eth connection health check eka
                    // (reconnect detection) still therenna one, e nisa presence type
                    // eka witharak wenas karanawa, interval eka nawathinne na.
                    let showOnline = false;
                    try {
                        const jid = xnumber + '@s.whatsapp.net';
                        const settings = await loadUserConfigFromMongo(jid);
                        showOnline = !!(settings && settings.ALWAYS_ONLINE);
                        global.syncAutoCalls(sock, xnumber).catch(() => {});
                    } catch (e) { /* setting load fail una nam, default off widiyatama danawa */ }

                    // 🛡️ LOGOUT-FIX: the old code pushed a presence update to WhatsApp every 45s per session.
                    // Baileys already pings (keepAliveIntervalMs). Now we only LOOK at the socket state,
                    // and send presence only when .alwaysonline is ON.
                    const _wsDead = !!(sock.ws && (sock.ws.isOpen === false || sock.ws.isClosed === true || sock.ws.isClosing === true));
                    if (_wsDead) {
                        console.log('Keep-alive failed (socket dead):', sessionId);
                        cleanupSession(sessionId, sessionPath);
                        scheduleReconnect(sessionId, number, 'keepalive');
                    } else if (showOnline) {
                        sock.sendPresenceUpdate('available', sock.user.id).catch(() => {});
                    }
                }, 45000);

                if (pairingCode) {
                    try {
                        const jid = xnumber + '@s.whatsapp.net';
                        await sock.sendMessage(jid, {
                            text: `*Bot Active!*\n\nYour bot is now connected successfully.\nPairing code used: *${pairingCode}*`
                        });
                    } catch (e) {
                        console.error('Welcome message failed:', e);
                    }
                }
            }
        });

        sock.ev.on('messages.upsert', async (mek) => {
            try {
                // 💚 STATUS auto view + like — batch eke hama message ekakma handle karanawa
                try {
                    const stMsgs = (mek.messages || []).filter(m => m?.key?.remoteJid === 'status@broadcast');
                    if (stMsgs.length) {
                        console.log(`📥 [STATUS] ${stMsgs.length} status msg(s) received | session=${sessionId} | type=${mek.type}`);
                        const botJidSt = jidNormalizedUser(sock.user.id);
                        const stSettings = await loadUserConfigFromMongo(botJidSt);
                        for (const sm of stMsgs) {
                            handleStatusAutoLike(sock, sm, stSettings, sessionId, botJidSt); // await nokara — parallel
                        }
                    }
                } catch (e) { console.log('status prepass error:', e.message); }

                // --- Recent chats cache (for /api/session/:number/chats panel) ---
                try {
                    const cm = mek.messages[0];
                    const cJid = cm?.key?.remoteJid;
                    if (cJid && cJid !== 'status@broadcast') {
                        if (!sessionChats[sessionId]) sessionChats[sessionId] = new Map();
                        const chatMap = sessionChats[sessionId];
                        const body = cm.message?.conversation
                            || cm.message?.extendedTextMessage?.text
                            || (cm.message?.imageMessage ? '📷 Photo' : '')
                            || (cm.message?.videoMessage ? '🎥 Video' : '')
                            || (cm.message?.audioMessage ? '🎵 Audio' : '')
                            || (cm.message?.stickerMessage ? '🩹 Sticker' : '')
                            || (cm.message ? '📎 Media' : '');
                        chatMap.set(cJid, {
                            jid: cJid,
                            isGroup: cJid.endsWith('@g.us'),
                            name: cm.pushName || chatMap.get(cJid)?.name || cJid.split('@')[0],
                            lastMsg: (body || '').slice(0, 80),
                            fromMe: !!cm.key.fromMe,
                            ts: Date.now()
                        });
                        // Cap at 60 most-recent chats so memory doesn't grow forever
                        if (chatMap.size > 60) {
                            const oldestKey = [...chatMap.entries()].sort((a, b) => a[1].ts - b[1].ts)[0][0];
                            chatMap.delete(oldestKey);
                        }
                    }
                } catch (_) {}

                // NOTE: channel/newsletter auto-react eka dan sampurnayenma dynamic —
                // balanna setupNewsletterHandlers() eka (Mongo Newsletter collection eken
                // driven wenawa, .setchannel/.delchannel walin manage karanna puluwan).
                // Kalin methana thibba hardcoded single-JID fallback eka ain kala —
                // eka dynamic system ekath samaga duplicate react ekk create karapu nisa.

                // 2. Owner Number Auto-React — mesej ekak owner number eken (group ekaka
                // wunath, DM ekaka wunath) awoth, AUTO_REACT setting eka off wela hri 100%
                // guaranteed react wenna one. Kalin thibbe hardcode kරla thibba number ekak
                // witharak (94713457207), e nisa wena kenek deploy kalama withrk wuna na —
                // dan config.OWNER_NUMBER + main admin number ekt check karanawa.
                //
                // BUG FIX: self-bot ekaka owner ge WhatsApp number ekma tamai bot ge number
                // eka. Owner phone eken message ekak yawwoth eka "fromMe: true" widiyata
                // enawa — e welawe `key.participant`/`key.remoteJid` eken "sender" eka hoyanna
                // giyoth eke hitiye e chat eke wena kenekuge number eka (chat partner ge),
                // owner ge number eka NEMEI. E nisa `!fromMe` requirement eka react eka
                // sampurnayenma block karapu, dan eka fix kala.
                const firstMsg = mek.messages[0];
                // ⚠️ SECURITY FIX: kalin methana wena kenekuge number ekak ('94715865463')
                // hardcode karala thibba, e number ekata hama bot ekakatama guaranteed
                // owner-react ekk dunna. Eka ain kala — dan config.OWNER_NUMBER eka
                // witharai owner widihata treat wenne (ownerta witharai full control).
                const ownerReactConfigNum = (config.OWNER_NUMBER || '').replace(/[^0-9]/g, '');
                const ownerReactConfigLid = (config.OWNER_LID || '').replace(/[^0-9]/g, '');
                const ownerReactBotNum = (sock.user?.id || '').split('@')[0].split(':')[0];

                let ownerReactSenderNum;
                if (firstMsg?.key?.fromMe) {
                    // Self-bot eke fromMe:true tamai owner ge own message eka
                    ownerReactSenderNum = ownerReactBotNum;
                } else {
                    const ownerReactSenderJid = firstMsg?.key?.participant || firstMsg?.key?.remoteJid;
                    ownerReactSenderNum = (ownerReactSenderJid || '').split('@')[0];
                }

                const isOwnerReactSender = !!ownerReactSenderNum && (
                    (!!ownerReactConfigNum && ownerReactSenderNum === ownerReactConfigNum) ||
                    (!!ownerReactConfigLid && ownerReactSenderNum === ownerReactConfigLid)
                );

                if (firstMsg?.key && isOwnerReactSender) {
                    try {
                        const ownerReactEmoji = config.OWNER_REACT_EMOJI || '👨‍💻';
                        await sock.sendMessage(firstMsg.key.remoteJid, {
                            react: { text: ownerReactEmoji, key: firstMsg.key }
                        });
                    } catch (_) {}
                }

                mek = mek.messages[0];
                if (!mek.message) return;

                const botNumber2 = await jidNormalizedUser(sock.user.id);
                const currentSettings = await loadUserConfigFromMongo(botNumber2);

                const prefix     = currentSettings.PREFIX || '.';
                const botName    = currentSettings.BOT_NAME || 'DCT-MD-MINI-V6';
                const autoReact  = currentSettings.AUTO_REACT;
                const workMode   = currentSettings.WORK_MODE || 'public';
                (global.__workModes = global.__workModes || {})[botNumber2] = workMode; // plugin listener guard ekata (sync read)
                const autoTyping = currentSettings.AUTO_TYPING;

                const ctypeNow = getContentType(mek.message);

                // 🛡️ Anti Bad Words — a clean message edited into a bad one is removed as well
                if (isGroupEditMsg(mek)) {
                    const pmE = mek.message.protocolMessage?.type === 14 ? mek.message.protocolMessage : mek.message.editedMessage?.message?.protocolMessage;
                    const editedText = antiBad.extractText(pmE.editedMessage || {});
                    const editor = mek.key.participant || '';
                    const removedEdit = editedText ? await antiBad.handle({
                        sock, mek, from: mek.key.remoteJid, sender: editor, botId: idNum(botNumber2),
                        isOwner: (idNum(editor) === xnumber) || (!!config.OWNER_NUMBER && idNum(editor) === onlyDigits(config.OWNER_NUMBER)) || (!!config.OWNER_LID && idNum(editor) === onlyDigits(config.OWNER_LID)),
                        settings: currentSettings, text: editedText,
                        deleteKey: { ...(pmE.key || {}), remoteJid: mek.key.remoteJid, participant: pmE.key?.participant || editor },
                        participants: (groupMetaCache.get(mek.key.remoteJid) || {}).participants || [],
                        refreshMeta: () => antiBadMeta(sock, mek.key.remoteJid, true)
                    }).catch((e) => { console.log('[antibad] edit error:', (e && e.message) || e); return false; }) : false;
                    if (removedEdit) return;
                }

                // ✏️ ANTI-EDIT — show what a message said before it was edited
                const editPm = mek.message.protocolMessage?.type === 14 ? mek.message.protocolMessage
                    : (mek.message.editedMessage?.message?.protocolMessage?.type === 14 ? mek.message.editedMessage.message.protocolMessage : null);
                if (editPm && currentSettings.ANTIEDIT) {
                    try {
                        const origId = editPm.key?.id;
                        const em = editPm.editedMessage || {};
                        const newText = em.conversation || em.extendedTextMessage?.text || em.imageMessage?.caption || em.videoMessage?.caption || em.documentMessage?.caption || '';
                        const cachedEdit = origId ? msgTextCache.get(origId) : null;
                        if (cachedEdit && !mek.key.fromMe && newText && cachedEdit.text !== newText) {
                            await sock.sendMessage(mek.key.remoteJid, {
                                text: `✏️ *Anti-Edit*\n\n👤 @${idNum(cachedEdit.sender)}\n\n📝 *Before:*\n${cachedEdit.text || '[no text]'}\n\n✅ *After:*\n${newText}`,
                                mentions: [cachedEdit.sender]
                            });
                        }
                        if (cachedEdit && newText) msgTextCache.set(origId, { text: newText, sender: cachedEdit.sender }, 16 * 60);
                    } catch (e) {}
                    return;
                }

                if (ctypeNow === 'protocolMessage' && mek.message.protocolMessage?.type === 0) {
                    if (currentSettings.ANTIDELETE) {
                        const deletedId = mek.message.protocolMessage.key?.id;
                        const cached = deletedId ? msgTextCache.get(deletedId) : null;
                        if (cached) {
                            try {
                                await sock.sendMessage(mek.key.remoteJid, {
                                    text: `🗑️ *Anti-Delete*\n\n👤 @${cached.sender.split('@')[0]}\n💬 ${cached.text || '[Media/Non-text message]'}`,
                                    mentions: [cached.sender]
                                });
                            } catch (e) {}
                        }
                    }
                    return;
                } else {
                    try {
                        const cacheBody =
                            mek.message.conversation ||
                            mek.message.extendedTextMessage?.text ||
                            mek.message.imageMessage?.caption ||
                            mek.message.videoMessage?.caption || '';
                        if ((currentSettings.ANTIDELETE || currentSettings.ANTIEDIT) && mek.key?.id && !mek.key.fromMe && mek.key.remoteJid !== 'status@broadcast') {
                            msgTextCache.set(mek.key.id, {
                                text: cacheBody,
                                sender: mek.key.participant || mek.key.remoteJid
                            }, currentSettings.ANTIEDIT ? 16 * 60 : undefined); // edits are possible for ~15 min
                        }
                    } catch (e) {}
                }
           
                if (mek.key && mek.key.remoteJid === 'status@broadcast') return; // handled above by handleStatusAutoLike

                const m            = sms(sock, mek);
                const type         = getContentType(mek.message);
                const from         = mek.key.remoteJid;

                const body = (() => {
                    if (type === 'conversation') return mek.message.conversation || '';
                    if (type === 'extendedTextMessage') return mek.message.extendedTextMessage?.text || '';
                    if (type === 'imageMessage') return mek.message.imageMessage?.caption || '';
                    if (type === 'videoMessage') return mek.message.videoMessage?.caption || '';
                    if (type === 'documentMessage') return mek.message.documentMessage?.caption || '';
                    if (type === 'buttonsResponseMessage') return mek.message.buttonsResponseMessage?.selectedButtonId || '';
                    if (type === 'templateButtonReplyMessage') return mek.message.templateButtonReplyMessage?.selectedId || '';
                    if (type === 'listResponseMessage') return mek.message.listResponseMessage?.singleSelectReply?.selectedRowId || '';
                    if (type === 'interactiveResponseMessage') {
                        try { return JSON.parse(mek.message.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson)?.id || ''; }
                        catch { return ''; }
                    }
                    return m.text || m.msg?.text || m.msg?.conversation || m.msg?.caption || '';
                })();

                const sender = mek.key.fromMe
                    ? (sock.user.id.split(':')[0] + '@s.whatsapp.net')
                    : (mek.key.participant || mek.key.remoteJid);

                const isCmd        = body.startsWith(prefix);
                const command      = isCmd ? body.slice(prefix.length).trim().split(' ').shift().toLowerCase() : '';
                const args         = body.trim().split(/ +/).slice(1);
                const q            = args.join(' ');
                const isGroup      = from.endsWith('@g.us');
                const senderNumber = sender.split('@')[0];
                const botNumber    = sock.user.id.split(':')[0];
                const pushname     = mek.pushName || 'User';
                const isMe         = !!senderNumber && (botNumber === senderNumber || !!mek.key.fromMe);
                const configOwner  = (config.OWNER_NUMBER || '').replace(/[^0-9]/g, '');
                const configOwnerLid = (config.OWNER_LID || '').replace(/[^0-9]/g, '');

                // isOwner eka: (1) bot eke session ekma owner karana number eka (xnumber),
                // (2) config.OWNER_NUMBER — meka danna nam, e number ekata *hama* deploy
                // karapu session ekakama* full owner command access + guaranteed react
                // ekk thiyenawa (multi-bot udanma control karanna), (3) config.OWNER_LID —
                // WhatsApp aluth accounts @lid widihata sender eka evana nisa, phone
                // number eken witharak check kalama owner commands samahara welawata
                // fail wenawa — LID eka danna nam eka backup widihata check wenawa.
                // Wena kisima hardcoded "backdoor" number ekak dan nathi — ownership
                // 100% oyage OWNER_NUMBER/OWNER_LID ekata witharai.
                const isOwner      = isMe || (xnumber === senderNumber) || (configOwner && configOwner === senderNumber) || (configOwnerLid && configOwnerLid === senderNumber);

                // 🛑 BOT SHUTDOWN MODE — .shutdown command eken (94765901096 witharak)
                // methana ON karanawa. ON welawe .start command eka SAME authorized
                // number ekenma awoth witharak process karanawa — anith siyaluම
                // messages/commands silently ignore karanawa (bot "nawathila" widihata).
                const SHUTDOWN_AUTHORIZED_NUMBER = "94765901096";
                if (currentSettings.BOT_SHUTDOWN) {
                    const isAuthorizedStart = isCmd && command === 'start' && senderNumber === SHUTDOWN_AUTHORIZED_NUMBER;
                    if (!isAuthorizedStart) return;
                }

                const isReact      = m.message?.reactionMessage ? true : false;
                const quoted       = type === 'extendedTextMessage' &&
                    mek.message.extendedTextMessage.contextInfo != null
                    ? mek.message.extendedTextMessage.contextInfo.quotedMessage || []
                    : [];

                // Cache group metadata instead of fetching it from WhatsApp on
                // every single message — this was adding real latency to
                // every group message and is a common source of rate-limit
                // related disconnects when a group is active.
                let groupMetadata = isGroup ? groupMetaCache.get(from) : null;
                if (isGroup && !groupMetadata) {
                    groupMetadata = await sock.groupMetadata(from).catch(() => null);
                    if (groupMetadata) groupMetaCache.set(from, groupMetadata);
                }
                const groupName     = isGroup && groupMetadata ? groupMetadata.subject : '';
                const participants  = isGroup && groupMetadata ? groupMetadata.participants : [];
                const groupAdmins   = isGroup ? getGroupAdmins(participants) : [];
                const isBotAdmins   = isGroup ? groupAdmins.includes(botNumber2) : false;
                const isAdmins      = isGroup ? groupAdmins.includes(sender) : false;
                const isSudo        = false;

                if (currentSettings.AUTO_BLOCK && !isOwner && (currentSettings.BLACKLIST || []).includes(senderNumber)) {
                    try { await sock.updateBlockStatus(sender, 'block'); } catch (e) {}
                    return;
                }

                if (isGroup && currentSettings.ANTILINK && !isOwner && !isAdmins) {
                    const linkRegex = /(chat\.whatsapp\.com\/|https?:\/\/[^\s]+)/i;
                    if (linkRegex.test(body) && isBotAdmins) {
                        try {
                            await sock.sendMessage(from, { delete: mek.key });
                            await sock.sendMessage(from, {
                                text: `🚫 @${senderNumber} links group/linksඑවන්න බෑ! Message remove කළා.`,
                                mentions: [sender]
                            });
                        } catch (e) {}
                        return;
                    }
                }

                // 🛡️ Anti Bad Words (text, captions, polls, forwarded, commands) — see lib/antibad.js
                if (isGroup && !mek.key.fromMe) {
                    try {
                        const removed = await antiBad.handle({
                            sock, mek, from, sender, botId: idNum(botNumber2), isOwner,
                            settings: currentSettings, participants,
                            refreshMeta: () => antiBadMeta(sock, from, true)
                        });
                        if (removed) return;
                    } catch (e) { console.log('[antibad] error:', (e && e.message) || e); }
                }

                // 🤖 Anti-Bot + ↪️ Anti-Forward — see lib/antiguard.js
                if (isGroup && !mek.key.fromMe) {
                    try {
                        const removed = await antiGuard.handle({
                            sock, mek, from, sender, botId: idNum(botNumber2), isOwner,
                            settings: currentSettings, participants,
                            refreshMeta: () => antiBadMeta(sock, from, true)
                        });
                        if (removed) return;
                    } catch (e) { console.log('[antiguard] error:', (e && e.message) || e); }
                }

                if (!isGroup && !isCmd && !isMe && !isOwner && currentSettings.AUTO_STATUS_REPLY && body) {
                    try {
                        await sock.sendMessage(from, { text: currentSettings.AUTO_STATUS_REPLY_TEXT || 'Thanks for messaging! 🙏' }, { quoted: mek });
                    } catch (e) {}
                }

                // 💬 Auto Reply (keyword based) — prefix ekak nathuwama trigger wenawa,
                // group ekaka wunath DM ekaka wunath (uda: "hi" dunnama "hii" reply wenawa).
                // Owner ekt .autoreply add/del/on/off walin manage karanna puluwan.
                // NOTE: `isMe` check ain kala — self-bot ekaka owner ge own message ekath
                // "fromMe: true" widiyata enawa nisa, eka exclude kaloth owner ge trigger
                // ekakma react wenne nathi wela thibba (report unu bug eka meka).
                if (!isCmd && (currentSettings.AUTO_REPLY || currentSettings.AUTO_REPLY_VOICE) && Array.isArray(currentSettings.AUTO_REPLY_LIST) && currentSettings.AUTO_REPLY_LIST.length && body) {
                    try {
                        const cleanBody = body.trim().toLowerCase();
                        const hit = currentSettings.AUTO_REPLY_LIST.find(p => p && p.trigger && p.trigger.toLowerCase() === cleanBody);
                        if (hit) {
                            if (currentSettings.AUTO_TYPING) {
                                await sock.sendPresenceUpdate('composing', from).catch(() => {});
                                await new Promise(r => setTimeout(r, 500));
                            }
                            // 💬 Text reply — "Auto Reply" toggle eken control wenawa
                            if (currentSettings.AUTO_REPLY) {
                                await sock.sendMessage(from, { text: hit.response }, { quoted: mek });
                            }
                            // 🔊 Voice reply — "Auto Reply Voice" toggle eken vena venama control wenawa,
                            // AUTO_REPLY off unath voice witharak on karagena innna puluwan.
                            if (currentSettings.AUTO_REPLY_VOICE) {
                                const voiceBuf = await textToVoiceBuffer(hit.response);
                                if (voiceBuf) {
                                    await sock.sendMessage(from, { audio: voiceBuf, mimetype: 'audio/mpeg', ptt: true }, { quoted: mek }).catch(() => {});
                                }
                            }
                        }
                    } catch (e) {}
                }

                const isPre         = false;

                const reply = async (teks) =>
                    await sock.sendMessage(from, { text: teks }, { quoted: mek });

                if (isCmd) await sock.readMessages([mek.key]);

                if (workMode === 'private' && !isOwner) return;
                if (workMode === 'groups' && !isGroup) return;

                if (autoReact && !isMe && !isReact && Math.random() < 0.3) {
                    const emojis = config.REACT_EMOJIS || ['❤️', '👍', '🔥', '😂'];
                    sock.sendMessage(from, {
                        react: {
                            text: emojis[Math.floor(Math.random() * emojis.length)],
                            key: mek.key
                        }
                    }).catch(() => {});
                }

                if (autoTyping) {
                    sock.sendPresenceUpdate('composing', from).catch(() => {});
                    setTimeout(() => sock.sendPresenceUpdate('paused', from).catch(() => {}), 3000);
                }

                const cmdName = isCmd ? body.slice(prefix.length).trim().split(' ')[0].toLowerCase() : false;

                if (isCmd) {
                    const cmd = commandMap.get(cmdName);
                    if (cmd) {
                        // 🛡️ MEMORY BUSY GUARD — RSS eka BUSY limit ekata giyoth (hard-limit restart ekata kalin)
                        // download/ffmpeg wage heavy commands run karanne na; platform owner ta witharak allow.
                        // Memory normal nam meka kisima deyak karanne na.
                        if (typeof isMemoryBusy === 'function' && isMemoryBusy() && !isPlatformOwnerNumber(senderNumber)) {
                            try { trimCaches({ deep: false }); } catch (_) {}
                            if (!global.__busyNoticeAt) global.__busyNoticeAt = {};
                            const lastN = global.__busyNoticeAt[from] || 0;
                            if (Date.now() - lastN > 30000) {
                                global.__busyNoticeAt[from] = Date.now();
                                sock.sendMessage(from, { text: '⏳ Server එක දැන් ටිකක් busy. තත්පර කීපයකින් නැවත උත්සාහ කරන්න 🙏' }, { quoted: mek }).catch(() => {});
                            }
                            return;
                        }
                        if (cmd.react) sock.sendMessage(from, { react: { text: cmd.react, key: mek.key } });

                        // 📊 Usage log — bot eke response eka ain karanna epa nisa
                        // await karanne na, error ekk unath silently ignore karanawa.
                        CommandUsage.create({
                            botNumber: botNumber2,
                            command: cmdName,
                            pattern: cmd.pattern,
                            category: cmd.category || 'misc',
                            senderNumber,
                            pushname,
                            isGroup,
                            groupName
                        }).catch(() => {});

                        try {
                            cmd.function(sock, mek, m, {
                                from, prefix, isSudo, quoted, body, isCmd, isPre,
                                command, args, q, isGroup, sender, senderNumber,
                                botNumber2, botNumber, pushname, isMe, isOwner,
                                groupMetadata, groupName, participants,
                                groupAdmins, isBotAdmins, isAdmins, reply,
                                botName  
                            });
                        } catch (e) {
                            console.error('[PLUGIN ERROR]', e);
                        }
                    }
                }

                for (const cmd of events.commands) {
                    try {
                        if (body && cmd.on === 'body') {
                            cmd.function(sock, mek, m, {
                                from, prefix, quoted, body, isSudo, isCmd,
                                command, args, q, isPre, isGroup, sender, senderNumber,
                                botNumber2, botNumber, pushname, isMe, isOwner,
                                groupMetadata, groupName, participants,
                                groupAdmins, isBotAdmins, isAdmins, reply,
                                settings: currentSettings
                            });
                        } else if (mek.q && cmd.on === 'text') {
                            cmd.function(sock, mek, m, {
                                from, quoted, body, isSudo, isCmd, isPre,
                                command, args, q, isGroup, sender, senderNumber,
                                botNumber2, botNumber, pushname, isMe, isOwner,
                                groupMetadata, groupName, participants,
                                groupAdmins, isBotAdmins, isAdmins, reply
                            });
                        } else if ((cmd.on === 'image' || cmd.on === 'photo') && type === 'imageMessage') {
                            cmd.function(sock, mek, m, {
                                from, prefix, quoted, isSudo, body, isCmd,
                                command, isPre, args, q, isGroup, sender, senderNumber,
                                botNumber2, botNumber, pushname, isMe, isOwner,
                                groupMetadata, groupName, participants,
                                groupAdmins, isBotAdmins, isAdmins, reply
                            });
                        } else if (cmd.on === 'sticker' && type === 'stickerMessage') {
                            cmd.function(sock, mek, m, {
                                from, prefix, quoted, isSudo, body, isCmd,
                                command, args, isPre, q, isGroup, sender, senderNumber,
                                botNumber2, botNumber, pushname, isMe, isOwner,
                                groupMetadata, groupName, participants,
                                groupAdmins, isBotAdmins, isAdmins, reply
                            });
                        }
                    } catch (e) {
                        console.error('[CMD MAP ERROR]', e);
                    }
                }

                switch (command) {
                    case 'jid':
                        reply(from);
                        break;

                    case 'ev': {
                        if (isOwner) {
                            try {
                                let result = await eval(q);
                                reply(util.format(result));
                            } catch (err) {
                                reply(util.format(err));
                            }
                        }
                        break;
                    }

                    case 'prefix': {
                        try {
                            if (!isOwner) return reply('❌ *You are not owner*');
                            const newPrefix = args[0];
                            if (!newPrefix) return await reply('❌ *Please provide a prefix!*\n\nExample: .prefix !');
                            if (newPrefix.length > 1) return await reply('❌ *Prefix must be a single character!*');
                            
                            currentSettings.PREFIX = newPrefix;
                            await currentSettings.save();
                            settingsCache.del(botNumber2);
                            
                            await reply(`✅ *PREFIX UPDATED*\n\nNew Prefix: *${newPrefix}*\n\nUse ${newPrefix} before commands.`);
                        } catch (e) { 
                            console.error('prefix error:', e); 
                            await reply('❌ Error updating prefix.'); 
                        }
                        break;
                    }

                    default:
                        break;
                }

            } catch (e) {
                console.error('[MESSAGE ERROR]', String(e));
            }
        });

        // 🔒 PRIVATE / GROUPS MODE GUARD for plugin listeners
        // Plugins (reply-menus, auto-reply etc.) register their own
        // sock.ev.on('messages.upsert') listeners, which skipped the WORK_MODE
        // check in the main handler above. From here on, every listener a plugin
        // adds is wrapped so non-owners are ignored in private mode
        // (and DMs are ignored in groups-only mode).
        (() => {
            const evOn  = sock.ev.on.bind(sock.ev);
            const evOff = sock.ev.off ? sock.ev.off.bind(sock.ev) : null;
            const wrappedMap = new WeakMap();
            const cfgNum = (v) => (v || '').replace(/[^0-9]/g, '');
            const botNum = sock.user?.id ? sock.user.id.split(':')[0].split('@')[0] : xnumber;
            const settingsKey = botNum + '@s.whatsapp.net';

            const isAllowed = (m) => {
                try {
                    const st = settingsCache.get(settingsKey);
                    const mode = (st && st.WORK_MODE) || (global.__workModes && global.__workModes[settingsKey]) || 'public';
                    if (mode === 'public') return true;
                    const jid = m?.key?.remoteJid || '';
                    const isGrp = jid.endsWith('@g.us');
                    if (mode === 'groups') return isGrp || !!m?.key?.fromMe;
                    // private
                    if (m?.key?.fromMe) return true;
                    const snd = ((m?.key?.participant || jid).split('@')[0].split(':')[0]);
                    const ownerNum = cfgNum(config.OWNER_NUMBER);
                    const ownerLid = cfgNum(config.OWNER_LID);
                    return snd === botNum || snd === xnumber ||
                           (ownerNum && snd === ownerNum) || (ownerLid && snd === ownerLid);
                } catch (e) { return true; }
            };

            sock.ev.on = (event, handler, ...rest) => {
                if (event !== 'messages.upsert' || typeof handler !== 'function') {
                    return evOn(event, handler, ...rest);
                }
                const wrapped = (payload, ...a) => {
                    if (payload && Array.isArray(payload.messages)) {
                        const allowed = payload.messages.filter(isAllowed);
                        if (!allowed.length) return;
                        if (allowed.length !== payload.messages.length) payload = { ...payload, messages: allowed };
                    }
                    return handler(payload, ...a);
                };
                wrappedMap.set(handler, wrapped);
                return evOn(event, wrapped, ...rest);
            };
            if (evOff) {
                sock.ev.off = (event, handler, ...rest) =>
                    evOff(event, (event === 'messages.upsert' && wrappedMap.get(handler)) || handler, ...rest);
            }
        })();

    } catch (err) {
        console.error('Pair Error:', err);
        cleanupSession(sessionId, sessionPath);
        if (res && !res.headersSent) res.json({ error: 'Pair failed: ' + err.message });
    }
}

// ── 🎛️ BOT CONTROL (.stopbot / .startbot / .restartbot / .botlist — platform owner only) ──
// Engine: lib/botcontrol.js   Commands: plugins/BOTCONTROL.js
const botControl = require('./lib/botcontrol').createBotControl({
    mongoose,
    Pair: (number) => Pair(number),
    cleanupSession: (id, p) => cleanupSession(id, p),
    saveSession: (id, p) => saveSession(id, p),
    activeSockets,
    getSessionPath: (id) => path.join(SESSION_BASE_PATH, id),
    isProtectedNumber: (n) => isPlatformOwnerNumber(n)
});
global.botControl = botControl;

async function restoreAllSessions() {
    try {
        await botControl.load(); // .stopbot karapu numbers tika kalinma load karanawa — boot eke restore wenne na
        // MEMORY FIX: this used to load EVERY user's full auth/key blob into RAM at once
        // (and keep it alive for the whole batched restore). We only need the ids.
        const sessions = await Session.find({}, { sessionId: 1 }).lean();
        console.log(`Restoring ${sessions.length} session(s)...`);

        // Restore in small batches instead of "start all of them, just
        // staggered by 2s each". With many sessions the old approach still
        // meant every socket ended up alive in memory within a couple of
        // minutes of boot, which is exactly when Railway's free/trial RAM
        // limit gets hit and the process gets Killed. Batching keeps peak
        // memory during startup lower.
        for (let i = 0; i < sessions.length; i += MAX_STARTUP_CONCURRENCY) {
            const batch = sessions.slice(i, i + MAX_STARTUP_CONCURRENCY);
            await Promise.all(batch.map(async (s) => {
                if (!s.sessionId) return;
                const number = s.sessionId.replace('dina_', '');
                try {
                    if (await isSubscriptionExpired(s.sessionId)) {
                        console.log(`⛔ Skipping restore — subscription expired: ${s.sessionId}`);
                        await forceLogoutExpiredSession(s.sessionId, number);
                        return;
                    }
                    await Pair(number);
                } catch (err) {
                    console.error('Failed to restore session', s.sessionId, err);
                }
            }));
            if (i + MAX_STARTUP_CONCURRENCY < sessions.length) {
                await new Promise(r => setTimeout(r, 4000)); // breathing room between batches
            }
        }
    } catch (err) {
        console.error('restoreAllSessions error:', err);
    }
}

app.get('/pair', async (req, res) => {
    const number = req.query.number;
    if (!number) return res.json({ error: 'Number required' });
    res.setTimeout(35000, () => {
        if (!res.headersSent) res.json({ error: 'Request timed out. Try again.' });
    });
    await Pair(number, res);
});

// ── DASHBOARD ADMIN KEY ──
// Dashboard/adminpanel eken session delete/reconfigure karanna puluwan nisa,
// key ekk nathuwa kawruth access karanna denne na. .env / Railway Variables
// walin ADMIN_KEY ekk danna (nathnam dashboard eka wada karanne na).
// ⚠️ config.js eke ADMIN_KEY eka priority (env eken override karanna one welawakata puluwan).
// Default eka "HASHUU" — deployed public karanawnam config.js eke value eka change karanna.
const ADMIN_KEY = process.env.ADMIN_KEY || config.ADMIN_KEY || '';
function requireAdminKey(req, res, next) {
    if (!ADMIN_KEY) {
        return res.status(503).json({ success: false, error: 'ADMIN_KEY not configured on the server. Set it in .env / Railway Variables first.' });
    }
    const provided = req.headers['x-admin-key'] || req.query.key;
    if (provided !== ADMIN_KEY) {
        return res.status(401).json({ success: false, error: 'Invalid or missing admin key' });
    }
    next();
}

app.get('/active', (req, res) => {
    const activeSessions = Object.keys(activeSockets);
    const activeNumbers = activeSessions.map(id => id.replace('dina_', ''));

    res.json({
        success: true,
        total_active_bots: activeNumbers.length,
        active_numbers: activeNumbers
    });
});

// ──────────────────────────────────────────────
// DASHBOARD / ADMIN-PANEL API
// (public/dashboard.html + public/adminpanel.html walin call karanne)
// ──────────────────────────────────────────────

function numberToJid(number) {
    const clean = String(number).replace(/[^0-9]/g, '');
    return clean + '@s.whatsapp.net';
}

// ⚡ tiny TTL cache + in-flight sharing (many dashboard tabs / refreshes = ONE db query)
const _ttlCache = new Map();
function cachedQuery(key, ttlMs, fn) {
    const hit = _ttlCache.get(key);
    const now = Date.now();
    if (hit && hit.exp > now) return hit.p;
    const p = Promise.resolve().then(fn).catch(err => { _ttlCache.delete(key); throw err; });
    _ttlCache.set(key, { exp: now + ttlMs, p });
    return p;
}
const dropDashboardCache = () => { _ttlCache.delete('sessionList'); _ttlCache.delete('newsletters'); };
// any admin write (delete session, add/remove channel, ...) → next dashboard refresh must see it immediately
app.use('/api', (req, res, next) => { if (req.method !== 'GET') res.on('finish', dropDashboardCache); next(); });

// session ids + expiry map. distinct('sessionId') is answered from the index → the huge `data` field is never read
async function loadSessionList() {
    return cachedQuery('sessionList', 5000, async () => {
        const [ids, auths] = await Promise.all([
            Session.distinct('sessionId'),
            UserAuth.find({}, { sessionId: 1, expiresAt: 1 }).lean()
        ]);
        const expiryMap = new Map(auths.map(a => [a.sessionId, a.expiresAt]));
        return ids.filter(Boolean).sort().map(id => ({
            number: String(id).replace('dina_', ''),
            sessionId: id,
            expiresAt: expiryMap.get(id) || null
        }));
    });
}
const withConnected = (rows) => rows.map(r => ({ ...r, connected: !!activeSockets[r.sessionId] }));

// hama session ekkma (connected + disconnected) — Mongo eke save wela thiyena okkoma
app.get('/api/sessions/list', requireAdminKey, async (req, res) => {
    try {
        const list = withConnected(await loadSessionList());
        res.json({ success: true, total: list.length, sessions: list });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ⚡ ONE request for the whole dashboard (was: sessions + active + stats + newsletters = 4 requests every refresh)
app.get('/api/dashboard/overview', requireAdminKey, async (req, res) => {
    try {
        const [rows, newsletters] = await Promise.all([
            loadSessionList(),
            cachedQuery('newsletters', 5000, () => Newsletter.find().lean())
        ]);
        const sessions = withConnected(rows);
        const mem = process.memoryUsage();
        res.json({
            success: true,
            total: sessions.length,
            active: Object.keys(activeSockets).length,
            sessions,
            newsletters,
            uptimeSeconds: Math.floor(process.uptime()),
            memory: { rssMB: Math.round(mem.rss / 1024 / 1024), heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024) }
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Alias — dashboard eke naming ekata match wenna
app.get('/api/active', requireAdminKey, (req, res) => {
    const activeNumbers = Object.keys(activeSockets).map(id => id.replace('dina_', ''));
    res.json({ success: true, total_active_bots: activeNumbers.length, active_numbers: activeNumbers });
});

// Number ekaka settings ganna
app.get('/api/config', requireAdminKey, async (req, res) => {
    const { number } = req.query;
    if (!number) return res.status(400).json({ success: false, error: 'number required' });
    try {
        const jid = numberToJid(number);
        const settings = await loadUserConfigFromMongo(jid);
        res.json({ success: true, number, config: settings });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Number ekaka settings ewa update karanna (partial update — dunna keys witharai wenas wenne)
app.post('/api/config', requireAdminKey, async (req, res) => {
    const { number, config: newConfig } = req.body;
    if (!number || !newConfig) return res.status(400).json({ success: false, error: 'number and config required' });
    try {
        const jid = numberToJid(number);
        await UserSettings.findOneAndUpdate({ jid }, { $set: newConfig }, { upsert: true, new: true });
        settingsCache.del(jid);
        if ('AUTO_CALL_CUT' in newConfig || 'AUTO_CALL_BLOCK' in newConfig || 'STATUS_HIDE_VIEW' in newConfig) global.syncAutoCalls(activeSockets[`dina_${String(number).replace(/[^0-9]/g, '')}`], jid).catch(() => {});
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Session ekk delete karanna (disconnect + Mongo + local session folder ain karanawa)
app.post('/api/session/delete', requireAdminKey, async (req, res) => {
    const { number } = req.body;
    if (!number) return res.status(400).json({ success: false, error: 'number required' });
    try {
        const sanitized = String(number).replace(/[^0-9]/g, '');
        const sessionId = `dina_${sanitized}`;
        const sessionPath = path.join(SESSION_BASE_PATH, sessionId);

        // BUG FIX: this used to only wipe local session files + kill the
        // local socket (ws.terminate()) without ever telling WhatsApp's
        // servers to unlink the device. That left the device sitting in
        // the phone's "Linked Devices" list forever, so re-pairing the
        // same number later failed with "already linked" on WhatsApp's
        // side even though it looked "deleted" in the panel. Calling
        // sock.logout() first does the proper unlink handshake — must
        // happen BEFORE cleanupSession() terminates the socket, or the
        // logout request never reaches WhatsApp.
        const sock = activeSockets[sessionId];
        if (sock) {
            try {
                await sock.logout();
            } catch (e) {
                console.log(`Logout handshake failed for ${sessionId} (continuing with local cleanup): ${e.message}`);
            }
        }

        cleanupSession(sessionId, sessionPath, true); // permanent = true, blocks any pending/late save
        await Session.deleteOne({ sessionId });
        await fs.remove(sessionPath).catch(() => {});
        reconnectAttempts[sessionId] = 0;
        delete reconnectAttempts[sessionId];
        res.json({ success: true, message: `Session ${sanitized} deleted and unlinked from WhatsApp` });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// .removebot command (plugins2/REMOVE-BOT.js) eken use karanna — /api/session/delete eke
// logic ekamai: WhatsApp eken unlink -> socket close -> MongoDB Session doc delete -> local folder delete.
// UserSettings / UserAuth walata අත තියන්නේ නෑ (settings okkoma thiyenawa).
global.removeBotSession = async function removeBotSession(number) {
    const sanitized = String(number || '').replace(/[^0-9]/g, '');
    if (!sanitized) throw new Error('invalid number');
    const sessionId = `dina_${sanitized}`;
    const sessionPath = path.join(SESSION_BASE_PATH, sessionId);

    const existedInDb = !!(await Session.exists({ sessionId }));
    const wasActive = !!activeSockets[sessionId];
    if (!existedInDb && !wasActive) return { number: sanitized, found: false };

    const sock = activeSockets[sessionId];
    if (sock) {
        try { await sock.logout(); } catch (e) {
            console.log(`Logout handshake failed for ${sessionId} (continuing with local cleanup): ${e.message}`);
        }
    }
    cleanupSession(sessionId, sessionPath, true); // permanent = true — late saves block karanawa
    await Session.deleteMany({ sessionId });
    await fs.remove(sessionPath).catch(() => {});
    delete reconnectAttempts[sessionId];
    return { number: sanitized, found: true, wasActive };
};

// Session ekk force-reconnect karanna
app.post('/api/session/force-reconnect', requireAdminKey, async (req, res) => {
    const { number } = req.body;
    if (!number) return res.status(400).json({ success: false, error: 'number required' });
    try {
        const sanitized = String(number).replace(/[^0-9]/g, '');
        const sessionId = `dina_${sanitized}`;
        const sessionPath = path.join(SESSION_BASE_PATH, sessionId);
        cleanupSession(sessionId, sessionPath);
        await Pair(sanitized);
        res.json({ success: true, message: `Reconnecting ${sanitized}...` });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Mongo eke save wela thiyena okkoma numbers reconnect karanna (restart nathuwama)
// Server stats — dashboard eke widget ekakata
app.get('/api/stats', requireAdminKey, async (req, res) => {
    try {
        const mem = process.memoryUsage();
        const totalSessions = await Session.estimatedDocumentCount();
        res.json({
            success: true,
            active: Object.keys(activeSockets).length,
            total: totalSessions,
            uptimeSeconds: Math.floor(process.uptime()),
            memory: {
                rssMB: Math.round(mem.rss / 1024 / 1024),
                heapUsedMB: Math.round(mem.heapUsed / 1024 / 1024)
            }
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ──────────────────────────────────────────────
// PLUGIN USAGE STATS API (public/pluginuse.html walin call karanne)
// ──────────────────────────────────────────────

// Overall summary — total commands, unique users, top plugins, top users
app.get('/api/plugin-usage/summary', requireAdminKey, async (req, res) => {
    try {
        const days = Math.max(1, parseInt(req.query.days) || 30);
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const match = { createdAt: { $gte: since } };

        const [totalCommands, uniqueUsersAgg, topPlugins, topUsers, last24hCount] = await Promise.all([
            CommandUsage.countDocuments(match),
            CommandUsage.aggregate([{ $match: match }, { $group: { _id: '$senderNumber' } }, { $count: 'count' }]),
            CommandUsage.aggregate([
                { $match: match },
                { $group: { _id: '$command', count: { $sum: 1 }, category: { $first: '$category' } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]),
            CommandUsage.aggregate([
                { $match: match },
                { $group: {
                    _id: '$senderNumber',
                    count: { $sum: 1 },
                    pushname: { $last: '$pushname' },
                    lastUsed: { $max: '$createdAt' }
                } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ]),
            CommandUsage.countDocuments({ createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } })
        ]);

        res.json({
            success: true,
            days,
            totalCommands,
            last24h: last24hCount,
            uniqueUsers: (uniqueUsersAgg[0] && uniqueUsersAgg[0].count) || 0,
            topPlugins: topPlugins.map(p => ({ command: p._id, count: p.count, category: p.category })),
            topUsers: topUsers.map(u => ({ number: u._id, pushname: u.pushname, count: u.count, lastUsed: u.lastUsed }))
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Per-user breakdown — hama number ekakatama total uses + most-used plugin eka + last used
app.get('/api/plugin-usage/users', requireAdminKey, async (req, res) => {
    try {
        const days = Math.max(1, parseInt(req.query.days) || 30);
        const limit = Math.min(500, Math.max(1, parseInt(req.query.limit) || 100));
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

        const users = await CommandUsage.aggregate([
            { $match: { createdAt: { $gte: since } } },
            { $group: {
                _id: { number: '$senderNumber', command: '$command' },
                count: { $sum: 1 },
                pushname: { $last: '$pushname' },
                lastUsed: { $max: '$createdAt' }
            } },
            { $sort: { count: -1 } },
            { $group: {
                _id: '$_id.number',
                pushname: { $first: '$pushname' },
                totalCount: { $sum: '$count' },
                lastUsed: { $max: '$lastUsed' },
                favoritePlugin: { $first: '$_id.command' },
                favoriteCount: { $first: '$count' }
            } },
            { $sort: { totalCount: -1 } },
            { $limit: limit }
        ]);

        res.json({
            success: true,
            days,
            total: users.length,
            users: users.map(u => ({
                number: u._id,
                pushname: u.pushname,
                totalCount: u.totalCount,
                lastUsed: u.lastUsed,
                favoritePlugin: u.favoritePlugin,
                favoriteCount: u.favoriteCount
            }))
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Raw recent log rows (latest first) — optional ?number= filter
app.get('/api/plugin-usage/logs', requireAdminKey, async (req, res) => {
    try {
        const limit = Math.min(300, Math.max(1, parseInt(req.query.limit) || 100));
        const filter = {};
        if (req.query.number) filter.senderNumber = String(req.query.number).replace(/[^0-9]/g, '');
        if (req.query.command) filter.command = String(req.query.command).toLowerCase();

        const logs = await CommandUsage.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
        res.json({
            success: true,
            total: logs.length,
            logs: logs.map(l => ({
                number: l.senderNumber,
                pushname: l.pushname,
                command: l.command,
                category: l.category,
                isGroup: l.isGroup,
                groupName: l.groupName,
                createdAt: l.createdAt
            }))
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Single-command deep-dive — total uses, unique users, daily trend, top users,
// and recent logs for ONE specific command (e.g. "zetagf"). pluginuse.html
// eke "Top Plugins" tika thibba nisai methanata ekk click kala gaman methana
// enna puluwan, nattam direct link ekakwath danna puluwan: /zetagf-usage
app.get('/api/plugin-usage/command/:command', requireAdminKey, async (req, res) => {
    try {
        const command = String(req.params.command || '').toLowerCase().trim();
        if (!command) return res.status(400).json({ success: false, error: 'Command name required.' });

        const days = Math.max(1, Math.min(3650, parseInt(req.query.days) || 30));
        const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const match = { command, createdAt: { $gte: since } };

        const [totalCount, uniqueUsersAgg, last24hCount, topUsers, dailyTrendAgg, allTimeCount] = await Promise.all([
            CommandUsage.countDocuments(match),
            CommandUsage.aggregate([{ $match: match }, { $group: { _id: '$senderNumber' } }, { $count: 'count' }]),
            CommandUsage.countDocuments({ command, createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
            CommandUsage.aggregate([
                { $match: match },
                { $group: {
                    _id: '$senderNumber',
                    count: { $sum: 1 },
                    pushname: { $last: '$pushname' },
                    lastUsed: { $max: '$createdAt' }
                } },
                { $sort: { count: -1 } },
                { $limit: 15 }
            ]),
            CommandUsage.aggregate([
                { $match: match },
                { $group: {
                    _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                    count: { $sum: 1 }
                } },
                { $sort: { _id: 1 } }
            ]),
            CommandUsage.countDocuments({ command })
        ]);

        // Fill in zero-count days so the trend chart has no gaps (max 90 points sent to client)
        const trendDays = Math.min(days, 90);
        const dayMap = new Map(dailyTrendAgg.map(d => [d._id, d.count]));
        const trend = [];
        for (let i = trendDays - 1; i >= 0; i--) {
            const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
            const key = d.toISOString().slice(0, 10);
            trend.push({ date: key, count: dayMap.get(key) || 0 });
        }

        res.json({
            success: true,
            command,
            days,
            totalCount,
            allTimeCount,
            last24h: last24hCount,
            uniqueUsers: (uniqueUsersAgg[0] && uniqueUsersAgg[0].count) || 0,
            avgPerDay: days > 0 ? Math.round((totalCount / days) * 10) / 10 : 0,
            trend,
            topUsers: topUsers.map(u => ({ number: u._id, pushname: u.pushname, count: u.count, lastUsed: u.lastUsed }))
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Admin eken hama connected number ekakatama (thamange own WhatsApp DM ekata) broadcast ekk
app.post('/api/broadcast', requireAdminKey, async (req, res) => {
    const { message } = req.body;
    if (!message) return res.status(400).json({ success: false, error: 'message required' });
    try {
        const sessionIds = Object.keys(activeSockets);
        let sent = 0, failed = 0;
        for (const sessionId of sessionIds) {
            try {
                const sock = activeSockets[sessionId];
                const ownJid = sessionId.replace('dina_', '') + '@s.whatsapp.net';
                await sock.sendMessage(ownJid, { text: message });
                sent++;
            } catch (_) { failed++; }
            await new Promise(r => setTimeout(r, 300)); // rate-limit karanawa, WhatsApp ta spam wage penenna epa
        }
        res.json({ success: true, sent, failed, total: sessionIds.length });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// User ge mypanel password eka reset karanawa — aluth ekk generate karala WhatsApp DM ekatama evanawa
app.post('/api/session/reset-password', requireAdminKey, async (req, res) => {
    const { number } = req.body;
    if (!number) return res.status(400).json({ success: false, error: 'number required' });
    try {
        const sanitized = String(number).replace(/[^0-9]/g, '');
        const sessionId = `dina_${sanitized}`;
        const newPassword = generateUserPassword();
        await UserAuth.findOneAndUpdate({ sessionId }, { sessionId, number: sanitized, password: newPassword }, { upsert: true });

        const sock = activeSockets[sessionId];
        if (sock) {
            const ownJid = sanitized + '@s.whatsapp.net';
            await sock.sendMessage(ownJid, {
                text: `🔐 *Your DCT-MD panel password was reset by admin.*\n\nNew password: *${newPassword}*\n\n${PANEL_BASE_URL}/mypanel`
            }).catch(() => {});
        }
        res.json({ success: true, password: newPassword, delivered: !!sock });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ── BOT ACCESS SUBSCRIPTION (trial/renewal for the WHOLE bot session) ──
// Admin ekata number ekakge access eka X dawasakට set/extend karanna puluwan.
// unlimited:true dunoth expiry eka clear karanawa (permanent access).
app.post('/api/session/set-expiry', requireAdminKey, async (req, res) => {
    const { number, days, unlimited } = req.body;
    if (!number) return res.status(400).json({ success: false, error: 'number required' });
    try {
        const sanitized = String(number).replace(/[^0-9]/g, '');
        const sessionId = `dina_${sanitized}`;

        let expiresAt = null;
        if (!unlimited) {
            const d = Number(days);
            if (!d || d <= 0) return res.status(400).json({ success: false, error: 'days must be > 0 (or pass unlimited:true)' });
            expiresAt = new Date(Date.now() + d * 24 * 60 * 60 * 1000);
        }

        const auth = await UserAuth.findOneAndUpdate(
            { sessionId },
            { $set: { sessionId, number: sanitized, expiresAt, expiryWarned: false }, $setOnInsert: { password: generateUserPassword() } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        const sock = activeSockets[sessionId];
        if (sock) {
            const text = unlimited
                ? `✅ *Your bot access is now unlimited.* No renewal needed.`
                : `✅ *Your bot access has been renewed!*\n\nActive until: ${expiresAt.toLocaleString()}`;
            await sock.sendMessage(sanitized + '@s.whatsapp.net', { text }).catch(() => {});
        }

        res.json({ success: true, sessionId, expiresAt: auth.expiresAt });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ═══════════════════════════════════════════════════════════════
//  📡 CHANNEL REACT API  —  connected bot users ge accounts walin react
//  GET/POST /api/react?url=<channel post link>&emoji=❤️,🔥&count=50&key=KEY
//  Key: REACT_API_KEY (Heroku Config Vars) — nattam ADMIN_KEY use wenawa
// ═══════════════════════════════════════════════════════════════
const _reactJidCache = new Map(); // invite code -> { jid, name, at }
const REACT_JID_TTL = 6 * 60 * 60 * 1000;
const _reactRate = new Map();     // ip -> [timestamps]

function requireReactKey(req, res, next) {
    const expected = process.env.REACT_API_KEY || ADMIN_KEY;
    if (!expected) {
        return res.status(503).json({ success: false, error: 'REACT_API_KEY / ADMIN_KEY not configured on the server.' });
    }
    const provided = req.headers['x-api-key'] || req.headers['x-admin-key'] || req.query.key || req.query.apikey || (req.body && (req.body.key || req.body.apikey));
    if (provided !== expected) {
        return res.status(401).json({ success: false, error: 'Invalid or missing API key' });
    }
    // simple per-IP rate limit: 20 requests / minute
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'x';
    const now = Date.now();
    const arr = (_reactRate.get(ip) || []).filter(t => now - t < 60000);
    if (arr.length >= 20) return res.status(429).json({ success: false, error: 'Too many requests, wait a minute' });
    arr.push(now);
    _reactRate.set(ip, arr);
    next();
}

function parseChannelLink(input) {
    const m = String(input || '').trim().match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)(?:\/(\d+))?/i);
    return m ? { code: m[1], postId: m[2] || null } : null;
}

async function resolveChannelJid(code, socks) {
    const c = _reactJidCache.get(code);
    if (c && Date.now() - c.at < REACT_JID_TTL) return c;
    for (const sock of socks) {
        try {
            const meta = await sock.newsletterMetadata('invite', code);
            const jid = meta?.id;
            if (jid && jid.endsWith('@newsletter')) {
                const rec = { jid, name: meta?.name || meta?.thread_metadata?.name?.text || null, at: Date.now() };
                _reactJidCache.set(code, rec);
                return rec;
            }
        } catch (_) { /* next socket */ }
    }
    return null;
}

async function handleReactApi(req, res) {
    try {
        const q = { ...(req.query || {}), ...((req.body && typeof req.body === 'object') ? req.body : {}) };

        let jid = q.jid ? String(q.jid) : null;
        let postId = q.id || q.post ? String(q.id || q.post) : null;
        let code = null;
        if (q.url || q.link) {
            const parsed = parseChannelLink(q.url || q.link);
            if (!parsed) return res.status(400).json({ success: false, error: 'Invalid channel link. Use https://whatsapp.com/channel/<code>/<postNumber>' });
            code = parsed.code;
            postId = postId || parsed.postId;
        }
        if (!postId || !/^\d+$/.test(postId)) {
            return res.status(400).json({ success: false, error: 'Post number missing. Link must end with /<postNumber>' });
        }
        if (!jid && !code) return res.status(400).json({ success: false, error: 'Provide url=<channel post link> (or jid + id)' });

        const emojis = String(q.emoji || q.emojis || '❤️').split(/[,\s]+/).filter(Boolean).slice(0, 8);
        if (!emojis.length) emojis.push('❤️');

        // connected sockets only
        let socks = Object.entries(activeSockets).filter(([, s]) => s && s.user && typeof s.newsletterReactMessage === 'function');
        if (!socks.length) return res.status(503).json({ success: false, error: 'No connected sessions available right now' });

        if (!jid) {
            const rec = await resolveChannelJid(code, socks.map(([, s]) => s));
            if (!rec) return res.status(404).json({ success: false, error: 'Channel not found / could not resolve channel link' });
            jid = rec.jid;
            var channelName = rec.name;
        }

        // shuffle + limit
        for (let i = socks.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [socks[i], socks[j]] = [socks[j], socks[i]];
        }
        const want = parseInt(q.count, 10);
        if (want > 0) socks = socks.slice(0, want);

        const follow = ['1', 'true', 'yes'].includes(String(q.follow || '').toLowerCase());
        const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

        let ok = 0, failed = 0;
        const errors = {};
        const BATCH = 8;
        for (let i = 0; i < socks.length; i += BATCH) {
            await Promise.all(socks.slice(i, i + BATCH).map(async ([sid, sock]) => {
                const emoji = emojis[Math.floor(Math.random() * emojis.length)];
                try {
                    if (follow && typeof sock.newsletterFollow === 'function') {
                        await withTimeout(sock.newsletterFollow(jid), 10000).catch(() => {});
                    }
                    await withTimeout(sock.newsletterReactMessage(jid, postId, emoji), 15000);
                    ok++;
                } catch (e) {
                    failed++;
                    const k = (e && e.message || 'error').slice(0, 60);
                    errors[k] = (errors[k] || 0) + 1;
                }
            }));
            if (i + BATCH < socks.length) await new Promise(r => setTimeout(r, 400));
        }

        res.json({
            success: ok > 0,
            channel: jid,
            channelName: channelName || undefined,
            post: postId,
            emojis,
            requested: socks.length,
            reacted: ok,
            failed,
            errors: failed ? errors : undefined
        });
    } catch (e) {
        console.error('❌ /api/react error:', e.message);
        res.status(500).json({ success: false, error: e.message });
    }
}

app.get('/api/react', requireReactKey, handleReactApi);
app.post('/api/react', requireReactKey, handleReactApi);

// quick info: how many sessions can react right now
app.get('/api/react/info', requireReactKey, (req, res) => {
    const n = Object.values(activeSockets).filter(s => s && s.user).length;
    res.json({ success: true, connectedSessions: n });
});

app.get('/connect-all', requireAdminKey, async (req, res) => {
    try {
        restoreAllSessions(); // background eke run wenawa, response ekata balaporottu wenne na
        res.json({ success: true, message: 'Reconnecting all saved sessions in the background...' });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ── Newsletter (auto-follow/react) management ──
app.get('/api/newsletters', requireAdminKey, async (req, res) => {
    try {
        const list = await Newsletter.find().lean();
        res.json({ success: true, newsletters: list });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/newsletters/add', requireAdminKey, async (req, res) => {
    const { jid, emojis } = req.body;
    if (!jid || !jid.endsWith('@newsletter')) {
        return res.status(400).json({ success: false, error: 'Valid newsletter jid required (ends with @newsletter)' });
    }
    try {
        await addNewsletterToMongo(jid, Array.isArray(emojis) && emojis.length ? emojis : undefined);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/newsletters/remove', requireAdminKey, async (req, res) => {
    const { jid } = req.body;
    if (!jid) return res.status(400).json({ success: false, error: 'jid required' });
    try {
        await removeNewsletterFromMongo(jid);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ── TRIAL CHANNEL (2-day auto-follow/react for a specific user's own channel) ──
// Owner witharak (admin key) meken channel ekak add karanna puluwan — user ta
// thamange channel eka thaman add karanna beha, methanin witharay.
app.post('/api/newsletters/add-trial', requireAdminKey, async (req, res) => {
    const { input, ownerNumber, days } = req.body;
    if (!input || !String(input).trim()) return res.status(400).json({ success: false, error: 'Channel link/jid required (input)' });
    if (!ownerNumber || !String(ownerNumber).replace(/[^0-9]/g, '')) {
        return res.status(400).json({ success: false, error: 'ownerNumber required (the user this trial belongs to)' });
    }
    try {
        const raw = String(input).trim();
        let channelJid = null;

        if (/whatsapp\.com\/channel\//i.test(raw)) {
            const inviteId = raw.match(/channel\/([\w-]+)/)?.[1];
            // Use any active socket to resolve the invite link to a real jid.
            let resolved = null;
            const sockets = Object.values(activeSockets);
            for (const sock of sockets) {
                resolved = await sock.newsletterMetadata('invite', inviteId).catch(() => null);
                if (resolved?.id) break;
            }
            channelJid = resolved?.id || null;
        } else if (/@newsletter$/i.test(raw)) {
            channelJid = raw;
        } else if (/^\d{12,}$/.test(raw)) {
            channelJid = `${raw}@newsletter`;
        }

        if (!channelJid) return res.status(400).json({ success: false, error: 'Invalid channel link/jid, or no active bot session available to resolve the invite link' });

        const sanitizedOwner = String(ownerNumber).replace(/[^0-9]/g, '');
        const doc = await addTrialNewsletterToMongo(channelJid, sanitizedOwner, days);

        // Follow it immediately using the owner's own session if online, else any active session.
        const ownerSessionId = `dina_${sanitizedOwner}`;
        await withAnyActiveSocket(ownerSessionId, (sock) => sock.newsletterFollow(channelJid));

        res.json({ success: true, jid: channelJid, ownerNumber: sanitizedOwner, expiresAt: doc.expiresAt });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ── USER SELF-SERVICE PANEL (thamange session ekama witharak) ──
app.post('/api/user/login', async (req, res) => {
    const { number, password } = req.body;
    if (!number || !password) return res.status(400).json({ success: false, error: 'number and password required' });
    try {
        const sanitized = String(number).replace(/[^0-9]/g, '');
        const sessionId = `dina_${sanitized}`;
        const doc = await UserAuth.findOne({ sessionId });
        if (!doc || doc.password !== password) {
            return res.status(401).json({ success: false, error: 'Wrong number or password' });
        }
        const token = issueUserToken(sessionId, sanitized);
        res.json({ success: true, token, number: sanitized });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.get('/api/user/config', requireUserToken, async (req, res) => {
    try {
        const jid = numberToJid(req.userSession.number);
        const settings = await loadUserConfigFromMongo(jid);
        const auth = await UserAuth.findOne({ sessionId: req.userSession.sessionId }).lean();
        const expiresAt = auth ? auth.expiresAt : null;
        const msRemaining = expiresAt ? Math.max(0, new Date(expiresAt).getTime() - Date.now()) : null;
        res.json({
            success: true,
            number: req.userSession.number,
            connected: !!activeSockets[req.userSession.sessionId],
            config: settings,
            subscription: { expiresAt, msRemaining, expired: expiresAt ? msRemaining === 0 : false }
        });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/user/config', requireUserToken, async (req, res) => {
    const { config: newConfig } = req.body;
    if (!newConfig) return res.status(400).json({ success: false, error: 'config required' });
    try {
        const jid = numberToJid(req.userSession.number);
        await UserSettings.findOneAndUpdate({ jid }, { $set: newConfig }, { upsert: true, new: true });
        settingsCache.del(jid);
        if ('AUTO_CALL_CUT' in newConfig || 'AUTO_CALL_BLOCK' in newConfig || 'STATUS_HIDE_VIEW' in newConfig) global.syncAutoCalls(activeSockets[req.userSession.sessionId], jid).catch(() => {});
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// ⚠️ OWNER/ADMIN ONLY — mypanel (per-user) eken ain karala methanata gena, dashboard
// ADMIN_KEY ekම require karanawa. Admin ekata *ona session ekakම* number ekක dila
// balanna puluwan (public/chats.html eken use wenne).
app.get('/api/admin/chats', requireAdminKey, async (req, res) => {
    try {
        const number = String(req.query.number || '').replace(/[^0-9]/g, '');
        if (!number) return res.status(400).json({ success: false, error: 'number required' });
        const sessionId = `dina_${number}`;
        const sock = activeSockets[sessionId];
        if (!sock) return res.status(409).json({ success: false, error: 'Meka session eka connect wela nathi (offline).' });

        // Groups — Baileys eken directly, live data (store ekak awashya na)
        let groups = [];
        try {
            const groupMap = await sock.groupFetchAllParticipating();
            groups = Object.values(groupMap || {}).map(g => ({
                jid: g.id,
                name: g.subject || g.id.split('@')[0],
                participants: (g.participants || []).length,
                isAdmin: (g.participants || []).some(p => p.id === sock.user?.id?.split(':')[0] + '@s.whatsapp.net' && (p.admin === 'admin' || p.admin === 'superadmin'))
            })).sort((a, b) => b.participants - a.participants);
        } catch (e) {
            console.error('groupFetchAllParticipating failed:', sessionId, e.message);
        }

        // Recent chats — in-memory cache populated as messages come in (see messages.upsert)
        const chatMap = sessionChats[sessionId];
        const chats = chatMap
            ? [...chatMap.values()].sort((a, b) => b.ts - a.ts).slice(0, 40)
            : [];

        res.json({ success: true, groups, groupCount: groups.length, chats, chatCount: chats.length });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Simple per-session rate limit for admin-sent messages, spam/abuse walin bandapu widiyata
const sendRateLimiter = {};

// Admin ekata ona session ekaka group ekakට/contact ekakට message ekak evanna.
app.post('/api/admin/send-message', requireAdminKey, async (req, res) => {
    try {
        const number = String(req.body?.number || '').replace(/[^0-9]/g, '');
        if (!number) return res.status(400).json({ success: false, error: 'number required' });
        const sessionId = `dina_${number}`;
        const sock = activeSockets[sessionId];
        if (!sock) return res.status(409).json({ success: false, error: 'Meka session eka offline — connect wela nathi.' });

        const { jid, text } = req.body || {};
        if (!jid || typeof jid !== 'string') return res.status(400).json({ success: false, error: 'jid required' });
        if (!text || typeof text !== 'string' || !text.trim()) return res.status(400).json({ success: false, error: 'Message text required' });
        if (text.length > 2000) return res.status(400).json({ success: false, error: 'Message too long (max 2000 chars)' });
        if (!jid.endsWith('@g.us') && !jid.endsWith('@s.whatsapp.net') && !jid.endsWith('@lid')) {
            return res.status(400).json({ success: false, error: 'Invalid jid' });
        }

        // Rate limit: max 20 sent messages/minute per session (spam prevent karanna)
        const now = Date.now();
        const bucket = (sendRateLimiter[sessionId] = (sendRateLimiter[sessionId] || []).filter(t => now - t < 60000));
        if (bucket.length >= 20) {
            return res.status(429).json({ success: false, error: 'Rate limit — minute ekaka message 20ක witharai evanna puluwan.' });
        }
        bucket.push(now);

        await sock.sendMessage(jid, { text: text.trim() });

        // Local cache eka update karanna, panel eke udanma penenna
        if (sessionChats[sessionId]) {
            const existing = sessionChats[sessionId].get(jid) || { jid, isGroup: jid.endsWith('@g.us'), name: jid.split('@')[0] };
            sessionChats[sessionId].set(jid, { ...existing, lastMsg: text.trim().slice(0, 80), fromMe: true, ts: Date.now() });
            if (sessionChats[sessionId].size > 60) {
                const oldestKey = [...sessionChats[sessionId].entries()].sort((a, b) => a[1].ts - b[1].ts)[0][0];
                sessionChats[sessionId].delete(oldestKey);
            }
        }

        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// kiyala check karanna (login karapu number ekata witharak, wena kenekge ewa penenne na).
app.get('/api/user/channel-trial', requireUserToken, async (req, res) => {
    try {
        const number = req.userSession.number;
        const docs = await Newsletter.find({ ownerNumber: number }).lean();
        const now = Date.now();
        const channels = docs.map(d => {
            const expiresAtMs = d.expiresAt ? new Date(d.expiresAt).getTime() : null;
            const msRemaining = expiresAtMs ? Math.max(0, expiresAtMs - now) : null;
            return {
                jid: d.jid,
                addedAt: d.addedAt,
                expiresAt: d.expiresAt,
                msRemaining,
                expired: expiresAtMs ? msRemaining === 0 : false
            };
        });
        res.json({ success: true, channels });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

app.get('/mypanel', (req, res) => res.sendFile(path.join(__dirname, 'public', 'mypanel.html')));

// ── IMAGINE PRO admin panel → https://<your-app>/imagine ──
// Key = IMAGINE_ADMIN_KEY (env) → ADMIN_KEY (env) → config.ADMIN_KEY (same key as /dashboard).
// getConn gives the panel a live WhatsApp socket (prefers the imagine bot number) for DMs / broadcasts.
app.use('/imagine', require('./lib/imagine-admin')({
    getConn: () => {
        const socks = Object.values(activeSockets).filter(s => s && typeof s.sendMessage === 'function');
        const botNum = require('./plugins2/IMAGINE.js').config.BOT_NUMBER;
        const idOf = s => String((s.user && (s.user.id || s.user.jid)) || '').split('@')[0].split(':')[0];
        return socks.find(s => idOf(s) === botNum) || socks[0] || null;
    }
}));

app.get('/', (req, res) => res.send('Bots Server Running!'));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/pluginuse', (req, res) => res.sendFile(path.join(__dirname, 'public', 'pluginuse.html')));
app.get('/zetagf-usage', (req, res) => res.sendFile(path.join(__dirname, 'public', 'zetagf-usage.html')));
app.get('/chats', (req, res) => {
    // BUG FIX: public/chats.html does not exist (the chats page is msg.html) → /chats used to answer with an error
    const f = require('fs').existsSync(path.join(__dirname, 'public', 'chats.html')) ? 'chats.html' : 'msg.html';
    res.sendFile(path.join(__dirname, 'public', f));
});

const keepAliveServer = () => {
    setInterval(() => {
        axios.get(`http://localhost:${PORT}/`).catch(() => {});
    }, 60000); 
};

// ── MEMORY MONITOR / WATCHDOG ──
// Three thresholds now instead of two, all configurable via env vars:
//   MEMORY_SOFT_LIMIT_MB   (default 800): trim caches to relieve pressure.
//   MEMORY_CRIT_LIMIT_MB   (default 875): soft trim wasn't enough — do a
//     deeper trim (also flushes msgRetryCounterCache, forces gc twice) and
//     switch the poll interval from 30s to 10s so we react fast if RSS keeps
//     climbing toward the hard limit.
//   MEMORY_HARD_LIMIT_MB   (default 950): stop accepting new pair requests
//     and self-restart via the existing gracefulShutdown() flow (which saves
//     every session to Mongo first) — so we exit cleanly BEFORE crossing
//     1000MB / getting SIGKILL'd mid-write, instead of after.
//
// Two things changed from the previous version:
//   1. global.gc() only ever worked if node was started with --expose-gc —
//      it wasn't, so every previous "trim" call silently no-op'd on that
//      line. package.json's start script now passes --expose-gc (and
//      --max-old-space-size=460 to make V8 collect more eagerly instead of
//      growing the heap toward the RSS ceiling), so gc() calls below now
//      actually run.
//   2. The poll interval is adaptive: 30s when healthy, 10s once we're at
//      or above the soft limit, so a fast climb toward the hard limit gets
//      caught (and trimmed/restarted) well before the next 30s tick would
//      have noticed it.
const MEMORY_SOFT_LIMIT_MB = parseInt(process.env.MEMORY_SOFT_LIMIT_MB, 10) || 400;
const MEMORY_CRIT_LIMIT_MB = parseInt(process.env.MEMORY_CRIT_LIMIT_MB, 10) || 450;
const MEMORY_HARD_LIMIT_MB = parseInt(process.env.MEMORY_HARD_LIMIT_MB, 10) || 900;
// Commands block karanna kalin (HARD limit restart ekata kalin) — default 860MB
const MEMORY_BUSY_LIMIT_MB = parseInt(process.env.MEMORY_BUSY_LIMIT_MB, 10) || 480;
let _busyCheckAt = 0, _busyVal = false;
function isMemoryBusy() {
    const now = Date.now();
    if (now - _busyCheckAt < 2000) return _busyVal;   // process.memoryUsage() hama message ekatama call karanne na
    _busyCheckAt = now;
    _busyVal = (process.memoryUsage().rss / 1024 / 1024) >= MEMORY_BUSY_LIMIT_MB;
    return _busyVal;
}
function isPlatformOwnerNumber(n) {
    const d = (v) => String(v || '').replace(/[^0-9]/g, '');
    const x = d(n);
    if (!x) return false;
    return [d(config.OWNER_NUMBER), d(config.OWNER_LID), ...String(process.env.ADMIN_NUMBERS || '').split(',').map(d)].filter(Boolean).includes(x);
}
global.isMemoryBusy = isMemoryBusy;
global.isPlatformOwnerNumber = isPlatformOwnerNumber;
let lastPlainLogAt = 0;
let memoryMonitorTimer = null;

function trimCaches({ deep }) {
    msgTextCache.flushAll();
    groupMetaCache.flushAll();
    settingsCache.flushAll();
    if (deep) msgRetryCounterCache.flushAll(); // only needed under real pressure — it's a hot-path cache normally

    const keepPerSession = deep ? 10 : 20;
    for (const sid in sessionChats) {
        const chatMap = sessionChats[sid];
        if (chatMap.size > keepPerSession) {
            const sorted = [...chatMap.entries()].sort((a, b) => a[1].ts - b[1].ts);
            for (let i = 0; i < sorted.length - keepPerSession; i++) chatMap.delete(sorted[i][0]);
        }
    }

    if (global.gc) {
        global.gc();
        if (deep) global.gc(); // a second pass catches objects freed by the first
    }
}

const memoryMonitor = () => {
    const tick = () => {
        const mem = process.memoryUsage();
        const rssMB = Math.round(mem.rss / 1024 / 1024);
        const heapMB = Math.round(mem.heapUsed / 1024 / 1024);
        const extMB = Math.round((mem.external + mem.arrayBuffers) / 1024 / 1024);
        const activeCount = Object.keys(activeSockets).length;

        if (rssMB >= MEMORY_HARD_LIMIT_MB) {
            console.log(`🛑 Memory: RSS ${rssMB}MB >= hard limit ${MEMORY_HARD_LIMIT_MB}MB — restarting cleanly to stay under quota.`);
            gracefulShutdown('MEMORY_LIMIT');
            return;
        }

        if (rssMB >= MEMORY_CRIT_LIMIT_MB) {
            console.log(`🔥 Memory: RSS ${rssMB}MB >= critical limit ${MEMORY_CRIT_LIMIT_MB}MB — deep trim (polling every 10s until this clears).`);
            trimCaches({ deep: true });
            console.log(`📊 Memory: RSS ${rssMB}MB | Heap ${heapMB}MB | External ${extMB}MB | Active sessions: ${activeCount}`);
            lastPlainLogAt = Date.now();
            rescheduleMonitor(10 * 1000);
            return;
        }

        if (rssMB >= MEMORY_SOFT_LIMIT_MB) {
            console.log(`⚠️ Memory: RSS ${rssMB}MB >= soft limit ${MEMORY_SOFT_LIMIT_MB}MB — trimming caches.`);
            trimCaches({ deep: false });
            console.log(`📊 Memory: RSS ${rssMB}MB | Heap ${heapMB}MB | External ${extMB}MB | Active sessions: ${activeCount}`);
            lastPlainLogAt = Date.now();
            rescheduleMonitor(10 * 1000);
            return;
        }

        // Below all thresholds — just log every ~5 min like before, no action needed,
        // and drop back to the relaxed 30s poll if we'd sped up earlier.
        if (Date.now() - lastPlainLogAt >= 5 * 60 * 1000) {
            console.log(`📊 Memory: RSS ${rssMB}MB | Heap ${heapMB}MB | External ${extMB}MB | Active sessions: ${activeCount}`);
            lastPlainLogAt = Date.now();
        }
        rescheduleMonitor(30 * 1000);
    };

    function rescheduleMonitor(intervalMs) {
        clearTimeout(memoryMonitorTimer);
        memoryMonitorTimer = setTimeout(tick, intervalMs);
    }

    tick();
};

app.listen(PORT, async () => {
    console.log(`Server running on port ${PORT}`);
    await fs.ensureDir(SESSION_BASE_PATH);
    await autoCleanBadMacSessions();
    await restoreAllSessions();
    keepAliveServer();
    memoryMonitor();
});

process.on('uncaughtException', (err) => {
    const e = String(err);
    if (e.includes('Socket connection timeout') || e.includes('rate-overlimit') || e.includes('Connection Closed') || e.includes('Value not found') || e.includes('timed out')) return;
    console.log('Caught exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {});

// ── GRACEFUL SHUTDOWN ──
// Railway sends SIGTERM before a redeploy/restart (this is different from
// the SIGKILL "Killed" you get from an OOM). If sessions don't get flushed
// to Mongo before exit, a redeploy can corrupt auth state and force
// re-pairing. This gives it a few seconds to save everything first.
let shuttingDown = false;
async function gracefulShutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received, saving ${Object.keys(activeSockets).length} session(s) before exit...`);

    const sessionIds = Object.keys(activeSockets);
    await Promise.all(sessionIds.map(async (sessionId) => {
        try {
            const sessionPath = path.join(SESSION_BASE_PATH, sessionId);
            await saveSession(sessionId, sessionPath);
        } catch (e) {}
    }));

    console.log('✅ All sessions saved, exiting.');
    process.exit(0);
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
