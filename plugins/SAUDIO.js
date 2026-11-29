// plugins/saudio.js — 🎵 Video → Sticker with Audio (v4, auto-install ffmpeg)
const { cmd } = require('../command');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

let baileys;
try { baileys = require('baileys'); }
catch { baileys = require('@whiskeysockets/baileys'); }

const { proto, prepareWAMessageMedia, downloadMediaMessage } = baileys;

// ============================================
// ===== CONFIG =====
// ============================================
const MAX_STICKER_BYTES = 500000;
const SOUND_SECONDS = 5;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const MAX_PARALLEL = 2;
const ROOT = path.join(__dirname, '..');

let ffmpegPath = null;
let ffprobePath = null;
let protoPatched = false;
let running = 0;
let installTried = false;
let installPromise = null;
let stickerEncoder = 'libwebp_anim'; // auto-switches to 'libwebp' if missing

// ============================================
// ===== FFMPEG LOCATE + AUTO INSTALL =====
// ============================================
function findBinary(name, envKey) {
    if (process.env[envKey]) return process.env[envKey];

    const candidates = [
        `/data/data/com.termux/files/usr/bin/${name}`,
        `/usr/bin/${name}`,
        `/usr/local/bin/${name}`
    ];
    for (const c of candidates) {
        try { if (fs.existsSync(c)) return c; } catch {}
    }

    // npm packages (ffmpeg-static / ffprobe-static)
    try {
        const pkg = name === 'ffmpeg' ? 'ffmpeg-static' : 'ffprobe-static';
        const resolved = require.resolve(pkg, { paths: [ROOT, __dirname, process.cwd()] });
        const mod = require(resolved);
        const p = name === 'ffmpeg' ? mod : mod?.path;
        if (p && fs.existsSync(p)) return p;
    } catch {}

    return null;
}

function installNpmFfmpeg() {
    return new Promise((resolve) => {
        const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        const child = spawn(
            npm,
            ['install', 'ffmpeg-static', 'ffprobe-static', '--no-save', '--no-audit', '--no-fund'],
            { cwd: ROOT, stdio: 'ignore' }
        );
        const timer = setTimeout(() => {
            try { child.kill('SIGKILL'); } catch {}
            resolve(false);
        }, 180000);
        child.on('error', () => { clearTimeout(timer); resolve(false); });
        child.on('close', (code) => { clearTimeout(timer); resolve(code === 0); });
    });
}

// Installs ffmpeg automatically (once) if it is missing
async function ensureFfmpeg() {
    if (ffmpegPath) return;

    let found = findBinary('ffmpeg', 'FFMPEG_PATH');

    if (!found && !installTried) {
        installTried = true;
        console.log('[saudio] ffmpeg not found, installing ffmpeg-static via npm...');
        installPromise = installNpmFfmpeg();
    }
    if (!found && installPromise) {
        await installPromise; // parallel requests wait for the same install
        found = findBinary('ffmpeg', 'FFMPEG_PATH');
    }

    if (!found) {
        throw new Error('ffmpeg could not be installed automatically. Add "ffmpeg-static" and "ffprobe-static" to package.json.');
    }

    ffmpegPath = found;
    ffprobePath = findBinary('ffprobe', 'FFPROBE_PATH') || 'ffprobe';
}

const getFfmpeg = () => ffmpegPath || 'ffmpeg';
const getFfprobe = () => ffprobePath || 'ffprobe';

// ============================================
// ===== PROCESS HELPERS =====
// ============================================
function run(bin, args, timeoutMs = 120000) {
    return new Promise((resolve, reject) => {
        let settled = false;
        let stderr = '';
        const child = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });

        const finish = (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            err ? reject(err) : resolve();
        };

        const timer = setTimeout(() => {
            try { child.kill('SIGKILL'); } catch {}
            finish(new Error('Media process took too long.'));
        }, timeoutMs);

        child.stderr.on('data', (c) => {
            stderr += c.toString();
            if (stderr.length > 12000) stderr = stderr.slice(-12000);
        });
        child.on('error', (err) => {
            finish(err.code === 'ENOENT'
                ? new Error(`${path.basename(bin)} not found.`)
                : err);
        });
        child.on('close', (code) => {
            if (code === 0) return finish();
            const detail = stderr.trim().split('\n').slice(-3).join(' | ');
            finish(new Error(detail || `Media process failed (code ${code}).`));
        });
    });
}

