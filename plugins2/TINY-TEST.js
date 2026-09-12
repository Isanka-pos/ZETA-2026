// plugins/tiny.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_ENDPOINT = 'https://tinyurl.com/api-create.php';
const HOME_URL = 'https://tinyurl.com/';
const MAX_RETRIES = 3;
const REQUEST_TIMEOUT = 15000;
const DELAY_BETWEEN = 800;

const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36'
};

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
    },
    mono: (text) => {
        return `\`${text}\``;
    },
    underline: (text) => {
        return `__${text}__`;
    }
};

// ============================================
// ===== HELPERS =====
// ============================================

function extractUrls(text) {
    if (!text) return [];
    const urlRegex = /https?:\/\/[^\s<>"'\)]+/gi;
    const matches = text.match(urlRegex) || [];
    return [...new Set(matches)];
}

function validateUrl(url) {
    if (!url) return false;
    if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
}

function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================
// ===== TINYURL SHORTENER CLASS =====
// ============================================

// Method 1: Official API endpoint (no scraping needed)
async function shortenViaApi(longUrl) {
    try {
        const res = await axios.get(API_ENDPOINT, {
            params: { url: longUrl },
            headers: HEADERS,
            timeout: REQUEST_TIMEOUT
        });

        const result = (res.data || '').toString().trim();

        if (res.status === 200 && result.startsWith('http')) {
            return result;
        }
    } catch (error) {
        console.log('API method failed:', error.message);
    }
    return null;
}

// Method 2: Homepage form scraping (fallback)
async function shortenViaScraping(longUrl, customAlias = null) {
    try {
        // Step 1: Get homepage for CSRF/token
        const homeRes = await axios.get(HOME_URL, {
            headers: HEADERS,
            timeout: REQUEST_TIMEOUT
        });

        // Extract hidden form fields
        const hidden = {};
        const hiddenRegex = /<input[^>]+name="([^"]+)"[^>]+value="([^"]*)"/g;
        let match;
        while ((match = hiddenRegex.exec(homeRes.data)) !== null) {
            if (match[1] !== 'url') {
                hidden[match[1]] = match[2];
            }
        }

        // Step 2: POST the form
        const payload = new URLSearchParams();
        payload.append('url', longUrl);
        payload.append('submit', 'Make TinyURL!');
        if (customAlias) {
            payload.append('alias', customAlias);
        }
        Object.keys(hidden).forEach(key => {
            payload.append(key, hidden[key]);
        });

        const postRes = await axios.post(HOME_URL, payload.toString(), {
            headers: {
                ...HEADERS,
                'Content-Type': 'application/x-www-form-urlencoded',
                'Referer': HOME_URL
            },
            timeout: REQUEST_TIMEOUT,
            maxRedirects: 5
        });

        // Step 3: Extract short URL from response
        const urlMatch = postRes.data.match(/(https?:\/\/tinyurl\.com\/[A-Za-z0-9_-]+)/);
        if (urlMatch) {
            return urlMatch[1];
        }
    } catch (error) {
        console.log('Scraping method failed:', error.message);
    }
    return null;
}

// Main shorten function
async function shorten(longUrl, customAlias = null) {
    // If custom alias, use scraping method (API doesn't support alias)
    if (customAlias) {
        const result = await shortenViaScraping(longUrl, customAlias);
        if (result) return result;
        throw new Error('Custom alias එක ගැනීමට නොහැකි වුනා (බොහෝවිට අරගෙන තියෙනවා)');
    }

    // Try API first, then fall back to scraping
    const result = await shortenViaApi(longUrl) || await shortenViaScraping(longUrl);
    if (result) return result;
    throw new Error('URL එක shorten කිරීමට නොහැකි වුනා');
}

// ============================================
// ===== MAIN COMMAND: .tiny =====
// ============================================

cmd({
    pattern: 'tiny',
    desc: 'Shorten long URLs using TinyURL',
    category: 'tools',
    react: '🔗',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '';

        // ============================================
        // ===== PARSE ARGS =====
        // ============================================
        let longUrl = '';
        let customAlias = null;
        let isBatch = false;

        // Check for --custom flag
        const customIndex = args.indexOf('--custom');
        if (customIndex !== -1 && args[customIndex + 1]) {
            customAlias = args[customIndex + 1];
            args.splice(customIndex, 2); // Remove from args
        }

        // Check for --batch flag
        const batchIndex = args.indexOf('--batch');
        if (batchIndex !== -1) {
            isBatch = true;
            args.splice(batchIndex, 1);
        }

        // Get URL from args or quoted message
        let urlInput = args.join(' ').trim();

        if (!urlInput && m.quoted) {
            const quotedText = m.quoted.text || m.quoted.caption || m.quoted.body || '';
            const urls = extractUrls(quotedText);
            if (urls.length > 0) urlInput = urls.join(' ');
        }

        // ============================================
        // ===== NO URL =====
        // ============================================
        if (!urlInput) {
            return reply(`🔗 **${fancy.bold('TINYURL SHORTENER')}**

${fancy.bold('Usage:')}
${fancy.italic(`${prefix}tiny <url>`)}
${fancy.italic(`${prefix}tiny --custom <alias> <url>`)}
${fancy.italic(`Reply to message with URLs + ${prefix}tiny`)}

${fancy.bold('Examples:')}
${fancy.mono(`${prefix}tiny https://example.com/long-url`)}
${fancy.mono(`${prefix}tiny --custom my-link https://example.com`)}
${fancy.mono(`${prefix}tiny https://url1.com https://url2.com`)}

${fancy.bold('Features:')}
✂️ ${fancy.italic('Shorten long URLs')}
🎨 ${fancy.italic('Custom alias support')}
📦 ${fancy.italic('Bulk shortening')}
📱 ${fancy.italic('Reply support')}

${fancy.italic('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== EXTRACT URLs =====
        // ============================================
        const urls = extractUrls(urlInput);

        if (urls.length === 0) {
            return reply(`❌ ${fancy.bold('No valid URLs found')}

💡 ${fancy.italic('URLs must start with http:// or https://')}`);
        }

        // ============================================
        // ===== CUSTOM ALIAS MODE =====
        // ============================================
        if (customAlias) {
            if (urls.length > 1) {
                return reply(`⚠️ ${fancy.bold('Custom alias')} එකක් සමඟ URLs කිහිපයක් shorten කරන්න බැහැ.

💡 ${fancy.italic('Please provide only one URL with custom alias.')}`);
            }

            const loading = await reply(`🎨 ${fancy.italic('Creating custom TinyURL...')}\n🔗 ${fancy.mono(customAlias)}`);

            try {
                const shortUrl = await shorten(urls[0], customAlias);

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                await reply(`✅ **${fancy.bold('CUSTOM TINYURL CREATED')}**

📎 **${fancy.bold('Original')}:**
${fancy.italic(truncate(urls[0], 100))}

🎨 **${fancy.bold('Custom Alias')}:** ${fancy.mono(customAlias)}

🔗 **${fancy.bold('Short URL')}:**
${shortUrl}

⚡ ${fancy.italic('Powered by ZETA MD')}`);

            } catch (error) {
                await reply(`❌ ${fancy.bold('Failed to create custom URL')}\n\n\`${error.message}\`

💡 ${fancy.italic('Try a different alias or check if it\'s available.')}`);
            }
            return;
        }

        // ============================================
        // ===== SINGLE URL =====
        // ============================================
        if (urls.length === 1) {
            const loading = await reply(`🔗 ${fancy.italic('Shortening URL...')}`);

            try {
                const shortUrl = await shorten(urls[0]);

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                const saved = urls[0].length - shortUrl.length;

                await reply(`✅ **${fancy.bold('URL SHORTENED')}**

📎 **${fancy.bold('Original')}:**
${fancy.italic(truncate(urls[0], 120))}

🔗 **${fancy.bold('TinyURL')}:**
${shortUrl}

📊 **${fancy.bold('Statistics')}:**
• ${fancy.italic('Original')}: ${fancy.doubleStruck(String(urls[0].length))} chars
• ${fancy.italic('Short')}: ${fancy.doubleStruck(String(shortUrl.length))} chars
• ${fancy.italic('Saved')}: ${fancy.doubleStruck(String(saved > 0 ? saved : 0))} chars

⚡ ${fancy.italic('Powered by ZETA MD')}`);

            } catch (error) {
                await reply(`❌ ${fancy.bold('Failed to shorten URL')}\n\n\`${error.message}\``);
            }
            return;
        }

        // ============================================
        // ===== BULK MODE (Multiple URLs) =====
        // ============================================
        const loading = await reply(`🔗 **${fancy.bold('BULK SHORTENING')}**

📊 ${fancy.bold('Total')}: ${fancy.doubleStruck(String(urls.length))}
⏳ ${fancy.italic('Processing...')}`);

        try {
            const results = [];
            let successCount = 0;
            let failCount = 0;

            for (let i = 0; i < urls.length; i++) {
                try {
                    const shortUrl = await shorten(urls[i]);
                    results.push({ success: true, original: urls[i], short: shortUrl });
                    successCount++;
                } catch (error) {
                    results.push({ success: false, original: urls[i], error: error.message });
                    failCount++;
                }

                if (i < urls.length - 1) {
                    await sleep(DELAY_BETWEEN);
                }
            }

            const successResults = results.filter(r => r.success);
            const failedResults = results.filter(r => !r.success);

            let msg = `✅ **${fancy.bold('BULK SHORTENING COMPLETE')}**\n\n`;
            msg += `📊 **${fancy.bold('Summary')}**\n`;
            msg += `${fancy.bold('Total')}: ${fancy.doubleStruck(String(urls.length))}\n`;
            msg += `✅ ${fancy.bold('Success')}: ${fancy.doubleStruck(String(successCount))}\n`;
            msg += `❌ ${fancy.bold('Failed')}: ${fancy.doubleStruck(String(failCount))}\n\n`;

            if (successResults.length > 0) {
                msg += `✅ **${fancy.bold('Shortened URLs')}**\n`;
                msg += `${'─'.repeat(30)}\n`;
                successResults.slice(0, 15).forEach((r, i) => {
                    msg += `${fancy.doubleStruck(String(i + 1))}. ${r.short}\n`;
                });
                if (successResults.length > 15) {
                    msg += `\n${fancy.italic(`... and ${successResults.length - 15} more`)}\n`;
                }
                msg += `\n`;
            }

            if (failedResults.length > 0) {
                msg += `❌ **${fancy.bold('Failed URLs')}**\n`;
                failedResults.slice(0, 5).forEach((r, i) => {
                    msg += `${fancy.doubleStruck(String(i + 1))}. ${truncate(r.original, 40)}\n`;
                });
                msg += `\n`;
            }

            msg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            if (msg.length > 4000) {
                const parts = msg.match(/[\s\S]{1,3800}/g) || [];
                for (const part of parts) {
                    await reply(part);
                }
            } else {
                await reply(msg);
            }

            await conn.sendMessage(from, {
                react: { text: '✅', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            await reply(`❌ ${fancy.bold('Bulk shortening failed')}\n\n\`${error.message}\``);
        }

    } catch (error) {
        console.error('❌ TINY ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
