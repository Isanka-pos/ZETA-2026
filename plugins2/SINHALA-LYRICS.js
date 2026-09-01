// plugins/lyrics.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/lirycs';

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function searchLyrics(query) {
    try {
        const url = `${API_BASE}?apiKey=${API_KEY}&query=${encodeURIComponent(query)}`;
        console.log('Lyrics URL:', url);
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('Lyrics Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'Lyrics not found');
        }

        return res.data.result || {};
    } catch (error) {
        console.error('Lyrics search error:', error);
        throw new Error(`Lyrics search failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function cleanTitle(title) {
    if (!title) return 'Song';
    return title.replace(/\s*[|]\s*/g, ' - ').trim();
}

function formatLyrics(lyrics) {
    if (!lyrics) return 'No lyrics found';
    // Split by newlines and filter empty lines
    const lines = lyrics.split('\n').filter(line => line.trim());
    return lines.join('\n');
}

// ============================================
// ===== MAIN COMMAND: .lyrics =====
// ============================================

cmd({
    pattern: 'lyrics',
    desc: 'Search Sinhala song lyrics',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== No args =====
        if (!query) {
            return reply(`🎵 SINHALA LYRICS SEARCH

Usage:
${prefix}lyrics <song name>
${prefix}lyrics <artist name>

Examples:
${prefix}lyrics lelena
${prefix}lyrics nilan hettiarachchi
${prefix}lyrics sandakithu

Features:
🔍 Search Sinhala song lyrics
🎤 Artist info
📝 Full lyrics
🎶 Song title

Powered by ZETA MD`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 Searching lyrics: ${query}`);

        try {
            const result = await searchLyrics(query);
            
            if (!result || !result.lyrics) {
                return reply(`❌ No lyrics found for: ${query}\n\nTry different keywords.`);
            }

            const title = result.title || 'Unknown Song';
            const url = result.url || '';
            const thumbnail = result.thumbnail || '';
            const lyrics = result.lyrics || 'No lyrics found';

            // Format the response
            let response = `🎵 SINHALA LYRICS

📌 Song: ${cleanTitle(title)}
${url ? `🔗 ${url}` : ''}

📝 Lyrics:
${formatLyrics(lyrics)}

Powered by ZETA MD`;

            // Check if lyrics are too long for WhatsApp
            if (response.length > 4096) {
                // Split into multiple messages
                const parts = response.match(/[\s\S]{1,4000}/g) || [];
                for (const part of parts) {
                    await reply(part);
                }
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return;
            }

            // Try to send with thumbnail if available
            if (thumbnail) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: thumbnail },
                        caption: response
                    }, { quoted: mek });
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    return;
                } catch (_) {}
            }

            await reply(response);

        } catch (error) {
            await reply(`❌ Search failed: ${error.message}`);
        }

    } catch (error) {
        console.error('❌ LYRICS ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
