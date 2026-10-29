// plugins/MENU.js — ZETA MINI main menu (colourful + interactive buttons)
// ─────────────────────────────────────────────────────────────────────
//  .menu      → logo + stats + [📂 Categories list] [📜 All] [⚡ Ping] [👑 Owner]
//  .cat1-.cat8 → category eke commands list (+ navigation buttons)
//  .allmenu   → hama commands okkoma
//  Commands list eka auto: plugin eke cmd({category}) eken section eka thoranawa.
//  Button support nathi WhatsApp version walata auto fallback:
//     native buttons → list message → plain text
// ─────────────────────────────────────────────────────────────────────
const { cmd, commands } = require("../command");
const config = require("../config");

const LOGO_URL = "https://files.catbox.moe/rtv1a4.jpg";
const BOT = () => config.BOT_NAME || "ZETA MINI";
const FOOTER = "© 𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝑩𝒚 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍";
const CHANNEL_URL = config.CHANNEL_LINK || config.CHANNEL_URL || ""; // set unoth cta_url button ekak enawa
const BOT_START = Date.now();

// ── SECTIONS (category word → section) ──
const SECTIONS = [
    { key: "1", icon: "📥", color: "🟦", name: "Download & Search",  title: "𝐃𝐋 & 𝐒𝐄𝐀𝐑𝐂𝐇",      match: ["download", "search"] },
    { key: "2", icon: "👥", color: "🟩", name: "Group & Admin",      title: "𝐆𝐑𝐎𝐔𝐏 & 𝐀𝐃𝐌𝐈𝐍",    match: ["group", "admin", "whatsapp"] },
    { key: "3", icon: "👑", color: "🟨", name: "Owner & Settings",   title: "𝐎𝐖𝐍𝐄𝐑 & 𝐒𝐄𝐓𝐓𝐈𝐍𝐆𝐒", match: ["owner", "settings"] },
    { key: "4", icon: "🛠️", color: "🟧", name: "Tools & Text",       title: "𝐓𝐎𝐎𝐋𝐒 & 𝐓𝐄𝐗𝐓",      match: ["tools", "hash", "text"] },
    { key: "5", icon: "🎮", color: "🟥", name: "Fun & Games",        title: "𝐅𝐔𝐍 & 𝐆𝐀𝐌𝐄𝐒",       match: ["fun", "game", "anime"] },
    { key: "6", icon: "🤖", color: "🟪", name: "AI & Media",         title: "𝐀𝐈 & 𝐌𝐄𝐃𝐈𝐀",         match: ["ai", "media"] },
    { key: "7", icon: "⚙️", color: "⬛", name: "System & Info",      title: "𝐒𝐘𝐒𝐓𝐄𝐌 & 𝐈𝐍𝐅𝐎",     match: ["system", "info", "main", "misc", "other", "public"] },
    { key: "8", icon: "📐", color: "🟫", name: "Utility & Math",     title: "𝐔𝐓𝐈𝐋𝐈𝐓𝐘 & 𝐌𝐀𝐓𝐇",     match: ["utility", "math", "time"] }
];
const CATEGORY_MAP = {};
for (const s of SECTIONS) for (const w of s.match) CATEGORY_MAP[w] = s.key;
const DEFAULT_SECTION_KEY = "7";

const HIDDEN_PATTERNS = new Set([
    "menu", "allmenu", "activeusers", "removebot",
    "cat1", "cat2", "cat3", "cat4", "cat5", "cat6", "cat7", "cat8"
]);

// ── HELPERS ──
const clip = (s, n) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

function buildCategories() {
    const cats = {};
    for (const s of SECTIONS) cats[s.key] = { ...s, items: [] };
    const seen = new Set();
    for (const c of commands) {
        if (!c.pattern || HIDDEN_PATTERNS.has(c.pattern) || c.dontAddCommandList) continue;
        if (!/^[a-z][\w-]*$/i.test(String(c.pattern))) continue; // number / regex patterns skip
        if (seen.has(c.pattern)) continue;
        seen.add(c.pattern);
        const key = CATEGORY_MAP[String(c.category || "").toLowerCase().trim()] || DEFAULT_SECTION_KEY;
        cats[key].items.push({ name: c.pattern, desc: c.desc || "" });
    }
    for (const k of Object.keys(cats)) cats[k].items.sort((a, b) => a.name.localeCompare(b.name));
    return cats;
}

