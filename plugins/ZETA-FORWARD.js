// plugins/forward.js

const { cmd } = require('../command');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// ===== 𝑭𝑨𝑵𝑪𝒀 𝑻𝑬𝑿𝑻 𝑮𝑬𝑵𝑬𝑹𝑨𝑻𝑶𝑹 =====
const fancyText = {
    // 𝑩𝒐𝒍𝒅 𝑰𝒕𝒂𝒍𝒊𝒄
    boldItalic: (text) => {
        const map = {
            'A': '𝑨', 'B': '𝑩', 'C': '𝑪', 'D': '𝑫', 'E': '𝑬', 'F': '𝑭', 'G': '𝑮',
            'H': '𝑯', 'I': '𝑰', 'J': '𝑱', 'K': '𝑲', 'L': '𝑳', 'M': '𝑴', 'N': '𝑵',
            'O': '𝑶', 'P': '𝑷', 'Q': '𝑸', 'R': '𝑹', 'S': '𝑺', 'T': '𝑻', 'U': '𝑼',
            'V': '𝑽', 'W': '𝑾', 'X': '𝑿', 'Y': '𝒀', 'Z': '𝒁',
            'a': '𝒂', 'b': '𝒃', 'c': '𝒄', 'd': '𝒅', 'e': '𝒆', 'f': '𝒇', 'g': '𝒈',
            'h': '𝒉', 'i': '𝒊', 'j': '𝒋', 'k': '𝒌', 'l': '𝒍', 'm': '𝒎', 'n': '𝒏',
            'o': '𝒐', 'p': '𝒑', 'q': '𝒒', 'r': '𝒓', 's': '𝒔', 't': '𝒕', 'u': '𝒖',
            'v': '𝒗', 'w': '𝒘', 'x': '𝒙', 'y': '𝒚', 'z': '𝒛'
        };
        return text.split('').map(char => map[char] || char).join('');
    },

    // 𝕸𝖆𝖙𝖍 𝕯𝖔𝖚𝖇𝖑𝖊 𝕾𝖙𝖗𝖚𝖈𝖐
    doubleStruck: (text) => {
        const map = {
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾',
            'H': 'ℍ', 'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ',
            'O': '𝕆', 'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌',
            'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ',
            'a': '𝕒', 'b': '𝕓', 'c': '𝕔', 'd': '𝕕', 'e': '𝕖', 'f': '𝕗', 'g': '𝕘',
            'h': '𝕙', 'i': '𝕚', 'j': '𝕛', 'k': '𝕜', 'l': '𝕝', 'm': '𝕞', 'n': '𝕟',
            'o': '𝕠', 'p': '𝕡', 'q': '𝕢', 'r': '𝕣', 's': '𝕤', 't': '𝕥', 'u': '𝕦',
            'v': '𝕧', 'w': '𝕨', 'x': '𝕩', 'y': '𝕪', 'z': '𝕫'
        };
        return text.split('').map(char => map[char] || char).join('');
    },

    // 🅂🅀🅄🄰🅁🄴 🅂🅃🅈🄻🄴
    square: (text) => {
        const map = {
            'A': '🅰', 'B': '🅱', 'C': '🅲', 'D': '🅳', 'E': '🅴', 'F': '🅵', 'G': '🅶',
            'H': '🅷', 'I': '🅸', 'J': '🅹', 'K': '🅺', 'L': '🅻', 'M': '🅼', 'N': '🅽',
            'O': '🅾', 'P': '🅿', 'Q': '🆀', 'R': '🆁', 'S': '🆂', 'T': '🆃', 'U': '🆄',
            'V': '🆅', 'W': '🆆', 'X': '🆇', 'Y': '🆈', 'Z': '🆉',
            'a': '🅰', 'b': '🅱', 'c': '🅲', 'd': '🅳', 'e': '🅴', 'f': '🅵', 'g': '🅶',
            'h': '🅷', 'i': '🅸', 'j': '🅹', 'k': '🅺', 'l': '🅻', 'm': '🅼', 'n': '🅽',
            'o': '🅾', 'p': '🅿', 'q': '🆀', 'r': '🆁', 's': '🆂', 't': '🆃', 'u': '🆄',
            'v': '🆅', 'w': '🆆', 'x': '🆇', 'y': '🆈', 'z': '🆉'
        };
        return text.split('').map(char => map[char] || char).join('');
    },

    // Ⓒⓘⓡⓒⓛⓔ
    circle: (text) => {
        const map = {
            'A': 'Ⓐ', 'B': 'Ⓑ', 'C': 'Ⓒ', 'D': 'Ⓓ', 'E': 'Ⓔ', 'F': 'Ⓕ', 'G': 'Ⓖ',
            'H': 'Ⓗ', 'I': 'Ⓘ', 'J': 'Ⓙ', 'K': 'Ⓚ', 'L': 'Ⓛ', 'M': 'Ⓜ', 'N': 'Ⓝ',
            'O': 'Ⓞ', 'P': 'Ⓟ', 'Q': 'Ⓠ', 'R': 'Ⓡ', 'S': 'Ⓢ', 'T': 'Ⓣ', 'U': 'Ⓤ',
            'V': 'Ⓥ', 'W': 'Ⓦ', 'X': 'Ⓧ', 'Y': 'Ⓨ', 'Z': 'Ⓩ',
            'a': 'ⓐ', 'b': 'ⓑ', 'c': 'ⓒ', 'd': 'ⓓ', 'e': 'ⓔ', 'f': 'ⓕ', 'g': 'ⓖ',
            'h': 'ⓗ', 'i': 'ⓘ', 'j': 'ⓙ', 'k': 'ⓚ', 'l': 'ⓛ', 'm': 'ⓜ', 'n': 'ⓝ',
            'o': 'ⓞ', 'p': 'ⓟ', 'q': 'ⓠ', 'r': 'ⓡ', 's': 'ⓢ', 't': 'ⓣ', 'u': 'ⓤ',
            'v': 'ⓥ', 'w': 'ⓦ', 'x': 'ⓧ', 'y': 'ⓨ', 'z': 'ⓩ'
        };
        return text.split('').map(char => map[char] || char).join('');
    },

    // 🄼🄾🄽🄾🅂🄿🄰🄲🄴
    monospace: (text) => {
        const map = {
            'A': '𝙰', 'B': '𝙱', 'C': '𝙲', 'D': '𝙳', 'E': '𝙴', 'F': '𝙵', 'G': '𝙶',
            'H': '𝙷', 'I': '𝙸', 'J': '𝙹', 'K': '𝙺', 'L': '𝙻', 'M': '𝙼', 'N': '𝙽',
            'O': '𝙾', 'P': '𝙿', 'Q': '𝚀', 'R': '𝚁', 'S': '𝚂', 'T': '𝚃', 'U': '𝚄',
            'V': '𝚅', 'W': '𝚆', 'X': '𝚇', 'Y': '𝚈', 'Z': '𝚉',
            'a': '𝚊', 'b': '𝚋', 'c': '𝚌', 'd': '𝚍', 'e': '𝚎', 'f': '𝚏', 'g': '𝚐',
            'h': '𝚑', 'i': '𝚒', 'j': '𝚓', 'k': '𝚔', 'l': '𝚕', 'm': '𝚖', 'n': '𝚗',
            'o': '𝚘', 'p': '𝚙', 'q': '𝚚', 'r': '𝚛', 's': '𝚜', 't': '𝚝', 'u': '𝚞',
            'v': '𝚟', 'w': '𝚠', 'x': '𝚡', 'y': '𝚢', 'z': '𝚣'
        };
        return text.split('').map(char => map[char] || char).join('');
    },

    // 🄵🅁🄰🄺🅃🅄🅁
    fraktur: (text) => {
        const map = {
            'A': '𝔄', 'B': '𝔅', 'C': '𝔇', 'D': '𝔇', 'E': '𝔈', 'F': '𝔉', 'G': '𝔊',
            'H': 'ℌ', 'I': 'ℑ', 'J': '𝔍', 'K': '𝔎', 'L': '𝔏', 'M': '𝔐', 'N': '𝔑',
            'O': '𝔒', 'P': '𝔓', 'Q': '𝔔', 'R': 'ℜ', 'S': '𝔖', 'T': '𝔗', 'U': '𝔘',
            'V': '𝔙', 'W': '𝔚', 'X': '𝔛', 'Y': '𝔜', 'Z': 'ℨ',
            'a': '𝔞', 'b': '𝔟', 'c': '𝔠', 'd': '𝔡', 'e': '𝔢', 'f': '𝔣', 'g': '𝔤',
            'h': '𝔥', 'i': '𝔦', 'j': '𝔧', 'k': '𝔨', 'l': '𝔩', 'm': '𝔪', 'n': '𝔫',
            'o': '𝔬', 'p': '𝔭', 'q': '𝔮', 'r': '𝔯', 's': '𝔰', 't': '𝔱', 'u': '𝔲',
            'v': '𝔳', 'w': '𝔴', 'x': '𝔵', 'y': '𝔶', 'z': '𝔷'
        };
        return text.split('').map(char => map[char] || char).join('');
    }
};

