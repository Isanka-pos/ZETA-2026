// plugins/instagram_reels.js

const { cmd } = require('../command');
const axios = require('axios');

// Instagram Reels URL එක නිවැරදිදැයි පරීක්ෂා කරන ශ්‍රිතය
function isValidIgReelUrl(url) {
    const pattern = /(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|instagr\.am)\/(?:reel|reels|p|tv)\/[\w-]+/i;
    return pattern.test(url);
}

// Reels Direct Link එක ලබාගන්නා ශ්‍රිතය (Multi-API Fallback)
async function fetchInstagramReel(url) {
    const encodedUrl = encodeURIComponent(url);

    // API 1: InstaSaver / Guru API
    try {
        const res1 = await axios.get(`https://api.guruapi.tech/insta?url=${encodedUrl}`, { timeout: 12000 });
        if (res1.data && res1.data.url) {
            const videoUrl = Array.isArray(res1.data.url) ? res1.data.url[0] : res1.data.url;
            if (videoUrl) return { success: true, downloadUrl: videoUrl };
        }
    } catch (e) {}

    // API 2: BK9 API
    try {
        const res2 = await axios.get(`https://bk9.fun/download/instagram?url=${encodedUrl}`, { timeout: 12000 });
        if (res2.data && res2.data.status && res2.data.BK9 && res2.data.BK9.length > 0) {
            const videoUrl = res2.data.BK9[0].url;
            if (videoUrl) return { success: true, downloadUrl: videoUrl };
        }
    } catch (e) {}

    // API 3: Delirius API
    try {
        const res3 = await axios.get(`https://deliriussapi-official.vercel.app/download/instagram?url=${encodedUrl}`, { timeout: 12000 });
        if (res3.data && res3.data.status && res3.data.data && res3.data.data.length > 0) {
            const videoUrl = res3.data.data[0].url;
            if (videoUrl) return { success: true, downloadUrl: videoUrl };
        }
    } catch (e) {}

    return { success: false, error: 'Reel Direct Link එක සොයාගැනීමට නොහැකි විය.' };
}

// INSTAGRAM REELS DOWNLOAD COMMAND (.ig2)
cmd({
    pattern: 'ig2',
    desc: 'Download Instagram Reels and Videos',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර Instagram Reel Link එකක් ලබාදෙන්න.*\n\n*භාවිතය:* \n.ig2 <Reel Link>\n\n*උදාහරණ:* \n.ig2 https://www.instagram.com/reel/Cxxxxxxx/`);
        }

        const targetUrl = q.trim();

        if (!isValidIgReelUrl(targetUrl)) {
            return reply(`❌ *ලබාදුන් Link එක නිවැරදි Instagram Reel URL එකක් නොවේ.*`);
        }

        await reply(`⏳ *ඔබගේ Reel එක Download වෙමින් පවතී, කරුණාකර රැඳී සිටින්න...*`);

        const result = await fetchInstagramReel(targetUrl);

        if (!result.success) {
            return reply(`❌ *දෝෂයක් සිදු විය:* ${result.error}`);
        }

        let captionText = `🎬 *INSTAGRAM REELS DOWNLOADER* 🎬\n\n`;
        captionText += `*⚡ Powered by ZETA MD*`;

        return await conn.sendMessage(from, {
            video: { url: result.downloadUrl },
            caption: captionText,
            mimetype: 'video/mp4'
        }, { quoted: mek });

    } catch (error) {
        console.error('Reels Downloader Error:', error);
        return reply(`❌ *Reel එක Download කිරීමේදී දෝෂයක් සිදු විය.*`);
    }
});
