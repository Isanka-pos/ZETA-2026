// plugins/tinyurl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://tinyurl.com/api-create.php';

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

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function isValidUrl(str) {
    try {
        const u = new URL(str);
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (_) {
        return false;
    }
}

async function shortenUrl(targetUrl) {
    const apiUrl = `${API_BASE}?url=${encodeURIComponent(targetUrl)}`;

    const res = await axios.get(apiUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            Accept: 'text/plain'
        },
        timeout: 30000
    });

    const shortUrl = String(res.data || '').trim();

    if (!shortUrl || !shortUrl.startsWith('http')) {
        throw new Error('TinyURL did not return a valid link');
    }

    return shortUrl;
}

// ============================================
// ===== MAIN COMMAND: .tinyurl =====
// ============================================

cmd(
    {
        pattern: 'tinyurl',
        desc: 'Shorten a long URL using TinyURL',
        category: 'tools',
        react: '🔗',
        filename: __filename
    },
    async (conn, mek, m, { from, reply, args }) => {
        try {
            const prefix = config.PREFIX || '.';
            const targetUrl = args.join(' ').trim();

            if (!targetUrl) {
                return reply(
                    `🔗 ${sc('tinyurl shortener')}\n\n` +
                    `${sc('usage')}:\n` +
                    `${prefix}tinyurl <url>\n\n` +
                    `${sc('example')}:\n` +
                    `${prefix}tinyurl https://example.com/very/long/link\n\n` +
                    `✨ ${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ`
                );
            }

            if (!isValidUrl(targetUrl)) {
                return reply(`❌ ${sc('invalid url')}. ${sc('example')}: ${prefix}tinyurl https://example.com`);
            }

            const loading = await reply(
                `🔗 ${sc('shortening link')}...\n\n` +
                `${bar(35)} 35%\n` +
                `⚡ ${sc('contacting tinyurl')}...`
            );

            const startedAt = Date.now();

            try {
                const shortUrl = await shortenUrl(targetUrl);
                const elapsedMs = Date.now() - startedAt;
                const elapsedSec = (elapsedMs / 1000).toFixed(2);

                const message =
                    `🔗 ${sc('link shortened')} ✅\n` +
                    `${bar(100)} 100%\n\n` +
                    `🌐 ${sc('original')}:\n${targetUrl}\n\n` +
                    `✂️ ${sc('short link')}:\n${shortUrl}\n\n` +
                    `⚡ ${sc('speed')}: ${elapsedSec}s\n\n` +
                    `✨ ${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ`;

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await reply(message);
            } catch (err) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await reply(`❌ ${sc('shortening failed')}: ${err.message}`);
            }
        } catch (error) {
            console.error('❌ TINYURL ERROR:', error);
            return reply(`❌ ${sc('error')}: ${error.message}`);
        }
    }
);

