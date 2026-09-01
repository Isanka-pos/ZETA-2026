// plugins/drama.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/kdrama';
const MAX_WHATSAPP_SIZE = 2 * 1024 * 1024 * 1024; // 2GB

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

async function searchDrama(query) {
    try {
        const url = `${API_BASE}/search?apiKey=${API_KEY}&text=${encodeURIComponent(query)}`;
        console.log('Search URL:', url);
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('Search Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Search failed');
        }

        return {
            success: true,
            count: res.data.count || 0,
            results: res.data.results || []
        };
    } catch (error) {
        console.error('Search error:', error);
        throw new Error(`Search failed: ${error.message}`);
    }
}

async function getDramaDetails(url) {
    try {
        const encodedUrl = encodeURIComponent(url);
        const apiUrl = `${API_BASE}/dl?apiKey=${API_KEY}&text=${encodedUrl}`;
        console.log('Download URL:', apiUrl);
        
        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('Download Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Failed to get drama details');
        }

        return res.data.results || {};
    } catch (error) {
        console.error('Drama details error:', error);
        throw new Error(`Failed to get drama details: ${error.message}`);
    }
}

// ============================================
// ===== FILE SIZE CHECK =====
// ============================================

async function getFileSize(url) {
    try {
        const res = await axios.head(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 10000
        });
        const size = parseInt(res.headers['content-length'] || '0');
        return size;
    } catch (error) {
        console.log('File size check failed:', error.message);
        return 0;
    }
}

async function downloadFile(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': '*/*'
            },
            timeout: 600000, // 10 minutes
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024) // 2GB + 10MB buffer
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function formatFileSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function cleanTitle(title) {
    if (!title) return 'Drama';
    return title
        .replace(/DOWNLOAD\s+/i, '')
        .replace(/\s*\([^)]*\)\s*/g, '')
        .replace(/\s*[|]\s*/g, ' - ')
        .trim();
}

function extractFileName(url) {
    try {
        const urlObj = new URL(url);
        const path = urlObj.pathname;
        const fileName = path.split('/').pop() || 'video.mp4';
        return fileName;
    } catch {
        return 'video.mp4';
    }
}

// ============================================
// ===== MAIN COMMAND: .drama =====
// ============================================

cmd({
    pattern: 'drama',
    desc: 'Search & download Asian dramas',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Episode selection =====
        if (state?.type === 'episodes' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.episodes.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.episodes.length}`);
            }

            const episode = state.episodes[idx];
            const downloadLink = episode.download_link || episode.url;
            
            if (!downloadLink) {
                return reply(`❌ Download link not available for this episode.`);
            }

            const loading = await reply(`⏳ Checking file size...`);
            
            try {
                // Check file size
                const fileSize = await getFileSize(downloadLink);
                const sizeText = formatFileSize(fileSize);
                
                // Check if file is smaller than WhatsApp limit
                if (fileSize > 0 && fileSize <= MAX_WHATSAPP_SIZE) {
                    // Download and send directly
                    await conn.sendMessage(from, {
                        text: `📥 Downloading episode...\n📦 Size: ${sizeText}`,
                        edit: loading.key
                    }).catch(() => {});

                    const fileBuffer = await downloadFile(downloadLink);
                    const fileName = extractFileName(downloadLink) || `${state.title}_Episode_${episode.episode || idx + 1}.mp4`;
                    
                    await conn.sendMessage(from, {
                        video: fileBuffer,
                        caption: `✅ Episode Downloaded!

📺 ${cleanTitle(state.title)}
📌 ${episode.title || `Episode ${episode.episode || idx + 1}`}
📦 Size: ${formatFileSize(fileBuffer.length)}

💡 File sent directly to WhatsApp!
⚡ Powered by ZETA MD`,
                        mimetype: 'video/mp4',
                        fileName: fileName
                    }, { quoted: mek });

                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    
                } else {
                    // File too large - send link
                    const sizeWarning = fileSize > 0 ? `📦 Size: ${sizeText}` : '📦 Size: Unknown';
                    
                    await reply(`📥 Download Link:

${downloadLink}

📺 ${cleanTitle(state.title)}
📌 ${episode.title || `Episode ${episode.episode || idx + 1}`}
${sizeWarning}

⚠️ File is larger than 2GB (WhatsApp limit)
💡 Open in browser to download
⚡ Powered by ZETA MD`);
                }

                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);
                
            } catch (error) {
                // If download fails, send link as fallback
                await reply(`📥 Download Link:

${downloadLink}

📺 ${cleanTitle(state.title)}
📌 ${episode.title || `Episode ${episode.episode || idx + 1}`}

💡 Open in browser to download
⚡ Powered by ZETA MD`);
            }
            return;
        }

        // ===== Drama selection from search =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`⏳ Fetching drama: ${selected.title}`);
            
            try {
                const details = await getDramaDetails(selected.url);
                
                if (!details || !details.episodes_list) {
                    return reply(`❌ No episodes found for this drama.\n\nTry another drama.`);
                }

                const title = details.title || selected.title || 'Drama';
                const episodes = details.episodes_list || [];
                const totalEpisodes = details.total_episodes || episodes.length;

                // Store episodes for selection
                setPending(from, {
                    type: 'episodes',
                    title: title,
                    episodes: episodes,
                    dramaUrl: selected.url,
                    thumbnail: selected.thumbnail
                });

                let list = `📺 DRAMA DETAILS

📌 Title: ${cleanTitle(title)}
📦 Total Episodes: ${totalEpisodes}

📋 Episodes:
`;

                episodes.slice(0, 20).forEach((ep, i) => {
                    const epTitle = ep.title || `Episode ${ep.episode || i + 1}`;
                    list += `${i + 1}. ${epTitle}\n`;
                });

                if (episodes.length > 20) {
                    list += `\n+ ${episodes.length - 20} more episodes`;
                }

                list += `
Send ${prefix}drama <number> to download episode
💡 Files <2GB sent directly, larger files get link
⏳ 5 min timeout

Powered by ZETA MD`;

                if (selected.thumbnail) {
                    try {
                        await conn.sendMessage(from, {
                            image: { url: selected.thumbnail },
                            caption: list
                        }, { quoted: mek });
                        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                        return;
                    } catch (_) {}
                }

                await reply(list);

            } catch (error) {
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`🎬 ASIAN DRAMA DOWNLOADER

Usage:
${prefix}drama <drama name>
${prefix}drama <number>
${prefix}drama <episode number>

Examples:
${prefix}drama new
${prefix}drama 1
${prefix}drama 3

Features:
🔍 Search Asian dramas
📺 View episodes
📥 Smart download (<2GB sent directly)
🔗 Large files get download link
🎬 Chinese, Thai, Korean dramas

Powered by ZETA MD`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 Searching: ${query}`);

        try {
            const searchResult = await searchDrama(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ No dramas found for: ${query}\n\nTry different keywords.`);
            }

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            let list = `🎬 DRAMA SEARCH

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const shortTitle = title.length > 50 ? title.slice(0, 50) + '...' : title;
                list += `${i + 1}. ${shortTitle}\n`;
            });

            list += `
Send ${prefix}drama <number> to view episodes
⏳ 5 min timeout

Powered by ZETA MD`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            
            // Try to send with thumbnail if available
            if (searchResult.results[0].thumbnail) {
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
            await reply(`❌ Search failed: ${error.message}`);
        }

    } catch (error) {
        console.error('❌ DRAMA ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
