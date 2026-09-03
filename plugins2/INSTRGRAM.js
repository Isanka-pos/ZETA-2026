// plugins/ig_reels.js

const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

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

// Instagram Graph API එකෙන් video data ගන්න
async function getInstagramVideoData(url) {
    try {
        console.log('🔍 Instagram data fetch කරමින්...');
        
        const shortcode = extractShortcode(url);
        if (!shortcode) {
            throw new Error('Shortcode හමු නොවීය');
        }
        
        // Instagram embed page එකට request එකක්
        const embedUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`;
        
        const response = await axios.get(embedUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
                'Accept-Encoding': 'gzip, deflate, br',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1'
            },
            timeout: 30000,
            maxRedirects: 5
        });
        
        const html = response.data;
        
        // Video URL එක හොයන්න - Multiple patterns
        let videoUrl = null;
        let thumbnailUrl = null;
        let caption = '';
        
        // Pattern 1: video_url in JSON
        const videoUrlMatch = html.match(/"video_url":"(https?:\\?\/\\?\/[^"]+)"/);
        if (videoUrlMatch) {
            videoUrl = videoUrlMatch[1]
                .replace(/\\u0026/g, '&')
                .replace(/\\\//g, '/');
        }
        
        // Pattern 2: video_url without quotes
        if (!videoUrl) {
            const videoUrlMatch2 = html.match(/video_url":"(https?:\/\/[^"]+)"/);
            if (videoUrlMatch2) {
                videoUrl = videoUrlMatch2[1]
                    .replace(/\\u0026/g, '&')
                    .replace(/\\\//g, '/');
            }
        }
        
        // Pattern 3: og:video meta tag
        if (!videoUrl) {
            const ogVideoMatch = html.match(/<meta[^>]+property="og:video"[^>]+content="([^"]+)"/);
            if (ogVideoMatch) {
                videoUrl = ogVideoMatch[1];
            }
        }
        
        // Pattern 4: video tag source
        if (!videoUrl) {
            const videoTagMatch = html.match(/<video[^>]+src="([^"]+)"/);
            if (videoTagMatch) {
                videoUrl = videoTagMatch[1];
            }
        }
        
        // Pattern 5: playable_url
        if (!videoUrl) {
            const playableMatch = html.match(/"playable_url":"(https?:\/\/[^"]+)"/);
            if (playableMatch) {
                videoUrl = playableMatch[1]
                    .replace(/\\u0026/g, '&')
                    .replace(/\\\//g, '/');
            }
        }
        
        // Pattern 6: display_url for thumbnail
        const thumbMatch = html.match(/"display_url":"(https?:\\?\/\\?\/[^"]+)"/);
        if (thumbMatch) {
            thumbnailUrl = thumbMatch[1]
                .replace(/\\u0026/g, '&')
                .replace(/\\\//g, '/');
        }
        
        // Caption එක හොයන්න
        const captionMatch = html.match(/"caption":"([^"]+)"/);
        if (captionMatch) {
            try {
                caption = JSON.parse(`"${captionMatch[1]}"`);
            } catch (e) {
                caption = captionMatch[1];
            }
        }
        
        // Video URL එක හමු නොවුනොත්
        if (!videoUrl) {
            console.log('Embed page එකෙන් URL එක හමු නොවීය, alternative methods try කරමින්...');
            
            // Alternative: Try oEmbed API
            const oembedUrl = `https://api.instagram.com/oembed/?url=${encodeURIComponent(url)}`;
            const oembedResponse = await axios.get(oembedUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                },
                timeout: 15000
            });
            
            if (oembedResponse.data && oembedResponse.data.thumbnail_url) {
                thumbnailUrl = oembedResponse.data.thumbnail_url;
                caption = oembedResponse.data.title || '';
            }
            
            // Alternative: Try direct Instagram API
            const apiUrl = `https://www.instagram.com/graphql/query/?query_hash=2b0673e0dc4580674a88d426fe00ea90&variables=${encodeURIComponent(JSON.stringify({shortcode: shortcode}))}`;
            
            const apiResponse = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json',
                    'X-IG-App-ID': '936619743392459',
                    'X-Requested-With': 'XMLHttpRequest'
                },
                timeout: 15000
            });
            
            if (apiResponse.data && apiResponse.data.data && apiResponse.data.data.shortcode_media) {
                const media = apiResponse.data.data.shortcode_media;
                
                if (media.video_url) {
                    videoUrl = media.video_url;
                }
                
                if (media.display_url) {
                    thumbnailUrl = media.display_url;
                }
                
                if (media.edge_media_to_caption && media.edge_media_to_caption.edges.length > 0) {
                    caption = media.edge_media_to_caption.edges[0].node.text;
                }
            }
        }
        
        if (!videoUrl) {
            throw new Error('Video URL එක හමු නොවීය');
        }
        
        console.log('✅ Video data හමු විය');
        
        return {
            videoUrl: videoUrl,
            thumbnailUrl: thumbnailUrl,
            caption: caption,
            shortcode: shortcode
        };
        
    } catch (error) {
        console.error('Instagram data fetch error:', error.message);
        throw error;
    }
}

