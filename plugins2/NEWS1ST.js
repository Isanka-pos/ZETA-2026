// plugins/news4.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

// News categories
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

// Newsfirst URL
const baseUrl = 'https://sinhala.newsfirst.lk';

// News data fetch කරන function එක
async function fetchNews(category = 'latest', limit = 5) {
    try {
        console.log(`📰 ${category} news fetch කරමින්...`);
        
        let url = baseUrl;
        
        // Category අනුව URL එක හදන්න
        if (category && category !== 'latest' && category !== 'all') {
            const categoryPath = categories[category] || category;
            url = `${baseUrl}/${categoryPath}`;
        }
        
        const response = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'si-LK,si;q=0.9,en;q=0.8',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1'
            },
            timeout: 30000
        });
        
        const $ = cheerio.load(response.data);
        
        const newsItems = [];
        const seenUrls = new Set();
        
        // විවිධ selectors try කරන්න
        const selectors = [
            '.news-item',
            '.article-item',
            '.news-card',
            '.post-item',
            '.story-item',
            '.latest-news-item',
            '.news-list-item',
            '.article',
            '.post',
            '.news-block',
            '.news-content',
            '.main-news'
        ];
        
        let newsElements = [];
        
        // Selectors loop කරලා elements හොයන්න
        for (const selector of selectors) {
            const elements = $(selector);
            if (elements.length > 0) {
                newsElements = elements;
                console.log(`✓ Selector එක හමු විය: ${selector} (${elements.length} items)`);
                break;
            }
        }
        
        // Direct selectors වලින් හමු නොවුනොත්
        if (newsElements.length === 0) {
            // Article links හොයන්න
            $('a').each((i, elem) => {
                const href = $(elem).attr('href');
                const text = $(elem).text().trim();
                
                if (href && text && href.includes('/') && text.length > 30) {
                    // News article වගේ link එකක්ද කියා check කරන්න
                    const isNewsLink = /^\/(latest-news|local-news|political-news|world-news|sports-news|business-news|entertainment-news|news)\//.test(href) ||
                                      /\/(\d{4})\/(\d{2})\//.test(href) ||
                                      /news|article|story/i.test(href);
                    
                    if (isNewsLink && !seenUrls.has(href)) {
                        seenUrls.add(href);
                        
                        // Parent element එක ගන්න
                        const parent = $(elem).parent();
                        const grandParent = parent.parent();
                        
                        // Image එක හොයන්න
                        let imageUrl = '';
                        const imgInParent = parent.find('img').first();
                        const imgInGrandParent = grandParent.find('img').first();
                        
                        if (imgInParent.length > 0) {
                            imageUrl = imgInParent.attr('src') || imgInParent.attr('data-src') || '';
                        } else if (imgInGrandParent.length > 0) {
                            imageUrl = imgInGrandParent.attr('src') || imgInGrandParent.attr('data-src') || '';
                        }
                        
                        if (imageUrl && !imageUrl.startsWith('http')) {
                            imageUrl = `${baseUrl}${imageUrl}`;
                        }
                        
                        newsItems.push({
                            title: text,
                            url: href.startsWith('http') ? href : `${baseUrl}${href}`,
                            image: imageUrl,
                            date: '',
                            description: ''
                        });
                    }
                }
            });
        } else {
            // News elements process කරන්න
            for (let i = 0; i < newsElements.length; i++) {
                const elem = newsElements[i];
                const $elem = $(elem);
                
                // Link එක හොයන්න
                let link = $elem.attr('href');
                if (!link) {
                    const linkElem = $elem.find('a').first();
                    link = linkElem.attr('href');
                }
                
                if (!link || seenUrls.has(link)) continue;
                seenUrls.add(link);
                
                // Full URL එක හදන්න
                const fullUrl = link.startsWith('http') ? link : `${baseUrl}${link}`;
                
                // Title එක හොයන්න
                let title = '';
                const titleSelectors = [
                    '.news-title', '.article-title', '.post-title', 
                    '.story-title', 'h2', 'h3', 'h4', '.title', '.heading'
                ];
                
                for (const titleSelector of titleSelectors) {
                    const titleElem = $elem.find(titleSelector).first();
                    if (titleElem.length > 0) {
                        title = titleElem.text().trim();
                        if (title && title.length > 20) break;
                    }
                }
                
                if (!title) {
                    title = $elem.text().trim();
                }
                
                // Image එක හොයන්න
                let imageUrl = '';
                const imgElem = $elem.find('img').first();
                if (imgElem.length > 0) {
                    imageUrl = imgElem.attr('src') || imgElem.attr('data-src') || '';
                    
                    if (imageUrl && !imageUrl.startsWith('http')) {
                        imageUrl = `${baseUrl}${imageUrl}`;
                    }
                }
                
                // Date එක හොයන්න
                let date = '';
                const dateSelectors = ['.date', '.time', '.post-date', '.news-date', 'time', '.published'];
                for (const dateSelector of dateSelectors) {
                    const dateElem = $elem.find(dateSelector).first();
                    if (dateElem.length > 0) {
                        date = dateElem.text().trim();
                        if (date) break;
                    }
                }
                
                // Description එක හොයන්න
                let description = '';
                const descSelectors = ['.excerpt', '.description', '.summary', '.news-content', 'p'];
                for (const descSelector of descSelectors) {
                    const descElem = $elem.find(descSelector).first();
                    if (descElem.length > 0) {
                        description = descElem.text().trim();
                        if (description && description.length > 10) break;
                    }
                }
                
                if (title && title.length > 20) {
                    newsItems.push({
                        title: title,
                        url: fullUrl,
                        image: imageUrl,
                        date: date,
                        description: description,
                        category: category
                    });
                }
            }
        }
        
        // Duplicate remove කරන්න
        const uniqueNews = [];
        const uniqueUrls = new Set();
        
        for (const item of newsItems) {
            if (!uniqueUrls.has(item.url)) {
                uniqueUrls.add(item.url);
                uniqueNews.push(item);
            }
        }
        
        // Limit එකට cut කරන්න
        const finalNews = uniqueNews.slice(0, limit);
        
        console.log(`✓ ${finalNews.length} news items හමු විය`);
        return finalNews;
        
    } catch (error) {
        console.error('News fetch error:', error.message);
        throw error;
    }
}

