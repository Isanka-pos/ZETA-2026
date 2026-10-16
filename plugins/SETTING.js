// ═══════════════════════════════════════════════════════════════════════════
//  ⚙️  ZETA SETTINGS  —  .settings panel (buttons + categories)
//  • .settings            → overview + category list (tap to open)
//  • .settings general|protect|messages|mode|text|auto|channels
//  • every toggle works with  .cmd on / off  OR just  .cmd  (flips it)
//  • all DB writes are atomic (no duplicate-key / VersionError races)
// ═══════════════════════════════════════════════════════════════════════════
const mongoose = require('mongoose');
const config = require('../config');
const { cmd } = require('../command');
const { sendInteractive } = require('../lib/buttons');

// 🗄️ Schema (pair.js already registers the same model first; this is only a fallback)
const SettingsSchema = new mongoose.Schema({
    jid: { type: String, unique: true, required: true },
    PREFIX: { type: String, default: config.PREFIX || '.' },
    BOT_NAME: { type: String, default: config.BOT_NAME || 'ZETA-MD' },
    AUTO_REACT: { type: Boolean, default: config.AUTO_REACT || false },
    WORK_MODE: { type: String, default: 'public' },
    AUTO_READ_STATUS: { type: Boolean, default: config.AUTO_READ_STATUS || false },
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
    AUTO_REPLY_VOICE: { type: Boolean, default: false },
    AUTO_BLOCK: { type: Boolean, default: false },
    BLACKLIST: { type: [String], default: [] },
    ALWAYS_ONLINE: { type: Boolean, default: false },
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
    [ctx.sender, ctx.senderNumber, m && m.sender, mek && mek.key && mek.key.participant].filter(Boolean).map(cleanNum).filter(Boolean);

function isAuthorized(sock, mek, m, ctx) {
    if (ctx.isOwner) return true;
    const bot = cleanNum((sock.user && sock.user.id) || ctx.botNumber2 || '');
    return senderIds(m, mek, ctx).some((id) => MAIN_ADMINS().includes(id) || id === bot);
}

// small-caps for headings only (readable everywhere, looks clean)
const SC = { a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ' };
const sc = (t) => String(t).toLowerCase().split('').map((c) => SC[c] || c).join('');

const dot = (v) => (v ? '🟢' : '🔴');
const onoff = (v) => (v ? '🟢 ON' : '🔴 OFF');
const MODE_LABEL = { public: '🌍 Public', private: '🔒 Private', groups: '👥 Groups Only' };
const short = (t, n = 38) => {
    t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    return !t ? '—' : t.length > n ? t.slice(0, n - 1) + '…' : t;
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
            if (e && e.code === 11000 && i === 0) continue; // concurrent upsert → retry once
            throw e;
        }
    }
    invalidate(sock, ctx, jid);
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

// Registers an owner-only command with auth + full error shielding
function ownerCmd(info, handler) {
    cmd({ category: 'owner', filename: __filename, ...info }, async (sock, mek, m, ctx) => {
        try {
            if (!isAuthorized(sock, mek, m, ctx)) return ctx.reply('❌ *You are not owner.*');
            await handler(sock, mek, m, ctx);
        } catch (e) {
            console.error(`[SETTING:${info.pattern}]`, e);
            try { await ctx.reply(friendlyError(e)); } catch (_) {}
        }
    });
}

// ───────────────────────── DEFINITIONS ─────────────────────────
const TOGGLES = {
    autoreact:    { field: 'AUTO_REACT',        label: 'Auto React',        icon: '❤️', cat: 'general',  hint: 'Reacts randomly to messages' },
    autostatus:   { field: 'AUTO_READ_STATUS',  label: 'Auto Status Read',  icon: '👀', cat: 'general',  hint: 'Views contacts\' statuses' },
    autotyping:   { field: 'AUTO_TYPING',       label: 'Auto Typing',       icon: '⌨️', cat: 'general',  hint: 'Shows "typing…" while replying' },
    alwaysonline: { field: 'ALWAYS_ONLINE',     label: 'Always Online',     icon: '🌐', cat: 'general',  hint: 'Keeps you shown as online' },
    antilink:     { field: 'ANTILINK',          label: 'Anti-Link',         icon: '🔗', cat: 'protect',  hint: 'Deletes links in groups' },
    antidelete:   { field: 'ANTIDELETE',        label: 'Anti-Delete',       icon: '🗑️', cat: 'protect',  hint: 'Recovers deleted messages' },
    autoblock:    { field: 'AUTO_BLOCK',        label: 'Auto Block',        icon: '⛔', cat: 'protect',  hint: 'Blocks blacklisted numbers' },
    welcome:      { field: 'WELCOME',           label: 'Welcome',           icon: '👋', cat: 'messages', hint: 'Greets new group members' },
    goodbye:      { field: 'GOODBYE',           label: 'Goodbye',           icon: '🚪', cat: 'messages', hint: 'Says bye when someone leaves' },
    statusreply:  { field: 'AUTO_STATUS_REPLY', label: 'Auto Status Reply', icon: '💭', cat: 'messages', hint: 'Auto-replies to new DMs' },
    voicereply:   { field: 'AUTO_REPLY_VOICE',  label: 'Auto Reply Voice',  icon: '🔊', cat: 'messages', hint: 'Voice note for auto replies' }
};
// Auto Reply is a toggle too (its own manager command), shown with the messages group
const AUTOREPLY_FIELD = { field: 'AUTO_REPLY', label: 'Auto Reply', icon: '💬', cat: 'messages', hint: 'Keyword triggers (no prefix)' };

const CATS = {
    general:  { icon: '🔧', title: 'General',        desc: 'React • typing • online' },
    protect:  { icon: '🛡️', title: 'Protection',     desc: 'Anti-link • delete • block' },
    messages: { icon: '💬', title: 'Messages',       desc: 'Welcome • goodbye • replies' },
    mode:     { icon: '🌐', title: 'Work Mode',      desc: 'Public / Private / Groups' },
    text:     { icon: '✍️', title: 'Text Settings',  desc: 'Name • prefix • logo • texts' },
    auto:     { icon: '🤖', title: 'Auto Reply',     desc: 'Keyword → response manager' },
    channels: { icon: '📢', title: 'Channels',       desc: 'Auto-react channel list' }
};
const CAT_ALIAS = {
    general: 'general', gen: 'general', protect: 'protect', protection: 'protect', security: 'protect',
    messages: 'messages', message: 'messages', msg: 'messages', msgs: 'messages',
    mode: 'mode', work: 'mode', text: 'text', texts: 'text', auto: 'auto', autoreply: 'auto', reply: 'auto',
    channels: 'channels', channel: 'channels'
};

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
        usage: (p) => `${p}setlogo https://example.com/logo.jpg`, defaultVal: () => 'https://i.ibb.co/YBtjMpQx/1ed923b3376b.jpg',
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
    }
};

