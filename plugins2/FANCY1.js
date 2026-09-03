// plugins/fancy1.js

const { cmd } = require('../command');

const maps = {};

function buildMap(name, upperStart, lowerStart, digitStart) {
  const upper = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const lower = [...'abcdefghijklmnopqrstuvwxyz'];
  const digits = [...'0123456789'];
  const map = {};
  upper.forEach((c, i) => map[c] = upperStart ? String.fromCodePoint(upperStart + i) : c);
  lower.forEach((c, i) => map[c] = lowerStart ? String.fromCodePoint(lowerStart + i) : c);
  if (digitStart) digits.forEach((c, i) => map[c] = String.fromCodePoint(digitStart + i));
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

const smallCaps = {A:'ᴀ',B:'ʙ',C:'ᴄ',D:'ᴅ',E:'ᴇ',F:'ꜰ',G:'ɢ',H:'ʜ',I:'ɪ',J:'ᴊ',K:'ᴋ',L:'ʟ',M:'ᴍ',N:'ɴ',O:'ᴏ',P:'ᴘ',Q:'ǫ',R:'ʀ',S:'s',T:'ᴛ',U:'ᴜ',V:'ᴠ',W:'ᴡ',X:'x',Y:'ʏ',Z:'ᴢ'};
maps['Small Caps'] = {};
Object.keys(smallCaps).forEach(k => {
  maps['Small Caps'][k] = smallCaps[k];
  maps['Small Caps'][k.toLowerCase()] = smallCaps[k];
});

const upsideDown = {a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z'};
maps['Upside Down'] = {};
Object.keys(upsideDown).forEach(k => {
  maps['Upside Down'][k] = upsideDown[k];
  maps['Upside Down'][k.toUpperCase()] = upsideDown[k];
});

function convert(text, map) {
  return [...text].map(ch => map[ch] !== undefined ? map[ch] : ch).join('');
}

function withDecoration(text, prefix, suffix) {
  return prefix + text + suffix;
}

cmd({
    pattern: 'fancy1',
    desc: 'Generate fancy and stylish text variants',
    category: 'tools',
    react: '✨',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const text = args.join(' ').trim();

        if (!text) {
            const helpText = `✨ *FANCY TEXT GENERATOR (FANCY1)* ✨\n\n*🔹 Usage:*\n• \`.fancy1 <your text>\`\n\n*🔹 Example:*\n• \`.fancy1 Kasun\`\n\n*⚡ Powered by ZETA MD*`;
            return reply(helpText);
        }

        let resultText = `✨ *FANCY TEXT STYLES* ✨\n\n*Original:* ${text}\n\n`;

        // Generate styles from maps
        Object.keys(maps).forEach(name => {
            const converted = convert(text, maps[name]);
            resultText += `• *${name}:* ${converted}\n`;
        });

        // Decorative styles
        resultText += `• *Sparkle:* ${withDecoration(text, '✦･ﾟ✧ ', ' ✧ﾟ･✦')}\n`;
        resultText += `• *Dot Border:* ${withDecoration(text, '•｡◦ ', ' ◦｡•')}\n`;
        resultText += `• *Star Wrap:* ${withDecoration(text, '★彡 ', ' 彡★')}\n`;
        resultText += `• *Wave:* ${withDecoration(text, '~', '~')}\n`;
        resultText += `• *Strike:* ${[...text].map(c => c + '\u0336').join('')}\n`;
        resultText += `• *Underline:* ${[...text].map(c => c + '\u0332').join('')}\n`;

        resultText += `\n*⚡ Powered by ZETA MD*`;
        return reply(resultText);

    } catch (error) {
        console.error('Fancy1 plugin error:', error);
        return reply(`❌ *Failed to generate fancy text. Please try again.*`);
    }
});

