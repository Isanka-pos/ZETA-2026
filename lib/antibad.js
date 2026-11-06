'use strict';
/**
 * 🛡️ ZETA ANTI BAD WORDS — engine
 *
 *  • Detects bad words in English, Singlish (romanised Sinhala), Sinhala script, Tamil / Tanglish, Hinglish
 *  • Beats common tricks:  f.u.c.k  f u c k  fuuuck  fvck  f*ck  $hit  sh1t  ｆｕｃｋ  ꜰᴜᴄᴋ  fúck  zero-width chars …
 *  • Token based (no "Scunthorpe problem"): class / assist / pass / cocktail are NOT flagged
 *  • Per-group settings (on/off, mode, warn limit, extra words, allowed words) stored in MongoDB
 *  • Warning counters survive restarts (MongoDB, 7 day expiry) and are race-safe
 *  • Edited messages are checked too
 *
 * Public:  service.handle(...)  (used by pair.js)   service.* helpers (used by plugins/ANTIBAD.js)
 */

const MAX_TEXT = 4000;
const MAX_TOKENS = 700;
const WARN_TTL_MS = 7 * 24 * 3600 * 1000;
const GROUP_CACHE_MS = 60 * 1000;

// ───────────────────────────── 1. NORMALISATION ─────────────────────────────
const ZERO_WIDTH = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;
const COMBINING = /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g;

const HOMO = {
    'а': 'a', 'в': 'b', 'е': 'e', 'ё': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x',
    'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'һ': 'h', 'ү': 'y', 'ӏ': 'l', 'ԛ': 'q',
    'α': 'a', 'β': 'b', 'ε': 'e', 'ι': 'i', 'κ': 'k', 'ο': 'o', 'ρ': 'p', 'τ': 't', 'υ': 'u', 'χ': 'x', 'ν': 'v', 'ϲ': 'c',
    'ɡ': 'g', 'ɑ': 'a', 'ɩ': 'i',
    // small-caps "fonts" (ꜰᴜᴄᴋ)
    'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k', 'ʟ': 'l',
    'ᴍ': 'm', 'ɴ': 'n', 'ᴏ': 'o', 'ᴘ': 'p', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z',
    'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ł': 'l', 'ı': 'i', 'ħ': 'h', 'ŧ': 't'
};

function prep(input) {
    let s = String(input == null ? '' : input);
    if (s.length > MAX_TEXT) s = s.slice(0, MAX_TEXT);
    s = s.normalize('NFKC').toLowerCase();
    // enclosed letters that NFKC leaves alone: regional indicators, negative circled / squared A-Z
    s = s.replace(/[\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}\u{1F1E6}-\u{1F1FF}]/gu, (c) => {
        const cp = c.codePointAt(0);
        const base = cp >= 0x1F1E6 ? 0x1F1E6 : (cp >= 0x1F170 ? 0x1F170 : 0x1F150);
        return String.fromCharCode(97 + cp - base);
    });
    s = s.replace(ZERO_WIDTH, '');
    s = s.replace(/[\u00c0-\u024f\u1e00-\u1eff]+/g, (seg) => seg.normalize('NFD'));   // é -> e + ◌́
    s = s.replace(COMBINING, '');
    s = s.replace(/[^\u0000-\u007f]/g, (ch) => (HOMO[ch] !== undefined ? HOMO[ch] : ch));
    return s;
}

const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '|': 'i', '€': 'e', '£': 'l', '¢': 'c', '+': 't', '(': 'c', '¥': 'y' };
const LEET_REGEX = /[0134578@$!|€£¢+(¥]/g;

function leetVariants(core) {
    if (!/[a-z]/.test(core)) return [core];
    const a = core.replace(LEET_REGEX, (c) => LEET[c]);
    if (!core.includes('1')) return [a];
    const b = core.replace(/1/g, 'l').replace(LEET_REGEX, (c) => LEET[c]);
    return a === b ? [a] : [a, b];
}

// "loose" form – folds Singlish / phonetic spelling variants (hutta/huththa/hutha → huta, wesi → vesi, phuck → fuk)
function loose(t) {
    if (!/[a-z]/.test(t)) return t;
    return t
        .replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/[cq]/g, 'k').replace(/x/g, 'ks')
        .replace(/w/g, 'v').replace(/z/g, 's')
        .replace(/th/g, 't').replace(/dh/g, 'd').replace(/kh/g, 'k').replace(/gh/g, 'g').replace(/bh/g, 'b')
        .replace(/(.)\1+/gu, '$1');
}

