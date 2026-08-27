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

        if (
            !q.includes("tiktok.com") &&
            !q.includes("vm.tiktok.com") &&
            !q.includes("vt.tiktok.com")
        ) {
            return reply("❌ *Invalid TikTok URL*\n\nPlease provide a valid TikTok video link.");
        }

        await reply("⏳ *ZETA MINI - Downloading TikTok video...*");

        // API REQUEST
        const api = `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(q)}&apitoken=${API_TOKEN}`;

        const response = await axios.get(api, { timeout: 30000 });
        const data = response.data;

        console.log("TIKTOK API =>", JSON.stringify(data, null, 2));

        // FIND VIDEO URL - Multiple response format support
        const findVideo = (obj) => {
            if (!obj) return null;

            // STRING
            if (typeof obj === "string") {
                if (
                    obj.startsWith("http") &&
                    (
                        obj.includes(".mp4") ||
                        obj.includes("video") ||
                        obj.includes("download")
                    )
                ) {
                    return obj;
                }
            }

            // OBJECT
            if (typeof obj === "object") {
                // Check common keys first
                const commonKeys = ['video', 'videoUrl', 'url', 'download', 'play', 'hdplay', 'watermark', 'no_watermark', 'nowatermark'];
                
                for (let key of commonKeys) {
                    if (obj[key] && typeof obj[key] === "string" && obj[key].startsWith("http")) {
                        return obj[key];
                    }
                }

                // Recursive search
                for (let key in obj) {
                    const found = findVideo(obj[key]);
                    if (found) return found;
                }
            }

            return null;
        };

        // GET VIDEO URL
        let videoUrl = findVideo(data);
        
        // If no direct URL found, try to find in specific paths
        if (!videoUrl && data.data) {
            videoUrl = findVideo(data.data);
        }
        
        if (!videoUrl && data.result) {
            videoUrl = findVideo(data.result);
        }

        console.log("VIDEO URL =>", videoUrl);

        if (!videoUrl) {
            // Try to find any URL in the response
            const allUrls = JSON.stringify(data).match(/https?:\/\/[^\s"']+/g);
            if (allUrls && allUrls.length > 0) {
                videoUrl = allUrls.find(url => 
                    url.includes(".mp4") || 
                    url.includes("video") || 
                    url.includes("download")
                );
            }
        }

        if (!videoUrl) {
            return reply("❌ *ZETA MINI*\n\nTikTok download link not found.\nThe video might be private or deleted.");
        }

        // TITLE
        const title = 
            data?.title || 
            data?.desc ||
            data?.description ||
            data?.result?.title ||
            data?.data?.title ||
            data?.data?.desc ||
            "TIKTOK VIDEO";

        // THUMBNAIL
        const thumb = 
            data?.thumbnail ||
            data?.cover ||
            data?.result?.thumbnail ||
            data?.data?.cover ||
            data?.data?.thumbnail ||
            "https://files.catbox.moe/8k0m9p.jpg";

        // SEND VIDEO
        await conn.sendMessage(from, {
            video: {
                url: videoUrl
            },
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
                    thumbnailUrl: thumb,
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
        reply("❌ *ZETA MINI*\n\nTikTok download failed.\nThe server might be busy or the URL is invalid.\n\n*Please try again later.*");
    }
});
