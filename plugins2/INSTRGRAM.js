// plugins/ig_reels.js

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio');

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
        /https?:\/\/(?:www\.)?instagram\.com\/tv\/[\w-]+/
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

// SaveClip.app එකෙන් download කරන function එක
async function downloadFromSaveClip(url) {
    return new Promise(async (resolve, reject) => {
        try {
            console.log('🔍 SaveClip.app method එක try කරමින්...');
            
            // SaveClip.app API endpoint එක
            const apiUrl = 'https://saveclip.app/api/download';
            
            // Form data එක හදන්න
            const formData = new URLSearchParams();
            formData.append('url', url);
            formData.append('action', 'download');
            
            const response = await axios.post(apiUrl, formData, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json, text/plain, */*',
                    'X-Requested-With': 'XMLHttpRequest',
                    'Referer': 'https://saveclip.app/en8/instagram-reels-video-download',
                    'Origin': 'https://saveclip.app'
                },
                timeout: 30000
            });
            
            console.log('📦 API Response:', JSON.stringify(response.data).substring(0, 200));
            
            // Response එකෙන් download URL එක හොයන්න
            let downloadUrl = null;
            let thumbnail = '';
            let title = '';
            
            // Different response formats handle කරන්න
            if (response.data) {
                // Direct URLs
                downloadUrl = response.data.download_url || 
                             response.data.downloadUrl ||
                             response.data.video_url ||
                             response.data.videoUrl ||
                             response.data.url;
                
                thumbnail = response.data.thumbnail || response.data.thumb || '';
                title = response.data.title || response.data.caption || '';
                
                // Medias array එකෙන්
                if (!downloadUrl && response.data.medias && response.data.medias.length > 0) {
                    downloadUrl = response.data.medias[0].url || response.data.medias[0].downloadUrl;
                }
                
                // Data object එකෙන්
                if (!downloadUrl && response.data.data) {
                    const data = response.data.data;
                    downloadUrl = data.download_url || data.video_url || data.url;
                    thumbnail = data.thumbnail || thumbnail;
                    title = data.title || title;
                }
                
                // HTML response එකක් නම්
                if (!downloadUrl && typeof response.data === 'string' && response.data.includes('<')) {
                    const $ = cheerio.load(response.data);
                    
                    // Video sources
                    $('video source').each((i, elem) => {
                        const src = $(elem).attr('src');
                        if (src && (src.includes('.mp4') || src.includes('.webm'))) {
                            downloadUrl = src;
                        }
                    });
                    
                    // Download links
                    if (!downloadUrl) {
                        $('a[href*=".mp4"], a[href*=".webm"], a[href*="download"]').each((i, elem) => {
                            const href = $(elem).attr('href');
                            if (href && !downloadUrl) {
                                downloadUrl = href.startsWith('http') ? href : 'https://saveclip.app' + href;
                            }
                        });
                    }
                    
                    // Hidden inputs
                    if (!downloadUrl) {
                        $('input[type="hidden"]').each((i, elem) => {
                            const value = $(elem).attr('value');
                            if (value && (value.includes('mp4') || value.includes('video') || value.includes('cdn'))) {
                                downloadUrl = value;
                            }
                        });
                    }
                }
            }
            
            if (downloadUrl) {
                console.log('✅ Download URL එක හමු විය');
                resolve({
                    success: true,
                    downloadUrl: downloadUrl,
                    thumbnail: thumbnail,
                    title: title,
                    method: 'SaveClip.app'
                });
            } else {
                // Alternative: Try scraping the page directly
                console.log('🔄 Alternative scraping method එක try කරමින්...');
                
                const pageResponse = await axios.get('https://saveclip.app/en8/instagram-reels-video-download', {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Accept': 'text/html'
                    },
                    timeout: 30000
                });
                
                const $ = cheerio.load(pageResponse.data);
                
                // Form action එක හොයන්න
                const formAction = $('#downloadForm').attr('action') || 
                                  $('form').first().attr('action');
                
                if (formAction) {
                    const fullActionUrl = formAction.startsWith('http') ? formAction : 'https://saveclip.app' + formAction;
                    
                    // Form data එක submit කරන්න
                    const submitResponse = await axios.post(fullActionUrl, formData, {
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'X-Requested-With': 'XMLHttpRequest',
                            'Referer': 'https://saveclip.app/en8/instagram-reels-video-download'
                        },
                        timeout: 30000
                    });
                    
                    // Response එකෙන් URL එක හොයන්න
                    const responseData = submitResponse.data;
                    
                    if (typeof responseData === 'string') {
                        const videoMatch = responseData.match(/https?:\/\/[^"'\s]+\.mp4[^"'\s]*/);
                        if (videoMatch) {
                            downloadUrl = videoMatch[0];
                        }
                    } else if (responseData && typeof responseData === 'object') {
                        downloadUrl = responseData.download_url || responseData.url || responseData.video_url;
                    }
                }
                
                if (downloadUrl) {
                    console.log('✅ Download URL එක හමු විය (Scraping method)');
                    resolve({
                        success: true,
                        downloadUrl: downloadUrl,
                        thumbnail: thumbnail,
                        title: title,
                        method: 'SaveClip.app (Scraping)'
                    });
                } else {
                    reject(new Error('SaveClip.app එකෙන් download URL එක හමු නොවීය'));
                }
            }
            
        } catch (error) {
            console.error('❌ SaveClip.app error:', error.message);
            reject(error);
        }
    });
}

