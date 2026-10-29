// plugins/CHAMA-SITES.js
// ═══════════════════════════════════════════════════════════════════════
//  Chamindu API — bot eke nathi sites 3k ekama plugin ekakin:
//    .cineverse <name>  → CineverseLK  (search → infodl)
//    .helamovie <name>  → HelaFlix movies (search → infodl)
//    .sstv <name>       → SinhalaSub TV series (tv/search → episodes → tv/dl)
//  (cinesubz tv → .cinesubz ekema thiyenawa, helaflix tv → .helatv)
//  Base URL / key → ෆයිල් එකේ උඩින්ම (B, API_KEY)
// ═══════════════════════════════════════════════════════════════════════
const { cmd } = require("../command");
const axios = require("axios");
const fs = require("fs");
const os = require("os");
const path = require("path");

// ─────────────── CONFIG ───────────────
const B = "https://api.chamindu.site/api/v1/movies";
const API_KEY = "chama_api_3daf60150f2638c85758346a13162706";

const SITES = {
    cineverse: {
        title: "CINEVERSELK", icon: "🎬", referer: "https://cineverselk.space/",
        search: `${B}/cineverselk/search`,
        info: `${B}/cineverselk/infodl`,
        dl: `${B}/cineverselk/infodl`,
        epList: [] // series nam infodl eken episodes enawa (handle karanawa)
    },
    helamovie: {
        title: "HELAFLIX MOVIES", icon: "🎬", referer: "https://helaflix.blogspot.com/",
        search: `${B}/helaflix/search`,
        info: `${B}/helaflix/infodl`,
        dl: `${B}/helaflix/infodl`,
        epList: []
    },
    sstv: {
        title: "SINHALASUB TV", icon: "📺", referer: "https://sinhalasub.lk/", tv: true,
        search: `${B}/sinhalasub/tv/search`,
        info: `${B}/sinhalasub/tv/dl`,
        dl: `${B}/sinhalasub/tv/dl`,
        epList: [`${B}/sinhalasub/tv/info`, `${B}/sinhalasub/infodl`, `${B}/sinhalasub/tv/dl`]
    }
};

const PENDING_TTL_MS = 5 * 60 * 1000;
const IDLE_MS = 90 * 1000;
const MAX_BYTES = 1.9 * 1024 * 1024 * 1024;
const FOOTER = "> *ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴍʀ ᴢᴇᴛᴀ*";
const LINE = "━━━━━━━━━━━━━━━━━━━━━━";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const pending = new Map(); // messageId -> state
const busyChats = new Set();
const registered = new WeakSet();

function setPending(id, data) {
    const old = pending.get(id);
    if (old?.timer) clearTimeout(old.timer);
    const timer = setTimeout(() => pending.delete(id), PENDING_TTL_MS);
    pending.set(id, { ...data, timer });
}

