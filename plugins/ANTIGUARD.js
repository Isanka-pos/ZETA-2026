const { cmd } = require('../command');
const { service } = require('../lib/antiguard');

const MODE_INFO = {
    delete: 'delete only (no warnings, no kick)',
    warn: 'delete + warning, kick at the warn limit',
    kick: 'delete + kick immediately'
};
const idNum = service.idNum;

// ───────────── shared helpers ─────────────
async function guard(sock, mek, ctx) {
    const { from, isGroup, isOwner, sender, participants, reply } = ctx;
    if (!isGroup) { reply('❌ Use this command inside a group.'); return null; }
    if (!isOwner && !service.isSenderAdmin(mek, sender, participants)) { reply('❌ Only group admins can use this command.'); return null; }
    const botId = idNum(ctx.botNumber2);
    const settings = (global.settingsCache && global.settingsCache.get(botId + '@s.whatsapp.net')) || {};
    const doc = await service.getGroup(botId, from);
    return { botId, settings, doc, botAdmin: service.isBotAdmin(sock, participants) };
}

function targets(mek) {
    const ci = (mek.message && mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo) || {};
    return [...(ci.mentionedJid || []), ...(ci.participant ? [ci.participant] : [])];
}

// Handles on/off/default/mode/limit — common to both features. Returns true if handled.
async function commonSub(sub, args, c, ctx, f) {
    const { from, reply, prefix } = ctx;
    const name = f.name;
    if (['on', 'enable', 'off', 'disable', 'default', 'inherit'].includes(sub)) {
        const val = ['on', 'enable'].includes(sub) ? true : (['off', 'disable'].includes(sub) ? false : null);
        await service.updateGroup(c.botId, from, { [f.on]: val });
        if (val === true) await reply(`✅ ${name} is now *ON* in this group.` + (c.botAdmin ? '' : '\n⚠️ I am not a group admin yet — make me admin so I can delete messages.'));
        else if (val === false) await reply(`❌ ${name} is now *OFF* in this group.`);
        else await reply(`♻️ This group now follows the bot-wide ${name} setting.`);
        return true;
    }
    if (sub === 'mode') {
        const v = (args[1] || '').toLowerCase();
        if (!service.MODES.includes(v)) {
            await reply(`❌ Use: ${prefix}${f.cmd} mode delete | warn | kick\n\n▸ delete — ${MODE_INFO.delete}\n▸ warn — ${MODE_INFO.warn}\n▸ kick — ${MODE_INFO.kick}`);
            return true;
        }
        await service.updateGroup(c.botId, from, { [f.mode]: v });
        await reply(`✅ Mode: *${v}* — ${MODE_INFO[v]}`);
        return true;
    }
    if (sub === 'limit') {
        const n = parseInt(args[1], 10);
        if (!Number.isInteger(n) || n < 1 || n > 10) { await reply(`❌ Use: ${prefix}${f.cmd} limit 3  (1-10)`); return true; }
        await service.updateGroup(c.botId, from, { [f.limit]: n });
        await reply(`✅ Members are removed after *${n}* warning(s) (only in warn mode).`);
        return true;
    }
    if (sub === 'reset' || sub === 'clear') {
        if ((args[1] || '').toLowerCase() === 'all') { await service.clearAll(f.key, c.botId, from); await reply('♻️ All warnings cleared for this group.'); return true; }
        const t = targets(ctx.mek);
        if (!t.length) { await reply(`❌ Mention a member, reply to their message, or use *${prefix}${f.cmd} reset all*`); return true; }
        for (const x of t) await service.clearStrikes(f.key, c.botId, from, idNum(x));
        await reply(`♻️ Warnings cleared for ${t.length} member(s).`);
        return true;
    }
    return false;
}

// ───────────── .antibot ─────────────
const BOT_HELP = (p) => `🤖 *ANTI BOT — help*

Deletes messages sent by *other WhatsApp bots* in this group.

*${p}antibot on / off* — enable / disable in this group
*${p}antibot default* — follow the bot-wide setting
*${p}antibot mode delete|warn|kick*
*${p}antibot limit 3* — warnings before kick (warn mode)
*${p}antibot strict on|off* — also flag newer Baileys IDs (3EB0…, 40 chars)
*${p}antibot prefix add XXXX* / *prefix del XXXX* / *prefix list* — flag bots by message-ID prefix
*${p}antibot allow @user* / *unallow @user* — never punish this number (e.g. your own other bot)
*${p}antibot id* — reply to a message to see its ID (use it to check bots / test false positives)
*${p}antibot reset @user* / *reset all*

_Detection is based on the message ID pattern, which is a heuristic, not a guarantee. Admins and the bot owner are never punished. The bot must be a group admin._`;

