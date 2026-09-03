// plugins/fancy1.js

const { cmd } = require('../command');

const maps = {};
function buildMap(name, upperStart, lowerStart, digitStart) {
  const upper = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const lower = [...'abcdefghijklmnopqrstuvwxyz'];
  const digits = [...'0123456789'];
  const map = {};
  upper.forEach((c,i)=> map[c] = upperStart ? String.fromCodePoint(upperStart+i) : c);
  lower.forEach((c,i)=> map[c] = lowerStart ? String.fromCodePoint(lowerStart+i) : c);
  if (digitStart) digits.forEach((c,i)=> map[c] = String.fromCodePoint(digitStart+i));
  maps[name] = map;
}

buildMap('Bold', 0x1D400, 0x1D41A, 0x1D7CE);
buildMap('Italic', 0x1D434, 0x1D44E, null);
buildMap('Bold Italic', 0x1D468, 0x1D482, null);
buildMap('Script', 0x1D49C, 0x1D4B6, null);
buildMap('Double-Struck', 0x1D538, 0x1D552, 0x1D7D8);
buildMap('Gothic', 0x1D504, 0x1D51E, null);
buildMap('Sans Bold', 0x1D5D4, 0x1D5EE, 0x1D7EC);
buildMap('Monospace', 0x1D670, 0x1D68A, 0x1D7F6);
buildMap('Bubble', 0x24B6, 0x24D0, null);
maps['Bubble']['0'] = '⓪';
buildMap('Fullwidth', 0xFF21, 0xFF41, 0xFF10);
maps['Squared'] = {};
[...'abcdefghijklmnopqrstuvwxyz'].forEach((c,i)=> maps['Squared'][c] = String.fromCodePoint(0x1F130+i));
[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].forEach((c,i)=> maps['Squared'][c] = String.fromCodePoint(0x1F130+i));

const smallCaps = {A:'ᴀ',B:'ʙ',C:'ᴄ',D:'ᴅ',E:'ᴇ',F:'ꜰ',G:'ɢ',H:'ʜ',I:'ɪ',J:'ᴊ',K:'ᴋ',L:'ʟ',M:'ᴍ',N:'ɴ',O:'ᴏ',P:'ᴘ',Q:'ǫ',R:'ʀ',S:'s',T:'ᴛ',U:'ᴜ',V:'ᴠ',W:'ᴡ',X:'x',Y:'ʏ',Z:'ᴢ'};
maps['Small Caps'] = {};
Object.keys(smallCaps).forEach(k=>{ maps['Small Caps'][k]=smallCaps[k]; maps['Small Caps'][k.toLowerCase()]=smallCaps[k]; });

