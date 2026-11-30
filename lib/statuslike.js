'use strict';
/**
 * lib/statuslike.js — engine helpers for the Auto Status Like feature
 *
 *   pair.js  → handleStatusAutoLike()  uses getCfg / check / pickEmoji / delayMs / recordLike / recordSkip
 *   plugins2/STATUSLIKE.js (.statuslike) uses DEFAULTS / normalize / getStats / resetStats
 *
 * Options live in UserSettings.STATUSLIKE_CFG (Mixed). The master ON/OFF stays on
 * UserSettings.AUTO_LIKE_STATUS, so the dashboard / mypanel toggle and .autolikestatus keep working.
 */

const TYPES = ['image', 'video', 'text', 'audio'];

const DEFAULTS = {
    emojis: ['💚'],           // one is picked for every status
    pick: 'random',           // random | order
    delayMin: 2,              // seconds, human-like wait before the like
    delayMax: 6,
    types: TYPES.slice(),     // which kinds of status get a like
    only: [],                 // numbers: like ONLY these people (empty = everyone)
    skip: [],                 // numbers: never like these people
    dailyLimit: 0,            // max likes per day (0 = unlimited)
    maxAgeMin: 360,           // ignore statuses older than this (missed while offline)
    quiet: '',                // "23-6" = no likes between 23:00 and 06:00 (empty = always on)
    tz: 'Asia/Colombo'
};

const clampInt = (v, lo, hi, d) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const digitsOnly = (s) => String(s || '').replace(/\D/g, '');
const uniq = (a) => [...new Set(a)];

function normalize(raw) {
    const c = { ...DEFAULTS, ...(raw || {}) };
    c.emojis = uniq((Array.isArray(c.emojis) ? c.emojis : []).map(String).filter(Boolean)).slice(0, 12);
    if (!c.emojis.length) c.emojis = DEFAULTS.emojis.slice();
    c.pick = c.pick === 'order' ? 'order' : 'random';
    c.delayMin = clampInt(c.delayMin, 0, 60, DEFAULTS.delayMin);
    c.delayMax = clampInt(c.delayMax, 0, 120, DEFAULTS.delayMax);
    if (c.delayMax < c.delayMin) c.delayMax = c.delayMin;
    c.types = uniq((Array.isArray(c.types) ? c.types : []).filter((t) => TYPES.includes(t)));
    if (!c.types.length) c.types = TYPES.slice();
    c.only = uniq((Array.isArray(c.only) ? c.only : []).map(digitsOnly).filter((n) => n.length >= 7)).slice(0, 200);
    c.skip = uniq((Array.isArray(c.skip) ? c.skip : []).map(digitsOnly).filter((n) => n.length >= 7)).slice(0, 200);
    c.dailyLimit = clampInt(c.dailyLimit, 0, 5000, 0);
    c.maxAgeMin = clampInt(c.maxAgeMin, 1, 1440, DEFAULTS.maxAgeMin);
    c.quiet = /^\d{1,2}-\d{1,2}$/.test(String(c.quiet || '')) ? String(c.quiet) : '';
    c.tz = String(c.tz || DEFAULTS.tz);
    return c;
}

const getCfg = (settings) => normalize(settings && settings.STATUSLIKE_CFG);

// ───────────────────────── time helpers ─────────────────────────
function hourNow(tz) {
    try { return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: tz }).format(new Date())) % 24; }
    catch { return new Date().getHours(); }
}
function dayKey(tz) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date()); }
    catch { return new Date().toISOString().slice(0, 10); }
}
function inQuiet(cfg) {
    if (!cfg.quiet) return false;
    const [a, b] = cfg.quiet.split('-').map(Number);
    if (a === b) return false;
    const h = hourNow(cfg.tz);
    return a < b ? (h >= a && h < b) : (h >= a || h < b);
}

// ───────────────────────── status helpers ─────────────────────────
function typeOf(contentType) {
    switch (contentType) {
        case 'imageMessage': return 'image';
        case 'videoMessage': return 'video';
        case 'audioMessage': return 'audio';
        case 'conversation':
        case 'extendedTextMessage': return 'text';
        default: return 'other';
    }
}

// 0771234567 / 94771234567 / +94 77 123 4567  → same person (compare the last 9 digits)
const sameNumber = (a, b) => (a.length >= 9 && b.length >= 9 ? a.slice(-9) === b.slice(-9) : a === b);
const inList = (list, nums) => list.some((n) => nums.some((d) => sameNumber(n, d)));

// ───────────────────────── stats (in memory, per paired number) ─────────────────────────
const stats = new Map();
function st(key, tz) {
    let s = stats.get(key);
    const day = dayKey(tz);
    if (!s) { s = { day, today: 0, total: 0, skipped: {}, last: null, since: Date.now(), seen: 0, lastSeen: null, failed: 0, lastError: null }; stats.set(key, s); }
    if (s.day !== day) { s.day = day; s.today = 0; s.skipped = {}; }
    return s;
}
const orderIdx = new Map();

/** returns a reason string when this status must NOT be liked, or null when it is fine */
function check(cfg, key, { contentType, ageSec, posterDigits }) {
    const t = typeOf(contentType);
    if (t !== 'other' && !cfg.types.includes(t)) return 'type';
    if (ageSec && ageSec > cfg.maxAgeMin * 60) return 'old';
    if (inQuiet(cfg)) return 'quiet';
    if (cfg.only.length && !inList(cfg.only, posterDigits)) return 'only';
    if (cfg.skip.length && inList(cfg.skip, posterDigits)) return 'skip';
    if (cfg.dailyLimit && st(key, cfg.tz).today >= cfg.dailyLimit) return 'limit';
    return null;
}

function pickEmoji(cfg, key) {
    if (cfg.pick === 'order') {
        const i = (orderIdx.get(key) || 0) % cfg.emojis.length;
        orderIdx.set(key, i + 1);
        return cfg.emojis[i];
    }
    return cfg.emojis[Math.floor(Math.random() * cfg.emojis.length)];
}

const delayMs = (cfg) => Math.round((cfg.delayMin + Math.random() * (cfg.delayMax - cfg.delayMin)) * 1000);

function recordLike(cfg, key, info) {
    const s = st(key, cfg.tz);
    s.today++; s.total++;
    s.last = { ...info, at: Date.now() };
}
function recordSkip(cfg, key, reason) {
    const s = st(key, cfg.tz);
    s.skipped[reason] = (s.skipped[reason] || 0) + 1;
}
function recordSeen(cfg, key, info) { const s = st(key, cfg.tz); s.seen++; s.lastSeen = { ...info, at: Date.now() }; }
function recordFail(cfg, key, err) { const s = st(key, cfg.tz); s.failed++; s.lastError = { msg: String(err || 'unknown').slice(0, 160), at: Date.now() }; }
const getStats = (key, tz) => st(key, tz || DEFAULTS.tz);
function resetStats(key) { stats.delete(key); orderIdx.delete(key); }

// keep the maps from growing without limit when many numbers are paired
setInterval(() => { if (stats.size > 300) stats.delete(stats.keys().next().value); }, 10 * 60 * 1000).unref();

module.exports = {
    TYPES, DEFAULTS, normalize, getCfg, typeOf, check, pickEmoji, delayMs,
    recordLike, recordSkip, recordSeen, recordFail, getStats, resetStats, digitsOnly, inQuiet, dayKey
};
