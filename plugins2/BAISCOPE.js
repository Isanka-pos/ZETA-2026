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

        await reply(`⏳ *Baiscope වෙතින් "${q}" පිළිබඳ තොරතුරු සොයමින් පවතී...*`);

        // 1. Search Request
        const searchApiUrl = `https://baiscope-lk.vercel.app/search?q=${encodeURIComponent(q)}`;
        let searchRes;
        
        try {
            searchRes = await axios.get(searchApiUrl, { timeout: 15000 });
        } catch (err) {
            return reply(`❌ *Search API එක සම්බන්ධ කරගැනීමට නොහැකි විය. පසුව නැවත උත්සාහ කරන්න.*`);
        }

        const results = searchRes.data?.result || searchRes.data?.data || searchRes.data;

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
        resultText += `🔢 *Subtitle ZIP එක ලබා ගැනීමට අංකය (1-${topResults.length}) යවන්න.*\n\n`;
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
        const movieUrl = selectedMovie.url || selectedMovie.link;

        if (!movieUrl) {
            return reply(`❌ *තෝරාගත් චිත්‍රපටයට අදාළ Link එක හමු නොවීය.*`);
        }

        await reply(`⏳ *"${selectedMovie.title || 'Movie'}" සඳහා Subtitle Link එක ලබාගනිමින් පවතී...*`);

        // 2. Download Request (Direct URL Parameter)
        const dlApiUrl = `https://baiscope-lk.vercel.app/dl?url=${movieUrl}`;
        let dlRes;

        try {
            dlRes = await axios.get(dlApiUrl, { timeout: 20000 });
        } catch (dlErr) {
            console.error('Baiscope DL API Error:', dlErr.message);
            return reply(`❌ *Subtitle Zip එක ලබා ගැනීමට නොහැකි විය (Server Error 500).* Baiscope වෙබ් අඩවියේ හෝ API එකෙහි දෝෂයක් පවතී.`);
        }

        const data = dlRes.data;
        if (!data) {
            return reply(`❌ *Subtitle තොරතුරු ලබා ගැනීමට නොහැකි විය.*`);
        }

        const title = data.title || selectedMovie.title || 'Baiscope_Subtitle';
        
        let zipLink = data.dl_link || 
                      data.zip_link || 
                      data.subtitle_url || 
                      data.dl_url || 
                      data.sub_link || 
                      data.download_link || 
                      data.link || 
                      data.url;

        if (!zipLink && Array.isArray(data.dl_links) && data.dl_links.length > 0) {
            zipLink = data.dl_links[0].link || data.dl_links[0].url;
        }

        if (!zipLink || typeof zipLink !== 'string') {
            return reply(`❌ *Subtitle Zip Link එක සොයා ගැනීමට නොහැකි විය.*`);
        }

        const safeFileName = title.replace(/[^a-zA-Z0-9]/g, '_');

        // Text Message එකක් ලෙස ZIP Link එක යැවීම
        await reply(`🎬 *${title}*\n\n📥 *Direct ZIP Download Link:*\n${zipLink}\n\n*⚡ Powered by ZETA MD*`);

        // Document එකක් ලෙස ZIP File එක Direct Send කිරීම
        try {
            await conn.sendMessage(from, {
                document: { url: zipLink },
                mimetype: 'application/zip',
                fileName: `${safeFileName}_Subtitle.zip`,
                caption: `📦 *${title} Subtitle ZIP File*`
            }, { quoted: replyMsg.msg });
        } catch (docErr) {
            console.error('Direct Document Send Error:', docErr.message);
        }

    } catch (error) {
        console.error('Baiscope General Error:', error);
        return reply(`❌ *දෝෂයක් සිදු විය:* ${error.message}`);
    }
});

