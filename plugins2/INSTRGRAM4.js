// plugins/ig4.js
// Instagram video/reel downloader plugin (no external binaries needed)
// Requires only: axios  (npm install axios)
//
// How it works: fetches the public Instagram post page and reads the
// og:video meta tag Instagram embeds for public posts. Only works on
// public, non-restricted posts. If Instagram changes their page markup,
// this may stop working and need an update.

const { cmd } = require('../command');
const axios = require('axios');

function isInstagramUrl(url) {
    return /instagram\.com\/(reel|p|tv)\//i.test(url);
}

async function getInstagramVideoUrl(postUrl) {
    const { data: html } = await axios.get(postUrl, {
        headers: {
            'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
                '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
        timeout: 15000,
    });

    const match = html.match(/<meta property="og:video" content="([^"]+)"/);
    if (!match) {
        throw new Error('NO_VIDEO_FOUND');
    }

    // Decode HTML entities like &amp;
    return match[1].replace(/&amp;/g, '&');
}

async function downloadVideoBuffer(videoUrl) {
    const { data } = await axios.get(videoUrl, {
        responseType: 'arraybuffer',
        timeout: 30000,
    });
    return Buffer.from(data);
}

cmd({
    pattern: 'ig4',
    alias: ['igdl', 'instagram'],
    desc: 'Download a public Instagram video/reel',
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
            return reply(`⚠️ *මේක Instagram reel/post link එකක් වගේ පේන්නේ නැහැ. නැවත පරීක්ෂා කරන්න.*`);
        }

        await reply(`⏳ *Video එක සොයාගනිමින්... පොඩ්ඩක් ඉන්න.*`);

        const videoUrl = await getInstagramVideoUrl(url);
        const buffer = await downloadVideoBuffer(videoUrl);

        const maxSizeMB = 100;
        if (buffer.length > maxSizeMB * 1024 * 1024) {
            return reply(`❌ *Video එක ${maxSizeMB}MB ට වඩා විශාලයි, යවන්න බැහැ.*`);
        }

        await conn.sendMessage(
            from,
            {
                video: buffer,
                mimetype: 'video/mp4',
                caption: `✅ *Instagram Download Complete*\n\n*⚡ Powered by ZETA MD*`,
            },
            { quoted: mek }
        );

    } catch (error) {
        console.error('IG4 Error:', error.message);

        if (error.message === 'NO_VIDEO_FOUND') {
            return reply(
                `❌ *Video එකක් හම්බුනේ නැහැ.*\n\n` +
                `Post එක private, image-only, delete වෙලා, හෝ Instagram ගේ page structure ` +
                `වෙනස් වෙලා ඇති.`
            );
        }

        return reply(`❌ *Video එක download කරගන්න බැරි වුනා. Link එක නැවත පරීක්ෂා කරන්න.*`);
    }
});
