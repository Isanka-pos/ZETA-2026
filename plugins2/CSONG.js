// plugins/csong.js

const { cmd } = require('../command');
const axios = require('axios');
const yts = require('yt-search');
const fs = require('fs');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
ffmpeg.setFfmpegPath(ffmpegPath);

// Wolvarex API configuration
const API_KEY = 'wxa_f_03e5081bed';
const SEARCH_API = 'https://apix.wolvarex.com/api/music/ytmp3-search';
const DOWNLOAD_API = 'https://apix.wolvarex.com/api/music/ytmp3-download';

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
    desc: '🎵 Send song to WhatsApp Newsletter Channel',
    category: 'music',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, args, ownerNumber, readEnvSync }) => {
    try {
        if (!args || args.length < 2) {
            return reply(
                `╭─❀───────────❀─╮\n` +
                `   🎵 𝑪𝑺𝑶𝑵𝑮 🎵\n` +
                `╰─❀───────────❀─╯\n\n` +
                `▸ 📌 *Usage* : .csong <channel> <song>\n` +
                `▸ 📌 *Example* : .csong 120363409995383814@newsletter Shape of You\n\n` +
                `╰─❀───────────❀─╯`
            );
        }

        const channelJid = args[0];
        const songQuery = args.slice(1).join(' ');

        if (!channelJid.endsWith('@newsletter')) {
            return reply(
                `╭─❀───────────❀─╮\n` +
                `   ❌ 𝑰𝒏𝒗𝒂𝒍𝒊𝒅 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 ❌\n` +
                `╰─❀───────────❀─╯\n\n` +
                `▸ 📌 *Example* : 120363409995383814@newsletter`
            );
        }

        if (!songQuery) {
            return reply(
                `╭─❀───────────❀─╮\n` +
                `   ❌ 𝑵𝒐 𝑺𝒐𝒏𝒈 𝑵𝒂𝒎𝒆 ❌\n` +
                `╰─❀───────────❀─╯\n\n` +
                `▸ 📌 *Example* : .csong 120363409995383814@newsletter Shape of You`
            );
        }

        await reply(
            `╭─❀───────────❀─╮\n` +
            `   🔍 𝑺𝒆𝒂𝒓𝒄𝒉𝒊𝒏𝒈 🔍\n` +
            `╰─❀───────────❀─╯\n\n` +
            `▸ 🎵 *Song* : ${songQuery}\n` +
            `▸ 📢 *Channel* : ${channelJid}\n\n` +
            `▸ ⏳ Please wait...`
        );

        // Search using Wolvarex API
        let video = null;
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
                const result = data.data[0];
                video = {
                    videoId: result.id || result.videoId,
                    title: result.title,
                    timestamp: result.duration || result.timestamp || 'Unknown',
                    thumbnail: result.thumbnail || result.thumbnailUrl || '',
                    views: result.views || 0,
                    author: { name: result.author || 'Unknown' },
                    ago: result.ago || '',
                    url: result.url || `https://music.youtube.com/watch?v=${result.id}`
                };
            }
        } catch (e) {
            console.log('[csong] Search API error:', e.message);
        }

        // Fallback to yt-search if API fails
        if (!video) {
            const searchResult = await yts(songQuery);
            if (!searchResult.videos.length) {
                return reply(
                    `╭─❀───────────❀─╮\n` +
                    `   ❌ 𝑵𝒐 𝑹𝒆𝒔𝒖𝒍𝒕𝒔 ❌\n` +
                    `╰─❀───────────❀─╯\n\n` +
                    `▸ No songs found for "${songQuery}"`
                );
            }
            const v = searchResult.videos[0];
            video = {
                videoId: v.videoId,
                title: v.title,
                timestamp: v.timestamp,
                thumbnail: v.thumbnail,
                views: v.views,
                author: { name: v.author?.name || 'Unknown' },
                ago: v.ago || '',
                url: v.url
            };
        }

        const videoId = video.videoId;
        const title = video.title;
        const duration = video.timestamp;
        const thumbnail = video.thumbnail;
        const views = video.views;
        const author = video.author?.name || 'Unknown';
        const ago = video.ago || '';
        const videoUrl = video.url;

        // Download using Wolvarex API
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
        }

        if (!downloadUrl) {
            return reply(
                `╭─❀───────────❀─╮\n` +
                `   ❌ 𝑫𝒐𝒘𝒏𝒍𝒐𝒂𝒅 𝑬𝒓𝒓𝒐𝒓 ❌\n` +
                `╰─❀───────────❀─╯\n\n` +
                `▸ Could not get download link!`
            );
        }

        await reply(
            `╭─❀───────────❀─╮\n` +
            `   🎵 𝑭𝒐𝒖𝒏𝒅! 🎵\n` +
            `╰─❀───────────❀─╯\n\n` +
            `▸ 🎵 *Title* : ${title}\n` +
            `▸ ⏱️ *Duration* : ${duration}\n` +
            `▸ 👤 *Artist* : ${author}\n\n` +
            `▸ ⏳ Converting & Sending...`
        );

        const unique = Date.now();
        const tempDir = path.join(__dirname, 'temp');
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

        const mp3Path = path.join(tempDir, `csong_${unique}.mp3`);
        const introPath = path.join(tempDir, `intro_${unique}.mp3`);
        const mixPath = path.join(tempDir, `mix_${unique}.mp3`);
        const opusPath = path.join(tempDir, `csong_${unique}.opus`);

        // Download audio
        const audioResponse = await axios.get(downloadUrl, {
            responseType: 'arraybuffer',
            timeout: 120000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });
        fs.writeFileSync(mp3Path, Buffer.from(audioResponse.data));

        const cfg = readEnvSync(ownerNumber);

        // Generate TTS intro
        let hasIntro = false;
        try {
            const introText = (cfg && cfg.CSONG_INTRO_TEXT) ? cfg.CSONG_INTRO_TEXT : "🌟 Powered by ZETA MD";
            const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(introText)}&tl=en&client=tw-ob`;
            const introResp = await axios.get(ttsUrl, {
                responseType: 'arraybuffer',
                timeout: 15000
            });
            fs.writeFileSync(introPath, Buffer.from(introResp.data));
            hasIntro = true;
        } catch (e) {
            console.log('[csong] TTS intro skip:', e.message);
        }

        // Mix audio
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
   🎵 𝑵𝒐𝒘 𝑷𝒍𝒂𝒚𝒊𝒏𝒈 🎵
╰─❀───────────❀─╯

▸ 🎵 *Title* : {title}
▸ ⏱️ *Duration* : {duration}
▸ 👁️ *Views* : {views}
▸ 👤 *Artist* : {author}
▸ 🕐 *Uploaded* : {ago}

▸ 🔗 *Link* : {videoUrl}

╰─❀───────────❀─╯
   🕊️ 𝑬𝒏𝒋𝒐𝒚 𝒕𝒉𝒆 𝑴𝒖𝒔𝒊𝒄 🕊️
╰─❀───────────❀─╯`;

        const csongTemplate = (cfg && cfg.CSONG_MSG) ? cfg.CSONG_MSG : defaultCsongMsg;

        const cuteMsg = csongTemplate
            .replace(/{title}/g, title)
            .replace(/{duration}/g, duration || 'Unknown')
            .replace(/{views}/g, views ? views.toLocaleString() : 'Unknown')
            .replace(/{author}/g, author)
            .replace(/{ago}/g, ago)
            .replace(/{videoUrl}/g, videoUrl);

        // Send thumbnail with caption
        await sendNewsletterMedia(
            conn,
            channelJid,
            { url: thumbnail || 'https://i.ibb.co/2s5Z5YF/logo.png' },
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

        // Cleanup
        [mp3Path, introPath, mixPath, opusPath].forEach(f => {
            try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (e) {}
        });

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
        reply(
            `╭─❀───────────❀─╮\n` +
            `   ✅ 𝑺𝒆𝒏𝒕 𝑺𝒖𝒄𝒄𝒆𝒔𝒔𝒇𝒖𝒍𝒍𝒚 ✅\n` +
            `╰─❀───────────❀─╯\n\n` +
            `▸ 🎵 *Song* : ${title}\n` +
            `▸ 👤 *Artist* : ${author}\n` +
            `▸ 📢 *Channel* : ${channelJid}\n\n` +
            `╰─❀───────────❀─╯\n` +
            `   🎉 Enjoy the Music! 🎉`
        );

    } catch (e) {
        console.error('[csong] Error:', e);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });

        let errorMsg = 
            `╭─❀───────────❀─╮\n` +
            `   ❌ 𝑬𝒓𝒓𝒐𝒓 ❌\n` +
            `╰─❀───────────❀─╯\n\n`;
        
        if (e.code === 'ECONNABORTED' || e.message?.includes('timeout')) {
            errorMsg += `▸ ⏱️ *Request Timeout*\n▸ Please try again!`;
        } else {
            errorMsg += `▸ ⚠️ *${e.message || 'Unknown Error'}*\n▸ Please try again later!`;
        }
        reply(errorMsg);
    }
});
