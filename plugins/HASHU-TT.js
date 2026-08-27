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

        // USING YOUR WORKING API
        const apiUrl = `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(q)}&apitoken=${API_TOKEN}`;
        
        const response = await axios.get(apiUrl, { 
            timeout: 30000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json'
            }
        });
        
        const data = response.data;
        console.log("API RESPONSE =>", JSON.stringify(data, null, 2));

        // Check if API returned success
        if (!data.success || !data.result || !data.result.data) {
            return reply("❌ *ZETA MINI*\n\nFailed to fetch video data.\n\n*Error:* Invalid response from API");
        }

        const videoData = data.result.data;
        
        // Extract video URLs
        const videoUrl = videoData.play || videoData.hdplay || videoData.wmplay || '';
        const title = videoData.title || 'TikTok Video';
        const thumbnail = videoData.cover || videoData.origin_cover || 'https://files.catbox.moe/8k0m9p.jpg';
        const duration = videoData.duration || 0;
        const author = videoData.author?.nickname || videoData.author?.unique_id || 'Unknown';
        const likes = videoData.digg_count || 0;
        const comments = videoData.comment_count || 0;
        const shares = videoData.share_count || 0;

        if (!videoUrl || !videoUrl.startsWith('http')) {
            return reply("❌ *ZETA MINI*\n\nCould not extract video link.\nThe video might be private or unavailable.");
        }

        // Create caption with video info
        const caption = `╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🤖 *Bot:* ZETA MINI
┃ 📹 *Title:* ${title.substring(0, 60)}${title.length > 60 ? '...' : ''}
┃ 👤 *Author:* ${author}
┃ ⏱️ *Duration:* ${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}
┃ ❤️ *Likes:* ${likes.toLocaleString()}
┃ 💬 *Comments:* ${comments.toLocaleString()}
┃ 🔄 *Shares:* ${shares.toLocaleString()}
┃ ✅ *Download Completed ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
✨ *Powered by ZETA MINI* ✨`;

        // SEND VIDEO
        await conn.sendMessage(from, {
            video: { url: videoUrl },
            mimetype: "video/mp4",
            caption: caption,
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
        
        // Try fallback API if main fails
        try {
            const fallbackApi = `https://api.tikwm.com/api/?url=${encodeURIComponent(q)}`;
            const fallbackResponse = await axios.get(fallbackApi, {
                timeout: 15000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });
            
            const fallbackData = fallbackResponse.data;
            if (fallbackData.data && fallbackData.data.play) {
                const videoUrl = fallbackData.data.play;
                const title = fallbackData.data.title || 'TikTok Video';
                const thumbnail = fallbackData.data.cover || '';
                
                await conn.sendMessage(from, {
                    video: { url: videoUrl },
                    mimetype: "video/mp4",
                    caption: `╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🤖 *Bot:* ZETA MINI
┃ 📹 *${title.substring(0, 80)}*
┃ ✅ *Download Completed ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
✨ *Powered by ZETA MINI* ✨`,
                    contextInfo: {
                        externalAdReply: {
                            title: title.substring(0, 50),
                            body: "🎵 ZETA MINI - TikTok Downloader",
                            thumbnailUrl: thumbnail || "https://files.catbox.moe/8k0m9p.jpg",
                            mediaType: 1,
                            renderLargerThumbnail: true,
                            sourceUrl: q
                        }
                    }
                }, { quoted: mek });
                
                await conn.sendMessage(from, {
                    react: { text: "✅", key: mek.key }
                });
                return;
            }
        } catch (fallbackError) {
            console.log("FALLBACK ERROR =>", fallbackError.message);
        }
        
        reply("❌ *ZETA MINI*\n\nTikTok download failed.\n\n*Error:* " + (e.message || "Unknown error") + "\n\n*Please try another video or try again later.*");
    }
});
