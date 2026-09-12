// plugins/video.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const API_BASE = 'https://api.chamindu.site/api/v1/youtube/mp4';

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pending = new Map();
const PENDING_TTL_MS = 3 * 60 * 1000;

function setPending(from, state) {
    const old = pending.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    state.timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, state);
}

function getPending(from) {
    return pending.get(from);
}

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function getVideoData(url, quality = '720p') {
    try {
        const apiUrl = `${API_BASE}?url=${encodeURIComponent(url)}&quality=${quality}&api_key=${API_KEY}`;
        console.log('API URL:', apiUrl);

        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        console.log('API Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.status || !res.data.data) {
            throw new Error(res.data?.message || 'Failed to fetch video');
        }

        return res.data.data;
    } catch (error) {
        console.error('API error:', error);
        throw new Error(`Failed to fetch video: ${error.message}`);
    }
}

async function downloadVideo(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'video/mp4, */*'
            },
            timeout: 300000, // 5 minutes
            maxContentLength: 2 * 1024 * 1024 * 1024 // 2GB
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPERS =====
// ============================================

function formatSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function extractVideoId(url) {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
        /youtube\.com\/shorts\/([^&\n?#]+)/
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// ============================================
// ===== MAIN COMMAND: .video =====
// ============================================

cmd({
    pattern: 'video',
    desc: 'Download YouTube videos',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== HANDLE QUALITY SELECTION =====
        // ============================================
        const state = getPending(from);
        if (state && state.type === 'quality' && query && /^[1-4]$/.test(query)) {
            const qualities = ['360p', '480p', '720p', '1080p'];
            const quality = qualities[parseInt(query) - 1];

            if (state.timeout) clearTimeout(state.timeout);
            pending.delete(from);

            const loading = await reply(`📥 Downloading ${quality}...\n🎬 ${state.title.slice(0, 40)}...`);

            try {
                const videoData = await getVideoData(state.url, quality);

                if (!videoData.download_url) {
                    return reply(`❌ Download link not available`);
                }

                await conn.sendMessage(from, {
                    text: `📥 Downloading...`,
                    edit: loading.key
                }).catch(() => {});

                const videoBuffer = await downloadVideo(videoData.download_url);
                const size = formatSize(videoBuffer.length);

                await conn.sendMessage(from, {
                    video: videoBuffer,
                    caption: `✅ Video Downloaded

📌 ${videoData.title}
🎬 Quality: ${videoData.quality}
📦 Size: ${size}

⚡ Powered by ZETA MD`,
                    mimetype: 'video/mp4',
                    fileName: `${videoData.title.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 50)}.mp4`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (error) {
                console.error('Download error:', error);
                await reply(`❌ Download failed: ${error.message}`);
            }
            return;
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`🎬 YOUTUBE VIDEO DOWNLOADER

Usage:
${prefix}video <youtube_url>

Examples:
${prefix}video https://youtu.be/dQw4w9WgXcQ
${prefix}video https://www.youtube.com/watch?v=dQw4w9WgXcQ

Qualities:
1️⃣ 360p
2️⃣ 480p
3️⃣ 720p
4️⃣ 1080p

Features:
📥 Download YouTube videos
🎬 Multiple qualities
⚡ Fast & smooth
📱 Direct to WhatsApp

Powered by ZETA MD`);
        }

        // ============================================
        // ===== VALIDATE YOUTUBE URL =====
        // ============================================
        const videoId = extractVideoId(query);
        if (!videoId) {
            return reply(`❌ Invalid YouTube URL!

Please provide a valid YouTube URL.

Example:
${prefix}video https://youtu.be/dQw4w9WgXcQ`);
        }

        // ============================================
        // ===== FETCH VIDEO INFO =====
        // ============================================
        const loading = await reply(`🔍 Fetching video...\n⏳ Please wait...`);

        try {
            const videoData = await getVideoData(query, '720p');

            // Store state for quality selection
            setPending(from, {
                type: 'quality',
                url: query,
                title: videoData.title,
                videoId: videoData.video_id
            });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // Send info with quality buttons
            const caption = `🎬 YOUTUBE VIDEO

📌 ${videoData.title}
🆔 ${videoData.video_id}
🎬 Default Quality: ${videoData.quality}

📥 Select Quality:
1️⃣ 360p
2️⃣ 480p
3️⃣ 720p
4️⃣ 1080p

💡 Reply with the number to download
⏳ 3 min timeout

⚡ Powered by ZETA MD`;

            if (videoData.thumbnail) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: videoData.thumbnail },
                        caption: caption
                    }, { quoted: mek });
                    return;
                } catch (_) {}
            }

            await reply(caption);

        } catch (error) {
            console.error('❌ VIDEO ERROR:', error);
            await reply(`❌ Failed to fetch video

\`${error.message}\`

💡 Tips:
• Make sure the URL is correct
• Try a different video
• The API may be temporarily busy

⚡ Powered by ZETA MD`);
        }

    } catch (error) {
        console.error('❌ VIDEO ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
