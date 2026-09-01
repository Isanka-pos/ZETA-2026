// plugins/tiktok_tst.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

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
const TIKTOK_API = 'https://supun-tiktok-api.supunmdcloud12.workers.dev/api/search';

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

async function searchTikTok(query, count = 10) {
    try {
        const url = `${TIKTOK_API}?q=${encodeURIComponent(query)}&count=${count}`;
        console.log('TikTok API URL:', url);
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        console.log('TikTok API Response:', JSON.stringify(res.data, null, 2));

        // Check response structure
        if (!res.data) {
            throw new Error('Empty response from API');
        }

        // Handle different response structures
        if (res.data.status === false) {
            throw new Error(res.data.error || 'API returned error');
        }

        // Check if results exist
        const results = res.data.results || res.data.data || [];
        if (!results || results.length === 0) {
            return {
                query: query,
                total: 0,
                hasMore: false,
                results: []
            };
        }

        return {
            query: res.data.query || query,
            total: res.data.total || results.length,
            hasMore: res.data.hasMore || false,
            results: results
        };
    } catch (error) {
        console.error('TikTok API Error:', error);
        throw new Error(`TikTok search failed: ${error.message}`);
    }
}

async function downloadVideo(videoUrl) {
    try {
        const res = await axios({
            method: 'get',
            url: videoUrl,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Referer': 'https://www.tiktok.com/'
            },
            timeout: 60000
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

function formatNumber(num) {
    if (!num) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
}

function formatDuration(seconds) {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// ============================================
// ===== MAIN COMMAND: .tst =====
// ============================================

cmd({
    pattern: 'tst',
    desc: 'Search & download TikTok videos',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check pending state =====
        const state = pending.get(from);

        // ===== Video selection from search =====
        if (state?.type === 'search' && args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            
            if (idx < 0 || idx >= state.results.length) {
                return reply(`❌ ${fancy.bold('Invalid selection')}\n💡 ${fancy.italic(`Choose 1-${state.results.length}`)}`);
            }

            const video = state.results[idx];
            
            // Get video details safely
            const videoId = video.id || video.video_id || '';
            const title = video.title || video.desc || 'TikTok Video';
            const author = video.author?.nickname || video.author?.username || video.author || 'Unknown';
            const username = video.author?.username || video.author || '';
            const stats = video.stats || {};
            const music = video.music || {};
            const videoData = video.video || {};
            
            const loading = await reply(`📥 ${fancy.italic('Downloading video...')}\n🎬 ${fancy.bold(String(title).slice(0, 50))}`);
            
            try {
                // Try to get video URL
                let downloadUrl = videoData.downloadAddr || videoData.playAddr || video.url || video.video_url;
                
                if (!downloadUrl) {
                    return reply(`❌ ${fancy.bold('Download link not available')}\n💡 ${fancy.italic('Try another video')}`);
                }

                const videoBuffer = await downloadVideo(downloadUrl);

                // Generate filename
                const fileName = `tiktok_${username || 'user'}_${Date.now()}.mp4`;
                
                const caption = `🎵 ${fancy.bold('TIKTOK')}

${fancy.italic(String(title).slice(0, 200))}

👤 ${fancy.bold('Author')} › ${fancy.doubleStruck(String(author))}
${username ? `@${fancy.italic(String(username))}` : ''}

📊 ${fancy.bold('Stats')}:
❤️ ${fancy.doubleStruck(formatNumber(stats.likes || stats.diggCount || 0))}
👁️ ${fancy.doubleStruck(formatNumber(stats.plays || stats.playCount || 0))}
💬 ${fancy.doubleStruck(formatNumber(stats.comments || stats.commentCount || 0))}
🔄 ${fancy.doubleStruck(formatNumber(stats.shares || stats.shareCount || 0))}

${music.title ? `🎵 ${fancy.bold('Music')} › ${fancy.italic(String(music.title))}` : ''}
${music.author ? `🎤 ${fancy.bold('Artist')} › ${fancy.doubleStruck(String(music.author))}` : ''}
⏱️ ${fancy.bold('Duration')} › ${fancy.doubleStruck(formatDuration(videoData.duration || 0))}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

                // Send video
                await conn.sendMessage(from, {
                    video: videoBuffer,
                    caption: caption,
                    mimetype: 'video/mp4',
                    fileName: fileName
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                
                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                console.error('Download error:', error);
                await reply(`❌ ${fancy.bold('Download failed')}

\`${error.message}\`

💡 ${fancy.italic('Try another video')}
${downloadUrl ? `📥 ${fancy.italic('Direct link:')}\n${downloadUrl}` : ''}`);
            }
            return;
        }

        // ===== No args =====
        if (!query) {
            return reply(`🎵 ${fancy.bold('TIKTOK SEARCH')}

${fancy.bold('Usage:')}
${fancy.bold(prefix + 'tst <keyword>')}
${fancy.bold(prefix + 'tst <number>')}

${fancy.bold('Examples:')}
${fancy.italic(prefix + 'tst cats')}
${fancy.doubleStruck(prefix + 'tst 1')}
${fancy.bold(prefix + 'tst 3')}

${fancy.bold('Features:')}
🔍 Search TikTok videos
📥 Download videos (MP4)
👤 Author info
📊 Video stats
🎵 Music details

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ===== Search =====
        const loading = await reply(`🔍 ${fancy.italic('Searching TikTok...')}\n🎵 ${fancy.bold(query)}`);

        try {
            const searchResult = await searchTikTok(query);
            
            if (!searchResult.results || searchResult.results.length === 0) {
                return reply(`❌ ${fancy.bold('No videos found')}\n💡 ${fancy.italic('Try different keywords')}`);
            }

            setPending(from, {
                type: 'search',
                results: searchResult.results,
                query: searchResult.query
            });

            let list = `🎵 ${fancy.bold('TIKTOK SEARCH')}

🔎 ${fancy.bold(searchResult.query)}
📦 ${fancy.doubleStruck(String(searchResult.total))} ${fancy.bold('videos')}

`;

            searchResult.results.slice(0, 10).forEach((video, i) => {
                const title = video.title || video.desc || 'No title';
                const author = video.author?.nickname || video.author?.username || video.author || 'Unknown';
                const likes = formatNumber(video.stats?.likes || video.stats?.diggCount || 0);
                const shortTitle = String(title).length > 40 ? String(title).slice(0, 40) + '...' : String(title);
                list += `${fancy.doubleStruck(String(i + 1))}. ${fancy.bold(shortTitle)}\n   👤 ${fancy.italic(String(author))} ❤️ ${fancy.doubleStruck(likes)}\n`;
            });

            list += `
👇 ${fancy.bold(prefix + 'tst <number>')}
⏳ ${fancy.italic('3 min timeout')}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(list);

        } catch (error) {
            console.error('TikTok search error:', error);
            await reply(`❌ ${fancy.bold('Search failed')}\n\`${error.message}\``);
        }

    } catch (error) {
        console.error('❌ TIKTOK ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
