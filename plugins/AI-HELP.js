// plugins/hashu_ai.js

const { cmd } = require('../command');
const axios = require('axios');

// ===== API Configuration =====
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const BASE_URL = 'https://hashu-apis-production.up.railway.app/api/ai';

// ===== Fancy Text Functions =====
const fancyText = {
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
            '0': '𝟘', '1': '𝟙', '2': '𝟚', '3': '𝟛', '4': '𝟜',
            '5': '𝟝', '6': '𝟞', '7': '𝟟', '8': '𝟠', '9': '𝟡',
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼',
            'F': '𝔽', 'G': '𝔾', 'H': 'ℍ', 'I': '𝕀', 'J': '𝕁',
            'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ', 'O': '𝕆',
            'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋',
            'U': '𝕌', 'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ'
        };
        return text.split('').map(char => map[char] || char).join('');
    }
};

// ===== Helper function to call API =====
const callHashuAPI = async (endpoint, text) => {
    try {
        const url = `${BASE_URL}/${endpoint}?apiKey=${API_KEY}&text=${encodeURIComponent(text)}`;
        const response = await axios.get(url, { timeout: 30000 });
        return response.data;
    } catch (error) {
        console.error(`❌ API ERROR (${endpoint}):`, error.message);
        return null;
    }
};

// ============================================
// 📝 COMMAND 1: .COMPLIMENT
// ============================================
cmd({
    pattern: 'compliment',
    desc: 'Get a nice compliment from AI',
    category: 'fun',
    react: '💖',
    filename: __filename
},
async (conn, mek, m, { from, reply, sender, args }) => {

    try {
        // Show typing indicator
        await conn.sendPresenceUpdate('composing', from);
        await new Promise(resolve => setTimeout(resolve, 500));

        // Get the text for compliment
        let text = args.join(' ');
        if (!text) {
            // If no text provided, use sender's name
            text = sender?.name || sender?.pushName || 'friend';
        }

        // Call API
        const result = await callHashuAPI('compliment', text);
        
        if (!result || !result.success) {
            return reply(`╔══════✧• ${fancyText.boldItalic('💖 𝑪𝑶𝑴𝑷𝑳𝑰𝑴𝑬𝑵𝑻')} •✧══════╗
┊
┊  ❌ ${fancyText.boldItalic('Failed to get compliment')}
┊  ${fancyText.boldItalic('Please try again later')}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ⚡ ${fancyText.boldItalic('Powered by')} ${fancyText.doubleStruck('𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`);
        }

        const compliment = result.results?.compliment || 'You are amazing! ✨';
        const mode = result.results?.mode || 'AI Generated';

        // Send fancy response
        await reply(`╔══════✧• ${fancyText.boldItalic('💖 𝑪𝑶𝑴𝑷𝑳𝑰𝑴𝑬𝑵𝑻')} •✧══════╗
┊
┊  ${fancyText.boldItalic('『 🎯 』𝑭𝒐𝒓')}
┊  👤 ${fancyText.doubleStruck(text)}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ${fancyText.boldItalic('『 💝 』𝑪𝒐𝒎𝒑𝒍𝒊𝒎𝒆𝒏𝒕')}
┊  ✨ ${fancyText.boldItalic(compliment)}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  📊 ${fancyText.boldItalic('Mode')} : ${fancyText.doubleStruck(mode)}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ⚡ ${fancyText.boldItalic('Powered by')} ${fancyText.doubleStruck('𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`);

    } catch (error) {
        console.error('❌ COMPLIMENT ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// 📝 COMMAND 2: .AIHELP
// ============================================
cmd({
    pattern: 'aihelp',
    desc: 'Show Hashu AI commands info',
    category: 'ai',
    react: '🆘',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        await reply(`╔══════✧• ${fancyText.boldItalic('💖 𝒁𝑬𝑻𝑨 𝑨𝑰 𝑯𝑬𝑳𝑷')} •✧══════╗
┊
┊  ${fancyText.boldItalic('『 📋 』𝑨𝒗𝒂𝒊𝒍𝒂𝒃𝒍𝒆 𝑪𝒐𝒎𝒎𝒂𝒏𝒅𝒔')}
┊
┊  💖 ${fancyText.boldItalic('.compliment [name]')}
┊     ${fancyText.boldItalic('Get a nice compliment')}
┊     ${fancyText.boldItalic('Example: .compliment Sandun')}
┊
┊  🆘 ${fancyText.boldItalic('.aihelp')}
┊     ${fancyText.boldItalic('Show this help menu')}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ${fancyText.boldItalic('『 📌 』𝑬𝒙𝒂𝒎𝒑𝒍𝒆𝒔')}
┊  • ${fancyText.boldItalic('.compliment My best friend')}
┊  • ${fancyText.boldItalic('.compliment')} ${fancyText.boldItalic('(uses your name)')}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ${fancyText.boldItalic('『 💡 』𝑻𝒊𝒑')}
┊  ${fancyText.boldItalic('You can use this to make')}
┊  ${fancyText.boldItalic('someone\'s day better!')} 💝
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ⚡ ${fancyText.boldItalic('Powered by')} ${fancyText.doubleStruck('𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`);

    } catch (error) {
        console.error('❌ AI HELP ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});
