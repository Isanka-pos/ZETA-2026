```javascript
/**
 * ZETA BOT - Advanced Anti-Badwords System
 * Complete implementation with Regex Pattern Matching, Admin Immunity, Warn System & Dynamic Database Integration.
 */

// Custom Bad Words List (Sinhala & English)
const BAD_WORDS_LIST = [
    // Sinhala Common Bad Words / Profanity
    "හුත්ත", "හුකන්නා", "පකයා", "කැරියා", "පොන්නයා", "වේසි", "බල්ලා", "බලු", "පොන්න", "හුකන", "පක", "හුත්තෝ",
    "kariyo", "pakaya", "hukanna", "huththa", "hukana", "wesi", "ponnaya", "balla", "hukapang", "kariya",
    
    // English Common Profanity
    "fuck", "fucker", "bitch", "asshole", "bastard", "cunt", "dick", "pussy", "motherfucker", "shit"
];

// Configuration Settings
const CONFIG = {
    maxWarnings: 3,           // Number of warnings before action is taken
    action: "delete_warn_kick", // Options: "delete_only", "delete_warn", "delete_warn_kick"
    enabledByDefault: true    // System state
};

// In-Memory Database Store for Group Anti-Badword Status & User Warnings
const groupSettingsDb = new Map(); // groupId -> { enabled: boolean, action: string, customWords: Array }
const userWarningsDb = new Map();  // groupId_userId -> warningCount (number)

/**
 * Normalizes text to prevent obfuscation (e.g. f.u.c.k or h-u-t-h-t-a)
 */
function normalizeText(text) {
    if (!text) return "";
    return text
        .toLowerCase()
        .replace(/[\s\-_.,*#/\\$&@!%^()+="':;?<>{}~]/g, "") // Remove special characters and spaces
        .replace(/(.)\1+/g, "$1"); // Reduce duplicated letters (e.g. fuuuck -> fuck)
}

/**
 * Checks if message contains any prohibited word
 */
function containsBadWords(text, customList = []) {
    if (!text) return false;
    
    const wordList = [...BAD_WORDS_LIST, ...customList];
    const rawText = text.toLowerCase();
    const cleanText = normalizeText(text);

    for (const word of wordList) {
        const normalizedWord = normalizeText(word);
        
        // Exact match or sub-string match check
        if (rawText.includes(word.toLowerCase()) || cleanText.includes(normalizedWord)) {
            return { detected: true, matchedWord: word };
        }
    }
    
    return { detected: false, matchedWord: null };
}

/**
 * Anti-Badwords Plugin Main Handler
 */
module.exports = {
    name: "anti-badwords",
    description: "Detects bad words, deletes message, warns user, and kicks on max warnings",
    
    /**
     * Executes on every incoming message in a group
     */
    async handleMessage(conn, mek, m) {
        try {
            const { from, isGroup, sender, body, isAdmins, isBotAdmins } = m;

            // Only run inside WhatsApp groups
            if (!isGroup) return;

            // Retrieve or initialize group settings
            if (!groupSettingsDb.has(from)) {
                groupSettingsDb.set(from, { 
                    enabled: CONFIG.enabledByDefault, 
                    action: CONFIG.action, 
                    customWords: [] 
                });
            }

            const groupConfig = groupSettingsDb.get(from);
            if (!groupConfig.enabled) return; // System disabled for this group

            // Admins are immune to badwords filtering
            if (isAdmins) return;

            // Check if message contains forbidden words
            const checkResult = containsBadWords(body, groupConfig.customWords);
            if (!checkResult.detected) return;

            console.log(`[ANTI-BADWORDS] Detected '${checkResult.matchedWord}' from sender: ${sender} in group: ${from}`);

            // 1. Delete the bad word message if Bot has Admin rights
            if (isBotAdmins) {
                await conn.sendMessage(from, { delete: m.key });
            } else {
                await conn.sendMessage(from, { 
                    text: "⚠️ *Warning:* Bad words detected! Please make the Bot an Admin to enable message deletion and warning actions." 
                }, { quoted: mek });
                return;
            }

            // 2. Warning Logic
            const warnKey = `${from}_${sender}`;
            let currentWarnings = (userWarningsDb.get(warnKey) || 0) + 1;
            userWarningsDb.set(warnKey, currentWarnings);

            const remainingWarnings = CONFIG.maxWarnings - currentWarnings;

            if (currentWarnings < CONFIG.maxWarnings) {
                // Send Warning Message
                const warnNotice = `🚫 *[ ANTI-BADWORDS SYSTEM ]* 🚫\n\n` +
                    `@${sender.split("@")[0]} කුණුහරුප / අසැබි වචන භාවිතය තහනම්!\n\n` +
                    `⚠️ *Warning:* ${currentWarnings}/${CONFIG.maxWarnings}\n` +
                    `❗ තව අවස්ථා ${remainingWarnings} යි. ඊට පසු Group එකෙන් ඉවත් කරනු ලැබේ.`;

                await conn.sendMessage(from, { 
                    text: warnNotice, 
                    mentions: [sender] 
                });
            } else {
                // Max Warnings Reached: Kick User
                const kickNotice = `❌ *@${sender.split("@")[0]}* Anti-Badwords නීති කඩකිරීම හේතුවෙන් Warnings ${CONFIG.maxWarnings}/${CONFIG.maxWarnings} පිරී ඇති බැවින් Group එකෙන් ඉවත් කරන ලදී.`;

                await conn.sendMessage(from, { 
                    text: kickNotice, 
                    mentions: [sender] 
                });

                // Reset Warning Count
                userWarningsDb.delete(warnKey);

                // Perform Kick
                if (isBotAdmins) {
                    await conn.groupParticipantsUpdate(from, [sender], "remove");
                }
            }
        } catch (error) {
            console.error("[ANTI-BADWORDS ERROR]:", error);
        }
    },

    /**
     * Command Handler for Group Admins to Control the System
     */
    async handleCommand(conn, mek, m, command, args) {
        const { from, isGroup, isAdmins } = m;

        if (!isGroup) {
            return m.reply("❌ මෙම Command එක භාවිතා කළ හැක්කේ Groups තුල පමණි.");
        }

        if (!isAdmins) {
            return m.reply("❌ මෙම Command එක භාවිතා කිරීමට ඔබට Group Admin බලතල තිබිය යුතුය.");
        }

        if (!groupSettingsDb.has(from)) {
            groupSettingsDb.set(from, { enabled: CONFIG.enabledByDefault, action: CONFIG.action, customWords: [] });
        }

        const groupConfig = groupSettingsDb.get(from);

        if (command === "badwords") {
            const subCommand = args[0]?.toLowerCase();

            if (subCommand === "on") {
                groupConfig.enabled = true;
                groupSettingsDb.set(from, groupConfig);
                return m.reply("✅ Anti-Badwords System එක මෙම Group එක සඳහා සාර්ථකව *ON* කරන ලදී.");
            } 
            else if (subCommand === "off") {
                groupConfig.enabled = false;
                groupSettingsDb.set(from, groupConfig);
                return m.reply("🔴 Anti-Badwords System එක මෙම Group එක සඳහා *OFF* කරන ලදී.");
            } 
            else if (subCommand === "add" && args[1]) {
                const newWord = args.slice(1).join(" ").toLowerCase();
                if (!groupConfig.customWords.includes(newWord)) {
                    groupConfig.customWords.push(newWord);
                    groupSettingsDb.set(from, groupConfig);
                    return m.reply(`✅ *'${newWord}'* වචනය Anti-Badwords ලැයිස්තුවට එකතු කරන ලදී.`);
                } else {
                    return m.reply("⚠️ එම වචනය දැනටමත් ලැයිස්තුවේ ඇත.");
                }
            } 
            else if (subCommand === "reset") {
                // Reset warnings for a user or entire group
                const mentionedUser = m.mentionedJid ? m.mentionedJid[0] : null;
                if (mentionedUser) {
                    userWarningsDb.delete(`${from}_${mentionedUser}`);
                    return m.reply(`✅ *@${mentionedUser.split("@")[0]}* ගේ Warnings ප්‍රමාණය reset කරන ලදී.`, { mentions: [mentionedUser] });
                } else {
                    return m.reply("⚠️ කරුණාකර Warnings Reset කිරීමට අවශ්‍ය සාමාජිකයාව Mention කරන්න. (e.g., `.badwords reset @user`)");
                }
            } 
            else {
                const statusStr = groupConfig.enabled ? "*ON 🟢*" : "*OFF 🔴*";
                const helpMsg = `⚙️ *[ ANTI-BADWORDS SYSTEM SETTINGS ]*\n\n` +
                    `📍 *Status:* ${statusStr}\n` +
                    `📍 *Max Warnings:* ${CONFIG.maxWarnings}\n` +
                    `📍 *Custom Words Count:* ${groupConfig.customWords.length}\n\n` +
                    `📌 *Commands:*\n` +
                    `🔹 \`.badwords on\` - System එක Enable කරන්න\n` +
                    `🔹 \`.badwords off\` - System එක Disable කරන්න\n` +
                    `🔹 \`.badwords add <word>\` - අලුත් වචනයක් එකතු කරන්න\n` +
                    `🔹 \`.badwords reset @user\` - User ගේ warnings reset කරන්න`;
                return m.reply(helpMsg);
            }
        }
    }
};
```
