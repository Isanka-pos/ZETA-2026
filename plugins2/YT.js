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

// ─── Download config ─────────────────────────────────────────────────────────
const MP4_API_BASE = 'https://api.chamindu.site/api/v1/youtube/mp4';
const MP4_API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const QUALITIES = ['360p', '720p', '1080p'];
const DEFAULT_QUALITY = '1080p';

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

// ─── Helper: build buttons ───────────────────────────────────────────────────
function buildButtons(items) {
    return items.map(it => ({
        buttonId: it.id,
        buttonText: { displayText: it.text },
        type: 1
    }));
}

// ─── Helper: send content with buttons (fallback to plain text) ──────────────
async function sendWithButtons(conn, from, mek, content, buttons) {
    if (buttons && buttons.length) {
        content.footer = FOOTER;
        content.buttons = buttons;
        if (content.image) content.headerType = 4;
        else if (content.video) content.headerType = 4;
        else content.headerType = 1;

        try {
            return await conn.sendMessage(from, content, { quoted: mek });
        } catch (e) {
            console.log('[yt] button send failed, falling back =>', e.message);
        }
    }
    // fallback: strip buttons/header
    delete content.buttons;
    delete content.footer;
    delete content.headerType;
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

// ─── Download handler (original logic + quality buttons) ─────────────────────
async function handleDownload(conn, from, mek, args, prefix) {
    const videoUrl = args[0];
    const quality = QUALITIES.includes((args[1] || '').toLowerCase())
        ? args[1].toLowerCase()
        : DEFAULT_QUALITY;
    const alreadyTried = (args[2] || '').split(',').map(s => s.trim()).filter(Boolean);

    const statusMsg = await conn.sendMessage(from, { text: `🔎 ${bold('Fetching')} (${quality})... 🎬` }, { quoted: mek });
    const editStatus = (text) => conn.sendMessage(from, { text, edit: statusMsg.key });

    let apiData = null;
    let apiDebug = null;
    try {
        const res = await axios.get(MP4_API_BASE, {
            params: { url: videoUrl, quality, api_key: MP4_API_KEY },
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
        return editStatus(`❌ ${bold('Download failed')}\n\n_debug: ${apiDebug}_`);
    }

    if (apiData?.status !== true || apiData?.data?.status !== true) {
        return editStatus(`❌ ${bold('API returned a failure status')}\n\n_debug: ${apiDebug}_`);
    }

    const result = apiData.data;
    const downloadUrl = result.download_url || result.direct_url;
    const title = result.title || 'YouTube Video';
    const deliveredQuality = result.quality || quality;

    if (!downloadUrl) {
        return editStatus(`❌ ${bold('No download link in response')}\n\n_debug: ${apiDebug}_`);
    }

    await editStatus(`📥 ${bold('Downloading')}... 🎬`);

    const videoRes = await axios.get(downloadUrl, {
        responseType: 'arraybuffer',
        timeout: 180000,
        maxContentLength: Infinity,
        maxBodyLength: Infinity
    });
    const videoBuffer = Buffer.from(videoRes.data);

    if (!videoBuffer || videoBuffer.length < 1000) {
        return editStatus(`❌ ${bold('Downloaded file is empty or too small')}`);
    }

    const caption =
        `🎬 ${bold('Now Downloaded')} 🎬\n\n` +
        `🎶 ${bold('Title')}   : ${title}\n` +
        `📶 ${bold('Quality')} : ${deliveredQuality}\n\n` +
        `🔗 ${videoUrl}`;

    const triedSoFar = [...new Set([...alreadyTried, deliveredQuality])];
    const remainingQualities = QUALITIES.filter(q => !triedSoFar.includes(q));

    // Quality buttons + related navigation
    const buttons = remainingQualities.map(q => ({
        buttonId: `${prefix}yt ${videoUrl} ${q} ${triedSoFar.join(',')}`,
        buttonText: { displayText: `📶 ${q}` },
        type: 1
    }));
    // add info/thumbnail navigation
    buttons.push(
        { buttonId: `${prefix}yt info ${videoUrl}`, buttonText: { displayText: '📦 Info' }, type: 1 },
        { buttonId: `${prefix}yt thumbnail ${videoUrl}`, buttonText: { displayText: '🖼️ Thumbnail' }, type: 1 }
    );

    const videoContent = {
        video: videoBuffer,
        mimetype: 'video/mp4',
        caption
    };
    if (buttons.length) {
        videoContent.footer = FOOTER;
        videoContent.buttons = buttons;
        videoContent.headerType = 4;
    }

    try {
        await conn.sendMessage(from, videoContent, { quoted: mek });
    } catch (sendErr) {
        console.log('[yt] video+buttons send failed, falling back =>', sendErr.message);
        await conn.sendMessage(from, { video: videoBuffer, mimetype: 'video/mp4', caption }, { quoted: mek });
    }

    await editStatus(`✅ ${bold('Sent')}!`);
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
    desc: 'YouTube Toolkit — download, thumbnails, metadata, channel info, generators & more',
    category: 'download',
    react: '🎬',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, prefix }) => {
    try {
        if (!args || args.length === 0) {
            return replyText(conn, from, mek, helpText(prefix));
        }

        const first = args[0].toLowerCase();

        if (first === 'help' || first === 'menu') {
            return replyText(conn, from, mek, helpText(prefix));
        }

        if (SUBCOMMANDS[first]) {
            const handler = SUBCOMMANDS[first];
            const subArgs = args.slice(1);
            return handler(conn, from, mek, subArgs, prefix);
        }

        if (isYoutubeUrl(args[0])) {
            return handleDownload(conn, from, mek, args, prefix);
        }

        return replyText(conn, from, mek,
            `❌ ${bold('Unknown command')}\n\n` +
            `Send ${prefix}yt help to see all available commands.`
        );

    } catch (e) {
        console.error('[yt] Error:', e);
        reply(`❌ ${bold('Error')}: ${e.message || 'Please try again later.'}`);
    }
});
