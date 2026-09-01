// =============================================
// FILE: commands.js (Combined Plugin - No Aliases)
// =============================================

const { cmd } = require("../command");
const axios = require("axios");

// =============================================
// CONFIGURATION
// =============================================
const API_KEY = "hashu_a70f3f6beed64bebddc7c36026f813f5";

// =============================================
// SONG COMMAND - 🎵
// =============================================
const SEARCH_API = "https://hashu-apis-production.up.railway.app/api/song/search";
const DOWNLOAD_API = "https://hashu-apis-production.up.railway.app/api/ytdl";

cmd({
    pattern: "song2",
    react: "🎵",
    desc: "Search and Download Songs with Reply Options",
    category: "download",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("⚠️ *PLEASE PROVIDE A SONG TITLE OR YOUTUBE LINK!*\n\n*Example:* `.song2 Ma diha`");

        reply("🔍 *SEARCHING FOR YOUR SONG...*");

        const searchRes = await axios.get(`${SEARCH_API}?apiKey=${API_KEY}&text=${encodeURIComponent(q)}`);
        const searchData = searchRes.data;

        if (!searchData || !searchData.success || !searchData.results || searchData.results.length === 0) {
            return reply("❌ *SONG NOT FOUND! PLEASE TRY ANOTHER QUERY.*");
        }

        const video = searchData.results[0];
        const videoUrl = video.url;
        const title = video.title || "Song";
        const duration = video.duration || "N/A";
        const views = video.views ? video.views.toLocaleString() : "N/A";
        const author = video.author || "N/A";
        const thumbnail = video.thumbnail;

        const descMsg = `
🎵 *─── [ SONG DOWNLOADER ] ───* 🎵

📌 *TITLE:* ${title}
👤 *ARTIST/CHANNEL:* ${author}
⏱️ *DURATION:* ${duration}
👁️ *VIEWS:* ${views}
🔗 *LINK:* ${videoUrl}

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

// =============================================
// WIFE AI COMMAND - ❤️
// =============================================
const WIFE_API = "https://hashu-apis-production.up.railway.app/api/ai/wife";
const FOOTER = "\n\n> *POWERED BY ZETA-MD*";

cmd({
    pattern: "wife",
    react: "❤️",
    desc: "Talk to your AI wife.",
    category: "ai",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return await reply(`❤️ *මොකක්ද අහන්න ඕන පැටියෝ?*\n*උදාහරණ:* .wife ඔයා මොකද කරන්නේ?${FOOTER}`);
        }

        await conn.sendMessage(from, { react: { text: "💞", key: mek.key } });

        const res = await axios.get(`${WIFE_API}?apiKey=${API_KEY}&text=${encodeURIComponent(q)}`);
        
        if (!res.data.success) {
            return await reply("❌ *තාම බැහැ පැටියෝ, පස්සේ ට්‍රයි කරන්න..*");
        }

        const aiReply = res.data.results.reply;

        await conn.sendMessage(from, {
            text: aiReply + FOOTER,
            contextInfo: {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363000000000000@newsletter',
                    newsletterName: 'ZETA MD OFFICIAL',
                    serverMessageId: 143
                }
            }
        }, {
            quoted: mek,
            additionalNodes: [
                {
                    tag: "bot",
                    attrs: { biz_bot: "1" },
                    content: [{ tag: "feedback", attrs: { type: "thumbs" } }]
                }
            ]
        });

    } catch (e) {
        console.error("Wife AI Error:", e.message);
        reply(`❌ *Error:* ${e.message}`);
    }
});

// =============================================
// AUTO AI REPLY (NO PREFIX / NO COMMAND)
// Anyone who messages the bot in private gets exactly
// ONE dynamic reply from the wife AI, bold + footer.
// If they reply to that message, they get exactly one
// more AI reply back the same way.
// NOTE: no "forwarded from channel" tag here - that
// spoofs the message's origin, which isn't something
// I'll help build.
// =============================================

// Track message IDs we've already replied to, so we NEVER reply twice
// to the same message even if the event fires more than once.
const autoReplySeenIds = new Set();

cmd({
    on: "body",   // triggers on every incoming message body (no prefix/pattern needed)
    filename: __filename
},
async (conn, mek, m, { from, body, isGroup, sender }) => {
    try {
        console.log("[AUTO-REPLY] handler fired. body:", body, "isGroup:", isGroup, "fromMe:", mek?.key?.fromMe);

        if (!body) return;

        const msgId = mek?.key?.id;
        if (!msgId) return;

        // 1) Skip if this exact message was already handled
        if (autoReplySeenIds.has(msgId)) return;

        // 2) Skip anything flagged as sent by us
        if (mek?.key?.fromMe) return;

        // 3) Extra safety: skip if the sender number is literally the bot's own number
        const botNumber = (conn?.user?.id || "").split(":")[0].split("@")[0];
        const senderNumber = (sender || mek?.key?.participant || from || "").split("@")[0];
        if (botNumber && senderNumber === botNumber) return;

        if (isGroup) return; // only private chats - remove this line if you also want groups

        // Mark as seen BEFORE sending, so overlapping events can't double-fire
        autoReplySeenIds.add(msgId);
        // keep the set from growing forever
        if (autoReplySeenIds.size > 2000) {
            const first = autoReplySeenIds.values().next().value;
            autoReplySeenIds.delete(first);
        }

        await conn.sendMessage(from, { react: { text: "💞", key: mek.key } });

        console.log("[AUTO-REPLY] calling WIFE_API with text:", body);
        const res = await axios.get(`${WIFE_API}?apiKey=${API_KEY}&text=${encodeURIComponent(body)}`);
        console.log("[AUTO-REPLY] API response:", JSON.stringify(res.data));

        if (!res.data || !res.data.success) {
            await conn.sendMessage(from, {
                text: `*තාම බැහැ පැටියෝ, පස්සේ ට්‍රයි කරන්න..*${FOOTER}\n\n_DEBUG: ${JSON.stringify(res.data)}_`
            }, { quoted: mek });
            return;
        }

        const aiReply = res.data.results?.reply;

        if (!aiReply) {
            await conn.sendMessage(from, {
                text: `*Reply එකක් හම්බුනේ නෑ*${FOOTER}\n\n_DEBUG: ${JSON.stringify(res.data)}_`
            }, { quoted: mek });
            return;
        }

        await conn.sendMessage(from, {
            text: `*${aiReply}*${FOOTER}`
        }, { quoted: mek });

    } catch (e) {
        console.error("[AUTO-REPLY] Error:", e);
        console.error("[AUTO-REPLY] Error response body:", JSON.stringify(e.response?.data));
        // TEMPORARY: send the actual error to chat so we can see what's failing
        try {
            await conn.sendMessage(from, {
                text: `❌ *DEBUG ERROR:* ${e.message}\n\n_Status: ${e.response?.status}_\n_Body: ${JSON.stringify(e.response?.data)}_`
            }, { quoted: mek });
        } catch (_) {}
    }
});

// =============================================
// NEWS COMMAND - 📰
// =============================================
const NEWS_BASE = "https://hashu-apis-production.up.railway.app/api/news";

const SOURCES = [
    { name: "Hiru News", endpoint: `${NEWS_BASE}/hiru` },
    { name: "Derana News", endpoint: `${NEWS_BASE}/derana` },
    { name: "Lankadeepa", endpoint: `${NEWS_BASE}/lankadeepa` },
    { name: "Adaderana (EN)", endpoint: `${NEWS_BASE}/adaderana-en` },
    { name: "Lanka News Web", endpoint: `${NEWS_BASE}/lankanewsweb` }
];

cmd({
    pattern: "news1",
    react: "📰",
    desc: "Interactive News Menu",
    category: "tools",
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        let menuText = `📰 *─── [ NEWS SOURCES ] ───* 📰\n\n`;
        SOURCES.forEach((src, i) => {
            menuText += `*${i + 1}* ┃ ${src.name}\n`;
        });
        menuText += `\n> 📌 *REPLY WITH THE NUMBER (1-5) TO SELECT SOURCE*`;

        const sentMsg = await conn.sendMessage(from, { text: menuText }, { quoted: mek });
        const messageID = sentMsg.key.id;

        const listener = async ({ messages }) => {
            const msg = messages[0];
            if (!msg.message) return;
            const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").trim();
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
            if (replyId !== messageID) return;

            conn.ev.off("messages.upsert", listener);

            const sourceIndex = parseInt(text) - 1;
            if (sourceIndex >= 0 && sourceIndex < SOURCES.length) {
                await reply(`⏳ *FETCHING LATEST NEWS FROM ${SOURCES[sourceIndex].name}...*`);
                
                const response = await axios.get(`${SOURCES[sourceIndex].endpoint}?apiKey=${API_KEY}&limit=20`);
                const newsList = response.data.results;

                if (!newsList || newsList.length === 0) return reply("❌ *NO NEWS FOUND!*");

                let newsMenu = `🌍 *─── [ ${SOURCES[sourceIndex].name} ] ───* 🌍\n\n`;
                newsList.forEach((n) => {
                    newsMenu += `*${n.index}* ┃ ${n.title.substring(0, 45)}...\n`;
                });
                newsMenu += `\n> 📌 *REPLY WITH THE NEWS NUMBER (1-20) TO READ FULL DETAILS*`;

                const newsMsg = await conn.sendMessage(from, { text: newsMenu }, { quoted: msg });
                
                const newsListener = async ({ messages }) => {
                    const nMsg = messages[0];
                    if (!nMsg.message) return;
                    const nText = (nMsg.message.conversation || nMsg.message.extendedTextMessage?.text || "").trim();
                    const nReplyId = nMsg.message.extendedTextMessage?.contextInfo?.stanzaId;
                    if (nReplyId !== newsMsg.key.id) return;

                    const newsIdx = parseInt(nText);
                    const selectedNews = newsList.find(n => n.index === newsIdx);

                    if (selectedNews) {
                        conn.ev.off("messages.upsert", newsListener);
                        const details = `
📰 *─── [ NEWS DETAILS ] ───* 📰

📌 *TITLE:*
> ${selectedNews.title}

📝 *DESCRIPTION:*
> ${selectedNews.description || "N/A"}

🔗 *LINK:*
> ${selectedNews.link}

📅 *DATE:*
> ${selectedNews.pubDate || "Recently"}

━━━━━━━━━━━━━━━━━━━━━━━━━━━
`;
                        await conn.sendMessage(from, { text: details }, { quoted: nMsg });
                    }
                };
                conn.ev.on("messages.upsert", newsListener);

            } else {
                reply("⚠️ *INVALID SELECTION! Please reply with 1 to 5.*");
            }
        };

        conn.ev.on("messages.upsert", listener);

    } catch (e) {
        reply(`❌ *ERROR:* ${e.message}`);
    }
});

// =============================================
// EXPORT ALL COMMANDS
// =============================================
