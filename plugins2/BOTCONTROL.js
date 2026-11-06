const config = require('../config');
const { cmd } = require('../command');

// ───────────── PLATFORM-OWNER ONLY ─────────────
// "Owner" here = OWNER_NUMBER / OWNER_LID in config.js (+ ADMIN_NUMBERS env) — NOT the person who paired
// their own number. Normal users are the owner of their own bot, but they can never use these commands.
const d = (x) => String(x || '').replace(/[^0-9]/g, '');

function isPlatformOwner(mek, ctx) {
    const k = (mek && mek.key) || {};
    const ids = [ctx.senderNumber, ctx.sender, k.participant, k.participantPn, k.participant_pn, k.participantAlt].filter(Boolean).map((x) => d(String(x).split('@')[0]));
    if (k.fromMe) ids.push(d(String(ctx.botNumber2 || ctx.botNumber || '').split('@')[0]));
    const check = global.isPlatformOwnerNumber;
    return typeof check === 'function' && ids.some((id) => id && check(id));
}
const ownerLink = () => (d(config.OWNER_NUMBER) ? `https://wa.me/${d(config.OWNER_NUMBER)}` : '');
const fmt = (n) => '+' + n;
const ICON = { online: '🟢', connecting: '🟡', offline: '🔴', stopped: '⛔' };

function guard(handler) {
    return async (sock, mek, m, ctx) => {
        try {
            if (!isPlatformOwner(mek, ctx)) return ctx.reply('❌ This command is only for the *bot owner*.');
            if (!global.botControl) return ctx.reply('❌ Bot control is not ready yet. Try again in a moment.');
            await handler(sock, mek, m, ctx, global.botControl);
        } catch (e) {
            console.error('[botcontrol cmd]', e);
            ctx.reply('❌ Error: ' + ((e && e.message) || e));
        }
    };
}

const USAGE = (p) => `🎛️ *BOT CONTROL* _(owner only)_

*${p}stopbot <number> [reason]* — stop a user's bot
*${p}startbot <number>* — start it again
*${p}startbot all* — start every stopped bot
*${p}restartbot <number>* — stop + start
*${p}botstatus <number>* — status + history
*${p}botlist [page]* — all bots

_Number can be 94771234567, +94 77 123 4567 or 0771234567._
_A stopped bot stays linked (no re-pairing) and stays stopped after server restarts._`;

// ───────────── STOP ─────────────
cmd({
    pattern: 'stopbot', alias: ['botstop', 'suspendbot'], react: '⛔', category: 'owner',
    desc: 'Owner: stop a user\'s bot by number', filename: __filename,
    dontAddCommandList: true   // ⬅ hidden from every menu
}, guard(async (sock, mek, m, ctx, bc) => {
    const { args, prefix, reply } = ctx;
    if (!args[0]) return reply(USAGE(prefix));
    const number = bc.normalizeNumber(args[0]);
    if (!number) return reply('❌ Invalid number. Example: *' + prefix + 'stopbot 94771234567*');
    const reason = args.slice(1).join(' ').trim().slice(0, 200);
    const by = d(String(ctx.sender || '').split('@')[0]);
    const selfTarget = d(String(ctx.botNumber2 || '').split('@')[0]) === number;

    if (selfTarget) await reply(`⛔ Stopping *${fmt(number)}* (this bot) … use *${prefix}startbot ${number}* from another bot to start it again.`);

    const notifyText = `⛔ *BOT STOPPED*\n\nඔබගේ bot එක owner විසින් නවත්වා ඇත.\nYour bot has been stopped by the owner.` +
        (reason ? `\n\n*Reason:* ${reason}` : '') + (ownerLink() ? `\n\n📞 Contact: ${ownerLink()}` : '');
    const r = await bc.stop(number, { by, reason, notifyText });
    if (selfTarget && r.ok) return;

    const msg = {
        BAD_NUMBER: '❌ Invalid number.',
        PROTECTED: `🛡️ *${fmt(number)}* is an owner number — protected, cannot be stopped.`,
        NOT_FOUND: `❌ No bot found for *${fmt(number)}*.`,
        ALREADY_STOPPED: `ℹ️ *${fmt(number)}* is already stopped.`,
        BUSY: '⏳ Another action is running for this number. Try again in a few seconds.'
    }[r.code];
    if (msg) return reply(msg);
    return reply(`⛔ *BOT STOPPED*\n\n▸ Number: *${fmt(number)}*\n▸ Was online: ${r.wasOnline ? 'yes' : 'no'}\n▸ User notified: ${r.notified ? '✅' : '—'}\n` +
        `▸ Saved permanently: ${r.persisted ? '✅' : '⚠️ no (database offline — will resume after a server restart)'}\n` + (reason ? `▸ Reason: ${reason}\n` : '') +
        `\nStart again: *${prefix}startbot ${number}*`);
}));

