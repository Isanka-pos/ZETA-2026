const { cmd } = require('../command');

// ── AUTO LOGO TRIGGER ──
// Prefix ekක nathuwama trigger wenawa (`on: 'body'` — pair.js eke AUTO_REPLY
// wage okkoma message body eka check karanawa).
//
// "logo" / "ලෝගෝ" kියන word eka message ekk athule (vaakya ekk madata unath
// hariම) thiyenawnam trigger wenawa — anivaryayenma vaakyaye witharak
// thibba one na.
//
//   • Group ekaka nam      → group ge photo eka (icon) evanawa.
//   • Private/DM ekaka nam → e message eka evapu kenage own DP eka evanawa.
//
// "logo" kiyana English word eka \b (word boundary) ekක use karala check
// karanne — eken "catalogo" wage wena words walata false-trigger wenne na.
// Sinhala "ලෝගෝ" ekට \b hariyata wada karanne නැති nisa (JS regex eke \b
// Latin letters walata witharak wada karanne), ehema "ලෝගෝ" thiyenawada
// kiyala plain widihට check karanawa.

const LOGO_WORD_REGEX = /\blogo\b/i;
const SINHALA_TRIGGER = 'ලෝගෝ';

cmd({
    on: 'body',
    filename: __filename
},
async (sock, mek, m, { body, from, sender, isGroup, isCmd, isMe, reply }) => {
    try {
        if (isCmd || isMe) return; // prefix commands walata / bot ekage own message walata trigger wenna epa
        if (!body) return;

        const hit = LOGO_WORD_REGEX.test(body) || body.includes(SINHALA_TRIGGER);
        if (!hit) return;

        const target = isGroup ? from : sender;

        const ppUrl = await sock.profilePictureUrl(target, 'image');

        await sock.sendMessage(from, {
            image: { url: ppUrl },
            caption: isGroup ? '⚡ *ලෝගෝ එක ගත්තා හූ හූ*' : '⚡ *ලෝගෝ එක ගත්තා හූ හූ*'
        }, { quoted: mek });

    } catch (e) {
        // Photo nathi kenek/group ekak welavaka silent wenna dala thiyenne — "logo"
        // kiyana word eka thiyena hama message ekකටම error reply ekk evanna one
        // nathi (spam wenna puluwan). Debug karanna one nam methanin
        // console.error eka uncomment karanna:
        // console.error('[AUTO-LOGO ERROR]', e.message);
    }
});
