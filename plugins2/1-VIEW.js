// plugins/ww.js

const { cmd } = require('../command');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== INITIALIZE GLOBAL VARIABLE =====
// ============================================
if (!global.viewOnceAuto) {
    global.viewOnceAuto = {};
}

// ============================================
// ===== CONFIGURATION =====
// ============================================
const TEMP_DIR = path.join(__dirname, '../temp');

// Create directory if it doesn't exist
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

// ============================================
// ===== HELPER FUNCTION TO DOWNLOAD MEDIA =====
// ============================================
async function downloadMedia(conn, message) {
    try {
        // Method 1: Try direct download
        const stream = await conn.downloadMediaMessage(message);
        if (stream) {
            const chunks = [];
            for await (const chunk of stream) {
                chunks.push(chunk);
            }
            const buffer = Buffer.concat(chunks);
            if (buffer && buffer.length > 0) {
                return buffer;
            }
        }
        return null;
    } catch (error) {
        console.error('Download method 1 failed:', error.message);
        return null;
    }
}

// ============================================
// ===== VIEW ONCE SAVER =====
// ============================================

cmd({
    pattern: 'ww',
    desc: 'Save view-once photos/videos',
    category: 'tools',
    react: '👁️',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Check if there's a quoted message =====
        const quotedMsg = m.quoted || mek.quoted;

        // ===== Help Command =====
        if (query === 'help' || query === 'h' || query === '?') {
            return reply(`👁️ *VIEW ONCE SAVER*

Usage:
${prefix}ww - Reply to a view-once photo/video

How it works:
1. When someone sends a view-once photo/video
2. Reply to it with: ${prefix}ww
3. The media will be saved and sent as normal
4. The original view-once message will be deleted

⚡ Powered by ZETA-MD`);
        }

        // ===== Check if replying to a message =====
        if (!quotedMsg) {
            return reply(`👁️ *Reply to a view-once media!*

Reply to a view-once photo/video with:
${prefix}ww

Use ${prefix}ww help for more info.
⚡ Powered by ZETA-MD`);
        }

        // ===== Check if it's a view-once message =====
        let isViewOnce = false;
        let mediaType = 'image';
        
        // Check for view-once in different message structures
        if (quotedMsg.imageMessage) {
            isViewOnce = quotedMsg.imageMessage.viewOnce === true;
            mediaType = 'image';
        } else if (quotedMsg.videoMessage) {
            isViewOnce = quotedMsg.videoMessage.viewOnce === true;
            mediaType = 'video';
        } else if (quotedMsg.message) {
            if (quotedMsg.message.imageMessage) {
                isViewOnce = quotedMsg.message.imageMessage.viewOnce === true;
                mediaType = 'image';
            } else if (quotedMsg.message.videoMessage) {
                isViewOnce = quotedMsg.message.videoMessage.viewOnce === true;
                mediaType = 'video';
            }
        }

        if (!isViewOnce) {
            return reply(`❌ *Not a view-once message!*

This command only works on view-once photos/videos.
Reply to a view-once media with ${prefix}ww.
⚡ Powered by ZETA-MD`);
        }

        const loading = await reply(`⏳ *Saving view-once ${mediaType}...*`);

        try {
            // ===== DOWNLOAD THE MEDIA =====
            let mediaBuffer = null;
            
            // Try multiple download methods
            try {
                // Method 1: Direct download from quoted message
                mediaBuffer = await downloadMedia(conn, quotedMsg);
            } catch (e) {
                console.log('Download method 1 failed:', e.message);
            }

            // Method 2: Try with m.quoted
            if (!mediaBuffer && m.quoted) {
                try {
                    mediaBuffer = await downloadMedia(conn, m.quoted);
                } catch (e) {
                    console.log('Download method 2 failed:', e.message);
                }
            }

            // Method 3: Try with mek.quoted
            if (!mediaBuffer && mek.quoted) {
                try {
                    mediaBuffer = await downloadMedia(conn, mek.quoted);
                } catch (e) {
                    console.log('Download method 3 failed:', e.message);
                }
            }

            // Method 4: Try downloading from the original message
            if (!mediaBuffer && mek) {
                try {
                    mediaBuffer = await downloadMedia(conn, mek);
                } catch (e) {
                    console.log('Download method 4 failed:', e.message);
                }
            }

            if (!mediaBuffer || mediaBuffer.length === 0) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *Failed to download!*

The view-once media could not be saved.
Possible reasons:
• The media has already expired
• Network connection issues
• The message is not a valid view-once

Try again or use another method.`);
            }

            // ===== Generate filename =====
            const timestamp = Date.now();
            const isVideo = mediaType === 'video';
            const ext = isVideo ? 'mp4' : 'jpg';
            const filename = `ww_${from.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.${ext}`;
            const filePath = path.join(TEMP_DIR, filename);

            // ===== Save file =====
            fs.writeFileSync(filePath, mediaBuffer);

            // ===== Send as normal media =====
            if (isVideo) {
                await conn.sendMessage(from, {
                    video: mediaBuffer,
                    caption: `✅ *View-Once Video Saved!*

👁️ *Saved from view-once*
📅 ${new Date().toLocaleString()}
🔒 *Now available permanently!*
🗑️ *Original view-once deleted*

⚡ Powered by ZETA-MD`,
                    mimetype: 'video/mp4'
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    image: mediaBuffer,
                    caption: `✅ *View-Once Photo Saved!*

👁️ *Saved from view-once*
📅 ${new Date().toLocaleString()}
🔒 *Now available permanently!*
🗑️ *Original view-once deleted*

⚡ Powered by ZETA-MD`
                }, { quoted: mek });
            }

            // ===== DELETE THE ORIGINAL VIEW-ONCE MESSAGE =====
            try {
                const viewOnceKey = quotedMsg.key || m.quoted?.key || mek.quoted?.key;
                if (viewOnceKey) {
                    await conn.sendMessage(from, {
                        delete: viewOnceKey
                    });
                    console.log('🗑️ Original view-once message deleted');
                }
            } catch (deleteError) {
                console.error('❌ Failed to delete original message:', deleteError);
            }

            // ===== Clean up temp file =====
            try {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            } catch (e) {}

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('❌ WW Save Error:', error);
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *Save Failed!*
${error.message}`);
        }

    } catch (error) {
        console.error('❌ WW ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== AUTO SAVE VIEW ONCE =====
// ============================================

cmd({
    pattern: 'autoww',
    desc: 'Auto save view-once media',
    category: 'tools',
    react: '🤖',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        if (query === 'on') {
            global.viewOnceAuto[from] = true;
            return reply(`✅ *Auto-Save Enabled!*

All view-once media will be automatically saved.
The original view-once messages will be deleted.
Reply with ${prefix}autoww off to disable.

⚡ Powered by ZETA-MD`);
        }

        if (query === 'off') {
            global.viewOnceAuto[from] = false;
            return reply(`❌ *Auto-Save Disabled!*

View-once messages will not be auto-saved.
Reply with ${prefix}autoww on to enable.

⚡ Powered by ZETA-MD`);
        }

        const status = global.viewOnceAuto[from] ? '✅ Enabled' : '❌ Disabled';
        
        return reply(`🤖 *AUTO VIEW-ONCE SAVER*

Status: ${status}

Commands:
${prefix}autoww on - Enable auto-save
${prefix}autoww off - Disable auto-save
${prefix}ww - Manually save view-once

⚡ Powered by ZETA-MD`);

    } catch (error) {
        console.error('❌ AUTO WW ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== AUTO-DETECT VIEW ONCE =====
// ============================================

// Try to get handler safely
let handler = null;
try {
    handler = require('../handler');
} catch (e) {
    console.log('⚠️ Handler module not found, auto-save middleware disabled');
}

// Only add middleware if handler exists
if (handler && handler.addMiddleware) {
    handler.addMiddleware(async (conn, m, mek) => {
        try {
            const from = m.key?.remoteJid;
            if (!from) return;

            // Check if auto-save is enabled
            if (!global.viewOnceAuto[from]) return;

            const msg = m.message || m;
            
            // Check for view-once
            let isViewOnce = false;
            let mediaType = 'image';
            
            if (msg.imageMessage) {
                isViewOnce = msg.imageMessage.viewOnce === true;
                mediaType = 'image';
            } else if (msg.videoMessage) {
                isViewOnce = msg.videoMessage.viewOnce === true;
                mediaType = 'video';
            } else if (msg.message) {
                if (msg.message.imageMessage) {
                    isViewOnce = msg.message.imageMessage.viewOnce === true;
                    mediaType = 'image';
                } else if (msg.message.videoMessage) {
                    isViewOnce = msg.message.videoMessage.viewOnce === true;
                    mediaType = 'video';
                }
            }

            if (!isViewOnce) return;

            console.log(`📸 Auto-saving view-once ${mediaType}...`);

            try {
                const msgKey = m.key;
                
                // Download the media
                let mediaBuffer = null;
                try {
                    const stream = await conn.downloadMediaMessage(m);
                    if (stream) {
                        const chunks = [];
                        for await (const chunk of stream) {
                            chunks.push(chunk);
                        }
                        mediaBuffer = Buffer.concat(chunks);
                    }
                } catch (e) {
                    console.error('Auto-save download failed:', e.message);
                }

                if (!mediaBuffer || mediaBuffer.length === 0) return;

                const isVideo = mediaType === 'video';
                const ext = isVideo ? 'mp4' : 'jpg';
                const timestamp = Date.now();
                const filename = `autoww_${timestamp}.${ext}`;
                const filePath = path.join(TEMP_DIR, filename);

                fs.writeFileSync(filePath, mediaBuffer);

                if (isVideo) {
                    await conn.sendMessage(from, {
                        video: mediaBuffer,
                        caption: `✅ *View-Once Video Auto-Saved!*

👁️ *Auto-saved from view-once*
📅 ${new Date().toLocaleString()}
🗑️ *Original view-once deleted*

⚡ Powered by ZETA-MD`,
                        mimetype: 'video/mp4'
                    });
                } else {
                    await conn.sendMessage(from, {
                        image: mediaBuffer,
                        caption: `✅ *View-Once Photo Auto-Saved!*

👁️ *Auto-saved from view-once*
📅 ${new Date().toLocaleString()}
🗑️ *Original view-once deleted*

⚡ Powered by ZETA-MD`
                    });
                }

                // Delete original view-once
                try {
                    if (msgKey) {
                        await conn.sendMessage(from, {
                            delete: msgKey
                        });
                        console.log('🗑️ Auto-saved: Original view-once message deleted');
                    }
                } catch (deleteError) {
                    console.error('❌ Failed to delete auto-saved message:', deleteError);
                }

                try {
                    if (fs.existsSync(filePath)) {
                        fs.unlinkSync(filePath);
                    }
                } catch (e) {}

            } catch (error) {
                console.error('Auto-save error:', error);
            }

        } catch (error) {
            console.error('Middleware error:', error);
        }
    });
    console.log('✅ View-Once Auto-Save Middleware loaded');
} else {
    console.log('⚠️ Middleware not loaded - handler not available');
}
