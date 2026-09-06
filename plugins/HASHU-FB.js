// plugins/fb.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_URL = 'https://hashu-apis-production.up.railway.app/api/fb/dl';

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
            // Build API URL
            const apiUrl = `${API_URL}?apiKey=${API_KEY}&text=${encodeURIComponent(query)}`;
            console.log('API URL:', apiUrl);

            const res = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            console.log('API Response:', JSON.stringify(res.data, null, 2));

            if (!res.data || !res.data.success) {
                throw new Error(res.data?.message || 'API returned error');
            }

            const results = res.data.results || {};
            const title = results.title || 'Facebook Video';
            const sdLink = results.sd_link || '';
            const hdLink = results.hd_link || '';

            if (!sdLink && !hdLink) {
                return reply(`❌ No download links found for this video.

💡 Try:
• Make sure the video is public
• Check if the URL is correct
• Try a different video`);
            }

            // Choose best quality (HD > SD)
            const videoUrl = hdLink || sdLink;
            const quality = hdLink ? 'HD' : 'SD';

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
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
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