function colomboNow() {
    const d = new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Colombo", hour12: false,
        year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit"
    }).formatToParts(d).reduce((a, p) => (a[p.type] = p.value, a), {});
    return {
        hour: parseInt(parts.hour, 10) % 24,
        date: `${parts.day} ${parts.month} ${parts.year}`,
        time: `${parts.hour}:${parts.minute}`
    };
}
function greeting(h) {
    if (h < 5) return "🌙 Good Night";
    if (h < 12) return "🌅 Good Morning";
    if (h < 17) return "☀️ Good Afternoon";
    if (h < 21) return "🌆 Good Evening";
    return "🌙 Good Night";
}
function fmtUptime(ms) {
    const s = Math.floor(ms / 1000);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return `${d ? d + "d " : ""}${h}h ${m}m`;
}
function chunkLines(header, lines, footer, max = 3200) {
    const out = [];
    let cur = header;
    for (const l of lines) {
        if ((cur + "\n" + l).length > max) { out.push(cur); cur = ""; }
        cur += (cur ? "\n" : "") + l;
    }
    out.push(cur + "\n" + footer);
    return out;
}

// ── TEXT BUILDERS ──
function buildMainText({ pushname, pfx, ping }) {
    const cats = buildCategories();
    const total = Object.values(cats).reduce((n, c) => n + c.items.length, 0);
    const now = colomboNow();
    const ram = Math.round(process.memoryUsage().rss / 1024 / 1024);

    const list = SECTIONS.map(s =>
        `┃ ${s.color} ${s.icon} *${s.name}* ›  \`${cats[s.key].items.length}\``
    ).join("\n");

    return (
`╔═══════════════════╗
   🤖 *${BOT().toUpperCase()}* 🤖
╚═══════════════════╝

${greeting(now.hour)}, *${pushname || "User"}* 👋

╭━━━〔 📊 *𝐁𝐎𝐓 𝐈𝐍𝐅𝐎* 〕━━━╮
┃ 🟢 *Status*   ›  Online
┃ ⚡ *Latency*  ›  ${ping}
┃ ⏱️ *Uptime*   ›  ${fmtUptime(Date.now() - BOT_START)}
┃ 💾 *RAM*      ›  ${ram} MB
┃ 📦 *Commands* ›  ${total}
┃ 🔰 *Prefix*   ›  ${pfx}
┃ 🗓️ *Date*     ›  ${now.date}
┃ 🕐 *Time*     ›  ${now.time} (SL)
╰━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 📂 *𝐂𝐀𝐓𝐄𝐆𝐎𝐑𝐈𝐄𝐒* 〕━━━╮
${list}
╰━━━━━━━━━━━━━━━━━━━╯

👇 *Tap* *"📂 Categories"* *below to explore* ✨`);
}

function buildCategoryChunks(key, pfx) {
    const cats = buildCategories();
    const c = cats[key];
    if (!c) return ["❌ *Invalid Category*"];
    const lines = c.items.map(i =>
        `┃ ▫️ *${pfx}${i.name}*${i.desc ? `  ›  _${clip(i.desc, 30)}_` : ""}`
    );
    const header = `${c.color}${c.color}${c.color} ${c.icon} *${c.title}* ${c.icon} ${c.color}${c.color}${c.color}\n\n╭━━━━━━━━━━━━━━━━━━━╮\n┃ 📦 *${c.items.length} commands*\n┣━━━━━━━━━━━━━━━━━━━┫`;
    const footer = `╰━━━━━━━━━━━━━━━━━━━╯\n> ${FOOTER}`;
    return chunkLines(header, lines.length ? lines : ["┃  (no commands here yet)"], footer);
}

function buildAllChunks(pfx) {
    const cats = buildCategories();
    const lines = [];
    for (const s of SECTIONS) {
        const c = cats[s.key];
        if (!c.items.length) continue;
        lines.push(`\n${s.color} ${s.icon} *${s.title}*  (${c.items.length})`);
        lines.push(c.items.map(i => `▫️ ${pfx}${i.name}`).join("  "));
    }
    const total = Object.values(cats).reduce((n, c) => n + c.items.length, 0);
    return chunkLines(`📜 *${BOT().toUpperCase()} — ALL COMMANDS*\n📦 Total: *${total}*\n`, lines, `> ${FOOTER}`);
}

