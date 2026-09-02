const mongoose = require('mongoose');
const { cmd } = require('../command');
const config = require('../config');

const SettingsSchema = new mongoose.Schema({
    jid: { type: String, unique: true },
    PREFIX: { type: String, default: config.PREFIX || '.' },
    BOT_NAME: { type: String, default: config.BOT_NAME || 'DCT-MD-MINI-V6' },
    BOT_SHUTDOWN: { type: Boolean, default: false }
});
const UserSettings = mongoose.models.UserSettings || mongoose.model('UserSettings', SettingsSchema);

// ⚠️ SHUTDOWN.js eke thiyena ekama number eka. Wenas karanna one nam
// dekedama file ekatama update karanna.
const AUTHORIZED_NUMBER = "94765901096";

cmd({
    pattern: "start",
    alias: ["boton", "startbot"],
    desc: "Nawathila thibba bot eka aayet on karanawa (authorized number ekata witharak)",
    category: "owner",
    react: "▶️",
    filename: __filename
},
async (conn, mek, m, {
    botNumber2,
    senderNumber,
    reply
}) => {
    try {
        if (senderNumber !== AUTHORIZED_NUMBER) {
            return reply(
                "❌ *Access Denied!*\n\n" +
                "🔒 Mee command eka use karanna authority thiyenne witharak *එක* number ekakata."
            );
        }

        const jid = (botNumber2 || '').split('@')[0].split(':')[0] + '@s.whatsapp.net';

        const existing = await UserSettings.findOne({ jid });
        if (!existing || !existing.BOT_SHUTDOWN) {
            return reply("ℹ️ Bot eka dan issellama on wela thiyenne. Nawathila naha.");
        }

        await UserSettings.findOneAndUpdate(
            { jid },
            { $set: { BOT_SHUTDOWN: false } },
            { upsert: true, new: true }
        );

        if (global.settingsCache) global.settingsCache.del(jid);

        await reply(
            "✅ *Bot Started!*\n\n" +
            "🟢 Bot eka dan siyaluම commands walata / messages walata aayet response denawa."
        );

    } catch (error) {
        console.error('Start Error:', error);
        reply(`❌ Start karanna beri una: ${error.message}`);
    }
});
