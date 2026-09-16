// plugins/testbtn.js
// mekedi sendButtons() helper eka hariyata wada karanawada kiyala
// test karanna. ../lib/buttons.js file eka thiyenna one.
//
// USAGE: .testbtn

const { sendButtons } = require('../lib/buttons')

cmd({
    pattern: "testbtn",
    desc: "Test the sendButtons() button helper",
    category: "test",
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        await sendButtons(conn, from, {
            text: "*Button Test* ✅\n\nMeka sendButtons() helper eka use karala evapu message ekak. Panata buttons 3ak thiyenawa — hariyata wada karanawada kiyala check karanna.",
            footer: "wreact-bot • button test",
            image: "", // ona nam wenas karanna, illa nathnam meka ain karanna
            buttons: [
                { display: "🔄 Refresh (quick_reply)", id: ".testbtn" },
                { display: "📜 Menu (quick_reply)", id: ".menu" },
                { display: "🌐 Visit Site (cta_url)", url: "https://github.com" }
            ]
        }, mek)
    } catch (error) {
        console.error('❌ TESTBTN ERROR:', error)
        return reply(`❌ Button send eka fail una:\n\n\`${error.message}\`\n\nMeka pennanne:\n• @whiskeysockets/baileys version eka native flow buttons support karanawada balanna\n• WhatsApp client eka (phone/linked device) native flow buttons render karanna support karanawada balanna — hithanna one, WA update ekakin methana behavior wenas wenna puluwan`)
    }
})
