// ═══════════════════════════════════════════════════════════════════════════
//  ⚙️  ZETA SETTINGS PRO  —  plugins/SETTING.js
//  • .settings            → overview + categories (buttons / list)
//  • .settings general|protect|messages|mode|text|auto|channels|tools
//  • every toggle: .cmd on / off  OR just  .cmd (flips it)
//
//  ✨ NEW in this version (all work with the current pair.js schema):
//   ⚡ Quick Tools  : .preset  .enableall  .disableall  .setall  .resetsettings
//   📤 Backup       : .exportsettings  .importsettings (JSON text / reply to file)
//   👁️ Preview      : .preview welcome|goodbye|alive|status|csong
//   🎵 CSong text   : .setcsong  (CSONG_MSG)
//   🚫 Blacklist    : add via reply / @mention / many numbers, export
//   💬 Auto Reply   : list <page> • find • test • export • import
//   📢 Channels     : .chemoji (per-channel emojis) • .clearchannels  (main-admin only)
//   🛰️ Main admin   : .sessions  •  .rset <number> <key> <value>
//   ℹ️ Info / Help  : .setinfo  •  .settingshelp
// ═══════════════════════════════════════════════════════════════════════════
const mongoose = require('mongoose');
const config = require('../config');
const { cmd } = require('../command');

let downloadContentFromMessage = null;
try { ({ downloadContentFromMessage } = require('@whiskeysockets/baileys')); } catch (_) {}

// ───────────────────── SAFE sendInteractive ─────────────────────
// ../lib/buttons is resolved lazily; if it's missing / throws we fall back to
// a normal text message so a command never crashes.
function resolveInteractive() {
    let lib;
    try { lib = require('../lib/buttons'); } catch (e) {
        if (!resolveInteractive._warned) { console.error('[SETTINGS] ../lib/buttons load failed:', e && e.message); resolveInteractive._warned = true; }
        return null;
    }
    if (!lib) return null;
    if (typeof lib.sendInteractive === 'function') return lib.sendInteractive;
    if (lib.default && typeof lib.default.sendInteractive === 'function') return lib.default.sendInteractive;
    if (typeof lib === 'function') return lib;
    if (!resolveInteractive._warned) {
        console.error('[SETTINGS] ../lib/buttons has no sendInteractive export. Exports:', Object.keys(lib));
        resolveInteractive._warned = true;
    }
    return null;
}

function fallbackText(payload) {
    const lines = [];
    for (const b of payload.buttons || []) {
        if (!b) continue;
        if (b.type === 'list') {
            for (const sec of b.sections || []) {
                lines.push(`\n*${b.title || sec.title || 'Options'}*`);
                for (const r of sec.rows || []) lines.push(`▸ ${r.title}${r.description ? ' — ' + r.description : ''}\n    ➜ ${r.id}`);
            }
        } else if (b.type === 'reply') lines.push(`▸ ${b.text}  ➜  ${b.id}`);
    }
    let out = String(payload.text || '');
    if (lines.length) out += `\n\n📲 *Commands:*${lines.join('\n')}`;
    if (payload.footer) out += `\n\n${payload.footer}`;
    return out;
}

// payload button -> { name, buttonParamsJson }  (MENU.js eke button shape ekama)
function toNativeButton(b) {
    if (!b) return null;
    if (b.type === 'list') {
        const sections = (b.sections || []).map((sec) => ({
            title: String(sec.title || ''),
            rows: (sec.rows || []).map((r) => ({
                header: '',
                title: String(r.title || ''),
                description: String(r.description || ''),
                id: String(r.id || r.title || '')
            }))
        })).filter((sec) => sec.rows.length);
        if (!sections.length) return null;
        return { name: 'single_select', buttonParamsJson: JSON.stringify({ title: String(b.title || 'Select'), sections }) };
    }
    const label = b.text || b.display || '';
    if (b.url) return { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: label, url: b.url, merchant_url: b.url }) };
    return { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: label, id: b.id || label }) };
}

// ✅ .menu eke wagemai: sock.sendMessage + interactiveButtons (image + caption + footer).
//    lib/dnuzi-compat.js eka nativeFlow walata convert karanawa; <biz> node eka library ekama hadanawa.
//    (mentions interactive message ekata dala na — eka thamai "doesn't support it" wenna hethuwa wenna puluwan)
async function sendInteractive(sock, jid, payload, quoted) {
    const opts = quoted ? { quoted } : undefined;
    const built = (payload.buttons || []).map(toNativeButton).filter(Boolean);

    if (built.length) {
        const base = { footer: payload.footer || undefined, interactiveButtons: built };
        if (payload.image) {
            try { return await sock.sendMessage(jid, { ...base, image: { url: payload.image }, caption: payload.text || '' }, opts); }
            catch (e) { console.error('[SETTINGS] buttons+image failed, retry without image:', e && e.message); }
        }
        try { return await sock.sendMessage(jid, { ...base, text: payload.text || '' }, opts); }
        catch (e) { console.error('[SETTINGS] buttons failed, using text fallback:', e && e.message); }
    }

    const text = fallbackText(payload);
    const mentions = payload.mentions || [];
    if (payload.image) {
        try { return await sock.sendMessage(jid, { image: { url: payload.image }, caption: text, mentions }, opts); } catch (_) {}
    }
    return sock.sendMessage(jid, { text, mentions }, opts);
}

const has = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);

// 🗄️ Schema (pair.js registers the same model first; this is only a fallback)
const SettingsSchema = new mongoose.Schema({
    jid: { type: String, unique: true, required: true },
    PREFIX: { type: String, default: config.PREFIX || '.' },
    BOT_NAME: { type: String, default: config.BOT_NAME || 'ZETA-MD' },
    AUTO_REACT: { type: Boolean, default: config.AUTO_REACT || false },
    WORK_MODE: { type: String, default: 'public' },
    AUTO_READ_STATUS: { type: Boolean, default: config.AUTO_READ_STATUS || false },
    AUTO_LIKE_STATUS: { type: Boolean, default: config.AUTO_LIKE_STATUS !== false },
    AUTO_TYPING: { type: Boolean, default: config.AUTO_TYPING || false },
    ALIVE_LOGO: { type: String, default: 'https://files.catbox.moe/rtv1a4.jpg' },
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
    AUTO_REPLY_LIST: { type: Array, default: [] },
    AUTO_REPLY_VOICE: { type: Boolean, default: false },
    AUTOCHAT: { type: Boolean, default: false },
    AUTO_BLOCK: { type: Boolean, default: false },
    BLACKLIST: { type: [String], default: [] },
    ALWAYS_ONLINE: { type: Boolean, default: false },
    ALL_BUTTONS: { type: Boolean, default: true },
    BOT_SHUTDOWN: { type: Boolean, default: false },
    CSONG_MSG: { type: String, default: '' }
}, { id: false, autoIndex: true });
const UserSettings = mongoose.models.UserSettings || mongoose.model('UserSettings', SettingsSchema);

const NewsletterSchema = new mongoose.Schema({
    jid: { type: String, unique: true, required: true },
    emojis: { type: [String], default: ['❤️', '🔥', '😎'] },
    addedAt: { type: Date, default: Date.now },
    ownerNumber: { type: String, default: null },
    expiresAt: { type: Date, default: null }
});
const Newsletter = mongoose.models.Newsletter || mongoose.model('Newsletter', NewsletterSchema);

// ───────────────────────────── HELPERS ─────────────────────────────
const normalizeJid = (id) => {
    if (!id || typeof id !== 'string') return '';
    return id.split('@')[0].split(':')[0] + '@s.whatsapp.net';
};
const cleanNum = (id) => {
    if (!id || typeof id !== 'string') return '';
    return id.split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
};
const MAIN_ADMINS = () => [cleanNum(config.OWNER_NUMBER || ''), cleanNum(config.OWNER_LID || '')].filter(Boolean);
const senderIds = (m, mek, ctx) =>
    [ctx.sender, ctx.senderNumber, m && m.sender, mek && mek.key && mek.key.participant]
        .filter((x) => typeof x === 'string').map(cleanNum).filter(Boolean);

const isMainAdmin = (m, mek, ctx) => senderIds(m, mek, ctx).some((id) => MAIN_ADMINS().includes(id));

function isAuthorized(sock, mek, m, ctx) {
    if (ctx.isOwner) return true;
    const bot = cleanNum((sock.user && sock.user.id) || ctx.botNumber2 || '');
    return senderIds(m, mek, ctx).some((id) => MAIN_ADMINS().includes(id) || id === bot);
}

const SC = { a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ' };
const sc = (t) => String(t).toLowerCase().split('').map((c) => (has(SC, c) ? SC[c] : c)).join('');

const dot = (v) => (v ? '🟢' : '🔴');
const onoff = (v) => (v ? '🟢 ON' : '🔴 OFF');
const MODE_LABEL = { public: '🌍 Public', private: '🔒 Private', groups: '👥 Groups Only' };
const short = (t, n = 38) => {
    t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    return !t ? '—' : t.length > n ? t.slice(0, n - 1) + '…' : t;
};
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const triggerMatch = (t) => ({ trigger: { $regex: '^' + esc(t) + '$', $options: 'i' } });

const fmtUptime = (sec) => {
    sec = Math.floor(sec);
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), mi = Math.floor((sec % 3600) / 60), s = sec % 60;
    return `${d ? d + 'd ' : ''}${h}h ${mi}m ${s}s`;
};
const fmtMB = (b) => (b / 1024 / 1024).toFixed(1) + ' MB';

const botJidOf = (sock, ctx) => normalizeJid((sock.user && sock.user.id) || ctx.botNumber2 || ctx.from);

function invalidate(sock, ctx, jid) {
    try {
        const c = global.settingsCache;
        if (!c || typeof c.del !== 'function') return;
        [jid, sock.user && sock.user.id, ctx && ctx.botNumber2].filter(Boolean).forEach((k) => c.del(k));
    } catch (_) {}
}

// Atomic upsert-update (no findOne→create race, no save() VersionError)
async function updateSettings(sock, ctx, jid, ops) {
    let doc;
    for (let i = 0; i < 2; i++) {
        try {
            doc = await UserSettings.findOneAndUpdate({ jid }, ops, { upsert: true, new: true, setDefaultsOnInsert: true });
            break;
        } catch (e) {
            if (e && e.code === 11000 && i === 0) continue;
            throw e;
        }
    }
    invalidate(sock, ctx, jid);
    // apply AUTO_CALL_CUT / AUTO_CALL_BLOCK / STATUS_HIDE_VIEW immediately (call listener + read-receipt privacy)
    try { if (typeof global.syncAutoCalls === 'function') global.syncAutoCalls(sock, jid).catch(() => {}); } catch (_) {}
    return doc;
}
async function readSettings(jid) {
    let doc = await UserSettings.findOne({ jid });
    if (!doc) {
        try {
            doc = await UserSettings.findOneAndUpdate({ jid }, { $setOnInsert: { jid } }, { upsert: true, new: true, setDefaultsOnInsert: true });
        } catch (e) {
            if (e && e.code === 11000) doc = await UserSettings.findOne({ jid });
            else throw e;
        }
    }
    return doc;
}

