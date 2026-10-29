const { cmd } = require("../command");
const axios = require("axios");
const MOVIE_API = require("../movie-apis");

// ─────────────── CONFIG (base url / key → movie-apis.js) ───────────────
// GET {BASE}/sinhalasub/search?q=<name>&api_key=<key>
// GET {BASE}/sinhalasub/infodl?q=<movie page url>&api_key=<key>
const API_KEY = MOVIE_API.CHAMINDU_KEY_2;
const SEARCH_API = `${MOVIE_API.CHAMINDU_BASE}/sinhalasub/search`;
const DL_API = `${MOVIE_API.CHAMINDU_BASE}/sinhalasub/infodl`;
const PENDING_TTL_MS = 3 * 60 * 1000; // 3 min
const MAX_BYTES = 1.9 * 1024 * 1024 * 1024; // WhatsApp limit ~2GB

// messageID -> { type: 'movie'|'quality', ...data, timeout }
const pending = new Map();

function setPending(messageID, data) {
    const existing = pending.get(messageID);
    if (existing?.timeout) clearTimeout(existing.timeout);
    const timeout = setTimeout(() => pending.delete(messageID), PENDING_TTL_MS);
    pending.set(messageID, { ...data, timeout });
}

// ─────────────── HELPERS ───────────────
const pick = (o, ...keys) => {
    for (const k of keys) if (o && o[k] != null && o[k] !== "" && o[k] !== "N/A") return o[k];
    return null;
};
const pickArray = (o, keys) => {
    for (const k of keys) if (Array.isArray(o?.[k]) && o[k].length) return o[k];
    return [];
};
const cleanTitle = (t = "") =>
    String(t).split("|")[0].replace(/Sinhala Subtitles/i, "").replace(/\s+/g, " ").trim();

