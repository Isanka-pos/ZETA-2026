// plugins/treact.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const { isVerified, isLidVerified, linkLid, resolveSenderNumber, cleanNumber, validNumber, jidToNumber, VERIFY_URL } = require('../lib/verify');

// ============================================
// ===== CONFIG =====
// ============================================
const API_URL = 'https://wp-react-hub.vercel.app/api/submit';
const SITE_URL = 'https://wp-react-hub.vercel.app';

const DEFAULT_COUNT = 350;
const DEFAULT_EMOJIS = ['❤️', '🔥'];
const ALLOWED_COUNTS = [10, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500];
const MAX_EMOJIS = 6;
const VERIFY_URL = 'Owner-Only';

// ============================================
// ===== HELPERS =====
// ============================================
function splitEmojis(input) {
    if (!input) return [];
    try {
        if (typeof Intl !== 'undefined' && Intl.Segmenter) {
            const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
            return Array.from(segmenter.segment(input))
                .map(s => s.segment.trim())
                .filter(s => s && s !== ',');
        }
    } catch (_) {}
    return input.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
}

function isValidChannelUrl(url) {
    return /^https?:\/\/(www\.)?whatsapp\.com\/channel\//i.test(url);
}

function closestAllowedCount(n) {
    return ALLOWED_COUNTS.reduce((a, b) =>
        Math.abs(b - n) < Math.abs(a - n) ? b : a
    );
}

