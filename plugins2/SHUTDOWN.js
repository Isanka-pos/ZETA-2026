const mongoose = require('mongoose');
const { cmd } = require('../command');
const config = require('../config');

// pair.js eke UserSettings model ekama — schema eka same widihata denne
// mongoose model name eka same nisa, register wela thiyena ekama collection
// eka reuse wenawa (already registered nam, methana thiyena schema eka
// ignore karala, thiyena ekama return karanawa).
const SettingsSchema = new mongoose.Schema({
    jid: { type: String, unique: true },
    PREFIX: { type: String, default: config.PREFIX || '.' },
    BOT_NAME: { type: String, default: config.BOT_NAME || 'DCT-MD-MINI-V6' },
    BOT_SHUTDOWN: { type: Boolean, default: false }
});
const UserSettings = mongoose.models.UserSettings || mongoose.model('UserSettings', SettingsSchema);

// ⚠️ Mee number ekata witharak "shutdown" command eka use karanna puluwan.
// Wenas karanna one nam methana witharak number eka change karanna.
const AUTHORIZED_NUMBER = "94765901096";

cmd({
    pattern: "shutdown",
    alias: ["botoff", "stopbot"],
    desc: "Bot eka nawaththanawa (authorized number ekata witharak) — .start eken aayet on karanna",
    category: "owner",
    react: "🛑",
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

        await UserSettings.findOneAndUpdate(
            { jid },
            { $set: { BOT_SHUTDOWN: true } },
            { upsert: true, new: true }
        );

        // pair.js eke cache eka (30s TTL) instant widihata clear karanawa,
        // wahama bot eka nawathina widihata.
        if (global.settingsCache) global.settingsCache.del(jid);

        await reply(
            "🛑 *Bot Stopped!*\n\n" +
            "⚠️ Bot eka dan kisima command ekakata / message ekakata response denne na.\n" +
            "▶️ Aayet on karanna: *.start* (mee number ekenma witharak)."
        );

    } catch (error) {
        console.error('Shutdown Error:', error);
        reply(`❌ Shutdown karanna beri una: ${error.message}`);
    }
});
