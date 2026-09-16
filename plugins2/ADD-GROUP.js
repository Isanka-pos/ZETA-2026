const { cmd } = require('../command')
const mongoose = require('mongoose')
const { sleep } = require('../lib/functions')

// pair.js eke register karapu UserAuth model ekama — mongoose model name
// ekama nisa collection ekama share wenawa (aluthen schema define karanna
// one na, mongoose.models eken already-registered eka gannawa)
const UserAuthSchema = new mongoose.Schema({
    sessionId: { type: String, unique: true, required: true },
    number: { type: String, required: true },
    password: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, default: null },
    expiryWarned: { type: Boolean, default: false }
})
const UserAuth = mongoose.models.UserAuth || mongoose.model('UserAuth', UserAuthSchema)

const hasAccess = (sender) => {
    const myNumber = "94765480861@s.whatsapp.net"
    return sender === myNumber
}

// Add karana speed eka — group ekakට Baileys ban risk ekක nathuwa
// add karanna puluwan tharam wadi karanna, meka wenas karanna puluwan
// (adui unoth safer, wadi unoth speed wadi wenawa ethakota risk eka wadi)
const ADD_DELAY_MS = 2500

cmd({
    pattern: "addall",
    desc: "Bot use karana user okkoma (UserAuth db eke number okkoma) mema group ekata auto-add karanawa",
    category: "owner",
    filename: __filename
},
async (conn, mek, m, { from, isGroup, isBotAdmins, sender, reply, isOwner }) => {
    if (!isGroup) return reply("මෙය update group එකේදී පමණක් run කරන්න.")
    if (!isOwner && !hasAccess(sender)) return reply("මෙම command එක භාවිතා කිරීමට ඔබට අවසර නැත! 🚫")
    if (!isBotAdmins) return reply("මම group එකේ Admin කෙනෙක් නෙවෙයි — කරුණාකර මාව Admin කරලා නැවත try කරන්න. ❌")

    // UserAuth eke thiyena number okkoma distinct widihata gannawa
    const authDocs = await UserAuth.find({}, { number: 1 }).lean()
    const numbers = [...new Set(authDocs.map(d => String(d.number).replace(/[^0-9]/g, '')).filter(Boolean))]

    if (numbers.length === 0) return reply("Database එකේ user කිසිවෙක් හම්බුනේ නෑ.")

    const groupMeta = await conn.groupMetadata(from)
    const existingIds = new Set(groupMeta.participants.map(p => p.id))
    const inviteCode = await conn.groupInviteCode(from).catch(() => null)
    const inviteLink = inviteCode ? `https://chat.whatsapp.com/${inviteCode}` : null

    const toAdd = numbers
        .map(n => n + '@s.whatsapp.net')
        .filter(jid => !existingIds.has(jid))

    if (toAdd.length === 0) return reply("හැමෝම දැනටමත් group එකේ ඉන්නවා! ✅")

    reply(`👥 Users ${toAdd.length} ක් add කිරීම ආරම්භ කරනවා... (~${Math.ceil(toAdd.length * ADD_DELAY_MS / 1000)}s ගතවේවි)`)

    let added = 0, failed = 0, invited = 0

    for (const jid of toAdd) {
        try {
            const res = await conn.groupParticipantsUpdate(from, [jid], 'add')
            const status = res?.[0]?.status
            if (status === '200' || status === 200) {
                added++
            } else {
                // Privacy settings hetuwen direct add bara una user ta —
                // invite link eka DM ekakin yawanawa (consent-based fallback)
                failed++
                if (inviteLink) {
                    await conn.sendMessage(jid, {
                        text: `👋 අලුත් updates group එකට direct add කරන්න බැරි උනා (privacy settings). මේ link එකෙන් join වෙන්න:\n${inviteLink}`
                    }).then(() => invited++).catch(() => {})
                }
            }
        } catch (e) {
            failed++
        }
        await sleep(ADD_DELAY_MS)
    }

    reply(`✅ වැඩේ ඉවරයි!\n➕ Direct add: ${added}\n📩 Invite link යැව්වා: ${invited}\n❌ Fail: ${failed - invited}`)
})