const friendlyError = (e) => {
    const msg = String((e && e.message) || e || '');
    if (/buffering timed out|ECONN|ENOTFOUND|topology|MongoNetwork|MongoServerSelection/i.test(msg))
        return '⚠️ *Database connection problem.* Try again in a few seconds.';
    return `⚠️ *Something went wrong:* ${short(msg, 120)}`;
};

// owner-only command (auth + error shielding). { mainAdmin:true } → only OWNER_NUMBER / OWNER_LID
function ownerCmd(info, handler) {
    const { mainAdmin, ...meta } = info;
    cmd({ category: 'owner', filename: __filename, ...meta }, async (sock, mek, m, ctx) => {
        try {
            ctx = ctx || {};
            ctx.args = Array.isArray(ctx.args) ? ctx.args : [];
            ctx.prefix = ctx.prefix || config.PREFIX || '.';
            ctx.from = ctx.from || (mek && mek.key && mek.key.remoteJid);
            if (typeof ctx.reply !== 'function') ctx.reply = (text) => sock.sendMessage(ctx.from, { text: String(text) }, { quoted: mek });
            if (mainAdmin) {
                if (!isMainAdmin(m, mek, ctx)) return await ctx.reply('❌ *Only the main bot admin can use this command.*');
            } else if (!isAuthorized(sock, mek, m, ctx)) return await ctx.reply('❌ *You are not owner.*');
            await handler(sock, mek, m, ctx);
        } catch (e) {
            console.error(`[SETTING:${info.pattern}]`, e);
            try { await ctx.reply(friendlyError(e)); } catch (_) {}
        }
    });
}

// numbers from: @mentions + replied-to sender + typed digits
function pickTargets(mek, args) {
    const out = new Set();
    const ci = (mek && mek.message && mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo) || {};
    (ci.mentionedJid || []).forEach((j) => out.add(cleanNum(j)));
    if (ci.participant && ci.quotedMessage) out.add(cleanNum(ci.participant));
    (args || []).forEach((a) => {
        const d = String(a).replace(/[^0-9]/g, '');
        if (d.length >= 7 && d.length <= 15) out.add(d);
    });
    return [...out].filter((n) => n.length >= 7 && n.length <= 15);
}

// text (or .json document) from command args or the replied message
async function readTextInput(ctx, argText) {
    let text = String(argText || '').trim();
    if (text) return text;
    const qm = ctx.quoted && !Array.isArray(ctx.quoted) ? ctx.quoted : null;
    if (!qm) return '';
    if (qm.documentMessage && downloadContentFromMessage) {
        const stream = await downloadContentFromMessage(qm.documentMessage, 'document');
        let buf = Buffer.alloc(0);
        for await (const chunk of stream) {
            buf = Buffer.concat([buf, chunk]);
            if (buf.length > 200 * 1024) throw new Error('File is too large (max 200KB).');
        }
        return buf.toString('utf8').trim();
    }
    return String(qm.conversation || (qm.extendedTextMessage && qm.extendedTextMessage.text) || '').trim();
}

async function sendJsonDoc(sock, ctx, mek, obj, fileName, caption) {
    return sock.sendMessage(ctx.from, {
        document: Buffer.from(JSON.stringify(obj, null, 2), 'utf8'),
        mimetype: 'application/json', fileName, caption
    }, { quoted: mek });
}

// ───────────────────────── DEFINITIONS ─────────────────────────
const TOGGLES = {
    autoreact:    { field: 'AUTO_REACT',        label: 'Auto React',        icon: '❤️', cat: 'general',  hint: 'Reacts randomly to messages' },
    autostatus:   { field: 'AUTO_READ_STATUS',  label: 'Auto Status Read',  icon: '👀', cat: 'general',  hint: 'Views contacts\' statuses' },
    autolikestatus: { field: 'AUTO_LIKE_STATUS', label: 'Auto Status Like', icon: '💚', cat: 'general',  hint: 'Views + likes contacts\' statuses' },
    autotyping:   { field: 'AUTO_TYPING',       label: 'Auto Typing',       icon: '⌨️', cat: 'general',  hint: 'Shows "typing…" while replying' },
    antibadword:  { field: 'ANTIBADWORD',     label: 'Anti Bad Words',    icon: '🤬', cat: 'rules'  ,  hint: 'Deletes bad words in groups, warns, then kicks (bot must be admin)' },
    countryfilter:{ field: 'COUNTRY_FILTER',   label: 'Country Filter',    icon: '🌍', cat: 'rules'  ,  hint: 'Removes members whose number is not from allowed country codes (default +94)' },
    callblock:    { field: 'AUTO_CALL_BLOCK',  label: 'Auto Call Block',   icon: '⛔', cat: 'rules'  ,  hint: 'Blocks a caller after N calls (see .setcalllimit)' },
    antiedit:     { field: 'ANTIEDIT',         label: 'Anti-Edit',         icon: '✏️', cat: 'rules'  ,  hint: 'Shows the original text when someone edits a message' },
    statushide:   { field: 'STATUS_HIDE_VIEW', label: 'Hide Status View', icon: '🙈', cat: 'protect',  hint: 'Statuses you view won\'t show "viewed" to the poster' },
    autocut:      { field: 'AUTO_CALL_CUT',     label: 'Auto Call Cut',     icon: '📵', cat: 'protect',  hint: 'Declines incoming calls + warns the caller' },
    buttons:      { field: 'ALL_BUTTONS',       label: 'All Buttons',       icon: '🔘', cat: 'general',  hint: 'Buttons in ALL plugins (OFF = every button/list becomes plain text commands)' },
    alwaysonline: { field: 'ALWAYS_ONLINE',     label: 'Always Online',     icon: '🌐', cat: 'general',  hint: 'Keeps you shown as online' },
    antilink:     { field: 'ANTILINK',          label: 'Anti-Link',         icon: '🔗', cat: 'protect',  hint: 'Deletes links in groups (bot must be admin)' },
    antidelete:   { field: 'ANTIDELETE',        label: 'Anti-Delete',       icon: '🗑️', cat: 'protect',  hint: 'Recovers deleted messages' },
    autoblock:    { field: 'AUTO_BLOCK',        label: 'Auto Block',        icon: '⛔', cat: 'protect',  hint: 'Ignores blacklisted numbers' },
    welcome:      { field: 'WELCOME',           label: 'Welcome',           icon: '👋', cat: 'messages', hint: 'Greets new group members' },
    goodbye:      { field: 'GOODBYE',           label: 'Goodbye',           icon: '🚪', cat: 'messages', hint: 'Says bye when someone leaves' },
    statusreply:  { field: 'AUTO_STATUS_REPLY', label: 'Auto Status Reply', icon: '💭', cat: 'messages', hint: 'Auto-replies to new DMs' },
    voicereply:   { field: 'AUTO_REPLY_VOICE',  label: 'Auto Reply Voice',  icon: '🔊', cat: 'messages', hint: 'Voice note for auto replies' },
    // 🤖 AI auto chat — command itself lives in plugins2/AUTOCHAT.js (.autochat on|off + options)
    autochat:     { field: 'AUTOCHAT',          label: 'AI Auto Chat',      icon: '🤖', cat: 'messages', hint: 'AI replies to people who message you (.autochat for options)' }
};
const AUTOREPLY_FIELD = { field: 'AUTO_REPLY', label: 'Auto Reply', icon: '💬', cat: 'messages', hint: 'Keyword triggers (no prefix)' };
const TOGGLE_FIELDS = () => [...Object.values(TOGGLES).map((t) => t.field), AUTOREPLY_FIELD.field];
const toggleByKey = (k) => (k === 'autoreply' ? AUTOREPLY_FIELD : has(TOGGLES, k) ? TOGGLES[k] : null);

const CATS = {
    general:  { icon: '🔧', title: 'General',        desc: 'React • typing • online' },
    protect:  { icon: '🛡️', title: 'Protection',     desc: 'Anti-link • delete • block' },
    rules:    { icon: '📏', title: 'Group & Call Rules', desc: 'Bad words • country • call block • edit' },
    messages: { icon: '💬', title: 'Messages',       desc: 'Welcome • goodbye • replies' },
    mode:     { icon: '🌐', title: 'Work Mode',      desc: 'Public / Private / Groups' },
    text:     { icon: '✍️', title: 'Text Settings',  desc: 'Name • prefix • logo • texts' },
    auto:     { icon: '🤖', title: 'Auto Reply',     desc: 'Keyword → response manager' },
    channels: { icon: '📢', title: 'Channels',       desc: 'Auto-react channel list' },
    tools:    { icon: '⚡', title: 'Quick Tools',    desc: 'Presets • backup • reset • info' }
};
const CAT_ALIAS = {
    general: 'general', gen: 'general', protect: 'protect', protection: 'protect', security: 'protect',
    messages: 'messages', message: 'messages', msg: 'messages', msgs: 'messages',
    rules: 'rules', rule: 'rules', badword: 'rules', badwords: 'rules', country: 'rules', calls: 'rules',
    mode: 'mode', work: 'mode', text: 'text', texts: 'text', auto: 'auto', autoreply: 'auto', reply: 'auto',
    channels: 'channels', channel: 'channels', tools: 'tools', tool: 'tools', quick: 'tools', more: 'tools'
};

