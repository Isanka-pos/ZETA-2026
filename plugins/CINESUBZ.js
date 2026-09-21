const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');

// ─────────────── CONFIG ───────────────
const API_BASE = "https://api.chamindu.site/api/v1/movies/cinesubz";
const API_KEY = process.env.CHAMINDU_API_KEY || "chama_api_3daf60150f2638c85758346a13162706";

// ⚠️ search & tv/dl තමයි ඔයා දීපු ඒවා. movieDl & tvInfo endpoint නම් check කරලා වෙනස් කරන්න.
const EP = {
    search:  `${API_BASE}/search`,
    movieDl: `${API_BASE}/movie/dl`,
    tvInfo:  `${API_BASE}/tv/info`,
    tvDl:    `${API_BASE}/tv/dl`
};

const MENU_TTL   = 5 * 60 * 1000;   // reply menu එක expire වෙන්නේ විනාඩි 5කින්
const IDLE_MS    = 90 * 1000;       // data එන්නෙම නැති වුණොත් විතරයි fail කරන්නේ (මුළු time එකට නෙවෙයි)
const MAX_BYTES  = 1.9 * 1024 * 1024 * 1024; // WhatsApp document limit ~2GB
const FOOTER     = "> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴍʀ ʜᴀsʜᴜᴜ*";
const LINE       = "━━━━━━━━━━━━━━━━━━━━━━";
const busyChats  = new Set();

// ─────────────── HELPERS ───────────────
async function api(endpoint, q, timeout = 30000) {
    const { data } = await axios.get(endpoint, { params: { q, api_key: API_KEY }, timeout });
    const res = typeof data === "string" ? JSON.parse(data) : data;
    if (!res || res.status !== true) throw new Error("API returned an error");
    return res;
}

const cleanTitle = (t = "") =>
    t.split("|")[0].replace(/Sinhala Subtitles/i, "").replace(/\s+/g, " ").trim();

