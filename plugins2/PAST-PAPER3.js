// plugins/pp2.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://wikipapers-apexz.vercel.app/api/pastpapers';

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

function getPending(from) {
    return pending.get(from);
}

// ============================================
// ===== API FUNCTIONS - FIXED =====
// ============================================

async function searchPapers(query) {
    try {
        const url = `${API_BASE}?action=search&q=${encodeURIComponent(query)}`;
        console.log('📚 Search URL:', url);
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('📚 Search Response Status:', res.status);
        console.log('📚 Search Response Data:', JSON.stringify(res.data, null, 2));

        // Check if response is valid
        if (!res.data) {
            throw new Error('Empty response from API');
        }

        // Handle different response structures
        let results = [];
        let count = 0;

        if (res.data.results && Array.isArray(res.data.results)) {
            results = res.data.results;
            count = res.data.count || results.length;
        } else if (res.data.data && Array.isArray(res.data.data)) {
            results = res.data.data;
            count = res.data.count || results.length;
        } else if (Array.isArray(res.data)) {
            results = res.data;
            count = results.length;
        } else {
            // Try to extract from any property
            for (const key in res.data) {
                if (Array.isArray(res.data[key])) {
                    results = res.data[key];
                    count = results.length;
                    break;
                }
            }
        }

        if (results.length === 0) {
            return {
                success: true,
                count: 0,
                results: []
            };
        }

        // Format results
        const formattedResults = results.map(item => ({
            title: item.title || item.name || 'Unknown Paper',
            url: item.url || item.link || '',
            thumbnail: item.thumbnail || item.image || item.thumb || '',
            description: item.description || item.excerpt || ''
        })).filter(item => item.url);

        return {
            success: true,
            count: count,
            results: formattedResults
        };
    } catch (error) {
        console.error('📚 Search error:', error);
        throw new Error(`Search failed: ${error.message}`);
    }
}

async function getPaperInfo(url) {
    try {
        const apiUrl = `${API_BASE}?action=info&url=${encodeURIComponent(url)}`;
        console.log('📚 Info URL:', apiUrl);
        
        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('📚 Info Response:', JSON.stringify(res.data, null, 2));

        if (!res.data) {
            return {};
        }

        // Handle different response structures
        let data = {};
        if (res.data.data) {
            data = res.data.data;
        } else if (res.data.result) {
            data = res.data.result;
        } else {
            data = res.data;
        }

        return {
            title: data.title || '',
            year: data.year || '',
            grade: data.grade || '',
            subject: data.subject || '',
            medium: data.medium || '',
            description: data.description || ''
        };
    } catch (error) {
        console.error('📚 Paper info error:', error);
        return {};
    }
}

