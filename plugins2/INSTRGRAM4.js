// plugins/ig4.js
// Instagram video/reel downloader plugin
// Requires yt-dlp installed on the server: pip install yt-dlp
//
// Note: this only fetches content Instagram serves publicly (no login
// bypass, no private-account access). Use it only for content you're
// permitted to download/share.

const { cmd } = require('../command');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

function isInstagramUrl(url) {
    return /instagram\.com\/(reel|p|tv)\//i.test(url);
}

function downloadInstagramVideo(url) {
    return new Promise((resolve, reject) => {
        const tmpDir = os.tmpdir();
        const id = crypto.randomBytes(6).toString('hex');
        const outputTemplate = path.join(tmpDir, `ig4_${id}.%(ext)s`);

        const args = [
            url,
            '-f', 'best',
            '--no-playlist',
            '-o', outputTemplate,
        ];

        execFile('yt-dlp', args, { timeout: 60000 }, (error, stdout, stderr) => {
            if (error) {
                return reject(new Error(stderr || error.message));
            }

            // Find the actual downloaded file (extension may vary, usually mp4)
            const files = fs.readdirSync(tmpDir).filter(f => f.startsWith(`ig4_${id}`));
            if (files.length === 0) {
                return reject(new Error('Download completed but file not found.'));
            }

            resolve(path.join(tmpDir, files[0]));
        });
    });
}

cmd({
    pattern: 'ig4',
    alias: ['igdl', 'instagram'],
    desc: 'Download a public Instagram video/reel',
    category: 'download',
    react: '📥',
    filename: __filename
},
async (conn, mek, m, { from, reply, q }) => {
    let filePath;
    try {
        if (!q) {
            return reply(
                `❌ *කරුණාකර Instagram link එකක් දෙන්න.*\n\n` +
                `*භාවිතය:* \n.ig4 <instagram_url>\n\n` +
                `*උදාහරණ:* \n.ig4 https://www.instagram.com/reel/XXXXXXXXX/`
            );
        }

        const url = q.trim();

        if (!isInstagramUrl(url)) {
            return reply(`⚠️ *මේක Instagram reel/post link එකක් වගේ පේන්නේ නැහැ. නැවත පරීක්ෂා කරන්න.*`);
        }

        await reply(`⏳ *Video එක download කරගනිමින්... පොඩ්ඩක් ඉන්න.*`);

        filePath = await downloadInstagramVideo(url);

        const stats = fs.statSync(filePath);
        const maxSizeMB = 100; // WhatsApp-friendly cap; adjust to your bot's limits
        if (stats.size > maxSizeMB * 1024 * 1024) {
            fs.unlinkSync(filePath);
            return reply(`❌ *Video එක ${maxSizeMB}MB ට වඩා විශාලයි, යවන්න බැහැ.*`);
        }

        await conn.sendMessage(
            from,
            {
                video: fs.readFileSync(filePath),
                mimetype: 'video/mp4',
                caption: `✅ *Instagram Download Complete*\n\n*⚡ Powered by ZETA MD*`,
            },
            { quoted: mek }
        );

    } catch (error) {
        console.error('IG4 Error:', error);
        return reply(
            `❌ *Video එක download කරගන්න බැරි වුනා.*\n\n` +
            `Post එක private, delete වෙලා, හෝ yt-dlp update කරන්න ඕන කියලා පේනවා.\n` +
            `Server එකේ: \`pip install -U yt-dlp\` run කරලා try කරන්න.`
        );
    } finally {
        if (filePath && fs.existsSync(filePath)) {
            try { fs.unlinkSync(filePath); } catch (_) {}
        }
    }
});
