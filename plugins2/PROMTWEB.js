// plugins2/GITREVERSE.js
// 𝗚𝗜𝗧 𝗥𝗘𝗩𝗘𝗥𝗦𝗘 — website / GitHub repo eka "Build me ..." prompt ekak widihata reverse karanawa
// API: supunofc.site (/api/ai/gitreverse)
//
// Usage:
//   .promtweb https://linear.app
//   .promtweb linear.app
//   .promtweb owner/repo
//   .promtweb <url> file      -> prompt eka .txt file ekak widihata
//   .promtweb <url> fresh     -> cache ignore karala aluthen generate
//
// Result ekata passe buttons: Copy Prompt • Open Site • Design System • Get File • Regenerate

const { cmd } = require('../command');
const axios = require('axios');

let config = {};
try { config = require('../config'); } catch (e) {}

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_BASE = 'https://supunofc.site/api/ai/gitreverse';
const API_KEY =
    process.env.GITREVERSE_API_KEY ||
    config.GITREVERSE_API_KEY ||
    'supun-9ecbf7stws7v39309xb6sgfc';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
const API_TIMEOUT = 120000;          // AI generate wenakota poddak yanawa
const CACHE_MAX = 40;
const CACHE_TTL_MS = 30 * 60 * 1000;
const USER_COOLDOWN_MS = 5000;
const CHUNK_SIZE = 3500;             // loku prompt ekak message kihipayakata kapanawa
const COPY_BTN_MAX = 3500;           // cta_copy button ekata allow karana max chars

// ============================================
// ===== FANCY FONTS =====
// ============================================
const SMALL_CAPS = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
    n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};
// ꜱᴍᴀʟʟ ᴄᴀᴘꜱ
const sc = (s) => String(s).toLowerCase().replace(/[a-z]/g, ch => SMALL_CAPS[ch]);

// 𝗕𝗼𝗹𝗱 𝗦𝗮𝗻𝘀 (mathematical)
const bd = (s) => String(s).replace(/[A-Za-z0-9]/g, ch => {
    const c = ch.charCodeAt(0);
    if (c >= 65 && c <= 90) return String.fromCodePoint(0x1D5D4 + (c - 65));
    if (c >= 97 && c <= 122) return String.fromCodePoint(0x1D5EE + (c - 97));
    return String.fromCodePoint(0x1D7EC + (c - 48));
});

const TITLE = bd('GIT REVERSE');
const FOOT = `⚡ ${sc('powered by zeta-md')}`;

// ╭━━━❰ title ❱━━━⬣
// ┃ row
// ╰━━━━━━━━━━━━━⬣
function box(title, rows = []) {
    const body = rows.map(r => (r === '' ? '┃' : `┃ ${r}`)).join('\n');
    return `╭━━━❰ ${title} ❱━━━⬣\n${body}\n╰━━━━━━━━━━━━━━⬣`;
}
const row = (icon, label, value) => `${icon} ${sc(label)} ⟢ ${value}`;

// ============================================
// ===== UTILITIES =====
// ============================================
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const cache = new Map();      // url -> { at, data }
const inflight = new Map();   // url -> Promise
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

