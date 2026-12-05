// plugins2/GITREVERSE.js — .gitreverse  (supunofc.site gitreverse API)
// .gitreverse <website or repo link>  → the AI works backwards from the link and writes
//                                       the prompt / description that would recreate it.
const { cmd } = require('../command');
const supun = require('../lib/supun-api');

const busy = new Set();
const lastUse = new Map();
const COOLDOWN_MS = 20000;

function normalizeUrl(raw) {
    let t = String(raw || '').trim().split(/\s+/)[0];
    if (!t) return null;
    if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
    try {
        const u = new URL(t);
        if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
        return u.toString();
    } catch (_) { return null; }
}

cmd({
    pattern: 'gitreverse',
    alias: ['reverseprompt', 'greverse'],
    desc: 'Reverse a website / repo link into an AI prompt',
    category: 'ai',
    react: '🔁',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, prefix, sender }) => {
    const p = prefix || '.';
    const url = normalizeUrl(q);
    if (!url) {
        return reply(`🔁 *GIT REVERSE*\n\nSend a website or GitHub link and the AI writes the prompt that would recreate it.\n\n*Use:*\n\`${p}gitreverse https://linear.app\`\n\`${p}gitreverse https://github.com/user/repo\``);
    }

    const key = sender || from;
    if (busy.has(key)) return reply('⏳ Your previous request is still running.');
    const wait = COOLDOWN_MS - (Date.now() - (lastUse.get(key) || 0));
    if (wait > 0) return reply(`⏳ Please wait *${Math.ceil(wait / 1000)}s* before the next request.`);

    busy.add(key);
    try {
        await conn.sendMessage(from, { react: { text: '🔍', key: mek.key } });
        let told = false;
        const raw = await supun.gitReverse(url, {
            onRetry: () => { if (!told) { told = true; reply('⏳ *This site takes a while to analyse — still working, please wait…*').catch(() => {}); } }
        });
        lastUse.set(key, Date.now());
        const out = supun.cleanChat(raw, 60000);
        const head = `🔁 *GIT REVERSE*\n🔗 ${url}`;

        if (out.length <= 3200) {
            await conn.sendMessage(from, { text: `${head}\n\n${out}\n\n> ⚡ *Powered by ZETA MD*` }, { quoted: mek });
        } else {
            await conn.sendMessage(from, {
                document: Buffer.from(out, 'utf8'),
                mimetype: 'text/plain',
                fileName: 'gitreverse-prompt.txt',
                caption: `${head}\n\n📎 Result is long — sent as a file.\n\n> ⚡ *Powered by ZETA MD*`
            }, { quoted: mek });
        }
        return await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error('[gitreverse] error:', e.message);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        return reply(`❌ *Git Reverse failed:* ${e.message || 'API error'}`);
    } finally {
        busy.delete(key);
    }
});
