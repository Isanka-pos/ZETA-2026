// plugins/ttt.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');
const config = require('../config');

// ============================================
// ===== CONFIG =====
// ============================================
const SNAPTIK_BASE = 'https://snaptik.app';
const SNAPTIK_ACTION = 'https://snaptik.app/action.php';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// ============================================
// ===== URL VALIDATOR =====
// ============================================
function isTikTokUrl(url) {
    return /^https?:\/\/(www\.|m\.|vm\.|vt\.)?(tiktok\.com|douyin\.com)\//i.test(url);
}

// ============================================
// ===== STEP 1: Get cookies + token =====
// ============================================
async function getSession() {
    const res = await axios.get(`${SNAPTIK_BASE}/en3`, {
        headers: {
            'User-Agent': USER_AGENT,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
        },
        timeout: 30000,
        validateStatus: () => true,
    });

    // Extract cookies
    const setCookie = res.headers['set-cookie'] || [];
    const cookie = setCookie.map(c => c.split(';')[0]).join('; ');

    // Extract token from HTML if exists
    let token = null;
    const html = res.data || '';
    const tokenMatch =
        html.match(/name=["']token["']\s+value=["']([^"']+)["']/i) ||
        html.match(/token\s*[:=]\s*["']([a-zA-Z0-9_\-]+)["']/i);
    if (tokenMatch) token = tokenMatch[1];

    return { cookie, token };
}

// ============================================
// ===== STEP 2: Submit URL to snaptik =====
// ============================================
async function fetchSnapTik(tiktokUrl) {
    const { cookie, token } = await getSession();

    const formData = new URLSearchParams();
    formData.append('url', tiktokUrl);
    if (token) formData.append('token', token);

    const res = await axios.post(SNAPTIK_ACTION, formData.toString(), {
        headers: {
            'User-Agent': USER_AGENT,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Origin': SNAPTIK_BASE,
            'Referer': `${SNAPTIK_BASE}/en3`,
            ...(cookie ? { 'Cookie': cookie } : {}),
        },
        timeout: 45000,
        validateStatus: () => true,
    });

    if (res.status !== 200 || !res.data) {
        throw new Error(`SnapTik HTTP ${res.status}`);
    }

    return res.data;
}

// ============================================
// ===== STEP 3: Parse download links =====
// ============================================
function parseDownloadLinks(html) {
    const $ = cheerio.load(html);
    const results = {
        title: '',
        author: '',
        thumbnail: '',
        noWatermark: null,
        watermark: null,
        audio: null,
        images: [],
    };

    // Title
    const titleEl = $('.video-title, .title, h3').first();
    if (titleEl.length) results.title = titleEl.text().trim().slice(0, 100);

    // Thumbnail
    const thumbEl = $('.video-thumb img, .thumbnail img, img.video-thumb').first();
    if (thumbEl.length) results.thumbnail = thumbEl.attr('src') || '';

    // Download buttons — main strategy
    $('a.download-button, a.button, a.btn, a[href*="download"]').each((_, el) => {
        const $el = $(el);
        const href = $el.attr('href') || '';
        const text = ($el.text() || '').toLowerCase().trim();

        if (!href || href.startsWith('#') || href.startsWith('/') && !href.includes('http')) return;

        // Resolve relative URLs
        let fullUrl = href;
        if (href.startsWith('/')) fullUrl = SNAPTIK_BASE + href;
        if (href.startsWith('//')) fullUrl = 'https:' + href;

        // Categorize
        if (/no\s*watermark|hd|without/i.test(text)) {
            if (!results.noWatermark) results.noWatermark = fullUrl;
        } else if (/watermark/i.test(text) && !/no/i.test(text)) {
            if (!results.watermark) results.watermark = fullUrl;
        } else if (/mp3|audio|music/i.test(text)) {
            if (!results.audio) results.audio = fullUrl;
        } else if (/photo|image|slide/i.test(text)) {
            // Slideshow images
        } else {
            // Default fallback — treat as no watermark
            if (!results.noWatermark) results.noWatermark = fullUrl;
        }
    });

    // If no download buttons found, try direct link extraction
    if (!results.noWatermark) {
        const directMatch = html.match(/href=["'](https?:\/\/[^"']*?(?:tikcdn|tiktokcdn|snaptik)[^"']+)["']/i);
        if (directMatch) results.noWatermark = directMatch[1];
    }

    // Fallback — try button onclick
    if (!results.noWatermark) {
        const btnEl = $('button[data-url], a[data-url]').first();
        if (btnEl.length) {
            const dataUrl = btnEl.attr('data-url');
            if (dataUrl && dataUrl.startsWith('http')) results.noWatermark = dataUrl;
        }
    }

    // Extract slideshow images
    $('.slide-image img, .photo-download img, img[data-slide]').each((_, el) => {
        const src = $(el).attr('src');
        if (src && src.startsWith('http')) results.images.push(src);
    });

    return results;
}

// ============================================
// ===== STEP 4: Download video buffer =====
// ============================================
async function downloadVideo(url) {
    const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: 100 * 1024 * 1024, // 100MB
        maxBodyLength: 100 * 1024 * 1024,
        headers: {
            'User-Agent': USER_AGENT,
            'Referer': `${SNAPTIK_BASE}/`,
            'Accept': 'video/*,application/octet-stream,*/*',
        },
        validateStatus: () => true,
    });

    if (res.status !== 200) throw new Error(`Video HTTP ${res.status}`);
    const buf = Buffer.from(res.data);
    if (buf.length < 10000) throw new Error('Video file too small');
    return buf;
}

// ============================================
// ===== MAIN CMD: .ttt <url> =====
// ============================================
cmd({
    pattern: 'ttt',
    alias: ['', ''],
    desc: 'Download TikTok video without watermark (SnapTik)',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    const prefix = config.PREFIX || '.';
    const url = (q || '').trim().split(/\s+/)[0];

    // ===== No URL =====
    if (!url) {
        return reply(
            `🎵 *ᴛɪᴋᴛᴏᴋ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ*\n` +
            `━━━━━━━━━━━━━━━\n\n` +
            `*ᴜꜱᴀɢᴇ:*\n` +
            `${prefix}ttt <tiktok url>\n\n` +
            `*ᴇxᴀᴍᴘʟᴇ:*\n` +
            `${prefix}ttt https://vm.tiktok.com/ZMxxxxxx/\n\n` +
            `*ꜱᴜᴘᴘᴏʀᴛᴇᴅ:*\n` +
            `• tiktok.com\n` +
            `• vm.tiktok.com\n` +
            `• vt.tiktok.com\n` +
            `• douyin.com\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }

    // ===== Validate =====
    if (!isTikTokUrl(url)) {
        return reply(`❌ *ɪɴᴠᴀʟɪᴅ ᴛɪᴋᴛᴏᴋ ᴜʀʟ*\n\nExample:\nhttps://vm.tiktok.com/ZMxxxxxx/`);
    }

    const loading = await reply('🔍 *ᴄᴏɴɴᴇᴄᴛɪɴɢ ᴛᴏ ꜱɴᴀᴘᴛɪᴋ...*');

    try {
        // ===== Fetch from SnapTik =====
        await conn.sendMessage(from,
            { text: '🌐 *ꜰᴇᴛᴄʜɪɴɢ ᴠɪᴅᴇᴏ ɪɴꜰᴏ...*', edit: loading.key }).catch(() => {});

        const html = await fetchSnapTik(url);
        const info = parseDownloadLinks(html);

        console.log('[TTT] Parsed:', {
            title: info.title,
            hasNoWM: !!info.noWatermark,
            hasWM: !!info.watermark,
            hasAudio: !!info.audio,
        });

        if (!info.noWatermark) {
            // Dump HTML for debug
            console.log('[TTT] HTML preview:', String(html).slice(0, 500));
            throw new Error('No download link found. TikTok URL එක private හෝ delete වෙලා වෙන්න පුළුවන්.');
        }

        // ===== Download video =====
        await conn.sendMessage(from,
            { text: '⬇️ *ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ ᴠɪᴅᴇᴏ...*', edit: loading.key }).catch(() => {});

        const videoBuffer = await downloadVideo(info.noWatermark);
        const sizeMB = (videoBuffer.length / 1024 / 1024).toFixed(2);

        console.log('[TTT] Video size:', sizeMB, 'MB');

        // WhatsApp video limit ~64MB (practical ~50MB)
        if (videoBuffer.length > 60 * 1024 * 1024) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *ᴠɪᴅᴇᴏ ʟᴀʀɢᴇ* (${sizeMB} MB)\n\nWhatsApp limit ~60 MB`);
        }

        // ===== Send caption =====
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        const caption =
            `🎵 *ᴛɪᴋᴛᴏᴋ ᴠɪᴅᴇᴏ*\n` +
            `━━━━━━━━━━━━━━━\n` +
            (info.title ? `📌 ${info.title.slice(0, 80)}\n` : '') +
            (info.author ? `👤 @${info.author.replace('@', '')}\n` : '') +
            `📦 ${sizeMB} MB\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

        // ===== Send video =====
        try {
            await conn.sendMessage(from, {
                video: videoBuffer,
                caption,
                mimetype: 'video/mp4',
            }, { quoted: mek });

        } catch (sendErr) {
            console.error('[TTT] Video send fail:', sendErr.message);
            // Fallback: send as document
            await conn.sendMessage(from, {
                document: videoBuffer,
                mimetype: 'video/mp4',
                fileName: `tiktok_${Date.now()}.mp4`,
                caption: `🎵 TikTok video (${sizeMB} MB)`,
            }, { quoted: mek });
        }

        console.log('[TTT] ✅ Sent');

    } catch (err) {
        console.error('❌ TTT Error:', err.message);
        await conn.sendMessage(from, {
            text:
                `❌ *ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `${err.message}\n\n` +
                `📌 *ᴄʜᴇᴄᴋ:*\n` +
                `• URL එක valid ද?\n` +
                `• Video එක private ද?\n` +
                `• Video එක delete වෙලා ද?\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`,
            edit: loading.key,
        }).catch(() => {});
    }
});
