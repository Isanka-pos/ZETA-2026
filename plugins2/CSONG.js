// plugins2/CSONG-TTS.js
// Ported to ZETA MD's plugin structure (cmd() from ../command) — same
// download → TTS intro → concat → opus voice-note → raw newsletter node
// logic as the original, just wired into this bot's dispatcher/ctx instead
// of the source bot's `module.exports = { name, aliases, execute(...) }`
// format.

const { cmd } = require('../command');
const config = require('../config');

const DEFAULT_THUMBNAIL = 'https://files.catbox.moe/rtv1a4.jpg';

// xwolf gives YouTube channel-art thumbnails at a tiny "=w120-h120-l90-rj"
// size — same image, just upscale the requested resolution in the URL
// itself (works because these are Google's own resizing URLs).
function upscaleThumbnail(url) {
    if (!url) return url;
    if (/=w\d+-h\d+(-l\d+)?(-rj)?$/.test(url)) {
        return url.replace(/=w\d+-h\d+(-l\d+)?(-rj)?$/, '=w640-h640-l90-rj');
    }
    return url;
}

// Customize these two directly here — the original read them per-owner from
// its own env system (readEnvSync), which this bot doesn't have.
const CSONG_INTRO_TEXT = 'Powered by ZETA MD WhatsApp Bot';
const CSONG_MSG_TEMPLATE =
`╭─❀───────────❀─╮
   🍃 𝑵𝒐𝒘 𝑷𝒍𝒂𝒚𝒊𝒏𝒈 🍃
╰─❀───────────❀─╮

 🌸 𝑻𝒊𝒕𝒍𝒆    : {title}
 🫧 𝑫𝒖𝒓𝒂𝒕𝒊𝒐𝒏 : {duration}
 🧊 𝑽𝒊𝒆𝒘𝒔    : 𝑵𝒐𝒏 !
 🦋 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 : 𝑰𝒔𝒂𝒏𝒌𝒂
 🛰️ 𝑷𝒐𝒘𝒆𝒓𝒆𝒅 𝑩𝒚 : 𝒁𝒆𝒕𝒂 𝑴𝒊𝒏𝒊

 🔗 {videoUrl}

┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
   🕊️ 𝑬𝒏𝒋𝒐𝒚 𝒚𝒐𝒖𝒓 𝒎𝒖𝒔𝒊𝒄
┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈`;

async function sendNewsletterMedia(sock, jid, media, type, caption = '', options = {}) {
    const {
        generateWAMessage,
        encodeNewsletterMessage,
        unixTimestampSeconds,
        generateMessageID
    } = await import('@whiskeysockets/baileys');

    try {
        const mediaSource = (typeof media === 'string' && (media.startsWith('http') || media.startsWith('./')))
            ? { url: media }
            : media;

        let content = {};

        if (type === 'image') {
            content = { image: mediaSource, caption: caption };
        } else if (type === 'video') {
            content = { video: mediaSource, caption: caption };
        } else if (type === 'audio') {
            content = {
                audio: mediaSource,
                ptt: options.ptt || false,
                mimetype: 'audio/ogg; codecs=opus'
            };

            if (options.ptt) {
                content.waveform = options.waveform && options.waveform.length
                    ? new Uint8Array(options.waveform)
                    : new Uint8Array([0, 0, 50, 100, 150, 200, 150, 100, 50, 0, 120, 180, 250, 180, 120, 0]);
            }
        } else {
            content = { document: mediaSource, caption: caption, mimetype: options.mimetype || 'application/pdf' };
        }

        const fullMsg = await generateWAMessage(jid, content, {
            logger: sock.logger,
            userJid: sock.user.id,
            upload: async (readStream, opts) => {
                return sock.waUploadToServer(readStream, {
                    ...opts,
                    newsletter: true
                });
            }
        });

        const msgId = generateMessageID();
        const messageProto = fullMsg.message;
        const encodedBytes = encodeNewsletterMessage(messageProto);

        const stanza = {
            tag: 'message',
            attrs: {
                to: jid,
                id: msgId,
                type: 'media'
            },
            content: [
                {
                    tag: 'plaintext',
                    attrs: {
                        mediatype: type === 'audio' ? 'audio' : type
                    },
                    content: encodedBytes
                }
            ]
        };

        await sock.sendNode(stanza);

        return {
            key: { remoteJid: jid, fromMe: true, id: msgId },
            message: messageProto,
            messageTimestamp: unixTimestampSeconds()
        };

    } catch (error) {
        console.log('[csong] sendNewsletterMedia error:', error.message);
        return null;
    }
}

