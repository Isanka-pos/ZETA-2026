// plugins/ghost.js  —  ZETA MD Premium Stealth Suite v2
const fs = require('fs');
const path = require('path');
const { cmd } = require('../command');

let baileys = {};
try { baileys = require('@whiskeysockets/baileys'); }
catch { try { baileys = require('@adiwajshing/baileys'); } catch { } }
const { downloadMediaMessage } = baileys;

// ============================================
// ⚙️ CONFIG  (මෙතන ඔයාගේ විස්තර දාන්න)
// ============================================
const CONFIG = {
    ownerContact: 'wa.me/94763353368',          // ඔයාගේ number එක
    ownerBypass: true,   // true = Owner ට Premium නැතුවම panel එක පෙනෙනවා | false = Owner ටත් unlock ඕන
    plans: [                                     // මිල ගණන් (ඕනේ දෙයක් වෙනස් කරන්න)
        { name: '7 Days',   days: 7,  price: 'Rs. 300'  },
        { name: '30 Days',  days: 30, price: 'Rs. 800'  },
        { name: 'Lifetime', days: 0,  price: 'Rs. 2500' }
    ],
    secretChatDelay: 30000,   // ms
    storeLimit: 800           // anti-delete සඳහා cache කරන මැසේජ් ගණන
};

// ============================================
// 🗄️ DATABASES
// ============================================
const premiumFile = path.join(__dirname, '../premium_users.json');
const stateFile = path.join(__dirname, '../ghost_state.json');

const loadJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f)); } catch { return d; } };
const saveJSON = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));

const numOf = (jid = '') => String(jid).split('@')[0].split(':')[0].replace(/[^0-9]/g, '');

// පරණ array format එකේ අය AUTO unlock කරන්නේ නෑ.
// Backup එකක් තියාගෙන ලැයිස්තුව හිස් කරනවා (ඔයා unlock කරනකම් හැමෝටම locked).
function loadPremium() {
    let db = loadJSON(premiumFile, {});
    if (Array.isArray(db)) {
        try { saveJSON(path.join(__dirname, '../premium_users.legacy_backup.json'), db); } catch { }
        db = {};
        saveJSON(premiumFile, db);
    }
    return db;
}
const savePremium = (db) => saveJSON(premiumFile, db);

function getPremiumInfo(jid) {
    const db = loadPremium();
    const u = db[numOf(jid)];
    if (!u) return null;
    if (u.expires !== 0 && Date.now() > u.expires) return null; // Expired
    return u;
}

const fmtDate = (t) => t === 0 ? 'Lifetime ♾️' : new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Colombo' });
const daysLeft = (t) => t === 0 ? '∞' : Math.max(0, Math.ceil((t - Date.now()) / 86400000)) + ' days';

// ============================================
// 🌍 GLOBAL STATES (restart වුණාමත් save වෙනවා)
// ============================================
const STATE_KEYS = [
    'ghostRead', 'ghostStatus', 'freezeLastSeen', 'ghostCallBlock', 'ghostForward',
    'secretChat', 'antiScreenshot', 'viewOnceSaver', 'antiDeleteVault',
    'fakeTyping', 'fakeRecording', 'statusSaver', 'antiEditLog'
];
const saved = loadJSON(stateFile, {});
STATE_KEYS.forEach(k => { if (global[k] === undefined) global[k] = !!saved[k]; });
const persistState = () => saveJSON(stateFile, Object.fromEntries(STATE_KEYS.map(k => [k, !!global[k]])));

// Message cache (Anti-Delete / Anti-Edit සඳහා)
if (!global.ghostStore) global.ghostStore = new Map();

const onOff = (v) => v ? '🟢 ON' : '🔴 OFF';

