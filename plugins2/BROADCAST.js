// plugins2/BROADCAST.js
// ─────────────────────────────────────────────────────────────────────────────
// 📢 .bc / .broadcast — bot එකේ දැන් active ඉන්න හැමෝටම (හෝ තෝරාගත් අයට) broadcast.
//
// ✅ Platform owner (config.OWNER_NUMBER / OWNER_LID / env ADMIN_NUMBERS) විතරයි.
//    ⚠️ pair.js `isOwner` හැම session එකටම true වෙන නිසා ඒක මෙතන use කරන්නේ නෑ.
// ✅ Menu එකේ පේන්නේ නෑ (dontAddCommandList) + owner නොවන කෙනෙක්ට සම්පූර්ණයෙන්ම silent
//    (react / reply කිසිවක් නෑ — command එක තියෙනවා කියලාවත් දැනෙන්නේ නෑ).
//
// Features
//   • Text / Image / Video / Audio / Document / Sticker broadcast (media එකකට reply කරලා)
//   • Preview + confirm (.bc go) — අහම්බෙන් mass send වීම වළක්වයි (--now ලෙස skip කරන්න පුළුවන්)
//   • Targets: users (default) | groups (owner session එකේ groups) | custom numbers (--to=)
//   • Template variables: {name} {number} {bot} {date} {time} {total}
//   • Live progress (message එක edit වෙනවා), pause / resume / stop
//   • Anti-ban: random delay, batch pause, retry, dedupe, exclude (--except=)
//   • Schedule: .bc schedule 30m <text> | 21:30 <text>  (Mongo එකේ save → restart වුණත් ඉතුරුයි)
//   • History + failed numbers report (Mongo)
//   • Test mode (--test) — ඔයාටම විතරක් යවලා බලන්න
//
// ⚙️ pair.js එකේ `global.activeSockets = activeSockets;` එක් line එකක් ඕනේ (zip එකේ patch කරලා තියෙනවා).
// ─────────────────────────────────────────────────────────────────────────────

const mongoose = require('mongoose');
const { cmd } = require('../command');
const config = require('../config');

// ── Tunables ────────────────────────────────────────────────────────────────
const DEFAULT_DELAY_SEC = 2;       // sends අතර base delay (random ±40%)
const MIN_DELAY_SEC     = 0.5;
const BATCH_SIZE        = 25;      // මෙච්චර යැව්වම ටිකක් pause
const BATCH_PAUSE_MS    = 6000;
const PROGRESS_EVERY    = 10;      // progress message එක edit කරන්නේ මෙච්චරකට සැරයක්
const DRAFT_TTL_MS      = 3 * 60 * 1000;
const MAX_MEDIA_BYTES   = 16 * 1024 * 1024;   // memory protect (Heroku 512MB) — WhatsApp එකටත් ඒ ප්‍රමාණය ඇති
const MAX_SCHEDULE_BYTES = 8 * 1024 * 1024;   // Mongo doc 16MB limit එකට යටින්
const MAX_SCHEDULE_MS   = 30 * 24 * 3600 * 1000;
const TZ_OFFSET_MIN     = 330;     // Sri Lanka UTC+5:30 (HH:MM schedule වලට)
const MEM_PAUSE_MB      = parseInt(process.env.BC_MEMORY_PAUSE_MB, 10) || 800;   // මේකට වැඩි නම් යැවීම තාවකාලිකව නවතී
const MEM_ABORT_MB      = parseInt(process.env.BC_MEMORY_ABORT_MB, 10) || 900;   // gc කරලත් මේකට වැඩි නම් job එක නවතී (bot restart වෙන්න දෙන්නේ නෑ)
const rssMB = () => Math.round(process.memoryUsage().rss / 1024 / 1024);
const KNOWN_FLAGS = ['test', 'now', 'plain', 'to', 'except', 'target', 'delay', 'via', 'limit'];

// ── Helpers ─────────────────────────────────────────────────────────────────
const digits = (v) => String(v || '').replace(/[^0-9]/g, '');
const sleep  = (ms) => new Promise((r) => setTimeout(r, ms));

function isPlatformOwner(senderNumber) {
    const n = digits(senderNumber);
    if (!n) return false;
    const allowed = [
        digits(config.OWNER_NUMBER),
        digits(config.OWNER_LID),
        ...String(process.env.ADMIN_NUMBERS || '').split(',').map(digits)
    ].filter(Boolean);
    return allowed.includes(n);
}

