'use strict';
/**
 * 💚 AUTO STATUS LIKE — plugins2/STATUSLIKE.js   (command: .statuslike)
 *
 * The engine lives in pair.js (handleStatusAutoLike) + lib/statuslike.js.
 * This plugin is the remote control: ON/OFF and every option, per paired number.
 *
 *   .statuslike                      panel (current settings)
 *   .statuslike on | off             master switch (same as AUTO_LIKE_STATUS in the web panel)
 *   .statuslike emoji 💚 🔥 😍       emoji list (one is picked for every status) · emoji reset
 *   .statuslike pick random|order    random emoji or one after another
 *   .statuslike delay 2 6            wait 2–6 seconds before liking (human-like)
 *   .statuslike types image video    which statuses get a like (text / audio / all)
 *   .statuslike only add 9477xxxxxxx like ONLY these people  (only del / clear)
 *   .statuslike skip add 9477xxxxxxx never like these people (skip del / clear)
 *   .statuslike limit 150            max likes per day (0 = unlimited)
 *   .statuslike age 360              ignore statuses older than N minutes
 *   .statuslike quiet 23-6           no likes between 23:00 and 06:00 (quiet off)
 *   .statuslike stats | resetstats   likes today / total / last / skipped
 *   .statuslike default              back to the default options
 */

const mongoose = require('mongoose');
const config = require('../config');
const { cmd } = require('../command');
const lib = require('../lib/statuslike');

const UserSettings = mongoose.models.UserSettings || mongoose.model('UserSettings', new mongoose.Schema({
    jid: { type: String, unique: true },
    AUTO_LIKE_STATUS: { type: Boolean, default: true },
    STATUSLIKE_CFG: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { strict: false }));

// ───────────────────────── fonts ─────────────────────────
const SC = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
const sc = (t) => String(t).replace(/[a-z]/gi, (c) => SC[c.toLowerCase()]);
const bd = (t) => String(t).replace(/[A-Za-z0-9]/g, (c) => {
    const n = c.charCodeAt(0);
    if (n >= 65 && n <= 90) return String.fromCodePoint(0x1D5D4 + n - 65);
    if (n >= 97 && n <= 122) return String.fromCodePoint(0x1D5EE + n - 97);
    return String.fromCodePoint(0x1D7EC + n - 48);
});
const FOOT = `> ${sc('owner by isanka malith')}`;
const box = (title, rows) => `╭━━━〔 ${title} 〕━━━⬣\n┃\n${rows.map((r) => (r === '' ? '┃' : `┃ ${r}`)).join('\n')}\n┃\n╰━━━━━━━━━━━━━━━━━━⬣\n\n${FOOT}`;

// ───────────────────────── helpers ─────────────────────────
const digits = (j) => String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
const jidOf = (n) => digits(n) + '@s.whatsapp.net';

async function load(botNumber2) {
    const row = await UserSettings.findOne({ jid: jidOf(botNumber2) }).lean();
    return { row: row || {}, cfg: lib.getCfg(row || {}), on: !row || row.AUTO_LIKE_STATUS !== false };
}
async function save(botNumber2, patch, extra = {}) {
    const jid = jidOf(botNumber2);
    const row = await UserSettings.findOne({ jid }).lean();
    const merged = lib.normalize({ ...((row && row.STATUSLIKE_CFG) || {}), ...patch });
    await UserSettings.findOneAndUpdate({ jid }, { $set: { STATUSLIKE_CFG: merged, ...extra } }, { upsert: true });
    if (global.settingsCache) global.settingsCache.del(jid);   // pair.js settings cache invalidate
    return merged;
}

const seg = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
function parseEmojis(text) {
    const out = [];
    if (seg) {
        for (const { segment } of seg.segment(String(text))) if (/\p{Extended_Pictographic}/u.test(segment)) out.push(segment);
    } else {
        out.push(...(String(text).match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*/gu) || []));
    }
    return [...new Set(out)].slice(0, 12);
}

