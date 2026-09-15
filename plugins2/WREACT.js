// plugins/wreact.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const API_URL = 'https://sasa-dev-api.xyz/api/wachannelreact';

// Sadew API
const SADEW_API_URL = 'https://sadewapi.up.railway.app/api/sadew/other/wa-reaction';

// ============================================
// ===== MATHEMATICAL MONOSPACE FONT =====
// ============================================
const mono = (text) => {
    const map = {
        'A': '𝙰', 'B': '𝙱', 'C': '𝙲', 'D': '𝙳', 'E': '𝙴', 'F': '𝙵', 'G': '𝙶',
        'H': '𝙷', 'I': '𝙸', 'J': '𝙹', 'K': '𝙺', 'L': '𝙻', 'M': '𝙼', 'N': '𝙽',
        'O': '𝙾', 'P': '𝙿', 'Q': '𝚀', 'R': '𝚁', 'S': '𝚂', 'T': '𝚃', 'U': '𝚄',
        'V': '𝚅', 'W': '𝚆', 'X': '𝚇', 'Y': '𝚈', 'Z': '𝚉',
        'a': '𝚊', 'b': '𝚋', 'c': '𝚌', 'd': '𝚍', 'e': '𝚎', 'f': '𝚏', 'g': '𝚐',
        'h': '𝚑', 'i': '𝚒', 'j': '𝚓', 'k': '𝚔', 'l': '𝚕', 'm': '𝚖', 'n': '𝚗',
        'o': '𝚘', 'p': '𝚙', 'q': '𝚚', 'r': '𝚛', 's': '𝚜', 't': '𝚝', 'u': '𝚞',
        'v': '𝚟', 'w': '𝚠', 'x': '𝚡', 'y': '𝚢', 'z': '𝚣',
        '0': '𝟶', '1': '𝟷', '2': '𝟸', '3': '𝟹', '4': '𝟺',
        '5': '𝟻', '6': '𝟼', '7': '𝟽', '8': '𝟾', '9': '𝟿'
    };
    return text.split('').map(char => map[char] || char).join('');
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

function splitEmojis(input) {
    if (!input) return [];
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        try {
            const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
            return Array.from(segmenter.segment(input))
                .map(s => s.segment.trim())
                .filter(s => s && s !== ',' && s !== ' ');
        } catch (e) { }
    }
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

function formatDuration(ms) {
    if (ms < 1000) return ms + 'ms';
    return (ms / 1000).toFixed(2) + 's';
}

// ============================================
// ===== API 1 : REACT 01 API (SASA DEV) =====
// ============================================

async function sendReactions(channelUrl, count, emojis) {
    try {
        const emojiString = Array.isArray(emojis) ? emojis.join('') : emojis;

        const url = `${API_URL}?apikey=${API_KEY}&url=${encodeURIComponent(channelUrl)}&count=${count}&emojis=${encodeURIComponent(emojiString)}`;

        console.log('🎯 [REACT 01] React API URL:', url);

        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000,
            validateStatus: () => true
        });

        console.log('📦 [REACT 01] API Response:', JSON.stringify(res.data, null, 2));

        if (res.status >= 200 && res.status < 300 && res.data) {
            return { success: true, data: res.data };
        }

        throw new Error(`HTTP ${res.status}: ${res.data?.message || 'Failed'}`);

    } catch (error) {
        console.error('❌ [REACT 01] React API Error:', error.message);
        return { success: false, error: error.message };
    }
}

// ============================================
// ===== API 2 : REACT 02 API (SADEW - per-emoji) =====
// ============================================

async function sendSadewReactions(channelUrl, emojis) {
    const results = [];

    for (const emoji of emojis) {
        try {
            const url = `${SADEW_API_URL}?emoji=${encodeURIComponent(emoji)}&link=${encodeURIComponent(channelUrl)}`;
            console.log('🎯 [REACT 02] React URL:', url);

            const res = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 60000,
                validateStatus: () => true
            });

            console.log(`📦 [REACT 02] ${emoji} Response:`, JSON.stringify(res.data, null, 2));

            const ok = res.status >= 200 && res.status < 300;
            results.push({
                emoji,
                success: ok,
                data: res.data,
                error: ok ? null : `HTTP ${res.status}`
            });
        } catch (e) {
            console.error(`❌ [REACT 02] ${emoji} Error:`, e.message);
            results.push({ emoji, success: false, error: e.message, data: null });
        }
    }

    return results;
}

// ============================================
// ===== MAIN COMMAND: .wreact =====
// ============================================

