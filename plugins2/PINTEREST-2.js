// plugins/pin.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
// Try different API endpoints
const API_ENDPOINTS = [
    'https://api.zanta-mini.store/api/pinterest',
    'https://api.zanta-mini.store/api/pinterest/dl',
    'https://api.zanta-mini.store/api/pinterest/download'
];

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function getPinterestData(url) {
    // Try all API endpoints
    for (const endpoint of API_ENDPOINTS) {
        try {
            const apiUrl = `${endpoint}?apiKey=${API_KEY}&url=${encodeURIComponent(url)}`;
            console.log('Trying API:', apiUrl);
            
            const res = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            if (res.data && res.data.success) {
                console.log('Success with endpoint:', endpoint);
                return res.data.result || {};
            }
        } catch (error) {
            console.log(`Endpoint ${endpoint} failed:`, error.message);
        }
    }

    // If all APIs fail, try direct Pinterest download
    try {
        const directResult = await fetchDirectPinterest(url);
        if (directResult) {
            return directResult;
        }
    } catch (error) {
        console.log('Direct fetch failed:', error.message);
    }

    throw new Error('Unable to fetch Pinterest data. Please check the URL and try again.');
}

async function fetchDirectPinterest(url) {
    try {
        // Try to get pin ID from URL
        const pinId = extractPinId(url);
        if (!pinId) return null;

        // Try Pinterest oEmbed API
        const embedUrl = `https://www.pinterest.com/oembed?url=https://www.pinterest.com/pin/${pinId}/`;
        const res = await axios.get(embedUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 15000
        });

        if (res.data && res.data.thumbnail_url) {
            return {
                thumbnail: res.data.thumbnail_url,
                downloadUrl: res.data.thumbnail_url,
                quality: 'HD',
                title: res.data.title || 'Pinterest Pin'
            };
        }
        return null;
    } catch (error) {
        console.log('oEmbed failed:', error.message);
        return null;
    }
}

function extractPinId(url) {
    try {
        // Extract from pin.it short URL
        if (url.includes('pin.it')) {
            const match = url.match(/pin\.it\/([a-zA-Z0-9]+)/);
            if (match) return match[1];
        }
        
        // Extract from full Pinterest URL
        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split('/');
        for (const part of pathParts) {
            if (part.match(/^[0-9]+$/)) {
                return part;
            }
        }
        
        return null;
    } catch {
        return null;
    }
}

function getFileType(url) {
    if (!url) return 'image';
    if (url.includes('.mp4') || url.includes('video')) return 'video';
    if (url.includes('.gif')) return 'gif';
    return 'image';
}

// ============================================
// ===== MAIN COMMAND: .pin =====
// ============================================

cmd({
    pattern: 'pin',
    desc: 'Download Pinterest images & videos',
    category: 'download',
    react: '📌',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== No args =====
        if (!query) {
            return reply(`📌 PINTEREST DOWNLOADER

Usage:
${prefix}pin <pinterest_url>

Examples:
${prefix}pin https://pin.it/2cUfugNUM
${prefix}pin https://www.pinterest.com/pin/123456789/

Features:
📥 Download images & videos
🖼️ High quality media
🎬 Video support
⚡ Fast downloads

Powered by ZETA MD`);
        }

        // ===== Process Pinterest URL =====
        const loading = await reply(`⏳ Fetching Pinterest media...`);

        try {
            const result = await getPinterestData(query);
            
            // Check if we got any media
            const downloadUrl = result.downloadUrl || result.thumbnail || result.image || result.video || result.url;
            
            if (!downloadUrl) {
                // Try to get thumbnail as fallback
                const fallbackUrl = result.thumbnail || result.image || result.preview;
                if (!fallbackUrl) {
                    return reply(`❌ No media found for this URL.

💡 The pin might be private or deleted.

Try these:
1. Make sure the URL is correct
2. Try a different pin
3. Use the full Pinterest URL

Example:
${prefix}pin https://www.pinterest.com/pin/123456789/`);
                }
                
                // Send thumbnail as fallback
                await conn.sendMessage(from, {
                    image: { url: fallbackUrl },
                    caption: `📌 Pinterest Pin (Thumbnail)

🖼️ Download URL not available
🔗 Source: Pinterest

💡 Use browser to download full quality
⚡ Powered by ZETA MD`
                }, { quoted: mek });
                
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return;
            }

            const quality = result.quality || 'HD';
            const title = result.title || 'Pinterest Pin';
            const fileType = getFileType(downloadUrl);

            // Download and send media
            try {
                await conn.sendMessage(from, {
                    text: `📥 Downloading ${fileType}...\n📦 Quality: ${quality}`,
                    edit: loading.key
                }).catch(() => {});

                // For videos
                if (fileType === 'video' || downloadUrl.includes('.mp4')) {
                    await conn.sendMessage(from, {
                        video: { url: downloadUrl },
                        caption: `📌 Pinterest Video Downloaded!

🎬 Quality: ${quality}
📌 Title: ${title}
🔗 Source: Pinterest

💡 Downloaded successfully!
⚡ Powered by ZETA MD`,
                        mimetype: 'video/mp4'
                    }, { quoted: mek });
                } else {
                    // For images
                    await conn.sendMessage(from, {
                        image: { url: downloadUrl },
                        caption: `📌 Pinterest Image Downloaded!

🖼️ Quality: ${quality}
📌 Title: ${title}
🔗 Source: Pinterest

💡 Downloaded successfully!
⚡ Powered by ZETA MD`
                    }, { quoted: mek });
                }

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (downloadError) {
                // If direct download fails, send the URL
                await reply(`📌 Pinterest Media

🖼️ Download URL:
${downloadUrl}

📌 Title: ${title}
🎬 Type: ${fileType}
📦 Quality: ${quality}

💡 Open in browser to download
⚡ Powered by ZETA MD`);
            }

        } catch (error) {
            console.error('Pinterest download error:', error);
            await reply(`❌ Download failed

\`${error.message}\`

💡 Tips:
1. Check if the URL is correct
2. Make sure the pin is public
3. Try a different URL
4. The API may be temporarily down

Example:
${prefix}pin https://pin.it/2cUfugNUM`);
        }

    } catch (error) {
        console.error('❌ PIN ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
