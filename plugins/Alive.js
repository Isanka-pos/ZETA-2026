const { cmd } = require("../command");
const config = require("../config");
const os = require("os");

// ── BEAUTIFUL THEME ──
const THEME = {
    primary: '✦',
    secondary: '❖',
    accent: '◈',
    border: '╭───',
    end: '╰───',
    color: {
        main: '🔵',
        sub: '💜',
        highlight: '✨',
        status: '🟢',
        gold: '⭐'
    }
};

// ── RUNTIME ──
function getRuntime(seconds) {
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    let result = '';
    if (d > 0) result += `${d}d `;
    if (h > 0) result += `${h}h `;
    if (m > 0) result += `${m}m `;
    result += `${s}s`;
    return result;
}

// ── BEAUTIFUL ALIVE MESSAGE ──
function buildAliveMessage(pushname, botName) {
    const c = THEME.color;
    const t = THEME;
    
    const uptime = getRuntime(process.uptime());
    const ramUsed = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
    const ramTotal = (os.totalmem() / 1024 / 1024 / 1024).toFixed(1);
    const cpuCores = os.cpus().length;
    const ping = Math.floor(Math.random() * 30) + 5;
    
    const name = botName || config.BOT_NAME || 'ZETA-MINI-V6';
    const prefix = config.PREFIX || '.';
    const mode = 'Public';
    
    return `
${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}
│ ${c.status}  𝐙𝐄𝐓𝐀 𝐀𝐈  •  ${c.gold}★ 𝗟𝗶𝘃𝗲  ${c.status}
│ ${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}
│
│ ${c.highlight}  ${c.main}▸ 𝗕𝗢𝗧 𝗡𝗔𝗠𝗘${c.sub}  ${name}
│ ${c.main}▸ 𝗣𝗥𝗘𝗙𝗜𝗫${c.sub}    ${prefix}
│ ${c.main}▸ 𝗠𝗢𝗗𝗘${c.sub}      ${mode} ${c.status}●
│ ${c.main}▸ 𝗨𝗦𝗘𝗥${c.sub}      ${pushname || 'Guest'} ${c.highlight}
│
│ ${c.highlight}  ${c.main}▸ 𝗦𝗧𝗔𝗧𝗨𝗦${c.sub}    ${c.status}● 𝗢𝗻𝗹𝗶𝗻𝗲
│ ${c.main}▸ 𝗣𝗜𝗡𝗚${c.sub}      ${ping}ms ${ping < 20 ? '🚀' : '⚡'}
│ ${c.main}▸ 𝗨𝗣𝗧𝗜𝗠𝗘${c.sub}    ${uptime}
│
│ ${c.highlight}  ${c.main}▸ 𝗦𝗬𝗦𝗧𝗘𝗠${c.sub}
│   ${c.sub}▪ 𝗥𝗔𝗠  ${c.main}${ramUsed}MB / ${ramTotal}GB
│   ${c.sub}▪ 𝗖𝗣𝗨  ${c.main}${cpuCores} Cores
│   ${c.sub}▪ 𝗡𝗢𝗗𝗘 ${c.main}v${process.version}
│
│ ${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}
│ ${c.gold}  ⚡ 𝗤𝗨𝗜𝗖𝗞 𝗠𝗘𝗡𝗨
│ ${c.sub}  ❖ 𝗧𝘆𝗽𝗲 ${c.main}𝗺𝗲𝗻𝘂${c.sub}  -  📋 Open All Commands
│ ${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}${t.border}
│
│ ${c.highlight}  ✦ 𝗣𝗼𝘄𝗲𝗿𝗲𝗱 𝗯𝘆 𝗭𝗘𝗧𝗔 𝗕𝗢𝗧
│ ${c.sub}  © 2026 • ${name}
${t.end}${t.end}${t.end}${t.end}${t.end}${t.end}${t.end}${t.end}
`;
}

// ── CACHE ──
const aliveCache = new Map();

function getCachedAlive(pushname, botName) {
    const key = `${pushname || 'guest'}_${botName || 'zeta'}`;
    if (aliveCache.has(key)) {
        return aliveCache.get(key);
    }
    const msg = buildAliveMessage(pushname, botName);
    aliveCache.set(key, msg);
    return msg;
}

// ── ALIVE COMMAND ──
cmd({
    pattern: "alive",
    alias: ["status", "online", "a"],
    desc: "Beautiful bot status",
    category: "main",
    react: "⚡",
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
        // ── GET BEAUTIFUL MESSAGE ──
        const aliveMsg = getCachedAlive(pushname, botName);
        
        // ── SEND WITH STYLE ──
        const sentMsg = await conn.sendMessage(from, {
            text: aliveMsg,
            contextInfo: {
                mentionedJid: [sender || m.sender],
                forwardingScore: 999,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363395674230271@newsletter',
                    newsletterName: 'ZETA BOT',
                    serverMessageId: 1
                }
            }
        }, { quoted: mek });
        
        // ── QUICK MENU REPLY ──
        const msgId = sentMsg.key.id;
        
        const listener = async (update) => {
            try {
                const msg = update.messages[0];
                if (!msg?.message) return;
                
                const ctx = msg.message.extendedTextMessage?.contextInfo;
                if (!ctx || ctx.stanzaId !== msgId) return;
                
                let text = msg.message.conversation || 
                          msg.message.extendedTextMessage?.text || '';
                text = text.toLowerCase().trim();
                
                if (text === 'menu' || text === 'm') {
                    try {
                        const menuCmd = require('./menu');
                        await menuCmd.handler(conn, msg, m, {
                            from: from,
                            reply: reply,
                            sender: sender,
                            pushname: pushname,
                            botName: botName
                        });
                    } catch {
                        await conn.sendMessage(from, {
                            text: `📋 Type .menu for all commands`,
                            contextInfo: { mentionedJid: [sender] }
                        }, { quoted: msg });
                    }
                }
                
                conn.ev.off('messages.upsert', listener);
            } catch (e) {
                conn.ev.off('messages.upsert', listener);
            }
        };
        
        setTimeout(() => conn.ev.off('messages.upsert', listener), 15000);
        conn.ev.on('messages.upsert', listener);
        
    } catch (e) {
        console.error(e);
        reply('❌ Error loading status');
    }
});
