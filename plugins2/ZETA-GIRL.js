// plugins2/ZETAGIRL.js
// .zetagf <message> — chat with the "Zeta Girl" persona.
// Reply directly to one of Zeta Girl's own messages (no command prefix
// needed) to keep the conversation going — same persona, no ".zetagf"
// required for follow-ups.

const { cmd } = require('../command');
const config = require('../config');
const axios = require('axios');

const API_KEY = 'zan_w8lSd1pK_t79f2pa52p';
const API_URL = 'https://api.zanta-mini.store/api/wife';

// Same bot logo used in plugins/MENU.js — sent with every reply so it
// carries the bot's own identity/photo.
const BOT_LOGO_URL = '';

// Message IDs of Zeta Girl's own sent replies — a plain-text reply quoting
// one of these continues the conversation without needing ".zetagf"
// again. Bounded so it can't grow forever over a long uptime.
const zetagirlThread = [];
const THREAD_LIMIT = 500;
function trackZetagirlMessage(id) {
    if (!id) return;
    zetagirlThread.push(id);
    if (zetagirlThread.length > THREAD_LIMIT) zetagirlThread.shift();
}

// The API response shape can vary, so try the common fields until one
// gives a usable string.
function extractReply(data) {
    if (!data) return null;
    if (typeof data === 'string') return data.trim() || null;
    if (data.success === false || data.status === false) return null;

    const candidates = [
        data.result,
        data.results,
        data.reply,
        data.response,
        data.message,
        data.answer,
        data.data
    ];

    for (const c of candidates) {
        if (typeof c === 'string' && c.trim()) return c.trim();
        if (c && typeof c === 'object') {
            const inner = c.reply || c.response || c.message || c.text || c.answer || c.result;
            if (typeof inner === 'string' && inner.trim()) return inner.trim();
        }
    }
    return null;
}

async function askZetagirl(q) {
    try {
        const res = await axios.get(API_URL, {
            params: { apiKey: API_KEY, text: q },
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 30000
        });
        const data = res.data;
        console.log('[zetagirl] API raw response:', JSON.stringify(data).slice(0, 500));
        return extractReply(data);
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
    category: 'ai',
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
            return reply('❌ *මේක Maintain තත්වයේ තියෙන්නේ තව පැය 3 විතර Try කරන්න* 🥺');
        }

        await sendZetagirlReply(conn, from, aiResponse, mek);

    } catch (e) {
        console.error('[zetagirl] Error:', e);
        await conn.sendMessage(from, { text: '❌ I need cooldown time' }, { quoted: mek });
    }
});

