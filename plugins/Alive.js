// plugins/alive.js

const mongoose = require('mongoose');
const os = require('os');

const config = require('../config');
const { cmd } = require('../command');
const { runtime } = require('../lib/functions');

// ============================================
// ===== SAFE IMPORTS =====
// ============================================
let sendNativeFlowButtons = null;
try {
    // ඔබේ project එකේ button helper එකේ path එක මෙතන දාන්න
    // උදා: require('../lib/buttonHelper');
    const helper = require('../lib/buttonHelper');
    sendNativeFlowButtons = helper.sendNativeFlowButtons || null;
} catch (e) {
    // Bot එක crash නොවී ඉන්න silent fail
    sendNativeFlowButtons = null;
}

// ============================================
// ===== RESOLVE IMAGE =====
// ============================================
function resolveImage(path) {
    if (!path) return null;
    return path;
}

// ============================================
// ===== SETTINGS SCHEMA =====
// ============================================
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

// ============================================
// ===== MAIN COMMAND: .alive =====
// ============================================
cmd({
    pattern: 'alive',
    alias: ['status', 'online', 'a'],
    desc: 'Check bot alive status',
    category: 'main',
    react: '⚡',
    filename: __filename
},
async (socket, mek, m, { from, reply, sender }) => {

    try {
        const botJid = normalizeJid(socket.user?.id || from);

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

        // ============================================
        // ===== BUILD ALIVE MESSAGE =====
        // ============================================
        let aliveCaption;

        if (settings.ALIVE_MSG) {

            aliveCaption = settings.ALIVE_MSG
                .replace(/%name/g, name)
                .replace(/%prefix/g, prefix)
                .replace(/%mode/g, mode)
                .replace(/%runtime/g, uptime)
                .replace(/%ram/g, `${ram} MB`);

        } else {

            aliveCaption = `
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
1️⃣  📜 *GET MENU*
2️⃣  🏓 *PING TEST*

> ⚡ *ZETA MINI IS READY*
> 💀 *FAST • SMART • POWERFUL*

> *https://zeta-mod-9b8e39455dab.herokuapp.com/*
`.trim();
        }

        // ============================================
        // ===== RESOLVE IMAGE =====
        // ============================================
        const aliveImage = resolveImage(
            (config.BUTTON_IMAGES && config.BUTTON_IMAGES.ALIVE) ||
            config.IMAGE_PATH ||
            'https://files.catbox.moe/rtv1a4.jpg' // fallback URL
        );

        // ============================================
        // ===== SEND WITH NATIVE FLOW BUTTONS =====
        // ============================================
        if (sendNativeFlowButtons) {
            try {
                await sendNativeFlowButtons(socket, sender, {
                    image: aliveImage,
                    caption: aliveCaption,
                    buttons: [
                        { type: 'quick_reply', text: '📜 ɢᴇᴛ ᴍᴇɴᴜ', id: `${prefix}menu` },
                        { type: 'quick_reply', text: '🏓 ᴘɪɴɢ ᴛᴇꜱᴛ', id: `${prefix}ping` }
                    ],
                    quoted: mek
                });
                return;
            } catch (error) {
                console.error('Native flow alive message failed, falling back to plain image:', error);
            }
        }

        // ============================================
        // ===== FALLBACK : PLAIN IMAGE =====
        // ============================================
        try {
            await socket.sendMessage(
                from,
                {
                    image: (typeof aliveImage === 'string' && aliveImage.startsWith('http'))
                        ? { url: aliveImage }
                        : aliveImage,
                    caption: aliveCaption,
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
        } catch (error) {
            console.error('Plain image alive failed, text only:', error);
            await reply(aliveCaption);
        }

    } catch (error) {

        console.error('❌ ZETA ALIVE ERROR:', error);

        return reply(
            `❌ *ZETA MINI ERROR*\n\n${error.message}`
        );
    }
});