// ───────────────────────── RENDERING ─────────────────────────
const footerOf = (s) => `© POWERED BY ${s.BOT_NAME || config.BOT_NAME || 'ZETA-MD'} ┃ ⚖️`;
const backBtn = (p) => ({ type: 'reply', text: '⬅️ Back', id: `${p}settings` });

function toggleRow(p, key, s) {
    const t = key === 'autoreply' ? AUTOREPLY_FIELD : TOGGLES[key];
    const on = !!s[t.field];
    const cmdName = key === 'autoreply' ? 'autoreply' : key;
    return {
        title: `${t.icon} ${t.label}`,
        description: `${on ? '🟢 ON' : '🔴 OFF'} → tap to turn ${on ? 'OFF' : 'ON'}`,
        id: `${p}${cmdName} ${on ? 'off' : 'on'}`
    };
}

function overviewPage(s, p, targetJid, isRemote, extras = {}) {
    const all = [...Object.values(TOGGLES).map((t) => s[t.field]), s.AUTO_REPLY];
    const enabled = all.filter(Boolean).length;
    const line = (key) => {
        const t = key === 'autoreply' ? AUTOREPLY_FIELD : TOGGLES[key];
        return `┃ ${dot(s[t.field])} ${t.label}`;
    };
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
        { type: 'reply', text: '🔄 Refresh', id: `${p}settings` }
    ];
    return { text, buttons };
}

