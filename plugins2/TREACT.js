// plugins/wreact.js

const { cmd } = require('../command');
const puppeteer = require('puppeteer');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const SITE_URL = 'https://wp-react-hub.vercel.app';
const DEFAULT_COUNT = 100;
const MAX_COUNT = 500;
const MIN_COUNT = 10;
const MAX_EMOJIS = 6;
const MAX_ITEMS = 6; // උපරිම emoji කීයක් ගන්නද

// Allowed emojis
const ALLOWED_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🥺', '✨'];

// ============================================
// ===== MATHEMATICAL MONOSPACE FONT =====
// ============================================
const mono = (text) => {
    const map = {
        'A': '𝙰', 'B': '𝙱', 'C': '𝙲', 'D': '𝙳', 'E': '𝙴', 'F': '𝙵', 'G': '𝙶',
        'H': '𝙷', 'I': '𝙸', 'J': '𝙹', 'K': '𝙺', 'L': '𝙻', 'M': '𝙼', 'N': '𝙽',
        'O': '𝙾', 'P': '𝙿', 'Q': '𝚀', 'R': '𝚁', 'S': '𝚂', 'T': '𝚃', 'U': '𝚄',
        'V': '𝚅', 'W': '𝚆', 'X': '𝚇', 'Y': '𝚈', 'Z': '𝚉',
        'a': '𝚊', 'b': '𝚋', 'c': '𝚌', 'd': '𝚍', 'e': '𝚎', 'f': '𝚏', 'g': '𝚐',
        'h': '𝚑', 'i': '𝚒', 'j': '𝚓', 'k': '𝚔', 'l': '𝚕', 'm': '𝚖', 'n': '𝚗',
        'o': '𝚘', 'p': '𝚙', 'q': '𝚚', 'r': '𝚛', 's': '𝚜', 't': '𝚝', 'u': '𝚞',
        'v': '𝚟', 'w': '𝚠', 'x': '𝚡', 'y': '𝚢', 'z': '𝚣',
        '0': '𝟶', '1': '𝟷', '2': '𝟸', '3': '𝟹', '4': '𝟺',
        '5': '𝟻', '6': '𝟼', '7': '𝟽', '8': '𝟾', '9': '𝟿'
    };
    return text.split('').map(char => map[char] || char).join('');
};

// ============================================
// ===== HELPERS =====
// ============================================
function extractChannelUrl(text) {
    if (!text) return null;
    const match = text.match(/https?:\/\/whatsapp\.com\/channel\/[^\s]+/i);
    return match ? match[0].replace(/[)\]>,.]+$/, '') : null;
}

function extractNumbers(text) {
    if (!text) return [];
    const matches = text.match(/\b\d+\b/g) || [];
    return matches.map(n => parseInt(n, 10));
}

function splitEmojis(input) {
    if (!input) return [];
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        try {
            const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
            return Array.from(segmenter.segment(input))
                .map(s => s.segment.trim())
                .filter(s => s && s !== ',' && s !== ' ');
        } catch (e) { }
    }
    const matches = input.match(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{27BF}\u{FE00}-\u{FEFF}\u{1F000}-\u{1F02F}\u{2764}\u{FE0F}]/gu) || [];
    return [...new Set(matches)];
}

function validateChannelUrl(url) {
    if (!url) return false;
    return /^https?:\/\/whatsapp\.com\/channel\/[A-Za-z0-9]+\/\d+/i.test(url);
}

function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

function formatDuration(ms) {
    if (ms < 1000) return ms + 'ms';
    return (ms / 1000).toFixed(2) + 's';
}

