// plugins/qrgen.js

const { cmd } = require('../command');

cmd({
    pattern: "qrgen",
    desc: "පෙළක් හෝ ලින්ක් එකක් QR Code එකක් බවට පත් කිරීම.",
    category: "tools",
    react: "🔲",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        // 1. Input එක ලබා ගැනීම (Direct query එකෙන් හෝ Reply කරපු Message එකෙන්)
        const textToQR = q || (m.quoted && (m.quoted.text || m.quoted.conversation));

        // Input එකක් නැත්නම් Aesthetic Warning Message එකක් යැවීම
        if (!textToQR) {
            const usageMsg = `
✨ *𝐙𝐄𝐓𝐀 𝐐𝐑 𝐆𝐄𝐍𝐄𝐑𝐀𝐓𝐎𝐑* ✨

❌ *කරුණාකර QR කේතයට හැරවීම සඳහා Text එකක් හෝ Link එකක් ලබා දෙන්න!*

📌 *Usage:* \`.qrgen https://google.com\`
📌 *Reply Mode:* ඕනෑම Text එකකට Reply කර \`.qrgen\` යොදන්න.

🌺 *𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐀𝐞𝐬𝐭𝐡𝐚𝐭𝐢𝐜 𝐐𝐮𝐞𝐞𝐧*`;
            return reply(usageMsg.trim());
        }

        // 2. Character Length Limit Check (QR එක අධික ලෙස පිරී යෑම වැළැක්වීමට)
        if (textToQR.length > 800) {
            return reply("⚠️ *දත්ත ප්‍රමාණය වැඩියි!* QR කේතයේ පැහැදිලි බව උදෙසා අකුරු 800 ට අඩු Text එකක් ලබා දෙන්න.");
        }

        // 3. Reaction Status (Loading)
        await conn.sendMessage(from, { react: { text: "⏳", key: mek.key } });

        // 4. API URL & Safe Encoding
        const apiKey = "Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa";
        const encodedText = encodeURIComponent(textToQR);
        const apiUrl = `https://sasa-dev-api.xyz/api/qrcode?apikey=${apiKey}&text=${encodedText}&format=png`;

        // 5. Smart Data Type Detection (Link එකක්ද Plain Text එකක්ද යන්න හඳුනාගැනීම)
        const isUrl = /^(http|https):\/\/[^ "]+$/.test(textToQR.trim());
        const dataType = isUrl ? "🌐 𝘜𝘙𝘓 / 𝘞𝘦𝘣 𝘓𝘪𝘯𝘬" : "📝 𝘗𝘭𝘢𝘪𝘯 𝘛𝘦𝘹𝘵";

        // 6. Fancy & Aesthetic Caption Output
        const caption = `
✨ *𝐙𝐄𝐓𝐀 𝐐𝐑 𝐆𝐄𝐍𝐄𝐑𝐀𝐓𝐎𝐑* ✨

📊 *𝘋𝘢𝘵𝘢 𝘛𝘺𝘱𝘦:* ${dataType}
📏 *𝘊𝘩𝘢𝘳𝘢𝘤𝘵𝘦𝘳 𝘊𝘰𝘶𝘯𝘵:* ${textToQR.length}
🎯 *𝘚𝘵𝘢𝘵𝘶𝘴:* 𝘚𝘶𝘤𝘤𝘦𝘴𝘴𝘧𝘶𝘭𝘭𝘺 𝘎𝘦𝘯𝘦𝘳𝘢𝘵𝘦𝘥!

> 🔐 *ස්මාර්ට්ෆෝන් කැමරාවක් හෝ QR Scanner එකක් මඟින් මෙය පහසුවෙන් ස්කෑන් කරගත හැක.*

🌺 *𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐀𝐞𝐬𝐭𝐡𝐚𝐭𝐢𝐜 𝐐𝐮𝐞𝐞𝐧*`;

        // 7. QR Image එක සහ Caption එක යැවීම
        await conn.sendMessage(from, { 
            image: { url: apiUrl }, 
            caption: caption.trim() 
        }, { quoted: mek });

        // 8. Success Reaction
        await conn.sendMessage(from, { react: { text: "✅", key: mek.key } });

    } catch (e) {
        console.error("[QRGEN ERROR]", e);
        
        await conn.sendMessage(from, { react: { text: "❌", key: mek.key } });
        return reply(`❌ *QR Code එක සෑදීමේදී දෝෂයක් මතු විය!*\n\n> 🛠️ හේතුව: ${e.message || "API Connection Failed"}`);
    }
});

