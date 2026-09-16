// plugins/testbtn.js
// sendButtons() helper eka hariyata wada karanawada kiyala test karanna.
// ../lib/buttons.js file eka thiyenna one.
//
// USAGE: .testbtn

const { sendButtons } = require('../lib/buttons')

cmd({
    pattern: "btn",
    desc: "Test the sendButtons() button helper",
    category: "test",
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        await sendButtons(conn, from, {
            text: `✨ *${fancy.bold('BUTTON TEST')}* ✨

${fancy.italic('sendButtons() helper eka use karala evapu test message ekak.')}

📋 ${fancy.bold('Details')}
🔘 ${fancy.bold('Buttons')}: ${fancy.doubleStruck('3')}
🧪 ${fancy.bold('Type')}: quick_reply + cta_url

${fancy.italic('Panata thiyena buttons click karala test karanna.')}`,
            footer: `⚡ ${fancy.italic('Button Helper Test')}`,
            buttons: [
                { display: "🔄 Refresh", id: ".testbtn" },
                { display: "📜 Menu", id: ".menu" },
                { display: "🌐 Visit Site", url: "https://github.com" }
            ]
        }, mek)
    } catch (error) {
        console.error('❌ TESTBTN ERROR:', error)
        return reply(`❌ *${fancy.bold('Button send eka fail una')}*

\`${error.message}\`

💡 *${fancy.bold('Check karanna:')}*
• ${fancy.italic('@whiskeysockets/baileys version eka native flow buttons support karanawada')}
• ${fancy.italic('WhatsApp client eka (phone/linked device) native flow buttons render karanawada')}
• ${fancy.italic('WA update ekakin methana behavior wenas wela thiyenna puluwan')}

⚡ ${fancy.italic('Powered by ZETA MD')}`)
    }
})
