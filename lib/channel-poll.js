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
const _norm = (t) => String(t || '').replace(/[\uFE0E\uFE0F\u200B-\u200D\u2060]/g, '').trim().toLowerCase();

// channel post message-id memory: serverId -> message.key.id (needed to answer a channel QUESTION)
const _ids = new Map();
function rememberMsgId(jid, serverId, msgId) {
    if (!jid || !serverId || !msgId) return;
    if (_ids.size >= 2000) _ids.delete(_ids.keys().next().value);
    _ids.set(_key(jid, serverId), String(msgId));
}
function getMsgId(jid, serverId) { return _ids.get(_key(jid, serverId)) || null; }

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
                const o = opts.find(x => _norm(x) === _norm(part));
                if (o) picked.push(o);
            }
        }
    }
    return [...new Set(picked)].slice(0, max);
}

/**
 * Cast a vote with one socket. Throws on failure. Each socket votes once per poll.
 * Channel poll vote stanza (WA Web / verified by several libraries):
 *   <message to="<jid>@newsletter" id="<new id>" server_id="<poll server id>" type="poll">
 *     <meta polltype="vote"/>
 *     <votes><vote>{raw 32-byte sha256 of the EXACT option name}</vote> ...</votes>
 *   </message>
 * The reply must be an ack without an error, otherwise WhatsApp did NOT count the vote.
 */
async function votePoll(sock, jid, serverId, names) {
    if (!names || !names.length) throw new Error('no valid option');
    if (!/^\d{1,12}$/.test(String(serverId))) throw new Error('bad poll id');
    const k = _key(jid, serverId);
    sock._votedPolls = sock._votedPolls || new Set();
    if (sock._votedPolls.has(k)) throw new Error('already voted');

    const res = await sock.query({
        tag: 'message',
        attrs: {
            to: jid,
            id: '3EB0' + crypto.randomBytes(9).toString('hex').toUpperCase(),
            server_id: String(serverId),
            type: 'poll'
        },
        content: [
            { tag: 'meta', attrs: { polltype: 'vote' } },
            {
                tag: 'votes',
                attrs: {},
                content: names.map(n => ({
                    tag: 'vote',
                    attrs: {},
                    content: crypto.createHash('sha256').update(String(n), 'utf8').digest()
                }))
            }
        ]
    });

    // refuse to report success on an error ack
    const errAttr = res && res.attrs && res.attrs.error;
    const errChild = res && Array.isArray(res.content) && res.content.find(c => c && c.tag === 'error');
    if (errAttr || errChild) {
        const code = errAttr || (errChild.attrs && (errChild.attrs.code || errChild.attrs.text)) || 'error';
        throw new Error(`vote rejected by WhatsApp (${code})`);
    }

    sock._votedPolls.add(k);
    if (sock._votedPolls.size > 200) sock._votedPolls.delete(sock._votedPolls.values().next().value);
    return res;
}

module.exports = { extractPoll, rememberPoll, getPoll, pickOptions, votePoll, rememberMsgId, getMsgId };
