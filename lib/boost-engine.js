// lib/boost-engine.js
// ─────────────────────────────────────────────────────────────────────────────
// Runs a boost with the connected bot sessions (global.activeSockets):
//   follow   → sock.newsletterFollow(jid)
//   react    → sock.newsletterReactMessage(jid, postId, emoji)
//   poll     → lib/channel-poll.js votePoll()
//   question → feature-detected (depends on the baileys fork, see QUESTION_METHODS)
//
// Every run: shuffled sessions, small batches, random delay (looks natural and is
// gentler on WhatsApp), per-call timeout, sessions that opted out are skipped,
// and a session never repeats the same action on the same post.
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const gems = require('./gems');
let chPoll = null;
try { chPoll = require('./channel-poll'); } catch (_) {}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const BATCH = parseInt(process.env.BOOST_BATCH, 10) || 4;
// 🛡️ gentler pacing (WhatsApp flags many accounts doing the same action in the same second -> logged out / banned)
const JIT_MIN = parseInt(process.env.BOOST_JITTER_MIN, 10) || 1000;
const JIT_MAX = parseInt(process.env.BOOST_JITTER_MAX, 10) || 6000;
const GAP_MIN = parseInt(process.env.BOOST_GAP_MIN, 10) || 4000;
const GAP_MAX = parseInt(process.env.BOOST_GAP_MAX, 10) || 10000;
const QUESTION_METHODS = ['newsletterRespondQuestion', 'newsletterQuestionReply', 'respondChannelQuestion', 'newsletterReplyQuestion'];

// ── link parsing (strict) ────────────────────────────────────────────────────
// https://whatsapp.com/channel/<code>            → channel
// https://whatsapp.com/channel/<code>/<postId>   → channel post
function parseLink(text) {
    const m = String(text || '').match(/https?:\/\/(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9_-]{10,40})(?:\/(\d{1,12}))?/i);
    if (!m) return null;
    return { code: m[1], postId: m[2] || null };
}

function pool() {
    const all = global.activeSockets || {};
    return Object.entries(all).filter(([sid, s]) => s && s.user && !gems.isOptedOut(sid));
}
const has = (s, fn) => typeof s[fn] === 'function';

// ── question / comment on a channel post ─────────────────────────────────────
// 1) native helper of the baileys fork (if any)  2) generic fallback: relay a
// QuestionResponseMessage (needs a proto that knows it + sock.relayMessage)
let _protoQ = null;
try { _protoQ = require('@whiskeysockets/baileys').proto; } catch (_) {}
const PROTO_Q = !!(_protoQ && _protoQ.Message && ('questionResponseMessage' in _protoQ.Message.prototype));
// the fork may name its question method differently -> look for it on the socket (cached per socket)
const Q_NAME_RE = /(question.*(respond|reply|answer|send|comment))|((respond|reply|answer|comment).*question)/i;
function questionFn(s) {
    if (s._qFn !== undefined) return s._qFn;
    let found = QUESTION_METHODS.find(f => has(s, f)) || null;
    if (!found) {
        for (let o = s; o && o !== Object.prototype && !found; o = Object.getPrototypeOf(o)) {
            for (const k of Object.getOwnPropertyNames(o)) { try { if (typeof s[k] === 'function' && Q_NAME_RE.test(k)) { found = k; break; } } catch (_) {} }
        }
    }
    s._qFn = found;
    return found;
}
const canQuestion = (s) => !!questionFn(s) || (PROTO_Q && has(s, 'relayMessage')) || has(s, 'sendMessage');

async function sendQuestion(s, jid, postId, text) {
    // @dnuzi/baileys: sock.sendMessage(newsletterJid, { comment, parentMessageKey })
    if (has(s, 'sendMessage') && s._dnuziComment !== false) {
        const qid = (chPoll && chPoll.getMsgId(jid, String(postId))) || String(postId);
        try {
            return await s.sendMessage(jid, {
                comment: text,
                parentMessageKey: { remoteJid: jid, fromMe: false, id: qid, server_id: String(postId) }
            });
        } catch (e0) {
            console.log('[BOOST] dnuzi comment failed, trying fallbacks:', e0 && e0.message);
            if (/not (supported|implemented)|unknown|invalid message/i.test(String(e0 && e0.message))) s._dnuziComment = false;
        }
    }
    const fn = questionFn(s);
    if (fn) {
        try { return await s[fn](jid, String(postId), text); }
        catch (e1) {
            // 2nd call shape (same style as voteChannelPoll(target, value, { serverId }))
            try { return await s[fn](jid, text, { serverId: String(postId) }); }
            catch (e2) { throw e2 && e2.message ? e2 : e1; }
        }
    }
    if (!PROTO_Q || !has(s, 'relayMessage')) throw new Error('question not supported by this baileys build');
    const id = '3EB0' + require('crypto').randomBytes(9).toString('hex').toUpperCase();
    // a questionResponse points at the question's MESSAGE id (not the numeric server id)
    const qid = (chPoll && chPoll.getMsgId(jid, String(postId))) || String(postId);
    return s.relayMessage(jid, {
        questionResponseMessage: {
            key: { remoteJid: jid, id: qid, fromMe: false },
            text
        }
    }, { messageId: id, additionalAttributes: { server_id: String(postId) } });
}

