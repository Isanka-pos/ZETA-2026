const { cmd } = require("../command");
const axios = require("axios");

const API_KEY = "Charukalk_7f32878075234df1ac7ed5e38b77f475";
const API_URL = "https://mizuki-md-api.netlify.app/api/download/youtube/mp4";

cmd({
    pattern: "video1",
    desc: "Download YouTube videos with details",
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
            return await reply("🎬 *කරුණාකර YouTube Video Link එකක් ලබාදෙන්න.*\n\n*උදාහරණය:* `.video1 https://youtu.be/...`");
        }

        await conn.sendMessage(from, { react: { text: "⏳", key: mek.key } }).catch(() => {});

        const url = `${API_URL}?url=${encodeURIComponent(q.trim())}&apikey=${API_KEY}`;
        const res = await axios.get(url, { 
            timeout: 30000,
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

        const videoData = data?.result || data?.data || data;
        const downloadUrl = videoData?.downloadUrl || videoData?.dl_url || videoData?.link || videoData?.url;

        // Extract extra fields from response
        const title = videoData?.title || "N/A";
        const channel = videoData?.author?.name || videoData?.channel || videoData?.author || "N/A";
        const duration = videoData?.duration || videoData?.timestamp || "N/A";
        const views = videoData?.views || "N/A";
        const quality = videoData?.quality || "720p";

        if (!data || (!data.status && !data.success) || !downloadUrl) {
            await conn.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
            return await reply("❌ *වීඩියෝ එක Download කිරීමට නොහැකි විය. Link එක පරීක්ෂා කර නැවත උත්සාහ කරන්න.*");
        }

        const caption = 
`╭━━〔 *🎬 YOUTUBE DOWNLOADER* 〕━━⬣
┃
┃ 📝 *Title:* ${title}
┃ 👤 *Channel:* ${channel}
┃ ⏱️ *Duration:* ${duration}
┃ 👁️ *Views:* ${views}
┃ ⚡ *Quality:* ${quality}
┃
╰━━━━━━━━━━━━━━━━━━⬣`;

        await conn.sendMessage(from, { react: { text: "⬆️", key: mek.key } }).catch(() => {});

        await conn.sendMessage(from, {
            video: { url: downloadUrl },
            caption: caption,
            mimetype: "video/mp4"
        }, { quoted: mek });

        await conn.sendMessage(from, { react: { text: "✅", key: mek.key } }).catch(() => {});

    } catch (e) {
        console.error("YT MP4 Command Error:", e);
        await conn.sendMessage(from, { react: { text: "❌", key: mek.key } }).catch(() => {});
        await reply("❌ *සර්වර් දෝෂයක් සිදු විය. කරුණාකර පසුව නැවත උත්සාහ කරන්න.*").catch(() => {});
    }
});

