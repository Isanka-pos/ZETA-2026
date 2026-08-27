const { cmd } = require("../command");
const config = require("../config");

const menuImage = config.MENU_IMAGE || "https://i.ibb.co/7Q8nP4Q/20240314-173017.jpg";

// ── THEME SYSTEM ──
const themes = {
    'dark': {
        name: '🌙 Dark',
        emoji: '🌙',
        colors: { primary: '🔵', secondary: '⚪', accent: '💜' }
    },
    'neon': {
        name: '💜 Neon',
        emoji: '💜',
        colors: { primary: '💜', secondary: '💙', accent: '💗' }
    },
    'retro': {
        name: '📼 Retro',
        emoji: '📼',
        colors: { primary: '🟡', secondary: '🟠', accent: '🔴' }
    }
};

// ── LANGUAGE SYSTEM ──
const languages = {
    'en': {
        name: 'English',
        menuTitle: '📋 MAIN MENU',
        status: 'SYSTEM STATUS',
        version: 'ᴠᴇʀꜱɪᴏɴ',
        platform: 'ᴘʟᴀᴛꜰᴏʀᴍ',
        owner: 'ᴏᴡɴᴇʀ',
        latency: 'ʟᴀᴛᴇɴᴄʏ',
        user: 'ᴜꜱᴇʀ',
        categories: 'ᴀʟʟ ᴄᴏᴍᴍᴀɴᴅꜱ',
        replyHint: 'ʀᴇᴘʟʏ ᴡɪᴛʜ ɴᴜᴍʙᴇʀ',
        poweredBy: 'ᴘᴏᴡᴇʀᴇᴅ ʙʏ',
        invalid: '❌ Invalid Number! Please reply with a valid number.',
        selectCategory: '📌 Select a category:'
    },
    'si': {
        name: 'සිංහල',
        menuTitle: '📋 ප්‍රධාන මෙනුව',
        status: 'පද්ධති තත්වය',
        version: 'අනුවාදය',
        platform: 'වේදිකාව',
        owner: 'හිමිකරු',
        latency: 'ප්‍රතිචාර කාලය',
        user: 'පරිශීලක',
        categories: 'සියලු විධාන',
        replyHint: 'අංකයෙන් පිළිතුරු දෙන්න',
        poweredBy: 'බලගන්වන ලද්දේ',
        invalid: '❌ වලංගු නොවන අංකයක්! කරුණාකර නිවැරදි අංකයක් ඇතුලත් කරන්න.',
        selectCategory: '📌 කාණ්ඩයක් තෝරන්න:'
    },
    'ta': {
        name: 'தமிழ்',
        menuTitle: '📋 பிரதான பட்டியல்',
        status: 'கணினி நிலை',
        version: 'பதிப்பு',
        platform: 'மேடை',
        owner: 'உரிமையாளர்',
        latency: 'பதில் நேரம்',
        user: 'பயனர்',
        categories: 'அனைத்து கட்டளைகள்',
        replyHint: 'எண்ணுடன் பதிலளிக்கவும்',
        poweredBy: 'இயக்குவது',
        invalid: '❌ தவறான எண்! சரியான எண்ணை உள்ளிடவும்.',
        selectCategory: '📌 வகையைத் தேர்ந்தெடுக்கவும்:'
    }
};

// ── CATEGORIES ──
const categories = {
    "1": {
        title: "⚡ 𝗔𝗟𝗟 𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦",
        emoji: "⚡",
        items: ["getdp", "owner", "boom", "settings", "tiktok", "fb", "song", "instagram", "alive", "short"]
    },
    "2": {
        title: "📸 𝗠𝗘𝗗𝗜𝗔 𝗗𝗢𝗪𝗡𝗟𝗢𝗔𝗗𝗘𝗥",
        emoji: "📸",
        items: ["tiktok", "fb", "instagram", "song", "short"]
    },
    "3": {
        title: "👤 𝗣𝗥𝗢𝗙𝗜𝗟𝗘 𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦",
        emoji: "👤",
        items: ["getdp", "owner", "alive"]
    },
    "4": {
        title: "⚙️ 𝗦𝗘𝗧𝗧𝗜𝗡𝗚𝗦",
        emoji: "⚙️",
        items: ["settings", "boom"]
    }
};

// ── USER SETTINGS STORAGE ──
const userSettings = new Map();

