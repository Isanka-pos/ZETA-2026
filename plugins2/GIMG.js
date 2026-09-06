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

function getPending(from) {
    return pending.get(from);
}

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
// ===== MAIN COMMAND: .gimg =====
// ============================================

cmd({
    pattern: 'gimg',
    desc: 'Search images using Google',
    category: 'download',
    react: '🖼️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isReply, replyMessage }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== CHECK IF THIS IS A REPLY WITH NUMBER =====
        // ============================================
        if (isReply && query && /^\d+$/.test(query)) {
            const idx = parseInt(query, 10) - 1;
            const state = getPending(from);
            
            if (!state || state.type !== 'search') {
                return reply(`❌ No active search. Please search first:\n${prefix}gimg <keyword>`);
            }

            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
            }

            const imageUrl = state.results[idx];
            const loading = await reply(`🖼️ Downloading image ${idx + 1}...`);

            try {
                await conn.sendMessage(from, {
                    image: { url: imageUrl },
                    caption: `🖼️ Image ${idx + 1}/${state.results.length}

🔎 ${state.query}
📦 Downloaded successfully!

⚡ Powered by ZETA MD`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                
                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                console.error('Image download error:', error);
                await reply(`❌ Failed to download image\n\nTry selecting another image.`);
            }
            return;
        }

        // ============================================
        // ===== HANDLE DIRECT NUMBER (WITHOUT .gimg) =====
        // ============================================
        // This catches messages that are just a number
        if (!query && args.length === 0 && isReply) {
            // If someone replies with just a number
            const replyText = replyMessage?.message?.conversation || 
                            replyMessage?.message?.extendedTextMessage?.text || '';
            
            if (replyText && /^\d+$/.test(replyText)) {
                const idx = parseInt(replyText, 10) - 1;
                const state = getPending(from);
                
                if (state && state.type === 'search') {
                    if (idx < 0 || idx >= state.results.length) {
                        return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
                    }

                    const imageUrl = state.results[idx];
                    const loading = await reply(`🖼️ Downloading image ${idx + 1}...`);

                    try {
                        await conn.sendMessage(from, {
                            image: { url: imageUrl },
                            caption: `🖼️ Image ${idx + 1}/${state.results.length}

🔎 ${state.query}
📦 Downloaded successfully!

⚡ Powered by ZETA MD`
                        }, { quoted: mek });

                        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                        
                        if (state.timeout) clearTimeout(state.timeout);
                        pending.delete(from);

                    } catch (error) {
                        console.error('Image download error:', error);
                        await reply(`❌ Failed to download image\n\nTry selecting another image.`);
                    }
                    return;
                }
            }
        }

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

How to use:
1️⃣ Send: ${prefix}gimg <keyword>
2️⃣ Results will appear with numbers
3️⃣ Reply to the message with the number

Features:
🔍 Google image search
📸 High quality images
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

            // Store results in pending
            const state = {
                type: 'search',
                results: result.results,
                query: result.query
            };
            setPending(from, state);

            // Show first 15 images as numbered list
            let list = `🖼️ IMAGE SEARCH RESULTS

🔎 ${result.query}
📦 ${result.total} images found

`;

            const displayCount = Math.min(15, result.results.length);
            for (let i = 0; i < displayCount; i++) {
                list += `${i + 1}. Image ${i + 1}\n`;
            }

            if (result.results.length > 15) {
                list += `\n+ ${result.results.length - 15} more images`;
            }

            list += `

📌 Reply to this message with the number
⏳ 3 min timeout

Powered by ZETA MD`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            
            // Send the list message
            const sentMsg = await conn.sendMessage(from, {
                text: list,
                contextInfo: {
                    mentionedJid: [sender],
                    forwardingScore: 999,
                    isForwarded: true
                }
            }, { quoted: mek });

            // Store message ID for reply detection
            if (sentMsg && sentMsg.key) {
                state.messageId = sentMsg.key.id;
                setPending(from, state);
            }

            // Send first image as preview
            try {
                await conn.sendMessage(from, {
                    image: { url: result.results[0] },
                    caption: `🖼️ Preview - Image 1/${result.results.length}

🔎 ${result.query}

📌 Reply to the list message with the number

Powered by ZETA MD`
                }, { quoted: mek });
            } catch (_) {
                // If preview fails, just show the list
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
