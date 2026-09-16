// plugins/ff.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const FF_API_URL = 'https://whiteshadow-x-api.onrender.com/api/tools/ff-search';
const FF_API_TOKEN = 'aWK0z4';

// ============================================
// ===== STYLISH FONT HELPER (Small Caps) =====
// ============================================
const SMALL_CAPS_MAP = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ',
    i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ',
    q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x',
    y: 'ʏ', z: 'ᴢ'
};

function toSmallCaps(text) {
    return String(text)
        .toLowerCase()
        .split('')
        .map(ch => SMALL_CAPS_MAP[ch] || ch)
        .join('');
}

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
// ===== MAIN COMMAND: .ff =====
// ============================================

cmd({
    pattern: 'ff',
    desc: 'Get Free Fire player stats by UID',
    category: 'tools',
    react: '🎮',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';
        const uid = args[0]?.trim();

        // ===== No UID =====
        if (!uid) {
            return reply(`🎮 *ꜰʀᴇᴇ ꜰɪʀᴇ ꜱᴛᴀᴛꜱ*

ᴜꜱᴀɢᴇ:
${prefix}ff <uid>

ᴇxᴀᴍᴘʟᴇ:
${prefix}ff 9666937473

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

        // ===== Validate UID =====
        if (!/^\d+$/.test(uid)) {
            return reply(`❌ *ɪɴᴠᴀʟɪᴅ ᴜɪᴅ*

ᴘʟᴇᴀꜱᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ɴᴜᴍᴇʀɪᴄ ꜰʀᴇᴇ ꜰɪʀᴇ ᴜɪᴅ.

ᴇxᴀᴍᴘʟᴇ:
${prefix}ff 9666937473`);
        }

        await conn.sendPresenceUpdate('composing', from);
        const loading = await reply(`⏳ *ꜰᴇᴛᴄʜɪɴɢ ᴘʟᴀʏᴇʀ ᴅᴀᴛᴀ...*`);

        try {
            // ===== Fetch player data =====
            const apiUrl = `${FF_API_URL}?uid=${uid}&apitoken=${FF_API_TOKEN}`;
            const { data } = await axios.get(apiUrl, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
                timeout: 30000
            });

            if (!data?.status || !data?.data?.player) {
                throw new Error('Player not found or data unavailable.');
            }

            const { player, guild, social, credit, ban, pet } = data.data;

            // ===== Build stylish message =====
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
            msg += `📅 *ᴀᴄᴄᴏᴜɴᴛ ᴄʀᴇᴀᴛᴇᴅ:* ${formatDate(player.createAt)}\n`;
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
            msg += `🚫 *ʙᴀɴ ꜱᴛᴀᴛᴜꜱ:* ${ban?.isBanned ? `⛔ ʙᴀɴɴᴇᴅ (${ban.status})` : '✅ ɴᴏᴛ ʙᴀɴɴᴇᴅ'}\n`;

            if (social?.signature) {
                msg += `━━━━━━━━━━━━━━━\n`;
                msg += `💬 *ꜱɪɢɴᴀᴛᴜʀᴇ:* ${social.signature}\n`;
            }

            msg += `━━━━━━━━━━━━━━━\n`;
            msg += `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

            // ===== Send result with avatar as thumbnail if available =====
            if (player.avatarUrl) {
                await conn.sendMessage(from, {
                    image: { url: player.avatarUrl },
                    caption: msg
                }, { quoted: mek });
            } else {
                await reply(msg);
            }

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ FF Stats Error:', error);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            return reply(`❌ *ꜰᴀɪʟᴇᴅ ᴛᴏ ꜰᴇᴛᴄʜ ᴅᴀᴛᴀ*

${error.message}

ᴘʟᴇᴀꜱᴇ ᴄʜᴇᴄᴋ ᴛʜᴇ ᴜɪᴅ ᴀɴᴅ ᴛʀʏ ᴀɢᴀɪɴ.
⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

    } catch (error) {
        console.error('❌ FF ERROR:', error);
        return reply(`❌ *ᴇʀʀᴏʀ:* ${error.message}`);
    }
});

