// plugins/react4.js

const { cmd } = require('../command');
const axios = require('axios');

// ============================================
// CONFIGURATION
// ============================================

const CONFIG = {
    // WP React Hub API URL (ඔයාගේ API server එක)
    apiUrl: process.env.WP_REACT_API || 'http://localhost:3000',
    
    // Available react counts
    reactCounts: [10, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500],
    
    // Available emojis (max 6)
    emojis: ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🥺', '✨'],
    
    // Max emojis per request
    maxEmojis: 6,
    
    // Request timeout
    timeout: 60000
};

// ============================================
// VALIDATION FUNCTIONS
// ============================================

/**
 * WhatsApp Channel URL එක validate කරන function එක
 */
function isValidChannelUrl(url) {
    const patterns = [
        /https?:\/\/whatsapp\.com\/channel\/[\w-]+/,
        /https?:\/\/www\.whatsapp\.com\/channel\/[\w-]+/,
        /https?:\/\/whatsapp\.com\/channel\/[\w-]+\/\d+/
    ];
    return patterns.some(pattern => pattern.test(url));
}

/**
 * Emoji validate කරන function එක
 */
function validateEmojis(emojis) {
    if (!Array.isArray(emojis)) return false;
    if (emojis.length === 0 || emojis.length > CONFIG.maxEmojis) return false;
    return emojis.every(e => CONFIG.emojis.includes(e));
}

/**
 * React count validate කරන function එක
 */
function validateReactCount(count) {
    return CONFIG.reactCounts.includes(parseInt(count));
}

// ============================================
// API FUNCTIONS
// ============================================

/**
 * WP React Hub API එකට reactions යවන function එක
 */