function probe(file, args) {
    return new Promise((resolve) => {
        let out = '';
        const child = spawn(getFfprobe(), ['-v', 'error', ...args, file], {
            stdio: ['ignore', 'pipe', 'ignore']
        });
        child.stdout.on('data', (c) => { out += c.toString(); });
        child.on('error', () => resolve(null));
        child.on('close', (code) => resolve(code === 0 ? out.trim() : null));
    });
}

async function hasAudio(file) {
    const r = await probe(file, [
        '-select_streams', 'a:0',
        '-show_entries', 'stream=codec_type',
        '-of', 'default=nw=1:nk=1'
    ]);
    if (r === null) return null; // ffprobe unavailable → unknown, continue
    return r.split('\n').map(s => s.trim()).includes('audio');
}

async function audioDuration(file) {
    const r = await probe(file, [
        '-show_entries', 'format=duration',
        '-of', 'default=nw=1:nk=1'
    ]);
    const d = Number.parseFloat(r || '');
    return Number.isFinite(d) && d > 0 ? d : SOUND_SECONDS;
}

// ============================================
// ===== CONVERSION =====
// ============================================
function stickerArgs(input, output, quality, fps, encoder) {
    return [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', input,
        '-t', String(SOUND_SECONDS),
        '-an',
        '-vf',
        `scale=512:512:force_original_aspect_ratio=decrease,format=rgba,` +
        `pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,fps=${fps}`,
        '-c:v', encoder,
        '-lossless', '0',
        '-quality', String(quality),
        '-loop', '0',
        '-f', 'webp',
        output
    ];
}

function audioArgs(input, output) {
    return [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', input,
        '-t', String(SOUND_SECONDS),
        '-vn', '-map', '0:a:0',
        '-ac', '1', '-ar', '48000',
        '-c:a', 'libopus', '-b:a', '64k',
        '-application', 'voip',
        '-f', 'ogg',
        output
    ];
}

async function runStickerOnce(input, output, quality, fps) {
    try {
        await run(getFfmpeg(), stickerArgs(input, output, quality, fps, stickerEncoder));
    } catch (err) {
        // libwebp_anim missing in this ffmpeg build → fall back to libwebp
        if (stickerEncoder === 'libwebp_anim' && /unknown encoder|encoder.*not found|libwebp_anim/i.test(err.message)) {
            stickerEncoder = 'libwebp';
            await run(getFfmpeg(), stickerArgs(input, output, quality, fps, stickerEncoder));
            return;
        }
        throw err;
    }
}

async function convertSticker(input, output) {
    const attempts = [[68, 12], [55, 12], [45, 10], [35, 10], [25, 8], [15, 8]];
    let lastSize = 0;
    for (const [quality, fps] of attempts) {
        await runStickerOnce(input, output, quality, fps);
        lastSize = fs.statSync(output).size;
        if (lastSize <= MAX_STICKER_BYTES) return fs.readFileSync(output);
    }
    throw new Error(
        `Sticker is still ${Math.ceil(lastSize / 1024)} KB (max 500 KB). Try a shorter or simpler video.`
    );
}

async function convertAudio(input, output) {
    await run(getFfmpeg(), audioArgs(input, output));
    return fs.readFileSync(output);
}

