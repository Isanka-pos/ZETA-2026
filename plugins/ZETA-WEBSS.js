// plugins/webss.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ===== Bold Font Functions =====
const bold = {
    text: (text) => {
        const map = {
            'A': '𝐀', 'B': '𝐁', 'C': '𝐂', 'D': '𝐃', 'E': '𝐄', 'F': '𝐅', 'G': '𝐆',
            'H': '𝐇', 'I': '𝐈', 'J': '𝐉', 'K': '𝐊', 'L': '𝐋', 'M': '𝐌', 'N': '𝐍',
            'O': '𝐎', 'P': '𝐏', 'Q': '𝐐', 'R': '𝐑', 'S': '𝐒', 'T': '𝐓', 'U': '𝐔',
            'V': '𝐕', 'W': '𝐖', 'X': '𝐗', 'Y': '𝐘', 'Z': '𝐙',
            'a': '𝐚', 'b': '𝐛', 'c': '𝐜', 'd': '𝐝', 'e': '𝐞', 'f': '𝐟', 'g': '𝐠',
            'h': '𝐡', 'i': '𝐢', 'j': '𝐣', 'k': '𝐤', 'l': '𝐥', 'm': '𝐦', 'n': '𝐧',
            'o': '𝐨', 'p': '𝐩', 'q': '𝐪', 'r': '𝐫', 's': '𝐬', 't': '𝐭', 'u': '𝐮',
            'v': '𝐯', 'w': '𝐰', 'x': '𝐱', 'y': '𝐲', 'z': '𝐳',
            '0': '𝟎', '1': '𝟏', '2': '𝟐', '3': '𝟑', '4': '𝟒',
            '5': '𝟓', '6': '𝟔', '7': '𝟕', '8': '𝟖', '9': '𝟗'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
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
    },
    double: (text) => {
        const map = {
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾',
            'H': 'ℍ', 'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ',
            'O': '𝕆', 'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌',
            'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ',
            '0': '𝟘', '1': '𝟙', '2': '𝟚', '3': '𝟛', '4': '𝟜',
            '5': '𝟝', '6': '𝟞', '7': '𝟟', '8': '𝟠', '9': '𝟡'
        };
        return text.split('').map(char => map[char] || char).join('');
    }
};

// ===== API Configuration =====
const API_URL = 'https://whiteshadow-x-api.onrender.com/api/tools/webss';
const API_TOKEN = 'CkExxE';

// ===== Helper Functions =====
function normalizeUrl(input) {
    let u = String(input || '').trim();
    if (!u) return null;
    u = u.replace(/^[<\[]+|[>\]]+$/g, '');
    if (!/^https?:\/\//i.test(u)) {
        u = 'https://' + u;
    }
    try {
        const parsed = new URL(u);
        if (!['http:', 'https:'].includes(parsed.protocol)) return null;
        return parsed.href;
    } catch (_) {
        return null;
    }
}

// ============================================
// 📝 COMMAND: .WEBSS
// ============================================
cmd({
    pattern: 'webss',
    desc: 'Take website screenshot',
    category: 'tools',
    react: '📸',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';

        // ===== No URL =====
        if (!args.length) {
            return reply(`📸 ${bold.text('WEB SCREENSHOT')}

${bold.text('Usage:')}
${bold.text(prefix + 'webss <url>')}

${bold.text('Example:')}
${bold.italic(prefix + 'webss https://google.com')}
${bold.italic(prefix + 'webss github.com')}
${bold.italic(prefix + 'webss youtube.com')}

⚡ ${bold.italic('Powered by ZETA MD')}`);
        }

        // ===== Normalize URL =====
        const target = normalizeUrl(args.join(' ').trim());
        if (!target) {
            return reply(`❌ ${bold.text('Valid URL එකක් දෙන්න')}
💡 ${bold.italic(prefix + 'webss https://google.com')}`);
        }

        // ===== Show loading =====
        const loading = await reply(`📸 ${bold.italic('Screenshot ගනිමින්...')}
🔗 ${bold.text(target)}`);

        // ===== Call API =====
        const apiRes = await axios.get(API_URL, {
            params: {
                url: target,
                apitoken: API_TOKEN,
            },
            timeout: 60000,
            validateStatus: () => true,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
        });

        // ===== Check response =====
        if (apiRes.status !== 200 || !apiRes.data) {
            throw new Error(`API HTTP ${apiRes.status}`);
        }

        const data = apiRes.data;

        // ===== Check for error =====
        if (data.success === false || data.status === false) {
            throw new Error(data.message || data.error || 'API failed');
        }

        // ===== Get image URL =====
        const imgUrl = data.result_url ||
            data.download_url ||
            data.url ||
            data.result ||
            data.image ||
            data.screenshot ||
            null;

        if (!imgUrl || !/^https?:\/\//i.test(String(imgUrl))) {
            throw new Error('Screenshot image URL හොයාගන්න බැරි වුණා');
        }

        // ===== Delete loading =====
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        // ===== Prepare caption =====
        const caption = `📸 ${bold.text('WEB SCREENSHOT')}

🔗 ${bold.text('URL')} › ${bold.italic(target)}

⚡ ${bold.italic('Powered by ZETA MD')}`;

        // ===== Send image =====
        try {
            // Try sending via URL first
            await conn.sendMessage(
                from,
                { 
                    image: { url: imgUrl }, 
                    caption,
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
        } catch (e1) {
            // Fallback: Download buffer
            const imgRes = await axios.get(imgUrl, {
                responseType: 'arraybuffer',
                timeout: 30000,
                headers: { 
                    'User-Agent': 'Mozilla/5.0',
                    'Accept': 'image/*' 
                },
            });
            const buf = Buffer.from(imgRes.data || []);
            if (buf.length < 500) throw new Error('Image empty');
            
            await conn.sendMessage(
                from,
                { 
                    image: buf, 
                    caption,
                    mimetype: 'image/png',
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
        }

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

    } catch (error) {
        console.error('❌ WEBSS ERROR:', error);
        
        const errText = `❌ ${bold.text('Screenshot ගැනීම අසාර්ථකයි')}

\`${error.message}\`

💡 ${bold.italic('නැවත උත්සාහ කරන්න')}
⚡ ${bold.italic('Powered by ZETA MD')}`;

        try {
            await conn.sendMessage(from, { text: errText, edit: loading?.key });
        } catch (_) {
            await reply(errText);
        }
        
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
    }
});
