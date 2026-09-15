const axios = require('axios');

module.exports = {
    name: 'alldl',
    category: 'downloader',
    desc: 'Download videos/audios from various platforms',
    async execute(conn, mek, args, { reply, from }) {
        try {
            const textUrl = args[0];
            if (!textUrl) {
                return reply('❌ *Please provide a valid media link!*\n\n💡 *Example:* `.alldl https://youtu.be/72OHzo4sclo`');
            }

            const apiUrl = `https://multidl.kcey.workers.dev/?url=${encodeURIComponent(textUrl)}`;
            const response = await axios.get(apiUrl, { timeout: 10000 });
            const resData = response.data;

            if (!resData?.status || !resData?.result?.success) {
                return reply('❌ *Failed to fetch media. Please check your link.*');
            }

            const data = resData.result.data;
            const downloads = data.downloads || [];

            if (downloads.length === 0) {
                return reply('❌ *No download links found!*');
            }

            const duration = data.duration 
                ? `${Math.floor(data.duration / 60)}m ${data.duration % 60}s` 
                : 'N/A';

            let caption = `✨ *━━━ MULTI DOWNLOADER ━━━* ✨\n\n`;
            caption += `📝 *Title:* ${data.title || 'No Title'}\n`;
            caption += `🌐 *Platform:* ${(data.platform || 'UNKNOWN').toUpperCase()}\n`;
            caption += `⏱️ *Duration:* ${duration}\n\n`;
            caption += `📥 *AVAILABLE QUALITIES:*\n`;
            caption += `───────────────────\n`;

            downloads.forEach((item, index) => {
                caption += `${index + 1}. 🎬 *Quality:* ${item.label} (${item.ext.toUpperCase()})\n`;
            });

            caption += `───────────────────\n`;
            caption += `💡 *Use the links above to download your file.*\n\n`;
            caption += `👑 *Powered by MULTI-DL API*`;

            if (data.thumbnail) {
                await conn.sendMessage(from, {
                    image: { url: data.thumbnail },
                    caption: caption
                }, { quoted: mek });
            } else {
                await reply(caption);
            }

        } catch (error) {
            console.error('AllDL Command Error:', error);
            reply('❌ *An error occurred while processing your request.*');
        }
    }
};

