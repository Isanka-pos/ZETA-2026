// plugins/instagram.js

const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: 'instra',
    desc: 'Download Instagram Videos & Reels',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර Instagram Link එක ලබාදෙන්න.*\n\n*භාවිතය:* \n.instra <Instagram Link>\n\n*උදාහරණ:* \n.instra https://www.instagram.com/p/CxyzAbcdEfG/`);
        }

        if (!q.includes('instagram.com')) {
            return reply(`❌ *කරුණාකර නිවැරදි Instagram Link එකක් ඇතුළත් කරන්න.*`);
        }

        await reply(`⏳ *ඔබගේ Video එක Download වෙමින් පවතී. කරුණාකර මොහොතක් රැඳී සිටින්න...*`);

        // RapidAPI Request එක යැවීම
        const options = {
            method: 'GET',
            url: 'https://instagram-post-reels-stories-downloader-api.p.rapidapi.com/instagram/',
            params: { url: q.trim() },
            headers: {
                'Content-Type': 'application/json',
                'x-rapidapi-host': 'instagram-post-reels-stories-downloader-api.p.rapidapi.com',
                'x-rapidapi-key': '8ae8619283msh5aef4cd808698b3p108d37jsne2f5c1389739'
            }
        };

        const response = await axios.request(options);
        const data = response.data;

        if (!data || !data.status || !data.result || data.result.length === 0) {
            return reply(`❌ *Video එක ලබාගැනීමට නොහැකි විය. Link එක නිවැරදිදැයි නැවත පරීක්ෂා කරන්න.*`);
        }

        const media = data.result[0];
        const videoUrl = media.url;

        let caption = `📥 *INSTAGRAM DOWNLOADER* 📥\n\n`;
        caption += `*⚡ Powered by ZETA MD*`;

        // Video එක WhatsApp හරහා Send කිරීම
        await conn.sendMessage(from, {
            video: { url: videoUrl },
            caption: caption,
            mimetype: 'video/mp4'
        }, { quoted: mek });

    } catch (error) {
        console.error('Instagram DL Error:', error);
        return reply(`❌ *Video එක Download කිරීමේදී දෝෂයක් සිදු විය. API Key එක හෝ සේවාව පරීක්ෂා කරන්න.*`);
    }
});
