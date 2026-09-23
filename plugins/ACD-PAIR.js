const { cmd } = require('../command');
const axios = require('axios');

// ── Pairing server (change this one line if your server URL changes) ──
const BASE_URL = 'https://zeta-mini01-7099b0c207d9.herokuapp.com';
const ENDPOINTS = ['/pair', '/code', '/api/pair'];

// WhatsApp pairing codes are always 8 letters/numbers
const isValidCode = (v) => {
    if (typeof v !== 'string' && typeof v !== 'number') return false;
    const c = String(v).replace(/[^a-zA-Z0-9]/g, '');
    return /^[A-Z0-9]{8}$/i.test(c);
};

// Find the pairing code inside any response shape
const extractCode = (data) => {
    if (!data) return null;

    if (typeof data === 'string') {
        return isValidCode(data.trim()) ? data.trim() : null;
    }

    const candidates = [
        data.code,
        data.pairingCode,
        data.pair_code,
        data.pairCode,
        data.result,
        data.result && data.result.code,
        data.result && data.result.pairingCode,
        data.data,
        data.data && data.data.code,
        data.data && data.data.pairingCode
    ];

    for (const c of candidates) {
        if (isValidCode(c)) return String(c).trim();
    }
    return null;
};

// Read the server's own error text (so we can show the REAL reason)
const extractError = (data) => {
    if (!data) return '';
    if (typeof data === 'string') {
        // ignore HTML error pages
        return /<html|<!doctype/i.test(data) ? '' : data.trim().slice(0, 150);
    }
    const msg = data.error || data.message || data.msg || data.status_message ||
                (data.result && data.result.message) || '';
    return typeof msg === 'string' ? msg.slice(0, 150) : '';
};

cmd({
    pattern: "pair",
    desc: "Get WhatsApp Pair Code - ZETA MINI",
    category: "",
    react: "⚡",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return reply("🗣️ *ZETA MINI*\n\nPlease provide a valid WhatsApp number.\n\n*Example:* `.pair 94771234567` (with country code, without + sign)");
        }

        // Clean number
        let cleanNumber = q.replace(/[^0-9]/g, '');

        // Sri Lanka local format (0771234567) -> 94771234567
        if (cleanNumber.length === 10 && cleanNumber.startsWith('0')) {
            cleanNumber = '94' + cleanNumber.slice(1);
        }

        if (cleanNumber.length < 10 || cleanNumber.length > 15) {
            return reply("❌ *Invalid Number!*\n\nPlease enter a valid phone number with country code.\n*Example:* `.pair 94771234567`");
        }

        await reply("*⚡ ZETA MINI - Generating Code...*");

        let pairingCode = '';
        let serverError = '';

        for (const path of ENDPOINTS) {
            const apiUrl = `${BASE_URL}${path}`;
            try {
                console.log(`[PAIR] Trying: ${apiUrl}?number=${cleanNumber}`);

                const response = await axios.get(apiUrl, {
                    params: { number: cleanNumber },
                    timeout: 30000,
                    headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json, text/plain, */*' },
                    // read 4xx/5xx bodies too, so we can see the real error
                    validateStatus: () => true
                });

                const data = response.data;
                console.log(`[PAIR] ${path} -> HTTP ${response.status}:`,
                    typeof data === 'string' ? data.slice(0, 200) : JSON.stringify(data));

                const code = extractCode(data);
                if (code) {
                    pairingCode = code;
                    break;
                }

                const err = extractError(data);
                if (err) serverError = err;

            } catch (apiError) {
                console.log(`[PAIR] ${path} failed:`, apiError.message);
                if (!serverError) serverError = apiError.message;
            }
        }

        if (!pairingCode) {
            let msg = "❌ *ZETA MINI*\n\nCould not generate pairing code.\n";
            if (serverError) msg += `\n📡 *Server says:* ${serverError}\n`;
            msg += "\n*Please try again in a few minutes.*";
            return reply(msg);
        }

        // Format: XXXX-XXXX
        pairingCode = pairingCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        pairingCode = pairingCode.match(/.{1,4}/g).join('-');

        const pairMessage = `⚡ *ZETA MINI - PAIR CODE* ⚡\n\n` +
                            `🤖 *Bot Name:* ZETA MINI\n` +
                            `📱 *Target Number:* +${cleanNumber}\n` +
                            `🔑 *Pairing Code:* \`${pairingCode}\`\n\n` +
                            `📌 *HOW TO CONNECT:*\n` +
                            `1️⃣ Copy the code below\n` +
                            `2️⃣ Open WhatsApp on target phone\n` +
                            `3️⃣ Go to *Linked Devices*\n` +
                            `4️⃣ Tap *Link with Phone Number*\n` +
                            `5️⃣ Paste the code to deploy ZETA MINI!\n\n` +
                            `✨ *Powered by ZETA MINI* ✨`;

        await conn.sendMessage(from, { text: pairMessage }, { quoted: mek });

        // Code only, easy to copy
        await conn.sendMessage(from, { text: `\`\`\`${pairingCode}\`\`\`` }, { quoted: mek });

        await conn.sendMessage(from, { react: { text: "✅", key: mek.key } });

    } catch (e) {
        console.error("ZETA MINI Pairing Plugin Error:", e);
        reply("❌ *ZETA MINI*\n\nAPI Connection Error.\nThe pairing servers are currently offline.\n\n*Please try again later.*");
    }
});

