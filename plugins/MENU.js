// plugins/MENU.js — ZETA MINI main menu
// ─────────────────────────────────────────────────────────────────────────────
//  .menu       → logo + bot info + categories   [📂 Categories] [📜 All] [⚡ Ping] [👑 Owner]
//  .cat1-.cat8 → එක category එකක commands list  (+ navigation buttons)
//  .allmenu    → සියලුම commands (compact)
//
//  Commands list එක auto හැදෙන්නේ: plugin එකේ cmd({ category }) අනුව section එක තෝරලා.
//  Buttons support නැති WhatsApp version වලට auto fallback:
//      native buttons  →  list message  →  plain text
// ─────────────────────────────────────────────────────────────────────────────
const { cmd, commands } = require("../command");
const config = require("../config");

const LOGO_URL = config.MENU_IMAGE || "https://files.catbox.moe/rtv1a4.jpg";
const BOT = () => config.BOT_NAME || "ZETA MINI";
const FOOTER = "© 𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝑩𝒚 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊 🤍";
const CHANNEL_URL = config.CHANNEL_LINK || config.CHANNEL_URL || ""; // දාලා තිබුණොත් cta_url button එකක් එනවා
const BOT_START = Date.now();

const MAX_CHUNK = 3600;   // එක message එකක උපරිම අකුරු ගණන
const RULE = "━━━━━━━━━━━━━━━━━━━";

// ── SECTIONS (category word → section) ──────────────────────────────────────
const SECTIONS = [
    { key: "1", icon: "📥", name: "Download & Search", short: "DOWNLOAD & SEARCH", match: ["download", "search"] },
    { key: "2", icon: "👥", name: "Group & Admin",     short: "GROUP & ADMIN",     match: ["group", "admin", "whatsapp"] },
    { key: "3", icon: "👑", name: "Owner & Settings",  short: "OWNER & SETTINGS",  match: ["owner", "settings"] },
    { key: "4", icon: "🛠️", name: "Tools & Text",      short: "TOOLS & TEXT",      match: ["tools", "hash", "text"] },
    { key: "5", icon: "🎮", name: "Fun & Games",       short: "FUN & GAMES",       match: ["fun", "game", "anime"] },
    { key: "6", icon: "🤖", name: "AI & Media",        short: "AI & MEDIA",        match: ["ai", "media"] },
    { key: "7", icon: "⚙️", name: "System & Info",     short: "SYSTEM & INFO",     match: ["system", "info", "main", "misc", "other", "public"] },
    { key: "8", icon: "📐", name: "Utility & Math",    short: "UTILITY & MATH",    match: ["utility", "math", "time"] }
];
const CATEGORY_MAP = {};
for (const s of SECTIONS) for (const w of s.match) CATEGORY_MAP[w] = s.key;
const DEFAULT_SECTION_KEY = "7";

// menu එකේම commands — list එකේ පෙන්නන්නේ නෑ
const HIDDEN_PATTERNS = new Set([
    "menu", "allmenu", "activeusers", "removebot",
    "cat1", "cat2", "cat3", "cat4", "cat5", "cat6", "cat7", "cat8"
]);

// ── FONT HELPERS ─────────────────────────────────────────────────────────────
const SMALL_CAPS = {
    a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ",
    n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ"
};
const sc = (t) => String(t).split("").map((ch) => SMALL_CAPS[ch.toLowerCase()] || ch).join("");

// Mathematical Sans-Serif Bold (A-Z a-z 0-9)
const bold = (t) => Array.from(String(t)).map((ch) => {
    const c = ch.codePointAt(0);
    if (c >= 65 && c <= 90) return String.fromCodePoint(0x1d5d4 + c - 65);
    if (c >= 97 && c <= 122) return String.fromCodePoint(0x1d5ee + c - 97);
    if (c >= 48 && c <= 57) return String.fromCodePoint(0x1d7ec + c - 48);
    return ch;
}).join("");

// description එක අගට කැපෙන්නේ වචනයක් මැදින් නෙවෙයි; ඉස්සරහ emoji තිබුණොත් අයින් කරනවා
function tidyDesc(s, n = 32) {
    s = String(s ?? "").replace(/^[^\p{L}\p{N}]+/u, "").replace(/\s+/g, " ").trim();
    if (s.length <= n) return s;
    const cut = s.slice(0, n);
    const sp = cut.lastIndexOf(" ");
    return (sp > 16 ? cut.slice(0, sp) : cut).replace(/[\s,&\-–/]+$/, "") + "…";
}

