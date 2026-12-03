// plugins2/SVOICE.js  —  🎙️ VOICE / MUSIC → VOICE STICKER
//
//   Reply to a voice note / audio / song (or a video) with:
//     .svoice                 → animated waveform sticker + the audio inside it (first 5s)
//     .svoice 30              → start from second 30 (good for songs)
//     .svoice 30 logo         → static sticker with the bot logo (smaller file)
//     .svoice wave            → waveform (default)
//   Aliases: .vsticker  .a2s  .voicesticker
//
// The audio is embedded in the sticker (same method as plugins/SAUDIO.js).
// If the installed baileys cannot send audio stickers, it falls back to
// sticker + voice note automatically.

const { cmd } = require('../command');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

let baileys;
try { baileys = require('baileys'); } catch { baileys = require('@whiskeysockets/baileys'); }
const { proto, prepareWAMessageMedia, downloadMediaMessage, downloadContentFromMessage } = baileys;

// ───── config ─────
const SOUND_SECONDS = 5;                    // audio length inside the sticker
const MAX_STICKER_BYTES = 500000;
const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const MAX_PARALLEL = 2;
const LOGO = path.join(__dirname, '..', 'assets', 'logo.jpg');
const WAVE_COLORS = '0x25D366|0xFFFFFF';

let running = 0;
let protoPatched = false;
let encoder = 'libwebp_anim';

function ffmpegBin() {
    if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
    try { const p = require('ffmpeg-static'); if (p && fs.existsSync(p)) return p; } catch {}
    return 'ffmpeg';
}
function ffprobeBin() {
    if (process.env.FFPROBE_PATH) return process.env.FFPROBE_PATH;
    try { const p = require('ffprobe-static'); if (p && p.path && fs.existsSync(p.path)) return p.path; } catch {}
    return 'ffprobe';
}

function run(bin, args, timeoutMs = 120000) {
    return new Promise((resolve, reject) => {
        let done = false, err = '';
        const child = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
        const fin = (e) => { if (done) return; done = true; clearTimeout(t); e ? reject(e) : resolve(); };
        const t = setTimeout(() => { try { child.kill('SIGKILL'); } catch {} fin(new Error('Media process took too long.')); }, timeoutMs);
        child.stderr.on('data', (c) => { err = (err + c).slice(-8000); });
        child.on('error', (e) => fin(e.code === 'ENOENT' ? new Error(`${path.basename(bin)} not found (install ffmpeg-static).`) : e));
        child.on('close', (code) => code === 0 ? fin() : fin(new Error(err.trim().split('\n').slice(-3).join(' | ') || `ffmpeg failed (${code})`)));
    });
}

function probe(file, args) {
    return new Promise((resolve) => {
        let out = '';
        const c = spawn(ffprobeBin(), ['-v', 'error', ...args, file], { stdio: ['ignore', 'pipe', 'ignore'] });
        c.stdout.on('data', (d) => { out += d; });
        c.on('error', () => resolve(null));
        c.on('close', (code) => resolve(code === 0 ? out.trim() : null));
    });
}

async function hasAudio(file) {
    const r = await probe(file, ['-select_streams', 'a:0', '-show_entries', 'stream=codec_type', '-of', 'default=nw=1:nk=1']);
    return r === null ? null : r.split('\n').includes('audio');
}
async function fileDuration(file) {
    const r = await probe(file, ['-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1']);
    const d = parseFloat(r || '');
    return Number.isFinite(d) && d > 0 ? d : SOUND_SECONDS;
}

// ───── conversion ─────
function audioArgs(input, output, start) {
    return ['-y', '-hide_banner', '-loglevel', 'error',
        '-ss', String(start), '-t', String(SOUND_SECONDS), '-i', input,
        '-vn', '-map', '0:a:0', '-ac', '1', '-ar', '48000',
        '-c:a', 'libopus', '-b:a', '64k', '-application', 'voip', '-f', 'ogg', output];
}

function waveArgs(audioFile, output, quality, fps, enc) {
    return ['-y', '-hide_banner', '-loglevel', 'error', '-i', audioFile,
        '-filter_complex', `[0:a]showwaves=s=512x512:mode=cline:rate=${fps}:colors=${WAVE_COLORS},format=rgba[v]`,
        '-map', '[v]', '-t', String(SOUND_SECONDS),
        '-c:v', enc, '-lossless', '0', '-quality', String(quality), '-loop', '0', '-f', 'webp', output];
}

