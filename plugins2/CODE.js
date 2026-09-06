// plugins/code.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'wxa_f_0b5046af50';
const API_URL = 'https://apix.wolvarex.com/api/ai/code';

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
    },
    mono: (text) => `\`${text}\``,
    code: (text) => {
        // Clean code - remove any markdown code blocks
        let cleaned = text.replace(/^```\w*\n?/, '').replace(/\n?```$/, '');
        // Return as code block with language
        return `\`\`\`\n${cleaned}\n\`\`\``;
    }
};

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function generateCode(prompt) {
    try {
        const url = `${API_URL}?key=${API_KEY}`;
        console.log('Code API URL:', url);
        
        const res = await axios.post(url, {
            prompt: prompt
        }, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        console.log('API Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'API returned error');
        }

        return {
            success: true,
            code: res.data.code || '',
            language: res.data.language || 'unknown',
            provider: res.data.provider || 'WOLF TECH',
            creator: res.data.creator || 'Silent Wolf',
            poweredBy: res.data.powered_by || 'Apix'
        };

    } catch (error) {
        console.error('Code API error:', error);
        throw new Error(`Code generation failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function cleanCode(code) {
    // Remove markdown code block markers if present
    let cleaned = code.replace(/^```\w*\n?/, '').replace(/\n?```$/, '');
    return cleaned.trim();
}

function getLanguageIcon(language) {
    const icons = {
        'python': '🐍',
        'javascript': '🟨',
        'java': '☕',
        'cpp': '⚙️',
        'c': '🔧',
        'php': '🐘',
        'ruby': '💎',
        'go': '🐹',
        'rust': '🦀',
        'sql': '🗄️',
        'html': '🌐',
        'css': '🎨',
        'json': '📦',
        'typescript': '💙',
        'swift': '🍎',
        'kotlin': '📱',
        'unknown': '💻'
    };
    return icons[language.toLowerCase()] || '💻';
}

function formatResponse(data) {
    const { code, language, provider, creator, poweredBy } = data;
    
    // Clean the code
    const cleanCodeText = cleanCode(code);
    const langIcon = getLanguageIcon(language);
    
    // Count lines and characters
    const lines = cleanCodeText.split('\n').length;
    const chars = cleanCodeText.length;
    
    // Extract title from code (first line of explanation)
    const titleMatch = code.match(/^Here is a[^\n]*/i);
    const title = titleMatch ? titleMatch[0] : 'Code Generated';
    
    // Build response
    let response = `💻 **${fancy.bold('CODE GENERATED')}**\n\n`;
    
    // Header with creator info (normal font)
    response += `┌─────────────────────────────────────\n`;
    response += `│ 👤 Creator   : ${creator}\n`;
    response += `│ 🏢 Provider  : ${provider}\n`;
    response += `│ ⚡ Powered   : ${poweredBy}\n`;
    response += `└─────────────────────────────────────\n\n`;
    
    // Code info (normal font)
    response += `📋 **Code Info**\n`;
    response += `┌─────────────────────────────────────\n`;
    response += `│ ${langIcon} Language  : ${language}\n`;
    response += `│ 📄 Lines      : ${lines}\n`;
    response += `│ 📏 Characters : ${chars}\n`;
    response += `└─────────────────────────────────────\n\n`;
    
    // Code - using code block with normal font
    response += `📄 **Code**\n`;
    response += `┌─────────────────────────────────────\n`;
    response += fancy.code(cleanCodeText);
    response += `└─────────────────────────────────────\n\n`;
    
    // Footer
    response += `💡 Use this code in your project\n`;
    response += `⚡ Powered by ZETA MD`;
    
    return response;
}

// ============================================
// ===== MAIN COMMAND: .code =====
// ============================================

cmd({
    pattern: 'code',
    desc: 'Generate code using Wolvarex AI',
    category: 'ai',
    react: '💻',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`💻 *CODE GENERATOR AI { Zeta }*

*Usage:*
${prefix}code <programming task>
*Examples:*
${prefix}code Write a Python function to reverse a string
${prefix}code Create a JavaScript function to add two numbers
${prefix}code Write HTML for a login form

*Features:*
🧠 Powered by Wolvarex AI
📝 Generates code with explanations
🔍 Detects programming language
⚡ Fast responses

Powered by ZETA MD`);
        }

        // ============================================
        // ===== GENERATE CODE =====
        // ============================================
        const loading = await reply(`💻 Generating code...\n📝 ${query.slice(0, 50)}${query.length > 50 ? '...' : ''}\n⏳ Please wait...`);

        try {
            const result = await generateCode(query);
            
            if (!result.success || !result.code) {
                return reply(`❌ Failed to generate code\n\nPlease try again.`);
            }

            // Format response
            const finalMessage = formatResponse(result);

            // Send response
            try {
                await conn.sendMessage(from, {
                    text: finalMessage,
                    edit: loading.key
                });
            } catch (_) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                
                // Split if too long
                if (finalMessage.length > 4096) {
                    const parts = finalMessage.match(/[\s\S]{1,4000}/g) || [];
                    for (const part of parts) {
                        await reply(part);
                    }
                } else {
                    await reply(finalMessage);
                }
            }

            // Send success reaction
            await conn.sendMessage(from, {
                react: { text: '✅', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('❌ CODE ERROR:', error);
            
            const errMsg = `❌ Code Generation Error

\`${error.message}\`

💡 Tips:
• Try a different programming task
• Make sure your request is clear
• The API may be temporarily busy

⚡ Powered by ZETA MD`;

            try {
                await conn.sendMessage(from, {
                    text: errMsg,
                    edit: loading?.key
                });
            } catch (_) {
                await reply(errMsg);
            }
        }

    } catch (error) {
        console.error('❌ CODE ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
