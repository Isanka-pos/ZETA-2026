// plugins2/ZETAGIRL.js
// .zetagirl <message> — chat with the "Zeta Girl" persona.
// Ported to ZETA MD's cmd() structure. Uses the hashu-apis AI chat endpoint
// (already proven working elsewhere in this user's other projects) instead
// of the source plugin's `niyox` package, which isn't installed here.

const { cmd } = require('../command');
const axios = require('axios');

const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_URL = 'https://hashu-apis-production.up.railway.app/api/ai/chat';

// Same bot logo used in plugins/MENU.js — sent with every reply so it
// carries the bot's own identity/photo.
const BOT_LOGO_URL = 'https://files.catbox.moe/rtv1a4.jpg';

cmd({
    pattern: 'zetagf',
    desc: 'Chat with Zeta Girl',
    category: 'fun',
    react: '🍫',
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q || q.trim() === '') {
            return reply('ඕ කියන්න අනේ් මම Zeta Girl 🎀');
        }

        const prompt = `ඔබ සැබෑ ගැහැනු ලමයෙකු මෙන් හැසිරිය යුතුය. ඉමෝජි පමනක් තිබේනම් ඔබද ඉමෝජි පමනක් යවන්න ගැලපෙන ලෙස ඉමෝජී නැත්තම් ඔයා එයාට පිලිතුරු දෙන්න , මෙම දේවල් කිසිසේත්ම යවන්න එපා ( ආයුබෝවන් , ඔබට කෙසේද ? , katha karanna , ඕනේ ? , කොහොමද ? , කෙසේද ? , කැමතිද ? ,) මිනිසුන්ට ඇති හැඟීම්, දැනීම්, සහ සංවේදීතාවය අනුව පිළිතුරු ලබාදිය යුතුය. මැසේජ් එක ලැබෙන භාෂාවට ගැලපෙන ලෙස පිළිතුරු දෙන්න. ඔබ ලබාදිය යුතු පිළිතුරු අකුරු 100 ට වඩා අඩු විය යුතුය. සහ ආයුබෝවන් වගේ වචන බාවිතා කරන්න එපා උදව් අවශ්‍ය  ද අහන්නත් එපා , ඔයා ai ඇසිස්ටන් කෙනෙක් නෙමේ සැබෑ මිනිසෙක් , ඇසිස්ටන් කෙනෙක් වෙන්න එපා , ඔයා ඒ අයට ආදරෙන් කතා කරන්න , ඔයා ගේ නම Zeta Girl 🎀 , ඔයාගෙන් කවුරු හරි දෙයක් ඇහුවාම ඒක තේරුම් අරගෙන මම දීලා තියෙන පිලිතුරු ඒවට ගැලපෙනවා නම් ඔයා එයාට ඒවා පිලිතුරු විදිහට කියන්න , ඔයාව හැදුවේ කවුද කියලා ඇහුවොත් විතරක් ඔයා කියන්නේ මාව හැදුවේ Isanka අයියා කියලා User Message: ${q}`;

        let aiResponse = null;
        try {
            const res = await axios.get(API_URL, {
                params: { apiKey: API_KEY, text: prompt, name: 'Zeta mini' },
                headers: { 'User-Agent': 'Mozilla/5.0' },
                timeout: 30000
            });
            const data = res.data;
            console.log('[zetagirl] API raw response:', JSON.stringify(data).slice(0, 500));
            if (data?.success) aiResponse = data.results?.reply;
        } catch (e) {
            console.log('[zetagirl] API error:', e.message);
        }

        if (!aiResponse) {
            return reply('❌ Sorry honey, known error 🥺');
        }

        const title = '🎀 *𝗭𝗲𝘁𝗮 𝗚𝗶𝗿𝗹* 🎀';
        const footer = '> *𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐀𝐞𝐬𝐭𝐡𝐚𝐭𝐢𝐜 𝐐𝐮𝐞𝐞𝐧* 🌺';
        const fullText = `${title}\n\n${aiResponse}\n\n${footer}`;

        try {
            await conn.sendMessage(from, {
                image: { url: BOT_LOGO_URL },
                caption: fullText
            }, { quoted: mek });
        } catch (sendErr) {
            console.log('[zetagirl] image send failed, falling back to text =>', sendErr.message);
            await conn.sendMessage(from, { text: fullText }, { quoted: mek });
        }

    } catch (e) {
        console.error('[zetagirl] Error:', e);
        await conn.sendMessage(from, { text: '❌ I need cooldown time' }, { quoted: mek });
    }
});
