const { cmd } = require('../command');
const axios = require('axios');

const API_KEY = 'Sasa_Dev_Api_479c9ed9917d15f5cacdb37b6df3fb4b6f4d7b34';
const API_BASE = 'https://sasa-dev-api.xyz/api/tiktok';

const MAX_WA_BYTES = 60 * 1024 * 1024;

// ============================================================
// 🎵 𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰 — TIKTOK DOWNLOADER
// ============================================================

// ======================== HELPERS ============================

function isTtUrl(text) {
    return /tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com/i.test(text);
}

function extractUrl(text) {
    const m = String(text || '').match(
        /https?:\/\/(?:(?:www|vm|vt|m)\.)?tiktok\.com\/[^\s]*/i
    );

    return m
        ? m[0].replace(/[)\]>,.]+$/, '')
        : null;
}

function extractVideoId(url) {
    if (!url) return null;

    let m = String(url).match(/\/video\/(\d{10,})/);

    if (m) return m[1];

    m = String(url).match(
        /[?&](?:id|video_id)=(\d{10,})/i
    );

    if (m) return m[1];

    return null;
}

async function resolveShortUrl(url) {
    try {
        if (!/vt\.tiktok\.com|vm\.tiktok\.com/i.test(url)) {
            return url;
        }

        const res = await axios.get(url, {
            maxRedirects: 5,
            timeout: 15000,
            validateStatus: () => true,
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
            }
        });

        const finalUrl =
            res.request?.res?.responseUrl ||
            res.request?.responseURL ||
            res.headers?.location ||
            url;

        return finalUrl || url;

    } catch (e) {
        console.log(
            'TT short URL resolve failed:',
            e.message
        );

        return url;
    }
}

function pickBestVideo(result, wantedId) {
    const videos =
        result?.videos ||
        result?.data ||
        [];

    if (!Array.isArray(videos) || !videos.length) {
        return null;
    }

    if (wantedId) {
        const match = videos.find(
            v => String(v.id) === String(wantedId)
        );

        if (match) return match;
    }

    return videos[0];
}

function pickDownloadLink(video) {
    if (!video || typeof video !== 'object') {
        return null;
    }

    const candidates = [
        video.video,
        video.no_watermark,
        video.nwm,
        video.download,
        video.play,
        video.playAddr,
        video.wmplay,
        video.watermarked,
        video.url
    ];

    for (const c of candidates) {
        if (
            typeof c === 'string' &&
            /^https?:\/\//i.test(c)
        ) {
            return c;
        }
    }

    return null;
}

// ==================== EDIT STATUS ============================

async function editStatus(conn, from, statusMsg, text) {
    try {
        if (!statusMsg?.key) return false;

        await conn.sendMessage(
            from,
            { text },
            { edit: statusMsg.key }
        );

        return true;

    } catch (e) {
        console.log(
            'TT status edit failed:',
            e.message
        );

        return false;
    }
}

// ============================================================
// 🎵 COMMAND
// ============================================================

