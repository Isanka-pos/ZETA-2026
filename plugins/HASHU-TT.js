const { cmd } = require('../command');
const axios = require('axios');

const API_KEY = 'Sasa_Dev_Api_479c9ed9917d15f5cacdb37b6df3fb4b6f4d7b34';
const API_BASE = 'https://sasa-dev-api.xyz/api/tiktok';
const MAX_WA_BYTES = 60 * 1024 * 1024;

// ===== HELPERS =====

function isTtUrl(text) {
    return /tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com/i.test(text);
}

function extractUrl(text) {
    const m = String(text || '').match(
        /https?:\/\/(?:(?:www|vm|vt|m)\.)?tiktok\.com\/[^\s]*/i
    );
    return m ? m[0].replace(/[)\]>,.]+$/, '') : null;
}

function extractVideoId(url) {
    if (!url) return null;
    let m = String(url).match(/\/video\/(\d{10,})/);
    if (m) return m[1];
    m = String(url).match(/[?&](?:id|video_id)=(\d{10,})/i);
    if (m) return m[1];
    return null;
}

async function resolveShortUrl(url) {
    try {
        if (!/vt\.tiktok\.com|vm\.tiktok\.com/i.test(url)) return url;
        const res = await axios.get(url, {
            maxRedirects: 5,
            timeout: 15000,
            validateStatus: () => true,
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            },
        });
        const finalUrl =
            res.request?.res?.responseUrl ||
            res.request?.responseURL ||
            (res.headers && res.headers.location) ||
            url;
        return finalUrl || url;
    } catch (_) {
        return url;
    }
}

function pickBestVideo(result, wantedId) {
    const videos = result?.videos || result?.data || [];
    if (!Array.isArray(videos) || !videos.length) return null;

    if (wantedId) {
        const match = videos.find((v) => String(v.id) === String(wantedId));
        if (match) return match;
    }
    return videos[0];
}

