// plugins/instagram.js

const { cmd } = require('../command');
const axios = require('axios');

// Instagram URL එක නිවැරදිදැයි පරීක්ෂා කරන ශ්‍රිතය
function isValidIgUrl(url) {
    const pattern = /(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|instagr\.am)\/(?:p|reel|reels|tv)\/[\w-]+/i;
    return pattern.test(url);
}

// Instagram වීඩියෝ Direct Download Link එක ලබාගන්නා ශ්‍රිතය
async function fetchInstagramVideo(url) {
    try {
        const response = await axios.post('https://sssinstagram.com/api/v1/download', {
            url: url,
            type: 'instagram'
        }, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*',
                'Content-Type': 'application/json',
                'Origin': 'https://sssinstagram.com',
                'Referer': 'https://sssinstagram.com/',
                'X-Requested-With': 'XMLHttpRequest'
            },
            timeout: 15000
        });

        const data = response.data;
        if (!data || !data.success) {
            return { success: false, error: data?.message || 'වීඩියෝව සොයාගත නොහැකි විය.' };
        }

        let downloadUrl = null;
        if (data.medias && data.medias.length > 0) {
            downloadUrl = data.medias[0].url;
        } else if (data.download_url) {
            downloadUrl = data.download_url;
        } else if (data.video_url) {
            downloadUrl = data.video_url;
        }

        if (!downloadUrl) {
            return { success: false, error: 'Download Link එක ලබාගැනීමට නොහැකි විය.' };
        }

        return {
            success: true,
            title: data.title || '',
            downloadUrl: downloadUrl
        };
    } catch (error) {
        return { success: false, error: error.message };
    }
}

// INSTAGRAM DOWNLOAD COMMAND (.ig2)
cmd({
    pattern: 'ig2',
    desc: 'Download Instagram reels or videos',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර Instagram Reel හෝ Video එකක Link එක ලබාදෙන්න.*\n\n*භාවිතය:* \n.ig2 <Instagram Link>\n\n*උදාහරණ:* \n.ig2 https://www.instagram.com/reel/Cxxxxxxx/`);
        }

        const targetUrl = q.trim();

        if (!isValidIgUrl(targetUrl)) {
            return reply(`❌ *ලබාදුන් Link එක නිවැරදි Instagram URL එකක් නොවේ.*`);
        }

        await reply(`⏳ *ඔබගේ Instagram වීඩියෝව Process වෙමින් පවතී, කරුණාකර රැඳී සිටින්න...*`);

        const result = await fetchInstagramVideo(targetUrl);

        if (!result.success) {
            return reply(`❌ *දෝෂයක් සිදු විය:* ${result.error}`);
        }

        let captionText = `📸 *INSTAGRAM DOWNLOADER* 📸\n\n`;
        if (result.title) {
            captionText += `📝 *Title:* ${result.title}\n\n`;
        }
        captionText += `*⚡ Powered by ZETA MD*`;

        return await conn.sendMessage(from, {
            video: { url: result.downloadUrl },
            caption: captionText,
            mimetype: 'video/mp4'
        }, { quoted: mek });

    } catch (error) {
        console.error('Instagram Downloader Error:', error);
        return reply(`❌ *වීඩියෝව Download කිරීමේදී දෝෂයක් සිදු විය.*`);
    }
});

