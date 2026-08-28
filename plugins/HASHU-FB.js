const { cmd } = require("../command");
const axios = require("axios");

const API_TOKEN = "aWK0z4";
const API_BASE = "https://whiteshadow-x-api.onrender.com/api/download/fb";
const MAX_WA_BYTES = 60 * 1024 * 1024; // WhatsApp practical limit

function isFbUrl(text) {
  return /facebook\.com|fb\.watch|fb\.com|fburl\.com/i.test(text);
}

function extractUrl(text) {
  const m = String(text || "").match(
    /https?:\/\/(?:www\.)?(?:facebook\.com|fb\.watch|fb\.com|m\.facebook\.com|web\.facebook\.com)[^\s]*/i
  );
  return m ? m[0].replace(/[)\]>,.]+$/, "") : null;
}

function pickVideoUrl(data) {
  if (!data || typeof data !== "object") return null;

  // WhiteShadow API shape: { Result: [ { Type, Url, Quality: "SD"/"HD", Size }, ... ] }
  // Handle both capitalized and lowercase key variants defensively.
  const list = data.Result || data.result || data.data || data.medias || data.links;

  if (Array.isArray(list)) {
    const sorted = [...list].sort((a, b) => {
      const qa = String(a.Quality || a.quality || a.type || a.resolution || "").toLowerCase();
      const qb = String(b.Quality || b.quality || b.type || b.resolution || "").toLowerCase();
      const score = (q) => (q.includes("hd") || q.includes("1080") || q.includes("720") ? 2 : 1);
      return score(qb) - score(qa);
    });
    for (const item of sorted) {
      const u = item?.Url || item?.url || item?.link || item?.download || item?.video;
      if (typeof u === "string" && /^https?:\/\//i.test(u)) return u;
    }
  }

  // Fallback: other common shapes
  const candidates = [
    data.hd,
    data.sd,
    data.video,
    data.videoUrl,
    data.video_url,
    data.url,
    data.download,
    data.download_url,
    data.link,
    data.Result?.hd,
    data.result?.hd,
    data.result?.sd,
    data.result?.video,
    data.result?.url,
    data.result?.download,
    data.data?.hd,
    data.data?.sd,
    data.data?.video,
    data.data?.url,
  ];

  for (const c of candidates) {
    if (typeof c === "string" && /^https?:\/\//i.test(c)) return c;
  }

  return null;
}

function pickTitle(data, fallback) {
  return (
    data?.title ||
    data?.Title ||
    data?.result?.title ||
    data?.data?.title ||
    data?.caption ||
    data?.Caption ||
    data?.result?.caption ||
    fallback ||
    "Facebook Video"
  );
}

function pickThumb(data) {
  return (
    data?.thumbnail ||
    data?.thumb ||
    data?.image ||
    data?.result?.thumbnail ||
    data?.result?.thumb ||
    data?.data?.thumbnail ||
    null
  );
}

cmd({
    pattern: "fb",
    alias: ["facebook", "fbdl", "fbdown"],
    react: "📘",
    desc: "Download Facebook video / reel",
    category: "download",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {

    const raw = (q || "").trim();

    if (!raw) {
        return reply(
`*Fb විඩියෝ ලින්ක් එක දාපන් 😏*`
        );
    }

    const url = extractUrl(raw) || (isFbUrl(raw) ? raw : null);

    if (!url) {
        return reply(`❌ Valid Facebook link එකක් නොවේ.\n\n💡 *Example:*\n.fb https://fb.watch/xxxxx`);
    }

    let loading;
    try {
        loading = await conn.sendMessage(from, { text: "📥 *Facebook video ලබාගනිමින්...*" }, { quoted: mek });

        const apiUrl = `${API_BASE}?url=${encodeURIComponent(url)}&apitoken=${API_TOKEN}`;

        console.log("[FB] Requesting API:", apiUrl);

        let apiRes;
        try {
            apiRes = await axios.get(apiUrl, {
                timeout: 120000, // increased 90s -> 120s, some FB scrapes are slow
                validateStatus: () => true,
                headers: {
                    "User-Agent":
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                },
            });
        } catch (reqErr) {
            // This catches network-level failures (DNS, timeout, connection refused, etc.)
            console.error("[FB] API request threw an error:", reqErr.code, reqErr.message);
            if (reqErr.response) {
                console.error("[FB] API error response status:", reqErr.response.status);
                console.error("[FB] API error response data:", JSON.stringify(reqErr.response.data)?.slice(0, 800));
            }
            return reply(`❌ API server එකට connect වෙන්න බැරි වුණා.\n\n\`${reqErr.code || reqErr.message}\`\n\n💡 ටිකකින් නැවත try කරන්න.`);
        }

        const data = apiRes.data;

        // Always log status + raw payload so we can actually see what's wrong
        console.log("[FB] API status:", apiRes.status);
        console.log("[FB] API raw data:", JSON.stringify(data)?.slice(0, 1000));

        if (apiRes.status !== 200 || !data) {
            return reply(
                `❌ API එකෙන් valid response ආවේ නැහැ.\n\n` +
                `*Status:* ${apiRes.status}\n` +
                `*Body:* \`${JSON.stringify(data)?.slice(0, 200) || "empty"}\`\n\n` +
                `💡 ටිකකින් නැවත try කරන්න.`
            );
        }

        if (
            data.status === false ||
            data.Status === false ||
            data.success === false ||
            (data.msg && /not found|invalid|error|fail|maintenance/i.test(String(data.msg))) ||
            (data.message && /not found|invalid|error|fail|maintenance/i.test(String(data.message)))
        ) {
            const reason = data.msg || data.message || data.error || "Video හමු නොවීය";
            return reply(`❌ Download fail වුණා.\n\n\`${reason}\`\n\n💡 Public video/reel link එකක් දීලා try කරන්න.`);
        }

        const videoUrl = pickVideoUrl(data);
        if (!videoUrl) {
            console.error("[FB] Unexpected payload, could not find video URL:", JSON.stringify(data).slice(0, 1000));
            return reply("❌ Video link එක හොයාගන්න බැරි වුණා.\n💡 වෙන link එකක් try කරන්න හෝ public video එකක් දෙන්න.");
        }

        const title = pickTitle(data, "Facebook Video");
        const thumb = pickThumb(data);

        console.log("[FB] Downloading video from:", videoUrl);

        let mediaRes;
        try {
            mediaRes = await axios.get(videoUrl, {
                responseType: "arraybuffer",
                timeout: 300000, // increased 180s -> 300s for large/slow video downloads
                maxContentLength: MAX_WA_BYTES + 5 * 1024 * 1024,
                maxBodyLength: MAX_WA_BYTES + 5 * 1024 * 1024,
                headers: {
                    "User-Agent":
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    Referer: "https://www.facebook.com/",
                },
                validateStatus: () => true,
            });
        } catch (dlErr) {
            console.error("[FB] Video download threw an error:", dlErr.code, dlErr.message);
            return reply(`❌ Video download කරන අතරතුර දෝෂයක්.\n\n\`${dlErr.code || dlErr.message}\`\n\n💡 ආයෙත් try කරන්න.`);
        }

        const contentType = String(mediaRes.headers?.["content-type"] || "").toLowerCase();
        console.log("[FB] Media response status:", mediaRes.status, "content-type:", contentType);

        if (
            mediaRes.status !== 200 ||
            contentType.includes("text/html") ||
            contentType.includes("application/json")
        ) {
            return reply(`❌ Video file එක ලබාගන්න බැරි වුණා (link expired / blocked).\n\n*Status:* ${mediaRes.status}\n*Type:* ${contentType}\n\n💡 ආයෙත් try කරන්න.`);
        }

        const buffer = Buffer.from(mediaRes.data);
        if (!buffer.length || buffer.length < 5000) {
            return reply("❌ Video file එක empty / invalid.");
        }

        const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);
        if (buffer.length > MAX_WA_BYTES) {
            return reply(`❌ File එක ගොඩක් ලොකුයි (*${sizeMB} MB*).\nWhatsApp limit එක ~60MB.\n💡 කෙටි video එකක් try කරන්න.`);
        }

        const caption = `
╭───「 📘 *𝑭𝑩 𝑫𝑶𝑾𝑵𝑳𝑶𝑨𝑫* 」───╮
│
│  📌 *𝑻𝒊𝒕𝒍𝒆*   ›  ${String(title).slice(0, 80)}
│  📦 *𝑺𝒊𝒛𝒆*    ›  ${sizeMB} 𝑴𝒃
│  🔗 *𝑺𝒐𝒖𝒓𝒄𝒆*  ›  𝑭𝒂𝒄𝒆𝒃𝒐𝒐𝒌
│  ✅ *𝑺𝒕𝒂𝒕𝒖𝒔*  ›  𝑫𝒐𝒏𝒆
│ 🫶 *𝑷𝒂𝒊𝒓 𝑵𝒐𝒘 : https://zeta-f5a11857789d.herokuapp.com/*
╰──────────────────────╯`.trim();

        try {
            await conn.sendMessage(from, {
                video: buffer,
                mimetype: "video/mp4",
                caption,
                fileName: "facebook.mp4",
            }, { quoted: mek });
        } catch (sendErr) {
            console.error("[FB] Video send failed, falling back to document:", sendErr.message);
            await conn.sendMessage(from, {
                document: buffer,
                mimetype: "video/mp4",
                fileName: "facebook.mp4",
                caption: caption + "\n\n📁 _Sent as document_",
            }, { quoted: mek });
        }

    } catch (err) {
        console.error("[FB] Unhandled Download Error:", err.stack || err.message);
        reply(`❌ දෝෂයක් ඇතිවිය.\n\n\`${err.message}\`\n\n💡 ආයෙත් \`.fb <link>\` කරලා try කරන්න.`);
    }
});
