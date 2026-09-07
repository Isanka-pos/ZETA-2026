// plugins/bg.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const FormData = require('form-data');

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
async (conn, mek, m, { from, reply, args, isReply, replyMessage }) => {

    try {
        const prefix = config.PREFIX || '.';

        // ============================================
        // ===== CHECK IF REPLYING TO IMAGE =====
        // ============================================
        if (isReply && replyMessage) {
            // Check if replied message has image
            const hasImage = replyMessage.imageMessage || 
                           replyMessage.documentMessage?.mimetype?.startsWith('image/') ||
                           replyMessage.stickerMessage;

            if (!hasImage) {
                return reply(`❌ Please reply to an image.

Usage:
Reply to an image with: ${prefix}bg

Or use:
${prefix}bg <image_url>`);
            }

            // Get image URL from replied message
            let imageUrl = '';

            if (replyMessage.imageMessage) {
                // Download image from WhatsApp
                const media = await conn.downloadMediaMessage(replyMessage);
                if (!media) {
                    return reply(`❌ Failed to download image. Please try again.`);
                }

                // Upload to a temporary hosting or use direct
                const buffer = Buffer.from(media);
                const loading = await reply(`🔄 Removing background...\n⏳ Please wait...`);

                try {
                    // First, upload to a temp service or use base64
                    // We'll use a public upload service or direct API
                    // For now, we'll use the buffer directly with the API
                    
                    // Try to upload to catbox or use base64
                    // Using a simple approach - upload to a temp server
                    // For this example, we'll use a different approach
                    
                    // Since the API expects a URL, we need to upload the image
                    // Using a simple upload service
                    const uploadForm = new FormData();
                    uploadForm.append('file', buffer, 'image.jpg');
                    
                    const uploadRes = await axios.post('https://catbox.moe/user/api.php', uploadForm, {
                        headers: {
                            ...uploadForm.getHeaders()
                        },
                        timeout: 30000
                    });

                    if (uploadRes.data && uploadRes.data.startsWith('http')) {
                        imageUrl = uploadRes.data.trim();
                    } else {
                        throw new Error('Failed to upload image');
                    }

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

            if (replyMessage.stickerMessage) {
                return reply(`❌ Stickers are not supported.

Please send an image and reply with: ${prefix}bg`);
            }

            // For document messages with images
            if (replyMessage.documentMessage?.mimetype?.startsWith('image/')) {
                const media = await conn.downloadMediaMessage(replyMessage);
                if (!media) {
                    return reply(`❌ Failed to download image.`);
                }
                // Same process as above
                return reply(`⚠️ Image document detected. Please send as a regular image and reply to it.`);
            }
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
