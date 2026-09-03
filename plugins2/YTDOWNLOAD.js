// plugins/ytmp3.js

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// Download folder එක create කරන්න
const downloadDir = path.join(__dirname, '..', 'downloads', 'mp3');
if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir, { recursive: true });
}

// YouTube URL validate කරන function එක
function isValidYouTubeUrl(url) {
    const patterns = [
        /https?:\/\/(?:www\.)?youtube\.com\/watch\?v=[\w-]+/,
        /https?:\/\/youtu\.be\/[\w-]+/,
        /https?:\/\/(?:www\.)?youtube\.com\/shorts\/[\w-]+/,
        /https?:\/\/(?:www\.)?youtube\.com\/embed\/[\w-]+/,
        /https?:\/\/music\.youtube\.com\/watch\?v=[\w-]+/,
        /https?:\/\/(?:www\.)?youtube\.com\/live\/[\w-]+/,
        /https?:\/\/(?:www\.)?youtube\.com\/watch\?.*v=[\w-]+/
    ];
    return patterns.some(pattern => pattern.test(url));
}

// Video ID extract කරන function එක
function extractVideoId(url) {
    const patterns = [
        /youtube\.com\/watch\?v=([\w-]+)/,
        /youtu\.be\/([\w-]+)/,
        /youtube\.com\/shorts\/([\w-]+)/,
        /youtube\.com\/embed\/([\w-]+)/,
        /youtube\.com\/live\/([\w-]+)/,
        /music\.youtube\.com\/watch\?v=([\w-]+)/,
        /youtube\.com\/watch\?.*v=([\w-]+)/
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

// Video info ගන්න function එක
async function getVideoInfo(url) {
    try {
        const videoId = extractVideoId(url);
        
        // oEmbed API එකෙන් info ගන්න
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
        const response = await axios.get(oembedUrl, {
            timeout: 15000
        });
        
        if (response.data) {
            return {
                title: response.data.title || `YouTube Video ${videoId}`,
                author: response.data.author_name || 'Unknown',
                thumbnail: response.data.thumbnail_url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                videoId: videoId
            };
        }
    } catch (error) {
        // Fallback info
        const videoId = extractVideoId(url);
        return {
            title: `YouTube Video ${videoId}`,
            author: 'Unknown',
            thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
            videoId: videoId
        };
    }
}

// Method 1: Try y2mate API
async function tryY2mate(url) {
    try {
        console.log('🔍 Trying y2mate API...');
        
        const videoId = extractVideoId(url);
        
        // Analyze request
        const analyzeResponse = await axios.post('https://www.y2mate.com/mates/analyze/ajax', 
            new URLSearchParams({
                'url': `https://www.youtube.com/watch?v=${videoId}`,
                'q_auto': '0',
                'ajax': '1'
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
        
        if (analyzeResponse.data && analyzeResponse.data.result && analyzeResponse.data.result !== 'error') {
            // Extract video ID from result
            const vidMatch = analyzeResponse.data.result.match(/k__id = "([^"]+)"/);
            if (vidMatch) {
                const vid = vidMatch.group(1);
                
                // Convert request
                const convertResponse = await axios.post('https://www.y2mate.com/mates/convert',
                    new URLSearchParams({
                        'type': 'youtube',
                        '_id': vid,
                        'v_id': videoId,
                        'ajax': '1',
                        'token': '',
                        'ftype': 'mp3',
                        'fquality': '128'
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
                
                if (convertResponse.data && convertResponse.data.result) {
                    // Extract download URL
                    const urlMatch = convertResponse.data.result.match(/href="([^"]+)"/);
                    if (urlMatch) {
                        return {
                            success: true,
                            downloadUrl: urlMatch.group(1),
                            method: 'y2mate'
                        };
                    }
                }
            }
        }
        
        return { success: false };
    } catch (error) {
        console.log('y2mate failed:', error.message);
        return { success: false, error: error.message };
    }
}

// Method 2: Try ytmp3.cc API
async function tryYtmp3(url) {
    try {
        console.log('🔍 Trying ytmp3.cc API...');
        
        const videoId = extractVideoId(url);
        
        const response = await axios.post('https://ytmp3.cc/api/convert',
            {
                url: url,
                format: 'mp3',
                quality: '320'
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
                method: 'ytmp3'
            };
        }
        
        return { success: false };
    } catch (error) {
        console.log('ytmp3 failed:', error.message);
        return { success: false, error: error.message };
    }
}

// Method 3: Try 320ytmp3 API
async function try320ytmp3(url) {
    try {
        console.log('🔍 Trying 320ytmp3 API...');
        
        const response = await axios.post('https://320ytmp3.com/api/convert',
            new URLSearchParams({
                'url': url,
                'format': 'mp3'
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
        
        if (response.data) {
            let downloadUrl = null;
            
            if (response.data.download_url) {
                downloadUrl = response.data.download_url;
            } else if (response.data.url) {
                downloadUrl = response.data.url;
            } else if (typeof response.data === 'string') {
                const urlMatch = response.data.match(/https?:\/\/[^"'\s]+\.mp3[^"'\s]*/);
                if (urlMatch) {
                    downloadUrl = urlMatch[0];
                }
            }
            
            if (downloadUrl) {
                return {
                    success: true,
                    downloadUrl: downloadUrl,
                    method: '320ytmp3'
                };
            }
        }
        
        return { success: false };
    } catch (error) {
        console.log('320ytmp3 failed:', error.message);
        return { success: false, error: error.message };
    }
}

// Method 4: Try YouTube Direct (yt-dlp style)
async function tryDirectDownload(url) {
    try {
        console.log('🔍 Trying direct download...');
        
        const videoId = extractVideoId(url);
        
        // Try to get audio from YouTube
        const apiUrl = `https://api.vevioz.com/api/button/mp3/${videoId}`;
        const response = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });
        
        if (response.data && response.data.url) {
            return {
                success: true,
                downloadUrl: response.data.url,
                method: 'vevioz'
            };
        }
        
        return { success: false };
    } catch (error) {
        console.log('Direct download failed:', error.message);
        return { success: false, error: error.message };
    }
}

// Main MP3 conversion function
async function convertToMP3(url) {
    return new Promise(async (resolve, reject) => {
        try {
            // Methods array
            const methods = [
                { name: 'y2mate', func: tryY2mate },
                { name: 'ytmp3', func: tryYtmp3 },
                { name: '320ytmp3', func: try320ytmp3 },
                { name: 'vevioz', func: tryDirectDownload }
            ];
            
            let downloadUrl = null;
            let methodUsed = '';
            
            // Try all methods
            for (const method of methods) {
                try {
                    const result = await method.func(url);
                    
                    if (result.success && result.downloadUrl) {
                        downloadUrl = result.downloadUrl;
                        methodUsed = result.method || method.name;
                        console.log(`✅ Success with ${methodUsed}`);
                        break;
                    }
                } catch (error) {
                    console.log(`❌ ${method.name} failed: ${error.message}`);
                    continue;
                }
            }
            
            if (!downloadUrl) {
                reject(new Error('Could not get download URL from any service'));
                return;
            }
            
            resolve({
                success: true,
                downloadUrl: downloadUrl,
                methodUsed: methodUsed
            });
            
        } catch (error) {
            reject(error);
        }
    });
}

// MP3 file download function
async function downloadMP3(downloadUrl, videoInfo) {
    return new Promise(async (resolve, reject) => {
        try {
            // Clean title for filename
            let title = videoInfo.title || 'audio';
            title = title.replace(/[^\w\s-]/g, '');
            title = title.replace(/[-\s]+/g, '-');
            title = title.trim('-').substring(0, 80);
            
            const timestamp = Date.now();
            const filename = `${title}_${timestamp}.mp3`;
            const filepath = path.join(downloadDir, filename);
            
            console.log(`📥 Downloading MP3: ${filename}`);
            
            const writer = fs.createWriteStream(filepath);
            
            const response = await axios({
                method: 'get',
                url: downloadUrl,
                responseType: 'stream',
                timeout: 120000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': '*/*'
                }
            });
            
            const totalSize = parseInt(response.headers['content-length'] || '0');
            let downloadedSize = 0;
            
            response.data.on('data', (chunk) => {
                downloadedSize += chunk.length;
            });
            
            response.data.pipe(writer);
            
            writer.on('finish', () => {
                writer.close();
                
                const fileStats = fs.statSync(filepath);
                const fileSize = fileStats.size;
                
                if (fileSize === 0) {
                    fs.unlink(filepath, () => {});
                    reject(new Error('Downloaded file is empty'));
                    return;
                }
                
                console.log(`✅ Download complete: ${formatFileSize(fileSize)}`);
                
                resolve({
                    success: true,
                    filename: filename,
                    filepath: filepath,
                    fileSize: fileSize,
                    fileSizeFormatted: formatFileSize(fileSize)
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

// YTMP3 COMMAND
cmd({
    pattern: 'ytmp3',
    desc: 'Download YouTube Video as MP3',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        // URL check
        if (!q) {
            return reply(`🎵 *YOUTUBE TO MP3 DOWNLOADER*\n\n` +
                        `❌ *කරුණාකර YouTube Link එකක් ලබාදෙන්න.*\n\n` +
                        `📝 *භාවිතය:* \n.ytmp3 <YouTube URL>\n\n` +
                        `📌 *උදාහරණ:* \n.ytmp3 https://www.youtube.com/watch?v=ABC123\n\n` +
                        `🔗 *Support කරන Links:*\n` +
                        `• YouTube Videos\n` +
                        `• YouTube Shorts\n` +
                        `• YouTube Music\n` +
                        `• youtu.be Links\n\n` +
                        `⚡ *Powered by ZETA MD*`);
        }
        
        const youtubeUrl = q.trim();
        
        // URL validate
        if (!isValidYouTubeUrl(youtubeUrl)) {
            return reply(`❌ *වලංගු YouTube Link එකක් නොවේ!*\n\n` +
                        `කරුණාකර නිවැරදි YouTube URL එකක් ලබාදෙන්න.\n\n` +
                        `📝 *උදාහරණ:* \n.ytmp3 https://www.youtube.com/watch?v=ABC123`);
        }
        
        // Initial message
        const initialMsg = await reply(`🎵 *MP3 Conversion ආරම්භ කරමින්...*\n\n` +
                                      `🔗 *URL:* ${youtubeUrl}\n` +
                                      `⏳ *කරුණාකර රැඳී සිටින්න...*\n` +
                                      `💡 *තත්පර කීපයක් ගත විය හැක*`);
        
        // Get video info
        const videoInfo = await getVideoInfo(youtubeUrl);
        
        // Convert to MP3
        const conversionResult = await convertToMP3(youtubeUrl);
        
        // Download MP3
        const downloadResult = await downloadMP3(conversionResult.downloadUrl, videoInfo);
        
        // Success message
        await conn.sendMessage(from, {
            text: `✅ *MP3 Conversion Complete!*\n\n` +
                  `📝 *Title:* ${videoInfo.title}\n` +
                  `👤 *Author:* ${videoInfo.author}\n` +
                  `📦 *Size:* ${downloadResult.fileSizeFormatted}\n` +
                  `🔧 *Method:* ${conversionResult.methodUsed}\n\n` +
                  `📤 *Audio එක යවමින්...*`,
            edit: initialMsg.key
        });
        
        // Send audio
        await conn.sendMessage(from, {
            audio: { url: downloadResult.filepath },
            mimetype: 'audio/mpeg',
            fileName: downloadResult.filename,
            caption: `🎵 *${videoInfo.title}*\n\n` +
                    `👤 *${videoInfo.author}*\n` +
                    `✨ *Downloaded by ZETA MD*\n\n` +
                    `⚡ *Powered by ZETA MD*`
        }, { quoted: mek });
        
        // Thumbnail send (optional)
        if (videoInfo.thumbnail) {
            try {
                await conn.sendMessage(from, {
                    image: { url: videoInfo.thumbnail },
                    caption: `🎵 *${videoInfo.title}*\n👤 *${videoInfo.author}*`
                });
            } catch (thumbError) {
                console.log('Thumbnail send error:', thumbError.message);
            }
        }
        
        // Temp file delete
        setTimeout(() => {
            fs.unlink(downloadResult.filepath, (err) => {
                if (err) console.error('File delete error:', err);
                else console.log('Temp file deleted:', downloadResult.filename);
            });
        }, 120000);
        
    } catch (error) {
        console.error('YTMP3 Error:', error);
        
        let errorMessage = `❌ *MP3 Conversion Failed!*\n\n`;
        
        if (error.message.includes('Could not get download URL')) {
            errorMessage += `🔍 *හේතු:*\n` +
                           `• Video එක unavailable වෙන්න පුළුවන්\n` +
                           `• Age restricted video එකක් වෙන්න පුළුවන්\n` +
                           `• Region locked වෙන්න පුළුවන්\n\n` +
                           `💡 *උපදෙස්:*\n` +
                           `• වෙනත් video එකක් try කරන්න\n` +
                           `• Link එක check කරන්න`;
        } else if (error.message.includes('Downloaded file is empty')) {
            errorMessage += `📁 Download වුනු file එක හිස් විය.\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        } else {
            errorMessage += `⚠️ *Error:* ${error.message}\n\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        }
        
        await reply(errorMessage + `\n\n⚡ *Powered by ZETA MD*`);
    }
});
