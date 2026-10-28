// plugins2/REMOVE-BOT.js
// .removebot <number> [number2 ...] — bot dala inna number(s) MongoDB eken (+ WhatsApp linked device eken) ain karanawa.
// ✅ Menu eke pennanne na (dontAddCommandList + MENU.js HIDDEN_PATTERNS). Alias nathi.
// ✅ Platform owner (config.OWNER_NUMBER / OWNER_LID / ADMIN_NUMBERS) witharak use karanna puluwan.
//    NOTE: pair.js eke `isOwner` eka hama session ekakatama true wenawa (user ge own bot eke),
//    e nisa methana isOwner use karanne na — nathnam hama user kenekutama anith ayage bot delete karanna puluwan.

const { cmd } = require('../command');
const config = require('../config');

const digits = (v) => String(v || '').replace(/[^0-9]/g, '');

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

cmd({
    pattern: 'removebot',
    desc: 'Remove a bot number from MongoDB (owner only)',
    category: 'owner',
    react: '🗑️',
    dontAddCommandList: true,
    filename: __filename
},
async (conn, mek, m, { reply, senderNumber, sender, args }) => {
    try {
        // WhatsApp aluth accounts walin sender eka @lid widihata enawa — e nisa phone-number
        // (Alt/Pn) fields walinuth check karanawa.
        const k = mek?.key || {};
        const candidates = [
            senderNumber, sender, k.participant, k.participantAlt, k.participantPn,
            k.remoteJid, k.remoteJidAlt, k.senderPn, mek?.senderPn, m?.sender
        ].map(digits).filter(Boolean);
        const allowed = candidates.some(isPlatformOwner);

        // Owner nowana kenek unoth silent — eth console ekata log karanawa (debug walata)
        if (!allowed) {
            console.log(`[REMOVEBOT] denied | candidates=${[...new Set(candidates)].join(',')} | add your number/LID to OWNER_NUMBER / OWNER_LID / ADMIN_NUMBERS`);
            return;
        }

        const numbers = [...new Set((args || []).map(digits).filter(n => n.length >= 9))];
        if (!numbers.length) {
            return reply('❌ Number eka denna.\n\nExample:\n.removebot 94771234567\n.removebot 94771234567 94712345678');
        }
        if (numbers.length > 20) return reply('❌ Ekapara number 20ට වැඩිය ain karanna epa.');
        if (typeof global.removeBotSession !== 'function') return reply('❌ Remove function eka load wela na. Bot eka restart karanna.');

        const lines = [];
        for (const n of numbers) {
            try {
                const r = await global.removeBotSession(n);
                if (!r.found) lines.push(`⚠️ +${n} — MongoDB eke nathi`);
                else lines.push(`✅ +${n} — removed${r.wasActive ? ' (active bot eka unlink kala)' : ''}`);
            } catch (e) {
                lines.push(`❌ +${n} — ${e.message}`);
            }
        }
        await reply(`🗑️ *Remove Bot*\n\n${lines.join('\n')}`);
    } catch (e) {
        console.log('[REMOVEBOT ERROR]', e);
        reply('❌ Error: ' + e.message);
    }
});
