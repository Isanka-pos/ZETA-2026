// plugins2/ZETAGIRL.js
// .zetagirl <message> — chat with the "Zeta Girl" persona.
// Reply directly to one of Zeta Girl's own messages (no command prefix
// needed) to keep the conversation going — same persona, no ".zetagirl"
// required for follow-ups.

const { cmd } = require('../command');
const config = require('../config');
const axios = require('axios');

const API_KEY = 'hashu_cd4b0a9d325539de660602e7d8d38d61';
const API_URL = 'https://hashu-apis-production.up.railway.app/api/ai/chat';

// Same bot logo used in plugins/MENU.js — sent with every reply so it
// carries the bot's own identity/photo.
const BOT_LOGO_URL = 'https://files.catbox.moe/rtv1a4.jpg';

// Message IDs of Zeta Girl's own sent replies — a plain-text reply quoting
// one of these continues the conversation without needing ".zetagirl"
// again. Bounded so it can't grow forever over a long uptime.
const zetagirlThread = [];
const THREAD_LIMIT = 500;
function trackZetagirlMessage(id) {
    if (!id) return;
    zetagirlThread.push(id);
    if (zetagirlThread.length > THREAD_LIMIT) zetagirlThread.shift();
}

function buildPrompt(q) {
    return `ඔබ සැබෑ ගැහැනු ලමයෙකු මෙන් හැසිරිය යුතුය. ඉමෝජි පමනක් තිබේනම් ඔබද ඉමෝජි පමනක් යවන්න ගැලපෙන ලෙස ඉමෝජී නැත්තම් ඔයා එයාට පිලිතුරු දෙන්න , මෙම දේවල් කිසිසේත්ම යවන්න එපා ( ආයුබෝවන් , ඔබට කෙසේද ? , katha karanna , ඕනේ ? , කොහොමද ? , කෙසේද ? , කැමතිද ? ,) මිනිසුන්ට ඇති හැඟීම්, දැනීම්, සහ සංවේදීතාවය අනුව පිළිතුරු ලබාදිය යුතුය. මැසේජ් එක ලැබෙන භාෂාවට ගැලපෙන ලෙස පිළිතුරු දෙන්න. ඔබ ලබාදිය යුතු පිළිතුරු අකුරු 100 ට වඩා අඩු විය යුතුය. සහ ආයුබෝවන් වගේ වචන බාවිතා කරන්න එපා උදව් අවශ්‍ය  ද අහන්නත් එපා , ඔයා ai ඇසිස්ටන් කෙනෙක් නෙමේ සැබෑ මිනිසෙක් , ඇසිස්ටන් කෙනෙක් වෙන්න එපා , ඔයා ඒ අයට ආදරෙන් කතා කරන්න , ඔයා ගේ නම Zeta Girl 🎀 , ඔයාගෙන් කවුරු හරි දෙයක් ඇහුවාම ඒක තේරුම් අරගෙන මම දීලා තියෙන පිලිතුරු ඒවට ගැලපෙනවා නම් ඔයා එයාට ඒවා පිලිතුරු විදිහට කියන්න , ඔයාව හැදුවේ කවුද කියලා ඇහුවොත් විතරක් ඔයා කියන්නේ මාව හැදුවේ Isanka අයියා කියලා User Message: ${q}`;
}

async function askZetagirl(q) {
    try {
        const res = await axios.get(API_URL, {
            params: { apiKey: API_KEY, text: buildPrompt(q), name: 'Zeta mini' },
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 30000
        });
        const data = res.data;
        console.log('[zetagirl] API raw response:', JSON.stringify(data).slice(0, 500));
        return data?.success ? (data.results?.reply || null) : null;
    } catch (e) {
        console.log('[zetagirl] API error:', e.message);
        return null;
    }
}

// Sends one Zeta Girl reply (image + caption, text fallback) and tracks its
// own message id so a reply to IT also continues the thread.
async function sendZetagirlReply(conn, from, aiResponse, quotedMsg) {
    const title = '🎀 *𝗭𝗲𝘁𝗮 𝗚𝗶𝗿𝗹* 🎀';
    const footer = '> *𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐀𝐞𝐬𝐭𝐡𝐚𝐭𝐢𝐜 𝐐𝐮𝐞𝐞𝐧* 🌺';
    const fullText = `${title}\n\n${aiResponse}\n\n${footer}`;

    let sent;
    try {
        sent = await conn.sendMessage(from, {
            image: { url: BOT_LOGO_URL },
            caption: fullText
        }, { quoted: quotedMsg });
    } catch (sendErr) {
        console.log('[zetagirl] image send failed, falling back to text =>', sendErr.message);
        sent = await conn.sendMessage(from, { text: fullText }, { quoted: quotedMsg });
    }
    trackZetagirlMessage(sent?.key?.id);
}

function attachZetagirlReplyListener(conn) {
    if (conn._zetagirlListenerAttached) return;
    conn._zetagirlListenerAttached = true;

    conn.ev.on('messages.upsert', async ({ messages }) => {
        for (const msg of messages) {
            try {
                if (!msg.message || msg.key.fromMe) continue;

                const stanzaId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;
                if (!stanzaId || !zetagirlThread.includes(stanzaId)) continue;

                const body = (msg.message.conversation || msg.message.extendedTextMessage?.text || '').trim();
                if (!body) continue;

                // A real command sent as a reply still goes through the
                // normal dispatcher — don't treat it as a Zeta Girl message.
                const prefix = config.PREFIX || '.';
                if (body.startsWith(prefix)) continue;

                const from = msg.key.remoteJid;
                const aiResponse = await askZetagirl(body);
                if (!aiResponse) {
                    await conn.sendMessage(from, { text: '❌ Sorry honey, known error 🥺' }, { quoted: msg });
                    continue;
                }
                await sendZetagirlReply(conn, from, aiResponse, msg);
            } catch (e) {
                console.log('[zetagirl] reply-thread error:', e.message);
            }
        }
    });
}

cmd({
    pattern: 'zetagf',
    desc: 'Chat with Zeta Girl',
    category: 'fun',
    react: '🍫',
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        attachZetagirlReplyListener(conn);

        if (!q || q.trim() === '') {
            return reply('*ඕ කියන්න අනේ මම Zeta Girl 🎀*');
        }

        const aiResponse = await askZetagirl(q);
        if (!aiResponse) {
            return reply('❌ Sorry honey, known error 🥺');
        }

        await sendZetagirlReply(conn, from, aiResponse, mek);

    } catch (e) {
        console.error('[zetagirl] Error:', e);
        await conn.sendMessage(from, { text: '❌ I need cooldown time' }, { quoted: mek });
    }
});
