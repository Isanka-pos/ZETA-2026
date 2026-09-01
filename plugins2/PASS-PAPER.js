// plugins/paper.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_BASE = 'https://api.zanta-mini.store/api/paper';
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

async function searchPapers(query) {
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

async function getPaperDetails(url) {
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
            throw new Error(res.data?.message || 'Failed to get paper details');
        }

        return {
            title: res.data.title || 'Paper',
            download_url: res.data.download_url || '',
            info: res.data.info || ''
        };
    } catch (error) {
        console.error('Paper details error:', error);
        throw new Error(`Failed to get paper details: ${error.message}`);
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
                'Accept': 'application/pdf, application/octet-stream, */*'
            },
            timeout: 180000, // 3 minutes
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024) // 110MB max
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

async function getFileSize(url) {
    try {
        // Try HEAD request first
        const res = await axios.head(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 15000
        });
        const size = parseInt(res.headers['content-length'] || '0');
        if (size > 0) return size;
        
        // If HEAD fails, try GET with range
        const rangeRes = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Range': 'bytes=0-0'
            },
            timeout: 10000,
            maxContentLength: 1000
        });
        const contentRange = rangeRes.headers['content-range'] || '';
        const match = contentRange.match(/\/(\d+)/);
        if (match) {
            return parseInt(match[1]);
        }
        return 0;
    } catch (error) {
        console.log('File size check failed:', error.message);
        return 0;
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function formatFileSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function cleanTitle(title) {
    if (!title) return 'Paper';
    return title
        .replace(/\s*[|]\s*/g, ' - ')
        .replace(/\s*[–]\s*/g, ' - ')
        .trim();
}

function getFileName(title) {
    let fileName = title
        .replace(/[^a-zA-Z0-9\u0D80-\u0DFF\s]/g, '')
        .replace(/\s+/g, '_')
        .trim();
    
    if (!fileName || fileName.length < 3) {
        fileName = 'past_paper';
    }
    
    return fileName + '.pdf';
}

// ============================================
// ===== MAIN COMMAND: .paper =====
// ============================================

cmd({
    pattern: 'paper',
    desc: 'Search & download past papers',
    category: 'download',
    react: '📚',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Paper selection from search =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`⏳ Preparing: ${selected.title}`);
            
            try {
                const details = await getPaperDetails(selected.url);
                
                if (!details.download_url) {
                    return reply(`❌ Download link not available.\n\nTry another paper.`);
                }

                const title = details.title || selected.title || 'Paper';
                const downloadUrl = details.download_url;
                
                // Try to download directly without checking size first
                // This will handle both small and large files
                try {
                    // Update loading message
                    await conn.sendMessage(from, {
                        text: `📥 Downloading PDF...\n📌 ${cleanTitle(title)}`,
                        edit: loading.key
                    }).catch(() => {});

                    // Download the file with timeout
                    const fileBuffer = await downloadFile(downloadUrl);
                    const fileSize = fileBuffer.length;
                    
                    // Check if file is within WhatsApp limit
                    if (fileSize > 0 && fileSize <= MAX_WHATSAPP_SIZE) {
                        const fileName = getFileName(title);
                        
                        await conn.sendMessage(from, {
                            document: fileBuffer,
                            mimetype: 'application/pdf',
                            fileName: fileName,
                            caption: `✅ Paper Downloaded!

📌 ${cleanTitle(title)}
📦 Size: ${formatFileSize(fileSize)}
📄 Format: PDF

💡 Use with PDF reader
⚡ Powered by ZETA MD`
                        }, { quoted: mek });

                        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                        
                    } else if (fileSize > MAX_WHATSAPP_SIZE) {
                        // File too large - send link
                        await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}
📦 Size: ${formatFileSize(fileSize)}
📄 Format: PDF

⚠️ File is larger than 100MB (WhatsApp limit)
💡 Open in browser to download
⚡ Powered by ZETA MD`);
                    } else {
                        // File size unknown or zero
                        // Try to send as document anyway
                        if (fileBuffer.length > 1024) { // At least 1KB
                            const fileName = getFileName(title);
                            await conn.sendMessage(from, {
                                document: fileBuffer,
                                mimetype: 'application/pdf',
                                fileName: fileName,
                                caption: `✅ Paper Downloaded!

📌 ${cleanTitle(title)}
📦 Size: ${formatFileSize(fileBuffer.length)}
📄 Format: PDF

💡 Use with PDF reader
⚡ Powered by ZETA MD`
                            }, { quoted: mek });
                        } else {
                            // File seems empty, send link
                            await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}

💡 Open in browser to download
⚡ Powered by ZETA MD`);
                        }
                    }

                } catch (downloadError) {
                    console.error('Download error:', downloadError);
                    
                    // If download fails, send the link as fallback
                    await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}

💡 Direct download failed. Open in browser to download.
⚡ Powered by ZETA MD`);
                }

                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                console.error('Paper error:', error);
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`📚 PAST PAPERS DOWNLOADER

Usage:
${prefix}paper <subject/grade>
${prefix}paper <number>

Examples:
${prefix}paper maths
${prefix}paper grade 11
${prefix}paper 1

Features:
🔍 Search past papers
📥 Download PDF files directly
📚 Grade 07 - 13
🎓 Term notes & model papers
📝 Sinhala & English medium

💡 PDF files < 100MB sent directly to WhatsApp

Powered by ZETA MD`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 Searching: ${query}`);

        try {
            const searchResult = await searchPapers(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ No papers found for: ${query}\n\nTry different keywords.`);
            }

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            let list = `📚 PAST PAPERS SEARCH

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const shortTitle = title.length > 55 ? title.slice(0, 55) + '...' : title;
                list += `${i + 1}. ${shortTitle}\n`;
            });

            list += `
Send ${prefix}paper <number> to download PDF
⏳ 5 min timeout

Powered by ZETA MD`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            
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
        console.error('❌ PAPER ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
