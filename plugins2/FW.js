// plugins/fw.js

const { cmd } = require('../command');
const config = require('../config');

// ============================================
// ===== MEDIA TYPE DETECTOR =====
// ============================================
function detectMediaType(quoted) {
    if (!quoted) return '📦 Message';
    if (quoted.imageMessage)      return '📷 Photo';
    if (quoted.videoMessage)      return '🎥 Video';
    if (quoted.audioMessage)      return quoted.audioMessage.ptt ? '🎤 Voice Note' : '🎵 Audio';
    if (quoted.documentMessage)   return '📄 Document';
    if (quoted.stickerMessage)    return '🎨 Sticker';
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
// ===== BUILD FORWARD OBJECT =====
// ============================================
function buildForwardObject(ctx, quotedMsg, from) {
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
// ===== NEWSLETTER-SAFE MESSAGE STRIPPER =====
// Newsletter වලට forward කරද්දී සමහර fields
// (contextInfo, forwardingScore වගේ) reject වෙනවා.
// ඒවා strip කරලා clean message එකක් හදනවා.
// ============================================
function sanitizeForNewsletter(quotedMsg) {
    if (!quotedMsg || typeof quotedMsg !== 'object') return quotedMsg;

    // Shallow clone
    const clean = JSON.parse(JSON.stringify(quotedMsg));

    // Remove fields that newsletter rejects
    const strip = (obj) => {
        if (!obj || typeof obj !== 'object') return;
        delete obj.contextInfo;
        delete obj.forwardingScore;
        delete obj.isForwarded;
        for (const k of Object.keys(obj)) {
            if (typeof obj[k] === 'object') strip(obj[k]);
        }
    };
    strip(clean);

    return clean;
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
                `  120363410770961681@newsletter\n\n` +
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
                `• 120363410770961681@newsletter\n` +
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

        if (Object.keys(quotedMsg).length === 0) {
            return reply(
                `❌ *ᴍᴇꜱꜱᴀɢᴇ ᴄᴏɴᴛᴇɴᴛ ᴇᴍᴘᴛʏ*\n\n` +
                `Reply කරපු message එකේ content එකක් නෑ.`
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
        // ===== FORWARD LOGIC =====
        // ==========================================================
        let forwardSuccess = false;
        let failReason = '';

        // ---- Strategy 1: Channel → send sanitized raw message ----
        if (jidType === 'channel') {
            try {
                const cleanMsg = sanitizeForNewsletter(quotedMsg);
                await conn.sendMessage(targetJid, cleanMsg);
                forwardSuccess = true;
                console.log('✅ Channel: sent sanitized raw message');
            } catch (e1) {
                console.log('⚠️ Channel strategy 1 failed:', e1.message);
                failReason = e1.message;
            }
        }

        // ---- Strategy 2: Full forward object (LID / Group / Channel fallback) ----
        if (!forwardSuccess) {
            try {
                const forwardObj = buildForwardObject(ctx, quotedMsg, from);
                await conn.sendMessage(targetJid, {
                    forward: forwardObj,
                    force: true
                });
                forwardSuccess = true;
                console.log('✅ Forwarded with full object');
            } catch (e2) {
                console.log('⚠️ Strategy 2 failed:', e2.message);
                failReason = e2.message;
            }
        }

        // ---- Strategy 3: Content-only forward (Contact / Group) ----
        if (!forwardSuccess && jidType !== 'channel') {
            try {
                await conn.sendMessage(targetJid, {
                    forward: quotedMsg,
                    force: true
                });
                forwardSuccess = true;
                console.log('✅ Forwarded with content only');
            } catch (e3) {
                console.log('⚠️ Strategy 3 failed:', e3.message);
                failReason = e3.message;
            }
        }

        // ---- Strategy 4: Plain send (last resort) ----
        if (!forwardSuccess) {
            try {
                const cleanMsg = sanitizeForNewsletter(quotedMsg);
                await conn.sendMessage(targetJid, cleanMsg);
                forwardSuccess = true;
                console.log('✅ Sent as plain message');
            } catch (e4) {
                console.log('⚠️ Strategy 4 failed:', e4.message);
                failReason = e4.message;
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
                `• JID එක හරිද?`
            );
        }

    } catch (e) {
        console.error('❌ FW error:', e);
        return reply(`❌ *ᴇʀʀᴏʀ:* ${e.message}`);
    }
});
