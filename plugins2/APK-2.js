// plugins/apk.js

const { cmd } = require('../command');
const config = require('../config');
const axios = require('axios');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://whiteshadow-x-api.onrender.com/api/download/apkmody';
const API_TOKEN = 'CkExxE';
const FOOTER = 'ZETA-MD';

// ============================================
// ===== APK DOWNLOAD COMMAND =====
// ============================================

cmd({
    pattern: 'apk2',
    desc: 'Search & download APK / MOD APK from APKMody',
    category: 'download',
    react: '📱',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ===== Help Command =====
        if (!query || query === 'help' || query === 'h' || query === '?') {
            return reply(`*╭─┉❰ 📱 𝐙𝐄𝐓𝐀 𝐀𝐏𝐊 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃𝐄𝐑 📱 ❱┉─┉──•*
*│*
*│* 🔍 *Usage ›* \`${prefix}apk2 <app name>\`
*│* 📌 *Example ›* \`${prefix}apk2 subway surfers\`
*│* 📌 *Example ›* \`${prefix}apk2 free fire\`
*│*
*╰──────────────────┉*
> ${FOOTER}`);
        }

        // ===== Loading Message =====
        const loading = await reply(`*╭─┉❰ 🔍 𝐒𝐄𝐀𝐑𝐂𝐇𝐈𝐍𝐆 🔍 ❱┉─┉──•*
*│*
*│* 📱 *Query ›* \`${query}\`
*│* ⏳ Please wait...
*│*
*╰──────────────────┉*
> ${FOOTER}`);

        try {
            // ===== API Request =====
            const { data } = await axios.get(API_BASE, {
                params: {
                    q: query,
                    auto: true,
                    apitoken: API_TOKEN,
                },
                timeout: 45000,
            });

            if (!data?.status || !data?.result) {
                throw new Error(data?.message || 'No results found');
            }

            const r = data.result;
            const download = r.downloads?.[0];

            if (!download?.url) {
                throw new Error('Download link not available');
            }

            // ===== Fancy Result Card =====
            const caption = `
*╭─┉❰ 📱 𝐀𝐏𝐊 𝐅𝐎𝐔𝐍𝐃 📱 ❱┉─┉──•*
*│*
*│◊│* ✦ 🎮 *Title* › ${r.title || 'Unknown'}
*│◊│* ✦ 📦 *Package* › \`${r.package || 'N/A'}\`
*│◊│* ✦ 🔢 *Version* › ${r.version || 'N/A'}
*│◊│* ✦ ⚡ *Mod* › ${r.mod || 'Original'}
*│◊│* ✦ 📂 *Type* › ${r.type || 'apk'}
*│◊│* ✦ 💾 *Size* › ${download.size || 'N/A'}
*│◊│* ✦ 📅 *Updated* › ${r.updated ? new Date(r.updated).toLocaleDateString('en-GB') : 'N/A'}
*│*
*│◊│* 📥 *File* › \`${download.fileName || 'app.apk'}\`
*│*
*╰──────────────────┉*

*╭━━〔 💬 𝐍𝐎𝐓𝐈𝐂𝐄 〕━━⬣*
*│◊│* ⬇️ Downloading APK now...
*│◊│* ⚠️ Large files may take time
*╰━━━━━━━━━━━━━━⬣*

> ${FOOTER}`.trim();

            // ===== Send Icon + Info =====
            if (r.icon) {
                await conn.sendMessage(from, {
                    image: { url: r.icon },
                    caption: caption
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    text: caption
                }, { quoted: mek });
            }

            // ===== Delete Loading Message =====
            try {
                await conn.sendMessage(from, { delete: loading.key });
            } catch (_) {}

            // ===== Send APK Document =====
            await conn.sendMessage(from, {
                document: { url: download.url },
                mimetype: 'application/vnd.android.package-archive',
                fileName: download.fileName || `${r.title || 'app'}.apk`,
                caption: `✅ *${r.title}*\n📦 ${download.size || ''}\n\n> ${FOOTER}`
            }, { quoted: mek });

        } catch (error) {
            console.error('❌ APK command error:', error.message);

            // ===== Error Message =====
            const errText = `
*╭─┉❰ ❌ 𝐄𝐑𝐑𝐎𝐑 ❌ ❱┉─┉──•*
*│*
*│* 🔍 Query › \`${query}\`
*│* ⚠️ ${error.message || 'Something went wrong'}
*│*
*│* 💡 Try another name or check spelling
*│*
*╰──────────────────┉*
> ${FOOTER}`.trim();

            try {
                await conn.sendMessage(from, {
                    text: errText,
                    edit: loading.key
                }, { quoted: mek });
            } catch {
                await conn.sendMessage(from, {
                    text: errText
                }, { quoted: mek });
            }
        }

    } catch (error) {
        console.error('❌ APK ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// ===== APK SEARCH ONLY (No Download) =====
// ============================================

cmd({
    pattern: 'apksearch',
    desc: 'Search APK info without downloading',
    category: 'download',
    react: '🔍',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender, isGroup }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        if (!query) {
            return reply(`🔍 *APK SEARCH*\n\nUsage: ${prefix}apksearch <app name>\nExample: ${prefix}apksearch spotify`);
        }

        const loading = await reply(`⏳ Searching for "${query}"...`);

        try {
            const { data } = await axios.get(API_BASE, {
                params: {
                    q: query,
                    auto: true,
                    apitoken: API_TOKEN,
                },
                timeout: 30000,
            });

            if (!data?.status || !data?.result) {
                throw new Error('No results found');
            }

            const r = data.result;
            const download = r.downloads?.[0];

            const infoText = `
*╭─┉❰ 📱 APK INFO ❱┉─┉──•*
*│*
*│* 🎮 *Name* › ${r.title || 'Unknown'}
*│* 📦 *Package* › \`${r.package || 'N/A'}\`
*│* 🔢 *Version* › ${r.version || 'N/A'}
*│* ⚡ *Mod* › ${r.mod || 'Original'}
*│* 📂 *Type* › ${r.type || 'apk'}
*│* 💾 *Size* › ${download?.size || 'N/A'}
*│* 📅 *Updated* › ${r.updated ? new Date(r.updated).toLocaleDateString('en-GB') : 'N/A'}
*│*
*╰──────────────────┉*
> ${FOOTER}`;

            try {
                await conn.sendMessage(from, { delete: loading.key });
            } catch (_) {}

            if (r.icon) {
                await conn.sendMessage(from, {
                    image: { url: r.icon },
                    caption: infoText
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    text: infoText
                }, { quoted: mek });
            }

        } catch (error) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *Search Failed!*\n${error.message}`);
        }

    } catch (error) {
        console.error('❌ APK SEARCH ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});
