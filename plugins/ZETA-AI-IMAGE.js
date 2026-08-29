const { cmd } = require('../command');
const axios = require('axios');

// ── HASHU-APIS AI IMAGE GENERATOR ──
// Meka JSON response ekak denne na — direct image binary ekak (photo eka
// tama) return karanawa. Ehema nisa axios eken 'arraybuffer' widihata
// ganna ona, JSON.parse karanna epa.
//
// ⚠️ API KEY EKA MATHAKA KARAGANNA: Meka rotate/expire wenna puluwan API ekak.
// Wada nathnam wenama, methana apiKey eka ALUTHMA eka ekka replace karanna.
const AIIMAGE_API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const AIIMAGE_API_URL = 'https://hashu-apis-production.up.railway.app/api/aiimage';

// Content-Type header eka trust karanna epa — samahara API walata eka
// hariyata set karanne na. Ehema nisa file eke "magic bytes" walin
// meka photo ekaka kiyala confirm karagannawa.
function detectImageMime(buffer) {
    if (!buffer || buffer.length < 4) return null;
    const hex = buffer.subarray(0, 12).toString('hex');
    if (hex.startsWith('ffd8ff')) return 'image/jpeg';
    if (hex.startsWith('89504e47')) return 'image/png';
    if (hex.startsWith('47494638')) return 'image/gif';
    if (hex.startsWith('52494646') && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
    return null;
}

cmd({
    pattern: 'aigenerate',
    alias: ['', '', ''],
    desc: 'Generate an AI image from a text prompt',
    category: 'ai',
    filename: __filename
},
async (conn, mek, m, { q, reply }) => {
    if (!q || !q.trim()) {
        return reply(
            '🎨 *AI IMAGE GENERATOR*\n\n' +
            '*Usage:*\n`.aigenerate [prompt]`\n\n' +
            '*Example:*\n`.aigenerate a cat sitting on the moon, digital art`'
        );
    }

    const prompt = q.trim();

    try {
        await reply('🎨 *Generating your image, please wait...*');

        const apiUrl = `${AIIMAGE_API_URL}?apiKey=${encodeURIComponent(AIIMAGE_API_KEY)}&text=${encodeURIComponent(prompt)}`;
        console.log('[AIIMAGE] Requesting:', apiUrl);

        // API eka direct photo ekak return karana nisa arraybuffer widihata ganna ona
        const res = await axios.get(apiUrl, {
            responseType: 'arraybuffer',
            timeout: 60000, // AI image generate wenna time ganna puluwan, 60s dunna
            validateStatus: () => true
        });

        const buffer = Buffer.from(res.data);
        const mime = detectImageMime(buffer);

        console.log(`[AIIMAGE] status=${res.status} content-type=${res.headers['content-type']} detected=${mime} bytes=${buffer.length}`);

        if (res.status !== 200 || !mime) {
            // Photo ekak nemei, error message ekak wenna puluwan (JSON/text)
            let errMsg = `HTTP ${res.status}`;
            const asText = buffer.toString('utf8');
            try {
                const parsed = JSON.parse(asText);
                errMsg = parsed.message || parsed.error || JSON.stringify(parsed).slice(0, 300);
            } catch (_) {
                errMsg = asText.slice(0, 300) || errMsg;
            }
            console.log('[AIIMAGE] API did not return an image. Raw response:', errMsg);
            return reply(`❌ *Image generation failed:*\n${errMsg}\n\n_Check console logs for the full raw response._`);
        }

        await conn.sendMessage(m.chat, {
            image: buffer,
            caption: `🎨 *AI Generated Image*\n*Prompt:* ${prompt}`
        }, { quoted: mek });

    } catch (e) {
        console.error('AI Image Error:', e.response?.data || e.message);
        reply(`❌ *Error:* ${e.message}`);
    }
});