function getUserSettings(userId) {
    if (!userSettings.has(userId)) {
        userSettings.set(userId, {
            theme: 'dark',
            language: 'en'
        });
    }
    return userSettings.get(userId);
}

function buildCategoryText(key, lang, theme) {
    const cat = categories[key];
    if (!cat) return languages[lang].invalid;
    
    const themeData = themes[theme] || themes['dark'];
    const langData = languages[lang] || languages['en'];
    
    const lines = cat.items.map(c => `│ ${themeData.colors.secondary} 🔶 .${c}`).join("\n");
    
    return `
╭──〔 ${themeData.colors.primary} ${cat.title} ${themeData.colors.primary}〕──⊷
${lines}
╰────────────⊷

${langData.selectCategory}
> ${themeData.colors.accent} ✦ ${langData.poweredBy} 𝚣𝚎𝚝𝚊 ᴡᴀ ʙᴏᴛ`;
}

// ── MAIN MENU COMMAND ──
cmd({
    pattern: "menu",
    react: "🧬",
    desc: "Main Menu with Interactive Features",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    pushname,
    reply,
    sender
}) => {

    try {
        const userId = sender || from;
        const settings = getUserSettings(userId);
        const lang = settings.language;
        const theme = settings.theme;
        const langData = languages[lang];
        const themeData = themes[theme];

        const speed = Math.floor(Math.random() * 100);

        // ── CATEGORY LIST ──
        const categoryList = Object.entries(categories)
            .map(([num, cat]) => `│ ${themeData.colors.secondary} ☘︎ ${num} ┃ ${cat.title}`)
            .join("\n");

        // ── THEME & LANGUAGE SELECTOR ──
        const themeOptions = Object.entries(themes)
            .map(([key, t]) => `${t.emoji} ${key}`)
            .join(" │ ");
            
        const langOptions = Object.entries(languages)
            .map(([key, l]) => `${key.toUpperCase()}`)
            .join(" │ ");

        // ── BUILD MAIN MENU ──
        const menu = `
╭─ [ ${themeData.colors.primary} *${langData.status}* ] ─⊷
│ ${themeData.colors.secondary} 📟 *${langData.version}* : 6.0.0
│ ${themeData.colors.secondary} ⚖️ *${langData.platform}* : ᴄʟᴏᴜᴅ
│ ${themeData.colors.secondary} 💗 *${langData.owner}* : 𝚒𝚜𝚊𝚗𝚔𝚊
│ ${themeData.colors.secondary} ⚡ *${langData.latency}* : ${speed}ᴍꜱ
│ ${themeData.colors.secondary} 👤 *${langData.user}* : ${pushname || "User"}
╰────────────⊷

╭─── [ ${themeData.colors.primary} 📂 ${langData.categories} ] ─⊷
${categoryList}
╰───────────────⊷

╭─── [ ${themeData.colors.accent} 🎨 THEMES ] ─⊷
│ ${themeOptions}
╰───────────────⊷

╭─── [ ${themeData.colors.accent} 🌍 LANGUAGES ] ─⊷
│ ${langOptions}
╰───────────────⊷

> 📌 ${langData.replyHint} (1-4)
> 🌙 Type ".theme dark/neon/retro"
> 🌍 Type ".lang en/si/ta"
> ✦ ${langData.poweredBy} 𝚣𝚎𝚝𝚊 ᴡᴀ ʙᴏᴛ
`;

        // ── INTERACTIVE BUTTONS ──
        const buttons = [
            { buttonId: 'menu_1', buttonText: { displayText: '⚡ All Cmds' }, type: 1 },
            { buttonId: 'menu_2', buttonText: { displayText: '📸 Media' }, type: 1 },
            { buttonId: 'menu_3', buttonText: { displayText: '👤 Profile' }, type: 1 },
            { buttonId: 'menu_4', buttonText: { displayText: '⚙️ Settings' }, type: 1 }
        ];

        const buttonMessage = {
            image: { url: menuImage },
            caption: menu,
            buttons: buttons,
            headerType: 4,
            contextInfo: {
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: "120363395674230271@newsletter",
                    newsletterName: "𝐈𝐒𝐀𝐍𝐊𝐀 𝐃𝐄𝐕",
                    serverMessageId: 2,
                },
            },
        };

        // ── SEND MENU ──
        const sentMsg = await conn.sendMessage(from, buttonMessage, { quoted: mek });
        const messageID = sentMsg.key.id;

        // ── LISTENER FOR REPLIES ──
        const listenerKey = `menu_${from}_${Date.now()}`;
        
        const listener = async (update) => {
            try {
                const messages = update.messages;
                if (!messages || messages.length === 0) return;

                const msg = messages[0];
                if (!msg.message) return;

                const contextInfo = msg.message.extendedTextMessage?.contextInfo;
                if (!contextInfo) return;
                
                const replyId = contextInfo.stanzaId;
                if (replyId !== messageID) return;

                let text = "";
                if (msg.message.conversation) {
                    text = msg.message.conversation;
                } else if (msg.message.extendedTextMessage?.text) {
                    text = msg.message.extendedTextMessage.text;
                }
                
                text = text.trim();

                // ── HANDLE BUTTON CLICKS ──
                if (text.startsWith('menu_')) {
                    const num = text.replace('menu_', '');
                    const response = buildCategoryText(num, lang, theme);
                    await conn.sendMessage(from, {
                        image: { url: menuImage },
                        caption: response,
                        contextInfo: {
                            forwardingScore: 999,
                            isForwarded: true,
                            forwardedNewsletterMessageInfo: {
                                newsletterJid: "120363395674230271@newsletter",
                                newsletterName: "ᴢᴇᴛᴀ-ᴍɪɴɪ",
                                serverMessageId: 2,
                            },
                        },
                    }, { quoted: msg });
                }
                // ── HANDLE NUMBER REPLIES ──
                else if (['1', '2', '3', '4'].includes(text)) {
                    const response = buildCategoryText(text, lang, theme);
                    await conn.sendMessage(from, {
                        image: { url: menuImage },
                        caption: response,
                        contextInfo: {
                            forwardingScore: 999,
                            isForwarded: true,
                            forwardedNewsletterMessageInfo: {
                                newsletterJid: "120363395674230271@newsletter",
                                newsletterName: "ᴢᴇᴛᴀ-ᴍɪɴɪ",
                                serverMessageId: 2,
                            },
                        },
                    }, { quoted: msg });
                }

                conn.ev.off("messages.upsert", listener);
                
            } catch (error) {
                console.error("Listener error:", error);
                conn.ev.off("messages.upsert", listener);
            }
        };

        setTimeout(() => {
            conn.ev.off("messages.upsert", listener);
        }, 60000);

        conn.ev.on("messages.upsert", listener);

    } catch (e) {
        console.error("Menu error:", e);
        reply("❌ Error loading menu. Please try again.");
    }
});

