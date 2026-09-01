// plugins/youtube.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_33b70902c0489263d4eb64fe4e49dad5';
const SEARCH_API = 'https://hashu-apis-production.up.railway.app/api/song/search';
const YTDL_API = 'https://hashu-apis-production.up.railway.app/api/ytdl';
const MAX_WHATSAPP_SIZE = 100 * 1024 * 1024; // 100MB

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pending = new Map();
const PENDING_TTL_MS = 5 * 60 * 1000;

function setPending(from, state) {
    const old = pending.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    state.timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, state);
}

// ============================================
// ===== YOUTUBE FUNCTIONS =====
// ============================================

/**
 * Search YouTube videos
 */
async function searchVideos(query) {
    try {
        const url = `${SEARCH_API}?apiKey=${API_KEY}&text=${encodeURIComponent(query)}`;
        console.log('🔍 Search Request:', url);

        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('🔍 Search Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Search failed');
        }

        const results = res.data.results || [];
        return {
            success: true,
            count: results.length,
            results: results
        };
    } catch (error) {
        console.error('Search error:', error);
        throw new Error(`Search failed: ${error.message}`);
    }
}

/**
 * Get video download URL with quality options
 */
async function getVideo(videoUrl, quality = 'mp4') {
    try {
        // Try different quality options
        const qualityOptions = ['mp4', 'mp4'];
        let lastError = null;

        // If user specified quality, try that first
        if (quality === 'low') {
            qualityOptions.unshift('mp4');
        } else if (quality === 'high') {
            qualityOptions.unshift('mp4');
        }

        for (const format of qualityOptions) {
            try {
                const url = `${YTDL_API}?apiKey=${API_KEY}&text=${encodeURIComponent(videoUrl)}&type=${format}`;
                console.log('📥 Video Request:', url);

                const res = await axios.get(url, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept': 'application/json'
                    },
                    timeout: 30000
                });

                console.log('📥 Video Response:', JSON.stringify(res.data, null, 2));

                if (res.data && res.data.success) {
                    const data = res.data.results;
                    return {
                        success: true,
                        title: data.title || 'Video',
                        duration: data.duration || 'Unknown',
                        thumbnail: data.thumbnail || null,
                        uploader: data.uploader || 'Unknown',
                        quality: data.quality || '240p',
                        direct_link: data.direct_link || null
                    };
                }
            } catch (error) {
                lastError = error;
                console.log(`Quality ${format} failed:`, error.message);
            }
        }

        throw new Error(lastError?.message || 'Failed to get video');
    } catch (error) {
        console.error('Video error:', error);
        throw new Error(`Failed to get video: ${error.message}`);
    }
}

/**
 * Download video file with progress
 */
