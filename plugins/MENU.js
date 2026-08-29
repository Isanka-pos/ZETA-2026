const mongoose = require("mongoose");
const { cmd } = require("../command");

// ── LOGO IMAGE (fallback, user ta MENU_LOGO ekak set karala nathnam meka use wenawa) ──
const LOGO_URL = "https://files.catbox.moe/vp8gvf.jpg";
const VOICE_URL = "https://files.catbox.moe/nzua9j.mp3";

// UserSettings model eka pair.js eken dan register wela thiyenne — methanadi aluthin
// schema define karanne na, mongoose model registry eken tamai reuse karanne.
const UserSettings = mongoose.models.UserSettings;

const normalizeJid = (id) => {
    if (!id || typeof id !== "string") return "";
    return id.split("@")[0].split(":")[0] + "@s.whatsapp.net";
};

// mypanel.html eken user tama MENU_LOGO eka venas karagaththoth eka gena enawa,
// nathnam fallback LOGO_URL eka use wenawa.
async function getMenuLogo(conn, from) {
    try {
        if (!UserSettings) return LOGO_URL;
        const jid = normalizeJid(conn.user?.id || from);
        const settings = await UserSettings.findOne({ jid });
        const logo = (settings && settings.MENU_LOGO) || LOGO_URL;
        console.log(`[MENU] jid=${jid} MENU_LOGO=${settings ? settings.MENU_LOGO : '(no doc)'} -> using ${logo}`);
        return logo;
    } catch (e) {
        console.log('[MENU] getMenuLogo failed, using fallback:', e.message);
        return LOGO_URL;
    }
}

