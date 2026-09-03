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

        // Direct Buffer එකක් ලෙස Audio එක Download කිරීම
        const response = await axios.get(apiUrl, {
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
            },
            timeout: 60000
        });

        if (!response.data || response.data.length === 0) {
            return reply(`❌ *Audio ගොනුව ලබා ගැනීමට නොහැකි විය. API එකෙහි ගැටලුවක් පවතී.*`);
        }

        const audioBuffer = Buffer.from(response.data);

        let infoText = `🎵 *YOUTUBE AUDIO DOWNLOADER* 🎵\n\n📌 *Query:* ${q}\n\n*⚡ Powered by ZETA MD*`;

        await reply(infoText);

        // Buffer එකක් ලෙස Audio එක WhatsApp වෙත යැවීම
        await conn.sendMessage(from, {
            audio: audioBuffer,
            mimetype: 'audio/mp4',
            fileName: 'song.mp3',
            ptt: false
        }, { quoted: mek });

    } catch (error) {
        console.error('Hashu API YTMP3 Error:', error);
        return reply(`❌ *Audio එක Download කිරීමේදී දෝෂයක් සිදු විය. පසුව නැවත උත්සාහ කරන්න.*`);
    }
});
