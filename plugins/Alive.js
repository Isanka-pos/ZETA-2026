const mongoose = require('mongoose');
const os = require('os');

const config = require('../config');
const { cmd } = require('../command');
const { runtime } = require('../lib/functions');

const SettingsSchema = new mongoose.Schema({
    jid: { type: String, unique: true },
    PREFIX: { type: String, default: config.PREFIX || '.' },
    BOT_NAME: { type: String, default: 'ZETA MINI' },
    WORK_MODE: { type: String, default: 'public' },
    ALIVE_MSG: { type: String, default: '' }
});

const UserSettings =
    mongoose.models.UserSettings ||
    mongoose.model('UserSettings', SettingsSchema);

const normalizeJid = (id) => {
    if (!id || typeof id !== 'string') return '';
    return id.split('@')[0].split(':')[0] + '@s.whatsapp.net';
};

cmd({
    pattern: 'alive',
    alias: ['status', 'online', 'a'],
    desc: 'Check bot alive status',
    category: 'main',
    react: '⚡',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        const botJid = normalizeJid(conn.user?.id || from);

        let settings = await UserSettings.findOne({ jid: botJid });

        if (!settings) {
            settings = await UserSettings.create({
                jid: botJid,
                BOT_NAME: 'ZETA MINI'
            });
        }

        const name = 'ZETA MINI';
        const prefix = settings.PREFIX || config.PREFIX || '.';
        const mode = settings.WORK_MODE
            ? settings.WORK_MODE.toUpperCase()
            : 'PUBLIC';

        const ram = (
            process.memoryUsage().heapUsed /
            1024 /
            1024
        ).toFixed(2);

        const uptime = runtime(process.uptime());

        let aliveMessage;

        if (settings.ALIVE_MSG) {

            aliveMessage = settings.ALIVE_MSG
                .replace(/%name/g, name)
                .replace(/%prefix/g, prefix)
                .replace(/%mode/g, mode)
                .replace(/%runtime/g, uptime)
                .replace(/%ram/g, `${ram} MB`);

        } else {

            aliveMessage = `
╭━━━〔 ⚡ *ZETA MINI* ⚡ 〕
┃
┃        🟢 *I'M ALIVE*
┃
┃  🤖 *BOT*     : *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰*
┃  ⚡ *PREFIX*  : ${prefix}
┃  🌐 *MODE*    : ${mode}
┃  ⏱️ *UPTIME*  : ${uptime}
┃  💾 *RAM*     : ${ram} MB
┃  🚀 *STATUS*  : *𝑶𝒏𝒍𝒊𝒏𝒆 තමා බන් 🤌*
┃
╰━━━━━━━━━━━━━━━━━━━━━━╯

〔 🔥 *QUICK MENU* 〕
1️⃣  🏓 *PING*
2️⃣  📂 *MENU*

> ⚡ *ZETA MINI IS READY*
> 💀 *FAST • SMART • POWERFUL*

> *https://zeta-mod-9b8e39455dab.herokuapp.com/*
`.trim();
        }

        // 📤 ඡායාරූපය සමඟ පණිවිඩය යවන්න + BUTTON
        try {

            await conn.sendMessage(
                from,
                {
                    image: { url: 'https://files.catbox.moe/rtv1a4.jpg' },
                    caption: aliveMessage,
                    footer: '⚡ ZETA MINI',
                    buttons: [
                        {
                            buttonId: `${prefix}menu`,
                            buttonText: { displayText: '📂 ɢᴇᴛ ᴍᴇɴᴜ' },
                            type: 1
                        },
                        {
                            buttonId: `${prefix}ping`,
                            buttonText: { displayText: '🏓 ᴘɪɴɢ' },
                            type: 1
                        }
                    ],
                    headerType: 4,
                    viewOnce: true,
                    contextInfo: {
                        forwardingScore: 999,
                        isForwarded: true,
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: '120363184478475541@newsletter',
                            newsletterName: 'ZETA MINI',
                            serverMessageId: -1
                        }
                    }
                },
                { quoted: mek }
            );

        } catch (btnError) {

            // Button fail → plain image fallback
            console.error('⚠️ Button send failed, fallback:', btnError?.message);

            await conn.sendMessage(
                from,
                {
                    image: { url: 'https://files.catbox.moe/rtv1a4.jpg' },
                    caption: aliveMessage,
                    contextInfo: {
                        forwardingScore: 999,
                        isForwarded: true,
                        forwardedNewsletterMessageInfo: {
                            newsletterJid: '120363184478475541@newsletter',
                            newsletterName: 'ZETA MINI',
                            serverMessageId: -1
                        }
                    }
                },
                { quoted: mek }
            );
        }

        // Wait for 1 / 2
        const replyMsg = await new Promise((resolve) => {

            let done = false;

            const handler = (update) => {

                const msg = update?.messages?.[0];

                if (!msg) return;

                if (msg.key?.remoteJid !== from) return;
                if (msg.key?.fromMe) return;

                const text =
                    msg.message?.conversation ||
                    msg.message?.extendedTextMessage?.text ||
                    '';

                if (['1', '2'].includes(text.trim())) {

                    done = true;

                    conn.ev.off(
                        'messages.upsert',
                        handler
                    );

                    resolve(msg);
                }
            };

            conn.ev.on(
                'messages.upsert',
                handler
            );

            setTimeout(() => {

                if (done) return;

                conn.ev.off(
                    'messages.upsert',
                    handler
                );

                resolve(null);

            }, 30000);
        });

        if (!replyMsg) return;

        const selected =
            (
                replyMsg.message?.conversation ||
                replyMsg.message?.extendedTextMessage?.text ||
                ''
            ).trim();

        // 🏓 PING
        if (selected === '1') {

            return reply(`
╭━━〔 🏓 *𝗭𝗲𝘁𝗮 𝗣𝗶𝗻𝗴 𝗧𝗲𝘀𝘁* 〕━━╮
┃
┃  🟢 *STATUS* : *𝑶𝒏𝒍𝒊𝒏𝒆 හුත්තෝ ❗*
┃  ⚡ *SPEED*  : 𝒁𝒆𝒕𝒂 𝑶𝒏 𝒕𝒉𝒆 𝑭𝒂𝒔𝒕 🗣️
┃  ⏱️ *UPTIME* : ${uptime}
┃
╰━━━━━━━━━━━━━━━━╯

> ⚡ *ZETA MINI*
`.trim());
        }

        // 📂 MENU
        if (selected === '2') {

            const fakeMek = {
                ...replyMsg,
                body: `${prefix}menu`
            };

            conn.ev.emit(
                'messages.upsert',
                {
                    messages: [fakeMek],
                    type: 'notify'
                }
            );
        }

    } catch (error) {

        console.error(
            '❌ ZETA ALIVE ERROR:',
            error
        );

        return reply(
            `❌ *ZETA MINI ERROR*\n\n${error.message}`
        );
    }
});
