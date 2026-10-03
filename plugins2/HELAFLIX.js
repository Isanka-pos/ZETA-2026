// plugins/helaflix.js — 🎬 ADVANCED HELAFLIX TV SERIES DOWNLOADER
// API: api.chamindu.site

const { cmd } = require('../command');
const axios = require('axios');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const BASE_URL = 'https://api.chamindu.site/api/v1/movies/helaflix/tv';
const API_KEY = process.env.CHAMINDU_API_KEY || 'chama_api_3daf60150f2638c85758346a13162706';

const LINE = '━━━━━━━━━━━━━━━━━━━━━━━━━';
const FOOT = '\n\n⚡ *Powered by Helaflix x Zeta MD*';
const SESSION_TIMEOUT_MS = 3 * 60 * 1000; // 3 minutes timeout

// Font formatting helper
const mono = (text) => {
    const up = '𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉';
    const lo = '𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣';
    const dg = '𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿';
    const U = Array.from(up), L = Array.from(lo), D = Array.from(dg);
    return Array.from(String(text || '')).map(ch => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return U[c - 65];
        if (c >= 97 && c <= 122) return L[c - 97];
        if (c >= 48 && c <= 57) return D[c - 48];
        return ch;
    }).join('');
};

// State storage for interactive replies with auto-timeout
const userSessions = new Map();

function setSession(from, data) {
    if (userSessions.has(from)) {
        clearTimeout(userSessions.get(from).timer);
    }
    const timer = setTimeout(() => {
        userSessions.delete(from);
    }, SESSION_TIMEOUT_MS);

    userSessions.set(from, { ...data, timer });
}

function clearSession(from) {
    if (userSessions.has(from)) {
        clearTimeout(userSessions.get(from).timer);
        userSessions.delete(from);
    }
}

// ============================================
// ===== API HELPER FUNCTIONS =====
// ============================================
async function searchHelaflix(query) {
    const res = await axios.get(`${BASE_URL}/search`, {
        params: { q: query, api_key: API_KEY },
        timeout: 15000
    });
    return res.data?.data || [];
}

async function getHelaflixInfo(url) {
    const res = await axios.get(`${BASE_URL}/info`, {
        params: { q: url, api_key: API_KEY },
        timeout: 15000
    });
    return res.data?.data || null;
}

async function getHelaflixDl(downloadPageUrl) {
    const res = await axios.get(`${BASE_URL}/dl`, {
        params: { q: downloadPageUrl, api_key: API_KEY },
        timeout: 15000
    });
    return res.data?.data || null;
}

// Helper to parse input like "1-3" or "1,2,5" or "1"
function parseEpisodeSelection(input, maxEpisodes) {
    const selected = new Set();
    const parts = input.split(',').map(p => p.trim());

    for (const part of parts) {
        if (part.includes('-')) {
            const [start, end] = part.split('-').map(n => parseInt(n.trim()));
            if (!isNaN(start) && !isNaN(end)) {
                for (let i = Math.min(start, end); i <= Math.max(start, end); i++) {
                    if (i >= 1 && i <= maxEpisodes) selected.add(i);
                }
            }
        } else {
            const num = parseInt(part);
            if (!isNaN(num) && num >= 1 && num <= maxEpisodes) {
                selected.add(num);
            }
        }
    }
    return Array.from(selected).sort((a, b) => a - b);
}

// ============================================
// ===== MAIN COMMAND =====
// ============================================
cmd({
    pattern: 'helaflix',
    desc: '📺 Search and download TV Series from Helaflix',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        const query = (q || '').trim();
        const userId = String(sender || mek.key?.participant || from).split('@')[0];

        if (!query) {
            return reply(
                `📺 *${mono('HELAFLIX TV DOWNLOADER')}*\n${LINE}\n\n` +
                `*Usage:* .helaflix <TV Show Name>\n` +
                `*Example:* .helaflix Wolfblood` + FOOT
            );
        }

        await conn.sendMessage(from, { react: { text: '🔍', key: mek.key } });

        // Step 1: Search Helaflix
        const searchResults = await searchHelaflix(query);

        if (!searchResults || searchResults.length === 0) {
            return reply(`❌ No TV shows found matching: *${query}*`);
        }

        // Display search results
        let listTxt = `📺 *${mono('HELAFLIX SEARCH RESULTS')}*\n${LINE}\n\n`;
        searchResults.forEach((item, index) => {
            listTxt += `*${index + 1}.* ${item.title}\n`;
            if (item.categories && item.categories.length) {
                listTxt += `   🏷️ _${item.categories.join(', ')}_\n`;
            }
            listTxt += `\n`;
        });

        listTxt += `👉 *Reply with the number* (e.g., *1*) to select a TV Show.` + FOOT;

        const sentMsg = await conn.sendMessage(from, {
            image: { url: searchResults[0].thumbnail },
            caption: listTxt
        }, { quoted: mek });

        // Save session
        setSession(from, {
            step: 'SELECT_SHOW',
            userId,
            results: searchResults,
            messageId: sentMsg.key.id
        });

    } catch (err) {
        console.error('[HELAFLIX ERROR]:', err.message);
        await reply(`❌ Error processing request: ${err.message}`);
    }
});

