// plugins/wpreact.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const HUB_BASE = 'https://wp-react-hub.vercel.app';
const SUBMIT_ENDPOINT = `${HUB_BASE}/api/submit`;

// ============================================
// ===== ALLOWED EMOJIS =====
// ============================================
const DEFAULT_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🥺', '✨'];
const MAX_EMOJIS = 6;
const MIN_COUNT = 10;
const MAX_COUNT = 500;
const DEFAULT_COUNT = 350;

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

function extractChannelUrl(text) {
    if (!text) return null;
    const match = text.match(/https?:\/\/whatsapp\.com\/channel\/[^\s]+/i);
    return match ? match[0].replace(/[)\]>,.]+$/, '') : null;
}

function extractNumbers(text) {
    if (!text) return [];
    const matches = text.match(/\b\d+\b/g) || [];
    return matches.map(n => parseInt(n, 10));
}

// Split multi-emoji strings using Intl.Segmenter (like the website)
function splitEmojis(input) {
    if (!input) return [];
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        try {
            const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
            return Array.from(segmenter.segment(input))
                .map(s => s.segment.trim())
                .filter(s => s && s !== ',' && s !== ' ');
        } catch (e) {
            // Fallback
        }
    }
    // Fallback regex
    const matches = input.match(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}\u{1F000}-\u{1F02F}\u{2764}\u{FE0F}]/gu) || [];
    return [...new Set(matches)];
}

function validateChannelUrl(url) {
    if (!url) return false;
    return /^https?:\/\/whatsapp\.com\/channel\/[A-Za-z0-9]+\/\d+/i.test(url);
}

function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

// ============================================
// ===== SUBMIT TO WP REACT HUB API =====
// ============================================

