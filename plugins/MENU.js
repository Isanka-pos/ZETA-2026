const { cmd } = require("../command");
const config = require("../config");

// ── SUPER FAST IN-MEMORY CACHE ──
const userCache = new Map();
const themeCache = new Map();

// ── THEMES (Pre-compiled) ──
const THEMES = {
    dark: { emoji: '🌙', name: 'Dark', p: '🔵', s: '⚪', a: '💜' },
    neon: { emoji: '💜', name: 'Neon', p: '💜', s: '💙', a: '💗' },
    retro: { emoji: '📼', name: 'Retro', p: '🟡', s: '🟠', a: '🔴' },
    nature: { emoji: '🌿', name: 'Nature', p: '🟢', s: '🌳', a: '🌸' }
};

// ── CATEGORIES (Pre-compiled) ──
const CATEGORIES = {
    '1': { title: '⚡ ALL COMMANDS', items: ['getdp','owner','boom','settings','tiktok','fb','song','instagram','alive','short'] },
    '2': { title: '📸 MEDIA', items: ['tiktok','fb','instagram','song','short'] },
    '3': { title: '👤 PROFILE', items: ['getdp','owner','alive'] },
    '4': { title: '⚙️ SETTINGS', items: ['settings','boom','theme','ping'] }
};

// ── PRE-COMPILED CATEGORY TEXT CACHE ──
const categoryTextCache = new Map();

function getCategoryText(key, themeKey) {
    const cacheKey = `${key}_${themeKey}`;
    if (categoryTextCache.has(cacheKey)) {
        return categoryTextCache.get(cacheKey);
    }
    
    const cat = CATEGORIES[key];
    if (!cat) return '❌ Invalid Number!';
    
    const t = THEMES[themeKey] || THEMES.dark;
    const lines = cat.items.map(c => `│ ${t.s} 🔶 .${c}`).join('\n');
    
    const text = `
╭──〔 ${t.p} ${cat.title} ${t.p}〕──⊷
${lines}
╰────────────⊷

> ${t.a} ✦ Powered by ZETA
`;
    
    categoryTextCache.set(cacheKey, text);
    return text;
}

// ── RUNTIME (Optimized) ──
function getRuntime(seconds) {
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    return `${d?d+'d ':''}${h?h+'h ':''}${m?m+'m ':''}${s}s`;
}

// ── GET USER SETTINGS (Super Fast) ──
function getUserSettings(userId) {
    if (!userCache.has(userId)) {
        userCache.set(userId, { theme: 'dark' });
    }
    return userCache.get(userId);
}

// ── PRE-COMPILE MAIN MENU ──
const mainMenuCache = new Map();

function getMainMenu(userId, themeKey, pushname) {
    const cacheKey = `${userId}_${themeKey}`;
    if (mainMenuCache.has(cacheKey)) {
        return mainMenuCache.get(cacheKey);
    }
    
    const t = THEMES[themeKey] || THEMES.dark;
    const uptime = getRuntime(process.uptime());
    const ram = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
    const total = Object.values(CATEGORIES).reduce((a, c) => a + c.items.length, 0);
    
    const categoryList = Object.entries(CATEGORIES)
        .map(([num, cat]) => `│ ${t.s} ${cat.title.split(' ')[0]} ${num} ┃ ${cat.title}`)
        .join('\n');
    
    const menu = `
╭─ [ ${t.p} 📋 MENU ] ─⊷
│ ${t.s} 👤 ${pushname || 'User'}
│ ${t.s} ⏱️ ${uptime}
│ ${t.s} 💾 ${ram}MB
│ ${t.s} 📊 ${total} cmds
│ ${t.s} 🎨 ${t.emoji} ${t.name}
╰─────────────⊷

╭─── [ ${t.p} 📂 CATEGORIES ] ─⊷
${categoryList}
╰───────────────⊷

> 📌 Reply 1-4
> ✦ ZETA BOT
`;
    
    mainMenuCache.set(cacheKey, menu);
    return menu;
}

// ── MAIN MENU COMMAND ──
cmd({
    pattern: "menu",
    alias: ["m", "help"],
    desc: "Fast Menu",
    category: "main",
    react: "🧬",
    filename: __filename
},
async (conn, mek, m, {
    from,
    reply,
    sender,
    pushname
}) => {
    try {
        const userId = sender || from;
        const settings = getUserSettings(userId);
        const theme = settings.theme || 'dark';
        
        // ── GET CACHED MENU ──
        const menuText = getMainMenu(userId, theme, pushname);
        
        // ── SEND FAST ──
        const sentMsg = await conn.sendMessage(from, {
            text: menuText,
            contextInfo: {
                mentionedJid: [sender || m.sender],
                forwardingScore: 999
            }
        }, { quoted: mek });
        
        const msgId = sentMsg.key.id;
        
        // ── FAST LISTENER ──
        const listener = async (update) => {
            try {
                const msg = update.messages[0];
                if (!msg?.message) return;
                
                const ctx = msg.message.extendedTextMessage?.contextInfo;
                if (!ctx || ctx.stanzaId !== msgId) return;
                
                let text = msg.message.conversation || 
                          msg.message.extendedTextMessage?.text || '';
                text = text.trim();
                
                if (['1','2','3','4'].includes(text)) {
                    const catText = getCategoryText(text, theme);
                    await conn.sendMessage(from, {
                        text: catText,
                        contextInfo: { mentionedJid: [msg.key.participant || sender] }
                    }, { quoted: msg });
                }
                
                conn.ev.off('messages.upsert', listener);
            } catch (e) {
                conn.ev.off('messages.upsert', listener);
            }
        };
        
        setTimeout(() => conn.ev.off('messages.upsert', listener), 20000);
        conn.ev.on('messages.upsert', listener);
        
    } catch (e) {
        console.error(e);
        reply('❌ Error');
    }
});

// ── THEME COMMAND ──
cmd({
    pattern: "theme",
    react: "🎨",
    desc: "Change theme",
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
        const list = Object.entries(THEMES)
            .map(([k, t]) => `${t.emoji} ${k}: ${t.name}`)
            .join('\n');
        return reply(`🎨 Themes:\n${list}\n\nUsage: .theme dark/neon/retro/nature`);
    }
    
    const themeName = args[0].toLowerCase();
    if (!THEMES[themeName]) {
        return reply('❌ Invalid theme! Available: dark, neon, retro, nature');
    }
    
    settings.theme = themeName;
    userCache.set(userId, settings);
    
    // Clear cache for this user
    mainMenuCache.delete(`${userId}_${themeName}`);
    
    reply(`✅ Theme: ${THEMES[themeName].emoji} ${THEMES[themeName].name}`);
});

// ── PING COMMAND ──
cmd({
    pattern: "ping",
    react: "🏓",
    desc: "Check latency",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    reply,
    sender
}) => {
    const start = Date.now();
    const userId = sender || from;
    const settings = getUserSettings(userId);
    const t = THEMES[settings.theme] || THEMES.dark;
    
    reply(`🏓 ${t.p} PONG!\n⚡ ${Date.now() - start}ms\n💚 Online`);
});
