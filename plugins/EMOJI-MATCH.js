// ═══════════════════════════════════════════════════════════════
//  💞 EMOJI MATCH — plugins/EMOJI-MATCH.js
//  .emojimatch 🐱 🐶     (also: .emojimatch 🐱+🐶 / .emix 🐱🐶)
//  Uses: https://isanka-api.vercel.app/api/emoji/mix?a=..&b=..
//  (plugins2/EMOJIMIX.js already owns ".emojimix", so this one is ".emojimatch")
// ═══════════════════════════════════════════════════════════════
const axios = require('axios');
const { cmd } = require('../command');

const API_URL = 'https://isanka-api.vercel.app/api/emoji/mix';
const API_KEY = process.env.ISANKA_API_KEY || 'af';

// split text into emoji "characters" (handles ❤️, 👨‍💻, skin tones, etc.)
function extractEmojis(text) {
    const str = String(text || '');
    const parts = typeof Intl !== 'undefined' && Intl.Segmenter
        ? [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(str)].map((x) => x.segment)
        : str.match(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*/gu) || [];
    return parts.filter((x) => /\p{Extended_Pictographic}/u.test(x));
}

const bar = (n) => {
    const filled = Math.max(0, Math.min(10, Math.round((Number(n) || 0) / 10)));
    return '▰'.repeat(filled) + '▱'.repeat(10 - filled);
};

cmd({
    pattern: 'emojimatch',
    alias: [''],
    react: '💞',
    desc: 'Check the chemistry between two emojis',
    category: 'fun',
    filename: __filename
}, async (sock, mek, m, ctx) => {
    const { from, prefix, args } = ctx;
    const reply = typeof ctx.reply === 'function' ? ctx.reply : (t) => sock.sendMessage(from, { text: t }, { quoted: mek });
    try {
        const emojis = extractEmojis((args || []).join(' '));
        if (emojis.length !== 2)
            return reply(`❌ *Give exactly 2 emojis.*\n\n📌 *Example:* ${prefix || '.'}emojimatch 🐱 🐶`);

        const [a, b] = emojis;
        const { data } = await axios.get(API_URL, {
            params: { a, b },
            headers: { 'x-api-key': API_KEY },
            timeout: 15000
        });
        if (!data || data.status !== true) return reply('❌ *The emoji API could not mix those two.* Try other emojis.');

        const mix = data.mix || {};
        const lines = [
            '╭━━〔 💞 *ᴇᴍᴏᴊɪ ᴍᴀᴛᴄʜ* 〕━━╮',
            '',
            `${data.a.emoji} *${data.a.name}* _(${data.a.category})_`,
            `${data.b.emoji} *${data.b.name}* _(${data.b.category})_`,
            '',
            `📊 *Chemistry:* ${data.chemistry}%`,
            bar(data.chemistry),
            `🏷️ *Verdict:* ${data.verdict}`,
            `🧬 *Fusion:* ${data.name_fusion}`
        ];
        if (Array.isArray(data.shared_keywords) && data.shared_keywords.length)
            lines.push(`🔗 *Shared:* ${data.shared_keywords.join(', ')}`);
        lines.push('', `${mix.with_heart || ''}   ${mix.with_plus || ''}`, mix.sparkle || '');
        if (Array.isArray(data.related) && data.related.length)
            lines.push('', `🔀 *Related:* ${data.related.join(' ')}`);
        lines.push('', `_${data.creator || 'Owner by Isanka Malith'}_`);

        return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: mek });
    } catch (e) {
        console.error('[EMOJI-MATCH]', e && e.message);
        const code = e && e.response && e.response.status;
        if (code === 401 || code === 403) return reply('⚠️ *API key rejected.* Check ISANKA_API_KEY.');
        if (code === 429) return reply('⚠️ *Too many requests.* Try again in a moment.');
        return reply('⚠️ *Emoji API is not responding.* Try again later.');
    }
});
