// plugins/fitgirl_fg_download.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== FANCY TEXT STYLES =====
// ============================================
const fancy = {
    bold: (text) => {
        const map = {
            'A': '𝐀', 'B': '𝐁', 'C': '𝐂', 'D': '𝐃', 'E': '𝐄', 'F': '𝐅', 'G': '𝐆',
            'H': '𝐇', 'I': '𝐈', 'J': '𝐉', 'K': '𝐊', 'L': '𝐋', 'M': '𝐌', 'N': '𝐍',
            'O': '𝐎', 'P': '𝐏', 'Q': '𝐐', 'R': '𝐑', 'S': '𝐒', 'T': '𝐓', 'U': '𝐔',
            'V': '𝐕', 'W': '𝐖', 'X': '𝐗', 'Y': '𝐘', 'Z': '𝐙',
            'a': '𝐚', 'b': '𝐛', 'c': '𝐜', 'd': '𝐝', 'e': '𝐞', 'f': '𝐟', 'g': '𝐠',
            'h': '𝐡', 'i': '𝐢', 'j': '𝐣', 'k': '𝐤', 'l': '𝐥', 'm': '𝐦', 'n': '𝐧',
            'o': '𝐨', 'p': '𝐩', 'q': '𝐪', 'r': '𝐫', 's': '𝐬', 't': '𝐭', 'u': '𝐮',
            'v': '𝐯', 'w': '𝐰', 'x': '𝐱', 'y': '𝐲', 'z': '𝐳'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    italic: (text) => {
        const map = {
            'A': '𝐴', 'B': '𝐵', 'C': '𝐶', 'D': '𝐷', 'E': '𝐸', 'F': '𝐹', 'G': '𝐺',
            'H': '𝐻', 'I': '𝐼', 'J': '𝐽', 'K': '𝐾', 'L': '𝐿', 'M': '𝑀', 'N': '𝑁',
            'O': '𝑂', 'P': '𝑃', 'Q': '𝑄', 'R': '𝑅', 'S': '𝑆', 'T': '𝑇', 'U': '𝑈',
            'V': '𝑉', 'W': '𝑊', 'X': '𝑋', 'Y': '𝑌', 'Z': '𝑍',
            'a': '𝑎', 'b': '𝑏', 'c': '𝑐', 'd': '𝑑', 'e': '𝑒', 'f': '𝑓', 'g': '𝑔',
            'h': 'ℎ', 'i': '𝑖', 'j': '𝑗', 'k': '𝑘', 'l': '𝑙', 'm': '𝑚', 'n': '𝑛',
            'o': '𝑜', 'p': '𝑝', 'q': '𝑞', 'r': '𝑟', 's': '𝑠', 't': '𝑡', 'u': '𝑢',
            'v': '𝑣', 'w': '𝑤', 'x': '𝑥', 'y': '𝑦', 'z': '𝑧'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    doubleStruck: (text) => {
        const map = {
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾',
            'H': 'ℍ', 'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ',
            'O': '𝕆', 'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌',
            'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ',
            '0': '𝟘', '1': '𝟙', '2': '𝟚', '3': '𝟛', '4': '𝟜',
            '5': '𝟝', '6': '𝟞', '7': '𝟟', '8': '𝟠', '9': '𝟡'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    boldItalic: (text) => {
        const map = {
            'A': '𝑨', 'B': '𝑩', 'C': '𝑪', 'D': '𝑫', 'E': '𝑬', 'F': '𝑭', 'G': '𝑮',
            'H': '𝑯', 'I': '𝑰', 'J': '𝑱', 'K': '𝑲', 'L': '𝑳', 'M': '𝑴', 'N': '𝑵',
            'O': '𝑶', 'P': '𝑷', 'Q': '𝑸', 'R': '𝑹', 'S': '𝑺', 'T': '𝑻', 'U': '𝑼',
            'V': '𝑽', 'W': '𝑾', 'X': '𝑿', 'Y': '𝒀', 'Z': '𝒁',
            'a': '𝒂', 'b': '𝒃', 'c': '𝒄', 'd': '𝒅', 'e': '𝒆', 'f': '𝒇', 'g': '𝒈',
            'h': '𝒉', 'i': '𝒊', 'j': '𝒋', 'k': '𝒌', 'l': '𝒍', 'm': '𝒎', 'n': '𝒏',
            'o': '𝒐', 'p': '𝒑', 'q': '𝒒', 'r': '𝒓', 's': '𝒔', 't': '𝒕', 'u': '𝒖',
            'v': '𝒗', 'w': '𝒘', 'x': '𝒙', 'y': '𝒚', 'z': '𝒛'
        };
        return text.split('').map(char => map[char] || char).join('');
    }
};

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://supun-fitgirl-api.supunmdcloud12.workers.dev/api';
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB (WhatsApp limit is 2GB, but we keep it safe)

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

async function searchGames(query, page = 1) {
    try {
        const url = `${API_BASE}/search?q=${encodeURIComponent(query)}&page=${page}`;
        const res = await axios.get(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 30000
        });

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.error || 'Search failed');
        }

        return {
            query: res.data.query,
            page: res.data.page,
            count: res.data.count,
            results: res.data.results || []
        };
    } catch (error) {
        throw new Error(`Search failed: ${error.message}`);
    }
}

async function getGameDetails(gameUrl) {
    try {
        const url = `${API_BASE}/game?url=${encodeURIComponent(gameUrl)}`;
        const res = await axios.get(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 30000
        });

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.error || 'Failed to get game details');
        }

        return res.data.game;
    } catch (error) {
        throw new Error(`Failed to get game details: ${error.message}`);
    }
}

