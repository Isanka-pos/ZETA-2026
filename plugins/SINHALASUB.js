const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "sinhalasub",
    alias: ["sinosub", "ssub"],
    desc: "Search & Download Movies from SinhalaSub.lk",
    category: "search",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {
    try {
        if (!q) {
            return reply("🔍 Please provide a movie name to search. (e.g., .sinhalasub croods)");
        }

        const apiKey = "lakiya_f42cceedcc492a07cc1135b7db5f3c8da57bc3a1d992fdd55c91d6ef03b2c07e";
        
        const axiosConfig = {
            timeout: 30000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*'
            }
        };

        // STEP 1: MOVIE SEARCH
        const searchApiUrl = `https://minibot.laksidu.site/sinhalasub/search?query=${encodeURIComponent(q)}&api_key=${apiKey}`;
        const searchResponse = await axios.get(searchApiUrl, axiosConfig);
        let searchRes = searchResponse.data;

        if (typeof searchRes === "string") searchRes = JSON.parse(searchRes);

        if (!searchRes || searchRes.status !== true || !searchRes.data?.results || searchRes.data.results.length === 0) {
            return reply(`❌ No results found for "${q}" on SinhalaSub.`);
        }

        const moviesList = searchRes.data.results;

        // BUILD SEARCH LIST
        let message = `🎬 *𝗦𝗜𝗡𝗛𝗔𝗟𝗔𝗦𝗨𝗕 𝗠𝗢𝗩𝗜𝗘 𝗦𝗘𝗔𝗥𝗖𝗛* 🎬\n\n`;
        message += `🔍 *Search Query:* ${searchRes.data.query}\n`;
        message += `📌 *Reply with the movie number to view download options.* (e.g. Reply '1')\n\n`;
        message += `━━━━━━━━━━━━━━━━━━━━━━\n\n`;

        moviesList.forEach((movie, index) => {
            message += `*${index + 1}. ${movie.title}*\n`;
            message += `   🌐 Lang: ${movie.language || 'N/A'} | 🎥 Quality: ${movie.quality || 'N/A'}\n\n`;
        });

        message += `━━━━━━━━━━━━━━━━━━━━━━\n> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴅᴄᴛ ᴍᴅ ʙᴏᴛ*`;

        const sentMsg = await conn.sendMessage(from, { text: message }, { quoted: mek });
        const searchMsgID = sentMsg.key.id;

        // LISTENER 1: Movie Selection
        const movieListener = async ({ messages }) => {
            const msg = messages[0];
            if (!msg.message) return;

            const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").trim();
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;

            if (replyId !== searchMsgID || isNaN(text)) return;
            const index = parseInt(text) - 1;

            if (index < 0 || index >= moviesList.length) {
                return reply(`❌ Invalid number! Reply between 1 and ${moviesList.length}.`);
            }

            const selectedMovie = moviesList[index];
            await reply(`⏳ Fetching movie download options for:\n*${selectedMovie.title}*...`);

            try {
                // STEP 2: MOVIE INFO
                const infoApiUrl = `https://minibot.laksidu.site/sinhalasub/info?url=${encodeURIComponent(selectedMovie.url)}&api_key=${apiKey}`;
                const infoResponse = await axios.get(infoApiUrl, axiosConfig);
                let infoRes = infoResponse.data;

                if (typeof infoRes === "string") infoRes = JSON.parse(infoRes);

                const movieInfo = infoRes?.data?.movie;
                const dlLinks = infoRes?.data?.downloads;

                if (!dlLinks || dlLinks.length === 0) {
                    return reply("❌ No download links found for this movie.");
                }

                // BUILD QUALITY & SERVER LIST
                let qualityMsg = `🎬 *${movieInfo?.title || selectedMovie.title}*\n\n`;
                if (movieInfo?.rating) qualityMsg += `⭐ *Rating:* ${movieInfo.rating}\n`;
                if (movieInfo?.runtime) qualityMsg += `⏳ *Runtime:* ${movieInfo.runtime}\n`;
                if (movieInfo?.year) qualityMsg += `📅 *Year:* ${movieInfo.year}\n\n`;
                qualityMsg += `📌 *Reply with the number to start downloading:* (e.g. Reply '1')\n\n`;
                qualityMsg += `━━━━━━━━━━━━━━━━━━━━━━\n\n`;

                dlLinks.forEach((link, i) => {
                    const qName = link.quality || 'Download Option';
                    const server = link.server || link.link_text || 'Server';
                    const size = link.size ? `[${link.size}]` : '';
                    qualityMsg += `*${i + 1}. ${qName}* - ${server} ${size}\n`;
                });

                qualityMsg += `\n━━━━━━━━━━━━━━━━━━━━━━\n> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴅᴄᴛ ᴍᴅ ʙᴏᴛ*`;

                const posterUrl = movieInfo?.poster || selectedMovie.poster;

                const sentInfoMsg = await conn.sendMessage(from, { 
                    image: { url: posterUrl }, 
                    caption: qualityMsg 
                }, { quoted: msg });
                
                const infoMsgID = sentInfoMsg.key.id;

                // LISTENER 2: Quality Selection & Movie Download
                const qualityListener = async ({ messages: dlMessages }) => {
                    const dlMsg = dlMessages[0];
                    if (!dlMsg.message) return;

                    const qText = (dlMsg.message.conversation || dlMsg.message.extendedTextMessage?.text || "").trim();
                    const qReplyId = dlMsg.message.extendedTextMessage?.contextInfo?.stanzaId;

                    if (qReplyId !== infoMsgID || isNaN(qText)) return;
                    const qIndex = parseInt(qText) - 1;

                    if (qIndex < 0 || qIndex >= dlLinks.length) {
                        return reply(`❌ Invalid selection! Reply between 1 and ${dlLinks.length}.`);
                    }

                    const selectedQuality = dlLinks[qIndex];
                    const linkPageUrl = selectedQuality.link_page;

                    if (!linkPageUrl) {
                        return reply("❌ Invalid link page URL.");
                    }

                    await reply(`🚀 Downloading *${selectedQuality.quality || 'Movie'}* (${selectedQuality.server || ''})...\n\nPlease wait a few minutes while the full movie file transfers! 📥`);

                    try {
                        // STEP 3: DIRECT DOWNLOAD API
                        const downloadApiUrl = `https://minibot.laksidu.site/sinhalasub/download?url=${encodeURIComponent(linkPageUrl)}&api_key=${apiKey}`;
                        const downloadResponse = await axios.get(downloadApiUrl, axiosConfig);
                        let dlRes = downloadResponse.data;

                        if (typeof dlRes === "string") dlRes = JSON.parse(dlRes);

                        const directUrl = dlRes?.data?.download?.url || dlRes?.data?.downloadUrl || dlRes?.data?.url || dlRes?.url;

                        if (!directUrl) {
                            return reply("❌ Failed to extract direct download link.");
                        }

                        const fileType = dlRes?.data?.download?.type || (selectedQuality.quality === "SRT" ? "srt" : "mp4");
                        const cleanTitle = (movieInfo?.title || selectedMovie.title).replace(/[^a-zA-Z0-9 ]/g, "").trim();

                        const isSub = fileType === "srt" || selectedQuality.quality === "SRT";
                        const ext = isSub ? ".srt" : `.${fileType}`;
                        const mime = isSub ? "text/plain" : (fileType === "mp4" ? "video/mp4" : "video/x-matroska");

                        // STEP 4: FETCH FULL STREAM WITH UNLIMITED SIZE/REDIRECT HANDLING
                        let documentData;
                        try {
                            const streamRes = await axios({
                                method: 'get',
                                url: directUrl,
                                responseType: 'stream',
                                maxContentLength: Infinity,
                                maxBodyLength: Infinity,
                                timeout: 300000, // 5 min timeout for large file downloads
                                maxRedirects: 10,
                                headers: {
                                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36',
                                    'Accept': '*/*',
                                    'Referer': 'https://sinhalasub.lk/'
                                }
                            });
                            documentData = streamRes.data;
                        } catch (streamErr) {
                            console.log("Stream fetch fallback to direct URL:", streamErr.message);
                            documentData = { url: directUrl }; // Fallback to direct URL if stream drops
                        }

                        // SEND REAL MOVIE FILE
                        await conn.sendMessage(from, {
                            document: documentData,
                            mimetype: mime,
                            fileName: `${cleanTitle}${ext}`,
                            caption: `🎬 *${movieInfo?.title || selectedMovie.title}*\n✨ Quality: ${selectedQuality.quality || 'HD'}\n📦 Server: ${selectedQuality.server || 'N/A'}\n\n> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴅᴄᴛ ᴍᴅ ʙᴏᴛ*`
                        }, { quoted: dlMsg });

                        conn.ev.off("messages.upsert", qualityListener);

                    } catch (err) {
                        console.error("Download Error:", err);
                        reply("❌ Failed to process the download.");
                    }
                };

                conn.ev.on("messages.upsert", qualityListener);
                conn.ev.off("messages.upsert", movieListener);

            } catch (err) {
                console.error("SinhalaSub Info Error:", err);
                reply("❌ Failed to fetch movie details.");
            }
        };

        conn.ev.on("messages.upsert", movieListener);

    } catch (e) {
        console.error("Global Error in SinhalaSub Flow:", e);
        reply("❌ An error occurred during search.");
    }
});
