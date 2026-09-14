// plugins/wreact.js

// ============================================
// ===== NO ARGS: SHOW REMINDER MESSAGE =====
// ============================================
// arguments parse කරන ලොජික් එකට උඩින්ම (channelUrl ගන්නවට කලින්) මේ check එක දාන්න.
// text/args යනවා කියලා assume කරලා තියෙන්නේ ඔබේ plugin එකේ existing variable name එකෙන් replace කරන්න.
if (!text || text.trim() === '') {
    return reply(`❗*මෙය බාවිතා කිරීමට පෙර ඔබගේ React ගැසීමට බලාපොරොත්තු වන Channel එකේ About එකට 'React' යන වචනය කොතනට හරි දමන්න*

${fancy.bold('Example:')}
${fancy.mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}`);
}

        // ============================================
        // ===== EXTRACT ALLOWED EMOJIS =====
        // ============================================
        const allowedEmojis = extractAllowedEmojis(inputText);
        const allEmojis = extractAllEmojis(inputText);
        const disallowedEmojis = allEmojis.filter(e => !ALLOWED_EMOJIS.includes(e));

        if (allEmojis.length === 0) {
            return reply(`❌ *${fancy.bold('No emoji found')}*

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${fancy.bold('Example:')}
${fancy.mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}`);
        }

        if (disallowedEmojis.length > 0 && allowedEmojis.length === 0) {
            return reply(`❌ *${fancy.bold('Disallowed emoji(s) found')}*

${fancy.bold('Your emoji(s):')} ${disallowedEmojis.join(' ')}

${fancy.bold('✅ Allowed Emojis (ONLY):')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        if (allowedEmojis.length === 0) {
            return reply(`❌ *${fancy.bold('No allowed emoji found')}*

${fancy.bold('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        const emojisToUse = allowedEmojis.slice(0, 3);
        const emojiString = emojisToUse.join('');

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`📊 *${fancy.bold('ADDING REACTIONS')}* 🔒

🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}
👥 ${fancy.bold('Count')}: ${fancy.doubleStruck(String(count))}
😊 ${fancy.bold('Emojis')}: ${emojiString}

⏳ ${fancy.italic('Processing...')}`);

        // ============================================
        // ===== SEND REACTIONS =====
        // ============================================
        try {
            const startTime = Date.now();
            const result = await sendReactions(channelUrl, count, emojisToUse);
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            const isSuccess = result && (
                result.success === true ||
                result.status === true ||
                result.status === 'success' ||
                result.message?.toLowerCase().includes('success')
            );

            if (isSuccess) {
                let successMsg = `✅ *${fancy.bold('REACTIONS ADDED')}*\n\n`;

                successMsg += `📊 *${fancy.bold('Details')}*\n`;
                successMsg += `🔗 ${fancy.bold('Channel')}: ${fancy.italic(truncate(channelUrl, 50))}\n`;
                successMsg += `👥 ${fancy.bold('Reactions')}: ${fancy.doubleStruck(String(count))}\n`;
                successMsg += `😊 ${fancy.bold('Emojis')}: ${emojiString}\n`;
                successMsg += `⏱️ ${fancy.bold('Time')}: ${fancy.doubleStruck(elapsed + 's')}\n\n`;

                if (result.message) {
                    successMsg += `📝 ${fancy.italic(result.message)}\n\n`;
                }

                successMsg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await reply(successMsg);

                await conn.sendMessage(from, {
                    react: { text: emojisToUse[0], key: mek.key }
                }).catch(() => {});

            } else {
                let errorMsg = `⚠️ *${fancy.bold('API Response')}*\n\n`;

                if (result.message) {
                    errorMsg += `📝 ${fancy.italic(result.message)}\n\n`;
                }

                errorMsg += `⚡ ${fancy.italic('Powered by ZETA MD')}`;

                await reply(errorMsg);
            }

        } catch (error) {
            console.error('❌ WREACT ERROR:', error);
            await reply(`❌ *${fancy.bold('Failed to add reactions')}*

\`${error.message}\`

💡 *${fancy.bold('Tips:')}*
• ${fancy.italic('Check if the channel URL is correct')}
• ${fancy.italic('Use only allowed emojis')}
• ${fancy.italic('Try a different count (1-1000)')}

⚡ ${fancy.italic('Powered by ZETA MD')}`);
        }

    } catch (error) {
        console.error('❌ WREACT ERROR:', error);
        return reply(`❌ ${fancy.bold('Error:')} ${error.message}`);
    }
});
