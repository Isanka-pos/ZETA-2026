// plugins/wreact.js

const { cmd } = require('../command');
const fancy = require('../lib/fancy'); // ඔබේ fancy module path එකට ගැලපෙන විදිහට වෙනස් කරන්න

// ============================================
// ===== CONFIG =====
// ============================================
const ALLOWED_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🥺', '✨'];

const REACT_NOTE = `\n\n❗*මෙය බාවිතා කීරිමට පෙර ඔබගේ React ගැසීමට බලාපොරොත්තු වන Channel එකේ About එකර 'React' යන වචනය කොතනට හරි දමන්න*`;

// ============================================
// ===== HELPERS =====
// ============================================
const normalize = (e) => (e || '').replace(/\uFE0F/g, '');

function extractAllEmojis(text) {
    if (!text) return [];
    const emojiRegex = /(\p{Extended_Pictographic}|\p{Emoji_Presentation})(\uFE0F)?(\u200D\p{Extended_Pictographic})*/gu;
    return text.match(emojiRegex) || [];
}

function extractAllowedEmojis(text) {
    const all = extractAllEmojis(text);
    const allowedNormalized = ALLOWED_EMOJIS.map(normalize);
    return all.filter(e => allowedNormalized.includes(normalize(e)));
}

function truncate(str, n) {
    if (!str) return '';
    return str.length > n ? str.slice(0, n - 3) + '...' : str;
}

// ============================================
// ===== API CALL =====
// ඔබේ actual API endpoint එක මෙතන දාන්න
// ============================================
async function sendReactions(channelUrl, count, emojis) {
    // උදාහරණය:
    // const res = await fetch(
    //     `https://your-api.com/react?url=${encodeURIComponent(channelUrl)}&count=${count}&emojis=${encodeURIComponent(emojis.join(''))}`
    // );
    // return await res.json();

    throw new Error('sendReactions API not configured. Please set your API endpoint.');
}

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'wreact',
    desc: 'Add reactions to a WhatsApp channel post',
    category: 'tools',
    react: '📊',
    filename: __filename
},
async (conn, mek, m, { from, reply, prefix }) => {

    try {
        // ===== Get text safely =====
        const text = (m?.text || m?.body || '').trim();

        // ===== Parse arguments =====
        const args = text.split(/\s+/).filter(Boolean);

        // ============================================
        // ===== USAGE (no args) =====
        // ============================================
        if (args.length < 3) {
            return reply(`❌ *${fancy.bold('Invalid usage')}*

*${fancy.bold('Usage:')}*
${fancy.mono(`${prefix}wreact <channelUrl> <count> <emoji>`)}
${fancy.mono(`${prefix}wreact <channelUrl> <count> <emoji1> <emoji2>`)}

*${fancy.bold('Example:')}*
${fancy.mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}${REACT_NOTE}`);
        }

        const channelUrl = args[0];
        const count = parseInt(args[1], 10);
        const inputText = args.slice(2).join(' ');

        // ============================================
        // ===== VALIDATE URL =====
        // ============================================
        if (!/^https?:\/\/(www\.)?whatsapp\.com\/channel\//i.test(channelUrl)) {
            return reply(`❌ *${fancy.bold('Invalid channel URL')}*

${fancy.italic('Example: https://whatsapp.com/channel/xxx/129')}${REACT_NOTE}`);
        }

        // ============================================
        // ===== VALIDATE COUNT =====
        // ============================================
        if (!Number.isInteger(count) || count < 1 || count > 1000) {
            return reply(`❌ *${fancy.bold('Invalid count')}*

${fancy.italic('Count must be a number between 1 and 1000')}${REACT_NOTE}`);
        }

        // ============================================
        // ===== EXTRACT EMOJIS =====
        // ============================================
        const allowedEmojis = extractAllowedEmojis(inputText);
        const allEmojis = extractAllEmojis(inputText);
        const allowedNormalized = ALLOWED_EMOJIS.map(normalize);
        const disallowedEmojis = allEmojis.filter(e => !allowedNormalized.includes(normalize(e)));

        if (allEmojis.length === 0) {
            return reply(`❌ *${fancy.bold('No emoji found')}*

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${fancy.bold('Example:')}
${fancy.mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}${REACT_NOTE}`);
        }

        if (disallowedEmojis.length > 0 && allowedEmojis.length === 0) {
            return reply(`❌ *${fancy.bold('Disallowed emoji(s) found')}*

${fancy.bold('Your emoji(s):')} ${disallowedEmojis.join(' ')}

${fancy.bold('✅ Allowed Emojis (ONLY):')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨${REACT_NOTE}`);
        }

        if (allowedEmojis.length === 0) {
            return reply(`❌ *${fancy.bold('No allowed emoji found')}*

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨${REACT_NOTE}`);
        }

        // Limit to first 3 unique emojis
        const emojisToUse = [...new Set(allowedEmojis)].slice(0, 3);
        const emojiString = emojisToUse.join('');

        // ============================================
        // ===== PROCESSING =====
        // ============================================
        let loading;
        try {
            loading = await reply(`📊 *${fancy.bold('ADDING REACTIONS')}* 🔒

🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}
👥 ${fancy.bold('Count')}: ${fancy.doubleStruck(String(count))}
😊 ${fancy.bold('Emojis')}: ${emojiString}

⏳ ${fancy.italic('Processing...')}`);

            const startTime = Date.now();
            const result = await sendReactions(channelUrl, count, emojisToUse);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

            // Delete loading
            if (loading?.key) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            }

            // ===== Success check =====
            const isSuccess = result && (
                result.success === true ||
                result.status === true ||
                (result.status === 'success' && result.success !== false)
            );

            if (isSuccess) {
                let successMsg = `✅ *${fancy.bold('REACTIONS ADDED')}*\n\n`;
                successMsg += `📊 *${fancy.bold('Details')}*\n`;
                successMsg += `🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}\n`;
                successMsg += `👥 ${fancy.bold('Reactions')}: ${fancy.doubleStruck(String(count))}\n`;
                successMsg += `😊 ${fancy.bold('Emojis')}: ${emojiString}\n`;
                successMsg += `⏱️ ${fancy.bold('Time')}: ${fancy.doubleStruck(elapsed + 's')}\n`;

                if (result.message) {
                    successMsg += `\n📝 ${fancy.italic(result.message)}\n`;
                }

                successMsg += `\n⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await reply(successMsg);

                // React to user's message
                try {
                    await conn.sendMessage(from, {
                        react: { text: emojisToUse[0], key: mek.key }
                    });
                } catch (_) {}

            } else {
                let errorMsg = `⚠️ *${fancy.bold('API Response')}*\n\n`;
                if (result?.message) {
                    errorMsg += `📝 ${fancy.italic(result.message)}\n\n`;
                }
                errorMsg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;
                await reply(errorMsg);
            }

        } catch (error) {
            // Delete loading if still exists
            if (loading?.key) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            }

            console.error('❌ WREACT ERROR:', error);
            return reply(`❌ *${fancy.bold('Failed to add reactions')}*

${fancy.mono(error.message)}

💡 *${fancy.bold('Tips:')}*
• ${fancy.italic('Check if the channel URL is correct')}
• ${fancy.italic('Use only allowed emojis')}
• ${fancy.italic('Try a different count (1-1000)')}
• ${fancy.italic('Make sure "React" word is in channel About')}

⚡ ${fancy.italic('Powered by ZETA MD')}${REACT_NOTE}`);
        }

    } catch (error) {
        console.error('❌ WREACT FATAL ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}${REACT_NOTE}`);
    }
});
