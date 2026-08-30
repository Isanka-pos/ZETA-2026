// plugins/compliment.js

const { cmd } = require('../command');
const axios = require('axios');

// ===== API Configuration =====
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const BASE_URL = 'https://hashu-apis-production.up.railway.app/api/ai';

// ===== Helper function to call API =====
const callHashuAPI = async (endpoint, text) => {
    try {
        const url = `${BASE_URL}/${endpoint}?apiKey=${API_KEY}&text=${encodeURIComponent(text)}`;
        const response = await axios.get(url, { timeout: 30000 });
        return response.data;
    } catch (error) {
        console.error(`❌ API ERROR (${endpoint}):`, error.message);
        return null;
    }
};

// ============================================
// 📝 COMMAND: .COMPLIMENT
// ============================================
cmd({
    pattern: 'compliment',
    desc: 'Get a nice compliment from AI',
    category: 'fun',
    react: '🗣️',
    filename: __filename
},
async (conn, mek, m, { from, reply, sender, args }) => {

    try {
        // Show typing indicator
        await conn.sendPresenceUpdate('composing', from);
        await new Promise(resolve => setTimeout(resolve, 500));

        // Get the text for compliment
        let text = args.join(' ');
        if (!text) {
            // If no text provided, use sender's name
            text = sender?.name || sender?.pushName || 'friend';
        }

        // Call API
        const result = await callHashuAPI('compliment', text);
        
        if (!result || !result.success) {
            return reply(`❌ Failed to get compliment. Please try again later.`);
        }

        const compliment = result.results?.compliment || 'You are amazing! ✨';
        const mode = result.results?.mode || 'AI Generated';

        // Send plain text response
        await reply(`⚡ *COMPLIMENT*

👤 For: ${text}

💝 Compliment: ${compliment}

📊 Mode: ${mode}

⚡ Powered by ZETA MINI`);

    } catch (error) {
        console.error('❌ COMPLIMENT ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
