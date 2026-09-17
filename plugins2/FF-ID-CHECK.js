// plugins/ff.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIG =====
// ============================================
const FF_API_URL = 'https://whiteshadow-x-api.onrender.com/api/tools/ff-search';
const FF_API_TOKEN = 'aWK0z4';

// ============================================
// ===== HELPERS =====
// ============================================
function formatNumber(num) {
    if (num === undefined || num === null) return '0';
    return Number(num).toLocaleString('en-US');
}

function formatDate(unixSeconds) {
    if (!unixSeconds || unixSeconds === '0') return 'ɴ/ᴀ';
    const d = new Date(Number(unixSeconds) * 1000);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

// ============================================
// ===== API =====
// ============================================
async function fetchPlayerStats(uid) {
    const apiUrl = `${FF_API_URL}?uid=${uid}&apitoken=${FF_API_TOKEN}`;
    const { data } = await axios.get(apiUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        timeout: 30000
    });
    if (!data?.status || !data?.data?.player) {
        throw new Error('Player not found or data unavailable.');
    }
    return data.data;
}

// ============================================
// ===== MESSAGE BUILDER =====
// ============================================
function buildStatsMessage(info) {
    const { player, guild, social, credit, ban, pet } = info;

    let msg = `🎮 *ꜰʀᴇᴇ ꜰɪʀᴇ ᴘʟᴀʏᴇʀ ɪɴꜰᴏ*\n`;
    msg += `━━━━━━━━━━━━━━━\n`;
    msg += `👤 *ɴɪᴄᴋɴᴀᴍᴇ:* ${player.nickname}\n`;
    msg += `🆔 *ᴜɪᴅ:* ${player.accountId}\n`;
    msg += `🌍 *ʀᴇɢɪᴏɴ:* ${player.region}\n`;
    msg += `⭐ *ʟᴇᴠᴇʟ:* ${player.level}\n`;
    msg += `✨ *ᴇxᴘ:* ${formatNumber(player.exp)}\n`;
    msg += `🏆 *ʙʀ ʀᴀɴᴋ:* #${formatNumber(player.rank)} (${formatNumber(player.rankingPoints)} ᴘᴛꜱ)\n`;
    msg += `🎯 *ᴄꜱ ʀᴀɴᴋ:* #${formatNumber(player.csRank)} (${formatNumber(player.csRankingPoints)} ᴘᴛꜱ)\n`;
    msg += `🎖️ *ʙᴀᴅɢᴇꜱ:* ${formatNumber(player.badgeCnt)}\n`;
    msg += `❤️ *ʟɪᴋᴇꜱ:* ${formatNumber(player.liked)}\n`;
    msg += `🎫 *ᴇʟɪᴛᴇ ᴘᴀꜱꜱ:* ${player.hasElitePass ? '✅ ʏᴇꜱ' : '❌ ɴᴏ'}\n`;
    msg += `📅 *ᴄʀᴇᴀᴛᴇᴅ:* ${formatDate(player.createAt)}\n`;
    msg += `🕒 *ʟᴀꜱᴛ ʟᴏɢɪɴ:* ${formatDate(player.lastLoginAt)}\n`;

    if (player.equippedCharacter?.name) {
        msg += `🧙 *ᴄʜᴀʀᴀᴄᴛᴇʀ:* ${player.equippedCharacter.name}\n`;
    }

    if (guild?.guildName) {
        msg += `━━━━━━━━━━━━━━━\n`;
        msg += `🛡️ *ɢᴜɪʟᴅ*\n`;
        msg += `📛 *ɴᴀᴍᴇ:* ${guild.guildName}\n`;
        msg += `📊 *ʟᴇᴠᴇʟ:* ${guild.guildLevel}\n`;
        msg += `👥 *ᴍᴇᴍʙᴇʀꜱ:* ${guild.memberNum}/${guild.capacity}\n`;
    }

    if (pet?.speciesName) {
        msg += `━━━━━━━━━━━━━━━\n`;
        msg += `🐾 *ᴘᴇᴛ*\n`;
        msg += `🦊 *ꜱᴘᴇᴄɪᴇꜱ:* ${pet.speciesName}${pet.skinName ? ` (${pet.skinName})` : ''}\n`;
        msg += `📊 *ʟᴇᴠᴇʟ:* ${pet.level}\n`;
        if (pet.skillName) msg += `⚡ *ꜱᴋɪʟʟ:* ${pet.skillName}\n`;
    }

    msg += `━━━━━━━━━━━━━━━\n`;
    msg += `🛡️ *ᴄʀᴇᴅɪᴛ ꜱᴄᴏʀᴇ:* ${credit?.creditScore ?? 'ɴ/ᴀ'}\n`;
    msg += `🚫 *ʙᴀɴ:* ${ban?.isBanned ? `⛔ ʙᴀɴɴᴇᴅ (${ban.status})` : '✅ ɴᴏᴛ ʙᴀɴɴᴇᴅ'}\n`;

    if (social?.signature) {
        msg += `━━━━━━━━━━━━━━━\n`;
        msg += `💬 *ꜱɪɢɴᴀᴛᴜʀᴇ:* ${social.signature}\n`;
    }

    msg += `━━━━━━━━━━━━━━━\n`;
    msg += `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

    return msg;
}

// ============================================
// ===== SINGLE CMD: .ff =====
// සියලුම buttons මේ එකම handler එකට එනවා
// Pattern:
//   .ff <uid>              → fetch stats
//   .ff                    → help + buttons
//   .ff help               → help
//   .ff example            → example
//   .ff again <uid>        → re-fetch
//   .ff share <uid>        → share info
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

    // ==========================================================
    // ===== SUB-COMMAND: .ff example =====
    // ==========================================================
    if (sub === 'example') {
        return reply(
            `💡 *ꜰʀᴇᴇ ꜰɪʀᴇ ᴜɪᴅ ᴇxᴀᴍᴘʟᴇ*\n` +
            `━━━━━━━━━━━━━━━\n\n` +
            `Test UID:\n\`9666937473\`\n\n` +
            `Send කරන්න:\n\`${prefix}ff 9666937473\`\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }

    // ==========================================================
    // ===== SUB-COMMAND: .ff share <uid> =====
    // ==========================================================
    if (sub === 'share') {
        return reply(
            `📤 *ꜱʜᴀʀᴇ ᴛʜɪꜱ ʀᴇꜱᴜʟᴛ*\n` +
            `━━━━━━━━━━━━━━━\n\n` +
            `🆔 ᴜɪᴅ: \`${uid || '—'}\`\n\n` +
            `මේ chat එක friend කෙනෙක්ට forward කරන්න\n` +
            `එයාටත් Free Fire stats බලාගන්න පුළුවන්! 🎮\n\n` +
            `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
        );
    }

    // ==========================================================
    // ===== SUB-COMMAND: .ff again <uid> =====
    // ==========================================================
    if (sub === 'again') {
        if (!uid || !/^\d+$/.test(uid)) {
            return reply(`❌ *ᴜɪᴅ ᴍɪꜱꜱɪɴɢ ᴏʀ ɪɴᴠᴀʟɪᴅ*`);
        }
        return runFetch(conn, mek, from, reply, uid, prefix);
    }

    // ==========================================================
    // ===== SUB-COMMAND: .ff help =====
    // ==========================================================
    if (sub === 'help') {
        return sendHelp(conn, mek, from, reply, prefix);
    }

    // ==========================================================
    // ===== NO ARGS → help + buttons =====
    // ==========================================================
    if (!sub) {
        return sendHelp(conn, mek, from, reply, prefix);
    }

    // ==========================================================
    // ===== .ff <uid> → fetch stats =====
    // ==========================================================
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
// ===== HELP SENDER (buttons සමඟ) =====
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
        const info = await fetchPlayerStats(uid);
        const msg = buildStatsMessage(info);
        const player = info.player;

        const resultButtons = [
            { buttonId: `${prefix}ff share ${player.accountId}`, buttonText: { displayText: '📤 𝐒𝐇𝐀𝐑𝐄' }, type: 1 },
            { buttonId: `${prefix}ff again ${player.accountId}`, buttonText: { displayText: '🔄 𝐀𝐆𝐀𝐈𝐍' }, type: 1 },
            { buttonId: `${prefix}menu`,                          buttonText: { displayText: '🏠 𝐌𝐄𝐍𝐔' },   type: 1 }
        ];

        try {
            if (player.avatarUrl) {
                await conn.sendMessage(from, {
                    image: { url: player.avatarUrl },
                    caption: msg,
                    footer: "© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍",
                    buttons: resultButtons,
                    headerType: 4
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    text: msg,
                    footer: "© 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍",
                    buttons: resultButtons,
                    headerType: 1
                }, { quoted: mek });
            }
        } catch (sendErr) {
            // buttons fail වුණොත් fallback
            console.log('[ff] result buttons failed =>', sendErr.message);
            if (player.avatarUrl) {
                await conn.sendMessage(from,
                    { image: { url: player.avatarUrl }, caption: msg },
                    { quoted: mek });
            } else {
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
