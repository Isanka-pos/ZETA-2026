// plugins/yt3.js
// YouTube audio (MP3) downloader plugin using ruhend-scraper
// Requires: npm install ruhend-scraper (same package used by ig4.js / yt4.js)

const { cmd } = require('../command');
const { ytmp3 } = require('ruhend-scraper');

function isYoutubeUrl(url) {
    return /(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)/i.test(url);
}

cmd({
    pattern: 'yt3',
    alias: ['ytmp3', 'yta'],
    desc: 'Download YouTube audio (MP3)',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(
                `❌ *කරුණාකර YouTube link එකක් දෙන්න.*\n\n` +
                `*භාවිතය:* \n.yt3 <youtube_url>\n\n` +
                `*උදාහරණ:* \n.yt3 https://www.youtube.com/watch?v=XXXXXXXXX`
            );
        }

        const url = q.trim();

        if (!isYoutubeUrl(url)) {
            return reply(`⚠️ *මේක YouTube link එකක් වගේ පේන්නේ නැහැ. නැවත පරීක්ෂා කරන්න.*`);
        }

        await reply(`⏳ *Audio එක සොයාගනිමින්... පොඩ්ඩක් ඉන්න.*`);

        const data = await ytmp3(url);

        if (!data || !data.audio) {
            return reply(`❌ *Audio එක සොයාගන්න බැරි වුනා. Link එක නැවත පරීක්ෂා කරන්න.*`);
        }

        await conn.sendMessage(
            from,
            {
                audio: { url: data.audio },
                mimetype: 'audio/mpeg',
                fileName: `${data.title || 'audio'}.mp3`,
                ptt: false,
            },
            { quoted: mek }
        );

        // Optional: send a short caption/details as a follow-up text message
        const details =
            `🎵 *${data.title || 'YouTube Audio'}*\n` +
            (data.author ? `👤 *Author:* ${data.author}\n` : '') +
            (data.duration ? `⏱️ *Duration:* ${data.duration}\n` : '') +
            `\n*⚡ Powered by ZETA MD*`;

        await reply(details);

    } catch (error) {
        console.error('YT3 Error:', error);
        return reply(`❌ *Audio එක download කරගන්න බැරි වුනා. නැවත try කරන්න.*`);
    }
});
