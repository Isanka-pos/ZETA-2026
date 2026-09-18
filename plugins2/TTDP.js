// plugins/tiktokdp.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// Bold Sans Serif Font (𝗔, 𝗕, 𝗖)
const bold = (text) => {
    const map = {
        'A': '𝗔', 'B': '𝗕', 'C': '𝗖', 'D': '𝗗', 'E': '𝗘', 'F': '𝗙', 'G': '𝗚',
        'H': '𝗛', 'I': '𝗜', 'J': '𝗝', 'K': '𝗞', 'L': '𝗟', 'M': '𝗠', 'N': '𝗡',
        'O': '𝗢', 'P': '𝗣', 'Q': '𝗤', 'R': '𝗥', 'S': '𝗦', 'T': '𝗧', 'U': '𝗨',
        'V': '𝗩', 'W': '𝗪', 'X': '𝗫', 'Y': '𝗬', 'Z': '𝗭',
        'a': '𝗮', 'b': '𝗯', 'c': '𝗰', 'd': '𝗱', 'e': '𝗲', 'f': '𝗳', 'g': '𝗴',
        'h': '𝗵', 'i': '𝗶', 'j': '𝗷', 'k': '𝗸', 'l': '𝗹', 'm': '𝗺', 'n': '𝗻',
        'o': '𝗼', 'p': '𝗽', 'q': '𝗾', 'r': '𝗿', 's': '𝘀', 't': '𝘁', 'u': '𝘂',
        'v': '𝘃', 'w': '𝘄', 'x': '𝘅', 'y': '𝘆', 'z': '𝘇',
        '0': '𝟬', '1': '𝟭', '2': '𝟮', '3': '𝟯', '4': '𝟰', '5': '𝟱', '6': '𝟲', '7': '𝟳', '8': '𝟴', '9': '𝟵'
    };
    return text.toString().split('').map(char => map[char] || char).join('');
};

// ─────────────────────────────────────────────
// Helper: format number (1.2M, 345K, etc.)
// ─────────────────────────────────────────────
function formatNumber(num) {
    const n = Number(num) || 0;
    if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + 'B';
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
    if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
    return n.toString();
}

// ============================================================
//  TIKTOK PROFILE PICTURE DOWNLOADER  →  .ttdp <username|url>
// ============================================================
cmd({
    pattern: 'ttdp',
    desc: 'Download TikTok profile picture',
    category: 'download',
    react: '🖼️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '.';
        let username = args.join(' ').trim().replace(/^@/, '');

        if (!username) {
            return reply(`🖼️ ${bold('TIKTOK DP DOWNLOADER')}

${bold('Usage:')}
${bold(`${prefix}ttdp <username>`)}
${bold(`${prefix}ttdp <tiktok_profile_url>`)}

${bold('Examples:')}
${bold(`${prefix}ttdp charlidamelio`)}
${bold(`${prefix}ttdp https://www.tiktok.com/@charlidamelio`)}

${bold('Powered by ZETA MD')}`);
        }

        // If a full TikTok URL is given, extract the username from it
        if (/tiktok\.com/i.test(username)) {
            const match = username.match(/@([A-Za-z0-9._]+)/);
            if (match) {
                username = match[1];
            } else {
                return reply(`❌ ${bold('Invalid TikTok profile URL.')}`);
            }
        }

        const loading = await reply(`🔍 ${bold('Fetching TikTok profile...')}\n📌 ${bold('@' + username)}`);

        const apiRes = await axios.get(
            `https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(username)}`,
            { timeout: 30000 }
        ).catch(() => null);

        if (!apiRes || !apiRes.data || apiRes.data.code !== 0 || !apiRes.data.data) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ ${bold('User not found:')} @${username}`);
        }

        const user = apiRes.data.data.user || {};
        const stats = apiRes.data.data.stats || {};

        const avatarUrl = user.avatarLarger || user.avatarMedium || user.avatarThumb;
        if (!avatarUrl) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ ${bold('Profile picture not available.')}`);
        }

        const nickname = user.nickname || username;
        const uniqueId = user.uniqueId ? `@${user.uniqueId}` : '';
        const bio = user.signature || 'No bio';
        const verified = user.verified ? '✅' : '';
        const followers = formatNumber(stats.followerCount);
        const following = formatNumber(stats.followingCount);
        const likes = formatNumber(stats.heartCount);
        const videos = formatNumber(stats.videoCount);

        let caption = `🖼️ ${bold('TIKTOK PROFILE')} 🖼️\n\n`;
        caption += `👤 ${bold('Nickname')} : ${nickname} ${verified}\n`;
        caption += `🆔 ${bold('Username')} : ${uniqueId}\n`;
        caption += `📝 ${bold('Bio')} : ${bio}\n\n`;
        caption += `👥 ${bold('Followers')} : ${followers}\n`;
        caption += `➡️ ${bold('Following')} : ${following}\n`;
        caption += `❤️ ${bold('Total Likes')} : ${likes}\n`;
        caption += `🎬 ${bold('Videos')} : ${videos}\n\n`;
        caption += `> ★彡 𝒁𝑬𝑻𝑨 𝑴𝑫 🧃🌸 彡★`;

        await conn.sendMessage(from, {
            image: { url: avatarUrl },
            caption: caption
        }, { quoted: mek });

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

    } catch (error) {
        console.error('❌ TTDP ERROR:', error);
        return reply(`❌ ${bold('Error:')} ${error.message}`);
    }
});
