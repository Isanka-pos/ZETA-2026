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

        // API REQUEST - Using a more reliable TikTok API
        const api = `https://api.tikmate.app/api/lookup?url=${encodeURIComponent(q)}`;
        
        const response = await axios.get(api, { 
            timeout: 30000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        
        const data = response.data;
        console.log("TIKTOK API RESPONSE =>", JSON.stringify(data, null, 2));

        // Extract video URL from Tikmate API response
        let videoUrl = '';
        let title = '';
        let thumbnail = '';

        // Tikmate API response format
        if (data.video_url || data.url) {
            videoUrl = data.video_url || data.url || '';
            title = data.title || data.description || 'TikTok Video';
            thumbnail = data.thumbnail || data.thumb || '';
        }

        // If no video URL found, try alternative API
        if (!videoUrl || !videoUrl.startsWith('http')) {
            // Fallback API - SSSTikTok
            const fallbackApi = `https://api.ssstik.io/convert?url=${encodeURIComponent(q)}`;
            const fallbackResponse = await axios.get(fallbackApi, {
                timeout: 30000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });
            
            const fallbackData = fallbackResponse.data;
            console.log("FALLBACK API RESPONSE =>", JSON.stringify(fallbackData, null, 2));
            
            if (fallbackData.link) {
                videoUrl = fallbackData.link;
                title = fallbackData.title || 'TikTok Video';
                thumbnail = fallbackData.thumbnail || fallbackData.thumb || '';
            }
        }

        // Try regex extraction as last resort
        if (!videoUrl || !videoUrl.startsWith('http')) {
            const text = JSON.stringify(data);
            // Match any MP4 URL
            const mp4Match = text.match(/https?:\/\/[^\s"']+\.mp4[^\s"']*/gi);
            if (mp4Match && mp4Match.length > 0) {
                videoUrl = mp4Match[0].replace(/\\/g, '').replace(/"/g, '');
            }
            
            // Try to find any video URL
            if (!videoUrl || !videoUrl.startsWith('http')) {
                const videoMatch = text.match(/https?:\/\/[^\s"']+(?:video|download|play)[^\s"']*/gi);
                if (videoMatch && videoMatch.length > 0) {
                    videoUrl = videoMatch[0].replace(/\\/g, '').replace(/"/g, '');
                }
            }
        }

        // Clean the URL
        videoUrl = videoUrl.replace(/\\/g, '').trim();

        console.log("FINAL VIDEO URL =>", videoUrl);

        if (!videoUrl || !videoUrl.startsWith('http')) {
            return reply("❌ *ZETA MINI*\n\nCould not extract video link.\nThe video might be private or unavailable.\n\n*Please try another TikTok video.*");
        }

        // Set default values if not found
        if (!title) title = "TikTok Video";
        if (!thumbnail) thumbnail = "https://files.catbox.moe/8k0m9p.jpg";

        // Get video info for better caption
        let videoInfo = '';
        if (title && title.length > 0) {
            videoInfo = `📹 *${title.substring(0, 80)}*`;
        }

        // SEND VIDEO
        await conn.sendMessage(from, {
            video: { url: videoUrl },
            mimetype: "video/mp4",
            caption: `╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🤖 *Bot:* ZETA MINI
┃ ${videoInfo}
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
        
        // Try one more API as last resort
        try {
            // Try using tikdown API
            const lastResortApi = `https://tikdown.org/api/ajaxSearch?q=${encodeURIComponent(q)}`;
            const lastResortResponse = await axios.get(lastResortApi, {
                timeout: 15000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });
            
            const lastData = lastResortResponse.data;
            console.log("LAST RESORT API RESPONSE =>", JSON.stringify(lastData, null, 2));
            
            if (lastData.video) {
                const videoUrl = lastData.video;
                const title = lastData.title || 'TikTok Video';
                const thumbnail = lastData.thumbnail || '';
                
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
        } catch (lastError) {
            console.log("LAST RESORT ERROR =>", lastError.message);
        }
        
        reply("❌ *ZETA MINI*\n\nTikTok download failed.\n\n*Error:* " + (e.message || "Unknown error") + "\n\n*Please try another video or try again later.*");
    }
});