function categoryPage(cat, s, p, notice, extras = {}) {
    const C = CATS[cat];
    const head = (extra) => `╭━━〔 ${C.icon} *${sc(C.title)}* 〕━━╮${extra ? '' : ''}`;
    const noticeLine = notice ? `\n${notice}\n` : '';

    if (cat === 'general' || cat === 'protect' || cat === 'messages') {
        const keys = Object.keys(TOGGLES).filter((k) => TOGGLES[k].cat === cat);
        if (cat === 'messages') keys.push('autoreply');
        const lines = keys.map((k) => {
            const t = k === 'autoreply' ? AUTOREPLY_FIELD : TOGGLES[k];
            return `${dot(s[t.field])} *${t.label}*\n     ╰ _${t.hint}_`;
        }).join('\n');
        let extra = '';
        if (cat === 'protect') extra = `\n🚫 *Blacklist:* ${(s.BLACKLIST || []).length} number(s)`;
        if (cat === 'messages') extra = `\n💬 *Triggers:* ${(s.AUTO_REPLY_LIST || []).length}`;
        const rows = keys.map((k) => toggleRow(p, k, s));
        if (cat === 'protect') rows.push({ title: '📋 Blacklist', description: 'View blacklisted numbers', id: `${p}blacklist list` });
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
        const lines = Object.entries(TEXT_SETTINGS).map(([name, t]) =>
            `${t.icon} *${t.label}*\n     ╰ ${short(name === 'setlogo' ? s[t.field] : s[t.field], 34)}`).join('\n');
        const rows = Object.entries(TEXT_SETTINGS).map(([name, t]) => ({ title: `${t.icon} ${t.label}`, description: 'Tap for usage & example', id: `${p}${name}` }));
        return {
            text: `${head()}\n${noticeLine}\n${lines}\n\n💡 _Add_ *reset* _after a command to restore its default._\n👇 _Tap an item for usage._`,
            buttons: [{ type: 'list', title: '✍️ Edit', sections: [{ title: 'Text Settings', rows }] }, backBtn(p)]
        };
    }

    if (cat === 'auto') {
        const list = Array.isArray(s.AUTO_REPLY_LIST) ? s.AUTO_REPLY_LIST : [];
        const shown = list.slice(0, 15).map((x, i) => `${i + 1}. \`${short(x.trigger, 20)}\` ➜ ${short(x.response, 28)}`).join('\n') || '_No triggers yet._';
        return {
            text: `${head()}\n${noticeLine}\n▸ *Status:* ${onoff(s.AUTO_REPLY)}\n▸ *Triggers:* ${list.length}\n\n${shown}${list.length > 15 ? `\n… +${list.length - 15} more` : ''}\n\n➕ ${p}autoreply add hi|hello 👋\n➖ ${p}autoreply del hi`,
            buttons: [
                { type: 'reply', text: s.AUTO_REPLY ? '🔴 Turn OFF' : '🟢 Turn ON', id: `${p}autoreply ${s.AUTO_REPLY ? 'off' : 'on'}` },
                { type: 'reply', text: '🗑️ Clear All', id: `${p}autoreply clear` },
                backBtn(p)
            ]
        };
    }

    // channels
    const ch = extras.channels || [];
    const shown = ch.slice(0, 15).map((c, i) => `${i + 1}. ${c.jid}`).join('\n') || '_No channels added yet._';
    return {
        text: `${head()}\n${noticeLine}\n▸ *Auto-react channels:* ${ch.length}\n\n${shown}\n\n➕ ${p}setchannel <link / jid>\n➖ ${p}delchannel <number>`,
        buttons: [backBtn(p)]
    };
}

