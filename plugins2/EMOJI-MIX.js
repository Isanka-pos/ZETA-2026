const axios = require('axios');
const { Sticker, StickerTypes } = require('wa-sticker-formatter');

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
            return reply("කරුණාකර Emoji 2ක් ඇතුළත් කරන්න!\n\n*Example:* `.emojimix 😀😂` හෝ `.emojimix 😀 😂`");
        }

        const input = args.join("");
        
        const apiUrl = `https://sadewapi.up.railway.app/api/sadew/convert/convert/emojimix?emoji=${encodeURIComponent(input)}`;
        const response = await axios.get(apiUrl);

        if (!response.data || !response.data.success) {
            return reply("Emoji Mix එක සෑදීමට අපොහොසත් විය. කරුණාකර වෙනත් Emoji 2ක් උත්සාහ කරන්න.");
        }

        const imageUrl = response.data.result.url;

        const sticker = new Sticker(imageUrl, {
            pack: 'Emoji Mix',
            author: 'WhatsApp Bot',
            type: StickerTypes.FULL,
            quality: 80
        });

        const stickerBuffer = await sticker.toBuffer();

        await conn.sendMessage(from, { sticker: stickerBuffer }, { quoted: mek });

    } catch (error) {
        console.error("EmojiMix Plugin Error:", error);
        reply("An error occurred while creating the sticker.");
    }
});

