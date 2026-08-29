const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

cmd({
    pattern: "ytshort",
    alias: ["", ""],
    desc: "YouTube Shorts Downloader",
    category: "download",
    react: "⬇️",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {

    try {
        if (!q) {
            return reply("🎬 *Yᴏᴜᴛᴜʙᴇ ꜱʜᴏʀᴛ විඩියෝ එකේ ලින්ක් එක දාහන්*\n\nExample: .ytshort https://youtube.com/shorts/0pGo3ny1GwY?si=FK9Xyf8UzRNvBGlj");
        }

        if (!q.includes("youtube.com") && !q.includes("youtu.be")) {
            return reply("❌ That doesn't look like a valid YouTube link.");
        }

        await reply("⏳ Downloading short, please wait...");

        // HASHU YTDL API — RESOLVES A YOUTUBE SHORTS URL TO A DIRECT MP4 LINK
        const apiUrl = `https://hashu-apis-production.up.railway.app/api/ytdl?apiKey=hashu_cd4b0a9d325539de660602e7d8d38d61&text=${encodeURIComponent(q)}&type=mp4`;

        const response = await axios.get(apiUrl, { timeout: 30000 });
        let res = response.data;

        // If response is a string, parse it to JSON object
        if (typeof res === "string") {
            res = JSON.parse(res);
        }

        // CHECK IF THE RESPONSE IS SUCCESSFUL
        if (!res || res.success !== true || !res.results || !res.results.direct_link) {
            console.log("Invalid API Response:", res);
            return reply("❌ Failed to get download link from API.");
        }

        const videoUrl = res.results.direct_link;
        const title = res.results.title || "YouTube Short";
        const uploader = res.results.uploader || "Unknown";
        const duration = res.results.duration || "N/A";

        console.log("SHORT VIDEO DOWNLOAD URL =>", videoUrl);

        // TEMP FILE PATH
        const filePath = path.join(__dirname, `short_${Date.now()}.mp4`);

        try {
            // DOWNLOAD VIDEO USING BUFFER (SOMETIMES STREAMING GETS BLOCKED)
            const videoRes = await axios({
                url: videoUrl,
                method: "GET",
                responseType: "arraybuffer",
                headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    "Accept": "*/*"
                },
                timeout: 60000
            });

            // WRITE FILE TO DISK
            fs.writeFileSync(filePath, videoRes.data);

            // SEND VIDEO TO WHATSAPP
            await conn.sendMessage(from, {
                video: fs.readFileSync(filePath),
                mimetype: "video/mp4",
                caption:
`╭━━〔 *🎬 𝗦𝗛𝗢𝗥𝗧𝗦 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ • *🎥 ${title}*
┃
┃ • *👤 ${uploader}*
┃
┃ • *⏱ ${duration}s*
╰━━━━━━━━━━━━━━━━━━⬣
*𝗖𝗢𝗡𝗡𝗘𝗖𝗧 𝗕𝗢𝗧 𝗙𝗥𝗘𝗘 🤍✨*
*https://zeta-f5a11857789d.herokuapp.com/*

> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ ꜰʀᴇᴇ ʙᴏᴛ*`
            }, { quoted: mek });

            // DELETE TEMP FILE
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }

        } catch (downloadErr) {
            console.error("Video Download/Send Error:", downloadErr);

            // Try sending directly via URL if local downloading fails
            try {
                await conn.sendMessage(from, {
                    video: { url: videoUrl },
                    mimetype: "video/mp4",
                    caption: `🎬 *${title}*`
                }, { quoted: mek });
            } catch (fallbackErr) {
                console.error("Fallback Send Error:", fallbackErr);
                reply("❌ Failed to download or send the video file.");
            }

            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }

    } catch (e) {
        console.error("Global Error:", e);
        reply("❌ Download process failed.");
    }
});
