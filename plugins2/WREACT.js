const { cmd } = require("../command");
const axios = require('axios');

const BASE_URL = 'https://wp-react-hub.vercel.app';
const AVAILABLE_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🥺', '✨'];
const AVAILABLE_COUNTS = [10, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500];

/** WhatsApp Channel URL validate */
function validateChannelUrl(url) {
  const patterns = [
    /^https?:\/\/whatsapp\.com\/channel\/[\w-]+/i,
    /^https?:\/\/www\.whatsapp\.com\/channel\/[\w-]+/i,
  ];
  return patterns.some((p) => p.test(url));
}

/** Post ID extract කරන්න */
function extractPostId(url) {
  const match = url.match(/\/channel\/([\w-]+)(?:\/(\d+))?/i);
  if (!match) return null;
  return { channelId: match[1], postId: match[2] || null };
}

/** Reactions send කරන්න — WP React Hub API try කරන්න */
async function sendReactions(channelUrl, count, emojis) {
  const payload = {
    url: channelUrl,
    channelUrl: channelUrl,
    postUrl: channelUrl,
    reactCount: count,
    count: count,
    emojis: emojis,
    reactions: emojis,
    hasReactionsKeyword: true,
  };

  const endpoints = [
    `${BASE_URL}/api/react`,
    `${BASE_URL}/api/send-reactions`,
    `${BASE_URL}/api/react-post`,
    `${BASE_URL}/api/reactions`,
    `${BASE_URL}/react`,
  ];

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/plain, */*',
    Origin: BASE_URL,
    Referer: `${BASE_URL}/`,
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  };

  const errors = [];

  for (const endpoint of endpoints) {
    try {
      console.log('[WREACT] Trying:', endpoint);

      const res = await axios.post(endpoint, payload, {
        headers,
        timeout: 30000,
        validateStatus: () => true,
        maxRedirects: 5,
      });

      console.log('[WREACT] status:', res.status);

      // 200-299 = success
      if (res.status >= 200 && res.status < 300) {
        const data = res.data;
        // JSON නම් object, නැත්නම් text/HTML
        if (typeof data === 'object') {
          // Error field එකක් තියෙනවද බලන්න
          if (data.success === false || data.error) {
            errors.push(`${endpoint}: ${data.error || data.message}`);
            continue;
          }
          return { success: true, data, endpoint };
        }
        return { success: true, data: String(data).slice(0, 500), endpoint };
      }

      // 405 = Method not allowed → GET try කරන්න
      if (res.status === 405) {
        const getRes = await axios.get(endpoint, {
          params: payload,
          headers,
          timeout: 30000,
          validateStatus: () => true,
        });
        if (getRes.status >= 200 && getRes.status < 300) {
          return {
            success: true,
            data: typeof getRes.data === 'object' ? getRes.data : String(getRes.data).slice(0, 500),
            endpoint,
          };
        }
      }

      errors.push(`${endpoint}: HTTP ${res.status}`);
    } catch (e) {
      errors.push(`${endpoint}: ${e.message}`);
    }
  }

  return { success: false, error: 'All endpoints failed', details: errors };
}

cmd({
  pattern: "wreact",
  desc: "Send reactions to WhatsApp Channel post",
  category: "tools",
  react: "🚀",
  filename: __filename
},
async (conn, mek, m, { from, q, reply }) => {
  const prefix = ".";
  const args = q ? q.trim().split(/\s+/) : [];

  if (!args.length) {
    return conn.sendMessage(
      from,
      {
        text: `🚀 *WP React Hub — WhatsApp Channel Reactions*\n
📌 *Usage:*
\`${prefix}wreact <channel_url> [count] [emojis]\`

💡 *Examples:*
\`${prefix}wreact https://whatsapp.com/channel/xxx/123\`
\`${prefix}wreact https://whatsapp.com/channel/xxx/123 100 👍 ❤️ 🔥\`

📊 *Counts:* ${AVAILABLE_COUNTS.join(', ')}
😀 *Emojis:* ${AVAILABLE_EMOJIS.join(' ')}

⚠️ *Note:* Description එකේ 'Reactions' keyword එක add කරන්න ඕන!`,
      },
      { quoted: mek }
    );
  }

  const channelUrl = args[0];

  if (!validateChannelUrl(channelUrl)) {
    return conn.sendMessage(
      from,
      {
        text: `❌ *Invalid WhatsApp Channel URL*\n\n💡 Format:\n\`https://whatsapp.com/channel/xxx/123\``,
      },
      { quoted: mek }
    );
  }

  // Parse count (2nd arg numeric නම්)
  let count = 10;
  let emojiStartIdx = 1;

  if (args[1] && /^\d+$/.test(args[1])) {
    count = parseInt(args[1], 10);
    emojiStartIdx = 2;
  }

  // Emojis parse
  let emojis = args.slice(emojiStartIdx);

  if (!emojis.length) {
    emojis = ['👍', '❤️', '🔥'];
  }

  // Max 6 emojis
  if (emojis.length > 6) {
    emojis = emojis.slice(0, 6);
  }

  // Count validate
  if (count < 1 || count > 10000) {
    return conn.sendMessage(
      from,
      { text: `❌ *Count 1-10000 අතර වෙන්න ඕන*` },
      { quoted: mek }
    );
  }

  const loading = await conn.sendMessage(
    from,
    { text: '🚀 *Reactions යවමින්...*' },
    { quoted: mek }
  );

  try {
    const result = await sendReactions(channelUrl, count, emojis);

    await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

    if (result.success) {
      const dataStr =
        typeof result.data === 'object'
          ? JSON.stringify(result.data).slice(0, 300)
          : String(result.data).slice(0, 300);

      const caption = `
╭───「 🚀 *𝑾𝑹𝑬𝑨𝑪𝑻 𝑺𝑼𝑪𝑪𝑬𝑺𝑺* 」───╮
│
│  ✅ *STATUS*  ›  Success
│  🔗 *URL*     ›  ${channelUrl.slice(0, 40)}...
│  📊 *COUNT*   ›  ${count}
│  😀 *EMOJIS*  ›  ${emojis.join(' ')}
│
│  📝 *Response:*
│  ${dataStr}
│
╰──────────────────────╯`.trim();

      return conn.sendMessage(from, { text: caption }, { quoted: mek });
    } else {
      return conn.sendMessage(
        from,
        {
          text: `❌ *Reactions යවන්න බෑ*\n\n\`${result.error}\`\n\n💡 *Tried endpoints:*\n${(result.details || []).slice(0, 3).join('\n')}`,
          edit: loading.key,
        }
      );
    }
  } catch (err) {
    console.error('WReact Error:', err.message);
    await conn
      .sendMessage(from, {
        text: `❌ *Error:*\n\`${err.message}\``,
        edit: loading.key,
      })
      .catch(() => {});
  }
});
