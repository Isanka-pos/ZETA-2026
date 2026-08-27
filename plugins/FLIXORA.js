const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "flixora",
    alias: ["flx", "fmovie"],
    desc: "Search movies from Flixora API",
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
        console.log("Flixora command triggered with query:", q);

        if (!q) {
            return reply("🔍 Please provide a movie name to search. (e.g., .flixora ice)");
        }

        // MOVIE SEARCH API
        const searchApiUrl = `https://movieweb-4ac961e309c6.herokuapp.com/flixora/search?query=${encodeURIComponent(q)}`;
        
        // 403 BLOCK EKA BYPASS KIRIMA SANDAHA HEADERS EKA ADD KARA ATH
        const searchResponse = await axios.get(searchApiUrl, {
            timeout: 15000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*'
            }
        });
        
        let searchRes = searchResponse.data;

        if (typeof searchRes === "string") searchRes = JSON.parse(searchRes);

        if (!searchRes || searchRes.status !== true || !searchRes.results || searchRes.results.length === 0) {
            return reply(`❌ No results found for "${q}" on Flixora.`);
        }

        const moviesList = searchRes.results;

        // BUILD SEARCH LIST MESSAGE
        let message = `🎬 *𝗙𝗟𝗜𝗫𝗢𝗥𝗔 𝗠𝗢𝗩𝗜𝗘 𝗦𝗘𝗔𝗥𝗖𝗛* 🎬\n\n`;
        message += `🔍 *Search Query:* ${searchRes.query}\n`;
        message += `📊 *Total Results:* ${searchRes.total}\n\n`;
        message += `📌 *Reply to this message with the movie number to view details.* (e.g. Reply '1')\n\n`;
        message += `━━━━━━━━━━━━━━━━━━━━━━\n\n`;

        moviesList.forEach((movie, index) => {
            message += `*${index + 1}. ${movie.title}*\n`;
            message += `   ⭐ Rating: ${movie.rating || 'N/A'} | 📅 Year: ${movie.year || 'N/A'}\n\n`;
        });

        message += `━━━━━━━━━━━━━━━━━━━━━━\n`;
        message += `> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴅᴄᴛ ᴍᴅ ʙᴏᴛ*`;

        // SEND SEARCH RESULTS AND GET MESSAGE ID
        const sentMsg = await conn.sendMessage(from, { text: message }, { quoted: mek });
        const messageID = sentMsg.key.id;

        // REPLY LISTENER FOR NUMBER SELECTION
        const listener = async ({ messages }) => {
            const msg = messages[0];
            if (!msg.message) return;

            const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").trim();
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;

            if (replyId !== messageID) return;

            if (isNaN(text)) return;
            const index = parseInt(text) - 1;

            if (index < 0 || index >= moviesList.length) {
                return reply(`❌ Invalid number! Please reply with a number between 1 and ${moviesList.length}.`);
            }

            const movieData = moviesList[index];
            const genresText = Array.isArray(movieData.genres) ? movieData.genres.join(', ') : (movieData.genres || 'N/A');

            const detailsText = `╭━━〔 *🎬 𝗙𝗟𝗜𝗫𝗢𝗥𝗔 𝗠𝗢𝗩𝗜𝗘 𝗗𝗘𝗧𝗔𝗜𝗟𝗦* 〕━━⬣
┃
┃ • *📝 Title:* ${movieData.title}
┃ • *📅 Year:* ${movieData.year || 'N/A'}
┃ • *⭐ Rating:* ${movieData.rating || 'N/A'}
┃ • *🎭 Genres:* ${genresText}
┃ • *🌐 Language:* ${movieData.language || 'N/A'}
┃ • *⏳ Runtime:* ${movieData.runtime || 'N/A'}
┃ • *🎬 Type:* ${movieData.type || 'N/A'}
┃
╰━━━━━━━━━━━━━━━━━━⬣
> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴅᴄᴛ ᴍᴅ ʙᴏᴛ*`;

            try {
                if (movieData.poster) {
                    await conn.sendMessage(from, { 
                        image: { url: movieData.poster }, 
                        caption: detailsText 
                    }, { quoted: msg });
                } else {
                    await reply(detailsText);
                }

                conn.ev.off("messages.upsert", listener);

            } catch (err) {
                console.error("Flixora Details Error:", err);
                reply("❌ An error occurred while fetching details.");
            }
        };

        conn.ev.on("messages.upsert", listener);

    } catch (e) {
        console.error("Global Error in Flixora Flow:", e);
        reply("❌ An error occurred while searching.");
    }
});
