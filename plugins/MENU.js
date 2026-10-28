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

// Commands that shouldn't appear as a menu item themselves — the main
// menu command plus the 8 hidden per-category button commands below.
const HIDDEN_PATTERNS = new Set(["menu", "activeusers", "removebot", "cat1", "cat2", "cat3", "cat4", "cat5", "cat6", "cat7", "cat8"]);

function buildCategories() {
    const categories = {};
    for (const section of SECTIONS) {
        categories[section.key] = { title: section.title, items: [] };
    }

    const seen = new Set();
    for (const c of commands) {
        if (!c.pattern) continue;
        if (HIDDEN_PATTERNS.has(c.pattern)) continue;
        // plugins that set dontAddCommandList: true (button handlers, number
        // replies like .1 .2 .3, catch-alls) must never show in the menu
        if (c.dontAddCommandList) continue;
        // safety net: skip number-only / symbol / regex-style patterns (e.g. "1", ".*")
        if (!/^[a-z][\w-]*$/i.test(String(c.pattern))) continue;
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

    if (!cat) return "❌ *Invalid Category*";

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

// ── One hidden command per category button ──
// Pressing a menu button sends its buttonId as a normal command
// (e.g. "{prefix}cat1"), so each of these just replies with that
// category's command list — same buildCategoryText() used before.
for (const section of SECTIONS) {
    cmd({
        pattern: `cat${section.key}`,
        dontAddCommandList: true,
        category: "main",
        filename: __filename
    },
    async (conn, mek, m, { from, reply }) => {
        try {
            await conn.sendMessage(from, { text: buildCategoryText(section.key) }, { quoted: mek });
        } catch (e) {
            console.log(e);
            reply("❌ Error loading category.");
        }
    });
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
    pushname,
    prefix
}) => {

    try {

        const speed = Math.floor(Math.random() * 100);
        const pfx = prefix || ".";

        const categoryList = Object.entries(buildCategories())
            .map(([num, cat]) => `┃  ${num}  ➜  ${cat.title}`)
            .join("\n");

        const menu = `
╭━━━〔 🤖 *𝐙𝐄𝐓𝐀 𝐌𝐈𝐍𝐈* 〕
┃
┃  👋 𝐇𝐞𝐥𝐥𝐨 : ${pushname}
┃  🟢 𝐒𝐭𝐚𝐭𝐮𝐬 : 𝐎𝐧𝐥𝐢𝐧𝐞
┃  ⚡ 𝐋𝐚𝐭𝐞𝐧𝐜𝐲 : ${speed}ms
┃  📦 𝐕𝐞𝐫𝐬𝐢𝐨𝐧 : 1.0.0
┃
╰━━━━━━━━━━━━━━━━━━╯

╭━━〔 📂 𝐂𝐀𝐓𝐄𝐆𝐎𝐑𝐈𝐄𝐒 〕
┃
${categoryList}
┃
╰━━━━━━━━━━━━━━━━━━╯

> ✨ 𝐓𝐚𝐩 𝐚 𝐛𝐮𝐭𝐭𝐨𝐧 𝐛𝐞𝐥𝐨𝐰 𝐭𝐨 𝐨𝐩𝐞𝐧 𝐚 𝐜𝐚𝐭𝐞𝐠𝐨𝐫𝐲
`;

        // ── One button per category ──
        const buttons = SECTIONS.map(section => ({
            buttonId: `${pfx}cat${section.key}`,
            buttonText: { displayText: section.title },
            type: 1
        }));

        let sentMsg;
        try {
            sentMsg = await conn.sendMessage(
                from,
                {
                    image: { url: LOGO_URL },
                    caption: menu,
                    footer: "© 𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝑩𝒚 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍",
                    buttons,
                    headerType: 4
                },
                { quoted: mek }
            );
        } catch (imgErr) {
            console.log("MENU IMAGE+BUTTONS FAILED, falling back to text =>", imgErr.message);
            try {
                sentMsg = await conn.sendMessage(
                    from,
                    { text: menu, footer: "© ZETA MINI", buttons, headerType: 1 },
                    { quoted: mek }
                );
            } catch (btnErr) {
                console.log("MENU BUTTONS FAILED, sending plain text =>", btnErr.message);
                sentMsg = await conn.sendMessage(from, { text: menu }, { quoted: mek });
            }
        }

        // SEND VOICE CLIP RIGHT AFTER THE MENU (no ffmpeg needed)
        if (VOICE_URL) {
            try {
                await conn.sendMessage(
                    from,
                    { audio: { url: VOICE_URL }, mimetype: "audio/mpeg", ptt: false },
                    { quoted: mek }
                );
            } catch (audioErr) {
                console.log("MENU VOICE CLIP FAILED =>", audioErr.message);
            }
        }

    } catch (e) {
        console.log(e);
    }

});