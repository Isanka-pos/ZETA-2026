// plugins/ig4.js
// Instagram video/image downloader plugin using ruhend-scraper
// Requires: npm install ruhend-scraper

const { cmd } = require('../command');
const { igdl } = require('ruhend-scraper');

function isInstagramUrl(url) {
    return /https?:\/\/(?:www\.)?(instagram\.com|instagr\.am)\//i.test(url);
}

// Simple deduplication - remove exact URL duplicates
function extractUniqueMedia(mediaData) {
    const uniqueMedia = [];
    const seenUrls = new Set();

    for (const media of mediaData) {
        if (!media.url) continue;
        if (!seenUrls.has(media.url)) {
            seenUrls.add(media.url);
            uniqueMedia.push(media);
        }
    }

    return uniqueMedia;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

cmd({
    pattern: 'ig4',
    alias: ['igdl', 'instagram'],
    desc: 'Download Instagram video/image (post, reel, or tv)',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(
                `❌ *කරුණාකර Instagram link එකක් දෙන්න.*\n\n` +
                `*භාවිතය:* \n.ig4 <instagram_url>\n\n` +
                `*උදාහරණ:* \n.ig4 https://www.instagram.com/reel/XXXXXXXXX/`
            );
        }

        const url = q.trim();

        if (!isInstagramUrl(url)) {
            return reply(`⚠️ *මේක Instagram link එකක් වගේ පේන්නේ නැහැ. නැවත පරීක්ෂා කරන්න.*`);
        }

        await reply(`⏳ *Media සොයාගනිමින්... පොඩ්ඩක් ඉන්න.*`);

        const downloadData = await igdl(url);

        if (!downloadData || !downloadData.data || downloadData.data.length === 0) {
            return reply(`❌ *මේ link එකෙන් media හම්බුනේ නැහැ. Post එක private විය හැක, හෝ link එක වැරදියි.*`);
        }

        const uniqueMedia = extractUniqueMedia(downloadData.data);
        const mediaToDownload = uniqueMedia.slice(0, 20);

        if (mediaToDownload.length === 0) {
            return reply(`❌ *Download කරගන්න media තිබුනේ නැහැ.*`);
        }

        for (let i = 0; i < mediaToDownload.length; i++) {
            try {
                const media = mediaToDownload[i];
                const mediaUrl = media.url;

                const isVideo =
                    /\.(mp4|mov|avi|mkv|webm)$/i.test(mediaUrl) ||
                    media.type === 'video' ||
                    url.includes('/reel/') ||
                    url.includes('/tv/');

                if (isVideo) {
                    await conn.sendMessage(
                        from,
                        {
                            video: { url: mediaUrl },
                            mimetype: 'video/mp4',
                            caption: `✅ *Instagram Download Complete*\n\n*⚡ Powered by ZETA MD*`,
                        },
                        { quoted: mek }
                    );
                } else {
                    await conn.sendMessage(
                        from,
                        {
                            image: { url: mediaUrl },
                            caption: `✅ *Instagram Download Complete*\n\n*⚡ Powered by ZETA MD*`,
                        },
                        { quoted: mek }
                    );
                }

                // Small delay between sends to avoid rate limiting
                if (i < mediaToDownload.length - 1) {
                    await sleep(1000);
                }
            } catch (mediaError) {
                console.error(`IG4: error sending media ${i + 1}:`, mediaError);
                // Continue with the next item if one fails
            }
        }

    } catch (error) {
        console.error('IG4 Error:', error);
        return reply(`❌ *Instagram request එක process කරගන්න බැරි වුනා. නැවත try කරන්න.*`);
    }
});
