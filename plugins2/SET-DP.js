// plugins2/SET-DP.js  —  .setdp : bot ගේ Profile Picture එක මාරු කිරීම (Owner Only)
//
// Fixes:
//  • Bot JID එක හදද්දී device number (":5") ඉලක්කම් එක්කම එකතු වුණා → වැරදි JID එකක් → DP set වුණේ නෑ
//  • Baileys වල image library (sharp/jimp) නැති වුණත් වැඩ කරන්න ffmpeg වලින් 640x640 JPEG හදලා raw query එකෙන් යවනවා
//  • Photo එකට reply කරලා .setdp  හෝ  Photo එකක caption එකට .setdp  දෙකම වැඩ
//  • view-once / document (image) photo වලටත් support

const { cmd } = require('../command');
const config = require('../config');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

let baileys = null;
try { baileys = require('@whiskeysockets/baileys'); } catch (_) {}

// දෛනික භාවිතය සටහන් කරගන්නා Object එක
let usageData = { date: new Date().toDateString(), counts: {} };

// ───────────── helpers ─────────────
const digitsOnly = (id) => String(id || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
const normalizeJid = (id) => digitsOnly(id) + '@s.whatsapp.net';

function unwrap(msg) {
    let cur = msg;
    for (let i = 0; i < 6 && cur; i++) {
        if (cur.ephemeralMessage) cur = cur.ephemeralMessage.message;
        else if (cur.viewOnceMessage) cur = cur.viewOnceMessage.message;
        else if (cur.viewOnceMessageV2) cur = cur.viewOnceMessageV2.message;
        else if (cur.viewOnceMessageV2Extension) cur = cur.viewOnceMessageV2Extension.message;
        else if (cur.documentWithCaptionMessage) cur = cur.documentWithCaptionMessage.message;
        else break;
    }
    return cur;
}

// message object එකක ඇතුළේ image එකක් තියෙනවද බලනවා
function findImage(msg) {
    const u = unwrap(msg);
    if (!u || typeof u !== 'object') return null;
    if (u.imageMessage) return { node: u.imageMessage, kind: 'image' };
    if (u.documentMessage && /^image\//i.test(u.documentMessage.mimetype || ''))
        return { node: u.documentMessage, kind: 'document' };
    return null;
}

async function downloadImage(found) {
    if (!baileys || typeof baileys.downloadContentFromMessage !== 'function')
        throw new Error('Baileys download function not available');
    const stream = await baileys.downloadContentFromMessage(found.node, found.kind);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
}

function ffmpegPath() {
    try { const p = require('ffmpeg-static'); if (p) return p; } catch (_) {}
    return 'ffmpeg';
}

// Centre-crop → 640x640 JPEG (WhatsApp profile picture format). null if ffmpeg isn't usable.
async function toSquareJpeg(buf) {
    const id = Date.now() + '-' + Math.random().toString(36).slice(2);
    const inp = path.join(os.tmpdir(), `dp-${id}.in`);
    const out = path.join(os.tmpdir(), `dp-${id}.jpg`);
    try {
        fs.writeFileSync(inp, buf);
        await new Promise((resolve, reject) => {
            execFile(ffmpegPath(),
                ['-y', '-i', inp, '-vf', "crop='min(iw,ih)':'min(iw,ih)',scale=640:640", '-frames:v', '1', '-q:v', '2', out],
                { timeout: 30000 }, (err) => (err ? reject(err) : resolve()));
        });
        const o = fs.readFileSync(out);
        return o.length ? o : null;
    } catch (e) {
        console.error('[setdp] ffmpeg convert failed:', e.message);
        return null;
    } finally {
        try { fs.unlinkSync(inp); } catch (_) {}
        try { fs.unlinkSync(out); } catch (_) {}
    }
}

// 1) Baileys updateProfilePicture   2) fallback: raw iq query (no sharp/jimp needed)
async function applyProfilePicture(conn, jid, img) {
    let firstError;
    try {
        await conn.updateProfilePicture(jid, img);
        return;
    } catch (e) {
        firstError = e;
        console.error('[setdp] updateProfilePicture failed, trying raw query:', e && e.message);
    }
    if (typeof conn.query !== 'function') throw firstError;
    try {
        await conn.query({
            tag: 'iq',
            attrs: { to: '@s.whatsapp.net', type: 'set', xmlns: 'w:profile:picture' },
            content: [{ tag: 'picture', attrs: { type: 'image' }, content: img }]
        });
    } catch (e2) {
        e2.firstError = firstError;
        throw e2;
    }
}

// ───────────── command ─────────────
cmd({
    pattern: "setdp",
    desc: "Bot ගේ Profile Picture එක මාරු කිරීම (Owner Only)",
    category: "owner",
    react: "🖼️",
    filename: __filename
},
async (conn, mek, m, { from, isOwner, reply, sender }) => {
    try {
        // --- 🔒 OWNER CHECK ---
        const userNumber = digitsOnly(sender || m.sender || (m.key && m.key.participant) || from);
        const botNumber = digitsOnly((conn.user && (conn.user.id || conn.user.jid)) || '');
        let ownerNumbers = [];
        if (Array.isArray(config.OWNER_NUMBERS)) ownerNumbers = config.OWNER_NUMBERS.map(digitsOnly);
        else if (config.OWNER_NUMBERS) ownerNumbers = String(config.OWNER_NUMBERS).split(',').map(digitsOnly);
        else if (config.OWNER_NUMBER) ownerNumbers = [digitsOnly(config.OWNER_NUMBER)];

        const isActualOwner = isOwner === true || (userNumber && (userNumber === botNumber || ownerNumbers.includes(userNumber)));
        if (!isActualOwner) {
            return reply("🚫 *අවසර නැත!* මෙම Command එක පාවිච්චි කිරීමට හැකියාව ඇත්තේ Bot Owner ට පමණි.");
        }

        // --- 📊 DAILY LIMIT ---
        const maxLimit = parseInt(config.MAX_DP_CHANGES) || 5;
        const today = new Date().toDateString();
        if (usageData.date !== today) { usageData.date = today; usageData.counts = {}; }
        const key = userNumber || 'owner';
        const currentCount = usageData.counts[key] || 0;
        if (currentCount >= maxLimit) {
            return reply(`⚠️ *අනතුරු ඇඟවීමයි!*\n\nඔබ අද දිනට ලබා දී ඇති උපරිම වාර ${maxLimit} සම්පූර්ණ කර ඇත. කරුණාකර හෙට නැවත උත්සාහ කරන්න.`);
        }

        // --- 🖼️ IMAGE DETECTION: replied photo first, else the message's own photo (caption .setdp) ---
        const quotedRaw = (m.msg && m.msg.contextInfo && m.msg.contextInfo.quotedMessage) || m.quoted || null;
        let found = quotedRaw ? findImage(quotedRaw) : null;
        if (!found) found = findImage(m.message);

        if (!found) {
            return reply(quotedRaw
                ? "❌ *ඔබ Reply කර ඇත්තේ Photo එකකට නොවේ. කරුණාකර Photo එකකට Reply කරන්න!*"
                : "❌ *Profile Picture එකට දාන්න ඕන Photo එකට Reply කරලා .setdp කියලා type කරන්න!*\n\n💡 නැත්නම් Photo එකක් එවලා caption එකට *.setdp* ලියන්නත් පුළුවන්.");
        }

        await reply("⏳ *Profile Picture එක Update වෙමින් පවතී...*");

        // --- 📥 DOWNLOAD ---
        let original;
        try { original = await downloadImage(found); } catch (e) {
            console.error('[setdp] download failed:', e.message);
        }
        if (!original || !Buffer.isBuffer(original) || original.length < 100) {
            return reply("❌ *Photo එක download කිරීමට නොහැකි විය. කරුණාකර වෙනත් Photo එකක් උත්සාහ කරන්න.*");
        }

        // --- 🔄 CONVERT + UPDATE ---
        const img = (await toSquareJpeg(original)) || original;
        const botJid = normalizeJid(conn.user && conn.user.id); // device number (":5") ඉවත් කරලා

        await applyProfilePicture(conn, botJid, img);

        usageData.counts[key] = currentCount + 1;
        const remaining = maxLimit - usageData.counts[key];
        return reply(`✅ *Bot ගේ Profile Picture එක සාර්ථකව මාරු කළා!*\n\n📊 *අද දිනට ඉතිරිව ඇති වාර ගණන:* ${remaining}`);

    } catch (e) {
        console.error("[setdp Error]", e);
        const msg = String((e && e.message) || e);
        const hint = /image processing|sharp|jimp/i.test(msg + ((e && e.firstError && e.firstError.message) || ''))
            ? "\n\n💡 Server එකේ *ffmpeg* / *sharp* නැතිවෙන්න පුළුවන්. `npm i sharp` දාලා බලන්න."
            : "";
        return reply(`❌ *Profile Picture එක මාරු කිරීමේදී දෝෂයක් ආවා:* ${msg}${hint}`);
    }
});
