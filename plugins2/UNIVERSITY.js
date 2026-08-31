const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "university",
    alias: ["uni", "college", "usuni", "unidetails", "ud", "uniview"],
    desc: "Search and view US university details",
    category: "education",
    react: "🎓",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {
    try {
        if (!q) {
            return reply(`╭━━〔 *🎓 𝗨𝗦 𝗨𝗡𝗜𝗩𝗘𝗥𝗦𝗜𝗧𝗬 𝗛𝗘𝗟𝗣* 〕━━⬣\n┃\n┃ 📌 *Usage Options:*\n┃\n┃ 1️⃣ *.university <name>*\n┃    - Search universities by name\n┃\n┃ 2️⃣ *.uni <domain>*\n┃    - Search by domain (e.g., .uni mit.edu)\n┃\n┃ 3️⃣ *.college <name>*\n┃    - Alias for university search\n┃\n┃ *Examples:*\n┃ • .university harvard\n┃ • .uni michigan\n┃ • .college stanford\n┃ • .usuni texas\n┃\n╰━━━━━━━━━━━━━━━━━━⬣`);
        }

        const searchQuery = q.trim();
        await reply(`⏳ Searching for "${searchQuery}"...`);

        let response;
        let isDomainSearch = false;

        // Check if it's a domain search (contains .edu, .com, etc.)
        if (searchQuery.includes('.') && (searchQuery.includes('edu') || searchQuery.includes('com') || searchQuery.includes('org'))) {
            isDomainSearch = true;
            response = await axios.get(`http://universities.hipolabs.com/search?country=United+States&domain=${encodeURIComponent(searchQuery)}`, {
                timeout: 15000
            });
        } else {
            response = await axios.get(`http://universities.hipolabs.com/search?country=United+States&name=${encodeURIComponent(searchQuery)}`, {
                timeout: 15000
            });
        }

        const universities = response.data;

        if (!universities || universities.length === 0) {
            return reply(`❌ No universities found matching "${searchQuery}" in the United States.`);
        }

        // If only one result, show details directly
        if (universities.length === 1) {
            await sendUniversityDetails(conn, from, universities[0], reply, mek);
            return;
        }

        // For multiple results, show list with option to select
        const maxResults = 15;
        const results = universities.slice(0, maxResults);

        let message = `╭━━〔 *🎓 𝗨𝗡𝗜𝗩𝗘𝗥𝗦𝗜𝗧𝗬 𝗥𝗘𝗦𝗨𝗟𝗧𝗦* 〕━━⬣\n┃\n`;
        message += `┃ 🔍 *Search:* ${searchQuery}\n`;
        message += `┃ 📊 *Found:* ${universities.length} universities\n`;
        message += `┃\n`;

        results.forEach((uni, index) => {
            message += `┃ ${(index + 1).toString().padStart(2, '0')}. ${uni.name}\n`;
            if (uni['state-province']) {
                message += `┃    📍 ${uni['state-province']}\n`;
            }
            if (uni.domains && uni.domains.length > 0) {
                message += `┃    🌐 ${uni.domains[0]}\n`;
            }
            message += `┃\n`;
        });

        if (universities.length > maxResults) {
            message += `┃ ⚠️ *Showing first ${maxResults} results*\n`;
        }

        message += `┃ 💡 *Reply with the number* to view details\n`;
        message += `╰━━━━━━━━━━━━━━━━━━⬣`;

        const sentMsg = await reply(message);
        const msgId = sentMsg.key.id;

        // Listener for selection
        const listener = async ({ messages }) => {
            const msg = messages[0];
            if (!msg.message) return;

            const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").trim();
            const replyId = msg.message.extendedTextMessage?.contextInfo?.stanzaId;

            if (replyId !== msgId) return;
            if (isNaN(text)) return;

            const index = parseInt(text) - 1;
            if (index < 0 || index >= results.length) {
                return reply("❌ Invalid selection. Please enter a valid number.");
            }

            conn.ev.off("messages.upsert", listener);
            await sendUniversityDetails(conn, from, results[index], reply, mek);
        };

        conn.ev.on("messages.upsert", listener);

    } catch (error) {
        console.error('University API Error:', error);
        reply(`❌ Failed to search universities: ${error.message}`);
    }
});

// Helper function to send university details
async function sendUniversityDetails(conn, from, university, reply, mek) {
    let details = `╭━━〔 *📚 𝗨𝗡𝗜𝗩𝗘𝗥𝗦𝗜𝗧𝗬 𝗗𝗘𝗧𝗔𝗜𝗟𝗦* 〕━━⬣\n┃\n`;
    details += `┃ 📌 *Name:* ${university.name}\n`;
    details += `┃ 🌍 *Country:* ${university.country || 'N/A'}\n`;
    details += `┃ 📍 *State/Province:* ${university['state-province'] || 'N/A'}\n`;
    details += `┃ 🌐 *Domains:* ${university.domains?.join(', ') || 'N/A'}\n`;
    
    if (university.web_pages && university.web_pages.length > 0) {
        details += `┃ 🔗 *Website:* ${university.web_pages[0]}\n`;
    }
    
    // Add some extra info based on domain
    if (university.domains && university.domains.length > 0) {
        const domain = university.domains[0];
        if (domain.includes('edu')) {
            details += `┃ 🏛️ *Type:* Higher Education Institution\n`;
        } else if (domain.includes('com')) {
            details += `┃ 💼 *Type:* Private/Commercial Institution\n`;
        }
    }
    
    details += `┃\n┃ 💡 Use *random* command to get random university\n`;
    details += `╰━━━━━━━━━━━━━━━━━━⬣`;
    
    await reply(details);
}