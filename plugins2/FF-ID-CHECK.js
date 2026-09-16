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
// ===== FANCY FONT CONVERTER =====
// ============================================
const BOLD_ITALIC_MAP = {
    'A': '𝑨', 'B': '𝑩', 'C': '𝑪', 'D': '𝑫', 'E': '𝑬', 'F': '𝑭', 'G': '𝑮',
    'H': '𝑯', 'I': '𝑰', 'J': '𝑱', 'K': '𝑲', 'L': '𝑳', 'M': '𝑴', 'N': '𝑵',
    'O': '𝑶', 'P': '𝑷', 'Q': '𝑸', 'R': '𝑹', 'S': '𝑺', 'T': '𝑻', 'U': '𝑼',
    'V': '𝑽', 'W': '𝑾', 'X': '𝑿', 'Y': '𝒀', 'Z': '𝒁',
    'a': '𝒂', 'b': '𝒃', 'c': '𝒄', 'd': '𝒅', 'e': '𝒆', 'f': '𝒇', 'g': '𝒈',
    'h': '𝒉', 'i': '𝒊', 'j': '𝒋', 'k': '𝒌', 'l': '𝒍', 'm': '𝒎', 'n': '𝒏',
    'o': '𝒐', 'p': '𝒑', 'q': '𝒒', 'r': '𝒓', 's': '𝒔', 't': '𝒕', 'u': '𝒖',
    'v': '𝒗', 'w': '𝒘', 'x': '𝒙', 'y': '𝒚', 'z': '𝒛',
    '0': '𝟎', '1': '𝟏', '2': '𝟐', '3': '𝟑', '4': '𝟒',
    '5': '𝟓', '6': '𝟔', '7': '𝟕', '8': '𝟖', '9': '𝟗'
};

