// plugins2/ZETAGIRL.js

const { cmd } = require('../command');
const config = require('../config');
const supun = require('../lib/supun-api');   // 🌐 qwen3 (supunofc.site) — replaces the old zanta-mini "wife" API
const BOT_LOGO_URL = 'https://raw.githubusercontent.com/Isanka-pos/ZETA-2026/050aa9f6ef25249c432d06e00adf9d8bbd46f66b/assets/logo.jpg';

// Thread Memory, Mood & Love Points Store
let zetagirlThread = [];
const THREAD_LIMIT = 500;
let currentMood = 'Cute';
let lovePoints = {}; // { 'user_jid': points }

const CUTE_EMOJIS = ['💖', '🎀', '🌸', '✨', '🥺', '💗', '🍫'];

// Love Points එකතු කිරීමේ Logic එක
function addLovePoints(userJid, points = 1) {
    if (!userJid) return;
    lovePoints[userJid] = (lovePoints[userJid] || 0) + points;
}

// Love Level එක සහ Progress එක තීරණය කිරීම
function getLoveStatus(points) {
    if (points >= 100) return { title: '👑 Soulmate (ආත්මීය සහකාරයා)', level: 6, max: 100 };
    if (points >= 50) return { title: '💕 Lover (ආදරවන්තයා)', level: 5, max: 100 };
    if (points >= 30) return { title: '💖 Crush (හිතගිය කෙනා)', level: 4, max: 50 };
    if (points >= 15) return { title: '🥇 Bestie (හොඳම යාළුවා)', level: 3, max: 30 };
    if (points >= 5) return { title: '🥈 Friend (මිතුරෙක්)', level: 2, max: 15 };
    return { title: '🥉 Stranger (අඳුරන කෙනෙක්)', level: 1, max: 5 };
}

function trackZetagirlMessage(id) {
    if (!id) return;
    zetagirlThread.push(id);
    if (zetagirlThread.length > THREAD_LIMIT) zetagirlThread.shift();
}

// short per-user memory so the chat feels continuous (kept in RAM, trimmed)
const chatMemory = new Map();            // userKey -> [{ q, a }]
const MEMORY_TURNS = 5;
const MEMORY_USERS_MAX = 300;

function personaPrompt(userKey, text) {
    const turns = (chatMemory.get(userKey) || []).slice(-MEMORY_TURNS);
    let history = turns.map(t => `User: ${t.q}\nZeta Girl: ${t.a}`).join('\n');
    if (history.length > 900) history = history.slice(-900);          // GET url must stay short
    return (
        `You are "Zeta Girl", a sweet, caring, playful and slightly shy virtual girlfriend living inside a WhatsApp bot called ZETA MD. ` +
        `Current mood: ${currentMood}. Reply in the SAME language and style the user writes in (Sinhala script, Singlish, or English). ` +
        `Keep it short: 1-3 warm sentences, with 1-2 cute emojis. Never say you are an AI model, never mention Qwen, Alibaba or any company, no markdown headings, no lists.` +
        (history ? `\n\nConversation so far:\n${history}` : '') +
        `\n\nUser: ${text}\nZeta Girl:`
    );
}

async function askZetagirl(q, userKey = 'anon') {
    try {
        const text = String(q || '').replace(/(^|\s)-v(\s|$)/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);   // "-v" = voice flag, not part of the question
        if (!text) return null;
        const raw = await supun.qwen3(personaPrompt(userKey, text));
        const answer = supun.cleanChat(raw, 900).replace(/^\s*(zeta girl|assistant)\s*:\s*/i, '');
        if (!answer) return null;
        const list = chatMemory.get(userKey) || [];
        list.push({ q: text.slice(0, 200), a: answer.slice(0, 300) });
        chatMemory.set(userKey, list.slice(-MEMORY_TURNS));
        if (chatMemory.size > MEMORY_USERS_MAX) chatMemory.delete(chatMemory.keys().next().value);
        return answer;
    } catch (e) {
        console.log('[zetagirl] API error:', e.message);
        return null;
    }
}

async function sendZetagirlReply(conn, from, aiResponse, quotedMsg) {
    const title = `🎀 *𝗭𝗲𝘁𝗮 𝗚𝗶𝗿𝗹* [${currentMood}] 🎀`;
    const footer = '> *𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐀𝐞𝐬𝐭𝐡𝐚𝐭𝐢𝐜 𝐐𝐮𝐞𝐞𝐧* 🌺';
    const fullText = `${title}\n\n${aiResponse}\n\n${footer}`;

    const randomEmoji = CUTE_EMOJIS[Math.floor(Math.random() * CUTE_EMOJIS.length)];
    await conn.sendMessage(from, { react: { text: randomEmoji, key: quotedMsg.key } });

    let sent;
    try {
        sent = await conn.sendMessage(from, {
            image: { url: BOT_LOGO_URL },
            caption: fullText
        }, { quoted: quotedMsg });
    } catch (sendErr) {
        sent = await conn.sendMessage(from, { text: fullText }, { quoted: quotedMsg });
    }
    trackZetagirlMessage(sent?.key?.id);
}

