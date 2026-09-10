const { cmd } = require("../command");
const axios = require('axios');

const API_KEY = 'Sasa_Dev_Api_e101b64c0549417f720ec1a9fb4f2b938a0214aa';
const BASE_URL = 'https://sasa-dev-api.xyz/api/fitgirl';
const SEARCH_API = `${BASE_URL}/search`;
const DL_API = `${BASE_URL}/dl`;
const PENDING_TTL_MS = 2 * 60 * 1000;

const pending = new Map();

function sanitizeFileName(name) {
  return (name || 'game')
    .replace(/[\/\\:*?"<>|]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .trim()
    .substring(0, 60) || 'game';
}

function formatSize(bytes) {
  const b = Number(bytes) || 0;
  if (!b) return 'N/A';
  if (b >= 1024 ** 4) return (b / 1024 ** 4).toFixed(2) + ' TB';
  if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2) + ' GB';
  if (b >= 1024 ** 2) return (b / 1024 ** 2).toFixed(2) + ' MB';
  if (b >= 1024) return (b / 1024).toFixed(2) + ' KB';
  return b + ' B';
}

async function searchFitgirl(query, page = 1) {
  const res = await axios.get(SEARCH_API, {
    params: { apikey: API_KEY, q: query, page },
    timeout: 45000,
    validateStatus: () => true,
  });
  if (res.status !== 200 || !res.data) {
    throw new Error(`Search HTTP ${res.status}`);
  }
  if (res.data.success === false) {
    throw new Error(res.data.message || 'Search failed');
  }
  const results = Array.isArray(res.data.results)
    ? res.data.results
    : Array.isArray(res.data.result)
      ? res.data.result
      : Array.isArray(res.data.data)
        ? res.data.data
        : [];
  return results;
}

async function getDownloadInfo(url, raw = '') {
  const res = await axios.get(DL_API, {
    params: { apikey: API_KEY, url, raw },
    timeout: 60000,
    validateStatus: () => true,
  });
  if (res.status !== 200 || !res.data) {
    throw new Error(`DL HTTP ${res.status}`);
  }
  if (res.data.success === false) {
    throw new Error(res.data.message || 'DL failed');
  }
  return res.data.results || res.data.result || res.data.data || res.data;
}

cmd({
  pattern: "fitgirl",
  desc: "Search & download FitGirl repack games",
  category: "download",
  react: "🎮",
  filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
  const prefix = ".";
  const args = q ? q.trim().split(/\s+/) : [];

  // Number select කරන විට
  if (args.length === 1 && /^\d+$/.test(args[0])) {
    const idx = parseInt(args[0], 10) - 1;
    const p = pending.get(from);
    if (!p || !p.results?.length) {
      return conn.sendMessage(
        from,
        { text: `❌ Active search නැහැ.\n💡 \`${prefix}fitgirl <game name>\`` },
        { quoted: mek }
      );
    }
    if (idx < 0 || idx >= p.results.length) {
      return conn.sendMessage(
        from,
        { text: `❌ *1*–*${p.results.length}* අතර අංකයක් දෙන්න.` },
        { quoted: mek }
      );
    }
    clearTimeout(p.timeout);
    pending.delete(from);
    return sendDownload({ conn, mek, from, item: p.results[idx] });
  }

  if (!args.length) {
    return conn.sendMessage(
      from,
      { text: `🎮 *Game එකේ නම දාන්න*\n\n💡 \`${prefix}fitgirl GTA V\`` },
      { quoted: mek }
    );
  }

  const query = args.join(' ').trim();
  const loading = await conn.sendMessage(
    from,
    { text: '🔍 *FitGirl games හොයමින්...*' },
    { quoted: mek }
  );

  try {
    const results = await searchFitgirl(query, 1);

    const cleaned = results
      .filter((r) => r && (r.url || r.link))
      .slice(0, 10)
      .map((r, i) => ({
        index: i + 1,
        title: r.title || r.name || 'Untitled',
        size: r.size || r.fileSize || r.file_size || null,
        url: r.url || r.link,
        thumbnail: r.thumbnail || r.image || r.thumb || null,
        genre: r.genre || null,
        releaseDate: r.releaseDate || r.release_date || null,
        description: r.description || null,
      }));

    if (!cleaned.length) {
      return conn.sendMessage(from, {
        text: '❌ Games හමු නොවීය.',
        edit: loading.key,
      });
    }

    const existing = pending.get(from);
    if (existing?.timeout) clearTimeout(existing.timeout);
    const timeout = setTimeout(() => pending.delete(from), PENDING_TTL_MS);
    pending.set(from, { results: cleaned, timeout });

    let list = `╭───「 🎮 *𝑭𝒊𝒕𝑮𝒊𝒓𝒍 𝑮𝒂𝒎𝒆𝒔* 」───╮\n│\n│  🔎 *${query.slice(0, 40)}*\n│\n`;
    cleaned.forEach((item) => {
      list += `│  *${item.index}.* ${String(item.title).slice(0, 45)}\n`;
      if (item.size) list += `│      📦 ${item.size}\n`;
      if (item.genre) list += `│      🏷 ${String(item.genre).slice(0, 30)}\n`;
      list += `│\n`;
    });
    list += `│  👇 *${prefix}fitgirl <number>*\n│  ⏳ 2 min\n╰──────────────────────╯`;

    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    if (cleaned[0].thumbnail && /^https?:\/\//i.test(cleaned[0].thumbnail)) {
      try {
        await conn.sendMessage(
          from,
          { image: { url: cleaned[0].thumbnail }, caption: list },
          { quoted: mek }
        );
        return;
      } catch (_) {}
    }
    await conn.sendMessage(from, { text: list }, { quoted: mek });
  } catch (err) {
    console.error('FitGirl Search Error:', err.message);
    await conn
      .sendMessage(from, {
        text: `❌ Search fail.\n\`${err.message}\``,
        edit: loading.key,
      })
      .catch(() => {});
  }
});

async function sendDownload({ conn, mek, from, item }) {
  const loading = await conn.sendMessage(
    from,
    { text: '📥 *Download info ලබාගනිමින්...*' },
    { quoted: mek }
  );

  try {
    const info = await getDownloadInfo(item.url, '');

    // API එකේ response එකේ හැඩය අනුව extract කරනවා
    let downloadLinks = [];
    let title = item.title;
    let size = item.size;
    let thumbnail = item.thumbnail;
    let description = item.description;

    if (Array.isArray(info)) {
      downloadLinks = info;
    } else if (info && typeof info === 'object') {
      title = info.title || info.name || title;
      size = info.size || info.fileSize || size;
      thumbnail = info.thumbnail || info.image || thumbnail;
      description = info.description || description;

      if (Array.isArray(info.links)) downloadLinks = info.links;
      else if (Array.isArray(info.downloads)) downloadLinks = info.downloads;
      else if (Array.isArray(info.download)) downloadLinks = info.download;
      else if (info.url || info.link) downloadLinks = [info];
    }

    let caption = `╭───「 🎮 *𝑭𝒊𝒕𝑮𝒊𝒓𝒍 𝑮𝒂𝒎𝒆* 」───╮\n│\n`;
    caption += `│  📌 *𝑻𝑰𝑻𝑳𝑬* › ${String(title).slice(0, 55)}\n`;
    if (size) caption += `│  📦 *𝑺𝑰𝒁𝑬*  › ${size}\n`;
    caption += `│\n`;

    if (downloadLinks.length) {
      caption += `│  🔗 *𝑫𝒐𝒘𝒏𝒍𝒐𝒂𝒅 𝑳𝒊𝒏𝒌𝒔*\n│\n`;
      downloadLinks.slice(0, 10).forEach((link, i) => {
        const linkUrl = link.url || link.link || link.download || link.href || link;
        const linkName =
          link.name || link.quality || link.host || link.label || `Link ${i + 1}`;
        if (typeof linkUrl === 'string' && /^https?:\/\//i.test(linkUrl)) {
          caption += `│  *${i + 1}.* ${String(linkName).slice(0, 30)}\n`;
          caption += `│      ${linkUrl}\n│\n`;
        }
      });
    } else {
      caption += `│  ⚠️ Direct links හමු නොවීය\n│\n`;
    }

    caption += `│  🫶 *Fast & Powerful Bot*\n╰──────────────────────╯`;

    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    if (thumbnail && /^https?:\/\//i.test(thumbnail)) {
      try {
        await conn.sendMessage(
          from,
          { image: { url: thumbnail }, caption },
          { quoted: mek }
        );
        return;
      } catch (_) {}
    }
    await conn.sendMessage(from, { text: caption }, { quoted: mek });
  } catch (err) {
    console.error('FitGirl DL Error:', err.message);
    await conn
      .sendMessage(from, {
        text: `❌ Download info fail.\n\`${err.message}\``,
        edit: loading.key,
      })
      .catch(() => {});
  }
                   }
