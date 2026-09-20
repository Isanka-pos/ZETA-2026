// plugins/wpdp.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIG =====
// ============================================
const TOOLZIN_BASE = 'https://toolzin.com';
const API_ENDPOINT = `${TOOLZIN_BASE}/app/controllers/NewDownloader.php`;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// ============================================
// ===== STEP 1: Toolzin පිටුවෙන් token/secret ගන්න =====
// ============================================
async function getToolzinSession() {
    const res = await axios.get(`${TOOLZIN_BASE}/tools/whatsapp-dp-downloader/`, {
        headers: {
            'User-Agent': USER_AGENT,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        timeout: 30000,
        validateStatus: () => true,
    });

    if (res.status !== 200) throw new Error(`Toolzin HTTP ${res.status}`);

    const html = res.data || '';

    // Cookies
    const setCookie = res.headers['set-cookie'] || [];
    const cookie = setCookie.map(c => c.split(';')[0]).join('; ');

    // Token හොයන්න
    const tokenMatch = html.match(/name="token"\s+value="([^"]+)"/);
    const secretMatch = html.match(/name="secret"\s+value="([^"]+)"/);
    const handleMatch = html.match(/name="handle"\s+value="([^"]+)"/);
    const infoMatch = html.match(/name="info"\s+value='([^']+)'/);

    if (!tokenMatch || !secretMatch) {
        throw new Error('Token/secret හමු නොවීය');
    }

    return {
        cookie,
        token: tokenMatch[1],
        secret: secretMatch[1],
        handle: handleMatch ? handleMatch[1] : 'whatsapp_new',
        info: infoMatch ? infoMatch[1] : '{}',
    };
}

