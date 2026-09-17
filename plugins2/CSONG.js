// plugins/channel_song.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// Bold Sans Serif Font
const bold = (text) => {
    const map = {
        'A':'𝗔','B':'𝗕','C':'𝗖','D':'𝗗','E':'𝗘','F':'𝗙','G':'𝗚','H':'𝗛','I':'𝗜','J':'𝗝','K':'𝗞','L':'𝗟','M':'𝗠','N':'𝗡',
        'O':'𝗢','P':'𝗣','Q':'𝗤','R':'𝗥','S':'𝗦','T':'𝗧','U':'𝗨','V':'𝗩','W':'𝗪','X':'𝗫','Y':'𝗬','Z':'𝗭',
        'a':'𝗮','b':'𝗯','c':'𝗰','d':'𝗱','e':'𝗲','f':'𝗳','g':'𝗴','h':'𝗵','i':'𝗶','j':'𝗷','k':'𝗸','l':'𝗹','m':'𝗺','n':'𝗻',
        'o':'𝗼','p':'𝗽','q':'𝗾','r':'𝗿','s':'𝘀','t':'𝘁','u':'𝘂','v':'𝘃','w':'𝘄','x':'𝘅','y':'𝘆','z':'𝘇',
        '0':'𝟬','1':'𝟭','2':'𝟮','3':'𝟯','4':'𝟰','5':'𝟱','6':'𝟲','7':'𝟳','8':'𝟴','9':'𝟵'
    };
    return text.toString().split('').map(c => map[c] || c).join('');
};

const API_KEY = 'wxa_f_1aee13e60b';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

