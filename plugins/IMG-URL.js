// plugins/gray.js

const { cmd } = require('../command');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const axios = require('axios');
const FormData = require('form-data');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_URL = 'https://hashu-apis-production.up.railway.app/api/image/grayscale';

// ============================================
// ===== MAIN COMMAND: .gray =====
// ============================================

cmd({
    pattern: "imgurl",
    desc: "Convert image to grayscale",
    category: "tools",
    react: "🎨",
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        // ============================================
        // ===== CHECK IF REPLYING TO IMAGE =====
        // ============================================
        const quoted = m.quoted ? m.quoted : m;
        
        if (!quoted.imageMessage) {
            return reply(`❌ Please reply to an image!

Usage:
Reply to an image with: .gray

Example:
1️⃣ Send an image
2️⃣ Reply to it with .gray
3️⃣ Get grayscale image`);
        }

        // ============================================
        // ===== DOWNLOAD IMAGE =====
        // ============================================
        const loading = await reply(`🔄 Converting image to grayscale...\n⏳ Please wait...`);

        try {
            // Download image from WhatsApp
            const media = await downloadMediaMessage(quoted, 'buffer', {});
            
            if (!media || media.length < 100) {
                return reply(`❌ Failed to download image. Please try again.`);
            }

            // ============================================
            // ===== UPLOAD TO CATBOX =====
            // ============================================
            const form = new FormData();
            form.append('reqtype', 'fileupload');
            form.append('fileToUpload', media, 'image.jpg');

            const uploadRes = await axios.post('https://litterbox.catbox.moe/resources/internals/api.php', form, {
                headers: form.getHeaders(),
                timeout: 30000
            });

            if (!uploadRes.data || !uploadRes.data.startsWith('http')) {
                throw new Error('Failed to upload image');
            }

            const imageUrl = uploadRes.data.trim();

            // ============================================
            // ===== PROCESS WITH API =====
            // ============================================
            const apiUrl = `${API_URL}?apiKey=${API_KEY}&url=${encodeURIComponent(imageUrl)}`;
            console.log('API URL:', apiUrl);

            const bgRes = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'image/*'
                },
                responseType: 'arraybuffer',
                timeout: 60000
            });

            const resultBuffer = Buffer.from(bgRes.data);

            // ============================================
            // ===== SEND RESULT =====
            // ============================================
            await conn.sendMessage(from, {
                image: resultBuffer,
                caption: `✅ Grayscale Image Created!

🖼️ Image converted to grayscale
📤 Format: JPEG

💡 Image processed successfully!
⚡ Powered by ZETA MD`
            }, { quoted: mek });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ GRAY ERROR:', error);
            await reply(`❌ Conversion failed

\`${error.message}\`

💡 Tips:
• Try sending the image directly
• Make sure the image is valid
• The API may be temporarily busy

⚡ Powered by ZETA MD`);
        }

    } catch (error) {
        console.error('❌ GRAY ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
