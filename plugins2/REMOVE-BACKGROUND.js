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
// ===== BUTTON HELPER =====
// ============================================
// imageBuffer denne nam header ekata image ekak danawa (result eka pennanna).
// Nathnam text-only interactive message ekak yanawa.
async function sendButtonMsg(conn, from, mek, { text, footer, buttons, imageBuffer }) {
    const msg = {
        body: { text },
        footer: { text: footer || 'ZETA MD' },
        nativeFlowMessage: { buttons }
    };

    if (imageBuffer) {
        msg.header = {
            hasMediaAttachment: true,
            imageMessage: (await conn.prepareMessageMedia(
                { image: imageBuffer },
                { upload: conn.waUploadToServer }
            )).imageMessage
        };
    }

    await conn.relayMessage(from, {
        viewOnceMessage: { message: { interactiveMessage: msg } }
    }, { quoted: mek });
}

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

        // Quick reply buttons — siyalu message wala use karana common set eka
        const retryButtons = [
            { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '🔄 Try Again', id: `${prefix}bg` }) },
            { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '📋 Menu', id: `${prefix}menu` }) }
        ];

        // ============================================
        // ===== GET QUOTED MESSAGE (m.quoted eken) =====
        // ============================================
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
                const media = await downloadMediaMessage(quoted, 'buffer', {});
                if (!media) {
                    return sendButtonMsg(conn, from, mek, {
                        text: '❌ Failed to download image. Please try again.',
                        buttons: retryButtons
                    });
                }
                imageBuffer = Buffer.from(media);
            } catch (downloadError) {
                console.error('Download error:', downloadError);
                return sendButtonMsg(conn, from, mek, {
                    text: `❌ Failed to download image: ${downloadError.message}`,
                    buttons: retryButtons
                });
            }

            const loading = await reply(`🔄 Removing background...\n⏳ Please wait...`);

            try {
                const uploadForm = new FormData();
                uploadForm.append('file', imageBuffer, 'image.jpg');

                const uploadRes = await axios.post('https://catbox.moe/user/api.php', uploadForm, {
                    headers: { ...uploadForm.getHeaders() },
                    timeout: 30000
                });

                if (!uploadRes.data || !uploadRes.data.startsWith('http')) {
                    throw new Error('Failed to upload image');
                }

                const imageUrl = uploadRes.data.trim();

                const bgRes = await axios.get(`${API_URL}?url=${encodeURIComponent(imageUrl)}`, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept': 'image/*'
                    },
                    responseType: 'arraybuffer',
                    timeout: 60000
                });

                const bgBuffer = Buffer.from(bgRes.data);

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                // ✅ Result eka + buttons (header eke image eka pennanawa)
                await sendButtonMsg(conn, from, mek, {
                    text: '✅ *Background Removed!*\n\n🖼️ Image processed successfully\n📤 Format: PNG (transparent background)',
                    footer: 'Powered by ZETA MD',
                    imageBuffer: bgBuffer,
                    buttons: [
                        { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '🖼️ Remove Another', id: `${prefix}bg` }) },
                        { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '📋 Menu', id: `${prefix}menu` }) }
                    ]
                });

            } catch (error) {
                console.error('❌ BG ERROR:', error);
                await sendButtonMsg(conn, from, mek, {
                    text: `❌ Background removal failed\n\n\`${error.message}\`\n\n💡 Tips:\n• Try sending the image directly\n• Make sure the image is valid\n• The API may be temporarily busy`,
                    buttons: retryButtons
                });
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

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                await sendButtonMsg(conn, from, mek, {
                    text: '✅ *Background Removed!*\n\n🖼️ Image processed successfully\n📤 Format: PNG (transparent background)',
                    footer: 'Powered by ZETA MD',
                    imageBuffer: bgBuffer,
                    buttons: [
                        { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '🖼️ Remove Another', id: `${prefix}bg` }) },
                        { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '📋 Menu', id: `${prefix}menu` }) }
                    ]
                });

            } catch (error) {
                console.error('❌ BG ERROR:', error);
                await sendButtonMsg(conn, from, mek, {
                    text: `❌ Background removal failed\n\n\`${error.message}\`\n\n💡 Tips:\n• Make sure the URL is a valid image\n• Try a different image URL\n• The API may be temporarily busy`,
                    buttons: retryButtons
                });
            }
            return;
        }

        // ============================================
        // ===== NO ARGS — USAGE (with buttons) =====
        // ============================================
        return sendButtonMsg(conn, from, mek, {
            text: `🖼️ *BACKGROUND REMOVER*\n\n*Usage (Reply):*\n1️⃣ Send an image to the chat\n2️⃣ Reply to that image with: ${prefix}bg\n\n*Or use URL:*\n${prefix}bg <image_url>\n\n*Example:*\n${prefix}bg https://files.catbox.moe/rtv1a4.jpg`,
            footer: 'Powered by ZETA MD',
            buttons: [
                { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '📋 Menu', id: `${prefix}menu` }) }
            ]
        });

    } catch (error) {
        console.error('❌ BG ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
