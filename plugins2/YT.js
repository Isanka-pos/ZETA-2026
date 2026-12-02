// plugins2/YT.js
// .yt — All-in-one YouTube Toolkit (with button navigation)
// Usage:
//   .yt <youtube_url> [quality]          → download video (360p/720p/1080p)
//   .yt thumbnail <url>                   → all thumbnail sizes + links
//   .yt title <url>                       → video title
//   .yt description <url>                 → full description
//   .yt tags <url>                        → SEO tags
//   .yt stats <url>                       → video statistics
//   .yt info <url>                        → full info pack
//   .yt channel-id <url>                  → resolve channel ID
//   .yt channel <url>                     → channel stats + logo + banner
//   .yt logo <url>                        → channel logo links
//   .yt banner <url>                      → channel banner links
//   .yt embed <url> [w] [h]               → embed HTML code
//   .yt money <views> [cpm] [eng]         → earnings estimator
//   .yt region <url>                      → region restrictions
//   .yt id <url>                          → extract video/channel IDs
//   .yt title-gen <topic> [style]         → generate titles (catchy|seo|emotional)
//   .yt tag-gen <topic>                   → generate SEO tags
//   .yt desc-gen <topic> [channel]        → generate description template
//   .yt help                              → show menu

const { cmd } = require('../command');
const axios = require('axios');

// ─── API Config ──────────────────────────────────────────────────────────────
const API_BASE = 'https://api.kcey.online/api/yttools';
const API_KEY = 'kcey_b1996245b13ef54fd0dc172be6b2177d1ab3';

// ─── Download config (sasa-dev-api.xyz  /api/yt/mp4-dl) ─────────────────────
const MP4_API_BASE = 'https://sasa-dev-api.xyz/api/yt/mp4-dl';
const MP4_API_KEY = process.env.SASA_API_KEY || 'Sasa_Dev_Api_db4dcfd0ece8446e18dc7f88257cd45e45c26e21';
const QUALITIES = ['360p', '720p', '1080p'];
const DEFAULT_QUALITY = '720p';
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // bigger than this → sent as a document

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
    return text.toString().split('').map(ch => map[ch] || ch).join('');
};

// ─── Helper: YouTube URL check ───────────────────────────────────────────────
function isYoutubeUrl(str) {
    return /^https?:\/\/(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com)\//i.test(str);
}

// ─── Helper: generic API caller ──────────────────────────────────────────────
async function callApi(endpoint, params = {}) {
    const url = `${API_BASE}/${endpoint}`;
    const query = { ...params, key: API_KEY };
    const { data } = await axios.get(url, { params: query, timeout: 30000 });
    return data;
}

// ─── Languages (Sinhala / English / Tamil) ───────────────────────────────────
const LANGS = { si: 'සිංහල', en: 'English', ta: 'தமிழ்' };
const userLang = new Map(); // sender -> 'si' | 'en' | 'ta'   (resets when the bot restarts)