const DEFAULT_LOGO = 'https://files.catbox.moe/rtv1a4.jpg';
const OLD_DEFAULT_LOGO = 'https://i.ibb.co/YBtjMpQx/1ed923b3376b.jpg'; // stored by older versions
// image shown on the settings panel: the user's custom logo, else the default one
const panelImage = (s) => (!s || !s.ALIVE_LOGO || s.ALIVE_LOGO === OLD_DEFAULT_LOGO ? DEFAULT_LOGO : s.ALIVE_LOGO);
const TEXT_SETTINGS = {
    setprefix: {
        field: 'PREFIX', label: 'Prefix', icon: '🔑', react: '✏️',
        usage: (p) => `${p}setprefix !`, defaultVal: () => config.PREFIX || '.',
        validate: (v) => {
            const chars = [...v];
            if (chars.length !== 1) return { error: 'Prefix must be a *single* character.' };
            if (/[\p{L}\p{N}\s]/u.test(v)) return { error: 'Prefix can\'t be a letter, number or space. Try `.` `!` `#` `/` `$`' };
            return { value: v };
        },
        ok: (v) => `Prefix updated to: [ ${v} ]`
    },
    setname: {
        field: 'BOT_NAME', label: 'Bot Name', icon: '🤖', react: '✏️',
        usage: (p) => `${p}setname ZETA Bot`, defaultVal: () => config.BOT_NAME || 'ZETA-MD',
        validate: (v) => (v.length > 40 ? { error: 'Name is too long (max 40 characters).' } : { value: v }),
        ok: (v) => `Bot name updated to: ${v}`
    },
    setlogo: {
        field: 'ALIVE_LOGO', label: 'Logo URL', icon: '🖼️', react: '🖼️',
        usage: (p) => `${p}setlogo https://example.com/logo.jpg`, defaultVal: () => DEFAULT_LOGO,
        validate: (v) => {
            let u;
            try { u = new URL(v); } catch (_) { return { error: 'That isn\'t a valid URL.' }; }
            if (!/^https?:$/.test(u.protocol)) return { error: 'URL must start with http:// or https://' };
            if (v.length > 500) return { error: 'URL is too long.' };
            return { value: v };
        },
        ok: () => 'Alive logo updated!'
    },
    setalivemsg: {
        field: 'ALIVE_MSG', label: 'Alive Message', icon: '💚', react: '✏️',
        usage: (p) => `${p}setalivemsg I'm alive! %name | %runtime`, defaultVal: () => '',
        extra: 'Placeholders: %name %prefix %mode %runtime %ram',
        validate: (v) => (v.length > 1000 ? { error: 'Message is too long (max 1000).' } : { value: v }),
        ok: () => 'Alive message updated!'
    },
    setwelcomemsg: {
        field: 'WELCOME_MSG', label: 'Welcome Msg', icon: '👋', react: '👋',
        usage: (p) => `${p}setwelcomemsg Welcome @user to *@group* 🎉`, defaultVal: () => '👋 Welcome @user to *@group* !',
        extra: 'Placeholders: @user @group',
        validate: (v) => (v.length > 500 ? { error: 'Message is too long (max 500).' } : { value: v }),
        ok: () => 'Welcome message updated!'
    },
    setgoodbyemsg: {
        field: 'GOODBYE_MSG', label: 'Goodbye Msg', icon: '🚪', react: '👋',
        usage: (p) => `${p}setgoodbyemsg @user left *@group*`, defaultVal: () => '👋 @user left *@group* . Goodbye!',
        extra: 'Placeholders: @user @group',
        validate: (v) => (v.length > 500 ? { error: 'Message is too long (max 500).' } : { value: v }),
        ok: () => 'Goodbye message updated!'
    },
    setstatusreply: {
        field: 'AUTO_STATUS_REPLY_TEXT', label: 'Status Reply', icon: '💭', react: '✏️',
        usage: (p) => `${p}setstatusreply Thanks for viewing! 🙏`, defaultVal: () => 'Thanks for viewing my status! 🙏',
        validate: (v) => (v.length > 300 ? { error: 'Text is too long (max 300).' } : { value: v }),
        ok: () => 'Status reply text updated!\n_Turn it on from Messages → Auto Status Reply._'
    },
    setcallmsg: {
        field: 'CALL_CUT_MSG', label: 'Call Warning Msg', icon: '📵', react: '✏️',
        usage: (p) => `${p}setcallmsg ⚠️ Please don't call, send a message!`, defaultVal: () => '',
        extra: 'Sent to callers when Auto Call Cut is ON. Placeholder: @user. Empty = default message.',
        validate: (v) => (v.length > 500 ? { error: 'Message is too long (max 500).' } : { value: v }),
        ok: () => 'Call warning message updated!\n_Turn it on from Protection → Auto Call Cut (.autocut on)._'
    },
    setbadwords: {
        field: 'BADWORD_LIST', label: 'Bad Words List', icon: '🤬', react: '✏️',
        usage: (p) => `${p}setbadwords word1, word2, word3`, defaultVal: () => '',
        extra: 'Your own words (comma separated) — added on top of the built-in list. Empty = built-in only.',
        validate: (v) => {
            const list = [...new Set(v.split(/[,\n]/).map((x) => x.trim()).filter(Boolean))];
            if (list.some((w) => w.length > 40)) return { error: 'A word is too long (max 40 characters).' };
            if (list.length > 200) return { error: 'Too many words (max 200).' };
            return { value: list.join(', ') };
        },
        ok: (v) => `Bad words list updated!\n_Turn it on: Protection → Anti Bad Words (.antibadword on)_`
    },
    setbadlimit: {
        field: 'BADWORD_WARN_LIMIT', label: 'Bad Word Warn Limit', icon: '⚠️', react: '✏️',
        usage: (p) => `${p}setbadlimit 3`, defaultVal: () => 3,
        extra: 'Warnings before the member is kicked (1-10).',
        validate: (v) => { const n = parseInt(v, 10); return (Number.isInteger(n) && n >= 1 && n <= 10) ? { value: n } : { error: 'Enter a number from 1 to 10.' }; },
        ok: (v) => `Warn limit set to ${v}.`
    },
    setcountry: {
        field: 'COUNTRY_CODES', label: 'Allowed Country Codes', icon: '🌍', react: '✏️',
        usage: (p) => `${p}setcountry 94, 91`, defaultVal: () => '94',
        extra: 'Country codes allowed to stay in groups when Country Filter is ON (94 = Sri Lanka).',
        validate: (v) => {
            const list = [...new Set(v.split(/[,\s]+/).map((x) => x.replace(/\D/g, '')).filter(Boolean))];
            if (!list.length) return { error: 'Give at least one country code, e.g. 94' };
            if (list.some((c) => c.length > 4)) return { error: 'A country code has 1-4 digits (e.g. 94).' };
            return { value: list.join(', ') };
        },
        ok: (v) => `Allowed country codes: ${v}\n_Turn it on: Protection → Country Filter (.countryfilter on)_`
    },
    setcalllimit: {
        field: 'CALL_BLOCK_LIMIT', label: 'Call Block Limit', icon: '⛔', react: '✏️',
        usage: (p) => `${p}setcalllimit 3`, defaultVal: () => 3,
        extra: 'A caller is blocked after this many calls within 24h (needs Auto Call Block ON).',
        validate: (v) => { const n = parseInt(v, 10); return (Number.isInteger(n) && n >= 1 && n <= 20) ? { value: n } : { error: 'Enter a number from 1 to 20.' }; },
        ok: (v) => `Callers are now blocked after ${v} call(s).\n_Turn it on: Protection → Auto Call Block (.callblock on)_`
    },
    setcsong: {
        field: 'CSONG_MSG', label: 'CSong Caption', icon: '🎵', react: '🎵',
        usage: (p) => `${p}setcsong 🎵 {title} — {author} ({duration})`, defaultVal: () => '',
        extra: 'Placeholders: {title} {duration} {views} {author} {ago} {videoUrl}',
        validate: (v) => (v.length > 1000 ? { error: 'Caption is too long (max 1000).' } : { value: v }),
        ok: () => 'CSong caption updated!'
    }
};
const RULE_TEXT_KEYS = ['setbadwords', 'setbadlimit', 'setcountry', 'setcalllimit'];   // listed under Group & Call Rules, not Text Settings
const TEXT_BY_FIELD = Object.fromEntries(Object.values(TEXT_SETTINGS).map((t) => [t.field, t]));

// everything .resetsettings restores (lists are only cleared with "all")
const DEFAULTS = () => ({
    PREFIX: config.PREFIX || '.', BOT_NAME: config.BOT_NAME || 'ZETA-MD', WORK_MODE: 'public',
    AUTO_REACT: !!config.AUTO_REACT, AUTO_READ_STATUS: !!config.AUTO_READ_STATUS, AUTO_LIKE_STATUS: config.AUTO_LIKE_STATUS !== false, AUTO_TYPING: !!config.AUTO_TYPING,
    ALWAYS_ONLINE: false, ALL_BUTTONS: true, ANTILINK: false, ANTIDELETE: false, AUTO_BLOCK: false,
    WELCOME: false, GOODBYE: false, AUTO_STATUS_REPLY: false, AUTO_REPLY: false, AUTO_REPLY_VOICE: false, AUTOCHAT: false, AUTO_CALL_CUT: false, STATUS_HIDE_VIEW: false, ANTIBADWORD: false, COUNTRY_FILTER: false, AUTO_CALL_BLOCK: false, ANTIEDIT: false,
    ALIVE_LOGO: DEFAULT_LOGO, ALIVE_MSG: '', CSONG_MSG: '',
    WELCOME_MSG: '👋 Welcome @user to *@group* !', GOODBYE_MSG: '👋 @user left *@group* . Goodbye!',
    AUTO_STATUS_REPLY_TEXT: 'Thanks for viewing my status! 🙏', CALL_CUT_MSG: '',
    BADWORD_LIST: '', BADWORD_WARN_LIMIT: 3, COUNTRY_CODES: '94', CALL_BLOCK_LIMIT: 3
});

const PRESETS = {
    safe:   { label: '🛡️ Safe',   desc: 'Anti-link • Anti-delete • Auto-block ON',
              on: ['ANTILINK', 'ANTIDELETE', 'AUTO_BLOCK'], off: [] },
    silent: { label: '🤫 Silent', desc: 'All automatic actions OFF',
              on: [], off: ['AUTO_REACT', 'AUTO_TYPING', 'ALWAYS_ONLINE', 'AUTO_READ_STATUS', 'AUTO_STATUS_REPLY', 'AUTO_REPLY', 'AUTO_REPLY_VOICE', 'AUTOCHAT', 'AUTO_CALL_CUT', 'WELCOME', 'GOODBYE'] },
    social: { label: '🎉 Social', desc: 'React • typing • online • status • welcome/bye ON',
              on: ['AUTO_REACT', 'AUTO_TYPING', 'ALWAYS_ONLINE', 'AUTO_READ_STATUS', 'WELCOME', 'GOODBYE'], off: [] },
    group:  { label: '👥 Group',  desc: 'Anti-link • Anti-delete • Welcome • Goodbye ON',
              on: ['ANTILINK', 'ANTIDELETE', 'WELCOME', 'GOODBYE'], off: [] }
};

// ───────────────────────── RENDERING ─────────────────────────
const footerOf = (s) => `© POWERED BY ${(s && s.BOT_NAME) || config.BOT_NAME || 'ZETA-MD'} ┃ ⚖️`;
const backBtn = (p) => ({ type: 'reply', text: '⬅️ Back', id: `${p}settings` });

function toggleRow(p, key, s) {
    const t = toggleByKey(key);
    const on = !!s[t.field];
    return {
        title: `${t.icon} ${t.label}`,
        description: `${on ? '🟢 ON' : '🔴 OFF'} → tap to turn ${on ? 'OFF' : 'ON'}`,
        id: `${p}${key} ${on ? 'off' : 'on'}`
    };
}

