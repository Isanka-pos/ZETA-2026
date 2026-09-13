// plugins/LINK-GUARD.js
//
// එක Group එකකට විතරක් scope වෙච්ච "Link Guard":
//   - ඒ group එකේ, exempt number(s) හැර වෙන කවුරු හරි link එකක් දැම්මොත්
//     message එක auto ම "Delete for Everyone" කරනවා.
//   - Owner කෙනාට විතරයි on/off/manage කරන්න පුළුවන්.
//
// SETUP (එක වතාවක් විතරයි කරන්න ඕන):
//   1. Bot එක target group එකට (invite link එකෙන්) add කරගන්න, සහ
//      bot එකට "Admin" දෙන්න — Delete for Everyone වැඩ කරන්න බොට් Admin වෙන්නම ඕන.
//   2. ඒ group එකේම ඉඳගෙන: .linkguard on   →  දැන් group JID එක auto save වෙනවා.
//   3. Exempt number check කරන්න: .linkguard status
//
// COMMANDS (Owner only):
//   .linkguard on                 - මේ group එකට protection එක on කරනවා
//   .linkguard off                - මේ group එකේ protection එක off කරනවා
//   .linkguard status             - current setup එක පෙන්නනවා
//   .linkguard allow <number>     - අලුත් exempt number එකක් add කරනවා
//   .linkguard remove <number>    - exempt number එකක් අයින් කරනවා

const fs = require('fs');
const path = require('path');
const { cmd } = require('../command');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'linkguard.json');

// Group එකේ invite link (reference විතරයි — JID එක auto-save වෙන්නේ .linkguard on කරාම)
const REFERENCE_INVITE_LINK = 'https://chat.whatsapp.com/LA8mE566R3U3by8emZAv7E?s=cl&p=a&mlu=4&ilr=4';

const DEFAULT_EXEMPT_NUMBERS = ['94765901096'];

// ============================================
// ===== STORAGE HELPERS =====
// ============================================
function loadData() {
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        if (!fs.existsSync(DATA_FILE)) {
            const initial = { groups: {} };
            fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2));
            return initial;
        }
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch (e) {
        console.error('[LINK-GUARD] load error:', e.message);
        return { groups: {} };
    }
}

function saveData(data) {
    try {
        if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    } catch (e) {
        console.error('[LINK-GUARD] save error:', e.message);
    }
}

function getGroupConfig(data, jid) {
    if (!data.groups[jid]) {
        data.groups[jid] = {
            enabled: false,
            exempt: [...DEFAULT_EXEMPT_NUMBERS],
            inviteLink: REFERENCE_INVITE_LINK
        };
    }
    return data.groups[jid];
}

function cleanNumber(n) {
    return String(n || '').replace(/\D/g, '');
}

// ============================================
// ===== LINK DETECTION =====
// ============================================
const LINK_REGEX = /(https?:\/\/[^\s]+|chat\.whatsapp\.com\/[^\s]+|wa\.me\/[^\s]+|www\.[^\s]+\.[a-z]{2,})/i;