const T = {
    si: {
        pick: '🌐 *භාෂාව තෝරන්න*\n\nඔබට අවශ්‍ය භාෂාව පහළින් තෝරන්න 👇',
        langSet: (l) => `✅ භාෂාව *${l}* ලෙස සකස් කළා.`,
        fetching: (q) => `🔎 වීඩියෝ එක සොයමින්... (${q}) 🎬`,
        downloading: '📥 බාගත කරමින්... 🎬',
        sending: '📤 යවමින්...',
        sent: '✅ සාර්ථකව යැව්වා!',
        failed: '❌ බාගත කිරීම අසාර්ථකයි',
        noLink: '❌ API එකෙන් download link එකක් ලැබුණේ නැහැ',
        tooSmall: '❌ බාගත කළ ෆයිල් එක හිස් හෝ ඉතා කුඩායි',
        title: 'මාතෘකාව', quality: 'ගුණාත්මකභාවය', size: 'ප්‍රමාණය',
        done: 'බාගත කළා', other: 'වෙනත් ගුණාත්මකභාවයක්', info: 'විස්තර', thumb: 'Thumbnail', change: 'භාෂාව',
        usage: (p) => `📥 *භාවිතය*\n\n${p}yt <youtube_url> [360p|720p|1080p]\n${p}yt lang  → භාෂාව වෙනස් කරන්න\n${p}yt help  → සියලු විධාන`,
        invalid: '❌ වලංගු YouTube link එකක් දෙන්න'
    },
    en: {
        pick: '🌐 *Choose your language*\n\nSelect a language below 👇',
        langSet: (l) => `✅ Language set to *${l}*.`,
        fetching: (q) => `🔎 Fetching video... (${q}) 🎬`,
        downloading: '📥 Downloading... 🎬',
        sending: '📤 Sending...',
        sent: '✅ Sent successfully!',
        failed: '❌ Download failed',
        noLink: '❌ No download link in the API response',
        tooSmall: '❌ Downloaded file is empty or too small',
        title: 'Title', quality: 'Quality', size: 'Size',
        done: 'Downloaded', other: 'Other quality', info: 'Info', thumb: 'Thumbnail', change: 'Language',
        usage: (p) => `📥 *Usage*\n\n${p}yt <youtube_url> [360p|720p|1080p]\n${p}yt lang  → change language\n${p}yt help  → all commands`,
        invalid: '❌ Please send a valid YouTube link'
    },
    ta: {
        pick: '🌐 *மொழியைத் தேர்ந்தெடுக்கவும்*\n\nகீழே உங்களுக்கு வேண்டிய மொழியைத் தேர்ந்தெடுக்கவும் 👇',
        langSet: (l) => `✅ மொழி *${l}* ஆக அமைக்கப்பட்டது.`,
        fetching: (q) => `🔎 வீடியோவைத் தேடுகிறது... (${q}) 🎬`,
        downloading: '📥 பதிவிறக்குகிறது... 🎬',
        sending: '📤 அனுப்புகிறது...',
        sent: '✅ வெற்றிகரமாக அனுப்பப்பட்டது!',
        failed: '❌ பதிவிறக்கம் தோல்வியடைந்தது',
        noLink: '❌ API பதிலில் பதிவிறக்க இணைப்பு இல்லை',
        tooSmall: '❌ பதிவிறக்கிய கோப்பு காலியாக அல்லது மிகச் சிறியதாக உள்ளது',
        title: 'தலைப்பு', quality: 'தரம்', size: 'அளவு',
        done: 'பதிவிறக்கப்பட்டது', other: 'வேறு தரம்', info: 'தகவல்', thumb: 'Thumbnail', change: 'மொழி',
        usage: (p) => `📥 *பயன்பாடு*\n\n${p}yt <youtube_url> [360p|720p|1080p]\n${p}yt lang  → மொழியை மாற்ற\n${p}yt help  → அனைத்து கட்டளைகள்`,
        invalid: '❌ சரியான YouTube இணைப்பைக் கொடுக்கவும்'
    }
};
const tr = (conn, sender) => T[userLang.get(sender)] || T.en;
const senderOf = (mek, m) => (m && m.sender) || mek?.key?.participant || mek?.key?.remoteJid || 'unknown';

// ─── Helper: build buttons ({ id, text } → quick_reply interactive buttons) ──
function buildButtons(items) {
    return items.map(it => ({
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({ display_text: it.text, id: it.id })
    }));
}

// ─── Helper: send content with buttons (fallback to plain content) ───────────
// lib/dnuzi-compat.js converts `interactiveButtons` for the installed Baileys fork.
async function sendWithButtons(conn, from, mek, content, buttons) {
    if (buttons && buttons.length) {
        try {
            return await conn.sendMessage(from, { ...content, footer: FOOTER, interactiveButtons: buttons }, { quoted: mek });
        } catch (e) {
            console.log('[yt] button send failed, falling back =>', e.message);
        }
    }
    return conn.sendMessage(from, content, { quoted: mek });
}

// ─── Helper: quick reply text ────────────────────────────────────────────────
async function replyText(conn, from, mek, text) {
    return conn.sendMessage(from, { text }, { quoted: mek });
}

// ─── Navigation button builders (per-feature) ────────────────────────────────
function navVideoInfo(prefix, url) {
    return buildButtons([
        { text: '🖼️ Thumbnails', id: `${prefix}yt thumbnail ${url}` },
        { text: '📊 Stats', id: `${prefix}yt stats ${url}` },
        { text: '🏷️ Tags', id: `${prefix}yt tags ${url}` },
        { text: '📝 Title', id: `${prefix}yt title ${url}` },
        { text: '📄 Description', id: `${prefix}yt description ${url}` },
        { text: '📺 Channel', id: `${prefix}yt channel ${url}` },
    ]);
}

