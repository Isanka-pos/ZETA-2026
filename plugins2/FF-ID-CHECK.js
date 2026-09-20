// plugins/ff.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIG =====
// ============================================
const FF_API_URL = 'https://ffstalk.kcey.online/';
const FF_CARD_URL = 'https://ffstalk.kcey.online/card.png';
const CARD_STYLE = 1; // 1 - 10 (card design)

// ============================================
// ===== HELPERS =====
// ============================================
function formatNumber(num) {
    if (num === undefined || num === null || num === '') return '0';
    const n = Number(num);
    return isNaN(n) ? String(num) : n.toLocaleString('en-US');
}

// Supports "2017-12-06" strings and unix seconds
function formatDate(v) {
    if (!v || v === '0') return 'ɴ/ᴀ';
    const d = /^\d+$/.test(String(v)) ? new Date(Number(v) * 1000) : new Date(v);
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

// ============================================
// ===== API =====
// ============================================
async function fetchPlayerStats(uid) {
    const { data } = await axios.get(FF_API_URL, {
        params: { uid },
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/json'
        },
        timeout: 30000,
        validateStatus: () => true // error body එකත් කියවන්න
    });

    if (!data?.status || !data?.data) {
        const apiMsg = typeof (data?.message || data?.error) === 'string' ? (data.message || data.error) : '';
        throw new Error(apiMsg || 'Player not found or data unavailable.');
    }
    return data.data;
}

// ============================================
// ===== MESSAGE BUILDER =====
// ============================================
function buildStatsMessage(p) {
    let msg = `🎮 *ꜰʀᴇᴇ ꜰɪʀᴇ ᴘʟᴀʏᴇʀ ɪɴꜰᴏ*\n`;
    msg += `━━━━━━━━━━━━━━━\n`;
    msg += `👤 *ɴɪᴄᴋɴᴀᴍᴇ:* ${p.nickname}\n`;
    msg += `🆔 *ᴜɪᴅ:* ${p.uid}\n`;
    msg += `🌍 *ʀᴇɢɪᴏɴ:* ${p.region}\n`;
    msg += `⭐ *ʟᴇᴠᴇʟ:* ${p.level}\n`;
    msg += `✨ *ᴇxᴘ:* ${formatNumber(p.exp)}\n`;
    msg += `🏆 *ʙʀ ʀᴀɴᴋ:* #${formatNumber(p.rank)} (${formatNumber(p.rankingPoints)} ᴘᴛꜱ)\n`;
    msg += `🎯 *ᴄꜱ ʀᴀɴᴋ:* #${formatNumber(p.csRank)} (${formatNumber(p.csRankingPoints)} ᴘᴛꜱ)\n`;
    msg += `🎖️ *ʙᴀᴅɢᴇꜱ:* ${formatNumber(p.badgeCount)}\n`;
    msg += `❤️ *ʟɪᴋᴇꜱ:* ${formatNumber(p.liked)}\n`;
    if (p.primeLevel !== undefined && p.primeLevel !== null) {
        msg += `👑 *ᴘʀɪᴍᴇ ʟᴇᴠᴇʟ:* ${p.primeLevel}\n`;
    }
    msg += `📅 *ᴄʀᴇᴀᴛᴇᴅ:* ${formatDate(p.createAt)}\n`;
    msg += `🕒 *ʟᴀꜱᴛ ʟᴏɢɪɴ:* ${formatDate(p.lastLogin)}\n`;

    if (p.clan?.name) {
        msg += `━━━━━━━━━━━━━━━\n`;
        msg += `🛡️ *ɢᴜɪʟᴅ*\n`;
        msg += `📛 *ɴᴀᴍᴇ:* ${p.clan.name}\n`;
        msg += `📊 *ʟᴇᴠᴇʟ:* ${p.clan.level}\n`;
        msg += `👥 *ᴍᴇᴍʙᴇʀꜱ:* ${p.clan.members}/${p.clan.capacity}\n`;
    }

    if (p.pet?.name) {
        msg += `━━━━━━━━━━━━━━━\n`;
        msg += `🐾 *ᴘᴇᴛ*\n`;
        msg += `🦊 *ɴᴀᴍᴇ:* ${p.pet.name}\n`;
        msg += `📊 *ʟᴇᴠᴇʟ:* ${p.pet.level}\n`;
    }

    msg += `━━━━━━━━━━━━━━━\n`;
    msg += `🛡️ *ᴄʀᴇᴅɪᴛ ꜱᴄᴏʀᴇ:* ${p.creditScore ?? 'ɴ/ᴀ'}\n`;

    if (p.signature) {
        msg += `━━━━━━━━━━━━━━━\n`;
        msg += `💬 *ꜱɪɢɴᴀᴛᴜʀᴇ:* ${p.signature}\n`;
    }

    msg += `━━━━━━━━━━━━━━━\n`;
    msg += `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

    return msg;
}

// ============================================
// ===== SINGLE CMD: .ff =====
// ============================================
cmd({
    pattern: 'ff',
    desc: 'Free Fire player stats by UID',
    category: 'tools',
    react: '🎮',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    const prefix = config.PREFIX || '.';
    const sub = (args[0] || '').toLowerCase().trim();
    const uid = args[1]?.trim();

    // ===== SUB: .ff example =====
    if (sub === 'example') {
        return reply(
            `💡 *ꜰʀᴇᴇ ꜰɪʀᴇ ᴜɪᴅ ᴇxᴀᴍᴘʟᴇ*\n` +
            `━━━━━━━━━━━━━━━\n\n` +
            `Test UID:\n\`9666937473\`\n\n` +
            `Send කරන්න:\n\`${prefix}ff 9666937473\`\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }

    // ===== SUB: .ff again <uid> =====
    if (sub === 'again') {
        if (!uid || !/^\d+$/.test(uid)) {
            return reply(`❌ *ᴜɪᴅ ᴍɪꜱꜱɪɴɢ ᴏʀ ɪɴᴠᴀʟɪᴅ*`);
        }
        return runFetch(conn, mek, from, reply, uid, prefix);
    }

    // ===== SUB: .ff help =====
    if (sub === 'help') {
        return sendHelp(conn, mek, from, reply, prefix);
    }

    // ===== NO ARGS → help + buttons =====
    if (!sub) {
        return sendHelp(conn, mek, from, reply, prefix);
    }

    // ===== .ff <uid> → fetch stats =====
    if (!/^\d+$/.test(sub)) {
        return reply(
            `❌ *ɪɴᴠᴀʟɪᴅ ᴜɪᴅ*\n\n` +
            `ᴘʟᴇᴀꜱᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ɴᴜᴍᴇʀɪᴄ ꜰʀᴇᴇ ꜰɪʀᴇ ᴜɪᴅ.\n\n` +
            `ᴇxᴀᴍᴘʟᴇ:\n${prefix}ff 9666937473`
        );
    }

    return runFetch(conn, mek, from, reply, sub, prefix);
});

// ============================================
// ===== HELP SENDER =====
// ============================================
async function sendHelp(conn, mek, from, reply, prefix) {
    const helpText =
        `🎮 *ꜰʀᴇᴇ ꜰɪʀᴇ ꜱᴛᴀᴛꜱ*\n` +
        `━━━━━━━━━━━━━━━\n\n` +
        `ᴜꜱᴀɢᴇ:\n${prefix}ff <uid>\n\n` +
        `ᴇxᴀᴍᴘʟᴇ:\n${prefix}ff 9666937473\n\n` +
        `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

    const buttons = [
        { buttonId: `${prefix}ff example`, buttonText: { displayText: '💡 𝐄𝐗𝐀𝐌𝐏𝐋𝐄' }, type: 1 },
        { buttonId: `${prefix}menu`,       buttonText: { displayText: '🏠 𝐌𝐄𝐍𝐔' },    type: 1 }
    ];

    try {
        return await conn.sendMessage(from, {
            text: helpText,
            footer: "© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍",
            buttons,
            headerType: 1
        }, { quoted: mek });
    } catch (e) {
        console.log('[ff] help buttons failed =>', e.message);
        return reply(helpText);
    }
}

