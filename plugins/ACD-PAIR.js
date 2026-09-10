const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "pair",
    desc: "Get WhatsApp Pair Code - ZETA MINI",
    category: "system",
    react: "⚡",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        // Validate if number is provided
        if (!q) {
            return reply("🗣️ *ZETA MINI*\n\nPlease provide a valid WhatsApp number.\n\n*Example:* `.pair 94771234567` (with country code, without + sign)");
        }

        // Clean input number by removing spaces, plus signs, or dashes
        const cleanNumber = q.replace(/[^0-9]/g, '');

        // Validate number length (minimum 10 digits)
        if (cleanNumber.length < 10) {
            return reply("❌ *Invalid Number!*\n\nPlease enter a valid phone number with country code.\n*Example:* `.pair 94771234567`");
        }

        await reply("*⚡ ZETA MINI - Generating Code...*");

        // Try multiple API endpoints - UPDATED TO NEW HEROKU APP
        const apiUrls = [
            `https://zeta-mini-01-5c0ab02127ca.herokuapp.com/pair?number=${cleanNumber}`,
            `https://zeta-mini-01-5c0ab02127ca.herokuapp.com/code?number=${cleanNumber}`,
            `https://zeta-mini-01-5c0ab02127ca.herokuapp.com/api/pair?number=${cleanNumber}`
        ];

        let pairingCode = '';
        let apiSuccess = false;

        // Try each API until we get a valid code
        for (const apiUrl of apiUrls) {
            try {
                console.log(`Trying API: ${apiUrl}`);
                const response = await axios.get(apiUrl, { timeout: 20000 });
                const data = response.data;

                console.log(`API Response:`, JSON.stringify(data));

                // Extracting pairing code safely
                if (data) {
                    // Check different response formats
                    if (typeof data === 'string' && data.length >= 4) {
                        pairingCode = data;
                        apiSuccess = true;
                        break;
                    } else if (data.code) {
                        pairingCode = data.code;
                        apiSuccess = true;
                        break;
                    } else if (data.result && data.result.code) {
                        pairingCode = data.result.code;
                        apiSuccess = true;
                        break;
                    } else if (data.pairingCode) {
                        pairingCode = data.pairingCode;
                        apiSuccess = true;
                        break;
                    } else if (data.pair_code) {
                        pairingCode = data.pair_code;
                        apiSuccess = true;
                        break;
                    } else if (data.data && data.data.code) {
                        pairingCode = data.data.code;
                        apiSuccess = true;
                        break;
                    } else if (data.data && typeof data.data === 'string') {
                        pairingCode = data.data;
                        apiSuccess = true;
                        break;
                    }
                }
            } catch (apiError) {
                console.log(`API failed: ${apiUrl}`, apiError.message);
                continue;
            }
        }

        // If no code was returned by any server
        if (!apiSuccess || !pairingCode) {
            return reply("❌ *ZETA MINI*\n\nCould not generate pairing code.\nThe number might be already active or the servers are busy.\n\n*Please try again in a few minutes.*");
        }

        // Clean the code - remove any non-alphanumeric characters except dashes
        pairingCode = pairingCode.toString().trim();
        
        // Remove any extra text or spaces
        pairingCode = pairingCode.replace(/[^a-zA-Z0-9-]/g, '');
        
        // Format code nicely into split blocks (e.g., XXXX-XXXX)
        if (pairingCode.length === 8 && !pairingCode.includes('-')) {
            pairingCode = pairingCode.match(/.{1,4}/g).join('-');
        }

        // Premium Typography Instruction Message
        const pairMessage = `⚡ *ZETA MINI - PAIR CODE* ⚡\n\n` +
                            `🤖 *Bot Name:* ZETA MINI\n` +
                            `📱 *Target Number:* +${cleanNumber}\n` +
                            `🔑 *Pairing Code:* \`${pairingCode.toUpperCase()}\`\n\n` +
                            `📌 *HOW TO CONNECT:*\n` +
                            `1️⃣ Copy the code below\n` +
                            `2️⃣ Open WhatsApp on target phone\n` +
                            `3️⃣ Go to *Linked Devices*\n` +
                            `4️⃣ Tap *Link with Phone Number*\n` +
                            `5️⃣ Paste the code to deploy ZETA MINI!\n\n` +
                            `✨ *Powered by ZETA MINI* ✨`;

        // Main info text එක යවනවා
        await conn.sendMessage(from, { text: pairMessage }, { quoted: mek });

        // EASY COPY FIX: Code එක විතරක් ලේසියෙන් copy කරගන්න වෙනම මැසේජ් එකක්
        await conn.sendMessage(from, { text: `\`\`\`${pairingCode.toUpperCase()}\`\`\`` }, { quoted: mek });

        // React with success badge
        await conn.sendMessage(from, {
            react: { text: "✅", key: mek.key }
        });

    } catch (e) {
        console.error("ZETA MINI Pairing Plugin Error:", e);
        reply("❌ *ZETA MINI*\n\nAPI Connection Error.\nThe pairing servers are currently offline.\n\n*Please try again later.*");
    }
});
