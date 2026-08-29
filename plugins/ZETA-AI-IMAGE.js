const { cmd } = require('../command');
const axios = require('axios');

// ── HASHU-APIS AI IMAGE GENERATOR ──
// Meka JSON response ekak denne na — direct image binary ekak (photo eka
// tama) return karanawa. Ehema nisa axios eken 'arraybuffer' widihata
// ganna ona, JSON.parse karanna epa.
const AIIMAGE_API_KEY = 'hashu_33b70902c0489263d4eb64fe4e49dad5';
const AIIMAGE_API_URL = 'https://hashu-apis-production.up.railway.app/api/aiimage';

cmd({
    pattern: '.aigenarate',
    alias: ['', '', ''],
    desc: 'Generate an AI image from a text prompt',
    category: 'ai',
    filename: __filename
},
async (conn, mek, m, { q, reply }) => {
    if (!q || !q.trim()) {
        return reply(
            '🎨 *AI IMAGE GENERATOR*\n\n' +
            '*Usage:*\n`.aigenarate [prompt]`\n\n' +
            '*Example:*\n`.aigenarate a cat sitting on the moon, digital art`'
        );
    }

    const prompt = q.trim();

    try {
        await reply('🎨 *Generating your image, please wait...*');

        const apiUrl = `${AIIMAGE_API_URL}?apiKey=${encodeURIComponent(AIIMAGE_API_KEY)}&text=${encodeURIComponent(prompt)}`;

        // API eka direct photo ekak return karana nisa arraybuffer widihata ganna ona
        const res = await axios.get(apiUrl, {
            responseType: 'arraybuffer',
            timeout: 60000, // AI image generate wenna time ganna puluwan, 60s dunna
            validateStatus: () => true
        });

        const contentType = res.headers['content-type'] || '';

        // Ekethuma error ekak awoth eka JSON widihata thiyenna puluwan (image widihata na)
        if (res.status !== 200 || !contentType.startsWith('image/')) {
            let errMsg = `HTTP ${res.status}`;
            try {
                const asText = Buffer.from(res.data).toString('utf8');
                const parsed = JSON.parse(asText);
                errMsg = parsed.message || parsed.error || asText.slice(0, 200);
            } catch (_) {
                // JSON widihata parse karanna bari unoth, raw text ekakma penvanawa
                try { errMsg = Buffer.from(res.data).toString('utf8').slice(0, 200); } catch (_) {}
            }
            console.log('[AIIMAGE] API error:', errMsg);
            return reply(`❌ *Image generation failed:*\n${errMsg}`);
        }

        const imageBuffer = Buffer.from(res.data);

        await conn.sendMessage(m.chat, {
            image: imageBuffer,
            caption: `🎨 *AI Generated Image*\n*Prompt:* ${prompt}`
        }, { quoted: mek });

    } catch (e) {
        console.error('AI Image Error:', e.response?.data || e.message);
        reply(`❌ *Error:* ${e.message}`);
    }
});
