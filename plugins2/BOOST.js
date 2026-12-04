// plugins2/BOOST.js
// ─────────────────────────────────────────────────────────────────────────────
// 🚀 WhatsApp CHANNEL BOOST  (paid with 💎 gems)
//
//   .boost                         → menu (buttons)
//   .gems                          → your gem balance (+ last transactions)
//   .bfollow   <channel link> [n]  → follow boost            (💎 paid)
//   .breact    <post link> [count] [emojis] → reaction boost (free · web API · 5 uses / day / user)
//   .bpoll     <poll link> [option]→ poll vote boost         (free, limited / day / channel)
//   .bok <token> / .bno <token>    → confirm / cancel a paid order (buttons do this)
//   .boostpool on|off              → (session owner) join / leave the boost pool
//
//   Platform owner only (silent for everyone else):
//   .gemadd <number> <amount>   .gemtake <number> <amount>   .gembal <number>   .boostcaps
//   (gems can also be given from the web panel:  /gems  — see lib/gem-admin.js)
//
// Prices / limits: lib/gems.js CONFIG (or env BOOST_COST_FOLLOW, BOOST_LIMIT_REACT …)
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const { cmd } = require('../command');
const config = require('../config');
const gems = require('../lib/gems');
const engine = require('../lib/boost-engine');
const reactApi = require('../lib/react-api');
require('../lib/autoboost');   // retires the old Auto Boost records once (see lib/autoboost.js)

const { CONFIG: C, digits, fmtLeft } = gems;

const KINDS = {
    follow:   { icon: '👥', name: 'Follow Boost',   paid: true  },
    react:    { icon: '😍', name: 'React Boost',    paid: false },
    poll:     { icon: '🗳️', name: 'Poll Vote Boost', paid: false }
};
const DEFAULT_EMOJIS = ['❤️', '🔥', '😍', '👏', '💯'];

// ── helpers ──────────────────────────────────────────────────────────────────
function isPlatformOwner(n) {
    n = digits(n);
    if (!n) return false;
    const allowed = [digits(config.OWNER_NUMBER), digits(config.OWNER_LID),
        ...String(process.env.ADMIN_NUMBERS || '').split(',').map(digits)].filter(Boolean);
    return allowed.includes(n);
}

/** who is REALLY sending — from the WhatsApp message key, never from typed text */
async function whoIs(sock, mek) {
    const raw = mek.key.fromMe
        ? String(sock.user.id).split(':')[0]
        : String(mek.key.participant || mek.key.remoteJid || '');
    if (raw.endsWith('@lid')) {
        try {
            const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(raw);
            if (pn) return digits(String(pn).split('@')[0].split(':')[0]);
        } catch (_) {}
    }
    return digits(raw.split('@')[0].split(':')[0]);
}

/** 🎁 first time this number touches the boost system → 500 free gems (once). Tells the user. */
async function welcome(num, reply) {
    try {
        const g = await gems.ensureWelcome(num);
        if (g > 0) await reply(`🎁 *Welcome to ZETA BOOST!*\n\nYou received *${g}* free 💎 gems.\nType *.boost* to see what you can do with them.`);
        return g;
    } catch (_) { return 0; }
}

let _sendInteractive;
function interactive() {
    if (_sendInteractive !== undefined) return _sendInteractive;
    try { _sendInteractive = require('../lib/buttons').sendInteractive || null; } catch (_) { _sendInteractive = null; }
    return _sendInteractive;
}
async function sendButtons(sock, from, mek, reply, { text, footer, buttons }) {
    // real buttons (lib/buttons.js -> lib/dnuzi-compat.js). If they cannot be sent, plain text with the commands to type.
    const alt = (buttons || []).filter(b => b.type === 'reply').map(b => `• ${b.text}  →  *${b.id}*`).join('\n');
    const rows = (buttons || []).filter(b => b.type === 'list').flatMap(b => (b.sections || []).flatMap(sec => sec.rows || []))
        .map(r => `• ${r.title}  →  *${r.id}*`).join('\n');
    const plain = `${text}${rows ? `\n\n${rows}` : ''}${alt ? `\n\n${alt}` : ''}${footer ? `\n\n_${footer}_` : ''}`;
    const send = interactive();
    if (send && (buttons || []).length) {
        try { return await send(sock, from, { text: stylize(text), footer, buttons }, mek); }
        catch (e) { console.log('[BOOST] buttons failed -> text:', e && e.message); }
    }
    return reply(plain);
}