function parseSize(s = "") {
    const m = String(s).match(/([\d.]+)\s*(GB|MB|KB)/i);
    if (!m) return 0;
    const n = parseFloat(m[1]);
    const mult = { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[m[2].toUpperCase()];
    return n * mult;
}

function linkKind(link = "") {
    if (/telegram\.me|t\.me/i.test(link)) return "telegram";
    if (/zt-links|cinesubz\.(lk|net|co)\//i.test(link)) return "page";
    return "direct";
}
const KIND_ICON = { direct: "⚡", telegram: "📨", page: "🔗" };

const bar = (pct) => {
    const filled = Math.round(pct / 10);
    return "▰".repeat(filled) + "▱".repeat(10 - filled);
};
const mb = (b) => (b / 1024 / 1024).toFixed(1);

async function sendCard(conn, from, quoted, text, poster) {
    if (poster) {
        try {
            return await conn.sendMessage(from, { image: { url: poster }, caption: text }, { quoted });
        } catch (_) { /* image fail වුණොත් text යවනවා */ }
    }
    return conn.sendMessage(from, { text }, { quoted });
}

// reply-to-message listener (auto cleanup)
function waitReply(conn, msgId, onReply) {
    const listener = async ({ messages }) => {
        const msg = messages?.[0];
        if (!msg?.message) return;
        const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").trim();
        const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
        if (replyId !== msgId || !/^\d+$/.test(text)) return;
        try {
            const done = await onReply(parseInt(text, 10), msg);
            if (done) stop();
        } catch (err) {
            console.error("Reply handler error:", err);
            stop();
        }
    };
    const stop = () => {
        clearTimeout(timer);
        conn.ev.off("messages.upsert", listener);
    };
    const timer = setTimeout(stop, MENU_TTL);
    conn.ev.on("messages.upsert", listener);
}

// ─────────────── STEP 3: QUALITY MENU ───────────────
async function showQualities(ctx, { title, poster, url, kind }) {
    const { conn, from, quoted, reply } = ctx;

    const res = await api(kind === "movie" ? EP.movieDl : EP.tvDl, url);
    const links = (res.data || []).filter(l => l.link);
    if (!links.length) return reply("❌ Download links කිසිවක් හම්බුණේ නැහැ.");

    let text = `╭━━━〔 📥 *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗 𝗢𝗣𝗧𝗜𝗢𝗡𝗦* 〕━━━⬣\n┃\n`;
    text += `┃ 🎬 *${title}*\n┃\n╰${LINE}⬣\n\n`;
    links.forEach((l, i) => {
        text += `*${i + 1}.* ${KIND_ICON[linkKind(l.link)]} ${l.quality}  •  💾 ${l.size || "N/A"}\n`;
    });
    text += `\n${LINE}\n`;
    text += `⚡ Direct  |  📨 Telegram  |  🔗 Web link\n`;
    text += `📌 *Quality number එකට reply කරන්න*\n`;
    text += `⏱ _Download වෙන්න විනාඩියක් විතර යනවා_\n\n${FOOTER}`;

    const sent = await sendCard(conn, from, quoted, text, poster);

    waitReply(conn, sent.key.id, async (num, msg) => {
        const item = links[num - 1];
        if (!item) {
            await reply("❌ වැරදි number එකක්. නැවත උත්සාහ කරන්න.");
            return false;
        }
        await downloadAndSend(ctx, { title, item, quoted: msg });
        return true;
    });
}

// ─────────────── STEP 4: DOWNLOAD → UPLOAD ───────────────
async function downloadAndSend(ctx, { title, item, quoted }) {
    const { conn, from, reply } = ctx;
    const kind = linkKind(item.link);

    // Telegram / web page links auto download කරන්න බැහැ → link එක යවනවා
    if (kind !== "direct") {
        return reply(
            `╭━━〔 🔗 *𝗠𝗔𝗡𝗨𝗔𝗟 𝗟𝗜𝗡𝗞* 〕━━⬣\n┃\n` +
            `┃ 🎬 *${title}*\n┃ ✨ ${item.quality}  •  💾 ${item.size || "N/A"}\n┃\n╰${LINE}⬣\n\n` +
            `${item.link}\n\n_මේ link එක browser / Telegram එකෙන් open කරන්න._\n\n${FOOTER}`
        );
    }

    if (parseSize(item.size) > MAX_BYTES) {
        return reply(`⚠️ File එක (${item.size}) WhatsApp limit (2GB) එකට වඩා ලොකුයි. පොඩි quality එකක් තෝරන්න.`);
    }

    if (busyChats.has(from)) {
        return reply("⏳ මේ chat එකේ තව download එකක් run වෙනවා. ඒක ඉවර වුණාම try කරන්න.");
    }
    busyChats.add(from);

    const tmpFile = path.join(os.tmpdir(), `cs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.mp4`);
    const head = `🎬 *${title}*\n✨ ${item.quality}  •  💾 ${item.size || "N/A"}`;

    const progressMsg = await conn.sendMessage(from, {
        text: `╭━━〔 ⏳ *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${bar(0)} 0%\n\n_විනාඩියක් විතර යයි, පොඩ්ඩක් ඉන්න..._\n\n${FOOTER}`
    }, { quoted });

    const edit = (text) =>
        conn.sendMessage(from, { text, edit: progressMsg.key }).catch(() => {});

    try {
        const resp = await axios({
            method: "get",
            url: item.link,
            responseType: "stream",
            timeout: 60000, // connect / first response වලට විතරයි
            maxRedirects: 5,
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Referer": "https://cinesubz.co/"
            }
        });

        const total = parseInt(resp.headers["content-length"] || "0", 10);
        if (total > MAX_BYTES) throw new Error("File size WhatsApp limit එකට වඩා වැඩියි");

        let loaded = 0;
        let lastEdit = 0;

        await new Promise((resolve, reject) => {
            const out = fs.createWriteStream(tmpFile);
            let idle;
            const resetIdle = () => {
                clearTimeout(idle);
                idle = setTimeout(() => resp.data.destroy(new Error("Download stalled (data එන්නේ නැහැ)")), IDLE_MS);
            };
            resetIdle();

            resp.data.on("data", (chunk) => {
                loaded += chunk.length;
                resetIdle();
                const now = Date.now();
                if (now - lastEdit > 6000) {
                    lastEdit = now;
                    const pct = total ? Math.min(99, Math.floor((loaded / total) * 100)) : 0;
                    edit(
                        `╭━━〔 ⏳ *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n` +
                        `${total ? bar(pct) + ` ${pct}%` : "📡 Downloading..."}\n` +
                        `📦 ${mb(loaded)} MB${total ? ` / ${mb(total)} MB` : ""}\n\n${FOOTER}`
                    );
                }
            });
            resp.data.on("error", (e) => { clearTimeout(idle); out.destroy(); reject(e); });
            out.on("error", (e) => { clearTimeout(idle); reject(e); });
            out.on("finish", () => { clearTimeout(idle); resolve(); });
            resp.data.pipe(out);
        });

        await edit(`╭━━〔 📤 *𝗨𝗣𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${bar(100)} 100%\n📤 WhatsApp එකට upload වෙනවා...\n\n${FOOTER}`);

        // file path එකෙන් stream කරන්නේ (RAM එකට full buffer කරන්නේ නැහැ)
        await conn.sendMessage(from, {
            document: { url: tmpFile },
            mimetype: "video/mp4",
            fileName: `${title.replace(/[^a-zA-Z0-9]+/g, "_")}_${item.quality.replace(/[^a-zA-Z0-9]+/g, "_")}.mp4`,
            caption: `╭━━〔 ✅ *𝗗𝗢𝗡𝗘* 〕━━⬣\n\n${head}\n\n${FOOTER}`
        }, { quoted });

        await edit(`✅ *Upload complete!*\n\n${head}`);
    } catch (err) {
        console.error("CineSubz download/send failed:", err);
        await edit(`❌ *Failed*\n\n${head}\n\n⚠️ ${err.message}`);
    } finally {
        busyChats.delete(from);
        fs.unlink(tmpFile, () => {});
    }
}

// ─────────────── STEP 2b: TV EPISODES ───────────────
async function showEpisodes(ctx, item) {
    const { conn, from, quoted, reply } = ctx;
    const title = cleanTitle(item.title);

    const res = await api(EP.tvInfo, item.link);
    const raw = Array.isArray(res.data) ? res.data : (res.data?.episodes || []);
    const eps = raw
        .map(e => ({ title: e.title || e.name || e.episode, url: e.link || e.url }))
        .filter(e => e.url)
        .slice(0, 50);

    if (!eps.length) return reply("❌ Episodes list එක ගන්න බැරි වුණා.");

    let text = `╭━━━〔 📺 *𝗘𝗣𝗜𝗦𝗢𝗗𝗘𝗦* 〕━━━⬣\n┃\n┃ 🎬 *${title}*\n┃\n╰${LINE}⬣\n\n`;
    eps.forEach((e, i) => { text += `*${i + 1}.* ${e.title || `Episode ${i + 1}`}\n`; });
    text += `\n${LINE}\n📌 *Episode number එකට reply කරන්න*\n\n${FOOTER}`;

    const sent = await sendCard(conn, from, quoted, text, item.image);

    waitReply(conn, sent.key.id, async (num) => {
        const ep = eps[num - 1];
        if (!ep) {
            await reply("❌ වැරදි episode number එකක්.");
            return false;
        }
        await reply(`⏳ *${ep.title || "Episode " + num}* links ගන්නවා...`);
        await showQualities(ctx, {
            title: `${title} - ${ep.title || "Episode " + num}`,
            poster: item.image,
            url: ep.url,
            kind: "episode"
        });
        return true;
    });
}

// ─────────────── COMMAND ───────────────
cmd({
    pattern: "cinesubz",
    alias: ["", "cine"],
    desc: "Search & Download Movies / TV from CineSubz",
    category: "search",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return reply("🔍 Movie / TV show නමක් දෙන්න.\n\nඋදා: *.cinesubz avatar*");
        }

        const ctx = { conn, from, quoted: mek, reply };
        const input = q.trim();

        // direct CineSubz link එකක් දුන්නොත් search නැතුව කෙලින්ම
        if (/^https?:\/\//i.test(input)) {
            const kind = /\/episodes\//i.test(input) ? "episode" : "movie";
            const slug = decodeURIComponent(input.split("/").filter(Boolean).pop() || "CineSubz");
            return await showQualities(ctx, { title: slug.replace(/-/g, " "), poster: null, url: input, kind });
        }

        // ── SEARCH ──
        const res = await api(EP.search, input);
        const list = (res.data || []).slice(0, 15);
        if (!list.length) return reply(`❌ "${input}" සඳහා results නැහැ.`);

        let text = `╭━━━〔 🎬 *𝗖𝗜𝗡𝗘𝗦𝗨𝗕𝗭 𝗦𝗘𝗔𝗥𝗖𝗛* 〕━━━⬣\n┃\n`;
        text += `┃ 🔍 *Query:* ${res.query || input}\n`;
        text += `┃ 📊 *Results:* ${list.length}\n┃\n╰${LINE}⬣\n\n`;
        list.forEach((it, i) => {
            const icon = it.type === "tvshows" ? "📺" : "🎬";
            const qual = it.quality && it.quality !== "N/A" ? `  ┃ ${it.quality}` : "";
            text += `*${i + 1}.* ${icon} ${cleanTitle(it.title)}${qual}\n`;
        });
        text += `\n${LINE}\n📌 *Number එකට reply කරන්න* (උදා: 1)\n\n${FOOTER}`;

        const sent = await conn.sendMessage(from, { text }, { quoted: mek });

        waitReply(conn, sent.key.id, async (num, msg) => {
            const item = list[num - 1];
            if (!item) {
                await reply("❌ වැරදි number එකක්.");
                return false;
            }

            await reply(`⏳ *${cleanTitle(item.title)}* details ගන්නවා...`);
            const sub = { ...ctx, quoted: msg };

            if (item.type === "tvshows") {
                await showEpisodes(sub, item);
            } else {
                await showQualities(sub, {
                    title: cleanTitle(item.title),
                    poster: item.image,
                    url: item.link,
                    kind: "movie"
                });
            }
            return true;
        });

    } catch (e) {
        console.error("CineSubz Global Error:", e);
        reply("❌ Search failed. පස්සේ නැවත try කරන්න.");
    }
});

