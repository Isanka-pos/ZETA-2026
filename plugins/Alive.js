const mongoose = require('mongoose');
const os = require('os');
const path = require('path');
const fs = require('fs');

const config = require('../config');
const { cmd } = require('../command');
const { runtime } = require('../lib/functions');

// ─────────────────────────────────────────────
// 🔧 IMAGE RESOLVER (Local / URL / Fallback)
// ─────────────────────────────────────────────
const resolveImage = (input) => {
    try {
        if (!input) return { url: 'https://files.catbox.moe/rtv1a4.jpg' };

        // URL check
        if (typeof input === 'string' && /^https?:\/\//i.test(input)) {
            return { url: input };
        }

        // Local file check
        if (typeof input === 'string') {
            const localPath = path.isAbsolute(input)
                ? input
                : path.join(__dirname, '..', input);

            if (fs.existsSync(localPath)) {
                return fs.readFileSync(localPath);
            }
        }

        return { url: 'https://files.catbox.moe/rtv1a4.jpg' };
    } catch (e) {
        return { url: 'https://files.catbox.moe/rtv1a4.jpg' };
    }
};

// ─────────────────────────────────────────────
// 🔘 NATIVE FLOW BUTTONS SENDER
// ─────────────────────────────────────────────
const sendNativeFlowButtons = async (socket, jid, opts = {}) => {
    const { image, caption, buttons = [], quoted, footer = '' } = opts;

    const nativeButtons = buttons.map((btn) => ({
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({
            display_text: btn.text,
            id: btn.id
        })
    }));

    const messagePayload = {
        viewOnceMessage: {
            message: {
                interactiveMessage: {
                    body: { text: caption || '' },
                    footer: { text: footer || '⚡ ZETA MINI' },
                    header: image
                        ? {
                              hasMediaAttachment: true,
                              imageMessage: {
                                  url: image.url || undefined,
                                  ...(Buffer.isBuffer(image)
                                      ? { jpegThumbnail: image }
                                      : {})
                              }
                          }
                        : undefined,
                    nativeFlowMessage: {
                        buttons: nativeButtons,
                        messageParamsJson: JSON.stringify({
                            from: 'zeta-mini',
                            templateId: 'alive-menu'
                        })
                    }
                }
            }
        }
    };

    return await socket.sendMessage(jid, messagePayload, { quoted });
};

// ─────────────────────────────────────────────
// 🗄️ SETTINGS SCHEMA
// ─────────────────────────────────────────────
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

// ─────────────────────────────────────────────
// ⚡ ALIVE COMMAND
// ─────────────────────────────────────────────
cmd(
    {
        pattern: 'alive',
        alias: ['status', 'online', 'a'],
        desc: 'Check bot alive status with interactive buttons',
        category: 'main',
        react: '⚡',
        filename: __filename
    },
    async (socket, msg, m, { from, sender, reply }) => {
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

            // ── BUILD CAPTION ──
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

> ⚡ *ZETA MINI IS READY*
> 💀 *FAST • SMART • POWERFUL*
`.trim();
            }

            // ── RESOLVE IMAGE ──
            const aliveImage = resolveImage(
                (config.BUTTON_IMAGES && config.BUTTON_IMAGES.ALIVE) ||
                    config.IMAGE_PATH
            );

            // ── SEND WITH NATIVE BUTTONS (fallback → plain) ──
            try {
                await sendNativeFlowButtons(socket, sender || from, {
                    image: aliveImage,
                    caption: aliveCaption,
                    footer: '⚡ ZETA MINI • Interactive Menu',
                    buttons: [
                        {
                            type: 'quick_reply',
                            text: '📜 ɢᴇᴛ ᴍᴇɴᴜ',
                            id: `${prefix}menu`
                        }
                    ],
                    quoted: msg
                });
            } catch (error) {
                console.error(
                    '⚠️ Native flow alive message failed, falling back to plain image:',
                    error?.message || error
                );

                await socket.sendMessage(
                    sender || from,
                    {
                        image: aliveImage,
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
                    { quoted: msg }
                );
            }
        } catch (error) {
            console.error('❌ ZETA ALIVE ERROR:', error);
            return reply(
                `❌ *ZETA MINI ERROR*\n\n${error.message}`
            );
        }
    }
);
