const axios = require('axios');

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
        
        // 1. API එකට Request එක යැවීම
        const response = await axios.get(apiUrl);

        if (!response.data || !response.data.success) {
            return reply("Emoji Mix එක සෑදීමට අපොහොසත් විය. කරුණාකර වෙනත් Emoji 2ක් උත්සාහ කරන්න.");
        }

        // 2. API එකෙන් එන Image URL එක Direct Buffer එකක් ලෙස Download කර ගැනීම
        const imageUrl = response.data.result.url;
        const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        const stickerBuffer = Buffer.from(imageResponse.data);

        // 3. Baileys හරහා Direct Sticker එකක් ලෙස යැවීම
        await conn.sendMessage(from, { 
            sticker: stickerBuffer 
        }, { quoted: mek });

    } catch (error) {
        console.error("EmojiMix Plugin Error:", error);
        reply("Sticker එක සාදාගැනීමට නොහැකි විය. කරුණාකර පසුව උත්සාහ කරන්න.");
    }
});
