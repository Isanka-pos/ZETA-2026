// plugins/tinyurl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://sasa-dev-api.xyz/api/tools/tinyurl';
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const DEFAULT_ALIAS = 'zeta-mini';

// ============================================
// ===== STYLISH FONT HELPER =====
// ============================================
const SMALL_CAPS = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ',
    h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ',
    o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ',
    v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};

function sc(text) {
    return String(text)
        .split('')
        .map((ch) => SMALL_CAPS[ch.toLowerCase()] || ch)
        .join('');
}

function bar(percent, width = 14) {
    const filled = Math.round((percent / 100) * width);
    return '▰'.repeat(filled) + '▱'.repeat(Math.max(0, width - filled));
}

function extractUrl(text) {
    if (!text) return null;
    const match = text.match(/(https?:\/\/[^\s]+)/gi);
    return match ? match[0] : null;
}

function parseShortUrl(data) {
    if (!data) return null;
    if (typeof data === 'string' && data.startsWith('http')) return data.trim();
    if (typeof data === 'object') {
        const url = data.result || data.shorturl || data.url || data.data || data.result?.url;
        if (typeof url === 'string' && url.startsWith('http')) return url.trim();
    }
    return null;
}

async function shortenUrl(targetUrl, customAlias) {
    try {
        const res = await axios.get(API_BASE, {
            params: {
                apikey: API_KEY,
                url: targetUrl,
                alias: customAlias
            },
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 30000
        });

        const shortUrl = parseShortUrl(res.data);
        if (shortUrl) return { url: shortUrl, aliasUsed: customAlias };

    } catch (e) {
        console.log('[TINYURL] Primary alias unavailable, retrying with unique alias...');
    }

    const fallbackAlias = `${customAlias}-${Math.floor(1000 + Math.random() * 9000)}`;
    const resFallback = await axios.get(API_BASE, {
        params: {
            apikey: API_KEY,
            url: targetUrl,
            alias: fallbackAlias
        },
        timeout: 30000
    });

    const finalUrl = parseShortUrl(resFallback.data);
    if (!finalUrl) {
        throw new Error('API එකෙන් සාර්ථක Short Link එකක් ලබාදීමට නොහැකි විය.');
    }
    return { url: finalUrl, aliasUsed: fallbackAlias };
}

// ============================================
// ===== MAIN COMMAND: .tinyurl =====
// ============================================

cmd(
    {
        pattern: 'tinyurl',
        desc: 'Shorten URLs with optional QR Code Button',
        category: 'tools',
        react: '🔗',
        filename: __filename
    },
    async (conn, mek, m, { from, reply, args, q }) => {
        try {
            const prefix = config.PREFIX || '.';
            
            let targetUrl = null;
            let userAlias = DEFAULT_ALIAS;
            let forceQR = false;

            // -qr එකතු කර ඇත්දැයි බලන්න (උදා: .tinyurl <url> -qr)
            if (q.includes('-qr')) {
                forceQR = true;
            }

            const quotedText = m.quoted && (m.quoted.text || m.quoted.conversation);
            
            if (args.length > 0) {
                const extracted = extractUrl(args[0]);
                if (extracted) {
                    targetUrl = extracted;
                    if (args[1] && args[1] !== '-qr') userAlias = args[1].trim();
                } else {
                    targetUrl = extractUrl(q);
                }
            } else if (quotedText) {
                targetUrl = extractUrl(quotedText);
            }

            if (!targetUrl) {
                return reply(
                    `🔗 *${sc('tinyurl shortener')}*\n\n` +
                    `📌 *${sc('usage')}:*\n` +
                    `• \`${prefix}tinyurl <url>\`\n` +
                    `• \`${prefix}tinyurl <url> <alias>\`\n` +
                    `• \`${prefix}tinyurl <url> -qr\` (QR එකත් එක්කම යැවීමට)\n\n` +
                    `✨ ${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ`
                );
            }

            await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

            const loading = await reply(
                `🔗 ${sc('shortening link')}...\n\n` +
                `${bar(40)} 40%\n` +
                `⚡ ${sc('generating alias')}: *${userAlias}*...`
            );

            const startedAt = Date.now();

            try {
                const result = await shortenUrl(targetUrl, userAlias);
                const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);

                // User කෙලින්ම -qr කියා තිබුණොත් පින්තූරය යැවීම
                if (forceQR) {
                    const qrApiUrl = `https://sasa-dev-api.xyz/api/qrcode?apikey=${API_KEY}&text=${encodeURIComponent(result.url)}&format=png`;
                    
                    const imageCaption =
                        `🔗 *${sc('link shortened')}* ✅\n\n` +
                        `🌐 *${sc('original')}*:\n${targetUrl}\n\n` +
                        `✂️ *${sc('short link')}*:\n${result.url}\n\n` +
                        `🏷️ *${sc('alias')}*: ${result.aliasUsed}\n` +
                        `⚡ *${sc('speed')}*: ${elapsedSec}s\n\n` +
                        `✨ ${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ`;

                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    await conn.sendMessage(from, { image: { url: qrApiUrl }, caption: imageCaption }, { quoted: mek });
                    return conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
                }

                // සාමාන්‍ය අවස්ථාවලදී Text + Button යැවීම
                const textMessage =
                    `🔗 *${sc('link shortened successfully')}* ✅\n` +
                    `${bar(100)} 100%\n\n` +
                    `🌐 *${sc('original')}*:\n${targetUrl}\n\n` +
                    `✂️ *${sc('short link')}*:\n${result.url}\n\n` +
                    `🏷️ *${sc('alias')}*: ${result.aliasUsed}\n` +
                    `⚡ *${sc('speed')}*: ${elapsedSec}s\n\n` +
                    `🔲 *QR Code එක ලබාගැනීමට පහත Button එක ඔබන්න:* \n` +
                    `\n\`${prefix}qrgen${result.url}\`\n\n` +
                    `✨ ${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ`;

                // Interactive Button Structure
                const buttons = [
                    { buttonId: `${prefix}qrgen ${result.url}`, buttonText: { displayText: '🔲 Get QR Code' }, type: 1 }
                ];

                const buttonPayload = {
                    text: textMessage,
                    footer: '𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐀𝐞𝐬𝐭𝐡𝐚𝐭𝐢𝐜 𝐐𝐮𝐞𝐞𝐧',
                    buttons: buttons,
                    headerType: 1
                };

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                
                try {
                    // Button එක සමඟ යැවීම
                    await conn.sendMessage(from, buttonPayload, { quoted: mek });
                } catch (btnErr) {
                    // Bot Base එකේ Buttons Support නැත්නම් සාමාන්‍ය Text එක ලෙස යැවීම
                    await reply(textMessage);
                }

                await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });

            } catch (err) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
                await reply(`❌ ${sc('shortening failed')}: ${err.message}`);
            }
        } catch (error) {
            console.error('❌ TINYURL ERROR:', error);
            return reply(`❌ ${sc('error')}: ${error.message}`);
        }
    }
);