// ===== 𝓕𝓪𝓷𝓬𝔂 𝓕𝓾𝓷𝓬𝓽𝓲𝓸𝓷𝓼 =====
const fancy = {
    // 🅵🅾🆁 🅷🅴🅰🅳🅴🆁
    header: (text) => `╔══════✧• ${fancyText.boldItalic(text)} •✧══════╗`,

    // 🅵🅾🆁 🅵🅾🅾🆃🅴🆁
    footer: (text) => `╚══════✧• ${fancyText.boldItalic(text)} •✧══════╝`,

    // 🅵🅾🆁 🅻🅸🅽🅴 🆂🅴🅿🅰🆁🅰🆃🅾🆁
    line: () => `┊ ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*`,

    // 🅵🅾🆁 🅱🆄🅻🅻🅴🆃 🅿🅾🅸🅽🆃
    bullet: (text) => `┊ ✦ ${fancyText.boldItalic(text)}`,

    // 🅵🅾🆁 🅴🅼🅾🅹🅸 🅱🅰🅲🅺🅶🆁🅾🆄🅽🅳
    emojiBg: (emoji, text) => `${emoji} ${fancyText.doubleStruck(text)}`,

    // 🅵🅾🆁 🅱🅾🅻🅳 🆃🅴🆇🆃
    bold: (text) => `*${fancyText.boldItalic(text)}*`,

    // 🅵🅾🆁 🅲🅾🅳🅴 🅱🅻🅾🅲🅺
    code: (text) => `\`${fancyText.monospace(text)}\``
};

