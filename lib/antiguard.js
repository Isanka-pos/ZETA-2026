'use strict';
/**
 * 🤖 ZETA ANTI-BOT + ↪️ ANTI-FORWARD — engine
 *
 *  • Anti-Bot     : detects messages sent by other WhatsApp bots (Baileys-style message IDs + custom prefixes)
 *  • Anti-Forward : detects forwarded messages (optionally only "forwarded many times")
 *  • Per-group settings (on/off, mode delete|warn|kick, warn limit, ...) in MongoDB (memory fallback)
 *  • Admins and the bot owner are never punished. The bot must be a group admin.
 *
 * Used by: pair.js (service.handle) and plugins/ANTIGUARD.js (.antibot / .antiforward)
 */

const { isSenderAdmin, isBotAdmin, idNum } = require('./antibad');

const MODES = ['delete', 'warn', 'kick'];
const WARN_TTL_MS = 7 * 24 * 3600 * 1000;
const CACHE_MS = 60 * 1000;

// ───────────── detection ─────────────
function unwrap(msg) {
    let m = msg || {};
    for (let i = 0; i < 5; i++) {
        const n = (m.ephemeralMessage && m.ephemeralMessage.message) ||
            (m.viewOnceMessage && m.viewOnceMessage.message) ||
            (m.viewOnceMessageV2 && m.viewOnceMessageV2.message) ||
            (m.viewOnceMessageV2Extension && m.viewOnceMessageV2Extension.message) ||
            (m.documentWithCaptionMessage && m.documentWithCaptionMessage.message) ||
            (m.editedMessage && m.editedMessage.message && m.editedMessage.message.protocolMessage &&
                m.editedMessage.message.protocolMessage.editedMessage);
        if (!n) break;
        m = n;
    }
    return m;
}

function getContextInfo(msg) {
    const m = unwrap(msg);
    for (const k of Object.keys(m)) {
        if (k === 'reactionMessage' || k === 'protocolMessage' || k === 'senderKeyDistributionMessage') continue;
        const v = m[k];
        if (v && typeof v === 'object' && v.contextInfo) return v.contextInfo;
    }
    return null;
}

/** Returns a short reason string if the message looks like it came from a bot, else null. */
function detectBot(mek, cfg) {
    const id = String((mek && mek.key && mek.key.id) || '').toUpperCase();
    if (!id) return null;
    if (/^BAE5[0-9A-F]{12}$/.test(id)) return 'Baileys ID (BAE5)';
    if (cfg.strict && /^3EB0[0-9A-F]{36}$/.test(id)) return 'Baileys ID (3EB0)';
    for (const p of cfg.prefixes || []) {
        if (p && id.startsWith(String(p).toUpperCase())) return 'ID prefix ' + p;
    }
    return null;
}

/** Returns { score } if the message is forwarded (and meets the min score), else null. */
function detectForward(mek, cfg) {
    const ci = getContextInfo(mek && mek.message);
    if (!ci) return null;
    const score = Number(ci.forwardingScore) || 0;
    if (!ci.isForwarded && score <= 0) return null;
    const eff = Math.max(score, 1);
    if (eff < (cfg.score || 1)) return null;
    return { score: eff };
}

// ───────────── storage ─────────────
function makeMongoAdapter(mongoose) {
    if (!mongoose || !mongoose.Schema) return null;
    const GroupSchema = new mongoose.Schema({
        botId: { type: String, required: true }, groupId: { type: String, required: true },
        botOn: { type: Boolean, default: null }, botMode: { type: String, default: null }, botLimit: { type: Number, default: null },
        botStrict: { type: Boolean, default: false }, botPrefixes: { type: [String], default: [] }, botAllow: { type: [String], default: [] },
        fwdOn: { type: Boolean, default: null }, fwdMode: { type: String, default: null }, fwdLimit: { type: Number, default: null },
        fwdScore: { type: Number, default: 1 }
    }, { minimize: false });
    GroupSchema.index({ botId: 1, groupId: 1 }, { unique: true });
    const WarnSchema = new mongoose.Schema({
        key: { type: String, required: true, unique: true }, feature: String, botId: String, groupId: String, userId: String,
        n: { type: Number, default: 0 }, ts: { type: Number, default: 0 },
        expireAt: { type: Date, index: { expireAfterSeconds: 0 } }
    });
    const Group = mongoose.models.AntiGuardGroup || mongoose.model('AntiGuardGroup', GroupSchema);
    const Warn = mongoose.models.AntiGuardWarn || mongoose.model('AntiGuardWarn', WarnSchema);
    const ready = () => !mongoose.connection || mongoose.connection.readyState === 1;
    const safe = async (fn) => { try { return ready() ? await fn() : null; } catch (e) { return null; } };
    return {
        loadGroup: (botId, groupId) => safe(() => Group.findOne({ botId, groupId }).lean().maxTimeMS(3000)),
        saveGroup: (d) => safe(() => Group.updateOne({ botId: d.botId, groupId: d.groupId }, { $set: d }, { upsert: true })),
        loadWarn: (key) => safe(() => Warn.findOne({ key }).lean().maxTimeMS(3000)),
        saveWarn: (r) => safe(() => Warn.updateOne({ key: r.key }, { $set: { ...r, expireAt: new Date(r.ts + WARN_TTL_MS) } }, { upsert: true })),
        delWarn: (key) => safe(() => Warn.deleteOne({ key })),
        delGroupWarns: (feature, botId, groupId) => safe(() => Warn.deleteMany({ feature, botId, groupId }))
    };
}

