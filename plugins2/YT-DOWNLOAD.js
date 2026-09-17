// plugins/ytdl.js

const { cmd } = require('../command');
const ytdl = require('@distube/ytdl-core');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const DEFAULT_VIDEO_ITAG_QUALITY = '18'; // 360p mp4 (video+audio combined)
const MAX_WHATSAPP_SIZE = 100 * 1024 * 1024; // 100MB

// ============================================
// ===== STYLISH FONT HELPER (Small Caps) =====
// ============================================
const SMALL_CAPS_MAP = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ',
    i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ',
    q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x',
    y: 'ʏ', z: 'ᴢ'
};

function sc(text) {
    return String(text)
        .toLowerCase()
        .split('')
        .map(ch => SMALL_CAPS_MAP[ch] || ch)
        .join('');
}

// ============================================
// ===== MAIN COMMAND: .ytdl =====
// ============================================

cmd({
    pattern: 'ytdl',
    desc: 'Download YouTube videos & audio directly to WhatsApp',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== No URL =====
        if (!query) {
            return reply(`📥 *ʏᴏᴜᴛᴜʙᴇ ᴅᴏᴡɴʟᴏᴀᴅᴇʀ*

ᴜꜱᴀɢᴇ:
${prefix}ytdl <ʏᴏᴜᴛᴜʙᴇ ᴜʀʟ>
${prefix}ytdl <ʏᴏᴜᴛᴜʙᴇ ᴜʀʟ> audio

ᴇxᴀᴍᴘʟᴇꜱ:
${prefix}ytdl https://youtu.be/M7y9sIvMGjw
${prefix}ytdl https://youtu.be/M7y9sIvMGjw audio

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

        // ===== Parse arguments =====
        let url = query;
        let type = 'video'; // default

        if (/ (audio|mp3)$/i.test(query)) {
            type = 'audio';
            url = query.replace(/ (audio|mp3)$/i, '').trim();
        }

        // ===== Validate YouTube URL =====
        if (!ytdl.validateURL(url)) {
            return reply(`❌ *ɪɴᴠᴀʟɪᴅ ʏᴏᴜᴛᴜʙᴇ ᴜʀʟ*

ᴘʟᴇᴀꜱᴇ ᴘʀᴏᴠɪᴅᴇ ᴀ ᴠᴀʟɪᴅ ʏᴏᴜᴛᴜʙᴇ ʟɪɴᴋ.

ᴇxᴀᴍᴘʟᴇ:
${prefix}ytdl https://youtu.be/M7y9sIvMGjw`);
        }

        await conn.sendPresenceUpdate('composing', from);
        const loading = await reply(`⏳ *ꜰᴇᴛᴄʜɪɴɢ ᴠɪᴅᴇᴏ ᴅᴇᴛᴀɪʟꜱ...*`);

        try {
            // ===== Fetch video info (from this bot's own IP) =====
            const info = await ytdl.getInfo(url);
            const title = info.videoDetails.title;
            const durationSec = Number(info.videoDetails.lengthSeconds || 0);
            const duration = `${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')}`;

            // ===== Pick the right format =====
            let format;
            if (type === 'audio') {
                format = ytdl.chooseFormat(info.formats, { quality: 'highestaudio', filter: 'audioonly' });
            } else {
                format = info.formats.find(f => f.itag === Number(DEFAULT_VIDEO_ITAG_QUALITY))
                    || ytdl.chooseFormat(info.formats, { quality: 'highest', filter: 'audioandvideo' });
            }

            if (!format) {
                throw new Error('No downloadable format found for this video.');
            }

            const approxSize = Number(format.contentLength) || 0;
            if (approxSize > MAX_WHATSAPP_SIZE) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`⚠️ *ꜰɪʟᴇ ᴛᴏᴏ ʟᴀʀɢᴇ*

📌 *ᴛɪᴛʟᴇ:* ${title}
📦 *ꜱɪᴢᴇ:* ${formatFileSize(approxSize)}

ᴛʜɪꜱ ᴠɪᴅᴇᴏ ɪꜱ ʟᴀʀɢᴇʀ ᴛʜᴀɴ 100ᴍʙ (ᴡʜᴀᴛꜱᴀᴘᴘ ʟɪᴍɪᴛ). ᴛʀʏ ᴀ ꜱʜᴏʀᴛᴇʀ ᴠɪᴅᴇᴏ ᴏʀ ᴀᴜᴅɪᴏ.
⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
            }

            // ===== Update loading message =====
            await conn.sendMessage(from, {
                text: `📥 *ᴅᴏᴡɴʟᴏᴀᴅɪɴɢ...*\n📌 ${title}`,
                edit: loading.key
            }).catch(() => {});

            // ===== Download the file into memory =====
            const fileBuffer = await streamToBuffer(ytdl.downloadFromInfo(info, { format }));
            const fileSize = fileBuffer.length;

            // ===== Send media =====
            const caption = `✅ *ᴅᴏᴡɴʟᴏᴀᴅᴇᴅ!*

📌 *ᴛɪᴛʟᴇ:* ${title}
⏱️ *ᴅᴜʀᴀᴛɪᴏɴ:* ${duration}
📦 *ꜱɪᴢᴇ:* ${formatFileSize(fileSize)}

⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`;

            if (type === 'audio') {
                await conn.sendMessage(from, {
                    audio: fileBuffer,
                    mimetype: 'audio/mp4',
                    caption
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    video: fileBuffer,
                    caption
                }, { quoted: mek });
            }

            // ===== Delete loading message =====
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ YouTube Download Error:', error);

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            return reply(`❌ *ᴅᴏᴡɴʟᴏᴀᴅ ꜰᴀɪʟᴇᴅ*

${error.message}

ᴘʟᴇᴀꜱᴇ ᴛʀʏ ᴀɢᴀɪɴ ᴏʀ ᴜꜱᴇ ᴀ ᴅɪꜰꜰᴇʀᴇɴᴛ ᴠɪᴅᴇᴏ.
⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ`);
        }

    } catch (error) {
        console.error('❌ YTDL ERROR:', error);
        return reply(`❌ *ᴇʀʀᴏʀ:* ${error.message}`);
    }
});

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function streamToBuffer(stream) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let total = 0;

        stream.on('data', (chunk) => {
            total += chunk.length;
            if (total > MAX_WHATSAPP_SIZE + (10 * 1024 * 1024)) {
                stream.destroy();
                reject(new Error('File exceeded the maximum allowed size while downloading.'));
                return;
            }
            chunks.push(chunk);
        });
        stream.on('end', () => resolve(Buffer.concat(chunks)));
        stream.on('error', (err) => reject(new Error(`Download failed: ${err.message}`)));
    });
}

function formatFileSize(bytes) {
    if (!bytes) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

