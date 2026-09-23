// plugins/ghost.js
const fs = require('fs');
const path = require('path');
const { cmd } = require('../command');

// ============================================
// 🗄️ PREMIUM DATABASE INITIALISATION
// ============================================
const premiumFile = path.join(__dirname, '../premium_users.json');
if (!fs.existsSync(premiumFile)) {
    fs.writeFileSync(premiumFile, JSON.stringify([]));
}

// ============================================
// 🌍 GLOBAL STATES INITIALISATION
// ============================================
if (global.ghostRead === undefined) global.ghostRead = false;
if (global.ghostStatus === undefined) global.ghostStatus = false;
if (global.freezeLastSeen === undefined) global.freezeLastSeen = false;
if (global.ghostCallBlock === undefined) global.ghostCallBlock = false;
if (global.ghostForward === undefined) global.ghostForward = false;
if (global.secretChat === undefined) global.secretChat = false;
if (global.antiScreenshot === undefined) global.antiScreenshot = false;
if (global.viewOnceSaver === undefined) global.viewOnceSaver = false;
if (global.antiDeleteVault === undefined) global.antiDeleteVault = false;

cmd({
    pattern: "ghost",
    desc: "Zeta MD Premium Stealth & Ghost Suite",
    category: "owner",
    react: "👻",
    filename: __filename
},
async (conn, mek, m, { args, reply, isOwner }) => {
    try {
        // ============================================
        // 👑 PREMIUM ACCESS CONTROL SYSTEM
        // ============================================
        let premiumUsers = [];
        try {
            premiumUsers = JSON.parse(fs.readFileSync(premiumFile));
        } catch (e) {
            premiumUsers = [];
        }

        // Bot Owner ට හෝ Premium List එකේ සිටින අයට Access හිමිවේ
        const isPremium = premiumUsers.includes(m.sender) || isOwner;

        const option = args[0]?.toLowerCase();

        // 🔓 .ghost unlock <number> හෝ Reply (Bot Owner ට පමණක් හැක)
        if (option === "unlock") {
            if (!isOwner) {
                return reply(`🚫 *අවසර නැත!*\nමෙම විධානය භාවිත කළ හැක්කේ Bot Owner ට පමණි.`);
            }

            const targetNumber = args[1] 
                ? args[1].replace(/[^0-9]/g, '') + '@s.whatsapp.net' 
                : (m.quoted ? m.quoted.sender : null);

            if (!targetNumber) {
                return reply("⚠️ කරුණාකර Unlock කිරීමට අවශ්‍ය නම්බර් එක දෙන්න.\nඋදා: *.ghost unlock 947XXXXXXXX*\nහෝ මැසේජ් එකකට Reply කරන්න.");
            }

            if (!premiumUsers.includes(targetNumber)) {
                premiumUsers.push(targetNumber);
                fs.writeFileSync(premiumFile, JSON.stringify(premiumUsers));
                return reply(`✅ *Premium Unlocked!*\n@${targetNumber.split('@')[0]} සඳහා සියලුම VIP Ghost Features ලබා දුන්නා. 👑`);
            } else {
                return reply("⚠️ මෙම පරිශීලකයාට දැනටමත් Premium ලබා දී ඇත.");
            }
        }

        // ============================================
        // 🔒 PREMIUM නොවන අයට පෙනෙන CAPTION එක (LOCKED)
        // ============================================
        if (!isPremium) {
            const nonPremiumText = 
                `🔒 *𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐏𝐑𝐄𝐌𝐈𝐔𝐌 𝐅𝐄𝐀𝐓𝐔𝐑𝐄*\n\n` +
                `⛔ *ඔබට මෙම Feature එක භාවිත කිරීමට අවසර නැත!*\n\n` +
                `✨ *Premium අගුළු ඇරීමෙන් පසු ලැබෙන පහසුකම්:* \n` +
                ` ├ 🔷 Hide Blue Ticks\n` +
                ` ├ 👁️ Invisible Status View\n` +
                ` ├ ❄️ Freeze Last Seen\n` +
                ` ├ 🔕 Stealth Call Blocker\n` +
                ` ├ 📤 Anti-Forward Tag\n` +
                ` ├ 💣 Secret Self-Destruct Chat\n` +
                ` ├ 🛡️ Anti-ViewOnce / Anti-Screenshot\n` +
                ` ├ 👁️‍🗨️ Auto ViewOnce Saver\n` +
                ` └ 🗑️ Anti-Delete Message Vault\n\n` +
                `👑 Premium Access ලබා ගැනීමට කරුණාකර Bot Owner සම්බන්ධ කරගන්න.`;

            return await conn.sendMessage(m.chat, {
                text: nonPremiumText,
                footer: "𝐙𝐄𝐓𝐀 𝐌𝐃 — Access Denied 🚫"
            });
        }

        // 🤫 AUTO-DELETE COMMAND TRIGGER (STEALTH CLEANER)
        try {
            await conn.sendMessage(m.chat, { delete: mek.key });
        } catch (e) { }

        // ============================================
        // 🔒 CORE SYSTEM HOOKS & ADVANCED FEATURES
        // ============================================
        if (!global.ultimateGhostHooksApplied) {
            
            // 1. Blue Ticks & Ghost Status
            const originalReadMessages = conn.readMessages;
            conn.readMessages = async function(keys) {
                if (!Array.isArray(keys)) keys = [keys];
                const filteredKeys = keys.filter(key => {
                    const isStatus = key.remoteJid === 'status@broadcast';
                    if (isStatus && global.ghostStatus) return false;
                    if (!isStatus && global.ghostRead) return false;
                    return true;
                });
                if (filteredKeys.length === 0) return;
                return originalReadMessages.apply(this, [filteredKeys]);
            };

            // 2. Message Interceptor (Forward, Secret Chat, Anti-Screen)
            const originalSendMessage = conn.sendMessage;
            conn.sendMessage = async function(jid, content, options = {}) {
                if (global.ghostForward) {
                    if (content?.forwardingScore) { delete content.forwardingScore; delete content.isForwarded; }
                    if (options?.contextInfo) { delete options.contextInfo.forwardingScore; delete options.contextInfo.isForwarded; }
                }
                if (global.secretChat && !jid.includes('status@broadcast')) {
                    const sentMsg = await originalSendMessage.apply(this, [jid, content, options]);
                    if (sentMsg) setTimeout(async () => { try { await conn.sendMessage(jid, { delete: sentMsg.key }); } catch (e) { } }, 30000);
                    return sentMsg;
                }
                if (global.antiScreenshot && (content.image || content.video)) content.viewOnce = true;
                return originalSendMessage.apply(this, [jid, content, options]);
            };

            // 3. 🛡️ Advanced Event Listeners (ViewOnce & Anti-Delete)
            conn.ev.on('messages.upsert', async (chatUpdate) => {
                try {
                    const msg = chatUpdate.messages[0];
                    if (!msg.message) return;

                    // 👁️‍🗨️ Auto View-Once Saver
                    if (global.viewOnceSaver) {
                        const isViewOnce = msg.message.viewOnceMessageV2 || msg.message.viewOnceMessageV2Extension;
                        if (isViewOnce) {
                            await conn.sendMessage(conn.user.id, { forward: msg }, { quoted: msg });
                            await conn.sendMessage(conn.user.id, { text: `👁️‍🗨️ *View Once Saved!* (From: ${msg.key.remoteJid.split('@')[0]})` });
                        }
                    }

                    // 🗑️ Anti-Delete Vault
                    if (global.antiDeleteVault && msg.message.protocolMessage && msg.message.protocolMessage.type === 14) {
                        await conn.sendMessage(conn.user.id, { text: `🗑️ *Anti-Delete Alert!*\n${msg.key.remoteJid.split('@')[0]} විසින් මැසේජ් එකක් "Delete for Everyone" කරන ලදී!` });
                    }
                } catch (err) { console.error(err); }
            });

            global.ultimateGhostHooksApplied = true;
        }

        // ============================================
        // 🎛️ ACCURATE TOGGLE LOGIC
        // ============================================
        const stateKeys = ['ghostRead', 'ghostStatus', 'freezeLastSeen', 'ghostCallBlock', 'ghostForward', 'secretChat', 'antiScreenshot', 'viewOnceSaver', 'antiDeleteVault'];
        
        if (option === "toggle" || option === "all") {
            const newState = !stateKeys.every(key => global[key]);
            stateKeys.forEach(key => global[key] = newState);
        } 
        else if (option === "read") global.ghostRead = !global.ghostRead;
        else if (option === "status") global.ghostStatus = !global.ghostStatus;
        else if (option === "freeze") global.freezeLastSeen = !global.freezeLastSeen;
        else if (option === "call") global.ghostCallBlock = !global.ghostCallBlock;
        else if (option === "forward") global.ghostForward = !global.ghostForward;
        else if (option === "secret") global.secretChat = !global.secretChat;
        else if (option === "antiscreen") global.antiScreenshot = !global.antiScreenshot;
        else if (option === "viewonce") global.viewOnceSaver = !global.viewOnceSaver;
        else if (option === "antidelete") global.antiDeleteVault = !global.antiDeleteVault;

        // ============================================
        // 🔓 UNLOCKED / PREMIUM පරිශීලකයන්ට පෙනෙන CAPTION එක & PANEL එක
        // ============================================
        const currentAllActive = stateKeys.every(key => global[key]);

        const premiumPanelText = 
            `👑 *𝐙𝐄𝐓𝐀 𝐏𝐑𝐄𝐌𝐈𝐔𝐌 𝐒𝐓𝐄𝐀𝐋𝐓𝐇 𝐏𝐀𝐍𝐄𝐋*\n` +
            `🟢 *Status:* Premium Access Active\n\n` +
            `🔷 *Blue Ticks:* ${global.ghostRead ? "🟢 ON" : "🔴 OFF"}\n` +
            `👁️ *Ghost Status:* ${global.ghostStatus ? "🟢 ON" : "🔴 OFF"}\n` +
            `❄️ *Last Seen Freeze:* ${global.freezeLastSeen ? "🟢 ON" : "🔴 OFF"}\n` +
            `🔕 *Call Blocker:* ${global.ghostCallBlock ? "🟢 ON" : "🔴 OFF"}\n` +
            `📤 *Anti-Forward:* ${global.ghostForward ? "🟢 ON" : "🔴 OFF"}\n` +
            `💣 *Secret Chat (30s):* ${global.secretChat ? "🟢 ON" : "🔴 OFF"}\n` +
            `🛡️ *Anti-Screenshot:* ${global.antiScreenshot ? "🟢 ON" : "🔴 OFF"}\n` +
            `👁️‍🗨️ *ViewOnce Saver:* ${global.viewOnceSaver ? "🟢 ON" : "🔴 OFF"}\n` +
            `🗑️ *Anti-Delete Vault:* ${global.antiDeleteVault ? "🟢 ON" : "🔴 OFF"}\n\n` +
            `👇 *පහත බොත්තම් භාවිතයෙන් අදාළ පහසුකම් සක්‍රීය/අක්‍රීය කරන්න:*`;

        const buttons = [
            { buttonId: '.ghost toggle', buttonText: { displayText: currentAllActive ? '🔴 TURN ALL [OFF]' : '👑 TURN ALL [ON]' }, type: 1 },
            { buttonId: '.ghost read', buttonText: { displayText: `🔷 BLUE TICK [${global.ghostRead ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost status', buttonText: { displayText: `👁️ STATUS [${global.ghostStatus ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost freeze', buttonText: { displayText: `❄️ LAST SEEN [${global.freezeLastSeen ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost call', buttonText: { displayText: `🔕 CALL BLOCK [${global.ghostCallBlock ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost forward', buttonText: { displayText: `📤 ANTI-FORWARD [${global.ghostForward ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost secret', buttonText: { displayText: `💣 SECRET CHAT [${global.secretChat ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost antiscreen', buttonText: { displayText: `🛡️ ANTI-SCREEN [${global.antiScreenshot ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost viewonce', buttonText: { displayText: `👁️‍🗨️ VIEWONCE SAVER [${global.viewOnceSaver ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 },
            { buttonId: '.ghost antidelete', buttonText: { displayText: `🗑️ ANTI-DELETE [${global.antiDeleteVault ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 }
        ];

        return await conn.sendMessage(m.chat, {
            text: premiumPanelText,
            footer: "𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐕𝐈𝐏 𝐄𝐝𝐢𝐭𝐢𝐨𝐧",
            buttons: buttons,
            headerType: 1
        });

    } catch (e) {
        console.error(e);
        return reply(`❌ *Error:* ${e.message}`);
    }
});