async function sendPage(sock, ctx, mek, s, cat, notice) {
    const p = ctx.prefix;
    let extras = {};
    if (cat === 'channels') extras.channels = await Newsletter.find().sort({ addedAt: 1, _id: 1 }).lean().catch(() => []);
    const page = categoryPage(cat, s, p, notice, extras);
    await sendInteractive(sock, ctx.from, { ...page, footer: footerOf(s) }, mek);
}

// ───────────────────────── 1️⃣ .settings ─────────────────────────
ownerCmd({
    pattern: 'settings', alias: ['config', 'set'], react: '⚙️', desc: 'Open the bot settings panel'
}, async (sock, mek, m, ctx) => {
    const { from, args, prefix: p } = ctx;
    const arg0 = (args[0] || '').toLowerCase();

    // category page
    if (CAT_ALIAS[arg0]) {
        const s = await readSettings(botJidOf(sock, ctx));
        return sendPage(sock, ctx, mek, s, CAT_ALIAS[arg0]);
    }

    let targetJid = botJidOf(sock, ctx);
    let isRemote = false;
    const digits = (args[0] || '').replace(/[^0-9]/g, '');
    if (args[0] && /^\d{10,15}$/.test(digits)) {
        if (!senderIds(m, mek, ctx).some((id) => MAIN_ADMINS().includes(id)))
            return ctx.reply('❌ *Only the bot owner can view other bots!*');
        targetJid = digits + '@s.whatsapp.net';
        isRemote = targetJid !== botJidOf(sock, ctx);
    }

    // remote look-up never creates a DB record for random numbers
    let s = isRemote ? await UserSettings.findOne({ jid: targetJid }).lean() : await readSettings(targetJid);
    if (!s) return ctx.reply('❌ *No settings found for that number.*');
    if (s.toObject) s = s.toObject();

    const channels = await Newsletter.countDocuments().catch(() => 0);
    const page = overviewPage(s, p, targetJid, isRemote, { counts: { channels } });
    await sendInteractive(sock, from, { ...page, image: isRemote ? undefined : s.ALIVE_LOGO, footer: footerOf(s), mentions: [targetJid] }, mek);
});

// ───────────────────────── 2️⃣ .mode ─────────────────────────
ownerCmd({ pattern: 'mode', react: '🌐', desc: 'Set work mode: public / private / groups' }, async (sock, mek, m, ctx) => {
    const val = (ctx.args[0] || '').toLowerCase();
    if (!MODE_LABEL[val]) {
        const s = await readSettings(botJidOf(sock, ctx));
        return sendPage(sock, ctx, mek, s, 'mode');
    }
    const s = await updateSettings(sock, ctx, botJidOf(sock, ctx), { $set: { WORK_MODE: val } });
    return sendPage(sock, ctx, mek, s, 'mode', `✅ *Work Mode* → ${MODE_LABEL[val]}`);
});

// ───────────────────────── 3️⃣ TOGGLES ─────────────────────────
const parseSwitch = (v) => {
    v = (v || '').toLowerCase();
    if (['on', 'enable', 'enabled', 'true', '1', 'yes'].includes(v)) return true;
    if (['off', 'disable', 'disabled', 'false', '0', 'no'].includes(v)) return false;
    return null;
};

for (const [pattern, t] of Object.entries(TOGGLES)) {
    ownerCmd({ pattern, react: '⚙️', desc: `Toggle ${t.label} (on / off)` }, async (sock, mek, m, ctx) => {
        const jid = botJidOf(sock, ctx);
        let want = parseSwitch(ctx.args[0]);
        if (ctx.args[0] && want === null) return ctx.reply(`❌ Use: *${ctx.prefix}${pattern} on* / *off*  (or just *${ctx.prefix}${pattern}* to flip it)`);
        if (want === null) { const cur = await readSettings(jid); want = !cur[t.field]; }
        const s = await updateSettings(sock, ctx, jid, { $set: { [t.field]: want } });
        return sendPage(sock, ctx, mek, s, t.cat, `✅ *${t.label}* → ${onoff(want)}`);
    });
}