// ── BUTTON BUILDERS ──
function categoryListButton(pfx, cats, title = "📂 Categories") {
    return {
        name: "single_select",
        buttonParamsJson: JSON.stringify({
            title,
            sections: [{
                title: `${BOT()} Menu`,
                highlight_label: "Popular",
                rows: SECTIONS.map(s => ({
                    header: "",
                    title: `${s.icon} ${s.name}`,
                    description: `${cats[s.key].items.length} commands`,
                    id: `${pfx}cat${s.key}`
                }))
            }]
        })
    };
}
const quick = (text, id) => ({ name: "quick_reply", buttonParamsJson: JSON.stringify({ display_text: text, id }) });
const urlBtn = (text, url) => ({ name: "cta_url", buttonParamsJson: JSON.stringify({ display_text: text, url, merchant_url: url }) });

// ── MENU_BUTTONS setting (.menubuttons on/off) ──
// OFF → buttons/list nathuwa plain text menu eka yanawa. Default ON (field nathnam ON).
async function menuButtonsOn(conn) {
    try {
        const raw = (conn && conn.user && conn.user.id) || "";
        const jid = raw.split("@")[0].split(":")[0] + "@s.whatsapp.net";
        let st = global.settingsCache && global.settingsCache.get ? global.settingsCache.get(jid) : null;
        if (!st) {
            const mongoose = require("mongoose");
            const Model = mongoose.models.UserSettings;
            if (Model) st = await Model.findOne({ jid }).lean();
        }
        return !(st && st.MENU_BUTTONS === false);
    } catch (_) { return true; }
}

function plainMenuText(text, pfx, cats) {
    return text.replace(/\n*👇 \*Tap\*[^\n]*$/, "") + "\n\n" +
        SECTIONS.map(s => `${s.color} ${pfx}cat${s.key} ➜ ${s.icon} ${s.name}`).join("\n") +
        `\n\n📜 ${pfx}allmenu ➜ All Commands\n> ${FOOTER}`;
}

// ── SENDERS (native → list → text) ──
let baileysLib = null;
function getBaileys() {
    if (baileysLib !== null) return baileysLib || null;
    for (const n of ["@whiskeysockets/baileys", "baileys", "@adiwajshing/baileys"]) {
        try { baileysLib = require(n); return baileysLib; } catch (_) {}
    }
    baileysLib = false; return null;
}

async function sendNative(conn, from, mek, { text, footer, image, buttons }) {
    const B = getBaileys();
    if (!B || typeof conn.relayMessage !== "function") throw new Error("native unavailable");
    const { generateWAMessageFromContent, proto, prepareWAMessageMedia } = B;
    let header = { title: "", subtitle: "", hasMediaAttachment: false };
    if (image) {
        const media = await prepareWAMessageMedia({ image: { url: image } }, { upload: conn.waUploadToServer });
        header = { title: "", subtitle: "", hasMediaAttachment: true, imageMessage: media.imageMessage };
    }
    const IM = proto.Message.InteractiveMessage;
    const content = { viewOnceMessage: { message: {
        messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
        interactiveMessage: IM.create({
            body: IM.Body.create({ text }),
            footer: IM.Footer.create({ text: footer || FOOTER }),
            header: IM.Header.create(header),
            nativeFlowMessage: IM.NativeFlowMessage.create({ buttons, messageParamsJson: "" })
        })
    } } };
    const msg = generateWAMessageFromContent(from, content, { quoted: mek, userJid: conn.user?.id });
    await conn.relayMessage(from, msg.message, { messageId: msg.key.id });
    return msg;
}

