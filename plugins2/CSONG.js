// lib/voice.js

const fs = require('fs');
const path = require('path');
const os = require('os');
const ffmpeg = require('fluent-ffmpeg');
let ffmpegPath = null;

// Try to use bundled ffmpeg
try {
    ffmpegPath = require('ffmpeg-static');
    if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath);
} catch (_) {
    // System ffmpeg use කරනවා
    console.log('[VOICE] ffmpeg-static නෑ, system ffmpeg use කරනවා');
}

// ============================================
// ===== MP3 → OGG Opus (Voice Note) =====
// ============================================
async function mp3ToVoiceNote(mp3Buffer) {
    return new Promise((resolve, reject) => {
        const tmpDir = os.tmpdir();
        const inFile  = path.join(tmpDir, `song_${Date.now()}.mp3`);
        const outFile = path.join(tmpDir, `voice_${Date.now()}.ogg`);

        fs.writeFileSync(inFile, mp3Buffer);

        ffmpeg(inFile)
            .noVideo()
            .audioCodec('libopus')
            .audioBitrate('64k')
            .audioChannels(1)
            .audioFrequency(48000)
            .format('ogg')
            .outputOptions([
                '-application', 'voip',       // Voice optimized
                '-vbr', 'on',                 // Variable bitrate
                '-compression_level', '10',   // Max compression
                '-frame_duration', '60',      // Voice frames
                '-map_metadata', '-1',        // Strip metadata
            ])
            .on('start', (cmd) => console.log('[VOICE] ffmpeg start:', cmd))
            .on('error', (err) => {
                console.error('[VOICE] ffmpeg error:', err.message);
                try { fs.unlinkSync(inFile); } catch (_) {}
                try { fs.unlinkSync(outFile); } catch (_) {}
                reject(err);
            })
            .on('end', () => {
                try {
                    const buffer = fs.readFileSync(outFile);
                    fs.unlinkSync(inFile);
                    fs.unlinkSync(outFile);
                    console.log('[VOICE] Converted, size =', buffer.length);
                    resolve(buffer);
                } catch (e) {
                    reject(e);
                }
            })
            .save(outFile);
    });
}

// ============================================
// ===== Waveform Generator =====
// WhatsApp voice note එකේ පෙන්නන animation lines
// ============================================
function generateWaveform(length = 64, seed = 0) {
    const buf = Buffer.alloc(length);
    for (let i = 0; i < length; i++) {
        // 1-100 අතර random height
        const val = Math.floor(Math.sin((i + seed) * 0.5) * 40 + 50 + Math.random() * 20);
        buf[i] = Math.max(1, Math.min(100, val));
    }
    return buf;
}

// ============================================
// ===== Duration Estimate (MP3 file size) =====
// MP3 bitrate ~128kbps → bytes / (128 * 1024 / 8) = seconds
// ============================================
function estimateDuration(mp3Buffer) {
    const bytesPerSecond = 128 * 1024 / 8; // ~16384 bytes/sec
    return Math.max(1, Math.round(mp3Buffer.length / bytesPerSecond));
}

module.exports = {
    mp3ToVoiceNote,
    generateWaveform,
    estimateDuration,
};
