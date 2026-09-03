// plugins/slstats.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

cmd({
    pattern: 'slstats',
    desc: 'Scrape Sri Lanka population and death statistics from IndexMundi',
    category: 'search',
    react: '🇱🇰',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const loading = await reply(`*🔎 IndexMundi වෙතින් ශ්‍රී ලංකාවේ දත්ත ලබාගනිමින් පවතී...*`);

        const deathsUrl = "https://www.indexmundi.com/clocks/indicator/deaths/sri-lanka";
        const popUrl = "https://www.indexmundi.com/clocks/indicator/population/sri-lanka";
        
        const headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        };

        // URL දෙකෙන්ම එකවර දත්ත ලබා ගැනීම (Promise.all භාවිතයෙන්)
        const [deathsResponse, popResponse] = await Promise.all([
            axios.get(deathsUrl, { headers, timeout: 30000 }).catch(() => null),
            axios.get(popUrl, { headers, timeout: 30000 }).catch(() => null)
        ]);

        if (!deathsResponse || !popResponse) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *දත්ත ලබාගැනීමට නොහැකි විය. කරුණාකර නැවත උත්සාහ කරන්න.*`);
        }

        // Cheerio මගින් HTML text එක ලබා ගැනීම
        const $deaths = cheerio.load(deathsResponse.data);
        const deathsText = $deaths('body').text();
        
        const $pop = cheerio.load(popResponse.data);
        const popText = $pop('body').text();

        // Regex මගින් අදාළ ඉලක්කම් පමණක් වෙන් කර ගැනීමේ function එක
        const extractNumber = (pattern, text) => {
            const match = text.match(pattern);
            return match ? match[1] : 'දත්ත නොමැත';
        };

        // දත්ත වෙන් කර ගැනීම
        const deathsPerDay = extractNumber(/Number of deaths per day:\s*([\d,]+)/i, deathsText);
        const deathsPerYear = extractNumber(/Number of deaths per year:\s*([\d,]+)/i, deathsText);
        const population = extractNumber(/current population of Sri Lanka is approximately\s*([\d,]+)/i, popText);

        // Loading message එක මකා දැමීම
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        // ප්‍රතිඵලය සකස් කිරීම
        let resultText = `🇱🇰 *ශ්‍රී ලංකාවේ වත්මන් තත්ත්වය* 🇱🇰\n\n`;
        resultText += `👥 *වර්තමාන ජනගහනය:* ${population}\n`;
        resultText += `📅 *මේ වසරේ මුළු මරණ ගණන:* ${deathsPerYear}\n`;
        resultText += `☠️ *අද දවසේ මරණ ගණන (දෛනික සාමාන්‍යය):* ${deathsPerDay}\n\n`;
        
        resultText += `> 📊 *Source:* IndexMundi\n`;
        resultText += `*⚡ Powered by ZETA MD*`;
        
        // ප්‍රතිඵලය යැවීම
        return reply(resultText);

    } catch (error) {
        console.error('SL Stats plugin error:', error);
        return reply(`❌ *දත්ත ලබාගැනීමේදී දෝෂයක් හටගැනුණි.*`);
    }
});
