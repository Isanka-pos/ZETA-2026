// plugins2/POLL.js
// Demo plugin for the new "Poll update messages" support in @dnuzi/baileys.
//
// .poll Question? | Option 1 | Option 2 | Option 3
//
// Creates a real WhatsApp poll and tracks votes live. WA only sends vote
// info as an ENCRYPTED pollUpdateMessage — this plugin decrypts each vote
// itself (decryptPollVote) and re-aggregates the tally (getAggregateVotesInPollMessage)
// every time someone votes, then posts the updated results in the chat.

const { cmd } = require('../command');
const {
    decryptPollVote,
    getAggregateVotesInPollMessage,
    getKeyAuthor,
    jidNormalizedUser
} = require('@whiskeysockets/baileys');

// pollCreationMessage.id -> { chatId, creatorJid, encKey, message, question, pollUpdates }
const activePolls = new Map();

function attachPollListener(conn) {
    // Only attach once per socket connection — .poll can be called many
    // times, we don't want to stack up duplicate listeners each time.
    if (conn._pollUpdateListenerAttached) return;
    conn._pollUpdateListenerAttached = true;

    conn.ev.on('messages.upsert', async ({ messages }) => {
        for (const msg of messages) {
            try {
                const content = msg.message;
                if (!content?.pollUpdateMessage) continue;

                const creationKey = content.pollUpdateMessage.pollCreationMessageKey;
                const pollId = creationKey?.id;
                const poll = pollId && activePolls.get(pollId);
                if (!poll) continue; // vote for a poll we're not tracking — ignore

                const meId = jidNormalizedUser(conn.user.id);
                const voterJid = getKeyAuthor(msg.key, meId);

                const vote = decryptPollVote(content.pollUpdateMessage.vote, {
                    pollEncKey: poll.encKey,
                    pollCreatorJid: poll.creatorJid,
                    pollMsgId: pollId,
                    voterJid
                });

                poll.pollUpdates.push({
                    pollUpdateMessageKey: msg.key,
                    vote,
                    senderTimestampMs: Number(content.pollUpdateMessage.senderTimestampMs || Date.now())
                });

                const results = getAggregateVotesInPollMessage(
                    { message: poll.message, pollUpdates: poll.pollUpdates },
                    meId
                );

                const tally = results
                    .filter(r => r.voters.length)
                    .sort((a, b) => b.voters.length - a.voters.length)
                    .map(r => `┃ ${r.name} — ${r.voters.length} vote${r.voters.length === 1 ? '' : 's'}`)
                    .join('\n') || '┃ (no votes yet)';

                await conn.sendMessage(poll.chatId, {
                    text: `📊 *Poll Update*\n\n${poll.question}\n\n${tally}`
                });

            } catch (e) {
                console.log('POLL VOTE DECRYPT ERROR =>', e.message);
            }
        }
    });
}

cmd({
    pattern: 'poll',
    desc: 'Create a poll and track live votes',
    category: 'tools',
    react: '📊',
    filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
    try {
        attachPollListener(conn);

        if (!q || !q.includes('|')) {
            return reply('📊 *Usage:*\n.poll Question? | Option 1 | Option 2 | Option 3\n\nMinimum 2 options, maximum 12.');
        }

        const parts = q.split('|').map(s => s.trim()).filter(Boolean);
        const question = parts.shift();
        const options = parts;

        if (!question || options.length < 2) {
            return reply('❌ Need a question and at least 2 options.\n\n.poll Question? | Option 1 | Option 2');
        }
        if (options.length > 12) {
            return reply('❌ Max 12 options allowed.');
        }

        const sent = await conn.sendMessage(from, {
            poll: { name: question, values: options, selectableCount: 1 }
        }, { quoted: mek });

        const meId = jidNormalizedUser(conn.user.id);

        activePolls.set(sent.key.id, {
            chatId: from,
            creatorJid: meId,
            encKey: sent.message.messageContextInfo.messageSecret,
            message: sent.message,
            question,
            pollUpdates: []
        });

    } catch (e) {
        console.log(e);
        reply(`❌ Error: ${e.message}`);
    }
});

