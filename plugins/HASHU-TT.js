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
            return reply("❌ *ZETA MINI*\n\n📌 කරුණාකර TikTok URL එකක් ඇතුළත් කරන්න.\n\n*උදාහරණ:* `.tiktok https://vt.tiktok.com/xxxxx/`");
        }

        if (!q.includes("tiktok.com")) {
            return reply("❌ *වලංගු TikTok URL එකක් නොවේ*\n\nකරුණාකර නිවැරදි TikTok වීඩියෝ ලින්ක් එකක් ඇතුළත් කරන්න.");
        }

        await reply("⏳ *ZETA MINI - TikTok වීඩියෝව බාගත වෙමින්...*");

        // API CALL
        const apiUrl = `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(q)}&apitoken=${API_TOKEN}`;
        
        const response = await axios.get(apiUrl, { 
            timeout: 30000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        
        const data = response.data;

        // CHECK RESPONSE
        if (!data.success || !data.result || !data.result.data) {
            return reply("❌ *ZETA MINI*\n\nවීඩියෝ දත්ත ලබා ගැනීමට අසමත් විය.");
        }

        const videoData = data.result.data;
        
        // EXTRACT VIDEO URLS
        const videoUrl = videoData.hdplay || videoData.play || videoData.wmplay || '';
        const title = videoData.title || 'TikTok Video';
        const thumbnail = videoData.cover || videoData.origin_cover || 'https://files.catbox.moe/8k0m9p.jpg';
        const duration = videoData.duration || 0;
        const author = videoData.author?.nickname || videoData.author?.unique_id || 'Unknown';
        const likes = videoData.digg_count || 0;
        const comments = videoData.comment_count || 0;
        const shares = videoData.share_count || 0;
        const plays = videoData.play_count || 0;

        if (!videoUrl || !videoUrl.startsWith('http')) {
            return reply("❌ *ZETA MINI*\n\nවීඩියෝ ලින්ක් එක සොයා ගැනීමට නොහැකි විය.\nවීඩියෝව පෞද්ගලික හෝ නොමැති විය හැක.");
        }

        // FORMAT DURATION
        const minutes = Math.floor(duration / 60);
        const seconds = duration % 60;
        const durationText = `${minutes}:${seconds.toString().padStart(2, '0')}`;

        // CREATE CAPTION
        const caption = `╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🤖 *Bot:* ZETA MINI
┃ 📹 *ශීර්ෂය:* ${title.substring(0, 50)}${title.length > 50 ? '...' : ''}
┃ 👤 *හිමිකරු:* ${author}
┃ ⏱️ *කාලය:* ${durationText}
┃ 👁️ *නැරඹීම්:* ${plays.toLocaleString()}
┃ ❤️ *ලයික්:* ${likes.toLocaleString()}
┃ 💬 *අදහස්:* ${comments.toLocaleString()}
┃ 🔄 *බෙදාගැනීම්:* ${shares.toLocaleString()}
┃ ✅ *බාගත කිරීම සාර්ථකයි ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
✨ *ZETA MINI මගින් බල ගැන්වේ* ✨`;

        // SEND VIDEO WITH THUMBNAIL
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

        // SUCCESS REACTION
        await conn.sendMessage(from, {
            react: { text: "✅", key: mek.key }
        });

    } catch (e) {
        console.log("ERROR =>", e.message);
        
        // FALLBACK API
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
┃ ✅ *බාගත කිරීම සාර්ථකයි ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
✨ *ZETA MINI මගින් බල ගැන්වේ* ✨`,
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
        
        reply(`❌ *ZETA MINI*\n\nTikTok බාගත කිරීම අසාර්ථකයි.\n\n*දෝෂය:* ${e.message || "නොදන්නා දෝෂයක්"}\n\n*කරුණාකර වෙනත් වීඩියෝවක් උත්සාහ කරන්න.*`);
    }
});