// Full article fetch කරන function එක
async function fetchFullArticle(url) {
    try {
        console.log(`📄 Article fetch කරමින්: ${url}`);
        
        const response = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'si-LK,si;q=0.9,en;q=0.8'
            },
            timeout: 30000
        });
        
        const $ = cheerio.load(response.data);
        
        // Title එක
        let title = $('h1').first().text().trim();
        if (!title) {
            title = $('.article-title').text().trim() || $('.post-title').text().trim();
        }
        
        // Image එක
        let image = '';
        const ogImage = $('meta[property="og:image"]').attr('content');
        if (ogImage) {
            image = ogImage;
        } else {
            const img = $('.article-image img, .post-image img, article img').first();
            if (img.length > 0) {
                image = img.attr('src') || img.attr('data-src') || '';
                if (image && !image.startsWith('http')) {
                    image = `${baseUrl}${image}`;
                }
            }
        }
        
        // Content එක
        let content = '';
        const contentSelectors = [
            '.article-content',
            '.post-content',
            '.news-content',
            '.article-body',
            '.story-content',
            'article'
        ];
        
        for (const selector of contentSelectors) {
            const contentElem = $(selector).first();
            if (contentElem.length > 0) {
                content = contentElem.text().trim();
                if (content && content.length > 100) break;
            }
        }
        
        if (!content) {
            const paragraphs = [];
            $('p').each((i, elem) => {
                const text = $(elem).text().trim();
                if (text.length > 30) {
                    paragraphs.push(text);
                }
            });
            content = paragraphs.join('\n\n');
        }
        
        return {
            title: title,
            image: image,
            content: content,
            url: url
        };
        
    } catch (error) {
        console.error('Article fetch error:', error.message);
        return null;
    }
}

// News message format කරන function එක
function formatNewsMessage(news, index, total) {
    let message = '';
    
    message += `📰 *${news.title}*\n`;
    message += `━━━━━━━━━━━━━━━━━━\n`;
    
    if (news.date) {
        message += `📅 *දිනය:* ${news.date}\n`;
    }
    
    if (news.description && news.description.length > 0) {
        const desc = news.description.length > 200 ? 
                    news.description.substring(0, 200) + '...' : 
                    news.description;
        message += `📝 *විස්තරය:* ${desc}\n`;
    }
    
    message += `━━━━━━━━━━━━━━━━━━\n`;
    message += `🔗 *Link:* ${news.url}\n`;
    message += `📊 *${index + 1}/${total}*`;
    
    return message;
}

