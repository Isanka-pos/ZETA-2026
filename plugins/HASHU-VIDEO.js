// plugins/video.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const API_BASE = 'https://api.chamindu.site/api/v1/youtube/mp4';
const DEFAULT_QUALITY = '720p';

// Bot Branding (Bold Script Font)
const BOT_NAME = '𝒵𝐸𝒯𝒜 𝑀𝒟';

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function getVideoData(url, quality = DEFAULT_QUALITY) {
    try {
        const apiUrl = `${API_BASE}?url=${encodeURIComponent(url)}&quality=${quality}&api_key=${API_KEY}`;
        console.log('API URL:', apiUrl);

        const res = await axios.get(apiUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'application/json'
            },
            timeout: 60000
        });

        console.log('API Response:', JSON.stringify(res.data, null, 2));

        if (!res.data || !res.data.status || !res.data.data) {
            throw new Error(res.data?.message || 'Failed to fetch video');
        }

        return res.data.data;
    } catch (error) {
        console.error('API error:', error);
        throw new Error(`Failed to fetch video: ${error.message}`);
    }
}

async function downloadVideo(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'video/mp4, */*'
            },
            timeout: 300000,
            maxContentLength: 2 * 1024 * 1024 * 1024
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPERS =====
// ============================================

function formatSize(bytes) {
    if (bytes === 0) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

function extractVideoId(url) {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
        /youtube\.com\/shorts\/([^&\n?#]+)/
    ];
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match) return match[1];
    }
    return null;
}

