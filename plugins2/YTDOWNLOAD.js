// plugins/ytmp3.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_BASE = 'https://hashu-apis-production.up.railway.app/api/song/file';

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
// ===== MAIN COMMAND: .ytmp3 =====
// ============================================

cmd({
    pattern: 'ytmp3',
    desc: 'Download YouTube songs as MP3',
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
            
            // Clear pending
            if (state.timeout) clearTimeout(state.timeout);
            pending.delete(from);

            // Process download with selected format
            const loading = await reply(`🎵 Downloading: ${state.title}`);
            
            try {
                // Download the song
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
                const fileSize = (fileBuffer.length / 1024 / 1024).toFixed(2);
                const title = state.title || 'Song';
                const artist = state.artist || '';
                const duration = state.duration || '';

                // Get file extension
                let ext = 'mp3';
                if (state.songUrl.includes('.m4a')) ext = 'm4a';
                else if (state.songUrl.includes('.aac')) ext = 'aac';
                else if (state.songUrl.includes('.ogg')) ext = 'ogg';
                else if (state.songUrl.includes('.wav')) ext = 'wav';

                const fileName = `${title.replace(/[^a-zA-Z0-9]/g, '_')}.${ext}`;

                const caption = `🎵 SONG DOWNLOADED

📌 ${title}
${artist ? `🎤 ${artist}` : ''}
${duration ? `⏱️ ${duration}` : ''}
📦 ${fileSize} MB
📤 Format: ${format === 'document' ? '📄 Document' : '🎤 Voice Clip'}

💡 Downloaded successfully!
⚡ Powered by ZETA MD`;

                // Send in selected format
                if (format === 'document') {
                    // Send as document
                    await conn.sendMessage(from, {
                        document: fileBuffer,
                        mimetype: 'audio/mpeg',
                        fileName: fileName,
                        caption: caption
                    }, { quoted: mek });
                } else {
                    // Send as voice clip
                    await conn.sendMessage(from, {
                        audio: fileBuffer,
                        mimetype: 'audio/mpeg',
                        fileName: fileName,
                        caption: caption,
                        ptt: true // Voice message
                    }, { quoted: mek });
                }

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (error) {
                console.error('Download error:', error);
                await reply(`❌ Download failed: ${error.message}`);
            }
            return;
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`🎵 YOUTUBE MP3 DOWNLOADER

Usage:
${prefix}ytmp3 <youtube_url>
${prefix}ytmp3 <song_name>

Examples:
${prefix}ytmp3 https://youtu.be/gbXXqTcpJdE
${prefix}ytmp3 Shape of You

Features:
📥 Download MP3
📄 Send as Document
🎤 Send as Voice Clip
⚡ Fast download

Powered by ZETA MD`);
        }

        // ============================================
        // ===== PROCESS SONG REQUEST =====
        // ============================================
        const loading = await reply(`🎵 Searching: ${query}`);

        try {
            // Build API URL
            const apiUrl = `${API_BASE}?apiKey=${API_KEY}&text=${encodeURIComponent(query)}`;
            console.log('API URL:', apiUrl);

            // Fetch from API
            const res = await axios.get(apiUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                },
                timeout: 60000
            });

            console.log('API Response:', JSON.stringify(res.data, null, 2));

            if (!res.data) {
                return reply(`❌ No response from API.`);
            }

            // Extract song data
            let songUrl = '';
            let title = 'Song';
            let artist = '';
            let duration = '';

            // Check different response structures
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
                return reply(`❌ No download link found for: ${query}

💡 Try:
• Check the URL
• Try a different song
• Make sure the song exists`);
            }

            // Store song data and ask for format
            setPending(from, {
                type: 'format_select',
                songUrl: songUrl,
                title: title,
                artist: artist,
                duration: duration
            });

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // Ask user for format preference
            await reply(`🎵 SONG FOUND

📌 ${title}
${artist ? `🎤 ${artist}` : ''}
${duration ? `⏱️ ${duration}` : ''}

📤 Select format:

1️⃣ 📄 Send as Document
2️⃣ 🎤 Send as Voice Clip

Reply with number: 1 or 2
⏳ 3 min timeout

⚡ Powered by ZETA MD`);

        } catch (error) {
            console.error('Song search error:', error);
            await reply(`❌ Search failed: ${error.message}

💡 Tips:
• Try a different URL
• Make sure the song exists
• Check your internet connection`);
        }

    } catch (error) {
        console.error('❌ YTMP3 ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
