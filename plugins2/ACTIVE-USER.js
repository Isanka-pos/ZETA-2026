// plugins2/ACTIVE-USERS.js
// .activeusers — bot ekata dan connect wela inna (active) users/sessions balanna.
// ✅ Menu eke pennanne na (dontAddCommandList + MENU.js HIDDEN_PATTERNS)
// ✅ Platform owner (config.OWNER_NUMBER / OWNER_LID) witharak use karanna puluwan.
//    NOTE: pair.js eke `isOwner` eka hama session ekakatama true wenawa (isMe), e nisa
//    methana use karanne na — nathnam hama user kenekutama anith ayage numbers penna.
// ℹ️ pair.js wenas karanna one na — local /active endpoint eken data ganna.

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

const PORT = process.env.PORT || 3000;
const PAGE_SIZE = 40; // eka message ekakata pennana numbers gana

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

async function fetchActive() {
    const { data } = await axios.get(`http://127.0.0.1:${PORT}/active`, { timeout: 8000 });
    if (!data || !Array.isArray(data.active_numbers)) throw new Error('Invalid /active response');
    return data.active_numbers.map(digits).filter(Boolean);
}

cmd({
    pattern: 'activeusers',
    alias: ['au'],
    desc: 'Active bot users list (owner only, hidden)',
    category: 'owner',
    react: '📊',
    dontAddCommandList: true,
    filename: __filename
},
async (conn, mek, m, { reply, senderNumber, args }) => {
    try {
        // Owner nowana kenek unoth silent — command eka thiyenawa kiyala danenna epa
        if (!isPlatformOwner(senderNumber)) return;

        const numbers = await fetchActive();
        const total = numbers.length;

        if (!total) return reply('📊 දැනට active users කවුරුත් නැහැ.');

        const mask = String(args?.[0] || '').toLowerCase() === 'mask';
        const page = Math.max(1, parseInt(mask ? args?.[1] : args?.[0]) || 1);
        const pages = Math.ceil(total / PAGE_SIZE);
        const p = Math.min(page, pages);
        const slice = numbers.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);

        const fmt = (n) => mask ? `${n.slice(0, 5)}•••${n.slice(-3)}` : `+${n}`;
        const lines = slice.map((n, i) => `${(p - 1) * PAGE_SIZE + i + 1}. ${fmt(n)}`).join('\n');

        const text =
`╭━━━━━━━━━━━━━━━━━━╮
┃ 📊 *ACTIVE USERS*
╰━━━━━━━━━━━━━━━━━━╯

🟢 *Total active:* ${total}
📄 *Page:* ${p}/${pages}

${lines}
${p < pages ? `\n➡️ ඊළඟ page: *.activeusers ${mask ? 'mask ' : ''}${p + 1}*` : ''}
_Tip: *.activeusers mask* — numbers hide කරලා බලන්න_`;

        return reply(text);
    } catch (e) {
        console.error('[activeusers Error]', e.message || e);
        return reply(`❌ Active users ගන්න බැරි වුණා: ${e.message || e}`);
    }
});
