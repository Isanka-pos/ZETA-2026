const { cmd } = require('../command');
const axios = require('axios');
const fs = require('fs');
const os = require('os');
const path = require('path');

// ─────────────── CONFIG ───────────────
const API_BASE = "https://api.chamindu.site/api/v1/movies/sinhalasub";
const API_KEY = process.env.CHAMINDU_API_KEY || "chama_api_3daf60150f2638c85758346a13162706";
const EP = {
    search: `${API_BASE}/search`,
    infodl: `${API_BASE}/infodl`
};

// "native" → interactiveButtons (quick_reply / single_select) — newer baileys forks
// "legacy" → buttonsMessage / listMessage — vanilla baileys
// (ඕන style එකේ buttons පේන්නේ නැත්නම් මේක මාරු කරන්න. Buttons නැති වුණත් number reply කරලා වැඩ කරනවා)
const BUTTON_STYLE = "native";

const MENU_TTL     = 5 * 60 * 1000;
const IDLE_MS      = 90 * 1000;
const MAX_BYTES    = 1.9 * 1024 * 1024 * 1024;
const FOOTER_PLAIN = "ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴍʀ ᴢᴇᴛᴀ";
const FOOTER       = `> *${FOOTER_PLAIN}*`;
const LINE         = "━━━━━━━━━━━━━━━━━━━━━━";
const busyChats    = new Set();

const MIME = {
    mp4: "video/mp4", mkv: "video/x-matroska", avi: "video/x-msvideo", webm: "video/webm",
    zip: "application/zip", rar: "application/vnd.rar", "7z": "application/x-7z-compressed"
};

// ─────────────── HELPERS ───────────────
const clip = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const str = (v) => (Array.isArray(v) ? v.join(", ") : v);
const pick = (o, ...keys) => {
    for (const k of keys) if (o && o[k] != null && o[k] !== "" && o[k] !== "N/A") return o[k];
    return null;
};
const pickArray = (o, keys) => {
    for (const k of keys) if (Array.isArray(o?.[k]) && o[k].length) return o[k];
    return [];
};
const cleanTitle = (t = "") =>
    String(t).split("|")[0].replace(/Sinhala Subtitles/i, "").replace(/\s+/g, " ").trim();
const cleanQuality = (q = "") => String(q).replace(/\[.*?\]/g, "").replace(/\s+/g, " ").trim() || "Download";