// ============================================
// ===== INPUT NORMALIZER =====
// ============================================
// full URL | domain.tld[/path] | owner/repo  ->  https URL
function normalizeInput(input) {
    let s = String(input || '').trim();
    if (!s) return null;
    s = s.replace(/^[<"'`]+|[>"'`.,;]+$/g, '');
    if (!s || /\s/.test(s)) return null;

    // owner/repo shorthand (first segment ekata dot nae)
    if (/^[\w-][\w.-]*\/[\w.-]+$/.test(s) && !s.split('/')[0].includes('.')) {
        return `https://github.com/${s}`;
    }

    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;

    let u;
    try { u = new URL(s); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;

    const host = u.hostname.toLowerCase();
    // domain.tld widihata thiyenna ona, localhost / IP block karanawa
    if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host)) return null;

    let out = `${u.protocol}//${host}${u.pathname.replace(/\/+$/, '')}`;
    if (u.search && host !== 'github.com') out += u.search;
    return out;
}

// flags (file / fresh) arguments walin wen karanawa
function parseArgs(args) {
    const list = Array.isArray(args) ? args : [];
    const flags = { file: false, fresh: false };
    const rest = [];
    for (const a of list) {
        const t = String(a).toLowerCase();
        if (t === 'file' || t === 'txt') flags.file = true;
        else if (t === 'fresh' || t === 'refresh' || t === 'new') flags.fresh = true;
        else rest.push(a);
    }
    return { flags, input: rest.join(' ').trim() };
}

// ============================================
// ===== API =====
// ============================================
async function requestReverse(targetUrl) {
    const url = `${API_BASE}?url=${encodeURIComponent(targetUrl)}&apikey=${API_KEY}`;

    let lastErr;
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const res = await axios.get(url, {
                headers: { 'User-Agent': UA, 'Accept': 'application/json' },
                timeout: API_TIMEOUT,
                validateStatus: () => true
            });

            if ([502, 503, 504, 429].includes(res.status) && attempt < 2) {
                await sleep(3000);
                continue;
            }
            if (res.status === 401 || res.status === 403) throw new Error('API key invalid / blocked');

            let json = res.data;
            if (typeof json === 'string') {
                try { json = JSON.parse(json); } catch (e) { json = null; }
            }
            if (!json || typeof json !== 'object') {
                throw new Error(`API invalid response (HTTP ${res.status})`);
            }

            const r = json.result;
            const prompt = r && typeof r.prompt === 'string' ? r.prompt.trim() : '';

            if (json.success === false || !prompt) {
                const msg = json.message || json.error || json.msg ||
                    (res.status >= 400 ? `HTTP ${res.status}` : 'No prompt returned');
                const err = new Error(String(msg));
                err.apiRejected = true;       // retry karanna ona nae
                throw err;
            }

            return {
                prompt,
                type: json.type || '',
                designPath: r.designPath || '',
                fromCache: !!r.fromCache
            };
        } catch (e) {
            lastErr = e;
            if (e.apiRejected) throw e;
            if (attempt < 2) await sleep(2500);
        }
    }
    throw lastErr;
}

async function getReverse(targetUrl, { fresh = false } = {}) {
    if (fresh) cache.delete(targetUrl);
    const hit = cacheGet(targetUrl);
    if (hit) return hit;

    let p = inflight.get(targetUrl);
    if (!p) {
        p = requestReverse(targetUrl);
        inflight.set(targetUrl, p);
        p.then(() => inflight.delete(targetUrl), () => inflight.delete(targetUrl));
    }
    const data = await p;
    cacheSet(targetUrl, data);
    return data;
}

// ============================================
// ===== TEXT / DESIGN HELPERS =====
// ============================================
// Paragraph / sentence boundary ekata kapanawa
function splitText(text, size) {
    if (text.length <= size) return [text];
    const parts = [];
    let rest = text;
    while (rest.length > size) {
        let cut = rest.lastIndexOf('\n\n', size);
        if (cut < size * 0.5) cut = rest.lastIndexOf('\n', size);
        if (cut < size * 0.5) cut = rest.lastIndexOf('. ', size) + 1;
        if (cut < size * 0.5) cut = size;
        parts.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
    }
    if (rest) parts.push(rest);
    return parts;
}

function typeLabel(t) {
    const x = String(t || '').toLowerCase();
    if (x === 'website') return `🌐 ${sc('website')}`;
    if (x === 'repo' || x === 'repository' || x === 'github') return `📦 ${sc('repo')}`;
    return t ? `📄 ${sc(t)}` : `📄 ${sc('project')}`;
}

// Prompt eke thiyena gitreverse design-system link eka (nathnam designPath eken hadanawa)
function designLink(data) {
    const m = String(data.prompt).match(/https:\/\/gitreverse\.com\/designs\/[\w.\-]+/i);
    if (m) return m[0];
    const slug = String(data.designPath || '').match(/\/website-design\/([\w.\-]+)/i);
    return slug ? `https://gitreverse.com/designs/${slug[1]}` : '';
}

