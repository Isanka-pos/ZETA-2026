// plugins/ghost.js

const { cmd } = require('../command');

// Global States initialisation
if (global.ghostRead === undefined) global.ghostRead = false;
if (global.ghostStatus === undefined) global.ghostStatus = false;
if (global.freezeLastSeen === undefined) global.freezeLastSeen = false;

cmd({
    pattern: "ghost",
    desc: "Interactive Toggle Ghost Blue Ticks, Status Viewer & Last Seen Freeze with Buttons",
    category: "owner",
    react: "👻",
    filename: __filename
},
async (conn, mek, m, { args, reply, isOwner }) => {
    try {
        if (!isOwner) return reply("🚫 *අවසර නැත!* මෙය භාවිත කිරීමට Bot Owner ට පමණක් හැකියාව ඇත.");

        // ============================================
        // 🔒 CORE SYSTEM HOOKS
        // ============================================
        if (!global.ghostHooksApplied) {
            
            // 1. Read Receipts (Blue Ticks) & Ghost Status Handler
            const originalReadMessages = conn.readMessages;
            conn.readMessages = async function(keys) {
                if (!Array.isArray(keys)) keys = [keys];
                const filteredKeys = [];

                for (const key of keys) {
                    const isStatus = key.remoteJid === 'status@broadcast';
                    if (isStatus && global.ghostStatus) continue;
                    if (!isStatus && global.ghostRead) continue;
                    filteredKeys.push(key);
                }

                if (filteredKeys.length === 0) return;
                return originalReadMessages.apply(this, [filteredKeys]);
            };

            // 2. Last Seen Freeze & Presence Handler
            const originalSendPresence = conn.sendPresenceUpdate;
            conn.sendPresenceUpdate = async function(presence, to) {
                if (global.freezeLastSeen || global.ghostRead) {
                    if (['available', 'composing', 'recording'].includes(presence)) {
                        return originalSendPresence.apply(this, ['unavailable', to]);
                    }
                }
                return originalSendPresence.apply(this, [presence, to]);
            };

            global.ghostHooksApplied = true;
        }

        // ============================================
        // 🎛️ COMMAND TOGGLE LOGIC
        // ============================================
        const option = args[0]?.toLowerCase();

        // Master Toggle (සියල්ල එකවර ON / OFF කිරීම)
        if (option === "toggle" || option === "all") {
            const isAllActive = global.ghostRead && global.ghostStatus && global.freezeLastSeen;

            if (isAllActive) {
                global.ghostRead = false;
                global.ghostStatus = false;
                global.freezeLastSeen = false;
                await conn.sendPresenceUpdate('available');
                return reply(`🔴 *සියලුම Ghost Features අක්‍රීය කළා (OFF)!*`);
            } else {
                global.ghostRead = true;
                global.ghostStatus = true;
                global.freezeLastSeen = true;
                await conn.sendPresenceUpdate('unavailable');
                return reply(
                    `👻 *සියලුම Ghost Features සක්‍රීය කළා (ON)!*\n\n` +
                    `✅ Anti-Blue Tick\n✅ Ghost Status Viewer\n❄️ Last Seen Frozen`
                );
            }
        } 
        // Read Receipts (Blue Ticks) Toggle
        else if (option === "read") {
            global.ghostRead = !global.ghostRead;
            return reply(`🔷 *Anti-Blue Tick:* ${global.ghostRead ? "🟢 ACTIVE (ON)" : "🔴 DISABLED (OFF)"}`);
        } 
        // Ghost Status Viewer Toggle
        else if (option === "status") {
            global.ghostStatus = !global.ghostStatus;
            return reply(`👁️ *Ghost Status Viewer:* ${global.ghostStatus ? "🟢 ACTIVE (ON)" : "🔴 DISABLED (OFF)"}`);
        } 
        // Last Seen Freeze Toggle
        else if (option === "freeze") {
            global.freezeLastSeen = !global.freezeLastSeen;
            if (global.freezeLastSeen) await conn.sendPresenceUpdate('unavailable');
            else await conn.sendPresenceUpdate('available');
            return reply(`❄️ *Last Seen Freeze:* ${global.freezeLastSeen ? "🟢 FROZEN (ON)" : "🔴 UN-FROZEN (OFF)"}`);
        } 
        // ============================================
        // 🔘 ALL COMMAND BUTTONS MENU
        // ============================================
        else {
            const isAllActive = global.ghostRead && global.ghostStatus && global.freezeLastSeen;

            const statusMessage = 
                `👻 *𝐙𝐄𝐓𝐀 𝐆𝐇𝐎𝐒𝐓 𝐂𝐎𝐍𝐓𝐑𝐎𝐋 𝐏𝐀𝐍𝐄𝐋* 👻\n\n` +
                `🔷 *Blue Ticks Hidden:* ${global.ghostRead ? "🟢 ON" : "🔴 OFF"}\n` +
                `👁️ *Ghost Status Viewer:* ${global.ghostStatus ? "🟢 ON" : "🔴 OFF"}\n` +
                `❄️ *Last Seen Frozen:* ${global.freezeLastSeen ? "🟢 ON" : "🔴 OFF"}\n\n` +
                `👇 *ඔබට අවශ්‍ය Feature එක Toggle කිරීමට Button එක Click කරන්න:*`;

            // Buttons 4ම මෙහි අඩංගු කර ඇත
            const buttons = [
                { 
                    buttonId: '.ghost toggle', 
                    buttonText: { displayText: isAllActive ? '🔴 ALL GHOST OFF' : '👻 ALL GHOST ON' }, 
                    type: 1 
                },
                { 
                    buttonId: '.ghost read', 
                    buttonText: { displayText: global.ghostRead ? '🔷 BLUE TICK [OFF]' : '🔷 BLUE TICK [ON]' }, 
                    type: 1 
                },
                { 
                    buttonId: '.ghost status', 
                    buttonText: { displayText: global.ghostStatus ? '👁️ STATUS [OFF]' : '👁️ STATUS [ON]' }, 
                    type: 1 
                },
                { 
                    buttonId: '.ghost freeze', 
                    buttonText: { displayText: global.freezeLastSeen ? '❄️ LAST SEEN [OFF]' : '❄️ LAST SEEN [ON]' }, 
                    type: 1 
                }
            ];

            const buttonMessage = {
                text: statusMessage,
                footer: "𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐒𝐭𝐞𝐚𝐥𝐭𝐡 𝐒𝐲𝐬𝐭𝐞𝐦",
                buttons: buttons,
                headerType: 1
            };

            return await conn.sendMessage(m.chat, buttonMessage, { quoted: mek });
        }

    } catch (e) {
        console.error(e);
        return reply(`❌ *Error:* ${e.message}`);
    }
});
