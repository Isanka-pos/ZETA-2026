const { cmd } = require("../command");
const axios = require('axios');
const https = require('https');
const http = require('http');

const API_KEY = 'chama_api_3daf60150f2638c85758346a13162706';
const BASE_URL = 'https://api.chamindu.site/api/v1/apk/an1';
const SEARCH_API = `${BASE_URL}/search`;
const INFODL_API = `${BASE_URL}/infodl`;
const DOWNLOAD_API = `${BASE_URL}/download`;

// 1000 MB = 1 GB limit — මේකට අඩු files විතරයි send කරන්නේ
const MAX_FILE_BYTES = 1000 * 1024 * 1024;

function sanitizeFileName(name) {
  return (name || 'app')
    .replace(/[\/\\:*?"<>|]/g, '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .trim()
    .substring(0, 60) || 'app';
}

function formatBytes(bytes) {
  const b = Number(bytes) || 0;
  if (!b) return 'N/A';
  if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2) + ' GB';
  if (b >= 1024 ** 2) return (b / 1024 ** 2).toFixed(2) + ' MB';
  if (b >= 1024) return (b / 1024).toFixed(2) + ' KB';
  return b + ' B';
}

/** File size check කරන්න HEAD request එකෙන් (download නොකර) */
function getRemoteSize(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return resolve(null);
    const lib = url.startsWith('https') ? https : http;
    const req = lib.request(
      url,
      {
        method: 'HEAD',
        timeout: 30000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: '*/*',
        },
      },
      (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          return getRemoteSize(res.headers.location, redirects + 1).then(resolve, reject);
        }
        const len = parseInt(res.headers['content-length'] || '0', 10);
        res.resume();
        resolve(len > 0 ? len : null);
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

function downloadBuffer(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 6) return reject(new Error('Too many redirects'));
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(
      url,
      {
        timeout: 300000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: '*/*',
          'Accept-Encoding': 'identity',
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
          if (total > MAX_FILE_BYTES + 5 * 1024 * 1024) {
            req.destroy();
            reject(new Error('FILE_TOO_LARGE'));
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

async function searchApk(query) {
  const res = await axios.get(SEARCH_API, {
    params: { q: query, api_key: API_KEY },
    timeout: 45000,
    validateStatus: () => true,
  });
  if (res.status !== 200 || !res.data) throw new Error(`Search HTTP ${res.status}`);
  if (res.data.status === false) throw new Error(res.data.message || 'Search failed');
  return Array.isArray(res.data.data) ? res.data.data : [];
}

async function getInfoDl(url) {
  const res = await axios.get(INFODL_API, {
    params: { q: url, api_key: API_KEY },
    timeout: 45000,
    validateStatus: () => true,
  });
  if (res.status !== 200 || !res.data) throw new Error(`Info HTTP ${res.status}`);
  if (res.data.status === false) throw new Error(res.data.message || 'Info failed');
  return res.data.data || {};
}

async function getDownloadLinks(url) {
  const res = await axios.get(DOWNLOAD_API, {
    params: { url, api_key: API_KEY },
    timeout: 45000,
    validateStatus: () => true,
  });
  if (res.status !== 200 || !res.data) throw new Error(`DL HTTP ${res.status}`);
  if (res.data.status === false) throw new Error(res.data.message || 'DL failed');
  return {
    direct_link: res.data.direct_link || null,
    downloads: Array.isArray(res.data.downloads) ? res.data.downloads : [],
  };
}

async function sendLinkOnly({ conn, mek, from, item, directLink, fileName, sizeText }) {
  const caption = `
╭───「 📱 *𝒁𝑬𝑻𝑨 𝑨𝑷𝑲* 」───╮
│
│  📌 *𝑵𝑨𝑴𝑬*   ›  ${String(item.title || 'App').slice(0, 50)}
│  👤 *𝑫𝑬𝑽*    ›  ${String(item.developer || 'Unknown').slice(0, 35)}
│  📦 *𝑺𝑰𝒁𝑬*   ›  ${sizeText || 'N/A'}
│  ⚠️ *𝑵𝑶𝑻𝑬*   ›  1000MB ට වැඩි නිසා
│                  link එක විතරයි 🤝
│
╰──────────────────────╯

🔗 *𝑫𝒐𝒘𝒏𝒍𝒐𝒂𝒅 𝑳𝒊𝒏𝒌:*
${directLink}

> 📥 *Copy කරලා browser එකෙන් download කරන්න*
> ⚡ *ZETA MINI*`.trim();

  if (item.image && /^https?:\/\//i.test(item.image)) {
    try {
      await conn.sendMessage(from, { image: { url: item.image }, caption }, { quoted: mek });
      return;
    } catch (_) {}
  }
  await conn.sendMessage(from, { text: caption }, { quoted: mek });
}

async function downloadAndSend({ conn, mek, from, item }) {
  const loading = await conn.sendMessage(
    from,
    { text: '📥 *APK prepare වෙමින්...*' },
    { quoted: mek }
  );

  try {
    await conn
      .sendMessage(from, { text: '🔗 *Download link ලබාගනිමින්...*', edit: loading.key })
      .catch(() => {});

    let directLink = item.direct_link;
    let fileName = item.fileName;

    if (!directLink || !fileName) {
      const dlData = await getDownloadLinks(item.url);
      const first =
        dlData.downloads.find((d) => /\.apk$/i.test(d.direct_link || '')) ||
        dlData.downloads[0];
      directLink = dlData.direct_link || first?.direct_link;
      fileName = first?.name || 'app.apk';
    }

    if (!directLink) throw new Error('No direct download link');

    await conn
      .sendMessage(from, { text: '📏 *File size check කරමින්...*', edit: loading.key })
      .catch(() => {});

    const remoteSize = await getRemoteSize(directLink);
    console.log('[APK3] remote size =', remoteSize, 'bytes');

    if (remoteSize && remoteSize > MAX_FILE_BYTES) {
      await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
      return sendLinkOnly({
        conn,
        mek,
        from,
        item,
        directLink,
        fileName,
        sizeText: formatBytes(remoteSize),
      });
    }

    await conn
      .sendMessage(from, { text: '⬇️ *File download කරමින්...*', edit: loading.key })
      .catch(() => {});

    let downloadResult;
    try {
      downloadResult = await downloadBuffer(directLink);
    } catch (e) {
      if (e.message === 'FILE_TOO_LARGE') {
        await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
        return sendLinkOnly({
          conn,
          mek,
          from,
          item,
          directLink,
          fileName,
          sizeText: remoteSize ? formatBytes(remoteSize) : '> 1000 MB',
        });
      }
      throw e;
    }

    const { status, contentType, buffer } = downloadResult;

    console.log('[APK3] status=', status, 'size=', buffer.length, 'ct=', contentType);

    if (status !== 200 || buffer.length < 5000) {
      throw new Error(`File download fail HTTP ${status} size ${buffer.length}`);
    }

    if (buffer.length > MAX_FILE_BYTES) {
      await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
      return sendLinkOnly({
        conn,
        mek,
        from,
        item,
        directLink,
        fileName,
        sizeText: formatBytes(buffer.length),
      });
    }

    const sizeMB = (buffer.length / 1024 / 1024).toFixed(2);

    const cleanFileName = sanitizeFileName(fileName).replace(/\.(apk|zip|obb)$/i, '');
    const isZip = buffer[0] === 0x50 && buffer[1] === 0x4b;
    const isApkName = /\.apk$/i.test(fileName);
    const ext = isApkName ? 'apk' : isZip ? 'zip' : 'bin';
    const finalName = `${cleanFileName}.${ext}`;

    const mimetype =
      ext === 'apk'
        ? 'application/vnd.android.package-archive'
        : ext === 'zip'
          ? 'application/zip'
          : 'application/octet-stream';

    const caption = `
╭───「 📱 *𝒁𝑬𝑻𝑨 𝑨𝑷𝑲* 」───╮
│
│  📌 *𝑵𝑨𝑴𝑬*   ›  ${String(item.title || cleanFileName).slice(0, 50)}
│  👤 *𝑫𝑬𝑽*    ›  ${String(item.developer || 'Unknown').slice(0, 35)}
│  📦 *𝑺𝑰𝒁𝑬*   ›  ${sizeMB} 𝑴𝑩
│  🗂 *𝑻𝒀𝑷𝑬*   ›  ${ext.toUpperCase()}
│  🫶 *𝑭𝒂𝒔𝒕 & 𝑷𝒐𝒘𝒆𝒓𝒇𝒖𝒍𝒍 𝑩𝒐𝒕 ...*
╰──────────────────────╯`.trim();

    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    if (item.image && /^https?:\/\//i.test(item.image)) {
      try {
        await conn.sendMessage(from, { image: { url: item.image }, caption }, { quoted: mek });
      } catch (_) {
        await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});
      }
    } else {
      await conn.sendMessage(from, { text: caption }, { quoted: mek }).catch(() => {});
    }

    try {
      await conn.sendMessage(
        from,
        {
          document: buffer,
          mimetype,
          fileName: finalName,
          caption: `📱 *${String(item.title || cleanFileName).slice(0, 50)}*`,
        },
        { quoted: mek }
      );
    } catch (e1) {
      console.error('[APK3] document send fail:', e1.message);
      await conn.sendMessage(
        from,
        { text: `❌ Send fail.\n\n🔗 ${directLink}` },
        { quoted: mek }
      );
    }
  } catch (err) {
    console.error('APK3 Download Error:', err.message);
    await conn
      .sendMessage(from, {
        text: `❌ APK download fail.\n\n\`${err.message}\``,
        edit: loading.key,
      })
      .catch(() => {});
  }
}

cmd({
  pattern: "apk3",
  desc: "Search & download APK (AN1)",
  category: "download",
  react: "📱",
  filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
  const prefix = ".";
  const args = q ? q.trim().split(/\s+/) : [];

  if (!args.length) {
    return conn.sendMessage(
      from,
      { text: `📱 *App එකේ නම දාන්න*\n\n💡 \`${prefix}apk3 spotify\`` },
      { quoted: mek }
    );
  }

  const query = args.join(' ').trim();
  const loading = await conn.sendMessage(
    from,
    { text: '🔍 *APK හොයමින්...*' },
    { quoted: mek }
  );

  try {
    const results = await searchApk(query);

    const cleaned = results
      .filter((r) => r && r.url)
      .slice(0, 15)
      .map((r, i) => ({
        index: i + 1,
        title: r.title || 'Untitled',
        url: r.url,
        image: r.image || null,
        developer: r.developer || 'Unknown',
      }));

    if (!cleaned.length) {
      return conn.sendMessage(from, {
        text: '❌ APK හමු නොවීය.',
        edit: loading.key,
      });
    }

    let list = `╭───「 📱 *𝒁𝑬𝑻𝑨 𝑨𝑷𝑲* 」───╮\n│\n│  🔎 *${query.slice(0, 40)}*\n│\n`;
    cleaned.forEach((item) => {
      list +=
        `│  *${item.index}.* ${String(item.title).slice(0, 40)}\n` +
        `│      👤 ${String(item.developer).slice(0, 28)}\n│\n`;
    });
    list += `│  👇 *Reply with number (1-${cleaned.length})*\n│  ⏳ 30 sec\n╰──────────────────────╯`;

    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    let sentMsg;
    if (cleaned[0].image && /^https?:\/\//i.test(cleaned[0].image)) {
      try {
        sentMsg = await conn.sendMessage(
          from,
          { image: { url: cleaned[0].image }, caption: list },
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

    const infoLoading = await conn.sendMessage(
      from,
      { text: '📦 *App details ලබාගනිමින්...*' },
      { quoted: replyMsg.msg }
    );

    try {
      const info = await getInfoDl(selectedItem.url);
      const dlData = await getDownloadLinks(selectedItem.url);

      const title = info.title || selectedItem.title;
      const image = info.image || selectedItem.image;
      const description = info.description || '';
      const downloads = dlData.downloads || info.downloads || [];

      let infoMsg = `╭───「 📱 *𝑨𝑷𝑲 𝑰𝑵𝑭𝑶* 」───╮\n│\n`;
      infoMsg += `│  📌 *𝑻𝑰𝑻𝑳𝑬* › ${String(title).slice(0, 55)}\n│\n`;

      if (description) {
        const cleanDesc = description.replace(/FullHide description/i, '').trim();
        infoMsg += `│  📝 *𝑫𝑬𝑺𝑪*  › ${cleanDesc.slice(0, 150)}...\n│\n`;
      }

      if (downloads.length) {
        infoMsg += `│  📥 *𝑫𝒐𝒘𝒏𝒍𝒐𝒂𝒅𝒔*\n│\n`;
        downloads.forEach((d, i) => {
          infoMsg += `│  *${i + 1}.* ${String(d.name).slice(0, 40)}\n│\n`;
        });
      }

      infoMsg += `│  👇 *Reply with number to download*\n│  ⏳ 30 sec\n╰──────────────────────╯`;

      await conn.sendMessage(from, { delete: infoLoading.key }).catch(() => {});

      let infoSentMsg;
      if (image && /^https?:\/\//i.test(image)) {
        try {
          infoSentMsg = await conn.sendMessage(
            from,
            { image: { url: image }, caption: infoMsg },
            { quoted: replyMsg.msg }
          );
        } catch (_) {
          infoSentMsg = await conn.sendMessage(from, { text: infoMsg }, { quoted: replyMsg.msg });
        }
      } else {
        infoSentMsg = await conn.sendMessage(from, { text: infoMsg }, { quoted: replyMsg.msg });
      }

      const dlReply = await new Promise((resolve) => {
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

          if (/^\d+$/.test(trimmed) && quotedId === infoSentMsg?.key?.id) {
            const num = parseInt(trimmed, 10);
            if (num >= 1 && num <= downloads.length) {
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

      if (!dlReply) return;

      const selectedDownload = downloads[dlReply.num - 1];

      return downloadAndSend({
        conn,
        mek: dlReply.msg,
        from,
        item: {
          title,
          url: selectedItem.url,
          image,
          developer: selectedItem.developer,
          direct_link: selectedDownload.direct_link,
          fileName: selectedDownload.name,
        },
      });
    } catch (infoErr) {
      console.error('Info/DL fetch error:', infoErr.message);
      await conn
        .sendMessage(from, {
          text: `❌ Info fetch fail.\n\`${infoErr.message}\``,
          edit: infoLoading.key,
        })
        .catch(() => {});
    }
  } catch (err) {
    console.error('APK3 Search Error:', err.message);
    await conn
      .sendMessage(from, {
        text: `❌ \`${err.message}\``,
        edit: loading.key,
      })
      .catch(() => {});
  }
});
