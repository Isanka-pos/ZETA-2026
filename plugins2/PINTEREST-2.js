// plugins/pin.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/pinterest';
const MAX_WHATSAPP_SIZE = 2 * 1024 * 1024 * 1024; // 2GB

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function getPinterestData(url) {
    try {
        const apiUrl = `${API_BASE}?apiKey=${API_KEY}&url=${encodeURIComponent(url)}`;
        console.log('Pinterest API URL:', apiUrl);
        
        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('Pinterest Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Failed to fetch Pinterest data');
        }

        return res.data.result || {};
    } catch (error) {
        console.error('Pinterest API error:', error);
        throw new Error(`Failed to fetch Pinterest data: ${error.message}`);
    }
}

async function downloadFile(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': '*/*',
                'Referer': 'https://www.pinterest.com/'
            },
            timeout: 60000
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

function getFileExtension(url) {
    if (url.includes('.mp4')) return 'mp4';
    if (url.includes('.jpg') || url.includes('.jpeg')) return 'jpg';
    if (url.includes('.png')) return 'png';
    if (url.includes('.gif')) return 'gif';
    if (url.includes('.webp')) return 'webp';
    return 'file';
}

function formatFileSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function getFileType(url) {
    if (url.includes('.mp4') || url.includes('video')) return 'video';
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
            
            if (!result || (!result.downloadUrl && !result.thumbnail)) {
                return reply(`❌ No media found for this URL.\n\nPlease check the URL and try again.`);
            }

            // Get the best quality download
            const downloadUrl = result.downloadUrl || result.thumbnail;
            const thumbnail = result.thumbnail || '';
            const quality = result.quality || 'HD';
            
            if (!downloadUrl) {
                return reply(`❌ Download URL not available.`);
            }

            // Check file type
            const fileType = getFileType(downloadUrl);
            const extension = getFileExtension(downloadUrl);
            
            // Download the file
            await conn.sendMessage(from, {
                text: `📥 Downloading ${fileType}...\n📦 Quality: ${quality}`,
                edit: loading.key
            }).catch(() => {});

            const fileBuffer = await downloadFile(downloadUrl);
            const fileName = `pinterest_${Date.now()}.${extension}`;
            const sizeText = formatFileSize(fileBuffer.length);

            // Send based on file type
            if (fileType === 'video') {
                await conn.sendMessage(from, {
                    video: fileBuffer,
                    caption: `📌 Pinterest Video Downloaded!

🎬 Quality: ${quality}
📦 Size: ${sizeText}
🔗 Source: Pinterest

💡 Downloaded successfully!
⚡ Powered by ZETA MD`,
                    mimetype: 'video/mp4',
                    fileName: fileName
                }, { quoted: mek });
            } else {
                // Send as image
                await conn.sendMessage(from, {
                    image: fileBuffer,
                    caption: `📌 Pinterest Image Downloaded!

🖼️ Quality: ${quality}
📦 Size: ${sizeText}
🔗 Source: Pinterest

💡 Downloaded successfully!
⚡ Powered by ZETA MD`
                }, { quoted: mek });
            }

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('Pinterest download error:', error);
            await reply(`❌ Download failed

\`${error.message}\`

💡 Tips:
1. Check if the URL is correct
2. Make sure the pin is public
3. Try a different URL

Example:
${prefix}pin https://pin.it/2cUfugNUM`);
        }

    } catch (error) {
        console.error('❌ PIN ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