function parseSize(s = "") {
    const m = String(s).match(/([\d.]+)\s*(GB|MB|KB)/i);
    if (!m) return 0;
    return parseFloat(m[1]) * { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[m[2].toUpperCase()];
}

const bar = (pct) => "▰".repeat(Math.round(pct / 10)) + "▱".repeat(10 - Math.round(pct / 10));
const mb = (b) => (b / 1024 / 1024).toFixed(1);

async function api(endpoint, q, timeout = 30000) {
    const { data } = await axios.get(endpoint, { params: { q, api_key: API_KEY }, timeout });
    const res = typeof data === "string" ? JSON.parse(data) : data;
    if (!res || res.status === false) throw new Error("API returned an error");
    return res;
}

// link එකෙන් download කරන්න පුළුවන්ද බලනවා
function resolveLink(link = "") {
    const pd = link.match(/pixeldrain\.(?:com|dev)\/u\/([A-Za-z0-9]+)/i);
    if (pd) return { kind: "auto", url: `https://pixeldrain.com/api/file/${pd[1]}?download` };
    if (/t\.me|telegram\.me/i.test(link)) return { kind: "telegram", url: link };
    if (/mega\.nz|mega\.co\.nz/i.test(link)) return { kind: "cloud", url: link };
    if (/drive\.google\.com|docs\.google\.com/i.test(link)) return { kind: "cloud", url: link };
    return { kind: "auto", url: link };
}
const KIND_ICON = { auto: "⚡", telegram: "📨", cloud: "☁️" };

// ─────────────── API RESPONSE NORMALIZERS (format එක flexible) ───────────────
function normalizeSearch(res) {
    const d = res.data ?? res;
    const arr = Array.isArray(d) ? d : pickArray(d, ["results", "result", "movies", "data"]);
    return arr.map(x => ({
        title: pick(x, "title", "name"),
        image: pick(x, "image", "poster", "thumbnail", "img"),
        link: pick(x, "link", "url"),
        type: x.type,
        quality: pick(x, "quality"),
        rating: pick(x, "rating", "imdb"),
        year: pick(x, "year")
    })).filter(x => x.title && x.link);
}

function normalizeInfo(res) {
    const d = res.data && !Array.isArray(res.data) ? res.data : (res.result || res);
    const src = { ...d, ...(d.info || {}), ...(d.details || {}), ...(d.meta || {}) };

    let raw = Array.isArray(res.data)
        ? res.data
        : pickArray(src, ["downloads", "download", "dl_links", "dllinks", "download_links", "downloadLinks", "links", "dl"]);

    if (!raw.length) {
        const obj = pick(src, "downloads", "download", "download_links", "downloadUrls");
        if (obj && typeof obj === "object" && !Array.isArray(obj)) {
            raw = Object.entries(obj).map(([quality, link]) => ({ quality, link }));
        }
    }

    const links = raw.map(x => typeof x === "string"
        ? { quality: "Download", link: x }
        : {
            quality: pick(x, "quality", "name", "label", "server") || "Download",
            size: pick(x, "size"),
            language: pick(x, "language", "lang"),
            link: pick(x, "link", "url", "href")
        }
    ).filter(l => typeof l.link === "string" && /^https?:/i.test(l.link));

    const episodes = pickArray(src, ["episodes", "episode_list"]).map(e => ({
        title: pick(e, "title", "name", "episode"),
        url: pick(e, "link", "url")
    })).filter(e => e.url);

    return {
        links, episodes,
        title: pick(src, "title", "name"),
        poster: pick(src, "image", "poster", "thumbnail", "img"),
        year: pick(src, "year", "release", "date"),
        rating: pick(src, "rating", "imdb", "imdbRating"),
        runtime: pick(src, "runtime", "duration"),
        genre: str(pick(src, "genres", "genre", "category")),
        language: str(pick(src, "language", "languages")),
        country: str(pick(src, "country")),
        director: str(pick(src, "director", "directors")),
        cast: str(pick(src, "cast", "actors", "stars")),
        desc: pick(src, "description", "plot", "synopsis", "overview")
    };
}

// ─────────────── BUTTONS ───────────────
function nativeButtons(items, listTitle) {
    if (items.length <= 3) {
        return items.map(it => ({
            name: "quick_reply",
            buttonParamsJson: JSON.stringify({ display_text: clip(it.title, 20), id: it.id })
        }));
    }
    return [{
        name: "single_select",
        buttonParamsJson: JSON.stringify({
            title: listTitle,
            sections: [{
                title: listTitle,
                rows: items.map(it => ({
                    header: "",
                    title: clip(it.title, 24),
                    description: clip(it.description || "", 72),
                    id: it.id
                }))
            }]
        })
    }];
}

async function sendMenu(conn, from, quoted, { text, poster, items, listTitle, sid }) {
    const withIds = items.map((it, i) => ({ ...it, id: `ss_${sid}_${i + 1}` }));
    const few = withIds.length <= 3;
    const native = BUTTON_STYLE === "native";

    const base = (useImage = true) =>
        (useImage && poster && (native || few))
            ? { image: { url: poster }, caption: text }
            : { text };

    let extra;
    if (native) {
        extra = { interactiveButtons: nativeButtons(withIds, listTitle) };
    } else if (few) {
        extra = {
            buttons: withIds.map(it => ({ buttonId: it.id, buttonText: { displayText: clip(it.title, 20) }, type: 1 })),
            headerType: poster ? 4 : 1
        };
    } else {
        extra = {
            title: listTitle,
            buttonText: "📋 Select",
            sections: [{
                title: listTitle,
                rows: withIds.map(it => ({ title: clip(it.title, 24), description: clip(it.description || "", 72), rowId: it.id }))
            }]
        };
    }

    try {
        return await conn.sendMessage(from, { ...base(true), footer: FOOTER_PLAIN, ...extra }, { quoted });
    } catch (e1) {
        console.error("Button send failed, retrying without image:", e1.message);
        try {
            return await conn.sendMessage(from, { ...base(false), footer: FOOTER_PLAIN, ...extra }, { quoted });
        } catch (e2) {
            console.error("Button send failed, using plain text:", e2.message);
            return conn.sendMessage(from, { text }, { quoted });
        }
    }
}

// button tap හෝ number reply දෙකම අල්ලනවා
function extractChoice(msg, sid, msgId) {
    const m = msg?.message;
    if (!m) return null;

    let id = m.buttonsResponseMessage?.selectedButtonId
        || m.listResponseMessage?.singleSelectReply?.selectedRowId
        || m.templateButtonReplyMessage?.selectedId;

    if (!id && m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson) {
        try { id = JSON.parse(m.interactiveResponseMessage.nativeFlowResponseMessage.paramsJson).id; } catch (_) {}
    }

    if (id) {
        const mt = String(id).match(new RegExp(`^ss_${sid}_(\\d+)$`));
        return mt ? parseInt(mt[1], 10) : null;
    }

    const text = (m.conversation || m.extendedTextMessage?.text || "").trim();
    const replyId = m.extendedTextMessage?.contextInfo?.stanzaId;
    if (replyId === msgId && /^\d+$/.test(text)) return parseInt(text, 10);
    return null;
}

function awaitChoice(ctx, sid, msgId, onChoice) {
    const { conn, reply } = ctx;
    let busy = false;

    const listener = async ({ messages }) => {
        if (busy) return;
        for (const msg of messages || []) {
            const num = extractChoice(msg, sid, msgId);
            if (!num) continue;
            busy = true;
            try {
                const done = await onChoice(num, msg);
                if (done) stop(); else busy = false;
            } catch (e) {
                console.error("SinhalaSub handler error:", e);
                reply(`❌ Error: ${e.message}`);
                stop();
            }
            return;
        }
    };
    const stop = () => {
        clearTimeout(timer);
        conn.ev.off("messages.upsert", listener);
    };
    const timer = setTimeout(stop, MENU_TTL);
    conn.ev.on("messages.upsert", listener);
}

const newSid = () => Math.random().toString(36).slice(2, 7);

// ─────────────── STEP 3: INFO + QUALITY BUTTONS ───────────────
async function showInfo(ctx, { url, title: fbTitle, poster: fbPoster }) {
    const { conn, from, quoted, reply } = ctx;

    const res = await api(EP.infodl, url);
    const info = normalizeInfo(res);
    const title = cleanTitle(info.title || fbTitle || "SinhalaSub");
    const poster = info.poster || fbPoster;

    // Series නම් episodes list එක
    if (!info.links.length && info.episodes.length) {
        return showEpisodes(ctx, { title, poster, episodes: info.episodes.slice(0, 40) });
    }
    if (!info.links.length) return reply("❌ Download links හම්බුණේ නැහැ.");

    const fields = [
        ["📝", "Title", title],
        ["📅", "Year", info.year],
        ["⭐", "Rating", info.rating],
        ["⏱", "Runtime", info.runtime],
        ["🎭", "Genre", info.genre],
        ["🗣", "Language", info.language],
        ["🌍", "Country", info.country],
        ["🎬", "Director", info.director],
        ["👥", "Cast", clip(info.cast, 80)]
    ].filter(f => f[2]);

    let text = `╭━━〔 🎬 *𝗦𝗜𝗡𝗛𝗔𝗟𝗔𝗦𝗨𝗕 𝗠𝗢𝗩𝗜𝗘* 〕━━⬣\n┃\n`;
    fields.forEach(([ic, k, v]) => { text += `┃ • ${ic} *${k}:* ${v}\n`; });
    text += `┃\n╰${LINE}⬣\n\n`;
    if (info.desc) text += `📖 ${clip(info.desc, 250)}\n\n`;

    text += `📥 *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗 𝗤𝗨𝗔𝗟𝗜𝗧𝗬:*\n`;
    const items = info.links.map((l, i) => {
        const kind = resolveLink(l.link).kind;
        const q = cleanQuality(l.quality);
        text += `*${i + 1}.* ${KIND_ICON[kind]} ${q}${l.size ? `  •  💾 ${l.size}` : ""}\n`;
        return {
            title: `${q}${l.size ? " " + l.size : ""}`,
            description: [l.language, kind === "auto" ? "Direct" : kind === "telegram" ? "Telegram link" : "Cloud link"].filter(Boolean).join(" • ")
        };
    });
    text += `\n${LINE}\n⚡ Direct  |  📨 Telegram  |  ☁️ Cloud\n`;
    text += `📌 *Button එක tap කරන්න (නැත්නම් number එකට reply කරන්න)*\n`;
    text += `⏱ _Download වෙන්න විනාඩියක් විතර යනවා_\n\n${FOOTER}`;

    const sid = newSid();
    const sent = await sendMenu(conn, from, quoted, { text, poster, items, listTitle: "📥 Select Quality", sid });

    awaitChoice(ctx, sid, sent.key.id, async (num, msg) => {
        const item = info.links[num - 1];
        if (!item) {
            await reply("❌ වැරදි option එකක්.");
            return false;
        }
        await downloadAndSend(ctx, { title, item, quoted: msg });
        return true;
    });
}

// ─────────────── EPISODES (series නම්) ───────────────
async function showEpisodes(ctx, { title, poster, episodes }) {
    const { conn, from, quoted, reply } = ctx;

    let text = `╭━━〔 📺 *𝗘𝗣𝗜𝗦𝗢𝗗𝗘𝗦* 〕━━⬣\n┃\n┃ 🎬 *${title}*\n┃\n╰${LINE}⬣\n\n`;
    const items = episodes.map((e, i) => {
        const t = e.title || `Episode ${i + 1}`;
        text += `*${i + 1}.* ${t}\n`;
        return { title: t, description: "" };
    });
    text += `\n${LINE}\n📌 *Button එක tap කරන්න (නැත්නම් number reply කරන්න)*\n\n${FOOTER}`;

    const sid = newSid();
    const sent = await sendMenu(conn, from, quoted, { text, poster, items, listTitle: "📺 Select Episode", sid });

    awaitChoice(ctx, sid, sent.key.id, async (num, msg) => {
        const ep = episodes[num - 1];
        if (!ep) {
            await reply("❌ වැරදි episode number එකක්.");
            return false;
        }
        await reply(`⏳ *${ep.title || "Episode " + num}* links ගන්නවා...`);
        await showInfo({ ...ctx, quoted: msg }, {
            url: ep.url,
            title: `${title} - ${ep.title || "Episode " + num}`,
            poster
        });
        return true;
    });
}

// ─────────────── STEP 4: DOWNLOAD → UPLOAD ───────────────
async function sendManualLink(ctx, { title, item }) {
    return ctx.reply(
        `╭━━〔 🔗 *𝗠𝗔𝗡𝗨𝗔𝗟 𝗟𝗜𝗡𝗞* 〕━━⬣\n┃\n` +
        `┃ 🎬 *${title}*\n┃ ✨ ${cleanQuality(item.quality)}  •  💾 ${item.size || "N/A"}\n┃\n╰${LINE}⬣\n\n` +
        `${item.link}\n\n_මේ link එක browser / app එකෙන් open කරන්න._\n\n${FOOTER}`
    );
}

async function downloadAndSend(ctx, { title, item, quoted }) {
    const { conn, from } = ctx;
    const { kind, url } = resolveLink(item.link);

    if (kind !== "auto") return sendManualLink(ctx, { title, item });

    if (parseSize(item.size) > MAX_BYTES) {
        return ctx.reply(`⚠️ File එක (${item.size}) WhatsApp limit (2GB) එකට වඩා ලොකුයි. පොඩි quality එකක් තෝරන්න.`);
    }
    if (busyChats.has(from)) {
        return ctx.reply("⏳ මේ chat එකේ තව download එකක් run වෙනවා. ඒක ඉවර වුණාම try කරන්න.");
    }
    busyChats.add(from);

    let tmpFile = null;
    const head = `🎬 *${title}*\n✨ ${cleanQuality(item.quality)}  •  💾 ${item.size || "N/A"}`;

    const progressMsg = await conn.sendMessage(from, {
        text: `╭━━〔 ⏳ *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${bar(0)} 0%\n\n_විනාඩියක් විතර යයි, පොඩ්ඩක් ඉන්න..._\n\n${FOOTER}`
    }, { quoted });
    const edit = (text) => conn.sendMessage(from, { text, edit: progressMsg.key }).catch(() => {});

    try {
        const resp = await axios({
            method: "get",
            url,
            responseType: "stream",
            timeout: 60000,
            maxRedirects: 5,
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Referer": "https://sinhalasub.lk/"
            }
        });

        // file එකක් නෙවෙයි web page එකක් ආවොත් link එක යවනවා
        if (/text\/html/i.test(String(resp.headers["content-type"] || ""))) {
            resp.data.destroy();
            const err = new Error("NOT_A_FILE");
            err.code = "NOT_A_FILE";
            throw err;
        }

        const total = parseInt(resp.headers["content-length"] || "0", 10);
        if (total > MAX_BYTES) throw new Error("File size WhatsApp limit එකට වඩා වැඩියි");

        const cd = String(resp.headers["content-disposition"] || "");
        const nameHint = (cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i) || [])[1] || url.split("?")[0];
        const ext = ((String(nameHint).match(/\.(mp4|mkv|avi|webm|zip|rar|7z)$/i) || [])[1] || "mp4").toLowerCase();

        tmpFile = path.join(os.tmpdir(), `ss_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);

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

        await conn.sendMessage(from, {
            document: { url: tmpFile },
            mimetype: MIME[ext] || "video/mp4",
            fileName: `${title.replace(/[^a-zA-Z0-9]+/g, "_")}_${cleanQuality(item.quality).replace(/[^a-zA-Z0-9]+/g, "_")}.${ext}`,
            caption: `╭━━〔 ✅ *𝗗𝗢𝗡𝗘* 〕━━⬣\n\n${head}\n\n${FOOTER}`
        }, { quoted });

        await edit(`✅ *Upload complete!*\n\n${head}`);
    } catch (err) {
        if (err.code === "NOT_A_FILE") {
            await edit(`🔗 *Direct download කරන්න බැහැ* — link එක පහළින් යවනවා.\n\n${head}`);
            await sendManualLink(ctx, { title, item });
        } else {
            console.error("SinhalaSub download/send failed:", err);
            await edit(`❌ *Failed*\n\n${head}\n\n⚠️ ${err.message}`);
        }
    } finally {
        busyChats.delete(from);
        if (tmpFile) fs.unlink(tmpFile, () => {});
    }
}

// ─────────────── COMMAND ───────────────
cmd({
    pattern: "sinhalasub1",
    desc: "Search & Download Movies from SinhalaSub",
    category: "search",
    react: "🎬",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return reply("🔍 Movie නමක් දෙන්න.\n\nඋදා: *.sinhalasub1 avatar*");
        }

        const ctx = { conn, from, quoted: mek, reply };
        const input = q.trim();

        // sinhalasub link එකක් දුන්නොත් search නැතුව කෙලින්ම
        if (/^https?:\/\//i.test(input)) {
            const slug = decodeURIComponent(input.split("/").filter(Boolean).pop() || "SinhalaSub");
            return await showInfo(ctx, { url: input, title: slug.replace(/-/g, " "), poster: null });
        }

        // ── SEARCH ──
        const res = await api(EP.search, input);
        const list = normalizeSearch(res).slice(0, 10);
        if (!list.length) return reply(`❌ "${input}" සඳහා results නැහැ.`);

        let text = `╭━━━〔 🎬 *𝗦𝗜𝗡𝗛𝗔𝗟𝗔𝗦𝗨𝗕 𝗦𝗘𝗔𝗥𝗖𝗛* 〕━━━⬣\n┃\n`;
        text += `┃ 🔍 *Query:* ${res.query || input}\n`;
        text += `┃ 📊 *Results:* ${list.length}\n┃\n╰${LINE}⬣\n\n`;

        const items = list.map((it, i) => {
            const icon = it.type === "tvshows" ? "📺" : "🎬";
            const t = cleanTitle(it.title);
            text += `*${i + 1}.* ${icon} ${t}\n`;
            return {
                title: t,
                description: [it.type === "tvshows" ? "TV Show" : "Movie", it.year, it.quality, it.rating && `⭐ ${it.rating}`].filter(Boolean).join(" • ")
            };
        });
        text += `\n${LINE}\n📌 *Button එක tap කරන්න (නැත්නම් number එකට reply කරන්න)*\n\n${FOOTER}`;

        const sid = newSid();
        const sent = await sendMenu(conn, from, mek, { text, poster: null, items, listTitle: "🎬 Select Movie", sid });

        awaitChoice(ctx, sid, sent.key.id, async (num, msg) => {
            const item = list[num - 1];
            if (!item) {
                await reply("❌ වැරදි option එකක්.");
                return false;
            }
            await reply(`⏳ *${cleanTitle(item.title)}* details ගන්නවා...`);
            await showInfo({ ...ctx, quoted: msg }, {
                url: item.link,
                title: cleanTitle(item.title),
                poster: item.image
            });
            return true;
        });

    } catch (e) {
        console.error("SinhalaSub Global Error:", e);
        reply("❌ Search failed. පස්සේ නැවත try කරන්න.");
    }
});

