// plugins/multidl.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://multidl.kcey.workers.dev/';
const REPLY_TIMEOUT = 60000; // 60 seconds to reply

// ============================================
// ===== MATHEMATICAL MONOSPACE FONT (𝙰,𝚋,𝚌,𝚍) =====
// ============================================
const mono = (text) => {
    const map = {
        'A': '𝙰', 'B': '𝙱', 'C': '𝙲', 'D': '𝙳', 'E': '𝙴', 'F': '𝙵', 'G': '𝙶',
        'H': '𝙷', 'I': '𝙸', 'J': '𝙹', 'K': '𝙺', 'L': '𝙻', 'M': '𝙼', 'N': '𝙽',
        'O': '𝙾', 'P': '𝙿', 'Q': '𝚀', 'R': '𝚁', 'S': '𝚂', 'T': '𝚃', 'U': '𝚄',
        'V': '𝚅', 'W': '𝚆', 'X': '𝚇', 'Y': '𝚈', 'Z': '𝚉',
        'a': '𝚊', 'b': '𝚋', 'c': '𝚌', 'd': '𝚍', 'e': '𝚎', 'f': '𝚏', 'g': '𝚐',
        'h': '𝚑', 'i': '𝚒', 'j': '𝚓', 'k': '𝚔', 'l': '𝚕', 'm': '𝚖', 'n': '𝚗',
        'o': '𝚘', 'p': '𝚙', 'q': '𝚚', 'r': '𝚛', 's': '𝚜', 't': '𝚝', 'u': '𝚞',
        'v': '𝚟', 'w': '𝚠', 'x': '𝚡', 'y': '𝚢', 'z': '𝚣',
        '0': '𝟶', '1': '𝟷', '2': '𝟸', '3': '𝟹', '4': '𝟺',
        '5': '𝟻', '6': '𝟼', '7': '𝟽', '8': '𝟾', '9': '𝟿'
    };
    return text.split('').map(char => map[char] || char).join('');
};

// ============================================
// ===== HELPERS =====
// ============================================

function extractUrl(text) {
    if (!text) return null;
    const match = text.match(/https?:\/\/[^\s]+/i);
    return match ? match[0].replace(/[)\]>,.]+$/, '') : null;
}

function validateUrl(url) {
    if (!url) return false;
    if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
    try {
        new URL(url);
        return true;
    } catch {
        return false;
    }
}

function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

