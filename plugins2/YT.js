// plugins2/YT.js
// .yt — YouTube Downloader & Info Toolkit (supunofc.site /api/download/yt-down)
// Usage:
//   .yt <youtube_url> [quality]       → download video (360p/480p/720p/1080p)
//   .yt audio <youtube_url>           → download audio (.m4a / .weba)
//   .yt info <youtube_url>            → video info, thumbnail, streams & tags
//   .yt thumb <youtube_url>           → video thumbnail
//   .yt tags <youtube_url>            → video tags
//   .yt desc <youtube_url>            → video description
//   .yt lang [si|en|ta]               → change language
//   .yt help                          → show commands menu

const { cmd } = require('../command');
const axios = require('axios');

// ─── API Config ──────────────────────────────────────────────────────────────
const YT_API_URL = 'https://supunofc.site/api/download/yt-down';
const YT_API_KEY = process.env.SUPUN_YT_API_KEY || 'supun_76067d8715e4a766855fe5314d80cf89';

const VIDEO_QUALITIES = ['360p', '480p', '720p', '1080p'];
const DEFAULT_QUALITY = '720p';
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // > 60MB sends as document
const FOOTER = '© 𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰';

// ─── Helper: bold unicode ────────────────────────────────────────────────────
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
    return String(text ?? '').split('').map(ch => map[ch] || ch).join('');
};

// ─── Helper: YouTube URL validation & ID extraction ──────────────────────────
function isYoutubeUrl(str = '') {
    return /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(str.trim());
}

function extractVideoId(url = '') {
    try {
        const u = new URL(url);
        if (u.hostname.includes('youtu.be')) return u.pathname.replace('/', '').split('/')[0] || null;
        if (u.searchParams.get('v')) return u.searchParams.get('v');
        const parts = u.pathname.split('/').filter(Boolean);
        const idx = parts.findIndex(p => ['shorts', 'embed', 'v', 'live'].includes(p));
        if (idx !== -1 && parts[idx + 1]) return parts[idx + 1];
    } catch (_) {}
    return null;
}

