// plugins/channel_song.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// Bold Sans Serif Font (𝗔, 𝗕, 𝗖)
const bold = (text) => {
    const map = {
        'A': '𝗔', 'B': '𝗕', 'C': '𝗖', 'D': '𝗗', 'E': '𝗘', 'F': '𝗙', 'G': '𝗚',
        'H': '𝗛', 'I': '𝗜', 'J': '𝗝', 'K': '𝗞', 'L': '𝗟', 'M': '𝗠', 'N': '𝗡',
        'O': '𝗢', 'P': '𝗣', 'Q': '𝗤', 'R': '𝗥', 'S': '𝗦', 'T': '𝗧', 'U': '𝗨',
        'V': '𝗩', 'W': '𝗪', 'X': '𝘅', 'Y': '𝗬', 'Z': '𝗭',
        'a': '𝗮', 'b': '𝗯', 'c': '𝗰', 'd': '𝗱', 'e': '𝗲', 'f': '𝗳', 'g': '𝗴',
        'h': '𝗵', 'i': '𝗶', 'j': '𝗷', 'k': '𝗸', 'l': '𝗹', 'm': '𝗺', 'n': '𝗻',
        'o': '𝗼', 'p': '𝗽', 'q': '𝗾', 'r': '𝗿', 's': '𝘀', 't': '𝘁', 'u': '𝘂',
        'v': '𝘃', 'w': '𝘄', 'x': '𝘅', 'y': '𝘆', 'z': '𝘇',
        '0': '𝟬', '1': '𝟭', '2': '𝟮', '3': '𝟯', '4': '𝟰', '5': '𝟱', '6': '𝟲', '7': '𝟳', '8': '𝟴', '9': '𝟵'
    };
    return text.toString().split('').map(char => map[char] || char).join('');
};

const API_KEY = 'wxa_f_1aee13e60b';