// තාවකාලික ගබඩා ඩිරෙක්ටරිය
const TEMP_DIR = path.join(__dirname, '../temp');
if (!fs.existsSync(TEMP_DIR)) {
    fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// මාධ්‍ය බාගත කිරීමේ ශ්‍රිතය
async function downloadMedia(conn, message, from) {
    try {
        let mediaMessage = null;
        let mediaType = null;

        if (message?.imageMessage) {
            mediaMessage = message.imageMessage;
            mediaType = 'image';
        } else if (message?.videoMessage) {
            mediaMessage = message.videoMessage;
            mediaType = 'video';
        } else if (message?.documentMessage) {
            mediaMessage = message.documentMessage;
            mediaType = 'document';
        } else if (message?.audioMessage) {
            mediaMessage = message.audioMessage;
            mediaType = 'audio';
        } else if (message?.stickerMessage) {
            mediaMessage = message.stickerMessage;
            mediaType = 'sticker';
        } else if (message?.extendedTextMessage?.contextInfo?.quotedMessage) {
            const quoted = message.extendedTextMessage.contextInfo.quotedMessage;
            if (quoted?.imageMessage) {
                mediaMessage = quoted.imageMessage;
                mediaType = 'image';
            } else if (quoted?.videoMessage) {
                mediaMessage = quoted.videoMessage;
                mediaType = 'video';
            } else if (quoted?.documentMessage) {
                mediaMessage = quoted.documentMessage;
                mediaType = 'document';
            } else if (quoted?.audioMessage) {
                mediaMessage = quoted.audioMessage;
                mediaType = 'audio';
            } else if (quoted?.stickerMessage) {
                mediaMessage = quoted.stickerMessage;
                mediaType = 'sticker';
            }
        }

        if (!mediaMessage) {
            return null;
        }

        const mediaBuffer = await conn.downloadMediaMessage(
            { message: { [mediaType + 'Message']: mediaMessage } },
            'buffer'
        );

        const extension = mediaMessage.fileName 
            ? path.extname(mediaMessage.fileName) 
            : mediaType === 'image' ? '.jpg' 
            : mediaType === 'video' ? '.mp4' 
            : mediaType === 'audio' ? '.mp3' 
            : mediaType === 'sticker' ? '.webp' 
            : '.bin';

        const fileName = `${Date.now()}_${mediaType}${extension}`;
        const filePath = path.join(TEMP_DIR, fileName);
        fs.writeFileSync(filePath, mediaBuffer);

        return {
            buffer: mediaBuffer,
            path: filePath,
            type: mediaType,
            fileName: mediaMessage.fileName || fileName,
            mimeType: mediaMessage.mimetype || `application/${mediaType}`,
            caption: mediaMessage.caption || '',
            size: mediaBuffer.length
        };

    } catch (error) {
        console.error('❌ DOWNLOAD MEDIA ERROR:', error);
        return null;
    }
}

cmd({
    pattern: 'fw',
    alias: ['forward', '', ''],
    desc: 'Forward media to another group or number',
    category: 'utility',
    react: '📤',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        if (!args[0]) {
            return reply(`╔══════✧• ${fancyText.boldItalic('𝑭𝑾 𝑪𝑶𝑴𝑴𝑨𝑵𝑫')} •✧══════╗
┊
${fancy.bullet('『 📤 』𝑭𝒐𝒓𝒘𝒂𝒓𝒅 𝑴𝒆𝒅𝒊𝒂 𝑪𝒐𝒎𝒎𝒂𝒏𝒅')}
┊
${fancy.line()}
┊
${fancy.bullet('『 📌 』𝑼𝒔𝒂𝒈𝒆:')}
┊  ${fancy.code('.fw [JID]')}
┊  ${fancy.code('.fw [JID] [caption]')}
┊
${fancy.bullet('『 📝 』𝑬𝒙𝒂𝒎𝒑𝒍𝒆𝒔:')}
┊  ${fancy.code('.fw 94712345678@s.whatsapp.net')}
┊  ${fancy.code('.fw 120363123456789@g.us')}
┊  ${fancy.code('.fw 94712345678@s.whatsapp.net Hello!')}
┊
${fancy.bullet('『 ℹ️ 』𝑯𝒐𝒘 𝒕𝒐 𝒖𝒔𝒆:')}
┊  ① ${fancyText.boldItalic('Reply to media')}
┊  ② ${fancyText.boldItalic('Type .fw [JID]')}
┊  ③ ${fancyText.boldItalic('Media forwarded!')}
┊
${fancy.line()}
┊
${fancy.bullet('『 📱 』𝑱𝑰𝑫 𝑭𝒐𝒓𝒎𝒂𝒕𝒔:')}
┊  🏢 ${fancy.code('120363123456789@g.us')}
┊  👤 ${fancy.code('94712345678@s.whatsapp.net')}
┊
${fancy.bullet('『 ⚡ 』𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝒃𝒚')}
${fancy.emojiBg('⚡', '𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`);
        }

        let targetJid = args[0];
        let customCaption = args.slice(1).join(' ') || '';

        if (!targetJid.includes('@')) {
            if (targetJid.startsWith('0')) {
                targetJid = '94' + targetJid.slice(1);
            }
            targetJid = targetJid + '@s.whatsapp.net';
        }

        const quotedMsg = mek.quoted || m.quoted;
        if (!quotedMsg) {
            return reply(`╔══════✧• ${fancyText.boldItalic('𝑬𝑹𝑹𝑶𝑹')} •✧══════╗
┊
${fancy.bullet('『 ❌ 』𝑵𝒐 𝒎𝒆𝒅𝒊𝒂 𝒇𝒐𝒖𝒏𝒅!')}
┊
${fancy.line()}
┊
${fancy.bullet('『 💡 』𝑻𝒊𝒑:')}
┊  ${fancyText.boldItalic('Reply to a media message')}
┊  ${fancyText.boldItalic('then type')} ${fancy.code('.fw [JID]')}
┊
${fancy.bullet('『 📱 』𝑺𝒖𝒑𝒑𝒐𝒓𝒕𝒆𝒅:')}
┊  📸 ${fancyText.boldItalic('Images')}
┊  🎥 ${fancyText.boldItalic('Videos')}
┊  📄 ${fancyText.boldItalic('Documents')}
┊  🎵 ${fancyText.boldItalic('Audio')}
┊  🎨 ${fancyText.boldItalic('Stickers')}
╚══════════════════════════╝`);
        }

        const progressMsg = await reply(`╔══════✧• ${fancyText.boldItalic('𝑭𝑶𝑹𝑾𝑨𝑹𝑫𝑰𝑵𝑮')} •✧══════╗
┊
${fancy.bullet('『 📤 』𝑷𝒓𝒐𝒄𝒆𝒔𝒔𝒊𝒏𝒈...')}
┊  ${fancyText.boldItalic('⏳ Downloading media...')}
┊
${fancy.bullet('『 🎯 』𝑻𝒂𝒓𝒈𝒆𝒕:')}
┊  ${fancy.code(targetJid)}
╚══════════════════════════╝`);

        const mediaData = await downloadMedia(conn, quotedMsg.message, from);
        if (!mediaData) {
            await conn.sendMessage(from, { 
                text: `╔══════✧• ${fancyText.boldItalic('𝑬𝑹𝑹𝑶𝑹')} •✧══════╗
┊
${fancy.bullet('『 ❌ 』𝑭𝒂𝒊𝒍𝒆𝒅 𝒕𝒐 𝒅𝒐𝒘𝒏𝒍𝒐𝒂𝒅')}
┊  ${fancyText.boldItalic('Media unavailable or corrupted')}
╚══════════════════════════╝`, 
                edit: progressMsg.key 
            });
            return;
        }

        let sentMessage = null;
        const caption = customCaption || mediaData.caption || `📤 ${fancyText.boldItalic('Forwarded from ZETA MINI')}`;

        try {
            const contextInfo = {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363184478475541@newsletter',
                    newsletterName: 'ZETA MINI',
                    serverMessageId: -1
                }
            };

            switch (mediaData.type) {
                case 'image':
                    sentMessage = await conn.sendMessage(targetJid, {
                        image: mediaData.buffer,
                        caption: caption,
                        contextInfo
                    });
                    break;

                case 'video':
                    sentMessage = await conn.sendMessage(targetJid, {
                        video: mediaData.buffer,
                        caption: caption,
                        contextInfo
                    });
                    break;

                case 'document':
                    sentMessage = await conn.sendMessage(targetJid, {
                        document: mediaData.buffer,
                        fileName: mediaData.fileName,
                        mimetype: mediaData.mimeType,
                        caption: caption,
                        contextInfo
                    });
                    break;

                case 'audio':
                    sentMessage = await conn.sendMessage(targetJid, {
                        audio: mediaData.buffer,
                        mimetype: 'audio/mpeg',
                        ptt: false,
                        contextInfo
                    });
                    break;

                case 'sticker':
                    sentMessage = await conn.sendMessage(targetJid, {
                        sticker: mediaData.buffer,
                        contextInfo
                    });
                    break;

                default:
                    await conn.sendMessage(from, { 
                        text: `╔══════✧• ${fancyText.boldItalic('𝑬𝑹𝑹𝑶𝑹')} •✧══════╗
┊
${fancy.bullet('『 ❌ 』𝑼𝒏𝒌𝒏𝒐𝒘𝒏 𝒎𝒆𝒅𝒊𝒂 𝒕𝒚𝒑𝒆')}
╚══════════════════════════╝`, 
                        edit: progressMsg.key 
                    });
                    return;
            }

            if (fs.existsSync(mediaData.path)) {
                fs.unlinkSync(mediaData.path);
            }

            const fileSize = (mediaData.size / 1024 / 1024).toFixed(2);
            await conn.sendMessage(from, {
                text: `╔══════✧• ${fancyText.boldItalic('𝑺𝑼𝑪𝑪𝑬𝑺𝑺')} •✧══════╗
┊
${fancy.bullet('『 ✅ 』𝑴𝒆𝒅𝒊𝒂 𝒇𝒐𝒓𝒘𝒂𝒓𝒅𝒆𝒅!')}
┊
${fancy.line()}
┊
${fancy.bullet('『 📊 』𝑫𝒆𝒕𝒂𝒊𝒍𝒔:')}
┊  📁 ${fancyText.boldItalic('Type')}  : ${fancyText.boldItalic(mediaData.type.toUpperCase())}
┊  📏 ${fancyText.boldItalic('Size')}  : ${fancyText.boldItalic(fileSize + ' MB')}
┊  📝 ${fancyText.boldItalic('Caption')}: ${fancyText.boldItalic(caption || 'None')}
┊  📱 ${fancyText.boldItalic('Target')} : ${fancy.code(targetJid)}
┊
${fancy.line()}
┊
${fancy.bullet('『 ⚡ 』𝑺𝒕𝒂𝒕𝒖𝒔')}
${fancy.emojiBg('🟢', '𝑺𝒖𝒄𝒄𝒆𝒔𝒔𝒇𝒖𝒍𝒍𝒚 𝑭𝒐𝒓𝒘𝒂𝒓𝒅𝒆𝒅')}
┊
${fancy.bullet('『 🤖 』𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝒃𝒚')}
${fancy.emojiBg('⚡', '𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`,
                edit: progressMsg.key
            });

        } catch (error) {
            console.error('❌ FORWARD ERROR:', error);
            
            if (mediaData?.path && fs.existsSync(mediaData.path)) {
                fs.unlinkSync(mediaData.path);
            }

            await conn.sendMessage(from, {
                text: `╔══════✧• ${fancyText.boldItalic('𝑬𝑹𝑹𝑶𝑹')} •✧══════╗
┊
${fancy.bullet('『 ❌ 』𝑭𝒐𝒓𝒘𝒂𝒓𝒅 𝒇𝒂𝒊𝒍𝒆𝒅!')}
┊
${fancy.line()}
┊
${fancy.bullet('『 💡 』𝑻𝒊𝒑𝒔:')}
┊  • ${fancyText.boldItalic('Check target JID')}
┊  • ${fancyText.boldItalic('Bot in target group?')}
┊  • ${fancyText.boldItalic('Try smaller file')}
┊
${fancy.bullet('『 🔧 』𝑬𝒓𝒓𝒐𝒓:')}
┊  ${fancy.code(error.message)}
╚══════════════════════════╝`,
                edit: progressMsg.key
            });
        }

    } catch (error) {
        console.error('❌ FW COMMAND ERROR:', error);
        return reply(`╔══════✧• ${fancyText.boldItalic('𝑬𝑹𝑹𝑶𝑹')} •✧══════╗
┊
${fancy.bullet('『 ❌ 』𝑺𝒚𝒔𝒕𝒆𝒎 𝒆𝒓𝒓𝒐𝒓')}
┊  ${fancy.code(error.message)}
╚══════════════════════════╝`);
    }
});