function overviewPage(s, p, targetJid, isRemote, extras = {}) {
    const all = [...Object.values(TOGGLES).map((t) => s[t.field]), s.AUTO_REPLY];
    const enabled = all.filter(Boolean).length;
    const line = (key) => `┃ ${dot(s[toggleByKey(key).field])} ${toggleByKey(key).label}`;
    const group = (cat, keys) =>
        `┏━❮ ${CATS[cat].icon} *${sc(CATS[cat].title)}* ❯\n${keys.map(line).join('\n')}\n┗━━━━━━━━━━━━━━`;
    const keysOf = (c) => Object.keys(TOGGLES).filter((k) => TOGGLES[k].cat === c);
    const text =
`╭━━━〔 ⚙️ *${sc('zeta settings')}* 〕━━━╮
┃ 🤖 *Bot*     : ${short(s.BOT_NAME, 24)}
┃ 🔑 *Prefix*  : [ ${s.PREFIX} ]
┃ 🌐 *Mode*    : ${MODE_LABEL[s.WORK_MODE] || s.WORK_MODE}
┃ 👤 *Target*  : @${targetJid.split('@')[0]}
┃ 📊 *Active*  : ${enabled}/${all.length} features
╰━━━━━━━━━━━━━━━━━━━━╯

${group('general', keysOf('general'))}

${group('protect', keysOf('protect'))}

${group('rules', keysOf('rules'))}

${group('messages', [...keysOf('messages'), 'autoreply'])}
${extras.counts ? `\n📌 Blacklist: *${(s.BLACKLIST || []).length}* ┃ Triggers: *${(s.AUTO_REPLY_LIST || []).length}* ┃ Channels: *${extras.counts.channels}*\n` : ''}
${isRemote ? '👁️ _Remote view (read-only)._' : '👇 _Tap *Categories* to change settings._'}`;

    const buttons = isRemote ? [] : [
        {
            type: 'list', title: '📂 Categories',
            sections: [{
                title: 'Settings',
                rows: Object.keys(CATS).map((c) => ({ title: `${CATS[c].icon} ${CATS[c].title}`, description: CATS[c].desc, id: `${p}settings ${c}` }))
            }]
        },
        { type: 'reply', text: '⚡ Quick Tools', id: `${p}settings tools` },
        { type: 'reply', text: '🔄 Refresh', id: `${p}settings` }
    ];
    return { text, buttons };
}

function categoryPage(cat, s, p, notice, extras = {}) {
    const C = CATS[cat];
    const head = () => `╭━━〔 ${C.icon} *${sc(C.title)}* 〕━━╮`;
    const noticeLine = notice ? `\n${notice}\n` : '';

    if (cat === 'general' || cat === 'protect' || cat === 'messages' || cat === 'rules') {
        const keys = Object.keys(TOGGLES).filter((k) => TOGGLES[k].cat === cat);
        if (cat === 'messages') keys.push('autoreply');
        const lines = keys.map((k) => {
            const t = toggleByKey(k);
            return `${dot(s[t.field])} *${t.label}*\n     ╰ _${t.hint}_`;
        }).join('\n');
        let extra = '';
        if (cat === 'protect') extra = `\n🚫 *Blacklist:* ${(s.BLACKLIST || []).length} number(s)`;
        if (cat === 'messages') extra = `\n💬 *Triggers:* ${(s.AUTO_REPLY_LIST || []).length}`;
        if (cat === 'rules') extra =
            `\n🤬 *Custom bad words:* ${short(s.BADWORD_LIST, 40)}  ┃  ⚠️ *Warn limit:* ${s.BADWORD_WARN_LIMIT || 3}` +
            `\n🌍 *Allowed codes:* ${short(s.COUNTRY_CODES || '94', 30)}` +
            `\n⛔ *Block after:* ${s.CALL_BLOCK_LIMIT || 3} call(s)`;
        const rows = keys.map((k) => toggleRow(p, k, s));
        if (cat === 'protect') rows.push({ title: '📋 Blacklist', description: 'View blacklisted numbers', id: `${p}blacklist list` });
        if (cat === 'rules') RULE_TEXT_KEYS.forEach((k) => rows.push({ title: `${TEXT_SETTINGS[k].icon} ${TEXT_SETTINGS[k].label}`, description: 'Tap for usage & example', id: `${p}${k}` }));
        return {
            text: `${head()}\n${noticeLine}\n${lines}\n${extra}\n\n👇 _Tap *Toggle* to switch a feature._`,
            buttons: [{ type: 'list', title: '🔀 Toggle', sections: [{ title: C.title, rows }] }, backBtn(p)]
        };
    }

    if (cat === 'mode') {
        const rows = Object.keys(MODE_LABEL).map((m) => ({
            title: MODE_LABEL[m], description: s.WORK_MODE === m ? '✅ Current mode' : 'Tap to switch', id: `${p}mode ${m}`
        }));
        return {
            text: `${head()}\n${noticeLine}\n▸ *Current:* ${MODE_LABEL[s.WORK_MODE] || s.WORK_MODE}\n\n🌍 *Public*  — everyone can use commands\n🔒 *Private* — only you\n👥 *Groups*  — commands work only in groups\n\n👇 _Pick a mode below._`,
            buttons: [{ type: 'list', title: '🌐 Choose Mode', sections: [{ title: 'Work Mode', rows }] }, backBtn(p)]
        };
    }

    if (cat === 'text') {
        const lines = Object.entries(TEXT_SETTINGS).filter(([k]) => !RULE_TEXT_KEYS.includes(k)).map(([, t]) => `${t.icon} *${t.label}*\n     ╰ ${short(s[t.field], 34)}`).join('\n');
        const rows = Object.entries(TEXT_SETTINGS).filter(([k]) => !RULE_TEXT_KEYS.includes(k)).map(([name, t]) => ({ title: `${t.icon} ${t.label}`, description: 'Tap for usage & example', id: `${p}${name}` }));
        return {
            text: `${head()}\n${noticeLine}\n${lines}\n\n💡 _Add_ *reset* _after a command to restore its default._\n👁️ _Test with_ *${p}preview welcome|goodbye|alive|status|csong*`,
            buttons: [{ type: 'list', title: '✍️ Edit', sections: [{ title: 'Text Settings', rows }] }, backBtn(p)]
        };
    }

    if (cat === 'auto') {
        const list = Array.isArray(s.AUTO_REPLY_LIST) ? s.AUTO_REPLY_LIST : [];
        const shown = list.slice(0, 15).map((x, i) => `${i + 1}. \`${short(x && x.trigger, 20)}\` ➜ ${short(x && x.response, 28)}`).join('\n') || '_No triggers yet._';
        return {
            text: `${head()}\n${noticeLine}\n▸ *Status:* ${onoff(s.AUTO_REPLY)}\n▸ *Triggers:* ${list.length}\n\n${shown}${list.length > 15 ? `\n… +${list.length - 15} more (${p}autoreply list 2)` : ''}\n\n➕ ${p}autoreply add hi|hello 👋\n➖ ${p}autoreply del hi\n🔎 ${p}autoreply find / test / export / import`,
            buttons: [
                { type: 'reply', text: s.AUTO_REPLY ? '🔴 Turn OFF' : '🟢 Turn ON', id: `${p}autoreply ${s.AUTO_REPLY ? 'off' : 'on'}` },
                { type: 'reply', text: '🗑️ Clear All', id: `${p}autoreply clear` },
                backBtn(p)
            ]
        };
    }

    if (cat === 'tools') {
        const rows = [
            ...Object.entries(PRESETS).map(([k, v]) => ({ title: `Preset: ${v.label}`, description: v.desc, id: `${p}preset ${k}` })),
            { title: '✅ Enable All', description: 'Turn every feature ON', id: `${p}enableall` },
            { title: '⛔ Disable All', description: 'Turn every feature OFF', id: `${p}disableall` },
            { title: '📤 Export Settings', description: 'Get a JSON backup file', id: `${p}exportsettings` },
            { title: '♻️ Reset Settings', description: 'Restore all defaults', id: `${p}resetsettings` },
            { title: 'ℹ️ Bot Info', description: 'Uptime • RAM • DB status', id: `${p}setinfo` },
            { title: '📖 Help', description: 'All settings commands', id: `${p}settingshelp` }
        ];
        return {
            text: `${head()}\n${noticeLine}\n🎛️ *Presets*\n${Object.values(PRESETS).map((v) => `▸ ${v.label} — ${v.desc}`).join('\n')}\n\n🔧 *Bulk*\n▸ ${p}enableall / ${p}disableall\n▸ ${p}setall on antilink welcome …\n\n💾 *Backup*\n▸ ${p}exportsettings\n▸ ${p}importsettings (JSON / reply to file)\n▸ ${p}resetsettings\n\n👇 _Tap *Tools* to run one._`,
            buttons: [{ type: 'list', title: '⚡ Tools', sections: [{ title: 'Quick Tools', rows }] }, backBtn(p)]
        };
    }

    // channels
    const ch = extras.channels || [];
    const shown = ch.slice(0, 15).map((c, i) => `${i + 1}. ${c.jid}\n     ╰ ${(c.emojis || []).join(' ') || '—'}`).join('\n') || '_No channels added yet._';
    return {
        text: `${head()}\n${noticeLine}\n▸ *Auto-react channels:* ${ch.length}\n\n${shown}\n\n➕ ${p}setchannel <link / jid>\n➖ ${p}delchannel <number>\n😍 ${p}chemoji <number> ❤️ 🔥 😎\n_(add / remove / emoji = main admin only)_`,
        buttons: [backBtn(p)]
    };
}

async function sendPage(sock, ctx, mek, s, cat, notice) {
    const p = ctx.prefix;
    const extras = {};
    if (cat === 'channels') extras.channels = await Newsletter.find().sort({ addedAt: 1, _id: 1 }).lean().catch(() => []);
    const page = categoryPage(cat, s, p, notice, extras);
    await sendInteractive(sock, ctx.from, { ...page, footer: footerOf(s) }, mek);
}

// ───────────────────────── 1️⃣ .settings ─────────────────────────
ownerCmd({
    pattern: 'settings', alias: ['config', 'set'], react: '⚙️', desc: 'Open the bot settings panel'
}, async (sock, mek, m, ctx) => {
    const { from, args, prefix: p } = ctx;
    const arg0 = String(args[0] || '').toLowerCase();

    if (arg0 && has(CAT_ALIAS, arg0)) {
        const s = await readSettings(botJidOf(sock, ctx));
        return sendPage(sock, ctx, mek, s, CAT_ALIAS[arg0]);
    }

    let targetJid = botJidOf(sock, ctx);
    let isRemote = false;
    const digits = String(args[0] || '').replace(/[^0-9]/g, '');
    if (args[0] && /^\d{10,15}$/.test(digits)) {
        if (!isMainAdmin(m, mek, ctx)) return ctx.reply('❌ *Only the bot owner can view other bots!*');
        targetJid = digits + '@s.whatsapp.net';
        isRemote = targetJid !== botJidOf(sock, ctx);
    }

    let s = isRemote ? await UserSettings.findOne({ jid: targetJid }).lean() : await readSettings(targetJid);
    if (!s) return ctx.reply('❌ *No settings found for that number.*');
    if (typeof s.toObject === 'function') s = s.toObject();

    const channels = await Newsletter.countDocuments().catch(() => 0);
    const page = overviewPage(s, p, targetJid, isRemote, { counts: { channels } });
    await sendInteractive(sock, from, { ...page, image: panelImage(s), footer: footerOf(s), mentions: [targetJid] }, mek);
});