// ============================================
// ===== MAIN SCRAPER FUNCTION (PUPPETEER) =====
// ============================================
async function scrapeAndReact(channelUrl, count, emojis) {
    let browser;
    try {
        // 1. Launch browser
        browser = await puppeteer.launch({
            headless: "new",
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--single-process',
                '--disable-gpu'
            ]
        });

        const page = await browser.newPage();

        // Anti-bot detection
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1280, height: 800 });

        // 2. Navigate to site
        console.log('🌐 Navigating to:', SITE_URL);
        await page.goto(SITE_URL, {
            waitUntil: 'networkidle2',
            timeout: 30000
        });

        // 3. Wait for the form to be ready
        await page.waitForSelector('input[type="text"], input[placeholder*="WhatsApp"], input[placeholder*="Channel"]', { timeout: 15000 });
        await new Promise(r => setTimeout(r, 2000));

        // 4. Fill Channel URL
        const urlInput = await page.$('input[type="text"]') || await page.$('input[placeholder*="WhatsApp"]') || await page.$('input[placeholder*="Channel"]');
        if (!urlInput) throw new Error('Channel URL input not found');
        await urlInput.click({ clickCount: 3 });
        await urlInput.type(channelUrl, { delay: 30 });
        console.log('✅ URL filled:', channelUrl);

        await new Promise(r => setTimeout(r, 1000));

        // 5. Select React Count
        // Try to find a select dropdown or buttons
        const countSelectors = ['select', 'button[data-count]', 'div[role="button"]'];
        let countSet = false;

        // Try <select> first
        try {
            const selectEl = await page.$('select');
            if (selectEl) {
                await selectEl.select(String(count));
                countSet = true;
                console.log('✅ Count selected via <select>:', count);
            }
        } catch (e) { /* ignore */ }

        // Try buttons with text
        if (!countSet) {
            try {
                const buttons = await page.$$('button, div[role="button"]');
                for (const btn of buttons) {
                    const text = await page.evaluate(el => el.innerText.trim(), btn);
                    if (text === String(count)) {
                        await btn.click();
                        countSet = true;
                        console.log('✅ Count selected via button:', count);
                        break;
                    }
                }
            } catch (e) { /* ignore */ }
        }

        if (!countSet) {
            console.log('⚠️ Count not set, using default');
        }

        await new Promise(r => setTimeout(r, 1000));

        // 6. Select Emojis
        let emojiCount = 0;
        for (const emoji of emojis) {
            if (emojiCount >= MAX_EMOJIS) break;
            try {
                // Find element containing the emoji text
                const emojiEl = await page.evaluateHandle((em) => {
                    const all = document.querySelectorAll('button, div[role="button"], span, div');
                    for (const el of all) {
                        if (el.innerText && el.innerText.trim() === em) return el;
                    }
                    return null;
                }, emoji);

                if (emojiEl && emojiEl.asElement()) {
                    await emojiEl.asElement().click();
                    emojiCount++;
                    console.log(`✅ Emoji selected: ${emoji}`);
                    await new Promise(r => setTimeout(r, 500));
                } else {
                    console.log(`⚠️ Emoji not found: ${emoji}`);
                }
            } catch (e) {
                console.log(`⚠️ Error selecting emoji ${emoji}:`, e.message);
            }
        }

        await new Promise(r => setTimeout(r, 1000));

        // 7. Confirm "Reactions" keyword
        try {
            // Look for "Yes" button or checkbox
            const yesBtn = await page.evaluateHandle(() => {
                const all = document.querySelectorAll('button, div[role="button"], input[type="radio"]');
                for (const el of all) {
                    const text = el.innerText ? el.innerText.trim().toLowerCase() : '';
                    if (text === 'yes' || text.includes('yes')) return el;
                }
                return null;
            });

            if (yesBtn && yesBtn.asElement()) {
                await yesBtn.asElement().click();
                console.log('✅ Confirmed "Reactions" keyword');
            } else {
                console.log('⚠️ Confirmation button not found, skipping');
            }
        } catch (e) {
            console.log('⚠️ Confirmation error:', e.message);
        }

        await new Promise(r => setTimeout(r, 1500));

        // 8. Click "React My Post" button
        const reactBtn = await page.evaluateHandle(() => {
            const all = document.querySelectorAll('button, div[role="button"]');
            for (const el of all) {
                const text = el.innerText ? el.innerText.trim().toLowerCase() : '';
                if (text.includes('react') && (text.includes('my post') || text.includes('post'))) {
                    return el;
                }
            }
            return null;
        });

        if (!reactBtn || !reactBtn.asElement()) {
            throw new Error('React button not found');
        }

        await reactBtn.asElement().click();
        console.log('🚀 Clicked "React My Post" button');

        // 9. Wait for result
        await new Promise(r => setTimeout(r, 5000));

        // Try to capture any result message
        const resultText = await page.evaluate(() => {
            // Look for result containers, alerts, toasts
            const selectors = [
                '.result', '.toast', '.alert', '.message',
                '[class*="result"]', '[class*="success"]', '[class*="error"]',
                '[role="alert"]', '[role="status"]'
            ];
            for (const sel of selectors) {
                const el = document.querySelector(sel);
                if (el && el.innerText && el.innerText.trim().length > 5) {
                    return el.innerText.trim();
                }
            }
            // Fallback: get body text snippets
            const bodyText = document.body.innerText || '';
            const lines = bodyText.split('\n').filter(l => l.trim().length > 10);
            return lines.slice(0, 5).join('\n');
        });

        await browser.close();

        return {
            success: true,
            result: resultText || 'React request submitted',
            url: channelUrl,
            count: count,
            emojis: emojis
        };

    } catch (error) {
        if (browser) await browser.close();
        console.error('❌ SCRAPER ERROR:', error.message);
        return { success: false, error: error.message };
    }
}

