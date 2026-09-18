// plugins/channel_song.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');

const TMP = path.join(__dirname, '../tmp');
if (!fs.existsSync(TMP)) fs.mkdirSync(TMP, { recursive: true });

// Bold Sans Serif Font (𝗔, 𝗕, 𝗖)
const bold = (text) => {
    const map = {
        'A': '𝗔', 'B': '𝗕', 'C': '𝗖', 'D': '𝗗', 'E': '𝗘', 'F': '𝗙', 'G': '𝗚',
        'H': '𝗛', 'I': '𝗜', 'J': '𝗝', 'K': '𝗞', 'L': '𝗟', 'M': '𝗠', 'N': '𝗡',
        'O': '𝗢', 'P': '𝗣', 'Q': '𝗤', 'R': '𝗥', 'S': '𝗦', 'T': '𝗧', 'U': '𝗨',
        'V': '𝗩', 'W': '𝗪', 'X': '𝗫', 'Y': '𝗬', 'Z': '𝗭',
        'a': '𝗮', 'b': '𝗯', 'c': '𝗰', 'd': '𝗱', 'e': '𝗲', 'f': '𝗳', 'g': '𝗴',
        'h': '𝗵', 'i': '𝗶', 'j': '𝗷', 'k': '𝗸', 'l': '𝗹', 'm': '𝗺', 'n': '𝗻',
        'o': '𝗼', 'p': '𝗽', 'q': '𝗾', 'r': '𝗿', 's': '𝘀', 't': '𝘁', 'u': '𝘂',
        'v': '𝘃', 'w': '𝘄', 'x': '𝘅', 'y': '𝘆', 'z': '𝘇',
        '0': '𝟬', '1': '𝟭', '2': '𝟮', '3': '𝟯', '4': '𝟰', '5': '𝟱', '6': '𝟲', '7': '𝟳', '8': '𝟴', '9': '𝟵'
    };
    return text.toString().split('').map(char => map[char] || char).join('');
};

const API_KEY = 'wxa_f_1aee13e60b';

// Pull whatever role field the metadata response actually has (WA's own
// GraphQL response shape isn't strictly documented), so we can warn early
// instead of silently failing after the user already picked a song.
function extractViewerRole(metadata) {
    return metadata?.viewer_metadata?.role
        || metadata?.viewer_metadata?.viewer_role
        || metadata?.role
        || null;
}

