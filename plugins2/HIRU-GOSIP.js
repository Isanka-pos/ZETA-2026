// plugins/hiru.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/hiru';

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

async function searchHiru(query) {
    try {
        const url = `${API_BASE}/search?apiKey=${API_KEY}&query=${encodeURIComponent(query)}`;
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

async function getHiruDetails(url) {
    try {
        const encodedUrl = encodeURIComponent(url);
        const apiUrl = `${API_BASE}/details?apiKey=${API_KEY}&query=${encodedUrl}`;
        console.log('Details URL:', apiUrl);
        
        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('Details Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Failed to get article details');
        }

        return res.data.results || {};
    } catch (error) {
        console.error('Details error:', error);
        throw new Error(`Failed to get article details: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function cleanTitle(title) {
    if (!title) return 'Article';
    return title.replace(/^["']|["']$/g, '').trim();
}

function formatDescription(description) {
    if (!description) return 'No description available';
    // Remove excessive newlines
    return description.replace(/\n{3,}/g, '\n\n').trim();
}

function truncateText(text, maxLength = 4000) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + '\n\n... [Continued]';
}

// ============================================
// ===== MAIN COMMAND: .hiru =====
// ============================================

cmd({
    pattern: 'hiru',
    desc: 'Search Hiru FM news & gossip',
    category: 'download',
    react: '📰',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Article selection from search =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`⏳ Fetching article: ${cleanTitle(selected.title)}`);
            
            try {
                const details = await getHiruDetails(selected.url);
                
                if (!details) {
                    return reply(`❌ Article details not found.\n\nTry another article.`);
                }

                const title = details.title || selected.title || 'Article';
                const description = details.description || 'No description available';
                const image = details.image || selected.thumbnail || '';
                const sourceUrl = details.source_url || selected.url || '';

                // Format response
                let response = `📰 HIRU FM ARTICLE

📌 ${cleanTitle(title)}

${image ? '🖼️ Image available' : ''}

📝 Content:
${formatDescription(description)}

${sourceUrl ? `🔗 Source: ${sourceUrl}` : ''}

Powered by ZETA MD`;

                // Check if response is too long
                if (response.length > 4096) {
                    const parts = response.match(/[\s\S]{1,4000}/g) || [];
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    for (const part of parts) {
                        await reply(part);
                    }
                    return;
                }

                // Try to send with image if available
                if (image) {
                    try {
                        await conn.sendMessage(from, {
                            image: { url: image },
                            caption: response
                        }, { quoted: mek });
                        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                        return;
                    } catch (_) {}
                }

                await reply(response);

            } catch (error) {
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`📰 HIRU FM NEWS & GOSSIP

Usage:
${prefix}hiru <keyword>
${prefix}hiru <number>

Examples:
${prefix}hiru new
${prefix}hiru 1
${prefix}hiru chula

Features:
🔍 Search Hiru FM articles
📰 Read news & gossip
🖼️ View images
📅 Latest updates
💬 Sinhala content

Powered by ZETA MD`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 Searching: ${query}`);

        try {
            const searchResult = await searchHiru(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ No articles found for: ${query}\n\nTry different keywords.`);
            }

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            let list = `📰 HIRU FM SEARCH

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const date = item.date || '';
                const shortTitle = title.length > 45 ? title.slice(0, 45) + '...' : title;
                list += `${i + 1}. ${shortTitle}`;
                if (date) list += ` 📅 ${date}`;
                list += `\n`;
            });

            list += `
Send ${prefix}hiru <number> to read full article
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
        console.error('❌ HIRU ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
