const { cmd } = require('../command');

// ─────────────────────────────────────────────
//  📸 GET-DP  —  WhatsApp profile / group picture fetcher
//  .getdp  (alias: .dp  .pfp  .logo)
//    • .getdp 9477xxxxxxx   → ඒ number එකේ DP
//    • (reply) .getdp       → reply කරපු කෙනාගේ DP
//    • (@mention) .getdp    → mention කරපු කෙනාගේ DP
//    • group එකක .getdp     → group logo එක
//    • inbox එකක .getdp     → usage help (ඔයාගේම DP එක default වෙන්නේ නෑ)
// ─────────────────────────────────────────────

const onlyDigits = (s) => String(s || '').replace(/[^0-9]/g, '');

async function sendDp(conn, mek, m, reply, q, quotedJid) {
    const chat = m.chat || mek.key.remoteJid;
    const isGroup = chat.endsWith('@g.us');

    // 1️⃣ Target එක තීරණය කරනවා (mention > reply > number > group logo)
    let target = '';
    let isGroupLogo = false;

    const ctx = m.msg?.contextInfo || mek.message?.extendedTextMessage?.contextInfo;
    const mentioned = ctx?.mentionedJid?.[0];
    const digits = onlyDigits(q);

    if (mentioned) target = mentioned;
    else if (quotedJid) target = quotedJid;
    else if (digits.length >= 10) target = digits + '@s.whatsapp.net';
    else if (isGroup) { target = chat; isGroupLogo = true; }

    if (!target) {
        return reply(
`📸 *PROFILE PICTURE FETCHER*

📌 *Usage:*
• \`.getdp 9477xxxxxxx\`
• යම් කෙනෙකුගේ message එකකට reply කරලා \`.getdp\`
• කෙනෙක් @mention කරලා \`.getdp\`
• Group එකක \`.getdp\` → group logo එක`);
    }

    try { await conn.sendMessage(chat, { react: { text: '⏳', key: mek.key } }); } catch (_) {}

    try {
        // 2️⃣ User කෙනෙක් නම් WhatsApp එකේ ඉන්නවද බලනවා
        let number = target.split('@')[0];
        let about = null;

        if (!isGroupLogo) {
            try {
                const check = await conn.onWhatsApp(target);
                if (check && check[0] && check[0].exists === false) {
                    try { await conn.sendMessage(chat, { react: { text: '❌', key: mek.key } }); } catch (_) {}
                    return reply(`❌ *+${number}* WhatsApp එකේ නැහැ.`);
                }
                if (check && check[0]?.jid) target = check[0].jid;
            } catch (_) { /* check fail උනත් DP ගන්න try කරනවා */ }

            try {
                const st = await conn.fetchStatus(target);
                about = (Array.isArray(st) ? st[0]?.status?.status : st?.status) || null;
            } catch (_) { about = null; }
        }

        // 3️⃣ Full image → fail උනොත් preview
        let ppUrl = null;
        try { ppUrl = await conn.profilePictureUrl(target, 'image'); }
        catch (_) {
            try { ppUrl = await conn.profilePictureUrl(target, 'preview'); }
            catch (_) { ppUrl = null; }
        }

        const caption = isGroupLogo
            ? `✅ *GROUP LOGO*\n\n📌 *Group:* ${target}\n\n> *© ZETA-MD*`
            : `✅ *PROFILE PICTURE*\n\n📞 *Number:* +${number}\n📝 *About:* ${about || 'Not available (Privacy)'}\n\n> *© ZETA-MD*`;

        if (!ppUrl) {
            try { await conn.sendMessage(chat, { react: { text: '❌', key: mek.key } }); } catch (_) {}
            return reply(isGroupLogo
                ? '❌ *Group icon එකක් set කරලා නැහැ.*'
                : `❌ *+${number}* ට profile picture එකක් නැහැ, නැත්නම් privacy එකෙන් hide කරලා.\n\n📝 *About:* ${about || 'Not available (Privacy)'}`);
        }

        await conn.sendMessage(chat, {
            image: { url: ppUrl },
            caption,
            mentions: isGroupLogo ? [] : [target]
        }, { quoted: mek });

        try { await conn.sendMessage(chat, { react: { text: '✅', key: mek.key } }); } catch (_) {}

    } catch (e) {
        console.error('[GET-DP] error:', e);
        try { await conn.sendMessage(chat, { react: { text: '❌', key: mek.key } }); } catch (_) {}
        reply(`❌ *Failed:* ${e.message}`);
    }
}

// 1️⃣ Prefix command
cmd({
    pattern: 'getdp',
    alias: ['dp', '', 'logo'],
    react: '📸',
    desc: 'Get profile picture by number / reply / mention (group logo in groups)',
    category: 'tools',
    filename: __filename
},
async (conn, mek, m, { q, reply }) => {
    await sendDp(conn, mek, m, reply, q, m.quoted?.sender);
});

// 2️⃣ No-prefix shortcut — message එක හරියටම "logo" / "ලෝගෝ" (හෝ + number) නම් විතරයි.
//    ⚠️ පරණ version එකේ "logo" කියන වචනය message එකේ ඕනෑම තැනක තිබුණාම fire උනා.
//    ඒකයි .settings panel එකේ ".setlogo" නිසා bot ම error එක එවපු හේතුව.
cmd({
    on: 'body'
},
async (conn, mek, m, { body, isCmd, reply }) => {
    if (!body || isCmd || mek.key.fromMe) return;   // command / bot ගේම message → නොසලකනවා
    const match = body.trim().match(/^(logo|ලෝගෝ)(?:\s+(\+?\d[\d\s-]{8,}))?$/i);
    if (!match) return;
    await sendDp(conn, mek, m, reply, match[2] || '', m.quoted?.sender);
});
