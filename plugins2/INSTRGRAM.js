// plugins/instagram.js

const { cmd } = require('../command');
const axios = require('axios');

// Instagram URL එක නිවැරදිදැයි පරීක්ෂා කරන ශ්‍රිතය
function isValidIgUrl(url) {
    const pattern = /(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|instagr\.am)\/(?:p|reel|reels|tv)\/[\w-]+/i;
    return pattern.test(url);
}

// Instagram වීඩියෝ Link එක ලබාගන්නා ශ්‍රිතය (With Fallback Support)
async function fetchInstagramVideo(url) {
    try {
        // API 1: Primary API
        const res1 = await axios.get(`https://api.maher-zubair.tech/download/instagram?url=${encodeURIComponent(url)}`, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
            timeout: 15000
        });

        if (res1.data && res1.data.status === 200 && res1.data.result && res1.data.result.length > 0) {
            const media = res1.data.result[0];
            const videoUrl = typeof media === 'string' ? media : (media.url || media.path);
            if (videoUrl) return { success: true, downloadUrl: videoUrl };
        }
    } catch (e) {
        console.log('Primary API failed, trying fallback API...');
    }

    try {
        // API 2: Fallback API (පළමු API එක අසාර්ථක වුවහොත්)
        const res2 = await axios.get(`https://api.vkrdown.com/v2/instagram?url=${encodeURIComponent(url)}`, {
            timeout: 15000
        });

        if (res2.data && res2.data.data && res2.data.data.url) {
            return { success: true, downloadUrl: res2.data.data.url };
        }
    } catch (e) {
        console.log('Fallback API failed.');
    }

    return { success: false, error: 'වීඩියෝ Direct Link එක සොයාගැනීමට නොහැකි විය.' };
}

// INSTAGRAM DOWNLOAD COMMAND (.ig2)
cmd({
    pattern: 'ig4',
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
