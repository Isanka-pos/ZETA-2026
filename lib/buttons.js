// Reusable WhatsApp button-message helper — @whiskeysockets/baileys
// nativeFlowMessage (interactiveMessage) use karanawa.
//
// EXPORTS:
//   sendButtons(conn, jid, { text, footer, image, buttons:[{display,id|url}] }, quoted)   ← old API (still works)
//   sendInteractive(conn, jid, { text, footer, image, mentions, buttons }, quoted)        ← used by settings.js
//
// sendInteractive buttons:
//   { type:'reply', text:'Label', id:'.cmd' }                          → quick_reply
//   { type:'url',   text:'Label', url:'https://...' }                  → cta_url
//   { type:'list',  title:'Open', sections:[{ title, rows:[{ title, description, id }] }] } → single_select

const { prepareWAMessageMedia, generateWAMessageFromContent } = require('@whiskeysockets/baileys')

const buildButton = (b) => {
    if (!b) return null

    // ── list (single_select) ──
    if (b.type === 'list') {
        const sections = (b.sections || []).map((sec) => ({
            title: String(sec.title || ''),
            rows: (sec.rows || []).map((r) => ({
                header: '',
                title: String(r.title || ''),
                description: String(r.description || ''),
                id: String(r.id || r.title || '')
            }))
        })).filter((sec) => sec.rows.length)
        if (!sections.length) return null
        return {
            name: 'single_select',
            buttonParamsJson: JSON.stringify({ title: String(b.title || 'Select'), sections })
        }
    }

    const label = b.text || b.display || ''

    // ── url (cta_url) ──
    if (b.url) {
        return {
            name: 'cta_url',
            buttonParamsJson: JSON.stringify({ display_text: label, url: b.url, merchant_url: b.url })
        }
    }

    // ── reply (quick_reply) ──
    return {
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({ display_text: label, id: b.id || label })
    }
}

async function sendInteractive(conn, jid, { text, footer, image, mentions = [], buttons = [] } = {}, quoted) {
    const built = (buttons || []).map(buildButton).filter(Boolean)
    const opts = quoted ? { quoted } : undefined

    // buttons nathnam (remote view etc.) → normal message ekak
    if (!built.length) {
        const body = [text || '', footer ? `\n${footer}` : ''].join('')
        if (image) {
            try { return await conn.sendMessage(jid, { image: { url: image }, caption: body, mentions }, opts) } catch (_) {}
        }
        return conn.sendMessage(jid, { text: body, mentions }, opts)
    }

    const interactive = {
        body: { text: text || '' },
        nativeFlowMessage: { buttons: built, messageParamsJson: '' }
    }
    if (footer) interactive.footer = { text: footer }
    if (mentions && mentions.length) interactive.contextInfo = { mentionedJid: mentions }

    interactive.header = { hasMediaAttachment: false }
    if (image) {
        try {
            const media = await prepareWAMessageMedia({ image: { url: image } }, { upload: conn.waUploadToServer })
            interactive.header = { hasMediaAttachment: true, imageMessage: media.imageMessage }
        } catch (e) {
            console.error('[buttons] image header failed, sending without image:', e && e.message)
        }
    }

    const content = {
        viewOnceMessage: {
            message: {
                messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
                interactiveMessage: interactive
            }
        }
    }

    const msg = generateWAMessageFromContent(jid, content, {
        quoted,
        userJid: conn.user && conn.user.id
    })
    await conn.relayMessage(jid, msg.message, { messageId: msg.key.id })
    return msg
}

// Old API — same behaviour as before (display / id / url)
async function sendButtons(conn, jid, { text, footer, image, buttons = [] }, quoted) {
    return sendInteractive(conn, jid, {
        text, footer, image,
        buttons: buttons.map((b) => (b.url
            ? { type: 'url', text: b.display, url: b.url }
            : { type: 'reply', text: b.display, id: b.id || b.display }))
    }, quoted)
}

module.exports = { sendButtons, sendInteractive }