// 📋 JID එක සොයා ගැනීමට helper command එක
cmd({
    pattern: 'getjid',
    alias: ['', ''],
    desc: 'Get current group/number JID',
    category: 'utility',
    react: '🔍',
    filename: __filename
},
async (conn, mek, m, { from, reply, isGroup }) => {

    let info = '';
    if (isGroup) {
        const groupMetadata = await conn.groupMetadata(from);
        info = `╔══════✧• ${fancyText.boldItalic('𝑮𝑹𝑶𝑼𝑷 𝑰𝑵𝑭𝑶')} •✧══════╗
┊
${fancy.bullet('『 📱 』𝑮𝒓𝒐𝒖𝒑 𝑫𝒆𝒕𝒂𝒊𝒍𝒔')}
┊
${fancy.line()}
┊
${fancy.bullet('『 🆔 』𝑱𝑰𝑫')}
┊  ${fancy.code(from)}
┊
${fancy.bullet('『 📛 』𝑵𝒂𝒎𝒆')}
┊  ${fancyText.boldItalic(groupMetadata.subject || 'Unknown')}
┊
${fancy.bullet('『 👥 』𝑴𝒆𝒎𝒃𝒆𝒓𝒔')}
┊  ${fancyText.boldItalic(groupMetadata.participants?.length || 0)}
┊
${fancy.bullet('『 📅 』𝑪𝒓𝒆𝒂𝒕𝒆𝒅')}
┊  ${fancyText.boldItalic(groupMetadata.creation ? new Date(groupMetadata.creation * 1000).toLocaleDateString('si-LK') : 'Unknown')}
┊
${fancy.line()}
┊
${fancy.bullet('『 📋 』𝑪𝒐𝒑𝒚')}
┊  ${fancy.code(from)}
╚══════════════════════════╝`;
    } else {
        info = `╔══════✧• ${fancyText.boldItalic('𝑷𝑹𝑰𝑽𝑨𝑻𝑬 𝑪𝑯𝑨𝑻')} •✧══════╗
┊
${fancy.bullet('『 📱 』𝑪𝒉𝒂𝒕 𝑫𝒆𝒕𝒂𝒊𝒍𝒔')}
┊
${fancy.line()}
┊
${fancy.bullet('『 🆔 』𝑱𝑰𝑫')}
┊  ${fancy.code(from)}
┊
${fancy.bullet('『 📞 』𝑵𝒖𝒎𝒃𝒆𝒓')}
┊  ${fancyText.boldItalic(from.split('@')[0])}
┊
${fancy.line()}
┊
${fancy.bullet('『 📋 』𝑪𝒐𝒑𝒚')}
┊  ${fancy.code(from)}
╚══════════════════════════╝`;
    }

    await reply(info);
});

