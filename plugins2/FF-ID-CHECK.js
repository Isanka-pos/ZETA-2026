// plugins/ff.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://whiteshadow-x-api.onrender.com/api/tools/ff-search';
const API_TOKEN = 'aWK0z4';

// ============================================
// ===== MAIN COMMAND: .ff =====
// ============================================

cmd({
    pattern: 'ff',
    desc: 'Get Free Fire player info by UID',
    category: 'tools',
    react: '🎮',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, q }) => {

    try {
        const prefix = config.PREFIX || '.';
        const uid = (args && args.join(' ').trim()) || q || '';

        // ===== No UID =====
        if (!uid) {
            return reply(`🎮 *FREE FIRE PLAYER INFO*

Usage:
${prefix}ff <Player UID>

Example:
${prefix}ff 9666937473

⚡ Powered by ZETA-MD`);
        }

        // ===== Validate UID =====
        if (!/^\d{5,15}$/.test(uid)) {
            return reply(`❌ *Invalid UID*\n\nPlease provide a valid Free Fire UID.\n\nExample:\n${prefix}ff 9666937473`);
        }

        // ===== Send typing indicator =====
        await conn.sendPresenceUpdate('composing', from);

        const loading = await reply(`⏳ *Fetching Free Fire data...*`);

        try {
            // ===== Call API =====
            const apiUrl = `${API_BASE}?uid=${encodeURIComponent(uid)}&apitoken=${API_TOKEN}`;
            console.log('🎮 FF Request:', apiUrl);

            const response = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'application/json'
                },
                timeout: 30000
            });

            // ===== Validate response =====
            if (!response.data || !response.data.status || !response.data.data) {
                throw new Error(response.data?.message || 'Failed to fetch player data');
            }

            const data = response.data.data;
            const player = data.player || {};
            const guild = data.guild || {};
            const social = data.social || {};
            const credit = data.credit || {};
            const ban = data.ban || {};
            const pet = data.pet || {};

            // ===== Build caption =====
            let caption = `🎮 *FREE FIRE PLAYER INFO*\n\n`;
            caption += `👤 *Nickname:* ${player.nickname || 'Unknown'}\n`;
            caption += `🆔 *UID:* ${player.accountId || uid}\n`;
            caption += `🌍 *Region:* ${player.region || 'Unknown'}\n`;
            caption += `⭐ *Level:* ${player.level || 0}\n`;
            caption += `📈 *EXP:* ${formatNumber(player.exp)}\n\n`;

            caption += `🏆 *RANK INFO*\n`;
            caption += `🎖️ *BR Rank:* ${player.rank || 0}\n`;
            caption += `💎 *BR Points:* ${player.rankingPoints || 0}\n`;
            caption += `🎯 *CS Rank:* ${player.csRank || 0}\n`;
            caption += `💠 *CS Points:* ${player.csRankingPoints || 0}\n\n`;

            caption += `📊 *STATS*\n`;
            caption += `❤️ *Likes:* ${formatNumber(player.liked)}\n`;
            caption += `🎖️ *Badges:* ${player.badgeCnt || 0}\n`;
            caption += `💳 *Credit Score:* ${credit.creditScore || 0}\n`;
            caption += `💎 *Elite Pass:* ${player.hasElitePass ? '✅ Yes' : '❌ No'}\n\n`;

            if (guild.guildName) {
                caption += `🛡️ *GUILD*\n`;
                caption += `📛 *Name:* ${guild.guildName}\n`;
                caption += `⬆️ *Level:* ${guild.guildLevel || 0}\n`;
                caption += `👥 *Members:* ${guild.memberNum || 0}/${guild.capacity || 0}\n\n`;
            }

            if (pet.speciesName) {
                caption += `🐾 *PET*\n`;
                caption += `🐶 *Name:* ${pet.speciesName}\n`;
                caption += `⭐ *Level:* ${pet.level || 0}\n`;
                if (pet.skinName) caption += `🎨 *Skin:* ${pet.skinName}\n`;
                if (pet.skillName) caption += `✨ *Skill:* ${pet.skillName}\n`;
                caption += `\n`;
            }

            if (player.equippedCharacter?.name) {
                caption += `🎭 *CHARACTER:* ${player.equippedCharacter.name}\n\n`;
            }

            if (player.equippedOutfitItems?.length > 0) {
                caption += `👕 *OUTFIT (${player.equippedOutfitItems.length} items)*\n`;
                player.equippedOutfitItems.slice(0, 5).forEach(item => {
                    caption += `• ${item.name}\n`;
                });
                caption += `\n`;
            }

            if (player.equippedTitle?.name) {
                caption += `🏷️ *Title:* ${player.equippedTitle.name}\n\n`;
            }

            if (social.signature) {
                const cleanSig = social.signature.replace(/\[[0-9A-Fa-f]{6}\]/g, '');
                caption += `💬 *Signature:* ${cleanSig}\n\n`;
            }

            const banEmoji = ban.isBanned ? '🚫' : '✅';
            caption += `${banEmoji} *Ban:* ${ban.status || 'Unknown'}\n`;

            if (player.createAt) {
                caption += `📅 *Created:* ${formatDate(player.createAt)}\n`;
            }
            if (player.lastLoginAt && player.lastLoginAt !== '0') {
                caption += `🕐 *Last Login:* ${formatDate(player.lastLoginAt)}\n`;
            }

            caption += `\n⚡ Powered by ZETA-MD`;

            // ===== Send with avatar =====
            if (player.avatarUrl) {
                try {
                    const avatarRes = await axios({
                        method: 'get',
                        url: player.avatarUrl,
                        responseType: 'arraybuffer',
                        timeout: 15000
                    });

                    await conn.sendMessage(from, {
                        image: Buffer.from(avatarRes.data),
                        caption: caption
                    }, { quoted: mek });

                } catch (imgError) {
                    console.log('Avatar failed:', imgError.message);
                    await conn.sendMessage(from, { text: caption }, { quoted: mek });
                }
            } else {
                await conn.sendMessage(from, { text: caption }, { quoted: mek });
            }

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ FF Error:', error);
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *Failed*\n\n${error.message}\n\n⚡ Powered by ZETA-MD`);
        }

    } catch (error) {
        console.error('❌ FF CMD ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function formatNumber(num) {
    if (!num && num !== 0) return 'Unknown';
    const n = Number(num);
    if (isNaN(n)) return num.toString();
    if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(2) + 'K';
    return n.toString();
}

function formatDate(timestamp) {
    if (!timestamp || timestamp === '0') return 'Unknown';
    try {
        const date = new Date(Number(timestamp) * 1000);
        return date.toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric'
        });
    } catch (e) {
        return 'Unknown';
    }
}
