const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

cmd({
    pattern: "song",
    alias: ["play", "audio"],
    desc: "YouTube Song Downloader",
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
            return reply("🎵 Give a song name or YouTube link.");
        }

        const API_KEY = "hashu_cd4b0a9d325539de660602e7d8d38d61";
        
        // STEP 1: SEARCH FOR THE SONG
        const searchUrl = `https://hashu-apis-production.up.railway.app/api/song/search?apiKey=${API_KEY}&text=${encodeURIComponent(q)}`;
        
        console.log("SEARCHING:", searchUrl);
        const searchResponse = await axios.get(searchUrl, { timeout: 15000 });
        const searchData = searchResponse.data;
        
        if (!searchData || !searchData.data || !searchData.data.length) {
            return reply("❌ Song not found. Please try with different keywords.");
        }

        // Get the first search result
        const firstResult = searchData.data[0];
        const videoUrl = firstResult.url;
        const title = firstResult.title;
        const thumbnail = firstResult.thumbnail || firstResult.image || "";
        const duration = firstResult.duration || "Unknown";
        const views = firstResult.views || "Unknown";

        // SEND THUMBNAIL AND DETAILS
        if (thumbnail) {
            await conn.sendMessage(from, {
                image: { url: thumbnail },
                caption:
`╭━━〔 *🎵 𝗦𝗢𝗡𝗚 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥 🎵* 〕━━⬣
┃
┃ *• 🎶 ${title}*
┃ 
┃ *• ⏱ ${duration}*
┃
┃ *• 👀 ${views} Views*
┃
┃ ✨ 𝗦𝗢𝗡𝗚 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚...
╰━━━━━━━━━━━━━━━━━━⬣
*𝗖𝗢𝗡𝗡𝗘𝗖𝗧 𝗕𝗢𝗧 𝗙𝗥𝗘𝗘 🤍✨*
*https://zeta-f5a11857789d.herokuapp.com/*

> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴅᴄᴛ ꜰʀᴇᴇ ʙᴏᴛ*`
            }, { quoted: mek });
        }

        // STEP 2: DOWNLOAD THE SONG USING VIDEO URL
        const downloadUrl = `https://hashu-apis-production.up.railway.app/api/ytdl?apiKey=${API_KEY}&text=${encodeURIComponent(videoUrl)}`;
        
        console.log("DOWNLOADING:", downloadUrl);
        const downloadResponse = await axios.get(downloadUrl, { timeout: 30000 });
        let downloadData = downloadResponse.data;

        // If response is a string, parse it
        if (typeof downloadData === "string") {
            downloadData = JSON.parse(downloadData);
        }

        // Check if download was successful
        if (!downloadData || !downloadData.success) {
            console.log("Download API Response:", downloadData);
            return reply("❌ Failed to get download link. Please try again later.");
        }

        // Get the audio download URL
        let audioUrl = null;
        let fileName = `${title}.mp3`;

        // Try to get audio URL from different possible response structures
        if (downloadData.data && downloadData.data.download && downloadData.data.download.url) {
            audioUrl = downloadData.data.download.url;
            fileName = downloadData.data.download.filename || fileName;
        } else if (downloadData.data && downloadData.data.url) {
            audioUrl = downloadData.data.url;
        } else if (downloadData.download && downloadData.download.url) {
            audioUrl = downloadData.download.url;
        } else if (downloadData.url) {
            audioUrl = downloadData.url;
        }

        if (!audioUrl) {
            console.log("Could not extract audio URL from:", downloadData);
            return reply("❌ Could not extract download URL from API response.");
        }

        console.log("AUDIO DOWNLOAD URL =>", audioUrl);

        // STEP 3: DOWNLOAD AND SEND AUDIO
        const filePath = path.join(__dirname, `song_${Date.now()}.mp3`);

        try {
            // Download audio as buffer
            const audioRes = await axios({
                url: audioUrl,
                method: "GET",
                responseType: "arraybuffer",
                headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    "Accept": "*/*"
                },
                timeout: 60000
            });

            // Save to file
            fs.writeFileSync(filePath, audioRes.data);

            // Send audio to WhatsApp
            await conn.sendMessage(from, {
                audio: fs.readFileSync(filePath),
                mimetype: "audio/mpeg",
                ptt: false,
                fileName: fileName
            }, { quoted: mek });

            // Clean up temp file
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }

        } catch (downloadErr) {
            console.error("Audio Download/Send Error:", downloadErr);
            
            // Fallback: Try sending directly via URL
            try {
                await conn.sendMessage(from, {
                    audio: { url: audioUrl },
                    mimetype: "audio/mpeg",
                    ptt: false,
                    fileName: fileName
                }, { quoted: mek });
            } catch (fallbackErr) {
                console.error("Fallback Send Error:", fallbackErr);
                reply("❌ Failed to download or send the audio file. Please try again.");
            }

            // Clean up if file exists
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }

    } catch (e) {
        console.error("Global Error:", e);
        reply(`❌ Download process failed: ${e.message}`);
    }
});