// Category list එක format කරන්න
function getCategoryList() {
    let text = `📂 *Categories:*\n`;
    text += `━━━━━━━━━━━━━━━━━━\n`;
    text += `• latest - අලුත්ම පුවත්\n`;
    text += `• local - දේශීය පුවත්\n`;
    text += `• politics - දේශපාලන\n`;
    text += `• world - ලෝක පුවත්\n`;
    text += `• sports - ක්‍රීඩා\n`;
    text += `• business - ව්‍යාපාර\n`;
    text += `• entertainment - විනෝදාස්වාදය\n`;
    text += `• all - සියල්ල\n`;
    return text;
}

// MAIN NEWS COMMAND - .news4
cmd({
    pattern: 'news4',
    desc: 'Get Sinhala News from Newsfirst',
    category: 'news',
    react: '📰',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        // No arguments - Help show කරන්න
        if (!q) {
            let helpText = `📰 *NEWSFIRST SINHALA NEWS*\n\n`;
            helpText += `*භාවිතය:*\n`;
            helpText += `.news4 [category] [limit]\n\n`;
            helpText += `*Examples:*\n`;
            helpText += `• .news4\n`;
            helpText += `• .news4 latest\n`;
            helpText += `• .news4 politics 3\n`;
            helpText += `• .news4 sports 5\n`;
            helpText += `• .news4 local 10\n\n`;
            helpText += getCategoryList();
            helpText += `\n📌 *Default:* latest 5\n`;
            helpText += `⚡ *Powered by ZETA MD*`;
            
            return reply(helpText);
        }
        
        // Arguments parse කරන්න
        const parts = q.trim().split(/\s+/);
        let category = 'latest';
        let limit = 5;
        
        // Category එක හොයන්න
        for (const part of parts) {
            if (categories[part.toLowerCase()]) {
                category = part.toLowerCase();
                break;
            }
        }
        
        // Limit එක හොයන්න
        for (const part of parts) {
            if (/^\d+$/.test(part)) {
                limit = parseInt(part);
                if (limit > 10) limit = 10;
                if (limit < 1) limit = 1;
            }
        }
        
        // Special commands
        if (parts.includes('help') || parts.includes('?')) {
            let helpText = `📰 *NEWSFIRST SINHALA NEWS*\n\n`;
            helpText += `*භාවිතය:*\n`;
            helpText += `.news4 [category] [limit]\n\n`;
            helpText += getCategoryList();
            return reply(helpText);
        }
        
        // Initial message
        const categoryName = category === 'all' ? 'සියලුම' : 
                            category === 'latest' ? 'අලුත්ම' :
                            category === 'local' ? 'දේශීය' :
                            category === 'politics' ? 'දේශපාලන' :
                            category === 'world' ? 'ලෝක' :
                            category === 'sports' ? 'ක්‍රීඩා' :
                            category === 'business' ? 'ව්‍යාපාර' :
                            category === 'entertainment' ? 'විනෝදාස්වාද' : category;
        
        await reply(`📰 *${categoryName} පුවත් ලබා ගනිමින්...*\n\n` +
                   `🔢 *Limit:* ${limit}\n` +
                   `⏳ *කරුණාකර රැඳී සිටින්න...*`);
        
        // News fetch කරන්න
        const newsItems = await fetchNews(category, limit);
        
        if (newsItems.length === 0) {
            return reply(`❌ *පුවත් හමු නොවීය!*\n\n` +
                        `කරුණාකර වෙනත් category එකක් try කරන්න.\n\n` +
                        getCategoryList());
        }
        
        // News items එවන්න
        for (let i = 0; i < newsItems.length; i++) {
            const news = newsItems[i];
            
            // Image එකක් තියෙනවා නම් ඒකත් එක්ක එවන්න
            if (news.image && news.image.length > 0) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: news.image },
                        caption: formatNewsMessage(news, i, newsItems.length)
                    });
                } catch (imgError) {
                    // Image send fail වුනොත් text only එවන්න
                    await reply(formatNewsMessage(news, i, newsItems.length));
                }
            } else {
                await reply(formatNewsMessage(news, i, newsItems.length));
            }
            
            // Delay එකක් දාන්න
            if (i < newsItems.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 1500));
            }
        }
        
        // Complete message
        await reply(`✅ *පුවත් ලබා ගැනීම සම්පූර්ණයි!*\n\n` +
                   `📊 *මුළු පුවත්:* ${newsItems.length}\n` +
                   `📂 *Category:* ${categoryName}\n\n` +
                   `⚡ *Powered by ZETA MD*`);
        
    } catch (error) {
        console.error('News command error:', error);
        await reply(`❌ *පුවත් ලබා ගැනීමට නොහැකි විය!*\n\n` +
                    `⚠️ *Error:* ${error.message}\n\n` +
                    `කරුණාකර නැවත උත්සාහ කරන්න.`);
    }
});
