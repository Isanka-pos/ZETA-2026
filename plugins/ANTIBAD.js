const { cmd } = require('../command');
const { service, idNum, prep } = require('../lib/antibad');

const MODE_INFO = {
    warn: 'delete + warning, kick at the warn limit',
    delete: 'delete only (no warnings, no kick)',
    kick: 'delete + kick immediately'
};
const mask = (w) => (w && w.length > 1 ? w[0] + '*'.repeat(Math.min(w.length - 1, 5)) : '*');

const HELP = (p) => `🛡️ *ANTI BAD WORDS — help*

*${p}antibad on / off* — enable / disable in this group
*${p}antibad default* — follow the bot-wide setting
*${p}antibad mode warn|delete|kick*
*${p}antibad limit 3* — warnings before kick (1-10)
*${p}antibad add word1, word2* — extra words
   _prefix_ \`=word\` exact word only, \`*word\` anywhere inside, or a phrase with spaces
*${p}antibad del word* — remove an extra word
*${p}antibad allow word* / *unallow word* — never flag this word
*${p}antibad list* — extra + allowed words
*${p}antibad test <text>* — check a text
*${p}antibad warns* — members with warnings
*${p}antibad reset @user* (or reply) / *reset all*

_Admins and the bot owner are never punished. The bot must be a group admin._`;