const hasLatin = (t) => /[a-z]/.test(t);
const hasScript = (t) => /[^\u0000-\u007f]/.test(t);          // Sinhala / Tamil / anything non-ASCII
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ───────────────────────────── 2. BUILT-IN WORD LISTS ─────────────────────────────
// STRICT = exact spelling (after leet / repeat-letter folding).   LOOSE = phonetic folding (Singlish).
// any   = substring of a token       start = token begins with       exact = whole token (+ common suffixes)
const BUILTIN = {
    strictAny: [
        'fuck', 'fvck', 'motherfuck', 'bitch', 'bastard', 'asshole', 'arsehole', 'dickhead', 'bullshit', 'horseshit', 'shithead',
        'shitface', 'shithole', 'dipshit', 'cocksuck', 'blowjob', 'handjob', 'wanker', 'whore', 'jackass', 'dumbass', 'nigger',
        'faggot', 'motherfucker', 'madarchod', 'bhenchod', 'behenchod', 'chutiya', 'bhosdike', 'bhosdi'
    ],
    strictExact: [
        'shit', 'shite', 'shitty', 'shitting', 'shits', 'fck', 'fcking', 'fcker', 'dick', 'dicks', 'cock', 'cocks', 'cunt', 'cunts',
        'pussy', 'pussies', 'twat', 'slut', 'sluts', 'ass', 'asses', 'arse', 'tits', 'prick', 'douche', 'douchebag', 'cum', 'mofo',
        'nigga', 'niggas', 'fag', 'fags', 'retard', 'retarded', 'stfu',
        'gandu', 'randi', 'balli', 'ballie', 'balliya', 'balliye', 'balliyo', 'ballige',
        'otha', 'ootha', 'oththa', 'ottha', 'thevidiya', 'thevdiya', 'thevudiya', 'punda', 'pundai', 'pundamavane', 'pundamavan',
        'koothi', 'soothu', 'mayiru', 'mairu', 'thayoli', 'thayolli'
    ],
    // Singlish / phonetic (written naturally, folded by loose())
    looseAny: ['fuk'],
    looseStart: ['hutta', 'hutto', 'hutti', 'hukan', 'hukap', 'hukal', 'ukan', 'ukap', 'pakay', 'pakya', 'ponay', 'ponya'],
    looseExact: ['paka', 'wesi', 'puka'],
    // Sinhala / Tamil script
    scriptStart: ['හුත්ත', 'හුක', 'පකය', 'පොන්න', 'වේසි', 'වෙසි', 'බැල්ලි', 'පුක්ක', 'புண்ட', 'தேவடிய', 'தேவிடிய'],
    scriptExact: ['පුක', 'පුකේ', 'පුකට', 'පුකෙන්', 'පුකක්', 'ஒத்தா', 'ஓத்தா', 'கூதி', 'சூத்து', 'புண்டை'],
    scriptAny: [],
    // never flag these whole tokens
    allow: ['fuchsia', 'fuchsias', 'fukushima', 'fukuoka', 'fukui', 'fukuda', 'fukuyama', 'niggard', 'niggardly', 'hutu', 'hutong', 'bali', 'scunthorpe', 'cocktail', 'cockpit', 'peacock', 'hancock', 'shiitake', 'classic', 'assist', 'assume']
};

const SUF_STRICT = ['ing', 'ers', 'er', 'es', 'ed', 'in', 's', 'y'];
const SUF_LOOSE = ['ya', 'yo', 'yek', 'yak', 'ge', 'gen', 'ta', 'ata', 'ek', 'eka', 'ekak', 'la', 'lo', 'lage'];

