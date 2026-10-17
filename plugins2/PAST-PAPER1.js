// plugins/pastpaper1.js

const { cmd } = require('../command');
const axios = require('axios');
const config = require('../config');
const crypto = require('crypto');

// ============================================
// ===== CONFIGURATION =====
// ============================================
const API_KEY = 'supun-9ecbf7stws7v39309xb6sgfc';
const SEARCH_API = 'https://supunofc.site/api/search/pastpapers/search';
const DOWNLOAD_API = 'https://supunofc.site/api/download/pastpapers/dl';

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
// ===== SESSION STORE =====
// ============================================
const sessions = new Map();
const SESSION_TTL = 5 * 60 * 1000;

function setSession(from, data) {
    const old = sessions.get(from);
    if (old?.timeout) clearTimeout(old.timeout);
    data.timeout = setTimeout(() => sessions.delete(from), SESSION_TTL);
    sessions.set(from, data);
}

function getSession(from) {
    return sessions.get(from);
}

function clearSession(from) {
    const s = sessions.get(from);
    if (s?.timeout) clearTimeout(s.timeout);
    sessions.delete(from);
}

// ============================================
// ===== HIDDEN BUTTON ID GENERATOR =====
// ============================================
// Generate random-looking IDs that don't reveal category
// Format: short hex string (8 chars)
function generateHiddenId() {
    return crypto.randomBytes(4).toString('hex');
}

// Button ID mapper: hides the internal type
function createButtonId() {
    return generateHiddenId();
}

// ============================================
// ===== BAILEYS 7.0.0 BUTTON BUILDERS =====
// ============================================

function quickReply(id, text) {
    return {
        name: 'quick_reply',
        buttonParamsJson: JSON.stringify({
            display_text: text,
            id: id
        })
    };
}

function urlButton(text, url) {
    return {
        name: 'cta_url',
        buttonParamsJson: JSON.stringify({
            display_text: text,
            url: url,
            merchant_url: url
        })
    };
}

// ============================================
// ===== HELPERS =====
// ============================================

function truncate(text, len = 60) {
    if (!text) return '';
    if (text.length <= len) return text;
    return text.slice(0, len) + '...';
}

function formatSize(bytes) {
    if (!bytes) return 'Unknown';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + sizes[i];
}

// ============================================
// ===== API FUNCTIONS =====
// ============================================

async function searchPastPapers(query) {
    const url = `${SEARCH_API}?q=${encodeURIComponent(query)}&apikey=${API_KEY}`;
    const res = await axios.get(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/json'
        },
        timeout: 30000
    });

    if (!res.data || !res.data.success) {
        throw new Error(res.data?.message || 'Search failed');
    }

    return {
        query: res.data.query || query,
        count: res.data.count || 0,
        results: res.data.results || []
    };
}

async function getDownloadLinks(pageUrl) {
    const url = `${DOWNLOAD_API}?url=${encodeURIComponent(pageUrl)}&apikey=${API_KEY}`;
    const res = await axios.get(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/json'
        },
        timeout: 30000
    });

    if (!res.data || !res.data.success) {
        throw new Error(res.data?.message || 'Failed to get links');
    }

    return res.data.results || {};
}

async function downloadPDF(url) {
    const res = await axios({
        method: 'get',
        url: url,
        responseType: 'arraybuffer',
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'application/pdf, */*'
        },
        timeout: 120000,
        maxContentLength: 100 * 1024 * 1024
    });

    return Buffer.from(res.data);
}

