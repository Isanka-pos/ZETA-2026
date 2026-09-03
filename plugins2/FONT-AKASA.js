// plugins/fontakasa.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

cmd({
    pattern: 'fontakasa',
    desc: 'Search fonts from font.akasa.lk with full details and download links',
    category: 'download',
    react: '🔤',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const query = args.join(' ').trim();

        if (!query) {
            const helpText = `🔤 *FONT AKASA SEARCH & SCRAPER* 🔤\n\n*🔹 Usage:*\n• \`.fontakasa <font name>\`\n\n*🔹 Example:*\n• \`.fontakasa gemunu\`\n\n*⚡ Powered by ZETA MD*`;
            return reply(helpText);
        }

        const loading = await reply(`*🔎 Scraping font.akasa.lk for "${query}"...*`);

        const searchUrl = `https://font.akasa.lk/?s=${encodeURIComponent(query)}`;
        const response = await axios.get(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 30000
        });

        const $ = cheerio.load(response.data);
        const fontLinks = [];

        // Filter out utility pages (like submit, how-to, tools, authors, news) and find actual font post links
        $('a').each((i, element) => {
            const href = $(element).attr('href');
            const text = $(element).text().trim();

            if (href && href.startsWith('https://font.akasa.lk/') && text.length > 2) {
                // Exclude system/category listing links
                const lowerHref = href.toLowerCase();
                const isSystemPage = ['/submit', '/how-to', '/tools', '/authors', '/news', '/page/', '/category/', '/tag/'].some(sub => lowerHref.includes(sub));
                
                if (!isSystemPage && !fontLinks.includes(href) && href !== 'https://font.akasa.lk/') {
                    fontLinks.push(href);
                }
            }
        });

        if (fontLinks.length === 0) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *No font posts found for:* "${query}"`);
        }

        // Take the first matching font page to extract full details (Scraper logic)
        const targetFontUrl = fontLinks[0];
        const detailRes = await axios.get(targetFontUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 30000
        });

        const detail$ = cheerio.load(detailRes.data);
        
        let fontName = detail$('h1').first().text().trim() || query;
        let description = detail$('div.entry-content p, .post-content p').first().text().trim() || 'No description available.';
        
        // Extract download links
        const downloadLinks = [];
        detail$('a').each((i, el) => {
            const href = detail$(el).attr('href');
            const text = detail$(el).text().toLowerCase();
            if (href && (href.endsWith('.zip') || href.endsWith('.rar') || href.endsWith('.ttf') || href.endsWith('.otf') || text.includes('download'))) {
                if (!downloadLinks.includes(href)) {
                    downloadLinks.push(href);
                }
            }
        });

        // Extract preview image
        let previewImg = detail$('article img, .post-thumbnail img, .entry-content img').first().attr('src');

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        let resultText = `🔤 *FONT AKASA SCRAPER RESULT* 🔤\n\n`;
        resultText += `📌 *Name:* ${fontName}\n`;
        resultText += `🔗 *Page URL:* \`${targetFontUrl}\`\n\n`;
        resultText += `📝 *Description:* ${description.substring(0, 200)}...\n\n`;

        if (downloadLinks.length > 0) {
            resultText += `📥 *Download Links:*\n`;
            downloadLinks.slice(0, 3).forEach((link, idx) => {
                resultText += `• Link ${idx + 1}: \`${link}\`\n`;
            });
        } else {
            resultText += `📥 *Download Links:* Direct download links can be found on the web page.\n`;
        }

        resultText += `\n*⚡ Powered by ZETA MD*`;

        if (previewImg) {
            await conn.sendMessage(from, {
                image: { url: previewImg },
                caption: resultText
            }, { quoted: mek });
        } else {
            await reply(resultText);
        }

    } catch (error) {
        console.error('FontAkasa scraper error:', error);
        return reply(`❌ *Failed to scrape font data. Please try again.*`);
    }
});
