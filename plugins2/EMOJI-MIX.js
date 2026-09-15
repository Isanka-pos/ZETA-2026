
const axios = require('axios');
const sharp = require('sharp');

cmd({
    pattern: "emojimix",
    desc: "Combine two emojis into a WhatsApp sticker",
    category: "convert",
    react: "🎨",
    filename: __filename
},
async (conn, mek, m, { from, args, reply }) => {
    try {
        if (!args[0]) {
            return reply("කරුණාකර Emoji 2ක් ඇතුළත් කරන්න!\n\n*Example:* `.emojimix 😀😂`");
        }

        const input = args.join("");
        const apiUrl = `https://sadewapi.up.railway.app/api/sadew/convert/convert/emojimix?emoji=${encodeURIComponent(input)}`;
        const response = await axios.get(apiUrl);

        if (!response.data || !response.data.success) {
            return reply("Emoji Mix එක සෑදීමට අපොහොසත් විය. කරුණාකර වෙනත් Emoji 2ක් උත්සාහ කරන්න.");
        }

        // Image එක Download කර Buffer එකක් කර ගැනීම
        const imageBuffer = (await axios.get(response.data.result.url, { responseType: 'arraybuffer' })).data;

        // Sharp භාවිතයෙන් WebP (Sticker Format) වලට මාරු කිරීම
        const stickerBuffer = await sharp(imageBuffer)
            .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .toFormat('webp')
            .toBuffer();

        // Sticker එක Direct Send කිරීම
        await conn.sendMessage(from, { sticker: stickerBuffer }, { quoted: mek });

    } catch (error) {
        console.error("EmojiMix Plugin Error:", error);
        reply("An error occurred while creating the sticker.");
    }
});
