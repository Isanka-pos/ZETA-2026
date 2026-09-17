// plugins/fw.js

const { cmd } = require('../command');
const config = require('../config');

// ============================================
// ===== MEDIA TYPE DETECTOR =====
// ============================================
function detectMediaType(quoted) {
    if (!quoted) return '📦 Message';
    if (quoted.imageMessage)     return '📷 Photo';
    if (quoted.videoMessage)     return '🎥 Video';
    if (quoted.audioMessage)     return quoted.audioMessage.ptt ? '🎤 Voice Note' : '🎵 Audio';
    if (quoted.documentMessage)  return '📄 Document';
    if (quoted.stickerMessage)   return '🎨 Sticker';
    if (quoted.conversation || quoted.extendedTextMessage) return '💬 Text';
    if (quoted.viewOnceMessageV2) return '👁️ View Once';
    if (quoted.reactionMessage)   return '❤️ Reaction';
    return '📦 Message';
}

// ============================================
// ===== JID VALIDATOR + TYPE =====
// ============================================
function getJidType(jid) {
    if (!jid) return null;
    if (/^\d+@s\.whatsapp\.net$/.test(jid)) return 'contact';
    if (/^\d+@g\.us$/.test(jid))            return 'group';
    if (/^\d+@newsletter$/.test(jid))       return 'channel';
    if (/^\d+@lid$/.test(jid))              return 'lid';
    return null;
}

function jidTypeLabel(type) {
    switch (type) {
        case 'contact': return '👤 Contact';
        case 'group':   return '👥 Group';
        case 'channel': return '📢 Channel';
        case 'lid':     return '🔗 LID';
        default:        return '❓ Unknown';
    }
}

// ============================================
// ===== CHANNEL ACCESS CHECK =====
// ============================================
async function checkChannelAccess(conn, jid) {
    try {
        const meta = await conn.newsletterMetadata(jid);
        if (!meta) return { ok: false, reason: 'Channel metadata unavailable' };
        return { ok: true, meta };
    } catch (e) {
        return { ok: false, reason: e.message || 'Cannot access channel' };
    }
}

// ============================================
// ===== BUILD FORWARD OBJECT (Universal) =====
// ============================================
function buildForwardObject(ctx, quotedMsg, from) {
    // WhatsApp forward API needs the full WAMessage object with both
    // `key` and `message` for LID / Channel / some groups.
    return {
        key: {
            remoteJid: from,
            fromMe: false,
            id: ctx.stanzaId,
            participant: ctx.participant || undefined
        },
        message: quotedMsg,
        messageTimestamp: ctx.messageTimestamp || Math.floor(Date.now() / 1000)
    };
}