function formatDuration(seconds) {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const hours = Math.floor(mins / 60);
    if (hours > 0) {
        return `${hours}:${(mins % 60).toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatSize(bytes) {
    if (!bytes) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function getQualityIcon(label) {
    const l = String(label).toLowerCase();
    if (l.includes('1080')) return '🎬';
    if (l.includes('720')) return '🎥';
    if (l.includes('480')) return '📹';
    if (l.includes('360')) return '📱';
    if (l.includes('240')) return '📞';
    if (l.includes('144')) return '📺';
    if (l.includes('m4a') || l.includes('audio')) return '🎵';
    if (l.includes('opus')) return '🎧';
    return '📼';
}

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function fetchMedia(url) {
    try {
        const apiUrl = `${API_BASE}?url=${encodeURIComponent(url)}`;
        console.log('🎬 MultiDL API:', apiUrl);

        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000,
            validateStatus: () => true
        });

        if (!res.data || !res.data.status) {
            throw new Error(res.data?.message || 'API returned error');
        }

        const result = res.data.result;
        if (!result || !result.success || !result.data) {
            throw new Error(result?.error || 'No media data available');
        }

        return result.data;

    } catch (error) {
        console.error('❌ MultiDL Error:', error.message);
        if (error.response) {
            throw new Error(`API Error ${error.response.status}`);
        }
        throw error;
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
                'Accept': '*/*'
            },
            timeout: 300000,
            maxContentLength: 2 * 1024 * 1024 * 1024
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== WAIT FOR REPLY NUMBER =====
// ============================================
function waitForReply(conn, from, maxNumber, timeout = REPLY_TIMEOUT) {
    return new Promise((resolve) => {
        let done = false;

        const handler = (update) => {
            const msg = update?.messages?.[0];
            if (!msg) return;

            if (msg.key?.remoteJid !== from) return;
            if (msg.key?.fromMe) return;

            const text =
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                '';

            const trimmed = text.trim();
            const num = parseInt(trimmed, 10);

            if (!isNaN(num) && num >= 1 && num <= maxNumber) {
                done = true;
                conn.ev.off('messages.upsert', handler);
                resolve({ msg, num });
            }
        };

        conn.ev.on('messages.upsert', handler);

        setTimeout(() => {
            if (done) return;
            conn.ev.off('messages.upsert', handler);
            resolve(null);
        }, timeout);
    });
}

// ============================================
// ===== MAIN COMMAND: .multidl =====
// ============================================

cmd({
    pattern: 'multidl',
    desc: 'Download media from YouTube, FB, IG, TikTok etc',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '';
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`${mono('KCEY MULTI DOWNLOADER')}

${mono('Supported Platforms')}:
• ${mono('YouTube')}
• ${mono('Facebook')}
• ${mono('Instagram')}
• ${mono('TikTok')}
• ${mono('Twitter / X')}

${mono('Usage')}:
${mono(`${prefix}multidl <url>`)}

${mono('Examples')}:
${mono(`${prefix}multidl https://youtu.be/72OHzo4sclo`)}
${mono(`${prefix}multidl https://fb.watch/xxxxx`)}
${mono(`${prefix}multidl https://www.instagram.com/reel/xxx`)}

${mono('How it works')}:
1️⃣ ${mono('Send command with URL')}
2️⃣ ${mono('Bot shows qualities')}
3️⃣ ${mono('Reply with number')}

${mono('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== VALIDATE URL =====
        // ============================================
        const mediaUrl = extractUrl(query) || query;

        if (!validateUrl(mediaUrl)) {
            return reply(`❌ ${mono('Invalid URL')}

${mono('Please provide a valid link')}

${mono('Example')}:
${mono(`${prefix}multidl https://youtu.be/72OHzo4sclo`)}`);
        }

        // ============================================
        // ===== FETCH MEDIA INFO =====
        // ============================================
        const loading = await reply(`${mono('Fetching media...')}

${mono('Please wait...')}`);

        let data;
        try {
            data = await fetchMedia(mediaUrl);
        } catch (error) {
            console.error('❌ Fetch Error:', error);
            return reply(`❌ ${mono('Failed to fetch media')}

${mono(truncate(error.message, 100))}

${mono('Tips')}:
• ${mono('Check if the URL is correct')}
• ${mono('Make sure the video is public')}
• ${mono('Try a different link')}`);
        }

        const title = data.title || 'Unknown Media';
        const thumbnail = data.thumbnail || '';
        const duration = data.duration || 0;
        const author = data.author || '';
        const platform = data.platform || 'unknown';
        const downloads = data.downloads || [];

        if (downloads.length === 0) {
            return reply(`❌ ${mono('No download links found')}`);
        }

        // ============================================
        // ===== SHOW QUALITY LIST =====
        // ============================================
        const maxOptions = Math.min(15, downloads.length);

        let list = `${mono('MEDIA FOUND')}\n\n`;
        list += `${mono('Title')} : ${mono(truncate(title, 50))}\n`;
        if (author) list += `${mono('Author')} : ${mono(truncate(String(author), 40))}\n`;
        list += `${mono('Platform')} : ${mono(platform)}\n`;
        list += `${mono('Duration')} : ${mono(formatDuration(duration))}\n\n`;

        list += `${mono('Available Qualities')}:\n`;
        list += `${mono('─────────────────────────')}\n`;

        downloads.slice(0, maxOptions).forEach((dl, i) => {
            const icon = getQualityIcon(dl.label);
            list += `${icon} ${mono(String(i + 1))}. ${mono(dl.label)}\n`;
        });

        if (downloads.length > 15) {
            list += `\n${mono(`+ ${downloads.length - 15} more options`)}`;
        }

        list += `\n\n${mono('Reply with number to download')}`;
        list += `\n${mono(`Example: 2`)}\n`;
        list += `\n${mono('Timeout')} : ${mono('60 seconds')}\n\n`;
        list += `${mono('Powered by ZETA MD')}`;

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        // Send with thumbnail
        if (thumbnail && /^https?:\/\//i.test(thumbnail)) {
            try {
                await conn.sendMessage(from, {
                    image: { url: thumbnail },
                    caption: list
                }, { quoted: mek });
            } catch (_) {
                await reply(list);
            }
        } else {
            await reply(list);
        }

        // ============================================
        // ===== WAIT FOR REPLY NUMBER =====
        // ============================================
        const replyMsg = await waitForReply(conn, from, maxOptions);

        if (!replyMsg) {
            // Timeout
            return; // silently exit
        }

        const selected = downloads[replyMsg.num - 1];

        // ============================================
        // ===== DOWNLOAD SELECTED QUALITY =====
        // ============================================
        const dlLoading = await reply(`${mono('Downloading')} ${mono(selected.label)}...

${mono('Please wait...')}`);

        try {
            const buffer = await downloadFile(selected.url);
            const size = formatSize(buffer.length);

            const isAudio = selected.ext === 'm4a' ||
                            selected.ext === 'opus' ||
                            selected.ext === 'mp3' ||
                            selected.label.toLowerCase().includes('audio');
            const fileName = `${(title || 'media').replace(/[^a-zA-Z0-9]/g, '_').slice(0, 50)}.${selected.ext || 'mp4'}`;

            const caption = `${mono('DOWNLOAD COMPLETE')}\n\n`;
            const finalCaption = caption +
                `${mono('Title')} : ${mono(truncate(title, 50))}\n` +
                `${mono('Quality')} : ${mono(selected.label)}\n` +
                `${mono('Size')} : ${mono(size)}\n` +
                `${mono('Type')} : ${mono(isAudio ? 'Audio' : 'Video')}\n\n` +
                `${mono('Powered by ZETA MD')}`;

            if (isAudio) {
                await conn.sendMessage(from, {
                    audio: buffer,
                    mimetype: 'audio/mpeg',
                    fileName: fileName,
                    caption: finalCaption
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    video: buffer,
                    caption: finalCaption,
                    mimetype: 'video/mp4',
                    fileName: fileName
                }, { quoted: mek });
            }

            await conn.sendMessage(from, { delete: dlLoading.key }).catch(() => {});
            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

        } catch (error) {
            console.error('❌ Download Error:', error);
            await reply(`❌ ${mono('Download failed')}

${mono(truncate(error.message, 80))}

${mono('Tip')}: ${mono('Try a lower quality')}`);
        }

    } catch (error) {
        console.error('❌ MULTIDL ERROR:', error);
        return reply(`❌ ${mono('Error')}: ${mono(error.message)}`);
    }
});
