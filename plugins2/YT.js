// plugins2/YT.js
// .yt <youtube_url> [quality]  — downloads and sends the video directly.
// Quality buttons under the result let you re-fetch the same video at a
// different resolution with a tap.

const { cmd } = require('../command');
const axios = require('axios');

const API_BASE = 'https://api.chamindu.site/api/v1/youtube/mp4';
const API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const QUALITIES = ['360p', '720p', '1080p'];
const DEFAULT_QUALITY = '1080p';

const bold = (text) => {
    const map = {
        'A': '𝗔', 'B': '𝗕', 'C': '𝗖', 'D': '𝗗', 'E': '𝗘', 'F': '𝗙', 'G': '𝗚',
        'H': '𝗛', 'I': '𝗜', 'J': '𝗝', 'K': '𝗞', 'L': '𝗟', 'M': '𝗠', 'N': '𝗡',
        'O': '𝗢', 'P': '𝗣', 'Q': '𝗤', 'R': '𝗥', 'S': '𝗦', 'T': '𝗧', 'U': '𝗨',
        'V': '𝗩', 'W': '𝗪', 'X': '𝗫', 'Y': '𝗬', 'Z': '𝗭',
        'a': '𝗮', 'b': '𝗯', 'c': '𝗰', 'd': '𝗱', 'e': '𝗲', 'f': '𝗳', 'g': '𝗴',
        'h': '𝗵', 'i': '𝗶', 'j': '𝗷', 'k': '𝗸', 'l': '𝗹', 'm': '𝗺', 'n': '𝗻',
        'o': '𝗼', 'p': '𝗽', 'q': '𝗾', 'r': '𝗿', 's': '𝘀', 't': '𝘁', 'u': '𝘂',
        'v': '𝘃', 'w': '𝘄', 'x': '𝘅', 'y': '𝘆', 'z': '𝘇',
        '0': '𝟬', '1': '𝟭', '2': '𝟮', '3': '𝟯', '4': '𝟰', '5': '𝟱', '6': '𝟲', '7': '𝟳', '8': '𝟴', '9': '𝟵'
    };
    return text.toString().split('').map(ch => map[ch] || ch).join('');
};

function isYoutubeUrl(str) {
    return /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com)\//i.test(str);
}

cmd({
    pattern: 'yt',
    desc: 'Download a YouTube video as MP4',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, prefix }) => {
    try {
        if (!args || !args[0] || !isYoutubeUrl(args[0])) {
            return reply(
                `🎬 ${bold('Usage')}\n\n` +
                `${prefix}yt <youtube_url> [quality]\n\n` +
                `${bold('Example')} : ${prefix}yt https://youtube.com/watch?v=dQw4w9WgXcQ 720p\n` +
                `${bold('Qualities')} : ${QUALITIES.join(', ')} (default ${DEFAULT_QUALITY})`
            );
        }

        const videoUrl = args[0];
        const quality = QUALITIES.includes((args[1] || '').toLowerCase())
            ? args[1].toLowerCase()
            : DEFAULT_QUALITY;

        await reply(`🔎 ${bold('Fetching')} (${quality})... 🎬`);

        let apiData = null;
        let apiDebug = null;
        try {
            const res = await axios.get(API_BASE, {
                params: { url: videoUrl, quality, api_key: API_KEY },
                timeout: 60000
            });
            apiData = res.data;
            apiDebug = JSON.stringify(apiData).slice(0, 500);
            console.log('[yt] API raw response:', apiDebug);
        } catch (e) {
            apiDebug = e.response
                ? `HTTP ${e.response.status}: ${JSON.stringify(e.response.data).slice(0, 300)}`
                : e.message;
            console.log('[yt] API error:', apiDebug);
            return reply(`❌ ${bold('Download failed')}\n\n_debug: ${apiDebug}_`);
        }

        // Confirmed response shape:
        // { status, creator, type, data: { status, video_id, title,
        //   thumbnail, quality, format, direct_url, download_url, engine } }
        if (apiData?.status !== true || apiData?.data?.status !== true) {
            return reply(`❌ ${bold('API returned a failure status')}\n\n_debug: ${apiDebug}_`);
        }

        const result = apiData.data;
        const downloadUrl = result.download_url || result.direct_url;
        const title = result.title || 'YouTube Video';
        const deliveredQuality = result.quality || quality;

        if (!downloadUrl) {
            return reply(`❌ ${bold('No download link in response')}\n\n_debug: ${apiDebug}_`);
        }

        await reply(`📥 ${bold('Downloading')}... 🎬`);

        const videoRes = await axios.get(downloadUrl, {
            responseType: 'arraybuffer',
            timeout: 180000,
            maxContentLength: Infinity,
            maxBodyLength: Infinity
        });
        const videoBuffer = Buffer.from(videoRes.data);

        if (!videoBuffer || videoBuffer.length < 1000) {
            return reply(`❌ ${bold('Downloaded file is empty or too small')}`);
        }

        const caption =
            `🎬 ${bold('Now Downloaded')} 🎬\n\n` +
            `🎶 ${bold('Title')}   : ${title}\n` +
            `📶 ${bold('Quality')} : ${deliveredQuality}\n\n` +
            `🔗 ${videoUrl}`;

        const buttons = QUALITIES.map(q => ({
            buttonId: `${prefix}yt ${videoUrl} ${q}`,
            buttonText: { displayText: `${q === deliveredQuality ? '✅ ' : ''}${q}` },
            type: 1
        }));

        try {
            await conn.sendMessage(from, {
                video: videoBuffer,
                mimetype: 'video/mp4',
                caption,
                footer: '© ZETA MD',
                buttons,
                headerType: 4
            }, { quoted: mek });
        } catch (sendErr) {
            console.log('[yt] video+buttons send failed, falling back to plain video =>', sendErr.message);
            await conn.sendMessage(from, {
                video: videoBuffer,
                mimetype: 'video/mp4',
                caption
            }, { quoted: mek });
        }

    } catch (e) {
        console.error('[yt] Error:', e);
        reply(`❌ ${bold('Error')}: ${e.message || 'Please try again later.'}`);
    }
});