async function submitToHub(channelUrl, count, emojis) {
    try {
        const payload = {
            url: channelUrl,
            count: String(count),
            emojis: Array.isArray(emojis) ? emojis : [emojis]
        };

        console.log('📤 Submitting to WP React HUB:');
        console.log('   URL:', SUBMIT_ENDPOINT);
        console.log('   Payload:', JSON.stringify(payload, null, 2));

        const res = await axios.post(SUBMIT_ENDPOINT, payload, {
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json, text/plain, */*',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
                'Origin': HUB_BASE,
                'Referer': HUB_BASE + '/'
            },
            timeout: 60000,
            validateStatus: () => true
        });

        console.log('📥 Response Status:', res.status);
        console.log('📥 Response Data:', JSON.stringify(res.data, null, 2));

        if (res.status >= 200 && res.status < 300) {
            return {
                success: true,
                status: res.status,
                data: res.data
            };
        } else {
            throw new Error(res.data?.error || `HTTP ${res.status}`);
        }

    } catch (error) {
        console.error('❌ WP React HUB API Error:', error.message);
        if (error.response) {
            throw new Error(`API Error ${error.response.status}: ${error.response.data?.error || error.message}`);
        }
        throw new Error(`Failed: ${error.message}`);
    }
}

// ============================================
// ===== MAIN COMMAND: .wpreact =====
// ============================================

cmd({
    pattern: 'wpreact',
    desc: 'React to WhatsApp Channel posts (WP React HUB)',
    category: 'tools',
    react: '📊',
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
        // ===== NO ARGS - SHOW USAGE =====
        // ============================================
        if (!inputText) {
            return reply(`📊 **${fancy.bold('WP REACT HUB')}**

${fancy.italic('Next Gen WhatsApp Channel React Tool')}

${fancy.bold('Usage:')}
${fancy.mono(`${prefix}wpreact <channel_url> <count> <emojis>`)}

${fancy.bold('Parameters:')}
• ${fancy.bold('channel_url')} - WhatsApp Channel post URL
• ${fancy.bold('count')} - Number of reactions (10-500)
• ${fancy.bold('emojis')} - Emojis to react with (max 6)

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${fancy.bold('Examples:')}
${fancy.mono(`${prefix}wpreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}
${fancy.mono(`${prefix}wpreact https://whatsapp.com/channel/xxx/129 350 ❤️🔥😂`)}
${fancy.mono(`${prefix}wpreact https://whatsapp.com/channel/xxx/129 500 👍❤️🔥😂😮😢`)}

${fancy.bold('Features:')}
📊 ${fancy.italic('Bulk reactions (10-500)')}
😊 ${fancy.italic('Up to 6 emojis')}
⚡ ${fancy.italic('Fast API')}
🎯 ${fancy.italic('Auto URL extraction')}
🌐 ${fancy.italic('Powered by WP React HUB')}

${fancy.bold('⚠️ Important:')}
Add ${fancy.bold('"Reactions"')} keyword in post description first!

${fancy.italic('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== EXTRACT URL =====
        // ============================================
        const channelUrl = extractChannelUrl(inputText);

        if (!channelUrl) {
            return reply(`❌ **${fancy.bold('No Channel URL found')}**

${fancy.bold('Please provide a valid WhatsApp Channel URL:')}
${fancy.mono('https://whatsapp.com/channel/XXXXX/123')}`);
        }

        if (!validateChannelUrl(channelUrl)) {
            return reply(`❌ **${fancy.bold('Invalid Channel URL')}**

${fancy.bold('URL must be:')}
${fancy.mono('https://whatsapp.com/channel/CHANNEL_ID/POST_NUMBER')}`);
        }

        // ============================================
        // ===== EXTRACT COUNT =====
        // ============================================
        const numbers = extractNumbers(inputText);
        const urlNumbers = extractNumbers(channelUrl);
        const validNumbers = numbers.filter(n => !urlNumbers.includes(n));

        let count = DEFAULT_COUNT;
        if (validNumbers.length > 0) {
            count = validNumbers[0];
        }

        // Clamp to 10-500 range
        if (count < MIN_COUNT) count = MIN_COUNT;
        if (count > MAX_COUNT) count = MAX_COUNT;

        // ============================================
        // ===== EXTRACT EMOJIS =====
        // ============================================
        // Remove URL from text before emoji extraction
        const textWithoutUrl = inputText.replace(channelUrl, ' ');
        // Remove numbers from text
        const textForEmojis = textWithoutUrl.replace(/\b\d+\b/g, ' ');

        const extractedEmojis = splitEmojis(textForEmojis);

        // Filter only real emojis
        const validEmojis = extractedEmojis.filter(e => {
            return /[\u{1F300}-\u{1F9FF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}\u{1F000}-\u{1F02F}\u{2764}\u{FE0F}]/u.test(e);
        });

        if (validEmojis.length === 0) {
            return reply(`❌ **${fancy.bold('No emojis found')}**

${fancy.bold('Please provide at least one emoji:')}
${fancy.mono(`${prefix}wpreact <channel_url> 100 ❤️`)}

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        // Limit to max 6 emojis (deduplicate)
        const uniqueEmojis = [...new Set(validEmojis)];
        const finalEmojis = uniqueEmojis.slice(0, MAX_EMOJIS);
        const emojiString = finalEmojis.join('');

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`📊 **${fancy.bold('WP REACT HUB')}**

🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}
👥 ${fancy.bold('Count')}: ${fancy.doubleStruck(String(count))}
😊 ${fancy.bold('Emojis')}: ${emojiString}
${finalEmojis.length > 1 ? `📌 ${fancy.italic(`${finalEmojis.length} emojis selected`)}` : ''}

⏳ ${fancy.italic('Submitting to WP React HUB...')}
${fancy.italic('This may take a few moments.')}`);

        // ============================================
        // ===== SUBMIT TO API =====
        // ============================================
        try {
            const startTime = Date.now();
            const result = await submitToHub(channelUrl, count, finalEmojis);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            if (result.success) {
                let successMsg = `✅ **${fancy.bold('REACTIONS SUBMITTED')}**\n\n`;

                successMsg += `📊 **${fancy.bold('Details')}**\n`;
                successMsg += `🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}\n`;
                successMsg += `👥 ${fancy.bold('Reactions')}: ${fancy.doubleStruck(String(count))}\n`;
                successMsg += `😊 ${fancy.bold('Emojis')}: ${emojiString}\n`;
                successMsg += `⏱️ ${fancy.bold('Time')}: ${fancy.doubleStruck(elapsed + 's')}\n\n`;

                // Show API response message if present
                if (result.data && result.data.message) {
                    successMsg += `📝 ${fancy.italic(result.data.message)}\n\n`;
                }

                successMsg += `💡 ${fancy.italic('Reactions will be added shortly!')}\n`;
                successMsg += `🌐 ${fancy.italic('Powered by WP React HUB')}\n\n`;
                successMsg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await reply(successMsg);

                // Success reaction with first emoji
                await conn.sendMessage(from, {
                    react: { text: finalEmojis[0], key: mek.key }
                }).catch(() => {});

            } else {
                let errorMsg = `⚠️ **${fancy.bold('API Response')}**\n\n`;

                if (result.data && result.data.error) {
                    errorMsg += `📝 ${fancy.italic(result.data.error)}\n\n`;
                }

                errorMsg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await reply(errorMsg);
            }

        } catch (error) {
            console.error('❌ WPREACT ERROR:', error);
            await reply(`❌ **${fancy.bold('Failed to submit')}**

\`${error.message}\`

💡 **${fancy.bold('Tips:')}**
• ${fancy.italic('Check if the channel URL is correct')}
• ${fancy.italic('Make sure channel is public')}
• ${fancy.italic('Add "Reactions" keyword in description')}
• ${fancy.italic('Try a different count (10-500)')}

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

    } catch (error) {
        console.error('❌ WPREACT ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
