// plugins/screenshot.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'wxa_f_1aee13e60b';
const API_BASE = 'https://apis.xwolf.space/api/tools/screenshot';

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

async function takeScreenshot(targetUrl, { viewport = 'desktop', fullPage = false } = {}) {
    const apiUrl = `${API_BASE}?url=${encodeURIComponent(targetUrl)}&viewport=${encodeURIComponent(viewport)}&full_page=${fullPage}&key=${API_KEY}`;

    const res = await axios.get(apiUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            Accept: 'application/json'
        },
        timeout: 60000
    });

    if (!res.data || !res.data.success) {
        throw new Error(res.data?.message || 'Screenshot failed');
    }

    return res.data;
}

// ============================================
// ===== MAIN COMMAND: .ss =====
// ============================================

cmd(
    {
        pattern: 'ss',
        alias: ['', ''],
        desc: 'Take a smooth, high quality screenshot of any website',
        category: 'tools',
        react: '📸',
        filename: __filename
    },
    async (conn, mek, m, { from, reply, args, quoted }) => {
        try {
            const prefix = config.PREFIX || '.';
            const raw = args.join(' ').trim();

            if (!raw) {
                return reply(
                    `📸 ${sc('screenshot tool')}\n\n` +
                    `${sc('usage')}:\n` +
                    `${prefix}ss <url>\n` +
                    `${prefix}ss <url> -m        ${sc('mobile view')}\n` +
                    `${prefix}ss <url> -f        ${sc('full page')}\n\n` +
                    `${sc('example')}:\n` +
                    `${prefix}ss https://example.com -f\n\n` +
                    `${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ ✨`
                );
            }

            const isMobile = /(^|\s)-m(\s|$)/.test(raw);
            const isFull = /(^|\s)-f(\s|$)/.test(raw);
            const targetUrl = raw.replace(/-m|-f/g, '').trim();

            if (!isValidUrl(targetUrl)) {
                return reply(`❌ ${sc('invalid url')}. ${sc('example')}: ${prefix}ss https://example.com`);
            }

            const viewport = isMobile ? 'mobile' : 'desktop';

            const loading = await reply(
                `📸 ${sc('capturing screenshot')}...\n\n` +
                `🔗 ${targetUrl}\n` +
                `🖥️ ${sc(viewport)}${isFull ? ` • ${sc('full page')}` : ''}\n` +
                `${bar(35)} 35%\n` +
                `⚡ ${sc('rendering')}...`
            );

            const startedAt = Date.now();

            try {
                const data = await takeScreenshot(targetUrl, { viewport, fullPage: isFull });
                const elapsedMs = Date.now() - startedAt;
                const elapsedSec = (elapsedMs / 1000).toFixed(2);

                if (!data.image_base64) {
                    return reply(`❌ ${sc('no image returned. try again.')}`);
                }

                const imgBuffer = Buffer.from(data.image_base64, 'base64');

                const caption =
                    `📸 ${sc('screenshot ready')} ✅\n` +
                    `${bar(100)} 100%\n\n` +
                    `🔗 ${sc('url')}: ${data.url || targetUrl}\n` +
                    `🖥️ ${sc('viewport')}: ${sc(data.viewport || viewport)}\n` +
                    `📄 ${sc('full page')}: ${data.full_page ? sc('yes') : sc('no')}\n` +
                    `🖼️ ${sc('format')}: ${(data.format || 'png').toUpperCase()}\n` +
                    `⚡ ${sc('speed')}: ${elapsedSec}s\n\n` +
                    `✨ ${sc('powered by')} ᴢᴇᴛᴀ ᴍᴅ`;

                await conn.sendMessage(
                    from,
                    {
                        image: imgBuffer,
                        caption
                    },
                    { quoted: mek }
                );

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            } catch (err) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await reply(`❌ ${sc('screenshot failed')}: ${err.message}`);
            }
        } catch (error) {
            console.error('❌ SCREENSHOT ERROR:', error);
            return reply(`❌ ${sc('error')}: ${error.message}`);
        }
    }
);