function navChannelInfo(prefix, url) {
    return buildButtons([
        { text: '🖼️ Logo', id: `${prefix}yt logo ${url}` },
        { text: '🎨 Banner', id: `${prefix}yt banner ${url}` },
        { text: '🆔 Channel ID', id: `${prefix}yt channel-id ${url}` },
        { text: '📦 Channel Info', id: `${prefix}yt channel ${url}` },
    ]);
}

function navStatsInfo(prefix, url) {
    return buildButtons([
        { text: '📦 Full Info', id: `${prefix}yt info ${url}` },
        { text: '🖼️ Thumbnails', id: `${prefix}yt thumbnail ${url}` },
        { text: '🏷️ Tags', id: `${prefix}yt tags ${url}` },
        { text: '📺 Channel', id: `${prefix}yt channel ${url}` },
    ]);
}

// ─── Subcommand Handlers ─────────────────────────────────────────────────────

async function handleThumbnail(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt thumbnail <youtube_url>`);
    }
    const data = await callApi('thumbnail', { url });
    const thumbs = data.thumbnails || data.data?.thumbnails || data.data || {};

    const lines = Object.entries(thumbs)
        .filter(([k, v]) => v && typeof v === 'string' && /^https?:\/\//.test(v))
        .map(([k, v]) => `• ${bold(k)}: ${v}`)
        .join('\n');

    // Try sending the highest-quality thumbnail as an image with nav buttons
    const best =
        thumbs.maxres || thumbs.maxresdefault ||
        thumbs.standard || thumbs.high || thumbs.medium || thumbs.default || null;

    const caption = `🖼️ ${bold('Thumbnails')}\n\n${lines || 'No thumbnails found.'}`;

    if (best) {
        return sendWithButtons(
            conn, from, mek,
            { image: { url: best }, caption },
            navVideoInfo(prefix, url)
        );
    }
    return sendWithButtons(conn, from, mek, { text: caption }, navVideoInfo(prefix, url));
}

async function handleTitle(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt title <youtube_url>`);
    }
    const data = await callApi('title', { url });
    const title = data.title || data.data?.title || JSON.stringify(data);
    await sendWithButtons(
        conn, from, mek,
        { text: `📝 ${bold('Title')}\n\n${title}` },
        navVideoInfo(prefix, url)
    );
}

async function handleDescription(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt description <youtube_url>`);
    }
    const data = await callApi('description', { url });
    const desc = data.description || data.data?.description || JSON.stringify(data);
    await sendWithButtons(
        conn, from, mek,
        { text: `📄 ${bold('Description')}\n\n${desc}` },
        navVideoInfo(prefix, url)
    );
}

async function handleTags(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt tags <youtube_url>`);
    }
    const data = await callApi('tags', { url });
    const tags = data.tags || data.data?.tags || [];
    const tagList = Array.isArray(tags) ? tags.join(', ') : JSON.stringify(tags);
    await sendWithButtons(
        conn, from, mek,
        { text: `🏷️ ${bold('Tags')}\n\n${tagList || 'No tags found.'}` },
        navVideoInfo(prefix, url)
    );
}

async function handleStats(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt stats <youtube_url>`);
    }
    const data = await callApi('stats', { url });
    const stats = data.stats || data.data || data;
    const lines = Object.entries(stats)
        .map(([k, v]) => `• ${bold(k)}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
        .join('\n');
    await sendWithButtons(
        conn, from, mek,
        { text: `📊 ${bold('Video Stats')}\n\n${lines}` },
        navStatsInfo(prefix, url)
    );
}

async function handleInfo(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt info <youtube_url>`);
    }
    const data = await callApi('info', { url });
    const info = data.info || data.data || data;
    const lines = Object.entries(info)
        .map(([k, v]) => `• ${bold(k)}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
        .join('\n');
    await sendWithButtons(
        conn, from, mek,
        { text: `📦 ${bold('Full Info')}\n\n${lines}` },
        navVideoInfo(prefix, url)
    );
}

