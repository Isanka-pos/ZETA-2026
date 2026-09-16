const { cmd } = require('../command')
const config = require('../config')
const { sendButtons } = require('../lib/buttons')

cmd({
    pattern: "btn",
    desc: "Button demo — sample buttons walin (.menu, .owner, link) danawa",
    category: "main",
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const botName = config.BOT_NAME || 'ZETA'

        await sendButtons(conn, from, {
            text: `✨ *${botName}* button demo eka methanin!`,
            footer: "පහළින් option එකක් තෝරන්න",
            image: 'https://files.catbox.moe/vbo0vq.png', // ඕන image link එකක් දාන්න, image එකක් ඕන නෑ නම් මේ line එක අයින් කරන්න
            buttons: [
                { display: "📋 Menu", id: ".menu" },
                { display: "👤 Owner", id: ".owner" }
            ]
        }, mek)
    } catch (e) {
        console.log(e)
        reply("Button යැවීම fail උනා — text reply එකක් විදිහට:\n\n1. Menu\n2. Owner")
    }
})