cmd({
    pattern: 'wreact',
    desc: 'React to WhatsApp Channel posts (Dual API)',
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
        // ===== NO ARGS =====
        // ============================================
        if (!inputText) {
            return reply(`${mono('WP REACT HUB')}

${mono('Next Gen WhatsApp Channel React Tool')}

${mono('Usage:')}
${mono(`${prefix}wreact <channel_url> <count> <emojis>`)}

${mono('Parameters:')}
• ${mono('channel_url')} - WhatsApp Channel post URL
• ${mono('count')} - Number of reactions (10-500)
• ${mono('emojis')} - Emojis to react with (max 6)

${mono('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${mono('Examples:')}
${mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}
${mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 400 ❤️`)}

${mono('Important:')}
Add ${mono('"Reactions"')} keyword in post description!

${mono('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== EXTRACT URL =====
        // ============================================
        const channelUrl = extractChannelUrl(inputText);

        if (!channelUrl) {
            return reply(`❌ ${mono('No Channel URL found')}

${mono('Please provide a valid WhatsApp Channel URL:')}
${mono('https://whatsapp.com/channel/XXXXX/123')}

${mono('Example:')}
${mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}`);
        }

        if (!validateChannelUrl(channelUrl)) {
            return reply(`❌ ${mono('Invalid Channel URL')}

${mono('URL must be:')}
${mono('https://whatsapp.com/channel/CHANNEL_ID/POST_NUMBER')}`);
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

        if (count < 10) count = 10;
        if (count > 500) count = 500;

        // ============================================
        // ===== EXTRACT EMOJIS =====
        // ============================================
        const textWithoutUrl = inputText.replace(channelUrl, ' ');
        const textForEmojis = textWithoutUrl.replace(/\b\d+\b/g, ' ');

        const extractedEmojis = splitEmojis(textForEmojis);

        const validEmojis = extractedEmojis.filter(e => {
            return /[\u{1F300}-\u{1F9FF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}\u{1F000}-\u{1F02F}\u{2764}\u{FE0F}]/u.test(e);
        });

        if (validEmojis.length === 0) {
            return reply(`❌ ${mono('No emojis found')}

${mono('Please provide at least one emoji:')}
${mono(`${prefix}wreact <channel_url> 100 ❤️`)}

${mono('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        const uniqueEmojis = [...new Set(validEmojis)];
        const finalEmojis = uniqueEmojis.slice(0, 6);
        const emojiString = finalEmojis.join('');

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`${mono('WP REACT HUB')}

${mono('Channel')} : ${mono(truncate(channelUrl, 50))}
${mono('Count')} : ${mono(String(count))}
${mono('Emojis')} : ${emojiString}

${mono('Submitting to both APIs...')}
${mono('Please wait...')}`);

        // ============================================
        // ===== SEND REACTIONS (BOTH APIs PARALLEL) =====
        // ============================================
        try {
            const startTime = Date.now();

            // Run both APIs at the same time
            const [sasaResult, sadewResults] = await Promise.all([
                sendReactions(channelUrl, count, finalEmojis),
                sendSadewReactions(channelUrl, finalEmojis)
            ]);

            const elapsed = Date.now() - startTime;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // ============================================
            // ===== PARSE REACT 01 RESPONSE =====
            // ============================================
            const data = sasaResult.data || {};
            const res = data.result || {};

            const sasaSuccess = sasaResult.success && (
                data.status === true ||
                res.message?.toLowerCase().includes('success') ||
                res.message?.toLowerCase().includes('queued')
            );

            const sadewSuccessCount = sadewResults.filter(r => r.success).length;
            const totalSadew = sadewResults.length;

            // ============================================
            // ===== BUILD RESPONSE =====
            // ============================================
            let msg = `${mono('REACTIONS SUBMITTED')}\n\n`;

            msg += `${mono('Details:')}\n`;
            msg += `${mono('Channel')} : ${mono(truncate(res.url || channelUrl, 50))}\n`;
            msg += `${mono('Count')} : ${mono(String(res.count || count))}\n`;
            msg += `${mono('Emojis')} : ${emojiString}\n`;
            msg += `${mono('Time')} : ${mono(formatDuration(elapsed))}\n\n`;

            // ---- REACT 01 API ----
            msg += `${mono('── REACT 01 API ──')}\n`;
            if (sasaSuccess) {
                msg += `${mono('Status')} : ${mono('✅ Success')}\n`;
                if (res.message) msg += `${mono('Message')} : ${mono(res.message)}\n`;
            } else {
                msg += `${mono('Status')} : ${mono('❌ Failed')}\n`;
                if (sasaResult.error) msg += `${mono('Error')} : ${mono(truncate(sasaResult.error, 80))}\n`;
                if (res.message) msg += `${mono('Message')} : ${mono(res.message)}\n`;
            }
            msg += `\n`;

            // ---- REACT 02 API ----
            msg += `${mono('── REACT 02 API ──')}\n`;
            msg += `${mono('Sent')} : ${mono(`${sadewSuccessCount}/${totalSadew}`)}\n`;
            for (const r of sadewResults) {
                const icon = r.success ? '✅' : '❌';
                msg += `${mono(`${icon} ${r.emoji}`)}\n`;
            }
            msg += `\n`;

            if (res.note) {
                msg += `${mono('Note')} :\n${mono(res.note)}\n\n`;
            }

            msg += `${mono('Powered by')} ${mono('ZETA MD')}`;

            await reply(msg);

            // Success reaction on user's message
            await conn.sendMessage(from, {
                react: { text: finalEmojis[0], key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('❌ WREACT ERROR:', error);

            let msg = `${mono('Reactions Failed')}\n\n`;
            msg += `${mono('Error')} :\n${mono(truncate(error.message, 100))}\n\n`;
            msg += `${mono('Tips:')}\n`;
            msg += `• ${mono('Add "Reactions" keyword in post description')}\n`;
            msg += `• ${mono('Make sure channel is public')}\n`;
            msg += `• ${mono('Check if URL is correct')}\n`;
            msg += `• ${mono('Wait - 5 requests per channel per 24h')}\n\n`;
            msg += `${mono('Powered by')} ${mono('ZETA MD')}`;

            try {
                await conn.sendMessage(from, {
                    text: msg,
                    edit: loading.key
                });
            } catch (_) {
                await reply(msg);
            }
        }

    } catch (error) {
        console.error('❌ WREACT ERROR:', error);
        return reply(`❌ ${mono('Error')} : ${mono(error.message)}`);
    }
});
