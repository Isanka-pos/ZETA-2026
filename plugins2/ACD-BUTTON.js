// plugins/buttontest.js

const { cmd } = require('../command');

cmd({
    pattern: 'buttontest',
    desc: 'Test button support',
    category: 'test',
    react: '🔘',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    // Send plain text first
    await reply('🔘 Button Test Starting...');
    
    // Try to send button
    try {
        const result = await conn.sendMessage(from, {
            text: 'Do you see buttons below?',
            buttons: [
                { buttonId: 'yes', buttonText: { displayText: '✅ Yes' }, type: 1 },
                { buttonId: 'no', buttonText: { displayText: '❌ No' }, type: 1 }
            ],
            headerType: 1
        });
        
        console.log('📤 Sent:', JSON.stringify(result, null, 2));
        await reply('✅ Button API call succeeded\n\n❓ Do you see the buttons?');
        
    } catch (error) {
        await reply('❌ Button API failed: ' + error.message);
    }
});
