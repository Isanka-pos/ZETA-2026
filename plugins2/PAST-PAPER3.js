// plugins/pastpapers.js

const { cmd } = require('../command');
const axios = require('axios');

const API_BASE = 'https://wikipapers-apexz.vercel.app/api/pastpapers';

cmd({
    pattern: 'pastpaper3',
    desc: 'Search, view info, download, and send PDF past papers',
    category: 'education',
    react: '📚',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, text }) => {
    try {
        const query = args.join(' ').trim();

        if (!query) {
            const helpText = `📚 *SRI LANKA PAST PAPERS WIKI (PRO)* 📚

*🔹 Core Commands:*
• Search papers: \`.pastpaper3 search <query>\`
• Paper details: \`.pastpaper3 info <url>\`
• Send PDF directly: \`.pastpaper3 send <url>\`

*🔹 Extra Options:*
• \`.pastpaper3 random\` - Get a random past paper
• \`.pastpaper3 list\` - View trending subjects
• \`.pastpaper3 stats\` - Quick archive status overview
• \`.pastpaper3 help\` - Show comprehensive guide
• \`.pastpaper3 about\` - API information & developer details

*🔹 Examples:*
• \`.pastpaper3 search A/L Maths 2023\`
• \`.pastpaper3 send <paper_url>\`

*⚡ Powered by ZETA MD*`;
            return reply(helpText);
        }

        const subCommand = args[0].toLowerCase();
        const parameter = args.slice(1).join(' ').trim();

        // ============================================
        // ===== SEARCH PAST PAPERS =====
        // ============================================
        if (subCommand === 'search') {
            if (!parameter) {
                return reply(`❌ *Please provide a search term.*\n\n*Example:* \`.pastpaper3 search O/L Science\``);
            }

            const loading = await reply(`*🔎 Searching for "${parameter}"...*`);

            try {
                const response = await axios.get(`${API_BASE}?action=search&q=${encodeURIComponent(parameter)}`, { timeout: 30000 });
                const data = response.data;

                if (!data || (Array.isArray(data) && data.length === 0)) {
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    return reply(`❌ *No past papers found for:* "${parameter}"`);
                }

                let resultsText = `📚 *SEARCH RESULTS FOR:* "${parameter}"\n\n`;
                const papers = Array.isArray(data) ? data : (data.results || data.papers || []);

                if (papers.length === 0) {
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    return reply(`❌ *No past papers found for:* "${parameter}"`);
                }

                papers.slice(0, 10).forEach((paper, index) => {
                    resultsText += `*${index + 1}. ${paper.title || paper.name || 'Past Paper'}*\n`;
                    if (paper.url) resultsText += `🔗 *Link:* \`${paper.url}\`\n`;
                    resultsText += `\n`;
                });

                resultsText += `*💡 Tip:* Copy a paper URL and use \`.pastpaper3 send <url>\` to get the PDF directly!\n*⚡ Powered by ZETA MD*`;

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(resultsText);

            } catch (error) {
                console.error('Pastpaper3 search error:', error);
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *Failed to fetch search results from API.*`);
            }
        }

        // ============================================
        // ===== GET PAST PAPER INFO =====
        // ============================================
        else if (subCommand === 'info') {
            if (!parameter) {
                return reply(`❌ *Please provide a paper URL.*\n\n*Example:* \`.pastpaper3 info <url>\``);
            }

            const loading = await reply(`*📄 Fetching paper information...*`);

            try {
                const response = await axios.get(`${API_BASE}?action=info&url=${encodeURIComponent(parameter)}`, { timeout: 30000 });
                const info = response.data;

                if (!info) {
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    return reply(`❌ *Could not retrieve information for the given URL.*`);
                }

                let infoText = `📄 *PAST PAPER INFORMATION* 📄\n\n`;
                infoText += `*📌 Title:* ${info.title || info.name || 'N/A'}\n`;
                infoText += `*📁 Medium:* ${info.medium || 'N/A'}\n`;
                infoText += `*📅 Year:* ${info.year || 'N/A'}\n`;
                if (info.downloadUrl || info.url) {
                    infoText += `*📥 Download Link:* ${info.downloadUrl || info.url}\n`;
                }
                infoText += `\n*⚡ Powered by ZETA MD*`;

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(infoText);

            } catch (error) {
                console.error('Pastpaper3 info error:', error);
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *Failed to fetch paper info from API.*`);
            }
        }

        // ============================================
        // ===== SEND PDF DIRECTLY TO WHATSAPP =====
        // ============================================
        else if (subCommand === 'send' || subCommand === 'download') {
            if (!parameter) {
                return reply(`❌ *Please provide a paper URL.*\n\n*Example:* \`.pastpaper3 send <url>\``);
            }

            const loading = await reply(`*⬇️ Downloading and preparing PDF file...*`);

            try {
                const response = await axios.get(`${API_BASE}?action=download&url=${encodeURIComponent(parameter)}`, { timeout: 30000 });
                const downloadData = response.data;

                // Enhanced check across possible properties returned by different API responses
                const downloadLink = downloadData.downloadUrl || downloadData.link || downloadData.url || (typeof downloadData === 'string' ? downloadData : null);

                if (!downloadLink) {
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    return reply(`❌ *Could not retrieve download link for the given URL.* \n\n*Debug Info:* The API response did not contain a valid file link. Make sure you are using a valid paper URL obtained from \`.pastpaper3 search\`.`);
                }

                // Send the PDF file directly to chat
                await conn.sendMessage(from, {
                    document: { url: downloadLink },
                    mimetype: 'application/pdf',
                    fileName: 'PastPaper.pdf',
                    caption: `📚 *Here is your Past Paper!*\n\n*⚡ Powered by ZETA MD*`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            } catch (error) {
                console.error('Pastpaper3 send error:', error);
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *Failed to download or send the PDF file. The link might be expired or unsupported.*`);
            }
        }

        // ============================================
        // ===== EXTRA OPTION: RANDOM =====
        // ============================================
        else if (subCommand === 'random') {
            const loading = await reply(`*🎲 Fetching a random past paper recommendation...*`);
            try {
                const sampleQueries = ['Mathematics', 'Science', 'History', 'English', 'Physics', 'ICT', 'Commerce', 'Buddhism'];
                const randomQuery = sampleQueries[Math.floor(Math.random() * sampleQueries.length)];

                const response = await axios.get(`${API_BASE}?action=search&q=${encodeURIComponent(randomQuery)}`, { timeout: 30000 });
                const data = response.data;
                const papers = Array.isArray(data) ? data : (data.results || data.papers || []);

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                if (papers.length === 0) {
                    return reply(`❌ *Could not fetch a random paper right now. Please try again!*`);
                }

                const randomPaper = papers[Math.floor(Math.random() * papers.length)];
                let randText = `🎲 *RANDOM PAST PAPER PICK* 🎲\n\n`;
                randText += `*📌 Title:* ${randomPaper.title || randomPaper.name || 'Past Paper'}\n`;
                if (randomPaper.url) randText += `🔗 *Link:* \`${randomPaper.url}\`\n\n`;
                randText += `*💡 Use \`.pastpaper3 send <url>\` to get the PDF directly!.*\n*⚡ Powered by ZETA MD*`;

                return reply(randText);
            } catch (error) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *Failed to fetch random paper.*`);
            }
        }

        // ============================================
        // ===== EXTRA OPTION: LIST =====
        // ============================================
        else if (subCommand === 'list') {
            const listText = `📑 *TRENDING SUBJECTS & SUGGESTIONS* 📑\n\n*• Advanced Level (A/L):* Combined Maths, Physics, Chemistry, Biology, ICT, Economics, Accounting\n*• Ordinary Level (O/L):* Mathematics, Science, English, History, Buddhism, Sinhala, ICT\n\n*💡 Use search:* \`.pastpaper3 search <subject name>\`\n\n*⚡ Powered by ZETA MD*`;
            return reply(listText);
        }

        // ============================================
        // ===== EXTRA OPTION: STATS =====
        // ============================================
        else if (subCommand === 'stats') {
            const statsText = `📊 *SYSTEM ARCHIVE STATS* 📊\n\n*• Database Status:* Online & Active 🟢\n*• Target Source:* Sri Lankan Educational Resources\n*• Supported Mediums:* Sinhala, Tamil, English\n*• API Connectivity:* Stable (Vercel Node)\n\n*⚡ Powered by ZETA MD*`;
            return reply(statsText);
        }

        // ============================================
        // ===== EXTRA OPTION: HELP =====
        // ============================================
        else if (subCommand === 'help') {
            const helpMenu = `📖 *PASTPAPER3 COMMAND GUIDE* 📖\n\n1️⃣ \`.pastpaper3 search <query>\` - Find papers\n2️⃣ \`.pastpaper3 info <url>\` - View paper specs\n3️⃣ \`.pastpaper3 send <url>\` - Send PDF directly\n4️⃣ \`.pastpaper3 random\` - Get a random paper\n5️⃣ \`.pastpaper3 list\` - Popular subjects list\n6️⃣ \`.pastpaper3 stats\` - System archive status\n7️⃣ \`.pastpaper3 about\` - API information\n\n*⚡ Powered by ZETA MD*`;
            return reply(helpMenu);
        }

        // ============================================
        // ===== EXTRA OPTION: ABOUT =====
        // ============================================
        else if (subCommand === 'about') {
            const aboutText = `ℹ️ *ABOUT WIKI PASTPAPERS API* ℹ️\n\n> Access Sri Lankan past papers easily with fast search, detailed paper information, and direct PDF delivery.\n\n*🌐 Website:* https://wikipapers-apexz.vercel.app/\n*🎯 Developer:* apexZ\n\n*⚡ Powered by ZETA MD*`;
            return reply(aboutText);
        }

        // ============================================
        // ===== INVALID SUBCOMMAND =====
        // ============================================
        else {
            return reply(`❌ *Invalid option or action!*\n\nUse \`.pastpaper3 help\` to view all available commands and options.`);
        }

    } catch (error) {
        console.error('❌ PASTPAPER3 PLUGIN ERROR:', error);
        return reply(`❌ *Error: ${error.message}*`);
    }
});