function slugOf(target) {
    return target.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 50) || 'prompt';
}

// ============================================
// ===== NATIVE BUTTONS (nativeFlowMessage) =====
// ============================================
// lib/buttons.js eke wage — ekata extra "cta_copy" button eka thiyenawa
function nativeButton(b) {
    if (b.copy) {
        return { name: 'cta_copy', buttonParamsJson: JSON.stringify({ display_text: b.display, id: b.id || 'copy', copy_code: b.copy }) };
    }
    if (b.url) {
        return { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: b.display, url: b.url, merchant_url: b.url }) };
    }
    return { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: b.display, id: b.id || b.display }) };
}

// Button send fail unoth (hama client ekakatama button support nae) plain text fallback ekak yawanawa
async function sendActionButtons(conn, jid, { text, footer, buttons, fallbackText }, quoted) {
    try {
        await conn.relayMessage(jid, {
            viewOnceMessage: {
                message: {
                    interactiveMessage: {
                        body: { text },
                        footer: { text: footer },
                        header: { hasMediaAttachment: false },
                        nativeFlowMessage: { buttons: buttons.map(nativeButton) }
                    }
                }
            }
        }, {});
        return true;
    } catch (e) {
        console.error('⚠️ GITREVERSE buttons failed, text fallback:', e.message);
        await conn.sendMessage(jid, { text: fallbackText }, quoted ? { quoted } : {}).catch(() => {});
        return false;
    }
}

