const { cmd } = require('../command');
const axios = require('axios');

cmd({
    pattern: "db",
    alias: ["dragonball", "dbz"],
    desc: "Search Dragon Ball characters and planets",
    category: "anime",
    react: "🐉",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {
    try {
        if (!q) {
            return reply(`╭━━〔 *🐉 𝗗𝗥𝗔𝗚𝗢𝗡 𝗕𝗔𝗟𝗟 𝗔𝗣𝗜* 〕━━⬣\n┃\n┃ • *Commands:*\n┃\n┃ 📌 *.db character <name>*\n┃ 📌 *.db char <id>*\n┃ 📌 *.db planet <name>*\n┃ 📌 *.db planets*\n┃ 📌 *.db list*\n┃\n┃ *Examples:*\n┃ • .db character goku\n┃ • .db char 1\n┃ • .db planet namek\n┃ • .db list\n┃\n╰━━━━━━━━━━━━━━━━━━⬣`);
        }

        const args = q.split(' ');
        const command = args[0].toLowerCase();
        const query = args.slice(1).join(' ');

        // Handle different commands
        if (command === 'character' || command === 'char') {
            await getCharacter(conn, from, query, reply, mek);
        } else if (command === 'planet') {
            await getPlanet(conn, from, query, reply, mek);
        } else if (command === 'planets' || command === 'list') {
            await listPlanets(conn, from, reply, mek);
        } else if (command === 'help') {
            // Show help
            return reply(`╭━━〔 *🐉 𝗗𝗥𝗔𝗚𝗢𝗡 𝗕𝗔𝗟𝗟 𝗔𝗣𝗜 𝗛𝗘𝗟𝗣* 〕━━⬣\n┃\n┃ 📌 *.db character <name>*\n┃    - Search character by name\n┃\n┃ 📌 *.db char <id>*\n┃    - Get character by ID\n┃\n┃ 📌 *.db planet <name>*\n┃    - Search planet by name\n┃\n┃ 📌 *.db planets*\n┃    - List all planets\n┃\n┃ 📌 *.db list*\n┃    - List all characters\n┃\n╰━━━━━━━━━━━━━━━━━━⬣`);
        } else {
            // Try to search as character name
            await getCharacter(conn, from, q, reply, mek);
        }

    } catch (error) {
        console.error('Dragon Ball API Error:', error);
        reply(`❌ Error: ${error.message}`);
    }
});

// Get character by name or ID
async function getCharacter(conn, from, query, reply, mek) {
    if (!query) {
        return reply("❌ Please provide a character name or ID.\nExample: `.db character goku` or `.db char 1`");
    }

    // Check if query is a number (ID)
    if (!isNaN(query)) {
        // Get by ID
        const response = await axios.get(`https://dragonball-api.com/api/characters/${query}`, { timeout: 10000 });
        const char = response.data;
        await sendCharacterInfo(conn, from, char, reply, mek);
    } else {
        // Search by name (using filter)
        const response = await axios.get(`https://dragonball-api.com/api/characters?name=${encodeURIComponent(query)}`, { timeout: 10000 });
        const data = response.data;
        
        if (!data.items || data.items.length === 0) {
            return reply(`❌ No character found with name: "${query}"`);
        }

        // If multiple results, show list
        if (data.items.length > 1) {
            let listMsg = `╭━━〔 *🔍 𝗦𝗘𝗔𝗥𝗖𝗛 𝗥𝗘𝗦𝗨𝗟𝗧𝗦* 〕━━⬣\n┃\n`;
            data.items.slice(0, 10).forEach((char, index) => {
                listMsg += `┃ ${index + 1}. ${char.name}\n`;
            });
            listMsg += `┃\n┃ 💡 *Reply with number to get details*\n╰━━━━━━━━━━━━━━━━━━⬣`;
            
            const sentMsg = await reply(listMsg);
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
                if (index < 0 || index >= data.items.length) return;
                
                conn.ev.off("messages.upsert", listener);
                await sendCharacterInfo(conn, from, data.items[index], reply, mek);
            };
            
            conn.ev.on("messages.upsert", listener);
        } else {
            await sendCharacterInfo(conn, from, data.items[0], reply, mek);
        }
    }
}