// ============================================
// ===== INTERACTIVE REPLY HANDLER =====
// ============================================
cmd({
    on: 'text'
},
async (conn, mek, m, { from, body, sender }) => {
    const session = userSessions.get(from);
    if (!session) return;

    const userId = String(sender || mek.key?.participant || from).split('@')[0];
    if (session.userId !== userId) return; // Prevent interference in group chats

    const input = body.trim();

    try {
        // STEP 2: SELECT TV SHOW
        if (session.step === 'SELECT_SHOW') {
            const index = parseInt(input) - 1;
            if (isNaN(index) || index < 0 || index >= session.results.length) {
                return;
            }

            const selectedShow = session.results[index];
            await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

            // Fetch show info
            const showInfo = await getHelaflixInfo(selectedShow.link);
            if (!showInfo || !showInfo.episodes || showInfo.episodes.length === 0) {
                clearSession(from);
                return conn.sendMessage(from, { text: '❌ Failed to fetch TV series details.' }, { quoted: mek });
            }

            let infoTxt = `🎬 *${showInfo.title}*\n${LINE}\n\n` +
                `⭐ *IMDb Rating:* ${showInfo.imdb_rating || 'N/A'}\n` +
                `📅 *Year:* ${showInfo.year || 'N/A'}\n` +
                `🎥 *Quality:* ${showInfo.quality || 'HD'}\n` +
                `🗣️ *Language:* ${showInfo.language || 'Sinhala'}\n` +
                `📦 *Total Episodes:* ${showInfo.episodes_count}\n\n` +
                `📝 *Description:* ${showInfo.description}\n\n` +
                `${LINE}\n` +
                `👉 *Select Options:*\n` +
                `• Single Episode: Reply *1* or *5*\n` +
                `• Multiple Episodes: Reply *1-3* or *1,4,5*\n` +
                `• View List: Reply *all*` + FOOT;

            const sentMsg = await conn.sendMessage(from, {
                image: { url: showInfo.thumbnail },
                caption: infoTxt
            }, { quoted: mek });

            setSession(from, {
                step: 'SELECT_EPISODE',
                userId,
                showInfo,
                messageId: sentMsg.key.id
            });
        }

        // STEP 3: SELECT EPISODE(S) & SEND MP4 DOCUMENT
        else if (session.step === 'SELECT_EPISODE') {
            const episodes = session.showInfo.episodes;

            // Handle 'all' command
            if (input.toLowerCase() === 'all') {
                let epList = `📦 *${session.showInfo.title} — EPISODES LIST*\n${LINE}\n\n`;
                episodes.forEach(e => {
                    epList += `*Ep ${e.episode_number}:* ${e.title} (${e.size || 'N/A'})\n`;
                });
                epList += `\n👉 *Reply with Episode Number(s)* (e.g. *1* or *1-5*) to download.` + FOOT;

                return conn.sendMessage(from, { text: epList }, { quoted: mek });
            }

            const targetEpNumbers = parseEpisodeSelection(input, episodes.length);

            if (targetEpNumbers.length === 0) {
                return conn.sendMessage(from, { text: `❌ Invalid episode range. Please select between 1 and ${episodes.length}.` }, { quoted: mek });
            }

            // Limit simultaneous downloads to max 5 at once to avoid server block / timeout
            if (targetEpNumbers.length > 5) {
                return conn.sendMessage(from, { text: '⚠️ You can select up to 5 episodes at once (e.g., 1-5).' }, { quoted: mek });
            }

            await conn.sendMessage(from, { react: { text: '📥', key: mek.key } });

            for (const epNum of targetEpNumbers) {
                const episode = episodes.find(e => e.episode_number === epNum);
                if (!episode) continue;

                // Fetch direct link
                const dlData = await getHelaflixDl(episode.download_page_url);

                if (!dlData || !dlData.download_link) {
                    await conn.sendMessage(from, { text: `❌ Failed to get download link for Episode ${epNum}.` }, { quoted: mek });
                    continue;
                }

                let dlTxt = `✅ *${mono('EPISODE READY')}*\n${LINE}\n\n` +
                    `📺 *Title:* ${dlData.title}\n` +
                    `🎥 *Quality:* ${dlData.quality}\n` +
                    `⚖️ *Size:* ${dlData.size}\n` +
                    `☁️️ *Storage:* ${dlData.type}\n\n` +
                    `🔗 *Direct Download Link:*\n${dlData.download_link}` + FOOT;

                // Send as MP4 Video Document
                const fileName = `${dlData.title.replace(/[/\\?%*:|"<>]/g, '')}.mp4`;

                try {
                    await conn.sendMessage(from, {
                        document: { url: dlData.download_link },
                        mimetype: 'video/mp4',
                        fileName: fileName,
                        caption: dlTxt
                    }, { quoted: mek });
                } catch (err) {
                    console.error(`[HELAFLIX DOC SEND FAIL]:`, err.message);
                    await conn.sendMessage(from, { text: dlTxt }, { quoted: mek });
                }
            }

            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
            clearSession(from);
        }
    } catch (err) {
        console.error('[HELAFLIX STEP ERROR]:', err.message);
        await conn.sendMessage(from, { text: `❌ An error occurred: ${err.message}` }, { quoted: mek });
        clearSession(from);
    }
});
