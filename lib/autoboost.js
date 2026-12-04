// lib/autoboost.js
// ─────────────────────────────────────────────────────────────────────────────
// ⛔ AUTO BOOST HAS BEEN REMOVED  (.autoboost command is gone).
//
// Why this file still exists: channels that users registered earlier are still in the database
// and would keep being reacted to by every connected session (and keep billing gems) forever.
// So on startup this module retires them ONCE:
//   • every active Auto Boost record is switched off
//   • its entry is removed from the `Newsletter` collection  → sessions stop reacting to it
//   • the day that was already paid for (5 💎) is refunded, one time only
// After that there is nothing left to do and this file does nothing.
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const mongoose = require('mongoose');
const gems = require('./gems');

const REFUND = parseInt(process.env.AUTOBOOST_COST, 10) > 0 ? parseInt(process.env.AUTOBOOST_COST, 10) : 5;

const AutoBoost = mongoose.models.AutoBoost || mongoose.model('AutoBoost', new mongoose.Schema({
    number: String, jid: String, name: String, active: Boolean, renew: Boolean, paidUntil: Date, retired: Boolean
}, { strict: false }));

const listAll = (limit = 50) => AutoBoost.find({}).sort({ createdAt: -1 }).limit(limit).lean();

async function retireAll() {
    try {
        const NL = mongoose.models.Newsletter;
        const rows = await AutoBoost.find({ active: true }).lean();
        for (const r of rows) {
            // claim first → a second run / second instance can never refund twice
            const claimed = await AutoBoost.findOneAndUpdate({ _id: r._id, active: true }, { $set: { active: false, renew: false, retired: true } });
            if (!claimed) continue;
            if (NL) await NL.deleteOne({ jid: r.jid, ownerNumber: r.number }).catch(() => {});
            if (r.paidUntil && new Date(r.paidUntil).getTime() > Date.now()) {
                await gems.refund(r.number, REFUND, `refund:autoboost-removed:${r.jid}`).catch(() => {});
            }
            console.log(`[AUTOBOOST] retired ${r.jid} (owner ${r.number})`);
        }
    } catch (e) {
        console.error('[AUTOBOOST] retire error:', e && e.message);
    }
}

// run once, a little after boot (so pair.js has defined the Newsletter model)
const start = () => setTimeout(retireAll, 20000).unref();
if (mongoose.connection.readyState === 1) start();
else mongoose.connection.once('open', start);

module.exports = { listAll, retireAll };