const upsideDown = {a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z'};
maps['Upside Down'] = {};
Object.keys(upsideDown).forEach(k=>{ maps['Upside Down'][k]=upsideDown[k]; maps['Upside Down'][k.toUpperCase()]=upsideDown[k]; });

function convert(text, map) {
  return [...text].map(ch => map[ch] !== undefined ? map[ch] : ch).join('');
}

const templates = {
  "Fonts": [
    ['Bold', t => convert(t, maps['Bold'])],
    ['Italic', t => convert(t, maps['Italic'])],
    ['Bold Italic', t => convert(t, maps['Bold Italic'])],
    ['Script', t => convert(t, maps['Script'])],
    ['Double-Struck', t => convert(t, maps['Double-Struck'])],
    ['Gothic', t => convert(t, maps['Gothic'])],
    ['Sans Bold', t => convert(t, maps['Sans Bold'])],
    ['Monospace', t => convert(t, maps['Monospace'])],
    ['Bubble', t => convert(t, maps['Bubble'])],
    ['Fullwidth', t => convert(t, maps['Fullwidth'])],
    ['Squared', t => convert(t, maps['Squared'])],
    ['Small Caps', t => convert(t, maps['Small Caps'])],
    ['Upside Down', t => convert(t, maps['Upside Down'])],
  ],
  "Gaming": [
    ['Crown Boss', t => `꧁☬${convert(t, maps['Monospace'])}☬꧂`],
    ['Pro Tag', t => `≛ᴾᴿᴼ≛${t.toUpperCase()}≛ᴮᴼˢˢ≛`],
    ['Skull Reaper', t => `꧁☠︎${convert(t, maps['Gothic'])}☠︎꧂`],
    ['Warrior Blade', t => `▬▬ι═══════► ${t.toUpperCase()} ◄═══════ι▬▬`],
    ['Ninja Dot', t => `×͜× ${convert(t, maps['Monospace'])}`],
    ['King Sword', t => `♔〘${convert(t, maps['Squared'])}〙♔`],
    ['Fire Guild', t => `亗 ${convert(t, maps['Monospace'])} ×͜×`],
    ['Elite 007', t => `★ᴄ͢͢͢ʀɪᴍɪɴᴀʟ ${convert(t, maps['Monospace'])} ⁰⁰⁷★࿐`],
    ['Alone Boy', t => `×͜×ㅤ${convert(t, maps['Monospace'])}ㅤ`],
    ['Battle Flash', t => `⚡️${t}`],
  ],
  "Cute / Love": [
    ['Heart Wrap', t => `♡⃝${convert(t, maps['Script'])}♡⃝`],
    ['Soft Blossom', t => `꧁❀ ${convert(t, maps['Italic'])} ❀꧂`],
    ['Cute Face', t => `(っ◔◡◔)っ ♥ ${t} ♥`],
    ['My Love', t => `${convert(t, maps['Script'])}`],
    ['Flower Frame', t => `✧༝ ${convert(t, maps['Script'])} ༝✧`],
    ['Sparkle Soft', t => `⋆⭒˚｡⋆ ${convert(t, maps['Italic'])} ⋆⭒˚｡⋆`],
    ['Adorable', t => `꧁(✿◠‿◠) ${convert(t, maps['Bubble'])} ✦`],
    ['Elegant Bio', t => `✿⋆｡${t}｡⋆✿`],
  ],
  "Symbols / Cool": [
    ['Star Wrap', t => `★彡 ${t} 彡★`],
    ['Sparkle', t => `✦･ﾟ✧ ${t} ✧ﾟ･✦`],
    ['Dot Border', t => `•｡◦ ${t} ◦｡•`],
    ['Petals', t => `꧁࿇${t}࿇꧂`],
    ['Royal Crown', t => `꧁༒♛${convert(t, maps['Gothic'])}♛༒꧂`],
    ['Moon Star', t => `☾𓂃 ${t} 𓂃☽`],
    ['Box Blocks', t => [...t].map(c=>'░'+c+'░').join('')],
    ['Underline', t => [...t].map(c=>c+'\u0332').join('')],
    ['Strike', t => [...t].map(c=>c+'\u0336').join('')],
    ['Xx Style', t => `᙭㋡ ${t} ㋡᙭`],
    ['Wave Tilde', t => `~${t}~`],
    ['Blade Line', t => `▄︻デ ${convert(t, maps['Script'])} ═━一`],
  ],
};

cmd({
    pattern: 'fancy1',
    desc: 'Generate stylish names, fonts and decorative text variants',
    category: 'tools',
    react: '✨',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const text = args.join(' ').trim();

        if (!text) {
            let menuText = `✨ *STYLISH NAME & FANCY TEXT GENERATOR* ✨\n\n`;
            menuText += `*🔹 Usage:*\n• \`.fancy1 <your name>\`\n\n`;
            menuText += `*🔹 Example:*\n• \`.fancy1 Kasun\`\n\n`;
            menuText += `*🔹 Categories Included:* Fonts, Gaming, Cute / Love, Symbols / Cool\n\n`;
            menuText += `*⚡ Powered by ZETA MD*`;
            return reply(menuText);
        }

        let outputText = `✨ *STYLISH STYLES FOR:* \`${text}\` ✨\n\n`;

        for (const [category, styles] of Object.entries(templates)) {
            outputText += `📂 *${category}*\n`;
            styles.forEach(([name, fn]) => {
                try {
                    const converted = fn(text);
                    outputText += `• *${name}:* ${converted}\n`;
                } catch (e) {
                    // skip error item
                }
            });
            outputText += `\n`;
        }

        outputText += `*⚡ Powered by ZETA MD*`;

        // If message is too long, split or send directly (WhatsApp handles long text well up to certain limits)
        return reply(outputText);

    } catch (error) {
        console.error('Fancy1 plugin error:', error);
        return reply(`❌ *Failed to generate stylish text. Please try again.*`);
    }
});