async function sendReactionsAPI(channelUrl, reactCount, emojis) {
    try {
        console.log(`📤 Sending reactions via API...`);
        console.log(`   URL: ${channelUrl}`);
        console.log(`   Count: ${reactCount}`);
        console.log(`   Emojis: ${emojis.join(' ')}`);
        
        const response = await axios.post(`${CONFIG.apiUrl}/api/react`, {
            url: channelUrl,
            reactCount: parseInt(reactCount),
            emojis: emojis
        }, {
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            timeout: CONFIG.timeout
        });
        
        console.log(`✅ API Response:`, response.data);
        
        return {
            success: true,
            data: response.data,
            status: response.status
        };
        
    } catch (error) {
        console.error('❌ API Error:', error.message);
        
        if (error.response) {
            return {
                success: false,
                error: error.response.data?.error || error.response.statusText,
                status: error.response.status
            };
        }
        
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * Direct Baileys method එකෙන් reactions යවන function එක
 * (API server එක නැතුව)
 */
async function sendReactionsDirect(conn, channelUrl, reactCount, emojis) {
    try {
        // Channel URL එකෙන් channel ID එක extract කරන්න
        const channelIdMatch = channelUrl.match(/whatsapp\.com\/channel\/([\w-]+)/);
        if (!channelIdMatch) {
            return {
                success: false,
                error: 'Could not extract channel ID from URL'
            };
        }
        
        const channelId = channelIdMatch[1];
        const channelJid = `${channelId}@newsletter`;
        
        console.log(`📤 Sending reactions directly...`);
        console.log(`   Channel JID: ${channelJid}`);
        console.log(`   Count: ${reactCount}`);
        console.log(`   Emojis: ${emojis.join(' ')}`);
        
        // Check if newsletterReactMessage function exists
        if (typeof conn.newsletterReactMessage !== 'function') {
            return {
                success: false,
                error: 'newsletterReactMessage function not available in this Baileys version'
            };
        }
        
        // Get channel messages to find the post ID
        let serverId = null;
        
        try {
            // Try to get recent messages from the channel
            if (typeof conn.newsletterFetchMessages === 'function') {
                const messages = await conn.newsletterFetchMessages(
                    'updates',
                    channelJid,
                    null,
                    10
                );
                
                if (messages && messages.length > 0) {
                    // Get the latest post's server ID
                    serverId = messages[0]?.key?.id || messages[0]?.server_id;
                }
            }
        } catch (fetchError) {
            console.log('Could not fetch messages:', fetchError.message);
        }
        
        // If no serverId, try to extract from URL
        if (!serverId) {
            const urlMatch = channelUrl.match(/\/(\d+)$/);
            if (urlMatch) {
                serverId = urlMatch[1];
            }
        }
        
        if (!serverId) {
            return {
                success: false,
                error: 'Could not find post ID. Please use API method instead.'
            };
        }
        
        // Send reactions using the loop
        let successCount = 0;
        let failCount = 0;
        
        for (let i = 0; i < reactCount; i++) {
            const emoji = emojis[i % emojis.length];
            
            try {
                await conn.newsletterReactMessage(channelJid, serverId, emoji);
                successCount++;
                
                // Small delay between reactions
                if (i < reactCount - 1) {
                    await new Promise(resolve => setTimeout(resolve, 50));
                }
            } catch (reactError) {
                console.error(`Reaction ${i + 1} failed:`, reactError.message);
                failCount++;
            }
        }
        
        return {
            success: successCount > 0,
            data: {
                total: reactCount,
                successful: successCount,
                failed: failCount
            }
        };
        
    } catch (error) {
        console.error('❌ Direct reaction error:', error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================
// MAIN COMMAND
// ============================================

cmd({
    pattern: 'react4',
    desc: 'Send reactions to WhatsApp Channel posts (WP React Hub)',
    category: 'utility',
    react: '🚀',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, sender }) => {
    try {
        // No arguments - Show help
        if (!q) {
            let helpText = `🚀 *WP REACT HUB*\n\n`;
            helpText += `*WhatsApp Channel Posts වලට Reactions යවන්න*\n\n`;
            helpText += `📝 *භාවිතය:*\n`;
            helpText += `.react4 <channel_url> [count] [emojis...]\n\n`;
            helpText += `📌 *උදාහරණ:*\n`;
            helpText += `• .react4 https://whatsapp.com/channel/ABC123\n`;
            helpText += `• .react4 https://whatsapp.com/channel/ABC123 50\n`;
            helpText += `• .react4 https://whatsapp.com/channel/ABC123 100 👍 ❤️ 🔥\n\n`;
            helpText += `🔢 *React Counts:*\n`;
            helpText += `${CONFIG.reactCounts.join(', ')}\n\n`;
            helpText += `😀 *Available Emojis (Max 6):*\n`;
            helpText += `${CONFIG.emojis.join(' ')}\n\n`;
            helpText += `⚠️ *Note:*\n`;
            helpText += `• Description එකේ 'Reactions' keyword එක add කරන්න\n`;
            helpText += `• Max 6 emojis\n`;
            helpText += `• Default: 10 reactions with 👍\n\n`;
            helpText += `⚡ *Powered by ZETA MD*`;
            
            return reply(helpText);
        }
        
        // Parse arguments
        const parts = q.trim().split(/\s+/);
        const channelUrl = parts[0];
        
        // Default values
        let reactCount = 10;
        let emojis = ['👍'];
        
        // Parse count (if provided)
        if (parts[1] && /^\d+$/.test(parts[1])) {
            reactCount = parseInt(parts[1]);
        }
        
        // Parse emojis (if provided)
        const emojiParts = parts.slice(2).filter(p => CONFIG.emojis.includes(p));
        if (emojiParts.length > 0) {
            emojis = emojiParts.slice(0, CONFIG.maxEmojis);
        }
        
        // ============================================
        // VALIDATION
        // ============================================
        
        // Validate URL
        if (!isValidChannelUrl(channelUrl)) {
            return reply(`❌ *වලංගු WhatsApp Channel URL එකක් නොවේ!*\n\n` +
                        `📝 *නිවැරදි Format:*\n` +
                        `https://whatsapp.com/channel/ABC123\n\n` +
                        `📌 *උදාහරණ:*\n` +
                        `.react4 https://whatsapp.com/channel/ABC123 50 👍 ❤️`);
        }
        
        // Validate count
        if (!validateReactCount(reactCount)) {
            return reply(`❌ *වලංගු React Count එකක් නොවේ!*\n\n` +
                        `🔢 *Available:* ${CONFIG.reactCounts.join(', ')}`);
        }
        
        // Validate emojis
        if (!validateEmojis(emojis)) {
            return reply(`❌ *වලංගු Emojis නොවේ!*\n\n` +
                        `😀 *Available:* ${CONFIG.emojis.join(' ')}\n` +
                        `📊 *Max:* ${CONFIG.maxEmojis} emojis`);
        }
        
        // ============================================
        // SEND REACTIONS
        // ============================================
        
        // Initial message
        const initialMsg = await reply(`🚀 *Reactions යවමින්...*\n\n` +
                                      `🔗 *URL:* ${channelUrl}\n` +
                                      `🔢 *Count:* ${reactCount}\n` +
                                      `😀 *Emojis:* ${emojis.join(' ')}\n\n` +
                                      `⏳ *කරුණාකර රැඳී සිටින්න...*`);
        
        // Try API first, fallback to direct
        let result;
        
        try {
            // Try API method
            result = await sendReactionsAPI(channelUrl, reactCount, emojis);
            
            // If API fails, try direct method
            if (!result.success) {
                console.log('API failed, trying direct method...');
                result = await sendReactionsDirect(conn, channelUrl, reactCount, emojis);
            }
        } catch (apiError) {
            console.log('API error, trying direct method...');
            result = await sendReactionsDirect(conn, channelUrl, reactCount, emojis);
        }
        
        // ============================================
        // SEND RESULT
        // ============================================
        
        if (result.success) {
            let successText = `✅ *Reactions යැවීම සාර්ථකයි!*\n\n`;
            successText += `🔗 *URL:* ${channelUrl}\n`;
            successText += `🔢 *Count:* ${reactCount}\n`;
            successText += `😀 *Emojis:* ${emojis.join(' ')}\n\n`;
            
            if (result.data) {
                if (result.data.successful !== undefined) {
                    successText += `📊 *Successful:* ${result.data.successful}\n`;
                    successText += `❌ *Failed:* ${result.data.failed || 0}\n\n`;
                }
            }
            
            successText += `⚡ *Powered by ZETA MD*`;
            
            await conn.sendMessage(from, {
                text: successText,
                edit: initialMsg.key
            });
        } else {
            let errorText = `❌ *Reactions යැවීම අසාර්ථකයි!*\n\n`;
            errorText += `⚠️ *Error:* ${result.error}\n\n`;
            errorText += `💡 *උපදෙස්:*\n`;
            errorText += `• Channel URL එක check කරන්න\n`;
            errorText += `• Description එකේ 'Reactions' keyword එක add කරලාද බලන්න\n`;
            errorText += `• API server එක running ද බලන්න\n`;
            errorText += `• නැවත උත්සාහ කරන්න\n\n`;
            errorText += `⚡ *Powered by ZETA MD*`;
            
            await conn.sendMessage(from, {
                text: errorText,
                edit: initialMsg.key
            });
        }
        
    } catch (error) {
        console.error('React4 command error:', error);
        
        let errorMessage = `❌ *Error සිදු විය!*\n\n`;
        errorMessage += `⚠️ *Message:* ${error.message}\n\n`;
        errorMessage += `කරුණාකර නැවත උත්සාහ කරන්න.\n\n`;
        errorMessage += `⚡ *Powered by ZETA MD*`;
        
        await reply(errorMessage);
    }
});