// ───────────────────────────── 3. MATCHER ─────────────────────────────
function exactHit(set, t, suffixes) {
    if (set.has(t)) return t;
    for (const s of suffixes) {
        if (t.length > s.length + 1 && t.endsWith(s)) {
            const b = t.slice(0, -s.length);
            if (set.has(b)) return b;
        }
    }
    return null;
}

function newRules() {
    return {
        sAny: [], sExact: new Set(), lAny: [], lStart: [], lExact: new Set(),
        cStart: [], cExact: new Set(), cAny: [], phrases: [],
        allowS: new Set(), allowL: new Set(), wild: new Set()
    };
}

function addWord(R, rawWord, kind) {
    // kind: 'strictAny' | 'strictExact' | 'looseAny' | 'looseStart' | 'looseExact' | 'scriptStart' | 'scriptExact' | 'scriptAny'
    const w = prep(rawWord).trim();
    if (!w) return;
    if (kind === 'strictAny') R.sAny.push(w);
    else if (kind === 'strictExact') R.sExact.add(w);
    else if (kind === 'looseAny') R.lAny.push(loose(w));
    else if (kind === 'looseStart') R.lStart.push(loose(w));
    else if (kind === 'looseExact') R.lExact.add(loose(w));
    else if (kind === 'scriptStart') R.cStart.push(w);
    else if (kind === 'scriptExact') R.cExact.add(w);
    else if (kind === 'scriptAny') R.cAny.push(w);
}

