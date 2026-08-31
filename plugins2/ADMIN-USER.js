const { cmd } = require('../command');

// ============================================
// PLUGIN 1: Connected Users Viewer
// ============================================
cmd({
    pattern: "users",
    desc: "View all connected users/devices to ZETA MINI bot",
    category: "system",
    react: "👥",
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const devices = await conn.getAuthState();
        const sessions = conn.authState?.keys || {};
        
        let userList = [];
        let deviceList = [];
        
        if (devices && devices.keys) {
            const keys = Object.keys(devices.keys);
            keys.forEach(key => {
                if (key.includes('user')) {
                    userList.push(key);
                } else if (key.includes('device')) {
                    deviceList.push(key);
                }
            });
        }
        
        let storeUsers = [];
        if (conn.user) {
            storeUsers.push(conn.user.id);
        }
        
        let chatUsers = [];
        const chats = await conn.chatRead?.() || [];
        if (chats.length > 0) {
            chats.forEach(chat => {
                if (chat.id && !chat.id.includes('g.us')) {
                    chatUsers.push(chat.id);
                }
            });
        }
        
        let message = `👥 *ZETA MINI - CONNECTED USERS*\n\n`;
        message += `━━━━━━━━━━━━━━━━━━\n`;
        message += `📊 *Statistics:*\n`;
        message += `• Bot Owner: ${conn.user?.name || 'Unknown'}\n`;
        message += `• Bot Number: ${conn.user?.id?.split(':')[0] || 'N/A'}\n\n`;
        
        message += `📱 *Device Info:*\n`;
        message += `• Platform: ${conn.authState?.creds?.platform || 'Unknown'}\n`;
        message += `• Device: ${conn.authState?.creds?.device || 'Unknown'}\n\n`;
        
        if (userList.length > 0) {
            message += `🔑 *Authorized Users (${userList.length}):*\n`;
            userList.slice(0, 10).forEach((user, index) => {
                const number = user.replace(/[^0-9]/g, '').slice(0, 12);
                message += `${index + 1}. +${number}\n`;
            });
            if (userList.length > 10) {
                message += `   ...and ${userList.length - 10} more\n`;
            }
            message += `\n`;
        }
        
        if (deviceList.length > 0) {
            message += `🖥️ *Connected Devices (${deviceList.length}):*\n`;
            deviceList.slice(0, 5).forEach((device, index) => {
                message += `${index + 1}. ${device}\n`;
            });
            if (deviceList.length > 5) {
                message += `   ...and ${deviceList.length - 5} more\n`;
            }
            message += `\n`;
        }
        
        if (chatUsers.length > 0) {
            message += `💬 *Recent Users (${chatUsers.length}):*\n`;
            chatUsers.slice(0, 10).forEach((chat, index) => {
                const number = chat.replace(/[^0-9]/g, '').slice(0, 12);
                message += `${index + 1}. +${number}\n`;
            });
            if (chatUsers.length > 10) {
                message += `   ...and ${chatUsers.length - 10} more\n`;
            }
            message += `\n`;
        }
        
        message += `━━━━━━━━━━━━━━━━━━\n`;
        message += `🕐 *Last Updated:* ${new Date().toLocaleString()}\n`;
        message += `✨ *Powered by ZETA MINI*`;
        
        await conn.sendMessage(from, { text: message }, { quoted: mek });
        
        await conn.sendMessage(from, {
            react: { text: "✅", key: mek.key }
        });
        
    } catch (e) {
        console.error("ZETA MINI Users Plugin Error:", e);
        reply("❌ *ZETA MINI*\n\nError fetching connected users.\nPlease try again later.");
    }
});

// ============================================
// PLUGIN 2: Active Sessions Viewer
// ============================================
cmd({
    pattern: "sessions",
    desc: "View all active sessions and connected users",
    category: "system",
    react: "🔄",
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const sessions = conn.authState?.creds?.sessions || {};
        const devices = conn.authState?.creds?.devices || {};
        const store = conn.store || {};
        const allContacts = store.contacts || {};
        
        let message = `🔄 *ZETA MINI - ACTIVE SESSIONS*\n\n`;
        message += `━━━━━━━━━━━━━━━━━━\n`;
        
        message += `🤖 *Bot Details:*\n`;
        message += `• Name: ${conn.user?.name || 'ZETA MINI'}\n`;
        message += `• Number: ${conn.user?.id?.split('@')[0] || 'N/A'}\n`;
        message += `• Platform: ${conn.authState?.creds?.platform || 'Unknown'}\n\n`;
        
        const sessionCount = Object.keys(sessions).length;
        message += `📱 *Active Sessions:* ${sessionCount}\n\n`;
        
        if (sessionCount > 0) {
            message += `🔐 *Session Details:*\n`;
            let index = 0;
            for (const [key, session] of Object.entries(sessions)) {
                if (index >= 15) break;
                const deviceId = session?.registrationId || 'Unknown';
                const lastUsed = session?.lastUsed || 'N/A';
                message += `${index + 1}. Device: ${deviceId}\n`;
                if (lastUsed !== 'N/A') {
                    const date = new Date(lastUsed);
                    message += `   Last Active: ${date.toLocaleString()}\n`;
                }
                index++;
            }
            if (sessionCount > 15) {
                message += `   ...and ${sessionCount - 15} more\n`;
            }
            message += `\n`;
        }
        
        const deviceCount = Object.keys(devices).length;
        message += `🖥️ *Connected Devices:* ${deviceCount}\n\n`;
        
        if (allContacts && Object.keys(allContacts).length > 0) {
            const contactEntries = Object.entries(allContacts);
            const recentContacts = contactEntries.slice(0, 10);
            
            message += `👥 *Recent Contacts:*\n`;
            recentContacts.forEach(([id, contact]) => {
                const number = id.split('@')[0];
                const name = contact.verifiedName || contact.name || 'Unknown';
                message += `• ${name}: +${number}\n`;
            });
            
            if (contactEntries.length > 10) {
                message += `...and ${contactEntries.length - 10} more\n`;
            }
            message += `\n`;
        }
        
        message += `━━━━━━━━━━━━━━━━━━\n`;
        message += `📊 *System Stats:*\n`;
        message += `• Uptime: ${process.uptime() > 3600 ? `${Math.floor(process.uptime() / 3600)}h ${Math.floor((process.uptime() % 3600) / 60)}m` : `${Math.floor(process.uptime() / 60)}m`}\n`;
        message += `• Memory: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB / ${Math.round(process.memoryUsage().heapTotal / 1024 / 1024)}MB\n`;
        message += `• Time: ${new Date().toLocaleString()}\n\n`;
        message += `✨ *Powered by ZETA MINI*`;
        
        await conn.sendMessage(from, { text: message }, { quoted: mek });
        
        await conn.sendMessage(from, {
            react: { text: "✅", key: mek.key }
        });
        
    } catch (e) {
        console.error("ZETA MINI Sessions Plugin Error:", e);
        reply("❌ *ZETA MINI*\n\nError fetching sessions.\nPlease try again later.");
    }
});

