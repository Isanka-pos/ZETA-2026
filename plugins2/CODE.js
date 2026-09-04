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

        // Extract data from response
        const code = res.data.code || '';
        const language = res.data.language || 'unknown';
        const provider = res.data.provider || 'WOLF TECH';
        const creator = res.data.creator || 'Silent Wolf';
        const poweredBy = res.data.powered_by || 'Apix';

        if (!code) {
            throw new Error('No code generated');
        }

        return {
            success: true,
            code: code,
            language: language,
            provider: provider,
            creator: creator,
            poweredBy: poweredBy
        };

    } catch (error) {
        console.error('Code API error:', error);
        throw new Error(`Code generation failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function extractCodeFromResponse(text) {
    // Try to extract code between ``` markers
    const codeMatch = text.match(/```[\s\S]*?```/);
    if (codeMatch) {
        return codeMatch[0];
    }
    return text;
}

function cleanCode(code) {
    // Remove markdown code block markers if present
    return code.replace(/^```\w*\n?/, '').replace(/\n?```$/, '');
}

function formatResponse(data) {
    const { code, language, provider, creator, poweredBy } = data;
    
    // Extract just the code part
    const cleanCodeText = cleanCode(code);
    
    let response = `💻 **CODE GENERATED**\n\n`;
    response += `👤 **Creator:** ${creator}\n`;
    response += `🏢 **Provider:** ${provider}\n`;
    response += `📌 **Language:** ${language}\n`;
    response += `⚡ **Powered by:** ${poweredBy}\n\n`;
    response += `📄 **Code:**\n\`\`\`${language}\n${cleanCodeText}\n\`\`\``;
    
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
            return reply(`💻 CODE GENERATOR AI

Usage:
${prefix}code <programming task>

Examples:
${prefix}code Write a Python function to reverse a string
${prefix}code Create a JavaScript function to add two numbers
${prefix}code Write HTML for a login form
${prefix}code SQL query to select all users

Features:
🧠 Powered by Wolvarex AI
📝 Generates code with explanations
🔍 Detects programming language
⚡ Fast responses

Powered by ZETA MD`);
        }

        // ============================================
        // ===== GENERATE CODE =====
        // ============================================
        const loading = await reply(`💻 Generating code for: ${query.slice(0, 50)}${query.length > 50 ? '...' : ''}\n⏳ Please wait...`);

        try {
            const result = await generateCode(query);
            
            if (!result.success || !result.code) {
                return reply(`❌ Failed to generate code. Please try again.`);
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
