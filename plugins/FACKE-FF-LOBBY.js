// plugins/fakef.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ===== API Configuration =====
const API_URL = 'https://whiteshadow-x-api.onrender.com/api/tools/fake-ff';
const API_TOKEN = 'CkExxE';

// ===== WhatsApp Optimized Fancy Text =====
const fancy = {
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
    }
};

// ============================================
// 📝 COMMAND: .FAKEF (ZETA MD)
// ============================================
cmd({
    pattern: 'fakeff',
    alias: ['', '', '', ''],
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
        const res = await axios.get(API_URL, {
            params: {
                username: username,
                apitoken: API_TOKEN,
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