// ───────────── START ─────────────
cmd({
    pattern: 'startbot', alias: ['botstart', 'resumebot'], react: '▶️', category: 'owner',
    desc: 'Owner: start a stopped bot by number (or "all")', filename: __filename,
    dontAddCommandList: true   // ⬅ hidden from every menu
}, guard(async (sock, mek, m, ctx, bc) => {
    const { args, prefix, reply } = ctx;
    if (!args[0]) return reply(USAGE(prefix));
    const by = d(String(ctx.sender || '').split('@')[0]);
    const notifyText = '✅ *BOT STARTED*\n\nඔබගේ bot එක නැවත ක්‍රියාත්මක කරන ලදී.\nYour bot has been started again by the owner.';

    if (String(args[0]).toLowerCase() === 'all') {
        const ids = bc.suspendedIds();
        if (!ids.length) return reply('ℹ️ No stopped bots.');
        await reply(`▶️ Starting *${ids.length}* bot(s) one by one … I will report when done.`);
        let ok = 0; const failed = [];
        for (const id of ids) {
            const r = await bc.start(id.replace('dina_', ''), { by, notifyText, waitMs: 20000 });
            if (r.ok) ok++; else failed.push(id.replace('dina_', '') + ' (' + r.code + ')');
            await new Promise((x) => setTimeout(x, 3000));
        }
        return reply(`▶️ *Done* — started ${ok}/${ids.length}` + (failed.length ? `\n❌ Failed:\n${failed.join('\n')}` : ''));
    }

    const number = bc.normalizeNumber(args[0]);
    if (!number) return reply('❌ Invalid number. Example: *' + prefix + 'startbot 94771234567*');
    await reply(`⏳ Starting *${fmt(number)}* …`);
    const r = await bc.start(number, { by, notifyText });
    const msg = {
        NOT_FOUND: `❌ No bot found for *${fmt(number)}* (never paired or deleted).`,
        ALREADY_RUNNING: `ℹ️ *${fmt(number)}* is already running${r.connected ? ' and online 🟢' : ' (connecting 🟡)'}.`,
        BUSY: '⏳ Another action is running for this number. Try again in a few seconds.',
        START_FAILED: `❌ Could not start: ${r.error || 'unknown error'}`
    }[r.code];
    if (msg) return reply(msg);
    return reply(r.connected
        ? `▶️ *BOT STARTED*\n\n▸ Number: *${fmt(number)}*\n▸ Status: 🟢 online`
        : `▶️ Start requested for *${fmt(number)}* — still connecting 🟡. Check with *${prefix}botstatus ${number}*`);
}));

// ───────────── RESTART ─────────────
cmd({
    pattern: 'restartbot', alias: ['botrestart'], react: '🔄', category: 'owner',
    desc: 'Owner: restart a user\'s bot by number', filename: __filename,
    dontAddCommandList: true   // ⬅ hidden from every menu
}, guard(async (sock, mek, m, ctx, bc) => {
    const { args, prefix, reply } = ctx;
    if (!args[0]) return reply(USAGE(prefix));
    const number = bc.normalizeNumber(args[0]);
    if (!number) return reply('❌ Invalid number.');
    if (d(String(ctx.botNumber2 || '').split('@')[0]) === number) return reply('❌ You cannot restart the bot you are chatting with. Use another bot or ' + prefix + 'restart.');
    await reply(`🔄 Restarting *${fmt(number)}* …`);
    const r = await bc.restart(number, { by: d(String(ctx.sender || '').split('@')[0]) });
    if (!r.ok) return reply(`❌ Failed: ${r.code}`);
    return reply(r.connected ? `✅ *${fmt(number)}* restarted — 🟢 online` : `⏳ *${fmt(number)}* restarted — still connecting 🟡`);
}));

// ───────────── STATUS ─────────────
cmd({
    pattern: 'botstatus', alias: ['botstat'], react: '📊', category: 'owner',
    desc: 'Owner: status of one bot by number', filename: __filename,
    dontAddCommandList: true   // ⬅ hidden from every menu
}, guard(async (sock, mek, m, ctx, bc) => {
    const { args, prefix, reply } = ctx;
    if (!args[0]) return reply(USAGE(prefix));
    const s = await bc.status(args[0]);
    if (!s) return reply('❌ Invalid number.');
    if (!s.exists) return reply(`❌ No bot found for *${fmt(s.number)}*.`);
    const c = s.control || {};
    const hist = (c.history || []).slice(-5).reverse().map((h) =>
        `• ${h.action} — ${new Date(h.at).toISOString().replace('T', ' ').slice(0, 16)} UTC${h.by ? ' by ' + h.by : ''}${h.reason ? ' (' + h.reason + ')' : ''}`).join('\n');
    return reply(`📊 *BOT STATUS*\n\n▸ Number: *${fmt(s.number)}*\n▸ State: ${ICON[s.state]} *${s.state}*${s.name ? `\n▸ Name: ${s.name}` : ''}` +
        (s.state === 'stopped' && c.at ? `\n▸ Stopped: ${new Date(c.at).toISOString().replace('T', ' ').slice(0, 16)} UTC${c.reason ? `\n▸ Reason: ${c.reason}` : ''}` : '') +
        (hist ? `\n\n*Recent actions*\n${hist}` : ''));
}));

// ───────────── LIST ─────────────
cmd({
    pattern: 'botlist', alias: ['bots', 'allbots'], react: '📋', category: 'owner',
    desc: 'Owner: list all bots and their state', filename: __filename,
    dontAddCommandList: true   // ⬅ hidden from every menu
}, guard(async (sock, mek, m, ctx, bc) => {
    const { args, prefix, reply } = ctx;
    const rows = await bc.list();
    if (!rows.length) return reply('ℹ️ No bots found.');
    const count = (s) => rows.filter((r) => r.state === s).length;
    const PER = 30;
    const pages = Math.ceil(rows.length / PER);
    const page = Math.min(pages, Math.max(1, parseInt(args[0], 10) || 1));
    const slice = rows.slice((page - 1) * PER, page * PER);
    return reply(`📋 *ALL BOTS* (${rows.length})\n🟢 ${count('online')}  🟡 ${count('connecting')}  🔴 ${count('offline')}  ⛔ ${count('stopped')}\n\n` +
        slice.map((r, i) => `${(page - 1) * PER + i + 1}. ${ICON[r.state]} ${fmt(r.number)}${r.name ? ' — ' + r.name : ''}`).join('\n') +
        (pages > 1 ? `\n\n_Page ${page}/${pages} — ${prefix}botlist ${Math.min(pages, page + 1)}_` : ''));
}));
