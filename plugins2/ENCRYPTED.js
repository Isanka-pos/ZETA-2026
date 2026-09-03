// plugins/encrypt.js

const { cmd } = require('../command');
const crypto = require('crypto');

const SECRET_KEY = crypto.createHash('sha256').update('zeta-md-encryption-key').digest();
const IV_LENGTH = 16;

function encryptText(text) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', SECRET_KEY, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
}

function decryptText(text) {
    const textParts = text.split(':');
    if (textParts.length !== 2) throw new Error('Invalid code format');
    const iv = Buffer.from(textParts[0], 'hex');
    const encryptedText = Buffer.from(textParts[1], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-cbc', SECRET_KEY, iv);
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
}

// 1. ENCRYPT COMMAND
cmd({
    pattern: 'encrypt',
    alias: ['enc'],
    desc: 'Encrypt any text message using AES-256',
    category: 'utility',
    react: '🔒',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ කරුණාකර Encrypt කිරීමට අවශ්‍ය පණිවිඩය ලබාදෙන්න.\n\nඋදාහරණ: .encrypt Hello World`);
        }

        const encryptedCode = encryptText(q);

        // 1. පළමු මැසේජ් එක: Caption එක
        await reply(`🔒 *Encrypted Code එක පහත මැසේජ් එකෙන් යවන ලදී:*`);

        // 2. දෙවන මැසේජ් එක: Encrypted Code එක පමණක් (Copy කරගැනීමට පහසු ලෙස)
        return await conn.sendMessage(from, { text: encryptedCode }, { quoted: mek });

    } catch (error) {
        console.error('Encrypt Error:', error);
        return reply(`❌ පණිවිඩය Encrypt කිරීමේදී දෝෂයක් සිදු විය.`);
    }
});

// 2. DECRYPT COMMAND
cmd({
    pattern: 'decrypt',
    alias: ['dec'],
    desc: 'Decrypt an encrypted code message',
    category: 'utility',
    react: '🔓',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ කරුණාකර Decrypt කිරීමට අවශ්‍ය Code එක ලබාදෙන්න.\n\nඋදාහරණ: .decrypt <code_here>`);
        }

        const decryptedText = decryptText(q.trim());

        // 1. පළමු මැසේජ් එක: Caption එක
        await reply(`🔓 *Decrypted Message එක පහත මැසේජ් එකෙන් යවන ලදී:*`);

        // 2. දෙවන මැසේජ් එක: Decrypted Text එක පමණක්
        return await conn.sendMessage(from, { text: decryptedText }, { quoted: mek });

    } catch (error) {
        console.error('Decrypt Error:', error);
        return reply(`❌ Decrypt කිරීමට නොහැකි විය! ලබාදුන් Code එක වැරදි හෝ වෙනස් කරන ලද එකක් විය හැක.`);
    }
});