// ============================================
// ===== FETCH + SEND (buttons සමඟ) =====
// ============================================
async function runFetch(conn, mek, from, reply, uid, prefix) {
    await conn.sendPresenceUpdate('composing', from);
    const loading = await reply(`⏳ *ꜰᴇᴛᴄʜɪɴɢ ᴘʟᴀʏᴇʀ ᴅᴀᴛᴀ...*`);

    try {
        const player = await fetchPlayerStats(uid);
        const msg = buildStatsMessage(player);
        const playerUid = player.uid || uid;

        // Player card image (style 1-10)
        const cardUrl = `${FF_CARD_URL}?uid=${playerUid}&style=${CARD_STYLE}`;

        const resultButtons = [
            { buttonId: `${prefix}ff again ${playerUid}`, buttonText: { displayText: '🔄 𝐀𝐆𝐀𝐈𝐍' }, type: 1 },
            { buttonId: `${prefix}menu`,                   buttonText: { displayText: '🏠 𝐌𝐄𝐍𝐔' },   type: 1 }
        ];

        try {
            // 1) card image + caption + buttons
            await conn.sendMessage(from, {
                image: { url: cardUrl },
                caption: msg,
                footer: "© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍",
                buttons: resultButtons,
                headerType: 4
            }, { quoted: mek });
        } catch (sendErr) {
            console.log('[ff] image+buttons failed =>', sendErr.message);
            try {
                // 2) card image + caption (no buttons)
                await conn.sendMessage(from,
                    { image: { url: cardUrl }, caption: msg },
                    { quoted: mek });
            } catch (imgErr) {
                console.log('[ff] image failed =>', imgErr.message);
                // 3) text only
                await reply(msg);
            }
        }

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    } catch (error) {
        console.error('❌ FF Stats Error:', error);
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        return reply(
            `❌ *ꜰᴀɪʟᴇᴅ ᴛᴏ ꜰᴇᴛᴄʜ ᴅᴀᴛᴀ*\n\n${error.message}\n\n` +
            `ᴘʟᴇᴀꜱᴇ ᴄʜᴇᴄᴋ ᴛʜᴇ ᴜɪᴅ ᴀɴᴅ ᴛʀʏ ᴀɢᴀɪɴ.\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }
}