// ─────────────── HELPERS ───────────────
const clip = (s, n) => { s = String(s ?? ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const pick = (o, ...keys) => {
    for (const k of keys) if (o && o[k] != null && o[k] !== "" && o[k] !== "N/A") return o[k];
    return null;
};
const pickArray = (o, keys) => {
    for (const k of keys) if (Array.isArray(o?.[k]) && o[k].length) return o[k];
    return [];
};
const cleanTitle = (t = "") =>
    String(t).split("|")[0].replace(/Sinhala Subtitles/ig, "").replace(/\s+/g, " ").trim();
const mb = (b) => (b / 1024 / 1024).toFixed(1);
const bar = (p) => "▰".repeat(Math.round(p / 10)) + "▱".repeat(10 - Math.round(p / 10));

function parseSize(s = "") {
    const m = String(s).replace(/,/g, "").match(/([\d.]+)\s*(GB|MB|KB)/i);
    if (!m) return 0;
    return parseFloat(m[1]) * { KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 }[m[2].toUpperCase()];
}

async function api(endpoint, q) {
    const { data } = await axios.get(endpoint, { params: { q, api_key: API_KEY }, timeout: 30000 });
    const res = typeof data === "string" ? JSON.parse(data) : data;
    if (!res || res.status === false || res.success === false) throw new Error(res?.message || res?.error || "API error");
    return res;
}

// ── search: { status, data: [ {title, link, image|thumbnail, type, year} ] }
function normalizeSearch(res) {
    const d = res.data ?? res;
    const arr = Array.isArray(d) ? d : pickArray(d, ["results", "result", "movies", "data"]);
    return arr.map((x) => ({
        title: cleanTitle(pick(x, "title", "name")),
        image: pick(x, "image", "thumbnail", "poster", "img"),
        link: pick(x, "link", "url"),
        type: String(x.type || ""),
        year: pick(x, "year")
    })).filter((x) => x.title && x.link);
}

// link eka direct download ekakda, manual link ekakda
function classify(link) {
    const pd = link.match(/pixeldrain\.(?:com|dev)\/u\/([A-Za-z0-9]+)/i);
    if (pd) return { kind: "auto", url: `https://pixeldrain.com/api/file/${pd[1]}?download` };
    if (/t\.me|telegram\.me/i.test(link)) return { kind: "telegram", url: link };
    if (/mega\.nz|mega\.co\.nz/i.test(link)) return { kind: "cloud", url: link };
    if (/(?:drive|docs)\.google\.com/i.test(link)) return { kind: "cloud", url: link };
    return { kind: "auto", url: link }; // cloudflarestorage, cdn.*, drive.usercontent, ddl.* ...
}
const ICON = { auto: "⚡", telegram: "📨", cloud: "☁️" };

// ── infodl / dl: data = [ {quality,size,link,name} ]  |  data = { downloads:[{quality,size,download_link,type,label}], episodes:[...] }
function normalizeInfo(res) {
    const d = res.data ?? res;
    const obj = Array.isArray(d) ? {} : d;

    let raw = Array.isArray(d) ? d : pickArray(obj, ["downloads", "download", "dl_links", "download_links", "links", "dl"]);
    if (!raw.length) {
        const o = pick(obj, "downloads", "download", "download_links");
        if (o && typeof o === "object" && !Array.isArray(o)) raw = Object.entries(o).map(([quality, link]) => ({ quality, link }));
    }

    const links = [];
    for (const x of raw) {
        const link = typeof x === "string" ? x : pick(x, "direct_link", "download_link", "link", "url", "href");
        if (typeof link !== "string" || !/^https?:/i.test(link)) continue;
        const c = classify(link);
        const quality = typeof x === "string" ? "Download"
            : (pick(x, "quality", "label", "name", "server", "type") || "Download");
        const label = typeof x === "string" ? "" : String(pick(x, "label", "name") || "");
        links.push({
            quality: String(quality).replace(/\s+/g, " ").trim(),
            size: typeof x === "string" ? "" : String(pick(x, "size") || ""),
            lang: typeof x === "string" ? "" : String(pick(x, "language", "lang") || ""),
            hint: (label.match(/Direct[^\]\)]*|DLServer-\d+|Telegram|Telagram|Google Drive/i) || [""])[0],
            kind: c.kind, url: c.url, link
        });
    }

    const eraw = Array.isArray(obj.episodes) ? obj.episodes : pickArray(obj, ["episode_list", "episodes"]);
    let episodes = eraw.map((e) => ({
        title: pick(e, "title", "name", "episode"),
        url: pick(e, "link", "url", "download_page_url")
    })).filter((e) => e.url);
    if (!episodes.length && !links.length) episodes = sortEpisodes(extractEpisodes(d));

    return {
        links, episodes,
        title: pick(obj, "title", "name"),
        image: pick(obj, "thumbnail", "image", "poster"),
        year: pick(obj, "year"),
        rating: pick(obj, "imdb_rating", "rating", "imdb"),
        lang: pick(obj, "language"),
        desc: pick(obj, "description", "plot", "synopsis")
    };
}