// ============================================
// PLUGIN 3: Check Specific User
// ============================================
cmd({
    pattern: "checkuser",
    desc: "Check if a specific number is connected to ZETA MINI",
    category: "system",
    react: "🔍",
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) {
            return reply("🔍 *Check User*\n\nPlease provide a number to check.\n\n*Example:* `.checkuser 94771234567`");
        }
        
        const cleanNumber = q.replace(/[^0-9]/g, '');
        
        if (cleanNumber.length < 10) {
            return reply("❌ Invalid number format!");
        }
        
        const sessions = conn.authState?.creds?.sessions || {};
        const devices = conn.authState?.creds?.devices || {};
        const store = conn.store || {};
        const contacts = store.contacts || {};
        
        let found = false;
        let details = [];
        
        for (const [key, session] of Object.entries(sessions)) {
            if (key.includes(cleanNumber)) {
                found = true;
                details.push(`Session: ${key}`);
                if (session?.lastUsed) {
                    details.push(`Last Active: ${new Date(session.lastUsed).toLocaleString()}`);
                }
                break;
            }
        }
        
        for (const [id, contact] of Object.entries(contacts)) {
            if (id.includes(cleanNumber)) {
                found = true;
                details.push(`Contact: ${contact.verifiedName || contact.name || 'Unknown'}`);
                break;
            }
        }
        
        for (const [key] of Object.entries(devices)) {
            if (key.includes(cleanNumber)) {
                found = true;
                details.push(`Device: ${key}`);
                break;
            }
        }
        
        let message = `🔍 *ZETA MINI - USER CHECK*\n\n`;
        message += `📱 *Number:* +${cleanNumber}\n`;
        
        if (found) {
            message += `✅ *Status:* Connected\n\n`;
            message += `📋 *Details:*\n`;
            details.forEach(detail => {
                message += `• ${detail}\n`;
            });
            message += `\n✨ This number is active with ZETA MINI!`;
        } else {
            message += `❌ *Status:* Not Connected\n\n`;
            message += `🔴 This number is not found in any active session or contact list.\n\n`;
            message += `💡 Try pairing this number using:\n`;
            message += `.pair ${cleanNumber}`;
        }
        
        await conn.sendMessage(from, { text: message }, { quoted: mek });
        
        await conn.sendMessage(from, {
            react: { text: found ? "✅" : "❌", key: mek.key }
        });
        
    } catch (e) {
        console.error("ZETA MINI Check User Error:", e);
        reply("❌ Error checking user status.");
    }
});

// ============================================
// PLUGIN 4: Hidden Menu Command
// ============================================
cmd({
    pattern: "adminmenu",
    desc: "Show all admin commands (hidden from main menu)",
    category: "system",
    react: "🔐",
    filename: __filename,
    // This makes it hidden from main menu
    dontAddCommandList: true
},
async (conn, mek, m, { from, reply }) => {
    try {
        let message = `🔐 *ZETA MINI - ADMIN MENU*\n\n`;
        message += `━━━━━━━━━━━━━━━━━━\n`;
        message += `📋 *Available Admin Commands:*\n\n`;
        message += `👥 *.users*\n`;
        message += `   → View all connected users & devices\n\n`;
        message += `🔄 *.sessions*\n`;
        message += `   → View active sessions with details\n\n`;
        message += `🔍 *.checkuser <number>*\n`;
        message += `   → Check if specific number is connected\n`;
        message += `   → Example: .checkuser 94771234567\n\n`;
        message += `━━━━━━━━━━━━━━━━━━\n`;
        message += `💡 These commands are hidden from main menu\n`;
        message += `✨ *Powered by ZETA MINI*`;
        
        await conn.sendMessage(from, { text: message }, { quoted: mek });
        
        await conn.sendMessage(from, {
            react: { text: "🔐", key: mek.key }
        });
        
    } catch (e) {
        console.error("Admin Menu Error:", e);
        reply("❌ Error loading admin menu.");
    }
});
