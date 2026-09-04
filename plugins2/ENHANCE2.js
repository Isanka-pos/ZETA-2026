const { cmd } = require("../command");
const axios = require("axios");

const API_KEY = "wxa_f_0b5046af50";
const API_URL = "https://apix.wolvarex.com/api/ai/tools/prompt-enhance";

cmd({
    pattern: "enh",
    desc: "Enhance your AI image prompts",
    category: "ai",
    react: "✨",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {
    try {
        if (!q || !q.trim()) {
            return await reply("✨ *කරුණාකර Enhance කිරීමට Prompt එකක් ලබාදෙන්න.*\n\n*උදාහරණය:* `.enh a wolf in a city`");
        }

        await conn.sendMessage(from, { react: { text: "⏳", key: mek.key } }).catch(() => {});

        const url = `${API_URL}?prompt=${encodeURIComponent(q.trim())}&key=${API_KEY}`;
        const res = await axios.get(url, { 
            timeout: 15000,
            validateStatus: () => true 
        });

        let data = res.data;
        if (typeof data === "string") {
            try {
                data = JSON.parse(data);
            } catch (jsonErr) {
                data = null;
            }
        }

        if (!data || data.status !== true || !data.enhanced) {
            await conn.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
            return await reply("❌ *Prompt එක Enhance කිරීමට නොහැකි විය. කරුණාකර සුළු මොහොතකින් නැවත උත්සාහ කරන්න.*");
        }

        const caption = 
`╭━━〔 *✨ PROMPT ENHANCER* 〕━━⬣
┃
┃ 📝 *Original:*
┃ ${data.original || q}
┃
┃ 🪄 *Enhanced Prompt:*
┃ ${data.enhanced}
┃
┃ 👤 *Creator:* ${data.creator || "N/A"}
┃ 🏢 *Provider:* ${data.provider || "N/A"}
┃ ⚡ *Powered By:* ${data.powered_by || "N/A"}
┃
╰━━━━━━━━━━━━━━━━━━⬣
💡 *Tip:* ${data.tip || "Use the enhanced prompt with image generators."}`;

        await conn.sendMessage(from, { react: { text: "✅", key: mek.key } }).catch(() => {});
        await conn.sendMessage(from, { text: caption }, { quoted: mek });

    } catch (e) {
        console.error("Enhance Command Error:", e);
        await conn.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
        await reply("❌ *සර්වර් දෝෂයක් සිදු විය. කරුණාකර පසුව නැවත උත්සාහ කරන්න.*").catch(() => {});
    }
});