function formatDuration(seconds) {
    if (!seconds) return 'Unknown';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m}:${s.toString().padStart(2, '0')}`;
}

// ============================================
// ===== TEMPLATE BUILDERS =====
// ============================================

function buildHelpCaption(prefix) {
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚄𝚜𝚊𝚐𝚎 ➤ ${prefix}video <url>

⚔️ 𝙴𝚡𝚊𝚖𝚙𝚕𝚎 ➤
   ${prefix}video https://youtu.be/dQw4w9WgXcQ

⚔️ 𝚀𝚞𝚊𝚕𝚒𝚝𝚢 ➤ 720p HD

🔥═══════════════🔥
   ⚡ 𝐹𝑒𝒶𝓉𝓊𝓇𝑒𝓈 ⚡
🔥═══════════════🔥

🐲 📥 𝙵𝚊𝚜𝚝 𝙳𝚘𝚠𝚗𝚕𝚘𝚊𝚍
🐲 🎬 𝙷𝙳 𝚀𝚞𝚊𝚕𝚒𝚝𝚢
🐲 ⚡ 𝚂𝚖𝚘𝚘𝚝𝚑 𝙴𝚡𝚙𝚎𝚛𝚒𝚎𝚗𝚌𝚎
🐲 📱 𝙳𝚒𝚛𝚎𝚌𝚝 𝚝𝚘 𝚆𝚑𝚊𝚝𝚜𝙰𝚙𝚙

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

// 👇 LOADING CAPTION (video එක එන්න කලින්)
function buildLoadingCaption() {
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚂𝚝𝚊𝚝𝚞𝚜 ➤ 🔍 𝐹𝑒𝓉𝒸𝒽𝒾𝓃𝑔...

🔥═══════════════🔥
   ⚡ 𝐵𝓊𝓇𝓃𝒾𝓃𝑔... ⚡
🔥═══════════════🔥

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

// 👇 ANIMATED LOADING (frame 1)
function buildLoadingFrame1() {
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚂𝚝𝚊𝚝𝚞𝚜 ➤ 🔍 𝐹𝑒𝓉𝒸𝒽𝒾𝓃𝑔...

🔥═══════════════🔥
   ⚡ 𝐵𝓊𝓇𝓃𝒾𝓃𝑔 ▰▱▱▱▱ ⚡
🔥═══════════════🔥

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

// 👇 ANIMATED LOADING (frame 2)
function buildLoadingFrame2() {
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚂𝚝𝚊𝚝𝚞𝚜 ➤ 🔍 𝐹𝑒𝓉𝒸𝒽𝒾𝓃𝑔...

🔥═══════════════🔥
   ⚡ 𝐵𝓊𝓇𝓃𝒾𝓃𝑔 ▰▰▱▱▱ ⚡
🔥═══════════════🔥

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

// 👇 ANIMATED LOADING (frame 3)
function buildLoadingFrame3() {
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚂𝚝𝚊𝚝𝚞𝚜 ➤ 🔍 𝐹𝑒𝓉𝒸𝒽𝒾𝓃𝑔...

🔥═══════════════🔥
   ⚡ 𝐵𝓊𝓇𝓃𝒾𝓃𝑔 ▰▰▰▱▱ ⚡
🔥═══════════════🔥

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

// 👇 ANIMATED LOADING (frame 4)
function buildLoadingFrame4() {
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚂𝚝𝚊𝚝𝚞𝚜 ➤ 🔍 𝐹𝑒𝓉𝒸𝒽𝒾𝓃𝑔...

🔥═══════════════🔥
   ⚡ 𝐵𝓊𝓇𝓃𝒾𝓃𝑔 ▰▰▰▰▱ ⚡
🔥═══════════════🔥

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

// 👇 DOWNLOADING CAPTION (title එකත් එක්ක)
function buildDownloadingCaption(title) {
    const shortTitle = title.length > 40 ? title.slice(0, 40) + '...' : title;
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚃𝚒𝚝𝚕𝚎 ➤ ${shortTitle}

🔥═══════════════🔥
   ⚡ 𝒟𝑜𝓌𝓃𝓁𝑜𝒶𝒹𝒾𝓃𝑔... ⚡
🔥═══════════════🔥

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

function buildSuccessCaption(videoData, size) {
    const title = videoData.title || 'Unknown Title';
    const quality = videoData.quality || DEFAULT_QUALITY;
    const duration = formatDuration(videoData.duration);
    const engine = videoData.engine || 'Direct CDN';

    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

⚔️ 𝚃𝚒𝚝𝚕𝚎  ➤ ${title}
⚔️ 𝚃𝚒𝚖𝚎   ➤ ${duration}
⚔️ 𝚀𝚞𝚊𝚕𝚒𝚝𝚢 ➤ ${quality}
⚔️ 𝚂𝚒𝚣𝚎   ➤ ${size}
⚔️ 𝙴𝚗𝚐𝚒𝚗𝚎 ➤ ${engine}

🔥═══════════════🔥
   ✅ 𝒮𝓊𝒸𝒸𝑒𝓈𝓈! ✅
🔥═══════════════🔥

🐲 𝙴𝚗𝚓𝚘𝚢 𝚢𝚘𝚞𝚛 𝚟𝚒𝚍𝚎𝚘! 🐲

🔥 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🔥`;
}

function buildErrorCaption(errorMessage) {
    const shortError = errorMessage.length > 100 ? errorMessage.slice(0, 100) + '...' : errorMessage;
    return `🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

❌ 𝙴𝚁𝚁𝙾𝚁 ❌

⚔️ 𝙼𝚎𝚜𝚜𝚊𝚐𝚎 ➤
   ${shortError}

🔥═══════════════🔥
   💡 𝒯𝒾𝓅𝓈 💡
🔥═══════════════🔥

🐲 𝙼𝚊𝚔𝚎 𝚜𝚞𝚛𝚎 𝚄𝚁𝚕 𝚒𝚜 𝚌𝚘𝚛𝚛𝚎𝚌𝚝
🐲 𝚃𝚛𝚢 𝚊 𝚍𝚒𝚏𝚏𝚎𝚛𝚎𝚗𝚝 𝚟𝚒𝚍𝚎𝚘
🐲 𝙰𝙿𝙸 𝚖𝚊𝚢 𝚋𝚎 𝚋𝚞𝚜𝚢

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`;
}

// ============================================
// ===== MAIN COMMAND: .video =====
// ============================================