// ============================================
// ===== MAIN COMMAND: .wreact =====
// ============================================
cmd({
    pattern: 'treact',
    desc: 'React to WhatsApp Channel posts via WP React HUB',
    category: 'tools',
    react: '📊',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {

    try {
        const prefix = config.PREFIX || '';

        // ============================================
        // ===== COLLECT INPUT =====
        // ============================================
        let inputText = args.join(' ').trim();

        if (!inputText && m.quoted) {
            inputText = m.quoted.text || m.quoted.caption || m.quoted.body || '';
        }

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!inputText) {
            return reply(`${mono('WP REACT HUB')}

${mono('Next Gen WhatsApp Channel React Tool')}

${mono('Usage:')}
${mono(`${prefix}wreact <channel_url> <count> <emojis>`)}

${mono('Parameters:')}
• ${mono('channel_url')} - WhatsApp Channel post URL
• ${mono('count')} - Number of reactions (10-500)
• ${mono('emojis')} - Emojis to react with (max 6)

${mono('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${mono('Examples:')}
${mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}
${mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 400 ❤️`)}

${mono('Important:')}
Add ${mono('"Reactions"')} keyword in post description!

${mono('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== EXTRACT URL =====
        // ============================================
        const channelUrl = extractChannelUrl(inputText);

        if (!channelUrl) {
            return reply(`❌ ${mono('No Channel URL found')}

${mono('Please provide a valid WhatsApp Channel URL:')}
${mono('https://whatsapp.com/channel/XXXXX/123')}

${mono('Example:')}
${mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}`);
        }

        if (!validateChannelUrl(channelUrl)) {
            return reply(`❌ ${mono('Invalid Channel URL')}

${mono('URL must be:')}
${mono('https://whatsapp.com/channel/CHANNEL_ID/POST_NUMBER')}`);
        }

        // ============================================
        // ===== EXTRACT COUNT =====
        // ============================================
        const numbers = extractNumbers(inputText);
        const urlNumbers = extractNumbers(channelUrl);
        const validNumbers = numbers.filter(n => !urlNumbers.includes(n));

        let count = DEFAULT_COUNT;
        if (validNumbers.length > 0) {
            count = validNumbers[0];
        }

        if (count < MIN_COUNT) count = MIN_COUNT;
        if (count > MAX_COUNT) count = MAX_COUNT;

        // ============================================
        // ===== EXTRACT EMOJIS =====
        // ============================================
        const textWithoutUrl = inputText.replace(channelUrl, ' ');
        const textForEmojis = textWithoutUrl.replace(/\b\d+\b/g, ' ');

        const extractedEmojis = splitEmojis(textForEmojis);

        const validEmojis = extractedEmojis.filter(e => {
            return ALLOWED_EMOJIS.includes(e);
        });

        if (validEmojis.length === 0) {
            return reply(`❌ ${mono('No emojis found')}

${mono('Please provide at least one emoji:')}
${mono(`${prefix}wreact <channel_url> 100 ❤️`)}

${mono('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        const uniqueEmojis = [...new Set(validEmojis)];
        const finalEmojis = uniqueEmojis.slice(0, MAX_EMOJIS);
        const emojiString = finalEmojis.join('');

        // ============================================
        // ===== SHOW PROCESSING =====
        // ============================================
        const loading = await reply(`${mono('WP REACT HUB')}

${mono('Channel')} : ${mono(truncate(channelUrl, 50))}
${mono('Count')} : ${mono(String(count))}
${mono('Emojis')} : ${emojiString}

${mono('Launching browser...')}
${mono('Please wait...')}`);

        // ============================================
        // ===== SCRAPE & REACT =====
        // ============================================
        try {
            const startTime = Date.now();
            const result = await scrapeAndReact(channelUrl, count, finalEmojis);
            const elapsed = Date.now() - startTime;

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            // ============================================
            // ===== BUILD RESPONSE =====
            // ============================================
            if (!result.success) {
                let msg = `${mono('REACTIONS FAILED')}\n\n`;
                msg += `${mono('Channel')} : ${mono(truncate(channelUrl, 50))}\n`;
                msg += `${mono('Error')} : ${mono(truncate(result.error, 100))}\n\n`;
                msg += `${mono('Tips:')}\n`;
                msg += `• ${mono('Check if URL is correct')}\n`;
                msg += `• ${mono('Make sure channel is public')}\n`;
                msg += `• ${mono('Add "Reactions" keyword in post description')}\n`;
                msg += `• ${mono('Try again later')}\n\n`;
                msg += `${mono('Powered by')} ${mono('ZETA MD')}`;
                return reply(msg);
            }

            let msg = `${mono('REACTIONS SUBMITTED')}\n\n`;

            msg += `${mono('Details:')}\n`;
            msg += `${mono('Channel')} : ${mono(truncate(result.url || channelUrl, 50))}\n`;
            msg += `${mono('Count')} : ${mono(String(result.count || count))}\n`;
            msg += `${mono('Emojis')} : ${emojiString}\n`;
            msg += `${mono('Time')} : ${mono(formatDuration(elapsed))}\n\n`;

            if (result.result) {
                msg += `${mono('Result')} :\n${mono(truncate(result.result, 200))}\n\n`;
            }

            msg += `${mono('Powered by')} ${mono('ZETA MD')}`;

            await reply(msg);

            // Success reaction
            await conn.sendMessage(from, {
                react: { text: finalEmojis[0], key: mek.key }
            }).catch(() => {});

        } catch (error) {
            console.error('❌ WREACT ERROR:', error);

            let msg = `${mono('Reactions Failed')}\n\n`;
            msg += `${mono('Error')} :\n${mono(truncate(error.message, 100))}\n\n`;
            msg += `${mono('Powered by')} ${mono('ZETA MD')}`;

            try {
                await conn.sendMessage(from, {
                    text: msg,
                    edit: loading.key
                });
            } catch (_) {
                await reply(msg);
            }
        }

    } catch (error) {
        console.error('❌ WREACT ERROR:', error);
        return reply(`❌ ${mono('Error')} : ${mono(error.message)}`);
    }
});
