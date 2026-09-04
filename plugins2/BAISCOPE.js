// plugins/baiscope.js

const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: 'baiscope',
    desc: 'Search movies and download subtitles from Baiscope.lk',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        if (!q) {
            return reply(`❌ *කරුණාකර Movie එකේ නම ලබාදෙන්න.*\n\n*උදාහරණ:* \n.baiscope Avatar`);
        }

        await reply(`⏳ *Baiscope.lk වෙතින් "${q}" පිළිබඳ තොරතුරු සොයමින් පවතී...*`);

        const apiUrl = `https://baiscope-lk.vercel.app/search?q=${encodeURIComponent(q)}`;
        const response = await axios.get(apiUrl, { timeout: 15000 });

        const results = response.data.result || response.data.data || response.data;

        if (!Array.isArray(results) || results.length === 0) {
            return reply(`❌ *"${q}" සඳහා කිසිදු තොරතුරක් හමු නොවීය.*`);
        }

        const topResults = results.slice(0, 10);
        let resultText = `🎬 *BAISCOPE MOVIE SEARCH* 🎬\n\n`;

        topResults.forEach((item, index) => {
            const title = item.title || item.name || 'Unknown Title';
            resultText += `*${index + 1}.* ${title}\n`;
        });

        resultText += `\n───────────────────\n`;
        resultText += `🔢 *Subtitle ZIP ලබා ගැනීමට අංකය (1-${topResults.length}) යවන්න.* (තත්පර 60ක් ඇතුළත)\n\n`;
        resultText += `*⚡ Powered by ZETA MD*`;

        await reply(resultText);

        // User Selection Listener
        const replyMsg = await new Promise((resolve) => {
            let done = false;

            const handler = (update) => {
                const msg = update?.messages?.[0];
                if (!msg || msg.key?.remoteJid !== from || msg.key?.fromMe) return;

                const text = (
                    msg.message?.conversation ||
                    msg.message?.extendedTextMessage?.text ||
                    ''
                ).trim();

                const num = parseInt(text);

                if (!isNaN(num) && num >= 1 && num <= topResults.length) {
                    done = true;
                    conn.ev.off('messages.upsert', handler);
                    resolve({ msg, selectedIndex: num - 1 });
                }
            };

            conn.ev.on('messages.upsert', handler);

            setTimeout(() => {
                if (done) return;
                conn.ev.off('messages.upsert', handler);
                resolve(null);
            }, 60000);
        });

        if (!replyMsg) return;

        const selectedMovie = topResults[replyMsg.selectedIndex];
        const selectedUrl = selectedMovie.url || selectedMovie.link;

        if (!selectedUrl) {
            return reply(`❌ *තෝරාගත් චිත්‍රපටයට අදාළ Link එක හමු නොවීය.*`);
        }

        await reply(`⏳ *"${selectedMovie.title || 'Movie'}" සඳහා Subtitle Download කරමින් පවතී...*`);

        // Subtitle Info ලබා ගැනීම
        const dlApiUrl = `https://baiscope-lk.vercel.app/dl?url=${encodeURIComponent(selectedUrl)}`;
        const dlResponse = await axios.get(dlApiUrl, { timeout: 20000 });

        if (!dlResponse.data) {
            return reply(`❌ *තොරතුරු ලබා ගැනීමට නොහැකි විය.*`);
        }

        const data = dlResponse.data;
        const title = data.title || selectedMovie.title || 'Baiscope_Subtitle';
        
        // Zip Link එක සොයා ගැනීම
        const zipLink = data.dl_link || data.zip_link || data.subtitle_url || data.dl_url || data.link || data.url;

        // Subtitle Zip File එක Download කර යැවීම
        if (zipLink && typeof zipLink === 'string' && zipLink.startsWith('http')) {
            try {
                const zipResponse = await axios.get(zipLink, {
                    responseType: 'arraybuffer',
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36',
                        'Referer': 'https://www.baiscope.lk/',
                        'Accept': '*/*'
                    },
                    timeout: 30000
                });

                const zipBuffer = Buffer.from(zipResponse.data);

                // Download වූ File එක Valid Zip එකක්දැයි පරීක්ෂා කිරීම (HTML Error page එකක් නොවන බව තහවුරු කරගැනීම)
                if (zipBuffer.toString('utf8', 0, 15).includes('<!DOCTYPE html>')) {
                    throw new Error('Received HTML response instead of ZIP file');
                }

                const safeFileName = title.replace(/[^a-zA-Z0-9]/g, '_');

                await conn.sendMessage(from, {
                    document: zipBuffer,
                    mimetype: 'application/zip',
                    fileName: `${safeFileName}_Subtitle.zip`,
                    caption: `📦 *${title} Sinhala Subtitle Zip*\n\n*⚡ Powered by ZETA MD*`
                }, { quoted: replyMsg.msg });

            } catch (dlError) {
                console.error('ZIP Download Error:', dlError.message);
                return reply(`⚠️ *Subtitle Zip එක Direct Download කිරීමට නොහැකි විය.*\n\n🔗 *Direct Link:* ${zipLink}`);
            }
        } else {
            return reply(`❌ *Subtitle Zip Link එක හමු නොවීය.*`);
        }

    } catch (error) {
        console.error('Baiscope Error:', error.message);
        return reply(`❌ *ක්‍රියාවලිය අතරතුර දෝෂයක් සිදු විය.*`);
    }
});

