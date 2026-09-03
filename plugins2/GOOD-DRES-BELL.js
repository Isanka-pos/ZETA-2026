// plugins/goodreadsall.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

cmd({
    pattern: 'goodreadsall',
    desc: 'Scrape multiple quotes from Goodreads by tag',
    category: 'search',
    react: '📚',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const tag = args[0] ? args[0].toLowerCase() : 'wisdom';
        const maxPages = 2; // ඔබට අවශ්‍ය නම් පිටු ගණන වැඩි කරගත හැක (පිටුවකට quotes 30ක් පමණ පෙන්වයි)

        const loading = await reply(`*🔎 Scraping Goodreads quotes for tag "${tag}" (Please wait)...*`);

        let allQuotes = [];

        for (let page = 1; page <= maxPages; page++) {
            let url = `https://www.goodreads.com/quotes/tag/${tag}`;
            if (page > 1) {
                url += `?page=${page}`;
            }

            try {
                const response = await axios.get(url, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                    },
                    timeout: 30000
                });

                const $ = cheerio.load(response.data);

                $('.quote').each((i, element) => {
                    const quoteTextElem = $(element).find('div.quoteText');
                    if (quoteTextElem.length) {
                        let fullText = quoteTextElem.text().trim();
                        let quoteText = fullText;
                        
                        if (fullText.includes('―')) {
                            quoteText = fullText.split('―')[0].trim();
                        }
                        quoteText = quoteText.replace(/^["“]|["”]$/g, '').trim();

                        const authorElem = quoteTextElem.find('a.authorOrTitle');
                        const author = authorElem.length ? authorElem.text().trim() : 'Unknown';

                        const bookElem = quoteTextElem.find('a.authorOrTitle[href*="/book/show/"]');
                        const bookTitle = bookElem.length ? bookElem.text().trim() : null;

                        const likesElem = $(element).find('a.smallText[href*="/likes"]');
                        let likes = 0;
                        if (likesElem.length) {
                            const match = likesElem.text().match(/(\d+)/);
                            if (match) likes = parseInt(match[1]);
                        }

                        allQuotes.push({
                            quote: quoteText,
                            author: author,
                            book: bookTitle,
                            likes: likes
                        });
                    }
                });
            } catch (err) {
                console.log(`Error fetching page ${page}:`, err.message);
            }
        }

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        if (allQuotes.length === 0) {
            return reply(`❌ *No quotes found for tag:* "${tag}". Try tags like: life, love, wisdom, success, happiness.`);
        }

        // WhatsApp පණිවිඩයක අක්ෂර සීමාව (limit) පාලනය කිරීමට එක වර quotes 15ක් පෙන්වීමට සකස් කළ හැක, 
        // නැතහොත් කොටස් වශයෙන් යැවිය හැක. මෙහිදී පළමු quotes 15 පෙන්වයි.
        let resultText = `📚 *GOODREADS ALL QUOTES* [Tag: #${tag}] 📚\n\n`;

        allQuotes.slice(0, 15).forEach((q, idx) => {
            resultText += `*${idx + 1}.* "${q.quote}"\n`;
            resultText += `👤 *Author:* ${q.author}\n`;
            if (q.book) resultText += `📖 *Book:* ${q.book}\n`;
            if (q.likes > 0) resultText += `❤️ *Likes:* ${q.likes}\n`;
            resultText += `\n-----------------------------------\n\n`;
        });

        resultText += `*Total Found:* ${allQuotes.length} quotes\n`;
        resultText += `*⚡ Powered by ZETA MD*`;
        
        return reply(resultText);

    } catch (error) {
        console.error('GoodreadsAll plugin error:', error);
        return reply(`❌ *Failed to scrape quotes from Goodreads.*`);
    }
});

