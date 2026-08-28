const { cmd } = require('../command');

// Helper: get the correct profile/group picture and send it
async function sendDp(conn, mek, m, reply, targetOverride) {
    let target = '';
    const q = targetOverride;
    let isGroupLogo = false;

    if (m.isGroup) {
        // Group එකක නම් group logo එක
        target = m.chat;
        isGroupLogo = true;
    } else if (q) {
        const number = q.replace(/[^0-9]/g, '');
        target = number + '@s.whatsapp.net';
    } else if (m.quoted) {
        target = m.quoted.sender;
    } else {
        target = m.sender;
    }

    try {
        const ppUrl = await conn.profilePictureUrl(target, 'image');

        // Group Logo Caption
        const groupCaption = `✅ *Group Logo එක ගත්තා හූ හූ 🥹🤍*\n📌 *Group :* ${m.chat}`;

        // User Logo Caption
        const userCaption = `✅ *User DP එක ගත්තා හූ හූ 🥹🤍*\n👤 *User :* ${q ? q : (m.quoted ? '@' + m.quoted.sender.split('@')[0] : '@' + m.sender.split('@')[0])}`;

        await conn.sendMessage(m.chat, {
            image: { url: ppUrl },
            caption: isGroupLogo ? groupCaption : userCaption,
            mentions: !isGroupLogo ? [q ? target : (m.quoted ? m.quoted.sender : m.sender)] : []
        }, { quoted: mek });

    } catch (e) {
        reply(isGroupLogo
            ? "❌ *Error :* Group icon not set or could not be fetched."
            : "❌ *Error :* Could not find profile picture. (User might have it private or invalid number)"
        );
    }
}

// 1. Original prefixed command — .getdp
cmd({
    pattern: "getdp",
    desc: "Get profile picture by number or reply (group logo in groups)",
    category: "tools",
},
async (conn, mek, m, { q, reply }) => {
    await sendDp(conn, mek, m, reply, q);
});

// 2. No-prefix trigger — fires if "logo" or "ලෝගෝ" appears ANYWHERE in the message
cmd({
    on: "body",
},
async (conn, mek, m, { body, reply }) => {
    if (!body) return;

    const trigger = /logo|ලෝගෝ/i;
    if (!trigger.test(body)) return;

    const numberMatch = body.replace(/[^0-9]/g, '');
    const q = numberMatch.length >= 8 ? numberMatch : '';

    await sendDp(conn, mek, m, reply, q);
});