function pickDownloadLink(video) {
    if (!video || typeof video !== 'object') return null;
    const candidates = [
        video.video,
        video.no_watermark,
        video.nwm,
        video.download,
        video.play,
        video.playAddr,
        video.wmplay,
        video.watermarked,
        video.url,
    ];
    for (const c of candidates) {
        if (typeof c === 'string' && /^https?:\/\//i.test(c)) return c;
    }
    return null;
}

// ===== COMMAND =====

cmd({
    pattern: "tt",
    alias: ["tiktok", "ttdl", "tiktokdl"],
    desc: "Download TikTok video (no watermark when available)",
    category: "download",
    react: "🎵",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {

    try {

        if (!q) {
            return reply(
`╭───「 🎵 *TIKTOK DOWNLOAD* 」───╮
│
│  ❌ *Usage:*
│  .tt <tiktok video link>
│
│  📌 *Example:*
│  .tt https://www.tiktok.com/@user/video/123
│  .tt https://vt.tiktok.com/xxxxx
│
│  ✅ Supports:
│  • TikTok videos
│  • Short links (vt / vm)
│  • No-watermark when available
│
╰──────────────────────╯`
            );
        }

        const raw = q.trim();
        let url = extractUrl(raw) || (isTtUrl(raw) ? raw : null);

        if (!url) {
            return reply("❌ Valid TikTok link එකක් නොවේ.\n\n💡 *Example:*\n.tt https://vt.tiktok.com/xxxxx");
        }

        await reply("📥 *TikTok video එක හොයනවා පොඩ්ඩක් හිටහන් විඩියෝ එක දාන්නම්...*");

        // Resolve short links so we can match video id
        url = await resolveShortUrl(url);
        const videoId = extractVideoId(url);

        // ===== API CALLS WITH AUTOMATIC FALLBACK =====
        // Primary: sasa-dev-api.xyz | Fallback: whiteshadow-x-api (in case primary is down/maintenance)

        let dlUrl = null;
        let title = 'TikTok Video';
        let author = 'Unknown';
        let duration = 'N/A';

        // --- Try Primary API (sasa-dev-api) ---
        try {
            const apiUrl = `${API_BASE}?apikey=${API_KEY}&q=${encodeURIComponent(url)}`;

            const apiRes = await axios.get(apiUrl, {
                timeout: 30000,
                validateStatus: () => true,
                headers: {
                    'User-Agent':
                        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                },
            });

            const data = apiRes.data;
            console.log("PRIMARY API (sasa-dev) =>", JSON.stringify(data, null, 2));

            if (apiRes.status === 200 && data && data.status !== false && data.success !== false) {
                const result = data.result || data.data || data;
                const video = pickBestVideo(result, videoId);

                if (video) {
                    const link = pickDownloadLink(video);
                    if (link) {
                        dlUrl = link;
                        title = video.title || video.desc || video.description || title;
                        author = video.author?.nickname || video.author?.username || video.author || author;
                        duration = video.duration ? `${video.duration}s` : duration;
                    }
                }
            } else {
                console.log("PRIMARY API unavailable/maintenance:", data?.error || data?.message);
            }
        } catch (e) {
            console.log("PRIMARY API request failed:", e.code || e.message);
        }

        // --- Fallback API (whiteshadow-x-api) if primary failed ---
        if (!dlUrl) {
            try {
                const fallbackUrl = `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(url)}&apitoken=aWK0z4`;

                const apiRes2 = await axios.get(fallbackUrl, {
                    timeout: 30000,
                    validateStatus: () => true,
                });

                const data2 = apiRes2.data;
                console.log("FALLBACK API (whiteshadow) =>", JSON.stringify(data2, null, 2));

                if (apiRes2.status === 200 && data2 && data2.success && data2.result?.data) {
                    const info = data2.result.data;
                    dlUrl = info.play || info.hdplay || info.wmplay || null;
                    title = info.title || title;
                    author = info.author?.nickname || author;
                    duration = info.duration ? `${info.duration}s` : duration;
                }
            } catch (e) {
                console.log("FALLBACK API request failed:", e.code || e.message);
            }
        }

        if (!dlUrl) {
            return reply("❌ දැනට download services ටික maintenance/down වෙලා තියෙනවා. ටිකකින් නැවත try කරන්න. 🙏");
        }

        await reply("⬇️ *Video download වෙන ගමන් තියෙන්නේ බන්...*");

        // DOWNLOAD VIDEO WITH TIMEOUT + PROPER HEADERS
        let mediaRes;
        try {
            mediaRes = await axios.get(dlUrl, {
                responseType: 'arraybuffer',
                timeout: 60000, // 60s hard timeout so it never hangs forever
                maxContentLength: MAX_WA_BYTES + 5 * 1024 * 1024,
                maxBodyLength: MAX_WA_BYTES + 5 * 1024 * 1024,
                headers: {
                    'User-Agent':
                        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Referer': 'https://www.tiktok.com/',
                    'Accept': '*/*',
                    'Accept-Encoding': 'identity',
                },
                validateStatus: () => true,
            });
        } catch (dlErr) {
            console.error('TT media fetch error:', dlErr.code || dlErr.message);
            return reply(`❌ Video file එක ලබාගන්න බැරි වුණා (${dlErr.code || 'timeout/network error'}).\n💡 ආයෙත් try කරන්න.`);
        }

        const contentType = String(mediaRes.headers?.['content-type'] || '').toLowerCase();
        if (
            mediaRes.status !== 200 ||
            contentType.includes('text/html') ||
            contentType.includes('application/json')
        ) {
            return reply("❌ Video file එක ලබාගන්න බැරි වුණා (link expired / blocked).\n💡 ආයෙත් try කරන්න.");
        }

        const buffer = Buffer.from(mediaRes.data);

        if (!buffer.length || buffer.length < 5000) {
            return reply("❌ Video file එක empty / invalid.");
        }

        const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);

        if (buffer.length > MAX_WA_BYTES) {
            return reply(`❌ File එක ගොඩක් ලොකුයි (*${sizeMB} MB*).\nWhatsApp limit එක ~60MB.`);
        }

        const caption = `
╭───「 ⚡ *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」───╮
│
│  📌 *Title*    ›  ${String(title).slice(0, 70)}
│  👤 *Author*   ›  ${String(author).slice(0, 40)}
│  ⏱ *Duration*  ›  ${duration}
│  📦 *Size*     ›  ${sizeMB} MB
│  🔗 *Source*   ›  *𝑻𝒊𝒌𝒕𝒐𝒌 𝑯𝒊𝒈𝒉 𝑺𝒑𝒆𝒆𝒅 ⚡*
│  ✅ *Status*   ›  *𝑫𝒐𝒏𝒆*
│
╰──────────────────────╯`.trim();

        try {
            await conn.sendMessage(from, {
                video: buffer,
                mimetype: 'video/mp4',
                caption,
                fileName: 'tiktok.mp4',
            }, { quoted: mek });
        } catch (sendErr) {
            console.error('TT video send failed, document fallback:', sendErr.message);
            await conn.sendMessage(from, {
                document: buffer,
                mimetype: 'video/mp4',
                fileName: 'tiktok.mp4',
                caption: caption + '\n\n📁 _Sent as document_',
            }, { quoted: mek });
        }

    } catch (e) {

        console.log(
            "ERROR =>",
            e.response?.data ||
            e.message ||
            e
        );

        reply(`❌ දෝෂයක් ඇතිවිය.\n\n\`${e.message}\`\n\n💡 ආයෙත් try කරන්න.`);
    }
});
