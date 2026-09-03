// plugins/emix.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const fs = require('fs');
const path = require('path');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const METADATA_URL = 'https://raw.githubusercontent.com/xsalazar/emoji-kitchen-backend/main/app/metadata.json';
const CACHE_FILE = path.join(__dirname, '../cache/emoji_kitchen.json');

// ============================================
// ===== STATE MANAGEMENT =====
// ============================================
const pending = new Map();
const PENDING_TTL_MS = 3 * 60 * 1000;

function setPending(from, state) {
    const old = pending.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    state.timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, state);
}

function getPending(from) {
    return pending.get(from);
}

// ============================================
// ===== METADATA FUNCTIONS =====
// ============================================

async function loadMetadata(forceUpdate = false) {
    try {
        if (!forceUpdate && fs.existsSync(CACHE_FILE)) {
            console.log('[cache] Loading metadata from cache...');
            const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
            return JSON.parse(raw);
        }

        console.log('[fetch] Downloading metadata...');
        const res = await axios.get(METADATA_URL, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 30000
        });

        if (!res.data) {
            throw new Error('Failed to fetch metadata');
        }

        const dir = path.dirname(CACHE_FILE);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(CACHE_FILE, JSON.stringify(res.data));
        console.log('[cache] Metadata saved to cache');

        return res.data;
    } catch (error) {
        console.error('Metadata error:', error);
        throw new Error(`Failed to load metadata: ${error.message}`);
    }
}

// ============================================
// ===== EMOJI FUNCTIONS =====
// ============================================

function emojiToCodepoint(emojiChar) {
    const codepoints = [...emojiChar].map((c) =>
        c.codePointAt(0).toString(16).padStart(4, '0')
    );
    return codepoints.join('-');
}

