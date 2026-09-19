// plugins2/TTPFP.js
// .ttdp <username>  — downloads a TikTok user's profile picture.

const { cmd } = require('../command');
const axios = require('axios');

const API_BASE = 'https://sasa-dev-api.xyz/api/tiktok-profile-dl';
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';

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
    return text.toString().split('').map(ch => map[ch] || ch).join('');
};

// Pull whatever avatar-URL field name the JSON response actually uses —
// same defensive-fallback approach as the other plugins here, since I
// can't reach this API from this environment to confirm the exact shape.
function extractAvatarUrl(data) {
    const d = data?.data || data?.result || data;
    return d?.avatar || d?.avatarUrl || d?.avatar_url || d?.profile_pic
        || d?.image || d?.url || d?.pfp || null;
}

cmd({
    pattern: 'ttdp',
    desc: "Download a TikTok user's profile picture",
    category: 'download',
    react: '🖼️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, prefix }) => {
    try {
        if (!args || !args[0]) {
            return reply(
                `🖼️ ${bold('Usage')}\n\n` +
                `${prefix}ttdp <tiktok_username>\n\n` +
                `${bold('Example')} : ${prefix}ttdp boxxe_quotes_2`
            );
        }

        const username = args[0].replace(/^@/, '');

        await reply(`🔎 ${bold('Fetching profile')} @${username}... 🖼️`);

        let res;
        try {
            res = await axios.get(API_BASE, {
                params: { apikey: API_KEY, username, raw: 1 },
                timeout: 30000,
                responseType: 'arraybuffer', // covers both a raw image reply and a JSON reply
                validateStatus: () => true
            });
        } catch (e) {
            console.log('[ttdp] API error:', e.message);
            return reply(`❌ ${bold('Request failed')}\n\n_debug: ${e.message}_`);
        }

        const contentType = res.headers['content-type'] || '';
        let imageBuffer = null;
        let apiDebug = null;

        if (contentType.startsWith('image/')) {
            // raw=1 gave us the image bytes directly.
            imageBuffer = Buffer.from(res.data);
        } else {
            // JSON response — parse it and pull the avatar URL out.
            let json;
            try {
                json = JSON.parse(Buffer.from(res.data).toString('utf8'));
            } catch (_) {
                json = null;
            }
            apiDebug = json ? JSON.stringify(json).slice(0, 500) : Buffer.from(res.data).toString('utf8').slice(0, 300);
            console.log('[ttdp] API raw response:', apiDebug);

            const avatarUrl = json ? extractAvatarUrl(json) : null;
            if (!avatarUrl) {
                return reply(`❌ ${bold('No profile picture found')}\n\n_debug: ${apiDebug}_`);
            }

            const imgRes = await axios.get(avatarUrl, { responseType: 'arraybuffer', timeout: 30000 });
            imageBuffer = Buffer.from(imgRes.data);
        }

        if (!imageBuffer || imageBuffer.length < 500) {
            return reply(`❌ ${bold('Downloaded image is empty or too small')}\n\n_debug: ${apiDebug || 'n/a'}_`);
        }

        const caption =
            `🖼️ ${bold('TikTok Profile Picture')} 🖼️\n\n` +
            `👤 ${bold('Username')} : @${username}\n` +
            `🔗 ${bold('Profile')}  : https://www.tiktok.com/@${username}`;

        const buttons = [
            { buttonId: `${prefix}ttdp ${username}`, buttonText: { displayText: `🔄 ${bold('Refetch')}` }, type: 1 },
            { buttonId: `${prefix}ttdp `, buttonText: { displayText: `🔎 ${bold('New Username')}` }, type: 1 }
        ];

        try {
            await conn.sendMessage(from, {
                image: imageBuffer,
                caption,
                footer: '© ZETA MD',
                buttons,
                headerType: 4
            }, { quoted: mek });
        } catch (sendErr) {
            console.log('[ttdp] image+buttons send failed, falling back to plain image =>', sendErr.message);
            await conn.sendMessage(from, { image: imageBuffer, caption }, { quoted: mek });
        }

    } catch (e) {
        console.error('[ttdp] Error:', e);
        reply(`❌ ${bold('Error')}: ${e.message || 'Please try again later.'}`);
    }
});

