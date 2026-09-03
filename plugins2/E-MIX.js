// plugins/emix.js

const { cmd } = require('../command');
const axios = require('axios');
const { generateWAMessageFromContent, proto } = require('@whiskeysockets/baileys');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://emojik.vercel.app/s';

cmd({
    pattern: 'emix',
    desc: 'Merge two emojis into an HD Image',
    category: 'fun',
    react: '🎨',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS (HELP MENU WITH 5 BUTTONS) ===
        // ============================================
        if (!query) {
            const helpText = `🎨 *EMOJI MIX MAKER (HD)* 🎨\n\n*🔹 Usage:*\n.emix <emoji1> <emoji2>\n.emix <emoji1>_<emoji2>\n\n*🔹 Examples:*\n.emix 🥹 😗\n.emix 🥶 🥵\n\n*⚡ Powered by ZETA MD*`;
            
            // අලුත් WhatsApp V2 Button ක්‍රමය
            const msg = generateWAMessageFromContent(from, {
                viewOnceMessage: {
                    message: {
                        messageContextInfo: {
                            deviceListMetadata: {},
                            deviceListMetadataVersion: 2
                        },
                        interactiveMessage: proto.Message.InteractiveMessage.create({
                            body: proto.Message.InteractiveMessage.Body.create({ text: helpText }),
                            footer: proto.Message.InteractiveMessage.Footer.create({ text: "⚡ Powered by ZETA MD" }),
                            header: proto.Message.InteractiveMessage.Header.create({ 
                                title: "", 
                                subtitle: "",
                                hasMediaAttachment: false 
                            }),
                            nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                                buttons: [
                                    {
                                        name: "quick_reply",
                                        buttonParamsJson: JSON.stringify({ display_text: "🎨 Example 1", id: ".emix 🥹 😗" })
                                    },
                                    {
                                        name: "quick_reply",
                                        buttonParamsJson: JSON.stringify({ display_text: "🔥 Example 2", id: ".emix 🥶 🥵" })
                                    },
                                    {
                                        name: "quick_reply",
                                        buttonParamsJson: JSON.stringify({ display_text: "😈 Example 3", id: ".emix 🤡 💩" })
                                    },
                                    {
                                        name: "quick_reply",
                                        buttonParamsJson: JSON.stringify({ display_text: "📑 Main Menu", id: ".menu" })
                                    },
                                    {
                                        name: "quick_reply",
                                        buttonParamsJson: JSON.stringify({ display_text: "📶 Ping", id: ".ping" })
                                    }
                                ]
                            })
                        })
                    }
                }
            }, { quoted: mek });

            return await conn.relayMessage(from, msg.message, { messageId: msg.key.id });
        }

        // ============================================
        // ===== PARSE INPUT =====
        // ============================================
        let emoji1 = '';
        let emoji2 = '';
        let size = 1024; // HD Quality

        let cleanQuery = query;
        const sizeMatch = query.match(/size=(\d+)/i);
        if (sizeMatch) {
            size = parseInt(sizeMatch[1]);
            if (size < 16) size = 16;
            if (size > 2048) size = 2048;
            cleanQuery = query.replace(/\?size=\d+/i, '').trim();
        }

        if (cleanQuery.includes('_')) {
            const parts = cleanQuery.split('_');
            emoji1 = parts[0].trim();
            emoji2 = parts[1].trim();
        } else {
            const parts = cleanQuery.split(/\s+/);
            if (parts.length >= 2) {
                emoji1 = parts[0];
                emoji2 = parts.slice(1).join(' ');
            } else {
                return reply(`❌ *Please provide two emojis.*\n\n*Examples:*\n.emix 🥹 😗\n.emix 🥹_😗`);
            }
        }

        if (!emoji1 || !emoji2) {
            return reply(`❌ *Please provide two emojis.*\n\n*Examples:*\n.emix 🥹 😗\n.emix 🥹_😗`);
        }

        // ============================================
        // ===== GENERATE HD IMAGE =====
        // ============================================
        const loading = await conn.sendMessage(from, { text: `*🎨 Creating HD Image: ${emoji1} + ${emoji2}...*` }, { quoted: mek });

        try {
            const encoded1 = encodeURIComponent(emoji1);
            const encoded2 = encodeURIComponent(emoji2);
            const imageUrl = `${API_BASE}/${encoded1}_${encoded2}?size=${size}`;
            
            // Image Download
            const res = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 30000 });
            const buffer = Buffer.from(res.data, 'utf-8');

            // --- ලස්සනට Bold කරපු Caption එක ---
            const successText = `🎨 *HD EMOJI MIX CREATED!* 🎨\n\n*🔀 Emojis :* ${emoji1} + ${emoji2}\n*📐 Size :* ${size}x${size}px\n*✨ Quality :* Ultra HD\n\n*⚡ Powered by ZETA MD*`;

            // --- HD PHOTO යැවීම ---
            await conn.sendMessage(from, { 
                image: buffer, 
                caption: successText 
            }, { quoted: mek });

            // Loading Message Delete
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('Emoji mix error:', error);
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(`❌ *Failed to create image.*\n\n*💡 Make sure emojis are valid.*`);
        }

    } catch (error) {
        console.error('❌ EMIX ERROR:', error);
        return reply(`❌ *Error: ${error.message}*`);
    }
});