// ============================================
// ===== BAILEYS PROTO PATCH (experimental) =====
// ============================================
function ensureStickerAudioPatch() {
    if (protoPatched) return;

    const StickerMessage = proto?.Message?.StickerMessage;
    const AudioMessage = proto?.Message?.AudioMessage;
    const Message = proto?.Message;

    if (!StickerMessage || !AudioMessage) {
        throw new Error('This Baileys version does not support audio stickers.');
    }

    const nativeEncode = String(StickerMessage.encode);
    const nativeAudio = nativeEncode.includes('audioMessage');
    const nativePremium = nativeEncode.includes('premium');
    const nativeEmojis = nativeEncode.includes('emojis');
    const stickerPatched = StickerMessage.__stickerAudioPatched || StickerMessage.__svoicePatched;

    if ((!nativeAudio || !nativePremium || !nativeEmojis) && !stickerPatched) {
        const originalFromObject = StickerMessage.fromObject;
        StickerMessage.fromObject = function (data) {
            const message = originalFromObject.call(this, data);
            if (data) {
                if (data.audioMessage != null) {
                    message.audioMessage = data.audioMessage instanceof AudioMessage
                        ? data.audioMessage
                        : AudioMessage.fromObject(data.audioMessage);
                }
                if (data.premium != null) message.premium = data.premium | 0;
                if (data.emojis != null) message.emojis = String(data.emojis);
            }
            return message;
        };

        const originalEncode = StickerMessage.encode;
        StickerMessage.encode = function (message, writer) {
            const output = originalEncode.call(this, message, writer);
            if (!message) return output;
            const has = (k) => message[k] != null && Object.prototype.hasOwnProperty.call(message, k);

            if (!nativePremium && has('premium')) output.uint32(192).int32(message.premium);
            if (!nativeEmojis && has('emojis')) output.uint32(202).string(message.emojis);
            if (!nativeAudio && has('audioMessage')) {
                AudioMessage.encode(message.audioMessage, output.uint32(210).fork()).ldelim();
            }
            return output;
        };

        StickerMessage.__stickerAudioPatched = true;
        StickerMessage.__svoicePatched = true;
    }

    const hasNativeWrapper = !!Message &&
        ('audioStickerMessage' in Message.prototype ||
            String(Message.encode).includes('audioStickerMessage'));
    const messagePatched = Message?.__stickerAudioPatched || Message?.__svoicePatched;

    if (Message?.FutureProofMessage && !hasNativeWrapper && !messagePatched) {
        const innerMessages = new WeakSet();
        const originalEncode = Message.encode;

        Message.encode = function (message, writer) {
            if (!message || innerMessages.has(message)) {
                return originalEncode.call(this, message, writer);
            }
            const sticker = message.stickerMessage;
            const hasAud = sticker && sticker.audioMessage != null &&
                Object.prototype.hasOwnProperty.call(sticker, 'audioMessage');
            if (!hasAud) return originalEncode.call(this, message, writer);

            if (sticker.premium == null) sticker.premium = 0;

            let output;
            delete message.stickerMessage;
            try {
                output = originalEncode.call(this, message, writer);
            } finally {
                message.stickerMessage = sticker;
            }

            const inner = { stickerMessage: sticker };
            innerMessages.add(inner);
            Message.FutureProofMessage.encode({ message: inner }, output.uint32(1074).fork()).ldelim();
            return output;
        };

        Message.__stickerAudioPatched = true;
        Message.__svoicePatched = true;
    }

    protoPatched = true;
}

// ============================================
// ===== MEDIA SEND HELPERS =====
// ============================================
const clampSeconds = (s) => Math.max(1, Math.min(SOUND_SECONDS, Math.round(s || SOUND_SECONDS)));

async function prepareStickerAudio(conn, chat, audioBuffer, seconds) {
    if (typeof conn.waUploadToServer !== 'function') {
        throw new Error('Media upload is not available on this connection.');
    }
    const prepared = await prepareWAMessageMedia(
        {
            audio: audioBuffer,
            ptt: false,
            seconds: clampSeconds(seconds),
            mimetype: 'audio/ogg; codecs=opus'
        },
        { upload: conn.waUploadToServer, logger: conn.logger || console, options: {}, jid: chat }
    );
    if (!prepared?.audioMessage) throw new Error('Failed to prepare sticker audio.');
    return prepared.audioMessage;
}

async function sendEmbedded(conn, from, mek, stickerBuffer, audioMessage, animated) {
    return conn.sendMessage(
        from,
        {
            sticker: stickerBuffer,
            isAnimated: animated,
            width: 512,
            height: 512,
            premium: 0,
            emojis: '🎵',
            audioMessage
        },
        { quoted: mek }
    );
}

async function sendFallback(conn, from, mek, stickerBuffer, audioBuffer, seconds, animated) {
    await conn.sendMessage(
        from,
        { sticker: stickerBuffer, isAnimated: animated, width: 512, height: 512 },
        { quoted: mek }
    );
    await conn.sendMessage(
        from,
        {
            audio: audioBuffer,
            ptt: true,
            seconds: clampSeconds(seconds),
            mimetype: 'audio/ogg; codecs=opus'
        },
        { quoted: mek }
    );
}

// ============================================
// ===== FIND + DOWNLOAD VIDEO =====
// ============================================
function unwrap(msg) {
    let c = msg || {};
    for (let i = 0; i < 5; i++) {
        const inner =
            c.ephemeralMessage?.message ||
            c.viewOnceMessage?.message ||
            c.viewOnceMessageV2?.message ||
            c.viewOnceMessageV2Extension?.message ||
            c.documentWithCaptionMessage?.message;
        if (!inner) break;
        c = inner;
    }
    return c;
}

