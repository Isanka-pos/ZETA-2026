// plugins/fb.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const API_URL = 'https://api.chamindu.site/api/v1/facebook';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

// ============================================
// ===== HELPER: extract HD / SD links =====
// (handles different possible response shapes)
// ============================================
function pickLinks(data) {
    const d = data || {};
    let hd = d.hd || d.hd_link || d.hdLink || d.hd_url || d.high || '';
    let sd = d.sd || d.sd_link || d.sdLink || d.sd_url || d.low || '';
    let single = d.download_url || d.downloadUrl || d.video_url || d.videoUrl || d.video || d.link || '';

    // array style: formats / links / medias / downloads
    const list = d.formats || d.links || d.medias || d.downloads || d.results || [];
    if (Array.isArray(list)) {
        for (const item of list) {
            if (typeof item === 'string') {
                if (!single) single = item;
                continue;
            }
            const url = item.url || item.link || item.download_url;
            const q = String(item.quality || item.label || item.format || '').toLowerCase();
            if (!url) continue;
            if (!hd && (q.includes('hd') || q.includes('720') || q.includes('1080'))) hd = url;
            else if (!sd && (q.includes('sd') || q.includes('360') || q.includes('480'))) sd = url;
            else if (!single) single = url;
        }
    }

    if (typeof hd !== 'string') hd = '';
    if (typeof sd !== 'string') sd = '';
    if (typeof single !== 'string') single = '';

    return { hd, sd, single };
}

// ============================================
// ===== MAIN COMMAND: .fb =====
// ============================================

cmd({
    pattern: 'fb',
    desc: 'Download Facebook videos',
    category: 'download',
    react: '📱',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`📱 FACEBOOK VIDEO DOWNLOADER

Usage:
${prefix}fb <facebook_video_url>

Examples:
${prefix}fb https://www.facebook.com/share/r/1D7ZBVmJUP/
${prefix}fb https://www.facebook.com/watch?v=123456789

Features:
📥 Download HD & SD quality
🎬 Video with title
⚡ Fast download

Powered by ZETA MD`);
        }

        // ============================================
        // ===== CHECK IF URL IS VALID =====
        // ============================================
        if (!query.includes('facebook.com') && !query.includes('fb.watch')) {
            return reply(`❌ Invalid Facebook URL

Please provide a valid Facebook video URL.

Example:
${prefix}fb https://www.facebook.com/share/r/1D7ZBVmJUP/`);
        }

        // ============================================
        // ===== PROCESS DOWNLOAD =====
        // ============================================
        const loading = await reply(`📱 Fetching video...\n⏳ Please wait...`);

        try {
            const res = await axios.get(API_URL, {
                params: { url: query, api_key: API_KEY },
                headers: {
                    'User-Agent': UA,
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            console.log('FB API Response:', JSON.stringify(res.data, null, 2));

            const body = res.data;

            if (!body || !body.success) {
                throw new Error(body?.message || 'API returned error');
            }

            const data = body.data || {};

            // API can return success:true even when the video can't be resolved
            if (data.status === 'inaccessible_or_private') {
                return reply(`❌ Can't access this video.

💡 Try:
• Make sure the video is public
• Check if the URL is correct
• Try a different video`);
            }

            const title = data.title || 'Facebook Video';
            const { hd, sd, single } = pickLinks(data);

            if (!hd && !sd && !single) {
                return reply(`❌ No download links found for this video.

💡 Try:
• Make sure the video is public
• Check if the URL is correct
• Try a different video`);
            }

            // Choose best quality (HD > SD > single)
            const videoUrl = hd || sd || single;
            const quality = hd ? 'HD' : (sd ? 'SD' : 'Best');

            // Download video
            await conn.sendMessage(from, {
                text: `📥 Downloading ${quality} video...\n📌 ${title.slice(0, 50)}${title.length > 50 ? '...' : ''}`,
                edit: loading.key
            }).catch(() => {});

            const videoRes = await axios({
                method: 'get',
                url: videoUrl,
                responseType: 'arraybuffer',
                headers: {
                    'User-Agent': UA,
                    'Referer': 'https://www.facebook.com/'
                },
                timeout: 60000
            });

            const videoBuffer = Buffer.from(videoRes.data);
            const fileSize = (videoBuffer.length / 1024 / 1024).toFixed(2);

            // Send video
            await conn.sendMessage(from, {
                video: videoBuffer,
                caption: `📱 Facebook Video Downloaded

📌 ${title}
📦 Size: ${fileSize} MB
🎬 Quality: ${quality}
📥 Downloaded successfully!

⚡ Powered by ZETA MD`,
                mimetype: 'video/mp4',
                fileName: `facebook_video_${Date.now()}.mp4`
            }, { quoted: mek });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ FB ERROR:', error);

            const errMsg = `❌ Download Failed

${error.message}

💡 Tips:
• Make sure the URL is correct
• Try a different video
• The video might be private

⚡ Powered by ZETA MD`;

            try {
                await conn.sendMessage(from, {
                    text: errMsg,
                    edit: loading?.key
                });
            } catch (_) {
                await reply(errMsg);
            }
        }

    } catch (error) {
        console.error('❌ FB ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
