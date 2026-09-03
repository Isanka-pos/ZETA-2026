// plugins/fontakasa.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

cmd({
    pattern: 'fontakasa',
    desc: 'Search fonts from font.akasa.lk website',
    category: 'download',
    react: '🔤',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const query = args.join(' ').trim();

        if (!query) {
            const helpText = `🔤 *FONT AKASA SEARCH* 🔤\n\n*🔹 Usage:*\n• \`.fontakasa <search query>\`\n\n*🔹 Example:*\n• \`.fontakasa sinhala\`\n\n*⚡ Powered by ZETA MD*`;
            return reply(helpText);
        }

        const loading = await reply(`*🔎 Searching font.akasa.lk for "${query}"...*`);

        const searchUrl = `https://font.akasa.lk/?s=${encodeURIComponent(query)}`;
        const response = await axios.get(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 30000
        });

        const $ = cheerio.load(response.data);
        const fonts = [];

        // Common selector patterns for WordPress/blog sites like font.akasa.lk
        $('article, div.item, div.font-card, div.post, div.masonry-item').each((i, element) => {
            if (fonts.length >= 5) return; // Limit to 5 results

            const titleElem = $(element).find('h2, h3, h4, .title');
            const title = titleElem.text().trim();
            
            const linkElem = $(element).find('a').first();
            let link = linkElem.attr('href');

            const imgElem = $(element).find('img');
            let img = imgElem.attr('src') || imgElem.attr('data-src');

            if (title && link) {
                fonts.push({
                    title,
                    link,
                    image: img
                });
            }
        });

        // Fallback if specific containers aren't matched
        if (fonts.length === 0) {
            $('a').each((i, element) => {
                if (fonts.length >= 5) return;
                const href = $(element).attr('href');
                const text = $(element).text().trim();
                
                if (href && href.includes('font.akasa.lk') && text.length > 3 && !href.includes('/page/')) {
                    if (!fonts.some(f => f.link === href)) {
                        fonts.push({
                            title: text,
                            link: href
                        });
                    }
                }
            });
        }

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        if (fonts.length === 0) {
            return reply(`❌ *No fonts found for:* "${query}"`);
        }

        let resultText = `🔤 *FONT AKASA SEARCH RESULTS:* "${query}"\n\n`;

        fonts.forEach((font, index) => {
            resultText += `*${index + 1}. ${font.title}*\n`;
            resultText += `🔗 *Link:* \`${font.link}\`\n\n`;
        });

        resultText += `*⚡ Powered by ZETA MD*`;
        return reply(resultText);

    } catch (error) {
        console.error('FontAkasa plugin error:', error);
        return reply(`❌ *Failed to fetch search results from font.akasa.lk.*`);
    }
});