async function sendZetagirlVoice(conn, from, text, quotedMsg) {
    try {
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text.slice(0, 200))}&tl=si&client=tw-ob`;
        
        await conn.sendMessage(from, {
            audio: { url: ttsUrl },
            mimetype: 'audio/mp4',
            ptt: true
        }, { quoted: quotedMsg });

    } catch (e) {
        console.log('[zetagirl] Voice send failed, falling back to text:', e.message);
        await sendZetagirlReply(conn, from, text, quotedMsg);
    }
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

                const prefix = config.PREFIX || '.';
                if (body.startsWith(prefix)) continue;

                const from = msg.key.remoteJid;
                const sender = msg.key.participant || msg.key.remoteJid;

                // Chat කරන හැම පාරම Love Points +1 ක් එකතු වේ
                addLovePoints(sender, 1);
                
                await conn.sendPresenceUpdate('composing', from);

                const aiResponse = await askZetagirl(body, sender);
                if (!aiResponse) {
                    await conn.sendMessage(from, { text: '❌ Sorry honey, known error 🥺' }, { quoted: msg });
                    continue;
                }

                if (body.includes('-v')) {
                    await sendZetagirlVoice(conn, from, aiResponse, msg);
                } else {
                    await sendZetagirlReply(conn, from, aiResponse, msg);
                }

            } catch (e) {
                console.log('[zetagirl] reply-thread error:', e.message);
            }
        }
    });
}

// 📌 1. ප්‍රධාන Chat Command එක (මෙය පමණක් Menu එකේ පෙන්නුම් කරයි)
cmd({
    pattern: 'zetagf',
    desc: 'Chat with Zeta Girl (Voice සඳහා -v එකතු කරන්න)',
    category: 'ai',
    react: '🍫',
    filename: __filename
},
async (conn, mek, m, { from, q, reply, sender }) => {
    try {
        attachZetagirlReplyListener(conn);

        if (!q || q.trim() === '') {
            return reply('*ඕ කියන්න අනේ මම Zeta Girl 🎀*');
        }

        const user = sender || m.sender;
        // Chat කරන හැම පාරම Love Points +1 ක් එකතු වේ
        addLovePoints(user, 1);

        await conn.sendPresenceUpdate('composing', from);

        const aiResponse = await askZetagirl(q, user);
        if (!aiResponse) {
            return reply('❌ *මේක Maintain තත්වයේ තියෙන්නේ තව පැය 3 විතර Try කරන්න* 🥺');
        }

        if (q.includes('-v')) {
            await sendZetagirlVoice(conn, from, aiResponse, mek);
        } else {
            await sendZetagirlReply(conn, from, aiResponse, mek);
        }

    } catch (e) {
        console.error('[zetagirl] Error:', e);
        await conn.sendMessage(from, { text: '❌ I need cooldown time' }, { quoted: mek });
    }
});

// 📌 2. Love Level එක බලන Command එක (Menu එකෙන් සඟවා ඇත)
cmd({
    pattern: 'zetalove',
    desc: 'Check your Love Level with Zeta Girl',
    category: 'hide',
    dontAddCommandList: true,
    react: '❤️',
    filename: __filename
},
async (conn, mek, m, { sender }) => {
    const user = sender || m.sender;
    const points = lovePoints[user] || 0;
    const status = getLoveStatus(points);
    
    // Progress Bar එක සෑදීම
    const percentage = Math.min(Math.floor((points / status.max) * 10), 10);
    const progressBar = '█'.repeat(percentage) + '░'.repeat(10 - percentage);

    const loveMsg = `🎀 *𝗭𝗲𝘁𝗮 𝗚𝗶𝗿𝗹 — 𝗟𝗼𝘃𝗲 𝗟𝗲𝘃𝗲𝗹* 🎀\n\n` +
                    `👤 *User:* @${user.split('@')[0]}\n` +
                    `💖 *Love Points:* ${points}\n` +
                    `🏆 *තත්ත්වය:* ${status.title}\n` +
                    `📊 *Progress:* [${progressBar}]\n\n` +
                    `> Zeta Girl එක්ක දිගටම Chat කරලා Love Points වැඩි කරගෙන *Soulmate* මට්ටමට ළඟා වෙන්න! 🌺`;

    return conn.sendMessage(m.chat, { text: loveMsg, mentions: [user] }, { quoted: mek });
});

// 📌 3. Mood එක වෙනස් කරන Command එක (Menu එකෙන් සඟවා ඇත)
cmd({
    pattern: 'zetamood',
    desc: 'Zeta Girl ගේ Mood එක වෙනස් කිරීම',
    category: 'hide',
    dontAddCommandList: true,
    react: '🎭',
    filename: __filename
},
async (conn, mek, m, { q, reply }) => {
    if (!q) {
        return reply(`🎭 *දැනට පවතින Mood එක:* ${currentMood}\n\n*ලබාගත හැකි Moods:* Cute, Flirty, Angry, Soft, Funny\n*භාවිතය:* .zetamood Cute`);
    }
    currentMood = q.charAt(0).toUpperCase() + q.slice(1);
    return reply(`✨ Zeta Girl ගේ Mood එක *${currentMood}* ලෙස සාර්ථකව වෙනස් කළා! 🎀`);
});

// 📌 4. Thread Memory එක Reset කරන Command එක (Menu එකෙන් සඟවා ඇත)
cmd({
    pattern: 'resetzeta',
    desc: 'Zeta Girl Thread Memory එක Reset කිරීම',
    category: 'hide',
    dontAddCommandList: true,
    react: '🧹',
    filename: __filename
},
async (conn, mek, m, { reply }) => {
    zetagirlThread.length = 0;
    chatMemory.clear();
    return reply("🧹 *Zeta Girl ගේ Chat Thread Memory එක සාර්ථකව Clear කළා!*");
});

