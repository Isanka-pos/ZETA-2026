// setdp.js ලෙස file එක save කරන්න

const { cmd } = require('../command'); 

// දෛනික භාවිතය සටහන් කරගන්නා object එක (මතක තබා ගැනීම සඳහා)
let usageData = {
    date: new Date().toDateString(),
    counts: {} // { 'user_number': count } විදිහට save වෙනවා
};

cmd({
    pattern: "setdp",
    desc: "Bot ගේ Profile Picture එක මාරු කිරීම (දිනකට වාර 5යි).",
    category: "owner",
    react: "🖼️",
    filename: __filename
},
async (conn, mek, m, { from, isOwner, reply, sender }) => {
    try {
        if (!isOwner) return reply("මේ command එක පාවිච්චි කරන්න පුළුවන් Bot ගේ Owner ට පමණයි!");

        // 1. දවස වෙනස් වෙලා නම් (පහුවදාට) අලුත් දවසට Count එක Reset කිරීම
        const today = new Date().toDateString();
        if (usageData.date !== today) {
            usageData.date = today;
            usageData.counts = {}; // කලින් දවසේ දත්ත මකා දැමීම
        }

        // 2. Command එක දෙන කෙනාගේ අංකය හඳුනාගැනීම
        const user = sender || m.sender; 
        
        // 3. User අද දවසේ පාවිච්චි කර ඇති වාර ගණන බැලීම
        const currentCount = usageData.counts[user] || 0;

        // 4. වාර 5 පැනලා නම් Warning Message එක යැවීම
        if (currentCount >= 5) {
            return reply("⚠️ *අනතුරු ඇඟවීමයි!*\n\nඔබ අද දිනට ලබා දී ඇති උපරිම වාර 5 සම්පූර්ණ කර ඇත. කරුණාකර නැවත Profile Picture එක මාරු කිරීම සඳහා හෙට දින දක්වා රැඳී සිටින්න.");
        }

        // 5. User photo එකකට reply කරලා තියෙනවද කියලා බලන්න
        const isQuotedImage = m.quoted && (m.quoted.mtype === 'imageMessage');
        
        if (!isQuotedImage) {
            return reply("කරුණාකර Profile Picture එකට දාන්න ඕනේ Photo එකට reply කරලා *.setdp* කියලා type කරන්න.");
        }

        // 6. Photo එක download කරලා DP එක විදිහට set කිරීම
        const media = await m.quoted.download();
        await conn.updateProfilePicture(conn.user.id, media);

        // 7. සාර්ථක වුණාට පස්සේ පාවිච්චි කරපු වාර ගණන 1කින් වැඩි කිරීම
        usageData.counts[user] = currentCount + 1;
        const remaining = 5 - usageData.counts[user];

        // 8. සාර්ථක වූ බවට සහ ඉතිරි වාර ගණන ගැන message එකක් යැවීම
        return reply(`✅ Bot ගේ Profile Picture එක සාර්ථකව මාරු කළා!\n\n📊 අද දිනට ඔබට ඉතිරිව ඇති වාර ගණන: ${remaining}`);

    } catch (e) {
        console.error("DP එක මාරු කිරීමේදී දෝෂයක්:", e);
        reply("❌ Profile Picture එක මාරු කරන්න බැරි වුණා. කරුණාකර නැවත උත්සාහ කරන්න.");
    }
});

