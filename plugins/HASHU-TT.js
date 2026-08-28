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

        await reply("📥 *TikTok video ලබාගනිමින්...*");

        // Resolve short links so we can match video id
        url = await resolveShortUrl(url);
        const videoId = extractVideoId(url);

        // Call API
        const apiUrl = `${API_BASE}?apikey=${API_KEY}&q=${encodeURIComponent(url)}`;

        const apiRes = await axios.get(apiUrl, {
            timeout: 90000,
            validateStatus: () => true,
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            },
        });

        const data = apiRes.data;

        console.log("TIKTOK API =>", JSON.stringify(data, null, 2));

        if (apiRes.status !== 200 || !data) {
            return reply("❌ API එකෙන් response ආවේ නැහැ. ටිකකින් නැවත try කරන්න.");
        }

        if (data.status === false || data.success === false) {
            const reason = data.error || data.msg || data.message || 'Video හමු නොවීය';
            return reply(`❌ Download fail වුණා.\n\n\`${reason}\`\n\n💡 Public TikTok link එකක් දීලා try කරන්න.`);
        }

        const result = data.result || data.data || data;
        const video = pickBestVideo(result, videoId);

        if (!video) {
            return reply("❌ Video හමු නොවීය.\n💡 Link එක හරිද බලලා ආයෙත් try කරන්න.");
        }

        const dlUrl = pickDownloadLink(video);

        if (!dlUrl) {
            console.error('TT API no download link:', JSON.stringify(video).slice(0, 600));
            return reply("❌ Download link එක හොයාගන්න බැරි වුණා.");
        }

        const title =
            video.title ||
            video.desc ||
            video.description ||
            'TikTok Video';
        const author =
            video.author?.nickname ||
            video.author?.username ||
            video.author ||
            'Unknown';
        const duration = video.duration ? `${video.duration}s` : 'N/A';

        await reply("⬇️ *Video download වෙමින්...*");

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
╭───「 🎵 *TIKTOK* 」───╮
│
│  📌 *Title*    ›  ${String(title).slice(0, 70)}
│  👤 *Author*   ›  ${String(author).slice(0, 40)}
│  ⏱ *Duration* ›  ${duration}
│  📦 *Size*     ›  ${sizeMB} MB
│  🔗 *Source*   ›  TikTok
│  ✅ *Status*   ›  Done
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
