// plugins2/VOID-TOOLS.js
// @sasa-dev/void-baileys feature pack:
//   .mem        → sock.memoryStats() + process memory (owner only)
//   .savemedia  → reply to a big media msg; streamed to disk with sock.saveMedia(), sent back, file deleted
const fs = require('fs-extra');
const path = require('path');
const { cmd } = require('../command');
const config = require('../config');

const DL_DIR = path.join(process.cwd(), 'downloads');
const mb = (n) => (n / 1024 / 1024).toFixed(1) + ' MB';

// ───────── .mem ─────────
cmd({
    pattern: 'mem',
    alias: ['', ''],
    desc: 'Show bot memory usage (owner)',
    category: 'hide',
    dontAddCommandList: true,   // hidden from every menu
    react: '🧠',
    filename: __filename
}, async (conn, mek, m, { reply, isOwner }) => {
    if (!isOwner) return reply('❌ *Owner only*');
    try {
        const p = process.memoryUsage();
        let lib = 'n/a (memoryStats not available in this build)';
        if (typeof conn.memoryStats === 'function') {
            const s = await conn.memoryStats();
            lib = '```' + JSON.stringify(s, null, 2) + '```';
        }
        await reply(
            `🧠 *MEMORY*\n\n` +
            `• RSS: ${mb(p.rss)}\n• Heap: ${mb(p.heapUsed)} / ${mb(p.heapTotal)}\n• External: ${mb(p.external)}\n\n` +
            `📦 *void-baileys*\n${lib}`
        );
    } catch (e) { reply('❌ ' + e.message); }
});

// ───────── .savemedia ─────────
cmd({
    pattern: 'savemedia',
    alias: ['', ''],
    desc: 'Reply to a media message — big files stream to disk instead of RAM (owner)',
    category: 'hide',
    dontAddCommandList: true,   // hidden from every menu
    react: '💾',
    filename: __filename
}, async (conn, mek, m, { from, reply, isOwner }) => {
    if (!isOwner) return reply('❌ *Owner only*');
    const q = m.quoted;
    if (!q || !/(image|video|audio|document|sticker)Message/.test(q.type || ''))
        return reply('⚠️ Image / video / audio / document / sticker message ekakata *reply* karala .savemedia kiyala danna.');
    if (typeof conn.saveMedia !== 'function')
        return reply('❌ Me baileys version eke saveMedia() nææ.');

    await fs.ensureDir(DL_DIR);
    const base = path.join(DL_DIR, `${Date.now()}`);
    let saved;
    try {
        await reply('⏳ Saving to disk...');
        saved = await conn.saveMedia(q.fakeObj, base);
        const file = saved.path || base;
        const bytes = saved.bytes || (await fs.stat(file)).size;
        const mime = q.msg?.mimetype || 'application/octet-stream';
        const name = q.msg?.fileName || path.basename(file);

        const type = q.type;
        const content =
            type === 'imageMessage'    ? { image: { url: file } } :
            type === 'videoMessage'    ? { video: { url: file }, mimetype: mime } :
            type === 'audioMessage'    ? { audio: { url: file }, mimetype: mime } :
            type === 'stickerMessage'  ? { sticker: { url: file } } :
                                         { document: { url: file }, mimetype: mime, fileName: name };
        await conn.sendMessage(from, content, { quoted: mek });
        await reply(`✅ Saved & sent — ${mb(bytes)}`);
    } catch (e) {
        console.error('[savemedia]', e);
        reply('❌ ' + e.message);
    } finally {
        // always clean up the temp file
        for (const f of [saved && saved.path, base]) { if (f) fs.remove(f).catch(() => {}); }
    }
});

// .autocall on/off now lives in the settings system (plugins/SETTING.js → AUTO_ANSWER_CALLS,
// applied by global.syncAutoCalls in pair.js).
