// plugins/hiru1.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = process.env.HIRU_API_URL || 'http://127.0.0.1:8000';

// ============================================
// ===== FANCY TEXT STYLES =====
// ============================================
const fancy = {
    bold: (text) => {
        const map = {
            'A': '𝐀', 'B': '𝐁', 'C': '𝐂', 'D': '𝐃', 'E': '𝐄', 'F': '𝐅', 'G': '𝐆',
            'H': '𝐇', 'I': '𝐈', 'J': '𝐉', 'K': '𝐊', 'L': '𝐋', 'M': '𝐌', 'N': '𝐍',
            'O': '𝐎', 'P': '𝐏', 'Q': '𝐐', 'R': '𝐑', 'S': '𝐒', 'T': '𝐓', 'U': '𝐔',
            'V': '𝐕', 'W': '𝐖', 'X': '𝐗', 'Y': '𝐘', 'Z': '𝐙',
            'a': '𝐚', 'b': '𝐛', 'c': '𝐜', 'd': '𝐝', 'e': '𝐞', 'f': '𝐟', 'g': '𝐠',
            'h': '𝐡', 'i': '𝐢', 'j': '𝐣', 'k': '𝐤', 'l': '𝐥', 'm': '𝐦', 'n': '𝐧',
            'o': '𝐨', 'p': '𝐩', 'q': '𝐪', 'r': '𝐫', 's': '𝐬', 't': '𝐭', 'u': '𝐮',
            'v': '𝐯', 'w': '𝐰', 'x': '𝐱', 'y': '𝐲', 'z': '𝐳'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    italic: (text) => {
        const map = {
            'A': '𝐴', 'B': '𝐵', 'C': '𝐶', 'D': '𝐷', 'E': '𝐸', 'F': '𝐹', 'G': '𝐺',
            'H': '𝐻', 'I': '𝐼', 'J': '𝐽', 'K': '𝐾', 'L': '𝐿', 'M': '𝑀', 'N': '𝑁',
            'O': '𝑂', 'P': '𝑃', 'Q': '𝑄', 'R': '𝑅', 'S': '𝑆', 'T': '𝑇', 'U': '𝑈',
            'V': '𝑉', 'W': '𝑊', 'X': '𝑋', 'Y': '𝑌', 'Z': '𝑍',
            'a': '𝑎', 'b': '𝑏', 'c': '𝑐', 'd': '𝑑', 'e': '𝑒', 'f': '𝑓', 'g': '𝑔',
            'h': 'ℎ', 'i': '𝑖', 'j': '𝑗', 'k': '𝑘', 'l': '𝑙', 'm': '𝑚', 'n': '𝑛',
            'o': '𝑜', 'p': '𝑝', 'q': '𝑞', 'r': '𝑟', 's': '𝑠', 't': '𝑡', 'u': '𝑢',
            'v': '𝑣', 'w': '𝑤', 'x': '𝑥', 'y': '𝑦', 'z': '𝑧'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    doubleStruck: (text) => {
        const map = {
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾',
            'H': 'ℍ', 'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ',
            'O': '𝕆', 'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌',
            'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ',
            '0': '𝟘', '1': '𝟙', '2': '𝟚', '3': '𝟛', '4': '𝟜',
            '5': '𝟝', '6': '𝟞', '7': '𝟟', '8': '𝟠', '9': '𝟡'
        };
        return text.split('').map(char => map[char] || char).join('');
    }
};

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function fetchNews(page = 1, limit = 10) {
    try {
        const url = `${API_BASE}/news?page=${page}&limit=${limit}`;
        const res = await axios.get(url, { timeout: 30000 });
        if (!res.data) throw new Error('No data received');
        return res.data;
    } catch (error) {
        throw new Error(`Failed to fetch news: ${error.message}`);
    }
}

async function fetchSingleNews(id) {
    try {
        const res = await axios.get(`${API_BASE}/news/${id}`, { timeout: 30000 });
        if (!res.data) throw new Error('No data received');
        return res.data;
    } catch (error) {
        throw new Error(`Failed to fetch article: ${error.message}`);
    }
}

async function searchNews(query, page = 1, limit = 10) {
    try {
        const url = `${API_BASE}/search?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`;
        const res = await axios.get(url, { timeout: 30000 });
        if (!res.data) throw new Error('No data received');
        return res.data;
    } catch (error) {
        throw new Error(`Search failed: ${error.message}`);
    }
}

async function getStats() {
    try {
        const res = await axios.get(`${API_BASE}/stats`, { timeout: 30000 });
        if (!res.data) throw new Error('No data received');
        return res.data;
    } catch (error) {
        throw new Error(`Failed to fetch stats: ${error.message}`);
    }
}

// ============================================
// ===== HELPERS =====
// ============================================

function getLanguageName(code) {
    const langs = { 'si': 'සිංහල', 'en': 'English', 'ta': 'தமிழ்', 'unknown': 'Unknown' };
    return langs[code] || code;
}

function truncateText(text, maxLength = 80) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + '...';
}

function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    try {
        const date = new Date(dateStr);
        return date.toLocaleDateString('si-LK', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    } catch {
        return dateStr;
    }
}

// ============================================
// ===== MAIN COMMAND: .hiru1 =====
// ============================================

cmd({
    pattern: 'hiru1',
    desc: 'Get latest Hiru News',
    category: 'news',
    react: '📰',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== FETCH NEWS LIST =====
        // ============================================
        if (!query) {
            const loading = await reply(`📰 ${fancy.italic('Fetching latest news...')}`);

            try {
                const data = await fetchNews(1, 10);

                if (!data.data || data.data.length === 0) {
                    return reply(`❌ ${fancy.bold('No news available')}\n\n${fancy.italic('Try again later.')}`);
                }

                const articles = data.data;

                let list = `📰 **${fancy.bold('HIRU NEWS - Latest')}**\n\n`;
                list += `📦 ${fancy.doubleStruck(String(data.total))} ${fancy.bold('articles available')}\n`;
                list += `📄 ${fancy.italic(`Page ${data.page} of ${data.pages}`)}\n\n`;

                articles.forEach((article, i) => {
                    const title = article.title || 'Untitled';
                    const shortTitle = truncateText(title, 60);
                    const lang = article.language === 'si' ? '🇱🇰' : article.language === 'en' ? '🇬🇧' : '🌐';
                    list += `${fancy.doubleStruck(String(i + 1))}. ${lang} ${fancy.italic(shortTitle)}\n`;
                });

                list += `\n📌 ${fancy.bold('Reply with number to read article')}\n`;
                list += `⏳ ${fancy.italic('3 min timeout')}\n\n`;
                list += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                // Send list with first article's image
                const firstImage = articles[0]?.image_url;
                if (firstImage) {
                    try {
                        await conn.sendMessage(from, {
                            image: { url: firstImage },
                            caption: list
                        }, { quoted: mek });
                    } catch (_) {
                        await reply(list);
                    }
                } else {
                    await reply(list);
                }

                // ============================================
                // ===== WAIT FOR REPLY NUMBER =====
                // ============================================
                const replyMsg = await new Promise((resolve) => {

                    let done = false;

                    const handler = (update) => {

                        const msg = update?.messages?.[0];

                        if (!msg) return;
                        if (msg.key?.remoteJid !== from) return;
                        if (msg.key?.fromMe) return;

                        const text =
                            msg.message?.conversation ||
                            msg.message?.extendedTextMessage?.text ||
                            '';

                        const trimmed = text.trim();
                        const num = parseInt(trimmed, 10);

                        if (!isNaN(num) && num >= 1 && num <= articles.length) {

                            done = true;

                            conn.ev.off('messages.upsert', handler);

                            resolve({ msg, num });
                        }
                    };

                    conn.ev.on('messages.upsert', handler);

                    setTimeout(() => {

                        if (done) return;

                        conn.ev.off('messages.upsert', handler);

                        resolve(null);

                    }, 180000); // 3 minutes
                });

                if (!replyMsg) return;

                // ============================================
                // ===== FETCH SELECTED ARTICLE =====
                // ============================================
                const selectedArticle = articles[replyMsg.num - 1];
                const articleLoading = await reply(`📰 ${fancy.italic('Fetching article...')}`);

                try {
                    const full = await fetchSingleNews(selectedArticle.id);

                    if (!full) {
                        return reply(`❌ ${fancy.bold('Article not found')}`);
                    }

                    const title = full.title || 'Untitled';
                    const content = full.content || full.summary || 'No content available';
                    const image = full.image_url || '';
                    const category = full.category || 'News';
                    const language = getLanguageName(full.language);
                    const date = formatDate(full.published_at);
                    const url = full.url || '';

                    const maxContentLength = 3000;
                    const truncatedContent = content.length > maxContentLength
                        ? content.slice(0, maxContentLength) + '...'
                        : content;

                    let caption = `📰 **${fancy.bold('HIRU NEWS')}**\n\n`;
                    caption += `📌 ${fancy.bold('ශීර්ෂය')}:\n${fancy.italic(title)}\n\n`;
                    caption += `📂 ${fancy.bold('වර්ගය')}: ${fancy.doubleStruck(category)}\n`;
                    caption += `🌐 ${fancy.bold('භාෂාව')}: ${fancy.doubleStruck(language)}\n`;
                    caption += `📅 ${fancy.bold('දිනය')}: ${fancy.doubleStruck(date)}\n\n`;
                    caption += `📝 ${fancy.bold('අන්තර්ගතය')}:\n${truncatedContent}\n\n`;
                    caption += `🔗 ${fancy.bold('මූලාශ්‍රය')}: ${url}\n\n`;
                    caption += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                    await conn.sendMessage(from, { delete: articleLoading.key }).catch(() => {});

                    if (image) {
                        try {
                            await conn.sendMessage(from, {
                                image: { url: image },
                                caption: caption
                            }, { quoted: mek });
                            return;
                        } catch (_) {}
                    }

                    await reply(caption);

                } catch (error) {
                    console.error('Article fetch error:', error);
                    await reply(`❌ ${fancy.bold('Error')}: ${error.message}`);
                }

            } catch (error) {
                console.error('News fetch error:', error);
                await reply(`❌ ${fancy.bold('Failed to fetch news')}\n\n${error.message}\n\n💡 ${fancy.italic('Make sure the API server is running.')}`);
            }
            return;
        }

        // ============================================
        // ===== SEARCH =====
        // ============================================
        const loading = await reply(`🔍 ${fancy.italic('Searching')}: ${fancy.bold(query)}`);

        try {
            const data = await searchNews(query, 1, 10);

            if (!data.data || data.data.length === 0) {
                return reply(`❌ ${fancy.bold('No results found')}\n💡 ${fancy.italic('Try different keywords')}`);
            }

            const articles = data.data;

            let list = `🔍 **${fancy.bold('HIRU NEWS - Search')}**\n\n`;
            list += `🔎 ${fancy.bold('Query')}: ${fancy.italic(query)}\n`;
            list += `📦 ${fancy.doubleStruck(String(data.total))} ${fancy.bold('results')}\n\n`;

            articles.forEach((article, i) => {
                const title = article.title || 'Untitled';
                const shortTitle = truncateText(title, 60);
                const lang = article.language === 'si' ? '🇱🇰' : article.language === 'en' ? '🇬🇧' : '🌐';
                list += `${fancy.doubleStruck(String(i + 1))}. ${lang} ${fancy.italic(shortTitle)}\n`;
            });

            list += `\n📌 ${fancy.bold('Reply with number to read article')}\n`;
            list += `⏳ ${fancy.italic('3 min timeout')}\n\n`;
            list += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            const firstImage = articles[0]?.image_url;
            if (firstImage) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: firstImage },
                        caption: list
                    }, { quoted: mek });
                } catch (_) {
                    await reply(list);
                }
            } else {
                await reply(list);
            }

            // ============================================
            // ===== WAIT FOR REPLY NUMBER =====
            // ============================================
            const replyMsg = await new Promise((resolve) => {

                let done = false;

                const handler = (update) => {

                    const msg = update?.messages?.[0];

                    if (!msg) return;
                    if (msg.key?.remoteJid !== from) return;
                    if (msg.key?.fromMe) return;

                    const text =
                        msg.message?.conversation ||
                        msg.message?.extendedTextMessage?.text ||
                        '';

                    const trimmed = text.trim();
                    const num = parseInt(trimmed, 10);

                    if (!isNaN(num) && num >= 1 && num <= articles.length) {

                        done = true;

                        conn.ev.off('messages.upsert', handler);

                        resolve({ msg, num });
                    }
                };

                conn.ev.on('messages.upsert', handler);

                setTimeout(() => {

                    if (done) return;

                    conn.ev.off('messages.upsert', handler);

                    resolve(null);

                }, 180000);
            });

            if (!replyMsg) return;

            // ============================================
            // ===== FETCH SELECTED ARTICLE =====
            // ============================================
            const selectedArticle = articles[replyMsg.num - 1];
            const articleLoading = await reply(`📰 ${fancy.italic('Fetching article...')}`);

            try {
                const full = await fetchSingleNews(selectedArticle.id);

                if (!full) {
                    return reply(`❌ ${fancy.bold('Article not found')}`);
                }

                const title = full.title || 'Untitled';
                const content = full.content || full.summary || 'No content available';
                const image = full.image_url || '';
                const category = full.category || 'News';
                const language = getLanguageName(full.language);
                const date = formatDate(full.published_at);
                const url = full.url || '';

                const maxContentLength = 3000;
                const truncatedContent = content.length > maxContentLength
                    ? content.slice(0, maxContentLength) + '...'
                    : content;

                let caption = `📰 **${fancy.bold('HIRU NEWS')}**\n\n`;
                caption += `📌 ${fancy.bold('ශීර්ෂය')}:\n${fancy.italic(title)}\n\n`;
                caption += `📂 ${fancy.bold('වර්ගය')}: ${fancy.doubleStruck(category)}\n`;
                caption += `🌐 ${fancy.bold('භාෂාව')}: ${fancy.doubleStruck(language)}\n`;
                caption += `📅 ${fancy.bold('දිනය')}: ${fancy.doubleStruck(date)}\n\n`;
                caption += `📝 ${fancy.bold('අන්තර්ගතය')}:\n${truncatedContent}\n\n`;
                caption += `🔗 ${fancy.bold('මූලාශ්‍රය')}: ${url}\n\n`;
                caption += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await conn.sendMessage(from, { delete: articleLoading.key }).catch(() => {});

                if (image) {
                    try {
                        await conn.sendMessage(from, {
                            image: { url: image },
                            caption: caption
                        }, { quoted: mek });
                        return;
                    } catch (_) {}
                }

                await reply(caption);

            } catch (error) {
                console.error('Article fetch error:', error);
                await reply(`❌ ${fancy.bold('Error')}: ${error.message}`);
            }

        } catch (error) {
            console.error('Search error:', error);
            await reply(`❌ ${fancy.bold('Search failed')}\n\n${error.message}`);
        }

    } catch (error) {
        console.error('❌ HIRU1 ERROR:', error);
        return reply(`❌ ${fancy.bold('Error')}: ${error.message}`);
    }
});