cmd(
{
    pattern: 'tt',
    alias: [
        'tiktok',
        'ttdl',
        'tiktokdl'
    ],
    desc: 'Download TikTok video',
    category: 'download',
    react: '🎵',
    filename: __filename
},

async (
    conn,
    mek,
    m,
    {
        from,
        q,
        reply
    }
) => {

    try {

        // ====================================================
        // ❌ NO QUERY
        // ====================================================

        if (!q) {

            return reply(
`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ❌ *TikTok link එකක් දෙන්න*
┃
┃  📌 *Usage*
┃  └─ .tt <TikTok URL>
┃
┃  💡 *Example*
┃  └─ .tt https://vt.tiktok.com/xxxxx
┃
┃  ✨ *Supported*
┃  ├─ TikTok Video
┃  ├─ vt.tiktok.com
┃  ├─ vm.tiktok.com
┃  └─ No-Watermark
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
            );
        }

        // ====================================================
        // 🔗 GET URL
        // ====================================================

        const raw = q.trim();

        let url =
            extractUrl(raw) ||
            (isTtUrl(raw) ? raw : null);

        if (!url) {

            return reply(
`╭━━━「 ❌ *INVALID LINK* 」━━━╮
┃
┃  Valid TikTok link එකක්
┃  හම්බවුණේ නැහැ.
┃
┃  💡 *Example*
┃  .tt https://vt.tiktok.com/xxxxx
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
            );
        }

        // ====================================================
        // 📥 CREATE ONE STATUS MESSAGE
        // ====================================================

        const statusMsg =
            await conn.sendMessage(
                from,
                {
                    text:
`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  📥 *TikTok video ලබාගනිමින්...*
┃
┃  🔍 Checking video link
┃  ⏳ Please wait...
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
                },
                {
                    quoted: mek
                }
            );

        // ====================================================
        // 🔗 RESOLVE SHORT URL
        // ====================================================

        url = await resolveShortUrl(url);

        const videoId =
            extractVideoId(url);

        // ====================================================
        // 📊 DEFAULT DATA
        // ====================================================

        let dlUrl = null;

        let title = 'TikTok Video';

        let author = 'Unknown';

        let duration = 'N/A';

        // ====================================================
        // 🚀 PRIMARY API
        // ====================================================

        try {

            const apiUrl =
                `${API_BASE}?apikey=${API_KEY}&q=${encodeURIComponent(url)}`;

            const apiRes =
                await axios.get(
                    apiUrl,
                    {
                        timeout: 30000,
                        validateStatus: () => true,
                        headers: {
                            'User-Agent':
                                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
                        }
                    }
                );

            const data = apiRes.data;

            console.log(
                'PRIMARY TIKTOK API =>',
                JSON.stringify(
                    data,
                    null,
                    2
                )
            );

            if (
                apiRes.status === 200 &&
                data &&
                data.status !== false &&
                data.success !== false
            ) {

                const result =
                    data.result ||
                    data.data ||
                    data;

                const video =
                    pickBestVideo(
                        result,
                        videoId
                    );

                if (video) {

                    const link =
                        pickDownloadLink(video);

                    if (link) {

                        dlUrl = link;

                        title =
                            video.title ||
                            video.desc ||
                            video.description ||
                            title;

                        author =
                            video.author?.nickname ||
                            video.author?.username ||
                            video.author ||
                            author;

                        duration =
                            video.duration
                                ? `${video.duration}s`
                                : duration;
                    }
                }

            } else {

                console.log(
                    'Primary API unavailable:',
                    data?.error ||
                    data?.message
                );
            }

        } catch (e) {

            console.log(
                'Primary API request failed:',
                e.code ||
                e.message
            );
        }

        // ====================================================
        // 🔄 FALLBACK API
        // ====================================================

        if (!dlUrl) {

            try {

                const fallbackUrl =
                    `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(url)}&apitoken=aWK0z4`;

                const apiRes2 =
                    await axios.get(
                        fallbackUrl,
                        {
                            timeout: 30000,
                            validateStatus: () => true
                        }
                    );

                const data2 =
                    apiRes2.data;

                console.log(
                    'FALLBACK TIKTOK API =>',
                    JSON.stringify(
                        data2,
                        null,
                        2
                    )
                );

                if (
                    apiRes2.status === 200 &&
                    data2 &&
                    data2.success &&
                    data2.result?.data
                ) {

                    const info =
                        data2.result.data;

                    dlUrl =
                        info.play ||
                        info.hdplay ||
                        info.wmplay ||
                        null;

                    title =
                        info.title ||
                        title;

                    author =
                        info.author?.nickname ||
                        author;

                    duration =
                        info.duration
                            ? `${info.duration}s`
                            : duration;
                }

            } catch (e) {

                console.log(
                    'Fallback API failed:',
                    e.code ||
                    e.message
                );
            }
        }

        // ====================================================
        // ❌ DOWNLOAD LINK NOT FOUND
        // ====================================================

        if (!dlUrl) {

            await editStatus(
                conn,
                from,
                statusMsg,

`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ❌ *DOWNLOAD FAILED*
┃
┃  TikTok video එක ලබාගන්න
┃  දැනට නොහැකි වුණා.
┃
┃  🔄 ටිකකින් නැවත try කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
            );

            return;
        }

        // ====================================================
        // ⬇️ EDIT SAME MESSAGE
        // ====================================================

        await editStatus(
            conn,
            from,
            statusMsg,

`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ✅ *VIDEO FOUND*
┃
┃  ⬇️ *Video download වෙමින්...*
┃
┃  📡 Fetching media file
┃  ⚡ Best quality available
┃  ⏳ Please wait...
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
        );

        // ====================================================
        // 📥 DOWNLOAD VIDEO
        // ====================================================

        let mediaRes;

        try {

            mediaRes =
                await axios.get(
                    dlUrl,
                    {
                        responseType:
                            'arraybuffer',

                        timeout:
                            60000,

                        maxContentLength:
                            MAX_WA_BYTES +
                            5 * 1024 * 1024,

                        maxBodyLength:
                            MAX_WA_BYTES +
                            5 * 1024 * 1024,

                        headers: {

                            'User-Agent':
                                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',

                            'Referer':
                                'https://www.tiktok.com/',

                            'Accept':
                                '*/*',

                            'Accept-Encoding':
                                'identity'
                        },

                        validateStatus:
                            () => true
                    }
                );

        } catch (dlErr) {

            console.error(
                'TT media fetch error:',
                dlErr.code ||
                dlErr.message
            );

            await editStatus(
                conn,
                from,
                statusMsg,

`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ❌ *DOWNLOAD FAILED*
┃
┃  Video file එක ලබාගන්න
┃  බැරි වුණා.
┃
┃  🔄 නැවත try කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
            );

            return;
        }

        // ====================================================
        // 🔍 RESPONSE CHECK
        // ====================================================

        const contentType =
            String(
                mediaRes.headers?.[
                    'content-type'
                ] || ''
            ).toLowerCase();

        if (
            mediaRes.status !== 200 ||
            contentType.includes(
                'text/html'
            ) ||
            contentType.includes(
                'application/json'
            )
        ) {

            await editStatus(
                conn,
                from,
                statusMsg,

`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ❌ *INVALID VIDEO FILE*
┃
┃  Link එක expired හෝ blocked
┃  වෙලා ඇති.
┃
┃  🔄 නැවත try කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
            );

            return;
        }

        // ====================================================
        // 📦 BUFFER
        // ====================================================

        const buffer =
            Buffer.from(
                mediaRes.data
            );

        if (
            !buffer.length ||
            buffer.length < 5000
        ) {

            await editStatus(
                conn,
                from,
                statusMsg,

`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ❌ *EMPTY VIDEO*
┃
┃  Valid video file එකක්
┃  ලැබුණේ නැහැ.
┃
┃  🔄 නැවත try කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
            );

            return;
        }

        // ====================================================
        // 📊 FILE SIZE
        // ====================================================

        const sizeMB =
            (
                buffer.length /
                1024 /
                1024
            ).toFixed(2);

        // ====================================================
        // ⚠️ SIZE LIMIT
        // ====================================================

        if (
            buffer.length >
            MAX_WA_BYTES
        ) {

            await editStatus(
                conn,
                from,
                statusMsg,

`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ⚠️ *FILE TOO LARGE*
┃
┃  📦 Size › ${sizeMB} MB
┃
┃  WhatsApp upload limit එක
┃  ඉක්මවා ගිහින් තියෙනවා.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
            );

            return;
        }

        // ====================================================
        // 🗑️ DELETE STATUS MESSAGE
        // ====================================================

        try {

            await conn.sendMessage(
                from,
                {
                    delete:
                        statusMsg.key
                }
            );

        } catch (e) {

            console.log(
                'Status delete skipped:',
                e.message
            );
        }

        // ====================================================
        // ✨ FINAL PREMIUM CAPTION
        // ====================================================

        const caption =
`╭━━━「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  ✨ *TIKTOK DOWNLOAD*
┃  ─────────────────────
┃
┃  🎬 *Title*
┃  └─ ${String(title).slice(0, 65)}
┃
┃  👤 *Creator*
┃  └─ ${String(author).slice(0, 40)}
┃
┃  ⏱️ *Duration*
┃  └─ ${duration}
┃
┃  📦 *File Size*
┃  └─ ${sizeMB} MB
┃
┃  🛡️ *Watermark*
┃  └─ No-Watermark
┃
┃  🔗 *Source*
┃  └─ TikTok
┃
┃  ⚡ *Status*
┃  └─ Downloaded Successfully
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

> 🎵 *Enjoy your video!*
> ⚡ *Powered by 𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰*`;

        // ====================================================
        // 🎥 SEND VIDEO
        // ====================================================

        try {

            await conn.sendMessage(
                from,
                {
                    video: buffer,
                    mimetype:
                        'video/mp4',
                    caption,
                    fileName:
                        'ZETA-MINI-TikTok.mp4'
                },
                {
                    quoted: mek
                }
            );

        } catch (sendErr) {

            console.error(
                'TT video send failed:',
                sendErr.message
            );

            // =================================================
            // 📁 DOCUMENT FALLBACK
            // =================================================

            await conn.sendMessage(
                from,
                {
                    document: buffer,
                    mimetype:
                        'video/mp4',
                    fileName:
                        'ZETA-MINI-TikTok.mp4',
                    caption:
                        caption +
                        '\n\n📁 _Sent as document_'
                },
                {
                    quoted: mek
                }
            );
        }

    } catch (e) {

        console.log(
            'TIKTOK ERROR =>',
            e.response?.data ||
            e.message ||
            e
        );

        return reply(
`╭━━━「 ❌ *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」━━━╮
┃
┃  *Something went wrong*
┃
┃  💬 ${String(
                e.message ||
                'Unknown error'
            ).slice(0, 120)}
┃
┃  🔄 Please try again.
┃
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`
        );
    }
});
