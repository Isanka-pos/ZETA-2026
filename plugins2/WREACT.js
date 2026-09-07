// plugins/wcreact.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const API_URL = 'https://sasa-dev-api.xyz/api/wachannelreact';

// ============================================
// ===== MAIN COMMAND: .wcreact =====
// ============================================

cmd({
    pattern: 'wcreact',
    desc: 'Add reactions to WhatsApp Channel posts',
    category: 'tools',
    react: '📊',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`📊 WHATSAPP CHANNEL REACT

Usage:
${prefix}wcreact <url> <count> <emojis>

Parameters:
• url     - WhatsApp Channel post URL
• count   - Number of reactions (1-100)
• emojis  - Emoji(s) to react with

Examples:
${prefix}wcreact https://whatsapp.com/channel/.../... 10 ❤️
${prefix}wcreact https://whatsapp.com/channel/.../... 50 🔥
${prefix}wcreact https://whatsapp.com/channel/.../... 25 😂❤️🔥

Features:
📊 Add reactions to channel posts
👥 Simulate multiple reactions
⚡ Fast & easy to use

Powered by ZETA MD`);
        }

        // ============================================
        // ===== PARSE ARGUMENTS =====
        // ============================================
        const parts = query.split(/\s+/);
        
        if (parts.length < 3) {
            return reply(`❌ Invalid format!

Usage:
${prefix}wcreact <url> <count> <emojis>

Example:
${prefix}wcreact https://whatsapp.com/channel/.../... 10 ❤️

Parameters:
• url     - WhatsApp Channel post URL
• count   - Number of reactions (1-100)
• emojis  - Emoji(s) to react with`);
        }

        const url = parts[0];
        const count = parseInt(parts[1]);
        const emojis = parts.slice(2).join(' ');

        // ============================================
        // ===== VALIDATE INPUT =====
        // ============================================
        if (!url.includes('whatsapp.com/channel/') && !url.includes('whatsapp.com/channel')) {
            return reply(`❌ Invalid WhatsApp Channel URL!

Please provide a valid WhatsApp Channel post URL.

Example:
https://whatsapp.com/channel/.../...`);
        }

        if (isNaN(count) || count < 1 || count > 100) {
            return reply(`❌ Invalid count!

Count must be between 1 and 100.

Example: 10, 25, 50`);
        }

        if (!emojis || emojis.trim().length === 0) {
            return reply(`❌ Please provide at least one emoji!

Examples:
❤️
🔥
😂❤️🔥`);
        }

        // ============================================
        // ===== PROCESS REQUEST =====
        // ============================================
        const loading = await reply(`📊 Adding reactions...\n🔗 ${url.slice(0, 50)}...\n👥 Count: ${count}\n😊 Emojis: ${emojis}\n⏳ Please wait...`);

        try {
            // Build API URL
            const apiUrl = `${API_URL}?apikey=${API_KEY}&url=${encodeURIComponent(url)}&count=${count}&emojis=${encodeURIComponent(emojis)}`;
            console.log('API URL:', apiUrl);

            const res = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 60000
            });

            console.log('API Response:', JSON.stringify(res.data, null, 2));

            // ============================================
            // ===== CHECK RESPONSE =====
            // ============================================
            if (!res.data) {
                throw new Error('Empty response from API');
            }

            let responseMessage = `📊 REACTIONS ADDED

✅ Status: Success
🔗 URL: ${url.slice(0, 60)}...
👥 Count: ${count}
😊 Emojis: ${emojis}
`;

            // Add any additional info from response
            if (res.data.message) {
                responseMessage += `\n📝 ${res.data.message}`;
            }
            if (res.data.status) {
                responseMessage += `\n📊 Status: ${res.data.status}`;
            }
            if (res.data.result) {
                if (typeof res.data.result === 'string') {
                    responseMessage += `\n📊 Result: ${res.data.result}`;
                } else if (typeof res.data.result === 'object') {
                    responseMessage += `\n📊 Result: ${JSON.stringify(res.data.result)}`;
                }
            }

            responseMessage += `\n\n⚡ Powered by ZETA MD`;

            await conn.sendMessage(from, {
                text: responseMessage,
                edit: loading.key
            }).catch(() => {});

            // Send success reaction
            await conn.sendMessage(from, {
                react: { text: '✅', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('❌ WCREACT ERROR:', error);
            
            const errMsg = `❌ Failed to add reactions

\`${error.message}\`

💡 Tips:
• Check the URL format
• Make sure the channel is public
• Try a different count (1-100)
• The API may be temporarily busy

⚡ Powered by ZETA MD`;

            try {
                await conn.sendMessage(from, {
                    text: errMsg,
                    edit: loading?.key
                });
            } catch (_) {
                await reply(errMsg);
            }
        }

    } catch (error) {
        console.error('❌ WCREACT ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
