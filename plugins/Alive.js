const { cmd } = require("../command");
const config = require("../config");
const os = require("os");
const fs = require("fs");
const path = require("path");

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
    },
    'nature': {
        name: '🌿 Nature',
        emoji: '🌿',
        colors: { primary: '🟢', secondary: '🌳', accent: '🌸' }
    }
};

// ── USER SETTINGS STORAGE (In-Memory Cache) ──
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

// ── RUNTIME FUNCTION ──
function runtime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    let result = "";
    if (days > 0) result += `${days}d `;
    if (hours > 0) result += `${hours}h `;
    if (minutes > 0) result += `${minutes}m `;
    result += `${secs}s`;
    return result;
}

// ── NORMALIZE JID ──
function normalizeJid(jid) {
    if (!jid) return "";
    return jid.split(':')[0].split('@')[0] + '@s.whatsapp.net';
}

// ── GENERATE RANDOM COLOR ──
function getRandomColor() {
    const colors = ['🔵', '💜', '💚', '🧡', '💛', '❤️', '🩵', '💗'];
    return colors[Math.floor(Math.random() * colors.length)];
}

// ── CREATE LOCAL LOGO (No URL) ──
function createLocalLogo() {
    try {
        const logoDir = path.join(__dirname, '../assets');
        if (!fs.existsSync(logoDir)) {
            fs.mkdirSync(logoDir, { recursive: true });
        }
        
        const logoPath = path.join(logoDir, 'bot-logo.jpg');
        
        // If logo doesn't exist, create a simple one
        if (!fs.existsSync(logoPath)) {
            const { createCanvas } = require('canvas');
            const canvas = createCanvas(500, 500);
            const ctx = canvas.getContext('2d');
            
            // Gradient background
            const gradient = ctx.createLinearGradient(0, 0, 500, 500);
            gradient.addColorStop(0, '#6C3CE1');
            gradient.addColorStop(1, '#E83E8C');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, 500, 500);
            
            // Circle
            ctx.beginPath();
            ctx.arc(250, 250, 150, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.fill();
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 5;
            ctx.stroke();
            
            // Text
            ctx.fillStyle = 'white';
            ctx.font = 'bold 60px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('ZETA', 250, 230);
            
            ctx.font = '30px Arial';
            ctx.fillText('⚡', 250, 300);
            
            // Save
            const buffer = canvas.toBuffer('image/jpeg');
            fs.writeFileSync(logoPath, buffer);
        }
        
        return logoPath;
    } catch (err) {
        console.log("Logo creation error:", err.message);
        return null;
    }
}

