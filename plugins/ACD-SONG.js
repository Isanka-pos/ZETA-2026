const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Helper function for delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Helper function for retry
const fetchWithRetry = async (url, options = {}, retries = 3, delayMs = 2000) => {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await axios.get(url, {
                timeout: 30000,
                ...options
            });
            return response;
        } catch (error) {
            console.log(`Attempt ${i + 1}/${retries} failed for: ${url}`);
            console.log(`Error: ${error.message}`);
            
            if (i < retries - 1) {
                console.log(`Waiting ${delayMs}ms before retry...`);
                await delay(delayMs);
            } else {
                throw error;
            }
        }
    }
};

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
        
        // Send initial processing message
        const processingMsg = await reply(`⏳ Searching for *"${q}"*...\n\n🔄 Please wait, this may take a moment.`);

        try {
            // STEP 1: SEARCH FOR THE SONG WITH RETRY
            const searchUrl = `https://hashu-apis-production.up.railway.app/api/song/search?apiKey=${API_KEY}&text=${encodeURIComponent(q)}`;
            
            console.log("SEARCHING:", searchUrl);
            
            // Try to search with retry
            const searchResponse = await fetchWithRetry(searchUrl, {}, 3, 3000);
            const searchData = searchResponse.data;

            // Check if search returned valid data
            if (!searchData || !searchData.data || !searchData.data.length) {
                // Try alternative search method - direct YouTube search fallback
                console.log("Search API returned no results, trying alternative...");
                const fallbackUrl = `https://vajiraofc-apis.vercel.app/api/ytmp3?apikey=hashimdtech@gmail.com:vajira-97489&query=${encodeURIComponent(q)}`;
                
                try {
                    const fallbackResponse = await axios.get(fallbackUrl, { timeout: 15000 });
                    if (fallbackResponse.data && fallbackResponse.data.success) {
                        // Use fallback data
                        const videoData = fallbackResponse.data.data;
                        const videoUrl = videoData.url || videoData.link;
                        const title = videoData.title || q;
                        const thumbnail = videoData.thumbnail || "";
                        const duration = videoData.duration || "Unknown";
                        const views = videoData.views || "Unknown";

                        // Send song details
                        if (thumbnail) {
                            await conn.sendMessage(from, {
                                image: { url: thumbnail },
                                caption: generateSongCaption(title, duration, views)
                            }, { quoted: mek });
                        }

                        // Download and send
                        await downloadAndSendAudio(conn, from, mek, videoUrl, title);
                        return;
                    }
                } catch (fallbackErr) {
                    console.log("Fallback search failed:", fallbackErr.message);
                    return reply("❌ Song not found. Please try with different keywords or try again later.");
                }
            }

            // Process search results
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
                    caption: generateSongCaption(title, duration, views)
                }, { quoted: mek });
            }

            // Delete processing message
            await conn.sendMessage(from, { delete: processingMsg.key });

            // STEP 2: DOWNLOAD THE SONG WITH RETRY
            const downloadUrl = `https://hashu-apis-production.up.railway.app/api/ytdl?apiKey=${API_KEY}&text=${encodeURIComponent(videoUrl)}`;
            
            console.log("DOWNLOADING:", downloadUrl);
            
            // Try to download with retry
            const downloadResponse = await fetchWithRetry(downloadUrl, {}, 3, 5000);
            let downloadData = downloadResponse.data;

            // If response is a string, parse it
            if (typeof downloadData === "string") {
                try {
                    downloadData = JSON.parse(downloadData);
                } catch (parseErr) {
                    console.log("Failed to parse download response as JSON");
                    return reply("❌ Invalid response from download server. Please try again.");
                }
            }

            // Check if download was successful
            if (!downloadData || !downloadData.success) {
                console.log("Download API Response:", downloadData);
                return reply("❌ Failed to get download link. The server might be busy. Please try again in a few minutes.");
            }

            // Get the audio download URL
            let audioUrl = null;
            let fileName = `${title}.mp3`;

            // Extract audio URL from different response structures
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
            await downloadAndSendAudio(conn, from, mek, audioUrl, fileName, title);

        } catch (error) {
            console.error("Error in song command:", error);
            
            // If it's a timeout error
            if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
                return reply("⏰ The server is taking too long to respond. Please try again in a few moments.");
            }
            
            // If it's a network error
            if (error.code === 'ECONNREFUSED' || error.message.includes('network')) {
                return reply("🌐 Network error! Please check your internet connection and try again.");
            }
            
            return reply(`❌ Download process failed: ${error.message || 'Unknown error'}`);
        }

    } catch (e) {
        console.error("Global Error:", e);
        reply(`❌ An unexpected error occurred: ${e.message}`);
    }
});

// Helper function to generate song caption
function generateSongCaption(title, duration, views) {
    return `╭━━〔 *🎵 𝗦𝗢𝗡𝗚 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥 🎵* 〕━━⬣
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

> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴅᴄᴛ ꜰʀᴇᴇ ʙᴏᴛ*`;
}

// Helper function to download and send audio
async function downloadAndSendAudio(conn, from, mek, audioUrl, fileName, title) {
    const filePath = path.join(__dirname, `song_${Date.now()}.mp3`);

    try {
        // Download audio with retry
        const audioRes = await fetchWithRetry(audioUrl, {
            responseType: "arraybuffer",
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept": "*/*"
            }
        }, 2, 3000);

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

        console.log(`✅ Audio sent: ${title}`);

    } catch (downloadErr) {
        console.error("Audio Download/Send Error:", downloadErr);
        
        // Clean up if file exists
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        
        // Fallback: Try sending directly via URL
        try {
            await conn.sendMessage(from, {
                audio: { url: audioUrl },
                mimetype: "audio/mpeg",
                ptt: false,
                fileName: fileName
            }, { quoted: mek });
            console.log(`✅ Audio sent via URL fallback: ${title}`);
        } catch (fallbackErr) {
            console.error("Fallback Send Error:", fallbackErr);
            throw new Error("Failed to download or send the audio file.");
        }
    }
                                    }
