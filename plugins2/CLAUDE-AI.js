// plugins2/CLAUDE-AI.js — .claude  (supunofc.site claude-ai API via lib/supun-api.js)
const { cmd } = require('../command');
const supun = require('../lib/supun-api');

const AI_IMAGE_URL = 'https://files.catbox.moe/rtv1a4.jpg';

cmd({
    pattern: 'claude',
    alias: ['claudeai'],
    desc: 'Ask anything from Claude AI',
    category: 'ai',
    react: '🧠',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, prefix, pushname }) => {
    const p = prefix || '.';
    if (!q || !q.trim()) {
        return reply(`🤖 *CLAUDE AI ASSISTANT*\n\n❌ *කරුණාකර ඔබට විමසීමට අවශ්‍ය ප්‍රශ්නය ලබාදෙන්න.*\n\n*භාවිතය:*\n\`${p}claude <ඔබේ ප්‍රශ්නය>\`\n\n*උදාහරණ:*\n\`${p}claude What is the capital of Sri Lanka?\`\n\`${p}claude ශ්‍රී ලංකාවේ ඉතිහාසය ගැන කෙටියෙන් කියන්න.\``);
    }
    const question = q.trim().slice(0, 1500);
    try {
        await conn.sendMessage(from, { react: { text: '💭', key: mek.key } });
        let told = false;
        const answer = supun.cleanChat(await supun.claudeAi(question, {
            onRetry: () => { if (!told) { told = true; reply('⏳ *The AI server is busy — retrying, please wait…*').catch(() => {}); } }
        }), 3500);

        let caption = `╭━━━〔 *CLAUDE AI* 〕━━━╮\n`;
        caption += `┃ 👤 *Asked by:* ${pushname || 'User'}\n`;
        caption += `┃ 🔍 *Query:* ${question.length > 120 ? question.slice(0, 120) + '…' : question}\n`;
        caption += `╰━━━━━━━━━━━━━━━━━━━━━━╯\n\n`;
        caption += `📝 *Answer:*\n\n${answer}\n\n> ⚡ *Powered by ZETA MD*`;

        try {
            await conn.sendMessage(from, { image: { url: AI_IMAGE_URL }, caption }, { quoted: mek });
        } catch (_) {
            await conn.sendMessage(from, { text: caption }, { quoted: mek });       // image host down → still deliver the answer
        }
        return await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error('[claude] error:', e.message);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        return reply(`❌ *Claude AI error:* ${e.message || 'API error'}`);
    }
});
