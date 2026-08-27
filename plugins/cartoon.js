const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "cartoon",
    react: "🎬",
    alias: ["slcartoon", "cartoons"],
    desc: "Search & Download SL Cartoons",
    category: "search",
    filename: __filename
},
async (conn, mek, m, { from, q, reply, pushname }) => {
    try {
        if (!q) {
            return await reply("⚠️ කරුණාකර සෙවිය යුතු කාටූන් එකේ නම ලබාදෙන්න.\n\n*Example:* .cartoon ben 10");
        }

        const apiKey = "zanta_jCYLhRZdLWNqnc8EUnfWQ3iI";
        const apiUrl = `https://api.zanta-mini.store/api/slcartoons/search?apiKey=${apiKey}&text=${encodeURIComponent(q)}`;

        const response = await axios.get(apiUrl);
        const data = response.data;

        if (!data.success || !data.results || data.results.length === 0) {
            return await reply("❌ කිසිදු කාටූන් එකක් හමුවූයේ නැත. වෙනත් නමකින් උත්සාහ කරන්න.");
        }

        let textMsg = `🎬 *SL CARTOON SEARCH RESULTS*\n\n`;
        textMsg += `🔍 *Search:* ${q}\n`;
        textMsg += `📊 *Total Results:* ${data.total_results}\n`;
        textMsg += `───────────────────\n\n`;

        data.results.forEach((item) => {
            textMsg += `*${item.index}* ➔ ${item.title}\n`;
            textMsg += `⭐ *Rating:* ${item.rating} | 🎬 *Type:* ${item.type}\n\n`;
        });

        textMsg += `> 📌 Reply with the number (1-${data.results.length}) to get Episodes.`;

        const firstThumbnail = data.results[0].thumbnail;

        // Search Result Message එක Send කිරීම
        const sentMsg = await conn.sendMessage(from, {
            image: { url: firstThumbnail },
            caption: textMsg
        }, { quoted: mek });

        const searchMsgID = sentMsg.key.id;

        // ── STEP 1: Cartoon Number එක Reply කළ විට Handle කරන Listener එක ──
        const searchListener = async ({ messages }) => {
            const msg = messages[0];
            if (!msg.message) return;

            const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;

            // යැවූ Message එකටමද Reply කර ඇත්තේ කියා බලයි
            if (replyId !== searchMsgID) return;

            const selectedIndex = parseInt((text || "").trim());
            if (isNaN(selectedIndex)) return;

            const selectedItem = data.results.find(i => i.index === selectedIndex);
            if (!selectedItem) return;

            // Listener එක ඉවත් කිරීම (දෙපාරක් Run වීම වැළැක්වීමට)
            conn.ev.off("messages.upsert", searchListener);

            await conn.sendMessage(from, { text: "⏳ *Episodes විස්තර ලබා ගනිමින් පවතී...*" }, { quoted: msg });

            try {
                const dlApiKey = "zanta_5RBAHnr9IK0tLrCCUqKuhQZu";
                const dlApiUrl = `https://api.zanta-mini.store/api/slcartoons/dl?apiKey=${dlApiKey}&text=${encodeURIComponent(selectedItem.url)}`;

                const res = await axios.get(dlApiUrl);
                const dlData = res.data;

                if (!dlData.success || !dlData.results) {
                    return await conn.sendMessage(from, { text: "❌ මෙම කාටූන් එකේ Download Links සොයා ගැනීමට නොහැකි විය." }, { quoted: msg });
                }

                const cartoonData = dlData.results;

                let epMsg = `🎬 *${cartoonData.title}*\n\n`;
                epMsg += `📌 *Total Episodes:* ${cartoonData.total_episodes}\n`;
                epMsg += `───────────────────\n\n`;

                cartoonData.episodes.forEach((ep) => {
                    epMsg += `*${parseInt(ep.episode)}* ➔ ${ep.title}\n`;
                });

                epMsg += `\n> 📌 Reply with the Episode Number to Download.`;

                // Episodes List එක යැවීම
                const epSentMsg = await conn.sendMessage(from, { text: epMsg }, { quoted: msg });
                const epMsgID = epSentMsg.key.id;

                // ── STEP 2: Episode Number එක Reply කළ විට Video එක Send කරන Listener එක ──
                const episodeListener = async ({ messages: epMessages }) => {
                    const eMsg = epMessages[0];
                    if (!eMsg.message) return;

                    const epText = eMsg.message.conversation || eMsg.message.extendedTextMessage?.text;
                    const epReplyId = eMsg.message.extendedTextMessage?.contextInfo?.stanzaId;

                    if (epReplyId !== epMsgID) return;

                    const selectedEpNum = parseInt((epText || "").trim());
                    if (isNaN(selectedEpNum)) return;

                    const selectedEp = cartoonData.episodes.find(e => parseInt(e.episode) === selectedEpNum);
                    if (!selectedEp) return;

                    conn.ev.off("messages.upsert", episodeListener);

                    await conn.sendMessage(from, { text: `📥 *Downloading ${selectedEp.title}...*` }, { quoted: eMsg });

                    // Direct MP4 Video එක WhatsApp එකට Send කිරීම
                    await conn.sendMessage(from, {
                        video: { url: selectedEp.stream_url },
                        caption: `🎬 *${cartoonData.title}*\n▶️ *${selectedEp.title}*\n\n*𝐏𝐎𝐖𝐄𝐑𝐄𝐃 𝐁𝐘 𝐃𝐂𝐓 𝐌𝐃 𝐌𝐈𝐍𝐈 𝐁𝐎𝐓*`,
                        mimetype: 'video/mp4'
                    }, { quoted: eMsg });
                };

                conn.ev.on("messages.upsert", episodeListener);

            } catch (err) {
                console.error(err);
                await conn.sendMessage(from, { text: "❌ Download Details ලබා ගැනීමේදී දෝෂයක් සිදුවිය." }, { quoted: msg });
            }
        };

        conn.ev.on("messages.upsert", searchListener);

    } catch (error) {
        console.error("Cartoon Command Error:", error);
        await reply("❌ දත්ත ලබා ගැනීමේදී දෝෂයක් සිදු විය. පසුව උත්සාහ කරන්න.");
    }
});
