const { cmd } = require('../command');
const axios = require('axios');

// ═══════════════════════════════════════════════
//              🤖 𝐀𝐂𝐃 𝐀𝐈 𝐒𝐄𝐓𝐓𝐈𝐍𝐆𝐒
// ═══════════════════════════════════════════════

// 👇 මෙතනට ඔයාගේ NEW OpenAI API Key එක දාන්න
const OPENAI_API_KEY = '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';

// OpenAI model
const OPENAI_MODEL = 'gpt-5.6-luna';

const OPENAI_API_URL =
    'https://api.openai.com/v1/responses';

// Maximum question length
const MAX_INPUT = 6000;

// Number of previous messages remembered
const MAX_HISTORY = 8;

// User conversation memory
const conversations = new Map();


// ═══════════════════════════════════════════════
//              🧠 MEMORY SYSTEM
// ═══════════════════════════════════════════════

function getHistory(jid) {

    if (!conversations.has(jid)) {
        conversations.set(jid, []);
    }

    return conversations.get(jid);
}


// ═══════════════════════════════════════════════
//              📝 RESPONSE EXTRACTOR
// ═══════════════════════════════════════════════

function getAIText(data) {

    if (
        typeof data?.output_text === 'string' &&
        data.output_text.trim()
    ) {
        return data.output_text.trim();
    }

    const output = Array.isArray(data?.output)
        ? data.output
        : [];

    const parts = [];

    for (const item of output) {

        if (!Array.isArray(item?.content)) {
            continue;
        }

        for (const content of item.content) {

            if (typeof content?.text === 'string') {
                parts.push(content.text);
            }
        }
    }

    return parts.join('\n').trim();
}


// ═══════════════════════════════════════════════
//              💬 WHATSAPP FORMAT
// ═══════════════════════════════════════════════

function formatResponse(text) {

    return text
        .split('\n')
        .map(line => `┃ ${line}`)
        .join('\n');
}


// ═══════════════════════════════════════════════
//              🤖 ACD AI COMMAND
// ═══════════════════════════════════════════════

