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
// ===== BUTTON CREATION FUNCTIONS =====
// ============================================

function createResultButtons(results, prefix) {
    const buttons = [];
    const maxButtons = 10; // WhatsApp limit
    
    for (let i = 0; i < Math.min(results.length, maxButtons); i++) {
        const num = i + 1;
        buttons.push({
            buttonId: `${prefix}paper ${num}`,
            buttonText: { displayText: `📄 ${num}` },
            type: 1
        });
    }
    
    // Add navigation buttons if more results
    if (results.length > maxButtons) {
        buttons.push({
            buttonId: `${prefix}paper next`,
            buttonText: { displayText: '➡️ Next' },
            type: 1
        });
    }
    
    return buttons;
}

function createDownloadButtons(paperId) {
    return [
        {
            buttonId: `download ${paperId}`,
            buttonText: { displayText: '📥 Download PDF' },
            type: 1
        },
        {
            buttonId: `view ${paperId}`,
            buttonText: { displayText: '📄 Preview' },
            type: 1
        },
        {
            buttonId: `back`,
            buttonText: { displayText: '🔙 Back to Results' },
            type: 1
        }
    ];
}

function createActionButtons() {
    return [
        {
            buttonId: `help`,
            buttonText: { displayText: '❓ Help' },
            type: 1
        },
        {
            buttonId: `search`,
            buttonText: { displayText: '🔍 New Search' },
            type: 1
        }
    ];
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

        // ============================================
        // ===== HANDLE BUTTON CALLBACKS =====
        // ============================================
        if (isReply && query && /^\d+$/.test(query)) {
            const idx = parseInt(query, 10) - 1;
            
            const state = pending.get(from);
            if (!state || state.type !== 'search') {
                return reply(`❌ No active search found.\n\nPlease search first:\n${prefix}paper <subject>`);
            }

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
                
                try {
                    await conn.sendMessage(from, {
                        text: `📥 Downloading PDF...\n📌 ${cleanTitle(title)}`,
                        edit: loading.key
                    }).catch(() => {});

                    const fileBuffer = await downloadFile(downloadUrl);
                    const fileSize = fileBuffer.length;
                    
                    if (fileSize > 0 && fileSize <= MAX_WHATSAPP_SIZE) {
                        const fileName = getFileName(title);
                        
                        // Send PDF with download button
                        await conn.sendMessage(from, {
                            document: fileBuffer,
                            mimetype: 'application/pdf',
                            fileName: fileName,
                            caption: `✅ Paper Downloaded!

📌 ${cleanTitle(title)}
📦 Size: ${formatFileSize(fileSize)}
📄 Format: PDF

💡 Use with PDF reader`,
                            buttons: [
                                {
                                    buttonId: `${prefix}paper ${idx + 1}`,
                                    buttonText: { displayText: '📥 Download Again' },
                                    type: 1
                                },
                                {
                                    buttonId: `${prefix}paper back`,
                                    buttonText: { displayText: '🔙 Back' },
                                    type: 1
                                }
                            ],
                            headerType: 1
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
        // ===== NO ARGS - SHOW HELP WITH BUTTONS =====
        // ============================================
        if (!query) {
            const helpText = `📚 PAST PAPERS DOWNLOADER

🔍 Search for past papers easily!

Examples:
• ${prefix}paper maths
• ${prefix}paper grade 11
• ${prefix}paper english medium

📌 After search, use buttons to select
⏳ Results expire in 5 minutes

💡 PDF files < 100MB sent directly to WhatsApp!`;

            await conn.sendMessage(from, {
                text: helpText,
                buttons: [
                    {
                        buttonId: `help`,
                        buttonText: { displayText: '❓ How to Use' },
                        type: 1
                    },
                    {
                        buttonId: `search`,
                        buttonText: { displayText: '🔍 Start Search' },
                        type: 1
                    }
                ],
                headerType: 1
            }, { quoted: mek });
            return;
        }

        // ============================================
        // ===== HANDLE BUTTON COMMANDS =====
        // ============================================
        if (query === 'help') {
            return reply(`📚 HOW TO USE

1️⃣ Type ${prefix}paper <subject>
   Example: ${prefix}paper maths

2️⃣ Results will appear with buttons
   • Click number to download
   • Click "Next" for more results

3️⃣ PDF will download automatically
   • Files < 100MB sent directly
   • Larger files get download link

💡 Tips:
• Use grade numbers: grade 11
• Use subjects: maths, science, english
• Use medium: sinhala, english`);
        }

        if (query === 'search' || query === 'new') {
            return reply(`🔍 Enter your search:

Example: ${prefix}paper maths

You can search by:
📚 Subject (maths, science, english)
📖 Grade (07, 08, 09, 10, 11, 12, 13)
🌐 Medium (sinhala, english, tamil)
📅 Year (2026, 2025, 2024)`);
        }

        if (query === 'back' || query === 'back') {
            const state = pending.get(from);
            if (state && state.type === 'search') {
                // Re-show results
                const results = state.results;
                const buttons = createResultButtons(results, prefix);
                
                let list = `📚 PAST PAPERS SEARCH

🔎 Search: ${state.query}
📦 Results: ${results.length}

`;

                results.slice(0, 10).forEach((item, i) => {
                    const title = item.title || 'Unknown';
                    const shortTitle = title.length > 50 ? title.slice(0, 50) + '...' : title;
                    list += `${i + 1}. ${shortTitle}\n`;
                });

                if (results.length > 10) {
                    list += `\n+ ${results.length - 10} more results`;
                }

                list += `\n\n📌 Click a button below to select`;

                await conn.sendMessage(from, {
                    text: list,
                    buttons: buttons,
                    headerType: 1
                }, { quoted: mek });
                return;
            }
            return reply(`📚 No active search. Start new search:\n${prefix}paper <subject>`);
        }

        if (query === 'next') {
            // Handle next page (can be implemented if API supports pagination)
            return reply(`📚 More results coming soon!`);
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

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: query
            });

            // Create buttons for results
            const buttons = createResultButtons(searchResult.results, prefix);

            let list = `📚 PAST PAPERS SEARCH

🔎 Search: ${query}
📦 Results: ${searchResult.count}

`;

            searchResult.results.slice(0, 10).forEach((item, i) => {
                const title = item.title || 'Unknown';
                const shortTitle = title.length > 50 ? title.slice(0, 50) + '...' : title;
                list += `${i + 1}. ${shortTitle}\n`;
            });

            if (searchResult.results.length > 10) {
                list += `\n+ ${searchResult.results.length - 10} more results`;
            }

            list += `\n\n📌 Click a button below to select\n⏳ 5 min timeout`;

            // Send with buttons
            const sentMsg = await conn.sendMessage(from, {
                text: list,
                buttons: buttons,
                headerType: 1,
                contextInfo: {
                    mentionedJid: [sender],
                    forwardingScore: 999,
                    isForwarded: true
                }
            }, { quoted: mek });

            if (sentMsg && sentMsg.key) {
                state.messageId = sentMsg.key.id;
                state.chatId = from;
                setPending(from, state);
            }

            // Try to send with thumbnail
            if (searchResult.results[0].thumbnail) {
                try {
                    await conn.sendMessage(from, {
                        image: { url: searchResult.results[0].thumbnail },
                        caption: list,
                        buttons: buttons,
                        headerType: 1
                    }, { quoted: mek });
                } catch (_) {}
            }

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            await reply(`❌ Search failed: ${error.message}`);
        }

    } catch (error) {
        console.error('❌ PAPER ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