// ───────────────────────── 2️⃣ .mode ─────────────────────────
ownerCmd({ pattern: 'mode', react: '🌐', desc: 'Set work mode: public / private / groups' }, async (sock, mek, m, ctx) => {
    const val = String(ctx.args[0] || '').toLowerCase();
    if (!has(MODE_LABEL, val)) {
        const s = await readSettings(botJidOf(sock, ctx));
        return sendPage(sock, ctx, mek, s, 'mode');
    }
    const s = await updateSettings(sock, ctx, botJidOf(sock, ctx), { $set: { WORK_MODE: val } });
    return sendPage(sock, ctx, mek, s, 'mode', `✅ *Work Mode* → ${MODE_LABEL[val]}`);
});

// ───────────────────────── 3️⃣ TOGGLES ─────────────────────────
const parseSwitch = (v) => {
    v = String(v || '').toLowerCase();
    if (['on', 'enable', 'enabled', 'true', '1', 'yes'].includes(v)) return true;
    if (['off', 'disable', 'disabled', 'false', '0', 'no'].includes(v)) return false;
    return null;
};

for (const [pattern, t] of Object.entries(TOGGLES)) {
    if (pattern === 'autochat') continue; // handled by plugins2/AUTOCHAT.js (.autochat on|off|options)
    ownerCmd({ pattern, react: '⚙️', desc: `Toggle ${t.label} (on / off)` }, async (sock, mek, m, ctx) => {
        const jid = botJidOf(sock, ctx);
        let want = parseSwitch(ctx.args[0]);
        if (ctx.args[0] && want === null) return ctx.reply(`❌ Use: *${ctx.prefix}${pattern} on* / *off*  (or just *${ctx.prefix}${pattern}* to flip it)`);
        if (want === null) { const cur = await readSettings(jid); want = !cur[t.field]; }
        const s = await updateSettings(sock, ctx, jid, { $set: { [t.field]: want } });
        return sendPage(sock, ctx, mek, s, t.cat, `✅ *${t.label}* → ${onoff(want)}`);
    });
}

// 🆕 .enableall / .disableall
for (const [pattern, want] of [['enableall', true], ['disableall', false]]) {
    ownerCmd({ pattern, alias: [want ? 'allon' : 'alloff'], react: want ? '✅' : '⛔', desc: `Turn ALL features ${want ? 'ON' : 'OFF'}` }, async (sock, mek, m, ctx) => {
        const $set = {};
        TOGGLE_FIELDS().filter((f) => f !== 'ALL_BUTTONS' && f !== 'AUTOCHAT').forEach((f) => { $set[f] = want; });
        const s = await updateSettings(sock, ctx, botJidOf(sock, ctx), { $set });
        return sendPage(sock, ctx, mek, s, 'tools', `✅ *All features* → ${onoff(want)}`);
    });
}

// 🆕 .setall on|off antilink welcome ...
ownerCmd({ pattern: 'setall', alias: ['toggleall'], react: '🔀', desc: 'Switch several features at once: .setall on antilink welcome' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const want = parseSwitch(ctx.args[0]);
    const keys = ctx.args.slice(1).map((k) => k.toLowerCase());
    const valid = [...Object.keys(TOGGLES), 'autoreply'];
    if (want === null || !keys.length)
        return ctx.reply(`❌ *Format:* ${p}setall on|off <feature> <feature> …\n\n📌 *Example:* ${p}setall on antilink antidelete welcome\n\n*Features:*\n${valid.join(', ')}`);
    const bad = keys.filter((k) => !valid.includes(k));
    if (bad.length) return ctx.reply(`❌ Unknown feature: *${bad.join(', ')}*\n\n*Features:*\n${valid.join(', ')}`);
    const $set = {};
    [...new Set(keys)].forEach((k) => { $set[toggleByKey(k).field] = want; });
    const s = await updateSettings(sock, ctx, botJidOf(sock, ctx), { $set });
    return sendPage(sock, ctx, mek, s, 'tools', `✅ *${Object.keys($set).length} feature(s)* → ${onoff(want)}`);
});

// 🆕 .preset safe|silent|social|group
ownerCmd({ pattern: 'preset', alias: ['presets'], react: '🎛️', desc: 'Apply a settings preset' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const name = String(ctx.args[0] || '').toLowerCase();
    if (!name || !has(PRESETS, name)) {
        const cur = await readSettings(botJidOf(sock, ctx));
        const rows = Object.entries(PRESETS).map(([k, v]) => ({ title: v.label, description: v.desc, id: `${p}preset ${k}` }));
        return sendInteractive(sock, ctx.from, {
            text: `╭━━〔 🎛️ *${sc('presets')}* 〕━━╮\n\n${Object.entries(PRESETS).map(([k, v]) => `▸ *${k}* — ${v.desc}`).join('\n')}\n\n📌 *Example:* ${p}preset safe\n_Presets only change ON/OFF switches (mode, texts & lists stay as they are)._`,
            footer: footerOf(cur),
            buttons: [{ type: 'list', title: '🎛️ Choose Preset', sections: [{ title: 'Presets', rows }] }, { type: 'reply', text: '⬅️ Tools', id: `${p}settings tools` }]
        }, mek);
    }
    const pr = PRESETS[name];
    const $set = {};
    pr.on.forEach((f) => { $set[f] = true; });
    pr.off.forEach((f) => { $set[f] = false; });
    const s = await updateSettings(sock, ctx, botJidOf(sock, ctx), { $set });
    return sendPage(sock, ctx, mek, s, 'tools', `✅ *Preset applied:* ${pr.label}\n_${pr.desc}_`);
});

// 🆕 .resetsettings [confirm | all]
ownerCmd({ pattern: 'resetsettings', alias: ['resetset'], react: '♻️', desc: 'Restore all settings to defaults' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const mode = String(ctx.args[0] || '').toLowerCase();
    const jid = botJidOf(sock, ctx);
    if (mode !== 'confirm' && mode !== 'all') {
        const cur = await readSettings(jid);
        return sendInteractive(sock, ctx.from, {
            text: `╭━━〔 ♻️ *${sc('reset settings')}* 〕━━╮\n\n⚠️ This restores *every* switch, prefix, name & text to default.\n\n▸ *Confirm* — keeps blacklist & auto-reply triggers\n▸ *Reset All* — also clears blacklist & triggers\n\n💡 _Tip: ${p}exportsettings first to keep a backup._`,
            footer: footerOf(cur),
            buttons: [
                { type: 'reply', text: '✅ Confirm', id: `${p}resetsettings confirm` },
                { type: 'reply', text: '🧨 Reset All', id: `${p}resetsettings all` },
                { type: 'reply', text: '❌ Cancel', id: `${p}settings tools` }
            ]
        }, mek);
    }
    const $set = DEFAULTS();
    if (mode === 'all') { $set.BLACKLIST = []; $set.AUTO_REPLY_LIST = []; }
    const s = await updateSettings(sock, ctx, jid, { $set });
    return sendInteractive(sock, ctx.from, {
        text: `✅ *Settings restored to defaults.*${mode === 'all' ? '\n🗑️ Blacklist & auto-reply triggers cleared.' : ''}\n🔑 Prefix is now: [ ${s.PREFIX} ]`,
        footer: footerOf(s),
        buttons: [{ type: 'reply', text: '⚙️ Settings', id: `${s.PREFIX}settings` }]
    }, mek);
});

// ───────────── 🆕 EXPORT / IMPORT ─────────────
const EXPORT_FIELDS = [...Object.keys(DEFAULTS()), 'BLACKLIST', 'AUTO_REPLY_LIST'];

ownerCmd({ pattern: 'exportsettings', alias: ['backupsettings'], react: '📤', desc: 'Export your settings as a JSON file' }, async (sock, mek, m, ctx) => {
    const jid = botJidOf(sock, ctx);
    const doc = await readSettings(jid);
    const s = typeof doc.toObject === 'function' ? doc.toObject() : (doc || {});
    const out = {};
    EXPORT_FIELDS.forEach((f) => { if (s[f] !== undefined) out[f] = s[f]; });
    await sendJsonDoc(sock, ctx, mek, out, `zeta-settings-${cleanNum(jid)}.json`,
        `📤 *Settings backup*\nRestore with: reply to this file → ${ctx.prefix}importsettings`);
});

function sanitizeImport(obj) {
    const $set = {}, applied = [], skipped = [];
    const bots = MAIN_ADMINS();
    for (const [k, v] of Object.entries(obj || {})) {
        if (!EXPORT_FIELDS.includes(k)) { skipped.push(k); continue; }
        if (k === 'WORK_MODE') {
            if (typeof v === 'string' && has(MODE_LABEL, v.toLowerCase())) { $set[k] = v.toLowerCase(); applied.push(k); } else skipped.push(k);
        } else if (TOGGLE_FIELDS().includes(k) || k === 'ALWAYS_ONLINE') {
            if (typeof v === 'boolean') { $set[k] = v; applied.push(k); } else skipped.push(k);
        } else if (has(TEXT_BY_FIELD, k)) {
            if (typeof v !== 'string' && typeof v !== 'number') { skipped.push(k); continue; }
            const r = v === '' && k !== 'PREFIX' ? { value: '' } : TEXT_BY_FIELD[k].validate(String(v).trim());
            if (r.error) skipped.push(k); else { $set[k] = r.value; applied.push(k); }
        } else if (k === 'BLACKLIST') {
            if (!Array.isArray(v)) { skipped.push(k); continue; }
            const list = [...new Set(v.map((x) => String(x).replace(/[^0-9]/g, '')).filter((n) => n.length >= 7 && n.length <= 15 && !bots.includes(n)))].slice(0, 500);
            $set[k] = list; applied.push(k);
        } else if (k === 'AUTO_REPLY_LIST') {
            if (!Array.isArray(v)) { skipped.push(k); continue; }
            const seen = new Set(); const list = [];
            for (const x of v) {
                if (!x || typeof x.trigger !== 'string' || typeof x.response !== 'string') continue;
                const t = x.trigger.trim(), r = x.response.trim();
                if (!t || !r || t.length > 60 || r.length > 1000 || seen.has(t.toLowerCase())) continue;
                seen.add(t.toLowerCase()); list.push({ trigger: t, response: r });
                if (list.length >= 50) break;
            }
            $set[k] = list; applied.push(k);
        } else skipped.push(k);
    }
    return { $set, applied, skipped };
}

