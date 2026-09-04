// plugins/igdl.js

const { cmd } = require('../command');
const axios = require('axios');

const API_BASE = 'https://whiteshadow-x-api.onrender.com/api/download/ig';
const API_TOKEN = 'aWK0z4';

cmd({
    pattern: 'igdl',
    desc: 'Download Instagram video/reel/post using URL',
    category: 'downloader',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර Instagram Post/Reel URL එකක් ලබාදෙන්න.*\n\n*භාවිතය:* \n.igdl <URL>\n\n*උදාහරණ:* \n.igdl https://www.instagram.com/p/DYXNVTNE04J/`);
        }

        if (!q.includes('instagram.com')) {
            return reply(`❌ *කරුණාකර වලංගු Instagram URL එකක් ලබාදෙන්න.*`);
        }

        await reply(`⏳ *කරුණාකර මඳක් රැඳී සිටින්න... Video එක Download කරමින් පවතී.*`);

        const apiUrl = `${API_BASE}?url=${encodeURIComponent(q)}&apitoken=${API_TOKEN}`;
        const { data } = await axios.get(apiUrl, { timeout: 30000 });

        if (!data || !data.success || !data.result || data.result.length === 0) {
            return reply(`❌ *මෙම Link එකෙන් Media සොයාගත නොහැකි විය. Link එක නැවත පරීක්ෂා කරන්න.*`);
        }

        const media = data.result[0];

        if (!media.url) {
            return reply(`❌ *Media URL එක ලබාගැනීමට නොහැකි විය.*`);
        }

        const isVideo = media.type && media.type.includes('video');
        const caption = `📥 *INSTAGRAM DOWNLOADER* 📥\n\n📦 *Type:* ${media.type || 'unknown'}\n\n*⚡ Powered by ZETA MD*`;

        if (isVideo) {
            await conn.sendMessage(from, {
                video: { url: media.url },
                caption: caption
            }, { quoted: mek });
        } else {
            await conn.sendMessage(from, {
                image: { url: media.url },
                caption: caption
            }, { quoted: mek });
        }

    } catch (error) {
        console.error('Instagram Download Error:', error);
        return reply(`❌ *Video/Post එක Download කිරීමේදී දෝෂයක් සිදු විය.*\n\nError: ${error.message}`);
    }
});
