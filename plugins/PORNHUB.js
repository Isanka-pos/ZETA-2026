const { cmd } = require('../command');
const axios = require('axios');

const VERCEL_API = 'https://porn-hub-scrap.vercel.app/api';

// ── PORNHUB SEARCH COMMAND (.ph <query>) ──
cmd({
    pattern: 'pornhub',
    alias: ['', ''],
    react: '🔞',
    category: 'download',
    desc: 'Search videos on Pornhub matching the query',
    filename: __filename
},
async (sock, mek, m, { reply, text, prefix }) => {
    try {
        if (!text) return reply(`⚠️ Searching keyword එකක් ලබාදෙන්න!\n\nUsage: \`${prefix}pornhub <query>\``);

        // API Request එකට Match हुने Keyword එක යැවීම
        const res = await axios.get(`${VERCEL_API}/search?q=${encodeURIComponent(text.trim())}`);
        const data = res.data;

        if (!data.success || !data.data || data.data.length === 0) {
            return reply(`❌ "${text}" සඳහා කිසිදු වීඩියෝවක් හමුවූයේ නැත.`);
        }

        let txt = `🎬 *PORNHUB SEARCH RESULTS MATCHED FOR:* _"${text}"_\n\n`;
        
        // Match වෙන Search items Loop කර පෙන්වීම
        data.data.forEach((item, index) => {
            txt += `*${index + 1}. ${item.title}*\n`;
            txt += `⏱️ Duration: \`${item.duration}\` | 👁️ Views: \`${item.views}\`\n`;
            txt += `📥 Direct Link: \`${prefix}phdl ${item.page_link}\`\n\n`;
        });

        txt += `_Direct Download Link එක ලබාගැනීමට \`${prefix}phdl <link>\` command එක copypaste කර යවන්න._`;
        return reply(txt);

    } catch (e) {
        return reply(`❌ Request Match Error: ${e.message}`);
    }
});

// ── PORNHUB DIRECT DOWNLOAD EXTRACTOR (.phdl <url>) ──
cmd({
    pattern: 'phdl',
    alias: ['pornhubdl', 'phdownload'],
    react: '📥',
    category: 'download',
    desc: 'Extract direct MP4 / HLS streams matching Pornhub video URL',
    filename: __filename
},
async (sock, mek, m, { reply, text }) => {
    try {
        if (!text) return reply('⚠️ Pornhub video URL එක ලබාදෙන්න!');

        // Matched URL එකෙන් Stream Extract කිරීම
        const res = await axios.get(`${VERCEL_API}/download?url=${encodeURIComponent(text.trim())}`);
        const data = res.data;

        if (!data.success || !data.download_links || data.download_links.length === 0) {
            return reply('❌ Direct download links extract කරගැනීමට නොහැකි විය.');
        }

        let txt = `🎥 *${data.title}*\n\n`;
        txt += `*Matched Stream & Download Links:*\n\n`;

        data.download_links.forEach((item) => {
            const qualityLabel = Array.isArray(item.quality) ? 'Direct MP4' : `${item.quality}p`;
            txt += `▫️ *Quality:* ${qualityLabel} (${item.format.toUpperCase()})\n🔗 ${item.url}\n\n`;
        });

        return reply(txt);

    } catch (e) {
        return reply(`❌ Extraction Error: ${e.message}`);
    }
});
