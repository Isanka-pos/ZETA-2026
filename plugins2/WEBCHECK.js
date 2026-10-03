// plugins/scamwise.js — 🛡️ WEBSITE SCAM CHECKER PLUGIN
// Source: scamwise.com/website-scam-checker

const { cmd } = require('../command');
const axios = require('axios');
const cheerio = require('cheerio');

const LINE = '━━━━━━━━━━━━━━━━━━━━━━━━━';
const FOOT = '\n\n⚡ *Powered by ScamWise x Zeta MD*';

// Font formatting helper
const mono = (text) => {
    const up = '𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉';
    const lo = '𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣';
    const dg = '𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿';
    const U = Array.from(up), L = Array.from(lo), D = Array.from(dg);
    return Array.from(String(text || '')).map(ch => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return U[c - 65];
        if (c >= 97 && c <= 122) return L[c - 97];
        if (c >= 48 && c <= 57) return D[c - 48];
        return ch;
    }).join('');
};

// URL එකෙන් Domain Name එක පමණක් වෙන් කරගන්නා Helper function එක
function cleanDomain(input) {
    try {
        let domain = input.trim().toLowerCase();
        if (!domain.startsWith('http://') && !domain.startsWith('https://')) {
            domain = 'https://' + domain;
        }
        const parsed = new URL(domain);
        return parsed.hostname.replace(/^www\./, '');
    } catch (_) {
        return input.trim().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    }
}

// ============================================
// ===== SCAMWISE SCRAPER FUNCTION =====
// ============================================
async function scrapeScamwise(targetDomain) {
    const targetUrl = `https://scamwise.com/website-scam-checker/${encodeURIComponent(targetDomain)}`;
    
    const response = await axios.get(targetUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
            'Referer': 'https://scamwise.com/website-scam-checker'
        },
        timeout: 20000
    });

    const $ = cheerio.load(response.data);

    // Score & Risk Level Extractor
    const scoreText = $('.score-value, .trust-score, [class*="score"]').first().text().trim() || 'N/A';
    const riskLevel = $('.risk-level, .status-badge, [class*="risk"]').first().text().trim() || 'Unknown';
    const summary = $('.summary-text, .description, p').first().text().trim() || 'No detailed summary available.';

    // Technical / Domain Info Table Extraction
    const details = {};
    $('table tr, .info-row, .detail-item').each((_, el) => {
        const key = $(el).find('th, .label, .key').text().trim().replace(/:$/, '');
        const value = $(el).find('td, .value').text().trim();
        if (key && value) {
            details[key] = value;
        }
    });

    return {
        domain: targetDomain,
        score: scoreText,
        risk: riskLevel,
        summary: summary,
        details: details,
        reportUrl: targetUrl
    };
}

// ============================================
// ===== MAIN COMMAND =====
// ============================================
cmd({
    pattern: 'checkweb',
    desc: '🛡️ Check trust score and scam status of a website',
    category: 'tools',
    react: '🔍',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    try {
        const input = (q || '').trim();

        if (!input) {
            return reply(
                `🛡️ *${mono('WEBSITE SCAM CHECKER')}*\n${LINE}\n\n` +
                `*Usage:* .checkweb <website url or domain>\n` +
                `*Example:* .checkweb binance.com\n` +
                `*Example:* .checkweb https://suspicious-site.net` + FOOT
            );
        }

        const domain = cleanDomain(input);
        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        // Scraper එක ක්‍රියාත්මක කිරීම
        const data = await scrapeScamwise(domain);

        // Result Message සකස් කිරීම
        let resultMsg = `🛡️ *${mono('SCAMWISE WEB CHECK')}*\n${LINE}\n\n` +
            `🌐 *Domain:* ${data.domain}\n` +
            `📊 *Trust Score:* ${data.score}\n` +
            `⚠️ *Risk Status:* ${data.risk}\n\n` +
            `📝 *Summary:*\n_${data.summary}_\n\n`;

        // අමතර විස්තර තිබේ නම් එකතු කිරීම
        if (Object.keys(data.details).length > 0) {
            resultMsg += `📌 *Technical Details:*\n`;
            for (const [key, val] of Object.entries(data.details)) {
                resultMsg += `• *${key}:* ${val}\n`;
            }
            resultMsg += `\n`;
        }

        resultMsg += `🔗 *Full Report:* ${data.reportUrl}` + FOOT;

        await conn.sendMessage(from, { text: resultMsg }, { quoted: mek });
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });

    } catch (err) {
        console.error('[SCAMWISE SCRAPER ERROR]:', err.message);
        
        if (err.response && err.response.status === 404) {
            return reply(`❌ Domain *${q}* පිළිබඳව ScamWise හි දත්ත නොමැත හෝ එය වැරදි Domain එකකි.`);
        }
        
        await reply(`❌ වෙබ් අඩවිය පරික්ෂා කිරීමේදී දෝෂයක් සිදු විය: ${err.message}`);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
    }
});
