const { cmd } = require('../command');
const axios = require('axios');

const API_TOKEN = "aWK0z4";

cmd({
    pattern: "tiktok",
    alias: ["tt", "ttdl"],
    desc: "TikTok Video Downloader",
    category: "download",
    react: "🤫",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {

    try {

        // CHECK URL
        if (!q) {
            return reply("📌 Please provide a TikTok URL.");
        }

        if (
            !q.includes("tiktok.com") &&
            !q.includes("vt.tiktok.com") &&
            !q.includes("vm.tiktok.com")
        ) {
            return reply("❌ Invalid TikTok URL.");
        }

        await reply("⏳ Downloading TikTok video...");

        // API REQUEST
        const api = `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(q)}&apitoken=${API_TOKEN}`;

        const response = await axios.get(api);

        const data = response.data;

        console.log(
            "TIKTOK API =>",
            JSON.stringify(data, null, 2)
        );

        // CHECK SUCCESS
        if (!data || !data.success || !data.result || !data.result.data) {
            return reply("❌ TikTok download link not found.");
        }

        const info = data.result.data;

        // GET VIDEO URL (prefer no-watermark "play", fallback to hdplay/wmplay)
        const videoUrl = info.play || info.hdplay || info.wmplay;

        if (!videoUrl) {
            return reply("❌ TikTok download link not found.");
        }

        // TITLE
        const title = info.title || "TIKTOK VIDEO";

        // THUMBNAIL
        const thumb =
            info.cover ||
            info.origin_cover ||
            info.ai_dynamic_cover ||
            "https://files.catbox.moe/8k0m9p.jpg";

        // SEND VIDEO
        await conn.sendMessage(from, {
            video: {
                url: videoUrl
            },
            mimetype: "video/mp4",
            caption:
`╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🎬 ${title}
┃ *✅ Download Completed ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
*ᴄᴏɴɴᴇᴄᴛ ɴᴏᴡ ʙᴏᴛ ꜰʀᴇᴇ 👨‍💻🤍*
*https://zeta-f5a11857789d.herokuapp.com/*

> *𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗭𝗘𝗧𝗔 𝗙𝗥𝗘𝗘 𝗕𝗢𝗧 🌩️✨*`,
            contextInfo: {
                externalAdReply: {
                    title: title,
                    body: "🎵 TikTok Downloader",
                    thumbnailUrl: thumb,
                    mediaType: 1,
                    renderLargerThumbnail: true,
                    sourceUrl: q
                }
            }
        }, { quoted: mek });

    } catch (e) {

        console.log(
            "ERROR =>",
            e.response?.data ||
            e.message ||
            e
        );

        reply("❌ TikTok download failed.");
    }
});
