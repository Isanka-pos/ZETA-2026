// lib/channel-poll.js
// WhatsApp CHANNEL (newsletter) poll helpers — detect polls, remember their options,
// and cast votes from a connected session.
//
// NOTE: channel polls are NOT end-to-end encrypted (unlike group/DM polls), so a vote is a
// plain stanza carrying SHA-256(optionName) per selected option.
const crypto = require('crypto');

const POLL_TTL = 7 * 24 * 60 * 60 * 1000;
const POLL_CACHE_MAX = 500;
const _polls = new Map(); // `${jid}:${serverId}` -> { name, options[], max, at }

function _key(jid, serverId) { return `${jid}:${serverId}`; }

/** Returns { name, options[], max } if the message is a poll creation, else null */
function extractPoll(msg) {
    let m = msg && msg.message;
    if (!m) return null;
    // unwrap common wrappers
    for (const w of ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'documentWithCaptionMessage']) {
        if (m[w] && m[w].message) m = m[w].message;
    }
    const k = Object.keys(m).find(x => /^pollCreationMessage/i.test(x));
    const p = k && m[k];
    if (!p || !Array.isArray(p.options) || !p.options.length) return null;
    const options = p.options.map(o => String(o.optionName || '')).filter(Boolean);
    if (!options.length) return null;
    return { name: p.name || '', options, max: Number(p.selectableOptionsCount) || 1 };
}

function rememberPoll(jid, serverId, poll) {
    if (_polls.size >= POLL_CACHE_MAX) {
        const now = Date.now();
        for (const [k, v] of _polls) if (now - v.at > POLL_TTL) _polls.delete(k);
        if (_polls.size >= POLL_CACHE_MAX) _polls.delete(_polls.keys().next().value);
    }
    _polls.set(_key(jid, serverId), { ...poll, at: Date.now() });
}

function getPoll(jid, serverId) {
    const v = _polls.get(_key(jid, serverId));
    if (!v) return null;
    if (Date.now() - v.at > POLL_TTL) { _polls.delete(_key(jid, serverId)); return null; }
    return v;
}

/**
 * choice: 'random' (default) | 1-based number | "1,3" | option text
 * Returns the option NAMES to vote for (limited by the poll's selectable count).
 */
function pickOptions(poll, choice = 'random') {
    const opts = poll.options;
    const max = Math.max(1, poll.max || 1);
    let picked = [];
    const c = String(choice == null ? 'random' : choice).trim();
    if (!c || c.toLowerCase() === 'random') {
        picked = [opts[Math.floor(Math.random() * opts.length)]];
    } else {
        for (const part of c.split(',').map(s => s.trim()).filter(Boolean)) {
            if (/^\d+$/.test(part)) {
                const o = opts[parseInt(part, 10) - 1];
                if (o) picked.push(o);
            } else {
                const o = opts.find(x => x.toLowerCase() === part.toLowerCase());
                if (o) picked.push(o);
            }
        }
    }
    return [...new Set(picked)].slice(0, max);
}

/** Cast a vote with one socket. Throws on failure. Each socket votes once per poll. */
async function votePoll(sock, jid, serverId, names) {
    if (!names || !names.length) throw new Error('no valid option');
    const k = _key(jid, serverId);
    sock._votedPolls = sock._votedPolls || new Set();
    if (sock._votedPolls.has(k)) throw new Error('already voted');

    // if the baileys fork ships a native helper, prefer it
    // @sasa-dev/void-baileys native helper (names or 1-based indexes both accepted)
    let nativeOk = false;
    if (typeof sock.voteChannelPoll === 'function') {
        try {
            await sock.voteChannelPoll({ channel: jid, serverId: Number(serverId), options: names });
            nativeOk = true;
        } catch (e) { /* fall through to the raw stanza below */ }
    }
    if (nativeOk) {
        // done
    } else if (typeof sock.newsletterVotePoll === 'function') {
        await sock.newsletterVotePoll(jid, String(serverId), names);
    } else {
        await sock.query({
            tag: 'message',
            attrs: {
                to: jid,
                id: '3EB0' + crypto.randomBytes(9).toString('hex').toUpperCase(),
                server_id: String(serverId),
                type: 'poll'
            },
            content: [{
                tag: 'votes',
                attrs: {},
                content: names.map(n => ({
                    tag: 'vote',
                    attrs: {},
                    content: crypto.createHash('sha256').update(n).digest()
                }))
            }]
        });
    }
    sock._votedPolls.add(k);
    if (sock._votedPolls.size > 200) sock._votedPolls.delete(sock._votedPolls.values().next().value);
}

module.exports = { extractPoll, rememberPoll, getPoll, pickOptions, votePoll };
