const { cmd } = require("../command");
const axios = require("axios");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");

// ── LOGO IMAGE ──
const LOGO_URL = "https://i.ibb.co/8gyxrC1r/logo.jpg";

// ── ALL COMMANDS, GROUPED INTO 8 CATEGORIES ──
const categories = {
    "1": {
        title: "📥 𝐃𝐋 & 𝐒𝐄𝐀𝐑𝐂𝐇",
        items: [
            "tiktok", "fb", "song", "video", "ig", "yt", "ysprank", "sublk",
            "twitter", "xnxx", "xndl", "apk", "cinesubz", "cinesubz2", "play",
            "paper", "pdl", "gitclone", "movie", "thenkiri", "cartoon",
            "cinetv", "lyrics", "ytchannel", "ttsearch", "pinterest",
            "sitecode", "getdp", "imgurl", "steal"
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

// ── CONVERT MP3 -> OGG/OPUS SO IT PLAYS AS A REAL WHATSAPP VOICE NOTE ──
// WhatsApp only shows a proper playable voice-note bubble (with waveform)
// when the audio is ogg/opus. Sending raw mp3 with ptt:true is why the
// clip doesn't play right — this downloads it and transcodes it first.
const VOICE_URL = "https://files.catbox.moe/nzua9j.mp3";

async function getMenuVoiceBuffer() {
    const tmpMp3 = path.join(os.tmpdir(), `menu_voice_${Date.now()}.mp3`);
    const tmpOgg = path.join(os.tmpdir(), `menu_voice_${Date.now()}.ogg`);

    try {
        const res = await axios.get(VOICE_URL, { responseType: "arraybuffer" });
        fs.writeFileSync(tmpMp3, res.data);

        await new Promise((resolve, reject) => {
            execFile(
                "ffmpeg",
                ["-y", "-i", tmpMp3, "-c:a", "libopus", "-ar", "48000", "-ac", "1", "-b:a", "64k", "-vbr", "on", "-application", "voip", tmpOgg],
                (err) => (err ? reject(err) : resolve())
            );
        });

        return fs.readFileSync(tmpOgg);
    } finally {
        fs.existsSync(tmpMp3) && fs.unlinkSync(tmpMp3);
        fs.existsSync(tmpOgg) && fs.unlinkSync(tmpOgg);
    }
}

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

        // SEND VOICE CLIP (PTT) RIGHT AFTER THE MENU
        try {
            const voiceBuffer = await getMenuVoiceBuffer();
            await conn.sendMessage(
                from,
                {
                    audio: voiceBuffer,
                    mimetype: "audio/ogg; codecs=opus",
                    ptt: true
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