function pickVideo(content) {
    if (content?.videoMessage) return { videoMessage: content.videoMessage };
    const doc = content?.documentMessage;
    if (doc && String(doc.mimetype || '').toLowerCase().startsWith('video/')) {
        return { documentMessage: doc };
    }
    return null;
}

function findVideoTarget(conn, mek, from) {
    const content = unwrap(mek?.message);

    // 1) video sent with the command as its caption
    const direct = pickVideo(content);
    if (direct) return { key: mek.key, message: direct };

    // 2) replied-to video
    const type = Object.keys(content).find(k => content[k]?.contextInfo);
    const ctx = type ? content[type].contextInfo : null;
    if (ctx?.quotedMessage) {
        const quoted = pickVideo(unwrap(ctx.quotedMessage));
        if (quoted) {
            const me = String(conn?.user?.id || '').split(':')[0].split('@')[0];
            const part = String(ctx.participant || '').split(':')[0].split('@')[0];
            return {
                key: {
                    remoteJid: from,
                    id: ctx.stanzaId,
                    fromMe: !!me && me === part,
                    participant: ctx.participant
                },
                message: quoted
            };
        }
    }
    return null;
}

// ============================================
// ===== COMMAND =====
// ============================================
cmd({
    pattern: 'saudio',
    alias: ['stickeraudio', ''],
    desc: 'Convert a video into an animated sticker with audio',
    category: 'convert',
    filename: __filename
}, async (conn, mek, m, { from, reply, prefix = '.', command = 'saudio' }) => {
    const react = (text) =>
        conn.sendMessage(from, { react: { text, key: mek.key } }).catch(() => {});

    const target = findVideoTarget(conn, mek, from);
    if (!target) {
        return reply(`🎬 Reply to a video (or send a video with caption) using *${prefix}${command}*`);
    }

    if (running >= MAX_PARALLEL) {
        return reply('⏳ Bot is busy converting other videos. Try again in a moment.');
    }

    const declared = Number(
        target.message.videoMessage?.fileLength ||
        target.message.documentMessage?.fileLength || 0
    );
    if (declared > MAX_VIDEO_BYTES) {
        return reply(`❌ Video is too large (max ${Math.round(MAX_VIDEO_BYTES / 1048576)} MB).`);
    }

    running++;
    let tempDir = null;

    try {
        await react('⏳');
        await ensureFfmpeg(); // auto-installs ffmpeg on first use if missing

        const videoBuffer = await downloadMediaMessage(
            target,
            'buffer',
            {},
            { logger: conn.logger || console, reuploadRequest: conn.updateMediaMessage }
        );
        if (!Buffer.isBuffer(videoBuffer) || !videoBuffer.length) {
            throw new Error('Failed to download the video.');
        }
        if (videoBuffer.length > MAX_VIDEO_BYTES) {
            throw new Error(`Video is too large (max ${Math.round(MAX_VIDEO_BYTES / 1048576)} MB).`);
        }

        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saudio-'));
        const input = path.join(tempDir, 'input.mp4');
        const audioOut = path.join(tempDir, 'audio.ogg');
        fs.writeFileSync(input, videoBuffer);

        if ((await hasAudio(input)) === false) {
            throw new Error('This video has no audio track.');
        }

        const stickerBuffer = await convertSticker(input, path.join(tempDir, 'sticker.webp'));
        const audioBuffer = await convertAudio(input, audioOut);
        const seconds = await audioDuration(audioOut);
        const animated = stickerBuffer.includes(Buffer.from('ANIM'));

        let sentEmbedded = false;
        try {
            const audioMessage = await prepareStickerAudio(conn, from, audioBuffer, seconds);
            ensureStickerAudioPatch();
            await sendEmbedded(conn, from, mek, stickerBuffer, audioMessage, animated);
            sentEmbedded = true;
        } catch (embeddedError) {
            console.error('[saudio] embedded audio sticker failed:', embeddedError?.message || embeddedError);
        }

        if (!sentEmbedded) {
            await sendFallback(conn, from, mek, stickerBuffer, audioBuffer, seconds, animated);
            await reply('ℹ️ Audio stickers are not supported here, so I sent the sticker + a voice note instead.');
        }

        await react('✅');
    } catch (err) {
        console.error('[saudio] error:', err);
        await react('❌');
        await reply(`❌ Failed to create audio sticker: ${err?.message || err}`);
    } finally {
        running--;
        if (tempDir) {
            try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch {}
        }
    }
});