function logoArgs(output, quality) {
    return ['-y', '-hide_banner', '-loglevel', 'error', '-i', LOGO,
        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
        '-frames:v', '1', '-c:v', 'libwebp', '-lossless', '0', '-quality', String(quality), '-f', 'webp', output];
}

async function makeWave(audioFile, output) {
    const attempts = [[45, 10], [30, 8], [20, 6], [10, 6]];
    let size = 0;
    for (const [q, fps] of attempts) {
        try { await run(ffmpegBin(), waveArgs(audioFile, output, q, fps, encoder)); }
        catch (e) {
            if (encoder === 'libwebp_anim' && /unknown encoder|libwebp_anim/i.test(e.message)) {
                encoder = 'libwebp';
                await run(ffmpegBin(), waveArgs(audioFile, output, q, fps, encoder));
            } else throw e;
        }
        size = fs.statSync(output).size;
        if (size <= MAX_STICKER_BYTES) return fs.readFileSync(output);
    }
    throw new Error(`Sticker is still ${Math.ceil(size / 1024)} KB (max 500 KB).`);
}

async function makeLogo(output) {
    for (const q of [80, 60, 40, 25]) {
        await run(ffmpegBin(), logoArgs(output, q));
        if (fs.statSync(output).size <= MAX_STICKER_BYTES) return fs.readFileSync(output);
    }
    throw new Error('Logo sticker too big.');
}

// ───── embedded-audio sticker (same patch as SAUDIO) ─────
function ensureStickerAudioPatch() {
    if (protoPatched) return;
    const StickerMessage = proto?.Message?.StickerMessage;
    const AudioMessage = proto?.Message?.AudioMessage;
    const Message = proto?.Message;
    if (!StickerMessage || !AudioMessage) throw new Error('This Baileys version does not support audio stickers.');

    const nativeEncode = String(StickerMessage.encode);
    const nativeAudio = nativeEncode.includes('audioMessage');
    const nativePremium = nativeEncode.includes('premium');
    const nativeEmojis = nativeEncode.includes('emojis');
    const already = StickerMessage.__stickerAudioPatched || StickerMessage.__svoicePatched;

    if ((!nativeAudio || !nativePremium || !nativeEmojis) && !already) {
        const origFrom = StickerMessage.fromObject;
        StickerMessage.fromObject = function (data) {
            const m = origFrom.call(this, data);
            if (data) {
                if (data.audioMessage != null) m.audioMessage = data.audioMessage instanceof AudioMessage ? data.audioMessage : AudioMessage.fromObject(data.audioMessage);
                if (data.premium != null) m.premium = data.premium | 0;
                if (data.emojis != null) m.emojis = String(data.emojis);
            }
            return m;
        };
        const origEnc = StickerMessage.encode;
        StickerMessage.encode = function (message, writer) {
            const out = origEnc.call(this, message, writer);
            if (!message) return out;
            const has = (k) => message[k] != null && Object.prototype.hasOwnProperty.call(message, k);
            if (!nativePremium && has('premium')) out.uint32(192).int32(message.premium);
            if (!nativeEmojis && has('emojis')) out.uint32(202).string(message.emojis);
            if (!nativeAudio && has('audioMessage')) AudioMessage.encode(message.audioMessage, out.uint32(210).fork()).ldelim();
            return out;
        };
        StickerMessage.__stickerAudioPatched = true;
        StickerMessage.__svoicePatched = true;
    }

    const hasWrapper = !!Message && ('audioStickerMessage' in Message.prototype || String(Message.encode).includes('audioStickerMessage'));
    const msgPatched = Message?.__stickerAudioPatched || Message?.__svoicePatched;
    if (Message?.FutureProofMessage && !hasWrapper && !msgPatched) {
        const inner = new WeakSet();
        const origEnc = Message.encode;
        Message.encode = function (message, writer) {
            if (!message || inner.has(message)) return origEnc.call(this, message, writer);
            const st = message.stickerMessage;
            const hasAud = st && st.audioMessage != null && Object.prototype.hasOwnProperty.call(st, 'audioMessage');
            if (!hasAud) return origEnc.call(this, message, writer);
            if (st.premium == null) st.premium = 0;
            let out;
            delete message.stickerMessage;
            try { out = origEnc.call(this, message, writer); } finally { message.stickerMessage = st; }
            const wrap = { stickerMessage: st };
            inner.add(wrap);
            Message.FutureProofMessage.encode({ message: wrap }, out.uint32(1074).fork()).ldelim();
            return out;
        };
        Message.__stickerAudioPatched = true;
        Message.__svoicePatched = true;
    }
    protoPatched = true;
}

