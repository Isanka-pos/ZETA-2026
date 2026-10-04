// plugins/checkweb.js — 🛡️ WEBSITE SCAM CHECKER PLUGIN
// Engine: api.scamwise.com

const { cmd } = require('../command');
const axios = require('axios');

const LINE = '━━━━━━━━━━━━━━━━━━━━━━━━━';
const FOOT = '\n\n⚡ *Powered by Scamwise x Zeta MD*';

// Font formatting helper
const mono = (text) => {
    const up = '𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉';
    const lo = '𝚊b𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣';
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

// Clean domain helper
function extractCleanUrl(input) {
    let raw = input.trim().toLowerCase();
    if (!raw.startsWith('http://') && !raw.startsWith('https://')) {
        raw = 'https://' + raw;
    }
    return raw;
}

// Scamwise Internal API Fetcher
async function checkScamwiseApi(targetUrl) {
    const endpoint = 'https://api.scamwise.com/v1/analyze'; // Primary Analysis Endpoint
    
    const response = await axios.post(endpoint, {
        url: targetUrl
    }, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Content-Type': 'application/json',
            'Origin': 'https://scamwise.com',
            'Referer': 'https://scamwise.com/'
        },
        timeout: 20000
    });

    return response.data;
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
                `*Example:* .checkweb catbox.moe\n` +
                `*Example:* .checkweb https://suspicious-site.net` + FOOT
            );
        }

        const fullUrl = extractCleanUrl(input);
        const domainOnly = new URL(fullUrl).hostname;

        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });

        // Call API
        let data;
        try {
            data = await checkScamwiseApi(fullUrl);
        } catch (apiErr) {
            // Fallback for API structure variation
            const fallbackRes = await axios.get(`https://api.scamwise.com/v1/url-check?url=${encodeURIComponent(fullUrl)}`, {
                headers: { 'User-Agent': 'Mozilla/5.0' }
            });
            data = fallbackRes.data;
        }

        const verdict = data?.verdict || data?.status || data?.riskLevel || 'Analyzed';
        const score = data?.score || data?.trustScore || 'N/A';
        const summary = data?.summary || data?.description || 'Website analysis completed.';
        const flags = data?.redFlags || data?.signals || [];

        let resultMsg = `🛡️ *${mono('SCAMWISE WEB CHECK')}*\n${LINE}\n\n` +
            `🌐 *Domain:* ${domainOnly}\n` +
            `📊 *Trust Score:* ${score}\n` +
            `⚠️ *Verdict:* ${verdict}\n\n` +
            `📝 *Analysis Summary:*\n_${summary}_\n\n`;

        if (Array.isArray(flags) && flags.length > 0) {
            resultMsg += `🚩 *Risk Signals / Red Flags:*\n`;
            flags.forEach((flag) => {
                resultMsg += `• ${flag}\n`;
            });
            resultMsg += `\n`;
        }

        resultMsg += `🔗 *Check Page:* https://scamwise.com/website-scam-checker` + FOOT;

        await conn.sendMessage(from, { text: resultMsg }, { quoted: mek });
        await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });

    } catch (err) {
        console.error('[SCAMWISE API ERROR]:', err.message);
        
        await reply(`❌ වෙබ් අඩවිය පරික්ෂා කිරීමේදී දෝෂයක් සිදු විය: ${err.message}`);
        await conn.sendMessage(from, { react: { text: '❌', key: mek.key } });
    }
});