cmd({
    pattern: 'csong',
    alias: ['channelsong'],
    desc: 'Search YouTube song and send to a specific channel',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    try {
        const prefix = config.PREFIX || '.';
        const fullInput = args.join(' ').trim();

        const inputParts = fullInput.split(' ');
        const targetChannelJid = inputParts[0];
        const searchQuery = inputParts.slice(1).join(' ');

        if (!targetChannelJid || (!targetChannelJid.includes('@newsletter') && !targetChannelJid.includes('@g.us'))) {
            return reply(`🎵 ${bold('CHANNEL SONG DOWNLOADER')}

${bold('Usage:')}
${bold(`${prefix}csong <channel_jid> <song_name>`)}

${bold('Example:')}
${bold(`${prefix}csong 12036304xxxxxxxxxx@newsletter Dannawada mawa`)}

💡 ${bold('Then reply with the song number to send it to the channel!')}
${bold('Powered by ZETA MD')}`);
        }

        if (!searchQuery) {
            return reply(`⚠️ ${bold('Please provide a song name after Channel JID!')}\nExample: \`.csong <channel_jid> Dannawada mawa\``);
        }

        // ── Pre-flight check: does this channel exist, and can we actually
        //    post to it? Catching this NOW (before the user picks a song)
        //    avoids the old "search worked, pick worked, then silent fail
        //    at the very end" problem.
        if (targetChannelJid.includes('@newsletter')) {
            try {
                const metadata = await conn.newsletterMetadata('jid', targetChannelJid);
                if (!metadata) {
                    return reply(`❌ ${bold('Channel not found.')} Check the JID and try again.`);
                }
                const role = extractViewerRole(metadata);
                if (role && !['ADMIN', 'OWNER'].includes(String(role).toUpperCase())) {
                    return reply(`⚠️ ${bold('Bot is not an admin/owner of that channel')} (role: ${role}).\nOnly channel admins can post — make the bot an admin first.`);
                }
            } catch (metaErr) {
                return reply(`❌ ${bold('Could not load that channel.')} Make sure the JID is correct and the bot has access.\n\n_${metaErr.message}_`);
            }
        }

        const loading = await reply(`🔍 ${bold('Searching YouTube for Song...')}\n📌 ${bold(searchQuery)}`);

        // Search API Request
        const searchUrl = `https://apis.xwolf.space/api/music/ytmp3-search?q=${encodeURIComponent(searchQuery)}&provider=ytmp3&key=${API_KEY}`;
        const searchApi = await axios.get(searchUrl).catch(() => null);

        if (!searchApi || !searchApi.data || !searchApi.data.success || !searchApi.data.tracks) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ ${bold('No results found for:')} ${bold(searchQuery)}`);
        }

        const limitedResults = searchApi.data.tracks.slice(0, 10);

        let responseText = `🎵 ${bold('CHANNEL SONG SEARCH')}\n\n`;
        responseText += `📢 ${bold('Target Channel')} : ${bold(targetChannelJid)}\n`;
        responseText += `🔍 ${bold('Query')} : ${bold(searchQuery)}\n\n`;
        responseText += `───────────────────\n\n`;

        limitedResults.forEach((item, index) => {
            const title = item.title || 'Unknown Title';
            const artist = item.artist ? ` | 👤 ${item.artist}` : '';
            const duration = item.duration || 'N/A';

            responseText += `${bold((index + 1).toString())}. ${bold(title)}\n`;
            responseText += `⏱️ ${bold(duration)}${bold(artist)}\n\n`;
        });

        responseText += `💡 ${bold('Reply to this message with a number (1-10) to send that song directly to the channel!')}\n\n`;
        responseText += `${bold('Powered by ZETA MD')}`;

        try {
            await conn.sendMessage(from, { text: responseText, edit: loading.key });
        } catch (_) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(responseText);
        }

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

        // Event Listener Logic
        let isAnswered = false;

        const messageHandler = async (update) => {
            try {
                const msg = update?.messages?.[0];
                if (!msg || isAnswered) return;
                if (msg.key?.remoteJid !== from || msg.key?.fromMe) return;

                // Only the person who ran .csong can pick a number — anyone
                // else replying "3" in the chat shouldn't be able to hijack it.
                const replySenderJid = msg.key?.participant || msg.key?.remoteJid;
                if (sender && replySenderJid && replySenderJid !== sender) return;

                const text = (
                    msg.message?.conversation ||
                    msg.message?.extendedTextMessage?.text ||
                    ''
                ).trim();

                if (/^\d+$/.test(text)) {
                    const num = parseInt(text);
                    if (num >= 1 && num <= limitedResults.length) {
                        isAnswered = true;
                        conn.ev.off('messages.upsert', messageHandler);

                        const selectedIndex = num - 1;
                        const selectedSong = limitedResults[selectedIndex];

                        const downloadingMsg = await reply(`⏳ ${bold('Downloading audio & sending to channel...')}\n📌 ${bold(selectedSong.title)}`);

                        const songId = selectedSong.id;
                        const ytUrl = encodeURIComponent(selectedSong.youtubeURL || `https://music.youtube.com/watch?v=${songId}`);
                        const dlApiUrl = `https://apis.xwolf.space/api/music/ytmp3-download?id=${songId}&url=${ytUrl}&provider=ytmp3&key=${API_KEY}`;

                        const apiRes = await axios.get(dlApiUrl).catch(() => null);
                        const resData = apiRes?.data;
                        const audioUrl = resData?.downloadURL || resData?.directURL || resData?.proxyURL;

                        if (!resData || !resData.success || !audioUrl) {
                            await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                            return reply(`❌ ${bold('Failed to download audio. API Error.')}`);
                        }

                        // ============================================
                        // 1️⃣ පළමුව CHANNEL එකට CAPTION MESSAGE එක යැවීම
                        // ============================================
                        const viewsRaw = selectedSong.views || selectedSong.viewCount || selectedSong.view_count;
                        const views = viewsRaw
                            ? (isNaN(Number(viewsRaw)) ? viewsRaw : Number(viewsRaw).toLocaleString())
                            : 'N/A';
                        const channelName = selectedSong.channel || selectedSong.artist || 'Unknown';
                        const uploaded = selectedSong.uploaded || selectedSong.uploadedAt || selectedSong.ago || selectedSong.publishDate || 'N/A';
                        const link = selectedSong.youtubeURL || (songId ? `https://youtube.com/watch?v=${songId}` : 'N/A');

                        let channelCaption = `🌸 𝑵𝒐𝒘 𝑷𝒍𝒂𝒚𝒊𝒏𝒈 🌸\n\n`;
                        channelCaption += `🎶 𝑻𝒊𝒕𝒍𝒆 : ${selectedSong.title || 'Unknown'}\n\n`;
                        channelCaption += `⏱ 𝑫𝒖𝒓𝒂𝒕𝒊𝒐𝒏 : ${selectedSong.duration || 'N/A'}\n`;
                        channelCaption += `👁 𝑽𝒊𝒆𝒘𝒔 : ${views}\n`;
                        channelCaption += `👤 𝑪𝒉𝒂𝒏𝒏𝒆𝒍 : ${channelName}\n`;
                        channelCaption += `🕒 𝑼𝒑𝒍𝒐𝒂𝒅𝒆𝒅 : ${uploaded}\n\n`;
                        channelCaption += `🔗 ${link}\n\n`;
                        channelCaption += `✨ 𝑬𝒏𝒋𝒐𝒚 𝒚𝒐𝒖𝒓 𝒎𝒖𝒔𝒊𝒄 🎧\n`;
                        channelCaption += `> ★彡 𝒁𝑬𝑻𝑨 𝑴𝑫 🧃🌸 彡★`;

                        try {
                            if (selectedSong.thumbnail) {
                                await conn.sendMessage(targetChannelJid, {
                                    image: { url: selectedSong.thumbnail },
                                    caption: channelCaption
                                });
                            } else {
                                await conn.sendMessage(targetChannelJid, { text: channelCaption });
                            }
                        } catch (captionErr) {
                            await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                            return reply(`❌ ${bold('Failed to post caption to channel.')}\n_${captionErr.message}_\n\nMake sure the bot is an *admin* of that channel.`);
                        }

                        // ============================================
                        // 2️⃣ ඊට පසු SONG FILE එක CHANNEL එකට යැවීම
                        // ============================================
                        // Neither "audio" nor "document" messages render on
                        // WhatsApp Channels yet (shows "doesn't support it" to
                        // every viewer) — Channels only reliably support Image/
                        // Video/GIF/Text/Poll. So we mux the audio + thumbnail
                        // into a real .mp4 (image stays still, audio plays) and
                        // send that as a *video* — which channels DO support.
                        let audioPath, imagePath, videoPath;
                        try {
                            const audioRes = await axios.get(audioUrl, { responseType: 'arraybuffer', timeout: 60000 });
                            const audioBuffer = Buffer.from(audioRes.data);

                            if (!audioBuffer || audioBuffer.length < 1000) {
                                throw new Error('Downloaded audio file is empty or too small — likely a dead link.');
                            }

                            const rand = Date.now();
                            audioPath = path.join(TMP, `${rand}.mp3`);
                            videoPath = path.join(TMP, `${rand}.mp4`);
                            fs.writeFileSync(audioPath, audioBuffer);

                            // Thumbnail as the still image — falls back to a plain
                            // background if there's no thumbnail or it fails to load.
                            imagePath = null;
                            if (selectedSong.thumbnail) {
                                try {
                                    const imgRes = await axios.get(selectedSong.thumbnail, { responseType: 'arraybuffer', timeout: 30000 });
                                    imagePath = path.join(TMP, `${rand}.jpg`);
                                    fs.writeFileSync(imagePath, Buffer.from(imgRes.data));
                                } catch (_) {
                                    imagePath = null;
                                }
                            }

                            await new Promise((resolve, reject) => {
                                const command = ffmpeg();
                                if (imagePath) {
                                    command.input(imagePath).inputOptions(['-loop', '1']);
                                } else {
                                    command.input('color=c=1a1a2e:s=640x640').inputFormat('lavfi');
                                }
                                command
                                    .input(audioPath)
                                    .outputOptions([
                                        '-c:v', 'libx264',
                                        '-tune', 'stillimage',
                                        '-c:a', 'aac',
                                        '-b:a', '192k',
                                        '-pix_fmt', 'yuv420p',
                                        '-shortest'
                                    ])
                                    .format('mp4')
                                    .on('end', resolve)
                                    .on('error', reject)
                                    .save(videoPath);
                            });

                            const videoBuffer = fs.readFileSync(videoPath);

                            // NOTE: no contextInfo/externalAdReply here — channels reject
                            // some quoted/ad-style metadata on media posts, which was
                            // silently killing the whole send.
                            await conn.sendMessage(targetChannelJid, {
                                video: videoBuffer,
                                mimetype: 'video/mp4',
                                caption: `🎵 ${selectedSong.title || 'Song'}`,
                                fileName: `${selectedSong.title || 'song'}.mp4`
                            });
                        } catch (audioErr) {
                            await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                            return reply(`⚠️ ${bold('Caption posted, but the song failed to send.')}\n_${audioErr.message}_`);
                        } finally {
                            try { if (audioPath) fs.unlinkSync(audioPath); } catch (_) {}
                            try { if (imagePath) fs.unlinkSync(imagePath); } catch (_) {}
                            try { if (videoPath) fs.unlinkSync(videoPath); } catch (_) {}
                        }

                        // User හට සාර්ථක වූ බව දැනුම් දීම
                        await conn.sendMessage(from, { text: `✅ ${bold('Song and Caption successfully uploaded to Channel!')}` }, { quoted: msg });
                        await conn.sendMessage(from, { delete: downloadingMsg.key }).catch(() => {});
                    }
                }
            } catch (err) {
                console.error("Channel Upload Error:", err);
                return reply(`❌ ${bold('Failed to send to channel. Make sure Bot is Admin in that channel.')}`);
            }
        };

        conn.ev.on('messages.upsert', messageHandler);

        setTimeout(() => {
            if (!isAnswered) {
                conn.ev.off('messages.upsert', messageHandler);
            }
        }, 60000);

    } catch (error) {
        console.error('❌ CSONG ERROR:', error);
        return reply(`❌ ${bold('Error:')} ${error.message}`);
    }
});

