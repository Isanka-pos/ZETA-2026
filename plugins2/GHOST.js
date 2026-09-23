// plugins/ghost.js

const { cmd } = require('../command');

// Global States සකස් කිරීම
if (global.ghostRead === undefined) global.ghostRead = false;
if (global.ghostStatus === undefined) global.ghostStatus = false;

cmd({
    pattern: "ghost",
    desc: "Ghost Blue Ticks & Ghost Status Viewer Control",
    category: "owner",
    react: "👻",
    filename: __filename
},
async (conn, mek, m, { args, reply, isOwner }) => {
    try {
        if (!isOwner) return reply("🚫 *අවසර නැත!* මෙය භාවිත කිරීමට Bot Owner ට පමණක් හැකියාව ඇත.");

        // ============================================
        // 🔒 CORE SYSTEM HOOK (HIJACKING)
        // ============================================
        if (!global.ghostHooksApplied) {
            const originalReadMessages = conn.readMessages;

            // Baileys readMessages function එක override කිරීම
            conn.readMessages = async function(keys) {
                if (!Array.isArray(keys)) keys = [keys];

                const filteredKeys = [];

                for (const key of keys) {
                    const isStatus = key.remoteJid === 'status@broadcast';

                    // 1. Ghost Status Viewer ON නම් Status Seen නොයවයි
                    if (isStatus && global.ghostStatus) {
                        continue;
                    }

                    // 2. Anti-Blue Tick ON නම් සාමාන්‍ය Messages වලට Read Receipts නොයවයි
                    if (!isStatus && global.ghostRead) {
                        continue;
                    }

                    filteredKeys.push(key);
                }

                // කිසිවක් නැත්නම් function එක මෙතැනින් නවතී
                if (filteredKeys.length === 0) return;

                return originalReadMessages.apply(this, [filteredKeys]);
            };

            global.ghostHooksApplied = true;
        }

        // ============================================
        // 🎛️ COMMAND CONTROLLER
        // ============================================
        const option = args[0]?.toLowerCase();

        if (option === "on") {
            global.ghostRead = true;
            global.ghostStatus = true;
            return reply(
                `👻 *𝐙𝐄𝐓𝐀 𝐆𝐇𝐎𝐒𝐓 𝐌𝐎𝐃𝐄 𝐀𝐂𝐓𝐈𝐕𝐀𝐓𝐄𝐃*\n\n` +
                `✅ *Anti-Blue Tick:* මැසේජ් කියෙව්වද අන් අයට නිල් ටික් යන්නේ නැත.\n` +
                `✅ *Ghost Status Viewer:* Statuses බැලුවද Seen වැටෙන්නේ නැත.`
            );
        } else if (option === "off") {
            global.ghostRead = false;
            global.ghostStatus = false;
            return reply(`🔴 *Ghost Mode අක්‍රීය කළා! (දැන් සාමාන්‍ය පරිදි Blue Ticks සහ Status Seen සක්‍රීයයි).*`);
        } else if (option === "read") {
            global.ghostRead = !global.ghostRead;
            return reply(`🔷 *Anti-Blue Tick (Read Receipts):* ${global.ghostRead ? "🟢 ACTIVE" : "🔴 DISABLED"}`);
        } else if (option === "status") {
            global.ghostStatus = !global.ghostStatus;
            return reply(`👁️ *Ghost Status Viewer:* ${global.ghostStatus ? "🟢 ACTIVE" : "🔴 DISABLED"}`);
        } else {
            return reply(
                `👻 *𝐙𝐄𝐓𝐀 𝐆𝐇𝐎𝐒𝐓 & 𝐒𝐓𝐀𝐓𝐔𝐒 𝐂𝐎𝐍𝐓𝐑𝐎𝐋*\n\n` +
                `🔷 *Blue Ticks Hidden:* ${global.ghostRead ? "🟢 ON" : "🔴 OFF"}\n` +
                `👁️ *Ghost Status Viewer:* ${global.ghostStatus ? "🟢 ON" : "🔴 OFF"}\n\n` +
                `📌 *භාවිතය:*\n` +
                `• \`.ghost on\` — Feature දෙකම එකවර සක්‍රීය කරන්න\n` +
                `• \`.ghost off\` — Feature දෙකම එකවර අක්‍රීය කරන්න\n` +
                `• \`.ghost read\` — Blue Ticks පමණක් On/Off කරන්න\n` +
                `• \`.ghost status\` — Status Viewer පමණක් On/Off කරන්න`
            );
        }

    } catch (e) {
        console.error(e);
        return reply(`❌ *Error:* ${e.message}`);
    }
});

