// plugins/bg.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const FormData = require('form-data');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_URL = 'https://api.azbry.com/api/tools/removebg';

// ============================================
// ===== MAIN COMMAND: .bg =====
// ============================================

cmd({
    pattern: 'bg',
    desc: 'Remove background from image',
    category: 'download',
    react: '🖼️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';

        // ============================================
        // ===== GET QUOTED MESSAGE (m.quoted eken) =====
        // ============================================
        // Meka thamai me framework eke real quoted-message eka.
        // m.quoted = {} (empty object) or [] wenna puluwan reply nathnam,
        // e nisa keys thiyenawada kiyala check karanawa.
        const quoted = (m.quoted && Object.keys(m.quoted).length > 0) ? m.quoted : null;

        const hasImage = !!(quoted && (
            quoted.imageMessage ||
            (quoted.documentMessage && quoted.documentMessage.mimetype?.startsWith('image/')) ||
            quoted.stickerMessage
        ));

        // ============================================
        // ===== CHECK IF REPLYING TO IMAGE =====
        // ============================================
        if (hasImage) {

            let imageBuffer = null;

            try {
                // Download image — me project eke anith plugins (IMG-URL.js wage)
                // convention ekatama gala, standalone downloadMediaMessage() eken.
                const media = await downloadMediaMessage(quoted, 'buffer', {});
                if (!media) {
                    return reply(`❌ Failed to download image. Please try again.`);
                }

                imageBuffer = Buffer.from(media);
            } catch (downloadError) {
                console.error('Download error:', downloadError);
                return reply(`❌ Failed to download image: ${downloadError.message}`);
            }

            const loading = await reply(`🔄 Removing background...\n⏳ Please wait...`);

            try {
                // Upload to catbox
                const uploadForm = new FormData();
                uploadForm.append('file', imageBuffer, 'image.jpg');

                const uploadRes = await axios.post('https://catbox.moe/user/api.php', uploadForm, {
                    headers: {
                        ...uploadForm.getHeaders()
                    },
                    timeout: 30000
                });

                if (!uploadRes.data || !uploadRes.data.startsWith('http')) {
                    throw new Error('Failed to upload image');
                }

                const imageUrl = uploadRes.data.trim();

                // Process with background removal
                const bgRes = await axios.get(`${API_URL}?url=${encodeURIComponent(imageUrl)}`, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept': 'image/*'
                    },
                    responseType: 'arraybuffer',
                    timeout: 60000
                });

                const bgBuffer = Buffer.from(bgRes.data);

                // Send the result
                await conn.sendMessage(from, {
                    image: bgBuffer,
                    caption: `✅ Background Removed!

🖼️ Image processed successfully
📤 Format: PNG (transparent background)

💡 Background removed!
⚡ Powered by ZETA MD`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (error) {
                console.error('❌ BG ERROR:', error);
                await reply(`❌ Background removal failed

\`${error.message}\`

💡 Tips:
• Try sending the image directly
• Make sure the image is valid
• The API may be temporarily busy

⚡ Powered by ZETA MD`);
            }
            return;
        }

        // ============================================
        // ===== IF DIRECT URL PROVIDED =====
        // ============================================
        const query = args.join(' ').trim();
        if (query && query.match(/^https?:\/\/.+/i)) {
            const loading = await reply(`🔄 Removing background...\n⏳ Please wait...`);

            try {
                const bgRes = await axios.get(`${API_URL}?url=${encodeURIComponent(query)}`, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept': 'image/*'
                    },
                    responseType: 'arraybuffer',
                    timeout: 60000
                });

                const bgBuffer = Buffer.from(bgRes.data);

                await conn.sendMessage(from, {
                    image: bgBuffer,
                    caption: `✅ Background Removed!

🖼️ Image processed successfully
📤 Format: PNG (transparent background)

💡 Background removed!
⚡ Powered by ZETA MD`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (error) {
                console.error('❌ BG ERROR:', error);
                await reply(`❌ Background removal failed

\`${error.message}\`

💡 Tips:
• Make sure the URL is a valid image
• Try a different image URL
• The API may be temporarily busy

⚡ Powered by ZETA MD`);
            }
            return;
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        return reply(`🖼️ BACKGROUND REMOVER

Usage (Reply):
1️⃣ Send an image to the chat
2️⃣ Reply to that image with: ${prefix}bg

Or use URL:
${prefix}bg <image_url>

Examples:
${prefix}bg https://files.catbox.moe/rtv1a4.jpg

Features:
🔄 Remove image background
🎨 Transparent PNG output
📱 Easy to use

Powered by ZETA MD`);

    } catch (error) {
        console.error('❌ BG ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
