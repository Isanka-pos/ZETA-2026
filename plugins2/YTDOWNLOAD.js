// plugins/ytmp3.js

const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: 'ytmp3',
    alias: ['song', 'play', 'yta'],
    desc: 'Download YouTube audio using Hashu API',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර YouTube Link එකක් හෝ සෙවුම් පදයක් ලබාදෙන්න.*\n\n*භාවිතය:* \n.ytmp3 <YouTube Link / Song Name>\n\n*උදාහරණ:* \n.ytmp3 https://youtu.be/gbXXqTcpJdE`);
        }

        await reply(`⏳ *ඔබ ඉල්ලූ Audio එක සකස් කරමින් පවතී...*`);

        const apiKey = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
        const apiUrl = `https://hashu-apis-production.up.railway.app/api/song/file?apiKey=${apiKey}&text=${encodeURIComponent(q)}`;

        // API එක පරීක්ෂා කිරීම
        const response = await axios.get(apiUrl, { timeout: 30000 });

        if (!response || response.status !== 200) {
            return reply(`❌ *Audio එක ලබා ගැනීමට නොහැකි විය. API එකෙහි දෝෂයක් පවතී.*`);
        }

        let downloadUrl = apiUrl;
        let title = q;

        // API එකෙන් JSON response එකක් ආවහොත් direct link එක වෙන් කර ගැනීම
        if (typeof response.data === 'object' && response.data !== null) {
            if (response.data.result && response.data.result.downloadUrl) {
                downloadUrl = response.data.result.downloadUrl;
                title = response.data.result.title || title;
            } else if (response.data.dl_url) {
                downloadUrl = response.data.dl_url;
                title = response.data.title || title;
            } else if (response.data.url) {
                downloadUrl = response.data.url;
            }
        }

        let infoText = `🎵 *YOUTUBE AUDIO DOWNLOADER* 🎵\n\n📌 *Title/Query:* ${title}\n\n*⚡ Powered by ZETA MD*`;

        await reply(infoText);

        // Audio File එක WhatsApp වෙත යැවීම
        await conn.sendMessage(from, {
            audio: { url: downloadUrl },
            mimetype: 'audio/mp4',
            fileName: `${title}.mp3`
        }, { quoted: mek });

    } catch (error) {
        console.error('Hashu API YTMP3 Error:', error);
        return reply(`❌ *Audio එක Download කිරීමේදී දෝෂයක් සිදු විය. ලබාදුන් Link එක පරීක්ෂා කර නැවත උත්සාහ කරන්න.*`);
    }
});
