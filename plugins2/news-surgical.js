// plugins/news-surgical.js
// Dina Bot — Furo News fetcher (image cards, native buttons, Sinhala UI)
// NOTE: WhatsApp's "richResponseMessage" (Meta-AI HTML card) only renders for
// accounts whitelisted by Meta — a regular Baileys bot sends it and it just
// gets silently dropped, no matter what fields you set. So this plugin uses
// real image + caption messages with native template buttons instead, which
// actually render on every device. If your Baileys build shows "buttons" as
// deprecated/stripped on your WhatsApp version, the caption still has a plain
// tap-able link as a fallback, so the card is never broken.

const { cmd } = require('../events');
const axios = require('axios');

const API_BASE = 'https://news.furo.lk/api/news';
const READ_URL_BASE = 'https://news.furo.lk/news'; // adjust if the site uses a different article route

// ============================================
// Helpers
// ============================================

function categoryLabel(cat) {
    if (cat === 'local') return '🇱🇰 දේශීය';
    if (cat === 'foreign') return '🌍 විදේශීය';
    return '📰 පුවත්';
}

function trimDesc(text, max = 120) {
    if (!text) return '';
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= max) return clean;
    return clean.slice(0, max).trim() + '...';
}

function formatDateSiLK(iso) {
    try {
        return new Date(iso).toLocaleDateString('si-LK', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    } catch (e) {
        return iso || '';
    }
}

function totalReactions(reactions) {
    if (!reactions || typeof reactions !== 'object') return 0;
    return Object.values(reactions).reduce((sum, v) => sum + (Number(v) || 0), 0);
}

async function fetchNews(category, limit) {
    const params = { limit: limit || 3, language: 'sin' };
    if (category === 'local' || category === 'foreign') params.category = category;

    const res = await axios.get(API_BASE, { params, timeout: 15000 });
    if (!res.data || res.data.status !== 'success' || !Array.isArray(res.data.data)) {
        throw new Error('Invalid API response');
    }
    return res.data.data;
}

function buildCaption(item) {
    const badge = categoryLabel(item.category);
    const title = item.title ? item.title.trim() : 'මාතෘකාවක් නැත';
    const desc = trimDesc(item.content);
    const views = item.views || 0;
    const likes = totalReactions(item.reactions);
    const date = formatDateSiLK(item.createdAt);
    const readUrl = `${READ_URL_BASE}/${item._id}`;

    return (
        `┌───────────────\n` +
        `│ ${badge}\n` +
        `└───────────────\n\n` +
        `*${title}*\n\n` +
        `${desc}\n\n` +
        `👁️ ${views}  ❤️ ${likes}  🕒 ${date}\n\n` +
        `📖 සම්පූර්ණ පුවත: ${readUrl}`
    );
}

async function sendNewsCard(conn, from, item, quoted) {
    const caption = buildCaption(item);
    const readUrl = `${READ_URL_BASE}/${item._id}`;

    const messageContent = {
        image: item.imageUrl ? { url: item.imageUrl } : undefined,
        caption,
        footer: 'Dina Bot • Furo News',
        buttons: [
            { buttonId: `readnews_${item._id}`, buttonText: { displayText: '📖 සම්පූර්ණ පුවත කියවන්න' }, type: 1 }
        ],
        headerType: item.imageUrl ? 4 : 1,
        viewOnce: true
    };

    try {
        await conn.sendMessage(from, messageContent, { quoted });
    } catch (e) {
        // Buttons/template not supported on this build/client — fall back to plain image+text
        if (item.imageUrl) {
            await conn.sendMessage(from, { image: { url: item.imageUrl }, caption }, { quoted });
        } else {
            await conn.sendMessage(from, { text: caption }, { quoted });
        }
    }
}

async function sendNewsList(conn, mek, m, from, reply, category, limit) {
    try {
        await conn.sendMessage(from, { react: { text: '⏳', key: mek.key } });
    } catch (e) {}

    try {
        const items = await fetchNews(category, limit);

        if (!items.length) {
            await reply('❌ පුවත් හමු නොවුණි.');
            return;
        }

        for (let i = 0; i < items.length; i++) {
            await sendNewsCard(conn, from, items[i], mek);
            if (i < items.length - 1) {
                await new Promise((resolve) => setTimeout(resolve, 700));
            }
        }

        try {
            await conn.sendMessage(from, { react: { text: '✅', key: mek.key } });
        } catch (e) {}

    } catch (error) {
        console.error('❌ NEWS FETCH ERROR:', error.message);
        await reply('❌ පුවත් ලබාගත නොහැක');
    }
}

// ============================================
// COMMAND: .news [local/foreign] [limit]
// ============================================
cmd({
    pattern: 'news',
    desc: 'Fetch latest news (local/foreign)',
    category: 'news',
    react: '📰',
    filename: __filename
},
async (conn, mek, m, { from, args, reply }) => {
    let category = null;
    let limit = 3;

    if (args[0] === 'local' || args[0] === 'foreign') {
        category = args[0];
        if (args[1] && !isNaN(args[1])) limit = parseInt(args[1]);
    } else if (args[0] && !isNaN(args[0])) {
        limit = parseInt(args[0]);
    }

    limit = Math.min(Math.max(limit, 1), 10); // clamp 1–10

    await sendNewsList(conn, mek, m, from, reply, category, limit);
});

// ============================================
// COMMAND: .local (shortcut)
// ============================================
cmd({
    pattern: 'local',
    desc: 'Fetch latest local news',
    category: 'news',
    react: '🇱🇰',
    filename: __filename
},
async (conn, mek, m, { from, args, reply }) => {
    let limit = 3;
    if (args[0] && !isNaN(args[0])) limit = Math.min(Math.max(parseInt(args[0]), 1), 10);
    await sendNewsList(conn, mek, m, from, reply, 'local', limit);
});

// ============================================
// COMMAND: .foreign (shortcut)
// ============================================
cmd({
    pattern: 'foreign',
    desc: 'Fetch latest foreign news',
    category: 'news',
    react: '🌍',
    filename: __filename
},
async (conn, mek, m, { from, args, reply }) => {
    let limit = 3;
    if (args[0] && !isNaN(args[0])) limit = Math.min(Math.max(parseInt(args[0]), 1), 10);
    await sendNewsList(conn, mek, m, from, reply, 'foreign', limit);
});
