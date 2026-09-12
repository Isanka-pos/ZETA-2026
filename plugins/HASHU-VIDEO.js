// plugins/video.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const API_BASE = 'https://api.chamindu.site/api/v1/youtube/mp4';
const DEFAULT_QUALITY = '720p';

// Emoji trigger patterns (3 emojis)
const EMOJI_TRIGGERS = [
    '🎬🎬🎬',
    '📥📥📥',
    '🎥🎥🎥',
    '📹📹📹',
    '🎞️🎞️🎞️'
];

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function getVideoData(url, quality = DEFAULT_QUALITY) {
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
            timeout: 300000,
            maxContentLength: 2 * 1024 * 1024 * 1024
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

function extractYouTubeUrl(text) {
    const patterns = [
        /(https?:\/\/(?:www\.)?youtube\.com\/watch\?v=[^\s&]+)/i,
        /(https?:\/\/youtu\.be\/[^\s]+)/i,
        /(https?:\/\/(?:www\.)?youtube\.com\/shorts\/[^\s]+)/i,
        /(https?:\/\/(?:www\.)?youtube\.com\/embed\/[^\s]+)/i
    ];
    for (const pattern of patterns) {
        const match = text.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// ============================================
// ===== VIDEO DOWNLOAD FUNCTION =====
// ============================================

async function processVideoDownload(conn, mek, from, reply, url) {
    const videoId = extractVideoId(url);
    if (!videoId) {
        return reply(`❌ Invalid YouTube URL!

Please provide a valid YouTube URL.

Example:
.video https://youtu.be/dQw4w9WgXcQ`);
    }

    const loading = await reply(`🔍 Fetching video...\n⏳ Please wait...`);

    try {
        const videoData = await getVideoData(url, DEFAULT_QUALITY);

        if (!videoData.download_url) {
            return reply(`❌ Download link not available\n\nTry another video.`);
        }

        await conn.sendMessage(from, {
            text: `📥 Downloading 720p...\n🎬 ${videoData.title.slice(0, 40)}...`,
            edit: loading.key
        }).catch(() => {});

        const videoBuffer = await downloadVideo(videoData.download_url);
        const size = formatSize(videoBuffer.length);

        const caption = `✅ Video Downloaded

📌 ${videoData.title}
🎬 Quality: ${videoData.quality || DEFAULT_QUALITY}
📦 Size: ${size}
🔗 Engine: ${videoData.engine || 'Direct CDN'}

⚡ Powered by ZETA MD`;

        await conn.sendMessage(from, {
            video: videoBuffer,
            caption: caption,
            mimetype: 'video/mp4',
            fileName: `${videoData.title.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 50)}.mp4`
        }, { quoted: mek });

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

    } catch (error) {
        console.error('❌ VIDEO ERROR:', error);
        await reply(`❌ Failed to download video

\`${error.message}\`

💡 Tips:
• Make sure the URL is correct
• Try a different video
• The API may be temporarily busy

⚡ Powered by ZETA MD`);
    }
}

// ============================================
// ===== MAIN COMMAND: .video =====
// ============================================

cmd({
    pattern: 'video',
    desc: 'Download YouTube videos (720p)',
    category: 'download',
    react: '🎬',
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
            return reply(`🎬 YOUTUBE VIDEO DOWNLOADER

Usage:
${prefix}video <youtube_url>

Examples:
${prefix}video https://youtu.be/dQw4w9WgXcQ
${prefix}video https://www.youtube.com/watch?v=dQw4w9WgXcQ

Emoji Trigger:
🎬🎬🎬 <youtube_url>
📥📥📥 <youtube_url>

Quality: 720p (HD)

Features:
📥 Download YouTube videos
🎬 720p quality
⚡ Fast & smooth
📱 Direct to WhatsApp

Powered by ZETA MD`);
        }

        // ============================================
        // ===== PROCESS DOWNLOAD =====
        // ============================================
        await processVideoDownload(conn, mek, from, reply, query);

    } catch (error) {
        console.error('❌ VIDEO ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});

// ============================================
// ===== EMOJI TRIGGER HANDLER =====
// ============================================

cmd({
    pattern: '.*',
    desc: 'Emoji trigger for video download',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, body, sender }) => {

    try {
        if (!body) return;

        const text = body.trim();

        // Check for emoji triggers (3 emojis)
        for (const trigger of EMOJI_TRIGGERS) {
            if (text.startsWith(trigger)) {
                // Extract YouTube URL from message
                const url = extractYouTubeUrl(text);
                
                if (!url) {
                    return reply(`❌ Please provide a YouTube URL with the emoji!

Example:
🎬🎬🎬 https://youtu.be/dQw4w9WgXcQ`);
                }

                await processVideoDownload(conn, mek, from, reply, url);
                return;
            }
        }

        // Check for 3 emoji pattern (any 3 emojis)
        const emojiPattern = /^([\u{1F300}-\u{1F9FF}]{3})\s+(.+)$/u;
        const match = text.match(emojiPattern);
        
        if (match) {
            const emojis = match[1];
            const content = match[2].trim();
            
            // Check if content has YouTube URL
            const url = extractYouTubeUrl(content) || extractYouTubeUrl(text);
            
            if (url) {
                await processVideoDownload(conn, mek, from, reply, url);
                return;
            }
        }

    } catch (error) {
        console.error('❌ EMOJI TRIGGER ERROR:', error);
    }
});