// ============================================
// ===== STEP 2: Phone number එක යවලා DP ගන්න =====
// ============================================
async function fetchDp(phoneNumber, session) {
    // Phone number එක format කරන්න (country code එකත් එක්ක)
    let formattedPhone = phoneNumber.replace(/\D/g, ''); // අංක විතරක්
    let ccode = '';

    // Country code එක වෙන් කරන්න (සරල උපකල්පනය)
    if (formattedPhone.startsWith('94')) {
        ccode = '94';
        formattedPhone = formattedPhone.substring(2);
    } else if (formattedPhone.startsWith('0')) {
        formattedPhone = formattedPhone.substring(1);
        ccode = '94'; // Default LK
    }

    const formData = new URLSearchParams();
    formData.append('token', session.token);
    formData.append('secret', session.secret);
    formData.append('handle', session.handle);
    formData.append('info', session.info);
    formData.append('phone', formattedPhone);
    formData.append('ccode', ccode || '94');
    formData.append('submit', '');

    const res = await axios.post(API_ENDPOINT, formData.toString(), {
        headers: {
            'User-Agent': USER_AGENT,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Accept': 'text/html, */*; q=0.01',
            'X-Requested-With': 'XMLHttpRequest',
            'Origin': TOOLZIN_BASE,
            'Referer': `${TOOLZIN_BASE}/tools/whatsapp-dp-downloader/`,
            ...(session.cookie ? { 'Cookie': session.cookie } : {}),
        },
        timeout: 45000,
        validateStatus: () => true,
    });

    if (res.status !== 200) throw new Error(`API HTTP ${res.status}`);

    return res.data;
}

// ============================================
// ===== STEP 3: ප්‍රතිචාරයෙන් DP URL එක ගන්න =====
// ============================================
function parseDpUrl(html) {
    if (!html || typeof html !== 'string') return null;

    // රූප URL එක හොයන්න — img tag එකේ src එක
    const imgMatch = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgMatch) {
        let url = imgMatch[1];
        if (url.startsWith('//')) url = 'https:' + url;
        if (url.startsWith('/')) url = TOOLZIN_BASE + url;
        return url;
    }

    // "View Full Size" ලින්ක් එක හොයන්න
    const linkMatch = html.match(/href=["']([^"']*\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
    if (linkMatch) {
        let url = linkMatch[1];
        if (url.startsWith('//')) url = 'https:' + url;
        if (url.startsWith('/')) url = TOOLZIN_BASE + url;
        return url;
    }

    // Background image
    const bgMatch = html.match(/background-image:\s*url\(['"]?([^'")]+)['"]?\)/i);
    if (bgMatch) {
        let url = bgMatch[1];
        if (url.startsWith('//')) url = 'https:' + url;
        if (url.startsWith('/')) url = TOOLZIN_BASE + url;
        return url;
    }

    return null;
}

// ============================================
// ===== MAIN CMD: .wpdp <number> =====
// ============================================
cmd({
    pattern: 'wpdp',
    alias: ['', '', ''],
    desc: 'WhatsApp DP downloader (Toolzin)',
    category: 'download',
    react: '📷',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    const prefix = config.PREFIX || '.';
    const input = (q || '').trim();

    if (!input) {
        return reply(
            `📷 *ᴡʜᴀᴛꜱᴀᴘᴘ ᴅᴘ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ*\n` +
            `━━━━━━━━━━━━━━━\n\n` +
            `*ᴜꜱᴀɢᴇ:*\n` +
            `${prefix}wpdp <phone number>\n\n` +
            `*ᴇxᴀᴍᴘʟᴇ:*\n` +
            `${prefix}wpdp 94771234567\n` +
            `${prefix}wpdp +94771234567\n\n` +
            `📌 Country code එකත් එක්ක දෙන්න\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }

    // Phone number එක validate කරන්න
    const cleaned = input.replace(/[^\d+]/g, '');
    if (cleaned.length < 7) {
        return reply('❌ *ɪɴᴠᴀʟɪᴅ ᴘʜᴏɴᴇ ɴᴜᴍʙᴇʀ*');
    }

    const loading = await reply('🔍 *ᴅᴘ ʜᴏʏᴀᴍɪɴ...*');

    try {
        // Session එක ගන්න
        const session = await getToolzinSession();

        // DP එක ගන්න
        const html = await fetchDp(cleaned, session);
        const dpUrl = parseDpUrl(html);

        if (!dpUrl) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(
                `❌ *ᴅᴘ ʜᴀᴍᴜ ᴠᴜɴᴇ ɴᴀᴀ*\n\n` +
                `📌 *හේතු විය හැක:*\n` +
                `• අංකය private ද?\n` +
                `• DP public නොවෙන්න පුළුවන්\n` +
                `• අංකය වැරදි විය හැක\n` +
                `• reCAPTCHA අවහිර කිරීම\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        }

        // පින්තූරය බාගන්න
        const imgRes = await axios.get(dpUrl, {
            responseType: 'arraybuffer',
            timeout: 30000,
            headers: { 'User-Agent': USER_AGENT },
            validateStatus: () => true,
        });

        if (imgRes.status !== 200 || !imgRes.data) {
            throw new Error('DP බාගත කිරීම අසාර්ථක');
        }

        const buffer = Buffer.from(imgRes.data);

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        // WhatsApp එකට යවන්න
        await conn.sendMessage(from, {
            image: buffer,
            caption:
                `📷 *ᴡʜᴀᴛꜱᴀᴘᴘ ᴘʀᴏꜰɪʟᴇ ᴘɪᴄᴛᴜʀᴇ*\n` +
                `━━━━━━━━━━━━━━━\n` +
                `📱 *ɴᴜᴍʙᴇʀ:* ${cleaned}\n` +
                `🖼️ *ꜱɪᴢᴇ:* ${(buffer.length / 1024).toFixed(1)} KB\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        }, { quoted: mek });

    } catch (err) {
        console.error('❌ WPDP Error:', err.message);
        await conn.sendMessage(from, {
            text:
                `❌ *ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `${err.message}\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`,
            edit: loading.key,
        }).catch(() => {});
    }
});
