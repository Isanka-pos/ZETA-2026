// plugins/enhance2.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'wxa_f_0b5046af50';
const API_URL = 'https://apix.wolvarex.com/api/ai/tools/prompt-enhance';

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
    }
};

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function enhancePrompt(prompt) {
    try {
        const url = `${API_URL}?prompt=${encodeURIComponent(prompt)}&key=${API_KEY}`;
        console.log('Enhance API URL:', url);
        
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });

        console.log('Enhance Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.status) {
            throw new Error(res.data?.message || 'API returned error');
        }

        return {
            success: true,
            original: res.data.original || prompt,
            enhanced: res.data.enhanced || '',
            tip: res.data.tip || ''
        };

    } catch (error) {
        console.error('Enhance API error:', error);
        throw new Error(`Prompt enhancement failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function truncateText(text, maxLength = 4000) {
    if (!text) return '';
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength) + '... [Continued]';
}

function formatResponse(data) {
    const { original, enhanced, tip } = data;
    
    // Count words
    const originalWords = original ? original.split(' ').length : 0;
    const enhancedWords = enhanced ? enhanced.split(' ').length : 0;
    
    let response = `🎨 **PROMPT ENHANCER**\n\n`;
    
    // Original prompt
    response += `📝 **Original Prompt**\n`;
    response += `┌─────────────────────────────────────\n`;
    response += `${original}\n`;
    response += `└─────────────────────────────────────\n`;
    response += `📊 Words: ${fancy.doubleStruck(originalWords)}\n\n`;
    
    // Enhanced prompt
    response += `✨ **Enhanced Prompt**\n`;
    response += `┌─────────────────────────────────────\n`;
    response += `${truncateText(enhanced)}\n`;
    response += `└─────────────────────────────────────\n`;
    response += `📊 Words: ${fancy.doubleStruck(enhancedWords)}\n\n`;
    
    // Tip
    if (tip) {
        response += `💡 **Tip**\n`;
        response += `${tip}\n\n`;
    }
    
    // Footer
    response += `⚡ Powered by ZETA MD`;
    
    return response;
}

// ============================================
// ===== TEST COMMAND: .enhance2test =====
// ============================================

async function testEnhance(prompt) {
    try {
        const url = `${API_URL}?prompt=${encodeURIComponent(prompt)}&key=${API_KEY}`;
        console.log('Test URL:', url);
        
        const startTime = Date.now();
        const res = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 30000
        });
        const responseTime = Date.now() - startTime;

        console.log('Test Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.status) {
            return {
                success: false,
                error: res.data?.message || 'API returned error',
                responseTime: responseTime
            };
        }

        return {
            success: true,
            original: res.data.original || prompt,
            enhanced: res.data.enhanced || '',
            tip: res.data.tip || '',
            responseTime: responseTime,
            status: res.data.status,
            provider: res.data.provider || 'WOLF TECH',
            poweredBy: res.data.powered_by || 'Apix'
        };

    } catch (error) {
        console.error('Test error:', error);
        return {
            success: false,
            error: error.message,
            responseTime: 0
        };
    }
}

// ============================================
// ===== MAIN COMMAND: .enhance2 =====
// ============================================

cmd({
    pattern: 'enhance2',
    desc: 'Enhance prompts for AI image generation',
    category: 'ai',
    react: '🎨',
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
            return reply(`🎨 **PROMPT ENHANCER**

**Usage:**
${prefix}enhance2 <your prompt>

**Examples:**
${prefix}enhance2 a wolf in a city
${prefix}enhance2 a cat with a hat
${prefix}enhance2 a cyberpunk samurai

**Features:**
✨ Enhances prompts for AI image generation
🎯 Adds details, style, and quality
📊 Shows word count comparison
⚡ Fast responses

**How it works:**
1. You provide a simple prompt
2. AI enhances it with details
3. Use the enhanced prompt for better results

Powered by ZETA MD`);
        }

        // ============================================
        // ===== ENHANCE PROMPT =====
        // ============================================
        const loading = await reply(`🎨 Enhancing prompt...\n📝 "${query.slice(0, 50)}${query.length > 50 ? '...' : ''}"\n⏳ Please wait...`);

        try {
            const result = await enhancePrompt(query);
            
            if (!result.success || !result.enhanced) {
                return reply(`❌ Failed to enhance prompt\n\nPlease try again.`);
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
            console.error('❌ ENHANCE2 ERROR:', error);
            
            const errMsg = `❌ Prompt Enhancement Error

\`${error.message}\`

💡 Tips:
• Try a different prompt
• Make sure your prompt is clear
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
        console.error('❌ ENHANCE2 ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});

// ============================================
// ===== TEST COMMAND: .enhance2test =====
// ============================================

cmd({
    pattern: 'enhance2test',
    desc: 'Test prompt enhancer API',
    category: 'test',
    react: '🧪',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        if (!query) {
            return reply(`🧪 **ENHANCE2 TEST**

**Usage:**
${prefix}enhance2test <prompt>

**Example:**
${prefix}enhance2test a wolf in a city

**What it tests:**
✅ API connection
✅ Response time
✅ Data extraction
✅ Error handling

Powered by ZETA MD`);
        }

        const loading = await reply(`🧪 Testing API with: "${query}"\n⏳ Please wait...`);

        const result = await testEnhance(query);

        if (!result.success) {
            return reply(`❌ **Test Failed**

**Error:** ${result.error}
**Response Time:** ${result.responseTime}ms

💡 Tips:
• Check your internet connection
• Try again in a few seconds
• The API may be temporarily busy

⚡ Powered by ZETA MD`);
        }

        // Build test results
        let testResult = `🧪 **ENHANCE2 TEST RESULTS**\n\n`;
        testResult += `┌─────────────────────────────────────\n`;
        testResult += `│ ✅ ${fancy.bold('Status')}        : Success\n`;
        testResult += `│ ⏱️ ${fancy.bold('Response Time')} : ${result.responseTime}ms\n`;
        testResult += `│ 🏢 ${fancy.bold('Provider')}    : ${result.provider}\n`;
        testResult += `│ ⚡ ${fancy.bold('Powered By')}   : ${result.poweredBy}\n`;
        testResult += `└─────────────────────────────────────\n\n`;
        
        testResult += `📝 **Original**\n`;
        testResult += `┌─────────────────────────────────────\n`;
        testResult += `${result.original}\n`;
        testResult += `└─────────────────────────────────────\n`;
        testResult += `📊 Words: ${result.original ? result.original.split(' ').length : 0}\n\n`;
        
        testResult += `✨ **Enhanced**\n`;
        testResult += `┌─────────────────────────────────────\n`;
        const enhancedText = result.enhanced || 'No enhanced text returned';
        testResult += `${truncateText(enhancedText, 500)}\n`;
        testResult += `└─────────────────────────────────────\n`;
        testResult += `📊 Words: ${result.enhanced ? result.enhanced.split(' ').length : 0}\n\n`;
        
        if (result.tip) {
            testResult += `💡 **Tip:** ${result.tip}\n\n`;
        }
        
        testResult += `✅ **Test Complete**\n`;
        testResult += `⚡ Powered by ZETA MD`;

        try {
            await conn.sendMessage(from, {
                text: testResult,
                edit: loading.key
            });
        } catch (_) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(testResult);
        }

    } catch (error) {
        console.error('❌ TEST ERROR:', error);
        await reply(`❌ **Test Error:** ${error.message}`);
    }
});
