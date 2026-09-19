// plugins/ttt.js

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');
const config = require('../config');

// ============================================
// ===== CONFIG =====
// ============================================
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const MIN_VIDEO_BYTES = 100 * 1024;       // 100 KB minimum
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB max

// ============================================
// ===== URL VALIDATOR =====
// ============================================
function isTikTokUrl(url) {
    return /^https?:\/\/(www\.|m\.|vm\.|vt\.)?(tiktok\.com|douyin\.com)\//i.test(url);
}

// ============================================
// ===== MP4 MAGIC BYTES CHECK =====
// Real MP4 එකේ offset 4 එකේ "ftyp" තියෙනවා
// ============================================
function isMP4(buffer) {
    if (!buffer || buffer.length < 12) return false;
    const ftyp = buffer.slice(4, 8).toString('ascii');
    return ftyp === 'ftyp' || ftyp === 'mp42' || ftyp === 'isom' || ftyp === 'mp41';
}

// ============================================
// ===== METHOD 1: tikwm.com API =====
// ============================================
async function fetchViaTikwm(url) {
    const res = await axios.get('https://www.tikwm.com/api/', {
        params: { url, hd: 1 },
        headers: {
            'User-Agent': USER_AGENT,
            'Accept': 'application/json',
        },
        timeout: 30000,
        validateStatus: () => true,
    });

    if (res.status !== 200 || !res.data) throw new Error(`tikwm HTTP ${res.status}`);
    if (res.data.code !== 0) throw new Error(res.data.msg || 'tikwm failed');

    const d = res.data.data;
    if (!d) throw new Error('tikwm: no data');

    // Prefer HD → no-WM SD → WM play
    const videoUrl = d.hdplay || d.play || d.wmplay;
    if (!videoUrl) throw new Error('tikwm: no video URL');

    // tikwm returns relative URLs sometimes
    const fullUrl = videoUrl.startsWith('http') ? videoUrl : `https://www.tikwm.com${videoUrl}`;

    return {
        videoUrl: fullUrl,
        title: d.title || '',
        author: d.author?.unique_id || d.author?.nickname || '',
        duration: d.duration || 0,
        source: 'tikwm',
    };
}

