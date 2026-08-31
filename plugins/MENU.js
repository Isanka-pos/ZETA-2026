const { cmd, commands } = require("../command");

// ── LOGO IMAGE ──
const LOGO_URL = "https://files.catbox.moe/rtv1a4.jpg";
const VOICE_URL = "";

// ── AUTO CATEGORY SYSTEM ──
// This menu no longer keeps a hand-typed list of command names. Instead it
// reads the live `commands` list (every plugin that called cmd({...})) and
// sorts each command into a section below using the `category` field the
// plugin itself set. So: to make a new plugin land in the right menu
// section, just give it a sensible `category` in its own cmd({...}) call —
// nothing needs to be edited in this file. New plugins in BOTH ./plugins/
// and ./plugins2/ are picked up automatically since they all register into
// the same `commands` list.
const SECTIONS = [
    { key: "1", title: "📥 𝐃𝐋 & 𝐒𝐄𝐀𝐑𝐂𝐇",     match: ["download", "search"] },
    { key: "2", title: "👥 𝐆𝐑𝐎𝐔𝐏 & 𝐀𝐃𝐌𝐈𝐍",    match: ["group", "admin", "whatsapp"] },
    { key: "3", title: "👑 𝐎𝐖𝐍𝐄𝐑 & 𝐒𝐄𝐓𝐓𝐈𝐍𝐆𝐒", match: ["owner", "settings"] },
    { key: "4", title: "🛠️ 𝐓𝐎𝐎𝐋𝐒 & 𝐓𝐄𝐗𝐓",     match: ["tools", "hash", "text"] },
    { key: "5", title: "🎮 𝐅𝐔𝐍 & 𝐆𝐀𝐌𝐄𝐒",      match: ["fun", "game", "anime"] },
    { key: "6", title: "🤖 𝐀𝐈 & 𝐌𝐄𝐃𝐈𝐀",        match: ["ai", "media"] },
    { key: "7", title: "⚙️ 𝐒𝐘𝐒𝐓𝐄𝐌 & 𝐈𝐍𝐅𝐎",    match: ["system", "info", "main", "misc", "other", "public"] },
    { key: "8", title: "📐 𝐔𝐓𝐈𝐋𝐈𝐓𝐘 & 𝐌𝐀𝐓𝐇",    match: ["utility", "math", "time"] }
];

// raw `category` string used inside a plugin's cmd({...}) -> menu section key
const CATEGORY_MAP = {};
for (const section of SECTIONS) {
    for (const rawCat of section.match) CATEGORY_MAP[rawCat] = section.key;
}

// A brand-new/unknown category word doesn't get lost — it lands here
// instead of silently disappearing from the menu.
const DEFAULT_SECTION_KEY = "7";

// Commands that shouldn't appear as a menu item themselves.
const HIDDEN_PATTERNS = new Set(["menu"]);

function buildCategories() {
    const categories = {};
    for (const section of SECTIONS) {
        categories[section.key] = { title: section.title, items: [] };
    }

    const seen = new Set();
    for (const c of commands) {
        if (!c.pattern) continue;
        if (HIDDEN_PATTERNS.has(c.pattern)) continue;
        if (seen.has(c.pattern)) continue;
        seen.add(c.pattern);

        const rawCat = String(c.category || "").toLowerCase().trim();
        const sectionKey = CATEGORY_MAP[rawCat] || DEFAULT_SECTION_KEY;
        categories[sectionKey].items.push(c.pattern);
    }

    return categories;
}

function buildCategoryText(key) {
    const categories = buildCategories();
    const cat = categories[key];

    if (!cat) return "❌ *Invalid Number*\n\nPlease reply with a number between *1 - 8*.";

    const lines = cat.items
        .map((c, i) => `┃ ${String(i + 1).padStart(2, "0")} │ .${c}`)
        .join("\n");

    return `
╭━━〔 ${cat.title} 〕━━╮
┃
${lines || "┃  (no commands here yet)"}
┃
╰━━━━━━━━━━━━━━━━━━╯

🤖 *𝐙𝐄𝐓𝐀 𝐌𝐈𝐍𝐈*
`;
}

cmd({
    pattern: "menu",
    react: "🧬",
    desc: "ZETA MINI Menu",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    pushname
}) => {

    try {

        const speed = Math.floor(Math.random() * 100);

        const categoryList = Object.entries(buildCategories())
            .map(([num, cat]) => `┃  ${num}  ➜  ${cat.title}`)
            .join("\n");

        const menu = `
╭━━━〔 🤖 *𝐙𝐄𝐓𝐀 𝐌𝐈𝐍𝐈* 〕
┃
┃  👋 𝐇𝐞𝐥𝐥𝐨 : ${pushname}
┃  🟢 𝐒𝐭𝐚𝐭𝐮𝐬 : 𝐎𝐧𝐥𝐢𝐧𝐞
┃  ⚡ 𝐋𝐚𝐭𝐞𝐧𝐜𝐲 : ${speed}ms
┃  📦 𝐕𝐞𝐫𝐬𝐢𝐨𝐧 : 6.0.0
┃
╰━━━━━━━━━━━━━━━━━━╯

╭━━〔 📂 𝐂𝐀𝐓𝐄𝐆𝐎𝐑𝐈𝐄𝐒 〕
┃
${categoryList}
┃
╰━━━━━━━━━━━━━━━━━━╯

╭━━〔 📌 𝐇𝐎𝐖 𝐓𝐎 𝐔𝐒𝐄 〕
┃
┃  *Reply with *1 - 8*
┃  *Select a category*
┃  *View all commands*
┃
╰━━━━━━━━━━━━━━━━━━╯

> ✨ *𝐙𝐄𝐓𝐀 𝐌𝐈𝐍𝐈 — 𝐒𝐌𝐀𝐑𝐓 & 𝐅𝐀𝐒𝐓*
`;

        // SEND MENU WITH LOGO IMAGE + CAPTION
        let sentMsg;
        try {
            sentMsg = await conn.sendMessage(
                from,
                {
                    image: { url: LOGO_URL },
                    caption: menu
                },
                {
                    quoted: mek
                }
            );
        } catch (imgErr) {
            // Fallback to text-only if the image fails to load
            console.log("MENU LOGO LOAD FAILED, sending text only =>", imgErr.message);
            sentMsg = await conn.sendMessage(
                from,
                {
                    text: menu
                },
                {
                    quoted: mek
                }
            );
        }

        const messageID = sentMsg.key.id;

        // SEND VOICE CLIP RIGHT AFTER THE MENU (no ffmpeg needed)
        try {
            await conn.sendMessage(
                from,
                {
                    audio: { url: VOICE_URL },
                    mimetype: "audio/mpeg",
                    ptt: false
                },
                {
                    quoted: mek
                }
            );
        } catch (audioErr) {
            console.log("MENU VOICE CLIP FAILED =>", audioErr.message);
        }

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

            await conn.sendMessage(
                from,
                {
                    text: txt
                },
                {
                    quoted: msg
                }
            );
        };

        conn.ev.on("messages.upsert", listener);

    } catch (e) {
        console.log(e);
    }

});
