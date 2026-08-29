const { cmd } = require("../command");
const axios = require("axios");

const API_KEY = "zan_w8lSd1pK_t79f2pa52p";
const SEARCH_API = "https://api.zanta-mini.store/api/sinhalasub/search";
const DL_API = "https://api.zanta-mini.store/api/sinhalasub/dl";
const PENDING_TTL_MS = 3 * 60 * 1000; // 3 min

// messageID -> { type: 'movie'|'quality', ...data, timeout }
const pending = new Map();

function setPending(messageID, data) {
    const existing = pending.get(messageID);
    if (existing?.timeout) clearTimeout(existing.timeout);
    const timeout = setTimeout(() => pending.delete(messageID), PENDING_TTL_MS);
    pending.set(messageID, { ...data, timeout });
}

let listenerRegistered = false;

function registerMovieListener(conn) {
    if (listenerRegistered) return;
    listenerRegistered = true;

    conn.ev.on("messages.upsert", async ({ messages }) => {
        const msg = messages[0];
        if (!msg?.message) return;

        const text =
            msg.message.conversation ||
            msg.message.extendedTextMessage?.text;

        const replyId =
            msg.message.extendedTextMessage?.contextInfo?.stanzaId;

        if (!replyId || !text) return;

        const state = pending.get(replyId);
        if (!state) return;

        const from = msg.key.remoteJid;
        const choice = parseInt((text || "").trim(), 10);

        // ── STAGE 1: MOVIE TITLE PICKED -> FETCH QUALITIES ──
        if (state.type === "movie") {
            const picked = state.results.find((r) => r.index === choice);
            if (!picked) {
                return conn.sendMessage(from, { text: "❌ Invalid number." }, { quoted: msg });
            }

            clearTimeout(state.timeout);
            pending.delete(replyId);

            try {
                const dlUrl = `${DL_API}?apiKey=${API_KEY}&text=${encodeURIComponent(picked.url)}`;
                const dlRes = await axios.get(dlUrl, { timeout: 20000 });
                let ddata = dlRes.data;
                if (typeof ddata === "string") ddata = JSON.parse(ddata);

                if (!ddata || ddata.success !== true || !ddata.results || !Array.isArray(ddata.results.links)) {
                    return conn.sendMessage(from, { text: "❌ Failed to fetch download links." }, { quoted: msg });
                }

                // Only Pixeldrain links are true direct-download files
                const pdLinks = ddata.results.links.filter((l) => l.quality === "Pixeldrain");

                if (!pdLinks.length) {
                    return conn.sendMessage(from, { text: "❌ No direct download link available for this movie." }, { quoted: msg });
                }

                const qLines = pdLinks
                    .map((l, i) => `┃ ${String(i + 1).padStart(2, "0")} │ ${l.size}`)
                    .join("\n");

                const qCaption =
`╭━━〔 *🎬 ${picked.title}* 〕━━⬣
┃
┃ 📥 *𝗦𝗘𝗟𝗘𝗖𝗧 𝗤𝗨𝗔𝗟𝗜𝗧𝗬*
┃
${qLines}
┃
╰━━━━━━━━━━━━━━━━━━⬣
👇 *Reply to this message with the number*`;

                const qMsg = await conn.sendMessage(from, {
                    image: { url: picked.thumbnail },
                    caption: qCaption
                }, { quoted: msg });

                setPending(qMsg.key.id, {
                    type: "quality",
                    title: picked.title,
                    thumbnail: picked.thumbnail,
                    links: pdLinks
                });

            } catch (e) {
                console.error("Movie DL Fetch Error:", e);
                conn.sendMessage(from, { text: "❌ Failed to fetch download links." }, { quoted: msg }).catch(() => {});
            }
            return;
        }

        // ── STAGE 2: QUALITY PICKED -> DOWNLOAD & SEND DOCUMENT ──
        if (state.type === "quality") {
            const idx = choice - 1;
            const picked = state.links[idx];
            if (!picked) {
                return conn.sendMessage(from, { text: "❌ Invalid number." }, { quoted: msg });
            }

            clearTimeout(state.timeout);
            pending.delete(replyId);

            await conn.sendMessage(from, { text: "⏬ Downloading, please wait..." }, { quoted: msg });

            try {
                const fileRes = await axios({
                    url: picked.direct_link,
                    method: "GET",
                    responseType: "arraybuffer",
                    headers: {
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                        "Accept": "*/*"
                    },
                    timeout: 0 // no timeout — movies can be large
                });

                const safeTitle = state.title.replace(/[\/\\:*?"<>|]/g, "").slice(0, 60);
                const fileName = `${safeTitle} [${picked.size}].mp4`;

                await conn.sendMessage(from, {
                    document: Buffer.from(fileRes.data),
                    mimetype: "video/mp4",
                    fileName,
                    caption: `🎬 *${state.title}*\n📦 ${picked.size}`
                }, { quoted: msg });

            } catch (downloadErr) {
                console.error("Movie Download Error:", downloadErr);
                // Fallback: send directly via URL if buffering fails
                try {
                    const safeTitle = state.title.replace(/[\/\\:*?"<>|]/g, "").slice(0, 60);
                    await conn.sendMessage(from, {
                        document: { url: picked.direct_link },
                        mimetype: "video/mp4",
                        fileName: `${safeTitle} [${picked.size}].mp4`,
                        caption: `🎬 *${state.title}*\n📦 ${picked.size}`
                    }, { quoted: msg });
                } catch (fallbackErr) {
                    console.error("Movie Fallback Send Error:", fallbackErr);
                    conn.sendMessage(from, { text: "❌ Failed to download the movie file." }, { quoted: msg }).catch(() => {});
                }
            }
        }
    });
}

cmd({
    pattern: "movie",
    alias: ["film"],
    desc: "Search & download Sinhala-subtitled movies",
    category: "download",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {

    try {
        registerMovieListener(conn);

        if (!q) {
            return reply("🎬 Give a movie name.\n\nExample: .movie new");
        }

        const searchUrl = `${SEARCH_API}?apiKey=${API_KEY}&text=${encodeURIComponent(q)}`;
        const searchRes = await axios.get(searchUrl, { timeout: 20000 });
        let sdata = searchRes.data;
        if (typeof sdata === "string") sdata = JSON.parse(sdata);

        if (!sdata || sdata.success !== true || !Array.isArray(sdata.results) || !sdata.results.length) {
            return reply("❌ No movies found.");
        }

        const results = sdata.results.slice(0, 15);

        const listLines = results
            .map((r) => `┃ ${String(r.index).padStart(2, "0")} │ ${r.title}`)
            .join("\n");

        const caption =
`╭━━〔 *🎬 𝗠𝗢𝗩𝗜𝗘 𝗦𝗘𝗔𝗥𝗖𝗛* 〕━━⬣
┃
┃ 🔎 *${q}*
┃
${listLines}
┃
╰━━━━━━━━━━━━━━━━━━⬣
👇 *Reply to this message with the number*`;

        const sentMsg = await conn.sendMessage(from, {
            image: { url: results[0].thumbnail },
            caption
        }, { quoted: mek });

        setPending(sentMsg.key.id, { type: "movie", results });

    } catch (e) {
        console.error("Movie Search Error:", e);
        reply("❌ Movie search failed.");
    }
});
