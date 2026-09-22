// plugins/channel_jid.js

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

cmd({
    pattern: 'cjid',
    alias: ['', '', ''],
    desc: 'Get Channel JID by pasting WhatsApp Channel Link',
    category: 'tools',
    react: '🆔',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        if (!query) {
            return reply(`⚠️ ${bold('Karunakara Channel Link ekak laba denna!')}

${bold('Usage:')}
${bold(`${prefix}cjid <channel_link> *චැනල් ලින්ක් එක දාපන් 🤫*`)}

${bold('Example:')}
${bold(`${prefix}cjid https://whatsapp.com/channel/0029VaXXXXXX`)}

${bold('Powered by ZETA MD')}`);
        }

        // Validate Link format
        if (!query.includes('whatsapp.com/channel/')) {
            return reply(`❌ ${bold('Invalid Channel Link!')}\n\nKarunakara niwaradi WhatsApp Channel link ekak danna.`);
        }

        // Extract channel invite code from URL
        const channelCode = query.split('whatsapp.com/channel/')[1].split('/')[0].trim();

        const loading = await reply(`🔍 ${bold('Fetching Channel Information...')}`);

        try {
            // Fetch metadata using Baileys socket method if available, or API fallback
            let metadata;
            if (conn.newsletterMetadata) {
                metadata = await conn.newsletterMetadata("invite", channelCode);
            }

            if (metadata && metadata.id) {
                let responseText = `🆔 ${bold('CHANNEL JID FOUND')}\n\n`;
                responseText += `📢 ${bold('Channel Name')} : ${bold(metadata.name || 'N/A')}\n`;
                responseText += `📌 ${bold('Channel JID')}  :\n\`\`\`${metadata.id}\`\`\`\n\n`;
                responseText += `💡 ${bold('Me JID eka copy karagena .csong sadaha use karanna.')}\n\n`;
                responseText += `${bold('Powered by ZETA MD')}`;

                try {
                    return await conn.sendMessage(from, { text: responseText, edit: loading.key });
                } catch (_) {
                    return await reply(responseText);
                }
            } else {
                // Fallback using public scraper API if socket method fails
                const res = await axios.get(`https://api.davidcyriltech.my.id/channel?url=${encodeURIComponent(query)}`);
                
                if (res.data && res.data.result && res.data.result.id) {
                    const result = res.data.result;

                    let responseText = `🆔 ${bold('CHANNEL JID FOUND')}\n\n`;
                    responseText += `📢 ${bold('Channel Name')} : ${bold(result.title || 'N/A')}\n`;
                    responseText += `📌 ${bold('Channel JID')}  :\n\`\`\`${result.id}\`\`\`\n\n`;
                    responseText += `💡 ${bold('Me JID eka copy karagena .csong sadaha use karanna.')}\n\n`;
                    responseText += `${bold('Powered by ZETA MD')}`;

                    try {
                        return await conn.sendMessage(from, { text: responseText, edit: loading.key });
                    } catch (_) {
                        return await reply(responseText);
                    }
                } else {
                    return reply(`❌ ${bold('Channel JID eka soyaganeemata nohaki wuna.')}`);
                }
            }

        } catch (err) {
            console.error('Channel Fetch Error:', err);
            return reply(`❌ ${bold('Error fetching channel details:')} ${err.message}`);
        }

    } catch (error) {
        console.error('❌ CJID ERROR:', error);
        return reply(`❌ ${bold('Error:')} ${error.message}`);
    }
});