// Alternative method: Instagram embed page එකෙන්
async function downloadFromInstagramEmbed(url) {
    return new Promise(async (resolve, reject) => {
        try {
            console.log('🔍 Instagram Embed method එක try කරමින්...');
            
            const shortcode = extractShortcode(url);
            if (!shortcode) {
                reject(new Error('Shortcode extract කළ නොහැක'));
                return;
            }
            
            // Embed page එක load කරන්න
            const embedUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`;
            const response = await axios.get(embedUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.9',
                    'Cache-Control': 'no-cache'
                },
                timeout: 30000
            });
            
            // Video URL එක හොයන්න
            let videoUrl = null;
            let thumbnail = '';
            
            // Try different patterns
            const patterns = [
                /"video_url":"(https?:\/\/[^"]+)"/,
                /video_url":"(https?:\/\/[^"]+)"/,
                /"videoUrl":"(https?:\/\/[^"]+)"/,
                /<video[^>]+src="([^"]+)"/,
                /"playable_url":"(https?:\/\/[^"]+)"/,
                /content="(https?:\/\/[^"]+\.mp4[^"]*)"/
            ];
            
            for (const pattern of patterns) {
                const match = response.data.match(pattern);
                if (match) {
                    videoUrl = match[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
                    break;
                }
            }
            
            // Thumbnail එක හොයන්න
            const thumbMatch = response.data.match(/"thumbnail_url":"(https?:\/\/[^"]+)"/);
            if (thumbMatch) {
                thumbnail = thumbMatch[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
            }
            
            if (videoUrl) {
                console.log('✅ Embed method එකෙන් URL එක හමු විය');
                resolve({
                    success: true,
                    downloadUrl: videoUrl,
                    thumbnail: thumbnail,
                    title: '',
                    method: 'Instagram Embed'
                });
            } else {
                reject(new Error('Embed page එකෙන් video URL එක හමු නොවීය'));
            }
            
        } catch (error) {
            console.error('❌ Embed method error:', error.message);
            reject(error);
        }
    });
}

// Main download function එක
async function downloadInstagramReel(url, progressCallback = null) {
    return new Promise(async (resolve, reject) => {
        try {
            let downloadUrl = null;
            let thumbnail = '';
            let title = '';
            let methodUsed = '';
            
            // Methods array එක - SaveClip first
            const methods = [
                { name: 'SaveClip.app', func: downloadFromSaveClip },
                { name: 'Instagram Embed', func: downloadFromInstagramEmbed }
            ];
            
            // Methods try කරන්න
            for (const method of methods) {
                try {
                    const result = await method.func(url);
                    
                    if (result.success && result.downloadUrl) {
                        downloadUrl = result.downloadUrl;
                        thumbnail = result.thumbnail || '';
                        title = result.title || '';
                        methodUsed = result.method || method.name;
                        console.log(`✅ ${method.name} method එක සාර්ථකයි`);
                        break;
                    }
                } catch (error) {
                    console.log(`❌ ${method.name} method එක fail විය: ${error.message}`);
                    continue;
                }
            }
            
            if (!downloadUrl) {
                reject(new Error('කිසිම method එකකින් download URL එක හමු නොවීය'));
                return;
            }
            
            // Shortcode එක extract කරන්න
            const shortcode = extractShortcode(url);
            
            // File name එක හදන්න
            const timestamp = Date.now();
            const filename = `reel_${shortcode}_${timestamp}.mp4`;
            const filepath = path.join(downloadDir, filename);
            
            console.log(`📥 Download කරමින්: ${downloadUrl.substring(0, 100)}...`);
            
            // Video එක download කරන්න
            const writer = fs.createWriteStream(filepath);
            
            const downloadResponse = await axios({
                method: 'get',
                url: downloadUrl,
                responseType: 'stream',
                timeout: 120000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': '*/*',
                    'Accept-Language': 'en-US,en;q=0.9',
                    'Referer': 'https://www.instagram.com/'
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
                
                if (fileSize === 0) {
                    fs.unlink(filepath, () => {});
                    reject(new Error('Download වුනු file එක හිස්'));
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
                    thumbnail: thumbnail,
                    title: title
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

// Progress bar එක හදන්න
function createProgressBar(progress, total = 100, length = 20) {
    const filled = Math.round((progress / total) * length);
    const empty = length - filled;
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    const percentage = ((progress / total) * 100).toFixed(1);
    return `[${bar}] ${percentage}%`;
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
        const initialMsg = await reply(`📥 *Instagram Download කරමින්...*\n\n` +
                                      `🔗 *URL:* ${reelUrl}\n` +
                                      `⏳ *කරුණාකර රැඳී සිටින්න...*\n` +
                                      `💡 *තත්පර කීපයක් ගත විය හැක*`);

        // Download කරන්න
        const result = await downloadInstagramReel(reelUrl);

        // Success message එක
        await conn.sendMessage(from, {
            text: `✅ *Download Complete!*\n\n` +
                  `📝 *File:* ${result.filename}\n` +
                  `📦 *Size:* ${result.fileSizeFormatted}\n` +
                  `🔧 *Method:* ${result.methodUsed}\n\n` +
                  `📤 *Video එක යවමින්...*`,
            edit: initialMsg.key
        });

        // Thumbnail එකක් තියෙනවා නම් ඒකත් යවන්න (optional)
        if (result.thumbnail) {
            try {
                await conn.sendMessage(from, {
                    image: { url: result.thumbnail },
                    caption: `📸 *Thumbnail*\n\n⚡ *Powered by ZETA MD*`
                });
            } catch (err) {
                console.log('Thumbnail send error:', err.message);
            }
        }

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
        }, 120000);

    } catch (error) {
        console.error('Instagram Download Error:', error);
        
        let errorMessage = `❌ *Download Failed!*\n\n`;
        
        if (error.message.includes('කිසිම method')) {
            errorMessage += `🔍 *හේතු:*\n` +
                           `• Video එක Private හෝ Deleted වෙලා තියෙන්න පුළුවන්\n` +
                           `• Account එක Private නම් download කළ නොහැක\n` +
                           `• Link එක වැරදි වෙන්න පුළුවන්\n\n` +
                           `💡 *උපදෙස්:*\n` +
                           `• Link එක නැවත check කරන්න\n` +
                           `• Video එක Public ද කියා බලන්න\n` +
                           `• වෙනත් Video එකක් try කරන්න`;
        } else {
            errorMessage += `⚠️ *Error:* ${error.message}\n\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        }
        
        await reply(errorMessage + `\n\n⚡ *Powered by ZETA MD*`);
    }
});