function fancy(text) {
    if (!text) return '';
    return String(text).split('').map(char => BOLD_ITALIC_MAP[char] || char).join('');
}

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
async (conn, mek, m, { from, reply, args, q, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const uid = (args.join(' ').trim() || q || '').trim();

        // ===== No UID =====
        if (!uid) {
            return reply(`${fancy('FREE FIRE PLAYER INFO')}

${fancy('Usage')}:
${prefix}ff <Player UID>

${fancy('Example')}:
${prefix}ff 9666937473

${fancy('Features')}:
📊 ${fancy('Player stats')}
🏆 ${fancy('Rank info')}
👕 ${fancy('Equipped items')}
🐾 ${fancy('Pet info')}
🛡️ ${fancy('Guild info')}
🚫 ${fancy('Ban status')}

⚡ Powered by ZETA-MD`);
        }

        // ===== Validate UID =====
        if (!/^\d{5,15}$/.test(uid)) {
            return reply(`❌ *${fancy('Invalid UID')}*

${fancy('Please provide a valid Free Fire UID (numbers only).')}

${fancy('Example')}:
${prefix}ff 9666937473`);
        }

        // ===== Send typing indicator =====
        await conn.sendPresenceUpdate('composing', from);

        const loading = await reply(`⏳ *${fancy('Fetching Free Fire data...')}*`);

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

            console.log('🎮 FF Response:', JSON.stringify(response.data, null, 2));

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

            // ===== Build caption with Fancy Font =====
            let caption = `🎮 *${fancy('FREE FIRE PLAYER INFO')}*\n\n`;

            caption += `👤 *${fancy('Nickname')}:* ${fancy(player.nickname || 'Unknown')}\n`;
            caption += `🆔 *${fancy('UID')}:* ${fancy(player.accountId || uid)}\n`;
            caption += `🌍 *${fancy('Region')}:* ${fancy(player.region || 'Unknown')}\n`;
            caption += `⭐ *${fancy('Level')}:* ${fancy(player.level || 0)}\n`;
            caption += `📈 *${fancy('EXP')}:* ${fancy(formatNumber(player.exp))}\n\n`;

            caption += `🏆 *${fancy('RANK INFO')}*\n`;
            caption += `🎖️ *${fancy('BR Rank')}:* ${fancy(player.rank || 0)}\n`;
            caption += `💎 *${fancy('BR Points')}:* ${fancy(player.rankingPoints || 0)}\n`;
            caption += `🎯 *${fancy('CS Rank')}:* ${fancy(player.csRank || 0)}\n`;
            caption += `💠 *${fancy('CS Points')}:* ${fancy(player.csRankingPoints || 0)}\n\n`;

            caption += `📊 *${fancy('STATS')}*\n`;
            caption += `❤️ *${fancy('Likes')}:* ${fancy(formatNumber(player.liked))}\n`;
            caption += `🎖️ *${fancy('Badges')}:* ${fancy(player.badgeCnt || 0)}\n`;
            caption += `💳 *${fancy('Credit Score')}:* ${fancy(credit.creditScore || 0)}\n`;
            caption += `💎 *${fancy('Elite Pass')}:* ${player.hasElitePass ? '✅ ' + fancy('Yes') : '❌ ' + fancy('No')}\n\n`;

            // ===== Guild =====
            if (guild.guildName) {
                caption += `🛡️ *${fancy('GUILD')}*\n`;
                caption += `📛 *${fancy('Name')}:* ${fancy(guild.guildName)}\n`;
                caption += `⬆️ *${fancy('Level')}:* ${fancy(guild.guildLevel || 0)}\n`;
                caption += `👥 *${fancy('Members')}:* ${fancy(`${guild.memberNum || 0}/${guild.capacity || 0}`)}\n\n`;
            }

            // ===== Pet =====
            if (pet.speciesName) {
                caption += `🐾 *${fancy('PET')}*\n`;
                caption += `🐶 *${fancy('Name')}:* ${fancy(pet.speciesName)}\n`;
                caption += `⭐ *${fancy('Level')}:* ${fancy(pet.level || 0)}\n`;
                if (pet.skinName) caption += `🎨 *${fancy('Skin')}:* ${fancy(pet.skinName)}\n`;
                if (pet.skillName) caption += `✨ *${fancy('Skill')}:* ${fancy(pet.skillName)}\n`;
                caption += `\n`;
            }

            // ===== Character =====
            if (player.equippedCharacter?.name) {
                caption += `🎭 *${fancy('CHARACTER')}*\n`;
                caption += `👤 ${fancy(player.equippedCharacter.name)}\n\n`;
            }

            // ===== Outfit =====
            if (player.equippedOutfitItems?.length > 0) {
                caption += `👕 *${fancy(`OUTFIT (${player.equippedOutfitItems.length} items)`)}*\n`;
                player.equippedOutfitItems.slice(0, 5).forEach(item => {
                    caption += `• ${fancy(item.name)} _(${fancy(item.type)})_\n`;
                });
                caption += `\n`;
            }

            // ===== Title =====
            if (player.equippedTitle?.name) {
                caption += `🏷️ *${fancy('TITLE')}:* ${fancy(player.equippedTitle.name)}\n\n`;
            }

            // ===== Signature =====
            if (social.signature) {
                const cleanSig = social.signature.replace(/\[[0-9A-Fa-f]{6}\]/g, '');
                caption += `💬 *${fancy('Signature')}:*\n${fancy(cleanSig)}\n\n`;
            }

            // ===== Ban Status =====
            const banEmoji = ban.isBanned ? '🚫' : '✅';
            caption += `${banEmoji} *${fancy('Ban Status')}:* ${fancy(ban.status || 'Unknown')}\n`;

            // ===== Dates =====
            if (player.createAt) {
                caption += `📅 *${fancy('Created')}:* ${fancy(formatDate(player.createAt))}\n`;
            }
            if (player.lastLoginAt && player.lastLoginAt !== '0') {
                caption += `🕐 *${fancy('Last Login')}:* ${fancy(formatDate(player.lastLoginAt))}\n`;
            }

            caption += `\n⚡ *${fancy('Powered by ZETA-MD')}*`;

            // ===== Send with avatar =====
            if (player.avatarUrl) {
                try {
                    const avatarRes = await axios({
                        method: 'get',
                        url: player.avatarUrl,
                        responseType: 'arraybuffer',
                        timeout: 15000,
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                        }
                    });

                    await conn.sendMessage(from, {
                        image: Buffer.from(avatarRes.data),
                        caption: caption
                    }, { quoted: mek });

                } catch (imgError) {
                    console.log('Avatar fetch failed:', imgError.message);
                    await conn.sendMessage(from, {
                        text: caption
                    }, { quoted: mek });
                }
            } else {
                await conn.sendMessage(from, {
                    text: caption
                }, { quoted: mek });
            }

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ FF Error:', error);
            
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            
            return reply(`❌ *${fancy('Failed to fetch player info')}*

${fancy(error.message)}

${fancy('Tips')}:
• ${fancy('Check the UID is correct')}
• ${fancy('Try again in a moment (API may be loading)')}
⚡ Powered by ZETA-MD`);
        }

    } catch (error) {
        console.error('❌ FF CMD ERROR:', error);
        return reply(`❌ *${fancy('Error')}:* ${error.message}`);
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
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return date.toLocaleDateString('en-US', options);
    } catch (e) {
        return 'Unknown';
    }
  }
