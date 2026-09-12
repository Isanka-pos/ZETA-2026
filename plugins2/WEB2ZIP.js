// plugins/web2zip.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const API_URL = 'https://sasa-dev-api.xyz/api/tools/web2zip';

// ============================================
// ===== OWNER CHECK (FALLBACK ONLY) =====
// ============================================
function getOwnerNumbers() {
    const owners = [];

    if (config.OWNER_NUMBERS) {
        if (Array.isArray(config.OWNER_NUMBERS)) {
            owners.push(...config.OWNER_NUMBERS);
        } else if (typeof config.OWNER_NUMBERS === 'string') {
            owners.push(...config.OWNER_NUMBERS.split(',').map(n => n.trim()));
        }
    }

    if (config.OWNER) {
        if (Array.isArray(config.OWNER)) {
            owners.push(...config.OWNER);
        } else if (typeof config.OWNER === 'string') {
            owners.push(config.OWNER);
        }
    }

    if (config.OWNER_NUMBER) owners.push(config.OWNER_NUMBER);
    if (config.OWNER_LID) owners.push(config.OWNER_LID);

    return owners
        .filter(Boolean)
        .map(n => String(n).replace(/\D/g, ''))
        .filter(n => n.length > 0);
}

function isOwnerFallback(sender) {
    if (!sender) return false;
    const senderNumber = String(sender).replace(/\D/g, '');
    const owners = getOwnerNumbers();
    if (owners.length === 0) {
        console.warn('⚠️ No owner numbers configured in config.js');
        return false;
    }
    return owners.some(owner => senderNumber === owner);
}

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
        return text.split('').map(c => map[c] || c).join('');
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
        return text.split('').map(c => map[c] || c).join('');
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
        return text.split('').map(c => map[c] || c).join('');
    },
    mono: (text) => `\`${text}\``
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
    return /^https?:\/\/[^\s]+\.[^\s]+/i.test(url);
}

function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

function humanSize(bytes) {
    if (!bytes || isNaN(bytes)) return 'unknown';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < units.length - 1) {
        n /= 1024;
        i++;
    }
    return `${n.toFixed(2)} ${units[i]}`;
}

function safeHostname(url) {
    try {
        return new URL(url).hostname.replace(/[^a-z0-9.-]/gi, '_');
    } catch {
        return 'site';
    }
}