// ── episodes: response eka mokak unath (data[] / data.episodes / seasons[].episodes / ...) /episodes/ link thiyena okkoma object hoyaganna
const EP_RE = /\/episodes?\//i;
function epTitle(node, url) {
    let t = pick(node, "title", "name", "episode", "label");
    const slug = decodeURIComponent(String(url).split("?")[0].replace(/\/+$/, "").split("/").pop() || "");
    const se = slug.match(/s(\d{1,2})e(\d{1,3})/i) || slug.match(/(\d{1,2})x(\d{1,3})/i);
    const code = se ? `S${String(se[1]).padStart(2, "0")}E${String(se[2]).padStart(2, "0")}` : "";
    if (t == null || /^\d+$/.test(String(t).trim())) t = code || (t != null ? `Episode ${String(t).trim()}` : slug.replace(/-/g, " "));
    t = String(t).replace(/\s+/g, " ").trim();
    if (code && !new RegExp(code, "i").test(t)) t = `${code} • ${t}`;
    return t;
}
function epKey(url) {
    const slug = String(url).toLowerCase();
    const m = slug.match(/s(\d{1,2})e(\d{1,3})/) || slug.match(/(\d{1,2})x(\d{1,3})/);
    return m ? parseInt(m[1], 10) * 1000 + parseInt(m[2], 10) : null;
}
function extractEpisodes(node, out = [], seen = new Set()) {
    if (Array.isArray(node)) { node.forEach((n) => extractEpisodes(n, out, seen)); return out; }
    if (node && typeof node === "object") {
        const url = [node.link, node.url, node.href, node.download_page_url, node.episode_url]
            .find((v) => typeof v === "string" && EP_RE.test(v));
        if (url && !seen.has(url)) { seen.add(url); out.push({ title: epTitle(node, url), url }); }
        for (const v of Object.values(node)) if (v && typeof v === "object") extractEpisodes(v, out, seen);
    }
    return out;
}
function sortEpisodes(eps) {
    if (eps.every((e) => epKey(e.url) != null)) return [...eps].sort((a, b) => epKey(a.url) - epKey(b.url));
    return eps;
}

// episodes list (tv show page eken) — endpoints kihipayak try karanawa
async function getEpisodes(site, showUrl) {
    for (const ep of site.epList) {
        try {
            const res = await api(ep, showUrl);
            const eps = sortEpisodes(extractEpisodes(res.data ?? res));
            if (eps.length) return eps;
            console.log(`[CHAMA-SITES] ${ep} → episodes 0 | data keys: ${Object.keys((res.data && !Array.isArray(res.data)) ? res.data : (res || {})).slice(0, 12).join(",") || (Array.isArray(res.data) ? "array(" + res.data.length + ")" : "-")}`);
        } catch (e) {
            console.error(`[CHAMA-SITES] episode list failed (${ep}):`, e.message);
        }
    }
    return [];
}

// ─────────────── SEND HELPERS ───────────────
async function sendCard(conn, from, quoted, text, image) {
    if (image) {
        try { return await conn.sendMessage(from, { image: { url: image }, caption: text }, { quoted }); }
        catch (e) { /* poster fail unoth text */ }
    }
    return conn.sendMessage(from, { text }, { quoted });
}

async function showQualities(ctx, siteKey, { title, image, info }) {
    const { conn, from, quoted, reply } = ctx;
    const site = SITES[siteKey];
    const links = info.links.slice(0, 30);
    if (!links.length) return reply("❌ Download links හම්බුණේ නැහැ.");

    let text = `╭━━〔 ${site.icon} *${site.title}* 〕━━⬣\n┃\n┃ 📝 *${clip(title, 60)}*\n`;
    if (info.year) text += `┃ 📅 ${info.year}\n`;
    if (info.rating) text += `┃ ⭐ ${info.rating}\n`;
    if (info.lang) text += `┃ 🗣 ${info.lang}\n`;
    text += `┃\n╰${LINE}⬣\n\n📥 *𝗦𝗘𝗟𝗘𝗖𝗧 𝗤𝗨𝗔𝗟𝗜𝗧𝗬:*\n`;
    links.forEach((l, i) => {
        const tag = l.kind === "auto" ? "Direct" : l.kind === "telegram" ? "Telegram" : "Cloud";
        const big = parseSize(l.size) > MAX_BYTES ? " ⚠️>2GB" : "";
        text += `*${i + 1}.* ${ICON[l.kind]} ${clip(l.quality, 40)}${l.size ? `  •  💾 ${l.size}` : ""}${l.hint ? `  •  ${clip(l.hint, 24)}` : ""}${big}\n`;
    });
    text += `\n${LINE}\n⚡ Direct (bot ekema upload karanawa)  |  📨 Telegram / ☁️ Cloud (link eka yawanawa)\n`;
    text += `📌 *Number ekata reply karanna*\n\n${FOOTER}`;

    const sent = await sendCard(conn, from, quoted, text, image);
    setPending(sent.key.id, { type: "quality", siteKey, title, links });
}

