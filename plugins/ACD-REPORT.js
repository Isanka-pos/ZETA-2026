const { cmd } = require("../command");
const config = require("../config");

const reportedMessages = new Set();

function cleanJid(jid = "") {
    return String(jid).split(":")[0];
}

function extractDigits(jidOrNum = "") {
    return String(jidOrNum).split("@")[0].split(":")[0].replace(/\D/g, "");
}

function isBotOwner(conn, sender, senderNumber, m) {
    const ownerCandidates = [
        conn?.user?.id,
        conn?.user?.lid,
        config?.OWNER_NUMBER,
        config?.BOT_NUMBER
    ]
        .map(extractDigits)
        .filter(Boolean);

    const senderCandidates = [
        senderNumber,
        sender,
        m?.sender,
        m?.key?.participant,
        m?.key?.remoteJid
    ]
        .map(extractDigits)
        .filter(Boolean);

    if (!ownerCandidates.length || !senderCandidates.length) return false;
    return senderCandidates.some(s => ownerCandidates.includes(s));
}

cmd({
    pattern: "report",
    alias: ["ask", "bug", "request"],
    desc: "Report a bug or request a feature",
    category: "utility",
    filename: __filename
}, async (conn, mek, m, {
    from, body, command, args, sender, senderNumber, reply
}) => {
    try {
        if (!isBotOwner(conn, sender, senderNumber, m)) {
            return reply("Only the bot owner can use this command.");
        }

        const text = (args && args.length ? args.join(" ") : "").trim();
        if (!text) {
            return reply("Example: .report Play command is not working");
        }

        const messageId = m?.key?.id;
        if (messageId && reportedMessages.has(messageId)) {
            return reply("This report has already been forwarded to the owner. Please wait for a response.");
        }
        if (messageId) {
            reportedMessages.add(messageId);
        }

        const rawSender = m?.sender || sender || m?.key?.participant || m?.key?.remoteJid || "";
        const userJid = cleanJid(rawSender);
        const userNum = extractDigits(userJid) || "unknown";
        const devNumber = extractDigits(config?.DEV_NUMBER || config?.OWNER_NUMBER || "94765480861");
        const pushName = m?.pushName || mek?.pushName || "User";

        const reportText =
            `*| REQUEST/BUG |*\n\n` +
            `*Command*: .${command || "report"}\n` +
            `*User*: @${userNum}\n` +
            `*Request/Bug*: ${text}`;

        const confirmationText = `Hi ${pushName}, your request has been forwarded to the owner. Please wait...`;

        await conn.sendMessage(
            `${devNumber}@s.whatsapp.net`,
            {
                text: reportText,
                mentions: userJid ? [userJid] : []
            },
            { quoted: mek || m }
        );

        return reply(confirmationText);
    } catch (error) {
        console.error("Report command error:", error);
        return reply("An error occurred while processing your report.");
    }
});