// ============================================
// ===== MAIN CMD: .treact <url> [count] [emojis] =====
// ============================================
cmd({
    pattern: 'treact',
    alias: ['', '', ''],
    desc: 'Send reactions to a WhatsApp channel post via WP React HUB',
    category: 'tools',
    react: '❤️',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender, participants }) => {
    const prefix = config.PREFIX || '.';

    try {
        // ===== Verification gate — verified numbers only =====
        const lidUser = String(sender || '').endsWith('@lid') ? jidToNumber(sender) : null;
        const qParts = (q || '').trim().split(/\s+/);

        // ".treact link 947xxxxxxxx" — for senders WhatsApp shows as @lid (phone number hidden)
        if ((qParts[0] || '').toLowerCase() === 'link') {
            const num = cleanNumber(qParts[1] || '');
            if (!lidUser) {
                return reply(
                    `ℹ️ ඔයාගේ number එක (+${jidToNumber(sender)}) bot එකට පේනවා — link කරන්න ඕන නෑ.\n\n` +
                    `Web එකේ ඔය number එකම verify කරන්න:\n${VERIFY_URL}`
                );
            }
            if (!validNumber(num)) {
                return reply(`❌ Number එක දාන්න.\n\nExample: *${prefix}treact link 94771234567*`);
            }
            let linked = false;
            try { linked = await linkLid(num, lidUser); }
            catch (e) {
                console.error('❌ TReact link failed:', e.message);
                return reply('⚠️ Link කරන්න බැරි උනා (database busy). ටිකක් ඉඳලා ආයෙ try කරන්න.');
            }
            if (!linked) {
                return reply(`⚠️ +${num} verify කරලා නෑ. කලින් web එකේ verify කරන්න:\n${VERIFY_URL}`);
            }
            return reply(`✅ *ʟɪɴᴋᴇᴅ!* දැන් *${prefix}treact* use කරන්න පුළුවන්.`);
        }

        let phone = null;
        let verified = false;
        try {
            phone = await resolveSenderNumber(conn, mek, sender, participants);
            verified = phone ? await isVerified(phone) : false;
            if (!verified && lidUser) verified = await isLidVerified(lidUser);
        } catch (e) {
            console.error('❌ TReact verify check failed:', e.message);
            return reply('⚠️ Verification check කරන්න බැරි උනා (database busy). ටිකක් ඉඳලා ආයෙ try කරන්න.');
        }

        if (!verified) {
            return reply(
                `⚠️ *ᴠᴇʀɪꜰɪᴄᴀᴛɪᴏɴ ʀᴇǫᴜɪʀᴇᴅ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `ඔයාගේ number එක verify කරලා නෑ. *${prefix}treact* use කරන්න කලින් verify වෙන්න ඕන.\n\n` +
                (phone
                    ? `🆔 Detected number: *+${phone}*\n\n`
                    : `🆔 ID: ${jidToNumber(sender)} (phone number එක detect වුනේ නෑ)\n\n`) +
                    : `*මෙය සදහා ඔබ මුලින්ම Rs.59 reaload එකක් දමන්න , ඉන් පසු මෙම 94763353368 නම්බර් එකට මැසේජ් එකක් දාන්න.*\n\n`+
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        }

        const raw = (q || '').trim();

        // ===== No input → help =====
        if (!raw) {
            return reply(
                `❤️ *ᴛʀᴇᴀᴄᴛ — ᴡᴘ ʀᴇᴀᴄᴛ ʜᴜʙ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `*ᴜꜱᴀɢᴇ:*\n` +
                `${prefix}treact <url> [count] [emojis]\n\n` +
                `*ᴇxᴀᴍᴘʟᴇꜱ:*\n` +
                `• ${prefix}treact <url>\n` +
                `• ${prefix}treact <url> 350\n` +
                `• ${prefix}treact <url> 350 ❤️ 🔥 💀\n\n` +
                `*ᴅᴇꜰᴀᴜʟᴛꜱ:*\n` +
                `• Count: ${DEFAULT_COUNT}\n` +
                `• Emojis: ${DEFAULT_EMOJIS.join(' ')}\n` +
                `• Max: ${MAX_EMOJIS} emojis\n\n` +
                `⚠️ *Channel description එකේ "Reactions" keyword එක තියෙන්න ඕන!*\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        }

        // ===== Parse args =====
        const parts = raw.split(/\s+/);
        const url = parts[0];

        if (!isValidChannelUrl(url)) {
            return reply(
                `❌ *ɪɴᴠᴀʟɪᴅ ᴜʀʟ*\n\n` +
                `WhatsApp channel post URL එකක් දෙන්න.\n\n` +
                `Example:\nhttps://whatsapp.com/channel/xxxxx/yyy`
            );
        }

        // Count
        let count = DEFAULT_COUNT;
        if (parts[1] && /^\d+$/.test(parts[1])) {
            const given = parseInt(parts[1], 10);
            count = ALLOWED_COUNTS.includes(given) ? given : closestAllowedCount(given);
        }

        // Emojis
        let emojis = [...DEFAULT_EMOJIS];
        const emojiStart = parts[1] && /^\d+$/.test(parts[1]) ? 2 : 1;
        const emojiStr = parts.slice(emojiStart).join(' ');
        if (emojiStr) {
            const parsed = splitEmojis(emojiStr);
            if (parsed.length > 0) emojis = parsed.slice(0, MAX_EMOJIS);
        }

        // ===== Loading =====
        const loading = await reply(
            `⏳ *ꜱᴇɴᴅɪɴɢ ʀᴇǫᴜᴇꜱᴛ...*\n` +
            `━━━━━━━━━━━━━━━\n` +
            `🔗 ${url.length > 50 ? url.slice(0, 50) + '...' : url}\n` +
            `🔢 Count: ${count}\n` +
            `😀 Emojis: ${emojis.join(' ')}`
        );

        // ===== API Call =====
        const res = await axios.post(API_URL, {
            url,
            count,
            emojis
        }, {
            timeout: 60000,
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json, text/plain, */*',
                'Origin': SITE_URL,
                'Referer': SITE_URL + '/'
            },
            validateStatus: () => true
        });

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        const ok = res.status === 200 && res.data && !res.data.error;

        if (ok) {
            return reply(
                `✅ *ʀᴇǫᴜᴇꜱᴛ ꜱᴜʙᴍɪᴛᴛᴇᴅ!*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `🔗 *URL:*\n${url.slice(0, 60)}${url.length > 60 ? '...' : ''}\n\n` +
                `🔢 *Count:* ${count}\n` +
                `😀 *Emojis:* ${emojis.join(' ')}\n\n` +
                `⏳ Reactions යැවීම process වෙමින්...\n` +
                `(ටික වෙලාවකින් channel post එක check කරන්න)\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        } else {
            const errMsg =
                res.data?.error ||
                res.data?.message ||
                `HTTP ${res.status}`;
            return reply(
                `❌ *ʀᴇǫᴜᴇꜱᴛ ꜰᴀɪʟᴇᴅ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `${errMsg}\n\n` +
                `📌 *ᴄʜᴇᴄᴋ:*\n` +
                `• URL එක valid ද?\n` +
                `• Channel description එකේ *"Reactions"* keyword එක තියෙනවද?\n` +
                `• Server busy ද?`
            );
        }

    } catch (err) {
        console.error('❌ TReact Error:', err.message);
        return reply(`❌ *ᴇʀʀᴏʀ:* ${err.message}`);
    }
});