const EP_PAGE = 30;
async function showEpisodes(ctx, siteKey, { title, image, episodes, page = 0 }) {
    const { conn, from, quoted } = ctx;
    const site = SITES[siteKey];
    const pages = Math.max(1, Math.ceil(episodes.length / EP_PAGE));
    page = Math.min(Math.max(page, 0), pages - 1);
    const start = page * EP_PAGE;
    const slice = episodes.slice(start, start + EP_PAGE);

    let text = `╭━━〔 📺 *𝗘𝗣𝗜𝗦𝗢𝗗𝗘𝗦* 〕━━⬣\n┃\n┃ ${site.icon} *${clip(title, 60)}*\n┃ 📦 Total: ${episodes.length}${pages > 1 ? `  •  📄 Page ${page + 1}/${pages}` : ""}\n┃\n╰${LINE}⬣\n\n`;
    slice.forEach((e, i) => { text += `*${start + i + 1}.* ${clip(e.title || `Episode ${start + i + 1}`, 60)}\n`; });
    text += `\n${LINE}\n📌 *Episode number ekata reply karanna*`;
    if (pages > 1) text += `\n${page + 1 < pages ? "➡️ *n* = next page" : ""}${page > 0 ? `${page + 1 < pages ? "  |  " : ""}⬅️ *p* = previous page` : ""}`;
    text += `\n\n${FOOTER}`;

    const sent = await sendCard(conn, from, quoted, text, page === 0 ? image : null);
    setPending(sent.key.id, { type: "episodes", siteKey, title, image, episodes, page });
}

// search result ekak thoranakota
async function openItem(ctx, siteKey, item) {
    const { reply } = ctx;
    const site = SITES[siteKey];
    const title = cleanTitle(item.title);
    const isShow = site.tv && !/\/episodes\//i.test(item.link);

    if (isShow) {
        const eps = await getEpisodes(site, item.link);
        if (!eps.length) return reply("❌ මේ show එකේ episodes list එක ගන්න බැරි වුණා.\n\n💡 Episode link එක කෙලින්ම දෙන්න:\n.sstv https://sinhalasub.lk/episodes/<episode>/");
        return showEpisodes(ctx, siteKey, { title, image: item.image, episodes: eps });
    }

    const info = normalizeInfo(await api(site.info, item.link));
    if (!info.links.length && info.episodes.length) {
        return showEpisodes(ctx, siteKey, { title: info.title || title, image: info.image || item.image, episodes: info.episodes });
    }
    return showQualities(ctx, siteKey, { title: cleanTitle(info.title || title), image: info.image || item.image, info });
}

