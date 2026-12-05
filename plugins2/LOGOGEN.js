// plugins2/LOGOGEN.js — .logogen  (supunofc.site logo-gen API)
// .logogen Zeta MD | anime      → logo designs for the text, filtered by a keyword
// NOTE: the API searches design.com logo templates and puts YOUR text into them — they are previews
//       of ready-made designs (not AI-drawn images).
const { cmd } = require('../command');
const supun = require('../lib/supun-api');

const busy = new Set();
const lastUse = new Map();
const COOLDOWN_MS = 20000;
const SHOW = 4;

cmd({
    pattern: 'logogen',
    alias: ['logomaker', 'makelogo'],
    desc: 'Make logo previews for your name (AI)',
    category: 'ai',
    react: '🎨',
    filename: __filename
},
async (conn, mek, m, { from, reply, q, prefix, sender }) => {
    const p = prefix || '.';
    const raw = String(q || '').trim();
    if (!raw) {
        return reply(`🎨 *LOGO GEN*\n\nSend your name and (optional) a theme keyword.\n\n*Use:*\n\`${p}logogen Zeta MD\`\n\`${p}logogen Zeta MD | anime\`\n\`${p}logogen Dina Gaming | gaming\``);
    }
    const [textPart, keyPart] = raw.split('|').map(s => s && s.trim());
    const text = (textPart || '').slice(0, 40);
    const keywords = (keyPart || 'logo').slice(0, 40);
    if (!text) return reply('❌ Please write the logo text.');

    const key = sender || from;
    if (busy.has(key)) return reply('⏳ Your previous logo request is still running.');
    const wait = COOLDOWN_MS - (Date.now() - (lastUse.get(key) || 0));
    if (wait > 0) return reply(`⏳ Please wait *${Math.ceil(wait / 1000)}s* before the next request.`);

    busy.add(key);
    try {
        await conn.sendMessage(from, { react: { text: '🎨', key: mek.key } });
        let told = false;
        const d = await supun.call('logo-gen', { text, keywords }, {
            timeout: 60000,
            onRetry: () => { if (!told) { told = true; reply('⏳ *The server is busy — retrying, please wait…*').catch(() => {}); } }
        });
        lastUse.set(key, Date.now());
        const assets = ((d && d.result && d.result.assets) || []).filter(a => a && a.imageUrl);
        if (!assets.length) {
            await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
            return reply(`❌ No logos found for *${keywords}*. Try another keyword (e.g. gaming, cat, music).`);
        }
        // keywords that match the theme first, then the rest
        const picks = assets.slice(0, SHOW);
        let sent = 0;
        for (const a of picks) {
            try {
                await conn.sendMessage(from, {
                    image: { url: a.imageUrl },
                    caption: `🎨 *${a.designName ? a.designName.trim() : 'Logo'}*\n✏️ ${text}${a.isFree ? '\n🆓 free design' : ''}`
                }, { quoted: mek });
                sent++;
            } catch (e) { console.error('[logogen] image send failed:', e.message); }
        }
        if (!sent) return reply('❌ Could not send the logo previews. Please try again.');
        await conn.sendMessage(from, { text: `✅ *${sent}* logo previews for *${text}*\n\n> ⚡ *Powered by ZETA MD*` }, { quoted: mek });
        return await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error('[logogen] error:', e.message);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } }).catch(() => {});
        return reply(`❌ *Logo generation failed:* ${e.message || 'API error'}`);
    } finally {
        busy.delete(key);
    }
});