const clampSec = (s) => Math.max(1, Math.min(SOUND_SECONDS, Math.round(s || SOUND_SECONDS)));

async function prepareStickerAudio(conn, chat, audioBuffer, seconds) {
    if (typeof conn.waUploadToServer !== 'function') throw new Error('Media upload is not available.');
    const prepared = await prepareWAMessageMedia(
        { audio: audioBuffer, ptt: false, seconds: clampSec(seconds), mimetype: 'audio/ogg; codecs=opus' },
        { upload: conn.waUploadToServer, logger: conn.logger || console, options: {}, jid: chat }
    );
    if (!prepared?.audioMessage) throw new Error('Failed to prepare sticker audio.');
    return prepared.audioMessage;
}

// ───── find the replied audio ─────
function unwrap(msg) {
    let c = msg || {};
    for (let i = 0; i < 5; i++) {
        const n = c.ephemeralMessage?.message || c.viewOnceMessage?.message || c.viewOnceMessageV2?.message ||
            c.viewOnceMessageV2Extension?.message || c.documentWithCaptionMessage?.message;
        if (!n) break;
        c = n;
    }
    return c;
}
function pickAudio(c) {
    if (c?.audioMessage) return { audioMessage: c.audioMessage };
    if (c?.videoMessage) return { videoMessage: c.videoMessage };
    const d = c?.documentMessage;
    if (d && /^(audio|video)\//i.test(String(d.mimetype || ''))) return { documentMessage: d };
    return null;
}
function fromFramework(m) {
    // lib/msg.js: m.quoted.msg is the real audio/video/document node of the replied message
    const q = m && m.quoted;
    if (!q || typeof q !== 'object') return null;
    const t = q.type || '';
    const node = q.msg || q[t];
    if (!node) return null;
    if (t === 'audioMessage') return { audioMessage: node };
    if (t === 'videoMessage') return { videoMessage: node };
    if (t === 'documentMessage' && /^(audio|video)\//i.test(String(node.mimetype || ''))) return { documentMessage: node };
    return pickAudio(unwrap(q));
}

// download with the SAME method lib/msg.js uses (works with url OR directPath), then fall back
async function fetchMedia(conn, target) {
    const kind = target.message.audioMessage ? 'audio' : target.message.videoMessage ? 'video' : 'document';
    const node = target.message.audioMessage || target.message.videoMessage || target.message.documentMessage;
    let lastErr;
    try {
        if (!node.url && !node.directPath) throw new Error('No valid media URL or directPath present in message');
        const stream = await downloadContentFromMessage(node, kind);
        const chunks = [];
        let size = 0;
        for await (const c of stream) {
            size += c.length;
            if (size > MAX_INPUT_BYTES) throw new Error('File too large.');
            chunks.push(c);
        }
        const b = Buffer.concat(chunks);
        if (b.length) return b;
    } catch (e) { lastErr = e; }
    try {
        const b = await downloadMediaMessage(target, 'buffer', {}, { logger: conn.logger || console, reuploadRequest: conn.updateMediaMessage });
        if (Buffer.isBuffer(b) && b.length) return b;
    } catch (e) { lastErr = e; }
    if (/No valid media URL|directPath/i.test(String(lastErr && lastErr.message))) {
        throw new Error('WhatsApp did not include the audio file in the reply. Forward the voice note / song to this chat again, then reply to that new copy with the command.');
    }
    throw lastErr || new Error('Failed to download the audio.');
}

function findTarget(conn, mek, from, m) {
    const content = unwrap(mek?.message);
    const direct = pickAudio(content);
    if (direct) return { key: mek.key, message: direct };
    const type = Object.keys(content).find(k => content[k]?.contextInfo);
    const ctx = type ? content[type].contextInfo : null;
    if (ctx?.quotedMessage) {
        const q = pickAudio(unwrap(ctx.quotedMessage));
        if (q) {
            const me = String(conn?.user?.id || '').split(':')[0].split('@')[0];
            const part = String(ctx.participant || '').split(':')[0].split('@')[0];
            return { key: { remoteJid: from, id: ctx.stanzaId, fromMe: !!me && me === part, participant: ctx.participant }, message: q };
        }
    }
    const fw = fromFramework(m);
    if (fw) return { key: { remoteJid: from, id: m.quoted.id, fromMe: !!m.quoted.fromMe, participant: m.quoted.sender }, message: fw };
    return null;
}

// ───── command ─────
cmd({
    pattern: 'svoice',
    alias: ['vsticker', 'a2s', 'voicesticker', 'audiosticker'],
    desc: '🎙️ Voice note / music → sticker with sound',
    category: 'convert',
    filename: __filename
}, async (conn, mek, m, { from, reply, q, prefix = '.', command = 'svoice' }) => {
    const react = (t) => conn.sendMessage(from, { react: { text: t, key: mek.key } }).catch(() => {});

    const target = findTarget(conn, mek, from, m);
    if (!target) {
        return reply(
            `🎙️ *VOICE STICKER*\n\nReply to a voice note / song with:\n` +
            `• *${prefix}${command}*  → waveform sticker (first ${SOUND_SECONDS}s)\n` +
            `• *${prefix}${command} 30*  → start from second 30\n` +
            `• *${prefix}${command} 30 logo*  → bot logo sticker`
        );
    }
    if (running >= MAX_PARALLEL) return reply('⏳ Busy, try again in a moment.');

    const args = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    const startArg = args.find(a => /^\d+(\.\d+)?$/.test(a));
    const start = Math.min(Math.max(parseFloat(startArg || '0'), 0), 3600);
    const useLogo = args.includes('logo') && fs.existsSync(LOGO);

    const declared = Number(target.message.audioMessage?.fileLength || target.message.videoMessage?.fileLength || target.message.documentMessage?.fileLength || 0);
    if (declared > MAX_INPUT_BYTES) return reply(`❌ File too large (max ${Math.round(MAX_INPUT_BYTES / 1048576)} MB).`);

    running++;
    let dir = null;
    try {
        await react('⏳');
        const buf = await fetchMedia(conn, target);
        if (buf.length > MAX_INPUT_BYTES) throw new Error('File too large.');

        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'svoice-'));
        const input = path.join(dir, 'input.bin');
        const audioOut = path.join(dir, 'audio.ogg');
        fs.writeFileSync(input, buf);

        if ((await hasAudio(input)) === false) throw new Error('No audio track found.');
        const total = await fileDuration(input);
        if (start >= total) throw new Error(`Start (${start}s) is past the end of the audio (${Math.floor(total)}s).`);

        await run(ffmpegBin(), audioArgs(input, audioOut, start));
        const audioBuffer = fs.readFileSync(audioOut);
        const seconds = Math.min(SOUND_SECONDS, total - start);

        const sticker = useLogo ? await makeLogo(path.join(dir, 's.webp')) : await makeWave(audioOut, path.join(dir, 's.webp'));
        const animated = !useLogo;

        let embedded = false;
        try {
            const audioMessage = await prepareStickerAudio(conn, from, audioBuffer, seconds);
            ensureStickerAudioPatch();
            await conn.sendMessage(from, { sticker, isAnimated: animated, width: 512, height: 512, premium: 0, emojis: '🎙️', audioMessage }, { quoted: mek });
            embedded = true;
        } catch (e) {
            console.error('[svoice] embedded send failed:', e?.message || e);
        }
        if (!embedded) {
            await conn.sendMessage(from, { sticker, isAnimated: animated, width: 512, height: 512 }, { quoted: mek });
            await conn.sendMessage(from, { audio: audioBuffer, ptt: true, seconds: clampSec(seconds), mimetype: 'audio/ogg; codecs=opus' }, { quoted: mek });
            await reply('ℹ️ Audio stickers are not supported by this baileys build, so I sent the sticker + a voice note.');
        }
        await react('✅');
    } catch (err) {
        console.error('[svoice] error:', err);
        await react('❌');
        await reply(`❌ Voice sticker failed: ${err?.message || err}`);
    } finally {
        running--;
        if (dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
    }
});