// ============================================
// ===== FILE DOWNLOAD FUNCTION =====
// ============================================

async function downloadFile(url, filePath) {
    const writer = fs.createWriteStream(filePath);
    const response = await axios({
        method: 'get',
        url: url,
        responseType: 'stream',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': 'https://fitgirl-repacks.site/'
        },
        timeout: 600000, // 10 minutes timeout
        maxContentLength: MAX_FILE_SIZE
    });

    const totalLength = response.headers['content-length'];
    let downloadedLength = 0;

    response.data.on('data', (chunk) => {
        downloadedLength += chunk.length;
        const progress = (downloadedLength / totalLength * 100).toFixed(1);
        // Progress can be logged here if needed
    });

    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
        response.data.on('error', reject);
    });
}

function getFileSize(url) {
    return new Promise((resolve) => {
        axios.head(url, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 10000
        })
        .then(res => {
            const size = parseInt(res.headers['content-length'] || '0');
            resolve(size);
        })
        .catch(() => resolve(0));
    });
}

function formatSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

// ============================================
// ===== LINK EXTRACTION =====
// ============================================

function extractAllLinks(description) {
    const links = [];
    
    const patterns = [
        /https?:\/\/[^\s]+\.(?:com|net|org|me|to|cc|link|club|site|online)\/[^\s<>"'\n]+/gi,
        /https?:\/\/[^\s]+\.(?:zip|rar|7z|exe|iso|bin|cue|pdf|txt|jpg|png)[^\s<>"'\n]*/gi,
        /https?:\/\/datanodes\.to\/[^\s<>"'\n]+/gi,
        /https?:\/\/fuckingfast\.co\/[^\s<>"'\n]+/gi,
        /https?:\/\/multiup\.org\/[^\s<>"'\n]+/gi,
        /https?:\/\/dropark\.to\/[^\s<>"'\n]+/gi,
        /https?:\/\/nitroflare\.com\/[^\s<>"'\n]+/gi,
        /magnet:\?xt=urn:btih:[a-fA-F0-9]+[^\s<>"'\n]*/gi
    ];

    for (const pattern of patterns) {
        const matches = description.match(pattern);
        if (matches) {
            for (const match of matches) {
                if (!links.includes(match) && !match.includes('&error')) {
                    links.push(match);
                }
            }
        }
    }

    return links;
}

function extractGameInfo(description) {
    const info = {
        genres: '',
        company: '',
        languages: '',
        originalSize: '',
        repackSize: '',
        platform: 'PC'
    };

    const genreMatch = description.match(/Genres?\/Tags?:\s*([^\n]+)/i);
    if (genreMatch) info.genres = genreMatch[1].trim();

    const companyMatch = description.match(/Companies?:\s*([^\n]+)/i);
    if (companyMatch) info.company = companyMatch[1].trim();

    const langMatch = description.match(/Languages?:\s*([^\n]+)/i);
    if (langMatch) info.languages = langMatch[1].trim();

    const origSizeMatch = description.match(/Original Size:\s*([^\n]+)/i);
    if (origSizeMatch) info.originalSize = origSizeMatch[1].trim();

    const repackSizeMatch = description.match(/Repack Size:\s*([^\n]+)/i);
    if (repackSizeMatch) info.repackSize = repackSizeMatch[1].trim();

    return info;
}

// ============================================
// ===== MAIN COMMAND: .fg =====
// ============================================

cmd({
    pattern: 'fg',
    desc: 'Search & download game repacks from FitGirl',
    category: 'download',
    react: '🎮',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Download file selection =====
        if (state?.type === 'download_ready' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.links.length) {
                return reply(`❌ ${fancy.bold('Invalid selection')}\n💡 ${fancy.italic(`Choose 1-${state.links.length}`)}`);
            }

            const link = state.links[idx];
            
            // Check if it's a magnet or torrent link
            if (link.startsWith('magnet:') || link.includes('.torrent')) {
                await reply(`🧲 ${fancy.bold('Magnet/Torrent Link:')}

${link}

💡 ${fancy.italic('Copy this link and paste in your torrent client (qBittorrent, uTorrent)')}
⚡ ${fancy.italic('Powered by ZETA MD')}`);
                return;
            }

            const loading = await reply(`📥 ${fancy.italic('Checking file size...')}`);

            try {
                // Check file size
                const fileSize = await getFileSize(link);
                
                if (fileSize > MAX_FILE_SIZE) {
                    await reply(`⚠️ ${fancy.bold('File too large!')}

📦 ${fancy.bold('File Size:')} ${fancy.doubleStruck(formatSize(fileSize))}
🚫 ${fancy.bold('Max Allowed:')} ${fancy.doubleStruck(formatSize(MAX_FILE_SIZE))}

💡 ${fancy.italic('Download manually from browser or use torrent')}

📥 ${fancy.bold('Direct Link:')}
${link}

⚡ ${fancy.italic('Powered by ZETA MD')}`);
                    
                    if (state.timeout) clearTimeout(state.timeout);
                    pending.delete(from);
                    return;
                }

                // Download and send file
                await conn.sendMessage(from, {
                    text: `📥 ${fancy.italic('Downloading...')}\n📦 ${fancy.doubleStruck(formatSize(fileSize))}`,
                    edit: loading.key
                }).catch(() => {});

                const tempFile = path.join(__dirname, `../temp_${Date.now()}.tmp`);
                
                await downloadFile(link, tempFile);
                
                const stats = fs.statSync(tempFile);
                const actualSize = stats.size;

                // Send as document
                const fileName = `${state.title.replace(/[^a-zA-Z0-9]/g, '_')}.${link.split('.').pop() || 'file'}`;
                
                await conn.sendMessage(from, {
                    document: fs.readFileSync(tempFile),
                    mimetype: 'application/octet-stream',
                    fileName: fileName,
                    caption: `🎮 ${fancy.bold(state.title)}
📦 ${fancy.doubleStruck(formatSize(actualSize))}

✅ ${fancy.italic('Download Complete!')}
⚡ ${fancy.italic('Powered by ZETA MD')}`
                }, { quoted: mek });

                // Cleanup temp file
                fs.unlinkSync(tempFile);
                
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                
                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                console.error('Download error:', error);
                await reply(`❌ ${fancy.bold('Download failed')}

\`${error.message}\`

💡 ${fancy.italic('Try downloading from browser directly:')}
${link}`);
            }
            return;
        }

        // ===== Game selection from search =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ ${fancy.bold('Invalid selection')}\n💡 ${fancy.italic(`Choose 1-${state.results.length}`)}`);
            }

            const selected = state.results[idx];
            const loading = await reply(`🎮 ${fancy.italic('Fetching game details...')}\n${fancy.bold(selected.title)}`);
            
            try {
                const gameData = await getGameDetails(selected.url);
                
                if (!gameData) {
                    return reply(`❌ ${fancy.bold('Game details not found')}`);
                }

                const info = extractGameInfo(gameData.description || '');
                const allLinks = extractAllLinks(gameData.description || '');
                
                let list = `🎮 ${fancy.bold('FITGIRL REPACK')}

${fancy.boldItalic(gameData.title || selected.title)}

`;

                if (info.company) {
                    list += `🏢 ${fancy.bold('Company')} › ${fancy.doubleStruck(info.company)}\n`;
                }
                if (info.genres) {
                    list += `🎯 ${fancy.bold('Genre')} › ${fancy.italic(info.genres)}\n`;
                }
                if (info.languages) {
                    list += `🌐 ${fancy.bold('Languages')} › ${fancy.doubleStruck(info.languages)}\n`;
                }
                if (info.originalSize) {
                    list += `📦 ${fancy.bold('Original')} › ${fancy.doubleStruck(info.originalSize)}\n`;
                }
                if (info.repackSize) {
                    list += `📥 ${fancy.bold('Repack')} › ${fancy.doubleStruck(info.repackSize)}\n`;
                }

                if (allLinks.length > 0) {
                    list += `\n${fancy.bold('📥 Download Options:')}\n`;
                    allLinks.slice(0, 5).forEach((link, i) => {
                        const type = link.startsWith('magnet:') ? '🧲' : 
                                   link.includes('.torrent') ? '🔱' : '📄';
                        const shortLink = link.length > 50 ? link.slice(0, 50) + '...' : link;
                        list += `${fancy.doubleStruck(String(i + 1))}. ${type} ${fancy.italic(shortLink)}\n`;
                    });

                    setPending(from, {
                        type: 'download_ready',
                        title: gameData.title || selected.title,
                        links: allLinks,
                        gameData: gameData
                    });
                    
                    list += `\n💡 ${fancy.italic(`Send ${prefix}fg <number> to download file`)}`;
                    list += `\n⚠️ ${fancy.italic('Files > 100MB will show direct link only')}`;
                } else {
                    list += `\n⚠️ ${fancy.italic('No download links found')}`;
                }

                list += `\n\n⚡ ${fancy.italic('Powered by ZETA MD')}`;

                if (gameData.images && gameData.images.length > 0) {
                    try {
                        await conn.sendMessage(from, {
                            image: { url: gameData.images[0] },
                            caption: list
                        }, { quoted: mek });
                        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                        return;
                    } catch (_) {}
                }

                await reply(list);

            } catch (error) {
                await reply(`❌ ${fancy.bold('Error')}: ${error.message}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`🎮 ${fancy.bold('FITGIRL REPACKS')}

${fancy.bold('Usage:')}
${fancy.bold(prefix + 'fg <game name>')}
${fancy.bold(prefix + 'fg <number>')}

${fancy.bold('Examples:')}
${fancy.italic(prefix + 'fg witcher')}
${fancy.doubleStruck(prefix + 'fg 1')}

${fancy.bold('Features:')}
🔍 Search games
📦 Game details & size
📥 Download small files (< 100MB)
🧲 Magnet links for large files
🖼️ Game images

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 ${fancy.italic('Searching...')}\n🎮 ${fancy.bold(query)}`);

        try {
            const searchResult = await searchGames(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ ${fancy.bold('No games found')}\n💡 ${fancy.italic('Try different keywords')}`);
            }

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: searchResult.query,
                page: searchResult.page
            });

            let list = `🎮 ${fancy.bold('FITGIRL REPACKS')}

🔎 ${fancy.bold(searchResult.query)}
📦 ${fancy.doubleStruck(String(searchResult.results.length))} ${fancy.bold('results')}

`;

            searchResult.results.slice(0, 15).forEach((item, i) => {
                const title = item.title || 'Unknown Game';
                list += `${fancy.doubleStruck(String(i + 1))}. ${fancy.bold(String(title).slice(0, 55))}\n`;
            });

            list += `
👇 ${fancy.bold(prefix + 'fg <number>')}
⏳ ${fancy.italic('5 min timeout')}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(list);

        } catch (error) {
            console.error('FitGirl search error:', error);
            await reply(`❌ ${fancy.bold('Search failed')}\n\`${error.message}\``);
        }

    } catch (error) {
        console.error('❌ FITGIRL ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
