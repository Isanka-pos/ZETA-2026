// Reusable WhatsApp button-message helper — @whiskeysockets/baileys ekama
// use karanawa (aluth npm ekak one na). Baileys eke nativeFlowMessage
// (interactiveMessage) featur eka use karanawa, dan support wena button
// type ekama meka.
//
// USAGE (plugin ekaka):
//   const { sendButtons } = require('../lib/buttons')
//   await sendButtons(conn, from, {
//       text: "Message body eka methanata",
//       footer: "Footer text (optional)",
//       image: "https://example.com/pic.jpg", // optional — image header ekak ta
//       buttons: [
//           { display: "🔄 Refresh", id: ".menu" },        // quick_reply — command widihata run wenawa
//           { display: "🌐 Visit Site", url: "https://x.com" } // cta_url — link open karanawa
//       ]
//   }, mek) // mek = quoted karanna one original message (optional)

const { prepareWAMessageMedia } = require('@whiskeysockets/baileys')

const buildButton = (b) => {
    if (b.url) {
        // Link open karana button (cta_url)
        return {
            name: "cta_url",
            buttonParamsJson: JSON.stringify({
                display_text: b.display,
                url: b.url,
                merchant_url: b.url
            })
        }
    }
    // Default: click karama command/text ekak reply widihata evana button (quick_reply)
    return {
        name: "quick_reply",
        buttonParamsJson: JSON.stringify({
            display_text: b.display,
            id: b.id || b.display
        })
    }
}

async function sendButtons(conn, jid, { text, footer, image, buttons = [] }, quoted) {
    const interactive = {
        body: { text: text || '' },
        nativeFlowMessage: {
            buttons: buttons.map(buildButton)
        }
    }

    if (footer) interactive.footer = { text: footer }

    if (image) {
        interactive.header = {
            hasMediaAttachment: true,
            imageMessage: (await prepareWAMessageMedia(
                { image: { url: image } },
                { upload: conn.waUploadToServer }
            )).imageMessage
        }
    } else {
        interactive.header = { hasMediaAttachment: false }
    }

    return conn.relayMessage(jid, {
        viewOnceMessage: {
            message: { interactiveMessage: interactive }
        }
    }, quoted ? { quoted } : {})
}

module.exports = { sendButtons }
