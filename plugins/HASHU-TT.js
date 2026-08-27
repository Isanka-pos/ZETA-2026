const { cmd } = require('../command');
const axios = require('axios');

const API_TOKEN = "aWK0z4";

cmd({
    pattern: "tiktok",
    alias: ["tt", "ttdl"],
    desc: "TikTok Video Downloader - ZETA MINI",
    category: "download",
    react: "🎵",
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
            return reply("❌ *ZETA MINI*\n\n📌 Please provide a TikTok URL.\n\n*Example:* `.tiktok https://vt.tiktok.com/xxxxx/`");
        }

        if (!q.includes("tiktok.com")) {
            return reply("❌ *Invalid TikTok URL*\n\nPlease provide a valid TikTok video link.");
        }

        await reply("⏳ *ZETA MINI - Downloading TikTok video...*");

        // API REQUEST
        const api = `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(q)}&apitoken=${API_TOKEN}`;
        
        const response = await axios.get(api, { 
            timeout: 60000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        
        const data = response.data;
        console.log("TIKTOK API FULL RESPONSE =>", JSON.stringify(data, null, 2));

        // Try to extract video URL from various possible response formats
        let videoUrl = '';
        let title = '';
        let thumbnail = '';

        // Format 1: data.result.video or data.result.url
        if (data.result) {
            videoUrl = data.result.video || data.result.videoUrl || data.result.url || data.result.play || data.result.hdplay || data.result.download || '';
            title = data.result.title || data.result.desc || data.result.description || '';
            thumbnail = data.result.thumbnail || data.result.cover || data.result.image || '';
        }

        // Format 2: data.data.video or data.data.url
        if (!videoUrl && data.data) {
            videoUrl = data.data.video || data.data.videoUrl || data.data.url || data.data.play || data.data.hdplay || data.data.download || '';
            title = data.data.title || data.data.desc || data.data.description || '';
            thumbnail = data.data.thumbnail || data.data.cover || data.data.image || '';
        }

        // Format 3: Direct fields
        if (!videoUrl) {
            videoUrl = data.video || data.videoUrl || data.url || data.play || data.hdplay || data.download || '';
            title = data.title || data.desc || data.description || '';
            thumbnail = data.thumbnail || data.cover || data.image || '';
        }

        // Format 4: Check for no_watermark or watermark fields
        if (!videoUrl) {
            const allData = JSON.stringify(data);
            const urls = allData.match(/https?:\/\/[^\s"']+\.mp4[^\s"']*/g);
            if (urls && urls.length > 0) {
                videoUrl = urls[0].replace(/\\/g, '');
            }
        }

        // Clean the URL (remove escape characters)
        videoUrl = videoUrl.replace(/\\/g, '').trim();

        console.log("FINAL VIDEO URL =>", videoUrl);

        if (!videoUrl || !videoUrl.startsWith('http')) {
            return reply("❌ *ZETA MINI*\n\nCould not extract video link.\nThe API might have changed its response format.\n\n*Please try another TikTok video.*");
        }

        // Set default values if not found
        if (!title) title = "TIKTOK VIDEO";
        if (!thumbnail) thumbnail = "https://files.catbox.moe/8k0m9p.jpg";

        // SEND VIDEO
        await conn.sendMessage(from, {
            video: { url: videoUrl },
            mimetype: "video/mp4",
            caption: `╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🤖 *Bot:* ZETA MINI
┃ 🎬 *${title.substring(0, 100)}*
┃ ✅ *Download Completed ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
✨ *Powered by ZETA MINI* ✨`,
            contextInfo: {
                externalAdReply: {
                    title: title.substring(0, 50),
                    body: "🎵 ZETA MINI - TikTok Downloader",
                    thumbnailUrl: thumbnail,
                    mediaType: 1,
                    renderLargerThumbnail: true,
                    sourceUrl: q
                }
            }
        }, { quoted: mek });

        // Success reaction
        await conn.sendMessage(from, {
            react: { text: "✅", key: mek.key }
        });

    } catch (e) {
        console.log("ERROR =>", e.response?.data || e.message || e);
        reply("❌ *ZETA MINI*\n\nTikTok download failed.\n\n*Error:* " + (e.message || "Unknown error"));
    }
});
