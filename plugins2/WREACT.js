// plugins/wreact.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const API_URL = 'https://sasa-dev-api.xyz/api/wachannelreact';

// ============================================
// ===== OWNER CHECK (FALLBACK ONLY) =====
// ============================================
// pair.js (ඔයාගේ handler එක) already gives us a properly-computed
// `isOwner` BOOLEAN in the command context (see pair.js ~line 1244):
//   isMe || xnumber===senderNumber || config.OWNER_NUMBER===senderNumber || config.OWNER_LID===senderNumber
// e.g. "bot දාගෙන ඉන්න" (linked/self) number, or config.OWNER_NUMBER/OWNER_LID.
// The function below is used ONLY if that boolean isn't passed in for
// some reason — it should basically never run in normal use.
function getOwnerNumbers() {
    const owners = [];

    if (config.OWNER_NUMBERS) {
        if (Array.isArray(config.OWNER_NUMBERS)) {
            owners.push(...config.OWNER_NUMBERS);
        } else if (typeof config.OWNER_NUMBERS === 'string') {
            owners.push(...config.OWNER_NUMBERS.split(',').map(n => n.trim()));
        }
    }

    if (config.OWNER) {
        if (Array.isArray(config.OWNER)) {
            owners.push(...config.OWNER);
        } else if (typeof config.OWNER === 'string') {
            owners.push(config.OWNER);
        }
    }

    if (config.OWNER_NUMBER) owners.push(config.OWNER_NUMBER);
    if (config.OWNER_LID) owners.push(config.OWNER_LID);

    return owners
        .filter(Boolean)
        .map(n => String(n).replace(/\D/g, ''))
        .filter(n => n.length > 0);
}

function isOwnerFallback(sender) {
    if (!sender) return false;
    const senderNumber = String(sender).replace(/\D/g, '');
    const owners = getOwnerNumbers();
    if (owners.length === 0) {
        console.warn('⚠️ No owner numbers configured in config.js');
        return false;
    }
    return owners.some(owner => senderNumber === owner);
}

// ============================================
// ===== ALLOWED EMOJIS (ONLY THESE 9) =====
// ============================================
const ALLOWED_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🥺', '✨'];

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

function extractAllowedEmojis(text) {
    if (!text) return [];
    const found = [];
    for (const emoji of ALLOWED_EMOJIS) {
        if (text.includes(emoji)) {
            found.push(emoji);
        }
    }
    return found;
}

function extractAllEmojis(text) {
    if (!text) return [];
    const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}\u{1F000}-\u{1F02F}\u{2764}\u{FE0F}]/gu;
    const matches = text.match(emojiRegex) || [];
    return [...new Set(matches)];
}

