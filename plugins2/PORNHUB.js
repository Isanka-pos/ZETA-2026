// plugins/pornhub.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION & APIS =====
// ============================================
const SEARCH_API = 'https://porn-hub-scrap.vercel.app/api/search';
const DOWNLOAD_API = 'https://porn-hub-scrap.vercel.app/api/download';

// Temporary Session Storage (Reply System එක සඳහා)
const searchSession = {};

// ============================================
// ===== BOLD SANS SERIF FONT (𝗔, 𝗕, 𝗖) =====
// ============================================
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

// ============================================
// ===== MAIN COMMAND: .ph / .pornhub =====
// ============================================

cmd({
    pattern: 'ph',
    alias: ['pornhub', 'phdl'],
    desc: 'Search & Download Pornhub Videos with Number Reply',
    category: 'download',
    react: '🔞',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        if (!query) {
            return reply(`🔞 ${bold('PORNHUB DOWNLOADER')}

${bold('Usage:')}
${bold(`${prefix}ph <keyword>`)} - Search Videos
${bold(`${prefix}ph <pornhub_url>`)} - Direct Download

${bold('Example:')}
${bold(`${prefix}ph funny`)}

💡 ${bold('Reply to the search results with a number to download!')}
${bold('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== OPTION A: NUMBER REPLY HANDLING =====
        // ============================================
        if (/^\d+$/.test(query)) {
            if (!searchSession[from] || !searchSession[from].results) {
                return reply(`❌ ${bold('No active search session found.')}\n\n${bold(`Please search first using ${prefix}ph <keyword>`)}`);
            }

            const selectedIndex = parseInt(query) - 1;
            const results = searchSession[from].results;

            if (selectedIndex < 0 || selectedIndex >= results.length) {
                return reply(`⚠️ ${bold(`Invalid number! Pick between 1 and ${results.length}.`)}`);
            }

            const selectedVideo = results[selectedIndex];
            const downloadingMsg = await reply(`⏳ ${bold('Downloading video...')}\n📌 ${bold(selectedVideo.title)}`);

            try {
                const res = await axios.get(`${DOWNLOAD_API}?url=${encodeURIComponent(selectedVideo.page_link)}`);
                const resData = res.data;

                if (!resData.success || !resData.download_links || resData.download_links.length === 0) {
                    return reply(`❌ ${bold('Failed to fetch video download link.')}`);
                }

                const bestQuality = resData.download_links[0]; // Highest Available Quality

                let caption = `🔞 ${bold('PORNHUB DOWNLOADER')}\n\n`;
                caption += `🎬 ${bold('Title')}    : ${bold(resData.title)}\n`;
                caption += `🎞️ ${bold('Quality')}  : ${bold(bestQuality.quality)}\n\n`;
                caption += `${bold('Powered by ZETA MD')}`;

                // Send Video Document / Media
                await conn.sendMessage(from, {
                    video: { url: bestQuality.url },
                    caption: caption,
                    mimetype: 'video/mp4'
                }, { quoted: mek });

                // Delete loading message
                await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                delete searchSession[from]; // Clear session
                return;

            } catch (err) {
                console.error('Download Error:', err);
                return reply(`❌ ${bold('Error fetching download link.')}`);
            }
        }

        // ============================================
        // ===== OPTION B: DIRECT LINK DOWNLOAD =====
        // ============================================
        if (query.includes('pornhub.com/view_video.php')) {
            const downloadingMsg = await reply(`⏳ ${bold('Fetching direct video link...')}`);

            try {
                const res = await axios.get(`${DOWNLOAD_API}?url=${encodeURIComponent(query)}`);
                const resData = res.data;

                if (!resData.success || !resData.download_links || resData.download_links.length === 0) {
                    return reply(`❌ ${bold('Failed to download video.')}`);
                }

                const bestQuality = resData.download_links[0];

                let caption = `🔞 ${bold('PORNHUB DOWNLOADER')}\n\n`;
                caption += `🎬 ${bold('Title')}    : ${bold(resData.title)}\n`;
                caption += `🎞️ ${bold('Quality')}  : ${bold(bestQuality.quality)}\n\n`;
                caption += `${bold('Powered by ZETA MD')}`;

                await conn.sendMessage(from, {
                    video: { url: bestQuality.url },
                    caption: caption,
                    mimetype: 'video/mp4'
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                return;
            } catch (err) {
                console.error('URL Download Error:', err);
                return reply(`❌ ${bold('Error fetching video.')}`);
            }
        }

        // ============================================
        // ===== OPTION C: SEARCH VIDEOS =====
        // ============================================
        const loading = await reply(`🔍 ${bold('Searching Pornhub...')}\n📌 ${bold(query)}`);

        try {
            const res = await axios.get(`${SEARCH_API}?q=${encodeURIComponent(query)}`);
            const resData = res.data;

            if (!resData.success || !resData.data || resData.data.length === 0) {
                return reply(`❌ ${bold('No results found for keyword:')} ${bold(query)}`);
            }

            const limitedResults = resData.data.slice(0, 10);
            
            // Save search results to session for number reply
            searchSession[from] = {
                results: limitedResults
            };

            let responseText = `🔞 ${bold('PORNHUB SEARCH RESULTS')}\n\n`;
            responseText += `🔍 ${bold('Query')} : ${bold(query)}\n`;
            responseText += `📊 ${bold('Found')} : ${bold(limitedResults.length.toString())}\n\n`;
            responseText += `───────────────────\n\n`;

            limitedResults.forEach((item, index) => {
                responseText += `${bold((index + 1).toString())}. ${bold(item.title)}\n`;
                responseText += `⏱️ ${bold(item.duration)} | 👁️ ${bold(item.views)}\n\n`;
            });

            responseText += `💡 ${bold('Reply to this message with a number (1-10) to download!')}\n\n`;
            responseText += `${bold('Powered by ZETA MD')}`;

            // Edit loading message to final list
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
            console.error('Search API error:', error);
            const errMsg = `❌ ${bold('Pornhub Search Failed')}\n\n${error.message}\n\n${bold('Powered by ZETA MD')}`;
            
            try {
                await conn.sendMessage(from, { text: errMsg, edit: loading?.key });
            } catch (_) {
                await reply(errMsg);
            }
        }

    } catch (error) {
        console.error('❌ PORNHUB PLUGIN ERROR:', error);
        return reply(`❌ ${bold('Error:')} ${error.message}`);
    }
});
