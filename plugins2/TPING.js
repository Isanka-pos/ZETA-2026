// plugins/ping.js

const { cmd } = require('../command');
const config = require('../config');
const os = require('os');

// ============================================
// ===== MATHEMATICAL MONOSPACE FONT (𝙰,𝚋,𝚌,𝚍) =====
// ============================================
const mono = (text) => {
    const map = {
        'A': '𝙰', 'B': '𝙱', 'C': '𝙲', 'D': '𝙳', 'E': '𝙴', 'F': '𝙵', 'G': '𝙶',
        'H': '𝙷', 'I': '𝙸', 'J': '𝙹', 'K': '𝙺', 'L': '𝙻', 'M': '𝙼', 'N': '𝙽',
        'O': '𝙾', 'P': '𝙿', 'Q': '𝚀', 'R': '𝚁', 'S': '𝚂', 'T': '𝚃', 'U': '𝚄',
        'V': '𝚅', 'W': '𝚆', 'X': '𝚇', 'Y': '𝚈', 'Z': '𝚉',
        'a': '𝚊', 'b': '𝚋', 'c': '𝚌', 'd': '𝚍', 'e': '𝚎', 'f': '𝚏', 'g': '𝚐',
        'h': '𝚑', 'i': '𝚒', 'j': '𝚓', 'k': '𝚔', 'l': '𝚕', 'm': '𝚖', 'n': '𝚗',
        'o': '𝚘', 'p': '𝚙', 'q': '𝚚', 'r': '𝚛', 's': '𝚜', 't': '𝚝', 'u': '𝚞',
        'v': '𝚟', 'w': '𝚠', 'x': '𝚡', 'y': '𝚢', 'z': '𝚣',
        '0': '𝟶', '1': '𝟷', '2': '𝟸', '3': '𝟹', '4': '𝟺',
        '5': '𝟻', '6': '𝟼', '7': '𝟽', '8': '𝟾', '9': '𝟿'
    };
    return text.split('').map(char => map[char] || char).join('');
};

// ============================================
// ===== HELPERS =====
// ============================================

function formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    let result = '';
    if (days > 0) result += `${days}d `;
    if (hours > 0) result += `${hours}h `;
    if (minutes > 0) result += `${minutes}m `;
    result += `${secs}s`;
    return result.trim();
}

function getRamUsage() {
    const used = process.memoryUsage().heapUsed / 1024 / 1024;
    return used.toFixed(2) + ' MB';
}

function getBotSpeed(startTime) {
    const speed = Date.now() - startTime;
    if (speed < 100) return '⚡ ' + speed + 'ms';
    if (speed < 300) return '🚀 ' + speed + 'ms';
    if (speed < 600) return '✅ ' + speed + 'ms';
    if (speed < 1000) return '⚠️ ' + speed + 'ms';
    return '🐌 ' + speed + 'ms';
}

function getPlatform() {
    const p = os.platform();
    if (p === 'win32') return 'Windows';
    if (p === 'linux') return 'Linux';
    if (p === 'darwin') return 'macOS';
    return p;
}

// ============================================
// ===== MAIN COMMAND: .ping =====
// ============================================

cmd({
    pattern: 'ping',
    desc: 'Check bot speed with buttons',
    category: 'main',
    react: '🏓',
    filename: __filename
},
async (conn, mek, m, { from, reply, sender }) => {

    try {
        const startTime = Date.now();
        const prefix = config.PREFIX || '.';

        // ============================================
        // ===== CALCULATE STATS =====
        // ============================================
        const speed = Date.now() - startTime;
        const uptime = formatUptime(process.uptime());
        const ram = getRamUsage();
        const platform = getPlatform();
        const speedText = getBotSpeed(startTime);

        // ============================================
        // ===== BUILD MESSAGE =====
        // ============================================
        const caption = `${mono('PING TEST')} 🏓

${mono('Speed')} : ${speedText}
${mono('Uptime')} : ${mono(uptime)}
${mono('RAM')} : ${mono(ram)}
${mono('Platform')} : ${mono(platform)}
${mono('Prefix')} : ${mono(prefix)}

${mono('Bot is')} ${speed < 500 ? mono('Healthy') + ' ✅' : mono('Slow') + ' ⚠️'}

${mono('Click buttons below')} 👇

${mono('Powered by ZETA MD')}`;

        // ============================================
        // ===== SEND WITH BUTTONS (Baileys native) =====
        // ============================================
        // Method 1: Try baileys button format (v6.6+)
        try {
            const buttonMessage = {
                text: caption,
                footer: mono('ZETA MD Bot'),
                buttons: [
                    {
                        buttonId: `${prefix}alive`,
                        buttonText: { displayText: '🏓 Ping Again' },
                        type: 1
                    },
                    {
                        buttonId: `${prefix}menu`,
                        buttonText: { displayText: '📋 Menu' },
                        type: 1
                    },
                    {
                        buttonId: `${prefix}owner`,
                        buttonText: { displayText: '👑 Owner' },
                        type: 1
                    }
                ],
                headerType: 1,
                viewOnce: true
            };

            await conn.sendMessage(from, buttonMessage, { quoted: mek });
            console.log('✅ Buttons sent successfully (Method 1)');
            return;

        } catch (err1) {
            console.log('❌ Method 1 failed:', err1.message);

            // Method 2: Interactive buttons format
            try {
                const interactiveMessage = {
                    text: caption,
                    footer: mono('ZETA MD Bot'),
                    interactiveButtons: [
                        {
                            name: 'quick_reply',
                            buttonParamsJson: JSON.stringify({
                                display_text: '🏓 Ping Again',
                                id: `${prefix}alive`
                            })
                        },
                        {
                            name: 'quick_reply',
                            buttonParamsJson: JSON.stringify({
                                display_text: '📋 Menu',
                                id: `${prefix}menu`
                            })
                        },
                        {
                            name: 'quick_reply',
                            buttonParamsJson: JSON.stringify({
                                display_text: '👑 Owner',
                                id: `${prefix}owner`
                            })
                        }
                    ],
                    headerType: 1
                };

                await conn.sendMessage(from, interactiveMessage, { quoted: mek });
                console.log('✅ Buttons sent successfully (Method 2)');
                return;

            } catch (err2) {
                console.log('❌ Method 2 failed:', err2.message);

                // Method 3: Fallback - plain text
                try {
                    await conn.sendMessage(from, {
                        text: caption + `\n\n${mono('Buttons not supported')}`,
                    }, { quoted: mek });
                    console.log('⚠️ Fallback to text sent');
                } catch (err3) {
                    console.log('❌ All methods failed');
                    await reply(caption);
                }
            }
        }

    } catch (error) {
        console.error('❌ PING ERROR:', error);
        return reply(`❌ ${mono('Error')} : ${mono(error.message)}`);
    }
});