// ============================================
// ===== STATS COMMAND: .hirustats =====
// ============================================

cmd({
    pattern: 'hirustats',
    desc: 'Get Hiru News statistics',
    category: 'news',
    react: '📊',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        const loading = await reply(`📊 ${fancy.italic('Fetching statistics...')}`);

        const stats = await getStats();

        let message = `📊 **${fancy.bold('HIRU NEWS STATISTICS')}**\n\n`;
        message += `📰 ${fancy.bold('Total Articles')}: ${fancy.doubleStruck(String(stats.total_articles))}\n\n`;

        if (stats.languages && stats.languages.length > 0) {
            message += `🌐 ${fancy.bold('Languages')}:\n`;
            stats.languages.forEach(lang => {
                message += `   ${getLanguageName(lang.language)}: ${fancy.doubleStruck(String(lang.count))}\n`;
            });
            message += `\n`;
        }

        if (stats.categories && stats.categories.length > 0) {
            message += `📂 ${fancy.bold('Top Categories')}:\n`;
            stats.categories.slice(0, 10).forEach(cat => {
                if (cat.category) {
                    message += `   ${fancy.italic(cat.category)}: ${fancy.doubleStruck(String(cat.count))}\n`;
                }
            });
        }

        message += `\n⚡ ${fancy.italic('Powered by ZETA MD')}`;

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        await reply(message);

    } catch (error) {
        console.error('Stats error:', error);
        await reply(`❌ ${fancy.bold('Failed to fetch stats')}\n\n${error.message}`);
    }
});
