// plugins/deepseek.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/deepchat';

// ============================================
// ===== SINGLE COMMAND: .deepseek =====
// ============================================

cmd({
    pattern: 'deepseek',
    desc: 'Chat with DeepSeek AI assistant (Sinhala/English)',
    category: 'ai',
    react: '🧠',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== No query =====
        if (!query) {
            return reply(`🧠 *DEEPSEEK AI ASSISTANT*
*දීප්සීක් AI සහායක*

Usage / භාවිතය:
${prefix}deepseek <your question / ඔබගේ ප්‍රශ්නය>

Examples / උදාහරණ:
${prefix}deepseek What is AI?
${prefix}deepseek AI යනු කුමක්ද?
${prefix}deepseek ශ්‍රී ලංකාව ගැන කියන්න
${prefix}deepseek Tell me about Sri Lanka

Features / විශේෂාංග:
🧠 Advanced AI reasoning / උසස් AI තර්කනය
💬 Natural conversations / ස්වභාවික සංවාද
🌍 Sinhala & English support / සිංහල සහ ඉංග්‍රීසි සහාය
⚡ Fast & accurate / වේගවත් හා නිවැරදි

Powered by ZANTA-MD`);
        }

        // ===== Send typing indicator =====
        await conn.sendPresenceUpdate('composing', from);

        // ===== Call API =====
        const loading = await reply(`🧠 *DeepSeek is thinking...*
*දීප්සීක් සිතමින්...*`);

        try {
            // Encode the query (supports Sinhala Unicode)
            const apiUrl = `${API_BASE}?apiKey=${API_KEY}&text=${encodeURIComponent(query)}`;
            console.log('🧠 DeepSeek Request:', apiUrl);

            const response = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            console.log('🧠 DeepSeek Response:', JSON.stringify(response.data, null, 2));

            // ===== Check response =====
            if (!response.data || !response.data.success) {
                throw new Error(response.data?.message || 'DeepSeek response failed');
            }

            const result = response.data.result || 'No response from DeepSeek';
            
            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // ===== Detect if query is in Sinhala =====
            const isSinhala = /[\u0D80-\u0DFF]/.test(query);
            
            // ===== Send response with language detection =====
            let responseMessage;
            
            if (isSinhala) {
                // Sinhala response format
                responseMessage = `🧠 *දීප්සීක් AI*

${result}

---
💬 *ඔබගේ ප්‍රශ්නය:* ${query}
⚡ බලගැන්වීම ZANTA-MD විසිනි`;
            } else {
                // English response format
                responseMessage = `🧠 *DeepSeek AI*

${result}

---
💬 *Your question:* ${query}
⚡ Powered by ZANTA-MD`;
            }

            await reply(responseMessage);

        } catch (error) {
            console.error('❌ DeepSeek Error:', error);
            
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            
            // ===== Error handling with Sinhala support =====
            const isSinhala = /[\u0D80-\u0DFF]/.test(query);
            
            let errorMessage;
            if (isSinhala) {
                errorMessage = `❌ *දෝෂයක් සිදුවිය*
${error.message}

නැවත උත්සාහ කරන්න හෝ ${prefix}help භාවිතා කරන්න`;
            } else {
                errorMessage = `❌ *Error:* ${error.message}

Try again later or use: ${prefix}help`;
            }
            
            if (error.response) {
                return reply(`❌ *API Error*
Status: ${error.response.status}
Message: ${error.response.data?.message || error.message}

Try again later or use: ${prefix}help`);
            }
            
            return reply(errorMessage);
        }

    } catch (error) {
        console.error('❌ DEEPSEEK ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});