// ============================================
// ===== SETUP / MANAGEMENT COMMAND =====
// ============================================
cmd({
    pattern: 'linkguard',
    desc: 'Setup Link Guard for the current group (Owner only)',
    category: 'owner',
    react: '🔗',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, isGroup, isOwner, sender }) => {
    try {
        if (!isOwner) {
            return reply('🔒 මේ command එක bot owner ට විතරයි.');
        }

        const sub = (args[0] || '').toLowerCase();
        const data = loadData();

        if (!sub || sub === 'status') {
            if (!isGroup) {
                const allGroups = Object.keys(data.groups);
                if (allGroups.length === 0) return reply('ℹ️ දැනට කිසිම group එකක Link Guard on කරලා නෑ.');
                let txt = '🔗 *LINK GUARD — Configured Groups*\n\n';
                allGroups.forEach(jid => {
                    const g = data.groups[jid];
                    txt += `• ${jid}\n  Status: ${g.enabled ? '✅ ON' : '❌ OFF'}\n  Exempt: ${g.exempt.join(', ') || '—'}\n\n`;
                });
                return reply(txt);
            }
            const g = getGroupConfig(data, from);
            return reply(`🔗 *LINK GUARD STATUS (this group)*\n\nStatus: ${g.enabled ? '✅ ON' : '❌ OFF'}\nExempt numbers: ${g.exempt.join(', ') || '—'}\n\nUsage:\n.linkguard on\n.linkguard off\n.linkguard allow <number>\n.linkguard remove <number>`);
        }

        if (sub === 'on' || sub === 'off') {
            if (!isGroup) return reply('❌ මේ command එක group එක ඇතුලේ ඉඳගෙන දාන්න ඕන (protect කරන්න ඕන group එකේ).');
            const g = getGroupConfig(data, from);
            g.enabled = (sub === 'on');
            saveData(data);
            return reply(sub === 'on'
                ? `✅ *Link Guard ON* කළා මේ group එකට.\n\n⚠️ Delete for everyone වැඩ කරන්න බොට් එකට "Admin" දෙන්න මතක තියාගන්න.\n\nExempt numbers: ${g.exempt.join(', ') || '—'}`
                : '❌ *Link Guard OFF* කළා මේ group එකට.');
        }

        if (sub === 'allow' || sub === 'remove') {
            if (!isGroup) return reply('❌ මේ command එක group එක ඇතුලේ ඉඳගෙන දාන්න ඕන.');
            const num = cleanNumber(args[1]);
            if (!num) return reply(`💡 Use: .linkguard ${sub} 94xxxxxxxxx`);
            const g = getGroupConfig(data, from);
            if (sub === 'allow') {
                if (!g.exempt.includes(num)) g.exempt.push(num);
                saveData(data);
                return reply(`✅ ${num} දැන් link exempt list එකේ.\n\nExempt numbers: ${g.exempt.join(', ')}`);
            } else {
                g.exempt = g.exempt.filter(n => n !== num);
                saveData(data);
                return reply(`✅ ${num} exempt list එකෙන් අයින් කළා.\n\nExempt numbers: ${g.exempt.join(', ') || '—'}`);
            }
        }

        return reply('💡 Use:\n.linkguard on\n.linkguard off\n.linkguard status\n.linkguard allow <number>\n.linkguard remove <number>');

    } catch (e) {
        console.error('[LINK-GUARD] command error:', e);
        return reply(`❌ Error: ${e.message}`);
    }
});

// ============================================
// ===== MESSAGE HOOK: AUTO-DELETE LINKS =====
// ============================================
cmd({
    on: 'body'
},
async (conn, mek, m, { from, body, isGroup, sender, senderNumber, isMe, isBotAdmins }) => {
    try {
        if (!isGroup) return;
        if (isMe) return; // bot ම එවපු message deleta කරන්නෙ නෑ
        if (!body) return;

        const data = loadData();
        const g = data.groups[from];
        if (!g || !g.enabled) return; // මේ group එකට protection on කරලා නෑ නම් කිසිම දෙයක් කරන්නෙ නෑ

        if (!LINK_REGEX.test(body)) return;

        const senderClean = cleanNumber(senderNumber || sender);
        if (g.exempt.includes(senderClean)) return; // exempt number → link එවන්න පුළුවන්

        if (!isBotAdmins) {
            console.warn(`[LINK-GUARD] ${from} - bot admin නෑ නිසා delete කරන්න බැරි වුනා`);
            return;
        }

        await conn.sendMessage(from, { delete: mek.key }).catch(() => {});
        await conn.sendMessage(from, {
            text: `🚫 @${senderClean} link/group-link එවන්න බෑ මේ group එකේ. Message remove කළා.`,
            mentions: [sender]
        }).catch(() => {});

    } catch (e) {
        console.error('[LINK-GUARD] hook error:', e);
    }
});
