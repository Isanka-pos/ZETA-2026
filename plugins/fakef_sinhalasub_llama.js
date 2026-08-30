// plugins/fakef_sinhalasub_llama.js

const { cmd } = require('../command');
const axios = require('axios');
const https = require('https');
const http = require('http');
const config = require('../config');

// ============================================
// ===== FANCY TEXT STYLES (Combined) =====
// ============================================
const fancy = {
    // Bold Italic (𝑻𝒉𝒊𝒔)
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
    },
    
    // Double Struck (𝕋𝕙𝕚𝕤)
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
    
    // Bold (𝐓𝐡𝐢𝐬)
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
    
    // Bold Italic (for SinhalaSub - same as above but kept for compatibility)
    italic: (text) => {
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
// ===== FAKE FF CONFIGURATION =====
// ============================================
const FF_API_URL = 'https://whiteshadow-x-api.onrender.com/api/tools/fake-ff';
const FF_API_TOKEN = 'CkExxE';

// ============================================
// ===== SINHALASUB CONFIGURATION =====
// ============================================
const SSUB_API_KEY = 'zan_FLUs8y9T_fcz7cgi12p';
const SSUB_SEARCH_API = 'https://api.zanta-mini.store/api/sinhalasub/search';
const SSUB_DL_API = 'https://api.zanta-mini.store/api/sinhalasub/dl';
const PENDING_TTL_MS = 3 * 60 * 1000;
const MAX_SEND_BYTES = 2 * 1024 * 1024 * 1024;

// ============================================
// ===== LLAMA 4 CONFIGURATION =====
// ============================================
const LLAMA_API_URL = 'https://whiteshadow-x-api.onrender.com/api/ai/llama4';
const LLAMA_API_TOKEN = 'CkExxE';

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pending = new Map();

function setPending(from, state) {
    const old = pending.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    state.timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, state);
}

// ============================================
// ===== SINHALASUB HELPER FUNCTIONS =====
// ============================================
function extractUrl(text) {
    const m = String(text || '').match(/https?:\/\/(?:www\.)?sinhalasub\.lk\/[^\s]+/i);
    return m ? m[0].replace(/[)\]>,.]+$/, '') : null;
}

function formatBytes(n) {
    const b = Number(n) || 0;
    if (b >= 1024 * 1024 * 1024) return (b / 1024 / 1024 / 1024).toFixed(2) + ' GB';
    if (b >= 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + ' MB';
    if (b >= 1024) return (b / 1024).toFixed(0) + ' KB';
    return b + ' B';
}

async function searchMovies(query) {
    const res = await axios.get(SSUB_SEARCH_API, {
        params: { apiKey: SSUB_API_KEY, text: query },
        timeout: 30000,
        validateStatus: () => true,
    });
    if (res.status !== 200 || !res.data || res.data.success === false) {
        throw new Error(res.data?.message || `Search HTTP ${res.status}`);
    }
    const results = Array.isArray(res.data.results)
        ? res.data.results
        : Array.isArray(res.data.result)
            ? res.data.result
            : [];
    return results
        .filter((r) => r && (r.url || r.link))
        .slice(0, 12)
        .map((r, i) => ({
            index: i + 1,
            title: (r.title || r.name || 'Untitled').trim(),
            url: r.url || r.link,
            thumbnail: (r.thumbnail || r.thumb || '').toString().trim() || null,
        }));
}

async function fetchDl(pageUrl) {
    const res = await axios.get(SSUB_DL_API, {
        params: { apiKey: SSUB_API_KEY, text: pageUrl },
        timeout: 45000,
        validateStatus: () => true,
    });
    if (res.status !== 200 || !res.data || res.data.success === false) {
        throw new Error(res.data?.message || res.data?.error || `DL HTTP ${res.status}`);
    }
    const r = res.data.results || res.data.result || res.data.data || {};
    const links = Array.isArray(r.links) ? r.links : [];
    return {
        title: (r.title || '').trim(),
        rating: r.rating || 'N/A',
        thumbnail: (r.thumbnail || '').toString().trim() || null,
        links,
    };
}

function buildQualityList(links) {
    const out = [];
    for (const l of links || []) {
        const url = l.direct_link || l.url || l.link || '';
        const host = String(l.quality || '');
        const sizeLabel = String(l.size || '');
        if (!url) continue;
        if (/pixeldrain\.com\/api\/file\//i.test(url) || /pixeldrain/i.test(host)) {
            out.push({
                host: 'Pixeldrain',
                label: sizeLabel || host || 'Download',
                url,
            });
        }
    }
    const seen = new Set();
    return out.filter((x) => {
        const k = x.label + x.url;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
}

function headContentLength(url) {
    return new Promise((resolve) => {
        try {
            const lib = url.startsWith('https') ? https : http;
            const req = lib.request(
                url,
                { method: 'HEAD', timeout: 15000, headers: { 'User-Agent': 'Mozilla/5.0' } },
                (res) => {
                    if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
                        res.resume();
                        return headContentLength(res.headers.location).then(resolve);
                    }
                    const cl = parseInt(res.headers['content-length'] || '0', 10) || 0;
                    resolve({ status: res.statusCode, length: cl, type: res.headers['content-type'] || '' });
                }
            );
            req.on('error', () => resolve({ status: 0, length: 0, type: '' }));
            req.on('timeout', () => {
                req.destroy();
                resolve({ status: 0, length: 0, type: '' });
            });
            req.end();
        } catch (_) {
            resolve({ status: 0, length: 0, type: '' });
        }
    });
}

function downloadBuffer(url, maxBytes) {
    return new Promise((resolve, reject) => {
        const lib = url.startsWith('https') ? https : http;
        const req = lib.get(
            url,
            {
                timeout: 300000,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    Accept: '*/*',
                },
            },
            (res) => {
                if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
                    res.resume();
                    return downloadBuffer(res.headers.location, maxBytes).then(resolve, reject);
                }
                if (res.statusCode !== 200 && res.statusCode !== 206) {
                    res.resume();
                    return reject(new Error(`HTTP ${res.statusCode}`));
                }
                const chunks = [];
                let total = 0;
                res.on('data', (c) => {
                    chunks.push(c);
                    total += c.length;
                    if (maxBytes && total > maxBytes) {
                        req.destroy();
                        reject(new Error(`File too large (> ${formatBytes(maxBytes)})`));
                    }
                });
                res.on('end', () => resolve(Buffer.concat(chunks)));
                res.on('error', reject);
            }
        );
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Download timeout'));
        });
        req.on('error', reject);
    });
}

