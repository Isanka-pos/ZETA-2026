// plugins/news.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ===== Bold Font Functions =====
const bold = {
    text: (text) => {
        const map = {
            'A': '𝐀', 'B': '𝐁', 'C': '𝐂', 'D': '𝐃', 'E': '𝐄', 'F': '𝐅', 'G': '𝐆',
            'H': '𝐇', 'I': '𝐈', 'J': '𝐉', 'K': '𝐊', 'L': '𝐋', 'M': '𝐌', 'N': '𝐍',
            'O': '𝐎', 'P': '𝐏', 'Q': '𝐐', 'R': '𝐑', 'S': '𝐒', 'T': '𝐓', 'U': '𝐔',
            'V': '𝐕', 'W': '𝐖', 'X': '𝐗', 'Y': '𝐘', 'Z': '𝐙',
            'a': '𝐚', 'b': '𝐛', 'c': '𝐜', 'd': '𝐝', 'e': '𝐞', 'f': '𝐟', 'g': '𝐠',
            'h': '𝐡', 'i': '𝐢', 'j': '𝐣', 'k': '𝐤', 'l': '𝐥', 'm': '𝐦', 'n': '𝐧',
            'o': '𝐨', 'p': '𝐩', 'q': '𝐪', 'r': '𝐫', 's': '𝐬', 't': '𝐭', 'u': '𝐮',
            'v': '𝐯', 'w': '𝐰', 'x': '𝐱', 'y': '𝐲', 'z': '𝐳',
            '0': '𝟎', '1': '𝟏', '2': '𝟐', '3': '𝟑', '4': '𝟒',
            '5': '𝟓', '6': '𝟔', '7': '𝟕', '8': '𝟖', '9': '𝟗'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    italic: (text) => {
        const map = {
            'A': '𝑨', 'B': '𝑩', 'C': '𝑪', 'D': '𝑫', 'E': '𝑬', 'F': '𝑭', 'G': '𝑮',
            'H': '𝑯', 'I': '𝑰', 'J': '𝑱', 'K': '𝑲', 'L': '𝑳', 'M': '𝑴', 'N': '𝑵',
            'O': '𝑶', 'P': '𝑷', 'Q': '𝑸', 'R': '𝑹', 'S': '𝑺', 'T': '𝑻', 'U': '𝑼',
            'V': '𝑽', 'W': '𝑾', 'X': '𝑿', 'Y': '𝒀', 'Z': '𝒁',
            'a': '𝒂', 'b': '𝒃', 'c': '𝒄', 'd': '𝒅', 'e': '𝒆', 'f': '𝒇', 'g': '𝒈',
            'h': '𝒉', 'i': '𝒊', 'j': '𝒋', 'k': '𝒌', 'l': '𝒍', 'm': '𝒎', 'n': '𝒏',
            'o': '𝒐', 'p': '𝒑', 'q': '𝒒', 'r': '𝒓', 's': '𝒔', 't': '𝒕', 'u': '𝒖',
            'v': '𝒗', 'w': '𝒘', 'x': '𝒙', 'y': '𝒚', 'z': '𝒛'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    double: (text) => {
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

// ===== API Configuration =====
const BASE_URL = 'https://news.furo.lk/api/news';

// ===== Helper Functions =====
function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    try {
        const date = new Date(dateStr);
        return date.toLocaleString('si-LK', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (_) {
        return dateStr;
    }
}

function truncateText(text, maxLen = 150) {
    if (!text) return '';
    if (text.length <= maxLen) return text;
    return text.substring(0, maxLen) + '...';
}

// ============================================
// 📝 COMMAND: .NEWS
// ============================================
cmd({
    pattern: 'fnews',
    desc: 'Get latest Sri Lankan news',
    category: 'utility',
    react: '📰',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').toLowerCase().trim();

        // ===== Help =====
        if (!query || query === 'help') {
            return reply(`📰 ${bold.text('FLASHBOARD NEWS')}

${bold.text('Usage:')}
${bold.text(prefix + 'news local')}    - ${bold.italic('Local news')}
${bold.text(prefix + 'news foreign')}  - ${bold.italic('Foreign news')}
${bold.text(prefix + 'news all')}      - ${bold.italic('All news')}
${bold.text(prefix + 'news')}          - ${bold.italic('All news (default)')}

${bold.text('Example:')}
${bold.italic(prefix + 'news local')}
${bold.italic(prefix + 'news foreign')}
${bold.italic(prefix + 'news all 5')}  - ${bold.italic('Limit 5 news')}

⚡ ${bold.italic('Powered by ZETA MD')}`);
        }

        // ===== Parse query =====
        let category = 'all';
        let limit = 10;
        const parts = query.split(' ');
        
        // Check for category
        if (['local', 'foreign', 'all'].includes(parts[0])) {
            category = parts[0];
            if (parts.length > 1 && !isNaN(parts[1])) {
                limit = Math.min(parseInt(parts[1]), 20);
            }
        } else if (!isNaN(parts[0])) {
            limit = Math.min(parseInt(parts[0]), 20);
        } else {
            // If not recognized, treat as custom search
            category = 'all';
        }

        // ===== Show loading =====
        const loading = await reply(`📰 ${bold.italic('Fetching news...')}
📌 ${bold.text(category.toUpperCase())}
📦 ${bold.double(String(limit))} ${bold.text('results')}`);

        // ===== Build API URL =====
        let url = `${BASE_URL}?limit=${limit}&language=sin`;
        if (category !== 'all') {
            url += `&category=${category}`;
        }

        // ===== Call API =====
        const res = await axios.get(url, {
            timeout: 15000,
            validateStatus: () => true,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json',
            },
        });

        // ===== Check response =====
        if (res.status !== 200 || !res.data) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = res.data;
        const newsList = data.data || data.articles || data.news || [];

        if (!newsList.length) {
            return reply(`📰 ${bold.text('No news found')}
💡 ${bold.italic('Try again later')}`);
        }

        // ===== Delete loading =====
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        // ===== Send news with image =====
        const news = newsList[0];
        const title = news.title || 'No Title';
        const content = truncateText(news.content || news.description || '', 200);
        const image = news.image || news.thumbnail || news.image_url || null;
        const categoryLabel = news.category || category;
        const views = news.views || news.read_count || 0;
        const likes = news.likes || news.reactions || 0;
        const date = formatDate(news.created_at || news.published_at || news.date);

        // ===== Build caption =====
        const caption = `📰 ${bold.text('FLASHBOARD NEWS')}

${bold.text('📌')} ${bold.text(title)}

${bold.italic(content)}

🏷️ ${bold.text('Category')} › ${bold.double(categoryLabel)}
👀 ${bold.text('Views')}   › ${bold.double(String(views))}
❤️ ${bold.text('Likes')}   › ${bold.double(String(likes))}
🕐 ${bold.text('Date')}    › ${bold.italic(date)}

📦 ${bold.double(String(newsList.length))} ${bold.text('news found')}

⚡ ${bold.italic('Powered by ZETA MD')}`;

        // ===== Send with image if available =====
        if (image && /^https?:\/\//i.test(image)) {
            try {
                await conn.sendMessage(
                    from,
                    { image: { url: image }, caption },
                    { quoted: mek }
                );
            } catch (_) {
                await reply(caption);
            }
        } else {
            await reply(caption);
        }

        // ===== Send remaining news as list =====
        if (newsList.length > 1) {
            let list = `📰 ${bold.text('MORE NEWS')}\n\n`;
            newsList.slice(1, 6).forEach((item, i) => {
                const t = item.title || 'No Title';
                const cat = item.category || 'General';
                list += `${bold.double(String(i + 2))}. ${bold.text(t.substring(0, 50))}${t.length > 50 ? '...' : ''}\n`;
                list += `   🏷️ ${bold.italic(cat)}\n\n`;
            });

            if (newsList.length > 6) {
                list += `📦 ${bold.double(String(newsList.length - 6))} ${bold.text('more news available')}\n`;
                list += `💡 ${bold.italic('Use .news ' + category + ' ' + Math.min(limit + 10, 20))}`;
            }

            list += `\n\n⚡ ${bold.italic('Powered by ZETA MD')}`;
            await reply(list);
        }

        // ===== React =====
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

    } catch (error) {
        console.error('❌ NEWS ERROR:', error);
        
        const errText = `❌ ${bold.text('News fetch failed')}

\`${error.message}\`

💡 ${bold.italic('Try again later')}
⚡ ${bold.italic('Powered by ZETA MD')}`;

        try {
            await conn.sendMessage(from, { text: errText, edit: loading?.key });
        } catch (_) {
            await reply(errText);
        }
        
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
    }
});