cmd({
    pattern: 'csong',
    alias: ['cs'],
    desc: 'Search, download and post a song to a WhatsApp channel (with TTS intro)',
    category: 'tools',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {

    try {
        const axios  = require('axios');
        const fs     = require('fs');
        const path   = require('path');
        const ffmpeg = require('fluent-ffmpeg');

        // Same reliability-ordered ffmpeg binary lookup as channel_song.js —
        // @ffmpeg-installer/ffmpeg first (plain npm install, no postinstall
        // network fetch), then ffmpeg-static, then system PATH.
        (function setupFfmpegPath() {
            try {
                const p = require('@ffmpeg-installer/ffmpeg').path;
                if (p && fs.existsSync(p)) return ffmpeg.setFfmpegPath(p);
            } catch (_) {}
            try {
                const p = require('ffmpeg-static');
                if (p && fs.existsSync(p)) return ffmpeg.setFfmpegPath(p);
            } catch (_) {}
        })();

        // xwolf ytmp3 API — same provider already used elsewhere in this
        // project (channel_song.js) for search + a working direct MP3 link.
        const XWOLF_SEARCH_API   = 'https://apis.xwolf.space/api/music/ytmp3-search';
        const XWOLF_DOWNLOAD_API = 'https://apis.xwolf.space/api/music/ytmp3-download';
        const XWOLF_KEY = 'wxa_f_1aee13e60b';

        if (!args || args.length < 2) {
            return reply(
                `╭─❀───────────❀─╮\n` +
                `   🍃 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 𝑺𝒐𝒏𝒈 🍃\n` +
                `╰─❀───────────❀─╮\n\n` +
                ` 📌 𝑼𝒔𝒂𝒈𝒆   : .csong <channel_jid> <song name>\n` +
                ` 📌 𝑬𝒙𝒂𝒎𝒑𝒍𝒆 : .csong 120363409995383814@newsletter Shape of You`
            );
        }

        const channelJid = args[0];
        const songQuery  = args.slice(1).join(' ');

        if (!channelJid.endsWith('@newsletter')) {
            return reply(`🌙 𝑰𝒏𝒗𝒂𝒍𝒊𝒅 𝒄𝒉𝒂𝒏𝒏𝒆𝒍 𝑱𝑰𝑫!\n\n 📌 𝑬𝒙𝒂𝒎𝒑𝒍𝒆 : 120363409995383814@newsletter`);
        }

        if (!songQuery) {
            return reply(`🌙 𝑷𝒍𝒆𝒂𝒔𝒆 𝒑𝒓𝒐𝒗𝒊𝒅𝒆 𝒂 𝒔𝒐𝒏𝒈 𝒏𝒂𝒎𝒆!\n\n 📌 𝑬𝒙𝒂𝒎𝒑𝒍𝒆 : .csong 120363409995383814@newsletter Shape of You`);
        }

        await reply(`🔍 𝑺𝒆𝒂𝒓𝒄𝒉𝒊𝒏𝒈 𝒇𝒐𝒓 *${songQuery}*... 🍃`);

        const searchResp = await axios.get(XWOLF_SEARCH_API, {
            params: { q: songQuery, provider: 'ytmp3', key: XWOLF_KEY },
            timeout: 30000
        });
        const tracks = searchResp.data?.tracks;
        if (!tracks || !tracks.length) {
            return reply(`🌙 𝑵𝒐 𝒓𝒆𝒔𝒖𝒍𝒕𝒔 𝒇𝒐𝒖𝒏𝒅!`);
        }

        const track     = tracks[0];
        const videoUrl  = track.youtubeURL;
        const title     = track.title;
        const duration  = track.duration; // e.g. "3:35" — comes straight from xwolf
        const thumbnail = upscaleThumbnail(track.thumbnail);
        const author    = track.artist || 'Unknown';
        // xwolf's search result doesn't include view count / upload age —
        // only yt-search did. Not available from this API, so N/A.
        const views     = 'N/A';
        const ago       = 'N/A';

        let downloadUrl = null;
        let apiDebug = null;
        try {
            const dlResp = await axios.get(XWOLF_DOWNLOAD_API, {
                params: { id: track.id, url: videoUrl, provider: 'ytmp3', key: XWOLF_KEY },
                timeout: 30000
            });
            const data = dlResp.data;
            apiDebug = JSON.stringify(data).slice(0, 500);
            console.log('[csong] API raw response:', apiDebug);
            if (data?.success && (data.directURL || data.downloadURL)) {
                downloadUrl = data.directURL || data.downloadURL;
            }
        } catch (e) {
            apiDebug = e.response
                ? `HTTP ${e.response.status}: ${JSON.stringify(e.response.data).slice(0, 300)}`
                : e.message;
            console.log('[csong] API error:', apiDebug);
        }

        if (!downloadUrl) {
            return reply(`🌙 𝑫𝒐𝒘𝒏𝒍𝒐𝒂𝒅 𝒍𝒊𝒏𝒌 𝒏𝒐𝒕 𝒇𝒐𝒖𝒏𝒅!\n\n_debug: ${apiDebug || 'no response'}_`);
        }

        await reply(`🌸 𝑭𝒐𝒖𝒏𝒅! 𝑪𝒐𝒏𝒗𝒆𝒓𝒕𝒊𝒏𝒈 & 𝒔𝒆𝒏𝒅𝒊𝒏𝒈 𝒕𝒐 𝒄𝒉𝒂𝒏𝒏𝒆𝒍... 🎵`);

        const unique  = Date.now();
        const tempDir = path.join(__dirname, '../tmp');
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        const mp3Path   = path.join(tempDir, `csong_${unique}.mp3`);
        const introPath = path.join(tempDir, `intro_${unique}.mp3`);
        const mixPath   = path.join(tempDir, `mix_${unique}.mp3`);
        const opusPath  = path.join(tempDir, `csong_${unique}.opus`);

        const audioResponse = await axios.get(downloadUrl, {
            responseType: 'arraybuffer',
            timeout: 120000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        fs.writeFileSync(mp3Path, Buffer.from(audioResponse.data));

        let hasIntro = false;
        try {
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(CSONG_INTRO_TEXT)}&tl=en&client=tw-ob`;
            const introResp = await axios.get(ttsUrl, { responseType: 'arraybuffer', timeout: 15000 });
            fs.writeFileSync(introPath, Buffer.from(introResp.data));
            hasIntro = true;
        } catch (e) {
            console.log('[csong] TTS intro skip:', e.message);
        }

        await new Promise((resolve, reject) => {
            if (hasIntro) {
                ffmpeg()
                    .input(introPath)
                    .input(mp3Path)
                    .complexFilter([
                        '[0:a]volume=2.0[intro]',
                        '[1:a]volume=1.0[song]',
                        '[intro][song]concat=n=2:v=0:a=1[out]'
                    ])
                    .outputOptions(['-map [out]'])
                    .audioCodec('libmp3lame')
                    .format('mp3')
                    .on('end', resolve)
                    .on('error', reject)
                    .save(mixPath);
            } else {
                fs.copyFileSync(mp3Path, mixPath);
                resolve();
            }
        });

        await new Promise((resolve, reject) => {
            ffmpeg(mixPath)
                .audioBitrate(64)
                .audioCodec('libopus')
                .format('opus')
                .on('end', resolve)
                .on('error', reject)
                .save(opusPath);
        });

        const cuteMsg = CSONG_MSG_TEMPLATE
            .replace(/{title}/g, title)
            .replace(/{duration}/g, duration || 'Unknown')
            .replace(/{views}/g, views ? views.toLocaleString() : 'Unknown')
            .replace(/{author}/g, author)
            .replace(/{ago}/g, ago)
            .replace(/{videoUrl}/g, videoUrl);

        await sendNewsletterMedia(
            conn,
            channelJid,
            { url: thumbnail || DEFAULT_THUMBNAIL },
            'image',
            cuteMsg
        );

        await new Promise(r => setTimeout(r, 1500));

        await sendNewsletterMedia(
            conn,
            channelJid,
            fs.readFileSync(opusPath),
            'audio',
            '',
            { ptt: true }
        );

        [mp3Path, introPath, mixPath, opusPath].forEach(f => {
            try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (e) {}
        });

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
        reply(
            `╭─❀───────────❀─╮\n` +
            `   🍃 𝑺𝒆𝒏𝒕! 🍃\n` +
            `╰─❀───────────❀─╮\n\n` +
            ` 🎶 ${title}\n` +
            ` 📢 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 : ${channelJid}\n\n` +
            ` 🦋 𝑺𝒐𝒏𝒈 𝒔𝒆𝒏𝒕 𝒔𝒖𝒄𝒄𝒆𝒔𝒔𝒇𝒖𝒍𝒍𝒚! 🎉`
        );

    } catch (e) {
        console.error('[csong] Error:', e);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });

        let errorMsg = `╭─❀───────────❀─╮\n   🍃 𝑬𝒓𝒓𝒐𝒓 🍃\n╰─❀───────────❀─╮\n\n`;
        if (e.code === 'ECONNABORTED' || e.message?.includes('timeout')) {
            errorMsg += ` ⏱️ 𝑹𝒆𝒒𝒖𝒆𝒔𝒕 𝒕𝒊𝒎𝒆𝒐𝒖𝒕. 𝑻𝒓𝒚 𝒂𝒈𝒂𝒊𝒏!`;
        } else {
            errorMsg += ` ⚠️ ${e.message || 'Please try again later.'}`;
        }
        reply(errorMsg);
    }
});

