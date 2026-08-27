const { cmd } = require("../command");

// ╔══════════════════════════════════════╗
// ║          Z E T A   M I N I           ║
// ║       CYBER • FAST • POWERFUL         ║
// ╚══════════════════════════════════════╝

const menuImage = "https://files.catbox.moe/nmf72n.jpg";

const categories = {
    "1": {
        title: "⚡ 𝗔𝗟𝗟 𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦",
        items: [
            "tiktok",
            "fb",
            "song",
            "intragram",
            "settings",
            "alive"
        ]
    }
};

function buildCategoryText(key) {

    const cat = categories[key];

    if (!cat) {
        return `
╔══════════════════════════════╗
║      ⚠️ 𝗔𝗖𝗖𝗘𝗦𝗦 𝗗𝗘𝗡𝗜𝗘𝗗      ║
╚══════════════════════════════╝

> 𝗜𝗡𝗩𝗔𝗟𝗜𝗗 𝗖𝗔𝗧𝗘𝗚𝗢𝗥𝗬 𝗖𝗢𝗗𝗘

┌─〔 🧬 𝗭𝗘𝗧𝗔 𝗠𝗜𝗡𝗜 〕
│
│ 🟢 Available Module : 01
│ ⚡ Try Again         : 1
│
└─────────────────────────────

> ZETA://WAITING_FOR_INPUT
`;
    }

    const lines = cat.items
        .map((c, i) =>
            `│ ${String(i + 1).padStart(2, "0")}  ❯  .${c}`
        )
        .join("\n");

    return `
╔══════════════════════════════╗
║     ⚡ 𝗭𝗘𝗧𝗔 𝗠𝗜𝗡𝗜 𝗖𝗢𝗥𝗘     ║
╚══════════════════════════════╝

┌─〔 ${cat.title} 〕
${lines}
└─────────────────────────────

┌─〔 🧬 𝗖𝗬𝗕𝗘𝗥 𝗖𝗢𝗥𝗘 〕
│
│ 🟢 STATUS   : ONLINE
│ ⚡ ENGINE   : ULTRA FAST
│ 🧠 CORE     : ACTIVE
│ 📡 NETWORK  : STABLE
│ 🔐 SECURITY : ENABLED
│
└─────────────────────────────

> ZETA://COMMAND_EXECUTION_READY
`;
}

cmd({
    pattern: "menu",
    react: "🧬",
    desc: "ZETA MINI Cyber Menu",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    pushname
}) => {

    try {

        const speed = Math.floor(Math.random() * 60) + 15;

        const categoryList = Object.entries(categories)
            .map(([num, cat]) =>
                `│ 🟢 ${num}  ❯  ${cat.title}`
            )
            .join("\n");

        const menu = `
╔════════════════════════════════╗
║                                ║
║       🧬 𝗭 𝗘 𝗧 𝗔   𝗠𝗜𝗡𝗜       ║
║                                ║
║       ⚡ 𝗖𝗬𝗕𝗘𝗥 𝗖𝗢𝗥𝗘 ⚡       ║
║                                ║
╚════════════════════════════════╝

┌─〔 🖥️ 𝗦𝗬𝗦𝗧𝗘𝗠 𝗧𝗘𝗥𝗠𝗜𝗡𝗔𝗟 〕
│
│ 👤 USER      : ${pushname}
│ 🟢 STATUS    : ONLINE
│ ⚡ LATENCY   : ${speed}ms
│ 🚀 ENGINE    : ULTRA FAST
│ 🧠 CORE      : ZETA ENGINE
│ ☁️ PLATFORM  : CLOUD
│ 🔐 SECURITY  : ACTIVE
│
└────────────────────────────────

┌─〔 📡 𝗡𝗘𝗧𝗪𝗢𝗥𝗞 𝗠𝗢𝗡𝗜𝗧𝗢𝗥 〕
│
│ [███████████████████] 100%
│
│ CONNECTION   : STABLE
│ RESPONSE     : INSTANT
│ PACKET       : SECURE
│
└────────────────────────────────

┌─〔 📂 𝗦𝗬𝗦𝗧𝗘𝗠 𝗠𝗢𝗗𝗨𝗟𝗘𝗦 〕
${categoryList}
└────────────────────────────────

┌─〔 ⚡ 𝗤𝗨𝗜𝗖𝗞 𝗔𝗖𝗖𝗘𝗦𝗦 〕
│
│ Reply with the module number
│
│ >>> 1
│
└────────────────────────────────

╭──────────────────────────────╮
│ 🧬 ZETA://SYSTEM_READY       │
│ ⚡ POWERFUL • FAST • SMART    │
╰──────────────────────────────╯

> 🔥 𝗭𝗘𝗧𝗔 𝗠𝗜𝗡𝗜 — 𝗖𝗬𝗕𝗘𝗥 𝗘𝗗𝗜𝗧𝗜𝗢𝗡
> ⚡ 𝗙𝗔𝗦𝗧 𝗘𝗡𝗚𝗜𝗡𝗘 • 𝗦𝗠𝗔𝗥𝗧 𝗖𝗢𝗥𝗘
`;

        const sentMsg = await conn.sendMessage(
            from,
            {
                image: {
                    url: menuImage
                },
                caption: menu
            },
            {
                quoted: mek
            }
        );

        const messageID = sentMsg.key.id;

        const listener = async ({ messages }) => {

            const msg = messages[0];

            if (!msg.message) return;

            const text =
                msg.message.conversation ||
                msg.message.extendedTextMessage?.text;

            const replyId =
                msg.message.extendedTextMessage
                    ?.contextInfo?.stanzaId;

            if (replyId !== messageID) return;

            const txt = buildCategoryText(
                (text || "").trim()
            );

            await conn.sendMessage(
                from,
                {
                    image: {
                        url: menuImage
                    },
                    caption: txt
                },
                {
                    quoted: msg
                }
            );

        };

        conn.ev.on("messages.upsert", listener);

    } catch (e) {
        console.log(
            "ZETA MINI MENU ERROR:",
            e
        );
    }

});
