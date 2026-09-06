// plugins/about.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_URL = 'https://hashu-apis-production.up.railway.app/api/ai/bio';

// ============================================
// ===== BOLD SANS SERIF FONT (𝗔, 𝗕, 𝗖) =====
// ============================================
const bold = (text) => {
    const map = {
        'A': '𝗔', 'B': '𝗕', 'C': '𝗖', 'D': '𝗗', 'E': '𝗘', 'F': '𝗙', 'G': '𝗚',
        'H': '𝗛', 'I': '𝗜', 'J': '𝗝', 'K': '𝗞', 'L': '𝗟', 'M': '𝗠', 'N': '𝗡',
        'O': '𝗢', 'P': '𝗣', 'Q': '𝗤', 'R': '𝗥', 'S': '𝗦', 'T': '𝗧', 'U': '𝗨',
        'V': '𝗩', 'W': '𝗪', 'X': '𝗫', 'Y': '𝗬', 'Z': '𝗭',
        'a': '𝗮', 'b': '𝗯', 'c': '𝗰', 'd': '𝗱', 'e': '𝗲', 'f': '𝗳', 'g': '𝗴',
        'h': '𝗵', 'i': '𝗶', 'j': '𝗷', 'k': '𝗸', 'l': '𝗹', 'm': '𝗺', 'n': '𝗻',
        'o': '𝗼', 'p': '𝗽', 'q': '𝗾', 'r': '𝗿', 's': '𝘀', 't': '𝘁', 'u': '𝘂',
        'v': '𝘃', 'w': '𝘄', 'x': '𝘅', 'y': '𝘆', 'z': '𝘇'
    };
    return text.split('').map(char => map[char] || char).join('');
};

// ============================================
// ===== API FUNCTION =====
// ============================================

async function generateBio(text) {
    try {
        const url = `${API_URL}?apiKey=${API_KEY}&text=${encodeURIComponent(text)}`;
        console.log('Bio API URL:', url);
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('Bio Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.success) {
            throw new Error(res.data?.message || 'API returned error');
        }

        return {
            success: true,
            keywords: res.data.results?.keywords || text,
            bio: res.data.results?.bio || '',
            mode: res.data.results?.mode || '',
            creator: res.data.creator || 'YOUR-MD'
        };
    } catch (error) {
        console.error('Bio API error:', error);
        throw new Error(`Bio generation failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function formatBio(data) {
    const { keywords, bio, mode, creator } = data;
    
    let response = `👤 ${bold('BIO GENERATOR')}\n\n`;
    
    response += `${bold('📌 Keyword')} : ${bold(keywords)}\n`;
    response += `${bold('👤 Creator')} : ${bold(creator)}\n`;
    response += `${bold('📊 Mode')}   : ${bold(mode || 'Standard')}\n\n`;
    
    response += `${bold('📝 Bio')}\n`;
    response += `${bold(bio)}\n\n`;
    
    response += `${bold('💡 Powered by ZETA MD')}`;
    
    return response;
}

// ============================================
// ===== MAIN COMMAND: .about =====
// ============================================

cmd({
    pattern: 'about',
    desc: 'Generate bio using HasHu AI',
    category: 'fun',
    react: '👤',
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
            return reply(`👤 ${bold('BIO GENERATOR')}

${bold('Usage:')}
${bold(`${prefix}about <keyword>`)}

${bold('Examples:')}
${bold(`${prefix}about Coder`)}
${bold(`${prefix}about Developer`)}
${bold(`${prefix}about Designer`)}
${bold(`${prefix}about Gamer`)}

${bold('Features:')}
✨ ${bold('AI generated bio')}
📝 ${bold('Professional & creative')}
⚡ ${bold('Fast generation')}

${bold('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== GENERATE BIO =====
        // ============================================
        const loading = await reply(`👤 ${bold('Generating bio...')}\n📌 ${bold(query)}\n⏳ ${bold('Please wait...')}`);

        try {
            const result = await generateBio(query);
            
            if (!result.success || !result.bio) {
                return reply(`❌ ${bold('Failed to generate bio')}\n\n${bold('Please try again.')}`);
            }

            // Format response
            const finalMessage = formatBio(result);

            // Send response
            try {
                await conn.sendMessage(from, {
                    text: finalMessage,
                    edit: loading.key
                });
            } catch (_) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await reply(finalMessage);
            }

            // Send success reaction
            await conn.sendMessage(from, {
                react: { text: '✅', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('❌ ABOUT ERROR:', error);
            
            const errMsg = `❌ ${bold('Bio Generation Error')}

${error.message}

💡 ${bold('Tips:')}
• ${bold('Try a different keyword')}
• ${bold('Make sure your keyword is clear')}
• ${bold('The API may be temporarily busy')}

${bold('Powered by ZETA MD')}`;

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
        console.error('❌ ABOUT ERROR:', error);
        return reply(`❌ ${bold('Error:')} ${error.message}`);
    }
});