const getSocks = () => {
    const all = global.activeSockets || {};
    return Object.entries(all).filter(([, s]) => s && s.user && typeof s.sendMessage === 'function');
};
const sessionNumber = (sid) => digits(String(sid).replace(/^dina_/, ''));
const sockNumber = (sock) => digits(String(sock?.user?.id || '').split(':')[0].split('@')[0]);

function fmtDuration(ms) {
    const s = Math.round(ms / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ${s % 60}s`;
    return `${Math.floor(m / 60)}h ${m % 60}m`;
}

function slNow() {
    const d = new Date(Date.now() + TZ_OFFSET_MIN * 60000);
    const p = (x) => String(x).padStart(2, '0');
    return {
        date: `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`,
        time: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
    };
}

function fillTemplate(text, vars) {
    return String(text || '').replace(/\{(name|number|bot|date|time|total)\}/gi, (_, k) => {
        const v = vars[k.toLowerCase()];
        return v === undefined || v === null ? '' : String(v);
    });
}

// "--flag" / "--key=value" (known flags විතරයි) ඉවත් කරලා text එක ගන්නවා. Newlines ඉතුරුයි.
function parseFlags(raw) {
    const opts = {};
    const re = new RegExp(`(^|\\s)--(${KNOWN_FLAGS.join('|')})(?:=(\\S+))?(?=\\s|$)`, 'gi');
    const text = String(raw || '').replace(re, (_, sp, k, v) => {
        opts[k.toLowerCase()] = v === undefined ? true : v;
        return sp;
    });
    return { opts, text: text.replace(/[ \t]+\n/g, '\n').trim() };
}

// ── Mongo models ────────────────────────────────────────────────────────────
const BroadcastLog = mongoose.models.BroadcastLog || mongoose.model('BroadcastLog', new mongoose.Schema({
    jobId: String,
    createdBy: String,
    target: String,
    kind: String,
    preview: String,
    total: Number,
    sent: Number,
    failed: Number,
    skipped: Number,
    failedNumbers: [String],
    test: Boolean,
    status: String,
    startedAt: Date,
    finishedAt: Date,
    durationMs: Number
}, { timestamps: true }));

const BroadcastSchedule = mongoose.models.BroadcastSchedule || mongoose.model('BroadcastSchedule', new mongoose.Schema({
    jobId: { type: String, unique: true },
    runAt: Date,
    createdBy: String,
    viaSession: String,
    opts: mongoose.Schema.Types.Mixed,
    payload: mongoose.Schema.Types.Mixed   // { kind, text, mimetype, fileName, ptt, mediaB64 }
}, { timestamps: true }));

// ── In-memory state ─────────────────────────────────────────────────────────
const drafts = new Map();        // key(senderNumber) -> { payload, opts, createdAt, timer }
function setDraft(key, d) {
    clearDraft(key);
    d.timer = setTimeout(() => clearDraft(key), DRAFT_TTL_MS + 1000);   // confirm නොකළොත් buffer එක RAM එකෙන් අයින් වේ
    d.timer.unref?.();
    drafts.set(key, d);
}
function clearDraft(key) {
    const d = drafts.get(key);
    if (!d) return false;
    clearTimeout(d.timer);
    if (d.payload) d.payload.buffer = null;
    drafts.delete(key);
    return true;
}
const timers = new Map();        // jobId -> Timeout
let currentJob = null;           // අවශ්‍ය නම් එකවර එක job එකයි run වෙන්නේ

const newJobId = () => 'bc' + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 36).toString(36);

// ── Payload extraction ──────────────────────────────────────────────────────
const MEDIA_KIND = {
    imageMessage: 'image', videoMessage: 'video', audioMessage: 'audio',
    documentMessage: 'document', stickerMessage: 'sticker'
};

async function downloadBuffer(msgObj, kind) {
    const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
    const stream = await downloadContentFromMessage(msgObj, kind);
    const chunks = [];
    let size = 0;
    for await (const c of stream) {
        size += c.length;
        if (size > MAX_MEDIA_BYTES) throw new Error(`Media ලොකු වැඩියි (max ${MAX_MEDIA_BYTES / 1024 / 1024}MB)`);
        chunks.push(c);
    }
    return Buffer.concat(chunks);
}

async function buildPayload(m, text) {
    // 1) Reply කරපු media එකක්
    const q = m.quoted;
    let src = null;
    if (q && MEDIA_KIND[q.type]) src = { type: q.type, msg: q.msg };
    // 2) Command එකම media caption එකක් නම් (image + ".bc text")
    else if (MEDIA_KIND[m.type]) src = { type: m.type, msg: m.msg };

    if (src) {
        const kind = MEDIA_KIND[src.type];
        const buffer = await downloadBuffer(src.msg, kind);
        return {
            kind,
            text: text || src.msg.caption || '',
            buffer,
            mimetype: src.msg.mimetype,
            fileName: src.msg.fileName,
            ptt: !!src.msg.ptt
        };
    }

    // 3) Reply කරපු text එකක් (command එකේ text නැත්නම්)
    if (!text && q) {
        const qt = q.conversation || q.msg?.text || q.msg?.caption || (typeof q.msg === 'string' ? q.msg : '');
        if (qt) return { kind: 'text', text: qt };
    }
    if (text) return { kind: 'text', text };
    return null;
}

function renderContent(payload, vars, plain, botName) {
    const body = fillTemplate(payload.text, vars);
    const text = plain ? body : (body ? `📢 *BROADCAST*\n\n${body}\n\n_— ${botName}_` : '');
    switch (payload.kind) {
        case 'image':    return { image: payload.buffer, caption: text || undefined };
        case 'video':    return { video: payload.buffer, caption: text || undefined, mimetype: payload.mimetype };
        case 'audio':    return { audio: payload.buffer, mimetype: payload.mimetype || 'audio/mpeg', ptt: payload.ptt };
        case 'document': return { document: payload.buffer, mimetype: payload.mimetype || 'application/octet-stream', fileName: payload.fileName || 'file', caption: text || undefined };
        case 'sticker':  return { sticker: payload.buffer };
        default:         return { text };
    }
}

// ── Target resolving ────────────────────────────────────────────────────────
// return: { items: [{ jid, number, label, sock }], skipped, note }
async function resolveTargets(opts, ownerSock) {
    const target = String(opts.target || 'users').toLowerCase();
    const via = String(opts.via || 'self').toLowerCase();       // self | owner
    const except = new Set(String(opts.except || '').split(',').map(digits).filter(Boolean));
    const socks = getSocks();
    let skipped = 0;
    const items = [];
    const seen = new Set();

    const push = (it) => {
        if (seen.has(it.jid)) { skipped++; return; }
        if (it.number && except.has(it.number)) { skipped++; return; }
        seen.add(it.jid);
        items.push(it);
    };

    if (opts.to) {
        // Custom numbers — owner ගේ socket එකෙන්
        for (const n of String(opts.to).split(',').map(digits).filter((x) => x.length >= 8)) {
            push({ jid: n + '@s.whatsapp.net', number: n, label: n, sock: ownerSock });
        }
        return { items, skipped, mode: 'numbers' };
    }

    if (target === 'groups') {
        const groups = await ownerSock.groupFetchAllParticipating();
        for (const [jid, g] of Object.entries(groups || {})) {
            push({ jid, number: '', label: g.subject || jid, sock: ownerSock, isGroup: true, name: g.subject });
        }
        return { items, skipped, mode: 'groups' };
    }

    // users — දැන් connect වෙලා ඉන්න හැම session එකක්ම
    for (const [sid, sock] of socks) {
        const n = sessionNumber(sid) || sockNumber(sock);
        if (!n) continue;
        push({
            jid: n + '@s.whatsapp.net',
            number: n,
            label: n,
            name: sock.user?.name || sock.user?.verifiedName || n,
            // self = ඒ user ගේම bot එකෙන් ඒ user ගේම chat එකට (ban risk අඩුයි)
            // owner = owner ගේ number එකෙන් user ලට DM (cold message — risk වැඩියි)
            sock: via === 'owner' ? ownerSock : sock
        });
    }
    return { items, skipped, mode: via === 'owner' ? 'users (via owner)' : 'users (self-chat)' };
}

// ── Sending engine ──────────────────────────────────────────────────────────
async function runJob({ payload, opts, ownerSock, notifyJid, createdBy, jobId }) {
    const botName = config.BOT_NAME || 'BOT';
    const plain = !!opts.plain;
    const test = !!opts.test;
    const delayBase = Math.max(MIN_DELAY_SEC, parseFloat(opts.delay) || DEFAULT_DELAY_SEC) * 1000;
    const limit = parseInt(opts.limit) || 0;

    let items, skipped;
    if (test) {
        const me = sockNumber(ownerSock);
        items = [{ jid: me + '@s.whatsapp.net', number: me, label: me, name: ownerSock.user?.name || me, sock: ownerSock }];
        skipped = 0;
    } else {
        ({ items, skipped } = await resolveTargets(opts, ownerSock));
        if (limit > 0) items = items.slice(0, limit);
    }

    const job = {
        id: jobId, status: 'running', total: items.length, sent: 0, failed: 0, skipped,
        failedNumbers: [], startedAt: Date.now(), paused: false, stop: false,
        target: opts.to ? 'numbers' : (opts.target || 'users'), kind: payload.kind, test,
        preview: String(payload.text || `[${payload.kind}]`).slice(0, 120)
    };
    currentJob = job;

    const say = (text) => ownerSock.sendMessage(notifyJid, { text }).catch(() => null);
    const progressMsg = await say(
        `📢 *Broadcast ආරම්භයි* \`${job.id}\`\n👥 Targets: ${job.total}${skipped ? ` (skipped ${skipped})` : ''}\n⏳ ETA: ~${fmtDuration(job.total * delayBase * 1.1)}`
    );

    const updateProgress = async (final) => {
        if (!progressMsg?.key) return;
        const pct = job.total ? Math.round(((job.sent + job.failed) / job.total) * 100) : 100;
        const bar = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));
        const text = `📢 *Broadcast* \`${job.id}\` ${job.paused ? '⏸️' : final ? '' : '▶️'}\n${bar} ${pct}%\n✅ ${job.sent}  ❌ ${job.failed}  ⏭️ ${job.skipped}  / ${job.total}`;
        await ownerSock.sendMessage(notifyJid, { text, edit: progressMsg.key }).catch(() => null);
    };

    const { date, time } = slNow();
    let idx = 0;
    for (const it of items) {
        if (job.stop) break;
        while (job.paused && !job.stop) await sleep(1000);
        if (job.stop) break;

        // 🛡️ Memory guard — bot restart වෙන්න කලින් broadcast එක ආරක්ෂා කරනවා
        if (rssMB() >= MEM_PAUSE_MB) {
            if (global.gc) global.gc();
            let waited = 0;
            while (rssMB() >= MEM_PAUSE_MB && waited < 30000 && !job.stop) { await sleep(3000); waited += 3000; if (global.gc) global.gc(); }
            if (rssMB() >= MEM_ABORT_MB) {
                job.stop = true;
                job.abortedForMemory = true;
                break;
            }
        }

        const vars = { name: it.name || it.number || '', number: it.number, bot: botName, date, time, total: job.total };
        const content = renderContent(payload, vars, plain, botName);

        let ok = false;
        for (let attempt = 0; attempt < 2 && !ok; attempt++) {
            try {
                await it.sock.sendMessage(it.jid, content);
                ok = true;
            } catch (e) {
                if (attempt === 0) await sleep(1500);
            }
        }
        if (ok) job.sent++; else { job.failed++; job.failedNumbers.push(it.number || it.label); }

        idx++;
        if (idx % PROGRESS_EVERY === 0) await updateProgress(false);
        if (idx < items.length) {
            await sleep(delayBase * (0.6 + Math.random() * 0.8));
            if (idx % BATCH_SIZE === 0) await sleep(BATCH_PAUSE_MS);
        }
    }

    job.status = job.stop ? 'stopped' : 'done';
    payload.buffer = null;                       // media RAM එක නිදහස් කරනවා
    if (global.gc) setTimeout(() => global.gc(), 1000).unref?.();
    job.finishedAt = Date.now();
    await updateProgress(true);
    currentJob = null;

    try {
        await BroadcastLog.create({
            jobId: job.id, createdBy, target: job.target, kind: job.kind, preview: job.preview,
            total: job.total, sent: job.sent, failed: job.failed, skipped: job.skipped,
            failedNumbers: job.failedNumbers.slice(0, 200), test, status: job.status,
            startedAt: new Date(job.startedAt), finishedAt: new Date(job.finishedAt),
            durationMs: job.finishedAt - job.startedAt
        });
    } catch (e) { console.error('[BC log]', e.message); }

    const failList = job.failedNumbers.length
        ? `\n\n❌ *Failed:*\n${job.failedNumbers.slice(0, 15).map((n) => `• ${n}`).join('\n')}${job.failedNumbers.length > 15 ? `\n…+${job.failedNumbers.length - 15} more` : ''}`
        : '';
    await say(
        `${job.status === 'stopped' ? '🛑' : '✅'} *Broadcast ${job.status === 'stopped' ? 'නතර කළා' : 'සම්පූර්ණයි'}* \`${job.id}\`${job.abortedForMemory ? '\n⚠️ Server memory වැඩි වීම නිසා auto-stop වුණා (bot restart වෙන්න නොදී ආරක්ෂා කළා). පසුව --except= ට sent ඒවා දාලා ඉතුරු අයට යවන්න.' : ''}\n\n` +
        `✅ Sent: *${job.sent}*\n❌ Failed: *${job.failed}*\n⏭️ Skipped: *${job.skipped}*\n👥 Total: *${job.total}*\n⏱️ Time: ${fmtDuration(job.finishedAt - job.startedAt)}` + failList
    );
    return job;
}