// ── THEME CHANGE COMMAND ──
cmd({
    pattern: "theme",
    react: "🎨",
    desc: "Change menu theme",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    sender,
    args,
    reply
}) => {
    const userId = sender || from;
    const settings = getUserSettings(userId);
    
    if (!args[0]) {
        const themeList = Object.entries(themes)
            .map(([key, t]) => `${t.emoji} ${key}: ${t.name}`)
            .join("\n");
        return reply(`🎨 Available Themes:\n${themeList}\n\nUsage: .theme dark/neon/retro`);
    }
    
    const themeName = args[0].toLowerCase();
    if (!themes[themeName]) {
        return reply(`❌ Theme "${themeName}" not found. Available: dark, neon, retro`);
    }
    
    settings.theme = themeName;
    userSettings.set(userId, settings);
    
    reply(`✅ Theme changed to ${themes[themeName].emoji} ${themes[themeName].name}!\nType .menu to see the new look.`);
});

// ── LANGUAGE CHANGE COMMAND ──
cmd({
    pattern: "lang",
    react: "🌍",
    desc: "Change menu language",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    sender,
    args,
    reply
}) => {
    const userId = sender || from;
    const settings = getUserSettings(userId);
    
    if (!args[0]) {
        const langList = Object.entries(languages)
            .map(([key, l]) => `${key.toUpperCase()}: ${l.name}`)
            .join("\n");
        return reply(`🌍 Available Languages:\n${langList}\n\nUsage: .lang en/si/ta`);
    }
    
    const langName = args[0].toLowerCase();
    if (!languages[langName]) {
        return reply(`❌ Language "${langName}" not found. Available: en, si, ta`);
    }
    
    settings.language = langName;
    userSettings.set(userId, settings);
    
    reply(`✅ Language changed to ${languages[langName].name}!\nType .menu to see the new language.`);
});
