// plugins/time.js

const { cmd } = require('../command');

// ===== 𝑭𝑨𝑵𝑪𝒀 𝑻𝑬𝑿𝑻 𝑮𝑬𝑵𝑬𝑹𝑨𝑻𝑶𝑹 =====
const fancyText = {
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
    doubleStruck: (text) => {
        const map = {
            'A': '𝔸', 'B': '𝔹', 'C': 'ℂ', 'D': '𝔻', 'E': '𝔼', 'F': '𝔽', 'G': '𝔾',
            'H': 'ℍ', 'I': '𝕀', 'J': '𝕁', 'K': '𝕂', 'L': '𝕃', 'M': '𝕄', 'N': 'ℕ',
            'O': '𝕆', 'P': 'ℙ', 'Q': 'ℚ', 'R': 'ℝ', 'S': '𝕊', 'T': '𝕋', 'U': '𝕌',
            'V': '𝕍', 'W': '𝕎', 'X': '𝕏', 'Y': '𝕐', 'Z': 'ℤ',
            '0': '𝟘', '1': '𝟙', '2': '𝟚', '3': '𝟛', '4': '𝟜',
            '5': '𝟝', '6': '𝟞', '7': '𝟟', '8': '𝟠', '9': '𝟡'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
    square: (text) => {
        const map = {
            'A': '🅰', 'B': '🅱', 'C': '🅲', 'D': '🅳', 'E': '🅴', 'F': '🅵', 'G': '🅶',
            'H': '🅷', 'I': '🅸', 'J': '🅹', 'K': '🅺', 'L': '🅻', 'M': '🅼', 'N': '🅽',
            'O': '🅾', 'P': '🅿', 'Q': '🆀', 'R': '🆁', 'S': '🆂', 'T': '🆃', 'U': '🆄',
            'V': '🆅', 'W': '🆆', 'X': '🆇', 'Y': '🆈', 'Z': '🆉'
        };
        return text.split('').map(char => map[char] || char).join('');
    },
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
    }
};

// ===== 📝 𝗖𝗢𝗠𝗠𝗔𝗡𝗗 𝟭: .𝗧𝗜𝗠𝗘 =====
cmd({
    pattern: 'time',
    alias: ['', '', '', ''],
    desc: 'Get current date and time',
    category: 'utility',
    react: '⏰',
    filename: __filename
},
async (conn, mek, m, { from, reply, sender, isGroup }) => {

    try {
        // ⏳ Typing indicator
        await conn.sendPresenceUpdate('composing', from);
        const typingDelay = Math.floor(Math.random() * 800) + 400;
        await new Promise(resolve => setTimeout(resolve, typingDelay));

        const now = new Date();
        
        // 🕐 Time formats
        const timeOptions = {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        };
        
        const dateOptions = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
        };

        const timeEN = now.toLocaleTimeString('en-US', timeOptions);
        const timeSI = now.toLocaleTimeString('si-LK', timeOptions);
        const dateEN = now.toLocaleDateString('en-US', dateOptions);
        const dateSI = now.toLocaleDateString('si-LK', dateOptions);
        
        const unixTimestamp = Math.floor(now.getTime() / 1000);
        const isoString = now.toISOString();

        const timezoneOffset = now.getTimezoneOffset();
        const timezoneString = timezoneOffset === 0 ? 'UTC' : 
            `UTC${timezoneOffset < 0 ? '+' : '-'}${Math.abs(Math.floor(timezoneOffset / 60)).toString().padStart(2, '0')}:${Math.abs(timezoneOffset % 60).toString().padStart(2, '0')}`;

        const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
        const weekNumber = Math.ceil((dayOfYear + new Date(now.getFullYear(), 0, 1).getDay() + 1) / 7);

        // 🌅 Greeting
        const hours = now.getHours();
        let greeting = '';
        if (hours < 12) greeting = '🌅 Good Morning!';
        else if (hours < 18) greeting = '☀️ Good Afternoon!';
        else if (hours < 21) greeting = '🌆 Good Evening!';
        else greeting = '🌙 Good Night!';

        const userName = sender?.name || sender?.pushName || 'User';
        const userNumber = from.split('@')[0];

        // 📤 Message
        const timeMessage = `
╔══════✧• ${fancyText.boldItalic('🕐 𝑻𝑰𝑴𝑬 & 𝑫𝑨𝑻𝑬')} •✧══════╗
┊
┊  ${greeting} ${fancyText.boldItalic(userName)}! 👋
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ${fancyText.boldItalic('『 ⏰ 』𝑪𝒖𝒓𝒓𝒆𝒏𝒕 𝑻𝒊𝒎𝒆')}
┊  🕐 ${fancyText.doubleStruck(timeEN)} 
┊  🕐 ${fancyText.boldItalic(timeSI)}
┊
┊  ${fancyText.boldItalic('『 📅 』𝑪𝒖𝒓𝒓𝒆𝒏𝒕 𝑫𝒂𝒕𝒆')}
┊  📆 ${fancyText.doubleStruck(dateEN)}
┊  📆 ${fancyText.boldItalic(dateSI)}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ${fancyText.boldItalic('『 📊 』𝑫𝒆𝒕𝒂𝒊𝒍𝒆𝒅 𝑰𝒏𝒇𝒐')}
┊  🕒 ${fancyText.boldItalic('Timezone')}   : ${fancyText.doubleStruck(timezoneString)}
┊  ⏱️ ${fancyText.boldItalic('Unix Stamp')} : ${fancyText.doubleStruck(unixTimestamp.toString())}
┊  📋 ${fancyText.boldItalic('ISO Format')} : ${fancyText.boldItalic(isoString)}
┊
┊  ${fancyText.boldItalic('『 📈 』𝑬𝒙𝒕𝒓𝒂 𝑰𝒏𝒇𝒐')}
┊  📅 ${fancyText.boldItalic('Day of Year')} : ${fancyText.doubleStruck(dayOfYear.toString())}
┊  📊 ${fancyText.boldItalic('Week Number')} : ${fancyText.doubleStruck(weekNumber.toString())}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ${fancyText.boldItalic('『 👤 』𝑹𝒆𝒒𝒖𝒆𝒔𝒕𝒆𝒅 𝑩𝒚')}
┊  📱 ${fancyText.boldItalic(userName)}
┊  📞 ${fancyText.doubleStruck(userNumber)}
${isGroup ? `┊  🏢 ${fancyText.boldItalic('Group Chat')}` : `┊  💬 ${fancyText.boldItalic('Private Chat')}`}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ⚡ ${fancyText.boldItalic('Powered by')} ${fancyText.doubleStruck('𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝
`.trim();

        await reply(timeMessage);

        // Quick options
        await new Promise(resolve => setTimeout(resolve, 300));
        
        await conn.sendMessage(from, {
            text: `╔══════✧• ${fancyText.boldItalic('𝑸𝑼𝑰𝑪𝑲 𝑶𝑷𝑻𝑰𝑶𝑵𝑺')} •✧══════╗
┊
┊  ${fancyText.boldItalic('『 ⚡ 』𝑸𝒖𝒊𝒄𝒌 𝑪𝒐𝒎𝒎𝒂𝒏𝒅𝒔')}
┊
┊  📅 ${fancyText.boldItalic('.date')}    - ${fancyText.boldItalic('Show only date')}
┊  🌍 ${fancyText.boldItalic('.timezone')} - ${fancyText.boldItalic('Show timezone info')}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ⚡ ${fancyText.boldItalic('Powered by')} ${fancyText.doubleStruck('𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`,
            quoted: mek
        });

    } catch (error) {
        console.error('❌ TIME ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ===== 📅 𝗖𝗢𝗠𝗠𝗔𝗡𝗗 𝟮: .𝗗𝗔𝗧𝗘 =====
cmd({
    pattern: 'date',
    alias: ['', ''],
    desc: 'Show only current date',
    category: 'utility',
    react: '📅',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        await conn.sendPresenceUpdate('composing', from);
        await new Promise(resolve => setTimeout(resolve, 500));

        const now = new Date();
        const dateOptions = {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long'
        };
        
        const dateEN = now.toLocaleDateString('en-US', dateOptions);
        const dateSI = now.toLocaleDateString('si-LK', dateOptions);

        const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
        const weekNumber = Math.ceil((dayOfYear + new Date(now.getFullYear(), 0, 1).getDay() + 1) / 7);

        await reply(`╔══════✧• ${fancyText.boldItalic('📅 𝑪𝑼𝑹𝑹𝑬𝑵𝑻 𝑫𝑨𝑻𝑬')} •✧══════╗
┊
┊  📆 ${fancyText.doubleStruck(dateEN)}
┊  📆 ${fancyText.boldItalic(dateSI)}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  📊 ${fancyText.boldItalic('Day Info')}
┊  📅 ${fancyText.boldItalic('Day of Year')} : ${fancyText.doubleStruck(dayOfYear.toString())}
┊  📊 ${fancyText.boldItalic('Week Number')} : ${fancyText.doubleStruck(weekNumber.toString())}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ⚡ ${fancyText.boldItalic('Powered by')} ${fancyText.doubleStruck('𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`);

    } catch (error) {
        console.error('❌ DATE ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ===== 🌍 𝗖𝗢𝗠𝗠𝗔𝗡𝗗 𝟯: .𝗧𝗜𝗠𝗘𝗭𝗢𝗡𝗘 =====
cmd({
    pattern: 'zone',
    alias: ['', '', ''],
    desc: 'Show timezone information',
    category: 'utility',
    react: '🌍',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        await conn.sendPresenceUpdate('composing', from);
        await new Promise(resolve => setTimeout(resolve, 500));

        const now = new Date();
        const timezoneOffset = now.getTimezoneOffset();
        const timezoneString = timezoneOffset === 0 ? 'UTC' : 
            `UTC${timezoneOffset < 0 ? '+' : '-'}${Math.abs(Math.floor(timezoneOffset / 60)).toString().padStart(2, '0')}:${Math.abs(timezoneOffset % 60).toString().padStart(2, '0')}`;

        // Sri Lanka timezone names
        const timezones = {
            'UTC': 'සාමාන්‍ය කාලය',
            'UTC+05:30': 'ශ්‍රී ලංකා කාලය',
            'UTC+05:45': 'නේපාල කාලය',
            'UTC+06:00': 'බංග්ලාදේශ කාලය',
            'UTC+07:00': 'තායිලන්ත කාලය',
            'UTC+08:00': 'චීන කාලය',
            'UTC+09:00': 'ජපන් කාලය',
            'UTC+10:00': 'ඕස්ට්‍රේලියානු කාලය',
            'UTC-05:00': 'ඇමරිකානු කාලය',
            'UTC-08:00': 'පැසිපික් කාලය'
        };

        const localName = timezones[timezoneString] || 'නොදන්නා කාල කලාපය';

        await reply(`╔══════✧• ${fancyText.boldItalic('🌍 𝑻𝑰𝑴𝑬𝒁𝑶𝑵𝑬')} •✧══════╗
┊
┊  🕒 ${fancyText.boldItalic('Current Timezone')} : ${fancyText.doubleStruck(timezoneString)}
┊  📍 ${fancyText.boldItalic('Local Name')}   : ${fancyText.boldItalic(localName)}
┊  ⏰ ${fancyText.boldItalic('Offset')}        : ${fancyText.doubleStruck(timezoneOffset + ' minutes')}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  📊 ${fancyText.boldItalic('Time Difference')}
┊  • ${fancyText.boldItalic('UTC')} : ${timezoneOffset === 0 ? 'Same' : timezoneOffset < 0 ? `+${Math.abs(timezoneOffset/60)} hours` : `-${timezoneOffset/60} hours`}
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  🌐 ${fancyText.boldItalic('Common Timezones')}
┊  • ${fancyText.boldItalic('Sri Lanka')}  : UTC+05:30
┊  • ${fancyText.boldItalic('India')}     : UTC+05:30
┊  • ${fancyText.boldItalic('Nepal')}     : UTC+05:45
┊  • ${fancyText.boldItalic('Bangladesh')}: UTC+06:00
┊  • ${fancyText.boldItalic('Thailand')}  : UTC+07:00
┊  • ${fancyText.boldItalic('China')}     : UTC+08:00
┊  • ${fancyText.boldItalic('Japan')}     : UTC+09:00
┊  • ${fancyText.boldItalic('USA (EST)')} : UTC-05:00
┊  • ${fancyText.boldItalic('USA (PST)')} : UTC-08:00
┊
┊  ✧･ﾟ: *✧･ﾟ:* *✧･ﾟ:✧･ﾟ:* ✧･ﾟ: *✧･ﾟ:* ✧･ﾟ:✧･ﾟ:*
┊
┊  ⚡ ${fancyText.boldItalic('Powered by')} ${fancyText.doubleStruck('𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰')}
╚══════════════════════════╝`);

    } catch (error) {
        console.error('❌ TIMEZONE ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});
