
// plugins/wreact.js

const { cmd } = require('../command');
const config = require('../config');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const SITE_URL = 'https://wp-react-hub.vercel.app';
const DEFAULT_COUNT = 100;
const MAX_COUNT = 500;
const MIN_COUNT = 10;
const MAX_EMOJIS = 6;

const ALLOWED_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🥺', '✨'];

// ============================================
// ===== LAZY LOAD PUPPETEER (SAFE) =====
// ============================================
let puppeteer = null;
let puppeteerError = null;

try {
    puppeteer = require('puppeteer');
} catch (err) {
    puppeteerError = err.message;
    console.warn('⚠️ Puppeteer not installed. .wreact command will not work.');
    console.warn('   Install with: npm install puppeteer');
}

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
// ===== SCRAPER FUNCTION =====
// ============================================
async function scrapeAndReact(channelUrl, count, emojis) {
    if (!puppeteer) {
        return {
            success: false,
            error: 'Puppeteer not installed. Run: npm install puppeteer'
        };
    }

    let browser;
    try {
        browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-gpu',
                '--no-zygote',
                '--disable-accelerated-2d-canvas',
                '--disable-web-security'
                // NOTE: --single-process අයින් කළා (crash කරනවා)
            ],
            timeout: 60000
        });

        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1280, height: 800 });

        console.log('🌐 Navigating to:', SITE_URL);
        await page.goto(SITE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });

        // Wait for page to settle
        await new Promise(r => setTimeout(r, 3000));

        // Fill URL input
        const urlInput = await page.$('input[type="text"]') ||
                         await page.$('input[type="url"]') ||
                         await page.$('input[placeholder*="whatsapp" i]') ||
                         await page.$('input[placeholder*="channel" i]');

        if (!urlInput) {
            throw new Error('Channel URL input not found on page');
        }

        await urlInput.click({ clickCount: 3 });
        await urlInput.type(channelUrl, { delay: 20 });
        console.log('✅ URL filled');

        await new Promise(r => setTimeout(r, 1000));

        // Try select for count
        let countSet = false;
        try {
            const selectEl = await page.$('select');
            if (selectEl) {
                await selectEl.select(String(count));
                countSet = true;
                console.log('✅ Count selected:', count);
            }
        } catch (e) { /* ignore */ }

        // Fallback: find button with count
        if (!countSet) {
            try {
                const clicked = await page.evaluate((c) => {
                    const els = document.querySelectorAll('button, div[role="button"]');
                    for (const el of els) {
                        if (el.innerText && el.innerText.trim() === String(c)) {
                            el.click();
                            return true;
                        }
                    }
                    return false;
                }, count);
                if (clicked) {
                    countSet = true;
                    console.log('✅ Count selected via button');
                }
            } catch (e) { /* ignore */ }
        }

        await new Promise(r => setTimeout(r, 1000));

        // Select emojis
        for (const emoji of emojis) {
            try {
                const clicked = await page.evaluate((em) => {
                    const els = document.querySelectorAll('button, div[role="button"], span');
                    for (const el of els) {
                        const t = el.innerText ? el.innerText.trim() : '';
                        if (t === em) {
                            el.click();
                            return true;
                        }
                    }
                    return false;
                }, emoji);
                if (clicked) console.log(`✅ Emoji selected: ${emoji}`);
                await new Promise(r => setTimeout(r, 400));
            } catch (e) {
                console.log(`⚠️ Emoji error ${emoji}:`, e.message);
            }
        }

        await new Promise(r => setTimeout(r, 1000));

        // Click "React My Post"
        const clickedReact = await page.evaluate(() => {
            const els = document.querySelectorAll('button, div[role="button"]');
            for (const el of els) {
                const t = (el.innerText || '').toLowerCase().trim();
                if (t.includes('react') && (t.includes('post') || t.includes('my'))) {
                    el.click();
                    return true;
                }
            }
            return false;
        });

        if (!clickedReact) {
            throw new Error('React button not found');
        }

        console.log('🚀 Clicked React button');
        await new Promise(r => setTimeout(r, 6000));

        // Capture result text
        const resultText = await page.evaluate(() => {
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
            return null;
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
        if (browser) {
            try { await browser.close(); } catch (_) { }
        }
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
async (conn, mek, m, { from, reply, args }) => {

    try {
        const prefix = config.PREFIX || '';

        // ---- Check Puppeteer ----
        if (!puppeteer) {
            return reply(`❌ ${mono('Puppeteer not installed')}\n\n${mono('This command requires Puppeteer.')}\n${mono('Please install it with:')}\n${mono('npm install puppeteer')}\n\n${mono('Error')} : ${mono(truncate(puppeteerError || 'unknown', 80))}`);
        }

        // ---- Get input ----
        let inputText = args.join(' ').trim();
        if (!inputText && m.quoted) {
            inputText = m.quoted.text || m.quoted.caption || m.quoted.body || '';
        }

        if (!inputText) {
            return reply(`${mono('WP REACT HUB')}

${mono('Next Gen WhatsApp Channel React Tool')}

${mono('Usage:')}
${mono(`${prefix}wreact <channel_url> <count> <emojis>`)}

${mono('Allowed Emojis:')}
👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨

${mono('Example:')}
${mono(`${prefix}wreact https://whatsapp.com/channel/xxx/129 100 ❤️`)}

${mono('Powered by ZETA MD')}`);
        }

        // ---- Extract URL ----
        const channelUrl = extractChannelUrl(inputText);
        if (!channelUrl || !validateChannelUrl(channelUrl)) {
            return reply(`❌ ${mono('Invalid Channel URL')}\n\n${mono('Format:')}\n${mono('https://whatsapp.com/channel/ID/POST_NUMBER')}`);
        }

        // ---- Extract count ----
        const numbers = extractNumbers(inputText);
        const urlNumbers = extractNumbers(channelUrl);
        const validNumbers = numbers.filter(n => !urlNumbers.includes(n));

        let count = DEFAULT_COUNT;
        if (validNumbers.length > 0) count = validNumbers[0];
        if (count < MIN_COUNT) count = MIN_COUNT;
        if (count > MAX_COUNT) count = MAX_COUNT;

        // ---- Extract emojis ----
        const textWithoutUrl = inputText.replace(channelUrl, ' ');
        const textForEmojis = textWithoutUrl.replace(/\b\d+\b/g, ' ');
        const extractedEmojis = splitEmojis(textForEmojis);
        const validEmojis = extractedEmojis.filter(e => ALLOWED_EMOJIS.includes(e));

        if (validEmojis.length === 0) {
            return reply(`❌ ${mono('No valid emojis')}\n\n${mono('Allowed:')}\n👍  ❤️  😂  😮  😢  🔥  💀  🥺  ✨`);
        }

        const finalEmojis = [...new Set(validEmojis)].slice(0, MAX_EMOJIS);
        const emojiString = finalEmojis.join('');

        // ---- Loading ----
        const loading = await reply(`${mono('WP REACT HUB')}

${mono('Channel')} : ${mono(truncate(channelUrl, 50))}
${mono('Count')} : ${mono(String(count))}
${mono('Emojis')} : ${emojiString}

${mono('Launching browser...')}
${mono('Please wait...')}`);

        // ---- Run ----
        const startTime = Date.now();
        const result = await scrapeAndReact(channelUrl, count, finalEmojis);
        const elapsed = Date.now() - startTime;

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        // ---- Response ----
        if (!result.success) {
            let msg = `${mono('REACTIONS FAILED')}\n\n`;
            msg += `${mono('Error')} : ${mono(truncate(result.error, 120))}\n\n`;
            msg += `${mono('Tips:')}\n`;
            msg += `• ${mono('Check URL is correct')}\n`;
            msg += `• ${mono('Make sure channel is public')}\n`;
            msg += `• ${mono('Add "Reactions" keyword in post')}\n\n`;
            msg += `${mono('Powered by')} ${mono('ZETA MD')}`;
            return reply(msg);
        }

        let msg = `${mono('REACTIONS SUBMITTED')}\n\n`;
        msg += `${mono('Channel')} : ${mono(truncate(result.url, 50))}\n`;
        msg += `${mono('Count')} : ${mono(String(result.count))}\n`;
        msg += `${mono('Emojis')} : ${emojiString}\n`;
        msg += `${mono('Time')} : ${mono(formatDuration(elapsed))}\n\n`;
        if (result.result) {
            msg += `${mono('Result')} :\n${mono(truncate(result.result, 200))}\n\n`;
        }
        msg += `${mono('Powered by')} ${mono('ZETA MD')}`;

        await reply(msg);

        await conn.sendMessage(from, {
            react: { text: finalEmojis[0], key: mek.key }
        }).catch(() => {});

    } catch (error) {
        console.error('❌ WREACT ERROR:', error);
        try {
            return await reply(`❌ ${mono('Error')} : ${mono(truncate(error.message, 150))}`);
        } catch (_) { }
    }
});
