// plugins2/BUTTON-TEST.js
// Simple button test plugin — same native button format Kadiya uses.
// Command: .btest

const { cmd } = require('../command');

cmd({
    pattern: 'btest',
    desc: 'Test native WhatsApp buttons',
    category: 'test',
    react: '🔘',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const buttons = [
            { buttonId: '.ping', buttonText: { displayText: '🏓 Ping' }, type: 1 },
            { buttonId: '.alive', buttonText: { displayText: '⚡ Alive' }, type: 1 },
            { buttonId: '.menu', buttonText: { displayText: '📋 Menu' }, type: 1 }
        ];

        await conn.sendMessage(from, {
            text: '🔘 *Button Test*\n\nButtons below should show up and each one runs its command when tapped.',
            footer: '© ZETA MD',
            buttons,
            headerType: 1
        }, { quoted: mek });

    } catch (error) {
        console.error('❌ BUTTON-TEST ERROR:', error);
        return reply(`❌ Button send failed: ${error.message}`);
    }
});