ownerCmd({ pattern: 'importsettings', alias: ['restoresettings'], react: '📥', desc: 'Import settings from JSON (text or replied file)' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const raw = await readTextInput(ctx, ctx.args.join(' '));
    if (!raw) return ctx.reply(`❌ *Format:*\n▸ Reply to a settings .json file with *${p}importsettings*\n▸ or *${p}importsettings {"ANTILINK":true,"WORK_MODE":"groups"}*\n\n_Get a backup file with ${p}exportsettings_`);
    if (raw.length > 200 * 1024) return ctx.reply('❌ That is too large to import.');
    let obj;
    try { obj = JSON.parse(raw); } catch (_) { return ctx.reply('❌ *Invalid JSON.* Check the text/file and try again.'); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return ctx.reply('❌ JSON must be an object like {"ANTILINK": true}.');
    const { $set, applied, skipped } = sanitizeImport(obj);
    if (!applied.length) return ctx.reply(`❌ *Nothing valid to import.*${skipped.length ? `\nSkipped: ${skipped.slice(0, 15).join(', ')}` : ''}`);
    const s = await updateSettings(sock, ctx, botJidOf(sock, ctx), { $set });
    return sendPage(sock, ctx, mek, s, 'tools', `✅ *Imported ${applied.length} setting(s)*${skipped.length ? `\n⚠️ Skipped ${skipped.length}: ${short(skipped.join(', '), 80)}` : ''}`);
});

// ───────────── 🆕 PREVIEW ─────────────
ownerCmd({ pattern: 'preview', alias: ['previewmsg'], react: '👁️', desc: 'Preview welcome / goodbye / alive / status / csong texts' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const kind = String(ctx.args[0] || '').toLowerCase();
    const s = await readSettings(botJidOf(sock, ctx));
    const user = `@${ctx.senderNumber || cleanNum(ctx.sender)}`;
    const group = ctx.groupName || 'Test Group';
    let text, flag;
    if (kind === 'welcome') { text = String(s.WELCOME_MSG || '').replace(/@user/g, user).replace(/@group/g, group); flag = s.WELCOME; }
    else if (kind === 'goodbye') { text = String(s.GOODBYE_MSG || '').replace(/@user/g, user).replace(/@group/g, group); flag = s.GOODBYE; }
    else if (kind === 'status') { text = s.AUTO_STATUS_REPLY_TEXT; flag = s.AUTO_STATUS_REPLY; }
    else if (kind === 'alive') {
        const rss = fmtMB(process.memoryUsage().rss);
        text = String(s.ALIVE_MSG || '(Alive message is empty — the bot\'s built-in alive text is used.)')
            .replace(/%name/g, s.BOT_NAME).replace(/%prefix/g, s.PREFIX).replace(/%mode/g, MODE_LABEL[s.WORK_MODE] || s.WORK_MODE)
            .replace(/%runtime/g, fmtUptime(process.uptime())).replace(/%ram/g, rss);
        flag = true;
    } else if (kind === 'csong') {
        text = String(s.CSONG_MSG || '(CSong caption is empty — the plugin\'s default template is used.)')
            .replace(/\{title\}/g, 'Sample Song').replace(/\{duration\}/g, '3:45').replace(/\{views\}/g, '1.2M')
            .replace(/\{author\}/g, 'Sample Artist').replace(/\{ago\}/g, '2 years ago').replace(/\{videoUrl\}/g, 'https://youtu.be/xxxx');
        flag = true;
    } else return ctx.reply(`❌ *Format:* ${p}preview welcome | goodbye | alive | status | csong`);
    return sock.sendMessage(ctx.from, {
        text: `👁️ *Preview — ${kind}*${flag ? '' : '  _(feature is currently 🔴 OFF)_'}\n━━━━━━━━━━━━━━\n${text}`,
        mentions: ctx.sender ? [ctx.sender] : []
    }, { quoted: mek });
});

// ───────────── 🆕 INFO / HELP ─────────────
ownerCmd({ pattern: 'setinfo', react: 'ℹ️', desc: 'Bot status: uptime, RAM, database' }, async (sock, mek, m, ctx) => {
    const jid = botJidOf(sock, ctx);
    const s = await readSettings(jid);
    const states = ['🔴 Disconnected', '🟢 Connected', '🟡 Connecting', '🟠 Disconnecting'];
    const st = states[mongoose.connection.readyState] || '❔ Unknown';
    let ping = '—';
    try { const t0 = Date.now(); await mongoose.connection.db.admin().ping(); ping = `${Date.now() - t0} ms`; } catch (_) {}
    const total = await UserSettings.estimatedDocumentCount().catch(() => null);
    const mem = process.memoryUsage();
    const on = TOGGLE_FIELDS().filter((f) => s[f]).length;
    const text =
`╭━━〔 ℹ️ *${sc('bot info')}* 〕━━╮
┃ 🤖 *Bot*      : ${short(s.BOT_NAME, 24)}
┃ 📞 *Number*   : ${cleanNum(jid)}
┃ 🔑 *Prefix*   : [ ${s.PREFIX} ]
┃ 🌐 *Mode*     : ${MODE_LABEL[s.WORK_MODE] || s.WORK_MODE}
┃ ⏱️ *Uptime*   : ${fmtUptime(process.uptime())}
┃ 💾 *RAM*      : ${fmtMB(mem.rss)} (heap ${fmtMB(mem.heapUsed)})
┃ 🗄️ *Database* : ${st} • ${ping}
┃ 👥 *Sessions* : ${total == null ? '—' : total}
┃ 📊 *Features* : ${on}/${TOGGLE_FIELDS().length} ON
┃ 🚫 *Blacklist*: ${(s.BLACKLIST || []).length}
┃ 💬 *Triggers* : ${(s.AUTO_REPLY_LIST || []).length}
┃ 🟩 *Node*     : ${process.version}
╰━━━━━━━━━━━━━━━━━━━━╯`;
    return sendInteractive(sock, ctx.from, {
        text, footer: footerOf(s),
        buttons: [{ type: 'reply', text: '🔄 Refresh', id: `${ctx.prefix}setinfo` }, { type: 'reply', text: '⬅️ Tools', id: `${ctx.prefix}settings tools` }]
    }, mek);
});

ownerCmd({ pattern: 'settingshelp', alias: ['sethelp'], react: '📖', desc: 'List every settings command' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const s = await readSettings(botJidOf(sock, ctx));
    const text =
`╭━━〔 📖 *${sc('settings help')}* 〕━━╮

⚙️ *Panel*
▸ ${p}settings [category]  (general • protect • messages • mode • text • auto • channels • tools)

🔀 *Toggles*  (_on / off / none = flip_)
▸ ${Object.keys(TOGGLES).join(', ')}
▸ ${p}autoreply on|off
▸ ${p}enableall • ${p}disableall
▸ ${p}setall on|off <features…>
▸ ${p}preset safe|silent|social|group

🌐 *Mode*
▸ ${p}mode public|private|groups

✍️ *Texts*  (add _reset_ to restore)
▸ ${Object.keys(TEXT_SETTINGS).join(', ')}
▸ ${p}preview welcome|goodbye|alive|status|csong

🚫 *Blacklist*
▸ ${p}blacklist add|remove <number | @mention | reply>
▸ ${p}blacklist list • clear • export

💬 *Auto Reply*  (_exact full-message match_)
▸ ${p}autoreply add trigger|response
▸ ${p}autoreply del <trigger> • clear
▸ ${p}autoreply list [page] • find <word> • test <text>
▸ ${p}autoreply export • import

💾 *Backup*
▸ ${p}exportsettings • ${p}importsettings • ${p}resetsettings

📢 *Channels*  (_main admin_)
▸ ${p}setchannel • ${p}delchannel <n> • ${p}chemoji <n> 😍 🔥
▸ ${p}clearchannels • ${p}channels

🛰️ *Main admin*
▸ ${p}sessions [page]
▸ ${p}rset <number> <feature|mode|prefix|name|…> <value>
▸ ${p}settings <number>  (read-only view)

ℹ️ ${p}setinfo`;
    return sendInteractive(sock, ctx.from, { text, footer: footerOf(s), buttons: [{ type: 'reply', text: '⬅️ Back', id: `${p}settings` }] }, mek);
});

// ───────────────────────── 4️⃣ TEXT SETTINGS ─────────────────────────
for (const [pattern, t] of Object.entries(TEXT_SETTINGS)) {
    ownerCmd({ pattern, react: t.react, desc: `Change ${t.label}` }, async (sock, mek, m, ctx) => {
        const jid = botJidOf(sock, ctx);
        const raw = (pattern === 'setprefix' ? (ctx.args[0] || '') : ctx.args.join(' ')).trim();

        if (!raw) {
            const cur = await readSettings(jid);
            return sendInteractive(sock, ctx.from, {
                text: `╭━━〔 ${t.icon} *${sc(t.label)}* 〕━━╮\n\n▸ *Current:*\n${short(cur[t.field], 200)}\n\n▸ *Usage:*\n\`${t.usage(ctx.prefix)}\`\n${t.extra ? `\n_${t.extra}_\n` : ''}\n♻️ \`${ctx.prefix}${pattern} reset\` → default`,
                footer: footerOf(cur),
                buttons: [{ type: 'reply', text: '⬅️ Text Settings', id: `${ctx.prefix}settings text` }]
            }, mek);
        }

        let value;
        if (['reset', 'default'].includes(raw.toLowerCase())) value = t.defaultVal();
        else {
            const v = t.validate(raw);
            if (v.error) return ctx.reply(`❌ ${v.error}\n\n*Example:* ${t.usage(ctx.prefix)}`);
            value = v.value;
        }
        const s = await updateSettings(sock, ctx, jid, { $set: { [t.field]: value } });
        const newPrefix = t.field === 'PREFIX' ? value : ctx.prefix;
        return sendInteractive(sock, ctx.from, {
            text: `✅ *${t.ok(value === '' ? '(empty)' : value)}*`,
            footer: footerOf(s),
            buttons: [{ type: 'reply', text: '⚙️ Settings', id: `${newPrefix}settings text` }]
        }, mek);
    });
}

// ───────────────────────── 5️⃣ BLACKLIST ─────────────────────────
ownerCmd({ pattern: 'blacklist', react: '🚫', desc: 'Manage blacklist: add / remove / list / clear / export' }, async (sock, mek, m, ctx) => {
    const { args, prefix: p } = ctx;
    const action = String(args[0] || 'list').toLowerCase();
    const jid = botJidOf(sock, ctx);

    if (!['add', 'remove', 'del', 'list', 'clear', 'export'].includes(action))
        return ctx.reply(`❌ Use:\n${p}blacklist add 947xxxxxxxx [more numbers]\n${p}blacklist add @mention  (or reply to a message)\n${p}blacklist remove 947xxxxxxxx\n${p}blacklist list\n${p}blacklist export\n${p}blacklist clear`);

    if (action === 'clear') {
        await updateSettings(sock, ctx, jid, { $set: { BLACKLIST: [] } });
        return ctx.reply('🗑️ *Blacklist cleared.*');
    }
    if (action === 'list') {
        const s = await readSettings(jid);
        const list = s.BLACKLIST || [];
        return sendInteractive(sock, ctx.from, {
            text: `╭━━〔 🚫 *${sc('blacklist')}* 〕━━╮\n\n${list.length ? list.slice(0, 60).map((n, i) => `${i + 1}. ${n}`).join('\n') : '_Blacklist is empty._'}${list.length > 60 ? `\n… +${list.length - 60} more (${p}blacklist export)` : ''}\n\n➕ ${p}blacklist add 947xxxxxxxx | @mention | reply\n➖ ${p}blacklist remove 947xxxxxxxx\n\n_Auto Block must be 🟢 ON to enforce it._`,
            footer: footerOf(s),
            buttons: [{ type: 'reply', text: '⬅️ Protection', id: `${p}settings protect` }]
        }, mek);
    }
    if (action === 'export') {
        const s = await readSettings(jid);
        return sendJsonDoc(sock, ctx, mek, { BLACKLIST: s.BLACKLIST || [] }, `blacklist-${cleanNum(jid)}.json`, `🚫 Blacklist (${(s.BLACKLIST || []).length})\nRestore: reply → ${p}importsettings`);
    }

    const targets = pickTargets(mek, args.slice(1));
    if (!targets.length) return ctx.reply(`❌ Give a valid number with country code, @mention someone, or reply to their message.\n*Example:* ${p}blacklist ${action} 947xxxxxxxx`);

    if (action === 'add') {
        const before = await readSettings(jid);
        const cur = before.BLACKLIST || [];
        const protectedNums = [...MAIN_ADMINS(), cleanNum(jid)];
        const blocked = targets.filter((n) => protectedNums.includes(n));
        const dupes = targets.filter((n) => cur.includes(n));
        let fresh = targets.filter((n) => !protectedNums.includes(n) && !cur.includes(n));
        if (cur.length + fresh.length > 500) fresh = fresh.slice(0, Math.max(0, 500 - cur.length));
        if (fresh.length) await updateSettings(sock, ctx, jid, { $addToSet: { BLACKLIST: { $each: fresh } } });
        const lines = [];
        if (fresh.length) lines.push(`✅ *Added (${fresh.length}):* ${fresh.join(', ')}`);
        if (dupes.length) lines.push(`ℹ️ Already listed: ${dupes.join(', ')}`);
        if (blocked.length) lines.push(`❌ Can't blacklist owner / bot: ${blocked.join(', ')}`);
        if (fresh.length) lines.push(`_Turn on Auto Block to enforce it: ${p}autoblock on_`);
        return ctx.reply(lines.join('\n') || '❌ Nothing added (limit 500 reached).');
    }
    await updateSettings(sock, ctx, jid, { $pull: { BLACKLIST: { $in: targets } } });
    return ctx.reply(`✅ *Removed from blacklist (${targets.length}):* ${targets.join(', ')}`);
});

// ───────────────────────── 6️⃣ AUTO REPLY MANAGER ─────────────────────────
function parseTriggerLines(text) {
    const out = [];
    const t = String(text || '').trim();
    if (!t) return out;
    if (t.startsWith('[') || t.startsWith('{')) {
        let j = JSON.parse(t);
        if (!Array.isArray(j)) j = Array.isArray(j.AUTO_REPLY_LIST) ? j.AUTO_REPLY_LIST : [];
        j.forEach((x) => { if (x && typeof x.trigger === 'string' && typeof x.response === 'string') out.push({ trigger: x.trigger.trim(), response: x.response.trim() }); });
        return out;
    }
    t.split('\n').forEach((line) => {
        const i = line.indexOf('|');
        if (i > 0) out.push({ trigger: line.slice(0, i).trim(), response: line.slice(i + 1).trim() });
    });
    return out;
}

ownerCmd({ pattern: 'autoreply', alias: ['ar'], react: '💬', desc: 'Manage keyword auto-reply triggers' }, async (sock, mek, m, ctx) => {
    const { args, prefix: p } = ctx;
    const jid = botJidOf(sock, ctx);
    const sub = String(args[0] || '').toLowerCase();

    if (sub === 'on' || sub === 'off') {
        const s = await updateSettings(sock, ctx, jid, { $set: { AUTO_REPLY: sub === 'on' } });
        return sendPage(sock, ctx, mek, s, 'auto', `✅ *Auto Reply* → ${onoff(sub === 'on')}`);
    }

    if (sub === 'add') {
        const raw = args.slice(1).join(' ');
        const idx = raw.indexOf('|');
        const trigger = idx === -1 ? '' : raw.slice(0, idx).trim();
        const response = idx === -1 ? '' : raw.slice(idx + 1).trim();
        if (!trigger || !response) return ctx.reply(`❌ *Format:* ${p}autoreply add trigger|response\n\n📌 *Example:* ${p}autoreply add hi|hii 👋`);
        if (trigger.length > 60) return ctx.reply('❌ Trigger is too long (max 60 characters).');
        if (response.length > 1000) return ctx.reply('❌ Response is too long (max 1000 characters).');
        const cur = await readSettings(jid);
        const existing = (cur.AUTO_REPLY_LIST || []).filter((x) => x && x.trigger && String(x.trigger).toLowerCase() !== trigger.toLowerCase());
        if (existing.length >= 50) return ctx.reply('❌ Trigger limit reached (50). Delete some first.');
        await updateSettings(sock, ctx, jid, { $pull: { AUTO_REPLY_LIST: triggerMatch(trigger) } });
        const s = await updateSettings(sock, ctx, jid, { $push: { AUTO_REPLY_LIST: { trigger, response } }, $set: { AUTO_REPLY: true } });
        return sendPage(sock, ctx, mek, s, 'auto', `✅ *Saved:* \`${short(trigger, 25)}\` ➜ ${short(response, 40)}\n_(Auto Reply is now 🟢 ON)_`);
    }

    if (['del', 'delete', 'remove'].includes(sub)) {
        const trigger = args.slice(1).join(' ').trim();
        if (!trigger) return ctx.reply(`❌ *Format:* ${p}autoreply del trigger`);
        const cur = await readSettings(jid);
        if (!(cur.AUTO_REPLY_LIST || []).some((x) => x && x.trigger && String(x.trigger).toLowerCase() === trigger.toLowerCase()))
            return ctx.reply(`❌ No trigger named *"${trigger}"* found.`);
        const s = await updateSettings(sock, ctx, jid, { $pull: { AUTO_REPLY_LIST: triggerMatch(trigger) } });
        return sendPage(sock, ctx, mek, s, 'auto', `🗑️ *Removed:* ${short(trigger, 30)}`);
    }

    if (sub === 'clear') {
        const s = await updateSettings(sock, ctx, jid, { $set: { AUTO_REPLY_LIST: [] } });
        return sendPage(sock, ctx, mek, s, 'auto', '🗑️ *All triggers cleared.*');
    }

    // 🆕 list <page>
    if (sub === 'list') {
        const s = await readSettings(jid);
        const list = (s.AUTO_REPLY_LIST || []).filter(Boolean);
        const per = 15, pages = Math.max(1, Math.ceil(list.length / per));
        const page = Math.min(pages, Math.max(1, parseInt(args[1], 10) || 1));
        const slice = list.slice((page - 1) * per, page * per);
        const body = slice.map((x, i) => `${(page - 1) * per + i + 1}. \`${short(x.trigger, 24)}\` ➜ ${short(x.response, 40)}`).join('\n') || '_No triggers yet._';
        const buttons = [];
        if (page > 1) buttons.push({ type: 'reply', text: '⬅️ Prev', id: `${p}autoreply list ${page - 1}` });
        if (page < pages) buttons.push({ type: 'reply', text: 'Next ➡️', id: `${p}autoreply list ${page + 1}` });
        buttons.push({ type: 'reply', text: '⬅️ Auto Reply', id: `${p}settings auto` });
        return sendInteractive(sock, ctx.from, {
            text: `╭━━〔 💬 *${sc('triggers')}* 〕━━╮\n▸ Page ${page}/${pages} • Total ${list.length}\n\n${body}`,
            footer: footerOf(s), buttons
        }, mek);
    }

    // 🆕 find <word>
    if (sub === 'find' || sub === 'search') {
        const kw = args.slice(1).join(' ').trim().toLowerCase();
        if (!kw) return ctx.reply(`❌ *Format:* ${p}autoreply find <word>`);
        const s = await readSettings(jid);
        const hits = (s.AUTO_REPLY_LIST || []).filter((x) => x && (String(x.trigger).toLowerCase().includes(kw) || String(x.response).toLowerCase().includes(kw)));
        return ctx.reply(hits.length ? `🔎 *${hits.length} match(es):*\n\n${hits.slice(0, 20).map((x, i) => `${i + 1}. \`${short(x.trigger, 24)}\` ➜ ${short(x.response, 40)}`).join('\n')}` : `🔎 No trigger or response contains *"${kw}"*.`);
    }

    // 🆕 test <text>  (the bot matches the WHOLE message, case-insensitive)
    if (sub === 'test') {
        const text = args.slice(1).join(' ').trim().toLowerCase();
        if (!text) return ctx.reply(`❌ *Format:* ${p}autoreply test <message>`);
        const s = await readSettings(jid);
        const hit = (s.AUTO_REPLY_LIST || []).find((x) => x && x.trigger && String(x.trigger).toLowerCase() === text);
        const status = s.AUTO_REPLY || s.AUTO_REPLY_VOICE ? '' : `\n⚠️ Auto Reply & Voice are both 🔴 OFF — nothing will be sent.`;
        return ctx.reply(hit ? `✅ *Match!* The bot would reply:\n\n${hit.response}${status}` : `❌ *No exact match* for "${text}".\n_Triggers match the whole message (case-insensitive)._${status}`);
    }

    // 🆕 export
    if (sub === 'export') {
        const s = await readSettings(jid);
        const list = s.AUTO_REPLY_LIST || [];
        if (!list.length) return ctx.reply('❌ *No triggers to export.*');
        return sendJsonDoc(sock, ctx, mek, list, `autoreply-${cleanNum(jid)}.json`, `💬 ${list.length} trigger(s)\nRestore: reply → ${p}autoreply import`);
    }

    // 🆕 import (JSON array / "trigger|response" lines, typed or replied)
    if (sub === 'import') {
        let items;
        try { items = parseTriggerLines(await readTextInput(ctx, ctx.args.slice(1).join('\n'))); }
        catch (e) { return ctx.reply('❌ *Could not read that.* Use a JSON array or lines like `hi|hello`.'); }
        items = items.filter((x) => x.trigger && x.response && x.trigger.length <= 60 && x.response.length <= 1000);
        if (!items.length) return ctx.reply(`❌ *Nothing to import.*\nReply to a file/text, or:\n${p}autoreply import hi|hello\nbye|see you`);
        const cur = await readSettings(jid);
        const map = new Map();
        (cur.AUTO_REPLY_LIST || []).filter((x) => x && x.trigger).forEach((x) => map.set(String(x.trigger).toLowerCase(), { trigger: x.trigger, response: x.response }));
        let added = 0;
        for (const it of items) {
            const k = it.trigger.toLowerCase();
            if (!map.has(k) && map.size >= 50) continue;
            map.set(k, it); added++;
        }
        const s = await updateSettings(sock, ctx, jid, { $set: { AUTO_REPLY_LIST: [...map.values()], AUTO_REPLY: true } });
        return sendPage(sock, ctx, mek, s, 'auto', `✅ *Imported ${added} trigger(s)* (max 50 total)`);
    }

    const s = await readSettings(jid);
    return sendPage(sock, ctx, mek, s, 'auto');
});

// ───────────────────────── 7️⃣ CHANNELS (main admin only) ─────────────────────────
// NOTE: the Newsletter collection is shared by ALL sessions, so only the main
// admin (OWNER_NUMBER / OWNER_LID) may change it. Normal session owners can view.
ownerCmd({ pattern: 'setchannel', alias: ['addchannel'], react: '📢', mainAdmin: true, desc: 'Add a WhatsApp channel for auto-react' }, async (sock, mek, m, ctx) => {
    const input = ctx.args.join(' ').trim();
    if (!input) return ctx.reply(`❌ *Format:* ${ctx.prefix}setchannel <channel link / jid>\n\n📌 *Example:* ${ctx.prefix}setchannel https://whatsapp.com/channel/0029XXXXXXXX`);

    let channelJid = null;
    if (/whatsapp\.com\/channel\//i.test(input)) {
        const inviteId = (input.match(/channel\/([\w-]+)/) || [])[1];
        if (!inviteId) return ctx.reply('❌ *Invalid channel link.*');
        if (typeof sock.newsletterMetadata !== 'function') return ctx.reply('❌ *This Baileys version doesn\'t support channels.* Use the channel JID instead (xxxx@newsletter).');
        const meta = await sock.newsletterMetadata('invite', inviteId).catch(() => null);
        channelJid = meta && meta.id;
        if (!channelJid) return ctx.reply('❌ *Couldn\'t find that channel.* Check the link and try again.');
    } else if (/^\d{10,}@newsletter$/i.test(input)) channelJid = input.toLowerCase();
    else if (/^\d{10,}$/.test(input)) channelJid = `${input}@newsletter`;
    if (!channelJid) return ctx.reply('❌ *Invalid channel link / jid.*');

    const already = await Newsletter.findOne({ jid: channelJid }).lean();
    if (already) return ctx.reply(`ℹ️ *Channel already added.*\n\`${channelJid}\``);
    try {
        await Newsletter.findOneAndUpdate({ jid: channelJid }, { $setOnInsert: { jid: channelJid } }, { upsert: true, setDefaultsOnInsert: true });
    } catch (e) { if (!e || e.code !== 11000) throw e; }
    try { if (typeof sock.newsletterFollow === 'function') await sock.newsletterFollow(channelJid); } catch (_) {}
    return ctx.reply(`✅ *Channel added for Auto-React*\n\n\`${channelJid}\`\n_Change its reaction emojis: ${ctx.prefix}chemoji <number> ❤️ 🔥_`);
});

ownerCmd({ pattern: 'delchannel', react: '📢', mainAdmin: true, desc: 'Remove a channel from the auto-react list' }, async (sock, mek, m, ctx) => {
    const list = await Newsletter.find().sort({ addedAt: 1, _id: 1 }).lean();
    if (!list.length) return ctx.reply('❌ *Channel list is empty.*');
    const idx = parseInt(ctx.args[0], 10);
    if (!idx || idx < 1 || idx > list.length)
        return ctx.reply(`❌ *Format:* ${ctx.prefix}delchannel <number>\n\n${list.map((c, i) => `${i + 1}. ${c.jid}`).join('\n')}`);
    const target = list[idx - 1];
    await Newsletter.deleteOne({ jid: target.jid });
    return ctx.reply(`🗑️ *Removed channel:* ${target.jid}`);
});

// 🆕 .chemoji <number> 😍 🔥 ❤️
ownerCmd({ pattern: 'chemoji', alias: ['setchannelemoji'], react: '😍', mainAdmin: true, desc: 'Set the reaction emojis of a channel' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const list = await Newsletter.find().sort({ addedAt: 1, _id: 1 }).lean();
    if (!list.length) return ctx.reply('❌ *Channel list is empty.*');
    const idx = parseInt(ctx.args[0], 10);
    const rest = ctx.args.slice(1).join(' ');
    const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(rest)].map((x) => x.segment) : rest.split(/\s+/);
    const emojis = [...new Set(seg.filter((x) => /\p{Extended_Pictographic}/u.test(x)))].slice(0, 10);
    if (!idx || idx < 1 || idx > list.length || !emojis.length)
        return ctx.reply(`❌ *Format:* ${p}chemoji <number> <emojis>\n📌 *Example:* ${p}chemoji 1 ❤️ 🔥 😎\n\n${list.map((c, i) => `${i + 1}. ${c.jid} ${(c.emojis || []).join('')}`).join('\n')}`);
    const target = list[idx - 1];
    await Newsletter.updateOne({ jid: target.jid }, { $set: { emojis } });
    return ctx.reply(`✅ *Emojis updated*\n\`${target.jid}\`\n${emojis.join(' ')}`);
});