// ─────────────── DOWNLOAD → UPLOAD ───────────────
async function downloadAndSend(ctx, siteKey, { title, item }) {
    const { conn, from, quoted, reply } = ctx;
    const site = SITES[siteKey];

    if (item.kind !== "auto") {
        return reply(
            `╭━━〔 🔗 *𝗠𝗔𝗡𝗨𝗔𝗟 𝗟𝗜𝗡𝗞* 〕━━⬣\n┃\n┃ ${site.icon} *${clip(title, 60)}*\n┃ ✨ ${item.quality}${item.size ? `  •  💾 ${item.size}` : ""}\n┃\n╰${LINE}⬣\n\n${item.link}\n\n_මේ link එක browser / Telegram eken open karanna._\n\n${FOOTER}`
        );
    }
    if (parseSize(item.size) > MAX_BYTES) {
        return reply(`⚠️ File එක (${item.size}) WhatsApp limit (2GB) එකට වඩා ලොකුයි. පොඩි quality එකක් තෝරන්න.`);
    }
    if (busyChats.has(from)) return reply("⏳ මේ chat එකේ තව download එකක් run වෙනවා. ඉවර වුණාම try karanna.");
    busyChats.add(from);

    const head = `${site.icon} *${clip(title, 60)}*\n✨ ${item.quality}  •  💾 ${item.size || "N/A"}`;
    let tmpFile = null;

    const progress = await conn.sendMessage(from, {
        text: `╭━━〔 ⏳ *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${bar(0)} 0%\n\n${FOOTER}`
    }, { quoted });
    const edit = (text) => conn.sendMessage(from, { text, edit: progress.key }).catch(() => {});

    try {
        const resp = await axios({
            method: "get", url: item.url, responseType: "stream",
            timeout: 60000, maxRedirects: 5,
            headers: { "User-Agent": UA, Referer: site.referer }
        });

        if (/text\/html/i.test(String(resp.headers["content-type"] || ""))) {
            resp.data.destroy();
            const e = new Error("NOT_A_FILE"); e.code = "NOT_A_FILE"; throw e;
        }

        const total = parseInt(resp.headers["content-length"] || "0", 10);
        if (total > MAX_BYTES) throw new Error("File size WhatsApp limit එකට වඩා වැඩියි");

        const cd = String(resp.headers["content-disposition"] || "");
        const hint = (cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)/i) || [])[1] || item.url.split("?")[0];
        const ext = ((String(hint).match(/\.(mp4|mkv|avi|webm|zip|rar|7z)$/i) || [])[1] || "mp4").toLowerCase();
        const MIME = { mp4: "video/mp4", mkv: "video/x-matroska", avi: "video/x-msvideo", webm: "video/webm", zip: "application/zip", rar: "application/vnd.rar", "7z": "application/x-7z-compressed" };

        tmpFile = path.join(os.tmpdir(), `cs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`);

        let loaded = 0, lastEdit = 0;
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
                    edit(`╭━━〔 ⏳ *𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${total ? bar(pct) + ` ${pct}%` : "📡 Downloading..."}\n📦 ${mb(loaded)} MB${total ? ` / ${mb(total)} MB` : ""}\n\n${FOOTER}`);
                }
            });
            resp.data.on("error", (e) => { clearTimeout(idle); out.destroy(); reject(e); });
            out.on("error", (e) => { clearTimeout(idle); reject(e); });
            out.on("finish", () => { clearTimeout(idle); resolve(); });
            resp.data.pipe(out);
        });

        await edit(`╭━━〔 📤 *𝗨𝗣𝗟𝗢𝗔𝗗𝗜𝗡𝗚* 〕━━⬣\n\n${head}\n\n${bar(100)} 100%\n📤 WhatsApp එකට upload වෙනවා...\n\n${FOOTER}`);

        const safe = (s) => String(s).replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
        await conn.sendMessage(from, {
            document: { url: tmpFile },
            mimetype: MIME[ext] || "video/mp4",
            fileName: `${safe(title).slice(0, 60)}_${safe(item.quality).slice(0, 20)}.${ext}`,
            caption: `╭━━〔 ✅ *𝗗𝗢𝗡𝗘* 〕━━⬣\n\n${head}\n\n${FOOTER}`
        }, { quoted });

        await edit(`✅ *Upload complete!*\n\n${head}`);
    } catch (err) {
        if (err.code === "NOT_A_FILE") {
            await edit(`🔗 *Direct download කරන්න බැහැ* — link එක පහළින් යවනවා.\n\n${head}`);
            await reply(`${item.link}\n\n${FOOTER}`);
        } else {
            console.error("[CHAMA-SITES] download/send failed:", err.message);
            await edit(`❌ *Failed*\n\n${head}\n\n⚠️ ${err.message}`);
        }
    } finally {
        busyChats.delete(from);
        if (tmpFile) fs.unlink(tmpFile, () => {});
    }
}