// ── ALL COMMANDS, GROUPED INTO 8 CATEGORIES ──
const categories = {
    "1": {
        title: "📥 𝐃𝐋 & 𝐒𝐄𝐀𝐑𝐂𝐇",
        items: [
            "tiktok", "fb", "song", "video", "ig", "yt", "ysprank", "sublk",
            "twitter", "xnxx", "xndl", "apk", "cinesubz", "cinesubz2", "play",
            "paper", "pdl", "gitclone", "movie", "thenkiri", "cartoon",
            "cinetv", "lyrics", "ytchannel", "ttsearch", "pinterest",
            "sitecode", "getdp", "imgurl", "steal","ytshort"
        ]
    },

    "2": {
        title: "👥 𝐆𝐑𝐎𝐔𝐏 & 𝐀𝐃𝐌𝐈𝐍",
        items: [
            "kick", "kick2", "add", "del", "invite", "warn", "jid", "forward",
            "tagall", "setpp", "admins", "promote", "demote", "unmute",
            "open", "close", "mute", "revoke", "link", "grouplink",
            "setsubject", "setdesc", "groupinfo", "ginfo", "gstatus",
            "online", "poll", "vote", "presults", "pclose", "antilink"
        ]
    },

    "3": {
        title: "👑 𝐎𝐖𝐍𝐄𝐑 & 𝐒𝐄𝐓𝐓𝐈𝐍𝐆𝐒",
        items: [
            "save", "listsave", "broadcast", "block", "unblock", "blockall",
            "pp", "restart", "shutdown", "eval", "setvar", "getvar",
            "grouplist", "leave", "setname", "setbio", "botinfo",
            "clearchat", "getcontact", "anticall", "kickall", "settings",
            "mode", "autoreact", "autostatus", "autotyping", "antidelete",
            "welcome", "goodbye", "autoblock", "statusreply", "setprefix",
            "setlogo", "setalivemsg", "setwelcomemsg", "setgoodbyemsg",
            "setstatusreply", "blacklist", "areply"
        ]
    },

    "4": {
        title: "🛠️ 𝐓𝐎𝐎𝐋𝐒 & 𝐓𝐄𝐗𝐓",
        items: [
            "say", "repeat", "upper", "lower", "reverse", "length", "count",
            "b64enc", "b64dec", "binary", "hex", "md5", "sha1", "sha256",
            "sha384", "sha512", "md4", "ripemd", "hmac", "crc32", "urlenc",
            "urldec", "escape", "unescape", "jsonparse", "jsonstring",
            "base64url", "hexdump", "binarydump", "ascii", "charcode",
            "unicode", "random", "mock", "clap", "vowel", "leet", "fliptext",
            "space", "zalgo", "fancy", "lenny", "shrug", "removebg",
            "enhance", "colour", "timer", "remind", "note", "getnote",
            "delnote", "afk", "titlecase", "camelcase", "snakecase",
            "kebabcase", "removeemoji", "removenum", "removespace",
            "dupline", "sortline", "revline", "swapcase", "strikethru",
            "underline", "wide", "smallcaps", "bubble", "square", "mirror",
            "zigzag", "usee", "qr", "short", "password"
        ]
    },

    "5": {
        title: "🎮 𝐅𝐔𝐍 & 𝐆𝐀𝐌𝐄𝐒",
        items: [
            "animegirl1", "animegirl2", "animegirl3", "animegirl4",
            "animegirl5", "animegirl6", "joke", "veryjoke", "quote", "fact",
            "8ball", "truth", "dare", "ship", "hug", "kiss", "slap", "roast",
            "compliment", "roll", "flip", "pick", "rate", "meme", "laugh",
            "cry", "angry", "love", "sleep", "happy", "magic", "loli", "dog",
            "dog2", "cat", "fox", "hack", "y3prank", "yprank", "tik",
            "igprank", "fbprank", "avatar", "dick", "gayrate", "simp",
            "waifu", "neko", "process", "adarey", "sticker1", "tictactoe",
            "hangman", "rps", "slots", "boom", "zombie", "lie", "slime",
            "scary", "secret", "egg", "friend", "day", "shuffle", "bodytemp",
            "myanimal", "myjob", "wealth", "coffee", "color", "smoke", "lines"
        ]
    },

    "6": {
        title: "🤖 𝐀𝐈 & 𝐌𝐄𝐃𝐈𝐀",
        items: [
            "ai", "athal", "aiimg2", "translate", "img", "meta", "sticker",
            "toimg", "toaudio", "toptt", "anime0", "anime", "manga",
            "waifupic"
        ]
    },

    "7": {
        title: "⚙️ 𝐒𝐘𝐒𝐓𝐄𝐌 & 𝐈𝐍𝐅𝐎",
        items: [
            "alive", "ping", "ping7", "uptime", "repo", "status", "owner",
            "react", "autoreply", "system", "hashan", "hashiya", "antibad",
            "menu2", "menu3", "menu4", "menu5", "othermenu2", "pair",
            "hostname", "platform", "arch", "freem", "totalmem", "cpus",
            "uptimeos", "nodever", "env", "pid", "cwd", "argv", "execpath",
            "tempdir", "homedir", "user", "loadavg", "network", "release",
            "type", "developer", "post", "whois", "srepo", "news", "news2",
            "calc", "report", "pingip", "whoare"
        ]
    },

    "8": {
        title: "📐 𝐔𝐓𝐈𝐋𝐈𝐓𝐘 & 𝐌𝐀𝐓𝐇",
        items: [
            "weather", "quran", "bible", "sqrt", "pow", "sin", "cos", "tan",
            "log", "ln", "abs", "ceil", "floor", "round", "gcd", "lcm",
            "prime", "fib", "avg", "sum", "min", "max", "epoch", "isotime",
            "utc", "timezone", "timezoneconv", "weekday", "month", "year",
            "leap", "daynum", "weeknum", "addday", "subday", "diffday",
            "timestamp", "countdown", "age", "daylight", "millis", "seconds"
        ]
    }
};

function buildCategoryText(key) {
    const cat = categories[key];

    if (!cat) return "❌ *Invalid Number*\n\nPlease reply with a number between *1 - 8*.";

    const lines = cat.items
        .map((c, i) => `┃ ${String(i + 1).padStart(2, "0")} │ .${c}`)
        .join("\n");

    return `
╭━━〔 ${cat.title} 〕━━╮
┃
${lines}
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

        const categoryList = Object.entries(categories)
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
        const menuLogo = await getMenuLogo(conn, from);
        let sentMsg;
        try {
            sentMsg = await conn.sendMessage(
                from,
                {
                    image: { url: menuLogo },
                    caption: menu
                },
                {
                    quoted: mek
                }
            );
        } catch (imgErr) {
            // Fallback to text-only if the image fails to load
            console.log(`MENU LOGO LOAD FAILED (url: ${menuLogo}) =>`, imgErr.message);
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
