// plugins/tbulk.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_URL = 'https://tinyurl.com/api-create.php';
const MAX_URLS_PER_BATCH = 50;  // Max URLs per request
const REQUEST_TIMEOUT = 30000;
const MAX_RETRIES = 3;
const DELAY_BETWEEN = 500; // ms delay between requests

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
// ===== HELPERS =====
// ============================================

function extractUrls(text) {
    if (!text) return [];
    const urlRegex = /https?:\/\/[^\s<>"'\)]+/gi;
    const matches = text.match(urlRegex) || [];
    // Remove duplicates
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
// ===== SHORTEN FUNCTION (with retry) =====
// ============================================

async function shortenUrl(longUrl, attempt = 1) {
    try {
        const endpoint = `${API_URL}?url=${encodeURIComponent(longUrl)}`;

        const res = await axios.get(endpoint, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
                'Accept': 'text/plain,text/html,application/xhtml+xml'
            },
            timeout: REQUEST_TIMEOUT
        });

        const result = (res.data || '').toString().trim();

        if (!result) {
            throw new Error('Empty response');
        }

        if (!result.startsWith('http://') && !result.startsWith('https://')) {
            throw new Error(`Invalid response: ${truncate(result, 80)}`);
        }

        return { success: true, shortUrl: result, originalUrl: longUrl };

    } catch (error) {
        // Retry logic
        if (attempt < MAX_RETRIES) {
            const delay = Math.pow(2, attempt - 1) * 500 + Math.random() * 500;
            await sleep(delay);
            return shortenUrl(longUrl, attempt + 1);
        }
        return { success: false, error: error.message, originalUrl: longUrl };
    }
}

// ============================================
// ===== BULK SHORTEN =====
// ============================================

async function bulkShorten(urls, onProgress) {
    const results = [];
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        const result = await shortenUrl(url);
        results.push(result);

        if (result.success) successCount++;
        else failCount++;

        if (onProgress) {
            onProgress(i + 1, urls.length, successCount, failCount);
        }

        // Delay between requests to avoid rate limits
        if (i < urls.length - 1) {
            await sleep(DELAY_BETWEEN);
        }
    }

    return { results, successCount, failCount };
}

// ============================================
// ===== MAIN COMMAND: .tbulk =====
// ============================================