async function handleChannelId(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt channel-id <youtube_url>`);
    }
    const data = await callApi('channel-id', { url });
    const id = data.channelId || data.id || data.data?.channelId || JSON.stringify(data);
    await sendWithButtons(
        conn, from, mek,
        { text: `🆔 ${bold('Channel ID')}\n\n${id}` },
        navChannelInfo(prefix, url)
    );
}

async function handleChannel(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt channel <youtube_url>`);
    }
    const data = await callApi('channel', { url });
    const ch = data.channel || data.data || data;
    const lines = Object.entries(ch)
        .map(([k, v]) => `• ${bold(k)}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
        .join('\n');
    await sendWithButtons(
        conn, from, mek,
        { text: `📺 ${bold('Channel Info')}\n\n${lines}` },
        navChannelInfo(prefix, url)
    );
}

async function handleLogo(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt logo <youtube_url>`);
    }
    const data = await callApi('logo', { url });
    const logos = data.logos || data.data || {};
    const lines = Object.entries(logos)
        .filter(([k, v]) => v && typeof v === 'string')
        .map(([k, v]) => `• ${bold(k)}: ${v}`)
        .join('\n');
    const best = logos.high || logos.medium || logos.default || null;
    const caption = `🖼️ ${bold('Channel Logo')}\n\n${lines || JSON.stringify(data)}`;

    if (best) {
        return sendWithButtons(
            conn, from, mek,
            { image: { url: best }, caption },
            navChannelInfo(prefix, url)
        );
    }
    await sendWithButtons(conn, from, mek, { text: caption }, navChannelInfo(prefix, url));
}

async function handleBanner(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt banner <youtube_url>`);
    }
    const data = await callApi('banner', { url });
    const banners = data.banners || data.data || {};
    const lines = Object.entries(banners)
        .filter(([k, v]) => v && typeof v === 'string')
        .map(([k, v]) => `• ${bold(k)}: ${v}`)
        .join('\n');
    const best = banners.high || banners.medium || banners.default || banners.mobile || null;
    const caption = `🎨 ${bold('Channel Banner')}\n\n${lines || JSON.stringify(data)}`;

    if (best) {
        return sendWithButtons(
            conn, from, mek,
            { image: { url: best }, caption },
            navChannelInfo(prefix, url)
        );
    }
    await sendWithButtons(conn, from, mek, { text: caption }, navChannelInfo(prefix, url));
}

async function handleEmbed(conn, from, mek, args, prefix) {
    const url = args[0];
    const width = args[1] || '560';
    const height = args[2] || '315';
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt embed <youtube_url> [w] [h]`);
    }
    const data = await callApi('embed', { url, width, height });
    const html = data.embed || data.html || data.data?.embed || JSON.stringify(data);
    await replyText(conn, from, mek, `📋 ${bold('Embed HTML')}\n\n${html}`);
}

async function handleMoney(conn, from, mek, args, prefix) {
    const views = args[0];
    const cpm = args[1] || '2';
    const engagement = args[2] || '0.02';
    if (!views) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt money <views> [cpm] [engagement]`);
    }
    const data = await callApi('money', { views, cpm, engagement });
    const lines = Object.entries(data)
        .map(([k, v]) => `• ${bold(k)}: ${v}`)
        .join('\n');
    await replyText(conn, from, mek, `💰 ${bold('Earnings Estimator')}\n\n${lines}`);
}

async function handleRegion(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt region <youtube_url>`);
    }
    const data = await callApi('region', { url });
    const regions = data.regions || data.data?.regions || data;
    const list = Array.isArray(regions) ? regions.join(', ') : JSON.stringify(regions);
    await sendWithButtons(
        conn, from, mek,
        { text: `🌍 ${bold('Region Restrictions')}\n\n${list}` },
        navVideoInfo(prefix, url)
    );
}