const clip = (s, n) => { s = String(s ?? "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };

// ── DATA ─────────────────────────────────────────────────────────────────────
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
const totalOf = (cats) => Object.values(cats).reduce((n, c) => n + c.items.length, 0);

function colomboNow() {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Colombo", hour12: false,
        year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit"
    }).formatToParts(new Date()).reduce((a, p) => (a[p.type] = p.value, a), {});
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

// ── MESSAGE LAYOUT ───────────────────────────────────────────────────────────
// කොටු වල දකුණු පැත්ත නැති (left border විතරක්) style එකක් — WhatsApp font එකේ
// අකුරු width වෙනස් නිසා දකුණු border එක කවදාවත් line up වෙන්නේ නෑ. ඒකයි ragged වෙන්නේ.
const boxTop = (title) => `╭━━〔 ${title} 〕━━⬣`;
const boxEnd = `╰${RULE}⬣`;

function buildMainText({ pushname, pfx, ping }) {
    const cats = buildCategories();
    const now = colomboNow();
    const ram = Math.round(process.memoryUsage().rss / 1024 / 1024);

    const catLines = SECTIONS.map((s) => `┃ ${s.icon}  ${s.name}  ›  *${cats[s.key].items.length}*`).join("\n");

    return [
        `╭${RULE}⬣`,
        `┃   ✦  *${bold(BOT().toUpperCase())}*  ✦`,
        `┃   ${greeting(now.hour)}, *${pushname || "User"}* 👋`,
        `╰${RULE}⬣`,
        ``,
        boxTop(`📊 *${sc("bot info")}*`),
        `┃ 🟢 ${sc("status")}  ›  ${sc("online")}`,
        `┃ ⚡ ${sc("latency")}  ›  ${ping}`,
        `┃ ⏱️ ${sc("uptime")}  ›  ${fmtUptime(Date.now() - BOT_START)}`,
        `┃ 💾 ${sc("ram")}  ›  ${ram} ᴍʙ`,
        `┃ 📦 ${sc("commands")}  ›  ${totalOf(cats)}`,
        `┃ 🔰 ${sc("prefix")}  ›  ${pfx}`,
        `┃ 🗓️ ${sc("date")}  ›  ${now.date}`,
        `┃ 🕐 ${sc("time")}  ›  ${now.time} (ꜱʟ)`,
        boxEnd,
        ``,
        boxTop(`📂 *${sc("categories")}*`),
        catLines,
        boxEnd,
        ``,
        `💡 *${pfx}cat1* – *${pfx}cat8*   •   *${pfx}allmenu*`,
        `👇 _Tap *Categories* below to explore_ ✨`
    ].join("\n");
}

// දිග list එකක් message කිහිපයකට කඩනවා. හැම message එකක්ම තනියම හරියට පෙනෙන්න box එකක් විදිහට හදනවා
function paginate({ title, subtitle, lines, footer }) {
    const rows = lines.length ? lines : ["┃  (commands නැහැ)"];
    const pages = [];
    let cur = [];
    let len = 0;
    for (const r of rows) {
        if (cur.length && len + r.length + 1 > MAX_CHUNK - 500) { pages.push(cur); cur = []; len = 0; }
        cur.push(r);
        len += r.length + 1;
    }
    pages.push(cur);

    return pages.map((body, i) => {
        const last = i === pages.length - 1;
        const out = [];
        if (i === 0) {
            out.push(`╭${RULE}⬣`, `┃ ${title}`);
            if (subtitle) out.push(`┃ ${subtitle}`);
            out.push(`╰${RULE}⬣`, ``);
        }
        out.push(boxTop(pages.length > 1 ? `${sc("page")} ${i + 1}/${pages.length}` : sc("commands")));
        out.push(...body, boxEnd);
        if (last) out.push(``, `> ${footer}`);
        return out.join("\n");
    });
}

function buildCategoryChunks(key, pfx) {
    const c = buildCategories()[key];
    if (!c) return ["❌ *Invalid Category*"];
    const lines = c.items.map((i) =>
        `┃ ◈ *${pfx}${i.name}*${i.desc ? `  ›  _${tidyDesc(i.desc)}_` : ""}`
    );
    return paginate({
        title: `${c.icon} *${bold(c.short)}*`,
        subtitle: `📦 ${c.items.length} ${sc("commands")}`,
        lines,
        footer: FOOTER
    });
}

function buildAllChunks(pfx) {
    const cats = buildCategories();
    const lines = [];
    for (const s of SECTIONS) {
        const c = cats[s.key];
        if (!c.items.length) continue;
        lines.push(`┃`);
        lines.push(`┃ ${s.icon} *${bold(s.short)}*  ‹ ${c.items.length} ›`);
        // 6 commands per line — phone එකක wrap වෙලා කැත නොවෙන්න
        for (let i = 0; i < c.items.length; i += 6) {
            lines.push(`┃ ${c.items.slice(i, i + 6).map((x) => `${pfx}${x.name}`).join("  ·  ")}`);
        }
    }
    return paginate({
        title: `📜 *${bold(BOT().toUpperCase())}* — ${sc("all commands")}`,
        subtitle: `📦 ${totalOf(cats)} ${sc("commands")}`,
        lines,
        footer: FOOTER
    });
}

// ── BUTTON BUILDERS ──────────────────────────────────────────────────────────
function categoryListButton(pfx, cats, title = "📂 Categories") {
    return {
        name: "single_select",
        buttonParamsJson: JSON.stringify({
            title,
            sections: [{
                title: `${BOT()} Menu`,
                highlight_label: "Popular",
                rows: SECTIONS.map((s) => ({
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

// ── SENDERS (native → list → text) ───────────────────────────────────────────
let baileysLib = null;
function getBaileys() {
    if (baileysLib !== null) return baileysLib || null;
    for (const n of ["@whiskeysockets/baileys", "baileys", "@adiwajshing/baileys"]) {
        try { baileysLib = require(n); return baileysLib; } catch (_) { /* next */ }
    }
    baileysLib = false;
    return null;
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
    // 1) native interactive buttons (image එක්ක, ඒක බැරි නම් image නැතුව)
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
                rows: SECTIONS.map((s) => ({ title: `${s.icon} ${s.name}`, description: `${cats[s.key].items.length} commands`, rowId: `${pfx}cat${s.key}` }))
            }]
        }, { quoted: mek });
    } catch (e3) { console.log("[MENU] list failed:", e3.message); }
    // 3) plain text
    const plain = spec.text + "\n\n" + SECTIONS.map((s) => `▸ ${pfx}cat${s.key}  ➜  ${s.icon} ${s.name}`).join("\n");
    return conn.sendMessage(from, { text: plain }, { quoted: mek });
}

// category / allmenu ඉවර වුණාම යවන පොඩි navigation message එක
async function sendNavigation(conn, from, mek, pfx, label) {
    const cats = buildCategories();
    const buttons = [
        categoryListButton(pfx, cats, "📂 Other Categories"),
        quick("🏠 Main Menu", `${pfx}menu`),
        quick("📜 All Commands", `${pfx}allmenu`)
    ];
    return sendButtons(conn, from, mek, {
        text: `${label}\n\n👇 _Use the buttons to keep exploring_ ✨`,
        footer: FOOTER, buttons
    }, pfx, cats);
}

async function sendChunks(conn, from, mek, chunks) {
    for (let i = 0; i < chunks.length; i++) {
        await conn.sendMessage(from, { text: chunks[i] }, i === 0 ? { quoted: mek } : undefined);
    }
}

// ── CATEGORY COMMANDS (.cat1 … .cat8) ────────────────────────────────────────
for (const s of SECTIONS) {
    cmd({ pattern: `cat${s.key}`, dontAddCommandList: true, category: "main", filename: __filename },
    async (conn, mek, m, { from, prefix, reply }) => {
        try {
            const pfx = prefix || ".";
            await sendChunks(conn, from, mek, buildCategoryChunks(s.key, pfx));
            await sendNavigation(conn, from, mek, pfx, `${s.icon} *${s.name}*`);
        } catch (e) { console.log(e); reply("❌ Error loading category."); }
    });
}

// ── .allmenu ─────────────────────────────────────────────────────────────────
cmd({ pattern: "allmenu", dontAddCommandList: true, category: "main", react: "📜", filename: __filename },
async (conn, mek, m, { from, prefix, reply }) => {
    try {
        const pfx = prefix || ".";
        await sendChunks(conn, from, mek, buildAllChunks(pfx));
        await sendNavigation(conn, from, mek, pfx, "📜 *All commands*");
    } catch (e) { console.log(e); reply("❌ Error loading menu."); }
});

// ── .menu ────────────────────────────────────────────────────────────────────
cmd({
    pattern: "menu",
    react: "🤍",
    desc: "ZETA MINI Menu",
    category: "main",
    filename: __filename
},
async (conn, mek, m, { from, pushname, prefix }) => {
    try {
        const pfx = prefix || ".";
        // message එක ආපු වෙලාවෙන් real ping එකක්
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
