// plugins/pinterest.js

const { cmd } = require('../command');

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

async function resolveUrl(url) {
  const res = await fetch(url, { headers: HEADERS, redirect: "follow" });
  return res.url;
}

async function fetchPinHtml(pinUrl) {
  const res = await fetch(pinUrl, { headers: HEADERS });
  if (!res.ok) {
    throw new Error(`Pin page fetch failed: HTTP ${res.status}`);
  }
  return res.text();
}

function extractJsonLd(html) {
  const results = [];
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      results.push(parsed);
    } catch {}
  }
  return results;
}

function extractVideoUrls(html) {
  const urls = new Set();
  const mp4Regex = /"url"\s*:\s*"(https:\\?\/\\?\/v\d*\.pinimg\.com\/[^"]+?\.mp4)"/g;
  let match;
  while ((match = mp4Regex.exec(html)) !== null) {
    urls.add(match[1].replace(/\\\//g, "/"));
  }
  return [...urls];
}

function extractImageUrls(html) {
  const urls = new Set();
  const imgRegex = /"url"\s*:\s*"(https:\\?\/\\?\/i\.pinimg\.com\/(?:originals|736x|564x)\/[^"]+?\.(?:jpg|jpeg|png|gif))"/g;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    urls.add(match[1].replace(/\\\//g, "/"));
  }
  return [...urls];
}

cmd({
    pattern: 'pin4',
    desc: 'Download media from Pinterest links',
    category: 'download',
    react: '📌',
    filename: __filename
},
async (conn, mek, m, { from, reply, args }) => {
    try {
        const inputUrl = args.join(' ').trim();

        if (!inputUrl) {
            const helpText = `📌 *PINTEREST DOWNLOADER (PIN4)* 📌\n\n*🔹 Usage:*\n• \`.pin4 <pinterest_url>\`\n\n*🔹 Example:*\n• \`.pin4 https://www.pinterest.com/pin/1234567890/\`\n\n*⚡ Powered by ZETA MD*`;
            return reply(helpText);
        }

        const loading = await reply(`*⏳ Processing Pinterest link...*`);

        try {
            const pinUrl = await resolveUrl(inputUrl);
            const html = await fetchPinHtml(pinUrl);

            const jsonLd = extractJsonLd(html);
            const posting = jsonLd.find((j) => j["@type"] === "SocialMediaPosting" || j.headline || j.image);

            let title = "(none)";
            if (posting && posting.headline) {
                title = posting.headline;
            }

            const videoUrls = extractVideoUrls(html);
            const imageUrls = extractImageUrls(html);

            if (!videoUrls.length && !imageUrls.length && !posting) {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *No media found. The pin might be private or removed.*`);
            }

            // If video is available, send the video file directly
            if (videoUrls.length > 0) {
                const videoUrl = videoUrls[0];
                await conn.sendMessage(from, {
                    video: { url: videoUrl },
                    caption: `📌 *Pinterest Video*\n*📝 Title:* ${title}\n\n*⚡ Powered by ZETA MD*`
                }, { quoted: mek });
            } 
            // Else if image is available, send the image file directly
            else if (imageUrls.length > 0) {
                const imageUrl = imageUrls[0];
                await conn.sendMessage(from, {
                    image: { url: imageUrl },
                    caption: `📌 *Pinterest Image*\n*📝 Title:* ${title}\n\n*⚡ Powered by ZETA MD*`
                }, { quoted: mek });
            } else {
                await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
                return reply(`❌ *Could not extract direct media files from this pin.*`);
            }

            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});

        } catch (error) {
            console.error('Pinterest download error:', error);
            await conn.sendMessage(from, { delete: loading.key }).catch(() => {});
            return reply(`❌ *Failed to process the Pinterest link. Please make sure it is valid.*`);
        }

    } catch (error) {
        console.error('❌ PIN4 ERROR:', error);
        return reply(`❌ *Error: ${error.message}*`);
    }
});