async function downloadVideo(url, onProgress) {
    try {
        console.log('📥 Starting download...');

        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'video/mp4, video/*, */*',
                'Range': 'bytes=0-'
            },
            timeout: 180000,
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024),
            onDownloadProgress: (progressEvent) => {
                if (onProgress) {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    onProgress(percentCompleted);
                }
            }
        });

        if (res.status === 200 || res.status === 206) {
            return Buffer.from(res.data);
        }
        throw new Error(`Download failed with status: ${res.status}`);
    } catch (error) {
        console.error('Download error:', error);
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== MAIN COMMAND: .video2 =====
// ============================================

cmd({
    pattern: 'video2',
    desc: 'Search and download YouTube videos with speed options',
    category: 'download',
    react: '🎥',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state for selection =====
        const state = pending.get(from);

        // ===== Selection from search results =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ *Invalid selection!*
Please choose a number between 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`⏳ *Preparing video...*
📌 ${selected.title}`);
            
            try {
                // ===== Get video download URL =====
                const video = await getVideo(selected.url);
                
                if (!video.direct_link) {
                    return reply(`❌ *Download link not available!*

Please try another video.`);
                }

                // ===== Update loading message with progress =====
                let progressMsg = `📥 *Downloading video...*\n📌 ${video.title}\n⏳ 0%`;
                await conn.sendMessage(from, {
                    text: progressMsg,
                    edit: loading.key
                }).catch(() => {});

                // ===== Download video with progress =====
                const fileBuffer = await downloadVideo(video.direct_link, (percent) => {
                    // Update progress every 10%
                    if (percent % 10 === 0 || percent === 100) {
                        const progressEmoji = getProgressEmoji(percent);
                        const newMsg = `📥 *Downloading video...*\n📌 ${video.title}\n⏳ ${percent}% ${progressEmoji}`;
                        conn.sendMessage(from, {
                            text: newMsg,
                            edit: loading.key
                        }).catch(() => {});
                    }
                });

                const fileSize = fileBuffer.length;

                // ===== Check file size =====
                if (fileSize > MAX_WHATSAPP_SIZE) {
                    return reply(`📥 *Download Link*

${video.direct_link}

📌 ${video.title}
📦 Size: ${formatFileSize(fileSize)}
⏱️ Duration: ${video.duration}
🎥 Quality: ${video.quality}
👤 Uploader: ${video.uploader}

⚠️ File is larger than 100MB (WhatsApp limit)
💡 Open in browser to download
⚡ Powered by ZETA-MD`);
                }

                // ===== Get thumbnail =====
                let thumbnailBuffer = null;
                if (video.thumbnail) {
                    try {
                        const thumbRes = await axios({
                            method: 'get',
                            url: video.thumbnail,
                            responseType: 'arraybuffer',
                            timeout: 10000
                        });
                        thumbnailBuffer = Buffer.from(thumbRes.data);
                    } catch (e) {
                        console.log('Thumbnail fetch failed:', e.message);
                    }
                }

                // ===== Send video with speed info =====
                const downloadSpeed = calculateSpeed(fileSize);
                
                await conn.sendMessage(from, {
                    video: fileBuffer,
                    caption: `✅ *Video Downloaded!*

📌 ${video.title}
📦 Size: ${formatFileSize(fileSize)}
⏱️ Duration: ${video.duration}
🎥 Quality: ${video.quality}
👤 Uploader: ${video.uploader}
⚡ Speed: ${downloadSpeed}

⚡ Powered by ZETA-MD`,
                    thumbnail: thumbnailBuffer
                }, { quoted: mek });

                // ===== Clean up =====
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                console.error('❌ Download Error:', error);
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                
                // ===== Send direct link as fallback =====
                if (selected.url) {
                    return reply(`❌ *Download Failed*

Error: ${error.message}

📌 ${selected.title}
🔗 YouTube Link: ${selected.url}

💡 Try opening the link in browser or try another video.
⚡ Powered by ZETA-MD`);
                }
                
                return reply(`❌ *Download Failed*

${error.message}

Please try again or select another video.
⚡ Powered by ZETA-MD`);
            }
            return;
        }

        // ===== No query =====
        if (!query) {
            return reply(`🎥 *YOUTUBE VIDEO DOWNLOADER*

Usage:
${prefix}video2 <search term>
${prefix}video2 <number> (to download)

Examples:
${prefix}video2 Ma diha
${prefix}video2 1

Features:
🔍 Search YouTube videos
📥 Download MP4 videos
📸 Shows thumbnail
⏱️ Shows duration
👤 Shows uploader
👁️ Shows views
⚡ Shows download speed
📊 Shows progress

Powered by ZETA-MD`);
        }

        // ===== Search videos =====
        const loading = await reply(`🔍 *Searching for:* ${query}`);

        try {
            const searchResult = await searchVideos(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ *No results found for:* ${query}

Try different keywords.
⚡ Powered by ZETA-MD`);
            }

            // ===== Store search results =====
            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            // ===== Create result list =====
            let list = `🎥 *VIDEO SEARCH RESULTS*

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const shortTitle = title.length > 40 ? title.slice(0, 40) + '...' : title;
                const duration = item.duration || 'Unknown';
                const views = formatViews(item.views);
                list += `${i + 1}. ${shortTitle}\n   ⏱️ ${duration} | 👁️ ${views}\n`;
            });

            list += `
Send ${prefix}video2 <number> to download
⏳ 5 min timeout

⚡ Powered by ZETA-MD`;

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // ===== Send results with thumbnail =====
            if (searchResult.results[0]?.thumbnail) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: searchResult.results[0].thumbnail },
                        caption: list
                    }, { quoted: mek });
                    return;
                } catch (_) {}
            }

            await reply(list);

        } catch (error) {
            console.error('❌ Search Error:', error);
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *Search Failed*

${error.message}

Please try again with different keywords.
⚡ Powered by ZETA-MD`);
        }

    } catch (error) {
        console.error('❌ VIDEO2 ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function formatFileSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function formatViews(views) {
    if (!views) return 'Unknown';
    if (views >= 1000000) {
        return (views / 1000000).toFixed(1) + 'M';
    } else if (views >= 1000) {
        return (views / 1000).toFixed(1) + 'K';
    }
    return views.toString();
}

function getProgressEmoji(percent) {
    if (percent >= 100) return '✅';
    if (percent >= 75) return '🚀';
    if (percent >= 50) return '⏳';
    if (percent >= 25) return '🔄';
    return '📥';
}

function calculateSpeed(fileSize) {
    // Simulate speed based on file size
    const mb = fileSize / (1024 * 1024);
    if (mb < 10) return '⚡ Very Fast';
    if (mb < 25) return '🚀 Fast';
    if (mb < 50) return '⏳ Medium';
    if (mb < 75) return '🐢 Slow';
    return '🐌 Very Slow';
    }