// ── bold font for everything the bot users read ──────────────────────────────
// WhatsApp *bold* segments become a real bold font (𝗟𝗶𝗸𝗲 𝘁𝗵𝗶𝘀). Segments that hold a command / link / id
// (start with the prefix, or contain . / : @ _) stay normal so they can still be copied and typed.
const _bold = (t) => [...t].map((ch) => {
    const c = ch.codePointAt(0);
    if (c >= 65 && c <= 90) return String.fromCodePoint(0x1d5d4 + c - 65);
    if (c >= 97 && c <= 122) return String.fromCodePoint(0x1d5ee + c - 97);
    if (c >= 48 && c <= 57) return String.fromCodePoint(0x1d7ec + c - 48);
    return ch;
}).join('');
function stylize(text) {
    if (typeof text !== 'string') return text;
    const prefix = String(config.PREFIX || '.');
    return text.replace(/\*([^*\n]{1,80})\*/g, (all, inner) => {
        if (/[.\/:@_#]/.test(inner.replace(/:\s*$/, '')) || inner.startsWith(prefix)) return all;
        return _bold(inner);
    });
}
const wrapCtx = (ctx) => ({ ...ctx, reply: (t, ...a) => ctx.reply(stylize(t), ...a) });

// real error text for the chat (so the user sees WHY a boost failed, not just "Error")
function errText(e) {
    let m = String((e && (e.message || e.error || e)) || 'unknown error');
    const code = e && ((e.output && e.output.statusCode) || e.statusCode || e.code || (e.data && e.data.code));
    if (code && !m.includes(String(code))) m += ` (code ${code})`;
    return m.replace(/\s+/g, ' ').slice(0, 220);
}
// any crash in a command handler is sent to the chat instead of disappearing
const guard = (fn) => async (sock, mek, m, ctx0) => {
    const ctx = wrapCtx(ctx0);
    try { return await fn(sock, mek, m, ctx); }
    catch (e) {
        console.error('[BOOST] command error:', e);
        try { return await ctx.reply(`❌ *Error:* ${errText(e)}`); } catch (_) {}
    }
};

const priceLine = (k) => (C.COST[k] > 0 ? `${C.COST[k]} 💎 / boost`
    : k === 'react' ? `FREE · ${C.REACT.USER_DAILY} uses / day per user`
    : `FREE · max ${C.DAILY_LIMIT[k]} boosts / day / channel`);

function usage(prefix, kind) {
    const k = KINDS[kind];
    const lines = {
        follow:   `${prefix}bfollow https://whatsapp.com/channel/XXXXXXXX [count]`,
        react:    `${prefix}breact https://whatsapp.com/channel/XXXXXXXX/123 [count] [❤️ 🔥 😍]  (max ${reactApi.MAX_EMOJIS} emojis)`,
        poll:     `${prefix}bpoll https://whatsapp.com/channel/XXXXXXXX/123 [option text | number | random]`
    };
    const size = kind === 'react' ? `🔢 up to ${C.REACT.MAX_COUNT} reactions per use (default ${C.REACT.DEFAULT_COUNT})` : `👥 up to ${C.SIZE[kind]} accounts per boost`;
    return `${k.icon} *${k.name}*\n💰 ${priceLine(kind)}\n${size}\n\n*Use:*\n${lines[kind]}`;
}

function parseArgs(q) {
    const link = engine.parseLink(q);
    const rest = link ? String(q).replace(/https?:\/\/\S+/i, '').trim() : '';
    return { link, rest };
}

async function preflight(kind, link, needPost) {
    if (!link) return { err: 'Send a valid WhatsApp *channel link*.' };
    if (needPost && !link.postId) return { err: 'This boost needs a *post link* (ends with /123). Open the post → share → copy link.' };
    const caps = engine.capabilities();
    if (!caps.sessions) return { err: 'No bot sessions are online right now. Try again later.' };
    if (!caps[kind]) return { err: `${KINDS[kind].name} is not supported by the installed WhatsApp library on this server. No gems were charged.` };
    const ch = await engine.resolveChannel(link.code);
    if (!ch) return { err: 'Could not find that channel. Check the link.' };
    return { ch, caps };
}

// ── execute (shared by free kinds and confirmed paid orders) ─────────────────
async function execute(sock, from, mek, reply, num, order) {
    const { kind, jid, postId, count } = order;
    const cost = C.COST[kind];
    let slotScope = null, charged = false, userSlot = false;

    try {
        // 1) per-user daily cap
        const u = await gems.claimSlot(`user:${num}`, 'orders', C.USER_DAILY_ORDERS);
        if (!u.ok) return reply(`⛔ Daily order limit reached. Unlocks in *${fmtLeft(u.unlockAt - Date.now())}*.`);
        userSlot = true;

        // 2) per-channel daily limit (free kinds)
        if (C.DAILY_LIMIT[kind]) {
            const s = await gems.claimSlot(jid, kind, C.DAILY_LIMIT[kind]);
            if (!s.ok) {
                await gems.releaseSlot(`user:${num}`, 'orders'); userSlot = false;
                return reply(`🔒 *${KINDS[kind].name}* is locked for this channel today (${C.DAILY_LIMIT[kind]}/${C.DAILY_LIMIT[kind]} used).\n⏳ Unlocks in *${fmtLeft(s.unlockAt - Date.now())}*.`);
            }
            slotScope = jid;
        }

        // 3) pay (atomic)
        if (cost > 0) {
            const left = await gems.spend(num, cost, `boost:${kind}:${jid}`);
            if (left === null) {
                if (slotScope) await gems.releaseSlot(slotScope, kind);
                await gems.releaseSlot(`user:${num}`, 'orders'); userSlot = false; slotScope = null;
                return reply(`💎 Not enough gems. Price: *${cost}*. Ask the admin to top up your gems.`);
            }
            charged = true;
        }

        await reply(`🚀 Boost started…  (${order.name})`);
        const r = await engine.run(kind, order);

        if (r.ok === 0) {
            if (charged) await gems.refund(num, cost, `refund:${kind}:${jid}`);
            if (slotScope) await gems.releaseSlot(slotScope, kind);
            await gems.releaseSlot(`user:${num}`, 'orders');
            if (r.badOption) {
                return reply(`❌ Option not found. Options:\n${(r.pollOptions || []).map((o, i) => `${i + 1}. ${o}`).join('\n')}`);
            }
            const why = Object.entries(r.errors).map(([k, v]) => `• ${k} ×${v}`).join('\n');
            return reply(`❌ Boost failed — nothing was delivered${charged ? ', gems refunded 💎' : ''}.${why ? `\n\n${why}` : ''}${r.requested === 0 ? (r.totalOnline ? `\n\nAll *${r.totalOnline}* online accounts that support this already boosted this post. Use a *different post*, or wait for more accounts to come online.` : '\n\nNo online account supports this action right now.') : ''}`);
        }

        await gems.logBoost({ number: num, kind, channel: jid, post: postId || '', requested: r.requested, ok: r.ok, failed: r.failed, cost: charged ? cost : 0 });
        const bal = await gems.balance(num);
        let msg = `✅ *${KINDS[kind].name} done*\n📢 ${order.name}\n🎯 Delivered: *${r.ok}* / ${r.requested}${r.failed ? `  (failed ${r.failed})` : ''}`;
        if (r.failed && r.errors && Object.keys(r.errors).length) msg += `\n⚠️ Failed reasons:\n${Object.entries(r.errors).map(([k, v]) => `• ${k} ×${v}`).join('\n')}`;
        if (cost > 0) msg += `\n💎 Spent: ${cost}  ·  Balance: *${bal}*`;
        if (slotScope) {
            const st = await gems.slotStatus(jid, kind, C.DAILY_LIMIT[kind]);
            msg += `\n📊 Channel today: ${st.used}/${C.DAILY_LIMIT[kind]}` + (st.left === 0 ? `  🔒 unlocks in ${fmtLeft(st.unlockAt - Date.now())}` : '');
        }
        return reply(msg);
    } catch (e) {
        console.error('[BOOST] execute error:', e);
        if (charged) await gems.refund(num, cost, `refund-error:${kind}`).catch(() => {});
        if (slotScope) await gems.releaseSlot(slotScope, kind).catch(() => {});
        if (userSlot) await gems.releaseSlot(`user:${num}`, 'orders').catch(() => {});
        return reply(`❌ *Boost error:* ${errText(e)}${charged ? '\n💎 Gems refunded.' : ''}`);
    }
}

// ── 🌐 REACT BOOST (web API, per-user daily limit) ────────────────────────────
// Reactions come from the API, never from the bot users' linked WhatsApp numbers.
async function handleReact(sock, mek, ctx) {
    const { reply, q, prefix = '.' } = ctx;
    const num = await whoIs(sock, mek);
    if (!num) return reply('❌ Could not identify your number.');
    await welcome(num, reply);

    const text = String(q || '');
    const post = reactApi.normalizePostLink(text);
    if (!post) return reply(usage(prefix, 'react'));

    // options after the link: [count] [emojis]
    const rest = text.replace(/https?:\/\/\S+/i, ' ');
    const numTok = rest.match(/(?:^|\s)(\d{1,6})(?=\s|$)/);
    let count = numTok ? parseInt(numTok[1], 10) : C.REACT.DEFAULT_COUNT;
    if (!Number.isInteger(count) || count < 1) count = C.REACT.DEFAULT_COUNT;
    if (count > C.REACT.MAX_COUNT) count = C.REACT.MAX_COUNT;
    let emojis = reactApi.splitEmojis(rest);
    if (!emojis.length) emojis = DEFAULT_EMOJIS.slice(0, 2);

    const lock = gems.lockUser(num);
    if (!lock.ok) return reply(lock.why === 'busy' ? '⏳ Your previous boost is still running.' : `⏳ Slow down — wait *${fmtLeft(lock.waitMs)}*.`);
    let ran = false, orderSlot = false, reactSlot = false;
    const unlimited = isPlatformOwner(num);
    try {
        // 1) overall per-user daily orders cap
        if (!unlimited) {
            const u = await gems.claimSlot(`user:${num}`, 'orders', C.USER_DAILY_ORDERS);
            if (!u.ok) return reply(`⛔ Daily order limit reached. Unlocks in *${fmtLeft(u.unlockAt - Date.now())}*.`);
            orderSlot = true;

            // 2) React Boost: 5 uses / user / 24h  (slot is claimed BEFORE the request → spamming cannot race past it)
            const r = await gems.claimSlot(`user:${num}`, 'react', C.REACT.USER_DAILY);
            if (!r.ok) {
                await gems.releaseSlot(`user:${num}`, 'orders'); orderSlot = false;
                return reply(`🔒 *React Boost* daily limit reached (${C.REACT.USER_DAILY}/${C.REACT.USER_DAILY}).\n⏳ Unlocks in *${fmtLeft(r.unlockAt - Date.now())}*.`);
            }
            reactSlot = true;
        }

        ran = true;
        await reply(`🚀 Sending reactions…`);
        const res = await reactApi.submitReacts(post.url, count, emojis);

        if (!res.ok) {
            // refund the daily use only when we are SURE nothing was sent
            if (res.definitelyNotSent) {
                if (reactSlot) await gems.releaseSlot(`user:${num}`, 'react');
                if (orderSlot) await gems.releaseSlot(`user:${num}`, 'orders');
                reactSlot = orderSlot = false;
            }
            return reply(`❌ ${res.error}${res.definitelyNotSent ? '\n\nYour daily use was not counted.' : ''}`);
        }

        await gems.logBoost({ number: num, kind: 'react', channel: post.code, post: post.postId, requested: count, ok: count, failed: 0, cost: 0 });
        let msg = `✅ *React Boost submitted*\n\n🔗 ${post.url}\n🔢 Reactions: *${count}*\n🎭 Emojis: ${emojis.join(' ')}\n⏳ Reactions arrive gradually — it can take a few minutes.`;
        if (!unlimited) {
            const st = await gems.slotStatus(`user:${num}`, 'react', C.REACT.USER_DAILY);
            msg += `\n📊 Today: ${st.used}/${C.REACT.USER_DAILY}` + (st.left === 0 ? `  🔒 unlocks in ${fmtLeft(st.unlockAt - Date.now())}` : '');
        } else msg += `\n👑 Owner: unlimited`;
        return reply(msg);
    } catch (e) {
        console.error('[BOOST] react error:', e);
        if (reactSlot) await gems.releaseSlot(`user:${num}`, 'react').catch(() => {});
        if (orderSlot) await gems.releaseSlot(`user:${num}`, 'orders').catch(() => {});
        return reply(`❌ *React error:* ${errText(e)}\n\nYour daily use was not counted.`);
    } finally {
        gems.unlockUser(num, ran);
    }
}

// ── order creation: free kinds run now, paid kinds ask for confirmation ──────
async function handleBoost(kind, sock, mek, ctx) {
    const { from, reply, q, prefix = '.' } = ctx;
    const num = await whoIs(sock, mek);
    if (!num) return reply('❌ Could not identify your number.');
    await welcome(num, reply);
    const { link, rest } = parseArgs(q);
    if (!link) return reply(usage(prefix, kind));

    const lock = gems.lockUser(num);
    if (!lock.ok) return reply(lock.why === 'busy' ? '⏳ Your previous boost is still running.' : `⏳ Slow down — wait *${fmtLeft(lock.waitMs)}*.`);
    let ran = false;
    try {
        const pf = await preflight(kind, link, kind !== 'follow');
        if (pf.err) return reply(`❌ ${pf.err}`);

        const order = { kind, number: num, jid: pf.ch.jid, name: pf.ch.name, postId: link.postId, count: C.SIZE[kind] };
        if (kind === 'follow') {
            const n = parseInt(rest, 10);
            if (n > 0) order.count = Math.min(n, C.SIZE.follow);
        } else if (kind === 'react') {
            order.emojis = engine.splitEmojis(rest);
            if (!order.emojis.length) order.emojis = DEFAULT_EMOJIS;
        } else if (kind === 'poll') {
            order.choice = rest || 'random';
            const poll = await engine.resolvePoll(order.jid, order.postId);
            if (poll) {
                if (!require('../lib/channel-poll').pickOptions(poll, order.choice).length) {
                    return reply(`❌ Option not found.\n\n*${poll.name}*\n${poll.options.map((o, i) => `${i + 1}. ${o}`).join('\n')}\n\nUse: ${prefix}bpoll <link> <number or text>`);
                }
            } else if (order.choice === 'random') {
                return reply(`❌ I could not read this poll's options.\nType the option exactly as it appears in the poll:\n${prefix}bpoll <link> Yes`);
            }
        }

        if (!KINDS[kind].paid || C.COST[kind] === 0) {
            ran = true;
            return await execute(sock, from, mek, reply, num, order);
        }

        const bal = await gems.balance(num);
        if (bal < C.COST[kind]) return reply(`💎 You need *${C.COST[kind]}* gems for ${KINDS[kind].name}. Your balance: *${bal}*.\nAsk the admin to top up.`);

        const token = gems.newOrder(order);
        await sendButtons(sock, from, mek, reply, {
            text: `${KINDS[kind].icon} *${KINDS[kind].name}*\n\n📢 *${pf.ch.name}*${pf.ch.subscribers ? `  (${pf.ch.subscribers} followers)` : ''}\n🎯 Up to *${order.count}* accounts\n💎 Price: *${C.COST[kind]}*  ·  Your balance: *${bal}*\n\nConfirm within 3 minutes.\nSend the *Pay* command below to confirm.`,
            footer: 'ZETA BOOST',
            buttons: [
                { type: 'reply', text: `✅ Pay ${C.COST[kind]} 💎`, id: `${prefix}bok ${token}` },
                { type: 'reply', text: '❌ Cancel', id: `${prefix}bno ${token}` }
            ]
        });
    } catch (e) {
        console.error('[BOOST] error:', e);
        reply(`❌ *Error:* ${errText(e)}`);
    } finally {
        gems.unlockUser(num, ran);
    }
}

// ── commands ─────────────────────────────────────────────────────────────────
const base = { category: 'tools', filename: __filename };

cmd({ pattern: 'boost', alias: ['boosts', 'cboost'], desc: 'WhatsApp channel boost menu', ...base },
guard(async (sock, mek, m, ctx) => {
    const { from, reply, prefix = '.' } = ctx;
    const num = await whoIs(sock, mek);
    await welcome(num, reply);
    const bal = await gems.balance(num);
    const row = (k, cmdName) => ({ title: `${KINDS[k].icon} ${KINDS[k].name}`, description: priceLine(k), id: `${prefix}bhelp ${k}` });
    await sendButtons(sock, from, mek, reply, {
        text: `🚀 *WHATSAPP CHANNEL BOOST*\n\n👥 Follow Boost — ${priceLine('follow')}\n😍 React Boost — ${priceLine('react')}\n🗳️ Poll Vote Boost — ${priceLine('poll')}\n\n💎 Your gems: *${bal}*`,
        footer: 'Pick a boost to see how to use it',
        buttons: [
            { type: 'list', title: '🚀 Choose boost', sections: [{ title: 'Boosts', rows: Object.keys(KINDS).map(k => row(k)) }] },
            { type: 'reply', text: '💎 My Gems', id: `${prefix}gems` }
        ]
    });
}));

cmd({ pattern: 'bhelp', desc: 'boost usage', dontAddCommandList: true, ...base },
guard(async (sock, mek, m, { reply, q, prefix = '.' }) => {
    const k = String(q || '').trim().toLowerCase();
    if (!KINDS[k]) return reply(`Use ${prefix}boost`);
    return reply(usage(prefix, k));
}));

cmd({ pattern: 'gems', alias: ['gem', 'wallet', 'balance'], desc: 'Your gem balance', ...base },
guard(async (sock, mek, m, { reply }) => {
    const num = await whoIs(sock, mek);
    await welcome(num, reply);
    const [bal, hist] = await Promise.all([gems.balance(num), gems.history(num, 5)]);
    const h = hist.map(t => `${t.delta > 0 ? '➕' : '➖'} ${Math.abs(t.delta)}  _${String(t.reason).split(':')[0]}_`).join('\n');
    return reply(`💎 *Your gems:* ${bal}${h ? `\n\n*Last transactions*\n${h}` : ''}\n\nNeed more gems? Contact the admin.`);
}));

cmd({ pattern: 'bfollow', alias: ['followboost'], desc: 'Channel follow boost (paid)', ...base },
guard((sock, mek, m, ctx) => handleBoost('follow', sock, mek, ctx)));
cmd({ pattern: 'breact', alias: ['reactboost'], desc: 'Channel react boost (free, 5 / day)', ...base },
guard((sock, mek, m, ctx) => handleReact(sock, mek, ctx)));
cmd({ pattern: 'bpoll', alias: ['pollboost', 'bpool', 'poolboost', 'bvote'], desc: 'Channel poll vote boost (free, limited)', ...base },
guard((sock, mek, m, ctx) => handleBoost('poll', sock, mek, ctx)));
cmd({ pattern: 'bok', desc: 'confirm boost order', dontAddCommandList: true, ...base },
guard(async (sock, mek, m, ctx) => {
    const { from, reply, args } = ctx;
    const num = await whoIs(sock, mek);
    const lock = gems.lockUser(num);
    if (!lock.ok) return reply(lock.why === 'busy' ? '⏳ Your previous boost is still running.' : `⏳ Wait *${fmtLeft(lock.waitMs)}*.`);
    let ran = false;
    try {
        const order = gems.takeOrder(args[0], num);          // single use + bound to this user
        if (!order) return reply('❌ This order expired or is not yours. Start again with .boost');
        ran = true;
        return await execute(sock, from, mek, reply, num, order);
    } finally { gems.unlockUser(num, ran); }
}));

cmd({ pattern: 'bno', desc: 'cancel boost order', dontAddCommandList: true, ...base },
guard(async (sock, mek, m, { reply, args }) => {
    const num = await whoIs(sock, mek);
    return reply(gems.dropOrder(args[0], num) ? '❎ Order cancelled. No gems were charged.' : 'Nothing to cancel.');
}));

cmd({ pattern: 'boostpool', desc: 'Join / leave the boost pool (your linked number)', ...base },
guard(async (sock, mek, m, { reply, args }) => {
    if (!mek.key.fromMe) return;    // only the owner of this linked session
    const sid = `dina_${digits(String(sock.user.id).split(':')[0])}`;
    const a = String(args[0] || '').toLowerCase();
    if (a !== 'on' && a !== 'off') return reply(`Boost pool: *${gems.isOptedOut(sid) ? 'OFF' : 'ON'}*\nUse .boostpool on / off`);
    await gems.setOptOut(sid, a === 'off');
    return reply(a === 'off' ? '🚫 Your number will no longer be used for boosts.' : '✅ Your number can be used for boosts.');
}));

// ── platform owner only (silent for others) ──────────────────────────────────
cmd({ pattern: 'gemadd', desc: 'owner: add gems', dontAddCommandList: true, ...base },
async (sock, mek, m, { reply, args, senderNumber }) => {
    if (!isPlatformOwner(await whoIs(sock, mek)) && !isPlatformOwner(senderNumber)) return;
    try { return reply(`✅ New balance: *${await gems.grant(args[0], args[1], 'owner-cmd')}* 💎`); }
    catch (e) { return reply(`❌ ${e.message}\nUse: .gemadd <number> <amount>`); }
});
cmd({ pattern: 'gemtake', desc: 'owner: remove gems', dontAddCommandList: true, ...base },
async (sock, mek, m, { reply, args, senderNumber }) => {
    if (!isPlatformOwner(await whoIs(sock, mek)) && !isPlatformOwner(senderNumber)) return;
    try { return reply(`✅ New balance: *${await gems.take(args[0], args[1], 'owner-cmd')}* 💎`); }
    catch (e) { return reply(`❌ ${e.message}\nUse: .gemtake <number> <amount>`); }
});
cmd({ pattern: 'gembal', desc: 'owner: check gems', dontAddCommandList: true, ...base },
async (sock, mek, m, { reply, args, senderNumber }) => {
    if (!isPlatformOwner(await whoIs(sock, mek)) && !isPlatformOwner(senderNumber)) return;
    return reply(`💎 ${digits(args[0])}: *${await gems.balance(args[0])}*`);
});
cmd({ pattern: 'boostcaps', desc: 'owner: what the installed baileys supports', dontAddCommandList: true, ...base },
async (sock, mek, m, { reply, senderNumber }) => {
    if (!isPlatformOwner(await whoIs(sock, mek)) && !isPlatformOwner(senderNumber)) return;
    const c = engine.capabilities();
    return reply(`🧪 *Boost capabilities*\nSessions in pool: ${c.sessions}\nfollow: ${c.follow}\nreact: ${c.react}\npoll: ${c.poll}`);
});

cmd({ pattern: 'pollcaps', desc: 'owner: poll/vote methods of the installed baileys', dontAddCommandList: true, ...base },
async (sock, mek, m, { reply, senderNumber }) => {
    if (!isPlatformOwner(await whoIs(sock, mek)) && !isPlatformOwner(senderNumber)) return;
    const names = new Set();
    for (let o = sock; o && o !== Object.prototype; o = Object.getPrototypeOf(o)) {
        Object.getOwnPropertyNames(o).forEach(k => { try { if (typeof sock[k] === 'function' && /poll|vote|newsletter|question|respond|answer|comment/i.test(k)) names.add(k); } catch (_) {} });
    }
    return reply(`🧪 *Poll / newsletter methods on this socket*\n${[...names].sort().join('\n') || '(none)'}`);
});

module.exports = { isPlatformOwner };
