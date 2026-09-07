// plugins/gimg.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'supun-9ecbf7stws7v39309xb6sgfc';
const API_URL = 'https://supunofc.site/api/google-image-search/search';

// ============================================
// ===== API FUNCTION =====
// ============================================

async function searchImages(query) {
    try {
        const url = `${API_URL}?q=${encodeURIComponent(query)}&apikey=${API_KEY}`;
        console.log('Image Search URL:', url);
        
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
            query: res.data.query || query,
            total: res.data.total || 0,
            results: res.data.result || []
        };
    } catch (error) {
        console.error('Image search error:', error);
        throw new Error(`Search failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTION =====
// ============================================

async function downloadAndSendImage(conn, from, imageUrl, index, total, query, mek) {
    try {
        await conn.sendMessage(from, {
            image: { url: imageUrl },
            caption: `🖼️ Image ${index}/${total}

🔎 ${query}
📦 Downloaded successfully!

⚡ Powered by ZETA MD`
        }, { quoted: mek });
        return true;
    } catch (error) {
        console.error(`Image ${index} download error:`, error.message);
        return false;
    }
}

// ============================================
// ===== MAIN COMMAND: .gimg =====
// ============================================

cmd({
    pattern: 'gimg',
    desc: 'Search images using Google (Auto 6 images)',
    category: 'download',
    react: '🖼️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`🖼️ GOOGLE IMAGE SEARCH

Usage:
${prefix}gimg <keyword>

Examples:
${prefix}gimg Cat
${prefix}gimg Dog
${prefix}gimg Nature
${prefix}gimg Car

Features:
🔍 Google image search
📸 Auto downloads first 6 images
📱 Fast & easy to use

Powered by ZETA MD`);
        }

        // ============================================
        // ===== SEARCH IMAGES =====
        // ============================================
        const loading = await reply(`🔍 Searching images for: ${query}\n⏳ Please wait...`);

        try {
            const result = await searchImages(query);
            
            if (!result.results || result.results.length === 0) {
                return reply(`❌ No images found for: ${query}\n\nTry different keywords.`);
            }

            // ============================================
            // ===== AUTO DOWNLOAD FIRST 6 IMAGES =====
            // ============================================
            const autoCount = Math.min(6, result.results.length);
            await conn.sendMessage(from, {
                text: `📥 Downloading first ${autoCount} images...`,
                edit: loading.key
            }).catch(() => {});

            let successCount = 0;
            for (let i = 0; i < autoCount; i++) {
                const success = await downloadAndSendImage(
                    conn, from, result.results[i], i + 1, result.total, result.query, mek
                );
                if (success) successCount++;
                // Small delay between downloads to avoid rate limiting
                await new Promise(resolve => setTimeout(resolve, 300));
            }

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // ============================================
            // ===== SEND COMPLETION MESSAGE =====
            // ============================================
            if (successCount > 0) {
                await reply(`✅ ${successCount} images sent for: ${result.query}`);
            }

        } catch (error) {
            console.error('❌ GIMG ERROR:', error);
            await reply(`❌ Search failed: ${error.message}`);
        }

    } catch (error) {
        console.error('❌ GIMG ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