cmd({
    pattern: 'antibot',
    alias: ['antibots', 'ab'],
    react: '🤖',
    desc: 'Anti Bot: remove messages from other WhatsApp bots (on/off, mode, allow)',
    category: 'group',
    filename: __filename
}, async (sock, mek, m, ctx) => {
    const { from, args, prefix, reply } = ctx;
    ctx.mek = mek;
    try {
        const c = await guard(sock, mek, ctx);
        if (!c) return;
        const f = { key: 'bot', cmd: 'antibot', name: 'Anti Bot', on: 'botOn', mode: 'botMode', limit: 'botLimit' };
        const sub = (args[0] || 'status').toLowerCase();

        if (sub === 'status' || sub === 'info') {
            const e = service.effective(c.doc, 'bot', c.settings);
            const src = c.doc.botOn === null || c.doc.botOn === undefined ? ' _(bot-wide setting)_' : '';
            return reply(`🤖 *ANTI BOT*\n\n` +
                `▸ Status: ${e.enabled ? '✅ ON' : '❌ OFF'}${src}\n` +
                `▸ Mode: *${e.mode}* — ${MODE_INFO[e.mode]}\n` +
                `▸ Warn limit: *${e.limit}*\n` +
                `▸ Strict (3EB0 IDs): ${e.strict ? '✅' : '❌'}\n` +
                `▸ Extra ID prefixes: ${e.prefixes.length}   ▸ Allowed numbers: ${e.allow.length}\n` +
                `▸ Bot is admin: ${c.botAdmin ? '✅' : '❌ (required!)'}\n\n_${prefix}antibot help_`);
        }
        if (sub === 'help') return reply(BOT_HELP(prefix));
        if (await commonSub(sub, args, c, ctx, f)) return;

        if (sub === 'strict') {
            const v = (args[1] || '').toLowerCase();
            if (!['on', 'off'].includes(v)) return reply(`❌ Use: ${prefix}antibot strict on|off`);
            await service.updateGroup(c.botId, from, { botStrict: v === 'on' });
            return reply(v === 'on'
                ? '✅ Strict ON — newer Baileys-style IDs (3EB0 + 40 chars) are flagged too.\n⚠️ Test with *' + prefix + 'antibot id* on a normal member\'s message first, and prefer *delete* mode until you are sure.'
                : '✅ Strict OFF — only classic Baileys IDs (BAE5…) and your custom prefixes are flagged.');
        }
        if (sub === 'prefix') {
            const op = (args[1] || 'list').toLowerCase();
            const val = (args[2] || '').toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
            const cur = c.doc.botPrefixes || [];
            if (op === 'list') return reply(`🤖 *Extra ID prefixes (${cur.length}):*\n${cur.join(', ') || '—'}`);
            if (!val || val.length < 3 || val.length > 20) return reply(`❌ Use: ${prefix}antibot prefix add|del XXXX  (3-20 chars of A-Z, 0-9)`);
            if (op === 'add') {
                if (cur.length >= 30) return reply('❌ Too many prefixes (max 30).');
                await service.updateGroup(c.botId, from, { botPrefixes: [...new Set([...cur, val])] });
                return reply(`✅ Added prefix *${val}*.`);
            }
            if (op === 'del' || op === 'remove') {
                await service.updateGroup(c.botId, from, { botPrefixes: cur.filter((x) => x !== val) });
                return reply(`✅ Removed prefix *${val}*.`);
            }
            return reply(`❌ Use: ${prefix}antibot prefix add|del|list`);
        }
        if (sub === 'allow' || sub === 'unallow') {
            const t = targets(mek).map(idNum);
            const typed = (args[1] || '').replace(/\D/g, '');
            if (!t.length && typed.length >= 7) t.push(typed);
            if (!t.length) return reply(`❌ Mention a number, reply to its message, or: ${prefix}antibot ${sub} 947xxxxxxxx`);
            const cur = c.doc.botAllow || [];
            const next = sub === 'allow' ? [...new Set([...cur, ...t])] : cur.filter((x) => !t.includes(x));
            if (next.length > 100) return reply('❌ Too many allowed numbers (max 100).');
            await service.updateGroup(c.botId, from, { botAllow: next });
            return reply(sub === 'allow' ? `✅ ${t.length} number(s) allowed.` : `✅ ${t.length} number(s) removed from the allow list.`);
        }
        if (sub === 'allowed') return reply(`✅ *Allowed numbers (${(c.doc.botAllow || []).length}):*\n${(c.doc.botAllow || []).join(', ') || '—'}`);
        if (sub === 'id') {
            const ci = (mek.message && mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo) || {};
            if (!ci.stanzaId) return reply(`❌ Reply to a message with *${prefix}antibot id*`);
            const e = service.effective(c.doc, 'bot', c.settings);
            const { detectBot } = require('../lib/antiguard');
            const why = detectBot({ key: { id: ci.stanzaId } }, e);
            return reply(`🆔 Message ID: \`${ci.stanzaId}\`\n▸ Length: ${ci.stanzaId.length}\n▸ Would be flagged: ${why ? '🚫 yes (' + why + ')' : '✅ no'}`);
        }
        return reply(BOT_HELP(prefix));
    } catch (e) {
        console.error('[antibot cmd]', e);
        reply('❌ Error: ' + ((e && e.message) || e));
    }
});

