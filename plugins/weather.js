const { cmd } = require("../command");
const axios = require("axios");

cmd({
    pattern: "cloud",
    alias: ["w", "climate"],
    react: "🌤️",
    desc: "Get weather information of a given city",
    category: "utility",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return reply("⚠️ *කරුණාකර නගරයක නමක් ඇතුළත් කරන්න!*\n\n*Example:* `.weather Kandy`");
        }

        const apiKey = "hashu_0a545d40271a1ac9af078037bacaf36d";
        const apiUrl = `https://hashu-apis-official.onrender.com/api/weather?apiKey=${apiKey}&text=${encodeURIComponent(q)}`;

        // Requesting data from API
        const response = await axios.get(apiUrl, { timeout: 20000 });
        const resData = response.data;

        // API Response එක සාර්ථක නම් data Display කිරීම
        if (resData && resData.success && resData.results) {
            const info = resData.results;

            const weatherMsg = 
`╭─── [ 🌤️ *WEATHER INFO* ] ───⊷
│ 📍 *Location:* ${info.location || q}
│ 🌡️ *Temperature:* ${info.temperature || "N/A"}
│ ☁️ *Condition:* ${info.condition || "N/A"}
│ 💨 *Wind Speed:* ${info.windspeed || "N/A"}
│ ⏰ *Time:* ${info.time || "N/A"}
╰────────────────────────⊷

> ✦ *POWERED BY HASHU DEV*`;

            return await conn.sendMessage(
                from,
                { text: weatherMsg },
                { quoted: mek }
            );

        } else {
            return reply("❌ *තොරතුරු සොයා ගැනීමට නොහැකි විය. කරුණාකර නිවැරදි නගරයක නමක් ඇතුළත් කරන්න!*");
        }

    } catch (e) {
        console.error("Weather Command Error:", e);
        return reply("❌ *කාලගුණ තොරතුරු ලබා ගැනීමේදී දෝෂයක් සිදු විය! පසුව නැවත උත්සාහ කරන්න.*");
    }
});
