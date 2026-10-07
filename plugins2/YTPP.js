// plugins2/YTPP.js
// YouTube Channel Profile — API: supunofc.site (/api/other/yt-channel-profile/dl)
//
// Usage:
//   .ytpp https://www.youtube.com/@darkshadow_zap
//   .ytpp @darkshadow_zap
//   .ytpp darkshadow_zap banner      -> banner ekath ekka yawanawa (API eken denawa nam)
//   .ytpp @channel debug             -> API eken ena raw response eka pennanawa

const { cmd } = require('../command');
const axios = require('axios');

let config = {};
try { config = require('../config'); } catch (e) {}

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://supunofc.site/api/other/yt-channel-profile/dl';
const API_KEY =
    process.env.YTPP_API_KEY ||
    config.YTPP_API_KEY ||
    'supun-9ecbf7stws7v39309xb6sgfc';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
const API_TIMEOUT = 45000;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const CACHE_MAX = 40;
const CACHE_TTL_MS = 10 * 60 * 1000;
const USER_COOLDOWN_MS = 4000;

const LINE = '━━━━━━━━━━━━━━━';
const FOOT = '\n\n⚡ ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴢᴇᴛᴀ-ᴍᴅ';

// ============================================
// ===== UTILITIES =====
// ============================================
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const cache = new Map();      // channelUrl -> { at, data }
const inflight = new Map();   // channelUrl -> Promise
const lastUse = new Map();    // sender -> ts

function cacheGet(key) {
    const e = cache.get(key);
    if (!e) return null;
    if (Date.now() - e.at > CACHE_TTL_MS) { cache.delete(key); return null; }
    return e.data;
}
function cacheSet(key, data) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, { at: Date.now(), data });
}

