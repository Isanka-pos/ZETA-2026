const { cmd } = require('../command');
const axios = require('axios');

const VERCEL_API = 'https://porn-hub-scrap.vercel.app/api';

// ── MAIN PLUGIN COMMAND ──
cmd({
    pattern: 'adult',
    alias: ['ph', 'xnxx', 'pornhub', 'xnxsearch'],
    react: '🔞',
    category: 'download',
    desc: 'Search and download videos from Pornhub & XNXX',
    filename: __filename
},
async (conn, mek, m, { from, q, text, reply, prefix, command }) => {
    try {
        let searchQuery = q || text || '';

        // Command Name එක Query එකෙන් ඉවත් කිරීම
        if (searchQuery.toLowerCase().startsWith(command.toLowerCase())) {
            searchQuery = searchQuery.slice(command.length).trim();
        }

        if (!searchQuery) {
            return await reply(
                `❌ *SEARCH QUERY OR URL IS MISSING!*\n\n` +
                `*Examples:*\n` +
                `▫️ \`${prefix}${command} new\`\n` +
                `▫️ \`${prefix}${command} https://www.pornhub.com/view_video.php?viewkey=xxx\`\n` +
                `▫️ \`${prefix}${command} https://www.xnxx2.com/video-xxx/sample\``
            );
        }

        // ── STEP 1: Direct Link එකක් ලබා දුන්නේ නම් ──
        if (searchQuery.startsWith('http://') || searchQuery.startsWith('https://')) {
            let endpoint = `${VERCEL_API}/download`;
            let siteName = 'Pornhub';

            if (searchQuery.includes('xnxx')) {
                endpoint = `${VERCEL_API}/xnxx/download`;
                siteName = 'XNXX';
            }

            return await processQualityAndDownload(conn, from, mek, searchQuery, endpoint, siteName, reply);
        }

        // ── STEP 2: Search Flow ──
        await reply('🔍 *Searching Pornhub & XNXX...*');

        const [phRes, xnxxRes] = await Promise.allSettled([
            axios.get(`${VERCEL_API}/search`, { params: { q: searchQuery }, timeout: 15000 }),
            axios.get(`${VERCEL_API}/xnxx/search`, { params: { q: searchQuery }, timeout: 15000 })
        ]);

        const resultsList = [];

        // Pornhub Response එකතු කිරීම
        if (phRes.status === 'fulfilled' && phRes.value.data?.success && phRes.value.data?.data) {
            phRes.value.data.data.forEach(item => {
                resultsList.push({
                    title: item.title,
                    url: item.page_link,
                    duration: item.duration || 'N/A',
                    views: item.views || 'N/A',
                    site: 'Pornhub',
                    endpoint: `${VERCEL_API}/download`
                });
            });
        }

        // XNXX Response එකතු කිරීම
        if (xnxxRes.status === 'fulfilled' && xnxxRes.value.data?.success && xnxxRes.value.data?.data) {
            xnxxRes.value.data.data.forEach(item => {
                resultsList.push({
                    title: item.title,
                    url: item.page_link,
                    duration: item.duration || 'N/A',
                    views: 'N/A',
                    site: 'XNXX',
                    endpoint: `${VERCEL_API}/xnxx/download`
                });
            });
        }

        if (resultsList.length === 0) {
            return await reply(`❌ *"${searchQuery}" සඳහා කිසිදු වීඩියෝවක් හමුවූයේ නැත.*`);
        }

        const displayList = resultsList.slice(0, 10);

        let listText = `🎬 *ᴀᴅᴜʟᴛ ꜱᴇᴀʀᴄʜ ʀᴇꜱᴜʟᴛꜱ*\n\n`;
        displayList.forEach((v, i) => {
            listText += `*${i + 1}.* [${v.site}] ${v.title}\n     _⏱️ ${v.duration} | 👁️ ${v.views}_\n\n`;
        });
        listText += `*🔢 ʀᴇᴘʟʏ ᴡɪᴛʜ ᴀ ɴᴜᴍʙᴇʀ (1-${displayList.length}) ᴛᴏ ꜱᴇʟᴇᴄᴛ*`;

        const sentMsg = await conn.sendMessage(from, { text: listText }, { quoted: mek });

        // ── LISTENER 1: Search Result Number Reply ──
        const searchListener = async (update) => {
            try {
                const msg = update.messages[0];
                if (!msg || !msg.message) return;

                const ctx = msg.message.extendedTextMessage?.contextInfo;
                if (!ctx || ctx.stanzaId !== sentMsg.key.id) return;

                const textInput = (msg.message.conversation || msg.message.extendedTextMessage?.text || '').trim();
                const idx = parseInt(textInput);

                if (isNaN(idx) || idx < 1 || idx > displayList.length) return;

                conn.ev.off('messages.upsert', searchListener);
                const selected = displayList[idx - 1];

                await processQualityAndDownload(conn, from, msg, selected.url, selected.endpoint, selected.site, reply);
            } catch (e) {
                console.error('Search Listener Error:', e);
            }
        };

        conn.ev.on('messages.upsert', searchListener);
        setTimeout(() => conn.ev.off('messages.upsert', searchListener), 300000);

    } catch (err) {
        console.error('Adult Plugin Main Error:', err);
        return await reply(`❌ *Error:* ${err.message}`);
    }
});