// ============================================
// ===== MAIN CMD: .fw <jid> =====
// ============================================
cmd({
    pattern: 'fw',
    alias: ['forward'],
    desc: 'Forward replied media/message to a JID (contact/group/channel/lid)',
    category: 'tools',
    react: '📤',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    const prefix = config.PREFIX || '.';

    try {
        const targetJid = args[0]?.trim();

        // ===== No JID → help =====
        if (!targetJid) {
            return reply(
                `📤 *ꜰᴏʀᴡᴀʀᴅ ᴍᴇᴅɪᴀ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `📌 *ᴜꜱᴀɢᴇ:*\n` +
                `Reply to any message & send:\n` +
                `${prefix}fw <jid>\n\n` +
                `📋 *ꜱᴜᴘᴘᴏʀᴛᴇᴅ ᴊɪᴅꜱ:*\n\n` +
                `👤 *Contact:*\n` +
                `  94771234567@s.whatsapp.net\n\n` +
                `👥 *Group:*\n` +
                `  12036xxxxxxxxx@g.us\n\n` +
                `📢 *Channel:*\n` +
                `  12036xxxxxxxxx@newsletter\n\n` +
                `🔗 *LID:*\n` +
                `  256985492631789@lid\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        }

        // ===== Invalid JID =====
        const jidType = getJidType(targetJid);
        if (!jidType) {
            return reply(
                `❌ *ɪɴᴠᴀʟɪᴅ ᴊɪᴅ*\n\n` +
                `ᴄᴏʀʀᴇᴄᴛ ꜰᴏʀᴍᴀᴛꜱ:\n` +
                `• 94771234567@s.whatsapp.net\n` +
                `• 12036xxxxxxxxx@g.us\n` +
                `• 12036xxxxxxxxx@newsletter\n` +
                `• 256985492631789@lid`
            );
        }

        // ===== Get quoted message context =====
        const ctx = mek.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = ctx?.quotedMessage;

        if (!quotedMsg) {
            return reply(
                `⚠️ *ʀᴇᴘʟʏ ᴛᴏ ᴀ ᴍᴇꜱꜱᴀɢᴇ*\n\n` +
                `Photo, video, audio, document, text...\n` +
                `මොකක් හරි message එකකට reply කරලා:\n\n` +
                `${prefix}fw <jid>\n\n` +
                `කියලා යවන්න.`
            );
        }

        // ===== Sanity: quoted message must have content =====
        if (!quotedMsg || Object.keys(quotedMsg).length === 0) {
            return reply(
                `❌ *ᴍᴇꜱꜱᴀɢᴇ ᴄᴏɴᴛᴇɴᴛ ᴇᴍᴘᴛʏ*\n\n` +
                `Reply කරපු message එකේ content එකක් නෑ.\n` +
                `වෙන message එකකට reply කරලා try කරන්න.`
            );
        }

        const mediaType = detectMediaType(quotedMsg);
        const typeLabel = jidTypeLabel(jidType);

        // ===== Channel access check =====
        if (jidType === 'channel') {
            const access = await checkChannelAccess(conn, targetJid);
            if (!access.ok) {
                return reply(
                    `❌ *ᴄʜᴀɴɴᴇʟ ᴀᴄᴄᴇꜱꜱ ꜰᴀɪʟᴇᴅ*\n\n` +
                    `${access.reason}\n\n` +
                    `📌 Bot එක channel එකේ *Admin* ද කියලා බලන්න.`
                );
            }
        }

        // ===== Info message =====
        const info = await reply(
            `📤 *ꜰᴏʀᴡᴀʀᴅɪɴɢ...*\n` +
            `━━━━━━━━━━━━━━━\n` +
            `📦 ᴛʏᴘᴇ: ${mediaType}\n` +
            `🎯 ᴛᴏ: ${typeLabel}\n` +
            `🆔 ᴊɪᴅ: ${targetJid}\n\n` +
            `⏳ ᴘʟᴇᴀꜱᴇ ᴡᴀɪᴛ...`
        );

        // ==========================================================
        // ===== FORWARD LOGIC (Universal for all JID types) =====
        // ==========================================================
        let forwardSuccess = false;
        let failReason = '';

        try {
            // Build full forward object — works for LID, Channel, Group
            const forwardObj = buildForwardObject(ctx, quotedMsg, from);

            await conn.sendMessage(targetJid, {
                forward: forwardObj,
                force: true
            });

            forwardSuccess = true;

        } catch (err) {
            console.error('❌ Forward error (1st try):', err);
            failReason = err.message || 'Unknown error';

            // ===== Fallback: try with just quoted message =====
            try {
                await conn.sendMessage(targetJid, {
                    forward: quotedMsg,
                    force: true
                });
                forwardSuccess = true;
                failReason = '';
                console.log('✅ Forward succeeded on fallback');
            } catch (err2) {
                console.error('❌ Forward error (2nd try):', err2);
                failReason = err2.message || failReason;

                // ===== Fallback 3: re-send as normal message (no forward) =====
                try {
                    await conn.sendMessage(targetJid, quotedMsg);
                    forwardSuccess = true;
                    failReason = '';
                    console.log('✅ Sent as normal message (no forward)');
                } catch (err3) {
                    console.error('❌ Send error (3rd try):', err3);
                    failReason = err3.message || failReason;
                }
            }
        }

        // ===== Delete info message =====
        await conn.sendMessage(from, { delete: info.key }).catch(() => {});

        // ===== Result =====
        if (forwardSuccess) {
            return reply(
                `✅ *ꜰᴏʀᴡᴀʀᴅᴇᴅ ꜱᴜᴄᴄᴇꜱꜱꜰᴜʟʟʏ!*\n` +
                `━━━━━━━━━━━━━━━\n` +
                `📦 ᴛʏᴘᴇ: ${mediaType}\n` +
                `🎯 ᴛᴏ: ${typeLabel}\n` +
                `🆔 ᴊɪᴅ: ${targetJid}\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        } else {
            return reply(
                `❌ *ꜰᴏʀᴡᴀʀᴅ ꜰᴀɪʟᴇᴅ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `${failReason}\n\n` +
                `📌 *ᴄʜᴇᴄᴋ:*\n` +
                `• Bot එකට target chat එකට access තියෙනවද?\n` +
                `• Channel එකකට නම් bot *Admin* ද?\n` +
                `• LID එක valid ද?\n` +
                `• JID එක හරිද?`
            );
        }

    } catch (e) {
        console.error('❌ FW error:', e);
        return reply(`❌ *ᴇʀʀᴏʀ:* ${e.message}`);
    }
});
