const { cmd } = require('../command');
const axios = require('axios');

/*
 * .moviez — CineSubz Search & Download (SasaDevApi)
 * -----------------------------------------------------------
 * Uses the two endpoints the user provided:
 *   1) SEARCH : /api/cinesubz/search?apikey=..&q=..&page=..
 *   2) DOWNLOAD: /api/cinesubz/dl?apikey=..&url=..&raw=..
 *
 * ⚠️ NOTE FOR WHOEVER MAINTAINS THIS FILE:
 * This API could NOT be live-tested while writing this plugin
 * (network access was unavailable in the sandbox). Every response
 * is logged in full to the console (console.log('[SASA-CINESUBZ] ...'))
 * so the *very first* real run will show you the exact JSON shape.
 * The parsing below tries several common field-name variations
 * (results/data/movies, url/link/href, qualities/links/downloadUrls
 * etc.) to be resilient — but if it still says "No results" or
 * "Unexpected response shape" even though the API clearly returned
 * data, check the console log line and adjust the `parseX()` helpers
 * below to match the real keys.
 * -----------------------------------------------------------
 */

const BASE_URL = "https://sasa-dev-api.xyz/api/cinesubz";
const API_KEY = "Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa";

// Pull an array of {title, url} out of whatever shape the search API
// actually returns.
function parseSearchResults(raw) {
    const container = raw?.results || raw?.data || raw?.movies || raw?.list || (Array.isArray(raw) ? raw : null);
    if (!Array.isArray(container)) return null;

    return container
        .map(item => ({
            title: item.title || item.name || item.movie_title || "Untitled",
            url: item.url || item.link || item.href || item.movie_url || null,
            year: item.year || item.meta?.year || null,
        }))
        .filter(item => item.url);
}

// Pull an array of {quality, link} out of whatever shape the dl API
// actually returns.
function parseDownloadLinks(raw) {
    const container = raw?.data?.qualities || raw?.data?.links || raw?.data?.downloadUrls
        || raw?.qualities || raw?.links || raw?.downloadUrls || raw?.data;

    // Case 1: array of {quality, link/url}
    if (Array.isArray(container)) {
        return container
            .map(item => ({
                quality: item.quality || item.label || item.res || "Unknown",
                link: item.link || item.url || item.href || null,
            }))
            .filter(item => item.link);
    }

    // Case 2: object map { "720p": "https://...", "1080p": "https://..." }
    if (container && typeof container === "object") {
        return Object.entries(container)
            .filter(([, link]) => typeof link === "string" && link.startsWith("http"))
            .map(([quality, link]) => ({ quality, link }));
    }

    // Case 3: a single direct link at the top level (raw=true style response)
    const singleLink = raw?.data?.url || raw?.data?.link || raw?.url || raw?.link;
    if (typeof singleLink === "string" && singleLink.startsWith("http")) {
        return [{ quality: "Direct", link: singleLink }];
    }

    return null;
}