function capabilities() {
    const p = pool();
    const count = (fn) => p.filter(([, s]) => has(s, fn)).length;
    return {
        sessions: p.length,
        follow: count('newsletterFollow'),
        react: count('newsletterReactMessage'),
        poll: p.filter(([, s]) => has(s, 'voteChannelPoll') || has(s, 'newsletterVotePoll') || has(s, 'query')).length,
        question: p.filter(([, s]) => canQuestion(s)).length
    };
}

/** resolve channel invite code → { jid, name, subscribers } using any live session */
async function resolveChannel(code) {
    for (const [, s] of pool()) {
        if (!has(s, 'newsletterMetadata')) continue;
        try {
            const meta = await withTimeout(s.newsletterMetadata('invite', code), 12000);
            if (meta && meta.id && /@newsletter$/.test(meta.id)) {
                return {
                    jid: meta.id,
                    name: (meta.thread_metadata && meta.thread_metadata.name && meta.thread_metadata.name.text) || meta.name || 'Channel',
                    subscribers: Number((meta.thread_metadata && meta.thread_metadata.subscribers_count) || meta.subscribers || 0) || 0
                };
            }
        } catch (_) { /* try next session */ }
    }
    return null;
}

function splitEmojis(input) {
    const out = [];
    const txt = String(input || '');
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        for (const s of new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(txt)) {
            const g = s.segment.trim();
            if (g && /\p{Extended_Pictographic}/u.test(g)) out.push(g);
        }
    }
    return [...new Set(out)].slice(0, 8);
}

let _proto = null;
try { _proto = require('@whiskeysockets/baileys').proto; } catch (_) {}
function walk(node, fn) {
    if (!node || typeof node !== 'object') return;
    fn(node);
    if (Array.isArray(node.content)) node.content.forEach(c => walk(c, fn));
}

/** poll options: from cache (live posts) or by fetching the channel's recent posts */
async function resolvePoll(jid, postId) {
    if (!chPoll) return null;
    const cached = chPoll.getPoll(jid, String(postId));
    if (cached) return cached;
    for (const [, s] of pool()) {
        if (typeof s.newsletterFetchMessages !== 'function') continue;
        let res;
        try { res = await withTimeout(s.newsletterFetchMessages('jid', jid, 50), 15000); } catch (_) { continue; }
        let found = null;
        const tryMsg = (m) => { if (!found && m) { const p = chPoll.extractPoll(m.message ? m : { message: m }); if (p) found = p; } };
        if (Array.isArray(res)) {
            for (const it of res) {
                const sid = it && (it.server_id || it.newsletterServerId || (it.key && it.key.server_id) || (it.attrs && it.attrs.server_id));
                if (String(sid) === String(postId)) tryMsg(it);
            }
        }
        walk(res, (n) => {
            if (found || n.tag !== 'message' || !n.attrs || String(n.attrs.server_id) !== String(postId) || !Array.isArray(n.content)) return;
            const pt = n.content.find(c => c && c.tag === 'plaintext' && c.content);
            if (!pt || !_proto) return;
            try { tryMsg({ message: _proto.Message.decode(Buffer.from(pt.content)) }); } catch (_) {}
        });
        if (found) { chPoll.rememberPoll(jid, String(postId), found); return found; }
    }
    return null;
}

// A session must FOLLOW the channel before WhatsApp counts its poll vote / reply.
async function ensureFollow(s, jid) {
    s._boostFollowed = s._boostFollowed || new Set();
    if (s._boostFollowed.has(jid)) return;
    if (has(s, 'newsletterFollow')) {
        try { await withTimeout(s.newsletterFollow(jid), 12000); await sleep(rand(400, 900)); }
        catch (e) { if (!/already|subscribed|409/i.test(String(e && e.message))) console.log('[BOOST] follow-before-action:', e && e.message); }
    }
    s._boostFollowed.add(jid);
}

const usedKeys = new Map();   // key -> Set(sessionId)
function used(key) {
    let s = usedKeys.get(key);
    if (!s) {
        if (usedKeys.size > 400) usedKeys.delete(usedKeys.keys().next().value);
        s = new Set(); usedKeys.set(key, s);
    }
    return s;
}

