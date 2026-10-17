const { cmd } = require('../command');
const axios = require('axios');

const API_KEY = 'Sasa_Dev_Api_479c9ed9917d15f5cacdb37b6df3fb4b6f4d7b34';
const API_BASE = 'https://sasa-dev-api.xyz/api/tiktok';
const MAX_WA_BYTES = 60 * 1024 * 1024;

// 📸 TikTok photo (slideshow) posts
const PHOTO_API = 'https://supunofc.site/api/download/tt-img/dl';
const PHOTO_API_KEY = process.env.SUPUN_API_KEY || 'supun-9ecbf7stws7v39309xb6sgfc';
const MAX_PHOTOS = 20;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// ===== HELPERS =====

function isTtUrl(text) {
    return /tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com/i.test(text);
}

function extractUrl(text) {
    const m = String(text || '').match(
        /https?:\/\/(?:(?:www|vm|vt|m)\.)?tiktok\.com\/[^\s]*/i
    );
    return m ? m[0].replace(/[)\]>,.]+$/, '') : null;
}

function extractVideoId(url) {
    if (!url) return null;
    let m = String(url).match(/\/video\/(\d{10,})/);
    if (m) return m[1];
    m = String(url).match(/[?&](?:id|video_id)=(\d{10,})/i);
    if (m) return m[1];
    return null;
}

async function resolveShortUrl(url) {
    try {
        if (!/vt\.tiktok\.com|vm\.tiktok\.com|tiktok\.com\/t\//i.test(url)) return url;
        const res = await axios.get(url, {
            maxRedirects: 5,
            timeout: 15000,
            validateStatus: () => true,
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            },
        });
        const finalUrl =
            res.request?.res?.responseUrl ||
            res.request?.responseURL ||
            (res.headers && res.headers.location) ||
            url;
        return finalUrl || url;
    } catch (_) {
        return url;
    }
}

function pickBestVideo(result, wantedId) {
    const videos = result?.videos || result?.data || [];
    if (!Array.isArray(videos) || !videos.length) return null;

    if (wantedId) {
        const match = videos.find((v) => String(v.id) === String(wantedId));
        if (match) return match;
    }
    return videos[0];
}