cmd({
    pattern: 'csong',
    alias: ['channelsong', 'cs'],
    desc: 'Search YouTube song and send to a specific channel',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '.';
        const fullInput = args.join(' ').trim();

        const inputParts = fullInput.split(' ');
        const targetChannelJid = inputParts[0];
        const searchQuery = inputParts.slice(1).join(' ');

        if (!targetChannelJid || (!targetChannelJid.includes('@newsletter') && !targetChannelJid.includes('@g.us'))) {
            return reply(`🎵 ${bold('CHANNEL SONG DOWNLOADER')}

${bold('Usage:')}
${bold(`${prefix}csong <channel_jid> <song_name>`)}

${bold('Example:')}
${bold(`${prefix}csong 12036304xxxxxxxxxx@newsletter Dannawada mawa`)}

💡 ${bold('Then reply with the song number to send it to the channel!')}
${bold('Powered by ZETA MD')}`);
        }

        if (!searchQuery) {
            return reply(`⚠️ ${bold('Please provide a song name after Channel JID!')}\nExample: \`.csong <channel_jid> Dannawada mawa\``);
        }

        const loading = await reply(`🔍 ${bold('Searching YouTube for Song...')}\n📌 ${bold(searchQuery)}`);

        // Search API Request
        const searchUrl = `https://apis.xwolf.space/api/music/ytmp3-search?q=${encodeURIComponent(searchQuery)}&provider=ytmp3&key=${API_KEY}`;
        const searchApi = await axios.get(searchUrl);
        const body = searchApi.data;

        if (!body.success || !body.tracks || body.tracks.length === 0) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ ${bold('No results found for:')} ${bold(searchQuery)}`);
        }

        const limitedResults = body.tracks.slice(0, 10);

        let responseText = `🎵 ${bold('CHANNEL SONG SEARCH')}\n\n`;
        responseText += `📢 ${bold('Target Channel')} : ${bold(targetChannelJid)}\n`;
        responseText += `🔍 ${bold('Query')} : ${bold(searchQuery)}\n\n`;
        responseText += `───────────────────\n\n`;

        limitedResults.forEach((item, index) => {
            const title = item.title || 'Unknown Title';
            const artist = item.artist ? ` | 👤 ${item.artist}` : '';
            const duration = item.duration || 'N/A';

            responseText += `${bold((index + 1).toString())}. ${bold(title)}\n`;
            responseText += `⏱️ ${bold(duration)}${bold(artist)}\n\n`;
        });

        responseText += `💡 ${bold('Reply to this message with a number (1-10) to send that song directly to the channel!')}\n\n`;
        responseText += `${bold('Powered by ZETA MD')}`;

        try {
            await conn.sendMessage(from, { text: responseText, edit: loading.key });
        } catch (_) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(responseText);
        }

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

        // ============================================================
        // ===== EVENT LISTENER REPLY SYSTEM (Alive Plugin Logic) =====
        // ============================================================
        const replyMsg = await new Promise((resolve) => {
            let done = false;

            const handler = (update) => {
                const msg = update?.messages?.[0];
                if (!msg) return;
                if (msg.key?.remoteJid !== from) return;
                if (msg.key?.fromMe) return;

                const text = (
                    msg.message?.conversation ||
                    msg.message?.extendedTextMessage?.text ||
                    ''
                ).trim();

                // Check if user entered a valid number between 1 and limitedResults.length
                if (/^\d+$/.test(text)) {
                    const num = parseInt(text);
                    if (num >= 1 && num <= limitedResults.length) {
                        done = true;
                        conn.ev.off('messages.upsert', handler);
                        resolve({ msg, num });
                    }
                }
            };

            conn.ev.on('messages.upsert', handler);

            // Timeout after 60 seconds if user doesn't reply
            setTimeout(() => {
                if (done) return;
                conn.ev.off('messages.upsert', handler);
                resolve(null);
            }, 60000);
        });

        if (!replyMsg) return;

        const selectedIndex = replyMsg.num - 1;
        const selectedSong = limitedResults[selectedIndex];

        const downloadingMsg = await reply(`⏳ ${bold('Downloading audio & sending to channel...')}\n📌 ${bold(selectedSong.title)}`);

        try {
            // Download API Request
            const songId = selectedSong.id;
            const ytUrl = encodeURIComponent(selectedSong.youtubeURL || `https://music.youtube.com/watch?v=${songId}`);
            const dlApiUrl = `https://apis.xwolf.space/api/music/ytmp3-download?id=${songId}&url=${ytUrl}&provider=ytmp3&key=${API_KEY}`;
            
            const apiRes = await axios.get(dlApiUrl);
            const resData = apiRes.data;

            const audioUrl = resData?.downloadURL || resData?.directURL || resData?.proxyURL;

            if (!resData.success || !audioUrl) {
                await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                return reply(`❌ ${bold('Failed to download audio. API Error.')}`);
            }

            // Send Audio File to Channel
            await conn.sendMessage(targetChannelJid, {
                audio: { url: audioUrl },
                mimetype: 'audio/mpeg',
                ptt: false,
                contextInfo: {
                    externalAdReply: {
                        title: selectedSong.title || "YouTube Song",
                        body: selectedSong.artist ? `Artist: ${selectedSong.artist}` : "ZETA MD Channel Uploader",
                        mediaType: 1,
                        thumbnailUrl: selectedSong.thumbnail || '',
                        sourceUrl: selectedSong.youtubeURL
                    }
                }
            });

            // Notify User
            await conn.sendMessage(from, { text: `✅ ${bold('Song successfully uploaded to Channel!')}` }, { quoted: replyMsg.msg });
            await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});

        } catch (err) {
            console.error('Channel Upload Error:', err);
            await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
            return reply(`❌ ${bold('Failed to send song to channel. Make sure Bot is Admin in that Channel.')}`);
        }

    } catch (error) {
        console.error('❌ CSONG ERROR:', error);
        return reply(`❌ ${bold('Error:')} ${error.message}`);
    }
});