// ============================================
// ===== METHOD 2: SnapTik (fallback) =====
// ============================================
async function fetchViaSnapTik(url) {
    // Step 1: Get session
    const home = await axios.get('https://snaptik.app/en3', {
        headers: { 'User-Agent': USER_AGENT },
        timeout: 20000,
        validateStatus: () => true,
    });

    const setCookie = home.headers['set-cookie'] || [];
    const cookie = setCookie.map(c => c.split(';')[0]).join('; ');
    const html = home.data || '';
    const tokenMatch =
        html.match(/name=["']token["']\s+value=["']([^"']+)["']/i) ||
        html.match(/token\s*[:=]\s*["']([a-zA-Z0-9_\-]+)["']/i);
    const token = tokenMatch ? tokenMatch[1] : null;

    // Step 2: POST to action.php
    const formData = new URLSearchParams();
    formData.append('url', url);
    if (token) formData.append('token', token);

    const res = await axios.post('https://snaptik.app/action.php', formData.toString(), {
        headers: {
            'User-Agent': USER_AGENT,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Origin': 'https://snaptik.app',
            'Referer': 'https://snaptik.app/en3',
            ...(cookie ? { 'Cookie': cookie } : {}),
        },
        timeout: 40000,
        validateStatus: () => true,
    });

    if (res.status !== 200 || !res.data) throw new Error(`snaptik HTTP ${res.status}`);

    const $ = cheerio.load(res.data);

    // Try multiple selectors
    let videoUrl = null;
    const selectors = [
        'a.download-button[href*="http"]',
        'a[href*="tikcdn"]',
        'a[href*="tiktokcdn"]',
        'a.btn-download',
        'a.download-link',
    ];

    for (const sel of selectors) {
        const el = $(sel).first();
        if (el.length) {
            let href = el.attr('href');
            if (href && !href.startsWith('http')) {
                href = href.startsWith('//') ? 'https:' + href : 'https://snaptik.app' + href;
            }
            if (href && href.startsWith('http')) {
                videoUrl = href;
                break;
            }
        }
    }

    if (!videoUrl) {
        // Regex fallback
        const m = String(res.data).match(/href=["'](https?:\/\/[^"']*?(?:tikcdn|tiktokcdn)[^"']+)["']/i);
        if (m) videoUrl = m[1];
    }

    if (!videoUrl) throw new Error('snaptik: no download link');

    const title = $('.video-title, .title, h3').first().text().trim().slice(0, 100);

    return {
        videoUrl,
        title,
        author: '',
        duration: 0,
        source: 'snaptik',
    };
}

// ============================================
// ===== DOWNLOAD + VALIDATE VIDEO =====
// ============================================
async function downloadVideo(url, referer = 'https://www.tiktok.com/') {
    const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: MAX_VIDEO_BYTES + 5 * 1024 * 1024,
        maxBodyLength: MAX_VIDEO_BYTES + 5 * 1024 * 1024,
        headers: {
            'User-Agent': USER_AGENT,
            'Referer': referer,
            'Accept': 'video/mp4,video/*,*/*;q=0.8',
        },
        validateStatus: () => true,
    });

    if (res.status !== 200) throw new Error(`Download HTTP ${res.status}`);

    const contentType = String(res.headers['content-type'] || '').toLowerCase();
    const buffer = Buffer.from(res.data);

    console.log('[TTT] Download:');
    console.log('   status:', res.status);
    console.log('   content-type:', contentType);
    console.log('   size:', buffer.length, 'bytes');
    console.log('   first 8 bytes:', buffer.slice(0, 8).toString('hex'));
    console.log('   ftyp check:', isMP4(buffer));

    // ✅ Validation 1: Must be video content-type
    const looksLikeVideo =
        contentType.includes('video') ||
        contentType.includes('octet-stream') ||
        contentType.includes('mp4');

    // ✅ Validation 2: Must be valid MP4
    const validMP4 = isMP4(buffer);

    // ✅ Validation 3: Size check
    if (buffer.length < MIN_VIDEO_BYTES) {
        throw new Error(`File එක ලොකු නෑ (${(buffer.length / 1024).toFixed(1)} KB). Video එක නොවෙන්න පුළුවන්.`);
    }

    if (!validMP4 && !looksLikeVideo) {
        throw new Error(`File එක video එකක් නොවෙයි (content-type: ${contentType || 'unknown'})`);
    }

    return buffer;
}

// ============================================
// ===== MAIN CMD: .ttt <url> =====
// ============================================
cmd({
    pattern: 'ttt',
    alias: ['', ''],
    desc: 'Download TikTok video without watermark',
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
            `*ᴜꜱᴀɢᴇ:*\n${prefix}ttt <tiktok url>\n\n` +
            `*ᴇxᴀᴍᴘʟᴇ:*\n${prefix}ttt https://vm.tiktok.com/ZMxxxxxx/\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }

    if (!isTikTokUrl(url)) {
        return reply(`❌ *ɪɴᴠᴀʟɪᴅ ᴛɪᴋᴛᴏᴋ ᴜʀʟ*`);
    }

    const loading = await reply('🔍 *ꜰᴇᴛᴄʜɪɴɢ ᴠɪᴅᴇᴏ ɪɴꜰᴏ...*');

    // ===== Try Method 1 (tikwm) → Method 2 (snaptik) =====
    let info = null;
    let lastErr = null;

    try {
        await conn.sendMessage(from,
            { text: '🌐 *ᴛʀʏɪɴɢ ᴍᴇᴛʜᴏᴅ 1 (ᴛɪᴋᴡᴍ)...*', edit: loading.key }).catch(() => {});
        info = await fetchViaTikwm(url);
        console.log('[TTT] ✅ tikwm OK');
    } catch (e1) {
        console.log('[TTT] ❌ tikwm failed:', e1.message);
        lastErr = e1;

        try {
            await conn.sendMessage(from,
                { text: '🌐 *ᴛʀʏɪɴɢ ᴍᴇᴛʜᴏᴅ 2 (ꜱɴᴀᴘᴛɪᴋ)...*', edit: loading.key }).catch(() => {});
            info = await fetchViaSnapTik(url);
            console.log('[TTT] ✅ snaptik OK');
        } catch (e2) {
            console.log('[TTT] ❌ snaptik failed:', e2.message);
            lastErr = e2;
        }
    }

    if (!info) {
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        return reply(
            `❌ *ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ*\n` +
            `━━━━━━━━━━━━━━━\n\n${lastErr?.message || 'Unknown error'}`
        );
    }

    // ===== Download =====
    try {
        await conn.sendMessage(from,
            { text: `⬇️ *ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ (${info.source})...*`, edit: loading.key }).catch(() => {});

        const videoBuffer = await downloadVideo(info.videoUrl);
        const sizeMB = (videoBuffer.length / 1024 / 1024).toFixed(2);

        if (videoBuffer.length > MAX_VIDEO_BYTES) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ Video ලොකුයි (*${sizeMB} MB*). WhatsApp limit 60MB.`);
        }

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        // ===== Caption =====
        const caption =
            `🎵 *ᴛɪᴋᴛᴏᴋ ᴠɪᴅᴇᴏ*\n` +
            `━━━━━━━━━━━━━━━\n` +
            (info.title ? `📌 ${info.title.slice(0, 80)}\n` : '') +
            (info.author ? `👤 @${String(info.author).replace('@', '')}\n` : '') +
            (info.duration ? `⏱ ${info.duration}s\n` : '') +
            `📦 ${sizeMB} MB\n` +
            `🔗 ${info.source}\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

        // ===== Send video (with fallback to document) =====
        try {
            await conn.sendMessage(from, {
                video: videoBuffer,
                caption,
                mimetype: 'video/mp4',
                fileName: `tiktok_${Date.now()}.mp4`,
            }, { quoted: mek });
            console.log('[TTT] ✅ Sent as video');
        } catch (sendErr) {
            console.error('[TTT] Video send fail:', sendErr.message);
            await conn.sendMessage(from, {
                document: videoBuffer,
                mimetype: 'video/mp4',
                fileName: `tiktok_${Date.now()}.mp4`,
                caption,
            }, { quoted: mek });
            console.log('[TTT] ✅ Sent as document');
        }

    } catch (err) {
        console.error('❌ TTT Error:', err.message);
        await conn.sendMessage(from, {
            text:
                `❌ *ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ*\n` +
                `━━━━━━━━━━━━━━━\n\n${err.message}\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`,
            edit: loading.key,
        }).catch(() => {});
    }
});
