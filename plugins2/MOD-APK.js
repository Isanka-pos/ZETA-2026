// plugins/mod.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/modapk';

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

async function searchModApk(query) {
    try {
        const url = `${API_BASE}/search?apiKey=${API_KEY}&url=${encodeURIComponent(query)}`;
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
            results: res.data.result || res.data.results || []
        };
    } catch (error) {
        console.error('Search error:', error);
        throw new Error(`Search failed: ${error.message}`);
    }
}

async function getModApkDetails(url) {
    try {
        const encodedUrl = encodeURIComponent(url);
        const apiUrl = `${API_BASE}/dl?apiKey=${API_KEY}&url=${encodedUrl}`;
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
            throw new Error(res.data?.message || 'Failed to get APK details');
        }

        return {
            info: res.data.info || {},
            download_url: res.data.download_url || ''
        };
    } catch (error) {
        console.error('APK details error:', error);
        throw new Error(`Failed to get APK details: ${error.message}`);
    }
}

async function downloadApkFile(downloadUrl) {
    try {
        const res = await axios({
            method: 'get',
            url: downloadUrl,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': '*/*'
            },
            timeout: 120000 // 2 minutes for large files
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function formatSize(size) {
    if (!size) return 'Unknown';
    const match = size.match(/([\d.]+)\s*([KMGT]?B)/i);
    if (match) {
        return `${match[1]} ${match[2]}`;
    }
    return size;
}

function cleanTitle(title) {
    if (!title) return 'APK';
    return title
        .replace(/download\s+/i, '')
        .replace(/\s+free\s+on\s+android/i, '')
        .replace(/\s+mod\s+apk/i, '')
        .trim();
}

// ============================================
// ===== MAIN COMMAND: .mod =====
// ============================================

cmd({
    pattern: 'mod',
    desc: 'Search & download Mod APK files',
    category: 'download',
    react: '📱',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== APK selection from search =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`⏳ Fetching APK: ${selected.title}`);
            
            try {
                const details = await getModApkDetails(selected.url);
                
                if (!details.download_url) {
                    return reply(`❌ Download link not available\n\nTry another APK.`);
                }

                const title = selected.title || 'APK';
                const developer = selected.developer || 'Unknown';
                const rating = selected.rating || 'N/A';
                const size = details.info?.size || 'Unknown';
                const android = details.info?.android || 'Unknown';
                
                // Try to download and send APK
                try {
                    const fileBuffer = await downloadApkFile(details.download_url);
                    const fileName = `${title.replace(/[^a-zA-Z0-9]/g, '_')}.apk`;
                    
                    await conn.sendMessage(from, {
                        document: fileBuffer,
                        mimetype: 'application/vnd.android.package-archive',
                        fileName: fileName,
                        caption: `✅ APK Downloaded!

📌 Title: ${title}
👤 Developer: ${developer}
⭐ Rating: ${rating}
📦 Size: ${formatSize(size)}
📱 Android: ${android}

📥 File: ${fileName}
💡 Install the APK file on your Android device.`
                    }, { quoted: mek });

                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    
                    if (state.timeout) clearTimeout(state.timeout);
                    pending.delete(from);
                    
                } catch (downloadError) {
                    // If download fails, send the link
                    await reply(`📥 Download Link:

${details.download_url}

📌 Title: ${title}
📦 Size: ${formatSize(size)}
📱 Android: ${android}

Open in browser to download the APK.`);
                }

            } catch (error) {
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`📱 MOD APK DOWNLOADER

Usage:
${prefix}mod <game/app name>
${prefix}mod <number>

Examples:
${prefix}mod hill climb racing
${prefix}mod 1
${prefix}mod 3

Features:
🔍 Search Mod APKs
📥 Download APK files
🎮 Games & Apps
⚡ Fast downloads

Powered by ZETA MD`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 Searching: ${query}`);

        try {
            const searchResult = await searchModApk(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ No APKs found for: ${query}\n\nTry different keywords.`);
            }

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            let list = `📱 MOD APK SEARCH

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const developer = item.developer || '';
                const shortTitle = title.length > 40 ? title.slice(0, 40) + '...' : title;
                list += `${i + 1}. ${shortTitle}`;
                if (developer) list += ` (${developer})`;
                list += `\n`;
            });

            list += `
Send ${prefix}mod <number> to download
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
        console.error('❌ MOD ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