function codepointToEmoji(codepointStr) {
    if (!codepointStr) return '';
    try {
        return codepointStr
            .split('-')
            .map((cp) => String.fromCodePoint(parseInt(cp, 16)))
            .join('');
    } catch {
        return '';
    }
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

function findAllCombosFor(metadata, emojiChar) {
    const cp = emojiToCodepoint(emojiChar);
    const entry = metadata.data[cp];
    if (!entry) return [];
    return entry.combinations;
}

function findRandomCombos(metadata, count = 5) {
    const allEmojis = Object.keys(metadata.data);
    const combos = [];
    const used = new Set();

    for (let i = 0; i < Math.min(count, allEmojis.length * 2); i++) {
        const leftCp = allEmojis[Math.floor(Math.random() * allEmojis.length)];
        const entry = metadata.data[leftCp];
        if (entry && entry.combinations && entry.combinations.length > 0) {
            const combo = entry.combinations[Math.floor(Math.random() * entry.combinations.length)];
            const key = `${leftCp}_${combo.rightEmoji}`;
            if (!used.has(key)) {
                used.add(key);
                combos.push({
                    leftEmoji: codepointToEmoji(leftCp),
                    rightEmoji: combo.rightEmoji,
                    url: combo.gStaticUrl,
                    leftCp: leftCp,
                    rightCp: emojiToCodepoint(combo.rightEmoji)
                });
            }
        }
        if (combos.length >= count) break;
    }

    return combos;
}

// ============================================
// ===== DOWNLOAD FUNCTIONS =====
// ============================================

async function downloadImage(url) {
    try {
        const res = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            timeout: 30000
        });

        return Buffer.from(res.data);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

// ============================================
// ===== HELPER FUNCTIONS =====
// ============================================

function isValidEmoji(char) {
    const emojiRegex = /[\u{1F000}-\u{1FFFF}]|[\u{2600}-\u{27BF}]|[\u{FE00}-\u{FEFF}]|[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]/u;
    return emojiRegex.test(char);
}

function formatEmojiList(emojis) {
    if (!emojis || emojis.length === 0) return 'No emojis found';
    return emojis.slice(0, 30).join(' ');
}

// ============================================
// ===== MAIN COMMAND: .emix =====
// ============================================

cmd({
    pattern: 'emix',
    desc: 'Mix emojis with Emoji Kitchen',
    category: 'fun',
    react: '🍳',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '.';
        const query = args.join(' ').trim();

        // ============================================
        // ===== LOAD METADATA =====
        // ============================================
        const metadata = await loadMetadata(false);
        if (!metadata || !metadata.data) {
            return reply(`❌ Failed to load emoji data. Please try again later.`);
        }

        // ============================================
        // ===== HANDLE: RANDOM =====
        // ============================================
        if (query === 'random' || query === 'rand') {
            const loading = await reply(`🍳 Generating random emoji combos...`);

            try {
                const combos = findRandomCombos(metadata, 5);
                if (combos.length === 0) {
                    return reply(`❌ No random combos found. Try again.`);
                }

                let list = `🍳 RANDOM EMOJI COMBOS\n\n`;

                for (let i = 0; i < combos.length; i++) {
                    const c = combos[i];
                    list += `${i + 1}. ${c.leftEmoji} + ${c.rightEmoji}\n`;
                }

                list += `\n📌 Type ${prefix}emix <number> to download as sticker`;

                setPending(from, {
                    type: 'random',
                    combos: combos,
                    metadata: metadata
                });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await reply(list);

            } catch (error) {
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ============================================
        // ===== HANDLE: LIST =====
        // ============================================
        if (query === 'list' || query === 'ls') {
            const emojis = Object.keys(metadata.data)
                .map(cp => codepointToEmoji(cp))
                .filter(e => e);

            const total = emojis.length;
            const sample = emojis.slice(0, 50);

            await reply(`🍳 AVAILABLE EMOJIS

📦 Total: ${total} emojis

📋 Sample:
${formatEmojiList(sample)}${total > 50 ? `\n\n+ ${total - 50} more...` : ''}

💡 Use: ${prefix}emix <emoji1> <emoji2>
🔀 Or: ${prefix}emix random`);
            return;
        }

        // ============================================
        // ===== HANDLE: SEARCH/INFO =====
        // ============================================
        if (query.startsWith('search ') || query.startsWith('info ')) {
            const searchQuery = query.replace(/^(search|info)\s+/, '').trim();
            const cp = emojiToCodepoint(searchQuery);
            const entry = metadata.data[cp];

            if (!entry) {
                return reply(`❌ No data found for: ${searchQuery}\n\nTry a different emoji.`);
            }

            const combos = entry.combinations || [];
            const total = combos.length;
            const emojiChar = codepointToEmoji(cp);

            let list = `🍳 EMOJI INFO

🔤 Emoji: ${emojiChar}
📝 Codepoint: ${cp}
📊 Total Combos: ${total}

`;

            if (total > 0) {
                const sample = combos.slice(0, 10);
                list += `📋 Sample Combos:\n`;
                sample.forEach((c, i) => {
                    list += `${i + 1}. ${emojiChar} + ${c.rightEmoji}\n`;
                });
                if (total > 10) {
                    list += `\n+ ${total - 10} more combos`;
                }
            } else {
                list += `❌ No combos found for this emoji`;
            }

            await reply(list);
            return;
        }

        // ============================================
        // ===== HANDLE: NUMBER SELECTION =====
        // ============================================
        if (query && /^\d+$/.test(query)) {
            const idx = parseInt(query, 10) - 1;
            const state = getPending(from);

            if (!state) {
                return reply(`❌ No active selection. Search first:\n${prefix}emix <emoji1> <emoji2>`);
            }

            let combo = null;

            if (state.type === 'random' && state.combos && state.combos.length > idx) {
                combo = state.combos[idx];
            } else if (state.type === 'search' && state.combos && state.combos.length > idx) {
                combo = state.combos[idx];
            } else {
                return reply(`❌ Invalid selection. Choose 1-${state.combos?.length || 0}`);
            }

            const loading = await reply(`🍳 Creating sticker: ${combo.leftEmoji} + ${combo.rightEmoji}...`);

            try {
                const imageBuffer = await downloadImage(combo.url);

                await conn.sendMessage(from, {
                    sticker: imageBuffer,
                    mimetype: 'image/webp'
                }, { quoted: mek });

                await conn.sendMessage(from, {
                    text: `✅ Sticker Created!

🔀 ${combo.leftEmoji} + ${combo.rightEmoji}
🍳 Made with Emoji Kitchen

💡 Added to your stickers!
⚡ Powered by ZETA MD`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                if (state.timeout) clearTimeout(state.timeout);
                pending.delete(from);

            } catch (error) {
                await reply(`❌ Failed to create sticker: ${error.message}`);
            }
            return;
        }

        // ============================================
        // ===== HANDLE: TWO EMOJIS =====
        // ============================================
        const parts = query.split(/\s+/);
        if (parts.length >= 2) {
            const e1 = parts[0];
            const e2 = parts.slice(1).join('');

            if (!isValidEmoji(e1) || !isValidEmoji(e2)) {
                return reply(`❌ Invalid emojis. Please use valid emoji characters.

Examples:
${prefix}emix 😀 🎉
${prefix}emix 🐱 🐶
${prefix}emix random`);
            }

            const loading = await reply(`🍳 Searching: ${e1} + ${e2}...`);

            try {
                let combos = findCombos(metadata, e1, e2);
                let order = `${e1} + ${e2}`;

                if (combos.length === 0) {
                    combos = findCombos(metadata, e2, e1);
                    order = `${e2} + ${e1}`;
                }

                if (combos.length === 0) {
                    return reply(`❌ No combo found for: ${e1} + ${e2}

💡 Try different emojis or use "random" for suggestions.`);
                }

                const comboList = combos.map(c => ({
                    leftEmoji: e1,
                    rightEmoji: e2,
                    url: c.gStaticUrl,
                    leftCp: emojiToCodepoint(e1),
                    rightCp: emojiToCodepoint(e2)
                }));

                setPending(from, {
                    type: 'search',
                    combos: comboList,
                    query: order
                });

                let list = `🍳 EMOJI COMBO FOUND

🔀 ${order}
📦 Found: ${combos.length} combination${combos.length > 1 ? 's' : ''}

`;

                if (combos.length === 1) {
                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

                    try {
                        const imageBuffer = await downloadImage(combos[0].gStaticUrl);

                        await conn.sendMessage(from, {
                            sticker: imageBuffer,
                            mimetype: 'image/webp'
                        }, { quoted: mek });

                        await conn.sendMessage(from, {
                            text: `✅ Sticker Created!

🔀 ${e1} + ${e2}
🍳 Made with Emoji Kitchen

💡 Added to your stickers!
⚡ Powered by ZETA MD`
                        }, { quoted: mek });

                        if (state?.timeout) clearTimeout(state.timeout);
                        pending.delete(from);

                    } catch (error) {
                        await reply(`❌ Failed to create sticker: ${error.message}`);
                    }
                    return;

                } else {
                    list += `📋 Choose one:\n`;
                    comboList.forEach((c, i) => {
                        list += `${i + 1}. ${c.leftEmoji} + ${c.rightEmoji}\n`;
                    });

                    list += `\n📌 Type ${prefix}emix <number> to download as sticker`;

                    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                    await reply(list);
                }

            } catch (error) {
                await reply(`❌ Error: ${error.message}`);
            }
            return;
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        return reply(`🍳 EMOJI KITCHEN

Usage:
${prefix}emix <emoji1> <emoji2>
${prefix}emix random
${prefix}emix list
${prefix}emix search <emoji>
${prefix}emix <number>

Examples:
${prefix}emix 😀 🎉
${prefix}emix 🐱 🐶
${prefix}emix random
${prefix}emix list
${prefix}emix search 😀

Features:
🔀 Mix two emojis
🎲 Random combinations
📋 List available emojis
🔍 Search emoji combos
📱 Output as sticker

Powered by ZETA MD`);
    } catch (error) {
        console.error('❌ EMIX ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
