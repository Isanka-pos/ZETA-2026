const { cmd } = require("../command");
const axios = require("axios");

// Extract SD/HD direct links from a public Facebook video URL.
// Category: Media
const BASE_URL = "https://hashu-apis-production.up.railway.app";
const API_KEY = "hashu_49b1b5c041fcb23326385d0c9420f787"; // <-- put your Hashu API permanent key here

function formatResult(data) {
    if (data === null || data === undefined) return "No data.";
    const skipKeys = ["thumbnail", "image", "cover", "avatar", "no_watermark", "watermark", "qrcode", "full_image"];
    if (Array.isArray(data)) {
        return data.map((item, i) => {
            if (item && typeof item === "object") {
                const lines = Object.entries(item)
                    .filter(([k, v]) => !skipKeys.includes(k) && !(typeof v === "string" && v.startsWith("data:")))
                    .map(([k, v]) => `${k}: ${v}`);
                return `*${i + 1}.* ` + lines.join(" | ");
            }
            return `${i + 1}. ${item}`;
        }).join("\n");
    }
    if (typeof data === "object") {
        return Object.entries(data)
            .filter(([k, v]) => !skipKeys.includes(k) && !(typeof v === "string" && v.startsWith("data:")))
            .map(([k, v]) => `*${k}*: ${v}`).join("\n");
    }
    return String(data);
}

cmd({
    pattern: "fbdl",
    react: "✨",
    desc: "Extract SD/HD direct links from a public Facebook video URL.",
    category: "media",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
    const text = q || (m.text ? m.text.split(" ").slice(1).join(" ") : "");
    if (!text) {
        return reply("Usage: .fbdl https://www.facebook.com/watch/?v=...");
    }

        const apiUrl = `${BASE_URL}/api/fb/dl?apiKey=${API_KEY}&text=${encodeURIComponent(text)}`;
        // Free-tier hosted APIs (Railway/Vercel) often "sleep" when idle and can
        // take 30-90s to cold-start on the first request, or hang forever if the
        // service is down. Without a timeout, axios waits indefinitely — this is
        // the #1 cause of "the bot replies ~1 minute later". Fail fast instead.
        const response = await axios.get(apiUrl, { timeout: 20000 });
        const data = response.data;

        if (!data || !data.success) {
            return reply(data?.message || "Request failed.");
        }
        const results = data.results;

        const link = results.hd_link || results.sd_link;
        if (!link) return reply("No playable video link returned.");
        await conn.sendMessage(from, { video: { url: link }, caption: `*FACEBOOK DOWNLOAD*\n\nTitle: ${results.title || "N/A"}\n\n> Powered by Hashu API` }, { quoted: mek });

    } catch (e) {
        console.error(e);
        if (e.code === 'ECONNABORTED') {
            reply("⌛ The download API took too long to respond (timed out). Try again in a bit.");
        } else {
            reply("Execution error occurred.");
        }
    }
});
