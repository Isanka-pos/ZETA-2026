// plugins/paper.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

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
            timeout: 180000,
            maxContentLength: MAX_WHATSAPP_SIZE + (10 * 1024 * 1024)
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
async (conn, mek, m, { from, reply, args, sender, isReply, replyMessage }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        console.log('📚 PAPER DEBUG:');
        console.log('Query:', query);
        console.log('isReply:', isReply);
        console.log('Reply Message:', replyMessage ? 'Yes' : 'No');

        // ============================================
        // ===== HANDLE REPLY WITH NUMBER =====
        // ============================================
        // Check if this is a reply and the content is a number
        if (isReply && query && /^\d+$/.test(query)) {
            console.log('📚 Reply number detected:', query);
            
            const idx = parseInt(query, 10) - 1;
            
            // Get state from pending
            const state = pending.get(from);
            console.log('📚 State:', state ? 'Found' : 'Not found');
            
            if (!state || state.type !== 'search') {
                return reply(`❌ No active search found.\n\nPlease search first:\n${prefix}paper <subject>`);
            }

            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
            }

            const selected = state.results[idx];
            console.log('📚 Selected:', selected.title);
            
            const loading = await reply(`⏳ Preparing: ${selected.title}`);
            
            try {
                const details = await getPaperDetails(selected.url);
                
                if (!details.download_url) {
                    return reply(`❌ Download link not available.\n\nTry another paper.`);
                }

                const title = details.title || selected.title || 'Paper';
                const downloadUrl = details.download_url;
                
                try {
                    await conn.sendMessage(from, {
                        text: `📥 Downloading PDF...\n📌 ${cleanTitle(title)}`,
                        edit: loading.key
                    }).catch(() => {});

                    const fileBuffer = await downloadFile(downloadUrl);
                    const fileSize = fileBuffer.length;
                    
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
                        
                    } else {
                        await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}
📦 Size: ${formatFileSize(fileSize)}
📄 Format: PDF

⚠️ File is larger than 100MB
💡 Open in browser to download`);
                    }

                } catch (downloadError) {
                    console.error('Download error:', downloadError);
                    await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}

💡 Direct download failed. Open in browser to download.`);
                }

                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                console.error('Paper error:', error);
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ============================================
        // ===== ALSO CHECK NORMAL MESSAGE WITH NUMBER =====
        // ============================================
        // If user types just a number (not as reply), check if it's a selection
        if (query && /^\d+$/.test(query) && !isReply) {
            console.log('📚 Number typed directly:', query);
            
            const idx = parseInt(query, 10) - 1;
            const state = pending.get(from);
            
            if (state && state.type === 'search') {
                if (idx >= 0 && idx < state.results.length) {
                    const selected = state.results[idx];
                    const loading = await reply(`⏳ Preparing: ${selected.title}`);
                    
                    try {
                        const details = await getPaperDetails(selected.url);
                        
                        if (!details.download_url) {
                            return reply(`❌ Download link not available.\n\nTry another paper.`);
                        }

                        const title = details.title || selected.title || 'Paper';
                        const downloadUrl = details.download_url;
                        
                        try {
                            await conn.sendMessage(from, {
                                text: `📥 Downloading PDF...\n📌 ${cleanTitle(title)}`,
                                edit: loading.key
                            }).catch(() => {});

                            const fileBuffer = await downloadFile(downloadUrl);
                            const fileSize = fileBuffer.length;
                            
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
                                
                            } else {
                                await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}
📦 Size: ${formatFileSize(fileSize)}
📄 Format: PDF

⚠️ File is larger than 100MB
💡 Open in browser to download`);
                            }

                        } catch (downloadError) {
                            console.error('Download error:', downloadError);
                            await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}

💡 Direct download failed. Open in browser to download.`);
                        }

                        if (state.timeout) clearTimeout(state.timeout);
                        pending.delete(from);

                    } catch (error) {
                        console.error('Paper error:', error);
                        await reply(`❌ Error: ${error.message}`);
                    }
                    return;
                }
            }
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`📚 PAST PAPERS DOWNLOADER

Usage:
${prefix}paper <subject/grade>

Examples:
${prefix}paper maths
${prefix}paper grade 11
${prefix}paper english medium

How to Download:
1️⃣ Send: ${prefix}paper <subject>
2️⃣ Results will appear with numbers
3️⃣ Reply to that message with the number OR just type the number

Features:
🔍 Search past papers
📥 Download PDF files directly
📚 Grade 07 - 13
🎓 Term notes & model papers

Powered by ZETA MD`);
        }

        // ============================================
        // ===== SEARCH =====
        // ============================================
        const loading = await reply(`🔍 Searching: ${query}`);

        try {
            const searchResult = await searchPapers(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ No papers found for: ${query}\n\nTry different keywords.`);
            }

            // Store state
            const state = {
                type: 'search',
                results: searchResult.results,
                query: query
            };
            setPending(from, state);

            let list = `📚 PAST PAPERS SEARCH

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const shortTitle = title.length > 55 ? title.slice(0, 55) + '...' : title;
                list += `${i + 1}. ${shortTitle}\n`;
            });

            if (searchResult.results.length > 15) {
                list += `\n+ ${searchResult.results.length - 15} more results`;
            }

            list += `

📌 Reply to this message with the number OR just type the number
⏳ 5 min timeout

Powered by ZETA MD`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            
            // Send the message
            await conn.sendMessage(from, {
                text: list,
                contextInfo: {
                    mentionedJid: [sender],
                    forwardingScore: 999,
                    isForwarded: true
                }
            }, { quoted: mek });
            
            // Try to send with thumbnail
            if (searchResult.results[0].thumbnail) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: searchResult.results[0].thumbnail },
                        caption: list
                    }, { quoted: mek });
                } catch (_) {}
            }

        } catch (error) {
            await reply(`❌ Search failed: ${error.message}`);
        }

    } catch (error) {
        console.error('❌ PAPER ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