function extractNumbers(text) {
    if (!text) return [];
    const matches = text.match(/\b\d+\b/g) || [];
    return matches.map(n => parseInt(n, 10));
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
// ===== SEND REACTIONS VIA API =====
// ============================================

async function sendReactions(channelUrl, count, emojis) {
    try {
        const emojiString = Array.isArray(emojis) ? emojis.join('') : emojis;

        const url = `${API_URL}?apikey=${API_KEY}&url=${encodeURIComponent(channelUrl)}&count=${count}&emojis=${encodeURIComponent(emojiString)}`;

        console.log('🎯 React API URL:', url);

        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        console.log('📦 API Response:', JSON.stringify(res.data, null, 2));

        return res.data;

    } catch (error) {
        console.error('❌ React API Error:', error.message);
        if (error.response) {
            throw new Error(`API Error ${error.response.status}: ${error.response.data?.message || error.message}`);
        }
        throw new Error(`Failed: ${error.message}`);
    }
}

// ============================================
// ===== MAIN COMMAND: .wreact (OWNER ONLY) =====
// ============================================

cmd({
    pattern: 'wreact',
    desc: 'Add reactions to WhatsApp Channel posts (Owner only)',
    category: 'owner',
    react: '📊',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isOwner: ctxIsOwner }) => {

    try {
        const prefix = config.PREFIX || '';

        // ============================================
        // ===== OWNER VERIFICATION =====
        // ============================================
        // pair.js හදලා දෙන `isOwner` කියන්නේ BOOLEAN එකක් (function එකක් නෙවෙයි).
        // ඒක "bot දාගෙන ඉන්න number එකට" (isMe / xnumber) සහ config.OWNER_NUMBER /
        // config.OWNER_LID එකට විතරක් true වෙන්නේ. කලින් තිබ්බ
        // `typeof ctxIsOwner === 'function'` check එක boolean එකක් එක්ක කවදාවත් true
        // වෙන්නේ නෑ නිසා, real check එක silent ව skip වෙලා, දුර්වල local check
        // එකට fallback උනා — ඒකයි "owner නෙවෙයි කෙනෙකුටත් command එක වැඩ කරන" bug එක.
        const ownerCheck = (typeof ctxIsOwner === 'boolean')
            ? ctxIsOwner
            : isOwnerFallback(sender);

        if (!ownerCheck) {
            return reply(`🔒 **${fancy.bold('OWNER ONLY COMMAND')}**

❌ ඔබට මෙම command එක භාවිතා කිරීමට අවසර නැත.

💡 මෙය bot එක දාගෙන ඉන්න number එකට (owner) පමණක් වන command එකකි.

${fancy.italic('Powered by ZETA MD')}`);
        }

        console.log(`✅ Owner verified: ${sender}`);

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
            return reply(`📊 **${fancy.bold('WHATSAPP CHANNEL REACT')}** 🔒

${fancy.bold('🔒 Owner Only Command')}

${fancy.bold('Usage:')}
${fancy.mono(`${prefix}wreact <channel_url> <count> <emoji>`)}

${fancy.bold('Allowed Emojis (ONLY):')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${fancy.bold('Examples:')}
${fancy.mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}
${fancy.mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 50 🔥`)}

${fancy.bold('Parameters:')}
• ${fancy.bold('channel_url')} - Channel post URL
• ${fancy.bold('count')} - 1 to 1000 reactions
• ${fancy.bold('emoji')} - One of the 9 allowed emojis

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== EXTRACT URL =====
        // ============================================
        const channelUrl = extractChannelUrl(inputText);

        if (!channelUrl) {
            return reply(`❌ **${fancy.bold('No Channel URL found')}**

${fancy.bold('Please provide a valid Channel URL:')}
${fancy.mono('https://whatsapp.com/channel/XXXXX/123')}`);
        }

        if (!validateChannelUrl(channelUrl)) {
            return reply(`❌ **${fancy.bold('Invalid Channel URL format')}**

${fancy.bold('URL must be:')}
${fancy.mono('https://whatsapp.com/channel/CHANNEL_ID/POST_NUMBER')}`);
        }

        // ============================================
        // ===== EXTRACT COUNT =====
        // ============================================
        const numbers = extractNumbers(inputText);
        const urlNumbers = extractNumbers(channelUrl);
        const validNumbers = numbers.filter(n => !urlNumbers.includes(n));

        let count = 100;
        if (validNumbers.length > 0) {
            count = validNumbers[0];
        }

        if (count < 1) count = 1;
        if (count > 1000) count = 1000;

        // ============================================
        // ===== EXTRACT ALLOWED EMOJIS =====
        // ============================================
        const allowedEmojis = extractAllowedEmojis(inputText);
        const allEmojis = extractAllEmojis(inputText);
        const disallowedEmojis = allEmojis.filter(e => !ALLOWED_EMOJIS.includes(e));

        if (allEmojis.length === 0) {
            return reply(`❌ **${fancy.bold('No emoji found')}**

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${fancy.bold('Example:')}
${fancy.mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}`);
        }

        if (disallowedEmojis.length > 0 && allowedEmojis.length === 0) {
            return reply(`❌ **${fancy.bold('Disallowed emoji(s) found')}**

${fancy.bold('Your emoji(s):')} ${disallowedEmojis.join(' ')}

${fancy.bold('✅ Allowed Emojis (ONLY):')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        if (allowedEmojis.length === 0) {
            return reply(`❌ **${fancy.bold('No allowed emoji found')}**

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        const emojisToUse = allowedEmojis.slice(0, 3);
        const emojiString = emojisToUse.join('');

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`📊 **${fancy.bold('ADDING REACTIONS')}** 🔒

🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}
👥 ${fancy.bold('Count')}: ${fancy.doubleStruck(String(count))}
😊 ${fancy.bold('Emojis')}: ${emojiString}

⏳ ${fancy.italic('Processing...')}`);

        // ============================================
        // ===== SEND REACTIONS =====
        // ============================================
        try {
            const startTime = Date.now();
            const result = await sendReactions(channelUrl, count, emojisToUse);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            const isSuccess = result && (
                result.success === true ||
                result.status === true ||
                result.status === 'success' ||
                result.message?.toLowerCase().includes('success')
            );

            if (isSuccess) {
                let successMsg = `✅ **${fancy.bold('REACTIONS ADDED')}**\n\n`;

                successMsg += `📊 **${fancy.bold('Details')}**\n`;
                successMsg += `🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}\n`;
                successMsg += `👥 ${fancy.bold('Reactions')}: ${fancy.doubleStruck(String(count))}\n`;
                successMsg += `😊 ${fancy.bold('Emojis')}: ${emojiString}\n`;
                successMsg += `⏱️ ${fancy.bold('Time')}: ${fancy.doubleStruck(elapsed + 's')}\n\n`;

                if (result.message) {
                    successMsg += `📝 ${fancy.italic(result.message)}\n\n`;
                }

                successMsg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await reply(successMsg);

                await conn.sendMessage(from, {
                    react: { text: emojisToUse[0], key: mek.key }
                }).catch(() => {});

            } else {
                let errorMsg = `⚠️ **${fancy.bold('API Response')}**\n\n`;

                if (result.message) {
                    errorMsg += `📝 ${fancy.italic(result.message)}\n\n`;
                }

                errorMsg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await reply(errorMsg);
            }

        } catch (error) {
            console.error('❌ WREACT ERROR:', error);
            await reply(`❌ **${fancy.bold('Failed to add reactions')}**

\`${error.message}\`

💡 **${fancy.bold('Tips:')}**
• ${fancy.italic('Check if the channel URL is correct')}
• ${fancy.italic('Use only allowed emojis')}
• ${fancy.italic('Try a different count (1-1000)')}

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

    } catch (error) {
        console.error('❌ WREACT ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