// ============================================
// ===== MAIN COMMAND: .pastpaper1 =====
// ============================================
cmd({
    pattern: 'pastpaper1',
    desc: 'Search and download Sri Lankan past papers',
    category: 'download',
    react: '📚',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const prefix = config.PREFIX || '';
        const query = args.join(' ').trim();

        // ============================================
        // ===== NO ARGS =====
        // ============================================
        if (!query) {
            return reply(`${mono('PAST PAPERS SEARCH')} 📚

${mono('Usage')} :
${mono(`${prefix}pastpaper1 <subject>`)}
${mono(`${prefix}pastpaper1 <grade>`)}

${mono('Examples')} :
${mono(`${prefix}pastpaper1 ict`)}
${mono(`${prefix}pastpaper1 grade 11`)}
${mono(`${prefix}pastpaper1 maths`)}

${mono('Powered by ZETA MD')}`);
        }

        // ============================================
        // ===== SEARCH =====
        // ============================================
        const loading = await reply(`${mono('Searching')} : ${mono(query)}

${mono('Please wait...')}`);

        let searchData;
        try {
            searchData = await searchPastPapers(query);
        } catch (error) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ ${mono('Search failed')}\n\n${mono(truncate(error.message, 80))}`);
        }

        const results = searchData.results || [];

        if (results.length === 0) {
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ ${mono('No results found')}`);
        }

        const topResults = results.slice(0, 3);

        // ============================================
        // ===== GENERATE HIDDEN BUTTON IDs =====
        // ============================================
        // Each button gets a random ID + we map it to real data
        const buttonMap = {};

        topResults.forEach((item, i) => {
            const hiddenId = createButtonId(); // e.g., "a3f7b2c8"
            buttonMap[hiddenId] = {
                type: 'select',
                index: i,
                data: item
            };
        });

        // Store session with button map
        setSession(from, {
            type: 'search',
            results: results,
            query: query,
            buttonMap: buttonMap
        });

        // ============================================
        // ===== BUILD MESSAGE WITH HIDDEN BUTTONS =====
        // ============================================
        let list = `${mono('PAST PAPERS FOUND')} 📚\n\n`;
        list += `${mono('Query')} : ${mono(searchData.query)}\n`;
        list += `${mono('Found')} : ${mono(String(searchData.count))}\n\n`;
        list += `${mono('─────────────────────────')}\n`;

        topResults.forEach((item, i) => {
            const title = truncate(item.title || 'Unknown', 50);
            list += `${mono(String(i + 1))}. ${mono(title)}\n\n`;
        });

        if (results.length > 3) {
            list += `${mono(`+ ${results.length - 3} more results`)}\n\n`;
        }

        list += `${mono('─────────────────────────')}\n\n`;
        list += `${mono('Tap a button to view details')} 👇\n\n`;
        list += `${mono('Powered by ZETA MD')}`;

        // Build buttons with HIDDEN IDs
        const buttons = [];

        topResults.forEach((item) => {
            const hiddenId = Object.keys(buttonMap).find(
                key => buttonMap[key].data === item
            );
            const label = `📄 ${truncate(item.title, 25)}`;
            buttons.push(quickReply(hiddenId, label));
        });

        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        const thumbnail = results[0].thumbnail;

        try {
            if (thumbnail) {
                await conn.sendMessage(from, {
                    image: { url: thumbnail },
                    caption: list,
                    footer: mono('ZETA MD Bot'),
                    interactiveButtons: buttons,
                    headerType: 1
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, {
                    text: list,
                    footer: mono('ZETA MD Bot'),
                    interactiveButtons: buttons,
                    headerType: 1
                }, { quoted: mek });
            }

            console.log('✅ Search results sent with hidden IDs');

        } catch (err) {
            console.log('❌ Button send failed:', err.message);
            await reply(list);

            for (let i = 0; i < topResults.length; i++) {
                await reply(`${mono(`Option ${i + 1}`)} : ${topResults[i].link}`);
            }
        }

    } catch (error) {
        console.error('❌ PASTPAPER1 ERROR:', error);
        return reply(`❌ ${mono('Error')}: ${mono(error.message)}`);
    }
});