cmd({
    pattern: "ghost",
    desc: "Zeta MD Premium Stealth & Ghost Suite",
    category: "owner",
    react: "👻",
    filename: __filename
},
async (conn, mek, m, { args, reply, isOwner }) => {
    try {
        const option = args[0]?.toLowerCase();
        const ownerJid = (conn.user.id.split(':')[0]) + '@s.whatsapp.net';

        // ============================================
        // 👑 OWNER COMMANDS (මුදල් ගෙවපු අයට unlock කරන්න)
        // ============================================
        if (option === "unlock" || option === "revoke" || option === "plist" || option === "extend") {
            if (!isOwner) return reply(`🚫 *අවසර නැත!*\nමෙම විධානය Bot Owner ට පමණි.`);

            if (option === "plist") {
                const db = loadPremium();
                const list = Object.entries(db);
                if (!list.length) return reply("📭 Premium පරිශීලකයන් නැත.");
                let txt = `👑 *PREMIUM USERS (${list.length})*\n\n`;
                list.forEach(([n, u], i) => {
                    const expired = u.expires !== 0 && Date.now() > u.expires;
                    txt += `${i + 1}. wa.me/${n}\n   📦 ${u.plan} | ${expired ? '❌ Expired' : '✅ ' + daysLeft(u.expires)}\n`;
                });
                return reply(txt);
            }

            // number හෝ reply
            const isDaysArg = (s) => /^(\d+|life|lifetime)$/i.test(s || '');
            let targetNum, durArg;
            if (args[1] && !isDaysArg(args[1])) { targetNum = numOf(args[1]); durArg = args[2]; }
            else if (m.quoted) { targetNum = numOf(m.quoted.sender); durArg = args[1]; }
            else if (args[1]) { targetNum = numOf(args[1]); durArg = args[2]; }

            if (!targetNum || targetNum.length < 9) {
                return reply(
                    `⚠️ *භාවිතය:*\n` +
                    `.ghost unlock 947XXXXXXXX 30   _(දින 30)_\n` +
                    `.ghost unlock 947XXXXXXXX life _(Lifetime)_\n` +
                    `.ghost extend 947XXXXXXXX 30   _(දින දිගු කරන්න)_\n` +
                    `.ghost revoke 947XXXXXXXX\n` +
                    `.ghost plist\n` +
                    `_(හෝ මැසේජ් එකකට Reply කරලා දින ගණන දෙන්න)_`
                );
            }

            const db = loadPremium();

            if (option === "revoke") {
                if (!db[targetNum]) return reply("⚠️ මෙම නම්බර් එක Premium නොවේ.");
                delete db[targetNum];
                savePremium(db);
                return reply(`🗑️ @${targetNum} ගේ Premium ඉවත් කළා.`);
            }

            const isLife = /^life/i.test(durArg || '');
            const days = isLife ? 0 : (parseInt(durArg) || 30);
            const now = Date.now();

            let expires;
            if (days === 0) expires = 0;
            else {
                const base = (option === "extend" && db[targetNum] && db[targetNum].expires > now) ? db[targetNum].expires : now;
                expires = base + days * 86400000;
            }

            db[targetNum] = {
                plan: days === 0 ? 'Lifetime' : `${days} Days`,
                expires,
                addedAt: db[targetNum]?.addedAt || now
            };
            savePremium(db);

            const jid = targetNum + '@s.whatsapp.net';
            await conn.sendMessage(m.chat, {
                text: `✅ *Premium ${option === 'extend' ? 'Extended' : 'Unlocked'}!*\n\n👤 @${targetNum}\n📦 Plan: ${db[targetNum].plan}\n⏳ Expires: ${fmtDate(expires)}\n\n👑 සියලුම VIP Ghost Features ලබා දුන්නා!`,
                mentions: [jid]
            });
            // ගෙවපු කෙනාට DM එකක් යවනවා
            try {
                await conn.sendMessage(jid, {
                    text: `🎉 *ZETA MD PREMIUM ACTIVATED!*\n\n📦 Plan: ${db[targetNum].plan}\n⏳ Expires: ${fmtDate(expires)}\n\n👻 *.ghost* ගහලා ඔයාගේ VIP Panel එක open කරගන්න.\n\nස්තූතියි! 👑`
                });
            } catch { }
            return;
        }

        // ============================================
        // 🔒 PREMIUM CHECK
        // ============================================
        const info = getPremiumInfo(m.sender);
        // ✅ Unlock කරපු අයට පමණක් (හෝ Owner bypass) — අනිත් හැමෝටම LOCKED caption එක
        const isPremium = !!info || (CONFIG.ownerBypass && isOwner);

        if (!isPremium) {
            const expiredBefore = loadPremium()[numOf(m.sender)];
            let plansTxt = CONFIG.plans.map(p => ` ├ 💎 ${p.name} — *${p.price}*`).join('\n');
            const nonPremiumText =
                `🔒 *𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐏𝐑𝐄𝐌𝐈𝐔𝐌 𝐅𝐄𝐀𝐓𝐔𝐑𝐄*\n\n` +
                (expiredBefore ? `⌛ *ඔබගේ Premium කාලය අවසන්!* අලුත් කරගන්න.\n\n` : `⛔ *ඔබට මෙම Feature එක භාවිත කිරීමට අවසර නැත!*\n\n`) +
                `✨ *Premium වලින් ලැබෙන පහසුකම්:*\n` +
                ` ├ 🔷 Hide Blue Ticks\n` +
                ` ├ 👁️ Invisible Status View\n` +
                ` ├ ❄️ Freeze Last Seen\n` +
                ` ├ 🔕 Stealth Call Blocker\n` +
                ` ├ 📤 Anti-Forward Tag\n` +
                ` ├ 💣 Secret Self-Destruct Chat\n` +
                ` ├ 🛡️ Anti-Screenshot (ViewOnce)\n` +
                ` ├ 👁️‍🗨️ Auto ViewOnce Saver (Media සහිත)\n` +
                ` ├ 🗑️ Anti-Delete Vault (Deleted මැසේජ් Recover)\n` +
                ` ├ ✏️ Anti-Edit Logger\n` +
                ` ├ ⌨️ Fake Typing / 🎙️ Fake Recording\n` +
                ` └ 📥 Auto Status Saver\n\n` +
                `💰 *මිල ගණන්:*\n${plansTxt}\n\n` +
                `👑 මිලදී ගැනීමට: ${CONFIG.ownerContact}`;
            return await conn.sendMessage(m.chat, { text: nonPremiumText, footer: "𝐙𝐄𝐓𝐀 𝐌𝐃 — Access Denied 🚫" });
        }

        // 📋 .ghost me  → තමන්ගේ plan විස්තර
        if (option === "me") {
            if (isOwner && !info) return reply(`👑 *Owner Access* — Lifetime ♾️`);
            return reply(`👤 *Your Premium*\n\n📦 Plan: ${info.plan}\n⏳ Expires: ${fmtDate(info.expires)}\n📅 Remaining: ${daysLeft(info.expires)}`);
        }

        // 🤫 Stealth cleaner
        try { await conn.sendMessage(m.chat, { delete: mek.key }); } catch { }

        // ============================================
        // 🔒 CORE HOOKS (එක වරක් පමණක්)
        // ============================================
        if (!global.ultimateGhostHooksApplied) {

            // 1. Blue Ticks & Ghost Status
            const originalReadMessages = conn.readMessages;
            conn.readMessages = async function (keys) {
                if (!Array.isArray(keys)) keys = [keys];
                const filtered = keys.filter(key => {
                    const isStatus = key.remoteJid === 'status@broadcast';
                    if (isStatus && global.ghostStatus) return false;
                    if (!isStatus && global.ghostRead) return false;
                    return true;
                });
                if (!filtered.length) return;
                return originalReadMessages.apply(this, [filtered]);
            };

            // 2. Outgoing interceptor
            const originalSendMessage = conn.sendMessage;
            conn.sendMessage = async function (jid, content = {}, options = {}) {
                if (global.ghostForward) {
                    if (content?.forwardingScore) { delete content.forwardingScore; delete content.isForwarded; }
                    if (options?.contextInfo) { delete options.contextInfo.forwardingScore; delete options.contextInfo.isForwarded; }
                }
                if (global.antiScreenshot && (content.image || content.video) && !content.delete) content.viewOnce = true;

                if (global.secretChat && !String(jid).includes('status@broadcast') && !content.delete) {
                    const sentMsg = await originalSendMessage.apply(this, [jid, content, options]);
                    if (sentMsg?.key) setTimeout(async () => {
                        try { await originalSendMessage.apply(conn, [jid, { delete: sentMsg.key }]); } catch { }
                    }, CONFIG.secretChatDelay);
                    return sentMsg;
                }
                return originalSendMessage.apply(this, [jid, content, options]);
            };

            // 3. Freeze Last Seen + Fake presence
            setInterval(async () => {
                try {
                    if (global.freezeLastSeen) await conn.sendPresenceUpdate('unavailable');
                } catch { }
            }, 15000);

            // 4. Call blocker (Stealth reject)
            conn.ev.on('call', async (calls) => {
                if (!global.ghostCallBlock) return;
                for (const c of calls) {
                    if (c.status === 'offer') {
                        try { await conn.rejectCall(c.id, c.from); } catch { }
                    }
                }
            });

            // 5. Message events
            conn.ev.on('messages.upsert', async (chatUpdate) => {
                try {
                    const msg = chatUpdate.messages?.[0];
                    if (!msg?.message) return;
                    const jid = msg.key.remoteJid;
                    const proto = msg.message.protocolMessage;

                    // Cache (protocol msgs හැර)
                    if (!proto && msg.key.id) {
                        global.ghostStore.set(msg.key.id, msg);
                        if (global.ghostStore.size > CONFIG.storeLimit) {
                            global.ghostStore.delete(global.ghostStore.keys().next().value);
                        }
                    }

                    // ⌨️ Fake typing / recording (incoming මැසේජ් එකක් ආවම)
                    if (!msg.key.fromMe && jid !== 'status@broadcast') {
                        if (global.fakeTyping) { try { await conn.sendPresenceUpdate('composing', jid); } catch { } }
                        else if (global.fakeRecording) { try { await conn.sendPresenceUpdate('recording', jid); } catch { } }
                    }

                    // 👁️‍🗨️ Auto View-Once Saver (media download කරලා යවනවා)
                    if (global.viewOnceSaver && !msg.key.fromMe) {
                        const vo = msg.message.viewOnceMessageV2?.message || msg.message.viewOnceMessageV2Extension?.message || msg.message.viewOnceMessage?.message;
                        if (vo && downloadMediaMessage) {
                            const type = Object.keys(vo)[0];
                            const buffer = await downloadMediaMessage({ key: msg.key, message: vo }, 'buffer', {});
                            const cap = `👁️‍🗨️ *View Once Saved!*\n👤 From: @${numOf(msg.key.participant || jid)}\n💬 Chat: ${numOf(jid)}`;
                            const mentions = [(msg.key.participant || jid)];
                            if (type === 'imageMessage') await conn.sendMessage(ownerJid, { image: buffer, caption: cap, mentions });
                            else if (type === 'videoMessage') await conn.sendMessage(ownerJid, { video: buffer, caption: cap, mentions });
                            else if (type === 'audioMessage') await conn.sendMessage(ownerJid, { audio: buffer, mimetype: 'audio/mp4', ptt: true });
                        }
                    }

                    // 📥 Auto Status Saver
                    if (global.statusSaver && jid === 'status@broadcast' && !msg.key.fromMe && downloadMediaMessage) {
                        const type = Object.keys(msg.message)[0];
                        const who = numOf(msg.key.participant);
                        if (type === 'imageMessage' || type === 'videoMessage') {
                            const buffer = await downloadMediaMessage(msg, 'buffer', {});
                            const cap = `📥 *Status Saved*\n👤 wa.me/${who}`;
                            await conn.sendMessage(ownerJid, type === 'imageMessage' ? { image: buffer, caption: cap } : { video: buffer, caption: cap });
                        } else if (msg.message.extendedTextMessage?.text || msg.message.conversation) {
                            await conn.sendMessage(ownerJid, { text: `📥 *Text Status* (wa.me/${who})\n\n${msg.message.extendedTextMessage?.text || msg.message.conversation}` });
                        }
                    }

                    // 🗑️ Anti-Delete Vault (REVOKE type = 0)
                    if (global.antiDeleteVault && proto && proto.type === 0 && proto.key?.id) {
                        const original = global.ghostStore.get(proto.key.id);
                        const who = numOf(proto.key.participant || proto.key.remoteJid);
                        await conn.sendMessage(ownerJid, {
                            text: `🗑️ *Anti-Delete Alert!*\n👤 @${who} විසින් මැසේජ් එකක් "Delete for Everyone" කළා!\n💬 Chat: ${numOf(proto.key.remoteJid)}\n${original ? '⬇️ Recovered message පහතින්:' : '⚠️ Cache එකේ නැති නිසා recover කරන්න බැරි වුණා.'}`,
                            mentions: [(proto.key.participant || proto.key.remoteJid)]
                        });
                        if (original) { try { await conn.sendMessage(ownerJid, { forward: original }, { quoted: original }); } catch { } }
                    }

                    // ✏️ Anti-Edit Logger (EDIT type = 14)
                    if (global.antiEditLog && proto && proto.type === 14 && proto.key?.id) {
                        const old = global.ghostStore.get(proto.key.id);
                        const oldText = old?.message?.conversation || old?.message?.extendedTextMessage?.text || '_(cache නැත)_';
                        const newText = proto.editedMessage?.conversation || proto.editedMessage?.extendedTextMessage?.text || '_(non-text)_';
                        await conn.sendMessage(ownerJid, {
                            text: `✏️ *Message Edited!*\n👤 @${numOf(proto.key.participant || proto.key.remoteJid)}\n\n🔙 *Old:* ${oldText}\n🔜 *New:* ${newText}`,
                            mentions: [(proto.key.participant || proto.key.remoteJid)]
                        });
                    }
                } catch (err) { console.error('[ghost]', err.message); }
            });

            global.ultimateGhostHooksApplied = true;
        }

        // ============================================
        // 🎛️ TOGGLE LOGIC
        // ============================================
        const map = {
            read: 'ghostRead', status: 'ghostStatus', freeze: 'freezeLastSeen', call: 'ghostCallBlock',
            forward: 'ghostForward', secret: 'secretChat', antiscreen: 'antiScreenshot',
            viewonce: 'viewOnceSaver', antidelete: 'antiDeleteVault', typing: 'fakeTyping',
            recording: 'fakeRecording', statussave: 'statusSaver', antiedit: 'antiEditLog'
        };

        if (option === "toggle" || option === "all") {
            const newState = !STATE_KEYS.every(k => global[k]);
            STATE_KEYS.forEach(k => global[k] = newState);
            if (newState) { global.fakeRecording = false; } // typing & recording එකට ON නොවෙන්න
        } else if (map[option]) {
            global[map[option]] = !global[map[option]];
            // typing / recording එකිනෙකට conflict
            if (option === 'typing' && global.fakeTyping) global.fakeRecording = false;
            if (option === 'recording' && global.fakeRecording) global.fakeTyping = false;
            if (option === 'freeze' && !global.freezeLastSeen) { try { await conn.sendPresenceUpdate('available'); } catch { } }
        }
        persistState();

        // ============================================
        // 🎛️ PREMIUM PANEL
        // ============================================
        const allActive = STATE_KEYS.every(k => global[k]);
        const planLine = isOwner && !info ? 'Owner (Lifetime ♾️)' : `${info.plan} • ${daysLeft(info.expires)} left`;

        const panelText =
            `👑 *𝐙𝐄𝐓𝐀 𝐏𝐑𝐄𝐌𝐈𝐔𝐌 𝐒𝐓𝐄𝐀𝐋𝐓𝐇 𝐏𝐀𝐍𝐄𝐋*\n` +
            `🟢 *Plan:* ${planLine}\n\n` +
            `🔷 *Blue Ticks:* ${onOff(global.ghostRead)}\n` +
            `👁️ *Ghost Status:* ${onOff(global.ghostStatus)}\n` +
            `❄️ *Last Seen Freeze:* ${onOff(global.freezeLastSeen)}\n` +
            `🔕 *Call Blocker:* ${onOff(global.ghostCallBlock)}\n` +
            `📤 *Anti-Forward:* ${onOff(global.ghostForward)}\n` +
            `💣 *Secret Chat (${CONFIG.secretChatDelay / 1000}s):* ${onOff(global.secretChat)}\n` +
            `🛡️ *Anti-Screenshot:* ${onOff(global.antiScreenshot)}\n` +
            `👁️‍🗨️ *ViewOnce Saver:* ${onOff(global.viewOnceSaver)}\n` +
            `🗑️ *Anti-Delete Vault:* ${onOff(global.antiDeleteVault)}\n` +
            `✏️ *Anti-Edit Logger:* ${onOff(global.antiEditLog)}\n` +
            `⌨️ *Fake Typing:* ${onOff(global.fakeTyping)}\n` +
            `🎙️ *Fake Recording:* ${onOff(global.fakeRecording)}\n` +
            `📥 *Status Saver:* ${onOff(global.statusSaver)}\n\n` +
            `👇 *බොත්තම් වලින් සක්‍රීය/අක්‍රීය කරන්න:*`;

        const btn = (id, label, val) => ({ buttonId: `.ghost ${id}`, buttonText: { displayText: `${label} [${val ? '🟢 ON' : '🔴 OFF'}]` }, type: 1 });
        const buttons = [
            { buttonId: '.ghost toggle', buttonText: { displayText: allActive ? '🔴 TURN ALL [OFF]' : '👑 TURN ALL [ON]' }, type: 1 },
            btn('read', '🔷 BLUE TICK', global.ghostRead),
            btn('status', '👁️ STATUS', global.ghostStatus),
            btn('freeze', '❄️ LAST SEEN', global.freezeLastSeen),
            btn('call', '🔕 CALL BLOCK', global.ghostCallBlock),
            btn('forward', '📤 ANTI-FORWARD', global.ghostForward),
            btn('secret', '💣 SECRET CHAT', global.secretChat),
            btn('antiscreen', '🛡️ ANTI-SCREEN', global.antiScreenshot),
            btn('viewonce', '👁️‍🗨️ VIEWONCE', global.viewOnceSaver),
            btn('antidelete', '🗑️ ANTI-DELETE', global.antiDeleteVault),
            btn('antiedit', '✏️ ANTI-EDIT', global.antiEditLog),
            btn('typing', '⌨️ FAKE TYPING', global.fakeTyping),
            btn('recording', '🎙️ FAKE REC', global.fakeRecording),
            btn('statussave', '📥 STATUS SAVE', global.statusSaver)
        ];

        return await conn.sendMessage(m.chat, {
            text: panelText,
            footer: "𝐙𝐄𝐓𝐀 𝐌𝐃 — 𝐕𝐈𝐏 𝐄𝐝𝐢𝐭𝐢𝐨𝐧",
            buttons,
            headerType: 1
        });

    } catch (e) {
        console.error(e);
        return reply(`❌ *Error:* ${e.message}`);
    }
});
