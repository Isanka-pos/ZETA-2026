// plugins/ig_reels.js

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// Download folder එක create කරන්න
const downloadDir = path.join(__dirname, '..', 'downloads', 'instagram_reels');
if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
}

// Instagram URL validate කරන function එක
function isValidInstagramUrl(url) {
    const patterns = [
        /https?:\/\/(?:www\.)?instagram\.com\/reels?\/[\w-]+/,
        /https?:\/\/(?:www\.)?instagram\.com\/reel\/[\w-]+/,
        /https?:\/\/(?:www\.)?instagram\.com\/p\/[\w-]+/,
        /https?:\/\/instagr\.am\/reel\/[\w-]+/,
        /https?:\/\/(?:www\.)?instagram\.com\/share\/[\w-]+/
    ];
    return patterns.some(pattern => pattern.test(url));
}

// Shortcode extract කරන function එක
function extractShortcode(url) {
    const patterns = [
        /instagram\.com\/reels?\/([\w-]+)/,
        /instagram\.com\/reel\/([\w-]+)/,
        /instagram\.com\/p\/([\w-]+)/,
        /instagr\.am\/reel\/([\w-]+)/,
        /instagram\.com\/share\/([\w-]+)/
    ];
    
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

// Format file size එක
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Download progress bar එක හදන function එක
function createProgressBar(progress, total = 100, length = 20) {
    const filled = Math.round((progress / total) * length);
    const empty = length - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    const percentage = ((progress / total) * 100).toFixed(1);
    return `[${bar}] ${percentage}%`;
}

// Video download කරන main function එක
async function downloadInstagramReel(url, progressCallback = null) {
    return new Promise(async (resolve, reject) => {
        try {
            // Shortcode එක extract කරන්න
            const shortcode = extractShortcode(url);
            if (!shortcode) {
                reject(new Error('Invalid Instagram URL - Shortcode not found'));
                return;
            }

            // InstaSaver API එකට request එකක් යවන්න
            const apiUrl = 'https://instasaver.io/api/download';
            const response = await axios.post(apiUrl, {
                url: url,
                type: 'reel'
            }, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            let downloadUrl = null;
            let videoTitle = '';

            // Response එකෙන් download URL එක හොයන්න
            if (response.data && response.data.success) {
                // විවිධ response formats handle කරන්න
                if (response.data.download_url) {
                    downloadUrl = response.data.download_url;
                } else if (response.data.url) {
                    downloadUrl = response.data.url;
                } else if (response.data.video_url) {
                    downloadUrl = response.data.video_url;
                } else if (response.data.medias && response.data.medias.length > 0) {
                    downloadUrl = response.data.medias[0].url;
                }
                
                videoTitle = response.data.title || response.data.caption || '';
            }

            // API එකෙන් URL එක නොලැබුනොත් වෙනත් methods try කරන්න
            if (!downloadUrl) {
                // Alternative API endpoints
                const altEndpoints = [
                    'https://instasaver.io/api/v1/download',
                    'https://instasaver.io/en/reels/download',
                    'https://api.instasaver.io/download'
                ];

                for (const endpoint of altEndpoints) {
                    try {
                        const altResponse = await axios.post(endpoint, {
                            url: url
                        }, {
                            headers: {
                                'User-Agent': 'Mozilla/5.0',
                                'Content-Type': 'application/json'
                            },
                            timeout: 20000
                        });

                        if (altResponse.data && (altResponse.data.download_url || altResponse.data.url || altResponse.data.video_url)) {
                            downloadUrl = altResponse.data.download_url || altResponse.data.url || altResponse.data.video_url;
                            videoTitle = altResponse.data.title || '';
                            break;
                        }
                    } catch (err) {
                        continue;
                    }
                }
            }

            if (!downloadUrl) {
                reject(new Error('Download URL not found. Please check the Instagram URL and try again.'));
                return;
            }

            // File name එක හදන්න
            const timestamp = Date.now();
            const filename = `reel_${shortcode}_${timestamp}.mp4`;
            const filepath = path.join(downloadDir, filename);

            // Video එක download කරන්න
            const writer = fs.createWriteStream(filepath);
            const downloadResponse = await axios({
                method: 'get',
                url: downloadUrl,
                responseType: 'stream',
                timeout: 60000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                }
            });

            const totalSize = parseInt(downloadResponse.headers['content-length'] || '0');
            let downloadedSize = 0;
            let lastProgress = 0;

            downloadResponse.data.on('data', (chunk) => {
                downloadedSize += chunk.length;
                
                if (progressCallback && totalSize > 0) {
                    const progress = (downloadedSize / totalSize) * 100;
                    
                    // Progress update එක 5% කට වරක් විතරක් යවන්න
                    if (progress - lastProgress >= 5 || progress === 100) {
                        lastProgress = progress;
                        progressCallback({
                            progress: progress,
                            downloaded: downloadedSize,
                            total: totalSize,
                            bar: createProgressBar(downloadedSize, totalSize)
                        });
                    }
                }
            });

            downloadResponse.data.pipe(writer);

            writer.on('finish', () => {
                writer.close();
                
                const fileStats = fs.statSync(filepath);
                const fileSize = fileStats.size;
                
                resolve({
                    success: true,
                    filename: filename,
                    filepath: filepath,
                    fileSize: fileSize,
                    fileSizeFormatted: formatFileSize(fileSize),
                    shortcode: shortcode,
                    title: videoTitle,
                    url: url
                });
            });

            writer.on('error', (err) => {
                fs.unlink(filepath, () => {});
                reject(err);
            });

        } catch (error) {
            reject(error);
        }
    });
}

// INSTAGRAM REELS DOWNLOAD COMMAND - .ig2
cmd({
    pattern: 'ig2',
    desc: 'Download Instagram Reels/Videos',
    category: 'download',
    react: '📸',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        // URL එක check කරන්න
        if (!q) {
            return reply(`📸 *INSTAGRAM REELS DOWNLOADER*\n\n` +
                        `❌ *කරුණාකර Instagram Reel Link එක ලබාදෙන්න.*\n\n` +
                        `📝 *භාවිතය:* \n.ig2 <Instagram Reel URL>\n\n` +
                        `📌 *උදාහරණ:* \n.ig2 https://www.instagram.com/reel/ABC123/\n\n` +
                        `🔗 *Support කරන Links:*\n` +
                        `• Instagram Reels\n` +
                        `• Instagram Videos\n` +
                        `• Instagram Posts\n\n` +
                        `⚡ *Powered by ZETA MD*`);
        }

        // URL එක validate කරන්න
        const reelUrl = q.trim();
        if (!isValidInstagramUrl(reelUrl)) {
            return reply(`❌ *වලංගු Instagram Link එකක් නොවේ!*\n\n` +
                        `කරුණාකර නිවැරදි Instagram Reel URL එකක් ලබාදෙන්න.\n\n` +
                        `📝 *උදාහරණ:* \n.ig2 https://www.instagram.com/reel/ABC123/`);
        }

        // Initial message එක
        const initialMsg = await reply(`📥 *Instagram Reel Download කරමින්...*\n\n` +
                                      `🔗 *URL:* ${reelUrl}\n` +
                                      `⏳ *කරුණාකර රැඳී සිටින්න...*`);

        // Download progress update කරන්න
        let lastUpdateTime = Date.now();
        let progressMessageId = initialMsg.key.id;

        const result = await downloadInstagramReel(reelUrl, async (progressData) => {
            // Progress update එක 3 seconds කට වරක් විතරක් send කරන්න
            const now = Date.now();
            if (now - lastUpdateTime >= 3000 || progressData.progress === 100) {
                lastUpdateTime = now;
                
                try {
                    await conn.sendMessage(from, {
                        text: `📥 *Downloading...*\n\n${progressData.bar}\n\n` +
                              `📦 *Downloaded:* ${formatFileSize(progressData.downloaded)} / ${formatFileSize(progressData.total)}\n` +
                              `📊 *Progress:* ${progressData.progress.toFixed(1)}%`,
                        edit: progressMessageId
                    });
                } catch (err) {
                    // Edit fail වුනොත් අලුත් message එකක් send කරන්න
                    const newMsg = await conn.sendMessage(from, {
                        text: `📥 *Downloading...*\n\n${progressData.bar}\n\n` +
                              `📦 *Downloaded:* ${formatFileSize(progressData.downloaded)} / ${formatFileSize(progressData.total)}\n` +
                              `📊 *Progress:* ${progressData.progress.toFixed(1)}%`
                    });
                    progressMessageId = newMsg.key.id;
                }
            }
        });

        // Success message එක
        const successText = `✅ *Download Complete!*\n\n` +
                           `📝 *File:* ${result.filename}\n` +
                           `📦 *Size:* ${result.fileSizeFormatted}\n` +
                           `🔗 *Source:* Instagram\n\n` +
                           `📤 *Video එක යවමින්...*`;

        await conn.sendMessage(from, {
            text: successText,
            edit: progressMessageId
        });

        // Video එක send කරන්න
        await conn.sendMessage(from, {
            video: { url: result.filepath },
            caption: `📸 *Instagram Reel*\n\n` +
                    `✨ *Downloaded by ZETA MD*\n` +
                    `📦 *Size:* ${result.fileSizeFormatted}\n` +
                    `🔗 *URL:* ${reelUrl}\n\n` +
                    `⚡ *Powered by ZETA MD*`,
            mimetype: 'video/mp4',
            fileName: result.filename
        });

        // Temp file එක delete කරන්න (optional - comment කරන්න පුළුවන් file save කරගන්න)
        setTimeout(() => {
            fs.unlink(result.filepath, (err) => {
                if (err) console.error('File delete error:', err);
            });
        }, 60000); // 1 minute delay

    } catch (error) {
        console.error('Instagram Download Error:', error);
        
        let errorMessage = `❌ *Download Failed!*\n\n`;
        
        if (error.message.includes('Invalid Instagram URL')) {
            errorMessage += `🔗 වලංගු Instagram Link එකක් නොවේ.`;
        } else if (error.message.includes('Download URL not found')) {
            errorMessage += `🔍 Video එක හමු නොවීය.\n` +
                           `• Link එක නිවැරදිද කියා check කරන්න\n` +
                           `• Video එක Private නම් download කළ නොහැක\n` +
                           `• Account එක Public ද කියා බලන්න`;
        } else if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
            errorMessage += `🌐 Network Error එකක් සිදු විය.\nකරුණාකර නැවත උත්සාහ කරන්න.`;
        } else {
            errorMessage += `⚠️ *Error:* ${error.message}\n\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        }
        
        await reply(errorMessage + `\n\n⚡ *Powered by ZETA MD*`);
    }
});
