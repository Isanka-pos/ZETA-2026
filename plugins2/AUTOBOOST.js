// plugins2/AUTOBOOST.js
// ─────────────────────────────────────────────────────────────────────────────
// 🤖 AUTO BOOST — your channel's NEW posts get reactions from every online bot
//    session automatically.   💎 5 gems / day  (lib/autoboost.js)
//
//   .autoboost                       → status + buttons
//   .autoboost add <channel link> [emojis]   → activate (asks to confirm)
//   .autoboost list                  → your channels
//   .autoboost stop <number>         → stop renewing (works until the paid day ends)
//   .abok <token> / .abno <token>    → confirm / cancel (buttons do this)
//
// Run it from YOUR OWN linked number: the bot checks that you really own/admin the channel.
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const { cmd } = require('../command');
const config = require('../config');
const gems = require('../lib/gems');
const engine = require('../lib/boost-engine');
const auto = require('../lib/autoboost');

const { digits, fmtLeft } = gems;

const isPlatformOwner = (n) => {
    n = digits(n);
    return !!n && [digits(config.OWNER_NUMBER), digits(config.OWNER_LID),
        ...String(process.env.ADMIN_NUMBERS || '').split(',').map(digits)].filter(Boolean).includes(n);
};

async function whoIs(sock, mek) {
    const raw = mek.key.fromMe ? String(sock.user.id).split(':')[0] : String(mek.key.participant || mek.key.remoteJid || '');
    if (raw.endsWith('@lid')) {
        try {
            const pn = await sock.signalRepository?.lidMapping?.getPNForLID?.(raw);
            if (pn) return digits(String(pn).split('@')[0].split(':')[0]);
        } catch (_) {}
    }
    return digits(raw.split('@')[0].split(':')[0]);
}

let _si;
const interactive = () => {
    if (_si !== undefined) return _si;
    try { _si = require('../lib/buttons').sendInteractive || null; } catch (_) { _si = null; }
    return _si;
};
async function sendButtons(sock, from, mek, reply, { text, footer, buttons }) {
    const fn = interactive();
    if (fn) { try { await fn(sock, from, { text, footer, buttons }, mek); return; } catch (e) { console.error('[AUTOBOOST] buttons failed:', e && e.message); } }
    const alt = (buttons || []).filter(b => b.type === 'reply').map(b => `• ${b.text}  →  ${b.id}`).join('\n');
    await reply(`${text}${alt ? `\n\n${alt}` : ''}`);
}

const help = (p) => `🤖 *AUTO BOOST*\n\nYour channel's every *new post* gets reactions from all online bot accounts automatically.\n\n💎 *${auto.COST} gems / day* per channel (max ${auto.MAX_PER_USER} channels)\n\n▫️ ${p}autoboost add <channel link> [emojis]\n▫️ ${p}autoboost list\n▫️ ${p}autoboost stop <number>\n\n_Send these from your own linked number._`;