cmd({
    pattern: 'tbulk',
    desc: 'Bulk shorten multiple URLs using TinyURL',
    category: 'tools',
    react: '🔗',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';

        // ============================================
        // ===== COLLECT URLs (args + quoted) =====
        // ============================================
        let allUrls = [];

        // From command args
        const argText = args.join(' ').trim();
        if (argText) {
            const urlMatches = extractUrls(argText);
            allUrls.push(...urlMatches);
        }

        // From quoted message
        if (m.quoted) {
            const quotedText =
                m.quoted.text ||
                m.quoted.caption ||
                m.quoted.body ||
                '';
            const quotedUrls = extractUrls(quotedText);
            allUrls.push(...quotedUrls);
        }

        // Remove duplicates
        allUrls = [...new Set(allUrls)];

        // ============================================
        // ===== NO URLS =====
        // ============================================
        if (allUrls.length === 0) {
            return reply(`🔗 **${fancy.bold('TINYURL BULK SHORTENER')}**

${fancy.bold('Usage:')}
${fancy.italic(`${prefix}tbulk <url1> <url2> <url3> ...`)}
${fancy.italic(`Reply to a message with URLs + ${prefix}tbulk`)}

${fancy.bold('Examples:')}
${fancy.mono(`${prefix}tbulk https://example.com https://google.com`)}
${fancy.mono(`Reply to message with URLs, then send ${prefix}tbulk`)}

${fancy.bold('Features:')}
🔗 ${fancy.italic('Shorten multiple URLs at once')}
✂️ ${fancy.italic('Powered by TinyURL')}
⚡ ${fancy.italic('Auto retry on failure')}
📊 ${fancy.italic('Detailed success/fail report')}

${fancy.italic('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== LIMIT CHECK =====
        // ============================================
        if (allUrls.length > MAX_URLS_PER_BATCH) {
            return reply(`⚠️ **${fancy.bold('Too many URLs')}**

${fancy.bold('Maximum')}: ${fancy.doubleStruck(String(MAX_URLS_PER_BATCH))} ${fancy.bold('URLs per batch')}
${fancy.bold('Found')}: ${fancy.doubleStruck(String(allUrls.length))} ${fancy.bold('URLs')}

💡 ${fancy.italic('Please split into smaller batches.')}`);
        }

        // ============================================
        // ===== VALIDATE URLs =====
        // ============================================
        const validUrls = allUrls.filter(validateUrl);
        const invalidUrls = allUrls.filter(u => !validateUrl(u));

        if (validUrls.length === 0) {
            return reply(`❌ ${fancy.bold('No valid URLs found')}

💡 ${fancy.italic('URLs must start with http:// or https://')}`);
        }

        // ============================================
        // ===== PROCESS =====
        // ============================================
        const loading = await reply(`🔗 **${fancy.bold('BULK SHORTENING')}**

📊 ${fancy.bold('Total')}: ${fancy.doubleStruck(String(validUrls.length))} ${fancy.bold('URLs')}
⏳ ${fancy.italic('Processing...')}

${fancy.italic('This may take a few moments.')}`);

        try {
            const startTime = Date.now();
            const { results, successCount, failCount } = await bulkShorten(validUrls);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

            // ============================================
            // ===== BUILD RESULT =====
            // ============================================
            const successResults = results.filter(r => r.success);
            const failedResults = results.filter(r => !r.success);

            let msg = `✅ **${fancy.bold('BULK SHORTENING COMPLETE')}**\n\n`;

            // Summary
            msg += `📊 **${fancy.bold('Summary')}**\n`;
            msg += `${fancy.bold('Total')}: ${fancy.doubleStruck(String(validUrls.length))}\n`;
            msg += `✅ ${fancy.bold('Success')}: ${fancy.doubleStruck(String(successCount))}\n`;
            msg += `❌ ${fancy.bold('Failed')}: ${fancy.doubleStruck(String(failCount))}\n`;
            msg += `⏱️ ${fancy.bold('Time')}: ${fancy.doubleStruck(elapsed + 's')}\n`;
            if (invalidUrls.length > 0) {
                msg += `⚠️ ${fancy.bold('Invalid')}: ${fancy.doubleStruck(String(invalidUrls.length))}\n`;
            }
            msg += `\n`;

            // Success results
            if (successResults.length > 0) {
                msg += `✅ **${fancy.bold('Shortened URLs')}**\n`;
                msg += `${'─'.repeat(30)}\n`;

                successResults.slice(0, 20).forEach((r, i) => {
                    msg += `${fancy.doubleStruck(String(i + 1))}. ${r.shortUrl}\n`;
                });

                if (successResults.length > 20) {
                    msg += `\n${fancy.italic(`... and ${successResults.length - 20} more`)}\n`;
                }
                msg += `\n`;
            }

            // Failed URLs
            if (failedResults.length > 0) {
                msg += `❌ **${fancy.bold('Failed URLs')}**\n`;
                failedResults.slice(0, 5).forEach((r, i) => {
                    msg += `${fancy.doubleStruck(String(i + 1))}. ${truncate(r.originalUrl, 40)}\n`;
                    msg += `   ${fancy.italic(`Error: ${r.error}`)}\n`;
                });
                if (failedResults.length > 5) {
                    msg += `\n${fancy.italic(`... and ${failedResults.length - 5} more`)}\n`;
                }
                msg += `\n`;
            }

            // Invalid URLs
            if (invalidUrls.length > 0) {
                msg += `⚠️ **${fancy.bold('Invalid URLs')}**\n`;
                invalidUrls.slice(0, 3).forEach((u, i) => {
                    msg += `${fancy.doubleStruck(String(i + 1))}. ${truncate(u, 40)}\n`;
                });
                if (invalidUrls.length > 3) {
                    msg += `${fancy.italic(`... and ${invalidUrls.length - 3} more`)}\n`;
                }
                msg += `\n`;
            }

            msg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // Handle long messages
            if (msg.length > 4000) {
                const parts = msg.match(/[\s\S]{1,3800}/g) || [];
                for (const part of parts) {
                    await reply(part);
                }
            } else {
                await reply(msg);
            }

            // Send success reaction
            await conn.sendMessage(from, {
                react: { text: '✅', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('Bulk shorten error:', error);
            await reply(`❌ ${fancy.bold('Bulk shortening failed')}\n\n\`${error.message}\``);
        }

    } catch (error) {
        console.error('❌ TBULK ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});

// ============================================
// ===== SINGLE URL COMMAND: .t =====
// ============================================

cmd({
    pattern: 't',
    desc: 'Quick shorten single URL',
    category: 'tools',
    react: '✂️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        let longUrl = args.join(' ').trim();

        // Extract from quoted if no args
        if (!longUrl && m.quoted) {
            const quotedText = m.quoted.text || m.quoted.caption || m.quoted.body || '';
            const urls = extractUrls(quotedText);
            if (urls.length > 0) longUrl = urls[0];
        }

        if (!longUrl) {
            return reply(`✂️ **${fancy.bold('URL SHORTENER')}**

${fancy.bold('Usage:')} ${prefix}t <url>

${fancy.bold('Example:')}
${fancy.mono(`${prefix}t https://example.com/long/url`)}`);
        }

        if (!validateUrl(longUrl)) {
            return reply(`❌ ${fancy.bold('Invalid URL')}`);
        }

        const loading = await reply(`✂️ ${fancy.italic('Shortening...')}`);

        const result = await shortenUrl(longUrl);

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        if (!result.success) {
            return reply(`❌ ${fancy.bold('Failed')}: ${result.error}`);
        }

        await reply(`✅ **${fancy.bold('SHORTENED')}**

📎 ${fancy.italic(truncate(longUrl, 80))}

🔗 **${result.shortUrl}**

⚡ ${fancy.italic('Powered by ZETA MD')}`);

    } catch (error) {
        console.error('❌ T ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
