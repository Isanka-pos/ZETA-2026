// plugins/zsub.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/sub';

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pending = new Map();
const PENDING_TTL_MS = 3 * 60 * 1000;

function setPending(from, state) {
    const old = pending.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    state.timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, state);
}

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function searchSubtitles(query) {
    try {
        const url = `${API_BASE}/search?apiKey=${API_KEY}&url=${encodeURIComponent(query)}`;
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Search failed');
        }

        return {
            success: true,
            count: res.data.count || 0,
            results: res.data.results || []
        };
    } catch (error) {
        throw new Error(`Search failed: ${error.message}`);
    }
}

async function getSubtitleDetails(url) {
    try {
        const encodedUrl = encodeURIComponent(url);
        const apiUrl = `${API_BASE}/dl?apiKey=${API_KEY}&url=${encodedUrl}`;
        
        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Failed to get subtitle details');
        }

        return res.data.data;
    } catch (error) {
        throw new Error(`Failed to get subtitle details: ${error.message}`);
    }
}

async function downloadSubtitleFile(downloadUrl) {
    try {
        const res = await axios({
            method: 'get',
            url: downloadUrl,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json, text/plain, */*'
            },
            timeout: 60000
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function cleanTitle(title) {
    if (!title) return 'Subtitle';
    return title
        .replace(/\s*\([^)]*\)\s*/g, '')
        .replace(/\s*-\s*/g, ' - ')
        .replace(/\s+/g, ' ')
        .trim();
}

function getFileExtension(contentType) {
    if (contentType.includes('text/plain')) return '.srt';
    if (contentType.includes('application/json')) return '.json';
    if (contentType.includes('application/x-subrip')) return '.srt';
    return '.srt';
}

// ============================================
// ===== MAIN COMMAND: .zsub =====
// ============================================

cmd({
    pattern: 'zsub',
    desc: 'Search & download Sinhala subtitles (Fast)',
    category: 'download',
    react: '📝',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Subtitle selection from search =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`⏳ Fetching subtitle: ${selected.title}`);
            
            try {
                const details = await getSubtitleDetails(selected.url);
                
                if (!details) {
                    return reply(`❌ Subtitle details not found`);
                }

                const title = details.title || selected.title || 'Subtitle';
                const downloadUrl = details.download_url || details.drive_link || details.mega_link;
                
                if (!downloadUrl) {
                    return reply(`❌ Download link not available\n\nTry another subtitle.`);
                }

                // Fast download and send
                try {
                    const fileBuffer = await downloadSubtitleFile(downloadUrl);
                    const fileName = `${title.replace(/[^a-zA-Z0-9]/g, '_')}.srt`;
                    
                    await conn.sendMessage(from, {
                        document: fileBuffer,
                        mimetype: 'text/plain',
                        fileName: fileName,
                        caption: `✅ Subtitle Downloaded!\n\n📌 Title: ${title}\n📦 Size: ${(fileBuffer.length / 1024).toFixed(1)} KB\n\nUse this .srt file with your video player.`
                    }, { quoted: mek });

                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    
                    if (state.timeout) clearTimeout(state.timeout);
                    pending.delete(from);
                    
                } catch (downloadError) {
                    // If download fails, send the link
                    await reply(`📥 Download Link:\n\n${downloadUrl}\n\nOpen in browser to download the subtitle.`);
                }

            } catch (error) {
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`📝 SINHALA SUBTITLES

Usage:
${prefix}zsub <movie/series name>
${prefix}zsub <number>

Examples:
${prefix}zsub jumanji
${prefix}zsub 1
${prefix}zsub 3

Features:
🔍 Search Sinhala subtitles
📥 Download .srt files
🎬 Movies & Series
📺 TV Shows

Powered by ZETA MD`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 Searching: ${query}`);

        try {
            const searchResult = await searchSubtitles(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ No subtitles found for: ${query}\n\nTry different keywords.`);
            }

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            let list = `📝 SINHALA SUBTITLES

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const shortTitle = title.length > 55 ? title.slice(0, 55) + '...' : title;
                list += `${i + 1}. ${shortTitle}\n`;
            });

            list += `
Send ${prefix}zsub <number> to download
⏳ 3 min timeout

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
        console.error('❌ ZSUB ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
