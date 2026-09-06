
// plugins/encrypt.js

const { cmd } = require('../command');
const crypto = require('crypto');

// Secret key එකක් සාදා ගැනීම (AES-256 සඳහා bytes 32 ක key එකක්)
const SECRET_KEY = crypto.createHash('sha256').update('zeta-md-encryption-key').digest();
const IV_LENGTH = 16;

// Text එක Encrypt කරන ශ්‍රිතය
function encryptText(text) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', SECRET_KEY, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return iv.toString('hex') + ':' + encrypted;
}

// Encrypted Text එක Decrypt කරන ශ්‍රිතය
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
            return reply(`❌ *කරුණාකර Encrypt කිරීමට අවශ්‍ය වචනය හෝ පණිවිඩය ලබාදෙන්න.*\n\n*භාවිතය:* \n.encrypt <ඔබේ පණිවිඩය>\n\n*උදාහරණ:* \n.encrypt Hello World`);
        }

        const encryptedCode = encryptText(q);

        let resultText = `🔒 *ENCRYPTED MESSAGE* 🔒\n\n`;
        resultText += `📝 *Original Text:* ${q}\n\n`;
        resultText += `🔑 *Encrypted Code:*\n\`\`\`${encryptedCode}\`\`\`\n\n`;
        resultText += `> 💡 *සටහන:* මෙම පණිවිඩය නැවත කියවීමට \`.decrypt ${encryptedCode}\` ලෙස යවන්න.\n\n`;
        resultText += `*⚡ Powered by ZETA MD*`;

        return reply(resultText);

    } catch (error) {
        console.error('Encrypt Error:', error);
        return reply(`❌ *පණිවිඩය Encrypt කිරීමේදී දෝෂයක් සිදු විය.*`);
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
            return reply(`❌ *කරුණාකර Decrypt කිරීමට අවශ්‍ය Encrypted Code එක ලබාදෙන්න.*\n\n*භාවිතය:* \n.decrypt <Encrypted Code>\n\n*උදාහරණ:* \n.decrypt <code_here>`);
        }

        const decryptedText = decryptText(q.trim());

        let resultText = `🔓 *DECRYPTED MESSAGE* 🔓\n\n`;
        resultText += `🔑 *Decrypted Text:*\n*${decryptedText}*\n\n`;
        resultText += `*⚡ Powered by ZETA MD*`;

        return reply(resultText);

    } catch (error) {
        console.error('Decrypt Error:', error);
        return reply(`❌ *Decrypt කිරීමට නොහැකි විය! ලබාදුන් Code එක වැරදි හෝ වෙනස් කරන ලද එකක් විය හැක.*`);
    }
});
