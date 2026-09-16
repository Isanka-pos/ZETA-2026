// plugins/ytdl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://whiteshadow-x-api.onrender.com/api/download/yt';
const API_TOKEN = 'aWK0z4';
const MAX_WHATSAPP_SIZE = 100 * 1024 * 1024; // 100MB

// ============================================
// ===== MAIN COMMAND: .ytdl =====
// ============================================

cmd({
    pattern: 'ytdl',
    desc: 'Download YouTube videos & audio',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== No URL =====
        if (!query) {
            return reply(`📥 *YOUTUBE DOWNLOADER*

Usage:
${prefix}ytdl <YouTube URL>
${prefix}ytdl <YouTube URL> audio

Examples:
${prefix}ytdl https://youtube.com/watch?v=X4g7NKGY3uY
${prefix}ytdl https://youtu.be/X4g7NKGY3uY audio

Features:
🎥 Download videos (MP4)
🎵 Download audio (MP3)
📱 Works with any YouTube link
⚡ Fast downloads

Powered by ZETA-MD`);
        }

        // ===== Parse arguments =====
        let url = query;
        let type = 'video'; // default to video
        
        if (query.toLowerCase().includes(' audio') || query.toLowerCase().includes(' mp3')) {
            type = 'audio';
            url = query.replace(/ audio| mp3/gi, '').trim();
        }

        // ===== Validate YouTube URL =====
        const youtubeRegex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)/;
        if (!youtubeRegex.test(url)) {
            return reply(`❌ *Invalid YouTube URL*

Please provide a valid YouTube link.

Example:
${prefix}ytdl https://youtube.com/watch?v=X4g7NKGY3uY`);
        }

        // ===== Send typing indicator =====
        await conn.sendPresenceUpdate('composing', from);

        const loading = await reply(`⏳ *Fetching video details...*`);

        try {
            // ===== Call WhiteShadow API =====
            const apiUrl = `${API_BASE}?url=${encodeURIComponent(url)}&apitoken=${API_TOKEN}`;
            console.log('📥 YouTube Request:', apiUrl);

            const response = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            console.log('📥 YouTube Response:', JSON.stringify(response.data, null, 2));

            // ===== Validate response =====
            if (!response.data || !response.data.success) {
                throw new Error(response.data?.message || 'Failed to fetch video from API');
            }

            const metadata = response.data.metadata || {};
            const result = response.data.result || {};

            // ===== Select download URL based on type =====
            const downloadLink = type === 'audio' ? result.audio_url : result.video_url;

            if (!downloadLink) {
                throw new Error(`${type === 'audio' ? 'Audio' : 'Video'} download link not available`);
            }

            // ===== Update loading message =====
            await conn.sendMessage(from, {
                text: `📥 *Downloading ${type === 'audio' ? 'Audio' : 'Video'}...*\n📌 ${metadata.title || 'Video'}`,
                edit: loading.key
            }).catch(() => {});

            // ===== Download file =====
            const fileBuffer = await downloadFile(downloadLink);
            const fileSize = fileBuffer.length;

            // ===== Check file size =====
            if (fileSize > MAX_WHATSAPP_SIZE) {
                return reply(`📥 *Download Link*

${downloadLink}

📌 ${metadata.title || 'Video'}
📦 Size: ${formatFileSize(fileSize)}

⚠️ File is larger than 100MB (WhatsApp limit)
💡 Open in browser to download
⚡ Powered by ZETA-MD`);
            }

            // ===== Get thumbnail =====
            let thumbnailBuffer = null;
            if (metadata.thumbnail) {
                try {
                    const thumbRes = await axios({
                        method: 'get',
                        url: metadata.thumbnail,
                        responseType: 'arraybuffer',
                        timeout: 10000
                    });
                    thumbnailBuffer = Buffer.from(thumbRes.data);
                } catch (e) {
                    console.log('Thumbnail fetch failed:', e.message);
                }
            }

            // ===== Build caption =====
            const caption = `✅ *${type === 'audio' ? 'Audio' : 'Video'} Downloaded!*

📌 *Title:* ${metadata.title || 'Unknown'}
👤 *Author:* ${metadata.author || 'Unknown'}
👁️ *Views:* ${formatViews(metadata.views)}
📦 *Size:* ${formatFileSize(fileSize)}

⚡ Powered by ZETA-MD`;

            // ===== Send media =====
            if (type === 'audio') {
                await conn.sendMessage(from, {
                    audio: fileBuffer,
                    mimetype: 'audio/mpeg',
                    fileName: `${sanitizeFileName(metadata.title)}.mp3`,
                    ptt: false
                }, { quoted: mek });

                // Send caption separately for audio
                await conn.sendMessage(from, {
                    text: caption
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    video: fileBuffer,
                    caption: caption,
                    thumbnail: thumbnailBuffer
                }, { quoted: mek });
            }

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ YouTube Download Error:', error);
            
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            
            return reply(`❌ *Download Failed*

${error.message}

Please try again or use a different video.
⚡ Powered by ZETA-MD`);
        }

    } catch (error) {
        console.error('❌ YTDL ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

async function downloadFile(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'video/mp4, audio/mpeg, */*'
            },
            timeout: 180000, // 3 minutes
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024)
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

function formatFileSize(bytes) {
    if (!bytes || bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function formatViews(views) {
    if (!views) return 'Unknown';
    if (views >= 1000000) return (views / 1000000).toFixed(1) + 'M';
    if (views >= 1000) return (views / 1000).toFixed(1) + 'K';
    return views.toString();
}

function sanitizeFileName(name) {
    if (!name) return 'audio';
    return name.replace(/[^\w\s-]/g, '').substring(0, 50).trim() || 'audio';
}