function addCustom(R, entry) {
    let e = String(entry || '').trim();
    if (!e) return;
    let force = null;
    if (e[0] === '=') { force = 'exact'; e = e.slice(1).trim(); }
    else if (e[0] === '*') { force = 'any'; e = e.slice(1).trim(); }
    const w = prep(e).replace(/\s+/g, ' ').trim();
    if (!w || w.length > 40) return;
    if (/\s/.test(w)) {                              // phrase
        R.phrases.push(w.replace(/[^\p{L}\p{M}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim());
        return;
    }
    if (hasScript(w)) {
        addWord(R, w, force === 'any' ? 'scriptAny' : (force === 'exact' || [...w].length < 3 ? 'scriptExact' : 'scriptStart'));
        return;
    }
    const lw = leetVariants(w)[0];
    if (force === 'any') addWord(R, lw, 'strictAny');
    else if (force === 'exact' || lw.length <= 3) { addWord(R, lw, 'strictExact'); addWord(R, lw, 'looseExact'); }
    else addWord(R, lw, 'looseStart');
}

const compiledCache = new Map();
function compile(custom, allow) {
    const key = (custom || []).join('\u0001') + '\u0002' + (allow || []).join('\u0001');
    if (compiledCache.has(key)) return compiledCache.get(key);
    const R = newRules();
    for (const k of ['strictAny', 'strictExact', 'looseAny', 'looseStart', 'looseExact', 'scriptStart', 'scriptExact', 'scriptAny']) {
        for (const w of BUILTIN[k]) addWord(R, w, k);
    }
    for (const c of custom || []) addCustom(R, c);
    for (const a of [...BUILTIN.allow, ...(allow || [])]) {
        const w = prep(a).trim();
        if (w) { R.allowS.add(w); R.allowL.add(loose(w)); }
    }
    // words used for  f*ck  style wildcard matching (Latin only, with a few inflections)
    for (const w of [...R.sAny, ...R.sExact]) {
        if (!/^[a-z]{3,14}$/.test(w)) continue;
        R.wild.add(w);
        for (const s of ['ing', 'er', 'ers', 's', 'ed', 'y', 'in']) R.wild.add(w + s);
    }
    if (compiledCache.size > 100) compiledCache.clear();
    compiledCache.set(key, R);
    return R;
}

function testToken(R, t) {
    if (!t) return null;
    const l = loose(t);
    if (R.allowS.has(t) || R.allowL.has(l)) return null;
    // wildcard censors:  f*ck  sh*t  b**ch
    if (t.includes('*')) {
        const letters = t.replace(/\*/g, '');
        if (letters.length >= 2 && t.length <= 20 && /^[a-z*]+$/.test(t)) {
            const re = new RegExp('^' + t.replace(/\*/g, '[a-z]') + '$');
            for (const w of R.wild) if (re.test(w)) return w;
        }
        return null;
    }
    if (hasLatin(t) || /^[0-9a-z]+$/.test(t)) {
        const e = exactHit(R.sExact, t, SUF_STRICT);
        if (e) return e;
        for (const a of R.sAny) if (t.includes(a)) return a;
        const le = exactHit(R.lExact, l, SUF_LOOSE);
        if (le) return le;
        for (const a of R.lAny) if (l.includes(a)) return a;
        for (const s of R.lStart) if (l.startsWith(s)) return s;
    }
    if (hasScript(t)) {
        if (R.cExact.has(t)) return t;
        for (const s of R.cStart) if (t.startsWith(s)) return s;
        for (const a of R.cAny) if (t.includes(a)) return a;
    }
    return null;
}

function testJoin(R, t) {                       // joined fragments ("fu ck") – only the safest rules
    if (!t) return null;
    const l = loose(t);
    if (R.allowS.has(t) || R.allowL.has(l)) return null;
    for (const a of R.sAny) if (t.includes(a)) return a;
    for (const a of R.lAny) if (l.includes(a)) return a;
    return null;
}

// ───────────────────────────── 4. TOKENISER ─────────────────────────────
const EDGE_RE = /^[^\p{L}\p{M}\p{N}$@]+|[^\p{L}\p{M}\p{N}$@]+$/gu;
const INNER_RE = /[^\p{L}\p{M}\p{N}*]/gu;
const SPLIT_RE = /[^\p{L}\p{M}\p{N}*]+/u;

function repeatVariants(t, out) {
    out.add(t);
    if (/(.)\1\1/u.test(t)) {
        out.add(t.replace(/(.)\1{2,}/gu, '$1$1'));
        out.add(t.replace(/(.)\1{2,}/gu, '$1'));
    }
}

function expandToken(tok) {
    if (!tok || tok.length > 80) return null;
    if (/^@\d{4,}$/.test(tok) || tok.includes('://') || tok.startsWith('www.')) return null;
    const core = tok.replace(EDGE_RE, '');
    if (!core) return null;
    const cands = new Set();
    let base = '';
    leetVariants(core).forEach((v, i) => {
        const t1 = v.replace(INNER_RE, '');
        if (!t1) return;
        if (i === 0) base = t1;
        repeatVariants(t1, cands);
        if (t1.includes('*')) repeatVariants(t1.replace(/\*/g, ''), cands);
        for (const p of v.split(SPLIT_RE)) if (p) repeatVariants(p, cands);
    });
    if (!cands.size) return null;
    return { base, cands };
}

/** Returns { word, token } for the first bad word found, otherwise null. */
function detect(text, opts) {
    opts = opts || {};
    const R = compile(opts.custom, opts.allow);
    const s = prep(text);
    if (!s.trim()) return null;

    const toks = [];
    for (const raw of s.split(/\s+/u)) {
        if (toks.length >= MAX_TOKENS) break;
        const e = expandToken(raw);
        if (e) toks.push(e);
    }

    // 1) every token / sub-token
    for (const { cands } of toks) {
        for (const t of cands) {
            const w = testToken(R, t);
            if (w) return { word: w, token: t };
        }
    }

    // 2) runs of single letters:  f u c k   h u t t a   (every sub-run of length 3..14)
    let run = [];
    const flush = () => {
        const n = Math.min(run.length, 30);
        for (let i = 0; i < n; i++) {
            let acc = '';
            for (let j = i; j < n && j - i < 14; j++) {
                acc += run[j];
                if (j - i + 1 >= 3) {
                    const set = new Set(); repeatVariants(acc, set);
                    for (const t of set) { const w = testToken(R, t); if (w) return { word: w, token: t }; }
                }
            }
        }
        return null;
    };
    for (const { base } of toks) {
        if (/^\p{L}\p{M}*$/u.test(base)) { run.push(base); continue; }
        const hit = run.length >= 3 ? flush() : null;
        if (hit) return hit;
        run = [];
    }
    if (run.length >= 3) { const hit = flush(); if (hit) return hit; }

    // 3) split words:  fu ck   (one fragment ≤ 2 chars) – safest rules only
    for (let i = 0; i + 1 < toks.length; i++) {
        const a = toks[i].base, b = toks[i + 1].base;
        if (!a || !b || a.length + b.length > 14 || Math.min(a.length, b.length) > 2) continue;
        const w = testJoin(R, a + b);
        if (w) return { word: w, token: a + b };
    }

    // 4) custom phrases
    if (R.phrases.length) {
        const flat = ' ' + s.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim() + ' ';
        for (const p of R.phrases) if (p && flat.includes(' ' + p + ' ')) return { word: p, token: p };
    }
    return null;
}

// ───────────────────────────── 5. MESSAGE TEXT EXTRACTION ─────────────────────────────
function unwrap(msg) {
    let m = msg;
    for (let i = 0; i < 5 && m; i++) {
        const inner = m.ephemeralMessage || m.viewOnceMessage || m.viewOnceMessageV2 || m.viewOnceMessageV2Extension ||
            m.documentWithCaptionMessage || m.editedMessage || m.groupMentionedMessage || null;
        if (inner && inner.message) m = inner.message; else break;
    }
    return m || {};
}

function extractText(message) {
    const m = unwrap(message);
    const out = [];
    const push = (x) => { if (typeof x === 'string' && x) out.push(x); };
    push(m.conversation);
    push(m.extendedTextMessage && m.extendedTextMessage.text);
    for (const k of ['imageMessage', 'videoMessage', 'documentMessage', 'audioMessage']) if (m[k]) push(m[k].caption);
    if (m.documentMessage) push(m.documentMessage.fileName);
    for (const k of ['pollCreationMessage', 'pollCreationMessageV2', 'pollCreationMessageV3']) {
        const p = m[k];
        if (p) { push(p.name); (p.options || []).forEach((o) => push(o && o.optionName)); }
    }
    if (m.eventMessage) { push(m.eventMessage.name); push(m.eventMessage.description); }
    if (m.contactMessage) push(m.contactMessage.displayName);
    if (m.locationMessage) { push(m.locationMessage.name); push(m.locationMessage.address); }
    if (m.buttonsMessage) { push(m.buttonsMessage.contentText); }
    if (m.listMessage) { push(m.listMessage.title); push(m.listMessage.description); }
    return out.join('\n');
}

// ───────────────────────────── 6. ADMIN / ID HELPERS ─────────────────────────────
const idNum = (j) => String(j || '').split('@')[0].split(':')[0];

function adminSet(participants) {
    const set = new Set();
    for (const p of participants || []) {
        if (p && p.admin) [p.id, p.jid, p.lid, p.phoneNumber, p.phone_number].forEach((x) => { if (x) set.add(idNum(x)); });
    }
    return set;
}
function botSet(sock) {
    const set = new Set();
    [sock && sock.user && sock.user.id, sock && sock.user && sock.user.lid, sock && sock.user && sock.user.jid].forEach((x) => { if (x) set.add(idNum(x)); });
    return set;
}
function senderIds(mek, sender) {
    const k = (mek && mek.key) || {};
    return [k.participant, k.participantPn, k.participant_pn, k.participantAlt, sender].filter(Boolean).map(idNum);
}
function isSenderAdmin(mek, sender, participants) {
    const admins = adminSet(participants);
    return senderIds(mek, sender).some((n) => admins.has(n));
}
function isBotAdmin(sock, participants) {
    const admins = adminSet(participants);
    return [...botSet(sock)].some((n) => admins.has(n));
}

// ───────────────────────────── 7. STORAGE (memory + optional MongoDB) ─────────────────────────────
function makeMongoAdapter(mongoose) {
    if (!mongoose || !mongoose.Schema) return null;
    const GroupSchema = new mongoose.Schema({
        botId: { type: String, required: true }, groupId: { type: String, required: true },
        enabled: { type: Boolean, default: null }, mode: { type: String, default: null }, limit: { type: Number, default: null },
        words: { type: [String], default: [] }, allow: { type: [String], default: [] }
    }, { minimize: false });
    GroupSchema.index({ botId: 1, groupId: 1 }, { unique: true });
    const WarnSchema = new mongoose.Schema({
        key: { type: String, required: true, unique: true }, botId: String, groupId: String, userId: String,
        n: { type: Number, default: 0 }, ts: { type: Number, default: 0 },
        expireAt: { type: Date, index: { expireAfterSeconds: 0 } }
    });
    const Group = mongoose.models.AntiBadGroup || mongoose.model('AntiBadGroup', GroupSchema);
    const Warn = mongoose.models.AntiBadWarn || mongoose.model('AntiBadWarn', WarnSchema);
    const ready = () => !mongoose.connection || mongoose.connection.readyState === 1;
    const safe = async (fn) => { try { return ready() ? await fn() : null; } catch (e) { return null; } };
    return {
        loadGroup: (botId, groupId) => safe(() => Group.findOne({ botId, groupId }).lean().maxTimeMS(3000)),
        saveGroup: (d) => safe(() => Group.updateOne({ botId: d.botId, groupId: d.groupId }, { $set: d }, { upsert: true })),
        loadWarn: (key) => safe(() => Warn.findOne({ key }).lean().maxTimeMS(3000)),
        saveWarn: (r) => safe(() => Warn.updateOne({ key: r.key }, { $set: { ...r, expireAt: new Date(r.ts + WARN_TTL_MS) } }, { upsert: true })),
        delWarn: (key) => safe(() => Warn.deleteOne({ key })),
        delGroupWarns: (botId, groupId) => safe(() => Warn.deleteMany({ botId, groupId })),
        listWarns: (botId, groupId) => safe(() => Warn.find({ botId, groupId, n: { $gt: 0 } }).lean().limit(100).maxTimeMS(3000))
    };
}

// ───────────────────────────── 8. SERVICE ─────────────────────────────
const MODES = ['warn', 'delete', 'kick'];
const clampLimit = (n, d) => { n = parseInt(n, 10); return Number.isInteger(n) ? Math.min(10, Math.max(1, n)) : d; };
const splitWords = (raw) => [...new Set(String(raw || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];

function createService(opts) {
    opts = opts || {};
    const adapter = opts.adapter !== undefined ? opts.adapter : makeMongoAdapter(opts.mongoose);
    const log = opts.log || ((...a) => console.log('[antibad]', ...a));

    const groupCache = new Map();     // `${bot}:${gid}` -> { ts, doc }
    const mem = new Map();            // memory fallback for groups
    const warns = new Map();          // key -> { n, ts }
    const locks = new Map();          // key -> Promise
    const lastNotice = new Map();     // key -> ts
    const botNoticeAt = new Map();    // group -> ts

    const gKey = (b, g) => `${b}:${g}`;
    const blank = (botId, groupId) => ({ botId, groupId, enabled: null, mode: null, limit: null, words: [], allow: [] });

    async function getGroup(botId, groupId) {
        const k = gKey(botId, groupId);
        const c = groupCache.get(k);
        if (c && Date.now() - c.ts < GROUP_CACHE_MS) return c.doc;
        let doc = mem.get(k) || null;
        if (!doc && adapter) { const d = await adapter.loadGroup(botId, groupId); if (d) doc = { ...blank(botId, groupId), ...d }; }
        doc = doc || blank(botId, groupId);
        groupCache.set(k, { ts: Date.now(), doc });
        if (groupCache.size > 2000) groupCache.delete(groupCache.keys().next().value);
        return doc;
    }
    async function updateGroup(botId, groupId, patch) {
        const doc = { ...(await getGroup(botId, groupId)), ...patch, botId, groupId };
        const k = gKey(botId, groupId);
        mem.set(k, doc);
        groupCache.set(k, { ts: Date.now(), doc });
        if (adapter) { const { _id, __v, ...clean } = doc; await adapter.saveGroup(clean); }
        return doc;
    }

    function effective(doc, settings) {
        settings = settings || {};
        const enabled = doc.enabled === null || doc.enabled === undefined ? !!settings.ANTIBADWORD : !!doc.enabled;
        const mode = MODES.includes(doc.mode) ? doc.mode : 'warn';
        const limit = clampLimit(doc.limit, clampLimit(settings.BADWORD_WARN_LIMIT, 3));
        const custom = [...splitWords(settings.BADWORD_LIST), ...(doc.words || [])];
        return { enabled, mode, limit, custom, allow: doc.allow || [] };
    }

    // ── warnings ──
    const withLock = (key, fn) => {
        const prev = locks.get(key) || Promise.resolve();
        const next = prev.catch(() => {}).then(fn);
        locks.set(key, next);
        next.finally(() => { if (locks.get(key) === next) locks.delete(key); }).catch(() => {});
        return next;
    };
    async function readWarn(key) {
        let r = warns.get(key);
        if (!r && adapter) { const d = await adapter.loadWarn(key); if (d) r = { n: d.n, ts: d.ts }; }
        if (r && Date.now() - r.ts > WARN_TTL_MS) r = null;
        return r || { n: 0, ts: 0 };
    }
    function writeWarn(key, parts, rec) {
        warns.set(key, rec);
        if (warns.size > 5000) warns.delete(warns.keys().next().value);
        if (adapter) adapter.saveWarn({ key, ...parts, n: rec.n, ts: rec.ts });
    }
    const addStrike = (botId, groupId, userId) => withLock(`${botId}:${groupId}:${userId}`, async () => {
        const key = `${botId}:${groupId}:${userId}`;
        const r = await readWarn(key);
        const rec = { n: r.n + 1, ts: Date.now() };
        writeWarn(key, { botId, groupId, userId }, rec);
        return rec.n;
    });
    const clearStrikes = (botId, groupId, userId) => withLock(`${botId}:${groupId}:${userId}`, async () => {
        const key = `${botId}:${groupId}:${userId}`;
        warns.delete(key);
        if (adapter) await adapter.delWarn(key);
    });
    async function clearAll(botId, groupId) {
        for (const k of [...warns.keys()]) if (k.startsWith(`${botId}:${groupId}:`)) warns.delete(k);
        if (adapter) await adapter.delGroupWarns(botId, groupId);
    }
    async function listWarns(botId, groupId) {
        const out = new Map();
        for (const [k, v] of warns) {
            if (k.startsWith(`${botId}:${groupId}:`) && v.n > 0 && Date.now() - v.ts <= WARN_TTL_MS) out.set(k.split(':').pop(), v.n);
        }
        if (adapter) { const rows = await adapter.listWarns(botId, groupId); (rows || []).forEach((r) => { if (!out.has(r.userId)) out.set(r.userId, r.n); }); }
        return [...out.entries()].map(([userId, n]) => ({ userId, n })).sort((a, b) => b.n - a.n);
    }

    // ── enforcement ──
    async function tryDelete(sock, from, key) {
        for (let i = 0; i < 2; i++) {
            try { await sock.sendMessage(from, { delete: key }); return true; } catch (e) { await new Promise((r) => setTimeout(r, 400)); }
        }
        return false;
    }
    async function tryKick(sock, from, ids) {
        for (const id of ids) {
            try {
                await sock.groupParticipantsUpdate(from, [id], 'remove');
                return true;
            } catch (e) { /* try next id form */ }
        }
        return false;
    }
    const notice = (sock, from, text, mentions) => sock.sendMessage(from, { text, mentions }).catch(() => {});

    /**
     * Main entry used by pair.js.
     * ctx: { sock, mek, from, sender, botId, isOwner, settings, participants, refreshMeta?, text?, deleteKey?, ids? }
     * Returns true when the message was handled (removed).
     */
    async function handle(ctx) {
        const { sock, mek, from, sender, botId, isOwner, settings } = ctx;
        if (!from || !from.endsWith('@g.us') || isOwner) return false;
        const text = ctx.text !== undefined ? ctx.text : extractText(mek && mek.message);
        if (!text || !text.trim()) return false;

        const eff = effective(await getGroup(botId, from), settings);
        if (!eff.enabled) return false;

        const hit = detect(text, { custom: eff.custom, allow: eff.allow });
        if (!hit) return false;

        // Only now (rare) spend a fresh metadata fetch so a just-promoted admin is never punished.
        let participants = ctx.participants || [];
        if (ctx.refreshMeta) { try { const m = await ctx.refreshMeta(); if (m && m.participants) participants = m.participants; } catch (_) {} }
        if (isSenderAdmin(mek, sender, participants)) return false;

        if (!isBotAdmin(sock, participants)) {
            const last = botNoticeAt.get(from) || 0;
            if (Date.now() - last > 10 * 60 * 1000) {
                botNoticeAt.set(from, Date.now());
                notice(sock, from, '⚠️ Anti Bad Words is ON but I am not a group admin, so I cannot delete messages. Please make me an admin.', []);
            }
            return false;
        }

        const uid = idNum(sender);
        const tag = '@' + uid;
        const delKey = ctx.deleteKey || mek.key;
        await tryDelete(sock, from, delKey);
        log(`removed message in ${from} from ${uid} (rule: ${hit.word.length > 1 ? hit.word[0] + '…' : '?'}, mode ${eff.mode})`);

        const kickIds = [...new Set([sender, mek.key && mek.key.participantPn, mek.key && mek.key.participantAlt].filter(Boolean))];
        const nKey = `${botId}:${from}:${uid}`;
        const quiet = Date.now() - (lastNotice.get(nKey) || 0) < 6000;      // avoid flooding when someone spams
        const say = (t) => { if (!quiet) { lastNotice.set(nKey, Date.now()); if (lastNotice.size > 3000) lastNotice.delete(lastNotice.keys().next().value); return notice(sock, from, t, [sender]); } };

        if (eff.mode === 'delete') {
            await say(`🧹 ${tag} bad words are not allowed here — message removed.`);
            return true;
        }
        if (eff.mode === 'kick') {
            const ok = await tryKick(sock, from, kickIds);
            await notice(sock, from, ok ? `🚫 ${tag} was removed for using bad words.` : `🚫 ${tag} used bad words (I could not remove them).`, [sender]);
            return true;
        }
        const n = await addStrike(botId, from, uid);
        if (n >= eff.limit) {
            const ok = await tryKick(sock, from, kickIds);
            await clearStrikes(botId, from, uid);
            await notice(sock, from, ok
                ? `🚫 ${tag} was removed — ${eff.limit}/${eff.limit} bad-word warnings.`
                : `🚫 ${tag} reached ${eff.limit}/${eff.limit} warnings (I could not remove them).`, [sender]);
        } else {
            await say(`⚠️ ${tag} bad words use කරන්න එපා!\n🛡️ Warning *${n}/${eff.limit}* — message එක delete කළා.`);
        }
        return true;
    }

    return {
        handle, getGroup, updateGroup, effective, listWarns, clearStrikes, clearAll, addStrike,
        detect, extractText, isSenderAdmin, isBotAdmin, MODES, clampLimit, splitWords, idNum,
        _warns: warns
    };
}

let _mongoose = null;
try { _mongoose = require('mongoose'); } catch (_) { /* running without mongoose (tests) */ }

module.exports = {
    service: createService({ mongoose: _mongoose }),
    createService, detect, compile, prep, loose, extractText, isSenderAdmin, isBotAdmin, idNum, BUILTIN
};
