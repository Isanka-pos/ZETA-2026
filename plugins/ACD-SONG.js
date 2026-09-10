const { cmd } = require("../command");
const axios = require('axios');
const https = require('https');
const http = require('http');

const API_KEY = 'wxa_f_1aee13e60b';
const SEARCH_API = 'https://apix.wolvarex.com/api/music/ytmp3-search';
const DL_API = 'https://apix.wolvarex.com/api/music/ytmp3-download';
const MAX_WA_BYTES = 60 * 1024 * 1024;

function sanitizeFileName(name) {
  return (name || 'song')
    .replace(/[\/\\:*?"<>|]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .trim()
    .substring(0, 50) || 'song';
}

function downloadBuffer(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('Too many redirects'));
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(
      url,
      {
        timeout: 180000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'audio/mpeg,audio/*,*/*',
          'Accept-Encoding': 'identity',
          Referer: 'https://www.youtube.com/',
        },
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          return downloadBuffer(res.headers.location, redirects + 1).then(resolve, reject);
        }
        const chunks = [];
        let total = 0;
        res.on('data', (c) => {
          chunks.push(c);
          total += c.length;
          if (total > MAX_WA_BYTES + 8 * 1024 * 1024) {
            req.destroy();
            reject(new Error('File too large'));
          }
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            contentType: String(res.headers['content-type'] || ''),
            buffer: Buffer.concat(chunks),
          });
        });
        res.on('error', reject);
      }
    );
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Download timeout'));
    });
    req.on('error', reject);
  });
}

async function searchTracks(query) {
  const res = await axios.get(SEARCH_API, {
    params: { q: query, provider: 'ytmp3', key: API_KEY },
    timeout: 45000,
    validateStatus: () => true,
  });
  if (res.status !== 200 || !res.data) throw new Error(`Search HTTP ${res.status}`);
  if (res.data.success === false) throw new Error(res.data.message || 'Search failed');
  return Array.isArray(res.data.tracks) ? res.data.tracks : [];
}

async function getDownloadUrl(id, youtubeURL) {
  const res = await axios.get(DL_API, {
    params: { id, url: youtubeURL, provider: 'ytmp3', key: API_KEY },
    timeout: 60000,
    validateStatus: () => true,
  });
  if (res.status !== 200 || !res.data) throw new Error(`DL HTTP ${res.status}`);
  if (res.data.success === false) throw new Error(res.data.message || 'DL failed');
  const direct = res.data.directURL || res.data.downloadURL || res.data.proxyURL;
  if (!direct) throw new Error('No download URL in response');
  return { url: direct, title: res.data.title || null };
}

async function downloadAndSend({ conn, mek, from, item }) {
  const loading = await conn.sendMessage(
    from,
    { text: '📥 *Song prepare වෙමින්...*' },
    { quoted: mek }
  );

  try {
    await conn
      .sendMessage(from, { text: '🔗 *Download link ලබාගනිමින්...*', edit: loading.key })
      .catch(() => {});

    const dl = await getDownloadUrl(item.id, item.youtubeURL);

    await conn
      .sendMessage(from, { text: '⬇️ *MP3 download කරමින්...*', edit: loading.key })
      .catch(() => {});

    const { status, contentType, buffer } = await downloadBuffer(dl.url);

    console.log('[SONG] status=', status, 'size=', buffer.length, 'ct=', contentType);

    if (status !== 200 || buffer.length < 5000) {
      throw new Error(`File download fail HTTP ${status} size ${buffer.length}`);
    }

    // MP3 header check — ID3 හෝ 0xFFFB (MP3 frame sync)
    const isMP3 =
      (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) || // "ID3"
      (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0); // MP3 sync

    if (!isMP3) {
      throw new Error('Downloaded file is not a valid MP3');
    }

    const title = dl.title || item.title || 'Song';
    const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);

    if (buffer.length > MAX_WA_BYTES) {
      return conn.sendMessage(from, {
        text: `❌ File ලොකුයි (*${sizeMB} MB*). WhatsApp limit 60MB.`,
        edit: loading.key,
      });
    }

    const caption = `
╭───「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑼𝑺𝑰𝑪* 」───╮
│
│  📌 *𝑻𝑰𝑻𝑳𝑬*    ›  ${String(title).slice(0, 60)}
│  👤 *𝑨𝑹𝑻𝑰𝑺𝑻*   ›  ${String(item.artist || 'Unknown').slice(0, 40)}
│  ⏱ *𝑫𝑼𝑹𝑨𝑻𝑰𝑶𝑵* ›  ${item.duration || 'N/A'}
│  📦 *𝑺𝑰𝒁𝑬*     ›  ${sizeMB} 𝑴𝑩
│  🫶 *𝑭𝒂𝒔𝒕 & 𝑷𝒐𝒘𝒆𝒓𝒇𝒖𝒍𝒍 𝑩𝒐𝒕 ...*
╰──────────────────────╯`.trim();

    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    const thumb = item.thumbnail;
    if (thumb && /^https?:\/\//i.test(thumb)) {
      try {
        await conn.sendMessage(from, { image: { url: thumb }, caption }, { quoted: mek });
      } catch (_) {
        await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});
      }
    } else {
      await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});
    }

    const fileName = `${sanitizeFileName(title)}.mp3`;

    // ✅ NORMAL AUDIO MESSAGE (PTT නෙවෙයි)
    try {
      await conn.sendMessage(
        from,
        {
          audio: buffer,
          mimetype: 'audio/mpeg',
          fileName: fileName,
          ptt: false,          // ← voice clip නෙවෙයි, normal audio
        },
        { quoted: mek }
      );
    } catch (e1) {
      console.error('[SONG] audio send fail:', e1.message);
      await conn.sendMessage(
        from,
        {
          document: buffer,
          mimetype: 'audio/mpeg',
          fileName,
          caption: '🎵 ' + String(title).slice(0, 50),
        },
        { quoted: mek }
      );
    }
  } catch (err) {
    console.error('Song Download Error:', err.message);
    await conn
      .sendMessage(from, {
        text: `❌ Song download fail.\n\n\`${err.message}\``,
        edit: loading.key,
      })
      .catch(() => {});
  }
}

