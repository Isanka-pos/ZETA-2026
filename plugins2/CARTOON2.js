// plugins/cartoon2.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const SEARCH_API = 'https://api.zanta-mini.store/api/slcartoons/search';
const DOWNLOAD_API = 'https://api.zanta-mini.store/api/slcartoons/dl';
const MAX_WHATSAPP_SIZE = 100 * 1024 * 1024; // 100MB

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pending = new Map();
const PENDING_TTL_MS = 5 * 60 * 1000;

function setPending(from, state) {
    const old = pending.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    state.timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, state);
}

// ============================================
// ===== API FUNCTIONS =====
// ============================================

/**
 * Search Sinhala cartoons
 */
async function searchCartoons(query) {
    try {
        const url = `${SEARCH_API}?apiKey=${API_KEY}&text=${encodeURIComponent(query)}`;
        console.log('🔍 Cartoon Search Request:', url);

        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('🔍 Cartoon Search Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Search failed');
        }

        const results = res.data.results || [];
        return {
            success: true,
            count: res.data.total_results || results.length,
            results: results
        };
    } catch (error) {
        console.error('Search error:', error);
        throw new Error(`Search failed: ${error.message}`);
    }
}

/**
 * Get cartoon details and episodes
 */
async function getCartoonDetails(url) {
    try {
        const apiUrl = `${DOWNLOAD_API}?apiKey=${API_KEY}&text=${encodeURIComponent(url)}`;
        console.log('📺 Cartoon Details Request:', apiUrl);

        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('📺 Cartoon Details Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Failed to get cartoon details');
        }

        const data = res.data.results;
        return {
            success: true,
            title: data.title || 'Cartoon',
            type: data.type || 'Series',
            total_episodes: data.total_episodes || 0,
            episodes: data.episodes || [],
            download_links: data.download_links || []
        };
    } catch (error) {
        console.error('Cartoon details error:', error);
        throw new Error(`Failed to get cartoon details: ${error.message}`);
    }
}

/**
 * Download video file
 */
async function downloadVideo(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'video/mp4, video/*, */*'
            },
            timeout: 180000,
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024)
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== MAIN COMMAND: .cartoon2 =====
// ============================================

