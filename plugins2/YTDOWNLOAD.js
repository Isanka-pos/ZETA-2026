// plugins/ytmp3.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_URL = 'https://hashu-apis-production.up.railway.app/api/song/file';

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
// ===== API FUNCTIONS =====
// ============================================

async function fetchSong(query) {
    try {
        const url = `${API_URL}?apiKey=${API_KEY}&text=${encodeURIComponent(query)}`;
        console.log('HasHu API URL:', url);
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        console.log('HasHu API Response:', JSON.stringify(res.data, null, 2));

        if (!res.data) {
            throw new Error('Empty response from HasHu API');
        }

        // Extract song data
        let songUrl = '';
        let title = 'Song';
        let artist = '';
        let duration = '';

        // Check response structure
        if (res.data.downloadUrl || res.data.download_url) {
            songUrl = res.data.downloadUrl || res.data.download_url;
            title = res.data.title || 'Song';
            artist = res.data.artist || '';
            duration = res.data.duration || '';
        } else if (res.data.data && res.data.data.downloadUrl) {
            songUrl = res.data.data.downloadUrl;
            title = res.data.data.title || 'Song';
            artist = res.data.data.artist || '';
            duration = res.data.data.duration || '';
        } else if (res.data.result && res.data.result.downloadUrl) {
            songUrl = res.data.result.downloadUrl;
            title = res.data.result.title || 'Song';
            artist = res.data.result.artist || '';
            duration = res.data.result.duration || '';
        } else if (res.data.song && res.data.song.url) {
            songUrl = res.data.song.url;
            title = res.data.song.title || 'Song';
            artist = res.data.song.artist || '';
        } else if (res.data.url) {
            songUrl = res.data.url;
            title = res.data.title || 'Song';
        } else if (res.data.link) {
            songUrl = res.data.link;
            title = res.data.title || 'Song';
        }

        // If no song URL found, try to find any URL in response
        if (!songUrl) {
            const responseStr = JSON.stringify(res.data);
            const urlMatch = responseStr.match(/https?:\/\/[^\s"']+\.(?:mp3|m4a|aac|ogg|wav)/i);
            if (urlMatch) {
                songUrl = urlMatch[0];
                title = res.data.title || res.data.name || 'Song';
            }
        }

        if (!songUrl) {
            throw new Error('No download link found in HasHu API response');
        }

        // Clean URL
        songUrl = songUrl.replace(/\\/g, '');

        return {
            songUrl,
            title,
            artist,
            duration
        };
    } catch (error) {
        console.error('HasHu API error:', error);
        throw new Error(`HasHu API failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function getFileExtension(url) {
    if (!url) return 'mp3';
    const ext = url.split('.').pop().split('?')[0];
    const validExts = ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'mp4'];
    return validExts.includes(ext) ? ext : 'mp3';
}

function cleanTitle(title) {
    if (!title) return 'Song';
    return title.replace(/[^a-zA-Z0-9\u0D80-\u0DFF\s]/g, '').trim() || 'Song';
}

// ============================================
// ===== MAIN COMMAND: .ytmp3 =====
// ============================================

cmd({
    pattern: 'ytmp3',
    desc: 'Download YouTube songs via HasHu API',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== CHECK IF THIS IS A RESPONSE =====
        // ============================================
        const state = getPending(from);
        
        if (state && state.type === 'format_select' && query && /^[1-2]$/.test(query)) {
            const choice = parseInt(query);
            const format = choice === 1 ? 'document' : 'voice';
            
            if (state.timeout) clearTimeout(state.timeout);
            pending.delete(from);

            const loading = await reply(`🎵 Downloading: ${state.title}`);
            
            try {
                // Download from HasHu API URL
                const songRes = await axios({
                    method: 'get',
                    url: state.songUrl,
                    responseType: 'arraybuffer',
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                        'Referer': 'https://www.youtube.com/'
                    },
                    timeout: 120000
                });

                const fileBuffer = Buffer.from(songRes.data);
                
                if (fileBuffer.length < 10000) {
                    throw new Error('File too small - invalid audio from HasHu API');
                }

                const fileSize = (fileBuffer.length / 1024 / 1024).toFixed(2);
                const title = state.title || 'Song';
                const artist = state.artist || '';
                const duration = state.duration || '';

                const ext = getFileExtension(state.songUrl);
                const fileName = `${cleanTitle(title)}.${ext}`;

                const caption = `🎵 SONG DOWNLOADED

📌 ${title}
${artist ? `🎤 ${artist}` : ''}
${duration ? `⏱️ ${duration}` : ''}
📦 ${fileSize} MB
📤 Format: ${format === 'document' ? '📄 Document' : '🎤 Voice Clip'}
🔗 Source: HasHu API

⚡ Powered by ZETA MD`;

                if (format === 'document') {
                    await conn.sendMessage(from, {
                        document: fileBuffer,
                        mimetype: 'audio/mpeg',
                        fileName: fileName,
                        caption: caption
                    }, { quoted: mek });
                } else {
                    await conn.sendMessage(from, {
                        audio: fileBuffer,
                        mimetype: 'audio/mpeg',
                        fileName: fileName,
                        caption: caption,
                        ptt: true
                    }, { quoted: mek });
                }

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (error) {
                console.error('Download error:', error);
                await reply(`❌ HasHu API download failed: ${error.message}`);
            }
            return;
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`🎵 YOUTUBE MP3 DOWNLOADER (HasHu API)

Usage:
${prefix}ytmp3 <youtube_url>
${prefix}ytmp3 <song_name>

Examples:
${prefix}ytmp3 https://youtu.be/gbXXqTcpJdE
${prefix}ytmp3 Shape of You

Features:
📥 Download MP3 via HasHu API
📄 Send as Document
🎤 Send as Voice Clip
⚡ Fast & reliable

Powered by ZETA MD`);
        }

        // ============================================
        // ===== PROCESS SONG REQUEST =====
        // ============================================
        const loading = await reply(`🎵 Searching via HasHu API: ${query}`);

        try {
            const songData = await fetchSong(query);

            if (!songData || !songData.songUrl) {
                return reply(`❌ HasHu API returned no download link for: ${query}

💡 Try:
• Check the URL
• Try a different song
• Make sure the song exists on YouTube`);
            }

            setPending(from, {
                type: 'format_select',
                songUrl: songData.songUrl,
                title: songData.title || 'Song',
                artist: songData.artist || '',
                duration: songData.duration || ''
            });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            const title = songData.title || 'Song';
            const artist = songData.artist || '';

            await reply(`🎵 SONG FOUND (HasHu API)

📌 ${title}
${artist ? `🎤 ${artist}` : ''}
${songData.duration ? `⏱️ ${songData.duration}` : ''}

📤 Select format:

1️⃣ 📄 Send as Document
2️⃣ 🎤 Send as Voice Clip

Reply with number: 1 or 2
⏳ 3 min timeout

⚡ Powered by ZETA MD`);

        } catch (error) {
            console.error('HasHu API error:', error);
            await reply(`❌ HasHu API error: ${error.message}

💡 Tips:
• Check your internet connection
• The API may be temporarily down
• Try again in a few minutes`);
        }

    } catch (error) {
        console.error('❌ YTMP3 ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