// ── Scheduling ──────────────────────────────────────────────────────────────
function parseWhen(token) {
    const t = String(token || '').toLowerCase();
    let m = t.match(/^(\d+)(s|m|h|d)$/);
    if (m) {
        const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2]];
        return Date.now() + parseInt(m[1]) * mult;
    }
    m = t.match(/^(\d{1,2}):(\d{2})$/);
    if (m) {
        const hh = parseInt(m[1]), mm = parseInt(m[2]);
        if (hh > 23 || mm > 59) return null;
        const nowSL = new Date(Date.now() + TZ_OFFSET_MIN * 60000);
        let target = Date.UTC(nowSL.getUTCFullYear(), nowSL.getUTCMonth(), nowSL.getUTCDate(), hh, mm) - TZ_OFFSET_MIN * 60000;
        if (target <= Date.now() + 5000) target += 86400000;   // අද ගිහින් නම් හෙට
        return target;
    }
    return null;
}

function armSchedule(doc) {
    const delay = new Date(doc.runAt).getTime() - Date.now();
    const fire = async () => {
        timers.delete(doc.jobId);
        try {
            const socks = getSocks();
            const via = socks.find(([sid]) => sid === doc.viaSession) || socks.find(([sid]) => sessionNumber(sid) === digits(config.OWNER_NUMBER)) || socks[0];
            await BroadcastSchedule.deleteOne({ jobId: doc.jobId }).catch(() => {});
            if (!via) return console.error('[BC schedule] no active socket to run', doc.jobId);
            const ownerSock = via[1];
            const p = { ...doc.payload };
            if (p.mediaB64) { p.buffer = Buffer.from(p.mediaB64, 'base64'); delete p.mediaB64; }
            const notifyJid = sockNumber(ownerSock) + '@s.whatsapp.net';
            if (currentJob) {
                await ownerSock.sendMessage(notifyJid, { text: `⚠️ Scheduled broadcast \`${doc.jobId}\` skip කළා — වෙන broadcast එකක් run වෙමින් තිබුණා.` }).catch(() => {});
                return;
            }
            await runJob({ payload: p, opts: doc.opts || {}, ownerSock, notifyJid, createdBy: doc.createdBy, jobId: doc.jobId });
        } catch (e) { console.error('[BC schedule run]', e.message); }
    };
    // setTimeout max ~24.8 days (2^31ms) — MAX_SCHEDULE_MS ඊට අඩුයි
    timers.set(doc.jobId, setTimeout(fire, Math.max(1000, delay)));
}

