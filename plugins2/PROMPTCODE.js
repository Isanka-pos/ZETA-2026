// plugins2/PROMPTCODE.js — .promptcode  (supunofc.site promptcode API)
// .promptcode <what to build>                      → Node.js code
// .promptcode python simple calculator             → first word = language (if it is a known one)
// Long code is sent as a file, short code as a message.
const { cmd } = require('../command');
const supun = require('../lib/supun-api');

const LANGS = {
    nodejs: 'js', node: 'js', javascript: 'js', js: 'js', typescript: 'ts', ts: 'ts', python: 'py', py: 'py',
    java: 'java', php: 'php', c: 'c', cpp: 'cpp', csharp: 'cs', go: 'go', rust: 'rs', kotlin: 'kt', swift: 'swift',
    ruby: 'rb', dart: 'dart', html: 'html', css: 'css', sql: 'sql', bash: 'sh', shell: 'sh'
};
const NORMALIZE = { node: 'nodejs', js: 'javascript', ts: 'typescript', py: 'python', shell: 'bash' };

const busy = new Set();
const lastUse = new Map();
const COOLDOWN_MS = 15000;

/** first ```fenced``` block if the answer has one, else the whole answer */
function pickCode(text) {
    const m = String(text).match(/```[a-zA-Z0-9+#-]*\n([\s\S]*?)```/);
    return (m ? m[1] : String(text)).trim();
}

cmd({
    pattern: 'promptcode',
    alias: ['pcode', 'aicode', 'codegen'],
    desc: 'Generate code from a prompt (AI)',
    category: 'ai',
    react: '👨‍💻',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, prefix, sender }) => {
    const p = prefix || '.';
    const text = String(q || '').trim();
    if (!text) {
        return reply(`👨‍💻 *PROMPT CODE*\n\nWrite what you want and the AI writes the code.\n\n*Use:*\n\`${p}promptcode create a simple pair bot\`\n\`${p}promptcode python simple calculator\`\n\n*Languages:* nodejs (default), python, java, php, c, cpp, csharp, go, rust, kotlin, swift, ruby, dart, html, css, sql, bash`);
    }

    // language = first word when it is a known one
    const words = text.split(/\s+/);
    let language = 'nodejs';
    let prompt = text;
    if (words.length > 1 && LANGS[words[0].toLowerCase()]) {
        const w = words[0].toLowerCase();
        language = NORMALIZE[w] || w;
        prompt = words.slice(1).join(' ');
    }
    prompt = prompt.slice(0, 800);

    const key = sender || from;
    if (busy.has(key)) return reply('⏳ Your previous code request is still running.');
    const wait = COOLDOWN_MS - (Date.now() - (lastUse.get(key) || 0));
    if (wait > 0) return reply(`⏳ Please wait *${Math.ceil(wait / 1000)}s* before the next request.`);

    busy.add(key);
    try {
        await conn.sendMessage(from, { react: { text: '⌨️', key: mek.key } });
        let told = false;
        const raw = await supun.promptCode(prompt, language, {
            onRetry: () => { if (!told) { told = true; reply('⏳ *The AI server is busy — retrying, please wait…*').catch(() => {}); } }
        });
        lastUse.set(key, Date.now());
        const code = pickCode(raw);
        const ext = LANGS[language] || 'txt';
        const head = `👨‍💻 *PROMPT CODE*\n🧩 *Language:* ${language}\n📝 *Prompt:* ${prompt.length > 100 ? prompt.slice(0, 100) + '…' : prompt}`;

        if (code.length <= 3000) {
            await conn.sendMessage(from, { text: `${head}\n\n\`\`\`${code}\`\`\`\n\n> ⚡ *Powered by ZETA MD*` }, { quoted: mek });
        } else {
            await conn.sendMessage(from, {
                document: Buffer.from(code, 'utf8'),
                mimetype: 'text/plain',
                fileName: `zeta-code.${ext}`,
                caption: `${head}\n\n📎 Code is long — sent as a file.\n\n> ⚡ *Powered by ZETA MD*`
            }, { quoted: mek });
        }
        return await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error('[promptcode] error:', e.message);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        return reply(`❌ *Code generation failed:* ${e.message || 'API error'}`);
    } finally {
        busy.delete(key);
    }
});
