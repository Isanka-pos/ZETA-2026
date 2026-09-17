// lib/voice.js

const fs = require('fs');
const path = require('path');
const os = require('os');
const ffmpeg = require('fluent-ffmpeg');

// Try to use bundled ffmpeg
try {
    const ffmpegPath = require('ffmpeg-static');
    if (ffmpegPath) ffmpeg.setFfmpegPath(ffmpegPath);
} catch (_) {
    console.log('[VOICE] ffmpeg-static නෑ, system ffmpeg use කරනවා');
}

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
                '-application', 'voip',
                '-vbr', 'on',
                '-compression_level', '10',
                '-frame_duration', '60',
                '-map_metadata', '-1',
            ])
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
                    resolve(buffer);
                } catch (e) { reject(e); }
            })
            .save(outFile);
    });
}

function generateWaveform(length = 64, seed = 0) {
    const buf = Buffer.alloc(length);
    for (let i = 0; i < length; i++) {
        const val = Math.floor(Math.sin((i + seed) * 0.5) * 40 + 50 + Math.random() * 20);
        buf[i] = Math.max(1, Math.min(100, val));
    }
    return buf;
}

function estimateDuration(mp3Buffer) {
    const bytesPerSecond = 128 * 1024 / 8;
    return Math.max(1, Math.round(mp3Buffer.length / bytesPerSecond));
}

module.exports = {
    mp3ToVoiceNote,
    generateWaveform,
    estimateDuration,
};