/**
 * kind: follow | react | poll | question
 * opts: { jid, postId, count, emojis[], choice, texts[] }
 * returns { requested, ok, failed, skipped, errors }
 */
async function run(kind, opts) {
    const fnNeed = {
        follow: ['newsletterFollow'], react: ['newsletterReactMessage'],
        poll: [], question: []
    }[kind];
    let sess = pool().filter(([, s]) => kind === 'question' ? canQuestion(s) : (!fnNeed.length || fnNeed.some(f => has(s, f))));

    const key = `${kind}:${opts.jid}:${opts.postId || ''}`;
    const done = used(key);
    const totalOnline = sess.length;
    sess = sess.filter(([sid]) => !done.has(sid));
    const alreadyUsed = totalOnline - sess.length;
    for (let i = sess.length - 1; i > 0; i--) { const j = rand(0, i); [sess[i], sess[j]] = [sess[j], sess[i]]; }
    const want = opts.noCap ? Math.max(1, opts.count || 1) : Math.min(Math.max(1, opts.count || 1), gems.CONFIG.SIZE[kind]);
    sess = sess.slice(0, want);

    const res = { requested: sess.length, ok: 0, failed: 0, skipped: 0, errors: {}, totalOnline, alreadyUsed };
    if (!sess.length) return res;

    let poll = null, pollNames = null;
    if (kind === 'poll') {
        poll = await resolvePoll(opts.jid, opts.postId);
        if (poll) {
            pollNames = chPoll.pickOptions(poll, opts.choice || 'random');
            if (!pollNames.length) return { ...res, badOption: true, pollOptions: poll.options };
        }
    }

    const fail = (e) => {
        res.failed++;
        const k = String((e && e.message) || 'error').slice(0, 100);
        res.errors[k] = (res.errors[k] || 0) + 1;
    };

    for (let i = 0; i < sess.length; i += BATCH) {
        await Promise.all(sess.slice(i, i + BATCH).map(async ([sid, s], idx) => {
            await sleep(rand(JIT_MIN, JIT_MAX) + idx * 500);
            try {
                if (kind === 'follow') {
                    await withTimeout(s.newsletterFollow(opts.jid), 15000);
                } else if (kind === 'react') {
                    const emoji = opts.emojis[rand(0, opts.emojis.length - 1)];
                    await withTimeout(s.newsletterReactMessage(opts.jid, String(opts.postId), emoji), 15000);
                } else if (kind === 'poll') {
                    let names = pollNames;
                    if (!names) {
                        if (!opts.choice || opts.choice === 'random') throw new Error('poll options unknown — type the option exactly');
                        names = [String(opts.choice)];
                    } else if (poll && poll.options && poll.options.length > 1 && (!opts.choice || opts.choice === 'random')) {
                        names = chPoll.pickOptions(poll, 'random');    // each session picks its own
                    }
                    await ensureFollow(s, opts.jid);
                    let ack;
                    if (has(s, 'voteChannelPoll')) {
                        // native method of the baileys fork (same call the ASTA bot uses): option text, or a 1-based number when the poll is unknown
                        const arr = names.map(n => (!poll && /^\d+$/.test(String(n))) ? Number(n) : n);
                        try { ack = await withTimeout(s.voteChannelPoll(opts.jid, arr, { serverId: String(opts.postId) }), 20000); }
                        catch (e1) {
                            if (/already|voted|timeout/i.test(String(e1 && e1.message))) throw e1;
                            console.log('[BOOST] native vote failed, trying raw vote:', e1 && e1.message);
                            ack = await withTimeout(chPoll.votePoll(s, opts.jid, opts.postId, names), 20000);
                        }
                    } else {
                        ack = await withTimeout(chPoll.votePoll(s, opts.jid, opts.postId, names), 20000);
                    }
                    console.log(`[BOOST] poll vote ${sid} -> ${JSON.stringify(names)} ack=${JSON.stringify(ack && ack.attrs || ack || null).slice(0, 200)}`);
                } else if (kind === 'question') {
                    const text = opts.texts[rand(0, opts.texts.length - 1)];
                    await ensureFollow(s, opts.jid);
                    const ack = await withTimeout(sendQuestion(s, opts.jid, opts.postId, text), 20000);
                    console.log(`[BOOST] question ${sid} ok ack=${JSON.stringify(ack && ack.attrs || ack || null).slice(0, 200)}`);
                }
                done.add(sid);
                res.ok++;
            } catch (e) {
                if (/already voted/i.test(e && e.message)) { done.add(sid); res.skipped++; }
                else fail(e);
            }
        }));
        if (i + BATCH < sess.length) await sleep(rand(GAP_MIN, GAP_MAX));
    }
    return res;
}

module.exports = { resolvePoll, parseLink, resolveChannel, splitEmojis, run, capabilities, pool, QUESTION_METHODS };