// ───────────── service ─────────────
const clampLimit = (n, d) => { n = parseInt(n, 10); return Number.isInteger(n) ? Math.min(10, Math.max(1, n)) : d; };

function createService(opts) {
    opts = opts || {};
    const adapter = opts.adapter !== undefined ? opts.adapter : makeMongoAdapter(opts.mongoose);
    const log = opts.log || ((...a) => console.log('[antiguard]', ...a));

    const groupCache = new Map();
    const mem = new Map();
    const warns = new Map();      // key -> { n, ts }
    const lastNotice = new Map();
    const botNoticeAt = new Map();

    const gKey = (b, g) => `${b}:${g}`;
    const blank = (botId, groupId) => ({
        botId, groupId,
        botOn: null, botMode: null, botLimit: null, botStrict: false, botPrefixes: [], botAllow: [],
        fwdOn: null, fwdMode: null, fwdLimit: null, fwdScore: 1
    });

    async function getGroup(botId, groupId) {
        const k = gKey(botId, groupId);
        const c = groupCache.get(k);
        if (c && Date.now() - c.ts < CACHE_MS) return c.doc;
        let doc = mem.get(k) || null;
        if (!doc && adapter) { const d = await adapter.loadGroup(botId, groupId); if (d) doc = { ...blank(botId, groupId), ...d }; }
        doc = doc || blank(botId, groupId);
        groupCache.set(k, { ts: Date.now(), doc });
        if (groupCache.size > 2000) groupCache.delete(groupCache.keys().next().value);
        return doc;
    }
    async function updateGroup(botId, groupId, patch) {
        const doc = { ...(await getGroup(botId, groupId)), ...patch, botId, groupId };
        const k = gKey(botId, groupId);
        mem.set(k, doc);
        groupCache.set(k, { ts: Date.now(), doc });
        if (adapter) { const { _id, __v, ...clean } = doc; await adapter.saveGroup(clean); }
        return doc;
    }

    // Effective per-feature config (group setting wins; null = bot-wide setting from `settings`)
    function effective(doc, feature, settings) {
        settings = settings || {};
        if (feature === 'bot') {
            return {
                enabled: doc.botOn === null || doc.botOn === undefined ? !!settings.ANTIBOT : !!doc.botOn,
                mode: MODES.includes(doc.botMode) ? doc.botMode : 'delete',
                limit: clampLimit(doc.botLimit, 3),
                strict: !!doc.botStrict, prefixes: doc.botPrefixes || [], allow: doc.botAllow || []
            };
        }
        return {
            enabled: doc.fwdOn === null || doc.fwdOn === undefined ? !!settings.ANTIFORWARD : !!doc.fwdOn,
            mode: MODES.includes(doc.fwdMode) ? doc.fwdMode : 'delete',
            limit: clampLimit(doc.fwdLimit, 3),
            score: Math.max(1, parseInt(doc.fwdScore, 10) || 1)
        };
    }

    // ── warnings ──
    const wKey = (feature, botId, groupId, userId) => `${feature}:${botId}:${groupId}:${userId}`;
    async function addStrike(feature, botId, groupId, userId) {
        const key = wKey(feature, botId, groupId, userId);
        let r = warns.get(key);
        if ((!r || Date.now() - r.ts > WARN_TTL_MS) && adapter) { const d = await adapter.loadWarn(key); r = d ? { n: d.n, ts: d.ts } : null; }
        if (!r || Date.now() - r.ts > WARN_TTL_MS) r = { n: 0, ts: Date.now() };
        r = { n: r.n + 1, ts: Date.now() };
        warns.set(key, r);
        if (warns.size > 5000) warns.delete(warns.keys().next().value);
        if (adapter) await adapter.saveWarn({ key, feature, botId, groupId, userId, n: r.n, ts: r.ts });
        return r.n;
    }
    async function clearStrikes(feature, botId, groupId, userId) {
        const key = wKey(feature, botId, groupId, userId);
        warns.delete(key);
        if (adapter) await adapter.delWarn(key);
    }
    async function clearAll(feature, botId, groupId) {
        const pre = `${feature}:${botId}:${groupId}:`;
        for (const k of [...warns.keys()]) if (k.startsWith(pre)) warns.delete(k);
        if (adapter) await adapter.delGroupWarns(feature, botId, groupId);
    }

    // ── enforcement ──
    async function tryDelete(sock, from, key) {
        for (let i = 0; i < 2; i++) {
            try { await sock.sendMessage(from, { delete: key }); return true; } catch (e) { await new Promise((r) => setTimeout(r, 400)); }
        }
        return false;
    }
    async function tryKick(sock, from, ids) {
        for (const id of ids) {
            try { await sock.groupParticipantsUpdate(from, [id], 'remove'); return true; } catch (e) { /* next id form */ }
        }
        return false;
    }
    const notice = (sock, from, text, mentions) => sock.sendMessage(from, { text, mentions }).catch(() => {});

    async function punish(feature, c, eff, why) {
        const { sock, mek, from, sender, botId } = c;
        const label = feature === 'bot' ? 'Anti-Bot' : 'Anti-Forward';
        const reason = feature === 'bot' ? 'bot messages' : 'forwarded messages';
        const uid = idNum(sender);
        const tag = '@' + uid;

        await tryDelete(sock, from, mek.key);
        log(`${label}: removed message in ${from} from ${uid} (${why}, mode ${eff.mode})`);

        const kickIds = [...new Set([sender, mek.key && mek.key.participantPn, mek.key && mek.key.participantAlt].filter(Boolean))];
        const nKey = `${feature}:${botId}:${from}:${uid}`;
        const quiet = Date.now() - (lastNotice.get(nKey) || 0) < 6000;   // don't flood if they spam
        const say = (t) => {
            if (quiet) return;
            lastNotice.set(nKey, Date.now());
            if (lastNotice.size > 3000) lastNotice.delete(lastNotice.keys().next().value);
            return notice(sock, from, t, [sender]);
        };

        if (eff.mode === 'delete') {
            await say(`🧹 ${tag} ${reason} මේ group එකේ allow නෑ — message එක remove කළා.`);
            return true;
        }
        if (eff.mode === 'kick') {
            const ok = await tryKick(sock, from, kickIds);
            await notice(sock, from, ok ? `🚫 ${tag} was removed (${label}).` : `🚫 ${tag} broke the ${label} rule (I could not remove them).`, [sender]);
            return true;
        }
        const n = await addStrike(feature, botId, from, uid);
        if (n >= eff.limit) {
            const ok = await tryKick(sock, from, kickIds);
            await clearStrikes(feature, botId, from, uid);
            await notice(sock, from, ok
                ? `🚫 ${tag} was removed — ${eff.limit}/${eff.limit} ${label} warnings.`
                : `🚫 ${tag} reached ${eff.limit}/${eff.limit} ${label} warnings (I could not remove them).`, [sender]);
        } else {
            await say(`⚠️ ${tag} ${reason} දාන්න එපා!\n🛡️ Warning *${n}/${eff.limit}* — message එක delete කළා.`);
        }
        return true;
    }

    /**
     * Main entry used by pair.js.
     * ctx: { sock, mek, from, sender, botId, isOwner, settings, participants, refreshMeta? }
     * Returns true when the message was removed.
     */
    async function handle(ctx) {
        const { sock, mek, from, sender, botId, isOwner, settings } = ctx;
        if (!from || !from.endsWith('@g.us') || isOwner || !mek || !mek.message) return false;
        if (mek.key && mek.key.fromMe) return false;

        const doc = await getGroup(botId, from);
        const botCfg = effective(doc, 'bot', settings);
        const fwdCfg = effective(doc, 'fwd', settings);
        if (!botCfg.enabled && !fwdCfg.enabled) return false;

        const uid = idNum(sender);
        const hits = [];
        if (botCfg.enabled && !botCfg.allow.includes(uid)) {
            const why = detectBot(mek, botCfg);
            if (why) hits.push(['bot', botCfg, why]);
        }
        if (fwdCfg.enabled) {
            const f = detectForward(mek, fwdCfg);
            if (f) hits.push(['fwd', fwdCfg, `forwarded x${f.score}`]);
        }
        if (!hits.length) return false;

        // Rare path: fresh metadata so a just-promoted admin is never punished
        let participants = ctx.participants || [];
        if (ctx.refreshMeta) { try { const m = await ctx.refreshMeta(); if (m && m.participants) participants = m.participants; } catch (_) {} }
        if (isSenderAdmin(mek, sender, participants)) return false;

        if (!isBotAdmin(sock, participants)) {
            const last = botNoticeAt.get(from) || 0;
            if (Date.now() - last > 10 * 60 * 1000) {
                botNoticeAt.set(from, Date.now());
                notice(sock, from, '⚠️ Anti-Bot / Anti-Forward is ON but I am not a group admin, so I cannot delete messages. Please make me an admin.', []);
            }
            return false;
        }

        // One message = one punishment (first matching feature wins)
        const [feature, cfg, why] = hits[0];
        return punish(feature, ctx, cfg, why);
    }

    return {
        handle, getGroup, updateGroup, effective, clearStrikes, clearAll, addStrike,
        isSenderAdmin, isBotAdmin, MODES, clampLimit, idNum, _warns: warns
    };
}

let _mongoose = null;
try { _mongoose = require('mongoose'); } catch (_) { /* tests without mongoose */ }

module.exports = {
    service: createService({ mongoose: _mongoose }),
    createService, detectBot, detectForward, getContextInfo, MODES
};
