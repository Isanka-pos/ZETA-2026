// plugins/emix.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://emojik.vercel.app/s';

// ============================================
// ===== MAIN COMMAND: .emix =====
// ============================================

cmd({
    pattern: 'emix',
    desc: 'Merge two emojis into a sticker',
    category: 'fun',
    react: '🎨',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`🎨 EMOJI STICKER MAKER

Usage:
.emix <emoji1> <emoji2>
.emix <emoji1>_<emoji2>
.emix <code1>_<code2>

Examples:
.emix 🥹 😗
.emix 🥹_😗
.emix 1f979_1f617

Options:
size - Image size (16-512)
  .emix 🥹_😗?size=128

Features:
🔀 Merge two emojis
🎨 Custom size
📱 Output as STICKER

Powered by ZETA MD`);
        }

        // ============================================
        // ===== PARSE INPUT =====
        // ============================================
        let emoji1 = '';
        let emoji2 = '';
        let size = 512; // Default size (best for stickers)

        // Check if size is specified
        let cleanQuery = query;
        const sizeMatch = query.match(/size=(\d+)/i);
        if (sizeMatch) {
            size = parseInt(sizeMatch[1]);
            if (size < 16) size = 16;
            if (size > 512) size = 512;
            cleanQuery = query.replace(/\?size=\d+/i, '').trim();
        }

        // Check if input has underscore separator
        if (cleanQuery.includes('_')) {
            const parts = cleanQuery.split('_');
            emoji1 = parts[0].trim();
            emoji2 = parts[1].trim();
        } else {
            // Split by space
            const parts = cleanQuery.split(/\s+/);
            if (parts.length >= 2) {
                emoji1 = parts[0];
                emoji2 = parts.slice(1).join(' ');
            } else {
                return reply(`❌ Please provide two emojis.

Examples:
.emix 🥹 😗
.emix 🥹_😗
.emix 1f979_1f617`);
            }
        }

        if (!emoji1 || !emoji2) {
            return reply(`❌ Please provide two emojis.

Examples:
.emix 🥹 😗
.emix 🥹_😗`);
        }

        // ============================================
        // ===== GENERATE STICKER =====
        // ============================================
        const loading = await reply(`🎨 Creating sticker: ${emoji1} + ${emoji2}...`);

        try {
            // Build URL
            const encoded1 = encodeURIComponent(emoji1);
            const encoded2 = encodeURIComponent(emoji2);
            const imageUrl = `${API_BASE}/${encoded1}_${encoded2}?size=${size}`;
            
            console.log('Emoji URL:', imageUrl);

            // Download image
            const res = await axios({
                method: 'get',
                url: imageUrl,
                responseType: 'arraybuffer',
                timeout: 30000
            });

            const buffer = Buffer.from(res.data);
            const contentType = res.headers['content-type'] || 'image/png';

            // Send as sticker
            await conn.sendMessage(from, {
                sticker: buffer,
                mimetype: 'image/webp',
                // Optional: Add pack info
                // contextInfo: {
                //     externalAdReply: {
                //         title: 'Emoji Sticker',
                //         body: `${emoji1} + ${emoji2}`,
                //         mediaType: 1,
                //         thumbnail: buffer,
                //         mediaUrl: imageUrl
                //     }
                // }
            }, { quoted: mek });

            // Also send caption as text message
            await conn.sendMessage(from, {
                text: `✅ Sticker Created!

🔀 ${emoji1} + ${emoji2}
📐 Size: ${size}x${size}px
📦 Format: WebP Sticker

💡 Added to your stickers!
⚡ Powered by ZETA MD`
            }, { quoted: mek });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('Emoji sticker error:', error);
            await reply(`❌ Failed to create sticker

\`${error.message}\`

💡 Tips:
• Make sure emojis are valid
• Try using Unicode codepoints
• Check if both emojis exist

Example with codepoints:
.emix 1f979_1f617?size=128`);
        }

    } catch (error) {
        console.error('❌ EMIX ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
