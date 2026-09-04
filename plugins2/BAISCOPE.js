// plugins/baiscope.js

const { cmd } = require('../command');
const axios = require('axios');

let config;
try {
    config = require('../config');
} catch (e) {
    config = {};
}

cmd({
    pattern: "baiscope",
    desc: "Search and download movies from Baiscopes.lk",
    category: "download",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        let currentLang = config?.LANG || "SI";
        try {
            if (typeof get_set === 'function') {
                const lang = await get_set('LANG', conn.sessionId || config?.SESSION_ID);
                if (lang) currentLang = lang;
            }
        } catch (e) {
            currentLang = "SI";
        }

        const isSi = String(currentLang).toUpperCase() === "SI";

        const TEXT = {
            NEED_QUERY: isSi ? "*📍 කරුණාකර සෙවිය යුතු චිත්‍රපටයේ නම ලබා දෙන්න!*" : "*📍 Please provide a movie title to search!*",
            NOT_FOUND: isSi ? "*📛 මට ඒ නමට අදාළ චිත්‍රපට සොයාගත නොහැකි විය.*" : "*📛 Could not find any movies matching your query.*",
            FETCH_ERR: isSi ? "*❌ චිත්‍රපටයේ Download Links ලබා ගැනීමට නොහැකි විය!*" : "*❌ Failed to retrieve download links!*",
            REPLY_MENU: isSi ? "`පහත අංකයකින් Reply කර Document එක ලබා ගන්න` 🔢" : "`Reply below number to get Document` 🔢",
            INVALID: isSi ? "*⚠️ කරුණාකර මෙනුවේ ඇති නිවැරදි අංකයක් ලබා දෙන්න.*" : "*⚠️ Please reply with a valid option from the menu.*",
            ERROR: isSi ? "*❌ API සේවාවේ දෝෂයක් සිදුවිය! පසුව නැවත උත්සාහ කරන්න.*" : "*❌ An error occurred with the API!*",
            FOOTER: "*© 𝐏𝙾𝚆𝙴𝚁𝙳 𝐁𝚈 𝗭𝗘𝗧𝗔 𝗠𝗗* 🍭"
        };

        if (!q) return reply(TEXT.NEED_QUERY);

        await conn.sendMessage(from, { react: { text: "🔍", key: mek.key } });

        const apiKey = "slk_feb4c1b4888e42998f43b746336ca25e";
        const searchUrl = `https://mizuki-md-api.netlify.app/api/movie/baiscopes/search?q=${encodeURIComponent(q)}&apiKey=${apiKey}`;

        // Axios request with User-Agent header to prevent API blocking
        const searchRes = await axios.get(searchUrl, {
            timeout: 20000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        }).catch(() => null);

        if (!searchRes || !searchRes.data || !searchRes.data.status || !Array.isArray(searchRes.data.data)) {
            await conn.sendMessage(from, { react: { text: "❌", key: mek.key } });
            return reply(TEXT.NOT_FOUND);
        }

        const validMovies = searchRes.data.data.map(v => ({
            title: v.title || "🎬 Unknown Movie",
            url: v.url || "",
            image: v.image || "https://img2link.com/images/2026/08/02/982d34fbabec15c625245d735d33b71c.png",
            rating: v.rating || "N/A",
            year: v.year || "N/A"
        })).filter(v => v.url);

        if (validMovies.length === 0) {
            await conn.sendMessage(from, { react: { text: "❌", key: mek.key } });
            return reply(TEXT.NOT_FOUND);
        }

        const maxCount = Math.min(validMovies.length, 12);
        let menuText = `*🧚‍♂️⃝ 𝗭𝗘𝗧𝗔 𝗠𝗗 BAISCOPE SEARCH 🩷⃟🧚‍♂️*\n\n`;
        menuText += `*○ \`Search Query\` : -* ${q}\n`;
        menuText += `*○ \`Total Results\` : -* ${validMovies.length}\n\n`;
        menuText += `${TEXT.REPLY_MENU}\n\n`;

        for (let i = 0; i < maxCount; i++) {
            menuText += `*${i + 1} ||* 📁 Document File\n`;
            menuText += `    ┕ 🎬 ${validMovies[i].title}\n`;
            menuText += `    ┕ 📅 ${validMovies[i].year} | ⭐ ${validMovies[i].rating}\n\n`;
        }

        menuText += `${TEXT.FOOTER}`;

        const sentMsg = await conn.sendMessage(from, { 
            image: { url: validMovies[0].image },
            caption: menuText 
        }, { quoted: mek });

        // Event Listener Definition
        const listener = async (upsert) => {
            try {
                const rmsg = upsert.messages[0];
                if (!rmsg || !rmsg.message) return;

                const text = rmsg.message.conversation || rmsg.message.extendedTextMessage?.text;
                const isReplyToMe = rmsg.message.extendedTextMessage?.contextInfo?.stanzaId === sentMsg.key.id;

                if (isReplyToMe && text) {
                    const index = parseInt(text.trim()) - 1;

                    if (!isNaN(index) && index >= 0 && index < maxCount) {
                        // Success -> stop listening to prevent duplicate triggers
                        conn.ev.off('messages.upsert', listener);

                        const selectedMovie = validMovies[index];
                        await conn.sendMessage(from, { react: { text: "📥", key: rmsg.key } });

                        const detailUrl = `https://mizuki-md-api.netlify.app/api/movie/baiscopes/movie?q=${encodeURIComponent(selectedMovie.url)}&apiKey=${apiKey}`;
                        const detailRes = await axios.get(detailUrl, { 
                            timeout: 30000,
                            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
                        }).catch(() => null);

                        if (!detailRes || !detailRes.data || !detailRes.data.status || !detailRes.data.data?.dl_links) {
                            await conn.sendMessage(from, { react: { text: "❌", key: rmsg.key } });
                            return reply(TEXT.FETCH_ERR);
                        }

                        const movieData = detailRes.data.data;
                        const validDlLink = movieData.dl_links.find(l => l.direct && l.direct.startsWith('http')) || movieData.dl_links[0];

                        if (!validDlLink || !validDlLink.direct) {
                            await conn.sendMessage(from, { react: { text: "❌", key: rmsg.key } });
                            return reply(TEXT.FETCH_ERR);
                        }

                        await conn.sendMessage(from, { react: { text: "⬆️", key: rmsg.key } });

                        let docCaption = `*🧚‍♂️⃝ 𝗭𝗘𝗧𝗔 𝗠𝗗 BAISCOPE DOWNLOADER 🩷⃟🧚‍♂️*\n\n`;
                        docCaption += `*🎬 \`Title\` :* ${movieData.title || selectedMovie.title}\n`;
                        docCaption += `*📅 \`Release\` :* ${movieData.release_date || selectedMovie.year}\n`;
                        docCaption += `*⭐ \`IMDb\` :* ${movieData.imdb_rating || selectedMovie.rating}\n`;
                        docCaption += `*⏱️ \`Duration\` :* ${movieData.duration || "N/A"}\n`;
                        docCaption += `*📦 \`Size\` :* ${validDlLink.size ? validDlLink.size + " MB" : "N/A"}\n\n`;
                        docCaption += `${TEXT.FOOTER}`;

                        const downloadUrl = validDlLink.direct;
                        const cleanFileName = (movieData.title || selectedMovie.title).replace(/[^a-zA-Z0-9]/g, "_");
                        const fileName = `${cleanFileName}_ZETA_MD.mkv`;

                        await conn.sendMessage(from, { 
                            document: { url: downloadUrl }, 
                            mimetype: "video/x-matroska",
                            fileName: fileName,
                            caption: docCaption
                        }, { quoted: rmsg });

                        await conn.sendMessage(from, { react: { text: "✅", key: rmsg.key } });

                    } else {
                        await conn.sendMessage(from, { react: { text: "⚠️", key: rmsg.key } });
                        await conn.sendMessage(from, { text: TEXT.INVALID }, { quoted: rmsg });
                    }
                }
            } catch (err) {
                console.error("Reply Listener Error:", err);
                conn.ev.off('messages.upsert', listener);
                await conn.sendMessage(from, { react: { text: "❌", key: mek.key } });
            }
        };

        conn.ev.on('messages.upsert', listener);

        // Auto remove event listener after 2 minutes to save RAM
        setTimeout(() => {
            conn.ev.off('messages.upsert', listener);
        }, 120000);

    } catch (e) {
        console.error("Baiscope Main Error:", e);
        await conn.sendMessage(from, { react: { text: "❌", key: mek.key } });
        reply(TEXT.ERROR);
    }
});

