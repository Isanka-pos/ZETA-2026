const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "ටික්ටොක්",
    desc: "Download TikTok video without watermark",
    category: "download",
    filename: __filename
},
async (conn, mek, m, { q, reply }) => {
    // 1. Link එකක් දීලා තියෙද බලනවා
    if (!q) return reply("❌ Please enter TikTok video URL. (උදා: .tiktok https://vt.tiktok.com/xxxxx)");

    try {
        await reply("🔍 Downloading Started...");

        // 2. Sasa Dev API එකට ඉල්ලීමක් කරනවා
        const apiKey = "Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa";
        const url = `https://sasa-dev-api.xyz/api/tiktok?apikey=${apiKey}&url=${encodeURIComponent(q)}`;

        const res = await axios.get(url);
        const data = res.data;

        // 3. API එකෙන් Response එකක් ඇවිත් තියෙනවද බලනවා
        if (data && (data.status === true || data.status === 200 || data.success === true) && (data.result || data.data)) {

            const result = data.result || data.data;
            const videoUrl = result.video || result.video_url || result.play || result.nowm || result.no_watermark;
            const title = result.title || result.desc || "N/A";
            const author = (result.author && (result.author.nickname || result.author.username)) || result.username || "N/A";

            if (!videoUrl) {
                return reply("❌ Video link එක ලබාගන්න බැරි උනා. නැවත උත්සහ කරන්න.");
            }

            // 4. ලස්සනට පෙන්වන විස්තර ටික
            const videoInfo = `┏━━━━━━━━━━━━━━━━━━━━┓
┃ 🎵 *𝐓𝐈𝐊𝐓𝐎𝐊  𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃* 🎵
┗━━━━━━━━━━━━━━━━━━━━┛
┃ 📝 *Title:* ${title}
┃ 👤 *Author:* ${author}
┗━━━━━━━━━━━━━━━━━━━━┛

*⚡ 𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗗𝗖𝗧 𝗕𝗢𝗧*`;

            // 5. Video එක caption එකත් එක්ක සෙන්ඩ් කරනවා
            await conn.sendMessage(m.chat, {
                video: { url: videoUrl },
                caption: videoInfo
            }, { quoted: mek });

        } else {
            // 6. Video එක හොයාගන්න බැරි නම්
            reply("❌ කණගාටුයි, එම link එකෙන් video එකක් හමු වුණේ නැහැ. කරුණාකර link එක පරීක්ෂා කරන්න.");
        }

    } catch (err) {
        // 7. මොනවා හරි Error එකක් ආවොත් (API connection වගේ)
        console.error(err);
        reply("❌ දෝෂයක් සිදු වුණා: " + err.message);
    }
});