// ============================================
// ===== SINHALASUB: Show Qualities =====
// ============================================
async function showQualities({ conn, mek, from, reply, item }) {
    const loading = await reply(`🎬 ${fancy.italic('Loading qualities...')}`);

    try {
        const details = await fetchDl(item.url);
        const title = details.title || item.title || 'Movie';
        const thumb = details.thumbnail || item.thumbnail || null;
        const qualities = buildQualityList(details.links);

        if (!qualities.length) {
            return reply(`❌ ${fancy.bold('Downloadable links not found.')}\n💡 ${fancy.italic('Try another movie.')}`);
        }

        for (const q of qualities) {
            const h = await headContentLength(q.url);
            q.bytes = h.length || 0;
            q.sizeText = q.bytes ? formatBytes(q.bytes) : q.label;
        }

        setPending(from, {
            type: 'quality',
            title,
            thumb,
            qualities,
            pageUrl: item.url,
        });

        const prefix = config.PREFIX || '.';
        let list = `🎬 ${fancy.bold(String(title).slice(0, 40))}

⭐ ${fancy.doubleStruck(details.rating || 'N/A')}

📥 ${fancy.bold('Choose Quality:')}\n`;

        qualities.forEach((q, i) => {
            const tooBig = q.bytes > MAX_SEND_BYTES;
            list += `${fancy.doubleStruck(String(i + 1))}. ${fancy.bold(q.label)}  ·  ${fancy.doubleStruck(q.sizeText)}${tooBig ? '  ⚠️ >2GB' : ''}\n`;
        });

        list += `
👇 ${fancy.bold(prefix + 'ssub <number>')}
⏳ ${fancy.italic('3 min')}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        if (thumb && /^https?:\/\//i.test(thumb)) {
            try {
                await conn.sendMessage(
                    from,
                    { image: { url: thumb }, caption: list },
                    { quoted: mek }
                );
                return;
            } catch (_) {}
        }
        await reply(list);

    } catch (err) {
        console.error('SSub quality error:', err.message);
        await reply(`❌ ${fancy.bold('Error:')} ${err.message}`);
    }
}

// ============================================
// ===== SINHALASUB: Download Quality =====
// ============================================
async function downloadQuality({ conn, mek, from, reply, quality, title, thumb }) {
    const loading = await reply(`📥 ${fancy.italic('Preparing...')}
🎬 ${fancy.bold(quality.label)}
📦 ${fancy.doubleStruck(quality.sizeText || '')}`);

    try {
        let bytes = quality.bytes || 0;
        if (!bytes) {
            const h = await headContentLength(quality.url);
            bytes = h.length || 0;
        }

        if (bytes > MAX_SEND_BYTES) {
            return reply(`❌ ${fancy.bold('File exceeds 2GB limit')}

📦 ${fancy.bold('Size:')} ${fancy.doubleStruck(formatBytes(bytes))}
📱 ${fancy.bold('Max:')} 2 GB

💡 ${fancy.italic('Try a lower quality.')}`);
        }

        const sizeText = bytes ? formatBytes(bytes) : quality.sizeText || '';
        const caption = `🎬 ${fancy.bold('SINHALASUB')}

📌 ${fancy.bold('Title')}   ›  ${fancy.italic(String(title).slice(0, 60))}
🎥 ${fancy.bold('Quality')} ›  ${fancy.bold(quality.label)}
📦 ${fancy.bold('Size')}    ›  ${fancy.doubleStruck(sizeText)}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

        const fileName = (String(title).replace(/[\/\\:*?"<>|]/g, '').slice(0, 40) || 'movie') + '.mp4';

        await conn.sendMessage(from, {
            text: `⬆️ ${fancy.italic('Uploading...')}
📦 ${fancy.doubleStruck(sizeText)}
⏳ ${fancy.italic('Please wait')}`,
            edit: loading.key
        }).catch(() => {});

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        if (thumb && /^https?:\/\//i.test(thumb)) {
            await conn.sendMessage(
                from,
                { image: { url: thumb }, caption },
                { quoted: mek }
            ).catch(() => reply(caption));
        } else {
            await reply(caption);
        }

        try {
            await conn.sendMessage(
                from,
                {
                    document: { url: quality.url },
                    mimetype: 'video/mp4',
                    fileName,
                    caption: `🎬 ${fancy.bold(quality.label)} · ${fancy.doubleStruck(sizeText)}`,
                },
                { quoted: mek }
            );
            return;
        } catch (e1) {
            console.error('SSub URL document fail:', e1.message);
        }

        const statusMsg = await reply(`🔄 ${fancy.italic('Fallback download...')}`);

        const buffer = await downloadBuffer(quality.url, MAX_SEND_BYTES + 10 * 1024 * 1024);
        if (!buffer || buffer.length < 10000) {
            throw new Error('Downloaded file empty / invalid');
        }

        await conn.sendMessage(from, { delete: statusMsg.key }).catch(() => {});

        await conn.sendMessage(
            from,
            {
                document: buffer,
                mimetype: 'video/mp4',
                fileName,
                caption: `🎬 ${fancy.bold(quality.label)} · ${fancy.doubleStruck(formatBytes(buffer.length))}`,
            },
            { quoted: mek }
        );

    } catch (err) {
        console.error('SSub download error:', err.message);
        await reply(`❌ ${fancy.bold('Download failed')}

\`${err.message}\`

💡 ${fancy.italic('Try again or choose a different quality.')}`);
    }
}

// ============================================
// ===== COMMAND 1: .FAKEF (ZETA MD) =====
// ============================================
cmd({
    pattern: 'fakeff',
    alias: ['ffake', 'fakef'],
    desc: 'Generate fake Free Fire lobby image',
    category: 'fun',
    react: '🔫',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';

        // Check if username provided
        if (!args.length) {
            return reply(`🔫 *𝑭𝑨𝑲𝑬 𝑭𝑭 𝑳𝑶𝑩𝑩𝒀*

❌ *Usage:*
${prefix}fakef <username>

📌 *Example:*
${prefix}fakef ZETA

⚡ Powered by ZETA MD`);
        }

        // Get username (max 20 characters)
        const username = args.join(' ').trim().slice(0, 20);
        if (!username) {
            return reply(`❌ *Username එකක් දෙන්න.*
💡 ${prefix}fakef YourName`);
        }

        // Show loading
        const loadingMsg = await reply(`🔫 *𝑮𝑬𝑵𝑬𝑹𝑨𝑻𝑰𝑵𝑮...*

👤 *Name* › ${fancy.doubleStruck(username)}
⏳ *Status* › ⏳ Processing...

⚡ Powered by ZETA MD`);

        // Call API
        const res = await axios.get(FF_API_URL, {
            params: {
                username: username,
                apitoken: FF_API_TOKEN,
            },
            responseType: 'arraybuffer',
            timeout: 45000,
            validateStatus: () => true,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                Accept: 'image/jpeg,image/*,*/*',
            },
        });

        const ct = String(res.headers?.['content-type'] || '').toLowerCase();
        const buffer = Buffer.from(res.data || []);

        // Fast validation
        if (res.status !== 200 || buffer.length < 1000) {
            let err = `HTTP ${res.status}`;
            try {
                const j = JSON.parse(buffer.toString('utf8'));
                err = j.message || j.error || err;
            } catch (_) {}
            throw new Error(err);
        }

        if (ct.includes('application/json') || ct.includes('text/html')) {
            let err = 'API error';
            try {
                const j = JSON.parse(buffer.toString('utf8'));
                err = j.message || j.error || err;
            } catch (_) {}
            throw new Error(err);
        }

        const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8;
        const isPng = buffer[0] === 0x89 && buffer[1] === 0x50;
        if (!isJpeg && !isPng && !ct.includes('image')) {
            throw new Error('Invalid image response');
        }

        // Delete loading message
        await conn.sendMessage(from, { delete: loadingMsg.key }).catch(() => {});

        // Send image with clean caption
        const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);
        
        await conn.sendMessage(
            from,
            {
                image: buffer,
                caption: `🔫 *𝑭𝑨𝑲𝑬 𝑭𝑭 𝑳𝑶𝑩𝑩𝒀*

👤 *Name* › ${fancy.doubleStruck(username)}
📦 *Size* › ${fancy.doubleStruck(sizeMB + ' MB')}
🤖 *Bot*  › ${fancy.boldItalic('𝐙𝐄𝐓𝐀 𝐌𝐃')}

⚡ Powered by ZETA MD
🚀 Fast • Smart • Powerful`,
                mimetype: isPng ? 'image/png' : 'image/jpeg',
                contextInfo: {
                    forwardingScore: 999,
                    isForwarded: true,
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: '120363184478475541@newsletter',
                        newsletterName: 'ZETA MD',
                        serverMessageId: -1
                    }
                }
            },
            { quoted: mek }
        );

    } catch (error) {
        console.error('❌ FAKEF ERROR:', error);
        
        // Fast error response
        await conn.sendMessage(from, {
            text: `❌ *𝑮𝑬𝑵𝑬𝑹𝑨𝑻𝑰𝑶𝑵 𝑭𝑨𝑰𝑳𝑬𝑫*

📝 *Error:* ${error.message}

💡 *Tips:*
• Try again later
• Check username spelling
• Make sure username is not empty

⚡ Powered by ZETA MD`,
            edit: loadingMsg?.key
        }).catch(() => {});
    }
});