function parseSize(s = "") {
    const m = String(s).match(/([\d.]+)\s*(GB|MB|KB)/i);
    if (!m) return 0;
    return parseFloat(m[1]) * { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[m[2].toUpperCase()];
}

async function api(endpoint, q) {
    const { data } = await axios.get(endpoint, { params: { q, api_key: API_KEY }, timeout: 30000 });
    const res = typeof data === "string" ? JSON.parse(data) : data;
    if (!res || res.status === false || res.success === false) throw new Error("API returned an error");
    return res;
}

// Search response (flexible: data / results / result / movies)
function normalizeSearch(res) {
    const d = res.data ?? res;
    const arr = Array.isArray(d) ? d : pickArray(d, ["results", "result", "movies", "data"]);
    return arr
        .map((x) => ({
            title: cleanTitle(pick(x, "title", "name")),
            image: pick(x, "image", "poster", "thumbnail", "img"),
            link: pick(x, "link", "url"),
            year: pick(x, "year"),
            quality: pick(x, "quality")
        }))
        .filter((x) => x.title && x.link);
}

// infodl response -> direct download links only (Pixeldrain / direct file)
function normalizeInfo(res) {
    const d = res.data && !Array.isArray(res.data) ? res.data : (res.result || res.results || res);
    const src = { ...d, ...(d.info || {}), ...(d.details || {}) };

    let raw = Array.isArray(res.data)
        ? res.data
        : pickArray(src, ["downloads", "download", "dl_links", "dllinks", "download_links", "downloadLinks", "links", "dl"]);

    if (!raw.length) {
        const obj = pick(src, "downloads", "download", "download_links");
        if (obj && typeof obj === "object" && !Array.isArray(obj)) {
            raw = Object.entries(obj).map(([quality, link]) => ({ quality, link }));
        }
    }

    const links = [];
    for (const x of raw) {
        const link = typeof x === "string" ? x : pick(x, "direct_link", "link", "url", "href");
        if (typeof link !== "string" || !/^https?:/i.test(link)) continue;

        let url = null;
        const pd = link.match(/pixeldrain\.(?:com|dev)\/u\/([A-Za-z0-9]+)/i);
        if (pd) url = `https://pixeldrain.com/api/file/${pd[1]}?download`;
        else if (/pixeldrain\.(?:com|dev)\/api\/file\//i.test(link)) url = link;
        else if (!/t\.me|telegram\.me|mega\.nz|mega\.co\.nz|drive\.google|docs\.google|zippyshare|mediafire/i.test(link)) url = link;
        if (!url) continue; // telegram / mega / gdrive = direct download nemei

        const size = typeof x === "string" ? "" : (pick(x, "size") || "");
        if (size && parseSize(size) > MAX_BYTES) continue; // WhatsApp ekata ynne na
        const quality = typeof x === "string" ? "Download" : (pick(x, "quality", "name", "label", "server") || "Download");
        links.push({ quality: String(quality).replace(/\[.*?\]/g, "").trim() || "Download", size, url });
    }
    return links;
}

// ─────────────── REPLY LISTENER (hama session ekakatama) ───────────────
const registeredConns = new WeakSet();

function registerMovieListener(conn) {
    if (registeredConns.has(conn)) return;
    registeredConns.add(conn);

    conn.ev.on("messages.upsert", async ({ messages }) => {
        try {
            const msg = messages[0];
            if (!msg?.message) return;

            const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
            if (!replyId || !text) return;

            const state = pending.get(replyId);
            if (!state) return;

            const from = msg.key.remoteJid;
            const choice = parseInt(String(text).trim(), 10);
            if (!Number.isFinite(choice)) return;

            // ── STAGE 1: MOVIE PICKED -> FETCH QUALITIES ──
            if (state.type === "movie") {
                const picked = state.results[choice - 1];
                if (!picked) return conn.sendMessage(from, { text: "❌ Invalid number." }, { quoted: msg });

                clearTimeout(state.timeout);
                pending.delete(replyId);

                try {
                    const links = normalizeInfo(await api(DL_API, picked.link));
                    if (!links.length) {
                        return conn.sendMessage(from, { text: "❌ No direct download link available for this movie." }, { quoted: msg });
                    }

                    const qLines = links
                        .map((l, i) => `┃ ${String(i + 1).padStart(2, "0")} │ ${l.size || "?"}${l.quality && l.quality !== "Pixeldrain" ? " • " + l.quality : ""}`)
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

                    const content = picked.image
                        ? { image: { url: picked.image }, caption: qCaption }
                        : { text: qCaption };
                    const qMsg = await conn.sendMessage(from, content, { quoted: msg });

                    setPending(qMsg.key.id, { type: "quality", title: picked.title, links });
                } catch (e) {
                    console.error("Movie DL Fetch Error:", e.message);
                    conn.sendMessage(from, { text: "❌ Failed to fetch download links." }, { quoted: msg }).catch(() => {});
                }
                return;
            }

            // ── STAGE 2: QUALITY PICKED -> SEND AS DOCUMENT (stream) ──
            if (state.type === "quality") {
                const picked = state.links[choice - 1];
                if (!picked) return conn.sendMessage(from, { text: "❌ Invalid number." }, { quoted: msg });

                clearTimeout(state.timeout);
                pending.delete(replyId);

                await conn.sendMessage(from, { text: "*⚡ Downloading, please wait...*" }, { quoted: msg });

                const safeTitle = state.title.replace(/[\/\\:*?"<>|]/g, "").slice(0, 60);
                const fileName = `${safeTitle}${picked.size ? ` [${picked.size}]` : ""}.mp4`;

                try {
                    await conn.sendMessage(from, {
                        document: { url: picked.url },
                        mimetype: "video/mp4",
                        fileName,
                        caption: `🎬 *${state.title}*${picked.size ? `\n📦 ${picked.size}` : ""}`
                    }, { quoted: msg });
                } catch (downloadErr) {
                    console.error("Movie Download Error:", downloadErr.message);
                    conn.sendMessage(from, { text: "❌ Failed to download the movie file." }, { quoted: msg }).catch(() => {});
                }
            }
        } catch (err) {
            console.error("Movie listener error:", err.message);
        }
    });
}

cmd({
    pattern: "movie",
    desc: "Search & download Sinhala-subtitled movies",
    category: "download",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        registerMovieListener(conn);

        if (!q) return reply("🎬 Give a movie name.\n\nExample: .movie avatar");

        const results = normalizeSearch(await api(SEARCH_API, q)).slice(0, 15);
        if (!results.length) return reply("❌ No movies found.");

        const listLines = results
            .map((r, i) => `┃ ${String(i + 1).padStart(2, "0")} │ ${r.title}${r.year && !String(r.title).includes(r.year) ? ` (${r.year})` : ""}`)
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

        const first = results.find((r) => r.image);
        const content = first ? { image: { url: first.image }, caption } : { text: caption };
        const sentMsg = await conn.sendMessage(from, content, { quoted: mek });

        setPending(sentMsg.key.id, { type: "movie", results });
    } catch (e) {
        console.error("Movie Search Error:", e.message);
        reply("❌ Movie search failed.");
    }
});