async function handleId(conn, from, mek, args, prefix) {
    const url = args[0];
    if (!url || !isYoutubeUrl(url)) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt id <youtube_url>`);
    }
    const data = await callApi('id', { url });
    const lines = Object.entries(data)
        .map(([k, v]) => `• ${bold(k)}: ${v}`)
        .join('\n');
    await replyText(conn, from, mek, `🆔 ${bold('IDs')}\n\n${lines}`);
}

async function handleTitleGen(conn, from, mek, args, prefix) {
    const topic = args[0];
    const style = args[1] || 'catchy';
    if (!topic) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt title-gen <topic> [catchy|seo|emotional]`);
    }
    const data = await callApi('title-gen', { topic, style });
    const titles = data.titles || data.data?.titles || [];
    const list = Array.isArray(titles) ? titles.map((t, i) => `${i + 1}. ${t}`).join('\n') : JSON.stringify(titles);
    await replyText(conn, from, mek, `✨ ${bold('Generated Titles')} (${style})\n\n${list}`);
}

async function handleTagGen(conn, from, mek, args, prefix) {
    const topic = args[0];
    if (!topic) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt tag-gen <topic>`);
    }
    const data = await callApi('tag-gen', { topic });
    const tags = data.tags || data.data?.tags || [];
    const list = Array.isArray(tags) ? tags.join(', ') : JSON.stringify(tags);
    await replyText(conn, from, mek, `🏷️ ${bold('Generated Tags')}\n\n${list}`);
}

async function handleDescGen(conn, from, mek, args, prefix) {
    const topic = args[0];
    const channel = args[1] || '';
    if (!topic) {
        return replyText(conn, from, mek, `❌ ${bold('Usage')}: ${prefix}yt desc-gen <topic> [channel]`);
    }
    const data = await callApi('desc-gen', { topic, channel });
    const desc = data.description || data.data?.description || JSON.stringify(data);
    await replyText(conn, from, mek, `📝 ${bold('Generated Description')}\n\n${desc}`);
}

// ─── Language picker ─────────────────────────────────────────────────────────
async function sendLangPicker(conn, from, mek, prefix, url, quality) {
    const tail = url ? ` ${url}${quality ? ' ' + quality : ''}` : '';
    const buttons = buildButtons([
        { text: '🇱🇰 සිංහල', id: `${prefix}yt lang si${tail}` },
        { text: '🇬🇧 English', id: `${prefix}yt lang en${tail}` },
        { text: '🇮🇳 தமிழ்', id: `${prefix}yt lang ta${tail}` }
    ]);
    return sendWithButtons(conn, from, mek, { text: `${T.si.pick}\n\n${T.en.pick}\n\n${T.ta.pick}` }, buttons);
}

// ─── Parse the sasa-dev-api reply (JSON with a link  OR  the raw video file) ──
function pickFirst(obj, keys) {
    for (const k of keys) if (obj && typeof obj[k] === 'string' && obj[k]) return obj[k];
    return null;
}
function parseApiBody(res) {
    const ct = String(res.headers['content-type'] || '').toLowerCase();
    const buf = Buffer.from(res.data);
    if (/video|octet-stream|mp4/.test(ct) && !/json/.test(ct) && buf.length > 5000) {
        return { buffer: buf, raw: true };
    }
    let json = null;
    try { json = JSON.parse(buf.toString('utf8')); } catch (_) {}
    if (!json) return { error: `unexpected response (${ct || 'no content-type'}, ${buf.length} bytes)` };
    if (json.status === false || json.success === false || json.error) {
        return { error: json.error || json.message || JSON.stringify(json).slice(0, 300) };
    }
    const d = (json.result && typeof json.result === 'object' ? json.result : null)
        || (json.data && typeof json.data === 'object' ? json.data : null) || json;
    const link = pickFirst(d, ['download_url', 'downloadUrl', 'direct_url', 'dl_url', 'url', 'link', 'mp4', 'video'])
        || pickFirst(json, ['download_url', 'downloadUrl', 'url', 'link']);
    return {
        link,
        title: pickFirst(d, ['title', 'name']) || pickFirst(json, ['title']),
        quality: pickFirst(d, ['quality', 'resolution']),
        json
    };
}

async function callMp4Api(videoUrl, quality) {
    // some APIs want "720p", some "720" — try the given form first, then the other one
    const forms = [quality, quality.replace(/p$/i, '')];
    let lastErr = null;
    for (const q of forms) {
        try {
            const res = await axios.get(MP4_API_BASE, {
                params: { apikey: MP4_API_KEY, url: videoUrl, quality: q, raw: 1 },
                timeout: 90000,
                responseType: 'arraybuffer',
                maxContentLength: Infinity,
                maxBodyLength: Infinity,
                validateStatus: () => true,
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' }
            });
            if (res.status >= 400) {
                lastErr = `HTTP ${res.status}: ${Buffer.from(res.data).toString('utf8').slice(0, 200)}`;
                continue;
            }
            const parsed = parseApiBody(res);
            if (parsed.error) { lastErr = parsed.error; continue; }
            if (!parsed.raw && !parsed.link) { lastErr = `no link: ${JSON.stringify(parsed.json).slice(0, 300)}`; continue; }
            return parsed;
        } catch (e) {
            lastErr = e.code || e.message;
        }
    }
    return { error: lastErr || 'unknown error' };
}

// ─── Download handler ────────────────────────────────────────────────────────
async function handleDownload(conn, from, mek, args, prefix, m) {
    const sender = senderOf(mek, m);
    const videoUrl = args[0];
    const quality = QUALITIES.includes((args[1] || '').toLowerCase())
        ? args[1].toLowerCase()
        : DEFAULT_QUALITY;
    const alreadyTried = (args[2] || '').split(',').map(x => x.trim()).filter(Boolean);

    // first time → ask for the language, then continue with the same link
    if (!userLang.has(sender)) return sendLangPicker(conn, from, mek, prefix, videoUrl, quality);
    const L = tr(conn, sender);

    const statusMsg = await conn.sendMessage(from, { text: L.fetching(quality) }, { quoted: mek });
    const editStatus = (text) => conn.sendMessage(from, { text, edit: statusMsg.key });

    const api = await callMp4Api(videoUrl, quality);
    if (api.error) {
        console.log('[yt] API error:', api.error);
        return editStatus(`${L.failed}\n\n_${String(api.error).slice(0, 200)}_`);
    }

    let videoBuffer = api.buffer || null;
    const title = api.title || 'YouTube Video';
    const deliveredQuality = api.quality || quality;

    if (!videoBuffer) {
        if (!api.link) return editStatus(L.noLink);
        await editStatus(L.downloading);
        try {
            const videoRes = await axios.get(api.link, {
                responseType: 'arraybuffer',
                timeout: 180000,
                maxContentLength: Infinity,
                maxBodyLength: Infinity
            });
            videoBuffer = Buffer.from(videoRes.data);
        } catch (e) {
            return editStatus(`${L.failed}\n\n_${e.message}_`);
        }
    }

    if (!videoBuffer || videoBuffer.length < 1000) return editStatus(L.tooSmall);

    await editStatus(L.sending);

    const sizeMb = (videoBuffer.length / 1048576).toFixed(1);
    const caption =
        `🎬 ${bold(L.done)} 🎬\n\n` +
        `🎶 ${bold(L.title)}   : ${title}\n` +
        `📶 ${bold(L.quality)} : ${deliveredQuality}\n` +
        `📦 ${bold(L.size)}    : ${sizeMb} MB\n\n` +
        `🔗 ${videoUrl}`;

    const triedSoFar = [...new Set([...alreadyTried, quality, deliveredQuality])];
    const remaining = QUALITIES.filter(q => !triedSoFar.includes(q));
    const buttons = buildButtons([
        ...remaining.map(q => ({ text: `📶 ${q}`, id: `${prefix}yt ${videoUrl} ${q} ${triedSoFar.join(',')}` })),
        { text: `📦 ${L.info}`, id: `${prefix}yt info ${videoUrl}` },
        { text: `🖼️ ${L.thumb}`, id: `${prefix}yt thumbnail ${videoUrl}` },
        { text: `🌐 ${L.change}`, id: `${prefix}yt lang` }
    ]);

    const asDoc = videoBuffer.length > MAX_VIDEO_BYTES;
    const content = asDoc
        ? { document: videoBuffer, mimetype: 'video/mp4', fileName: `${title.replace(/[\\/:*?"<>|]/g, '').slice(0, 60) || 'video'}.mp4`, caption }
        : { video: videoBuffer, mimetype: 'video/mp4', caption };

    try {
        await sendWithButtons(conn, from, mek, content, buttons);
    } catch (sendErr) {
        console.log('[yt] send failed, retry plain =>', sendErr.message);
        await conn.sendMessage(from, content, { quoted: mek });
    }

    await editStatus(L.sent);
}

// ─── Subcommand Map ──────────────────────────────────────────────────────────
const SUBCOMMANDS = {
    'thumbnail': handleThumbnail,
    'title': handleTitle,
    'description': handleDescription,
    'tags': handleTags,
    'stats': handleStats,
    'info': handleInfo,
    'channel-id': handleChannelId,
    'channel': handleChannel,
    'logo': handleLogo,
    'banner': handleBanner,
    'embed': handleEmbed,
    'money': handleMoney,
    'region': handleRegion,
    'id': handleId,
    'title-gen': handleTitleGen,
    'tag-gen': handleTagGen,
    'desc-gen': handleDescGen,
};

// ─── Help text (with quick-start buttons) ────────────────────────────────────
function helpText(prefix) {
    return `🎬 ${bold('YouTube Toolkit')} 🎬\n\n` +
        `📥 ${bold('Download')}\n` +
        `• ${prefix}yt <url> [quality] — 360p/720p/1080p\n\n` +
        `🖼️ ${bold('Thumbnails & Media')}\n` +
        `• ${prefix}yt thumbnail <url>\n` +
        `• ${prefix}yt logo <url>\n` +
        `• ${prefix}yt banner <url>\n\n` +
        `📝 ${bold('Metadata')}\n` +
        `• ${prefix}yt title <url>\n` +
        `• ${prefix}yt description <url>\n` +
        `• ${prefix}yt tags <url>\n` +
        `• ${prefix}yt stats <url>\n` +
        `• ${prefix}yt info <url>\n\n` +
        `📺 ${bold('Channel')}\n` +
        `• ${prefix}yt channel <url>\n` +
        `• ${prefix}yt channel-id <url>\n\n` +
        `🔧 ${bold('Tools')}\n` +
        `• ${prefix}yt embed <url> [w] [h]\n` +
        `• ${prefix}yt money <views> [cpm] [eng]\n` +
        `• ${prefix}yt region <url>\n` +
        `• ${prefix}yt id <url>\n\n` +
        `✨ ${bold('Generators')}\n` +
        `• ${prefix}yt title-gen <topic> [style]\n` +
        `• ${prefix}yt tag-gen <topic>\n` +
        `• ${prefix}yt desc-gen <topic> [channel]\n\n` +
        `_Tap the buttons below after sending a URL — or use the download command directly._`;
}

// ─── Main Command ────────────────────────────────────────────────────────────
cmd({
    pattern: 'yt',
    desc: 'YouTube Toolkit — download (සිංහල / English / தமிழ்), thumbnails, metadata, channel info & more',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, prefix }) => {
    try {
        const sender = senderOf(mek, m);

        if (!args || args.length === 0) {
            if (!userLang.has(sender)) return sendLangPicker(conn, from, mek, prefix);
            return replyText(conn, from, mek, tr(conn, sender).usage(prefix) + '\n\n' + helpText(prefix));
        }

        const first = args[0].toLowerCase();

        // .yt lang [si|en|ta] [url] [quality]
        if (first === 'lang' || first === 'language') {
            const code = (args[1] || '').toLowerCase();
            if (!LANGS[code]) return sendLangPicker(conn, from, mek, prefix);
            userLang.set(sender, code);
            await replyText(conn, from, mek, T[code].langSet(LANGS[code]));
            if (args[2] && isYoutubeUrl(args[2])) {
                return handleDownload(conn, from, mek, args.slice(2), prefix, m);
            }
            return;
        }

        if (first === 'help' || first === 'menu') {
            return replyText(conn, from, mek, helpText(prefix));
        }

        if (SUBCOMMANDS[first]) {
            return SUBCOMMANDS[first](conn, from, mek, args.slice(1), prefix);
        }

        if (isYoutubeUrl(args[0])) {
            return handleDownload(conn, from, mek, args, prefix, m);
        }

        return replyText(conn, from, mek, userLang.has(sender) ? tr(conn, sender).invalid : T.en.invalid);

    } catch (e) {
        console.error('[yt] Error:', e);
        reply(`❌ ${bold('Error')}: ${e.message || 'Please try again later.'}`);
    }
});
