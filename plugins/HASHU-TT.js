const { cmd } = require('../command');
const axios = require('axios');
const config = require('../../config');

// API Configuration
const API_KEY = 'Sasa_Dev_Api_479c9ed9917d15f5cacdb37b6df3fb4b6f4d7b34';
const API_BASE = 'https://sasa-dev-api.xyz/api/tiktok';
const MAX_WA_BYTES = 60 * 1024 * 1024;

// Helper Functions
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
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            },
        });
        const finalUrl = res.request?.res?.responseUrl || res.request?.responseURL || (res.headers && res.headers.location) || url;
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

// ZETA MINI Plugin
cmd({
    pattern: "tiktok",
    alias: ["tt", "ttdl", "tiktokdl"],
    desc: "Download TikTok videos without watermark",
    category: "download",
    react: "🎵",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply,
    prefix
}) => {

    try {
        // Check if URL provided
        if (!q) {
            return reply(`╭───「 🎵 *TIKTOK DOWNLOAD* 」───╮
│
│  ❌ *Usage:*
│  ${prefix || '.'}tiktok <tiktok video link>
│
│  📌 *Example:*
│  ${prefix || '.'}tiktok https://www.tiktok.com/@user/video/123
│  ${prefix || '.'}tt https://vt.tiktok.com/xxxxx
│
│  ✅ *Supports:*
│  • TikTok videos
│  • Short links (vt / vm)
│  • No-watermark when available
│
╰──────────────────────╯`);
        }

        // Extract URL
        let url = extractUrl(q) || (isTtUrl(q) ? q : null);

        if (!url) {
            return reply(`❌ *Valid TikTok link එකක් නොවේ.*
            
💡 *Example:*
${prefix || '.'}tt https://vt.tiktok.com/xxxxx`);
        }

        // Send loading message
        await reply("📥 *TikTok video ලබාගනිමින්...*");

        // Resolve short links
        url = await resolveShortUrl(url);
        const videoId = extractVideoId(url);

        // API Request
        const apiUrl = `${API_BASE}?apikey=${API_KEY}&q=${encodeURIComponent(url)}`;

        const apiRes = await axios.get(apiUrl, {
            timeout: 90000,
            validateStatus: () => true,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            },
        });

        const data = apiRes.data;

        // Check API response
        if (apiRes.status !== 200 || !data) {
            return reply('❌ *API එකෙන් response ආවේ නැහැ.* ටිකකින් නැවත try කරන්න.');
        }

        if (data.status === false || data.success === false) {
            const reason = data.error || data.msg || data.message || 'Video හමු නොවීය';
            return reply(`❌ *Download fail වුණා.*
            
\`${reason}\`

💡 Public TikTok link එකක් දීලා try කරන්න.`);
        }

        // Extract video data
        const result = data.result || data.data || data;
        const video = pickBestVideo(result, videoId);

        if (!video) {
            return reply('❌ *Video හමු නොවීය.*
💡 Link එක හරිද බලලා ආයෙත් try කරන්න.');
        }

        // Get download link
        const dlUrl = pickDownloadLink(video);
        if (!dlUrl) {
            console.error('TT API no download link:', JSON.stringify(video).slice(0, 600));
            return reply('❌ *Download link එක හොයාගන්න බැරි වුණා.*');
        }

        // Extract video metadata
        const title = video.title || video.desc || video.description || 'TikTok Video';
        const author = video.author?.nickname || video.author?.username || video.author || 'Unknown';
        const cover = video.cover || video.thumbnail || video.thumb || null;
        const duration = video.duration ? `${video.duration}s` : 'N/A';
        const likes = video.digg_count || video.likes || 0;
        const comments = video.comment_count || video.comments || 0;
        const shares = video.share_count || video.shares || 0;

        // Update loading message
        await reply('⬇️ *Video download වෙමින්...*');

        // Download video
        const mediaRes = await axios.get(dlUrl, {
            responseType: 'arraybuffer',
            timeout: 180000,
            maxContentLength: MAX_WA_BYTES + 5 * 1024 * 1024,
            maxBodyLength: MAX_WA_BYTES + 5 * 1024 * 1024,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                Referer: 'https://www.tiktok.com/',
            },
            validateStatus: () => true,
        });

        const contentType = String(mediaRes.headers?.['content-type'] || '').toLowerCase();
        if (mediaRes.status !== 200 || contentType.includes('text/html') || contentType.includes('application/json')) {
            return reply('❌ *Video file එක ලබාගන්න බැරි වුණා* (link expired / blocked).\n💡 ආයෙත් try කරන්න.');
        }

        const buffer = Buffer.from(mediaRes.data);
        if (!buffer.length || buffer.length < 5000) {
            return reply('❌ *Video file එක empty / invalid.*');
        }

        const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);
        if (buffer.length > MAX_WA_BYTES) {
            return reply(`❌ *File එක ගොඩක් ලොකුයි* (*${sizeMB} MB*).
WhatsApp limit එක ~60MB.`);
        }

        // Create caption
        const caption = `╭━━〔 *🎵 𝗧𝗜𝗞𝗧𝗢𝗞 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥* 〕━━⬣
┃
┃ 🤖 *Bot:* ZETA MINI
┃ 📌 *Title:* ${String(title).slice(0, 60)}${title.length > 60 ? '...' : ''}
┃ 👤 *Author:* ${String(author).slice(0, 40)}
┃ ⏱️ *Duration:* ${duration}
┃ 📦 *Size:* ${sizeMB} MB
┃ ❤️ *Likes:* ${likes.toLocaleString()}
┃ 💬 *Comments:* ${comments.toLocaleString()}
┃ 🔄 *Shares:* ${shares.toLocaleString()}
┃ ✅ *Download Complete ⚡*
┃
╰━━━━━━━━━━━━━━━━━━⬣
✨ *Powered by ZETA MINI* ✨`;

        // Send video with thumbnail
        try {
            await conn.sendMessage(from, {
                video: buffer,
                mimetype: 'video/mp4',
                caption: caption,
                contextInfo: {
                    externalAdReply: {
                        title: String(title).slice(0, 50),
                        body: "🎵 ZETA MINI - TikTok Downloader",
                        thumbnailUrl: cover || "https://files.catbox.moe/8k0m9p.jpg",
                        mediaType: 1,
                        renderLargerThumbnail: true,
                        sourceUrl: url
                    }
                }
            }, { quoted: mek });

            // Success reaction
            await conn.sendMessage(from, {
                react: { text: "✅", key: mek.key }
            });

        } catch (sendErr) {
            console.error('TT video send failed, document fallback:', sendErr.message);
            await conn.sendMessage(from, {
                document: buffer,
                mimetype: 'video/mp4',
                fileName: 'tiktok.mp4',
                caption: caption + '\n\n📁 _Sent as document_'
            }, { quoted: mek });
        }

    } catch (e) {
        console.error('TT Download Error:', e.message);
        reply(`❌ *දෝෂයක් ඇතිවිය.*

\`${e.message}\`

💡 ආයෙත් \`${prefix || '.'}tt <link>\` කරලා try කරන්න.`);
    }
});
