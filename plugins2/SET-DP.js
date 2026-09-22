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
    desc: "Bot ගේ Profile Picture එක මාරු කිරීම.",
    category: "owner",
    react: "🖼️",
    filename: __filename
},
async (conn, mek, m, { from, isOwner, reply, sender }) => {
    try {
        // --- 1. DOUBLE OWNER VERIFICATION ---
        // සමහර Bot bases වල 'isOwner' හරියට වැඩ නැති වුණොත් මේකෙන් අල්ලගන්නවා
        const botNumber = conn.user.id.split(':')[0] + '@s.whatsapp.net';
        const userNumber = sender || m.sender;
        const isActualOwner = isOwner || config.OWNER_NUMBERS?.includes(userNumber.split('@')[0]) || userNumber === botNumber;

        if (!isActualOwner) {
            return reply("❌ *මේ command එක පාවිච්චි කරන්න පුළුවන් Bot ගේ Owner ට පමණයි!*");
        }

        // --- 2. DAILY LIMIT LOGIC ---
        const maxLimit = parseInt(config.MAX_DP_CHANGES) || 5;
        const today = new Date().toDateString();

        if (usageData.date !== today) {
            usageData.date = today;
            usageData.counts = {};
        }

        const currentCount = usageData.counts[userNumber] || 0;

        if (currentCount >= maxLimit) {
            return reply(`⚠️ *අනතුරු ඇඟවීමයි!*\n\nඔබ අද දිනට ලබා දී ඇති උපරිම වාර ${maxLimit} සම්පූර්ණ කර ඇත. කරුණාකර නැවත හෙට උත්සාහ කරන්න.`);
        }

        // --- 3. BULLETPROOF QUOTED IMAGE DETECTION ---
        // පින්තූරයක්ද කියලා Base එක අනුව වෙනස් වෙන හැම විදිහකින්ම බලනවා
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
            return reply("❌ *ඔබ Reply කර ඇත්තේ පින්තූරයකට (Photo) නොවේ. කරුණාකර අනිවාර්යයෙන්ම Photo එකකට Reply කරන්න!*");
        }

        await reply("⏳ *Profile Picture එක Update වෙමින් පවතී. කරුණාකර රැඳී සිටින්න...*");

        // --- 4. SAFE MEDIA DOWNLOAD ---
        // එක ක්‍රමයක් fail වුණොත් අනිත් ක්‍රමයෙන් අනිවාර්යයෙන්ම download වෙනවා
        let mediaBuffer;
        if (m.quoted && typeof m.quoted.download === 'function') {
            mediaBuffer = await m.quoted.download();
        } else if (conn.downloadMediaMessage) {
            mediaBuffer = await conn.downloadMediaMessage(m.quoted || m.msg);
        } else if (conn.downloadAndSaveMediaMessage) {
            mediaBuffer = await conn.downloadAndSaveMediaMessage(m.quoted || m);
        }

        // Buffer එක හිස්දැයි පරීක්ෂා කිරීම
        if (!mediaBuffer || !Buffer.isBuffer(mediaBuffer)) {
            return reply("❌ *Photo එක download කිරීමට නොහැකි විය. කරුණාකර වෙනත් Photo එකක් උත්සාහ කරන්න.*");
        }

        // --- 5. CLEAN BOT JID & UPDATE DP ---
        // Bot ගේ JID එකේ තියෙන Extra කෑලි (:1, :2) අයින් කරලා පිරිසිදුව Update කිරීම
        const cleanJid = conn.user.id.split(':')[0] + '@s.whatsapp.net';

        // DP එක මාරු කිරීම
        await conn.updateProfilePicture(cleanJid, mediaBuffer);

        // --- 6. SUCCESS MSG & INCREMENT LIMIT ---
        usageData.counts[userNumber] = currentCount + 1;
        const remaining = maxLimit - usageData.counts[userNumber];

        return reply(`✅ *Bot ගේ Profile Picture එක සාර්ථකව මාරු කළා!*\n\n📊 *අද දිනට ඉතිරිව ඇති වාර ගණන:* ${remaining}`);

    } catch (e) {
        console.error("[setdp] Error Detail:", e);
        // Error එකක් ආවොත් ඒකෙ නම පැහැදිලිව දෙනවා (Fix කරන්න ලේසි වෙන්න)
        return reply(`❌ *Profile Picture එක මාරු කිරීමේදී දෝෂයක් ආවා!*\n\n> 🛠️ හේතුව: ${e.message || "Unknown Error"}`);
    }
});