async function sendButtons(conn, from, mek, spec, pfx, cats) {
    // 0) Menu Buttons OFF → plain text only (image + caption if image thiyenawa nam)
    if (!(await menuButtonsOn(conn))) {
        const plain = plainMenuText(spec.text, pfx, cats);
        if (spec.image) {
            try { return await conn.sendMessage(from, { image: { url: spec.image }, caption: plain }, { quoted: mek }); }
            catch (e) { console.log("[MENU] plain image failed:", e.message); }
        }
        return conn.sendMessage(from, { text: plain }, { quoted: mek });
    }
    // 1) native interactive buttons (image ekka, ethakota image nathuwa)
    try { return await sendNative(conn, from, mek, spec); }
    catch (e1) {
        console.log("[MENU] native+image failed:", e1.message);
        if (spec.image) {
            try { return await sendNative(conn, from, mek, { ...spec, image: null }); }
            catch (e2) { console.log("[MENU] native failed:", e2.message); }
        }
    }
    // 2) classic list message
    try {
        return await conn.sendMessage(from, {
            text: spec.text, footer: spec.footer || FOOTER, title: `🤖 ${BOT()}`,
            buttonText: "📂 Categories",
            sections: [{
                title: "Select a category",
                rows: SECTIONS.map(s => ({ title: `${s.icon} ${s.name}`, description: `${cats[s.key].items.length} commands`, rowId: `${pfx}cat${s.key}` }))
            }]
        }, { quoted: mek });
    } catch (e3) { console.log("[MENU] list failed:", e3.message); }
    // 3) plain text
    const plain = spec.text + "\n\n" + SECTIONS.map(s => `${s.color} ${pfx}cat${s.key} ➜ ${s.icon} ${s.name}`).join("\n");
    return conn.sendMessage(from, { text: plain }, { quoted: mek });
}

async function sendNavigation(conn, from, mek, pfx, label) {
    if (!(await menuButtonsOn(conn))) {
        return conn.sendMessage(from, { text: `${label}\n\n🏠 ${pfx}menu  •  📜 ${pfx}allmenu\n> ${FOOTER}` }, { quoted: mek });
    }
    const cats = buildCategories();
    const buttons = [
        categoryListButton(pfx, cats, "📂 Other Categories"),
        quick("🏠 Main Menu", `${pfx}menu`),
        quick("📜 All Commands", `${pfx}allmenu`)
    ];
    return sendButtons(conn, from, mek, {
        text: `${label}\n\n👇 Use the buttons to keep exploring ✨`,
        footer: FOOTER, buttons
    }, pfx, cats);
}

// ── CATEGORY COMMANDS (.cat1 … .cat8) ──
for (const s of SECTIONS) {
    cmd({ pattern: `cat${s.key}`, dontAddCommandList: true, category: "main", filename: __filename },
    async (conn, mek, m, { from, prefix, reply }) => {
        try {
            const pfx = prefix || ".";
            for (const part of buildCategoryChunks(s.key, pfx)) {
                await conn.sendMessage(from, { text: part }, { quoted: mek });
            }
            await sendNavigation(conn, from, mek, pfx, `${s.color} ${s.icon} *${s.name}* — done`);
        } catch (e) { console.log(e); reply("❌ Error loading category."); }
    });
}

// ── .allmenu ──
cmd({ pattern: "allmenu", dontAddCommandList: true, category: "main", react: "📜", filename: __filename },
async (conn, mek, m, { from, prefix, reply }) => {
    try {
        const pfx = prefix || ".";
        for (const part of buildAllChunks(pfx)) await conn.sendMessage(from, { text: part }, { quoted: mek });
        await sendNavigation(conn, from, mek, pfx, "📜 *All commands listed*");
    } catch (e) { console.log(e); reply("❌ Error loading menu."); }
});

// ── .menu ──
cmd({
    pattern: "menu",
    react: "🧬",
    desc: "ZETA MINI Menu",
    category: "main",
    filename: __filename
},
async (conn, mek, m, { from, pushname, prefix }) => {
    try {
        const pfx = prefix || ".";
        // real ping: message eka awa welawen ekata kiyala
        const raw = Date.now() - (Number(mek?.messageTimestamp) || 0) * 1000;
        const ping = raw > 0 && raw < 10000 ? `${raw} ms` : "—";

        const cats = buildCategories();
        const buttons = [
            categoryListButton(pfx, cats),
            quick("📜 All Commands", `${pfx}allmenu`),
            quick("⚡ Ping", `${pfx}ping`),
            quick("👑 Owner", `${pfx}owner`)
        ];
        if (CHANNEL_URL) buttons.push(urlBtn("📢 Our Channel", CHANNEL_URL));

        await sendButtons(conn, from, mek, {
            text: buildMainText({ pushname, pfx, ping }),
            footer: FOOTER, image: LOGO_URL, buttons
        }, pfx, cats);
    } catch (e) { console.log(e); }
});
