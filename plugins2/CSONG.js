
// plugins/channel_song.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// Temporary memory store
const channelSongSession = {};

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

const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';

cmd({
    pattern: 'csong',
    alias: ['channelsong', ''],
    desc: 'Search YouTube song and send to a specific channel',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '.';
        const fullInput = args.join(' ').trim();

        if (!fullInput) {
            return reply(`🎵 ${bold('CHANNEL SONG DOWNLOADER')}

${bold('Usage:')}
${bold(`${prefix}csong <channel_jid> <song_name>`)}

${bold('Example:')}
${bold(`${prefix}csong 12036304xxxxxxxxxx@newsletter Lehena`)}

💡 ${bold('Then reply with the song number to send it to the channel!')}
${bold('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== OPTION 1: NUMBER REPLY HANDLING =====
        // ============================================
        if (/^\d+$/.test(fullInput)) {
            if (!channelSongSession[from] || !channelSongSession[from].results) {
                return reply(`❌ ${bold('No active search session.')}\n${bold(`Please start a search using ${prefix}csong <channel_jid> <song_name>`)}`);
            }

            const selectedIndex = parseInt(fullInput) - 1;
            const session = channelSongSession[from];
            const results = session.results;
            const targetChannelJid = session.targetChannel;

            if (selectedIndex < 0 || selectedIndex >= results.length) {
                return reply(`⚠️ ${bold(`Invalid number! Pick between 1 and ${results.length}.`)}`);
            }

            const selectedSong = results[selectedIndex];
            const downloadingMsg = await reply(`⏳ ${bold('Downloading audio & sending to channel...')}\n📌 ${bold(selectedSong.title)}`);

            try {
                // New Download API Integration
                const dlUrl = `https://hashu-apis-production.up.railway.app/api/ytdl?apiKey=${API_KEY}&text=${encodeURIComponent(selectedSong.url)}&type=Mp3`;
                const apiRes = await axios.get(dlUrl);
                
                // Extracting download url based on common API structures
                const dataObj = apiRes.data;
                const audioUrl = dataObj?.result?.download_url || dataObj?.result?.dl_link || dataObj?.result?.url || dataObj?.download_url || dataObj?.url;

                if (!audioUrl) {
                    return reply(`❌ ${bold('Failed to download audio link. Try another song.')}`);
                }

                let caption = `🎵 ${bold(selectedSong.title)}\n\n`;
                caption += `⏱️ ${bold('Duration')} : ${bold(selectedSong.timestamp || selectedSong.duration || 'N/A')}\n`;
                caption += `👁️ ${bold('Views')}    : ${bold(selectedSong.views || 'N/A')}\n\n`;
                caption += `${bold('Powered by ZETA MD')}`;

                // Send Audio File to Channel JID
                await conn.sendMessage(targetChannelJid, {
                    audio: { url: audioUrl },
                    mimetype: 'audio/mpeg', // Changed to audio/mpeg for mp3
                    ptt: false,
                    contextInfo: {
                        externalAdReply: {
                            title: selectedSong.title,
                            body: "ZETA MD Channel Uploader",
                            mediaType: 1,
                            thumbnailUrl: selectedSong.thumbnail || '',
                            sourceUrl: selectedSong.url
                        }
                    }
                });

                // Notify User
                await conn.sendMessage(from, { text: `✅ ${bold('Song successfully uploaded to Channel!')}` }, { quoted: mek });
                await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                
                delete channelSongSession[from]; // Clear Session
                return;

            } catch (err) {
                console.error('Channel Upload Error:', err);
                return reply(`❌ ${bold('Failed to send song to channel. Make sure Bot is Admin in that Channel.')}`);
            }
        }

        // ============================================
        // ===== OPTION 2: SEARCH SONG & CHANNEL =====
        // ============================================
        const inputParts = fullInput.split(' ');
        const targetChannelJid = inputParts[0];
        const searchQuery = inputParts.slice(1).join(' ');

        if (!targetChannelJid.includes('@newsletter') && !targetChannelJid.includes('@g.us')) {
            return reply(`⚠️ ${bold('Invalid Channel JID!')}\n\nJID must end with @newsletter (e.g., 12036304xxx@newsletter)`);
        }

        if (!searchQuery) {
            return reply(`⚠️ ${bold('Please provide a song name after Channel JID!')}\nExample: \`.csong <channel_jid> shape of you\``);
        }

        const loading = await reply(`🔍 ${bold('Searching YouTube for Song...')}\n📌 ${bold(searchQuery)}`);

        try {
            // New Search API Integration
            const searchUrl = `https://hashu-apis-production.up.railway.app/api/song/search?apiKey=${API_KEY}&text=${encodeURIComponent(searchQuery)}`;
            const searchApi = await axios.get(searchUrl);
            
            // Extracting search results robustly
            let searchResults = searchApi.data?.result?.videos || searchApi.data?.result || searchApi.data?.data || searchApi.data;
            
            if (!Array.isArray(searchResults)) {
                // In case the API returns a single object instead of an array
                if (searchResults && searchResults.title) {
                    searchResults = [searchResults];
                } else {
                    searchResults = [];
                }
            }

            if (!searchResults || searchResults.length === 0) {
                return reply(`❌ ${bold('No results found for:')} ${bold(searchQuery)}`);
            }

            const limitedResults = searchResults.slice(0, 10);

            // Save Search Results & Target Channel JID to session
            channelSongSession[from] = {
                targetChannel: targetChannelJid,
                results: limitedResults
            };

            let responseText = `🎵 ${bold('CHANNEL SONG SEARCH')}\n\n`;
            responseText += `📢 ${bold('Target Channel')} : ${bold(targetChannelJid)}\n`;
            responseText += `🔍 ${bold('Query')} : ${bold(searchQuery)}\n\n`;
            responseText += `───────────────────\n\n`;

            limitedResults.forEach((item, index) => {
                responseText += `${bold((index + 1).toString())}. ${bold(item.title)}\n`;
                responseText += `⏱️ ${bold(item.timestamp || item.duration || 'N/A')} | 👁️ ${bold(item.views || 'N/A')}\n\n`;
            });

            responseText += `💡 ${bold('Reply to this message with a number (1-10) to send that song directly to the channel!')}\n\n`;
            responseText += `${bold('Powered by ZETA MD')}`;

            try {
                await conn.sendMessage(from, {
                    text: responseText,
                    edit: loading.key
                });
            } catch (_) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await reply(responseText);
            }

            await conn.sendMessage(from, {
                react: { text: '✅', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('Song Search Error:', error);
            return reply(`❌ ${bold('Search failed:')} ${error.message}`);
        }

    } catch (error) {
        console.error('❌ CSONG ERROR:', error);
        return reply(`❌ ${bold('Error:')} ${error.message}`);
    }
});