cmd({
    pattern: 'csong',
    alias: ['channelsong'],
    desc: 'Search YouTube song and send to a WhatsApp channel',
    category: 'download',
    react: '🎵',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '.';
        const fullInput = args.join(' ').trim();
        const inputParts = fullInput.split(' ');

        // Channel JID එක detect කරගැනීම
        let targetChannelJid = inputParts[0];
        let searchQuery = inputParts.slice(1).join(' ');

        // Channel message එකකට reply කරලා යැව්වොත් auto-detect
        const ctx = mek.message?.extendedTextMessage?.contextInfo;
        if (ctx?.remoteJid?.endsWith('@newsletter')) {
            targetChannelJid = ctx.remoteJid;
            searchQuery = fullInput;
        }

        if (!targetChannelJid || !targetChannelJid.endsWith('@newsletter')) {
            return reply(`🎵 ${bold('CHANNEL SONG DOWNLOADER')}

${bold('Usage:')}
${bold(`${prefix}csong <channel_jid> <song_name>`)}

${bold('Example:')}
${bold(`${prefix}csong 12036304xxxxxxxxxx@newsletter Dannawada mawa`)}

💡 ${bold('Tip: Channel post එකකට reply කරලා')} ${bold(`${prefix}csong <song_name>`)} ${bold('යැව්වොත් auto-target වෙනවා')}
${bold('Powered by ZETA MD')}`);
        }

        if (!searchQuery) {
            return reply(`⚠️ ${bold('Channel JID එකට පස්සේ සින්දුවේ නම දෙන්න!')}\nExample: \`.csong 12036...@newsletter Dannawada mawa\``);
        }

        // Channel එකට access තියෙනවද බලනවා
        try {
            const meta = await conn.newsletterMetadata(targetChannelJid);
            if (!meta) {
                return reply(`❌ ${bold('මේ channel එකට access නෑ. JID එක check කරන්න, bot Admin ද බලන්න.')}`);
            }
        } catch (e) {
            console.log('[csong] newsletterMetadata warn:', e?.message);
        }

        const loading = await reply(`🔍 ${bold('YouTube එකේ සොයමින්...')}\n📌 ${bold(searchQuery)}`);

        // Search
        const searchUrl = `https://apis.xwolf.space/api/music/ytmp3-search?q=${encodeURIComponent(searchQuery)}&provider=ytmp3&key=${API_KEY}`;
        const searchApi = await axios.get(searchUrl).catch(() => null);

        if (!searchApi?.data?.success || !Array.isArray(searchApi.data.tracks)) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ ${bold('මේකට results නෑ:')} ${bold(searchQuery)}`);
        }

        const results = searchApi.data.tracks.slice(0, 10);

        let text = `🎵 ${bold('CHANNEL SONG SEARCH')}\n\n`;
        text += `📢 ${bold('Target Channel')} : ${bold(targetChannelJid)}\n`;
        text += `🔍 ${bold('Query')} : ${bold(searchQuery)}\n\n`;
        text += `───────────────────\n\n`;

        results.forEach((item, i) => {
            const title = item.title || 'Unknown';
            const artist = item.artist ? ` | 👤 ${item.artist}` : '';
            const dur = item.duration || 'N/A';
            text += `${bold(String(i + 1))}. ${bold(title)}\n⏱️ ${bold(dur)}${bold(artist)}\n\n`;
        });

        text += `💡 ${bold('Number එකක් (1-10) reply කරන්න channel එකට යවන්න!')}\n\n${bold('Powered by ZETA MD')}`;

        try {
            await conn.sendMessage(from, { text, edit: loading.key });
        } catch (_) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(text);
        }

        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

        // ---- Reply listener ----
        let answered = false;

        const handler = async (update) => {
            try {
                const msg = update?.messages?.[0];
                if (!msg || answered) return;
                if (msg.key?.remoteJid !== from || msg.key?.fromMe) return;

                const body = (msg.message?.conversation || msg.message?.extendedTextMessage?.text || '').trim();
                if (!/^\d+$/.test(body)) return;

                const num = parseInt(body);
                if (num < 1 || num > results.length) return;

                answered = true;
                conn.ev.off('messages.upsert', handler);

                const song = results[num - 1];
                const dlMsg = await reply(`⏳ ${bold('Download කර channel එකට යවමින්...')}\n📌 ${bold(song.title)}`);

                // Download
                const songId = song.id;
                const ytUrl = encodeURIComponent(song.youtubeURL || `https://music.youtube.com/watch?v=${songId}`);
                const dlUrl = `https://apis.xwolf.space/api/music/ytmp3-download?id=${songId}&url=${ytUrl}&provider=ytmp3&key=${API_KEY}`;

                const apiRes = await axios.get(dlUrl).catch(() => null);
                const data = apiRes?.data;
                const audioUrl = data?.downloadURL || data?.directURL || data?.proxyURL;

                if (!data?.success || !audioUrl) {
                    await conn.sendMessage(from, { delete: dlMsg.key }).catch(() => {});
                    return reply(`❌ ${bold('Audio download කරන්න බැරි වුණා.')}`);
                }

                const caption =
                    `╭━━━〔 🎵 *NEW SONG UPLOAD* 🎵 〕━━━╮\n\n` +
                    `🎶 *Title*    : ${song.title || 'Unknown'}\n` +
                    `👤 *Artist*   : ${song.artist || 'Unknown'}\n` +
                    `⏱️ *Duration* : ${song.duration || 'N/A'}\n\n` +
                    `╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯\n\n` +
                    `> ⚡ *Uploaded by ZETA MD Bot*`;

                try {
                    // 1) Thumbnail + caption
                    if (song.thumbnail) {
                        await conn.sendMessage(targetChannelJid, {
                            image: { url: song.thumbnail },
                            caption
                        });
                    } else {
                        await conn.sendMessage(targetChannelJid, { text: caption });
                    }

                    // Channel එකට එක දිගට යවන්න එපා, පොඩි delay එකක්
                    await sleep(1500);

                    // 2) Audio — newsletter වලට externalAdReply දාන්න එපා
                    await conn.sendMessage(targetChannelJid, {
                        audio: { url: audioUrl },
                        mimetype: 'audio/mpeg',
                        ptt: false,
                        fileName: `${(song.title || 'song').replace(/[^\w\s-]/g, '').trim() || 'song'}.mp3`
                    });

                    await conn.sendMessage(from, {
                        text: `✅ ${bold('සින්දුව channel එකට යැව්වා!')}`
                    }, { quoted: msg });

                    await conn.sendMessage(from, { delete: dlMsg.key }).catch(() => {});
                } catch (sendErr) {
                    console.error('[csong] channel send error:', sendErr);
                    await conn.sendMessage(from, { delete: dlMsg.key }).catch(() => {});
                    return reply(`❌ ${bold('Channel එකට යවන්න බැරි වුණා.')}\n${sendErr.message}\n\n${bold('Bot එක channel එකේ Admin ද කියලා බලන්න.')}`);
                }
            } catch (e) {
                console.error('[csong] handler error:', e);
            }
        };

        conn.ev.on('messages.upsert', handler);
        setTimeout(() => { if (!answered) conn.ev.off('messages.upsert', handler); }, 60000);

    } catch (err) {
        console.error('❌ CSONG ERROR:', err);
        return reply(`❌ ${bold('Error:')} ${err.message}`);
    }
});