// Send character info
async function sendCharacterInfo(conn, from, char, reply, mek) {
    let info = `╭━━〔 *🐉 𝗖𝗛𝗔𝗥𝗔𝗖𝗧𝗘𝗥 𝗜𝗡𝗙𝗢* 〕━━⬣\n┃\n`;
    info += `┃ • *Name:* ${char.name}\n`;
    info += `┃ • *Ki:* ${char.ki || 'N/A'}\n`;
    info += `┃ • *Max Ki:* ${char.maxKi || 'N/A'}\n`;
    info += `┃ • *Race:* ${char.race || 'N/A'}\n`;
    info += `┃ • *Gender:* ${char.gender || 'N/A'}\n`;
    info += `┃ • *Affiliation:* ${char.affiliation || 'N/A'}\n`;
    
    if (char.originPlanet) {
        info += `┃ • *Planet:* ${char.originPlanet.name || 'N/A'}\n`;
    }
    
    if (char.description) {
        info += `┃\n┃ • *Description:* ${char.description.substring(0, 100)}...\n`;
    }
    
    if (char.transformations && char.transformations.length > 0) {
        info += `┃\n┃ *🔄 Transformations:*\n`;
        char.transformations.slice(0, 5).forEach((t, i) => {
            info += `┃ ${i+1}. ${t.name}\n`;
        });
    }
    
    info += `\n╰━━━━━━━━━━━━━━━━━━⬣`;

    // Send with image if available
    if (char.image) {
        await conn.sendMessage(from, {
            image: { url: char.image },
            caption: info
        }, { quoted: mek });
    } else {
        await reply(info);
    }
}

// Get planet by name
async function getPlanet(conn, from, query, reply, mek) {
    if (!query) {
        return reply("❌ Please provide a planet name.\nExample: `.db planet namek`");
    }

    const response = await axios.get(`https://dragonball-api.com/api/planets?name=${encodeURIComponent(query)}`, { timeout: 10000 });
    const data = response.data;
    
    if (!data.items || data.items.length === 0) {
        return reply(`❌ No planet found with name: "${query}"`);
    }

    const planet = data.items[0];
    let info = `╭━━〔 *🌍 𝗣𝗟𝗔𝗡𝗘𝗧 𝗜𝗡𝗙𝗢* 〕━━⬣\n┃\n`;
    info += `┃ • *Name:* ${planet.name}\n`;
    info += `┃ • *Destroyed:* ${planet.isDestroyed ? '✅ Yes' : '❌ No'}\n`;
    
    if (planet.description) {
        info += `┃ • *Description:* ${planet.description.substring(0, 100)}...\n`;
    }
    
    if (planet.characters && planet.characters.length > 0) {
        info += `┃\n┃ *👥 Characters:*\n`;
        planet.characters.slice(0, 10).forEach((char, i) => {
            info += `┃ ${i+1}. ${char.name}\n`;
        });
    }
    
    info += `\n╰━━━━━━━━━━━━━━━━━━⬣`;
    
    if (planet.image) {
        await conn.sendMessage(from, {
            image: { url: planet.image },
            caption: info
        }, { quoted: mek });
    } else {
        await reply(info);
    }
}

// List all planets
async function listPlanets(conn, from, reply, mek) {
    const response = await axios.get('https://dragonball-api.com/api/planets?limit=50', { timeout: 10000 });
    const data = response.data;
    
    let list = `╭━━〔 *🌍 𝗣𝗟𝗔𝗡𝗘𝗧𝗦* 〕━━⬣\n┃\n`;
    data.items.forEach((planet, index) => {
        list += `┃ ${index+1}. ${planet.name}${planet.isDestroyed ? ' 💀' : ''}\n`;
    });
    list += `\n┃ *Total:* ${data.meta?.totalItems || data.items.length}\n╰━━━━━━━━━━━━━━━━━━⬣`;
    
    await reply(list);
}