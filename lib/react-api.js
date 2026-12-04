// lib/react-api.js
// ─────────────────────────────────────────────────────────────────────────────
// 🌐 React Boost through an external web API (wp-react-hub).
// The reactions come from the API's own accounts — NOT from the bot users' linked
// numbers — so nobody's WhatsApp gets flagged / logged out because of a boost.
//
// env (all optional):
//   REACT_API_URL   default https://wp-react-hub.vercel.app/api/submit
//   REACT_SITE_URL  default https://wp-react-hub.vercel.app
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const axios = require('axios');

const API_URL = process.env.REACT_API_URL || 'https://wp-react-hub.vercel.app/api/submit';
const SITE_URL = process.env.REACT_SITE_URL || 'https://wp-react-hub.vercel.app';
const MAX_EMOJIS = 5;
const TIMEOUT_MS = 25000;

/** https://whatsapp.com/channel/<code>/<post>  → clean url + parts, or null */
function normalizePostLink(raw) {
    const m = String(raw || '').match(/https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]{10,40})\/(\d{1,12})/i);
    return m ? { url: `https://whatsapp.com/channel/${m[1]}/${m[2]}`, code: m[1], postId: m[2] } : null;
}

function splitEmojis(str = '') {
    const out = [];
    const txt = String(str || '');
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        for (const { segment } of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(txt)) {
            if (/\p{Extended_Pictographic}/u.test(segment)) out.push(segment);
        }
    } else {
        const f = txt.match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu);
        if (f) out.push(...f);
    }
    return [...new Set(out)].slice(0, MAX_EMOJIS);
}

/**
 * returns:
 *   { ok:true,  message }
 *   { ok:false, error, definitelyNotSent:true|false }
 * definitelyNotSent = true  → the API rejected / was unreachable, safe to give the user's daily slot back
 * definitelyNotSent = false → timeout: the request may still have gone through, do NOT give the slot back
 */
async function submitReacts(postUrl, count, emojis) {
    try {
        const res = await axios.post(
            API_URL,
            { url: postUrl, count, emojis },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'Referer': SITE_URL + '/',
                    'Origin': SITE_URL,
                    'User-Agent': 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36'
                },
                timeout: TIMEOUT_MS,
                validateStatus: () => true          // we read the body of 4xx/5xx ourselves
            }
        );

        const d = res.data;
        const body = d && typeof d === 'object' ? d : {};
        const text = (typeof d === 'string' && d.trim() && !d.trim().startsWith('<')) ? d.trim() : '';
        const serverMsg = String(body.error || body.message || text || '').slice(0, 200);

        if (res.status >= 200 && res.status < 300 && body.success !== false && !body.error) {
            return { ok: true, message: serverMsg || 'Your request has been submitted' };
        }
        return {
            ok: false,
            definitelyNotSent: true,
            error: serverMsg || `React server error (HTTP ${res.status}).`
        };
    } catch (err) {
        const timedOut = err && (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT');
        console.error('[REACT-API] request failed:', err && (err.code || err.message));
        return timedOut
            ? { ok: false, definitelyNotSent: false, error: 'React server is slow to answer. Your request may still be processing — please do not resend right away.' }
            : { ok: false, definitelyNotSent: true, error: 'Could not reach the react server. Please try again later.' };
    }
}

module.exports = { normalizePostLink, splitEmojis, submitReacts, MAX_EMOJIS };