// Boot: Mongo එකේ pending schedules ආයෙ arm කරනවා (Heroku restart වුණත් නැති නොවෙන්න)
(function rearmOnBoot() {
    let tries = 0;
    const iv = setInterval(async () => {
        tries++;
        if (mongoose.connection.readyState === 1) {
            clearInterval(iv);
            try {
                const docs = await BroadcastSchedule.find({}).lean();
                docs.forEach((d) => { if (!timers.has(d.jobId)) armSchedule(d); });
                if (docs.length) console.log(`[BC] re-armed ${docs.length} scheduled broadcast(s)`);
            } catch (e) { console.error('[BC rearm]', e.message); }
        } else if (tries > 60) clearInterval(iv);
    }, 5000);
    iv.unref?.();
})();

// ── Help text ───────────────────────────────────────────────────────────────
const HELP =
`╭━━━━━━━━━━━━━━━━━━╮
┃ 📢 *BROADCAST* (owner)
╰━━━━━━━━━━━━━━━━━━╯

*යවන්න*
• *.bc <text>* — preview → *.bc go*
• Image/Video/Doc/Audio/Sticker එකකට reply කරලා *.bc <caption>*
• Text message එකකට reply කරලා *.bc*
• *.bc <text> --now* — confirm නැතුව කෙලින්ම

*Flags*
• *--test* — ඔයාටම විතරක් යවන්න
• *--target=groups* — ඔයාගේ session එකේ groups
• *--to=9471…,9477…* — custom numbers
• *--except=9471…* — exclude
• *--via=owner* — owner number එකෙන් DM (default: user ගේම bot එකෙන්)
• *--delay=3* — sends අතර තත්පර  • *--limit=50*
• *--plain* — header/footer නැතුව

*Variables:* {name} {number} {bot} {date} {time} {total}

*Control*
• *.bc go* / *.bc cancel*
• *.bc status* · *.bc pause* · *.bc resume* · *.bc stop*
• *.bc schedule 30m <text>* (s/m/h/d) හෝ *21:30 <text>* (SL time)
• *.bc jobs* · *.bc unschedule <id>*
• *.bc history* · *.bc count*`;