async function getDownloadLink(url) {
    try {
        const apiUrl = `${API_BASE}?action=download&url=${encodeURIComponent(url)}`;
        console.log('📚 Download URL:', apiUrl);
        
        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('📚 Download Response:', JSON.stringify(res.data, null, 2));

        if (!res.data) {
            return '';
        }

        // Handle different response structures
        let downloadUrl = '';
        if (res.data.download_url) {
            downloadUrl = res.data.download_url;
        } else if (res.data.url) {
            downloadUrl = res.data.url;
        } else if (res.data.link) {
            downloadUrl = res.data.link;
        } else if (res.data.download) {
            downloadUrl = res.data.download;
        } else {
            // Try to find any URL in the response
            for (const key in res.data) {
                if (typeof res.data[key] === 'string' && res.data[key].startsWith('http')) {
                    downloadUrl = res.data[key];
                    break;
                }
            }
        }

        return downloadUrl;
    } catch (error) {
        console.error('📚 Download link error:', error);
        return '';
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
            maxContentLength: 100 * 1024 * 1024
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
// ===== DOWNLOAD FUNCTION =====
// ============================================

async function downloadPaper(from, idx, state, conn, mek, reply) {
    if (idx < 0 || idx >= state.results.length) {
        return reply(`❌ Invalid selection. Choose 1-${state.results.length}`);
    }

    const selected = state.results[idx];
    const loading = await reply(`⏳ Preparing: ${selected.title}`);
    
    try {
        // Get paper info
        const info = await getPaperInfo(selected.url);
        
        // Get download link
        const downloadUrl = await getDownloadLink(selected.url);
        
        if (!downloadUrl) {
            return reply(`❌ Download link not available.\n\nTry another paper.`);
        }

        const title = info.title || selected.title || 'Paper';
        const year = info.year || '';
        const grade = info.grade || '';
        const subject = info.subject || '';
        const medium = info.medium || '';
        
        try {
            await conn.sendMessage(from, {
                text: `📥 Downloading PDF...\n📌 ${cleanTitle(title)}`,
                edit: loading.key
            }).catch(() => {});

            const fileBuffer = await downloadFile(downloadUrl);
            const fileSize = fileBuffer.length;
            const fileName = getFileName(title);
            
            if (fileSize > 0) {
                await conn.sendMessage(from, {
                    document: fileBuffer,
                    mimetype: 'application/pdf',
                    fileName: fileName,
                    caption: `✅ Paper Downloaded!

📌 ${cleanTitle(title)}
${grade ? `📚 Grade: ${grade}` : ''}
${subject ? `📖 Subject: ${subject}` : ''}
${medium ? `🌐 Medium: ${medium}` : ''}
${year ? `📅 Year: ${year}` : ''}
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
${grade ? `📚 Grade: ${grade}` : ''}
${subject ? `📖 Subject: ${subject}` : ''}

💡 Open in browser to download`);
            }

        } catch (downloadError) {
            console.error('📚 Download error:', downloadError);
            await reply(`📥 Download Link:

${downloadUrl}

📌 ${cleanTitle(title)}

💡 Direct download failed. Open in browser to download.`);
        }

        if (state.timeout) clearTimeout(state.timeout);
        pending.delete(from);

    } catch (error) {
        console.error('📚 Paper error:', error);
        await reply(`❌ Error: ${error.message}`);
    }
}

// ============================================
// ===== MAIN COMMAND: .pp2 =====
// ============================================

cmd({
    pattern: 'pp2',
    desc: 'Search Sri Lanka past papers',
    category: 'download',
    react: '📚',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        console.log('📚 PP2 DEBUG:');
        console.log('Query:', query);

        // ============================================
        // ===== CHECK IF THIS IS A SELECTION =====
        // ============================================
        if (query && /^\d+$/.test(query)) {
            const idx = parseInt(query, 10) - 1;
            const state = getPending(from);
            
            console.log('📚 Number detected:', query);
            console.log('📚 State exists:', !!state);
            
            if (state && state.type === 'search') {
                console.log('📚 State results:', state.results.length);
                await downloadPaper(from, idx, state, conn, mek, reply);
                return;
            } else {
                return reply(`❌ No active search found.\n\nPlease search first:\n${prefix}pp2 <subject>`);
            }
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`📚 SRI LANKA PAST PAPERS

Usage:
${prefix}pp2 <subject/grade>

Examples:
${prefix}pp2 maths
${prefix}pp2 grade 11
${prefix}pp2 english medium
${prefix}pp2 combined maths

How to Download:
1️⃣ Send: ${prefix}pp2 <subject>
2️⃣ Results will appear with numbers
3️⃣ Type the number to download

Features:
🔍 Search past papers
📥 Download PDF files
📚 Grade 07 - 13
🎓 Term notes & model papers
🌐 Sinhala & English medium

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
                query: query,
                chatId: from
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

📌 Type the number to download
⏳ 5 min timeout

Example: ${prefix}pp2 4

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
            console.error('📚 PP2 Search Error:', error);
            await reply(`❌ Search failed: ${error.message}`);
        }

    } catch (error) {
        console.error('📚 PP2 ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