function isPng(b)  { return Buffer.isBuffer(b) && b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47; }
function isJpeg(b) { return Buffer.isBuffer(b) && b.length > 3 && b[0] === 0xff && b[1] === 0xd8; }
function isWebp(b) { return Buffer.isBuffer(b) && b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'; }
function isGif(b)  { return Buffer.isBuffer(b) && b.length > 4 && b.toString('ascii', 0, 3) === 'GIF'; }
function isImage(b) { return isPng(b) || isJpeg(b) || isWebp(b) || isGif(b); }

function mimeOf(b) {
    if (isPng(b)) return 'image/png';
    if (isWebp(b)) return 'image/webp';
    if (isGif(b)) return 'image/gif';
    return 'image/jpeg';
}

// ============================================
// ===== CHANNEL INPUT NORMALIZER =====
// ============================================
// Accepts: full URL, @handle, handle, UCxxxxxxxx channel id
function normalizeChannel(input) {
    let s = String(input || '').trim();
    if (!s) return null;

    // WhatsApp copy/paste walin enna puluwan wrapper characters
    s = s.replace(/^[<"'`]+|[>"'`]+$/g, '');

    if (/^https?:\/\//i.test(s)) {
        let u;
        try { u = new URL(s); } catch (e) { return null; }
        const host = u.hostname.replace(/^(www\.|m\.)/i, '').toLowerCase();
        if (host !== 'youtube.com' && host !== 'youtu.be') return null;
        if (host === 'youtu.be') return null; // video short link, channel nemei
        const p = u.pathname.replace(/\/+$/, '');
        const seg = p.split('/').filter(Boolean);
        if (!seg.length) return null;

        if (seg[0].startsWith('@')) return `https://www.youtube.com/${seg[0]}`;
        if (['channel', 'c', 'user'].includes(seg[0]) && seg[1]) return `https://www.youtube.com/${seg[0]}/${seg[1]}`;
        return null;
    }

    if (/^UC[\w-]{20,}$/.test(s)) return `https://www.youtube.com/channel/${s}`;

    const handle = s.replace(/^@/, '');
    if (/^[\w.\-·]{3,40}$/.test(handle)) return `https://www.youtube.com/@${handle}`;
    return null;
}

// ============================================
// ===== RESPONSE PARSING (format unknown -> generic) =====
// ============================================
function isHttpUrl(v) { return typeof v === 'string' && /^https?:\/\/\S+$/i.test(v); }
function isDataImage(v) { return typeof v === 'string' && /^data:image\/[a-z+.-]+;base64,/i.test(v); }

// Object eka deep walk karala (key, value) pairs collect karanawa
function walk(obj, out = [], depth = 0) {
    if (depth > 6 || obj == null) return out;
    if (Array.isArray(obj)) {
        obj.slice(0, 30).forEach(v => walk(v, out, depth + 1));
        return out;
    }
    if (typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj)) {
            out.push([k, v]);
            if (v && typeof v === 'object') walk(v, out, depth + 1);
        }
    }
    return out;
}

function pickField(pairs, names) {
    for (const n of names) {
        const hit = pairs.find(([k, v]) => k.toLowerCase() === n && v != null && typeof v !== 'object' && String(v).trim() !== '');
        if (hit) return String(hit[1]).trim();
    }
    return '';
}

// Image candidates, priority order ekata
function collectImages(pairs, keyPriority) {
    const found = [];
    for (const name of keyPriority) {
        for (const [k, v] of pairs) {
            if (k.toLowerCase() !== name) continue;
            if (isHttpUrl(v) || isDataImage(v)) found.push(v);
            else if (v && typeof v === 'object' && !Array.isArray(v)) {
                // { url: "...", width: .. } wage nested
                for (const [k2, v2] of Object.entries(v)) {
                    if (k2.toLowerCase() === 'url' && (isHttpUrl(v2) || isDataImage(v2))) found.push(v2);
                }
            } else if (Array.isArray(v)) {
                // thumbnails: [{url,width,height}] — loku ekak (last) gannawa
                const urls = v.map(x => (typeof x === 'string' ? x : x && x.url)).filter(u => isHttpUrl(u) || isDataImage(u));
                if (urls.length) found.push(urls[urls.length - 1]);
            }
        }
    }
    return [...new Set(found)];
}

const PROFILE_KEYS = ['ultrahd', 'ultra_hd', 'highres', 'high_res', 'hd', 'avatar', 'avatarurl', 'avatar_url', 'profile', 'profilepic', 'profile_pic', 'profileimage', 'profile_image',
    'profilepicture', 'profile_picture', 'pfp', 'picture', 'pic', 'thumbnail', 'thumbnails', 'thumb', 'image', 'img', 'icon', 'logo', 'photo', 'url', 'download', 'link'];
const BANNER_KEYS = ['banner', 'bannerurl', 'banner_url', 'cover', 'coverimage', 'cover_image', 'header', 'headerimage'];

// ggpht / googleusercontent avatar walata size param (=s88-c-k...) -> =s800 (HD)
function hdVariant(u) {
    if (!isHttpUrl(u)) return null;
    if (!/(ggpht|googleusercontent)\.com/i.test(u)) return null;
    const m = u.match(/=s(\d+)[^/?#]*$/i);
    if (!m || Number(m[1]) >= 800) return null;
    return u.replace(/=s\d+[^/?#]*$/i, '=s800');
}

async function downloadOne(src) {
    if (isDataImage(src)) {
        const buf = Buffer.from(src.replace(/^data:image\/[a-z+.-]+;base64,/i, ''), 'base64');
        return isImage(buf) ? buf : null;
    }
    try {
        const res = await axios.get(src, {
            headers: { 'User-Agent': UA, 'Accept': 'image/*,*/*', 'Referer': 'https://www.youtube.com/' },
            responseType: 'arraybuffer',
            timeout: 30000,
            maxContentLength: MAX_IMAGE_BYTES,
            maxRedirects: 5,
            validateStatus: () => true
        });
        const buf = Buffer.from(res.data);
        if (res.status === 200 && isImage(buf)) return buf;
        console.log(`⚠️ YTPP image candidate rejected: ${src.slice(0, 120)} (HTTP ${res.status}, ${res.headers['content-type'] || 'no ctype'}, ${buf.length}b)`);
        return null;
    } catch (e) {
        console.log(`⚠️ YTPP image candidate error: ${src.slice(0, 120)} (${e.message})`);
        return null;
    }
}

async function downloadImage(src) {
    const hd = hdVariant(src);
    if (hd) {
        const b = await downloadOne(hd);
        if (b) return b;
    }
    return downloadOne(src);
}

async function firstWorkingImage(candidates) {
    for (const c of candidates) {
        const buf = await downloadImage(c);
        if (buf) return buf;
    }
    return null;
}

// ============================================
// ===== API =====
// ============================================
async function requestProfile(channelUrl) {
    const url = `${API_BASE}?url=${encodeURIComponent(channelUrl)}&apikey=${API_KEY}`;

    let lastErr;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const res = await axios.get(url, {
                headers: { 'User-Agent': UA, 'Accept': 'application/json,image/*' },
                responseType: 'arraybuffer',
                timeout: API_TIMEOUT,
                maxContentLength: MAX_IMAGE_BYTES,
                validateStatus: () => true
            });

            if ([502, 503, 504, 429].includes(res.status) && attempt < 2) {
                await sleep(2500);
                continue;
            }
            if (res.status === 401 || res.status === 403) throw new Error('API key invalid / blocked');

            const buf = Buffer.from(res.data);

            // API eken kelinma image ekak awoth
            if (res.status === 200 && isImage(buf)) {
                return { direct: buf, info: {}, profileCandidates: [], bannerCandidates: [], raw: { note: 'binary image response', bytes: buf.length } };
            }

            let json = null;
            try { json = JSON.parse(buf.toString('utf8')); } catch (e) {}

            if (!json || typeof json !== 'object') {
                throw new Error(`API invalid response (HTTP ${res.status})`);
            }

            if (json.success === false || json.status === false || (res.status >= 400)) {
                const msg = json.message || json.error || json.msg || `HTTP ${res.status}`;
                const err = new Error(String(msg));
                err.notFound = true;
                throw err;
            }

            const root = json.result != null ? json.result : (json.data != null ? json.data : json);
            const pairs = walk(root);

            const bannerCandidates = collectImages(pairs, BANNER_KEYS);
            const priorityProfile = collectImages(pairs, PROFILE_KEYS);

            // Key nama ganan nogalapuna URL walata fallback: response eke thiyena anith http URL / data-image okkoma
            const anyUrls = [];
            for (const [, v] of pairs) {
                if (typeof v !== 'string') continue;
                if (!(isHttpUrl(v) || isDataImage(v))) continue;
                if (v === channelUrl || /^https?:\/\/(www\.|m\.)?youtube\.com\/(@|channel|c|user)/i.test(v)) continue;
                if (bannerCandidates.includes(v) || priorityProfile.includes(v)) continue;
                anyUrls.push(v);
            }
            const imgLike = (u) => /(ggpht|googleusercontent|ytimg|yt3)\.|\.(jpe?g|png|webp|gif)(\?|$)|^data:image/i.test(u);
            const profileCandidates = [...new Set([...priorityProfile, ...anyUrls.filter(imgLike), ...anyUrls.filter(u => !imgLike(u))])];

            const info = {
                title: pickField(pairs, ['title', 'name', 'channelname', 'channel_name', 'channeltitle']),
                handle: pickField(pairs, ['handle', 'username', 'customurl', 'custom_url', 'vanity']),
                id: pickField(pairs, ['channelid', 'channel_id', 'id']),
                subs: pickField(pairs, ['subscribers', 'subscribercount', 'subscriber_count', 'subs', 'subscribers_text']),
                videos: pickField(pairs, ['videos', 'videocount', 'video_count']),
                views: pickField(pairs, ['views', 'viewcount', 'view_count']),
                joined: pickField(pairs, ['joined', 'joineddate', 'joined_date', 'created', 'createdat', 'publishedat']),
                country: pickField(pairs, ['country', 'location']),
                about: pickField(pairs, ['description', 'about', 'bio'])
            };

            if (!profileCandidates.length && !Object.values(info).some(Boolean)) {
                console.log('⚠️ YTPP unknown response:', JSON.stringify(json).slice(0, 400));
                throw new Error('API returned no profile data');
            }

            return { direct: null, info, profileCandidates, bannerCandidates, raw: json };

        } catch (e) {
            lastErr = e;
            if (e.notFound) throw e;
            if (attempt < 2) await sleep(2000);
        }
    }
    throw lastErr;
}

async function getProfile(channelUrl) {
    const hit = cacheGet(channelUrl);
    if (hit) return hit;

    let p = inflight.get(channelUrl);
    if (!p) {
        p = (async () => {
            const r = await requestProfile(channelUrl);
            const image = r.direct || await firstWorkingImage(r.profileCandidates);
            const banner = r.direct ? null : await firstWorkingImage(r.bannerCandidates.filter(u => !r.profileCandidates.slice(0, 1).includes(u)));
            if (!image) {
                console.log('⚠️ YTPP no profile image. candidates:', JSON.stringify(r.profileCandidates).slice(0, 300),
                    '| raw:', JSON.stringify(r.raw).slice(0, 500));
            }
            if (!image && !Object.values(r.info).some(Boolean)) {
                throw new Error('Could not get profile image from API');
            }
            return { image, banner, info: r.info };
        })();
        inflight.set(channelUrl, p);
        p.then(() => inflight.delete(channelUrl), () => inflight.delete(channelUrl));
    }
    const data = await p;
    cacheSet(channelUrl, data);
    return data;
}

// ============================================
// ===== CAPTION =====
// ============================================
function fmtNum(v) {
    const s = String(v || '').trim();
    if (/^\d{4,}$/.test(s)) return Number(s).toLocaleString('en-US');
    return s;
}

function buildCaption(info, channelUrl) {
    const rows = [];
    if (info.title)   rows.push(`📛 *ɴᴀᴍᴇ:* ${info.title}`);
    if (info.handle)  rows.push(`🔖 *ʜᴀɴᴅʟᴇ:* ${info.handle}`);
    if (info.subs)    rows.push(`👥 *ꜱᴜʙꜱ:* ${fmtNum(info.subs)}`);
    if (info.videos)  rows.push(`🎬 *ᴠɪᴅᴇᴏꜱ:* ${fmtNum(info.videos)}`);
    if (info.views)   rows.push(`👁️ *ᴠɪᴇᴡꜱ:* ${fmtNum(info.views)}`);
    if (info.joined)  rows.push(`📅 *ᴊᴏɪɴᴇᴅ:* ${info.joined}`);
    if (info.country) rows.push(`🌍 *ᴄᴏᴜɴᴛʀʏ:* ${info.country}`);
    if (info.about) {
        const a = info.about.replace(/\s+/g, ' ').trim();
        rows.push(`\n📝 ${a.length > 300 ? a.slice(0, 297) + '...' : a}`);
    }
    rows.push(`\n🔗 ${channelUrl}`);

    return `📺 *ʏᴏᴜᴛᴜʙᴇ ᴄʜᴀɴɴᴇʟ ᴘʀᴏꜰɪʟᴇ*\n${LINE}\n\n${rows.join('\n')}${FOOT}`;
}

// ============================================
// ===== COMMAND: .ytpp =====
// ============================================
cmd({
    pattern: 'ytpp',
    desc: 'Get YouTube channel profile picture & info',
    category: 'tools',
    react: '📺',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    try {
        const prefix = config.PREFIX || '.';
        const raw = Array.isArray(args) ? args : [];

        const wantBanner = raw.some(a => /^banner$/i.test(a));
        const wantDebug = raw.some(a => /^debug$/i.test(a));
        let input = raw.filter(a => !/^(banner|debug)$/i.test(a)).join(' ').trim();

        // reply karapu message eke link ekath use karanna puluwan
        if (!input && m && m.quoted) {
            const q = m.quoted;
            const qt = typeof q.msg === 'string' ? q.msg : (q.msg && (q.msg.text || q.msg.caption || q.msg.conversation)) || q.text || '';
            const found = String(qt).match(/https?:\/\/(?:www\.|m\.)?youtube\.com\/[^\s]+/i);
            if (found) input = found[0];
            else {
                const h = String(qt).match(/@[\w.\-]{3,40}/);
                if (h) input = h[0];
            }
        }

        if (!input) {
            return reply(
                `📺 *ʏᴛ ᴘʀᴏꜰɪʟᴇ*\n${LINE}\n\n` +
                `*ᴜꜱᴀɢᴇ:*\n` +
                `${prefix}ytpp https://www.youtube.com/@channel\n` +
                `${prefix}ytpp @channel\n` +
                `${prefix}ytpp @channel banner\n\n` +
                `_Channel link ekak ho @handle ekak denna._` +
                FOOT
            );
        }

        const channelUrl = normalizeChannel(input);
        if (!channelUrl) {
            return reply(
                `❌ *ɪɴᴠᴀʟɪᴅ ᴄʜᴀɴɴᴇʟ*\n${LINE}\n\n` +
                `_YouTube channel link ekak ho @handle ekak denna._\n` +
                `*ᴇxᴀᴍᴘʟᴇ:* ${prefix}ytpp @darkshadow_zap` +
                FOOT
            );
        }

        // spam guard
        const who = sender || (m && m.sender) || from;
        const now = Date.now();
        if (now - (lastUse.get(who) || 0) < USER_COOLDOWN_MS) {
            return reply(`⏳ *ᴘʟᴇᴀꜱᴇ ᴡᴀɪᴛ ᴀ ꜱᴇᴄᴏɴᴅ*${FOOT}`);
        }
        lastUse.set(who, now);
        if (lastUse.size > 500) lastUse.delete(lastUse.keys().next().value);

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } }).catch(() => {});

        try {
            // debug mode: API eken ena raw response eka chat ekata yawanawa (format eka balanna)
            if (wantDebug) {
                const r = await requestProfile(channelUrl);
                const txt = JSON.stringify(r.raw, null, 1).replace(API_KEY, '***');
                await conn.sendMessage(from, { react: { text: '🛠️', key: mek.key } }).catch(() => {});
                return reply(
                    `🛠️ *ʀᴀᴡ ᴀᴘɪ ʀᴇꜱᴘᴏɴꜱᴇ*\n${LINE}\n\n` +
                    '```' + txt.slice(0, 1800) + (txt.length > 1800 ? '\n...(truncated)' : '') + '```\n\n' +
                    `*ᴄᴀɴᴅɪᴅᴀᴛᴇꜱ:* ${r.profileCandidates.length}` + FOOT
                );
            }

            const data = await getProfile(channelUrl);
            let caption = buildCaption(data.info, channelUrl);
            if (!data.image) caption = caption.replace(FOOT, `\n\n⚠️ _Profile image eka download karaganna ba. \`${prefix}ytpp ${input} debug\` danna._${FOOT}`);

            if (data.image) {
                await conn.sendMessage(from, { image: data.image, caption, mimetype: mimeOf(data.image) }, { quoted: mek });
            } else {
                // image nathnam info text witharak
                await conn.sendMessage(from, { text: caption }, { quoted: mek });
            }

            if (wantBanner) {
                if (data.banner) {
                    await conn.sendMessage(from, {
                        image: data.banner,
                        caption: `🖼️ *ʙᴀɴɴᴇʀ*${FOOT}`,
                        mimetype: mimeOf(data.banner)
                    }, { quoted: mek });
                } else {
                    await reply(`ℹ️ *ʙᴀɴɴᴇʀ ɴᴏᴛ ᴀᴠᴀɪʟᴀʙʟᴇ*\n_Me channel ekata banner ekak API eken awe nae._${FOOT}`);
                }
            }

            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

        } catch (error) {
            console.error('❌ YTPP ERROR:', error.message);
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});

            if (error.notFound) {
                return reply(
                    `❌ *ᴄʜᴀɴɴᴇʟ ɴᴏᴛ ꜰᴏᴜɴᴅ*\n${LINE}\n\n` +
                    `\`${error.message}\`\n\n` +
                    `_Link / handle eka hariyata check karala aye try karanna._` +
                    FOOT
                );
            }

            return reply(
                `❌ *ʏᴛ ᴘʀᴏꜰɪʟᴇ ꜰᴀɪʟᴇᴅ*\n${LINE}\n\n` +
                `\`${error.message}\`\n\n` +
                `*ᴛɪᴘꜱ:*\n` +
                `• Poddak inna aye try karanna\n` +
                `• Channel link eka hariyata denna` +
                FOOT
            );
        }

    } catch (error) {
        console.error('❌ YTPP ERROR:', error);
        return reply(`❌ *ᴇʀʀᴏʀ*\n${LINE}\n\n\`${error.message}\`` + FOOT);
    }
});