cmd({ pattern: 'autoboost', alias: ['ab', 'autob'], category: 'tools', desc: 'Auto react boost for your channel (paid)', filename: __filename },
async (sock, mek, m, { from, reply, args, prefix = '.' }) => {
    const num = await whoIs(sock, mek);
    if (!num) return reply('❌ Could not identify your number.');
    const sub = String(args[0] || '').toLowerCase();

    // ── list / status ──
    if (!sub || sub === 'list' || sub === 'status') {
        const [rows, bal] = await Promise.all([auto.list(num), gems.balance(num)]);
        const lines = rows.map((r, i) => `${i + 1}. 📢 *${r.name || r.jid}*\n    ${r.renew ? '🔁 renews' : '⏹️ ends'} in ${fmtLeft(new Date(r.paidUntil).getTime() - Date.now())}`).join('\n');
        const text = `${help(prefix)}\n\n━━━━━━━━━━━━━━━\n💎 Your gems: *${bal}*\n${rows.length ? `\n*Your channels*\n${lines}` : '\nNo active Auto Boost channels.'}`;
        return sendButtons(sock, from, mek, reply, {
            text, footer: 'ZETA AUTO BOOST',
            buttons: [{ type: 'reply', text: '💎 My Gems', id: `${prefix}gems` }, { type: 'reply', text: '🚀 Boost menu', id: `${prefix}boost` }]
        });
    }

    // ── stop ──
    if (sub === 'stop') {
        const rows = await auto.list(num);
        const i = parseInt(args[1], 10) - 1;
        if (!rows[i]) return reply(`Use: ${prefix}autoboost stop <number>  (see ${prefix}autoboost list)`);
        await auto.stop(num, rows[i].jid);
        return reply(`⏹️ *${rows[i].name || rows[i].jid}* will stop when the current paid day ends. No more gems will be taken.`);
    }

    // ── add ──
    if (sub === 'add') {
        const q = args.slice(1).join(' ');
        const link = engine.parseLink(q);
        if (!link) return reply(`❌ Send your *channel link*.\nExample: ${prefix}autoboost add https://whatsapp.com/channel/XXXXXXXX ❤️ 🔥`);

        const lock = gems.lockUser(num);
        if (!lock.ok) return reply(lock.why === 'busy' ? '⏳ Previous request still running.' : `⏳ Wait *${fmtLeft(lock.waitMs)}*.`);
        try {
            const caps = engine.capabilities();
            if (!caps.sessions) return reply('❌ No bot sessions online right now. Try later.');
            if (!caps.react) return reply('❌ Reactions are not supported by the installed WhatsApp library. No gems charged.');

            const ch = await engine.resolveChannel(link.code);
            if (!ch) return reply('❌ Could not find that channel. Check the link.');

            // ── ownership check: the sender must own / admin the channel ──
            if (!isPlatformOwner(num)) {
                if (!mek.key.fromMe) return reply('🔒 Run this from *your own linked number* so the bot can verify you own the channel.');
                let role = '';
                try {
                    const meta = await sock.newsletterMetadata('jid', ch.jid);
                    role = String((meta && meta.viewerMeta && meta.viewerMeta.role) || '').toUpperCase();
                } catch (_) {}
                if (role === 'SUBSCRIBER' || role === 'GUEST') {
                    return reply('🔒 Only the *owner / admin* of a channel can add it to Auto Boost.');
                }
                if (!role) console.warn('[AUTOBOOST] could not read channel role for', ch.jid, '— allowed');
            }

            const bal = await gems.balance(num);
            if (bal < auto.COST) return reply(`💎 You need *${auto.COST}* gems. Your balance: *${bal}*.\nAsk the admin to top up.`);

            const emojis = engine.splitEmojis(args.slice(1).join(' ').replace(/https?:\/\/\S+/i, ''));
            const token = gems.newOrder({ kind: 'auto', number: num, ch, emojis });
            await sendButtons(sock, from, mek, reply, {
                text: `🤖 *Auto Boost*\n\n📢 *${ch.name}*${ch.subscribers ? `  (${ch.subscribers} followers)` : ''}\n😍 Emojis: ${(emojis.length ? emojis : auto.DEFAULT_EMOJIS).join(' ')}\n💎 *${auto.COST} gems / day* (renews every 24h)\n💰 Your balance: *${bal}*\n\nEvery new post gets reactions automatically. Confirm within 3 minutes.`,
                footer: 'ZETA AUTO BOOST',
                buttons: [
                    { type: 'reply', text: `✅ Pay ${auto.COST} 💎 & start`, id: `${prefix}abok ${token}` },
                    { type: 'reply', text: '❌ Cancel', id: `${prefix}abno ${token}` }
                ]
            });
        } catch (e) {
            console.error('[AUTOBOOST] add error:', e);
            reply('❌ Error. Try again.');
        } finally { gems.unlockUser(num, false); }
        return;
    }

    return reply(help(prefix));
});

cmd({ pattern: 'abok', desc: 'confirm auto boost', dontAddCommandList: true, category: 'tools', filename: __filename },
async (sock, mek, m, { reply, args }) => {
    const num = await whoIs(sock, mek);
    const lock = gems.lockUser(num);
    if (!lock.ok) return reply(lock.why === 'busy' ? '⏳ Previous request still running.' : `⏳ Wait *${fmtLeft(lock.waitMs)}*.`);
    let ran = false;
    try {
        const order = gems.takeOrder(args[0], num);
        if (!order || order.kind !== 'auto') return reply('❌ This order expired or is not yours. Start again with .autoboost add <link>');
        ran = true;
        const r = await auto.start(num, order.ch, order.emojis);
        if (r.err) return reply(`❌ ${r.err}`);

        await reply(`✅ *Auto Boost is ON*\n\n📢 *${order.ch.name}*\n💎 Charged: ${auto.COST}  ·  Balance: *${r.balance}*\n⏳ Active for 24h, renews automatically while you have gems.\n\nSetting up followers…`);

        // make the sessions that are online RIGHT NOW follow the channel (so they receive new posts)
        const res = await engine.run('follow', { jid: order.ch.jid, count: 1000, noCap: true });
        return reply(`🚀 Ready — *${res.ok}* accounts are following and will react to your new posts.${res.failed ? `\n(${res.failed} could not follow)` : ''}\n\n_Accounts that connect later join automatically._`);
    } catch (e) {
        console.error('[AUTOBOOST] abok error:', e);
        return reply('❌ Something went wrong. Contact the admin if gems were taken.');
    } finally { gems.unlockUser(num, ran); }
});

cmd({ pattern: 'abno', desc: 'cancel auto boost order', dontAddCommandList: true, category: 'tools', filename: __filename },
async (sock, mek, m, { reply, args }) => {
    const num = await whoIs(sock, mek);
    return reply(gems.dropOrder(args[0], num) ? '❎ Cancelled. No gems were charged.' : 'Nothing to cancel.');
});