cmd({

    pattern: 'acdai',

    react: '🤖',

    desc: 'ACD AI Chat & Coding Assistant',

    category: 'ai',

    filename: __filename

}, async (
    sock,
    mek,
    m,
    {
        from,
        q,
        reply
    }
) => {

    // ═══════════════════════════════════════════
    // 🔑 API KEY CHECK
    // ═══════════════════════════════════════════

    if (
        !OPENAI_API_KEY ||
        OPENAI_API_KEY === 'PASTE_NEW_API_KEY_HERE'
    ) {

        return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ ❌ 𝐀𝐏𝐈 𝐊𝐄𝐘 𝐍𝐎𝐓 𝐒𝐄𝐓
┃
┃ ACD-OPENAI.js file එකේ
┃ OPENAI_API_KEY variable එකට
┃ ඔයාගේ OpenAI API key එක දාන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
        );
    }


    // ═══════════════════════════════════════════
    // 💬 QUESTION
    // ═══════════════════════════════════════════

    const question = String(q || '').trim();


    if (!question) {

        return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ 👋 𝐇𝐄𝐋𝐋𝐎!
┃
┃ මගෙන් ඕනෑම දෙයක් අහන්න.
┃
┃ 💬 𝐀𝐈 𝐂𝐇𝐀𝐓
┃ ─────────────────
┃ ✦ .acdai ඔයා කවුද?
┃ ✦ .acdai අද දවස ගැන කියන්න
┃ ✦ .acdai Explain AI
┃
┃ 💻 𝐂𝐎𝐃𝐈𝐍𝐆 𝐀𝐒𝐒𝐈𝐒𝐓𝐀𝐍𝐓
┃ ─────────────────
┃ ✦ .acdai JavaScript calculator එකක්
┃ ✦ .acdai Python login system එකක්
┃ ✦ .acdai මේ code එකේ bug එක හදන්න
┃ ✦ .acdai Node.js API එකක් හදන්න
┃
┃ 🧠 Sinhala • Singlish • English
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
        );
    }


    // ═══════════════════════════════════════════
    // 📏 INPUT LIMIT
    // ═══════════════════════════════════════════

    if (question.length > MAX_INPUT) {

        return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ ❌ 𝐌𝐄𝐒𝐒𝐀𝐆𝐄 𝐓𝐎𝐎 𝐋𝐎𝐍𝐆
┃
┃ Maximum: ${MAX_INPUT} characters
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
        );
    }


    // ═══════════════════════════════════════════
    // 🧠 GET USER MEMORY
    // ═══════════════════════════════════════════

    const history = getHistory(from);


    const input = [
        ...history,
        {
            role: 'user',
            content: question
        }
    ];


    // ═══════════════════════════════════════════
    // 🧠 AI INSTRUCTIONS
    // ═══════════════════════════════════════════

    const instructions = `
You are 𝐀𝐂𝐃 𝐀𝐈, an advanced AI assistant inside a WhatsApp bot.

GENERAL AI CHAT:
- Understand Sinhala, Singlish and English.
- Reply naturally in the user's language when possible.
- Be friendly, helpful and accurate.
- Keep answers easy to read on WhatsApp.
- Use headings and bullet points when useful.

CODING ASSISTANT:
- You are an expert programming assistant.
- Support JavaScript, Node.js, Python, HTML, CSS, JSON, SQL,
  Bash and other common programming languages.
- Write clean, working and maintainable code.
- Explain code when requested.
- Find bugs and explain the cause.
- Provide corrected code when fixing errors.
- Do not unnecessarily rewrite unrelated code.
- Respect the user's existing framework and coding style.
- Mention required npm packages or dependencies when necessary.
- For WhatsApp bots, pay special attention to:
  async/await, promises, event handlers, JIDs,
  message objects, APIs and error handling.
- Put programming code inside proper Markdown code blocks.
- Never reveal API keys, passwords, tokens or secrets.
- Never repeat secrets supplied by the user.
- If the user gives an error log, identify the likely cause
  and provide a practical fix.
`;



    // ═══════════════════════════════════════════
    // 🚀 OPENAI REQUEST
    // ═══════════════════════════════════════════

    try {

        const response = await axios.post(

            OPENAI_API_URL,

            {
                model: OPENAI_MODEL,

                instructions: instructions,

                input: input,

                max_output_tokens: 1800
            },

            {
                headers: {

                    'Authorization':
                        `Bearer ${OPENAI_API_KEY}`,

                    'Content-Type':
                        'application/json'
                },

                timeout: 60000
            }
        );


        // ═══════════════════════════════════════
        // 🤖 GET AI ANSWER
        // ═══════════════════════════════════════

        const answer = getAIText(response.data);


        if (!answer) {

            return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ ❌ AI response එකක්
┃ ලැබුණේ නැහැ.
┃
┃ 🔄 නැවත උත්සාහ කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
            );
        }


        // ═══════════════════════════════════════
        // 🧠 SAVE CONVERSATION
        // ═══════════════════════════════════════

        history.push(

            {
                role: 'user',
                content: question
            },

            {
                role: 'assistant',
                content: answer
            }

        );


        // Keep only recent messages
        while (
            history.length >
            MAX_HISTORY * 2
        ) {

            history.shift();
        }


        // ═══════════════════════════════════════
        // 📤 SEND RESPONSE
        // ═══════════════════════════════════════

        const formattedAnswer =
            formatResponse(answer);


        await sock.sendMessage(

            from,

            {
                text:
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
${formattedAnswer}
┃
╰━━〔 𝐏𝐎𝐖𝐄𝐑𝐄𝐃 𝐁𝐘 𝐎𝐏𝐄𝐍𝐀𝐈 〕━━╯`
            },

            {
                quoted: mek
            }

        );

    }


    // ═══════════════════════════════════════════
    //              ❌ ERROR HANDLING
    // ═══════════════════════════════════════════

    catch (error) {

        const status =
            error?.response?.status;

        const apiError =
            error?.response?.data?.error?.message ||
            error?.message ||
            'Unknown error';


        console.error(
            '[ACD AI ERROR]',
            status || '',
            apiError
        );


        // ───────────────────────────────────────
        // Invalid API key
        // ───────────────────────────────────────

        if (status === 401) {

            return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ ❌ 𝐈𝐍𝐕𝐀𝐋𝐈𝐃 𝐀𝐏𝐈 𝐊𝐄𝐘
┃
┃ OpenAI API key එක
┃ check කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
            );
        }


        // ───────────────────────────────────────
        // Rate limit / quota
        // ───────────────────────────────────────

        if (status === 429) {

            return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ ⏳ 𝐑𝐀𝐓𝐄 𝐋𝐈𝐌𝐈𝐓
┃
┃ OpenAI quota / rate limit
┃ එකක් තියෙනවා.
┃
┃ ටිකකින් නැවත උත්සාහ කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
            );
        }


        // ───────────────────────────────────────
        // OpenAI server error
        // ───────────────────────────────────────

        if (status >= 500) {

            return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ ⚠️ 𝐎𝐏𝐄𝐍𝐀𝐈 𝐒𝐄𝐑𝐕𝐄𝐑 𝐄𝐑𝐑𝐎𝐑
┃
┃ ටිකකින් නැවත උත්සාහ කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
            );
        }


        // ───────────────────────────────────────
        // General error
        // ───────────────────────────────────────

        return reply(
`╭━━〔 🤖 𝐀𝐂𝐃 𝐀𝐈 〕━━╮
┃
┃ ❌ 𝐀𝐈 𝐄𝐑𝐑𝐎𝐑
┃
┃ Response එක ගන්න බැරි වුණා.
┃
┃ 🔄 නැවත උත්සාහ කරන්න.
┃
╰━━━━━━━━━━━━━━━━━━━━╯`
        );
    }
});


// ═══════════════════════════════════════════════
//                 𝐄𝐍𝐃 𝐎𝐅 𝐏𝐋𝐔𝐆𝐈𝐍
// ═══════════════════════════════════════════════