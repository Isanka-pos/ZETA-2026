const { cmd } = require("../command");
const axios = require('axios');

cmd({
    pattern: "song3",
    alias: ["", ""],
    react: "🎵",
    desc: "Download songs from YouTube",
    category: "download",
    use: '.song <song name>',
    filename: __filename
}, async (conn, mek, m, { from, reply, args }) => {
    try {
        // Check if the message is from the specific group
        const targetGroup = "120363431428055919@g.us";
        if (from !== targetGroup) {
            return reply("❌ *THIS COMMAND IS ONLY ALLOWED IN THE SPECIFIED GROUP!*");
        }

        // Check if user provided a song name
        if (args.length === 0) {
            return reply("❌ *PLEASE PROVIDE A SONG NAME!*\n\nExample: .song Shape of You");
        }

        const query = args.join(" ");
        
        // Search for the song
        const searchUrl = `https://api.ryzendesu.vip/api/search/ytsearch?query=${encodeURIComponent(query)}`;
        const searchRes = await axios.get(searchUrl);
        
        if (!searchRes.data || !searchRes.data.results || searchRes.data.results.length === 0) {
            return reply("❌ *NO RESULTS FOUND!*");
        }

        const video = searchRes.data.results[0];
        const videoUrl = video.url;
        const title = video.title;
        const thumbnail = video.thumbnail;
        const duration = video.duration;
        
        // Send selection menu
        const descMsg = `
╭───❀ *SONG FOUND* ❀───⊷
│
│ 🎵 *TITLE:* ${title}
│ ⏱️ *DURATION:* ${duration}
│ 🔗 *LINK:* ${videoUrl}
│
╭─── [ 📥 *SELECT AN OPTION* ] ───⊷
│ ☘︎ *1* ┃ 🎧 *AUDIO FILE (VOICE NOTE)*
│ ☘︎ *2* ┃ 📁 *DOCUMENT FILE*
╰───────────────⊷

> 📌 *REPLY TO THIS MESSAGE WITH 1 OR 2*
> ✦ *POWERED BY ZETA-MD WA BOT*
`;

        let sentMsg;
        if (thumbnail) {
            sentMsg = await conn.sendMessage(from, { image: { url: thumbnail }, caption: descMsg }, { quoted: mek });
        } else {
            sentMsg = await conn.sendMessage(from, { text: descMsg }, { quoted: mek });
        }

        const messageID = sentMsg.key.id;

        const listener = async ({ messages }) => {
            const msg = messages[0];
            if (!msg.message) return;

            const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;

            if (replyId !== messageID) return;

            const userChoice = (text || "").trim();

            if (userChoice === "1" || userChoice === "2") {
                conn.ev.off("messages.upsert", listener);

                await conn.sendMessage(from, { react: { text: "📥", key: msg.key } });
                await conn.sendMessage(from, { text: "⏳ *DOWNLOADING AUDIO... PLEASE WAIT!*" }, { quoted: msg });

                try {
                    const dlRes = await axios.get(`${DOWNLOAD_API}?apiKey=${API_KEY}&text=${encodeURIComponent(videoUrl)}&type=mp3`);
                    const dlData = dlRes.data;
                    const audioLink = dlData?.results?.direct_link || dlData?.results?.dl_link;

                    if (!audioLink) {
                        return conn.sendMessage(from, { text: "❌ *FAILED TO RETRIEVE DOWNLOAD LINK!*" }, { quoted: msg });
                    }

                    const audioResponse = await axios({
                        method: 'GET',
                        url: audioLink,
                        responseType: 'arraybuffer',
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                            'Referer': 'https://youtube-mp36.p.rapidapi.com/',
                            'Origin': 'https://youtube-mp36.p.rapidapi.com',
                            'Accept': '*/*'
                        },
                        maxRedirects: 5
                    });

                    const buffer = Buffer.from(audioResponse.data);

                    if (userChoice === "1") {
                        await conn.sendMessage(from, {
                            audio: buffer,
                            mimetype: "audio/mpeg",
                            fileName: `${title}.mp3`
                        }, { quoted: msg });
                    } else if (userChoice === "2") {
                        await conn.sendMessage(from, {
                            document: buffer,
                            mimetype: "audio/mpeg",
                            fileName: `${title}.mp3`,
                            caption: `🎵 *${title}*`
                        }, { quoted: msg });
                    }

                    await conn.sendMessage(from, { react: { text: "✅", key: msg.key } });

                } catch (dlErr) {
                    console.error("Download Step Error:", dlErr);
                    await conn.sendMessage(from, { text: "❌ *AN ERROR OCCURRED WHILE DOWNLOADING THE AUDIO!*" }, { quoted: msg });
                }
            }
        };

        conn.ev.on("messages.upsert", listener);

    } catch (e) {
        console.error("====== SONG COMMAND ERROR ======");
        console.error(e);
        reply(`❌ *AN UNEXPECTED ERROR OCCURRED!*\n\n\`\`\`${e.message || "Unknown Error"}\`\`\``);
    }
});
