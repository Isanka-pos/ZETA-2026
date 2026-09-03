// plugins/ytmp3.js

const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: 'ytmp3',
    alias: ['yta', 'song', 'play'],
    desc: 'Download YouTube audio in MP3 format',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර YouTube Link එකක් හෝ සෙවුම් නමක් ලබාදෙන්න.*\n\n*භාවිතය:* \n.ytmp3 <YouTube Link / Song Name>\n\n*උදාහරණ:* \n.ytmp3 https://youtu.be/example`);
        }

        await reply(`⏳ *ඔබ ඉල්ලූ Audio එක සොයමින් Download කිරීමට සූදානම් වේ...*`);

        // YouTube Audio Extractor API
        const apiUrl = `https://api.dreaded.site/api/ytdl/audio?url=${encodeURIComponent(q)}`;
        const response = await axios.get(apiUrl);

        if (!response.data || !response.data.result || !response.data.result.downloadUrl) {
            return reply(`❌ *Audio එක ලබා ගැනීමට නොහැකි විය. ලබාදුන් Link එක පරීක්ෂා කර නැවත උත්සාහ කරන්න.*`);
        }

        const data = response.data.result;

        let infoText = `🎵 *YOUTUBE AUDIO DOWNLOADER* 🎵\n\n`;
        infoText += `📌 *Title:* ${data.title || 'YouTube Audio'}\n`;
        infoText += `⏱️ *Duration:* ${data.duration || 'N/A'}\n\n`;
        infoText += `*⚡ Powered by ZETA MD*`;

        // Send Thumbnail with Details
        if (data.thumbnail) {
            await conn.sendMessage(from, { image: { url: data.thumbnail }, caption: infoText }, { quoted: mek });
        } else {
            await reply(infoText);
        }

        // Send Audio File
        await conn.sendMessage(from, {
            audio: { url: data.downloadUrl },
            mimetype: 'audio/mp4',
            fileName: `${data.title || 'audio'}.mp3`
        }, { quoted: mek });

    } catch (error) {
        console.error('YTMP3 Error:', error);
        return reply(`❌ *Audio එක Download කිරීමේදී දෝෂයක් සිදු විය. පසුව නැවත උත්සාහ කරන්න.*`);
    }
});

