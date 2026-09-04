// plugins/baiscope.js

const { cmd } = require('../command');
const axios = require('axios');

// 1. SEARCH COMMAND (.baiscope)
cmd({
    pattern: 'baiscope',
    desc: 'Search movies and get subtitles from Baiscope.lk',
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

        let resultText = `🎬 *BAISCOPE MOVIE SEARCH* 🎬\n\n`;

        const topResults = results.slice(0, 10);
        topResults.forEach((item, index) => {
            const title = item.title || item.name || 'Unknown Title';
            const url = item.url || item.link || 'N/A';
            resultText += `*${index + 1}.* ${title}\n🔗 Link: ${url}\n\n`;
        });

        resultText += `───────────────────\n`;
        resultText += `🔢 *Subtitle ZIP සහ Download Links ලබාගැනීමට මෙම පණිවිඩයට අදාළ අංකය (1-${topResults.length}) Reply කරන්න.*\n\n`;
        resultText += `*⚡ Powered by ZETA MD*`;

        return await reply(resultText);

    } catch (error) {
        console.error('Baiscope Search Error:', error);
        return reply(`❌ *සෙවීම අතරතුර දෝෂයක් සිදු විය.*`);
    }
});

// 2. NUMBER REPLY HANDLER (ලැබෙන අංකයට ප්‍රතිචාර දැක්වීම)
cmd({
    on: 'text'
},
async (conn, mek, m, { from, reply, body, isCmd }) => {
    try {
        if (isCmd) return;

        // Message එක Quoted එකක්ද සහ එය Baiscope Search Message එකක්දැයි පරීක්ෂා කිරීම
        const isQuoted = m.quoted && m.quoted.text && m.quoted.text.includes('BAISCOPE MOVIE SEARCH');
        if (!isQuoted) return;

        const selectedIndex = parseInt(body.trim());
        if (isNaN(selectedIndex) || selectedIndex < 1 || selectedIndex > 10) return;

        // Quoted Message එකෙන් Links වෙන් කර ගැනීම
        const quotedText = m.quoted.text;
        const linkMatches = quotedText.match(/🔗 Link: (https?:\/\/[^\s]+)/g);

        if (!linkMatches || !linkMatches[selectedIndex - 1]) {
            return reply(`❌ *තෝරාගත් අංකයට අදාළ Link එක සොයාගත නොහැකි විය.*`);
        }

        const selectedUrl = linkMatches[selectedIndex - 1].replace('🔗 Link: ', '').trim();

        await reply(`⏳ *අංක ${selectedIndex} සඳහා Subtitle Zip සහ Download Links ලබාගනිමින් පවතී...*`);

        // Subtitle සහ Links ලබා ගැනීම
        const apiUrl = `https://baiscope-lk.vercel.app/dl?url=${encodeURIComponent(selectedUrl)}`;
        const response = await axios.get(apiUrl, { timeout: 20000 });

        if (!response.data) {
            return reply(`❌ *තොරතුරු ලබා ගැනීමට නොහැකි විය.*`);
        }

        const data = response.data;
        const title = data.title || data.name || 'Baiscope Subtitle';
        const dlLinks = data.dl_links || data.download_links || data.links || [];
        const zipLink = data.zip_link || data.subtitle_url || data.dl_url || data.link || data.url;

        let captionText = `🎬 *BAISCOPE SUBTITLE & DOWNLOAD INFO* 🎬\n\n`;
        captionText += `📌 *Title:* ${title}\n\n`;

        if (Array.isArray(dlLinks) && dlLinks.length > 0) {
            captionText += `📥 *Movie Download Links:*\n`;
            dlLinks.forEach((item, index) => {
                const linkName = item.quality || item.title || `Link ${index + 1}`;
                const linkUrl = item.link || item.url;
                captionText += `*${index + 1}. ${linkName}*\n🔗 ${linkUrl}\n\n`;
            });
        }

        captionText += `*⚡ Powered by ZETA MD*`;

        await reply(captionText);

        // Subtitle ZIP File එකක් ඇත්නම් Download කර WhatsApp Document එකක් ලෙස යැවීම
        if (zipLink && typeof zipLink === 'string' && zipLink.startsWith('http')) {
            try {
                await reply(`⏳ *Subtitle ZIP File එක Download කර යවමින් පවතී...*`);

                const zipResponse = await axios.get(zipLink, {
                    responseType: 'arraybuffer',
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
                    },
                    timeout: 30000
                });

                const zipBuffer = Buffer.from(zipResponse.data);
                const safeFileName = title.replace(/[^a-zA-Z0-9]/g, '_');

                await conn.sendMessage(from, {
                    document: zipBuffer,
                    mimetype: 'application/zip',
                    fileName: `${safeFileName}_Subtitle.zip`,
                    caption: `📦 *${title} Sinhala Subtitle Zip*`
                }, { quoted: mek });

            } catch (dlError) {
                console.error('ZIP Download Error:', dlError);
                return reply(`⚠️ *Subtitle Zip File එක Direct යැවීමට නොහැකි විය. කරුණාකර ඉහත ලබාදී ඇති Link එක භාවිත කරන්න.*`);
            }
        }

    } catch (error) {
        console.error('Number Reply Error:', error);
    }
});