// Video download කරන function එක
async function downloadVideo(videoUrl, shortcode) {
    return new Promise(async (resolve, reject) => {
        try {
            const timestamp = Date.now();
            const filename = `reel_${shortcode}_${timestamp}.mp4`;
            const filepath = path.join(downloadDir, filename);
            
            console.log('📥 Video download කරමින්...');
            
            const writer = fs.createWriteStream(filepath);
            
            const response = await axios({
                method: 'get',
                url: videoUrl,
                responseType: 'stream',
                timeout: 120000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept': '*/*',
                    'Accept-Language': 'en-US,en;q=0.9',
                    'Referer': 'https://www.instagram.com/',
                    'Origin': 'https://www.instagram.com'
                }
            });
            
            const totalSize = parseInt(response.headers['content-length'] || '0');
            let downloadedSize = 0;
            
            response.data.on('data', (chunk) => {
                downloadedSize += chunk.length;
                
                if (totalSize > 0) {
                    const progress = (downloadedSize / totalSize) * 100;
                    if (Math.floor(progress) % 20 === 0) {
                        console.log(`📊 Download progress: ${progress.toFixed(1)}%`);
                    }
                }
            });
            
            response.data.pipe(writer);
            
            writer.on('finish', () => {
                writer.close();
                
                const fileStats = fs.statSync(filepath);
                const fileSize = fileStats.size;
                
                if (fileSize === 0) {
                    fs.unlink(filepath, () => {});
                    reject(new Error('Download වුනු file එක හිස්'));
                    return;
                }
                
                console.log('✅ Download complete');
                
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
            console.error('Download error:', error.message);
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
                        `📌 *උදාහරණ:* \n.ig2 https://www.instagram.com/reel/Cxample123/\n\n` +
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
                        `📝 *උදාහරණ:* \n.ig2 https://www.instagram.com/reel/Cxample123/`);
        }

        // Initial message එක
        const initialMsg = await reply(`📥 *Instagram Download කරමින්...*\n\n` +
                                      `🔗 *URL:* ${reelUrl}\n` +
                                      `⏳ *කරුණාකර රැඳී සිටින්න...*\n` +
                                      `💡 *තත්පර කීපයක් ගත විය හැක*`);

        // Instagram data ගන්න
        const videoData = await getInstagramVideoData(reelUrl);
        
        // Video එක download කරන්න
        const downloadResult = await downloadVideo(videoData.videoUrl, videoData.shortcode);

        // Success message එක
        await conn.sendMessage(from, {
            text: `✅ *Download Complete!*\n\n` +
                  `📝 *File:* ${downloadResult.filename}\n` +
                  `📦 *Size:* ${downloadResult.fileSizeFormatted}\n\n` +
                  `📤 *Video එක යවමින්...*`,
            edit: initialMsg.key
        });

        // Video එක send කරන්න
        await conn.sendMessage(from, {
            video: { url: downloadResult.filepath },
            caption: `📸 *Instagram Download*\n\n` +
                    `✨ *Downloaded by ZETA MD*\n` +
                    `📦 *Size:* ${downloadResult.fileSizeFormatted}\n` +
                    `🔗 *URL:* ${reelUrl}\n\n` +
                    `⚡ *Powered by ZETA MD*`,
            mimetype: 'video/mp4',
            fileName: downloadResult.filename
        });

        // Temp file එක delete කරන්න
        setTimeout(() => {
            fs.unlink(downloadResult.filepath, (err) => {
                if (err) console.error('File delete error:', err);
                else console.log('Temp file deleted:', downloadResult.filename);
            });
        }, 120000);

    } catch (error) {
        console.error('Instagram Download Error:', error);
        
        let errorMessage = `❌ *Download Failed!*\n\n`;
        
        if (error.message.includes('Video URL එක හමු නොවීය')) {
            errorMessage += `🔍 *හේතු:*\n` +
                           `• Video එක Private හෝ Deleted වෙලා තියෙන්න පුළුවන්\n` +
                           `• Account එක Private නම් download කළ නොහැක\n` +
                           `• Link එක වැරදි වෙන්න පුළුවන්\n\n` +
                           `💡 *උපදෙස්:*\n` +
                           `• Link එක නැවත check කරන්න\n` +
                           `• Video එක Public ද කියා බලන්න\n` +
                           `• වෙනත් Video එකක් try කරන්න\n\n` +
                           `📌 *Test Link:* \n.ig2 https://www.instagram.com/reel/Cxample123/`;
        } else if (error.message.includes('Shortcode හමු නොවීය')) {
            errorMessage += `🔗 URL එකෙන් shortcode එක extract කළ නොහැක.\n` +
                           `කරුණාකර නිවැරදි URL එකක් ලබාදෙන්න.`;
        } else {
            errorMessage += `⚠️ *Error:* ${error.message}\n\n` +
                           `කරුණාකර නැවත උත්සාහ කරන්න.`;
        }
        
        await reply(errorMessage + `\n\n⚡ *Powered by ZETA MD*`);
    }
});
