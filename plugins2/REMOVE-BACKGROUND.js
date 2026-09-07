const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const FormData = require('form-data');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys'); // Native Baileys downloader

const API_URL = 'https://api.azbry.com/api/tools/removebg';

cmd({
    pattern: 'bg',
    desc: 'Remove background from image',
    category: 'download',
    react: '🖼️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, q }) => {
    try {
        const prefix = config.PREFIX || '.';

        // Photo එකකට Reply කරලද නැත්නම් කෙලින්ම Photo එකක් එක්ක .bg දාලද කියලා චෙක් කිරීම
        const isQuotedImage = m.quoted && m.quoted.type === 'imageMessage';
        const isDirectImage = m.type === 'imageMessage';

        if (!isQuotedImage && !isDirectImage && !q) {
            return reply(`❌ කරුණාකර Photo එකකට Reply කර .bg ලෙස යොදන්න.\n\nඋදාහරණ:\nPhoto එකකට Reply කර: ${prefix}bg\nනැතහොත් URL එකක්: ${prefix}bg <image_url>`);
        }

        let imageBuffer = null;
        let imageUrl = q; // URL එකක් දුන්නොත් ඒක ගන්නවා

        // 1. PHOTO එකක් නම් එය DOWNLOAD කර CATBOX එකට UPLOAD කිරීම
        if (isQuotedImage || isDirectImage) {
            const loadingMsg = await reply(`🔄 පින්තූරය ලබා ගනිමින් පවතී...\n⏳ කරුණාකර රැඳී සිටින්න...`);

            try {
                // පින්තූරය Download කිරීම (100% වැඩ කරන ක්‍රමය)
                const mediaMsg = isQuotedImage ? m.quoted.msg : m.msg;
                const stream = await downloadContentFromMessage(mediaMsg, 'image');
                let buffer = Buffer.from([]);
                for await (const chunk of stream) {
                    buffer = Buffer.concat([buffer, chunk]);
                }
                imageBuffer = buffer;

                // Catbox එකට Upload කිරීම
                const uploadForm = new FormData();
                uploadForm.append('reqtype', 'fileupload');
                uploadForm.append('fileToUpload', imageBuffer, 'image.jpg');

                const uploadRes = await axios.post('https://catbox.moe/user/api.php', uploadForm, {
                    headers: uploadForm.getHeaders(),
                    timeout: 30000
                });

                if (!uploadRes.data || !uploadRes.data.startsWith('http')) {
                    throw new Error('Failed to upload image');
                }

                imageUrl = uploadRes.data.trim();
                await conn.sendMessage(from, { delete: loadingMsg.key }).catch(() => {});

            } catch (e) {
                await conn.sendMessage(from, { delete: loadingMsg.key }).catch(() => {});
                return reply(`❌ පින්තූරය ලබා ගැනීමේදී දෝෂයක් ඇති විය: ${e.message}`);
            }
        }

        // 2. BACKGROUND එක REMOVE කිරීම
        if (imageUrl && imageUrl.match(/^https?:\/\/.+/i)) {
            const processMsg = await reply(`🎨 Background එක Remove කරමින් පවතී...\n⏳ සුළු මොහොතක් රැඳී සිටින්න...`);

            try {
                const bgRes = await axios.get(`${API_URL}?url=${encodeURIComponent(imageUrl)}`, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept': 'image/*'
                    },
                    responseType: 'arraybuffer',
                    timeout: 60000
                });

                const bgBuffer = Buffer.from(bgRes.data);

                // හැදුව Photo එක යැවීම
                await conn.sendMessage(from, {
                    image: bgBuffer,
                    caption: `✅ Background Removed!\n\n⚡ Powered by ZETA MD`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: processMsg.key }).catch(() => {});

            } catch (error) {
                console.error('❌ BG ERROR:', error);
                await conn.sendMessage(from, { delete: processMsg.key }).catch(() => {});
                await reply(`❌ Background ඉවත් කිරීම අසාර්ථක විය.\n(API දෝෂයක් හෝ පින්තූරය සහාය නොදක්වයි)`);
            }
        }

    } catch (error) {
        console.error('❌ MAIN BG ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});

