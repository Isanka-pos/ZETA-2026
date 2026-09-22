// plugins/setdp.js

const { cmd } = require('../command');
const config = require('../config');

// දෛනික භාවිතය සටහන් කරගන්නා Object එක
let usageData = {
    date: new Date().toDateString(),
    counts: {}
};

cmd({
    pattern: "setdp",
    desc: "Bot ගේ Profile Picture එක මාරු කිරීම (Owner Only)",
    category: "owner",
    react: "🖼️",
    filename: __filename
},
async (conn, mek, m, { from, isOwner, reply, sender }) => {
    try {
        // --- 🔒 STRICT OWNER SECURITY CHECK (BUG FIX) ---
        // 1. Command එක දෙන කෙනාගේ Phone Number එකෙන් ඉලක්කම් පමණක් ලබාගැනීම
        const userJid = sender || m.sender || m.key.participant || from;
        const userNumber = String(userJid).replace(/[^0-9]/g, '');

        // 2. Bot ගේ Phone Number එකෙන් ඉලක්කම් පමණක් ලබාගැනීම
        const botJid = conn.user.id || conn.user.jid || '';
        const botNumber = String(botJid).replace(/[^0-9]/g, '');

        // 3. Config File එකේ ඇති Owner Numbers පිරිසිදු කරගැනීම
        let ownerNumbers = [];
        if (Array.isArray(config.OWNER_NUMBERS)) {
            ownerNumbers = config.OWNER_NUMBERS.map(num => String(num).replace(/[^0-9]/g, ''));
        } else if (config.OWNER_NUMBERS) {
            ownerNumbers = String(config.OWNER_NUMBERS).split(',').map(num => num.replace(/[^0-9]/g, ''));
        } else if (config.OWNER_NUMBER) {
            ownerNumbers = [String(config.OWNER_NUMBER).replace(/[^0-9]/g, '')];
        }

        // 4. පරිශීලකයා ඇත්තටම Owner ද යන්න තහවුරු කිරීම
        const isActualOwner = isOwner === true || 
                              userNumber === botNumber || 
                              ownerNumbers.includes(userNumber);

        // Owner නොවේ නම් මෙතැනින්ම ක්‍රියාවලිය නවත්වයි
        if (!isActualOwner) {
            return reply("🚫 *අවසර නැත!* මෙම Command එක පාවිච්චි කිරීමට හැකියාව ඇත්තේ Bot Owner ට පමණි.");
        }

        // --- 📊 DAILY LIMIT CHECK ---
        const maxLimit = parseInt(config.MAX_DP_CHANGES) || 5;
        const today = new Date().toDateString();

        if (usageData.date !== today) {
            usageData.date = today;
            usageData.counts = {};
        }

        const currentCount = usageData.counts[userNumber] || 0;

        if (currentCount >= maxLimit) {
            return reply(`⚠️ *අනතුරු ඇඟවීමයි!*\n\nඔබ අද දිනට ලබා දී ඇති උපරිම වාර ${maxLimit} සම්පූර්ණ කර ඇත. කරුණාකර හෙට නැවත උත්සාහ කරන්න.`);
        }

        // --- 🖼️ QUOTED IMAGE DETECTION ---
        const isQuoted = m.quoted || m.msg?.contextInfo?.quotedMessage;
        if (!isQuoted) {
            return reply("❌ *කරුණාකර Profile Picture එකට දාන්න ඕන Photo එකට Reply කරලා .setdp කියලා type කරන්න!*");
        }

        const quotedMsg = m.msg?.contextInfo?.quotedMessage || m.quoted.message || m.quoted;
        
        const isImage = (
            m.quoted?.mtype === 'imageMessage' || 
            m.quoted?.type === 'image' ||
            quotedMsg?.imageMessage || 
            quotedMsg?.viewOnceMessage?.message?.imageMessage || 
            quotedMsg?.viewOnceMessageV2?.message?.imageMessage ||
            (m.quoted?.mimetype && m.quoted.mimetype.includes('image'))
        );

        if (!isImage) {
            return reply("❌ *ඔබ Reply කර ඇත්තේ Photo එකකට නොවේ. කරුණාකර Photo එකකට Reply කරන්න!*");
        }

        await reply("⏳ *Profile Picture එක Update වෙමින් පවතී...*");

        // --- 📥 MEDIA DOWNLOAD ---
        let mediaBuffer;
        if (m.quoted && typeof m.quoted.download === 'function') {
            mediaBuffer = await m.quoted.download();
        } else if (conn.downloadMediaMessage) {
            mediaBuffer = await conn.downloadMediaMessage(m.quoted || m.msg);
        }

        if (!mediaBuffer || !Buffer.isBuffer(mediaBuffer)) {
            return reply("❌ *Photo එක download කිරීමට නොහැකි විය. කරුණාකර වෙනත් Photo එකක් උත්සාහ කරන්න.*");
        }

        // --- 🔄 UPDATE PROFILE PICTURE ---
        const cleanJid = botNumber + '@s.whatsapp.net';
        await conn.updateProfilePicture(cleanJid, mediaBuffer);

        // Limit එක වැඩි කිරීම
        usageData.counts[userNumber] = currentCount + 1;
        const remaining = maxLimit - usageData.counts[userNumber];

        return reply(`✅ *Bot ගේ Profile Picture එක සාර්ථකව මාරු කළා!*\n\n📊 *අද දිනට ඉතිරිව ඇති වාර ගණන:* ${remaining}`);

    } catch (e) {
        console.error("[setdp Error]", e);
        return reply(`❌ *Profile Picture එක මාරු කිරීමේදී දෝෂයක් ආවා:* ${e.message || e}`);
    }
});
