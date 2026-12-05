// lib/supun-api.js
// ─────────────────────────────────────────────────────────────────────────────
// 🌐 One shared client for the supunofc.site AI APIs:
//    qwen3 · claude-ai · promptcode · gitreverse
// Key:  env SUPUN_API_KEY  (Railway Variables)  →  config.SUPUN_API_KEY  →  built-in fallback below.
// Move the key to an env variable when you can — keys that sit inside code leak when the zip is shared.
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const axios = require('axios');
let config = {};
try { config = require('../config'); } catch (_) {}

const BASE = process.env.SUPUN_API_BASE || 'https://supunofc.site/api/ai';
const API_KEY = process.env.SUPUN_API_KEY || config.SUPUN_API_KEY || 'supun_76067d8715e4a766855fe5314d80cf89';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

class SupunError extends Error {
    constructor(msg, kind) { super(msg); this.kind = kind || 'error'; }
}

// gateway / proxy answers that mean "the AI server is still working, try again" (504 = Gateway Timeout)
const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524]);
const GATEWAY_STATUS = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

/**
 * GET <BASE>/<endpoint>?...&apikey=KEY
 *  • 502/503/504/timeouts are RETRIED (default 2 retries, waiting 4s then 8s).
 *    A 504 usually means the AI server was still busy generating — it often finishes and caches the
 *    answer in the background, so the retry gets it instantly.
 *  • opts.onRetry(attempt, err) lets a plugin tell the user "still working…" once.
 */
async function call(endpoint, params = {}, { timeout = 45000, retries = 2, delays = [4000, 8000], onRetry } = {}) {
    let last;
    for (let i = 0; i <= retries; i++) {
        try {
            const res = await axios.get(`${BASE}/${endpoint}`, {
                params: { ...params, apikey: API_KEY },
                timeout,
                validateStatus: () => true,
                headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' }
            });
            const d = res.data;
            const msg = d && typeof d === 'object' ? String(d.error || d.message || (d.result && d.result.message) || '') : (typeof d === 'string' && !d.trim().startsWith('<') ? d : '');
            if (res.status === 401 || res.status === 403) throw new SupunError('API key rejected (limit reached or invalid).', 'auth');
            if (res.status === 429) throw new SupunError('API rate limit reached.', 'rate');
            if (GATEWAY_STATUS.has(res.status)) throw new SupunError(`The AI server is busy (HTTP ${res.status}).`, 'gateway');
            if (res.status >= 500) throw new SupunError(`AI server error (HTTP ${res.status}).`, 'server');
            if (res.status >= 400) throw new SupunError(msg.slice(0, 160) || `API error (HTTP ${res.status}).`, 'client');
            if (d && typeof d === 'object' && (d.success === false || d.status === false || d.error)) {
                throw new SupunError(msg.slice(0, 160) || 'API returned an error.', 'client');
            }
            return d;
        } catch (e) {
            const timedOut = e && (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT');
            last = e instanceof SupunError ? e
                : new SupunError(timedOut ? 'The AI took too long to answer.' : 'Could not reach the AI server.', timedOut ? 'gateway' : 'network');
            const retry = ['network', 'server', 'rate', 'gateway'].includes(last.kind);
            if (!retry || i === retries) break;
            if (typeof onRetry === 'function') { try { onRetry(i + 1, last); } catch (_) {} }
            await sleep(delays[i] != null ? delays[i] : delays[delays.length - 1] || 4000);
        }
    }
    if (last && last.kind === 'gateway') {
        last.message = 'The AI server timed out (504). It is probably still working — send the same command again in ~30 seconds, the answer is usually ready by then.';
    }
    throw last;
}

/** pull the useful text out of whatever shape the API answered with */
function extractText(d, depth = 0) {
    if (d == null || depth > 4) return '';
    if (typeof d === 'string') return d.trim();
    if (Array.isArray(d)) return d.map(x => extractText(x, depth + 1)).filter(Boolean).join('\n');
    if (typeof d === 'object') {
        for (const k of ['answer', 'response', 'reply', 'text', 'prompt', 'code', 'output', 'content', 'message', 'result', 'data']) {
            if (k in d) {
                const t = extractText(d[k], depth + 1);
                if (t) return t;
            }
        }
    }
    return '';
}

/** remove model noise: <think>, **bold** → *bold*, # headings, [text](url) */
function cleanChat(raw, max = 3500) {
    let t = String(raw || '');
    t = t.replace(/<think>[\s\S]*?<\/think>/gi, '');
    t = t.replace(/\*\*(.+?)\*\*/g, '*$1*').replace(/^#{1,6}\s+/gm, '');
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)').replace(/\n{3,}/g, '\n\n').trim();
    if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + '…';
    return t;
}

const qwen3 = async (query, opts = {}) => {
    const d = await call('qwen3', { query }, { retries: 1, delays: [3000], ...opts });
    const t = extractText(d);
    if (!t) throw new SupunError('Empty answer from the AI.', 'empty');
    return t;
};
const claudeAi = async (q, opts = {}) => {
    const d = await call('claude-ai', { q }, { timeout: 50000, ...opts });
    const t = extractText(d);
    if (!t) throw new SupunError('Empty answer from the AI.', 'empty');
    return t;
};
const promptCode = async (prompt, language = 'nodejs', opts = {}) => {
    const d = await call('promptcode', { prompt, language }, { timeout: 75000, ...opts });
    const t = extractText(d);
    if (!t) throw new SupunError('Empty answer from the AI.', 'empty');
    return t;
};
const gitReverse = async (url, opts = {}) => {
    const d = await call('gitreverse', { url }, { timeout: 75000, retries: 3, delays: [5000, 8000, 12000], ...opts });
    let t = extractText(d);
    // unknown response shape → show the result as formatted JSON instead of failing
    if (!t && d && typeof d === 'object') { const body = d.result ?? d.data; if (body && typeof body === 'object') t = JSON.stringify(body, null, 2); }
    if (!t) throw new SupunError('Empty answer from the AI.', 'empty');
    return t;
};

module.exports = { call, extractText, cleanChat, qwen3, claudeAi, promptCode, gitReverse, SupunError };
