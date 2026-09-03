// plugins/goodreadsall.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

cmd({
    pattern: 'goodreadsall',
    desc: 'Scrape multiple pages of quotes from Goodreads by tag',
    category: 'search',
    react: '📚',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const inputArg = args[0] ? args[0].toLowerCase() : 'wisdom';
        let targetTag = inputArg;
        
        // If user types 'all', we default to 'life' or a popular tag and increase page limit
        if (inputArg === 'all') {
            targetTag = 'life';
        }

        const loading = await reply(`*🔎 Scraping multiple pages of Goodreads quotes for tag "${targetTag}" (Please wait)...*`);

        let allQuotes = [];
        const pagesToScrape = (inputArg === 'all') ? 5 : 3; // 'all' සඳහා වැඩිපුර පිටු ස්කෑන් කරයි

        for (let page = 1; page <= pagesToScrape; page++) {
            let url = `https://www.goodreads.com/quotes/tag/${targetTag}`;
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

                        // Duplicate වැළැක්වීම සඳහා පරීක්ෂා කිරීම
                        if (!allQuotes.some(q => q.quote === quoteText)) {
                            allQuotes.push({
                                quote: quoteText,
                                author: author,
                                book: bookTitle,
                                likes: likes
                            });
                        }
                    }
                });
            } catch (err) {
                console.log(`Error fetching page ${page}:`, err.message);
            }
        }

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        if (allQuotes.length === 0) {
            return reply(`❌ *No quotes found for tag:* "${targetTag}".`);
        }

        let resultText = `📚 *GOODREADS ALL QUOTES* [Tag: #${targetTag}] 📚\n\n`;

        // WhatsApp අක්ෂර සීමාව පාලනය කිරීමට උපරිම quotes 20ක් පෙන්වයි
        const displayLimit = 20;
        allQuotes.slice(0, displayLimit).forEach((q, idx) => {
            resultText += `*${idx + 1}.* "${q.quote}"\n`;
            resultText += `👤 *Author:* ${q.author}\n`;
            if (q.book) resultText += `📖 *Book:* ${q.book}\n`;
            if (q.likes > 0) resultText += `❤️ *Likes:* ${q.likes}\n`;
            resultText += `\n-----------------------------------\n\n`;
        });

        resultText += `*Successfully Scraped:* ${allQuotes.length} total quotes (Showing first ${Math.min(allQuotes.length, displayLimit)})\n`;
        resultText += `*⚡ Powered by ZETA MD*`;
        
        return reply(resultText);

    } catch (error) {
        console.error('GoodreadsAll plugin error:', error);
        return reply(`❌ *Failed to scrape quotes from Goodreads. Bot console එක පරීක්ෂා කරන්න.*`);
    }
});