// 🆕 .clearchannels confirm
ownerCmd({ pattern: 'clearchannels', react: '🧹', mainAdmin: true, desc: 'Remove ALL auto-react channels' }, async (sock, mek, m, ctx) => {
    const n = await Newsletter.countDocuments().catch(() => 0);
    if (!n) return ctx.reply('❌ *Channel list is already empty.*');
    if (String(ctx.args[0] || '').toLowerCase() !== 'confirm')
        return ctx.reply(`⚠️ This removes *${n}* channel(s) for ALL sessions.\nType *${ctx.prefix}clearchannels confirm* to continue.`);
    await Newsletter.deleteMany({});
    return ctx.reply(`🗑️ *${n} channel(s) removed.*`);
});

ownerCmd({ pattern: 'channels', react: '📢', desc: 'List channels being auto-reacted to' }, async (sock, mek, m, ctx) => {
    const s = await readSettings(botJidOf(sock, ctx));
    return sendPage(sock, ctx, mek, s, 'channels');
});

// ───────────────────────── 8️⃣ MAIN ADMIN: SESSIONS + REMOTE SET ─────────────────────────
ownerCmd({ pattern: 'sessions', react: '🛰️', mainAdmin: true, desc: 'List every bot session stored in the database' }, async (sock, mek, m, ctx) => {
    const per = 20;
    const total = await UserSettings.countDocuments();
    const pages = Math.max(1, Math.ceil(total / per));
    const page = Math.min(pages, Math.max(1, parseInt(ctx.args[0], 10) || 1));
    const docs = await UserSettings.find({}, 'jid BOT_NAME WORK_MODE PREFIX BOT_SHUTDOWN').sort({ _id: 1 }).skip((page - 1) * per).limit(per).lean();
    const body = docs.map((d, i) => `${(page - 1) * per + i + 1}. ${cleanNum(d.jid)} ┃ ${short(d.BOT_NAME, 14)} ┃ ${(MODE_LABEL[d.WORK_MODE] || d.WORK_MODE || '').split(' ')[0]} ┃ [${d.PREFIX}]${d.BOT_SHUTDOWN ? ' 🛑' : ''}`).join('\n') || '_No sessions._';
    const buttons = [];
    if (page > 1) buttons.push({ type: 'reply', text: '⬅️ Prev', id: `${ctx.prefix}sessions ${page - 1}` });
    if (page < pages) buttons.push({ type: 'reply', text: 'Next ➡️', id: `${ctx.prefix}sessions ${page + 1}` });
    return sendInteractive(sock, ctx.from, {
        text: `╭━━〔 🛰️ *${sc('sessions')}* 〕━━╮\n▸ Page ${page}/${pages} • Total ${total}\n\n${body}\n\n👁️ ${ctx.prefix}settings <number>\n✏️ ${ctx.prefix}rset <number> <key> <value>`,
        footer: footerOf({}), buttons
    }, mek);
});

