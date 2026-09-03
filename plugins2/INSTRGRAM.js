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
        /https?:\/\/(?:www\.)?instagram\.com\/share\/[\w-]+/,
        /https?:\/\/(?:www\.)?instagram\.com\/tv\/[\w-]+/,
        /https?:\/\/(?:www\.)?instagram\.com\/stories\/[\w.-]+\/\d+/
    ];
    return patterns.some(pattern => pattern.test(url));
}

// Shortcode extract කරන function එක
function extractShortcode(url) {
    const patterns = [
        /instagram\.com\/reels?\/([\w-]+)/,
        /instagram\.com\/reel\/([\w-]+)/,
        /instagram\.com\/p\/([\w-]+)/,
        /instagram\.com\/tv\/([\w-]+)/,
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

// Progress bar එක හදන්න
function createProgressBar(progress, total = 100, length = 20) {
    const filled = Math.round((progress / total) * length);
    const empty = length - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    const percentage = ((progress / total) * 100).toFixed(1);
    return `[${bar}] ${percentage}%`;
}

// Method 1: Try SnapInsta API
async function trySnapInsta(url) {
    try {
        const response = await axios.post('https://snapinsta.app/api/ajaxSearch', 
            new URLSearchParams({
                'url': url,
                'action': 'post',
                'lang': 'en'
            }),
            {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                timeout: 30000
            }
        );

        if (response.data && response.data.data) {
            // HTML එකෙන් download links හොයන්න
            const html = response.data.data;
            const downloadLinks = [];
            
            // Video links හොයන්න
            const videoRegex = /href="(https?:\/\/[^"]*?(?:\.mp4|\.webm)[^"]*?)"/g;
            let match;
            while ((match = videoRegex.exec(html)) !== null) {
                downloadLinks.push(match[1]);
            }
            
            // Alternative: data attributes
            const dataRegex = /data-url="(https?:\/\/[^"]*?)"/g;
            while ((match = dataRegex.exec(html)) !== null) {
                if (match[1].includes('mp4') || match[1].includes('video') || match[1].includes('cdn')) {
                    downloadLinks.push(match[1]);
                }
            }
            
            if (downloadLinks.length > 0) {
                return {
                    success: true,
                    downloadUrl: downloadLinks[0],
                    thumbnail: response.data.thumbnail || ''
                };
            }
        }
        return { success: false };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Method 2: Try InstaDownloader
async function tryInstaDownloader(url) {
    try {
        const response = await axios.post('https://instadownloader.co/api/download',
            {
                url: url
            },
            {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                timeout: 30000
            }
        );

        if (response.data && response.data.download_url) {
            return {
                success: true,
                downloadUrl: response.data.download_url,
                thumbnail: response.data.thumbnail || ''
            };
        }
        return { success: false };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Method 3: Try SaveInsta
async function trySaveInsta(url) {
    try {
        const response = await axios.post('https://saveinsta.app/api/ajaxSearch',
            new URLSearchParams({
                'url': url,
                'action': 'post'
            }),
            {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                timeout: 30000
            }
        );

        if (response.data && response.data.data) {
            const html = response.data.data;
            const downloadLinks = [];
            
            const videoRegex = /href="(https?:\/\/[^"]*?(?:\.mp4|\.webm)[^"]*?)"/g;
            let match;
            while ((match = videoRegex.exec(html)) !== null) {
                downloadLinks.push(match[1]);
            }
            
            if (downloadLinks.length > 0) {
                return {
                    success: true,
                    downloadUrl: downloadLinks[0],
                    thumbnail: ''
                };
            }
        }
        return { success: false };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Method 4: Direct Instagram API (Public posts only)
async function tryDirectInstagram(url) {
    try {
        const shortcode = extractShortcode(url);
        if (!shortcode) return { success: false };
        
        // Instagram embed page එකෙන් data ගන්න
        const embedUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`;
        const response = await axios.get(embedUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            },
            timeout: 30000
        });

        // Video URL එක හොයන්න
        const videoMatch = response.data.match(/video_url":"(https?:\/\/[^"]+)"/);
        if (videoMatch) {
            return {
                success: true,
                downloadUrl: videoMatch[1].replace(/\\u0026/g, '&'),
                thumbnail: ''
            };
        }
        
        // Alternative pattern
        const videoMatch2 = response.data.match(/"video_url":"(https?:\/\/[^"]+)"/);
        if (videoMatch2) {
            return {
                success: true,
                downloadUrl: videoMatch2[1].replace(/\\u0026/g, '&'),
                thumbnail: ''
            };
        }
        
        return { success: false };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// Main download function එක
async function downloadInstagramReel(url, progressCallback = null) {
    return new Promise(async (resolve, reject) => {
        try {
            let downloadUrl = null;
            let thumbnail = '';
            let methodUsed = '';
            
            // Methods array එක
            const methods = [
                { name: 'SnapInsta', func: trySnapInsta },
                { name: 'InstaDownloader', func: tryInstaDownloader },
                { name: 'SaveInsta', func: trySaveInsta },
                { name: 'Direct Instagram', func: tryDirectInstagram }
            ];
            
            // Methods try කරන්න
            for (const method of methods) {
                try {
                    console.log(`Trying method: ${method.name}`);
                    const result = await method.func(url);
                    
                    if (result.success && result.downloadUrl) {
                        downloadUrl = result.downloadUrl;
                        thumbnail = result.thumbnail || '';
                        methodUsed = method.name;
                        console.log(`✓ Success with ${method.name}`);
                        break;
                    }
                } catch (error) {
                    console.log(`✗ ${method.name} failed: ${error.message}`);
                    continue;
                }
            }
            
            if (!downloadUrl) {
                reject(new Error('Could not get download URL from any service'));
                return;
            }
            
            // Shortcode එක extract කරන්න
            const shortcode = extractShortcode(url);
            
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
                timeout: 120000, // 2 minutes
                maxContentLength: 100 * 1024 * 1024, // 100MB max
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': '*/*'
                }
            });

            const totalSize = parseInt(downloadResponse.headers['content-length'] || '0');
            let downloadedSize = 0;
            let lastProgress = 0;

            downloadResponse.data.on('data', (chunk) => {
                downloadedSize += chunk.length;
                
                if (progressCallback && totalSize > 0) {
                    const progress = (downloadedSize / totalSize) * 100;
                    
                    if (progress - lastProgress >= 10 || progress === 100) {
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
                
                // File size එක 0 නම් error එකක්
                if (fileSize === 0) {
                    fs.unlink(filepath, () => {});
                    reject(new Error('Downloaded file is empty'));
                    return;
                }
                
                resolve({
                    success: true,
                    filename: filename,
                    filepath: filepath,
                    fileSize: fileSize,
                    fileSizeFormatted: formatFileSize(fileSize),
                    shortcode: shortcode,
                    url: url,
                    methodUsed: methodUsed,
                    thumbnail: thumbnail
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
                        `• Instagram Posts\n` +
                        `• Instagram TV\n\n` +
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
        await reply(`📥 *Instagram Download කරමින්...*\n\n` +
                   `🔗 *URL:* ${reelUrl}\n` +
                   `⏳ *කරුණාකර රැඳී සිටින්න...*\n` +
                   `💡 *මෙය තත්පර කීපයක් ගත විය හැක*`);

        // Download කරන්න
        const result = await downloadInstagramReel(reelUrl, async (progressData) => {
            // Progress update කරන්න (අවශ්‍ය නම්)
            try {
                await conn.sendMessage(from, {
                    text: `📥 *Downloading...*\n\n${progressData.bar}\n\n` +
                          `📦 *Downloaded:* ${formatFileSize(progressData.downloaded)} / ${formatFileSize(progressData.total)}\n` +
                          `📊 *Progress:* ${progressData.progress.toFixed(1)}%`
                });
            } catch (err) {
                // Progress update fail වුනොත් ignore කරන්න
                console.log('Progress update failed:', err.message);
            }
        });

        // Success message එක
        await reply(`✅ *Download Complete!*\n\n` +
                   `📝 *File:* ${result.filename}\n` +
                   `📦 *Size:* ${result.fileSizeFormatted}\n` +
                   `🔧 *Method:* ${result.methodUsed}\n\n` +
                   `📤 *Video එක යවමින්...*`);

        // Video එක send කරන්න
        await conn.sendMessage(from, {
            video: { url: result.filepath },
            caption: `📸 *Instagram Download*\n\n` +
                    `✨ *Downloaded by ZETA MD*\n` +
                    `📦 *Size:* ${result.fileSizeFormatted}\n` +
                    `🔧 *Method:* ${result.methodUsed}\n` +
                    `🔗 *URL:* ${reelUrl}\n\n` +
                    `⚡ *Powered by ZETA MD*`,
            mimetype: 'video/mp4',
            fileName: result.filename
        });

        // Temp file එක delete කරන්න
        setTimeout(() => {
            fs.unlink(result.filepath, (err) => {
                if (err) console.error('File delete error:', err);
                else console.log('Temp file deleted:', result.filename);
            });
        }, 120000); // 2 minutes delay

    } catch (error) {
        console.error('Instagram Download Error:', error);
        
        let errorMessage = `❌ *Download Failed!*\n\n`;
        
        if (error.message.includes('Could not get download URL')) {
            errorMessage += `🔍 *හේතු:*\n` +
                           `• Video එක Private හෝ Deleted වෙලා තියෙන්න පුළුවන්\n` +
                           `• Account එක Private නම් download කළ නොහැක\n` +
                           `• Link එක වැරදි වෙන්න පුළුවන්\n\n` +
                           `💡 *උපදෙස්:*\n` +
                           `• Link එක නැවත check කරන්න\n` +
                           `• Video එක Public ද කියා බලන්න\n` +
                           `• වෙනත් Video එකක් try කරන්න`;
        } else if (error.message.includes('Downloaded file is empty')) {
            errorMessage += `📁 Download වුනු file එක හිස් විය.\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        } else if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
            errorMessage += `🌐 Network Error එකක් සිදු විය.\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        } else if (error.response && error.response.status === 404) {
            errorMessage += `🔍 Video එක හමු නොවීය.\n` +
                           `Link එක check කරන්න.`;
        } else {
            errorMessage += `⚠️ *Error:* ${error.message}\n\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        }
        
        await reply(errorMessage + `\n\n⚡ *Powered by ZETA MD*`);
    }
});