cmd({
  pattern: "song",
  desc: "Search & download song (ZETA Music)",
  category: "download",
  react: "🎵",
  filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
  const prefix = ".";
  const args = q ? q.trim().split(/\s+/) : [];

  if (!args.length) {
    return conn.sendMessage(
      from,
      { text: `⚡ *සින්දුවේ නම දාන්න*\n\n💡 \`${prefix}song dannawada mawa\`` },
      { quoted: mek }
    );
  }

  const query = args.join(' ').trim();
  const loading = await conn.sendMessage(
    from,
    { text: '🔍 *Song හොයමින්...*' },
    { quoted: mek }
  );

  try {
    const tracks = await searchTracks(query);

    const cleaned = tracks
      .filter((t) => t && t.id && t.youtubeURL)
      .slice(0, 15)
      .map((t, i) => ({
        index: i + 1,
        id: t.id,
        title: t.title || 'Untitled',
        artist: t.artist || 'Unknown',
        album: t.album || '',
        duration: t.duration || 'N/A',
        thumbnail: t.thumbnail || null,
        youtubeURL: t.youtubeURL,
      }));

    if (!cleaned.length) {
      return conn.sendMessage(from, {
        text: '❌ Results හමු නොවීය.',
        edit: loading.key,
      });
    }

    let list = `╭───「 🎵 *𝒁𝑬𝑻𝑨 𝑴𝑼𝑺𝑰𝑪* 」───╮\n│\n│  🔎 *${query.slice(0, 40)}*\n│\n`;
    cleaned.forEach((item) => {
      list +=
        `│  *${item.index}.* ${String(item.title).slice(0, 40)}\n` +
        `│      👤 ${String(item.artist).slice(0, 28)}\n` +
        `│      ⏱ ${item.duration}\n│\n`;
    });
    list += `│  👇 *Reply with number (1-${cleaned.length})*\n│  ⏳ 30 sec\n╰──────────────────────╯`;

    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    let sentMsg;
    if (cleaned[0].thumbnail && /^https?:\/\//i.test(cleaned[0].thumbnail)) {
      try {
        sentMsg = await conn.sendMessage(
          from,
          { image: { url: cleaned[0].thumbnail }, caption: list },
          { quoted: mek }
        );
      } catch (_) {
        sentMsg = await conn.sendMessage(from, { text: list }, { quoted: mek });
      }
    } else {
      sentMsg = await conn.sendMessage(from, { text: list }, { quoted: mek });
    }

    const replyMsg = await new Promise((resolve) => {
      let done = false;

      const handler = (update) => {
        const msg = update?.messages?.[0];
        if (!msg) return;
        if (msg.key?.remoteJid !== from) return;
        if (msg.key?.fromMe) return;

        const text =
          msg.message?.conversation ||
          msg.message?.extendedTextMessage?.text ||
          '';

        const trimmed = text.trim();
        const quotedId =
          msg.message?.extendedTextMessage?.contextInfo?.stanzaId;

        if (/^\d+$/.test(trimmed) && quotedId === sentMsg?.key?.id) {
          const num = parseInt(trimmed, 10);
          if (num >= 1 && num <= cleaned.length) {
            done = true;
            conn.ev.off('messages.upsert', handler);
            resolve({ msg, num });
          }
        }
      };

      conn.ev.on('messages.upsert', handler);

      setTimeout(() => {
        if (done) return;
        conn.ev.off('messages.upsert', handler);
        resolve(null);
      }, 30000);
    });

    if (!replyMsg) return;

    const selectedItem = cleaned[replyMsg.num - 1];

    return downloadAndSend({
      conn,
      mek: replyMsg.msg,
      from,
      item: selectedItem,
    });

  } catch (err) {
    console.error('Song Search Error:', err.message);
    await conn
      .sendMessage(from, {
        text: `❌ \`${err.message}\``,
        edit: loading.key,
      })
      .catch(() => {});
  }
});
