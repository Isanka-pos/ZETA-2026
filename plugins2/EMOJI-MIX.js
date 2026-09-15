
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ============================================================
//  CONFIG
// ============================================================
const WEB2APK_BASE = "https://web2apk.sasatech.online";
const WEB2APK_API  = `${WEB2APK_BASE}/api/generate`;
const STATUS_API   = (jobId) => `${WEB2APK_BASE}/api/status/${jobId}`;

const MAX_WAIT_MS       = 5 * 60 * 1000;   // 5 min max wait
const POLL_INTERVAL_MS  = 8000;            // 8s between polls
const MAX_APK_SIZE_MB   = 200;

// ============================================================
//  HELPERS
// ============================================================
function isValidHttpUrl(str) {
    try {
        const u = new URL(str);
        return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
        return false;
    }
}

function sanitizeDomain(url) {
    try {
        return new URL(url).hostname.replace(/[^a-zA-Z0-9._-]/g, '_');
    } catch {
        return 'website';
    }
}

function safeUnlink(p) {
    try { if (p && fs.existsSync(p)) fs.unlinkSync(p); } catch {}
}

async function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
}

// ============================================================
//  PLUGIN
// ============================================================
cmd({
    pattern: "tweb2apk",
    desc: "Convert a website into an Android APK",
    category: "convert",
    react: "📱",
    filename: __filename
},
async (conn, mek, m, { from, args, reply }) => {
    let apkPath = null;

    try {
        // ---------- 1. Validate input ----------
        const inputUrl = (args[0] || "").trim();

        if (!inputUrl) {
            return reply(
                "*📱 Web2APK — Website ➜ Android App*\n\n" +
                "*භාවිතය:*\n`.web2apk https://example.com`\n\n" +
                "*Note:* URL එක `http://` හෝ `https://` වලින් පටන් ගත යුතුයි."
            );
        }

        if (!isValidHttpUrl(inputUrl)) {
            return reply("❌ වලංගු නොවන URL එකක්! `https://` වලින් පටන් ගන්න.\n\n*Example:* `.web2apk https://google.com`");
        }

        const domain = sanitizeDomain(inputUrl);
        await reply(`⏳ *Web2APK* — APK එක සාදමින්...\n\n🌐 URL: ${inputUrl}\n📦 Package: com.web2apk.${domain.replace(/[^a-z0-9]/gi, '')}\n\n_මෙයට තත්පර 60-180ක් ගත විය හැක._`);

        // ---------- 2. Submit generation request ----------
        let jobId = null;
        let downloadUrl = null;

        try {
            const genRes = await axios.post(
                WEB2APK_API,
                {
                    url: inputUrl,
                    websiteUrl: inputUrl,
                    appName: domain,
                    packageName: `com.web2apk.${domain.replace(/[^a-z0-9]/gi, '')}`,
                    version: "1.0.0"
                },
                {
                    timeout: 60000,
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                        "User-Agent": "Mozilla/5.0 (WhatsApp-Bot; Web2APK-Plugin/1.0)"
                    }
                }
            );

            const data = genRes.data || {};

            // Common patterns from Web2APK-like APIs
            jobId       = data.jobId || data.job_id || data.id || (data.data && (data.data.jobId || data.data.id));
            downloadUrl = data.downloadUrl || data.download_url ||
                          (data.data && (data.data.downloadUrl || data.data.url || data.data.apkUrl)) ||
                          (data.result && (data.result.downloadUrl || data.result.url));

            if (!jobId && !downloadUrl) {
                // Some APIs return the URL directly
                if (typeof data === 'string' && data.startsWith('http')) {
                    downloadUrl = data;
                } else {
                    throw new Error("API did not return jobId or downloadUrl. Response: " + JSON.stringify(data).slice(0, 300));
                }
            }

        } catch (apiErr) {
            console.error("[web2apk] API submit error:", apiErr.message);

            // Fallback: try alternate endpoint
            try {
                const altRes = await axios.get(
                    `${WEB2APK_BASE}/api/generate?url=${encodeURIComponent(inputUrl)}`,
                    { timeout: 60000 }
                );
                const d = altRes.data || {};
                jobId       = d.jobId || d.id;
                downloadUrl = d.downloadUrl || d.url;
            } catch (altErr) {
                console.error("[web2apk] Alt endpoint error:", altErr.message);
                return reply(
                    "❌ APK Generation API එකට connect වෙන්න බැරි වුණා.\n\n" +
                    "_Site එක offline වෙන්න පුළුවන් හෝ API endpoint එක වෙනස් වෙලා තියෙන්න පුළුවන්._\n\n" +
                    "ℹ️ Site: " + WEB2APK_BASE
                );
            }
        }

        // ---------- 3. Poll for completion (if jobId was returned) ----------
        if (!downloadUrl && jobId) {
            const startTime = Date.now();
            let attempts = 0;

            while (Date.now() - startTime < MAX_WAIT_MS) {
                await sleep(POLL_INTERVAL_MS);
                attempts++;

                try {
                    const statusRes = await axios.get(STATUS_API(jobId), { timeout: 30000 });
                    const sd = statusRes.data || {};
                    const status = (sd.status || sd.state || "").toLowerCase();
                    const inner = sd.data || sd.result || {};

                    if (status === "completed" || status === "success" || status === "done" || status === "ready") {
                        downloadUrl = inner.downloadUrl || inner.download_url ||
                                      inner.url || inner.apkUrl || inner.apk_url ||
                                      sd.downloadUrl || sd.url;
                        break;
                    }

                    if (status === "failed" || status === "error") {
                        return reply(`❌ APK generation failed.\n\n_Reason:_ ${sd.message || sd.error || "unknown"}`);
                    }

                    // Some APIs return downloadUrl as soon as ready
                    const maybeUrl = inner.downloadUrl || inner.url || sd.downloadUrl;
                    if (maybeUrl && typeof maybeUrl === 'string' && maybeUrl.startsWith('http') && maybeUrl.endsWith('.apk')) {
                        downloadUrl = maybeUrl;
                        break;
                    }

                    // Progress update every ~4 polls (32s)
                    if (attempts % 4 === 0) {
                        const waited = Math.round((Date.now() - startTime) / 1000);
                        console.log(`[web2apk] Still generating... ${waited}s elapsed`);
                    }

                } catch (pollErr) {
                    console.error("[web2apk] Poll error:", pollErr.message);
                    // Keep trying
                }
            }

            if (!downloadUrl) {
                return reply(
                    "⏱️ APK generation එක timeout වුණා (5 min).\n\n" +
                    "කරුණාකර පසුව නැවත උත්සාහ කරන්න හෝ site එකේ manually try කරන්න:\n" +
                    WEB2APK_BASE
                );
            }
        }

        // ---------- 4. Normalize download URL ----------
        if (downloadUrl.startsWith("/")) {
            downloadUrl = WEB2APK_BASE + downloadUrl;
        }

        // ---------- 5. Download APK to temp ----------
        const tmpDir = os.tmpdir();
        apkPath = path.join(tmpDir, `web2apk_${domain}_${Date.now()}.apk`);

        const dlRes = await axios.get(downloadUrl, {
            responseType: 'arraybuffer',
            timeout: 300000,   // 5 min
            maxContentLength: MAX_APK_SIZE_MB * 1024 * 1024,
            maxBodyLength:    MAX_APK_SIZE_MB * 1024 * 1024,
            headers: {
                "User-Agent": "Mozilla/5.0",
                "Accept": "application/vnd.android.package-archive,*/*"
            }
        });

        const buffer = Buffer.from(dlRes.data);

        // ---------- 6. Verify it's a real APK (ZIP magic = PK\x03\x04) ----------
        if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4B) {
            safeUnlink(apkPath);
            return reply(
                "❌ Download කරපු file එක වලංගු APK එකක් නෙවෙයි.\n" +
                "_Server එක HTML error page එකක් return කරන්න ඇති._"
            );
        }

        fs.writeFileSync(apkPath, buffer);
        const sizeMB = (buffer.length / (1024 * 1024)).toFixed(2);

        if (buffer.length > MAX_APK_SIZE_MB * 1024 * 1024) {
            safeUnlink(apkPath);
            return reply(`❌ APK එක ගොඩක් ලොකුයි (${sizeMB} MB).`);
        }

        // ---------- 7. Send APK as document ----------
        await conn.sendMessage(
            from,
            {
                document: buffer,
                mimetype: "application/vnd.android.package-archive",
                fileName: `${domain}.apk`,
                caption:
                    `📱 *Web2APK — Success!*\n\n` +
                    `🌐 *Website:* ${inputUrl}\n` +
                    `📦 *File:* ${domain}.apk\n` +
                    `💾 *Size:* ${sizeMB} MB\n` +
                    `🔗 *Source:* ${WEB2APK_BASE}`
            },
            { quoted: mek }
        );

        safeUnlink(apkPath);
        apkPath = null;

    } catch (error) {
        console.error("[web2apk] Plugin error:", error);
        safeUnlink(apkPath);

        const msg = error.code === 'ECONNABORTED'
            ? "⏱️ Request එක timeout වුණා. නැවත උත්සාහ කරන්න."
            : error.response
                ? `❌ Server error: HTTP ${error.response.status}`
                : "❌ APK එක සාදාගැනීමට නොහැකි විය. පසුව උත්සාහ කරන්න.";

        reply(msg);
    }
});
