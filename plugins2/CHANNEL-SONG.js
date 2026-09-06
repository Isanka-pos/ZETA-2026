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

module.exports = {
    name: "csong",
    aliases: ["cs"],
    async execute({ conn, mek, m, from, sender, isOwner, isGroup, reply, quoted, q, args, body, pushname, botNumber, ownerNumber, readEnvSync, adhiqmini, GQCAP, prefix, runtime, os }) {

    try {
        const axios   = require('axios');
        const yts     = require('yt-search');
        const fs      = require('fs');
        const path    = require('path');
        const ffmpeg  = require('fluent-ffmpeg');
        const ffmpegPath = require('ffmpeg-static');
        ffmpeg.setFfmpegPath(ffmpegPath);

        // Wolvarex API configuration
        const API_KEY = 'wxa_f_03e5081bed';
        const SEARCH_API = 'https://apix.wolvarex.com/api/music/ytmp3-search';
        const DOWNLOAD_API = 'https://apix.wolvarex.com/api/music/ytmp3-download';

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

        // Search song using Wolvarex API
        let searchResults = [];
        try {
            const searchResp = await axios.get(SEARCH_API, {
                params: {
                    q: songQuery,
                    provider: 'ytmp3',
                    key: API_KEY
                },
                timeout: 30000
            });

            const data = searchResp.data;
            if (data && data.status && data.data && data.data.length > 0) {
                searchResults = data.data;
            } else if (data && data.data && data.data.length > 0) {
                searchResults = data.data;
            } else {
                // Fallback to yt-search if API fails
                const fallbackSearch = await yts(songQuery);
                if (fallbackSearch.videos.length) {
                    const video = fallbackSearch.videos[0];
                    searchResults = [{
                        id: video.videoId,
                        title: video.title,
                        duration: video.timestamp,
                        thumbnail: video.thumbnail,
                        views: video.views,
                        author: video.author?.name || 'Unknown',
                        ago: video.ago || '',
                        url: video.url
                    }];
                }
            }
        } catch (e) {
            console.log('[csong] Search API error:', e.message);
            // Fallback to yt-search
            const fallbackSearch = await yts(songQuery);
            if (fallbackSearch.videos.length) {
                const video = fallbackSearch.videos[0];
                searchResults = [{
                    id: video.videoId,
                    title: video.title,
                    duration: video.timestamp,
                    thumbnail: video.thumbnail,
                    views: video.views,
                    author: video.author?.name || 'Unknown',
                    ago: video.ago || '',
                    url: video.url
                }];
            }
        }

        if (!searchResults.length) {
            return reply(`🌙 𝑵𝒐 𝒓𝒆𝒔𝒖𝒍𝒕𝒔 𝒇𝒐𝒖𝒏𝒅!`);
        }

        const video = searchResults[0];
        const videoId = video.id || video.videoId;
        const title = video.title;
        const duration = video.duration || video.timestamp || 'Unknown';
        const thumbnail = video.thumbnail || video.thumbnailUrl || '';
        const views = video.views || 0;
        const author = video.author || 'Unknown';
        const ago = video.ago || '';
        const videoUrl = video.url || `https://music.youtube.com/watch?v=${videoId}`;

        // Download audio using Wolvarex API
        let downloadUrl = null;
        try {
            const downloadResp = await axios.get(DOWNLOAD_API, {
                params: {
                    id: videoId,
                    url: videoUrl,
                    title: title,
                    provider: 'ytmp3',
                    key: API_KEY
                },
                timeout: 60000
            });

            const data = downloadResp.data;
            if (data && data.status && data.data && data.data.url) {
                downloadUrl = data.data.url;
            } else if (data && data.download_url) {
                downloadUrl = data.download_url;
            } else if (data && data.url) {
                downloadUrl = data.url;
            }
        } catch (e) {
            console.log('[csong] Download API error:', e.message);
            return reply(`🌙 𝑫𝒐𝒘𝒏𝒍𝒐𝒂𝒅 𝒍𝒊𝒏𝒌 𝒏𝒐𝒕 𝒇𝒐𝒖𝒏𝒅!`);
        }

        if (!downloadUrl) {
            return reply(`🌙 𝑫𝒐𝒘𝒏𝒍𝒐𝒂𝒅 𝒍𝒊𝒏𝒌 𝒏𝒐𝒕 𝒇𝒐𝒖𝒏𝒅!`);
        }

        await reply(`🌸 𝑭𝒐𝒖𝒏𝒅! 𝑪𝒐𝒏𝒗𝒆𝒓𝒕𝒊𝒏𝒈 & 𝒔𝒆𝒏𝒅𝒊𝒏𝒈 𝒕𝒐 𝒄𝒉𝒂𝒏𝒏𝒆𝒍... 🎵`);

        // Download and process audio
        const unique  = Date.now();
        const tempDir = path.join(__dirname, 'temp');
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        const mp3Path   = path.join(tempDir, `csong_${unique}.mp3`);
        const introPath = path.join(tempDir, `intro_${unique}.mp3`);
        const mixPath   = path.join(tempDir, `mix_${unique}.mp3`);
        const opusPath  = path.join(tempDir, `csong_${unique}.opus`);

        // Download audio file
        const audioResponse = await axios.get(downloadUrl, {
            responseType: 'arraybuffer',
            timeout: 120000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        fs.writeFileSync(mp3Path, Buffer.from(audioResponse.data));

        // Get config for intro text
        const cfg = readEnvSync(ownerNumber);

        // Generate TTS intro
        let hasIntro = false;
        try {
            const introText = (cfg && cfg.CSONG_INTRO_TEXT) ? cfg.CSONG_INTRO_TEXT : "Powered by ANU MD WhatsApp Bot";
            const ttsUrl    = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(introText)}&tl=en&client=tw-ob`;
            const introResp = await axios.get(ttsUrl, {
                responseType: 'arraybuffer',
                timeout: 15000
            });
            fs.writeFileSync(introPath, Buffer.from(introResp.data));
            hasIntro = true;
        } catch (e) {
            console.log('[csong] TTS intro skip:', e.message);
        }

        // Mix audio with intro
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

        // Convert to OPUS
        await new Promise((resolve, reject) => {
            ffmpeg(mixPath)
                .audioBitrate(64)
                .audioCodec('libopus')
                .format('opus')
                .on('end', resolve)
                .on('error', reject)
                .save(opusPath);
        });

        // Prepare message
        const defaultCsongMsg =
`╭─❀───────────❀─╮
   🍃 𝑵𝒐𝒘 𝑷𝒍𝒂𝒚𝒊𝒏𝒈 🍃
╰─❀───────────❀─╮

 🌸 𝑻𝒊𝒕𝒍𝒆    : {title}
 🫧 𝑫𝒖𝒓𝒂𝒕𝒊𝒐𝒏 : {duration}
 🧊 𝑽𝒊𝒆𝒘𝒔    : {views}
 🦋 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 : {author}
 🛰️ 𝑼𝒑𝒍𝒐𝒂𝒅𝒆𝒅 : {ago}

 🔗 {videoUrl}

┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈
   🕊️ 𝑬𝒏𝒋𝒐𝒚 𝒚𝒐𝒖𝒓 𝒎𝒖𝒔𝒊𝒄
┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈`;

        const csongTemplate = (cfg && cfg.CSONG_MSG) ? cfg.CSONG_MSG : defaultCsongMsg;

        const cuteMsg = csongTemplate
            .replace(/{title}/g, title)
            .replace(/{duration}/g, duration || 'Unknown')
            .replace(/{views}/g, views ? views.toLocaleString() : 'Unknown')
            .replace(/{author}/g, author)
            .replace(/{ago}/g, ago)
            .replace(/{videoUrl}/g, videoUrl);

        // Send thumbnail
        await sendNewsletterMedia(
            conn,
            channelJid,
            { url: thumbnail || require('../image').IBB_LOGO },
            "image",
            cuteMsg
        );

        await new Promise(r => setTimeout(r, 1500));

        // Send audio
        await sendNewsletterMedia(
            conn,
            channelJid,
            fs.readFileSync(opusPath),
            "audio",
            '',
            { ptt: true }
        );

        // Cleanup temp files
        [mp3Path, introPath, mixPath, opusPath].forEach(f => {
            try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (e) {}
        });

        // React and reply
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

    }
};
