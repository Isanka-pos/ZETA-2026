// plugins/baiscope.js

const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: 'baiscope',
    desc: 'Search movies and subtitles from Baiscope.lk',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර සෙවීමට අවශ්‍ය Movie හෝ TV Show එකේ නම ලබාදෙන්න.*\n\n*භාවිතය:* \n.baiscope <Movie Name>\n\n*උදාහරණ:* \n.baiscope Avatar`);
        }

        await reply(`⏳ *Baiscope.lk වෙතින් "${q}" පිළිබඳ තොරතුරු සොයමින් පවතී...*`);

        const apiUrl = `https://baiscope-lk.vercel.app/search?q=${encodeURIComponent(q)}`;
        const response = await axios.get(apiUrl, { timeout: 15000 });

        if (!response.data) {
            return reply(`❌ *තොරතුරු ලබා ගැනීමට නොහැකි විය. පසුව නැවත උත්සාහ කරන්න.*`);
        }

        const results = response.data.result || response.data.data || response.data;

        if (!Array.isArray(results) || results.length === 0) {
            return reply(`❌ *"${q}" සඳහා කිසිදු චිත්‍රපටයක් හෝ උපසිරැසියක් හමු නොවීය.*`);
        }

        let resultText = `🎬 *BAISCOPE SEARCH RESULTS* 🎬\n\n`;

        results.slice(0, 5).forEach((item, index) => {
            const title = item.title || item.name || 'Unknown Title';
            const url = item.url || item.link || 'N/A';
            
            resultText += `*${index + 1}. ${title}*\n`;
            resultText += `🔗 *Link:* ${url}\n\n`;
        });

        resultText += `*⚡ Powered by ZETA MD*`;

        return await reply(resultText);

    } catch (error) {
        console.error('Baiscope Plugin Error:', error);
        return reply(`❌ *සෙවීම අතරතුර දෝෂයක් සිදු විය. පසුව නැවත උත්සාහ කරන්න.*`);
    }
});