// 📊 ෆයිල් තොරතුරු
cmd({
    pattern: 'fileinfo',
    alias: ['fi', 'mediainfo'],
    desc: 'Get media file information',
    category: 'utility',
    react: 'ℹ️',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        const quotedMsg = mek.quoted || m.quoted;
        if (!quotedMsg) {
            return reply(`╔══════✧• ${fancyText.boldItalic('𝑭𝑰𝑳𝑬 𝑰𝑵𝑭𝑶')} •✧══════╗
┊
${fancy.bullet('『 ℹ️ 』𝑼𝒔𝒂𝒈𝒆:')}
┊  ${fancy.code('Reply to media with .fileinfo')}
┊
${fancy.bullet('『 📊 』𝑺𝒉𝒐𝒘𝒔:')}
┊  • ${fancyText.boldItalic('File type')}
┊  • ${fancyText.boldItalic('File size')}
┊  • ${fancyText.boldItalic('File name')}
┊  • ${fancyText.boldItalic('MIME type')}
┊  • ${fancyText.boldItalic('Dimensions')}
╚══════════════════════════╝`);
        }

        const mediaData = await downloadMedia(conn, quotedMsg.message, from);
        if (!mediaData) {
            return reply(`╔══════✧• ${fancyText.boldItalic('𝑬𝑹𝑹𝑶𝑹')} •✧══════╗
┊
${fancy.bullet('『 ❌ 』𝑴𝒆𝒅𝒊𝒂 𝒏𝒐𝒕 𝒇𝒐𝒖𝒏𝒅')}
╚══════════════════════════╝`);
        }

        const fileSize = (mediaData.size / 1024 / 1024).toFixed(2);
        let info = `╔══════✧• ${fancyText.boldItalic('𝑭𝑰𝑳𝑬 𝑰𝑵𝑭𝑶')} •✧══════╗
┊
${fancy.bullet('『 📊 』𝑭𝒊𝒍𝒆 𝑫𝒆𝒕𝒂𝒊𝒍𝒔')}
┊
${fancy.line()}
┊
${fancy.bullet('『 📁 』𝑻𝒚𝒑𝒆')}
┊  ${fancyText.boldItalic(mediaData.type.toUpperCase())}
┊
${fancy.bullet('『 📏 』𝑺𝒊𝒛𝒆')}
┊  ${fancyText.boldItalic(fileSize + ' MB')}
┊  ${fancyText.boldItalic('(' + mediaData.size + ' bytes)')}
┊
${fancy.bullet('『 📝 』𝑵𝒂𝒎𝒆')}
┊  ${fancyText.boldItalic(mediaData.fileName || 'Unknown')}
┊
${fancy.bullet('『 🔖 』𝑴𝑰𝑴𝑬')}
┊  ${fancyText.boldItalic(mediaData.mimeType || 'Unknown')}
┊
${fancy.bullet('『 📝 』𝑪𝒂𝒑𝒕𝒊𝒐𝒏')}
┊  ${fancyText.boldItalic(mediaData.caption || 'None')}`;

        if (mediaData.type === 'image' || mediaData.type === 'video') {
            const msg = quotedMsg.message[mediaData.type + 'Message'];
            if (msg?.width && msg?.height) {
                info += `
┊
${fancy.bullet('『 📐 』𝑫𝒊𝒎𝒆𝒏𝒔𝒊𝒐𝒏𝒔')}
┊  ${fancyText.boldItalic(msg.width + 'x' + msg.height)}`;
            }
        }

        info += `
┊
${fancy.line()}
┊
${fancy.bullet('『 ⚡ 』𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝒃𝒚')}
${fancy.emojiBg('⚡', '𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`;

        await reply(info);

        if (fs.existsSync(mediaData.path)) {
            fs.unlinkSync(mediaData.path);
        }

    } catch (error) {
        console.error('❌ FILE INFO ERROR:', error);
        return reply(`╔══════✧• ${fancyText.boldItalic('𝑬𝑹𝑹𝑶𝑹')} •✧══════╗
┊
${fancy.bullet('『 ❌ 』𝑺𝒚𝒔𝒕𝒆𝒎 𝒆𝒓𝒓𝒐𝒓')}
┊  ${fancy.code(error.message)}
╚══════════════════════════╝`);
    }
});
