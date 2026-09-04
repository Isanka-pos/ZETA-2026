// plugins/sticker2.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'wxa_f_0b5046af50';
const API_URL = 'https://apix.wolvarex.com/api/converter/img-to-sticker';

// ============================================
// ===== MAIN COMMAND: .sticker2 =====
// ============================================

cmd({
    pattern: 'sticker2',
    desc: 'Convert image to sticker (Reply to image)',
    category: 'download',
    react: '🎨',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, isReply, replyMessage }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== CHECK IF REPLYING TO IMAGE =====
        // ============================================
        if (isReply && replyMessage) {
            // Check if replied message has image
            const hasImage = replyMessage.imageMessage || 
                           replyMessage.documentMessage?.mimetype?.startsWith('image/') ||
                           replyMessage.stickerMessage;

            if (!hasImage) {
                return reply(`❌ Please reply to an image or sticker.

Usage:
Reply to an image with: ${prefix}sticker2

Or use:
${prefix}sticker2 <image_url>`);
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
                // For now, we'll use the media buffer directly
                const buffer = Buffer.from(media);
                const loading = await reply(`🎨 Converting image to sticker...\n⏳ Please wait...`);

                try {
                    // Use the buffer directly with the API
                    // First, upload to a temp service or use base64
                    const base64Image = buffer.toString('base64');
                    const imageDataUrl = `data:image/jpeg;base64,${base64Image}`;
                    
                    // Send to API
                    const apiUrl = `${API_URL}?url=${encodeURIComponent(imageDataUrl)}&key=${API_KEY}`;
                    console.log('API URL:', apiUrl);

                    const res = await axios.get(apiUrl, {
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                            'Accept': 'application/json'
                        },
                        timeout: 30000
                    });

                    console.log('API Response:', JSON.stringify(res.data, null, 2));

                    if (!res.data || !res.data.success) {
                        throw new Error(res.data?.message || 'API returned error');
                    }

                    const result = res.data.result || {};
                    let base64Data = result.base64Data || result.data || '';
                    
                    if (!base64Data) {
                        throw new Error('No image data received');
                    }

                    if (base64Data.includes('base64,')) {
                        base64Data = base64Data.split('base64,')[1];
                    }

                    const imageBuffer = Buffer.from(base64Data, 'base64');
                    
                    if (imageBuffer.length < 1000) {
                        throw new Error('Image data too small - invalid');
                    }

                    // Send as sticker
                    await conn.sendMessage(from, {
                        sticker: imageBuffer,
                        mimetype: 'image/webp'
                    }, { quoted: mek });

                    await conn.sendMessage(from, {
                        text: `✅ Sticker Created!

🖼️ Image converted to sticker
📱 WhatsApp sticker format
⚡ Successfully converted

💡 Added to your stickers!
⚡ Powered by ZETA MD`
                    }, { quoted: mek });

                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                } catch (error) {
                    console.error('❌ STICKER2 ERROR:', error);
                    await reply(`❌ Sticker Conversion Failed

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
                return reply(`❌ That's already a sticker! 😄

To convert an image to sticker:
1. Send an image
2. Reply to it with: ${prefix}sticker2`);
            }

            // For document messages with images
            if (replyMessage.documentMessage?.mimetype?.startsWith('image/')) {
                const media = await conn.downloadMediaMessage(replyMessage);
                if (!media) {
                    return reply(`❌ Failed to download image.`);
                }
                // Same process as above
                // ... (code would be similar)
                return reply(`⚠️ Image document detected. Please forward the image and reply to it.`);
            }
        }

        // ============================================
        // ===== IF DIRECT URL PROVIDED =====
        // ============================================
        if (query && query.match(/^https?:\/\/.+/i)) {
            const loading = await reply(`🎨 Converting image to sticker...\n⏳ Please wait...`);

            try {
                const apiUrl = `${API_URL}?url=${encodeURIComponent(query)}&key=${API_KEY}`;
                console.log('API URL:', apiUrl);

                const res = await axios.get(apiUrl, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept': 'application/json'
                    },
                    timeout: 30000
                });

                console.log('API Response:', JSON.stringify(res.data, null, 2));

                if (!res.data || !res.data.success) {
                    throw new Error(res.data?.message || 'API returned error');
                }

                const result = res.data.result || {};
                let base64Data = result.base64Data || result.data || '';
                
                if (!base64Data) {
                    throw new Error('No image data received');
                }

                if (base64Data.includes('base64,')) {
                    base64Data = base64Data.split('base64,')[1];
                }

                const imageBuffer = Buffer.from(base64Data, 'base64');
                
                if (imageBuffer.length < 1000) {
                    throw new Error('Image data too small - invalid');
                }

                await conn.sendMessage(from, {
                    sticker: imageBuffer,
                    mimetype: 'image/webp'
                }, { quoted: mek });

                await conn.sendMessage(from, {
                    text: `✅ Sticker Created!

🖼️ Image converted to sticker
📱 WhatsApp sticker format
⚡ Successfully converted

💡 Added to your stickers!
⚡ Powered by ZETA MD`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (error) {
                console.error('❌ STICKER2 ERROR:', error);
                await reply(`❌ Sticker Conversion Failed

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
        return reply(`🎨 IMAGE TO STICKER

Usage (Reply):
1️⃣ Send an image to the chat
2️⃣ Reply to that image with: ${prefix}sticker2

Or use URL:
${prefix}sticker2 <image_url>

Examples:
${prefix}sticker2 https://files.catbox.moe/rtv1a4.jpg

Features:
🖼️ Convert any image to sticker
📱 WhatsApp sticker format
⚡ Fast conversion
🎨 High quality

Powered by ZETA MD`);
    } catch (error) {
        console.error('❌ STICKER2 ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