// ───────────────────────── 4️⃣ TEXT SETTINGS ─────────────────────────
for (const [pattern, t] of Object.entries(TEXT_SETTINGS)) {
    ownerCmd({ pattern, react: t.react, desc: `Change ${t.label}` }, async (sock, mek, m, ctx) => {
        const jid = botJidOf(sock, ctx);
        const raw = (pattern === 'setprefix' ? (ctx.args[0] || '') : ctx.args.join(' ')).trim();

        // no value → show usage + current value (no more scary errors)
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
ownerCmd({ pattern: 'blacklist', react: '🚫', desc: 'Manage blacklist: add / remove / list / clear' }, async (sock, mek, m, ctx) => {
    const { args, prefix: p } = ctx;
    const action = (args[0] || 'list').toLowerCase();
    const num = (args[1] || '').replace(/[^0-9]/g, '');
    const jid = botJidOf(sock, ctx);

    if (!['add', 'remove', 'del', 'list', 'clear'].includes(action))
        return ctx.reply(`❌ Use:\n${p}blacklist add 947xxxxxxxx\n${p}blacklist remove 947xxxxxxxx\n${p}blacklist list\n${p}blacklist clear`);

    if (action === 'clear') {
        await updateSettings(sock, ctx, jid, { $set: { BLACKLIST: [] } });
        return ctx.reply('🗑️ *Blacklist cleared.*');
    }
    if (action === 'list') {
        const s = await readSettings(jid);
        const list = s.BLACKLIST || [];
        return sendInteractive(sock, ctx.from, {
            text: `╭━━〔 🚫 *${sc('blacklist')}* 〕━━╮\n\n${list.length ? list.map((n, i) => `${i + 1}. ${n}`).join('\n') : '_Blacklist is empty._'}\n\n➕ ${p}blacklist add 947xxxxxxxx\n➖ ${p}blacklist remove 947xxxxxxxx\n\n_Auto Block must be 🟢 ON to enforce it._`,
            footer: footerOf(s),
            buttons: [{ type: 'reply', text: '⬅️ Protection', id: `${p}settings protect` }]
        }, mek);
    }

    if (num.length < 7 || num.length > 15) return ctx.reply(`❌ Provide a valid number with country code.\n*Example:* ${p}blacklist ${action} 947xxxxxxxx`);
    if (action === 'add') {
        if (MAIN_ADMINS().includes(num) || num === cleanNum(jid)) return ctx.reply('❌ You can\'t blacklist the owner / bot number.');
        const before = await readSettings(jid);
        if ((before.BLACKLIST || []).includes(num)) return ctx.reply(`ℹ️ *${num}* is already blacklisted.`);
        await updateSettings(sock, ctx, jid, { $addToSet: { BLACKLIST: num } });
        return ctx.reply(`✅ *${num}* added to blacklist.\n_Turn on Auto Block to enforce it: ${p}autoblock on_`);
    }
    await updateSettings(sock, ctx, jid, { $pull: { BLACKLIST: num } });
    return ctx.reply(`✅ *${num}* removed from blacklist.`);
});

// ───────────────────────── 6️⃣ AUTO REPLY MANAGER ─────────────────────────
ownerCmd({ pattern: 'autoreply', alias: ['ar'], react: '💬', desc: 'Manage no-prefix keyword auto-reply triggers' }, async (sock, mek, m, ctx) => {
    const { args, prefix: p } = ctx;
    const jid = botJidOf(sock, ctx);
    const sub = (args[0] || '').toLowerCase();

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
        const existing = (cur.AUTO_REPLY_LIST || []).filter((x) => x && x.trigger && x.trigger.toLowerCase() !== trigger.toLowerCase());
        if (existing.length >= 50) return ctx.reply('❌ Trigger limit reached (50). Delete some first.');
        // two atomic steps (Mongo can\'t $pull + $push the same field in one update)
        await updateSettings(sock, ctx, jid, { $pull: { AUTO_REPLY_LIST: { trigger: new RegExp('^' + esc(trigger) + '$', 'i') } } });
        const s = await updateSettings(sock, ctx, jid, { $push: { AUTO_REPLY_LIST: { trigger, response } }, $set: { AUTO_REPLY: true } });
        return sendPage(sock, ctx, mek, s, 'auto', `✅ *Added:* \`${short(trigger, 25)}\` ➜ ${short(response, 40)}\n_(Auto Reply is now 🟢 ON)_`);
    }

    if (['del', 'delete', 'remove'].includes(sub)) {
        const trigger = args.slice(1).join(' ').trim();
        if (!trigger) return ctx.reply(`❌ *Format:* ${p}autoreply del trigger`);
        const cur = await readSettings(jid);
        const before = cur.AUTO_REPLY_LIST || [];
        if (!before.some((x) => x && x.trigger && x.trigger.toLowerCase() === trigger.toLowerCase()))
            return ctx.reply(`❌ No trigger named *"${trigger}"* found.`);
        const s = await updateSettings(sock, ctx, jid, { $pull: { AUTO_REPLY_LIST: { trigger: new RegExp('^' + esc(trigger) + '$', 'i') } } });
        return sendPage(sock, ctx, mek, s, 'auto', `🗑️ *Removed:* ${short(trigger, 30)}`);
    }

    if (sub === 'clear') {
        const s = await updateSettings(sock, ctx, jid, { $set: { AUTO_REPLY_LIST: [] } });
        return sendPage(sock, ctx, mek, s, 'auto', '🗑️ *All triggers cleared.*');
    }

    const s = await readSettings(jid);
    return sendPage(sock, ctx, mek, s, 'auto');
});

// ───────────────────────── 7️⃣ CHANNEL AUTO-REACT ─────────────────────────
ownerCmd({ pattern: 'setchannel', alias: ['addchannel'], react: '📢', desc: 'Add a WhatsApp channel for auto-react' }, async (sock, mek, m, ctx) => {
    const input = ctx.args.join(' ').trim();
    if (!input) return ctx.reply(`❌ *Format:* ${ctx.prefix}setchannel <channel link / jid>\n\n📌 *Example:* ${ctx.prefix}setchannel https://whatsapp.com/channel/0029XXXXXXXX`);

    let channelJid = null;
    if (/whatsapp\.com\/channel\//i.test(input)) {
        const inviteId = (input.match(/channel\/([\w-]+)/) || [])[1];
        if (!inviteId) return ctx.reply('❌ *Invalid channel link.*');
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
    try { await sock.newsletterFollow(channelJid); } catch (_) {}
    return ctx.reply(`✅ *Channel added for Auto-React*\n\n\`${channelJid}\``);
});

ownerCmd({ pattern: 'delchannel', react: '📢', desc: 'Remove a channel from the auto-react list' }, async (sock, mek, m, ctx) => {
    const list = await Newsletter.find().sort({ addedAt: 1, _id: 1 }).lean();
    if (!list.length) return ctx.reply('❌ *Channel list is empty.*');
    const idx = parseInt(ctx.args[0], 10);
    if (!idx || idx < 1 || idx > list.length)
        return ctx.reply(`❌ *Format:* ${ctx.prefix}delchannel <number>\n\n${list.map((c, i) => `${i + 1}. ${c.jid}`).join('\n')}`);
    const target = list[idx - 1];
    await Newsletter.deleteOne({ jid: target.jid });
    return ctx.reply(`🗑️ *Removed channel:* ${target.jid}`);
});

ownerCmd({ pattern: 'channels', react: '📢', desc: 'List channels being auto-reacted to' }, async (sock, mek, m, ctx) => {
    const s = await readSettings(botJidOf(sock, ctx));
    return sendPage(sock, ctx, mek, s, 'channels');
});
