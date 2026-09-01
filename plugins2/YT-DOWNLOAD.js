// plugins/ytdl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_33b70902c0489263d4eb64fe4e49dad5';
const API_BASE = 'https://hashu-apis-production.up.railway.app/api/ytdl';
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
${prefix}ytdl https://youtube.com/watch?v=K4UjOgTd_hM
${prefix}ytdl https://youtu.be/K4UjOgTd_hM audio

Features:
🎥 Download videos (MP4)
🎵 Download audio (MP3)
📱 Works with any YouTube link
⚡ Fast downloads

Supported formats:
• Video: MP4 with 240p
• Audio: MP3 (coming soon)

Powered by ZANTA-MD`);
        }

        // ===== Parse arguments =====
        let url = query;
        let type = 'mp4'; // default to video
        
        // Check if user wants audio
        if (query.toLowerCase().includes(' audio') || query.toLowerCase().includes(' mp3')) {
            type = 'mp3';
            url = query.replace(/ audio| mp3/gi, '').trim();
        }

        // ===== Validate YouTube URL =====
        const youtubeRegex = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)/;
        if (!youtubeRegex.test(url)) {
            return reply(`❌ *Invalid YouTube URL*

Please provide a valid YouTube link.

Example:
${prefix}ytdl https://youtube.com/watch?v=K4UjOgTd_hM`);
        }

        // ===== Send typing indicator =====
        await conn.sendPresenceUpdate('composing', from);

        // ===== Call API =====
        const loading = await reply(`⏳ *Fetching video details...*`);

        try {
            // ===== Get video info =====
            const apiUrl = `${API_BASE}?apiKey=${API_KEY}&text=${encodeURIComponent(url)}&type=${type}`;
            console.log('📥 YouTube Request:', apiUrl);

            const response = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            console.log('📥 YouTube Response:', JSON.stringify(response.data, null, 2));

            // ===== Check response =====
            if (!response.data || !response.data.success) {
                throw new Error(response.data?.message || 'Failed to fetch video');
            }

            const videoData = response.data.results;
            
            if (!videoData || !videoData.direct_link) {
                throw new Error('Download link not available');
            }

            // ===== Update loading message =====
            await conn.sendMessage(from, {
                text: `📥 *Downloading...*\n📌 ${videoData.title || 'Video'}`,
                edit: loading.key
            }).catch(() => {});

            // ===== Download file =====
            const fileBuffer = await downloadFile(videoData.direct_link);
            const fileSize = fileBuffer.length;

            // ===== Check file size =====
            if (fileSize > MAX_WHATSAPP_SIZE) {
                return reply(`📥 *Download Link*

${videoData.direct_link}

📌 ${videoData.title || 'Video'}
📦 Size: ${formatFileSize(fileSize)}
⏱️ Duration: ${videoData.duration || 'Unknown'}

⚠️ File is larger than 100MB (WhatsApp limit)
💡 Open in browser to download
⚡ Powered by ZANTA-MD`);
            }

            // ===== Send file =====
            if (type === 'mp4') {
                // Send as video
                await conn.sendMessage(from, {
                    video: fileBuffer,
                    caption: `✅ *Video Downloaded!*

📌 ${videoData.title || 'Video'}
📦 Size: ${formatFileSize(fileSize)}
⏱️ Duration: ${videoData.duration || 'Unknown'}
🎥 Quality: ${videoData.quality || '240p'}
👤 Uploader: ${videoData.uploader || 'Unknown'}

⚡ Powered by ZANTA-MD`,
                    thumbnail: await getThumbnail(videoData.thumbnail)
                }, { quoted: mek });
            } else {
                // Send as audio (if supported)
                await conn.sendMessage(from, {
                    audio: fileBuffer,
                    mimetype: 'audio/mpeg',
                    fileName: `${videoData.title || 'audio'}.mp3`,
                    caption: `✅ *Audio Downloaded!*

📌 ${videoData.title || 'Audio'}
📦 Size: ${formatFileSize(fileSize)}
⏱️ Duration: ${videoData.duration || 'Unknown'}
👤 Uploader: ${videoData.uploader || 'Unknown'}

⚡ Powered by ZANTA-MD`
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
⚡ Powered by ZANTA-MD`);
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

async function getThumbnail(url) {
    try {
        if (!url) return null;
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            timeout: 10000
        });
        return Buffer.from(res.data);
    } catch (error) {
        console.log('Thumbnail fetch failed:', error.message);
        return null;
    }
}

function formatFileSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
                      }