// ── HELPER FUNCTION: Download Menu & File Dispatch ──
async function processQualityAndDownload(conn, from, quotedMsg, videoUrl, endpoint, siteName, reply) {
    await conn.sendMessage(from, { text: `📥 *Fetching ${siteName} download links...*` }, { quoted: quotedMsg });

    try {
        const dlRes = await axios.get(endpoint, {
            params: { url: videoUrl },
            timeout: 30000
        });

        if (!dlRes.data?.success || !dlRes.data.download_links?.length) {
            return await conn.sendMessage(from, { text: '❌ *Direct Download Links Extract කිරීමට නොහැකි විය!*' }, { quoted: quotedMsg });
        }

        const title = dlRes.data.title || `${siteName} Video`;
        const links = dlRes.data.download_links;

        let qualityText = `🎥 *${title}*\n\n`;
        qualityText += `*📋 SELECT QUALITY / FORMAT*\n\n`;

        links.forEach((l, i) => {
            let qualityLabel = Array.isArray(l.quality) && l.quality.length === 0 ? 'MP4 Direct' : l.quality;
            qualityText += `*${i + 1}.* Quality: ${qualityLabel} (${l.format.toUpperCase()})\n`;
        });

        qualityText += `\n*🔢 ʀᴇᴘʟʏ ᴡɪᴛʜ ᴀ ɴᴜ繆ʙᴇʀ (1-${links.length}) ᴛᴏ ᴅᴏᴡɴʟᴏᴀᴅ*`;

        const qualityMsg = await conn.sendMessage(from, { text: qualityText }, { quoted: quotedMsg });

        // ── LISTENER 2: Quality Selection Number Reply ──
        const qualityListener = async (update) => {
            try {
                const msg = update.messages[0];
                if (!msg || !msg.message) return;

                const ctx = msg.message.extendedTextMessage?.contextInfo;
                if (!ctx || ctx.stanzaId !== qualityMsg.key.id) return;

                const textInput = (msg.message.conversation || msg.message.extendedTextMessage?.text || '').trim();
                const qIdx = parseInt(textInput);

                if (isNaN(qIdx) || qIdx < 1 || qIdx > links.length) return;

                conn.ev.off('messages.upsert', qualityListener);
                const selectedLink = links[qIdx - 1];

                await conn.sendMessage(from, { react: { text: '⬇️', key: msg.key } });

                try {
                    const fileName = `${siteName}_${title}`.replace(/[^a-zA-Z0-9]/g, '_');
                    let displayQuality = Array.isArray(selectedLink.quality) ? 'MP4 Direct' : selectedLink.quality;

                    await conn.sendMessage(
                        from,
                        {
                            video: { url: selectedLink.url },
                            mimetype: 'video/mp4',
                            fileName: `${fileName}.mp4`,
                            caption: `🎬 *${title}*\n🌐 Source: ${siteName}\n🎚️ Quality: ${displayQuality}\n\n⚡ *POWERED BY WA BOT*`
                        },
                        { quoted: msg }
                    );

                    await conn.sendMessage(from, { react: { text: '✅', key: msg.key } });

                } catch (err) {
                    await conn.sendMessage(from, { text: `❌ *Download Error:* ${err.message}` }, { quoted: msg });
                    await conn.sendMessage(from, { react: { text: '❌', key: msg.key } });
                }
            } catch (e) {
                console.error('Quality Listener Error:', e);
            }
        };

        conn.ev.on('messages.upsert', qualityListener);
        setTimeout(() => conn.ev.off('messages.upsert', qualityListener), 300000);

    } catch (err) {
        return await conn.sendMessage(from, { text: `❌ *Extraction Error:* ${err.message}` }, { quoted: quotedMsg });
    }
                    }
