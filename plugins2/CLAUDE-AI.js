// plugins/claude.js

const { cmd } = require('../command');
const axios = require('axios');

// Claude Haiku AI API Configuration
const API_TOKEN = 'aWK0z4';
const BASE_URL = 'https://whiteshadow-x-api.onrender.com/api/ai/claude-haiku';

// පිළිතුර සමඟ යවන Photo URL එක
const AI_IMAGE_URL = 'https://files.catbox.moe/rtv1a4.jpg';

cmd({
    pattern: 'claude',
    desc: 'Ask anything from Claude Haiku AI with real-time web search support and photo response',
    category: 'ai',
    react: '🧠',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, prefix, pushname }) => {
    try {
        // Validation check for input query
        if (!q) {
            return reply(`🤖 *CLAUDE HAIKU AI ASSISTANT*\n\n❌ *කරුණාකර ඔබට විමසීමට අවශ්‍ය ප්‍රශ්නය ලබාදෙන්න.*\n\n*භාවිතය:* \n\`${prefix || '.'}claude <ඔබේ ප්‍රශ්නය>\`\n\n*උදාහරණ:* \n\`${prefix || '.'}claude What is the latest news in Sri Lanka?\`\n\`${prefix || '.'}claude ශ්‍රී ලංකාවේ ඉතිහාසය ගැන කෙටියෙන් කියන්න.\``);
        }

        // Send thinking reaction
        await conn.sendMessage(from, { react: { text: '💭', key: mek.key } });

        // Call the Claude Haiku API
        const apiUrl = `${BASE_URL}?text=${encodeURIComponent(q)}&needSearch=1&apitoken=${API_TOKEN}`;
        const response = await axios.get(apiUrl, { timeout: 60000 });
        const resData = response.data;

        // Parse response from API safely
        let answer = null;

        if (resData) {
            if (typeof resData === 'string') {
                answer = resData;
            } else if (resData.result) {
                answer = typeof resData.result === 'string' ? resData.result : resData.result.response || resData.result.message || JSON.stringify(resData.result);
            } else if (resData.response) {
                answer = resData.response;
            } else if (resData.data) {
                answer = typeof resData.data === 'string' ? resData.data : resData.data.response || resData.data.message || JSON.stringify(resData.data);
            } else if (resData.message) {
                answer = resData.message;
            }
        }

        if (!answer || answer.trim() === '') {
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
            return reply(`❌ *සමාවෙන්න, AI පිළිතුර ලබාගැනීමට නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න.*`);
        }

        // Stylish Caption Template
        let messageCaption = `╭━━━〔 *CLAUDE HAIKU AI* 〕━━━╮\n`;
        messageCaption += `┃ 👤 *Asked by:* ${pushname || 'User'}\n`;
        messageCaption += `┃ 🔍 *Query:* ${q}\n`;
        messageCaption += `╰━━━━━━━━━━━━━━━━━━━━━━╯\n\n`;
        messageCaption += `📝 *Answer:*\n\n${answer.trim()}\n\n`;
        messageCaption += `> ⚡ *Powered by ZETA MD*`;

        // Send Image with formatted answer caption
        await conn.sendMessage(from, {
            image: { url: AI_IMAGE_URL },
            caption: messageCaption
        }, { quoted: mek });

        // React with success
        return await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });

    } catch (error) {
        console.error('Claude AI Error:', error.message || error);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
        return reply(`❌ *Claude AI සමඟ සම්බන්ධ වීමේදී දෝෂයක් සිදු විය:* ${error.message || 'API Error'}`);
    }
});

