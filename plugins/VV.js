// plugins/vv.js

const { cmd } = require('../command');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys'); // change to 'baileys' if that's what your package.json uses

cmd({
    pattern: 'vv',
    desc: 'Unlock and resend a view-once message (reply to it)',
    category: 'tools',
    react: '👀',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        // ===== Get quoted message context =====
        const contextInfo =
            mek.message?.extendedTextMessage?.contextInfo ||
            mek.message?.[Object.keys(mek.message || {})[0]]?.contextInfo;

        const quotedMsg = contextInfo?.quotedMessage;

        if (!quotedMsg) {
            return reply(`Reply to a view-once message with *.vv*`);
        }

        // ===== Unwrap viewOnceMessage / viewOnceMessageV2 wrapper =====
        let innerMsg = quotedMsg;
        if (innerMsg.viewOnceMessage) innerMsg = innerMsg.viewOnceMessage.message;
        if (innerMsg.viewOnceMessageV2) innerMsg = innerMsg.viewOnceMessageV2.message;

        const type = Object.keys(innerMsg || {})[0];
        const content = innerMsg?.[type];

        if (!content) {
            return reply('Could not read that message.');
        }

        // ===== Determine media type =====
        let mediaType;
        if (type === 'imageMessage') mediaType = 'image';
        else if (type === 'videoMessage') mediaType = 'video';
        else if (type === 'audioMessage') mediaType = 'audio';
        else if (type === 'stickerMessage') mediaType = 'sticker';
        else mediaType = 'document';

        // ===== Download media =====
        const stream = await downloadContentFromMessage(
            content,
            mediaType === 'sticker' ? 'image' : mediaType
        );

        let buffer = Buffer.from([]);
        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk]);
        }

        if (!buffer.length) {
            return reply('Could not download that media.');
        }

        // ===== Send unlocked media back =====
        if (mediaType === 'image') {
            await conn.sendMessage(from, {
                image: buffer,
                caption: 'View-once unlocked 👀'
            }, { quoted: mek });

        } else if (mediaType === 'video') {
            await conn.sendMessage(from, {
                video: buffer,
                caption: 'View-once unlocked 👀'
            }, { quoted: mek });

        } else if (mediaType === 'audio') {
            await conn.sendMessage(from, {
                audio: buffer,
                mimetype: content.mimetype || 'audio/mpeg',
                ptt: content.ptt || false
            }, { quoted: mek });

        } else if (mediaType === 'sticker') {
            await conn.sendMessage(from, {
                sticker: buffer
            }, { quoted: mek });

        } else {
            await conn.sendMessage(from, {
                document: buffer,
                mimetype: content.mimetype || 'application/octet-stream',
                fileName: content.fileName || 'file'
            }, { quoted: mek });
        }

        try {
            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
        } catch (_) {}

    } catch (e) {
        console.error('❌ VV Error:', e);
        return reply(`Failed: ${e.message}`);
    }
});