ownerCmd({ pattern: 'rset', alias: ['remoteset'], react: '🛰️', mainAdmin: true, desc: 'Change another session\'s setting: .rset <number> <key> <value>' }, async (sock, mek, m, ctx) => {
    const p = ctx.prefix;
    const num = String(ctx.args[0] || '').replace(/[^0-9]/g, '');
    const key = String(ctx.args[1] || '').toLowerCase();
    const valueArgs = ctx.args.slice(2);
    const keys = [...Object.keys(TOGGLES), 'autoreply', 'mode', ...Object.keys(TEXT_SETTINGS).map((k) => k.replace(/^set/, ''))];
    if (!/^\d{10,15}$/.test(num) || !key)
        return ctx.reply(`❌ *Format:* ${p}rset <number> <key> [value]\n\n📌 *Examples:*\n${p}rset 947xxxxxxxx antilink on\n${p}rset 947xxxxxxxx mode private\n${p}rset 947xxxxxxxx name My Bot\n\n*Keys:*\n${keys.join(', ')}`);
    const targetJid = num + '@s.whatsapp.net';
    const cur = await UserSettings.findOne({ jid: targetJid }).lean();
    if (!cur) return ctx.reply('❌ *No settings found for that number* (it must have paired at least once).');

    let $set, label;
    const t = toggleByKey(key);
    if (t) {
        let want = parseSwitch(valueArgs[0]);
        if (valueArgs[0] && want === null) return ctx.reply(`❌ Use: ${p}rset ${num} ${key} on|off`);
        if (want === null) want = !cur[t.field];
        $set = { [t.field]: want }; label = `${t.label} → ${onoff(want)}`;
    } else if (key === 'mode') {
        const v = String(valueArgs[0] || '').toLowerCase();
        if (!has(MODE_LABEL, v)) return ctx.reply(`❌ Use: ${p}rset ${num} mode public|private|groups`);
        $set = { WORK_MODE: v }; label = `Work Mode → ${MODE_LABEL[v]}`;
    } else if (has(TEXT_SETTINGS, 'set' + key)) {
        const ts = TEXT_SETTINGS['set' + key];
        const raw = (key === 'prefix' ? (valueArgs[0] || '') : valueArgs.join(' ')).trim();
        let value;
        if (!raw) return ctx.reply(`❌ Give a value.\n*Example:* ${p}rset ${num} ${key} …`);
        if (['reset', 'default'].includes(raw.toLowerCase())) value = ts.defaultVal();
        else { const v = ts.validate(raw); if (v.error) return ctx.reply(`❌ ${v.error}`); value = v.value; }
        $set = { [ts.field]: value }; label = `${ts.label} updated`;
    } else return ctx.reply(`❌ Unknown key *${key}*.\n\n*Keys:*\n${keys.join(', ')}`);

    await UserSettings.updateOne({ jid: targetJid }, { $set });
    invalidate(sock, ctx, targetJid);
    return ctx.reply(`✅ *${num}* → ${label}\n_(takes effect within ~30 seconds)_`);
});