cmd({
    pattern: 'video',
    desc: 'Download YouTube videos (720p)',
    category: 'download',
    react: '🐉',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(buildHelpCaption(prefix));
        }

        // ============================================
        // ===== VALIDATE YOUTUBE URL =====
        // ============================================
        const videoId = extractVideoId(query);
        if (!videoId) {
            return reply(`🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

❌ 𝙸𝙽𝚅𝙰𝙻𝙸𝙳 𝚄𝚁𝙻 ❌

⚔️ 𝙿𝚕𝚎𝚊𝚜𝚎 𝚙𝚛𝚘𝚟𝚒𝚍𝚎 𝚊 𝚟𝚊𝚕𝚒𝚍 𝚈𝚘𝚞𝚃𝚞𝚋𝚎 𝚄𝚁𝙻

⚔️ 𝙴𝚡𝚊𝚖𝚙𝚕𝚎 ➤
   ${prefix}video https://youtu.be/dQw4w9WgXcQ

🔥═══════════════🔥
🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲
🔥═══════════════🔥`);
        }

        // ============================================
        // ===== STEP 1: SEND LOADING MESSAGE =====
        // ============================================
        const loading = await conn.sendMessage(from, {
            text: buildLoadingFrame1()
        }, { quoted: mek });

        // 👇 Animate the loading message (frame 2, 3, 4)
        const animateFrames = [
            buildLoadingFrame2,
            buildLoadingFrame3,
            buildLoadingFrame4
        ];

        let frameIndex = 0;
        const animationInterval = setInterval(async () => {
            try {
                if (frameIndex < animateFrames.length) {
                    await conn.sendMessage(from, {
                        text: animateFrames[frameIndex](),
                        edit: loading.key
                    });
                    frameIndex++;
                } else {
                    frameIndex = 0; // loop back
                    await conn.sendMessage(from, {
                        text: buildLoadingFrame1(),
                        edit: loading.key
                    });
                }
            } catch (e) {
                // ignore animation errors
            }
        }, 800);

        try {
            // ============================================
            // ===== STEP 2: FETCH VIDEO INFO =====
            // ============================================
            const videoData = await getVideoData(query, DEFAULT_QUALITY);

            if (!videoData.download_url) {
                clearInterval(animationInterval);
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥
   🐉 𝒟𝑅𝒜𝒢𝒪𝒩 𝒴𝒯 𝒟𝐿 🐉
🔥▬▬▬▬▬▬▬▬▬▬▬▬▬▬🔥

❌ 𝙳𝚘𝚠𝚗𝚕𝚘𝚊𝚍 𝚕𝚒𝚗𝚔 𝚗𝚘𝚝 𝚊𝚟𝚊𝚒𝚕𝚊𝚋𝚕𝚎

⚔️ 𝚃𝚛𝚢 𝚊𝚗𝚘𝚝𝚑𝚎𝚛 𝚟𝚒𝚍𝚎𝚘

🐲 ᴘᴏᴡᴇʀᴇᴅ ʙʏ ${BOT_NAME} 🐲`);
            }

            // ============================================
            // ===== STEP 3: EDIT LOADING → DOWNLOADING =====
            // ============================================
            clearInterval(animationInterval); // stop animation

            await conn.sendMessage(from, {
                text: buildDownloadingCaption(videoData.title || 'Unknown'),
                edit: loading.key
            }).catch(() => {});

            // ============================================
            // ===== STEP 4: DOWNLOAD VIDEO =====
            // ============================================
            const videoBuffer = await downloadVideo(videoData.download_url);
            const size = formatSize(videoBuffer.length);

            // ============================================
            // ===== STEP 5: DELETE LOADING & SEND VIDEO =====
            // ============================================
            const caption = buildSuccessCaption(videoData, size);

            await conn.sendMessage(from, {
                video: videoBuffer,
                caption: caption,
                mimetype: 'video/mp4',
                fileName: `${(videoData.title || 'video').replace(/[^a-zA-Z0-9]/g, '_').slice(0, 50)}.mp4`
            }, { quoted: mek });

            // Delete loading message after video sent
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // Send success reaction
            await conn.sendMessage(from, {
                react: { text: '🔥', key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('❌ VIDEO ERROR:', error);

            clearInterval(animationInterval); // stop animation
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            await reply(buildErrorCaption(error.message));
        }

    } catch (error) {
        console.error('❌ VIDEO ERROR:', error);
        return reply(buildErrorCaption(error.message));
    }
});