// 0771234567 -> 94771234567 (Sri Lanka local format), everything else is used as typed
function parseNumbers(tokens) {
    const out = [];
    for (const t of tokens) {
        let d = digits(t);
        if (/^0\d{9}$/.test(d)) d = '94' + d.slice(1);
        if (d.length >= 7 && d.length <= 15) out.push(d);
    }
    return [...new Set(out)];
}

const ago = (ts) => {
    const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.round(s / 60)}m ago`;
    return `${Math.round(s / 3600)}h ago`;
};
const listText = (a) => (a.length ? (a.length > 6 ? `${a.slice(0, 6).map((n) => '+' + n).join(', ')} … (${a.length})` : a.map((n) => '+' + n).join(', ')) : null);

function panel(on, cfg, row, p) {
    const hide = !!row.STATUS_HIDE_VIEW;
    return box(`💚 ${bd('STATUS LIKE')}`, [
        `⚡ ${sc('status')} : ${on ? '🟢 *ON*' : '🔴 *OFF*'}${hide ? '  _(hide view is ON → likes paused)_' : ''}`,
        `😍 ${sc('emoji')} : ${cfg.emojis.join(' ')}  _(${cfg.pick})_`,
        `⏱️ ${sc('delay')} : *${cfg.delayMin}–${cfg.delayMax}s*`,
        `🎞️ ${sc('types')} : *${cfg.types.length === lib.TYPES.length ? 'all' : cfg.types.join(', ')}*`,
        `👥 ${sc('only')} : ${listText(cfg.only) || '*everyone*'}`,
        `🚫 ${sc('skip')} : ${listText(cfg.skip) || '*none*'}`,
        `📊 ${sc('daily limit')} : *${cfg.dailyLimit ? cfg.dailyLimit + ' / day' : 'unlimited'}*`,
        `🕒 ${sc('max age')} : *${cfg.maxAgeMin >= 60 ? (cfg.maxAgeMin / 60).toFixed(cfg.maxAgeMin % 60 ? 1 : 0) + 'h' : cfg.maxAgeMin + 'm'}*`,
        `🌙 ${sc('quiet hours')} : *${cfg.quiet ? cfg.quiet.replace('-', ':00 → ') + ':00' : 'off'}*`,
        '',
        `${sc('help')} : *${p}statuslike help*   ${sc('stats')} : *${p}statuslike stats*`
    ]);
}

function help(p) {
    const c = (x, d) => `*${p}statuslike ${x}*\n┃    ${sc(d)}`;
    return box(`💚 ${bd('STATUS LIKE')} · ${bd('HELP')}`, [
        c('on | off', 'turn auto status like on / off'),
        c('emoji 💚 🔥 😍', 'emoji list · emoji reset'),
        c('pick random | order', 'random or one after another'),
        c('delay 2 6', 'wait 2-6 seconds before liking'),
        c('types image video', 'text / audio / all'),
        c('only add 9477xxxxxxx', 'like only these · only del · only clear'),
        c('skip add 9477xxxxxxx', 'never like these · skip del · skip clear'),
        c('limit 150', 'max likes per day · 0 = unlimited'),
        c('age 360', 'ignore statuses older than N minutes'),
        c('quiet 23-6', 'no likes at night · quiet off'),
        c('stats', 'likes today / total · resetstats'),
        c('default', 'back to default options')
    ]);
}

function statsText(key, cfg) {
    const s = lib.getStats(key, cfg.tz);
    const sk = Object.entries(s.skipped).map(([k, v]) => `${k} ${v}`).join(' · ') || '—';
    return box(`📊 ${bd('LIKE STATS')}`, [
        `💚 ${sc('today')} : *${s.today}*${cfg.dailyLimit ? ` / ${cfg.dailyLimit}` : ''}`,
        `🧮 ${sc('since restart')} : *${s.total}*`,
        `🕘 ${sc('last')} : ${s.last ? `${s.last.emoji} → +${s.last.poster} (${s.last.type}) · ${ago(s.last.at)}` : '—'}`,
        `⏭️ ${sc('skipped today')} : ${sk}`,
        `📥 ${sc('statuses received')} : *${s.seen}*${s.lastSeen ? ` · ${sc('last')} ${ago(s.lastSeen.at)}` : ''}`,
        `⚠️ ${sc('failed likes')} : *${s.failed}*${s.lastError ? `\n┃    _${s.lastError.msg}_ · ${ago(s.lastError.at)}` : ''}`,
        '',
        `_${sc('counters are kept in memory and reset on restart')}_`
    ]);
}

// ───────────────────────── command ─────────────────────────
cmd({
    pattern: 'statuslike',
    alias: ['slike', 'autostatuslike'],
    react: '💚',
    desc: 'Auto status like — emojis, delay, filters, daily limit',
    category: 'owner',
    filename: __filename
}, async (conn, mek, m, c) => {
    const { from, args = [], q = '', isOwner, isMe, botNumber2 } = c;
    const p = c.prefix || config.PREFIX || '.';
    const reply = (t) => conn.sendMessage(from, { text: String(t) }, { quoted: mek });
    try {
        if (!isOwner && !isMe) return reply('❌ *Only the bot owner can use this command.*');

        const sub = String(args[0] || '').toLowerCase();
        const rest = args.slice(1);
        const key = digits(botNumber2);
        const { row, cfg, on } = await load(botNumber2);

        if (!sub || sub === 'status' || sub === 'info' || sub === 'panel') return reply(panel(on, cfg, row, p));
        if (sub === 'help' || sub === 'menu') return reply(help(p));
        if (sub === 'stats' || sub === 'stat') return reply(statsText(key, cfg));
        if (sub === 'resetstats') { lib.resetStats(key); return reply('✅ ' + sc('counters cleared')); }

        if (sub === 'on' || sub === 'off') {
            const turnOn = sub === 'on';
            await save(botNumber2, {}, { AUTO_LIKE_STATUS: turnOn });
            return reply(turnOn
                ? `🟢 *Auto Status Like ON*\n\n${sc('every new status gets')} ${cfg.emojis.join(' ')}${row.STATUS_HIDE_VIEW ? `\n\n⚠️ _${sc('hide status view is on, so likes stay paused until you turn it off')} (${p}statushide off)_` : ''}`
                : '🔴 *Auto Status Like OFF*');
        }

        if (sub === 'emoji' || sub === 'emojis') {
            if (['reset', 'default'].includes(String(rest[0] || '').toLowerCase())) {
                const n = await save(botNumber2, { emojis: lib.DEFAULTS.emojis });
                return reply(`✅ ${sc('emoji')} : ${n.emojis.join(' ')}`);
            }
            const list = parseEmojis(rest.join(' '));
            if (!list.length) return reply(`❌ ${sc('send some emojis')}\n${sc('example')} : *${p}statuslike emoji 💚 🔥 😍*`);
            const n = await save(botNumber2, { emojis: list });
            return reply(`✅ ${sc('emoji list')} : ${n.emojis.join(' ')}\n_${n.pick === 'random' ? sc('picked randomly for every status') : sc('used one after another')}_`);
        }

        if (sub === 'pick' || sub === 'mode') {
            const v = String(rest[0] || '').toLowerCase();
            if (!['random', 'order'].includes(v)) return reply(`❌ ${sc('use')} : *${p}statuslike pick random* | *order*`);
            await save(botNumber2, { pick: v });
            return reply(`✅ ${sc('pick')} : *${v}*`);
        }

        if (sub === 'delay') {
            const a = Number(rest[0]), b = rest[1] === undefined ? a : Number(rest[1]);
            if (!Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0) return reply(`❌ ${sc('use')} : *${p}statuslike delay 2 6*  _(${sc('seconds')})_`);
            const n = await save(botNumber2, { delayMin: Math.min(a, b), delayMax: Math.max(a, b) });
            return reply(`✅ ${sc('delay')} : *${n.delayMin}–${n.delayMax}s*`);
        }

        if (sub === 'types' || sub === 'type') {
            const t = rest.map((x) => x.toLowerCase().replace(/s$/, '')).filter(Boolean);
            if (!t.length) return reply(`❌ ${sc('use')} : *${p}statuslike types image video text audio* | *all*`);
            const list = t.includes('all') ? lib.TYPES.slice() : [...new Set(t.filter((x) => lib.TYPES.includes(x)))];
            if (!list.length) return reply(`❌ ${sc('valid types')} : image, video, text, audio, all`);
            const n = await save(botNumber2, { types: list });
            return reply(`✅ ${sc('types')} : *${n.types.length === lib.TYPES.length ? 'all' : n.types.join(', ')}*`);
        }

        if (sub === 'only' || sub === 'skip') {
            const op = String(rest[0] || '').toLowerCase();
            const cur = cfg[sub];
            const label = sub === 'only' ? sc('only these people') : sc('skipped people');
            if (!op || op === 'list') return reply(`📋 *${label}*\n${cur.length ? cur.map((n) => '• +' + n).join('\n') : '—'}`);
            if (op === 'clear' || op === 'off') { await save(botNumber2, { [sub]: [] }); return reply(`✅ ${label} : ${sc('cleared')}`); }
            const nums = parseNumbers(rest.slice(op === 'add' || op === 'del' || op === 'remove' ? 1 : 0));
            if (!nums.length) return reply(`❌ ${sc('send a number')}\n${sc('example')} : *${p}statuslike ${sub} add 94771234567*`);
            const next = (op === 'del' || op === 'remove')
                ? cur.filter((x) => !nums.includes(x))
                : [...new Set([...cur, ...nums])];
            const n = await save(botNumber2, { [sub]: next });
            return reply(`✅ ${label} : *${n[sub].length}*\n${n[sub].slice(0, 15).map((x) => '• +' + x).join('\n') || '—'}${sub === 'only' && n.only.length ? `\n\n_${sc('only these people get a like now')}_` : ''}`);
        }

        if (sub === 'limit') {
            const v = Number(rest[0]);
            if (!Number.isFinite(v) || v < 0) return reply(`❌ ${sc('use')} : *${p}statuslike limit 150*  _(0 = ${sc('unlimited')})_`);
            const n = await save(botNumber2, { dailyLimit: v });
            return reply(`✅ ${sc('daily limit')} : *${n.dailyLimit ? n.dailyLimit + ' likes / day' : 'unlimited'}*`);
        }

        if (sub === 'age') {
            const v = Number(rest[0]);
            if (!Number.isFinite(v) || v < 1) return reply(`❌ ${sc('use')} : *${p}statuslike age 360*  _(${sc('minutes')})_`);
            const n = await save(botNumber2, { maxAgeMin: v });
            return reply(`✅ ${sc('max age')} : *${n.maxAgeMin} min*`);
        }

        if (sub === 'quiet') {
            const v = String(rest[0] || '').toLowerCase();
            if (v === 'off' || v === '0') { await save(botNumber2, { quiet: '' }); return reply(`✅ ${sc('quiet hours')} : *off*`); }
            if (!/^\d{1,2}-\d{1,2}$/.test(v) || v.split('-').some((x) => Number(x) > 23)) return reply(`❌ ${sc('use')} : *${p}statuslike quiet 23-6*  _(${sc('hours 0-23')})_ · *quiet off*`);
            const n = await save(botNumber2, { quiet: v });
            return reply(`✅ ${sc('quiet hours')} : *${n.quiet.replace('-', ':00 → ')}:00*  _(${n.tz})_`);
        }

        if (sub === 'default' || sub === 'reset') {
            await save(botNumber2, { ...lib.DEFAULTS, only: [], skip: [] });
            return reply(`✅ ${sc('options reset to default')}`);
        }

        return reply(help(p));
    } catch (e) {
        console.error('[statuslike] error:', e);
        return reply(`❌ ${sc('error')} : ${e && e.message ? e.message : e}`);
    }
});
