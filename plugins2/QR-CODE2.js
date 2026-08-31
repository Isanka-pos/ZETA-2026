const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "qrcode",
    alias: ["", ""],
    desc: "Generate QR code from a link",
    category: "utility",
    react: "📱",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {
    try {
        if (!q) {
            return reply("❌ Please provide a link!\n\n📌 *Example:* `.qrcode https://example.com`\n📌 *Example:* `.qr https://zeta-mod-9b8e39455dab.herokuapp.com/`");
        }

        // Validate URL
        try {
            new URL(q);
        } catch {
            return reply("❌ Invalid URL format. Please provide a valid link.\n\n📌 *Example:* `.qrcode https://example.com`");
        }

        const link = q;
        const encodedLink = encodeURIComponent(link);
        const apiUrl = `https://hashu-apis-production.up.railway.app/api/qrcode?apiKey=hashu_cd4b0a9d325539de660602e7d8d38d61&text=${encodedLink}`;

        // Send processing message
        await reply("⏳ *Generating QR Code...*");

        // Fetch QR code from API
        const response = await axios.get(apiUrl, { timeout: 15000 });
        const data = response.data;

        if (!data.success || !data.results?.qrcode) {
            throw new Error('Invalid response from API');
        }

        // Extract base64 image
        const base64Image = data.results.qrcode;
        const imageBuffer = Buffer.from(base64Image.split(',')[1], 'base64');

        // Create caption
        const caption = `╭━━〔 *📱 𝗤𝗥 𝗖𝗢𝗗𝗘 𝗚𝗘𝗡𝗘𝗥𝗔𝗧𝗢𝗥* 〕━━⬣\n┃\n┃ • *🔗 Link:* ${link}\n┃ • *📅 Generated:* ${new Date().toLocaleString()}\n┃ • *⚡ Powered by:* Zeta Mini\n┃\n╰━━━━━━━━━━━━━━━━━━⬣`;

        // Send QR code image with caption
        await conn.sendMessage(from, {
            image: imageBuffer,
            caption: caption
        }, { quoted: mek });

    } catch (error) {
        console.error('QR Code Error:', error);
        reply(`❌ Failed to generate QR code: ${error.message}`);
    }
});