function formatDuration(sec) {
    const n = Number(sec);
    if (!Number.isFinite(n) || n <= 0) return 'N/A';
    const m = Math.floor(n / 60);
    const s = Math.floor(n % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
}

function formatBytesMb(bytes, sizeStr) {
    if (typeof bytes === 'number' && bytes > 0) {
        return `${(bytes / 1048576).toFixed(1)} MB`;
    }
    if (sizeStr && sizeStr !== 'N/A') return sizeStr;
    return 'N/A';
}

// ─── Languages (Sinhala / English / Tamil) ───────────────────────────────────
const LANGS = { si: 'සිංහල', en: 'English', ta: 'தமிழ்' };
const userLang = new Map();

const T = {
    si: {
        pick: '🌐 *භාෂාව තෝරන්න*\n\nඔබට අවශ්‍ය භාෂාව පහළින් තෝරන්න 👇',
        langSet: (l) => `✅ භාෂාව *${l}* ලෙස සකස් කළා.`,
        fetching: (q) => `🔎 වීඩියෝ විස්තර සොයමින්... (${q}) 🎬`,
        downloading: '📥 බාගත කරමින්... 🎬',
        sending: '📤 යවමින්...',
        sent: '✅ සාර්ථකව යැව්වා!',
        failed: '❌ බාගත කිරීම අසාර්ථකයි',
        noStream: '❌ තෝරාගත් quality එකට download link එකක් ලැබුණේ නැහැ',
        tooSmall: '❌ බාගත කළ ෆයිල් එක හිස් හෝ ඉතා කුඩායි',
        title: 'මාතෘකාව',
        duration: 'කාලය',
        quality: 'ගුණාත්මකභාවය',
        size: 'ප්‍රමාණය',
        done: 'බාගත කළා',
        audio: 'Audio',
        info: 'විස්තර',
        thumb: 'Thumbnail',
        tags: 'Tags',
        desc: 'Description',
        change: 'භාෂාව',
        invalid: '❌ වලංගු YouTube link එකක් දෙන්න'
    },
    en: {
        pick: '🌐 *Choose your language*\n\nSelect a language below 👇',
        langSet: (l) => `✅ Language set to *${l}*.`,
        fetching: (q) => `🔎 Fetching video details... (${q}) 🎬`,
        downloading: '📥 Downloading... 🎬',
        sending: '📤 Sending...',
        sent: '✅ Sent successfully!',
        failed: '❌ Download failed',
        noStream: '❌ No downloadable link found for the requested quality',
        tooSmall: '❌ Downloaded file is empty or too small',
        title: 'Title',
        duration: 'Duration',
        quality: 'Quality',
        size: 'Size',
        done: 'Downloaded',
        audio: 'Audio',
        info: 'Info',
        thumb: 'Thumbnail',
        tags: 'Tags',
        desc: 'Description',
        change: 'Language',
        invalid: '❌ Please send a valid YouTube link'
    },
    ta: {
        pick: '🌐 *மொழியைத் தேர்ந்தெடுக்கவும்*\n\nகீழே உங்களுக்கு வேண்டிய மொழியைத் தேர்ந்தெடுக்கவும் 👇',
        langSet: (l) => `✅ மொழி *${l}* ஆக அமைக்கப்பட்டது.`,
        fetching: (q) => `🔎 வீடியோ விவரங்களைத் தேடுகிறது... (${q}) 🎬`,
        downloading: '📥 பதிவிறக்குகிறது... 🎬',
        sending: '📤 அனுப்புகிறது...',
        sent: '✅ வெற்றிகரமாக அனுப்பப்பட்டது!',
        failed: '❌ பதிவிறக்கம் தோல்வியடைந்தது',
        noStream: '❌ கோரப்பட்ட தரத்திற்கு பதிவிறக்க இணைப்பு இல்லை',
        tooSmall: '❌ பதிவிறக்கிய கோப்பு காலியாக அல்லது மிகச் சிறியதாக உள்ளது',
        title: 'தலைப்பு',
        duration: 'கால அளவு',
        quality: 'தரம்',
        size: 'அளவு',
        done: 'பதிவிறக்கப்பட்டது',
        audio: 'ஆடியோ',
        info: 'தகவல்',
        thumb: 'Thumbnail',
        tags: 'Tags',
        desc: 'Description',
        change: 'மொழி',
        invalid: '❌ சரியான YouTube இணைப்பைக் கொடுக்கவும்'
    }
};

const tr = (sender) => T[userLang.get(sender)] || T.en;
const senderOf = (mek, m) => (m && m.sender) || mek?.key?.participant || mek?.key?.remoteJid || 'unknown';

// ─── Button & Message Helpers ────────────────────────────────────────────────
function buildButtons(items) {
    return items.map(it => ({
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({ display_text: it.text, id: it.id })
    }));
}

async function sendWithButtons(conn, from, mek, content, buttons) {
    if (buttons && buttons.length) {
        try {
            return await conn.sendMessage(
                from,
                { ...content, footer: FOOTER, interactiveButtons: buttons },
                { quoted: mek }
            );
        } catch (e) {
            console.log('[yt] button send failed, falling back =>', e.message);
        }
    }
    return conn.sendMessage(from, content, { quoted: mek });
}

async function replyText(conn, from, mek, text, buttons = null) {
    if (buttons && buttons.length) {
        return sendWithButtons(conn, from, mek, { text }, buttons);
    }
    return conn.sendMessage(from, { text }, { quoted: mek });
}

// ─── API Caller (supunofc.site/api/download/yt-down) ─────────────────────────
async function fetchYtPayload(videoUrl) {
    const { data } = await axios.get(YT_API_URL, {
        params: { url: videoUrl, apikey: YT_API_KEY },
        timeout: 45000,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
    });

    if (!data || data.success === false || !data.result) {
        throw new Error(data?.message || data?.error || 'Invalid API response');
    }

    const res = data.result;
    const extra = data.data || {};
    const videoId = res.videoId || extractVideoId(videoUrl) || 'video';
    const title = res.title || extra.title || `YouTube Video (${videoId})`;
    const thumbnail =
        res.thumbnail ||
        (videoId && videoId !== 'video' ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` : null);

    // Deduplicate streams with valid downloadUrl
    const rawVideoStreams = Array.isArray(res.videoStreams) ? res.videoStreams : [];
    const videoStreams = rawVideoStreams.filter(
        s => s && typeof s.downloadUrl === 'string' && /^https?:\/\//i.test(s.downloadUrl)
    );

    const rawAudioStreams = Array.isArray(res.audioStreams) ? res.audioStreams : [];
    const seenAudio = new Set();
    const audioStreams = rawAudioStreams.filter(s => {
        if (!s || typeof s.downloadUrl !== 'string' || !/^https?:\/\//i.test(s.downloadUrl)) return false;
        if (seenAudio.has(s.downloadUrl)) return false;
        seenAudio.add(s.downloadUrl);
        return true;
    });

    return {
        creator: data.creator || '',
        query: data.query || videoUrl,
        videoId,
        title,
        thumbnail,
        durationSeconds: res.durationSeconds ?? null,
        videoStreams,
        audioStreams,
        tags: Array.isArray(extra.tags) ? extra.tags : [],
        description: typeof extra.description === 'string' ? extra.description : ''
    };
}

// Select matching video stream; if requested quality has null link, fallback to closest MP4 stream
function pickVideoStream(videoStreams, requestedQuality) {
    if (!videoStreams.length) return null;

    const req = (requestedQuality || DEFAULT_QUALITY).toLowerCase();
    const exact = videoStreams.find(
        s => String(s.resolution || s.format || '').toLowerCase().includes(req)
    );
    if (exact) return { stream: exact, fallback: false };

    const preferredOrder = ['720p', '480p', '360p', '240p', '144p', '1080p'];
    for (const q of preferredOrder) {
        const match = videoStreams.find(
            s => String(s.resolution || s.format || '').toLowerCase().includes(q)
        );
        if (match) return { stream: match, fallback: q !== req };
    }

    return { stream: videoStreams[0], fallback: true };
}

// Prefer .m4a (better WhatsApp compatibility), else .weba / first available audio stream
function pickAudioStream(audioStreams) {
    if (!audioStreams.length) return null;
    return (
        audioStreams.find(s => String(s.extension || '').toLowerCase() === 'm4a') ||
        audioStreams[0]
    );
}

// ─── Navigation Buttons ──────────────────────────────────────────────────────
function navButtons(prefix, url, L, excludeQuality = null) {
    const qButtons = VIDEO_QUALITIES
        .filter(q => q !== excludeQuality)
        .map(q => ({ text: `📶 ${q}`, id: `${prefix}yt ${url} ${q}` }));

    return buildButtons([
        ...qButtons.slice(0, 2),
        { text: `🎵 ${L.audio}`, id: `${prefix}yt audio ${url}` },
        { text: `📦 ${L.info}`, id: `${prefix}yt info ${url}` },
        { text: `🖼️ ${L.thumb}`, id: `${prefix}yt thumb ${url}` },
        { text: `🌐 ${L.change}`, id: `${prefix}yt lang` }
    ]);
}

// ─── Language Picker ─────────────────────────────────────────────────────────
async function sendLangPicker(conn, from, mek, prefix, mode = '', tail = '') {
    const suffix = mode ? ` ${mode}${tail ? ' ' + tail : ''}` : '';
    const buttons = buildButtons([
        { text: '🇱🇰 සිංහල', id: `${prefix}yt lang si${suffix}` },
        { text: '🇬🇧 English', id: `${prefix}yt lang en${suffix}` },
        { text: '🇮🇳 தமிழ்', id: `${prefix}yt lang ta${suffix}` }
    ]);
    return sendWithButtons(
        conn,
        from,
        mek,
        { text: `${T.si.pick}\n\n${T.en.pick}\n\n${T.ta.pick}` },
        buttons
    );
}

// ─── Download Video Handler ──────────────────────────────────────────────────
async function handleVideoDownload(conn, from, mek, args, prefix, m) {
    const sender = senderOf(mek, m);
    const videoUrl = args[0];
    const requestedQuality = VIDEO_QUALITIES.includes((args[1] || '').toLowerCase())
        ? args[1].toLowerCase()
        : DEFAULT_QUALITY;

    if (!userLang.has(sender)) {
        return sendLangPicker(conn, from, mek, prefix, 'dl', `${videoUrl} ${requestedQuality}`);
    }

    const L = tr(sender);
    const statusMsg = await conn.sendMessage(from, { text: L.fetching(requestedQuality) }, { quoted: mek });
    const editStatus = (text) => conn.sendMessage(from, { text, edit: statusMsg.key });

    const payload = await fetchYtPayload(videoUrl);
    const picked = pickVideoStream(payload.videoStreams, requestedQuality);
    if (!picked || !picked.stream) {
        return editStatus(L.noStream);
    }

    const chosen = picked.stream;
    const deliveredQuality = chosen.resolution || requestedQuality;

    await editStatus(L.downloading);

    const videoRes = await axios.get(chosen.downloadUrl, {
        responseType: 'arraybuffer',
        timeout: 180000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
    });

    const videoBuffer = Buffer.from(videoRes.data);
    if (!videoBuffer || videoBuffer.length < 5000) {
        return editStatus(L.tooSmall);
    }

    await editStatus(L.sending);

    const sizeLabel = formatBytesMb(videoBuffer.length, chosen.sizeStr);
    const durationLabel = formatDuration(payload.durationSeconds);
    const safeFile = (payload.title || 'video').replace(/[\\/:*?"<>|]/g, '').slice(0, 60) || 'video';

    const caption =
        `🎬 ${bold(L.done)} 🎬\n\n` +
        `🎶 ${bold(L.title)}    : ${payload.title}\n` +
        `⏱️ ${bold(L.duration)} : ${durationLabel}\n` +
        `📶 ${bold(L.quality)}  : ${deliveredQuality}${picked.fallback ? ` (requested ${requestedQuality})` : ''}\n` +
        `📦 ${bold(L.size)}     : ${sizeLabel}\n\n` +
        `🔗 ${videoUrl}`;

    const asDoc = videoBuffer.length > MAX_VIDEO_BYTES;
    const content = asDoc
        ? {
            document: videoBuffer,
            mimetype: chosen.extension === 'webm' ? 'video/webm' : 'video/mp4',
            fileName: `${safeFile}.${chosen.extension || 'mp4'}`,
            caption
        }
        : {
            video: videoBuffer,
            mimetype: 'video/mp4',
            caption
        };

    const buttons = navButtons(prefix, videoUrl, L, deliveredQuality);

    try {
        await sendWithButtons(conn, from, mek, content, buttons);
    } catch (sendErr) {
        console.log('[yt] video send with buttons failed, retrying plain =>', sendErr.message);
        await conn.sendMessage(from, content, { quoted: mek });
    }

    await editStatus(L.sent);
}

// ─── Download Audio Handler ──────────────────────────────────────────────────
async function handleAudioDownload(conn, from, mek, args, prefix, m) {
    const sender = senderOf(mek, m);
    const videoUrl = args[0];
    if (!videoUrl || !isYoutubeUrl(videoUrl)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt audio <youtube_url>`);
    }

    if (!userLang.has(sender)) {
        return sendLangPicker(conn, from, mek, prefix, 'audio', videoUrl);
    }

    const L = tr(sender);
    const statusMsg = await conn.sendMessage(from, { text: L.fetching(L.audio) }, { quoted: mek });
    const editStatus = (text) => conn.sendMessage(from, { text, edit: statusMsg.key });

    const payload = await fetchYtPayload(videoUrl);
    const audioStream = pickAudioStream(payload.audioStreams);
    if (!audioStream) {
        return editStatus(L.noStream);
    }

    await editStatus(L.downloading);

    const audioRes = await axios.get(audioStream.downloadUrl, {
        responseType: 'arraybuffer',
        timeout: 120000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
    });

    const audioBuffer = Buffer.from(audioRes.data);
    if (!audioBuffer || audioBuffer.length < 2000) {
        return editStatus(L.tooSmall);
    }

    await editStatus(L.sending);

    const ext = (audioStream.extension || 'm4a').toLowerCase();
    const mimetype = ext === 'weba' || ext === 'webm' ? 'audio/webm' : 'audio/mp4';
    const safeFile = (payload.title || 'audio').replace(/[\\/:*?"<>|]/g, '').slice(0, 60) || 'audio';

    const content = {
        document: audioBuffer,
        mimetype,
        fileName: `${safeFile}.${ext}`,
        caption: `🎵 ${bold(payload.title)}\n⏱️ ${bold(L.duration)}: ${formatDuration(payload.durationSeconds)}\n📦 ${bold(L.size)}: ${formatBytesMb(audioBuffer.length, audioStream.sizeStr)}`
    };

    const buttons = navButtons(prefix, videoUrl, L);

    try {
        await sendWithButtons(conn, from, mek, content, buttons);
    } catch (_) {
        await conn.sendMessage(from, content, { quoted: mek });
    }

    await editStatus(L.sent);
}

// ─── Info / Thumb / Tags / Desc Handlers ─────────────────────────────────────
async function handleInfo(conn, from, mek, args, prefix, m) {
    const sender = senderOf(mek, m);
    const videoUrl = args[0];
    if (!videoUrl || !isYoutubeUrl(videoUrl)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt info <youtube_url>`);
    }

    const L = tr(sender);
    const p = await fetchYtPayload(videoUrl);

    const availVideos = p.videoStreams
        .map(s => `• ${s.resolution || s.format} (${s.sizeStr || 'N/A'}) ${s.downloadUrl ? '✅' : '❌'}`)
        .join('\n');

    const text =
        `📦 ${bold('YouTube Info')}\n\n` +
        `🆔 ${bold('Video ID')}: ${p.videoId}\n` +
        `🎶 ${bold('Title')}: ${p.title}\n` +
        `⏱️ ${bold('Duration')}: ${formatDuration(p.durationSeconds)}\n` +
        `🏷️ ${bold('Tags')}: ${p.tags.length ? p.tags.slice(0, 12).join(', ') : 'None'}\n\n` +
        `🎞️ ${bold('Available Video Streams')}:\n${availVideos || 'None'}`;

    const buttons = navButtons(prefix, videoUrl, L);
    if (p.thumbnail) {
        return sendWithButtons(conn, from, mek, { image: { url: p.thumbnail }, caption: text }, buttons);
    }
    return replyText(conn, from, mek, text, buttons);
}

async function handleThumb(conn, from, mek, args, prefix, m) {
    const sender = senderOf(mek, m);
    const videoUrl = args[0];
    if (!videoUrl || !isYoutubeUrl(videoUrl)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt thumb <youtube_url>`);
    }
    const L = tr(sender);
    const p = await fetchYtPayload(videoUrl);
    const buttons = navButtons(prefix, videoUrl, L);

    if (!p.thumbnail) {
        return replyText(conn, from, mek, '❌ No thumbnail found.', buttons);
    }
    return sendWithButtons(
        conn,
        from,
        mek,
        { image: { url: p.thumbnail }, caption: `🖼️ ${bold('Thumbnail')}\n\n${p.thumbnail}` },
        buttons
    );
}

async function handleTags(conn, from, mek, args, prefix, m) {
    const sender = senderOf(mek, m);
    const videoUrl = args[0];
    if (!videoUrl || !isYoutubeUrl(videoUrl)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt tags <youtube_url>`);
    }
    const L = tr(sender);
    const p = await fetchYtPayload(videoUrl);
    const list = p.tags.length ? p.tags.join(', ') : 'No tags found.';
    return replyText(conn, from, mek, `🏷️ ${bold('Tags')}\n\n${list.slice(0, 3500)}`, navButtons(prefix, videoUrl, L));
}

async function handleDesc(conn, from, mek, args, prefix, m) {
    const sender = senderOf(mek, m);
    const videoUrl = args[0];
    if (!videoUrl || !isYoutubeUrl(videoUrl)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt desc <youtube_url>`);
    }
    const L = tr(sender);
    const p = await fetchYtPayload(videoUrl);
    const desc = p.description ? p.description.slice(0, 3500) : 'No description found.';
    return replyText(conn, from, mek, `📄 ${bold('Description')}\n\n${desc}`, navButtons(prefix, videoUrl, L));
}