// ── ALIVE COMMAND ──
cmd({
    pattern: "alive",
    alias: ["status", "online", "a"],
    desc: "Check bot is alive or not",
    category: "main",
    react: "👋",
    filename: __filename
},
async (conn, mek, m, { 
    from, 
    reply, 
    sender, 
    pushname,
    botName 
}) => {
    try {
        const startTime = Date.now();
        
        // ── GET USER SETTINGS ──
        const userId = sender || from;
        const settings = getUserSettings(userId);
        const theme = settings.theme;
        const themeData = themes[theme] || themes['dark'];
        
        // ── BOT INFO ──
        const displayName = botName || config.BOT_NAME || 'ZETA-MINI-V6';
        const displayPrefix = config.PREFIX || '.';
        const displayMode = 'Public';
        
        // ── SYSTEM INFO ──
        const uptime = runtime(process.uptime());
        const ramUsed = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
        const ramTotal = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
        const cpuCores = os.cpus().length;
        const cpuSpeed = os.cpus()[0]?.speed || 0;
        
        // ── PERFORMANCE METRICS ──
        const ping = Date.now() - startTime;
        
        // ── BUILD STATUS MESSAGE ──
        const status = `
╭─ [ ${themeData.colors.primary} *🤖 SYSTEM STATUS* ] ─⊷
│ ${themeData.colors.secondary} 📟 *BOT* : ${displayName}
│ ${themeData.colors.secondary} 📝 *PREFIX* : ${displayPrefix}
│ ${themeData.colors.secondary} 📳 *MODE* : ${displayMode}
│ ${themeData.colors.secondary} ⚡ *PING* : ${ping}ms
│ ${themeData.colors.secondary} ⌛ *UPTIME* : ${uptime}
│ ${themeData.colors.secondary} 💾 *RAM* : ${ramUsed}MB / ${ramTotal}GB
│ ${themeData.colors.secondary} 🖥️ *CPU* : ${cpuCores}Cores @ ${cpuSpeed}MHz
│ ${themeData.colors.secondary} 👤 *USER* : ${pushname || 'User'}
╰───────────────⊷

${themeData.colors.accent} ✦ Bot is running smoothly!
${themeData.colors.accent} ✦ Theme: ${themeData.emoji} ${themeData.name}

╭─── [ ${themeData.colors.primary} 📌 QUICK ACTIONS ] ─⊷
│ ${themeData.colors.secondary} ❶ .ping - Check latency
│ ${themeData.colors.secondary} ❷ .menu - Open menu
│ ${themeData.colors.secondary} ❸ .theme - Change theme
╰───────────────⊷

> ⚡ 𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗭𝗘𝗧𝗔
> 📌 Reply with "menu" for full menu
`;

        // ── GET LOCAL LOGO (No URL) ──
        const logoPath = createLocalLogo();
        
        // ── SEND ALIVE MESSAGE ──
        if (logoPath && fs.existsSync(logoPath)) {
            await conn.sendMessage(from, {
                image: { url: logoPath }, // Local file path
                caption: status,
                footer: `© ${displayName} 2026`,
                contextInfo: {
                    mentionedJid: [sender || m.sender],
                    forwardingScore: 1000,
                    isForwarded: true
                }
            }, { quoted: mek });
        } else {
            // Fallback: Send without image
            await conn.sendMessage(from, {
                text: status,
                contextInfo: {
                    mentionedJid: [sender || m.sender]
                }
            }, { quoted: mek });
        }

        // ── QUICK REPLY DETECTION ──
        const filter = (message) => {
            if (!message.message) return false;
            if (message.key.remoteJid !== from) return false;
            if (message.key.fromMe) return false;
            
            const text = message.message.conversation || 
                        message.message.extendedTextMessage?.text || "";
            const lower = text.toLowerCase().trim();
            return ["menu", "ping", "theme"].includes(lower);
        };

        const replyMsg = await new Promise((resolve) => {
            const handler = (chatUpdate) => {
                const msg = chatUpdate.messages[0];
                if (filter(msg)) {
                    conn.ev.off('messages.upsert', handler);
                    resolve(msg);
                }
            };
            
            conn.ev.on('messages.upsert', handler);
            
            setTimeout(() => {
                conn.ev.off('messages.upsert', handler);
                resolve(null);
            }, 15000); // 15 second timeout
        });

        if (!replyMsg) return;

        // ── HANDLE QUICK REPLIES ──
        const replyText = replyMsg.message.conversation || 
                         replyMsg.message.extendedTextMessage?.text || "";
        const lowerReply = replyText.toLowerCase().trim();

        if (lowerReply === "ping") {
            const newPing = Date.now() - startTime;
            await reply(`🏓 Pong! ${displayName} is alive\n⚡ Latency: ${newPing}ms\n💚 Status: Online`);
        } 
        else if (lowerReply === "menu") {
            // Trigger menu
            try {
                const menuCmd = require("./menu");
                await menuCmd.handler(conn, replyMsg, m, {
                    from: from,
                    reply: reply,
                    sender: sender,
                    pushname: pushname,
                    botName: displayName
                });
            } catch (err) {
                await reply(`📋 Menu command not found. Type .menu manually.`);
            }
        }
        else if (lowerReply === "theme") {
            const themeList = Object.entries(themes)
                .map(([key, t]) => `${t.emoji} ${key}: ${t.name}`)
                .join("\n");
            await reply(`🎨 Available Themes:\n${themeList}\n\nUsage: .theme dark/neon/retro/nature`);
        }

    } catch (err) {
        console.error("❌ Alive cmd error:", err);
        reply("❌ Error in alive command: " + err.message);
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
        return reply(`🎨 Available Themes:\n${themeList}\n\nUsage: .theme dark/neon/retro/nature`);
    }
    
    const themeName = args[0].toLowerCase();
    if (!themes[themeName]) {
        return reply(`❌ Theme "${themeName}" not found. Available: dark, neon, retro, nature`);
    }
    
    settings.theme = themeName;
    userSettings.set(userId, settings);
    
    reply(`✅ Theme changed to ${themes[themeName].emoji} ${themes[themeName].name}!\nType .alive to see the new look.`);
});

// ── PING COMMAND ──
cmd({
    pattern: "ping",
    react: "🏓",
    desc: "Check bot latency",
    category: "main",
    filename: __filename
},
async (conn, mek, m, {
    from,
    reply,
    sender
}) => {
    const start = Date.now();
    const ping = Date.now() - start;
    
    const userId = sender || from;
    const settings = getUserSettings(userId);
    const theme = settings.theme;
    const themeData = themes[theme] || themes['dark'];
    
    reply(`🏓 ${themeData.colors.primary} PONG!\n\n⚡ Latency: ${ping}ms\n💚 Status: Online\n🔄 Uptime: ${runtime(process.uptime())}`);
});
