// plugins/webcheck.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const API_URL = 'https://sasa-dev-api.xyz/api/tools/webcheck';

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
    mono: (text) => `\`${text}\``
};

// ============================================
// ===== HELPERS =====
// ============================================

function extractUrl(text) {
    if (!text) return null;
    const match = text.match(/https?:\/\/[^\s]+/i);
    return match ? match[0].replace(/[)\]>,.]+$/, '') : null;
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

function getDomain(url) {
    try {
        const urlObj = new URL(url);
        return urlObj.hostname.replace(/^www\./, '');
    } catch {
        return 'website';
    }
}

// ============================================
// ===== CHECK WEBSITE =====
// ============================================

async function checkWebsite(url) {
    try {
        const apiUrl = `${API_URL}?apikey=${API_KEY}&url=${encodeURIComponent(url)}`;
        console.log('🌐 WebCheck API:', apiUrl);

        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000,
            validateStatus: () => true
        });

        console.log('📦 WebCheck Response:', JSON.stringify(res.data, null, 2));

        if (!res.data) {
            throw new Error('Empty response from API');
        }

        return res.data;

    } catch (error) {
        console.error('❌ WebCheck Error:', error.message);
        if (error.response) {
            const status = error.response.status;
            if (status === 403) {
                throw new Error('Access Denied (403) - API blocked this request');
            } else if (status === 404) {
                throw new Error('API endpoint not found (404)');
            } else if (status === 429) {
                throw new Error('Too many requests (429) - Please wait');
            } else if (status === 500) {
                throw new Error('Server error (500) - API temporarily unavailable');
            }
            throw new Error(`HTTP ${status}: ${error.message}`);
        }
        throw error;
    }
}

// ============================================
// ===== MAIN COMMAND: .webcheck =====
// ============================================

