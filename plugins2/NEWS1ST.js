// plugins/news4.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

const categories = {
    'latest': 'latest-news',
    'local': 'local-news',
    'politics': 'political-news',
    'world': 'world-news',
    'sports': 'sports-news',
    'business': 'business-news',
    'entertainment': 'entertainment-news',
    'all': 'all'
};

const baseUrl = 'https://sinhala.newsfirst.lk';

// High-speed Axios Client
const http = axios.create({
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Encoding': 'gzip, deflate, br'
    },
    timeout: 5000 // 5 seconds ultra-fast timeout
});

async function fetchNews(category = 'latest', limit = 5) {
    try {
        const categoryPath = categories[category] || 'latest-news';
        const url = (category === 'latest' || category === 'all') ? baseUrl : `${baseUrl}/${categoryPath}`;
        
        const { data } = await http.get(url);
        const $ = cheerio.load(data);
        const newsItems = [];
        const seenUrls = new Set();

        $('.news-item, .article-item, .news-card, .post-item, .story-item, .article, .post').each((_, elem) => {
            if (newsItems.length >= limit) return false;

            const $elem = $(elem);
            const link = $elem.attr('href') || $elem.find('a').first().attr('href');
            
            if (!link || seenUrls.has(link)) return;
            seenUrls.add(link);

            const fullUrl = link.startsWith('http') ? link : `${baseUrl}${link}`;
            const title = $elem.find('h2, h3, h4, .title, .news-title, .heading').first().text().trim() || $elem.text().trim();
            const date = $elem.find('.date, .time, time, .published').first().text().trim();
            const description = $elem.find('.excerpt, .description, .summary, p').first().text().trim();

            if (title && title.length > 15) {
                newsItems.push({
                    title,
                    url: fullUrl,
                    date: date || 'අද',
                    description: description || 'තොරතුරු ලබා දී නොමැත.'
                });
            }
        });

        return newsItems;
    } catch (error) {
        console.error('Fetch Error:', error.message);
        return [];
    }
}

// modern & High-Quality Caption Design
function formatCaption(news, index, total) {
    const desc = news.description.length > 160 
        ? news.description.substring(0, 160) + '...' 
        : news.description;

    return `✨ *𝐍𝐄𝐖𝐒𝐅𝐈𝐑𝐒𝐓 𝐁𝐑𝐄𝐀𝐊𝐈𝐍𝐆* ✨
──────────────────
📰 *${news.title}*

📅 *දිනය:* \`${news.date}\`
📝 *විස්තරය:* ${desc}

🔗 *ලින්ක් එක:* ${news.url}
──────────────────
📊 *පුවත:* \`${index + 1}/${total}\` | ⚡ *ZETA MD*`;
}

cmd({
    pattern: 'news4',
    desc: 'Ultra-fast Newsfirst Reader',
    category: 'news',
    react: '⚡',
    filename: __filename
},
async (conn, mek, m, { reply, q }) => {
    try {
        if (!q) {
            return reply(`⚡ *NEWSFIRST ULTRA-FAST NEWS*\n\n` +
                         `📌 *භාවිතය:* \`.news4 [category] [limit]\`\n\n` +
                         `📂 *Categories:*\n` +
                         `▫️ \`latest\`  ▫️ \`local\`  ▫️ \`politics\`\n` +
                         `▫️ \`world\`   ▫️ \`sports\` ▫️ \`business\`\n\n` +
                         `💡 *Example:* \`.news4 politics 3\``);
        }

        const parts = q.trim().toLowerCase().split(/\s+/);
        let category = 'latest';
        let limit = 5;

        for (const part of parts) {
            if (categories[part]) category = part;
            if (/^\d+$/.test(part)) limit = Math.min(Math.max(parseInt(part), 1), 10);
        }

        const newsList = await fetchNews(category, limit);

        if (newsList.length === 0) {
            return reply(`❌ *පුවත් හමු නොවීය! නැවත උත්සාහ කරන්න.*`);
        }

        // Parallel Sending (තත්පර 1 කටත් අඩු කාලයකදී පුවත් සියල්ල යැවේ)
        await Promise.all(
            newsList.map((news, idx) => reply(formatCaption(news, idx, newsList.length)))
        );

    } catch (error) {
        await reply(`❌ *දෝෂයක් සිදු විය:* ${error.message}`);
    }
});