// ── Command ─────────────────────────────────────────────────────────────────
cmd({
    pattern: 'bc',
    alias: ['', ''],
    desc: 'Broadcast to bot users (owner only, hidden)',
    category: 'owner',
    dontAddCommandList: true,       // ⬅ menu හැම එකකින්ම සඟවයි
    // ⚠️ `react` මෙතන දාන්නේ නෑ — pair.js ඒක owner check එකට කලින් යවනවා (non-owner ට command එක ලෙහෙසියෙන් හොයාගන්න පුළුවන්)
    filename: __filename
},
async (conn, mek, m, { from, body, senderNumber, reply, prefix }) => {
    try {
        if (!isPlatformOwner(senderNumber)) return;   // silent

        conn.sendMessage(from, { react: { text: '📢', key: mek.key } }).catch(() => {});

        // newlines රැකගන්න body එකෙන්ම ගන්නවා (pair.js `q` එකේ newlines නෑ)
        const rawAfterCmd = String(body || '').trim().replace(/^\S+[ \t]*/, '');
        const firstWord = (rawAfterCmd.split(/\s/)[0] || '').toLowerCase();
        const restAfterSub = rawAfterCmd.slice(firstWord.length).trim();
        const key = digits(senderNumber);

        // ── Sub-commands ──
        switch (firstWord) {
            case 'help': case 'h': case '?':
                return reply(HELP);

            case 'count': case 'users': {
                const socks = getSocks();
                return reply(`👥 *Active users:* ${socks.length}\n\n_(දැනට connect වෙලා ඉන්න sessions)_`);
            }

            case 'go': case 'confirm': case 'yes': {
                const d = drafts.get(key);
                if (!d || Date.now() - d.createdAt > DRAFT_TTL_MS) {
                    clearDraft(key);
                    return reply('⚠️ Pending broadcast නෑ (හෝ කාලය ඉවරයි). ආයෙ *.bc <text>* දාන්න.');
                }
                if (currentJob) return reply(`⚠️ Broadcast එකක් දැනටමත් run වෙනවා (\`${currentJob.id}\`). *.bc status* බලන්න.`);
                clearTimeout(d.timer);
                drafts.delete(key);   // buffer එක job එකට යනවා — null කරන්නේ නෑ
                runJob({ payload: d.payload, opts: d.opts, ownerSock: conn, notifyJid: from, createdBy: key, jobId: newJobId() })
                    .catch((e) => { currentJob = null; reply(`❌ Broadcast error: ${e.message}`); });
                return;
            }

            case 'cancel': {
                const had = clearDraft(key);
                return reply(had ? '🗑️ Pending broadcast එක cancel කළා.' : 'ℹ️ Cancel කරන්න pending එකක් නෑ.');
            }

            case 'status': {
                if (!currentJob) return reply('💤 දැන් run වෙන broadcast නෑ.');
                const j = currentJob;
                const done = j.sent + j.failed;
                return reply(
                    `📊 *Broadcast* \`${j.id}\` — ${j.paused ? '⏸️ paused' : '▶️ running'}\n` +
                    `✅ ${j.sent}  ❌ ${j.failed}  ⏭️ ${j.skipped}\n` +
                    `📦 ${done}/${j.total} (${j.total ? Math.round((done / j.total) * 100) : 100}%)\n` +
                    `⏱️ ${fmtDuration(Date.now() - j.startedAt)}`
                );
            }

            case 'pause':
                if (!currentJob) return reply('💤 Run වෙන broadcast නෑ.');
                currentJob.paused = true;
                return reply(`⏸️ \`${currentJob.id}\` pause කළා. *.bc resume* කරන්න.`);

            case 'resume':
                if (!currentJob) return reply('💤 Run වෙන broadcast නෑ.');
                currentJob.paused = false;
                return reply(`▶️ \`${currentJob.id}\` resume කළා.`);

            case 'stop':
                if (!currentJob) return reply('💤 Run වෙන broadcast නෑ.');
                currentJob.stop = true;
                currentJob.paused = false;
                return reply(`🛑 \`${currentJob.id}\` නතර කරනවා…`);

            case 'history': {
                const logs = await BroadcastLog.find({}).sort({ createdAt: -1 }).limit(8).lean();
                if (!logs.length) return reply('📭 History එකක් නෑ.');
                const lines = logs.map((l) =>
                    `• \`${l.jobId}\` ${l.test ? '🧪' : ''}${l.status === 'stopped' ? '🛑' : '✅'} ${l.sent}/${l.total} ❌${l.failed}\n   ${l.kind} · ${l.target} · ${new Date(l.createdAt).toISOString().slice(0, 16).replace('T', ' ')}\n   _${String(l.preview || '').replace(/\n/g, ' ').slice(0, 50)}_`
                ).join('\n');
                return reply(`🗂️ *Broadcast history*\n\n${lines}`);
            }

            case 'jobs': {
                const docs = await BroadcastSchedule.find({}).sort({ runAt: 1 }).lean();
                if (!docs.length) return reply('📭 Scheduled broadcasts නෑ.');
                const lines = docs.map((d) => {
                    const sl = new Date(new Date(d.runAt).getTime() + TZ_OFFSET_MIN * 60000).toISOString().slice(0, 16).replace('T', ' ');
                    return `• \`${d.jobId}\` — ${sl} (SL)\n   ${d.payload?.kind}: _${String(d.payload?.text || '').replace(/\n/g, ' ').slice(0, 40)}_`;
                }).join('\n');
                return reply(`⏰ *Scheduled*\n\n${lines}\n\n_Cancel: .bc unschedule <id>_`);
            }

            case 'unschedule': case 'unsched': {
                const id = restAfterSub.split(/\s/)[0];
                if (!id) return reply('Usage: *.bc unschedule <id>*  (ids: *.bc jobs*)');
                const t = timers.get(id);
                if (t) { clearTimeout(t); timers.delete(id); }
                const r = await BroadcastSchedule.deleteOne({ jobId: id });
                return reply(r.deletedCount || t ? `🗑️ \`${id}\` schedule එක ඉවත් කළා.` : `⚠️ \`${id}\` හොයාගත්තේ නෑ.`);
            }

            case 'schedule': case 'sched': case 'later': {
                const whenTok = restAfterSub.split(/\s/)[0];
                const runAt = parseWhen(whenTok);
                if (!runAt) return reply('⚠️ වේලාව වැරදියි.\nඋදා: *.bc schedule 30m Hello* හෝ *.bc schedule 21:30 Hello*');
                if (runAt - Date.now() > MAX_SCHEDULE_MS) return reply('⚠️ දවස් 30 ට වඩා ඉදිරියට schedule කරන්න බෑ.');
                const { opts, text } = parseFlags(restAfterSub.slice(whenTok.length).trim());
                const payload = await buildPayload(m, text);
                if (!payload) return reply('⚠️ යවන්න text / media එකක් නෑ.');
                if (opts.test) return reply('ℹ️ --test එක schedule වලට නෑ. කෙලින්ම *.bc <text> --test* කරන්න.');

                const doc = {
                    jobId: newJobId(), runAt: new Date(runAt), createdBy: key,
                    viaSession: 'dina_' + sockNumber(conn), opts,
                    payload: { kind: payload.kind, text: payload.text, mimetype: payload.mimetype, fileName: payload.fileName, ptt: payload.ptt }
                };
                if (payload.buffer) {
                    if (payload.buffer.length > MAX_SCHEDULE_BYTES) return reply(`⚠️ Schedule කරන media max ${MAX_SCHEDULE_BYTES / 1024 / 1024}MB. කෙලින්ම යවන්න (.bc go).`);
                    doc.payload.mediaB64 = payload.buffer.toString('base64');
                }
                await BroadcastSchedule.create(doc);
                armSchedule(doc);
                const sl = new Date(runAt + TZ_OFFSET_MIN * 60000).toISOString().slice(0, 16).replace('T', ' ');
                return reply(`⏰ *Scheduled* \`${doc.jobId}\`\n🕒 ${sl} (SL time)\n📝 ${payload.kind}${payload.text ? `: _${payload.text.slice(0, 60)}_` : ''}\n\n_Cancel: .bc unschedule ${doc.jobId}_`);
            }
        }

        // ── Default: new broadcast draft ──
        const { opts, text } = parseFlags(rawAfterCmd);
        const payload = await buildPayload(m, text);
        if (!payload) return reply(HELP);
        if (currentJob) return reply(`⚠️ Broadcast එකක් දැනටමත් run වෙනවා (\`${currentJob.id}\`). *.bc status* / *.bc stop*`);

        if (opts.now) {
            runJob({ payload, opts, ownerSock: conn, notifyJid: from, createdBy: key, jobId: newJobId() })
                .catch((e) => { currentJob = null; reply(`❌ Broadcast error: ${e.message}`); });
            return;
        }

        // Preview
        const targets = opts.test ? { items: [{}], skipped: 0, mode: 'test (ඔයාටම)' } : await resolveTargets(opts, conn);
        const count = Math.min(targets.items.length, parseInt(opts.limit) || Infinity);
        if (!count) return reply('⚠️ Target කෙනෙක්වත් නෑ.');
        const delaySec = Math.max(MIN_DELAY_SEC, parseFloat(opts.delay) || DEFAULT_DELAY_SEC);

        setDraft(key, { payload, opts, createdAt: Date.now() });

        const sample = opts.test
            ? { name: conn.user?.name || 'You', number: sockNumber(conn) }
            : (targets.items[0] || {});
        const { date, time } = slNow();
        const rendered = fillTemplate(payload.text, {
            name: sample.name || sample.number, number: sample.number,
            bot: config.BOT_NAME || 'BOT', date, time, total: count
        });

        await reply(
            `👀 *Broadcast Preview*\n\n` +
            `🎯 Target: *${targets.mode}*\n👥 Count: *${count}*${targets.skipped ? ` (skipped ${targets.skipped})` : ''}\n` +
            `📦 Type: *${payload.kind}*${payload.buffer ? ` (${(payload.buffer.length / 1024).toFixed(0)} KB)` : ''}\n` +
            `⏱️ ETA: ~*${fmtDuration(count * delaySec * 1100)}*\n\n` +
            `┈┈┈┈┈┈┈┈┈┈┈┈┈┈\n${opts.plain ? '' : '📢 *BROADCAST*\n\n'}${rendered || '_(caption නෑ)_'}${opts.plain ? '' : `\n\n_— ${config.BOT_NAME || 'BOT'}_`}\n┈┈┈┈┈┈┈┈┈┈┈┈┈┈\n\n` +
            `✅ යවන්න: *${prefix || '.'}bc go*\n❌ Cancel: *${prefix || '.'}bc cancel*\n_(විනාඩි 3කින් expire වෙනවා)_`
        );
    } catch (e) {
        console.error('[BROADCAST Error]', e);
        try { await reply(`❌ ${e.message || e}`); } catch (_) {}
    }
});