// ───────────── .antiforward ─────────────
const FWD_HELP = (p) => `↪️ *ANTI FORWARD — help*

Deletes *forwarded* messages from members in this group.

*${p}antiforward on / off* — enable / disable in this group
*${p}antiforward default* — follow the bot-wide setting
*${p}antiforward mode delete|warn|kick*
*${p}antiforward limit 3* — warnings before kick (warn mode)
*${p}antiforward score 1|5* — 1 = any forwarded message, 5 = only "forwarded many times"
*${p}antiforward reset @user* / *reset all*

_Admins and the bot owner are never punished. The bot must be a group admin. Forwards from WhatsApp Channels count as forwarded too._`;

cmd({
    pattern: 'antiforward',
    alias: ['antiforwards', 'antifwd', 'af'],
    react: '↪️',
    desc: 'Anti Forward: remove forwarded messages (on/off, mode, score)',
    category: 'group',
    filename: __filename
}, async (sock, mek, m, ctx) => {
    const { from, args, prefix, reply } = ctx;
    ctx.mek = mek;
    try {
        const c = await guard(sock, mek, ctx);
        if (!c) return;
        const f = { key: 'fwd', cmd: 'antiforward', name: 'Anti Forward', on: 'fwdOn', mode: 'fwdMode', limit: 'fwdLimit' };
        const sub = (args[0] || 'status').toLowerCase();

        if (sub === 'status' || sub === 'info') {
            const e = service.effective(c.doc, 'fwd', c.settings);
            const src = c.doc.fwdOn === null || c.doc.fwdOn === undefined ? ' _(bot-wide setting)_' : '';
            return reply(`↪️ *ANTI FORWARD*\n\n` +
                `▸ Status: ${e.enabled ? '✅ ON' : '❌ OFF'}${src}\n` +
                `▸ Mode: *${e.mode}* — ${MODE_INFO[e.mode]}\n` +
                `▸ Warn limit: *${e.limit}*\n` +
                `▸ Score: *${e.score}* (${e.score >= 5 ? 'only "forwarded many times"' : 'any forwarded message'})\n` +
                `▸ Bot is admin: ${c.botAdmin ? '✅' : '❌ (required!)'}\n\n_${prefix}antiforward help_`);
        }
        if (sub === 'help') return reply(FWD_HELP(prefix));
        if (await commonSub(sub, args, c, ctx, f)) return;

        if (sub === 'score') {
            const n = parseInt(args[1], 10);
            if (![1, 5].includes(n)) return reply(`❌ Use: ${prefix}antiforward score 1  (any forward)  or  score 5  (only "forwarded many times")`);
            await service.updateGroup(c.botId, from, { fwdScore: n });
            return reply(n === 1 ? '✅ Every forwarded message will be removed.' : '✅ Only messages marked "forwarded many times" will be removed.');
        }
        return reply(FWD_HELP(prefix));
    } catch (e) {
        console.error('[antiforward cmd]', e);
        reply('❌ Error: ' + ((e && e.message) || e));
    }
});
