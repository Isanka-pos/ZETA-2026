// plugins/paid.js

const { cmd } = require('../command');
const config = require('../config');

// ===== Bold Font Functions =====
const bold = {
    text: (text) => {
        const map = {
            'A': '𝐀', 'B': '𝐁', 'C': '𝐂', 'D': '𝐃', 'E': '𝐄', 'F': '𝐅', 'G': '𝐆',
            'H': '𝐇', 'I': '𝐈', 'J': '𝐉', 'K': '𝐊', 'L': '𝐋', 'M': '𝐌', 'N': '𝐍',
            'O': '𝐎', 'P': '𝐏', 'Q': '𝐐', 'R': '𝐑', 'S': '𝐒', 'T': '𝐓', 'U': '𝐔',
            'V': '𝐕', 'W': '𝐖', 'X': '𝐗', 'Y': '𝐘', 'Z': '𝐙',
            'a': '𝐚', 'b': '𝐛', 'c': '𝐜', 'd': '𝐝', 'e': '𝐞', 'f': '𝐟', 'g': '𝐠',
            'h': '𝐡', 'i': '𝐢', 'j': '𝐣', 'k': '𝐤', 'l': '𝐥', 'm': '𝐦', 'n': '𝐧',
            'o': '𝐨', 'p': '𝐩', 'q': '𝐪', 'r': '𝐫', 's': '𝐬', 't': '𝐭', 'u': '𝐮',
            'v': '𝐯', 'w': '𝐰', 'x': '𝐱', 'y': '𝐲', 'z': '𝐳',
            '0': '𝟎', '1': '𝟏', '2': '𝟐', '3': '𝟑', '4': '𝟒',
            '5': '𝟓', '6': '𝟔', '7': '𝟕', '8': '𝟖', '9': '𝟗'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    italic: (text) => {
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
    double: (text) => {
        const map = {
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾',
            'H': 'ℍ', 'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ',
            'O': '𝕆', 'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌',
            'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ',
            '0': '𝟘', '1': '𝟙', '2': '𝟚', '3': '𝟛', '4': '𝟜',
            '5': '𝟝', '6': '𝟞', '7': '𝟟', '8': '𝟠', '9': '𝟡'
        };
        return text.split('').map(char => map[char] || char).join('');
    }
};

// ===== Owner Number =====
const OWNER_NUMBER = '94765901096';

// ===== Authorized Users List =====
const AUTHORIZED_USERS = [
    '94765901096','94765480861',
];

// ============================================
// 📝 COMMAND: .PAID
// ============================================
cmd({
    pattern: 'paid',
    desc: 'Access premium APK collection',
    category: 'premium',
    react: '💎',
    filename: __filename,
    dontAddCommandList: true
},
async (conn, mek, m, { from, reply }) => {

    try {
        const userNumber = from.split('@')[0];
        
        const isAuthorized = AUTHORIZED_USERS.includes(userNumber) || 
                            AUTHORIZED_USERS.includes('94' + userNumber) ||
                            AUTHORIZED_USERS.includes(userNumber.replace(/^94/, ''));

        if (!isAuthorized) {
            return reply(`⚠️ 𝐀𝐂𝐂𝐄𝐒𝐒 𝐃𝐄𝐍𝐈𝐄𝐃

❌ You are not authorized!

💎 This is a Premium Feature
🔒 Only Authorized Users Can Access

📌 Contact Owner: 94763353368

⚡ Powered by ZETA MD`);
        }

        const premiumContent = `${bold.text('💧🩵 𝗡𝗘𝗪 𝗨𝗦𝗘𝗙𝗨𝗟𝗟 𝗔𝗣𝗞 𝗖𝗢𝗟𝗟𝗘𝗖𝗧𝗜𝗢𝗡 🩵💧')}

${bold.italic('🫟 AUTO CAPTION ADD APK PRO 🫟')}
*https://www.mediafire.com/file/erh0si77i8qsigl/Captions+AI+-+Captune_1.13.9_(0).apk/file*

${bold.italic('🫟 INSH0T PR0 🫟')}
*https://www.mediafire.com/file/5gvx5wlu94f79hm/InShot_2.9.10_(0).apk/file*

${bold.italic('🫟 N@N0 AI PR0 🫟')}
*https://www.mediafire.com/file/kdagri2g8pgxxc5/Nano+AI+V1.7.6+premium_(0).apk/file*

${bold.italic('🫟 SN@P ED!T PR0 🫟')}
*https://www.mediafire.com/file/7spjgavgtank5sx/SnapEdit_7.6.7_(0).apk/file*

${bold.italic('🫟 M@G!C ERAS€R PR0 🫟')}
*https://www.mediafire.com/file/jgdqpqrp2blvh7a/Magic+Eraser_3.1.21.apk/file*

${bold.italic('🫟 VOICE RECORDER PRO 🫟')}
*https://www.mediafire.com/file/3ziyd0rni88dv2p/Voice+Recorder+-+VoiceTap_4.7.54_(0).apk/file*

${bold.italic('🫟 H0L!X AI PR0 🫟')}
*https://www.mediafire.com/file/3guo8qeyrerehd6/Holix+AI+V1.0.9+Fixed_(1).apk/file*

┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅
${bold.text('💥 Fᴏʟʟᴏᴡ Fᴏʀ Mᴏʀᴇ :')}
*https://whatsapp.com/channel/0029Vb7kCZA7NoZyxhQX561k*

${bold.text('🌸 Pᴏᴡᴇʀᴇᴅ Bʏ :')}
> SASUKE
> GLITCH PHANTOMS
> ZERO TECH ZONE

${bold.italic('Tʜɪꜱ Iꜱ Fᴏʀ Eᴅᴜᴄᴀᴛɪᴏɴ Pᴜʀᴘᴏꜱᴇꜱ Oɴʟʏ. Dᴏ Nᴏᴛ Uꜱᴇ Iᴛ Fᴏʀ Aɴʏ Iʟʟᴇɢᴀʟ Aᴄᴛɪᴠɪᴛɪᴇꜱ.')}
┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅┅`;

        await reply(premiumContent);
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

    } catch (error) {
        console.error('❌ PAID ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});

// ============================================
// 📝 ADD USER (Owner Only)
// ============================================
cmd({
    pattern: 'adduser',
    desc: 'Add user to authorized list',
    category: 'owner',
    react: '➕',
    filename: __filename,
    dontAddCommandList: true
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const userNumber = from.split('@')[0];
        
        if (userNumber !== OWNER_NUMBER && userNumber !== '94' + OWNER_NUMBER && userNumber !== OWNER_NUMBER.replace(/^94/, '')) {
            return reply(`⚠️ 𝐀𝐂𝐂𝐄𝐒𝐒 𝐃𝐄𝐍𝐈𝐄𝐃

❌ Only Bot Owner Can Use!

🔒 This Command is Restricted to Owner Only

📞 Owner Number: ${OWNER_NUMBER}

⚡ Powered by ZETA MD`);
        }

        if (!args.length) {
            return reply(`➕ Add User Command

Usage: .adduser <number>
Example: .adduser 94712345678

Current Authorized Users:
${AUTHORIZED_USERS.map((num, i) => `${i + 1}. ${num}`).join('\n')}

Total: ${AUTHORIZED_USERS.length} users`);
        }

        const newUser = args[0].replace(/[^0-9]/g, '');
        if (!newUser) {
            return reply(`❌ Invalid number!`);
        }

        if (AUTHORIZED_USERS.includes(newUser) || AUTHORIZED_USERS.includes('94' + newUser) || AUTHORIZED_USERS.includes(newUser.replace(/^94/, ''))) {
            return reply(`✅ User already authorized!`);
        }

        AUTHORIZED_USERS.push(newUser);
        await reply(`✅ User Added Successfully!

📱 Number: ${newUser}
👤 Status: Authorized

Current Authorized Users:
${AUTHORIZED_USERS.map((num, i) => `${i + 1}. ${num}`).join('\n')}

Total: ${AUTHORIZED_USERS.length} users`);

    } catch (error) {
        console.error('❌ ADDUSER ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});

// ============================================
// 📝 REMOVE USER (Owner Only)
// ============================================
cmd({
    pattern: 'removeuser',
    desc: 'Remove user from authorized list',
    category: 'owner',
    react: '➖',
    filename: __filename,
    dontAddCommandList: true
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const userNumber = from.split('@')[0];
        
        if (userNumber !== OWNER_NUMBER && userNumber !== '94' + OWNER_NUMBER && userNumber !== OWNER_NUMBER.replace(/^94/, '')) {
            return reply(`⚠️ 𝐀𝐂𝐂𝐄𝐒𝐒 𝐃𝐄𝐍𝐈𝐄𝐃

❌ Only Bot Owner Can Use!

🔒 This Command is Restricted to Owner Only

📞 Owner Number: ${OWNER_NUMBER}

⚡ Powered by ZETA MD`);
        }

        if (!args.length) {
            return reply(`➖ Remove User Command

Usage: .removeuser <number>
Example: .removeuser 94712345678

Current Authorized Users:
${AUTHORIZED_USERS.map((num, i) => `${i + 1}. ${num}`).join('\n')}

Total: ${AUTHORIZED_USERS.length} users`);
        }

        const removeUser = args[0].replace(/[^0-9]/g, '');
        if (!removeUser) {
            return reply(`❌ Invalid number!`);
        }

        if (removeUser === OWNER_NUMBER || removeUser === '94' + OWNER_NUMBER || removeUser === OWNER_NUMBER.replace(/^94/, '')) {
            return reply(`❌ Cannot remove Bot Owner!`);
        }

        const index = AUTHORIZED_USERS.findIndex(num => 
            num === removeUser || 
            num === '94' + removeUser || 
            num === removeUser.replace(/^94/, '')
        );

        if (index === -1) {
            return reply(`❌ User not found in authorized list!`);
        }

        const removed = AUTHORIZED_USERS[index];
        AUTHORIZED_USERS.splice(index, 1);
        await reply(`✅ User Removed Successfully!

📱 Number: ${removed}
👤 Status: Removed

Current Authorized Users:
${AUTHORIZED_USERS.map((num, i) => `${i + 1}. ${num}`).join('\n')}

Total: ${AUTHORIZED_USERS.length} users`);

    } catch (error) {
        console.error('❌ REMOVEUSER ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});

// ============================================
// 📝 LIST USERS (Owner Only)
// ============================================
cmd({
    pattern: 'listusers',
    desc: 'List all authorized users',
    category: 'owner',
    react: '📋',
    filename: __filename,
    dontAddCommandList: true
},
async (conn, mek, m, { from, reply }) => {

    try {
        const userNumber = from.split('@')[0];
        
        if (userNumber !== OWNER_NUMBER && userNumber !== '94' + OWNER_NUMBER && userNumber !== OWNER_NUMBER.replace(/^94/, '')) {
            return reply(`⚠️ 𝐀𝐂𝐂𝐄𝐒𝐒 𝐃𝐄𝐍𝐈𝐄𝐃

❌ Only Bot Owner Can Use!

🔒 This Command is Restricted to Owner Only

📞 Owner Number: ${OWNER_NUMBER}

⚡ Powered by ZETA MD`);
        }

        if (!AUTHORIZED_USERS.length) {
            return reply(`📋 No authorized users found!`);
        }

        let list = `📋 Authorized Users List\n\n`;
        AUTHORIZED_USERS.forEach((num, i) => {
            const isOwner = num === OWNER_NUMBER || num === '94' + OWNER_NUMBER || num === OWNER_NUMBER.replace(/^94/, '');
            list += `${i + 1}. ${num} ${isOwner ? '👑' : ''}\n`;
        });
        list += `\n📊 Total: ${AUTHORIZED_USERS.length} users`;

        await reply(list);

    } catch (error) {
        console.error('❌ LISTUSERS ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
