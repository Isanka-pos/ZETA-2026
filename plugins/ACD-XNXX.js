const { cmd } = require("../command");
const axios = require("axios");

const API_KEY = "MR_HASHUU_SECRET_123";
const BASE_URL = "https://hashuu-apis-official.vercel.app";

cmd({
    pattern: "xvsearch",
    alias: ["xvs", "xvlist"],
    react: "🔞",
    desc: "Search and download XVideos via interactive reply",
    category: "download",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return reply("❌ *Query required!* Usage: `.xvsearch <search term>`");
        }

        const searchEndpoint = `${BASE_URL}/xvsearch?query=${encodeURIComponent(q)}&apikey=${API_KEY}`;
        const { data } = await axios.get(searchEndpoint);
        const results = data?.result || data?.results || data?.data || [];

        if (!data || !results.length) {
            return reply("⚠️ No results found for your search term.");
        }

        let responseMsg = `🔞 *XVIDEOS SEARCH ENGINE*\n\n📌 *Query:* _${q}_\n\n`;
        const listItems = [];

        results.slice(0, 10).forEach((item, index) => {
            const num = index + 1;
            responseMsg += `*${num}.* ${item.title || "Untitled Video"}\n`;
            if (item.duration) responseMsg += `   ⏱️ _Duration: ${item.duration}_\n`;
            responseMsg += `\n`;

            listItems.push({
                title: item.title,
                url: item.url || item.link
            });
        });

        responseMsg += `───\n👉 *Reply to this message with a number (1-${listItems.length}) to download.*`;

        const sentMsg = await conn.sendMessage(from, { text: responseMsg }, { quoted: mek });
        const targetMessageId = sentMsg?.key?.id;

        if (!targetMessageId) return;

        const replyHandler = async ({ messages }) => {
            try {
                const incomingMsg = messages[0];
                if (!incomingMsg?.message) return;

                const text = (
                    incomingMsg.message.conversation ||
                    incomingMsg.message.extendedTextMessage?.text ||
                    ""
                ).trim();

                const quotedId = incomingMsg.message.extendedTextMessage?.contextInfo?.stanzaId;

                if (quotedId !== targetMessageId) return;

                const selectedIndex = parseInt(text) - 1;

                if (isNaN(selectedIndex) || selectedIndex < 0 || selectedIndex >= listItems.length) {
                    return await conn.sendMessage(from, { 
                        text: `⚠️ Invalid selection! Reply with a number between 1 and ${listItems.length}.` 
                    }, { quoted: incomingMsg });
                }

                conn.ev.off("messages.upsert", replyHandler);
                clearTimeout(sessionTimeout);

                const selectedVideo = listItems[selectedIndex];

                await conn.sendMessage(from, { 
                    text: `⏳ Processing: *${selectedVideo.title}*\nPlease wait...` 
                }, { quoted: incomingMsg });

                const downloadEndpoint = `${BASE_URL}/xvideo?url=${encodeURIComponent(selectedVideo.url)}&apikey=${API_KEY}`;
                const dlResponse = await axios.get(downloadEndpoint);
                const dlData = dlResponse?.data;

                if (!dlData || !dlData.download_url) {
                    return await conn.sendMessage(from, { 
                        text: "❌ Unable to retrieve media stream for this video." 
                    }, { quoted: incomingMsg });
                }

                if (dlData.thumbnail) {
                    await conn.sendMessage(from, {
                        image: { url: dlData.thumbnail },
                        caption: `🔞 *${dlData.title || selectedVideo.title}*\n\n⬇️ *Uploading video...*`
                    }, { quoted: incomingMsg });
                }

                await conn.sendMessage(from, {
                    video: { url: dlData.download_url },
                    mimetype: "video/mp4",
                    caption: `✅ *Download Complete*`
                }, { quoted: incomingMsg });

            } catch (err) {
                console.error("[XV-Download Error]:", err.message);
            }
        };

        conn.ev.on("messages.upsert", replyHandler);

        const sessionTimeout = setTimeout(() => {
            conn.ev.off("messages.upsert", replyHandler);
        }, 180000);

    } catch (e) {
        console.error("[XV-Search Plugin Error]:", e.message);
        reply(`❌ Error processing request: ${e.message}`);
    }
});
