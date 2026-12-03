// lib/zeta-intro.js — puts a spoken "Powered by Zeta MD" at the very start of a song.
//
//   const { withIntro } = require('../lib/zeta-intro');
//   const out = await withIntro(mp3Buffer);   // { buffer, mime, ext }  (original on any failure)
//
// Intro voice (first one that works):
//   1) assets/zeta-intro.mp3 | .ogg | .wav | .m4a   ← put your own recording here for the best result
//   2) Google TTS (no key needed), cached in memory + os temp dir after the first download
//
// ENV:  SONG_INTRO=off            disable
//       SONG_INTRO_TEXT="..."     spoken text   (default: Powered by Zeta M D)
//       SONG_INTRO_LANG=en        TTS language  (default: en)

const fs = require('fs');
const os = require('os');
const path = require('path');

const { spawn } = require('child_process');

const TEXT = process.env.SONG_INTRO_TEXT || 'Powered by Zeta M D';
const LANG = process.env.SONG_INTRO_LANG || 'en';
const ASSETS = path.join(__dirname, '..', 'assets');
const CACHE = path.join(os.tmpdir(), 'zeta-intro-tts.mp3');
const MAX_OUT = 64 * 1024 * 1024;

let introFile = null;          // resolved intro path
let introPromise = null;

function ffmpegBin() {
    if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
    try { const p = require('ffmpeg-static'); if (p && fs.existsSync(p)) return p; } catch {}
    return 'ffmpeg';
}

function run(args, timeoutMs = 180000) {
    return new Promise((resolve, reject) => {
        let err = '', done = false;
        const c = spawn(ffmpegBin(), args, { stdio: ['ignore', 'ignore', 'pipe'] });
        const fin = (e) => { if (done) return; done = true; clearTimeout(t); e ? reject(e) : resolve(); };
        const t = setTimeout(() => { try { c.kill('SIGKILL'); } catch {} fin(new Error('ffmpeg timeout')); }, timeoutMs);
        c.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
        c.on('error', fin);
        c.on('close', (code) => code === 0 ? fin() : fin(new Error(err.trim().split('\n').slice(-2).join(' | ') || 'ffmpeg failed')));
    });
}

function customIntro() {
    for (const ext of ['mp3', 'ogg', 'wav', 'm4a', 'opus']) {
        const f = path.join(ASSETS, `zeta-intro.${ext}`);
        if (fs.existsSync(f)) return f;
    }
    return null;
}

async function ttsDownload() {
    if (fs.existsSync(CACHE) && fs.statSync(CACHE).size > 2000) return CACHE;
    const axios = require('axios');
    const url = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + encodeURIComponent(LANG) +
        '&q=' + encodeURIComponent(TEXT);
    const r = await axios.get(url, {
        responseType: 'arraybuffer', timeout: 20000, validateStatus: () => true,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36', Referer: 'https://translate.google.com/' }
    });
    if (r.status !== 200 || !r.data || r.data.length < 2000) throw new Error('TTS HTTP ' + r.status);
    fs.writeFileSync(CACHE, Buffer.from(r.data));
    return CACHE;
}

// raw voice → polished intro (stereo 44.1k, fade-in, light echo, gentle EQ lift, loudness-matched)
async function polish(src) {
    const out = path.join(os.tmpdir(), 'zeta-intro-final.mp3');
    await run(['-y', '-hide_banner', '-loglevel', 'error', '-i', src,
        '-af', 'aresample=44100,pan=stereo|c0=c0|c1=c0,' +
               'highpass=f=120,equalizer=f=3000:t=q:w=1:g=3,' +
               'aecho=0.85:0.85:70|140:0.28|0.14,' +
               'afade=t=in:st=0:d=0.15,apad=pad_dur=0.5,' +
               'loudnorm=I=-14:TP=-1.0:LRA=7',
        '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k', out]);
    return out;
}

async function getIntro() {
    if (introFile && fs.existsSync(introFile)) return introFile;
    if (!introPromise) {
        introPromise = (async () => {
            const src = customIntro() || await ttsDownload();
            introFile = await polish(src);
            return introFile;
        })().finally(() => { introPromise = null; });
    }
    return introPromise;
}

async function withIntro(buffer) {
    const original = { buffer, mime: null, ext: null };
    if (/^(off|false|0|no)$/i.test(String(process.env.SONG_INTRO || ''))) return original;
    const id = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    const dir = path.join(os.tmpdir(), 'zeta-song-' + id);
    try {
        const intro = await getIntro();
        fs.mkdirSync(dir, { recursive: true });
        const inp = path.join(dir, 'song.bin');
        const outp = path.join(dir, 'out.mp3');
        fs.writeFileSync(inp, buffer);
        await run(['-y', '-hide_banner', '-loglevel', 'error', '-i', intro, '-i', inp,
            '-filter_complex',
            '[1:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[s];' +
            '[0:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[i];' +
            '[i][s]concat=n=2:v=0:a=1[o]',
            '-map', '[o]', '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', outp]);
        const out = fs.readFileSync(outp);
        if (!out.length || out.length > MAX_OUT) return original;
        return { buffer: out, mime: 'audio/mpeg', ext: 'mp3' };
    } catch (e) {
        console.log('[INTRO] skipped:', e && e.message);
        return original;
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
}

module.exports = { withIntro, getIntro };
