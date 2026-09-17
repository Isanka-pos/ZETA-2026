// plugins/fw.js

const { cmd } = require('../command');
const config = require('../config');

function detectMediaType(quoted) {
    if (!quoted) return '📦 Message';
    if (quoted.imageMessage)      return '📷 Photo';
    if (quoted.videoMessage)      return '🎥 Video';
    if (quoted.audioMessage)      return quoted.audioMessage.ptt ? '🎤 Voice Note' : '🎵 Audio';
    if (quoted.documentMessage)   return '📄 Document';
    if (quoted.stickerMessage)    return '🎨 Sticker';
    if (quoted.conversation || quoted.extendedTextMessage) return '💬 Text';
    return '📦 Message';
}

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

// Channel access check එක ඉවත් කළා — metadata error නිසා forward fail නොවේ
async function checkChannelAccess() {
    // සෑම විටම ok ලෙස return කරයි. ඇත්තටම access නැත්නම් sendMessage එකේදී error එක එයි.
    return { ok: true };
}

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

function sanitizeForNewsletter(quotedMsg) {
    if (!quotedMsg || typeof quotedMsg !== 'object') return quotedMsg;
    const clean = JSON.parse(JSON.stringify(quotedMsg));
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
        if (!targetJid) {
            return reply(
                `📤 *ꜰᴏʀᴡᴀʀᴅ ᴍᴇᴅɪᴀ*\n` +
                `━━━━━━━━━━━━━━━\n\n` +
                `ᴜꜱᴀɢᴇ:\n` +
                `Reply to any message & send:\n` +
                `${prefix}fw <jid>\n\n` +
                `ꜱᴜᴘᴘᴏʀᴛᴇᴅ:\n` +
                `👤 94771234567@s.whatsapp.net\n` +
                `👥 12036xxxxxxxxx@g.us\n` +
                `📢 120363410770961681@newsletter\n` +
                `🔗 256985492631789@lid\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        }

        const jidType = getJidType(targetJid);
        if (!jidType) {
            return reply(`❌ *ɪɴᴠᴀʟɪᴅ ᴊɪᴅ*`);
        }

        const ctx = mek.message?.extendedTextMessage?.contextInfo;
        const quotedMsg = ctx?.quotedMessage;

        if (!quotedMsg) {
            return reply(`⚠️ *ʀᴇᴘʟʏ ᴛᴏ ᴀ ᴍᴇꜱꜱᴀɢᴇ*`);
        }

        const mediaType = detectMediaType(quotedMsg);
        const typeLabel = jidTypeLabel(jidType);

        const info = await reply(
            `📤 *ꜰᴏʀᴡᴀʀᴅɪɴɢ...*\n` +
            `📦 ${mediaType}\n🎯 ${typeLabel}\n🆔 ${targetJid}`
        );

        let forwardSuccess = false;
        let failReason = '';

        // ---- Channel සඳහා: sanitized raw message යැවීම ----
        if (jidType === 'channel') {
            try {
                const cleanMsg = sanitizeForNewsletter(quotedMsg);
                await conn.sendMessage(targetJid, cleanMsg);
                forwardSuccess = true;
            } catch (e1) {
                failReason = e1.message;
            }
        }

        // ---- Fallback: full forward object ----
        if (!forwardSuccess) {
            try {
                const forwardObj = buildForwardObject(ctx, quotedMsg, from);
                await conn.sendMessage(targetJid, {
                    forward: forwardObj,
                    force: true
                });
                forwardSuccess = true;
            } catch (e2) {
                failReason = e2.message;
            }
        }

        // ---- Fallback: content-only forward ----
        if (!forwardSuccess) {
            try {
                await conn.sendMessage(targetJid, {
                    forward: quotedMsg,
                    force: true
                });
                forwardSuccess = true;
            } catch (e3) {
                failReason = e3.message;
            }
        }

        // ---- අවසාන විසඳුම: plain send ----
        if (!forwardSuccess) {
            try {
                const cleanMsg = sanitizeForNewsletter(quotedMsg);
                await conn.sendMessage(targetJid, cleanMsg);
                forwardSuccess = true;
            } catch (e4) {
                failReason = e4.message;
            }
        }

        await conn.sendMessage(from, { delete: info.key }).catch(() => {});

        if (forwardSuccess) {
            return reply(
                `✅ *ꜰᴏʀᴡᴀʀᴅᴇᴅ ꜱᴜᴄᴄᴇꜱꜱꜰᴜʟʟʏ!*\n` +
                `📦 ${mediaType}\n🎯 ${typeLabel}\n🆔 ${targetJid}\n\n` +
                `⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`
            );
        } else {
            return reply(
                `❌ *ꜰᴏʀᴡᴀʀᴅ ꜰᴀɪʟᴇᴅ*\n\n${failReason}\n\n` +
                `📌 *ᴄʜᴇᴄᴋ:*\n` +
                `• Bot එකට target chat එකට access තියෙනවද?\n` +
                `• Channel එකකට නම් bot *Admin* ද?\n` +
                `• JID එක හරිද?`
            );
        }
    } catch (e) {
        return reply(`❌ *ᴇʀʀᴏʀ:* ${e.message}`);
    }
});
