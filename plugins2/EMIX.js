// plugins/emojikitchen.js

const { cmd } = require('../command');

const METADATA_URL = "https://raw.githubusercontent.com/xsalazar/emoji-kitchen-backend/main/app/metadata.json";
let cachedMetadata = null;

async function loadMetadata() {
  if (cachedMetadata) return cachedMetadata;
  const res = await fetch(METADATA_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch metadata: HTTP ${res.status}`);
  }
  cachedMetadata = await res.json();
  return cachedMetadata;
}

function emojiToCodepoint(emojiChar) {
  const codepoints = [...emojiChar].map((c) =>
    c.codePointAt(0).toString(16).padStart(4, "0")
  );
  return codepoints.join("-");
}

function findCombos(metadata, leftEmoji, rightEmoji) {
  const leftCp = emojiToCodepoint(leftEmoji);
  const entry = metadata.data[leftCp];
  if (!entry) return [];

  const rightCp = emojiToCodepoint(rightEmoji);
  return entry.combinations.filter((c) => {
    const rightComboCp = emojiToCodepoint(c.rightEmoji);
    return rightComboCp === rightCp;
  });
}

cmd({
    pattern: 'emix',
    desc: 'Combine two emojis using Google Emoji Kitchen',
    category: 'fun',
    react: '🧩',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        if (args.length < 2) {
            const helpText = `🧩 *EMOJI KITCHEN (EMIX)* 🧩\n\n*🔹 Usage:*\n• \`.emix <emoji1> <emoji2>\`\n\n*🔹 Example:*\n• \`.emix 😀 🎉\`\n\n*⚡ Powered by ZETA MD*`;
            return reply(helpText);
        }

        const loading = await reply(`*🍳 Mixing emojis...*`);

        const metadata = await loadMetadata();
        const [e1, e2] = args;

        let combos = findCombos(metadata, e1, e2);
        let order = `${e1} + ${e2}`;
        if (combos.length === 0) {
            combos = findCombos(metadata, e2, e1);
            order = `${e2} + ${e1}`;
        }

        if (combos.length === 0) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *No combination found for "${e1}" and "${e2}".*`);
        }

        const imageUrl = combos[0].gStaticUrl;

        await conn.sendMessage(from, {
            image: { url: imageUrl },
            caption: `🧩 *Emoji Kitchen Mix:* ${order}\n\n*⚡ Powered by ZETA MD*`
        }, { quoted: mek });

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    } catch (error) {
        console.error('Emix plugin error:', error);
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        return reply(`❌ *Failed to mix emojis. Please try again with valid emojis.*`);
    }
});