// ============================================
// ===== CALL WEB2ZIP API =====
// ============================================
async function fetchZip(targetUrl) {
    const url = `${API_URL}?apikey=${API_KEY}&url=${encodeURIComponent(targetUrl)}`;

    console.log('🗜️ Web2Zip API URL:', url);

    const res = await axios.get(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/json, application/zip, */*'
        },
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: 100 * 1024 * 1024, // 100MB cap
        maxBodyLength: 100 * 1024 * 1024
    });

    const contentType = String(res.headers['content-type'] || '').toLowerCase();
    console.log('📦 Content-Type:', contentType, '| Bytes:', res.data?.byteLength);

    // Case 1: API returned a raw ZIP
    if (contentType.includes('zip') || contentType.includes('octet-stream')) {
        return { type: 'zip', buffer: Buffer.from(res.data) };
    }

    // Case 2: API returned JSON (either a direct link or an error)
    try {
        const json = JSON.parse(Buffer.from(res.data).toString('utf8'));

        if (json.success === false || json.status === false) {
            throw new Error(json.message || 'API returned failure');
        }

        const downloadUrl =
            json.downloadUrl || json.download_url || json.url ||
            json.data?.downloadUrl || json.data?.url ||
            json.result?.downloadUrl || json.result?.url;

        if (downloadUrl) {
            return { type: 'link', url: downloadUrl };
        }

        throw new Error(json.message || 'No download URL in API response');
    } catch (e) {
        if (e.message && e.message !== 'Unexpected end of JSON input') throw e;
        // If parsing failed and it's not a zip, treat the raw bytes as the zip
        return { type: 'zip', buffer: Buffer.from(res.data) };
    }
}

// ============================================
// ===== MAIN COMMAND: .web2zip (OWNER ONLY) =====
// ============================================
cmd({
    pattern: 'web2zip',
    desc: 'Download a website as a ZIP file (Owner only)',
    category: 'owner',
    react: '🗜️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isOwner: ctxIsOwner }) => {

    let tempPath = null;

    try {
        const prefix = config.PREFIX || '';

        // ============================================
        // ===== OWNER VERIFICATION =====
        // ============================================
        const ownerCheck = (typeof ctxIsOwner === 'boolean')
            ? ctxIsOwner
            : isOwnerFallback(sender);

        if (!ownerCheck) {
            return reply(`🔒 **${fancy.bold('OWNER ONLY COMMAND')}**

❌ ඔබට මෙම command එක භාවිතා කිරීමට අවසර නැත.

💡 මෙය bot එක දාගෙන ඉන්න number එකට (owner) පමණක් වන command එකකි.

${fancy.italic('Powered by ZETA MD')}`);
        }

        console.log(`✅ Owner verified: ${sender}`);

        // ============================================
        // ===== COLLECT INPUT =====
        // ============================================
        let inputText = args.join(' ').trim();

        if (!inputText && m.quoted) {
            inputText = m.quoted.text || m.quoted.caption || m.quoted.body || '';
        }

        if (!inputText) {
            return reply(`🗜️ **${fancy.bold('WEBSITE TO ZIP')}** 🔒

${fancy.bold('🔒 Owner Only Command')}

${fancy.bold('Usage:')}
${fancy.mono(`${prefix}web2zip <website_url>`)}

${fancy.bold('Example:')}
${fancy.mono(`${prefix}web2zip https://example.com`)}

${fancy.bold('What it does:')}
• Fetches the website's source files
• Packs them into a .zip archive
• Sends the .zip back to you here

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== EXTRACT + VALIDATE URL =====
        // ============================================
        const targetUrl = extractUrl(inputText);

        if (!targetUrl) {
            return reply(`❌ **${fancy.bold('No URL found')}**

${fancy.bold('Please provide a valid website URL:')}
${fancy.mono(`${prefix}web2zip https://example.com`)}`);
        }

        if (!validateUrl(targetUrl)) {
            return reply(`❌ **${fancy.bold('Invalid URL format')}**

${fancy.bold('Must start with http:// or https://')}
${fancy.mono('Example: https://example.com')}`);
        }

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`🗜️ **${fancy.bold('PACKING WEBSITE')}** 🔒

🌐 ${fancy.bold('URL')}: ${fancy.italic(truncate(targetUrl, 50))}

⏳ ${fancy.italic('Fetching and zipping... this may take a while.')}`);

        // ============================================
        // ===== CALL API =====
        // ============================================
        const startTime = Date.now();
        const result = await fetchZip(targetUrl);

        let zipBuffer = null;

        if (result.type === 'zip') {
            zipBuffer = result.buffer;
        } else if (result.type === 'link') {
            // Download the actual zip from the returned link
            const dl = await axios.get(result.url, {
                responseType: 'arraybuffer',
                timeout: 120000,
                maxContentLength: 100 * 1024 * 1024,
                maxBodyLength: 100 * 1024 * 1024
            });
            zipBuffer = Buffer.from(dl.data);
        }

        if (!zipBuffer || zipBuffer.length === 0) {
            throw new Error('Empty ZIP received from API');
        }

        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

        // ============================================
        // ===== SAVE TO TEMP =====
        // ============================================
        const host = safeHostname(targetUrl);
        const filename = `${host}-${Date.now()}.zip`;
        tempPath = path.join(__dirname, '..', 'temp', filename);

        const tempDir = path.dirname(tempPath);
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        fs.writeFileSync(tempPath, zipBuffer);

        // ============================================
        // ===== DELETE LOADING + SEND ZIP =====
        // ============================================
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        await conn.sendMessage(from, {
            document: fs.readFileSync(tempPath),
            mimetype: 'application/zip',
            fileName: filename,
            caption: `✅ **${fancy.bold('WEBSITE ZIPPED')}**

🌐 ${fancy.bold('URL')}: ${fancy.italic(truncate(targetUrl, 50))}
📦 ${fancy.bold('File')}: ${fancy.italic(filename)}
💾 ${fancy.bold('Size')}: ${fancy.doubleStruck(humanSize(zipBuffer.length))}
⏱️ ${fancy.bold('Time')}: ${fancy.doubleStruck(elapsed + 's')}

⚡ ${fancy.italic('Powered by ZETA MD')}`
        }, { quoted: mek });

        await conn.sendMessage(from, {
            react: { text: '✅', key: mek.key }
        }).catch(() => {});

    } catch (error) {
        console.error('❌ WEB2ZIP ERROR:', error);

        let errMsg = error.message || 'Unknown error';

        if (error.response) {
            errMsg = `API Error ${error.response.status}`;
            try {
                const body = JSON.parse(Buffer.from(error.response.data).toString('utf8'));
                if (body?.message) errMsg += `: ${body.message}`;
            } catch { /* ignore */ }
        }

        await reply(`❌ **${fancy.bold('Failed to zip website')}**

\`${errMsg}\`

💡 **${fancy.bold('Tips:')}**
• ${fancy.italic('Make sure the URL is reachable publicly')}
• ${fancy.italic('Some sites block automated fetchers')}
• ${fancy.italic('Very large sites may exceed the size limit')}

⚡ ${fancy.italic('Powered by ZETA MD')}`).catch(() => {});

    } finally {
        // ============================================
        // ===== CLEANUP TEMP FILE =====
        // ============================================
        if (tempPath && fs.existsSync(tempPath)) {
            try { fs.unlinkSync(tempPath); } catch (e) {
                console.warn('⚠️ Could not delete temp file:', e.message);
            }
        }
    }
});
