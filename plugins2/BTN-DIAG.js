// plugins2/BTN-DIAG.js — .btntest : button diagnostics (shows which baileys / mode is used and tests every button type)
const { cmd } = require('../command');
const config = require('../config');
const compat = require('../lib/dnuzi-compat');
const { sendInteractive } = require('../lib/buttons');

cmd({
    pattern: 'btntest',
    alias: ['buttontest', 'btndiag'],
    desc: 'Test WhatsApp buttons (quick reply / link / list) and show the button mode',
    category: 'tools',
    react: '🧪',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const prefix = config.PREFIX || '.';
    const info = compat.libInfo();
    const isGroup = String(from).endsWith('@g.us');
    await reply(
        `🧪 *Button test*\n\n` +
        `📦 Baileys: ${info.name} ${info.version}\n` +
        `⚙️ Mode: ${compat.buttonMode()}\n` +
        `💬 Chat: ${isGroup ? 'group' : 'private (inbox)'}\n` +
        `🛡 Guard: ${String(process.env.BTN_GUARD || 'on')}  ·  Private list -> classic: ${String(process.env.BTN_PRIVATE || 'on') === 'native' ? 'off' : 'on'}\n\n` +
        `Next you should get 3 messages: quick-reply buttons, link button, list.\nTap one of them. A message that does not show means that type is dropped by WhatsApp.`
    );

    const tests = [
        ['quick reply', { text: '1️⃣ Quick-reply buttons', footer: 'btntest', buttons: [
            { type: 'reply', text: '✅ Ping', id: `${prefix}ping` },
            { type: 'reply', text: '📜 Menu', id: `${prefix}menu` } ] }],
        ['link', { text: '2️⃣ Link button', footer: 'btntest', buttons: [
            { type: 'url', text: '🌐 Open WhatsApp', url: 'https://www.whatsapp.com' } ] }],
        ['list', { text: '3️⃣ List (select)', footer: 'btntest', buttons: [
            { type: 'list', title: '📋 Open list', sections: [{ title: 'Test', rows: [
                { title: 'Ping', description: 'runs .ping', id: `${prefix}ping` },
                { title: 'Alive', description: 'runs .alive', id: `${prefix}alive` } ] }] } ] }]
    ];
    const report = [];
    for (const [name, payload] of tests) {
        try { await sendInteractive(conn, from, payload, mek); report.push(`✅ ${name}: sent`); }
        catch (e) { report.push(`❌ ${name}: ${String(e && e.message || e).slice(0, 120)}`); }
        await new Promise((r) => setTimeout(r, 1200));
    }
    return reply(`📋 *Result*\n${report.join('\n')}\n\nSend a screenshot of what you see if a type is missing.`);
});
