const { cmd } = require('../command');
const axios = require('axios');

const API_TOKEN = "aWK0z4";

cmd({
    pattern: "tiktok",
    alias: ["tt", "ttdl"],
    desc: "TikTok Video Downloader",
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

        // TRY MULTIPLE CDN URLS IN ORDER (no-watermark first, then hd, then watermark)
        const candidateUrls = [info.play, info.hdplay, info.wmplay].filter(Boolean);

        console.log("CANDIDATE URLS =>", candidateUrls);

        let videoBuffer = null;

        for (const url of candidateUrls) {

            try {

                console.log("⬇️ Trying to download from:", url);

                const videoRes = await axios.get(url, {
                    responseType: "arraybuffer",
                    timeout: 30000, // 30s timeout so it never hangs forever
                    headers: {
                        "User-Agent":
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                        "Referer": "https://www.tiktok.com/",
                        "Accept": "*/*",
                        "Accept-Encoding": "identity",
                        "Range": "bytes=0-"
                    },
                    maxContentLength: Infinity,
                    maxBodyLength: Infinity,
                    maxRedirects: 5
                });

                videoBuffer = Buffer.from(videoRes.data);

                console.log("✅ Download success. Size:", videoBuffer.length, "bytes");

                break; // stop after first successful download

            } catch (dlErr) {
                console.log(
                    "❌ DOWNLOAD FAILED FOR THIS URL =>",
                    dlErr.code || dlErr.message
                );
                // try next candidate url
            }
        }

        if (!videoBuffer) {
            console.log("🚫 All CDN download attempts failed.");
            return reply(
                "❌ Failed to fetch the video file from TikTok CDN (server may be blocking the request). Please try again."
            );
        }

        // SEND VIDEO
        await conn.sendMessage(from, {
            video: videoBuffer,
            mimetype: "video/mp4",
            caption:
`╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🎬 ${title}
┃ *✅ Download Completed ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
*ᴄᴏɴɴᴇᴄᴛ ɴᴏᴡ ʙᴏᴛ ꜰʀᴇᴇ 👨‍💻🤍*
*https://dct.fwh.is*

> *𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗗𝗖𝗧 𝗙𝗥𝗘𝗘 𝗕𝗢𝗧 🌩️✨*`,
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