function pickDownloadLink(video) {
    if (!video || typeof video !== 'object') return null;
    const candidates = [
        video.video,
        video.no_watermark,
        video.nwm,
        video.download,
        video.play,
        video.playAddr,
        video.wmplay,
        video.watermarked,
        video.url,
    ];
    for (const c of candidates) {
        if (typeof c === 'string' && /^https?:\/\//i.test(c)) return c;
    }
    return null;
}


// ===== PHOTO (SLIDESHOW) HELPERS =====

function isPhotoUrl(url) {
    return /\/photo\/\d{10,}/i.test(String(url || ''));
}

// https://www.tiktok.com/@user/photo/123?tracking...  ->  https://www.tiktok.com/@user/photo/123
function canonicalUrl(url) {
    try {
        const u = new URL(url);
        return u.origin + u.pathname;
    } catch (_) {
        return url;
    }
}

const SKIP_KEYS = /avatar|cover|music|audio|sound|video|profile|thumb|icon|author|user|logo|watermark/i;
const IMG_KEYS = /(^|_)(images?|imgs?|photos?|pics?|pictures?|slides?|image_?(list|urls?)|img_?(list|urls?)|photo_?(list|urls?))$/i;
const WEAK_KEYS = /(^|_)(urls?|links?|downloads?|media|files?|list)$/i; // only trusted when the value is an array
const IMG_EXT = /\.(jpe?g|png|webp|heic|avif|gif)(\?|#|$)/i;
const NOT_IMG = /\.(mp4|mov|webm|mp3|m4a|aac)(\?|#|$)|mime_type=(video|audio)/i;
const PAGE_URL = /tiktok\.com\/(@|t\/|v\/)|\/(photo|video)\/\d{8,}/i;

// Walks any JSON shape and collects image URLs in order (API response format-agnostic)
function collectImageUrls(node, base, out = [], hint = false, depth = 0) {
    if (node == null || depth > 8) return out;
    if (typeof node === 'string') {
        let str = node.trim();
        if (str.startsWith('//')) str = 'https:' + str;
        else if (str.startsWith('/') && hint && base) str = base + str;
        if (!/^https?:\/\//i.test(str) || NOT_IMG.test(str)) return out;
        if (IMG_EXT.test(str) || (hint && !PAGE_URL.test(str))) out.push(str);
        return out;
    }
    if (Array.isArray(node)) {
        for (const it of node) collectImageUrls(it, base, out, hint, depth + 1);
        return out;
    }
    if (typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
            if (SKIP_KEYS.test(k)) continue;
            const h = hint || IMG_KEYS.test(k) || (Array.isArray(v) && WEAK_KEYS.test(k));
            collectImageUrls(v, base, out, h, depth + 1);
        }
    }
    return out;
}

function pickMeta(data) {
    const flat = (data && (data.result || data.data)) || data || {};
    const info = Array.isArray(flat) ? {} : flat;
    const title = info.title || info.desc || info.description || (data && (data.title || data.desc)) || '';
    const a = info.author || info.user || info.owner || (data && data.author) || '';
    const author = typeof a === 'string' ? a : a.nickname || a.unique_id || a.username || a.name || '';
    return { title: String(title || ''), author: String(author || '') };
}

async function fetchBuffer(url) {
    const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 45000,
        maxContentLength: 30 * 1024 * 1024,
        maxBodyLength: 30 * 1024 * 1024,
        headers: { 'User-Agent': UA, 'Referer': 'https://www.tiktok.com/', 'Accept': '*/*', 'Accept-Encoding': 'identity' },
        validateStatus: () => true,
    });
    const ct = String(res.headers?.['content-type'] || '').toLowerCase();
    if (res.status !== 200 || ct.includes('text/html') || ct.includes('json')) return null;
    const buf = Buffer.from(res.data);
    return buf.length > 1000 ? { buffer: buf, mime: ct.split(';')[0] || 'image/jpeg' } : null;
}

// Returns { images:[{buffer,mime}], zip:Buffer|null, title, author } or null
async function fetchPhotoPost(urlCandidates) {
    for (const target of urlCandidates) {
        try {
            const apiUrl = `${PHOTO_API}?url=${encodeURIComponent(target)}&apikey=${PHOTO_API_KEY}`;
            const res = await axios.get(apiUrl, {
                responseType: 'arraybuffer',
                timeout: 45000,
                validateStatus: () => true,
                headers: { 'User-Agent': UA },
            });
            const ct = String(res.headers?.['content-type'] || '').toLowerCase();
            const buf = Buffer.from(res.data || []);

            // API answered with the file itself
            if (res.status === 200 && ct.startsWith('image/') && buf.length > 1000) {
                return { images: [{ buffer: buf, mime: ct.split(';')[0] }], zip: null, title: '', author: '' };
            }
            if (res.status === 200 && (ct.includes('zip') || buf.subarray(0, 2).toString() === 'PK')) {
                return { images: [], zip: buf, title: '', author: '' };
            }

            let data = null;
            try { data = JSON.parse(buf.toString('utf8')); } catch (_) {}
            console.log('PHOTO API =>', res.status, String(buf.toString('utf8')).slice(0, 1500));
            if (!data || res.status >= 400 || data.status === false || data.success === false) continue;

            const urls = [...new Set(collectImageUrls(data, new URL(PHOTO_API).origin))].slice(0, MAX_PHOTOS);
            if (!urls.length) continue;

            // download in small parallel chunks, keep original order
            const images = [];
            for (let i = 0; i < urls.length; i += 4) {
                const part = await Promise.all(urls.slice(i, i + 4).map((u) => fetchBuffer(u).catch(() => null)));
                images.push(...part.filter(Boolean));
            }
            if (!images.length) continue;
            return { images, zip: null, ...pickMeta(data) };
        } catch (e) {
            console.log('PHOTO API request failed:', e.code || e.message);
        }
    }
    return null;
}

async function sendPhotoPost(conn, from, mek, post, urlForCaption) {
    const total = post.images.length;
    const head = `
╭───「 ⚡ *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」
│
│  📸 *Type*     ›  Photo Post
${post.title ? `│  📌 *Title*    ›  ${String(post.title).slice(0, 70)}\n` : ''}${post.author ? `│  👤 *Author*   ›  ${String(post.author).slice(0, 40)}\n` : ''}│  🖼️ *Photos*   ›  ${total}
│  ✅ *Status*   ›  *𝑫𝒐𝒏𝒆*
│
╰────────────`.trim();

    for (let i = 0; i < total; i++) {
        const { buffer, mime } = post.images[i];
        const caption = i === 0 ? head : `📸 ${i + 1}/${total}`;
        try {
            await conn.sendMessage(from, { image: buffer, mimetype: mime && mime.startsWith('image/') ? mime : 'image/jpeg', caption }, { quoted: mek });
        } catch (e) {
            console.error('TT photo send failed, document fallback:', e.message);
            await conn.sendMessage(from, { document: buffer, mimetype: mime || 'image/jpeg', fileName: `tiktok_${i + 1}.jpg`, caption }, { quoted: mek });
        }
        if (i < total - 1) await new Promise((r) => setTimeout(r, 400));
    }
}

// ===== COMMAND =====

cmd({
    pattern: "tt",
    alias: ["tiktok", "ttdl", "tiktokdl"],
    desc: "Download TikTok video (no watermark when available)",
    category: "download",
    react: "🎵",
    filename: __filename
},
async (conn, mek, m, {
    from,
    q,
    reply
}) => {

    try {

        if (!q) {
            return reply(
`*Tiktok විඩියෝ එකේ ලින්ක් එක දාපන් 😏*`
            );
        }

        const raw = q.trim();
        let url = extractUrl(raw) || (isTtUrl(raw) ? raw : null);

        if (!url) {
            return reply("❌ Valid TikTok link එකක් නොවේ.\n\n💡 *Example:*\n.tt https://vt.tiktok.com/xxxxx");
        }

        await reply("📥 *TikTok video එක හොයනවා පොඩ්ඩක් හිටහන් විඩියෝ එක දාන්නම්...*");

        // Resolve short links so we can match video id
        url = await resolveShortUrl(url);
        const videoId = extractVideoId(url);

        // ===== 📸 PHOTO POST (slideshow) =====
        if (isPhotoUrl(url)) {
            await reply("📸 *මේක Photo post එකක්! Photos download වෙමින් පවතී...*");
            const candidates = [...new Set([canonicalUrl(url), url])];
            const post = await fetchPhotoPost(candidates);

            if (post && post.images.length) {
                await sendPhotoPost(conn, from, mek, post, url);
                return;
            }
            if (post && post.zip) {
                await conn.sendMessage(from, {
                    document: post.zip,
                    mimetype: 'application/zip',
                    fileName: 'tiktok_photos.zip',
                    caption: '📸 *TikTok photos* (zip)',
                }, { quoted: mek });
                return;
            }
            await reply("⚠️ Photo download service එකෙන් photos ගන්න බැරි වුණා. Video එකක් විදිහට try කරනවා...");
            // falls through to the video flow below as a last resort
        }

        // ===== API CALLS WITH AUTOMATIC FALLBACK =====
        // Primary: sasa-dev-api.xyz | Fallback: whiteshadow-x-api (in case primary is down/maintenance)

        let dlUrl = null;
        let title = 'TikTok Video';
        let author = 'Unknown';
        let duration = 'N/A';

        // --- Try Primary API (sasa-dev-api) ---
        try {
            const apiUrl = `${API_BASE}?apikey=${API_KEY}&q=${encodeURIComponent(url)}`;

            const apiRes = await axios.get(apiUrl, {
                timeout: 30000,
                validateStatus: () => true,
                headers: {
                    'User-Agent':
                        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                },
            });

            const data = apiRes.data;
            console.log("PRIMARY API (sasa-dev) =>", JSON.stringify(data, null, 2));

            if (apiRes.status === 200 && data && data.status !== false && data.success !== false) {
                const result = data.result || data.data || data;
                const video = pickBestVideo(result, videoId);

                if (video) {
                    const link = pickDownloadLink(video);
                    if (link) {
                        dlUrl = link;
                        title = video.title || video.desc || video.description || title;
                        author = video.author?.nickname || video.author?.username || video.author || author;
                        duration = video.duration ? `${video.duration}s` : duration;
                    }
                }
            } else {
                console.log("PRIMARY API unavailable/maintenance:", data?.error || data?.message);
            }
        } catch (e) {
            console.log("PRIMARY API request failed:", e.code || e.message);
        }

        // --- Fallback API (whiteshadow-x-api) if primary failed ---
        if (!dlUrl) {
            try {
                const fallbackUrl = `https://whiteshadow-x-api.onrender.com/api/download/tiktok?url=${encodeURIComponent(url)}&apitoken=aWK0z4`;

                const apiRes2 = await axios.get(fallbackUrl, {
                    timeout: 30000,
                    validateStatus: () => true,
                });

                const data2 = apiRes2.data;
                console.log("FALLBACK API (whiteshadow) =>", JSON.stringify(data2, null, 2));

                if (apiRes2.status === 200 && data2 && data2.success && data2.result?.data) {
                    const info = data2.result.data;
                    dlUrl = info.play || info.hdplay || info.wmplay || null;
                    title = info.title || title;
                    author = info.author?.nickname || author;
                    duration = info.duration ? `${info.duration}s` : duration;
                }
            } catch (e) {
                console.log("FALLBACK API request failed:", e.code || e.message);
            }
        }

        if (!dlUrl) {
            return reply("❌ දැනට download services ටික maintenance/down වෙලා තියෙනවා. ටිකකින් නැවත try කරන්න. 🙏");
        }

        await reply("⬇️ *Video download වෙන ගමන් තියෙන්නේ බන්...*");

        // DOWNLOAD VIDEO WITH TIMEOUT + PROPER HEADERS
        let mediaRes;
        try {
            mediaRes = await axios.get(dlUrl, {
                responseType: 'arraybuffer',
                timeout: 60000, // 60s hard timeout so it never hangs forever
                maxContentLength: MAX_WA_BYTES + 5 * 1024 * 1024,
                maxBodyLength: MAX_WA_BYTES + 5 * 1024 * 1024,
                headers: {
                    'User-Agent':
                        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Referer': 'https://www.tiktok.com/',
                    'Accept': '*/*',
                    'Accept-Encoding': 'identity',
                },
                validateStatus: () => true,
            });
        } catch (dlErr) {
            console.error('TT media fetch error:', dlErr.code || dlErr.message);
            return reply(`❌ Video file එක ලබාගන්න බැරි වුණා (${dlErr.code || 'timeout/network error'}).\n💡 ආයෙත් try කරන්න.`);
        }

        const contentType = String(mediaRes.headers?.['content-type'] || '').toLowerCase();
        if (
            mediaRes.status !== 200 ||
            contentType.includes('text/html') ||
            contentType.includes('application/json')
        ) {
            return reply("❌ Video file එක ලබාගන්න බැරි වුණා (link expired / blocked).\n💡 ආයෙත් try කරන්න.");
        }

        const buffer = Buffer.from(mediaRes.data);

        if (!buffer.length || buffer.length < 5000) {
            return reply("❌ Video file එක empty / invalid.");
        }

        const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);

        if (buffer.length > MAX_WA_BYTES) {
            return reply(`❌ File එක ගොඩක් ලොකුයි (*${sizeMB} MB*).\nWhatsApp limit එක ~60MB.`);
        }

        const caption = `
╭───「 ⚡ *𝒁𝑬𝑻𝑨 𝑴𝑰𝑵𝑰* 」
│
│  📌 *Title*    ›  ${String(title).slice(0, 70)}
│  👤 *Author*   ›  ${String(author).slice(0, 40)}
│  ⏱ *Duration*  ›  ${duration}
│  📦 *Size*     ›  ${sizeMB} MB
│  🔗 *Source*   ›  *𝑻𝒊𝒌𝒕𝒐𝒌 𝑯𝒊𝒈𝒉 𝑺𝒑𝒆𝒆𝒅 ⚡*
│  ✅ *Status*   ›  *𝑫𝒐𝒏𝒆*
│
╰────────────`.trim();

        try {
            await conn.sendMessage(from, {
                video: buffer,
                mimetype: 'video/mp4',
                caption,
                fileName: 'tiktok.mp4',
            }, { quoted: mek });
        } catch (sendErr) {
            console.error('TT video send failed, document fallback:', sendErr.message);
            await conn.sendMessage(from, {
                document: buffer,
                mimetype: 'video/mp4',
                fileName: 'tiktok.mp4',
                caption: caption + '\n\n📁 _Sent as document_',
            }, { quoted: mek });
        }

    } catch (e) {

        console.log(
            "ERROR =>",
            e.response?.data ||
            e.message ||
            e
        );

        reply(`❌ දෝෂයක් ඇතිවිය.\n\n\`${e.message}\`\n\n💡 ආයෙත් try කරන්න.`);
    }
});