cmd({
    pattern: 'antibad',
    alias: ['badword', 'badwords', 'abw'],
    react: '🛡️',
    desc: 'Anti bad words for this group (on/off, mode, words, warns)',
    category: 'group',
    filename: __filename
}, async (sock, mek, m, ctx) => {
    const { from, isGroup, isOwner, sender, participants, args, prefix, reply } = ctx;
    try {
        if (!isGroup) return reply('❌ Use this command inside a group.');
        const senderAdmin = service.isSenderAdmin(mek, sender, participants);
        if (!isOwner && !senderAdmin) return reply('❌ Only group admins can use this command.');

        const botId = idNum(ctx.botNumber2);
        const settings = (global.settingsCache && global.settingsCache.get(botId + '@s.whatsapp.net')) || {};
        const sub = (args[0] || 'status').toLowerCase();
        const rest = args.slice(1).join(' ').trim();
        const doc = await service.getGroup(botId, from);
        const botAdmin = service.isBotAdmin(sock, participants);

        if (sub === 'status' || sub === 'info') {
            const eff = service.effective(doc, settings);
            const src = doc.enabled === null || doc.enabled === undefined ? ' _(bot-wide setting)_' : '';
            return reply(`🛡️ *ANTI BAD WORDS*\n\n` +
                `▸ Status: ${eff.enabled ? '✅ ON' : '❌ OFF'}${src}\n` +
                `▸ Mode: *${eff.mode}* — ${MODE_INFO[eff.mode]}\n` +
                `▸ Warn limit: *${eff.limit}*\n` +
                `▸ Extra words: ${eff.custom.length}   ▸ Allowed words: ${eff.allow.length}\n` +
                `▸ Bot is admin: ${botAdmin ? '✅' : '❌ (required!)'}\n\n_${prefix}antibad help_`);
        }
        if (sub === 'help') return reply(HELP(prefix));

        if (['on', 'enable', 'off', 'disable', 'default', 'inherit'].includes(sub)) {
            const val = ['on', 'enable'].includes(sub) ? true : (['off', 'disable'].includes(sub) ? false : null);
            await service.updateGroup(botId, from, { enabled: val });
            if (val === true) return reply('✅ Anti Bad Words is now *ON* in this group.' + (botAdmin ? '' : '\n⚠️ I am not a group admin yet — make me admin so I can delete messages.'));
            if (val === false) return reply('❌ Anti Bad Words is now *OFF* in this group.');
            return reply('♻️ This group now follows the bot-wide Anti Bad Words setting.');
        }
        if (sub === 'mode') {
            const v = (args[1] || '').toLowerCase();
            if (!service.MODES.includes(v)) return reply(`❌ Use: ${prefix}antibad mode warn | delete | kick\n\n▸ warn — ${MODE_INFO.warn}\n▸ delete — ${MODE_INFO.delete}\n▸ kick — ${MODE_INFO.kick}`);
            await service.updateGroup(botId, from, { mode: v });
            return reply(`✅ Mode: *${v}* — ${MODE_INFO[v]}`);
        }
        if (sub === 'limit') {
            const n = parseInt(args[1], 10);
            if (!Number.isInteger(n) || n < 1 || n > 10) return reply(`❌ Use: ${prefix}antibad limit 3  (1-10)`);
            await service.updateGroup(botId, from, { limit: n });
            return reply(`✅ Members are removed after *${n}* warning(s).`);
        }
        if (sub === 'add' || sub === 'allow') {
            const list = service.splitWords(rest);
            if (!list.length) return reply(`❌ Use: ${prefix}antibad ${sub} word1, word2`);
            if (list.some((w) => w.length > 40)) return reply('❌ A word is too long (max 40 characters).');
            const key = sub === 'add' ? 'words' : 'allow';
            const merged = [...new Set([...(doc[key] || []), ...list])];
            if (merged.length > 300) return reply('❌ Too many words (max 300).');
            await service.updateGroup(botId, from, { [key]: merged });
            return reply(`✅ ${sub === 'add' ? 'Added' : 'Allowed'}: ${list.length} word(s). Total: ${merged.length}`);
        }
        if (sub === 'del' || sub === 'remove' || sub === 'unallow') {
            const list = service.splitWords(rest).map((w) => prep(w));
            if (!list.length) return reply(`❌ Use: ${prefix}antibad ${sub} word`);
            const key = sub === 'unallow' ? 'allow' : 'words';
            const before = doc[key] || [];
            const after = before.filter((w) => !list.includes(prep(w)) && !list.includes(prep(w.replace(/^[=*]/, ''))));
            await service.updateGroup(botId, from, { [key]: after });
            return reply(before.length === after.length ? '⚠️ Nothing matched in the list.' : `✅ Removed ${before.length - after.length} word(s).`);
        }
        if (sub === 'list') {
            return reply(`🛡️ *Extra words (${(doc.words || []).length}):*\n${(doc.words || []).join(', ') || '—'}\n\n` +
                `✅ *Allowed words (${(doc.allow || []).length}):*\n${(doc.allow || []).join(', ') || '—'}\n\n_Built-in English / Singlish / Sinhala / Tamil lists are always active._`);
        }
        if (sub === 'test') {
            if (!rest) return reply(`❌ Use: ${prefix}antibad test <text>`);
            const eff = service.effective(doc, settings);
            const hit = service.detect(rest, { custom: eff.custom, allow: eff.allow });
            return reply(hit ? `🚫 *Would be removed* (rule: ${mask(hit.word)})` : '✅ *Clean* — would not be touched.');
        }
        if (sub === 'warns' || sub === 'warnings') {
            const rows = await service.listWarns(botId, from);
            if (!rows.length) return reply('✅ Nobody has warnings in this group.');
            const eff = service.effective(doc, settings);
            return conn_send(sock, from, mek, `⚠️ *Warnings*\n\n` + rows.map((r) => `▸ @${r.userId} — ${r.n}/${eff.limit}`).join('\n'), rows.map((r) => r.userId + '@s.whatsapp.net'));
        }
        if (sub === 'reset' || sub === 'clear') {
            if ((args[1] || '').toLowerCase() === 'all') { await service.clearAll(botId, from); return reply('♻️ All warnings cleared for this group.'); }
            const ci = (mek.message && mek.message.extendedTextMessage && mek.message.extendedTextMessage.contextInfo) || {};
            const targets = [...(ci.mentionedJid || []), ...(ci.participant ? [ci.participant] : [])];
            if (!targets.length) return reply(`❌ Mention a member, reply to their message, or use *${prefix}antibad reset all*`);
            for (const t of targets) await service.clearStrikes(botId, from, idNum(t));
            return reply(`♻️ Warnings cleared for ${targets.length} member(s).`);
        }
        return reply(HELP(prefix));
    } catch (e) {
        console.error('[antibad cmd]', e);
        reply('❌ Error: ' + ((e && e.message) || e));
    }
});

function conn_send(sock, from, mek, text, mentions) {
    return sock.sendMessage(from, { text, mentions }, { quoted: mek });
}
