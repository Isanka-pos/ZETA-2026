const { cmd } = require('../command')
const mongoose = require('mongoose')
const { sleep } = require('../lib/functions')
const { jidNormalizedUser } = require('@whiskeysockets/baileys')
const config = require('../config')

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

// mema command eka GLOBAL admin ekata witharak — session ekema "isOwner"
// (self-paired user kenek) check eka mekata denna one na, mokada multi-session
// bot ekaka hama user kenekma thamange session ekedi "isOwner" wenawa.
// config.OWNER_NUMBER / OWNER_LID ekata witharak access denawa.
const hasAccess = (sender) => {
    const senderNumber = String(sender).split('@')[0]
    const ownerNumber = (config.OWNER_NUMBER || '').replace(/[^0-9]/g, '')
    const ownerLid = (config.OWNER_LID || '').replace(/[^0-9]/g, '')
    return (ownerNumber && ownerNumber === senderNumber) || (ownerLid && ownerLid === senderNumber)
}

// Add karana speed eka — group ekakට Baileys ban risk ekක nathuwa
// add karanna puluwan tharam wadi karanna, meka wenas karanna puluwan
// (adui unoth safer, wadi unoth speed wadi wenawa ethakota risk eka wadi)
const ADD_DELAY_MS = 2500

// "https://chat.whatsapp.com/XXXX" link ekakin invite code eka pluck karagannawa
const extractInviteCode = (text) => {
    if (!text) return null
    const match = String(text).match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/)
    return match ? match[1] : null
}

cmd({
    pattern: "addall",
    desc: "Bot use karana user okkoma (UserAuth db eke number okkoma) denapu group link ekata auto-add karanawa",
    category: "owner",
    filename: __filename
},
async (conn, mek, m, { sender, reply, q }) => {
    if (!hasAccess(sender)) return reply("මෙම command එක භාවිතා කිරීමට ඔබට අවසර නැත! 🚫")

    const inviteCode = extractInviteCode(q)
    if (!inviteCode) return reply("Group invite link එක දෙන්න:\n.addall https://chat.whatsapp.com/XXXXXXXX")

    // Bot dannemarine group ekata already join wela nedda kiyala first check karanawa —
    // join wela nam group eke JID eka witharak gannawa (aye join wenne na)
    let groupJid
    try {
        const info = await conn.groupGetInviteInfo(inviteCode)
        groupJid = info.id
        const ownNumber = await jidNormalizedUser(conn.user.id)
        const memberIds = new Set(info.participants?.flatMap(p => [p.id, p.jid].filter(Boolean)) || [])
        const alreadyMember = memberIds.has(ownNumber)
        if (!alreadyMember) {
            await conn.groupAcceptInvite(inviteCode)
            await sleep(1500) // join eka sync wenna tikak welawak denawa
        }
    } catch (e) {
        return reply("Link එක invalid, expired, හෝ group එකට join වෙන්න බැරි උනා. ❌")
    }

    const groupMeta = await conn.groupMetadata(groupJid).catch(() => null)
    if (!groupMeta) return reply("Group එකේ විස්තර ගන්න බැරි උනා. ❌")

    // UserAuth eke thiyena number okkoma distinct widihata gannawa
    const authDocs = await UserAuth.find({}, { number: 1 }).lean()
    const numbers = [...new Set(authDocs.map(d => String(d.number).replace(/[^0-9]/g, '')).filter(Boolean))]

    if (numbers.length === 0) return reply("Database එකේ user කිසිවෙක් හම්බුනේ නෑ.")

    const existingIds = new Set(groupMeta.participants.map(p => p.id))
    const inviteLink = `https://chat.whatsapp.com/${inviteCode}`

    const toAdd = numbers
        .map(n => n + '@s.whatsapp.net')
        .filter(jid => !existingIds.has(jid))

    if (toAdd.length === 0) return reply("හැමෝම දැනටමත් group එකේ ඉන්නවා! ✅")

    // getGroupAdmins/id-matching eka @lid accounts walata reliable na —
    // ඒ නිසා "admin ද නැද්ද" කියලා guess කරනවා වෙනුවට, පළවෙනි add attempt
    // එකෙන්ම WhatsApp ම දෙන status code එකෙන් තමයි confirm කරන්නේ (100% accurate).
    const NOT_ADMIN_CODES = new Set(['401', '403'])
    const isNotAdminError = (e) => {
        const code = String(e?.output?.statusCode || e?.data?.status || '')
        return NOT_ADMIN_CODES.has(code) || /not.?authori[sz]ed|forbidden/i.test(e?.message || '')
    }

    reply(`👥 Users ${toAdd.length} ක් "${groupMeta.subject}" group එකට add කිරීම ආරම්භ කරනවා... (~${Math.ceil(toAdd.length * ADD_DELAY_MS / 1000)}s ගතවේවි)`)

    let added = 0, failed = 0, invited = 0
    let attemptIndex = 0

    for (const jid of toAdd) {
        attemptIndex++
        try {
            const res = await conn.groupParticipantsUpdate(groupJid, [jid], 'add')
            const status = String(res?.[0]?.status || '')
            // "admin nemei" kiyala hithanne palaveni attempt ekedi witharai —
            // e passe ena 401/403 ona wagayak WhatsApp ge spam-throttle ekak
            // wenna puluwan (bot admin unath), e nisa e wela normal fail ekak
            // widihata handle karala loop eka ain karanne na.
            if (attemptIndex === 1 && NOT_ADMIN_CODES.has(status)) {
                return reply("මම මේ group එකේ Admin කෙනෙක් නෙවෙයි — කරුණාකර මාව Admin කරලා නැවත try කරන්න. ❌\n(Admin කරාට පස්සේ group එකෙන් ම WhatsApp confirm කරන තුරු මේ check එක fail විය හැක — Admin කරලා විනාඩියක් ඉඳලා නැවත try කරන්න.)")
            }
            if (status === '200') {
                added++
            } else {
                // Privacy settings/spam-throttle hetuwen direct add bara una user ta —
                // invite link eka DM ekakin yawanawa (consent-based fallback)
                failed++
                if (inviteLink) {
                    await conn.sendMessage(jid, {
                        text: `👋 අලුත් updates group එකට direct add කරන්න බැරි උනා. මේ link එකෙන් join වෙන්න:\n${inviteLink}`
                    }).then(() => invited++).catch(() => {})
                }
            }
        } catch (e) {
            if (attemptIndex === 1 && isNotAdminError(e)) {
                return reply("මම මේ group එකේ Admin කෙනෙක් නෙවෙයි — කරුණාකර මාව Admin කරලා නැවත try කරන්න. ❌")
            }
            failed++
            if (inviteLink) {
                await conn.sendMessage(jid, {
                    text: `👋 අලුත් updates group එකට direct add කරන්න බැරි උනා. මේ link එකෙන් join වෙන්න:\n${inviteLink}`
                }).then(() => invited++).catch(() => {})
            }
        }
        await sleep(ADD_DELAY_MS)
    }

    reply(`✅ වැඩේ ඉවරයි!\n➕ Direct add: ${added}\n📩 Invite link යැව්වා: ${invited}\n❌ Fail: ${failed - invited}`)
})