// ─────────────── REPLY LISTENER (hama session ekakatama) ───────────────
function registerListener(conn) {
    if (registered.has(conn)) return;
    registered.add(conn);

    conn.ev.on("messages.upsert", async ({ messages }) => {
        try {
            const msg = messages[0];
            if (!msg?.message) return;
            const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
            if (!replyId || !text) return;

            const state = pending.get(replyId);
            if (!state) return;

            const word = String(text).trim().toLowerCase();
            const choice = parseInt(word, 10);

            const from = msg.key.remoteJid;
            const ctx = {
                conn, from, quoted: msg,
                reply: (t) => conn.sendMessage(from, { text: t }, { quoted: msg })
            };
            const site = SITES[state.siteKey];

            // episodes page next / previous
            if (state.type === "episodes" && ["n", "next", "p", "prev", "previous"].includes(word)) {
                const dir = word.startsWith("n") ? 1 : -1;
                clearTimeout(state.timer); pending.delete(replyId);
                return showEpisodes(ctx, state.siteKey, { title: state.title, image: state.image, episodes: state.episodes, page: state.page + dir });
            }
            if (!Number.isFinite(choice)) return;

            if (state.type === "search") {
                const item = state.results[choice - 1];
                if (!item) return ctx.reply("❌ වැරදි number එකක්.");
                clearTimeout(state.timer); pending.delete(replyId);
                await ctx.reply(`⏳ *${clip(cleanTitle(item.title), 50)}* details ගන්නවා...`);
                try { await openItem(ctx, state.siteKey, item); }
                catch (e) { console.error("[CHAMA-SITES] openItem:", e.message); ctx.reply("❌ Details ගන්න බැරි වුණා. පස්සේ try karanna."); }
                return;
            }

            if (state.type === "episodes") {
                const ep = state.episodes[choice - 1];
                if (!ep) return ctx.reply("❌ වැරදි episode number එකක්.");
                const epTitle = `${state.title} - ${ep.title || "Episode " + choice}`;
                await ctx.reply(`⏳ *${clip(ep.title || "Episode " + choice, 50)}* links ගන්නවා...`);
                try {
                    const info = normalizeInfo(await api(site.dl, ep.url));
                    await showQualities(ctx, state.siteKey, { title: epTitle, image: state.image || info.image, info });
                } catch (e) { console.error("[CHAMA-SITES] episode dl:", e.message); ctx.reply("❌ Links ගන්න බැරි වුණා."); }
                return;
            }

            if (state.type === "quality") {
                const item = state.links[choice - 1];
                if (!item) return ctx.reply("❌ වැරදි number එකක්.");
                await downloadAndSend(ctx, state.siteKey, { title: state.title, item });
            }
        } catch (err) {
            console.error("[CHAMA-SITES] listener error:", err.message);
        }
    });
}

// ─────────────── COMMANDS ───────────────
function makeCommand(pattern, siteKey, example) {
    const site = SITES[siteKey];
    cmd({
        pattern,
        desc: `${site.title} search & download`,
        category: "download",
        react: site.icon,
        filename: __filename
    },
    async (conn, mek, m, { from, q, reply }) => {
        try {
            registerListener(conn);
            if (!q) return reply(`${site.icon} නමක් දෙන්න.\n\nExample: .${pattern} ${example}`);

            // episode link ekak ekkenama dunnoth (sstv) — kelinma links gannawa
            if (site.tv && /^https?:\/\/\S+\/episodes\/\S+/i.test(q.trim())) {
                const ctx = { conn, from, quoted: mek, reply };
                const info = normalizeInfo(await api(site.dl, q.trim()));
                return showQualities(ctx, siteKey, { title: cleanTitle(info.title || epTitle({}, q.trim())), image: info.image, info });
            }

            const results = normalizeSearch(await api(site.search, q)).slice(0, 15);
            if (!results.length) return reply("❌ කිසිවක් හම්බුණේ නැහැ.");

            let text = `╭━━〔 ${site.icon} *${site.title}* 〕━━⬣\n┃\n┃ 🔎 *${clip(q, 40)}*\n┃\n`;
            results.forEach((r, i) => {
                const yr = r.year && !r.title.includes(r.year) ? ` (${r.year})` : "";
                text += `┃ ${String(i + 1).padStart(2, "0")} │ ${clip(r.title, 60)}${yr}\n`;
            });
            text += `┃\n╰${LINE}⬣\n👇 *Number ekata reply karanna*\n\n${FOOTER}`;

            const first = results.find((r) => r.image);
            const sent = await sendCard(conn, from, mek, text, first?.image);
            setPending(sent.key.id, { type: "search", siteKey, results });
        } catch (e) {
            console.error(`[CHAMA-SITES] ${pattern} search error:`, e.message);
            reply("❌ Search failed. පස්සේ නැවත try කරන්න.");
        }
    });
}

makeCommand("cineverse", "cineverse", "vikings");
makeCommand("helamovie", "helamovie", "adhiran");
makeCommand("sstv", "sstv", "house of the dragon");