// ============================================
// ===== COMMAND 2: .SSUB (SINHALASUB) =====
// ============================================
cmd({
    pattern: 'ssub',
    desc: 'Search & download SinhalaSub movies',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';

        // ===== Number Reply (Quality/Selection) =====
        if (args.length === 1 && /^\d+$/.test(args[0])) {
            const idx = parseInt(args[0], 10) - 1;
            const state = pending.get(from);

            if (state?.type === 'quality') {
                if (idx < 0 || idx >= state.qualities.length) {
                    return reply(`❌ ${fancy.bold('Choose')} ${fancy.doubleStruck('1')}–${fancy.doubleStruck(String(state.qualities.length))}.`);
                }
                const q = state.qualities[idx];
                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);
                return downloadQuality({ conn, mek, from, reply, quality: q, title: state.title, thumb: state.thumb });
            }

            if (state?.type === 'search') {
                if (idx < 0 || idx >= state.results.length) {
                    return reply(`❌ ${fancy.bold('Choose')} ${fancy.doubleStruck('1')}–${fancy.doubleStruck(String(state.results.length))}.`);
                }
                const item = state.results[idx];
                return showQualities({ conn, mek, from, reply, item });
            }

            return reply(`❌ ${fancy.bold('No active search.')}\n💡 ${fancy.italic(prefix + 'ssub <movie name>')}`);
        }

        // ===== No args =====
        if (!args.length) {
            return reply(`🎬 ${fancy.bold('SINHALASUB')}

${fancy.bold('Usage:')}
${fancy.bold(prefix + 'ssub <movie name>')}
${fancy.bold(prefix + 'ssub <number>')}

${fancy.bold('Example:')}
${fancy.italic(prefix + 'ssub bad newz')}
${fancy.doubleStruck(prefix + 'ssub 1')}
${fancy.bold(prefix + 'ssub 2')}

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ===== URL Direct =====
        const query = args.join(' ').trim();
        const direct = extractUrl(query);
        if (direct) {
            return showQualities({
                conn,
                mek,
                from,
                reply,
                item: { title: 'SinhalaSub', url: direct, thumbnail: null }
            });
        }

        // ===== Search =====
        const loading = await reply(`🔍 ${fancy.italic('Searching...')}\n📝 ${fancy.bold(query)}`);

        try {
            const cleaned = await searchMovies(query);
            if (!cleaned.length) {
                return reply(`❌ ${fancy.bold('No results found.')}\n💡 ${fancy.italic('Try another keyword.')}`);
            }

            setPending(from, { type: 'search', results: cleaned });

            let list = `🎬 ${fancy.bold('SINHALASUB')}

🔎 ${fancy.bold(query.slice(0, 40))}
📦 ${fancy.doubleStruck(String(cleaned.length))} ${fancy.bold('results')}

`;

            cleaned.forEach((item) => {
                list += `${fancy.doubleStruck(String(item.index))}. ${fancy.bold(String(item.title).slice(0, 48))}\n`;
            });

            list += `
👇 ${fancy.bold(prefix + 'ssub <number>')}
⏳ ${fancy.italic('3 min')}

⚡ ${fancy.italic('Powered by ZETA MD')}`;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            if (cleaned[0].thumbnail) {
                try {
                    await conn.sendMessage(
                        from,
                        { image: { url: cleaned[0].thumbnail }, caption: list },
                        { quoted: mek }
                    );
                    return;
                } catch (_) {}
            }
            await reply(list);

        } catch (err) {
            console.error('SSub search error:', err.message);
            await reply(`❌ ${fancy.bold('Search Failed')}\n\n\`${err.message}\``);
        }

    } catch (error) {
        console.error('❌ SSUB ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});

// ============================================
// ===== COMMAND 3: .LLAMA (Llama 4 AI) =====
// ============================================
cmd({
    pattern: 'llama',
    desc: 'Chat with Llama 4 AI',
    category: 'ai',
    react: '🦙',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== No query =====
        if (!query) {
            return reply(`🦙 ${fancy.bold('LLAMA 4')}

${fancy.bold('Usage:')}
${fancy.bold(prefix + 'llama <your question>')}

${fancy.bold('Example:')}
${fancy.italic(prefix + 'llama hi who are you')}
${fancy.italic(prefix + 'llama write a poem')}
${fancy.italic(prefix + 'llama explain AI')}

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ===== React and loading =====
        await conn.sendMessage(from, { react: { text: '🦙', key: mek.key } }).catch(() => {});
        
        const loading = await reply(`🦙 ${fancy.italic('Llama 4 thinking...')}
📝 ${fancy.bold(query)}`);

        // ===== Call API =====
        const res = await axios.get(LLAMA_API_URL, {
            params: {
                q: query,
                apitoken: LLAMA_API_TOKEN,
            },
            timeout: 60000,
            validateStatus: () => true,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
        });

        // ===== Check response =====
        if (res.status !== 200 || !res.data) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = res.data;
        if (data.success === false || data.status === false) {
            throw new Error(data.message || data.error || 'API error');
        }

        const result = data.result || data.data || data;
        const answer = (typeof result === 'object'
            ? result.response || result.reply || result.text || result.message
            : null) ||
            data.response ||
            data.reply ||
            (typeof data.result === 'string' ? data.result : null);

        if (!answer || !String(answer).trim()) {
            throw new Error('Empty response from Llama 4');
        }

        const model = (typeof result === 'object' && result.model) || 'Llama 4 Scout 17B';

        // ===== Format response =====
        let responseText = `🦙 ${fancy.bold('LLAMA 4')}

${fancy.bold(answer.trim())}

🤖 ${fancy.bold('Model')} › ${fancy.doubleStruck(model)}
⚡ ${fancy.italic('Powered by ZETA MD')}`;

        // ===== Send response =====
        try {
            await conn.sendMessage(from, { text: responseText, edit: loading.key });
        } catch (_) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(responseText);
        }

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

    } catch (error) {
        console.error('❌ LLAMA ERROR:', error);
        
        const errText = `❌ ${fancy.bold('Llama 4 failed')}

\`${error.message}\`

💡 ${fancy.italic('Try again later')}
⚡ ${fancy.italic('Powered by ZETA MD')}`;

        try {
            await conn.sendMessage(from, { text: errText, edit: loading?.key });
        } catch (_) {
            await reply(errText);
        }
        
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
    }
});