cmd({
    pattern: 'cartoon2',
    desc: 'Search and download Sinhala cartoons',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Selection from search results =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ *Invalid selection!*
Please choose a number between 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`⏳ *Fetching cartoon details...*
📌 ${selected.title}`);
            
            try {
                // ===== Get cartoon details =====
                const details = await getCartoonDetails(selected.url);
                
                // ===== Store episodes in state =====
                setPending(from, {
                    type: 'episodes',
                    title: details.title,
                    episodes: details.episodes,
                    download_links: details.download_links,
                    total_episodes: details.total_episodes
                });

                // ===== Create episode list =====
                let list = `🎬 *${details.title}*

📺 Type: ${details.type}
📦 Episodes: ${details.total_episodes}

`;
                if (details.download_links && details.download_links.length > 0) {
                    list += `⬇️ *Download Options:*\n`;
                    details.download_links.forEach((link, i) => {
                        list += `${i + 1}. ${link.type}\n   ${link.info}\n`;
                    });
                    list += `\n`;
                }

                list += `📺 *Episodes:*\n`;
                details.episodes.slice(0, 20).forEach((ep, i) => {
                    list += `${i + 1}. Episode ${ep.episode || i + 1}: ${ep.title || 'Episode'}\n`;
                });

                if (details.episodes.length > 20) {
                    list += `\n... and ${details.episodes.length - 20} more episodes`;
                }

                list += `
Send ${prefix}cartoon2 <number> to download episode
Send ${prefix}cartoon2 dl <number> for direct download link
⏳ 5 min timeout

⚡ Powered by ZETA-MD`;

                // ===== Delete loading message =====
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await reply(list);

            } catch (error) {
                console.error('❌ Cartoon details error:', error);
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *Error fetching details:*
${error.message}`);
            }
            return;
        }

        // ===== Episode selection =====
        if (state?.type === 'episodes') {
            // Download episode by number
            if (args.length === 1 && /^\d+$/.test(args[0])) {
                const idx = parseInt(args[0], 10) - 1;
                
                if (idx < 0 || idx >= state.episodes.length) {
                    return reply(`❌ *Invalid episode number!*
Please choose 1-${state.episodes.length}`);
                }

                const episode = state.episodes[idx];
                const loading = await reply(`⏳ *Preparing episode...*
📌 ${state.title} - Episode ${episode.episode || idx + 1}`);

                try {
                    // ===== Get stream URL =====
                    const streamUrl = episode.stream_url;
                    if (!streamUrl) {
                        return reply(`❌ *Stream URL not available!*`);
                    }

                    // ===== Download video =====
                    await conn.sendMessage(from, {
                        text: `📥 *Downloading episode...*\n📌 ${state.title} - Episode ${episode.episode || idx + 1}`,
                        edit: loading.key
                    }).catch(() => {});

                    const fileBuffer = await downloadVideo(streamUrl);
                    const fileSize = fileBuffer.length;

                    // ===== Check file size =====
                    if (fileSize > MAX_WHATSAPP_SIZE) {
                        return reply(`📥 *Download Link*

${streamUrl}

📌 ${state.title}
📺 Episode ${episode.episode || idx + 1}
📦 Size: ${formatFileSize(fileSize)}

⚠️ File is larger than 100MB (WhatsApp limit)
💡 Open in browser to download
⚡ Powered by ZETA-MD`);
                    }

                    // ===== Send video =====
                    await conn.sendMessage(from, {
                        video: fileBuffer,
                        caption: `✅ *Episode Downloaded!*

📌 ${state.title}
📺 Episode ${episode.episode || idx + 1}: ${episode.title || 'Episode'}
📦 Size: ${formatFileSize(fileSize)}

⚡ Powered by ZETA-MD`,
                        mimetype: 'video/mp4'
                    }, { quoted: mek });

                    // ===== Clean up =====
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    if (state.timeout) clearTimeout(state.timeout);
                    pending.delete(from);

                } catch (error) {
                    console.error('❌ Download error:', error);
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    return reply(`❌ *Download Failed*

${error.message}

💡 Try using: ${config.PREFIX}cartoon2 dl ${idx + 1} for direct link
⚡ Powered by ZETA-MD`);
                }
                return;
            }

            // ===== Direct download link =====
            if (args.length === 2 && args[0].toLowerCase() === 'dl' && /^\d+$/.test(args[1])) {
                const idx = parseInt(args[1], 10) - 1;
                
                if (idx < 0 || idx >= state.episodes.length) {
                    return reply(`❌ *Invalid episode number!*
Please choose 1-${state.episodes.length}`);
                }

                const episode = state.episodes[idx];
                const streamUrl = episode.stream_url;
                
                if (!streamUrl) {
                    return reply(`❌ *Stream URL not available!*`);
                }

                return reply(`📥 *Direct Download Link*

📌 ${state.title}
📺 Episode ${episode.episode || idx + 1}: ${episode.title || 'Episode'}

🔗 ${streamUrl}

💡 Open in browser to download
⚡ Powered by ZETA-MD`);
            }
        }

        // ===== No query =====
        if (!query) {
            return reply(`🎬 *SINHALA CARTOONS DOWNLOADER*

Usage:
${prefix}cartoon2 <search term>
${prefix}cartoon2 <number> (to select cartoon)
${prefix}cartoon2 <episode number> (to download episode)
${prefix}cartoon2 dl <episode number> (for direct link)

Examples:
${prefix}cartoon2 ben 10
${prefix}cartoon2 1
${prefix}cartoon2 3
${prefix}cartoon2 dl 3

Features:
🔍 Search Sinhala cartoons
📥 Download MP4 episodes
📺 View episode list
⚡ Fast downloads

Powered by ZETA-MD`);
        }

        // ===== Search cartoons =====
        const loading = await reply(`🔍 *Searching for cartoons:* ${query}`);

        try {
            const searchResult = await searchCartoons(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ *No cartoons found for:* ${query}

Try different keywords.
⚡ Powered by ZETA-MD`);
            }

            // ===== Store search results =====
            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            // ===== Create result list =====
            let list = `🎬 *CARTOON SEARCH RESULTS*

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const shortTitle = title.length > 40 ? title.slice(0, 40) + '...' : title;
                const rating = item.rating || 'N/A';
                const quality = item.quality || 'SD';
                list += `${i + 1}. ${shortTitle}\n   ⭐ ${rating} | 🎥 ${quality}\n`;
            });

            list += `
Send ${prefix}cartoon2 <number> to view episodes
⏳ 5 min timeout

⚡ Powered by ZETA-MD`;

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // ===== Send results with thumbnail =====
            if (searchResult.results[0]?.thumbnail) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: searchResult.results[0].thumbnail },
                        caption: list
                    }, { quoted: mek });
                    return;
                } catch (_) {}
            }

            await reply(list);

        } catch (error) {
            console.error('❌ Search error:', error);
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *Search Failed*

${error.message}

Please try again with different keywords.
⚡ Powered by ZETA-MD`);
        }

    } catch (error) {
        console.error('❌ CARTOON2 ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function formatFileSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}
