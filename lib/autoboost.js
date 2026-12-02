// lib/autoboost.js
// ─────────────────────────────────────────────────────────────────────────────
// 🤖 AUTO BOOST — a user registers THEIR channel; for as long as it is paid
// (5 💎 / day) every online bot session reacts to each NEW post automatically.
//
// How it plugs into the bot you already have:
//   • pair.js already reacts to every post of a channel that is in the `Newsletter`
//     Mongo collection (setupNewsletterHandlers) — with ALL connected sessions.
//   • So "activate" = (1) take the gems  (2) put the channel in `Newsletter`
//     (3) make the sessions that are online right now follow it.
//     Sessions that connect later follow it by themselves (pair.js does that on connect).
//   • "expire / no gems" = remove it from `Newsletter` → reactions stop.
//     (accounts that already followed stay followers — they are NOT unfollowed)
//
// Billing is safe against restarts / double runs: the next-day slot is claimed with an
// atomic update BEFORE the gems are taken, so one day can never be charged twice.
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const mongoose = require('mongoose');
const gems = require('./gems');
const engine = require('./boost-engine');

const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : d; };
const COST = int(process.env.AUTOBOOST_COST, 5);                 // gems per day
const MAX_PER_USER = int(process.env.AUTOBOOST_MAX_CHANNELS, 3); // active channels per user
const DAY = 24 * 60 * 60 * 1000;
const WARN_BEFORE = 3 * 60 * 60 * 1000;
const DEFAULT_EMOJIS = ['❤️', '🔥', '😍', '👏', '💯', '😎'];

const Schema = new mongoose.Schema({
    number:    { type: String, index: true },
    jid:       { type: String, unique: true, required: true },
    name:      String,
    emojis:    { type: [String], default: DEFAULT_EMOJIS },
    active:    { type: Boolean, default: true },
    renew:     { type: Boolean, default: true },     // false = ends when the paid day ends
    paidUntil: Date,
    warned:    { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});
const AutoBoost = mongoose.models.AutoBoost || mongoose.model('AutoBoost', Schema);

const Newsletter = () => mongoose.models.Newsletter;   // defined in pair.js

async function notify(number, text) {
    const all = global.activeSockets || {};
    const mine = all[`dina_${number}`];
    const order = [mine, ...Object.values(all)].filter(s => s && s.user && typeof s.sendMessage === 'function');
    for (const s of order) {
        try { await s.sendMessage(`${number}@s.whatsapp.net`, { text }); return true; } catch (_) {}
    }
    return false;
}

const list = (number) => AutoBoost.find({ number, active: true }).sort({ createdAt: 1 }).lean();
const listAll = (limit = 50) => AutoBoost.find({}).sort({ createdAt: -1 }).limit(limit).lean();

/**
 * Activate (charges the first day). channel = { jid, name }.
 * returns { rec } or { err }
 */
async function start(number, channel, emojis) {
    const NL = Newsletter();
    if (!NL) return { err: 'Channel system is not ready yet. Try again in a minute.' };
    const em = (emojis && emojis.length ? emojis : DEFAULT_EMOJIS).slice(0, 8);

    if ((await AutoBoost.countDocuments({ number, active: true })) >= MAX_PER_USER) {
        return { err: `You can have max *${MAX_PER_USER}* active Auto Boost channels.` };
    }
    const existing = await AutoBoost.findOne({ jid: channel.jid }).lean();
    if (existing && existing.active) {
        return { err: existing.number === number
            ? `This channel is already active until *${new Date(existing.paidUntil).toLocaleString()}*.`
            : 'This channel is already registered by another user.' };
    }
    const nl = await NL.findOne({ jid: channel.jid }).lean();
    if (nl && !(existing && existing.number === number)) {
        return { err: 'This channel is already handled by the bot system.' };
    }

    const left = await gems.spend(number, COST, `autoboost:${channel.jid}`);
    if (left === null) return { err: `Not enough gems. Auto Boost costs *${COST}* 💎 / day.` };

    let rec;
    try {
        rec = await AutoBoost.findOneAndUpdate(
            { jid: channel.jid, $or: [{ active: false }, { number }] },
            {
                $set: { number, name: channel.name, emojis: em, active: true, renew: true, paidUntil: new Date(Date.now() + DAY), warned: false },
                $setOnInsert: { createdAt: new Date() }
            },
            { upsert: true, new: true }
        );
        await NL.findOneAndUpdate(
            { jid: channel.jid },
            { jid: channel.jid, emojis: em, ownerNumber: number, expiresAt: null, addedAt: new Date() },
            { upsert: true, new: true }
        );
    } catch (e) {
        await gems.refund(number, COST, `refund:autoboost-start`);
        if (e && e.code === 11000) return { err: 'This channel is already registered by another user.' };
        console.error('[AUTOBOOST] start error:', e);
        return { err: 'Could not start Auto Boost. Gems were refunded.' };
    }
    return { rec, balance: left };
}

/** stop auto-renew; the channel keeps working until the paid day ends */
async function stop(number, jid) {
    return AutoBoost.findOneAndUpdate({ number, jid, active: true }, { $set: { renew: false } }, { new: true });
}

async function deactivate(rec, why) {
    await AutoBoost.updateOne({ _id: rec._id }, { $set: { active: false } });
    const NL = Newsletter();
    if (NL) await NL.deleteOne({ jid: rec.jid, ownerNumber: rec.number }).catch(() => {});
    const msg = why === 'no-gems'
        ? `⏸️ *Auto Boost paused*\n\n📢 ${rec.name || rec.jid}\n\nYou ran out of gems (${COST} 💎 / day). Ask the admin for gems, then add the channel again with *.autoboost add <link>*.`
        : `⏹️ *Auto Boost ended*\n\n📢 ${rec.name || rec.jid}\n\nAdd it again anytime with *.autoboost add <link>*.`;
    await notify(rec.number, msg);
}

async function tick() {
    try {
        const now = new Date();

        // heads-up: balance too low for tomorrow
        const soon = await AutoBoost.find({ active: true, renew: true, warned: false, paidUntil: { $lte: new Date(Date.now() + WARN_BEFORE) } }).lean();
        for (const r of soon) {
            if ((await gems.balance(r.number)) < COST) {
                await notify(r.number, `⚠️ *Auto Boost renews soon*\n\n📢 ${r.name || r.jid}\nYou need *${COST}* 💎 to continue. Please top up your gems.`);
            }
            await AutoBoost.updateOne({ _id: r._id }, { $set: { warned: true } });
        }

        // paid day finished
        const due = await AutoBoost.find({ active: true, paidUntil: { $lte: now } }).lean();
        for (const r of due) {
            if (!r.renew) { await deactivate(r, 'ended'); continue; }
            const claimed = await AutoBoost.findOneAndUpdate(
                { _id: r._id, active: true, paidUntil: { $lte: now } },
                { $set: { paidUntil: new Date(Date.now() + DAY), warned: false } }
            );
            if (!claimed) continue;                       // another run already took it
            const left = await gems.spend(r.number, COST, `autoboost-renew:${r.jid}`);
            if (left === null) await deactivate(r, 'no-gems');
        }
    } catch (e) {
        console.error('[AUTOBOOST] tick error:', e && e.message);
    }
}

if (!global.__autoBoostTimer) {
    global.__autoBoostTimer = setInterval(tick, 5 * 60 * 1000);
    if (global.__autoBoostTimer.unref) global.__autoBoostTimer.unref();
    setTimeout(tick, 60 * 1000).unref();
}

module.exports = { COST, MAX_PER_USER, DEFAULT_EMOJIS, start, stop, list, listAll, tick, notify };
