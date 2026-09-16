// plugins/ytdl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const API_BASE_VIDEO = 'https://sasa-dev-api.xyz/api/yt/mp4-dl';
const API_BASE_AUDIO = 'https://sasa-dev-api.xyz/api/yt/mp3-dl'; // ඔබේ audio endpoint එක මෙතන දාන්න
const DEFAULT_QUALITY = '360';
const MAX_WHATSAPP_SIZE = 100 * 1024 * 1024; // 100MB
const POLL_INTERVAL = 5000; // 5 seconds
const MAX_POLL_ATTEMPTS = 12; // 12 * 5s = 60 seconds max wait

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

Powered by ZETA-MD`);
        }

        // ===== Parse arguments =====
        let url = query;
        let type = 'mp4'; // default to video
        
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

        const loading = await reply(`⏳ *Fetching video details...*`);

        try {
            // ===== Step 1: Initial API Request =====
            const apiBase = type === 'mp3' ? API_BASE_AUDIO : API_BASE_VIDEO;
            const initialUrl = `${apiBase}?apikey=${API_KEY}&url=${encodeURIComponent(url)}&quality=${DEFAULT_QUALITY}&raw=1`;
            
            console.log('📥 YouTube Initial Request:', initialUrl);

            const initialResponse = await axios.get(initialUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            console.log('📥 Initial Response:', JSON.stringify(initialResponse.data, null, 2));

            let downloadLink = null;

            // ===== Check if direct link is available =====
            if (initialResponse.data?.result?.download_url) {
                downloadLink = initialResponse.data.result.download_url;
            } else if (initialResponse.data?.result?.url) {
                downloadLink = initialResponse.data.result.url;
            } else if (initialResponse.data?.download_url) {
                downloadLink = initialResponse.data.download_url;
            } else if (initialResponse.data?.url) {
                downloadLink = initialResponse.data.url;
            }

            // ===== Step 2: If no direct link, poll the check URL =====
            if (!downloadLink && initialResponse.data?.check) {
                const checkUrl = initialResponse.data.check;
                console.log('🔄 Polling check URL:', checkUrl);

                await conn.sendMessage(from, {
                    text: `⏳ *Processing video...*\nThis may take a moment.`,
                    edit: loading.key
                }).catch(() => {});

                for (let attempt = 1; attempt <= MAX_POLL_ATTEMPTS; attempt++) {
                    await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL));

                    try {
                        const checkResponse = await axios.get(checkUrl, {
                            headers: {
                                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                                'Accept': 'application/json'
                            },
                            timeout: 15000
                        });

                        console.log(`🔄 Poll ${attempt} Response:`, JSON.stringify(checkResponse.data, null, 2));

                        const data = checkResponse.data;

                        // ===== Extract download link =====
                        if (data?.result?.download_url) {
                            downloadLink = data.result.download_url;
                        } else if (data?.result?.url) {
                            downloadLink = data.result.url;
                        } else if (data?.download_url) {
                            downloadLink = data.download_url;
                        } else if (data?.url) {
                            downloadLink = data.url;
                        }

                        if (downloadLink) {
                            console.log('✅ Download link found:', downloadLink);
                            break;
                        }

                        // ===== Update progress =====
                        if (data?.note) {
                            await conn.sendMessage(from, {
                                text: `⏳ *Processing...*\n${data.note}`,
                                edit: loading.key
                            }).catch(() => {});
                        }

                    } catch (pollError) {
                        console.error(`Poll ${attempt} error:`, pollError.message);
                    }
                }
            }

            // ===== Final check =====
            if (!downloadLink) {
                throw new Error('Download link not available. The video may be too large or processing timed out.');
            }

            // ===== Update loading message =====
            await conn.sendMessage(from, {
                text: `📥 *Downloading...*\n📌 Please wait...`,
                edit: loading.key
            }).catch(() => {});

            // ===== Download file =====
            const fileBuffer = await downloadFile(downloadLink);
            const fileSize = fileBuffer.length;

            // ===== Check file size =====
            if (fileSize > MAX_WHATSAPP_SIZE) {
                return reply(`📥 *Download Link*

${downloadLink}

📦 Size: ${formatFileSize(fileSize)}

⚠️ File is larger than 100MB (WhatsApp limit)
💡 Open in browser to download
⚡ Powered by ZETA-MD`);
            }

            // ===== Send media =====
            const caption = `✅ *Downloaded!*

📦 Size: ${formatFileSize(fileSize)}
🎥 Quality: ${DEFAULT_QUALITY}p

⚡ Powered by ZETA-MD`;

            if (type === 'mp3') {
                await conn.sendMessage(from, {
                    audio: fileBuffer,
                    mimetype: 'audio/mpeg',
                    caption: caption
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    video: fileBuffer,
                    caption: caption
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
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
                        }