// ============================================
// ===== BUTTON CLICK HANDLER =====
// ============================================
cmd({
    pattern: '.*',
    dontAddCommandList: true,
    desc: 'Handle past paper button clicks (hidden IDs)',
    react: '📚',
    filename: __filename
},
async (conn, mek, m, { from, reply, body }) => {
    try {
        const bodyText = String(body || '').trim();

        // Skip if message is a command (starts with prefix)
        const prefix = config.PREFIX || '.';
        if (bodyText.startsWith(prefix)) return;

        const session = getSession(from);
        if (!session || !session.buttonMap) return;

        // ============================================
        // ===== CHECK IF THIS IS A BUTTON CLICK =====
        // ============================================
        const buttonData = session.buttonMap[bodyText];

        if (!buttonData) return;

        // ============================================
        // ===== HANDLE SELECT BUTTON =====
        // ============================================
        if (buttonData.type === 'select') {
            const selected = buttonData.data;
            const loading = await reply(`${mono('Loading details...')} 📄\n\n${mono(truncate(selected.title, 50))}`);

            let detailData;
            try {
                detailData = await getDownloadLinks(selected.link);
            } catch (error) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ ${mono('Failed to get links')}\n\n${mono(truncate(error.message, 80))}`);
            }

            const title = detailData.title || selected.title || 'Past Paper';
            const thumbnail = detailData.thumbnail || selected.thumbnail || '';
            const shortDesc = detailData.shortDescription || '';
            const pdfLinks = detailData.pdfLinks || [];

            if (pdfLinks.length === 0) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ ${mono('No PDF links found')}`);
            }

            // ============================================
            // ===== CREATE HIDDEN PDF BUTTON IDs =====
            // ============================================
            const pdfButtonMap = {};

            pdfLinks.slice(0, 3).forEach((pdfUrl, i) => {
                const hiddenId = createButtonId();
                pdfButtonMap[hiddenId] = {
                    type: 'pdf',
                    index: i,
                    url: pdfUrl,
                    title: title
                };
            });

            setSession(from, {
                type: 'pdf',
                pdfLinks: pdfLinks,
                title: title,
                buttonMap: pdfButtonMap
            });

            // ============================================
            // ===== BUILD DETAILS MESSAGE =====
            // ============================================
            let details = `${mono('PAST PAPER DETAILS')} 📚\n\n`;
            details += `${mono('Title')} :\n${mono(truncate(title, 60))}\n\n`;

            if (shortDesc) {
                details += `${mono('Description')} :\n${mono(truncate(shortDesc, 150))}\n\n`;
            }

            details += `${mono('PDF Files')} : ${mono(String(pdfLinks.length))}\n`;
            details += `${mono('─────────────────────────')}\n\n`;
            details += `${mono('Tap button to download')} 👇\n\n`;
            details += `${mono('Powered by ZETA MD')}`;

            // Build PDF buttons with hidden IDs
            const pdfButtons = [];

            pdfLinks.slice(0, 3).forEach((pdfUrl, i) => {
                const hiddenId = Object.keys(pdfButtonMap).find(
                    key => pdfButtonMap[key].url === pdfUrl
                );
                pdfButtons.push(quickReply(hiddenId, `📥 Download PDF ${i + 1}`));
            });

            pdfButtons.push(urlButton('🌐 View Source', selected.link));

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

            try {
                if (thumbnail) {
                    await conn.sendMessage(from, {
                        image: { url: thumbnail },
                        caption: details,
                        footer: mono('ZETA MD Bot'),
                        interactiveButtons: pdfButtons,
                        headerType: 1
                    }, { quoted: mek });
                } else {
                    await conn.sendMessage(from, {
                        text: details,
                        footer: mono('ZETA MD Bot'),
                        interactiveButtons: pdfButtons,
                        headerType: 1
                    }, { quoted: mek });
                }

                console.log('✅ Details sent with hidden PDF IDs');

            } catch (err) {
                console.log('❌ PDF buttons failed:', err.message);
                await reply(details);

                for (let i = 0; i < pdfLinks.length; i++) {
                    await reply(`${mono(`PDF ${i + 1}`)} : ${pdfLinks[i]}`);
                }
            }

            return;
        }

        // ============================================
        // ===== HANDLE PDF DOWNLOAD BUTTON =====
        // ============================================
        if (buttonData.type === 'pdf') {
            const pdfUrl = buttonData.url;
            const title = buttonData.title;

            const loading = await reply(`${mono('Downloading PDF...')} 📥\n\n${mono('Please wait...')}`);

            try {
                const buffer = await downloadPDF(pdfUrl);
                const size = formatSize(buffer.length);
                const fileName = `${title.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 50)}.pdf`;

                await conn.sendMessage(from, {
                    document: buffer,
                    mimetype: 'application/pdf',
                    fileName: fileName,
                    caption: `${mono('PDF DOWNLOADED')} ✅\n\n${mono('Title')} : ${mono(truncate(title, 50))}\n${mono('Size')} : ${mono(size)}\n${mono('Format')} : ${mono('PDF')}\n\n${mono('Use with PDF reader')}\n\n${mono('Powered by ZETA MD')}`
                }, { quoted: mek });

                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                await conn.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});

                clearSession(from);

            } catch (error) {
                await reply(`❌ ${mono('PDF Download failed')}\n\n${mono(truncate(error.message, 80))}\n\n${mono('Direct link')} :\n${pdfUrl}`);
            }

            return;
        }

    } catch (error) {
        console.error('❌ Button Handler Error:', error);
    }
})