// ============================================
// ===== COMMAND: .promtweb =====
// ============================================
cmd({
    pattern: 'promtweb',
    desc: 'Reverse a website / GitHub repo into a build prompt',
    category: 'ai',
    react: '🔁',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    try {
        const prefix = config.PREFIX || '.';
        const { flags, input: rawInput } = parseArgs(args);
        let input = rawInput;

        // reply karapu message eke link ekath gannawa
        if (!input && m && m.quoted) {
            const q = m.quoted;
            const qt = typeof q.msg === 'string' ? q.msg : (q.msg && (q.msg.text || q.msg.caption || q.msg.conversation)) || q.text || '';
            const found = String(qt).match(/https?:\/\/[^\s]+/i);
            if (found) input = found[0];
        }

        if (!input) {
            return reply(
                box(TITLE, [
                    `_${sc('website / github repo → build prompt')}_`,
                    '',
                    `📌 ${sc('usage')}`,
                    `• ${prefix}promtweb https://linear.app`,
                    `• ${prefix}promtweb linear.app`,
                    `• ${prefix}promtweb owner/repo`,
                    '',
                    `⚙️ ${sc('options')}`,
                    `• ${prefix}promtweb <url> file`,
                    `• ${prefix}promtweb <url> fresh`,
                    '',
                    `💡 ${sc('reply a link message works too')}`
                ]) + `\n\n${FOOT}`
            );
        }

        const target = normalizeInput(input);
        if (!target) {
            return reply(
                box(`❌ ${bd('INVALID URL')}`, [
                    `_Valid website link ekak ho GitHub repo ekak denna._`,
                    '',
                    row('💡', 'example', `${prefix}promtweb https://linear.app`)
                ]) + `\n\n${FOOT}`
            );
        }

        // spam guard — cache eken ena request walata apply wenne nae
        const needsApi = flags.fresh || !cacheGet(target);
        const who = sender || (m && m.sender) || from;
        const now = Date.now();
        if (needsApi) {
            if (now - (lastUse.get(who) || 0) < USER_COOLDOWN_MS) {
                return reply(`⏳ ${bd('PLEASE WAIT')}\n_${sc('a few seconds')}_\n\n${FOOT}`);
            }
            lastUse.set(who, now);
            if (lastUse.size > 500) lastUse.delete(lastUse.keys().next().value);
        }

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } }).catch(() => {});
        const loading = needsApi ? await reply(
            box(`🔄 ${bd('GENERATING')}`, [
                row('🔗', 'target', target),
                row('⏳', 'status', `_${sc('ai is analyzing, please wait')}_`)
            ]) + `\n\n${FOOT}`
        ) : null;

        const t0 = Date.now();

        try {
            const data = await getReverse(target, { fresh: flags.fresh });
            const secs = ((Date.now() - t0) / 1000).toFixed(1);
            const words = data.prompt.split(/\s+/).filter(Boolean).length;
            const design = designLink(data);

            // ---------- file mode ----------
            if (flags.file) {
                await conn.sendMessage(from, {
                    document: Buffer.from(data.prompt, 'utf8'),
                    mimetype: 'text/plain',
                    fileName: `promtweb-${slugOf(target)}.txt`,
                    caption: `📄 ${bd('PROMPT FILE')}\n🔗 ${target}\n\n${FOOT}`
                }, { quoted: mek });
            } else {
                // ---------- header ----------
                const header = box(TITLE, [
                    row('🧩', 'type', typeLabel(data.type)),
                    row('🔗', 'url', target),
                    row('📏', 'size', `${data.prompt.length.toLocaleString('en-US')} ${sc('chars')} • ${words.toLocaleString('en-US')} ${sc('words')}`),
                    row('⚡', 'source', data.fromCache ? sc('cached') : sc('fresh')),
                    row('⏱️', 'time', `${secs}s`),
                    '',
                    `👇 _${sc('prompt below • long-press to copy')}_`
                ]);
                await conn.sendMessage(from, { text: header }, { quoted: mek });

                // ---------- prompt (plain text — copy karanna ganu ganu) ----------
                const chunks = splitText(data.prompt, CHUNK_SIZE);
                for (let i = 0; i < chunks.length; i++) {
                    const label = chunks.length > 1 ? `*(${i + 1}/${chunks.length})*\n\n` : '';
                    await conn.sendMessage(from, { text: label + chunks[i] });
                    if (i < chunks.length - 1) await sleep(700);
                }
            }

            // ---------- action buttons ----------
            const buttons = [];
            if (data.prompt.length <= COPY_BTN_MAX) {
                buttons.push({ display: '📋 Copy Prompt', id: 'gr_copy', copy: data.prompt });
            }
            buttons.push({ display: '🌐 Open Site', url: target });
            if (design) buttons.push({ display: '🎨 Design System', url: design });
            if (!flags.file) buttons.push({ display: '📄 Get as File', id: `${prefix}promtweb ${target} file` });
            buttons.push({ display: '♻️ Regenerate', id: `${prefix}promtweb ${target} fresh` });

            const actionText = box(`✅ ${bd('DONE')}`, [
                row('🔗', 'target', target),
                `_${sc('tap a button below')}_`
            ]);
            const fallbackText =
                `${actionText}\n\n` +
                `📄 ${prefix}promtweb ${target} file\n` +
                `♻️ ${prefix}promtweb ${target} fresh` +
                (design ? `\n🎨 ${design}` : '') +
                `\n\n${FOOT}`;

            await sendActionButtons(conn, from, {
                text: actionText,
                footer: `⚡ ${sc('powered by zeta-md')}`,
                buttons,
                fallbackText
            }, mek);

            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});
            if (loading && loading.key) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            }

        } catch (error) {
            console.error('❌ GITREVERSE ERROR:', error.message);
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
            if (loading && loading.key) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            }

            if (error.apiRejected) {
                return reply(
                    box(`❌ ${bd("CAN'T REVERSE")}`, [
                        `\`${error.message}\``,
                        '',
                        `_Link eka hariyata check karala, public website / repo ekak denna._`
                    ]) + `\n\n${FOOT}`
                );
            }

            return reply(
                box(`❌ ${bd('FAILED')}`, [
                    `\`${error.message}\``,
                    '',
                    `💡 ${sc('tips')}`,
                    `• Poddak inna aye try karanna`,
                    `• API eka busy wenna puluwan`
                ]) + `\n\n${FOOT}`
            );
        }

    } catch (error) {
        console.error('❌ GITREVERSE ERROR:', error);
        return reply(`❌ ${bd('ERROR')}\n\`${error.message}\`\n\n${FOOT}`);
    }
});