cmd({
    pattern: "moviez",
    alias: ["", "testtt"],
    desc: "Search & Download Movies from CineSubz (SasaDevApi)",
    category: "search",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return reply("🔍 *Movie name eka danna.*\n\n> Usage: `.moviez colors`");
        }

        // ── 1. SEARCH ──
        const searchUrl = `${BASE_URL}/search?apikey=${API_KEY}&q=${encodeURIComponent(q)}&page=1`;
        const searchResp = await axios.get(searchUrl, { timeout: 15000 });
        let searchRaw = searchResp.data;
        if (typeof searchRaw === "string") {
            try { searchRaw = JSON.parse(searchRaw); } catch (_) {}
        }
        console.log('[SASA-CINESUBZ] SEARCH raw response:', JSON.stringify(searchRaw).slice(0, 2000));

        const movies = parseSearchResults(searchRaw);
        if (!movies || movies.length === 0) {
            return reply(`❌ *"${q}"* සදහා result හම්බුනේ නෑ.\n\n_(API raw response console එකේ log වෙලා තියෙනවා — shape එක වෙනස් නම් dev කෙනෙක්ට check කරන්න පුළුවන්)_`);
        }

        const shown = movies.slice(0, 15);

        // ── BUILD SEARCH RESULT MESSAGE (fancy font) ──
        let msg = `╭━━〔 🎬 *𝗖𝗶𝗻𝗲𝗦𝘂𝗯𝘇 𝗠𝗼𝘃𝗶𝗲 𝗦𝗲𝗮𝗿𝗰𝗵* 〕━━⬣\n┃\n`;
        msg += `┃ 🔍 *Query:* ${q}\n`;
        msg += `┃ 📊 *Results:* ${shown.length}\n┃\n╰━━━━━━━━━━━━━━━━━━⬣\n\n`;
        msg += `📌 *Reply karanna movie number eken* (e.g. "1")\n\n`;

        shown.forEach((mv, i) => {
            msg += `*${i + 1}.* ${mv.title}${mv.year ? ` (${mv.year})` : ""}\n`;
        });

        msg += `\n> ⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ꜱᴀꜱᴀ ᴅᴇᴠ ᴀᴘɪ`;

        const sentMsg = await conn.sendMessage(from, { text: msg }, { quoted: mek });
        const searchMsgId = sentMsg.key.id;

        // ── 2. LISTENER: MOVIE NUMBER SELECTION ──
        const movieListener = async ({ messages }) => {
            const rmsg = messages[0];
            if (!rmsg.message) return;

            const text = (rmsg.message.conversation || rmsg.message.extendedTextMessage?.text || "").trim();
            const replyId = rmsg.message.extendedTextMessage?.contextInfo?.stanzaId;
            if (replyId !== searchMsgId) return;
            if (isNaN(text)) return;

            const idx = parseInt(text) - 1;
            if (idx < 0 || idx >= shown.length) {
                return reply("❌ *Number eka wrong.* Nawatha try karanna.");
            }

            conn.ev.off("messages.upsert", movieListener);
            const picked = shown[idx];
            await reply(`⏳ *${picked.title}* සදහා download links හොයනවා...`);

            try {
                // ── 3. DOWNLOAD (DL) ──
                const dlUrl = `${BASE_URL}/dl?apikey=${API_KEY}&url=${encodeURIComponent(picked.url)}&raw=false`;
                const dlResp = await axios.get(dlUrl, { timeout: 20000 });
                let dlRaw = dlResp.data;
                if (typeof dlRaw === "string") {
                    try { dlRaw = JSON.parse(dlRaw); } catch (_) {}
                }
                console.log('[SASA-CINESUBZ] DL raw response:', JSON.stringify(dlRaw).slice(0, 2000));

                const qualities = parseDownloadLinks(dlRaw);
                if (!qualities || qualities.length === 0) {
                    return reply("❌ *Download links hambune na.* API response eke shape eka wenas wela thiyennath puluwan — console log eka check karanna.");
                }

                // ── BUILD QUALITY-SELECT MESSAGE ──
                let qMsgText = `╭━━〔 📥 *${picked.title}* 〕━━⬣\n┃\n`;
                qMsgText += `┃ *Reply karanna quality number eken:*\n┃\n`;
                qualities.forEach((ql, i) => {
                    qMsgText += `┃ *${i + 1}.* ${ql.quality}\n`;
                });
                qMsgText += `╰━━━━━━━━━━━━━━━━━━⬣\n\n> ⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ꜱᴀꜱᴀ ᴅᴇᴠ ᴀᴘɪ`;

                const qSentMsg = await conn.sendMessage(from, { text: qMsgText }, { quoted: rmsg });
                const qMsgId = qSentMsg.key.id;

                // ── 4. LISTENER: QUALITY SELECTION -> DOWNLOAD & SEND ──
                const qualityListener = async ({ messages }) => {
                    const qmsg = messages[0];
                    if (!qmsg.message) return;

                    const qtext = (qmsg.message.conversation || qmsg.message.extendedTextMessage?.text || "").trim();
                    const qReplyId = qmsg.message.extendedTextMessage?.contextInfo?.stanzaId;
                    if (qReplyId !== qMsgId) return;
                    if (isNaN(qtext)) return;

                    const qIdx = parseInt(qtext) - 1;
                    if (qIdx < 0 || qIdx >= qualities.length) {
                        return reply("❌ *Number eka wrong.*");
                    }

                    conn.ev.off("messages.upsert", qualityListener);
                    const selected = qualities[qIdx];
                    await reply(`🚀 *${picked.title}* (${selected.quality}) download karanawa... Please wait!`);

                    try {
                        const fileResp = await axios({
                            method: "get",
                            url: selected.link,
                            responseType: "arraybuffer",
                            timeout: 90000,
                            headers: {
                                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                                "Referer": "https://cinesubz.co/"
                            }
                        });

                        const buffer = Buffer.from(fileResp.data);
                        await reply("📦 *Uploading to WhatsApp...*");

                        await conn.sendMessage(from, {
                            document: buffer,
                            mimetype: "video/mp4",
                            fileName: `${picked.title.replace(/[^a-zA-Z0-9]/g, "_")}_${selected.quality}.mp4`,
                            caption: `🎬 *${picked.title}*\n✨ *Quality:* ${selected.quality}\n\n> ⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ꜱᴀꜱᴀ ᴅᴇᴠ ᴀᴘɪ`
                        }, { quoted: qmsg });

                    } catch (err) {
                        console.log('[SASA-CINESUBZ] Download/send error:', err.message);
                        reply(`❌ *File send karanna baa una.*\nError: ${err.message}`);
                    }
                };

                conn.ev.on("messages.upsert", qualityListener);

            } catch (err) {
                console.log('[SASA-CINESUBZ] DL request error:', err.message);
                reply(`❌ *Download info ganna baa una.*\nError: ${err.message}`);
            }
        };

        conn.ev.on("messages.upsert", movieListener);

    } catch (e) {
        console.log('[SASA-CINESUBZ] Fatal error:', e.message);
        reply(`❌ *Search fail una.*\nError: ${e.message}`);
    }
});