// ─── Help Text ───────────────────────────────────────────────────────────────
function helpText(prefix) {
    return (
        `🎬 ${bold('YouTube Toolkit')} 🎬\n\n` +
        `📥 ${bold('Download Video')}\n` +
        `• ${prefix}yt <url> [360p|480p|720p|1080p]\n\n` +
        `🎵 ${bold('Download Audio')}\n` +
        `• ${prefix}yt audio <url>\n\n` +
        `ℹ️ ${bold('Info & Metadata')}\n` +
        `• ${prefix}yt info <url>\n` +
        `• ${prefix}yt thumb <url>\n` +
        `• ${prefix}yt tags <url>\n` +
        `• ${prefix}yt desc <url>\n\n` +
        `🌐 ${bold('Language')}\n` +
        `• ${prefix}yt lang [si|en|ta]`
    );
}

// ─── Main Command ────────────────────────────────────────────────────────────
cmd({
    pattern: 'yt',
    desc: 'YouTube video/audio downloader & metadata tool (සිංහල / English / தமிழ்)',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, prefix }) => {
    try {
        const sender = senderOf(mek, m);

        if (!args || args.length === 0) {
            if (!userLang.has(sender)) return sendLangPicker(conn, from, mek, prefix);
            return replyText(
                conn,
                from,
                mek,
                helpText(prefix),
                buildButtons([{ text: `🌐 ${tr(sender).change}`, id: `${prefix}yt lang` }])
            );
        }

        const first = args[0].toLowerCase();

        // .yt lang [si|en|ta] [dl|audio] [url] [quality]
        if (first === 'lang' || first === 'language') {
            const code = (args[1] || '').toLowerCase();
            if (!LANGS[code]) {
                return sendLangPicker(conn, from, mek, prefix, args[1] || '', args.slice(2).join(' '));
            }
            userLang.set(sender, code);
            await replyText(conn, from, mek, T[code].langSet(LANGS[code]));

            const nextMode = (args[2] || '').toLowerCase();
            if (nextMode === 'dl' && args[3] && isYoutubeUrl(args[3])) {
                return handleVideoDownload(conn, from, mek, args.slice(3), prefix, m);
            }
            if (nextMode === 'audio' && args[3] && isYoutubeUrl(args[3])) {
                return handleAudioDownload(conn, from, mek, args.slice(3), prefix, m);
            }
            if (args[2] && isYoutubeUrl(args[2])) {
                return handleVideoDownload(conn, from, mek, args.slice(2), prefix, m);
            }
            return;
        }

        if (first === 'help' || first === 'menu') {
            return replyText(
                conn,
                from,
                mek,
                helpText(prefix),
                buildButtons([{ text: `🌐 ${tr(sender).change}`, id: `${prefix}yt lang` }])
            );
        }

        if (first === 'audio' || first === 'mp3') {
            return handleAudioDownload(conn, from, mek, args.slice(1), prefix, m);
        }

        if (first === 'info') {
            return handleInfo(conn, from, mek, args.slice(1), prefix, m);
        }

        if (first === 'thumb' || first === 'thumbnail') {
            return handleThumb(conn, from, mek, args.slice(1), prefix, m);
        }

        if (first === 'tags' || first === 'tag') {
            return handleTags(conn, from, mek, args.slice(1), prefix, m);
        }

        if (first === 'desc' || first === 'description') {
            return handleDesc(conn, from, mek, args.slice(1), prefix, m);
        }

        if (isYoutubeUrl(args[0])) {
            return handleVideoDownload(conn, from, mek, args, prefix, m);
        }

        return replyText(conn, from, mek, tr(sender).invalid);
    } catch (e) {
        console.error('[yt] Error:', e);
        reply(`❌ ${bold('Error')}: ${e.message || 'Please try again later.'}`);
    }
});
