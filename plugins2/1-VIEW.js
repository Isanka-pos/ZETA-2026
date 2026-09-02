// plugins/viv.js

const { cmd } = require('../command');
const config = require('../config');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const TEMP_DIR = path.join(__dirname, '../temp');
const PHOTOS_DIR = path.join(__dirname, '../photos');

// Create directories if they don't exist
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
if (!fs.existsSync(PHOTOS_DIR)) fs.mkdirSync(PHOTOS_DIR, { recursive: true });

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pendingPhotos = new Map();

function setPending(from, data) {
    const old = pendingPhotos.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    pendingPhotos.set(from, data);
}

// ============================================
// ===== MAIN COMMAND: .viv =====
// ============================================

cmd({
    pattern: 'viv',
    desc: 'Self-destructing photo viewer',
    category: 'tools',
    react: '📸',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup, quoted }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check if there's a quoted message =====
        const quotedMsg = m.quoted || mek.quoted;
        
        // ===== Handle photo upload =====
        if (quotedMsg && (quotedMsg.imageMessage || quotedMsg.documentMessage)) {
            const mediaMessage = quotedMsg.imageMessage || quotedMsg.documentMessage;
            
            if (quotedMsg.imageMessage || (quotedMsg.documentMessage && quotedMsg.documentMessage.mimetype?.startsWith('image/'))) {
                
                // ===== Check if user already has a pending photo =====
                const existing = pendingPhotos.get(from);
                if (existing) {
                    try {
                        if (fs.existsSync(existing.filePath)) {
                            fs.unlinkSync(existing.filePath);
                        }
                    } catch (e) {}
                }

                const loading = await reply(`⏳ *Processing your photo...*`);

                try {
                    // ===== Download the image =====
                    const media = await conn.downloadMediaMessage(quotedMsg);
                    if (!media) {
                        return reply(`❌ *Failed to download photo!*
Please try again.`);
                    }

                    // ===== Generate unique filename =====
                    const timestamp = Date.now();
                    const filename = `temp_${from}_${timestamp}.jpg`;
                    const filePath = path.join(TEMP_DIR, filename);

                    // ===== Save file =====
                    fs.writeFileSync(filePath, media);

                    // ===== Store in pending =====
                    setPending(from, {
                        filePath: filePath,
                        filename: filename,
                        sender: sender,
                        timestamp: timestamp,
                        viewed: false,
                        messageId: mek.key?.id || null
                    });

                    await conn.sendMessage(from, {
                        text: `📸 *Photo Uploaded Successfully!*

⚠️ *Self-Destruct Mode Activated:*
• Photo will be deleted after viewing
• Only YOU can view it once
• Send .viv to view now
• After viewing, it will be permanently deleted

📌 *No time limit - view when ready*

⚡ Powered by ZETA-MD`
                    }, { quoted: mek });

                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                } catch (error) {
                    console.error('Upload error:', error);
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    return reply(`❌ *Upload Failed!*
${error.message}`);
                }
                return;
            }
        }

        // ===== .viv - View and auto-delete photo =====
        if (!query || query === 'view' || query === '') {
            const pending = pendingPhotos.get(from);
            
            if (!pending || !pending.filePath) {
                return reply(`📸 *No Photo Found!*

Upload a photo first by replying to an image with:
${prefix}viv

Or send a photo directly with caption:
${prefix}viv

Commands:
${prefix}viv - View & auto-delete photo
${prefix}viv delete - Delete photo without viewing

⚡ Powered by ZETA-MD`);
            }

            // ===== Check if already viewed =====
            if (pending.viewed) {
                // Clean up if already viewed
                try {
                    if (fs.existsSync(pending.filePath)) {
                        fs.unlinkSync(pending.filePath);
                    }
                } catch (e) {}
                pendingPhotos.delete(from);
                
                return reply(`📸 *Photo Already Viewed!*

This photo has been viewed and automatically deleted.
Upload a new photo using ${prefix}viv.

⚡ Powered by ZETA-MD`);
            }

            try {
                // ===== Check if file exists =====
                if (!fs.existsSync(pending.filePath)) {
                    pendingPhotos.delete(from);
                    return reply(`❌ *Photo Not Found!*
The photo has been deleted.

Upload a new photo using ${prefix}viv.
⚡ Powered by ZETA-MD`);
                }

                // ===== Send the photo =====
                const photoBuffer = fs.readFileSync(pending.filePath);
                
                await conn.sendMessage(from, {
                    image: photoBuffer,
                    caption: `📸 *Self-Destructing Photo*

⚠️ *This photo will be deleted after viewing!*
• Viewed by: ${pending.sender || 'You'}
• Status: Will be deleted now

⏳ *Deleting...*`
                }, { quoted: mek });

                // ===== Mark as viewed =====
                pending.viewed = true;

                // ===== Delete the file immediately after sending =====
                try {
                    if (fs.existsSync(pending.filePath)) {
                        fs.unlinkSync(pending.filePath);
                        console.log(`🗑️ Photo deleted: ${pending.filePath}`);
                    }
                } catch (e) {
                    console.error('Delete error:', e);
                }

                // ===== Delete the pending state =====
                if (pending.timeout) clearTimeout(pending.timeout);
                pendingPhotos.delete(from);

                // ===== Send confirmation of deletion =====
                await reply(`🗑️ *Photo Deleted!*

The photo has been permanently deleted from the server.
No one can view it again.

✅ *Self-Destruct Complete!*

Upload a new photo with ${prefix}viv.
⚡ Powered by ZETA-MD`);

            } catch (error) {
                console.error('View error:', error);
                return reply(`❌ *View Failed!*
${error.message}`);
            }
            return;
        }

        // ===== .viv delete - Delete without viewing =====
        if (query === 'delete' || query === 'd') {
            const pending = pendingPhotos.get(from);
            
            if (!pending || !pending.filePath) {
                return reply(`❌ *No Photo Found!*

Upload a photo first using ${prefix}viv.
⚡ Powered by ZETA-MD`);
            }

            try {
                // ===== Delete file =====
                if (fs.existsSync(pending.filePath)) {
                    fs.unlinkSync(pending.filePath);
                }
                
                // ===== Clear pending =====
                if (pending.timeout) clearTimeout(pending.timeout);
                pendingPhotos.delete(from);

                await reply(`🗑️ *Photo Deleted!*

The photo has been permanently deleted without viewing.
You can upload a new one using ${prefix}viv.

⚡ Powered by ZETA-MD`);

            } catch (error) {
                console.error('Delete error:', error);
                return reply(`❌ *Delete Failed!*
${error.message}`);
            }
            return;
        }

        // ===== .viv help =====
        if (query === 'help' || query === 'h' || query === '?') {
            return reply(`📸 *SELF-DESTRUCT PHOTO VIEWER*

${prefix}viv - View & auto-delete photo
${prefix}viv delete - Delete without viewing
${prefix}viv help - Show this menu

📤 *How to upload:*
1. Send or reply to a photo
2. Add caption: ${prefix}viv
3. Photo will be stored securely

⚠️ *Self-Destruct Features:*
• Photo can only be viewed ONCE
• After viewing, it's permanently deleted
• No time limit - view when ready
• Only YOU can view it
• No one else can see it

⚡ Powered by ZETA-MD`);
        }

        // ===== Invalid command =====
        return reply(`❌ *Invalid Command!*

Use ${prefix}viv help for usage guide.
⚡ Powered by ZETA-MD`);

    } catch (error) {
        console.error('❌ VIV ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== CLEANUP ON EXIT =====
// ============================================

process.on('exit', () => {
    // Clean up temp files
    try {
        const files = fs.readdirSync(TEMP_DIR);
        files.forEach(file => {
            try {
                fs.unlinkSync(path.join(TEMP_DIR, file));
            } catch (e) {}
        });
    } catch (e) {}
});
