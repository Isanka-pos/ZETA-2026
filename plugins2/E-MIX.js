// plugins/emix.js

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs'); // අලුතින් එකතු කළා
const { tmpdir } = require('os'); // අලුතින් එකතු කළා
const path = require('path'); // අලුතින් එකතු කළා

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://emojik.vercel.app/s';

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

        if (!query) {
            const helpMessage = {
                text: `🎨 *EMOJI STICKER MAKER*\n\nUsage:\n.emix <emoji1> <emoji2>\n.emix <emoji1>_<emoji2>\n\nExamples:\n.emix 🥹 😗\n.emix 🥹_😗\n\n⚡ Powered by ZETA MD`,
                footer: 'ZETA MD',
                buttons: [
                    { buttonId: '.emix 🥹 😗', buttonText: { displayText: 'Try Example 1' }, type: 1 },
                    { buttonId: '.emix 🥶 🥵', buttonText: { displayText: 'Try Example 2' }, type: 1 }
                ],
                headerType: 1
            };
            return await conn.sendMessage(from, helpMessage, { quoted: mek });
        }

        let emoji1 = '';
        let emoji2 = '';
        let size = 512; 

        let cleanQuery = query;
        const sizeMatch = query.match(/size=(\d+)/i);
        if (sizeMatch) {
            size = parseInt(sizeMatch[1]);
            if (size < 16) size = 16;
            if (size > 512) size = 512;
            cleanQuery = query.replace(/\?size=\d+/i, '').trim();
        }

        if (cleanQuery.includes('_')) {
            const parts = cleanQuery.split('_');
            emoji1 = parts[0].trim();
            emoji2 = parts[1].trim();
        } else {
            const parts = cleanQuery.split(/\s+/);
            if (parts.length >= 2) {
                emoji1 = parts[0];
                emoji2 = parts.slice(1).join(' ');
            } else {
                return reply(`❌ Please provide two emojis.\n\nExamples:\n.emix 🥹 😗\n.emix 🥹_😗`);
            }
        }

        if (!emoji1 || !emoji2) {
            return reply(`❌ Please provide two emojis.\n\nExamples:\n.emix 🥹 😗\n.emix 🥹_😗`);
        }

        const loading = await conn.sendMessage(from, { text: `🎨 Creating Sticker: ${emoji1} + ${emoji2}...` }, { quoted: mek });

        try {
            const encoded1 = encodeURIComponent(emoji1);
            const encoded2 = encodeURIComponent(emoji2);
            const imageUrl = `${API_BASE}/${encoded1}_${encoded2}?size=${size}`;
            
            // Image එක Download කිරීම
            const res = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 30000 });
            const buffer = Buffer.from(res.data, 'utf-8');

            // --- STICKER යවන ක්‍රමය ---
            
            // ක්‍රමය 1: Bot Base එකේ Standard Sticker Function එක භාවිතා කිරීම (Zeta MD / Baileys වල ගොඩක් වෙලාවට මේක වැඩ)
            if (conn.sendImageAsSticker) {
                await conn.sendImageAsSticker(from, buffer, mek, { packname: 'Emoji Mix', author: 'Zeta MD' });
            } 
            else if (conn.downloadAndSaveMediaMessage) {
                 // ක්‍රමය 2: Bot Base එකේ Sticker Function එක වෙනස් නම් කෙලින්ම Send කිරීම
                 await conn.sendMessage(from, { sticker: buffer }, { quoted: mek });
            }
            else {
                // ක්‍රමය 3: සාමාන්‍ය WebP යැවීමේ ක්‍රමය
                await conn.sendMessage(from, { sticker: buffer, mimetype: 'image/webp' }, { quoted: mek });
            }

            // සාර්ථක වුණාම Button එකක් එක්ක Message එකක් යැවීම
            const successMsg = {
                text: `✅ *Sticker Created!*\n\n🔀 ${emoji1} + ${emoji2}\n\n⚡ Powered by ZETA MD`,
                footer: 'ZETA MD',
                buttons: [
                    { buttonId: '.menu', buttonText: { displayText: 'Main Menu 📑' }, type: 1 }
                ],
                headerType: 1
            };
            
            await conn.sendMessage(from, successMsg, { quoted: mek });
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('Emoji sticker error:', error);
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(`❌ Failed to create sticker.\n\n💡 Make sure emojis are valid.`);
        }

    } catch (error) {
        console.error('❌ EMIX ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});