cmd({
    pattern: 'webcheck',
    desc: 'Check website status (Public)',
    category: 'tools',
    react: '🌐',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '';

        // ============================================
        // ===== COLLECT INPUT =====
        // ============================================
        let inputText = args.join(' ').trim();

        if (!inputText && m.quoted) {
            inputText = m.quoted.text || m.quoted.caption || m.quoted.body || '';
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!inputText) {
            return reply(`🌐 **${fancy.bold('WEBSITE CHECKER')}**

${fancy.bold('Usage:')}
${fancy.mono(`${prefix}webcheck <website_url>`)}

${fancy.bold('Examples:')}
${fancy.mono(`${prefix}webcheck https://example.com`)}
${fancy.mono(`${prefix}webcheck https://google.com`)}
${fancy.mono(`${prefix}webcheck https://github.com`)}

${fancy.bold('Features:')}
🌐 ${fancy.italic('Check website status')}
✅ ${fancy.italic('Online/Offline detection')}
📊 ${fancy.italic('HTTP status code')}
⏱️ ${fancy.italic('Response time')}
🖥️ ${fancy.italic('Server information')}

${fancy.bold('What you get:')}
• ${fancy.italic('HTTP Status Code')}
• ${fancy.italic('Online/Offline status')}
• ${fancy.italic('Response time')}
• ${fancy.italic('Server details')}
• ${fancy.italic('Content-Type info')}

${fancy.bold('💡 Tip:')}
Reply to any message with URL and use ${prefix}webcheck

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== EXTRACT URL =====
        // ============================================
        const websiteUrl = extractUrl(inputText);

        if (!websiteUrl) {
            return reply(`❌ **${fancy.bold('No URL found')}**

${fancy.bold('Please provide a valid website URL:')}
${fancy.mono(`${prefix}webcheck https://example.com`)}`);
        }

        if (!validateUrl(websiteUrl)) {
            return reply(`❌ **${fancy.bold('Invalid URL')}**

${fancy.bold('URL must start with http:// or https://')}

${fancy.bold('Example:')}
${fancy.mono(`${prefix}webcheck https://example.com`)}`);
        }

        const domain = getDomain(websiteUrl);

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`🌐 **${fancy.bold('CHECKING WEBSITE')}**

🔗 ${fancy.bold('URL')}: ${fancy.italic(truncate(websiteUrl, 50))}
🌍 ${fancy.bold('Domain')}: ${fancy.doubleStruck(domain)}

⏳ ${fancy.italic('Checking status...')}`);

        // ============================================
        // ===== CHECK WEBSITE =====
        // ============================================
        try {
            const startTime = Date.now();
            const result = await checkWebsite(websiteUrl);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // ============================================
            // ===== PARSE RESPONSE =====
            // ============================================
            let isOnline = false;
            let statusCode = 'N/A';
            let statusText = 'Unknown';
            let responseTime = elapsed + 's';
            let serverInfo = 'N/A';
            let contentType = 'N/A';
            let redirectUrl = '';
            let errorMessage = '';

            // Check different possible response formats
            if (result.success === true || result.status === true || result.online === true) {
                isOnline = true;
            }

            if (result.status_code || result.statusCode || result.code) {
                statusCode = result.status_code || result.statusCode || result.code;
            }

            if (result.status_text || result.statusText || result.message) {
                statusText = result.status_text || result.statusText || result.message;
            }

            if (result.response_time || result.responseTime || result.time) {
                responseTime = result.response_time || result.responseTime || result.time;
            }

            if (result.server || result.server_info) {
                serverInfo = result.server || result.server_info;
            }

            if (result.content_type || result.contentType) {
                contentType = result.content_type || result.contentType;
            }

            if (result.redirect || result.redirect_url || result.url) {
                redirectUrl = result.redirect || result.redirect_url || result.url;
            }

            if (result.error) {
                errorMessage = result.error;
                isOnline = false;
            }

            // If status code is 2xx, consider online
            if (statusCode && !isNaN(statusCode)) {
                const code = parseInt(statusCode, 10);
                if (code >= 200 && code < 400) {
                    isOnline = true;
                } else {
                    isOnline = false;
                }
            }

            // ============================================
            // ===== BUILD RESPONSE =====
            // ============================================
            const statusEmoji = isOnline ? '🟢' : '🔴';
            const statusLabel = isOnline ? 'ONLINE' : 'OFFLINE';

            let msg = `${statusEmoji} **${fancy.bold('WEBSITE STATUS')}**\n\n`;

            msg += `🔗 **${fancy.bold('URL')}**: ${fancy.italic(truncate(websiteUrl, 60))}\n`;
            msg += `🌍 **${fancy.bold('Domain')}**: ${fancy.doubleStruck(domain)}\n\n`;

            msg += `📊 **${fancy.bold('Status')}**\n`;
            msg += `${statusEmoji} **${fancy.bold('Result')}**: ${fancy.doubleStruck(statusLabel)}\n`;
            msg += `📟 **${fancy.bold('HTTP Code')}**: ${fancy.doubleStruck(String(statusCode))}\n`;
            msg += `📝 **${fancy.bold('Message')}**: ${fancy.italic(truncate(String(statusText), 50))}\n`;

            if (responseTime && responseTime !== 'N/A') {
                msg += `⏱️ **${fancy.bold('Response Time')}**: ${fancy.doubleStruck(String(responseTime))}\n`;
            }

            if (serverInfo && serverInfo !== 'N/A') {
                msg += `🖥️ **${fancy.bold('Server')}**: ${fancy.italic(truncate(String(serverInfo), 50))}\n`;
            }

            if (contentType && contentType !== 'N/A') {
                msg += `📄 **${fancy.bold('Content-Type')}**: ${fancy.italic(truncate(String(contentType), 40))}\n`;
            }

            if (redirectUrl && redirectUrl !== websiteUrl) {
                msg += `🔀 **${fancy.bold('Redirect')}**: ${fancy.italic(truncate(redirectUrl, 50))}\n`;
            }

            if (errorMessage) {
                msg += `\n⚠️ **${fancy.bold('Error')}**: ${fancy.italic(truncate(errorMessage, 80))}\n`;
            }

            msg += `\n${isOnline ? '✅ Website is up and running!' : '❌ Website appears to be down.'}`;
            msg += `\n\n⚡ ${fancy.italic('Powered by ZETA MD')}`;

            // Send response
            await reply(msg);

            // Send reaction based on status
            await conn.sendMessage(from, {
                react: { text: isOnline ? '✅' : '❌', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('❌ WEBCHECK ERROR:', error);

            let errorMsg = `❌ **${fancy.bold('Website Check Failed')}**

\`${error.message}\`

💡 **${fancy.bold('Common Issues:')}**
• ${fancy.italic('Website blocks the API')}
• ${fancy.italic('Website is offline/down')}
• ${fancy.italic('URL is invalid or unreachable')}
• ${fancy.italic('Network timeout')}

💡 **${fancy.bold('Try:')}**
• ${fancy.italic('A different website')}
• ${fancy.italic('Check if URL is correct')}
• ${fancy.italic('Try again in a few moments')}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

            try {
                await conn.sendMessage(from, {
                    text: errorMsg,
                    edit: loading.key
                });
            } catch (_) {
                await reply(errorMsg);
            }

            await conn.sendMessage(from, {
                react: { text: '❌', key: mek.key }
            }).catch(() => {});
        }

    } catch (error) {
        console.error('❌ WEBCHECK ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
