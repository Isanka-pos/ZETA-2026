const { cmd } = require("../command");
const axios = require("axios");

const API_TOKEN = "aWK0z4";
const API_URL = "https://whiteshadow-x-api.onrender.com/api/download/yt";

cmd({
    pattern: "youtube1",
    desc: "Download YouTube video using WhiteShadow API",
    category: "download",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {
    try {
        if (!q || !q.trim()) {
            return await reply("🎬 *කරුණාකර YouTube Video Link එකක් ලබාදෙන්න.*\n\n*උදාහරණය:* `.youtube1 https://www.youtube.com/watch?v=5Q6XWLsDwpk`");
        }

        await conn.sendMessage(from, { react: { text: "⏳", key: mek.key } }).catch(() => {});

        const requestUrl = `${API_URL}?url=${encodeURIComponent(q.trim())}&apitoken=${API_TOKEN}`;
        const res = await axios.get(requestUrl, { 
            timeout: 35000,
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

        if (!data || data.success !== true || !data.result?.video_url) {
            await conn.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
            return await reply("❌ *වීඩියෝ එක Download කිරීමට නොහැකි විය. Link එක පරීක්ෂා කර නැවත උත්සාහ කරන්න.*");
        }

        const metadata = data.metadata || {};
        const title = metadata.title || "YouTube Video";
        const author = metadata.author || "N/A";
        const views = metadata.views ? metadata.views.toLocaleString() : "N/A";
        const videoUrl = data.result.video_url;

        const caption = 
`╭━━〔 *🎬 YOUTUBE DOWNLOADER* 〕━━⬣
┃
┃ 📝 *Title:* ${title}
┃ 👤 *Channel:* ${author}
┃ 👁️ *Views:* ${views}
┃ 👤 *Creator:* ${data.creator || "WhiteShadow"}
┃
╰━━━━━━━━━━━━━━━━━━⬣`;

        await conn.sendMessage(from, { react: { text: "⬆️", key: mek.key } }).catch(() => {});

        await conn.sendMessage(from, {
            video: { url: videoUrl },
            caption: caption,
            mimetype: "video/mp4"
        }, { quoted: mek });

        await conn.sendMessage(from, { react: { text: "✅", key: mek.key } }).catch(() => {});

    } catch (e) {
        console.error("YouTube1 Command Error:", e);
        await conn.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
        await reply("❌ *සර්වර් දෝෂයක් සිදු විය. කරුණාකර පසුව නැවත උත්සාහ කරන්න.*").catch(() => {});
    }
});
