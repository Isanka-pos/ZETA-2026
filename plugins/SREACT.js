// plugins/SREACT.js — 🎭 Sticker Reaction (@dnuzi/baileys)
const { cmd } = require('../command');
const fs = require('fs');
const path = require('path');

let baileys;
try { baileys = require('@whiskeysockets/baileys'); }
catch { baileys = require('@dnuzi/baileys'); }

const { prepareWAMessageMedia, downloadContentFromMessage } = baileys;

// ============================================
// ===== CONFIG =====
// ============================================
const DIR = path.join(__dirname, '..', 'data', 'sreact');
const COOLDOWN_MS = 5000;
const CACHE_MS = 60 * 60 * 1000;

// Default sticker (the media URL inside may already be expired — use ".sreact set" to save your own)
const b64 = (s) => Buffer.from(s, 'base64');
const DEFAULT_STICKER = () => ({
    url: 'https://mmg.whatsapp.net/v/t62.15575-24/818766779_1129097639778153_6590267083545743956_n.enc?ccb=11-4&oh=01_Q5Aa5gHNe2HdbLE-cWkJXND2kbQ-dPCK_OUE8yMZftwYLe7BsQ&oe=6ADAC196&_nc_sid=5e03e0&mms3=true',
    fileSha256: b64('Uoa2mnXeustnlPHuKU4SBDRzKn/Tfi7Yn8zDAbYCnos='),
    fileEncSha256: b64('L2lSGKLAk7SXkVhBHuNwy2gyET1OhAcR8O7hTmFx0Ss='),
    mediaKey: b64('rsI+FYArjYdzSdlGH4R6G5OUviYNZmBrFvoAitAlI7U='),
    mimetype: 'application/was',
    directPath: '/v/t62.15575-24/818766779_1129097639778153_6590267083545743956_n.enc?ccb=11-4&oh=01_Q5Aa5gHNe2HdbLE-cWkJXND2kbQ-dPCK_OUE8yMZftwYLe7BsQ&oe=6ADAC196&_nc_sid=5e03e0',
    isLottie: true
});

const cache = new Map();     // botId -> { at, msg }
const lastUse = new Map();   // sender -> timestamp

// ============================================
// ===== HELPERS =====
// ============================================
const digits = (j) => String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
const botId = (conn) => digits(conn?.user?.id) || 'bot';

function files(id) {
    return { bin: path.join(DIR, `${id}.bin`), meta: path.join(DIR, `${id}.json`) };
}

function unwrap(msg) {
    let c = msg || {};
    for (let i = 0; i < 5; i++) {
        const inner =
            c.ephemeralMessage?.message ||
            c.viewOnceMessage?.message ||
            c.viewOnceMessageV2?.message ||
            c.documentWithCaptionMessage?.message;
        if (!inner) break;
        c = inner;
    }
    return c;
}

// Finds the replied-to message info
function getQuoted(conn, mek, from) {
    const content = unwrap(mek?.message);
    const type = Object.keys(content).find(k => content[k]?.contextInfo);
    const ctx = type ? content[type].contextInfo : null;
    if (!ctx?.stanzaId) return null;

    const isGroup = String(from).endsWith('@g.us');
    const fromMe = !!digits(conn?.user?.id) && digits(ctx.participant) === digits(conn.user.id);

    const key = { remoteJid: from, id: ctx.stanzaId, fromMe };
    if (isGroup && ctx.participant) key.participant = ctx.participant;

    return { key, message: ctx.quotedMessage ? unwrap(ctx.quotedMessage) : null };
}

async function downloadBuffer(stickerMessage) {
    const stream = await downloadContentFromMessage(stickerMessage, 'sticker');
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return Buffer.concat(chunks);
}

// Returns the stickerMessage payload to send (custom sticker re-uploaded fresh, or the default)
async function buildSticker(conn, from) {
    const id = botId(conn);
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.msg;

    const f = files(id);
    let msg;

    if (fs.existsSync(f.bin) && fs.existsSync(f.meta)) {
        const meta = JSON.parse(fs.readFileSync(f.meta, 'utf8'));
        const buffer = fs.readFileSync(f.bin);

        if (typeof conn.waUploadToServer !== 'function') {
            throw new Error('Media upload is not available on this connection.');
        }

        const prepared = await prepareWAMessageMedia(
            { sticker: buffer, mimetype: meta.mimetype, isAnimated: !!meta.isAnimated },
            { upload: conn.waUploadToServer, logger: conn.logger || console, options: {}, jid: from }
        );
        if (!prepared?.stickerMessage) throw new Error('Failed to prepare the sticker.');

        msg = { ...prepared.stickerMessage };
        if (meta.isLottie) msg.isLottie = true;
    } else {
        msg = DEFAULT_STICKER();
    }

    cache.set(id, { at: Date.now(), msg });
    return msg;
}

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'sreact',
    desc: 'React to a message with a sticker (reply to a message)',
    category: 'fun',
    filename: __filename
}, async (conn, mek, m, { from, sender, q = '', reply, isOwner }) => {
    try {
        const sub = String(q || '').trim().toLowerCase();
        const id = botId(conn);

        // ---- .sreact set (reply to a sticker) ----
        if (sub === 'set') {
            if (!isOwner) return reply('⛔ Owner only.');

            const quoted = getQuoted(conn, mek, from);
            const sticker = quoted?.message?.stickerMessage;
            if (!sticker) return reply('❌ Reply to a *sticker* with *.sreact set*');

            const buffer = await downloadBuffer(sticker);
            if (!buffer.length) throw new Error('Failed to download the sticker.');

            const mimetype = sticker.mimetype || 'image/webp';
            const meta = {
                mimetype,
                isAnimated: !!sticker.isAnimated,
                isLottie: !!sticker.isLottie || mimetype === 'application/was'
            };

            fs.mkdirSync(DIR, { recursive: true });
            const f = files(id);
            fs.writeFileSync(f.bin, buffer);
            fs.writeFileSync(f.meta, JSON.stringify(meta));
            cache.delete(id);

            return reply(`✅ Reaction sticker saved${meta.isLottie ? ' (animated Lottie)' : ''}.\nUse *.sreact* while replying to any message.`);
        }

        // ---- .sreact reset ----
        if (sub === 'reset') {
            if (!isOwner) return reply('⛔ Owner only.');
            const f = files(id);
            for (const p of [f.bin, f.meta]) { try { fs.unlinkSync(p); } catch {} }
            cache.delete(id);
            return reply('🗑️ Custom sticker removed. Default sticker will be used.');
        }

        // ---- .sreact (reply to a message) ----
        const now = Date.now();
        const who = digits(sender) || from;
        if (now - (lastUse.get(who) || 0) < COOLDOWN_MS) return;
        lastUse.set(who, now);
        if (lastUse.size > 500) lastUse.delete(lastUse.keys().next().value);

        const target = getQuoted(conn, mek, from);
        if (!target) return reply('↩️ Reply to a message with *.sreact* to react with a sticker.');

        const stickerMessage = await buildSticker(conn, from);

        await conn.relayMessage(
            from,
            {
                messageContextInfo: {
                    messageAssociation: {
                        associationType: 11,
                        parentMessageKey: target.key
                    }
                },
                stickerMessage
            },
            {}
        );
    } catch (err) {
        console.error('[sreact] error:', err);
        return reply(`❌ Sticker reaction failed: ${err?.message || err}`);
    }
});
