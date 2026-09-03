// plugins/ytdown.js

const { cmd } = require('../command');
const axios = require('axios');

// YouTube වීඩියෝ බාගත කිරීමේ link එක ලබා ගැනීම
async function getDownloadLink(videoUrl) {
    const apiUrl = "https://app.ytdown.to/api/fetch";
    
    const headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://app.ytdown.to/",
        "Content-Type": "application/json"
    };
    
    const payload = {
        "url": videoUrl
    };
    
    try {
        const response = await axios.post(apiUrl, payload, { headers });
        
        if (response.status === 200) {
            const data = response.data;
            
            // API response structure අනුව download links ලබා ගැනීම
            if (data.success && data.data) {
                const formats = [];
                
                // Video formats
                if (data.data.video && data.data.video.length > 0) {
                    data.data.video.forEach(v => {
                        formats.push({
                            quality: v.quality || 'Unknown',
                            format: v.format || 'mp4',
                            size: v.size || 'Unknown',
                            url: v.url,
                            type: 'video'
                        });
                    });
                }
                
                // Audio formats (MP3)
                if (data.data.audio) {
                    formats.push({
                        quality: 'Audio',
                        format: 'mp3',
                        size: data.data.audio.size || 'Unknown',
                        url: data.data.audio.url,
                        type: 'audio'
                    });
                }
                
                return {
                    success: true,
                    title: data.data.title || 'Unknown Title',
                    thumbnail: data.data.thumbnail || '',
                    duration: data.data.duration || 'Unknown',
                    formats: formats
                };
            } else {
                return {
                    success: false,
                    error: data.message || 'Failed to fetch video info'
                };
            }
        } else {
            return {
                success: false,
                error: `API Error: ${response.status}`
            };
        }
    } catch (error) {
        console.error('YTDown Error:', error);
        return {
            success: false,
            error: 'Connection error or invalid URL'
        };
    }
}

// YT4 COMMAND - Main YouTube Downloader
cmd({
    pattern: 'yt4',
    alias: ['ytdl', 'ytmp4', 'youtube', 'ytdown'],
    desc: 'Download YouTube videos in various qualities',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        if (!q) {
            return reply(`📥 *YOUTUBE VIDEO DOWNLOADER* 📥\n\n❌ *කරුණාකර YouTube video URL එක ලබාදෙන්න.*\n\n*භාවිතය:* \n.yt4 <YouTube URL>\n\n*උදාහරණ:* \n.yt4 https://youtube.com/watch?v=xxxxx\n\n*විශේෂාංග:*\n• විවිධ quality වලින් බාගත කිරීම\n• MP3 audio බාගත කිරීම\n• ඉක්මන් download speed\n\n*⚡ Powered by ZETA MD*`);
        }

        // URL එක validate කිරීම
        const urlPattern = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/;
        if (!urlPattern.test(q)) {
            return reply(`❌ *වලංගු YouTube URL එකක් ලබාදෙන්න.*\n\n*උදාහරණ:* \n.yt4 https://youtube.com/watch?v=xxxxx`);
        }

        // Processing message
        await reply(`⏳ *වීඩියෝව සොයමින්...*\n\n🔗 *URL:* ${q}\n\nකරුණාකර රැඳී සිටින්න...`);

        const videoInfo = await getDownloadLink(q);

        if (!videoInfo.success) {
            return reply(`❌ *වීඩියෝව ලබා ගැනීමට නොහැකි විය!*\n\n📝 *හේතුව:* ${videoInfo.error}\n\nකරුණාකර URL එක නැවත පරීක්ෂා කර බලන්න.`);
        }

        // Video info එක display කිරීම
        let resultText = `📥 *VIDEO INFO* 📥\n\n`;
        resultText += `📌 *Title:* ${videoInfo.title}\n`;
        resultText += `⏱️ *Duration:* ${videoInfo.duration}\n\n`;
        resultText += `📊 *Available Formats:*\n\n`;

        // Formats list
        videoInfo.formats.forEach((format, index) => {
            let typeEmoji = format.type === 'audio' ? '🎵' : '🎬';
            resultText += `${index + 1}. ${typeEmoji} *${format.quality}* (${format.format.toUpperCase()}) - ${format.size}\n`;
        });

        resultText += `\n💡 *බාගත කිරීමට අවශ්‍ය format එකේ අංකය ලබාදෙන්න.*\n`;
        resultText += `*උදාහරණ:* \n.yt4get 1\n\n`;
        resultText += `*⚡ Powered by ZETA MD*`;

        // Temporary storage for download links
        if (!global.ytLinks) global.ytLinks = {};
        global.ytLinks[sender] = videoInfo.formats;

        return reply(resultText);

    } catch (error) {
        console.error('YT4 Command Error:', error);
        return reply(`❌ *දෝෂයක් සිදු විය! කරුණාකර නැවත උත්සාහ කරන්න.*`);
    }
});

// YT4GET COMMAND - Format selection and download
cmd({
    pattern: 'yt4get',
    alias: ['yt4pick', 'yt4select', 'ytget'],
    desc: 'Select format and download YouTube video',
    category: 'download',
    react: '⬇️',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        if (!q) {
            return reply(`❌ *Format අංකය ලබාදෙන්න.*\n\n*භාවිතය:* \n.yt4get <අංකය>\n\n*උදාහරණ:* \n.yt4get 1`);
        }

        if (!global.ytLinks || !global.ytLinks[sender]) {
            return reply(`❌ *පළමුව .yt4 <URL> භාවිතා කරන්න.*\n\n*උදාහරණ:* \n.yt4 https://youtube.com/watch?v=xxxxx`);
        }

        const formatIndex = parseInt(q) - 1;
        const formats = global.ytLinks[sender];

        if (isNaN(formatIndex) || formatIndex < 0 || formatIndex >= formats.length) {
            return reply(`❌ *වලංගු අංකයක් ලබාදෙන්න.* (1-${formats.length})`);
        }

        const selectedFormat = formats[formatIndex];

        // Download processing
        await reply(`⏳ *බාගත කරමින්...*\n\n📌 *Format:* ${selectedFormat.quality} (${selectedFormat.format.toUpperCase()})\n📦 *Size:* ${selectedFormat.size}\n\nකරුණාකර රැඳී සිටින්න...`);

        // Send download link
        let resultText = `✅ *බාගත කිරීමට සූදානම්!*\n\n`;
        resultText += `🔗 *Download Link:*\n${selectedFormat.url}\n\n`;
        resultText += `📌 *Quality:* ${selectedFormat.quality}\n`;
        resultText += `📦 *Size:* ${selectedFormat.size}\n`;
        resultText += `📝 *Format:* ${selectedFormat.format.toUpperCase()}\n\n`;
        resultText += `*⚡ Powered by ZETA MD*`;

        // Clean up
        delete global.ytLinks[sender];

        return reply(resultText);

    } catch (error) {
        console.error('YT4Get Command Error:', error);
        return reply(`❌ *දෝෂයක් සිදු විය! කරුණාකර නැවත උත්සාහ කරන්න.*`);
    }
});
