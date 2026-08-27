const { cmd } = require("../command");
const config = require("../config");

const menuImage =
  config.MENU_IMAGE ||
  "https://files.catbox.moe/nmf72n.jpg";

// ── ALL COMMANDS, GROUPED INTO 8 CATEGORIES ──
const categories = {
    "1": {
        title: "*⚡ 𝗔𝗟𝗟 𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦*",
        items: [
            "getdp","owner","boom","settings","tiktok", "fb", "song","intragram","settings","alive","short"
        ]
    }
};

function buildCategoryText(key) {
    const cat = categories[key];
    if (!cat) return "❌ Invalid Number";
    const lines = cat.items.map(c => `│ 🔶 .${c}`).join("\n");
    return `
╭──〔 ${cat.title} 〕──⊷
${lines}
╰────────────⊷`;
}

cmd({
    pattern: "menu",
    react: "🧬",
    desc: "Simple Menu",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    pushname
}) => {

    try {

        const speed = Math.floor(Math.random() * 100);

        const categoryList = Object.entries(categories)
            .map(([num, cat]) => `│ ☘︎ ${num} ┃ ${cat.title}`)
            .join("\n");

        const menu = `
╭─ [ 🟢 *𝐒𝐘𝐒𝐓𝐄𝐌 𝐒𝐓𝐀𝐓𝐔𝐒* ] ─⊷
│ 📟 *ᴠᴇʀꜱɪᴏɴ* : 6.0.0
│ ⚖️ *ᴘʟᴀᴛꜰᴏʀᴍ* : ᴄʟᴏᴜᴅ
│ 💗 *ᴏᴡɴᴇʀ* :  𝚒𝚜𝚊𝚗𝚔𝚊
│ ⚡ *ʟᴀᴛᴇɴᴄʏ* : ${speed}ᴍꜱ
│ 👤 *ᴜꜱᴇʀ* : ${pushname}
╰────────────⊷

╭─── [ 📂 ᴀʟʟ ᴄᴍᴅ ] ─⊷
${categoryList}
╰───────────────⊷

*https://zeroofc-c79b4715b76c.herokuapp.com/*

> 📌 ʀᴇᴘʟʏ ᴡɪᴛʜ ɴᴜᴍʙᴇʀ (1-8)
> ✦ ᴘᴏᴡᴇʀᴇᴅ ʙʏ 𝚣𝚎𝚝𝚊 ᴡᴀ ʙᴏᴛ
`;

        const sentMsg = await conn.sendMessage(
            from,
            {
                image: { url: menuImage },
                caption: menu,
                contextInfo: {
                    forwardingScore: 999,
                    isForwarded: true,
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: "120363395674230271@newsletter",
                        newsletterName: "𝐈𝐒𝐀𝐍𝐊𝐀 𝐃𝐄𝐕",
                        serverMessageId: 2,
                    },
                },
            },
            { quoted: mek }
        );

        const messageID = sentMsg.key.id;

        const listener = async ({ messages }) => {

            const msg = messages[0];
            if (!msg.message) return;

            const text =
                msg.message.conversation ||
                msg.message.extendedTextMessage?.text;

            const replyId =
                msg.message.extendedTextMessage?.contextInfo?.stanzaId;

            if (replyId !== messageID) return;

            const txt = buildCategoryText((text || "").trim());
            const img = menuImage;

            await conn.sendMessage(
                from,
                {
                    image: { url: img },
                    caption: txt,
                    contextInfo: {
                        forwardingScore: 999,
                        isForwarded: true,
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: "120363395674230271@newsletter",
                            newsletterName: "ᴢᴇᴛᴀ-ᴍɪɴɪ",
                            serverMessageId: 2,
                        },
                    },
                },
                { quoted: msg }
            );

        };

        conn.ev.on("messages.upsert", listener);

    } catch (e) {
        console.log(e);
    }

});
