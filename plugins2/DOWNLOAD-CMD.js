// plugins/download.js - Colorful Download Menu for ZETA MD (Touch to Copy)

const { cmd } = require('../command');
const config = require('../config');

cmd({
    pattern: 'downcmd',
    desc: '📥 View ZETA MD Download Menu',
    category: 'download',
    react: '🌈',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const fallbackText = `🌈 *ZETA MD DOWNLOAD MENU* 🌈

• .ytdl <url> - YouTube Downloader
• .fb <url> - Facebook Downloader
• .song <name/url> - Song Downloader
• .apk <app name> - Download APK (Server 1)
• .apk2 <app name> - Download APK (Server 2)

⚡ *Engineered by ZETA MD*`;

        try {
            const htmlContent = getDownloadMenuHTML();
            await sendInteractiveMessage(conn, from, htmlContent, '🌈 ZETA MD Downloads', 'menu_download_zeta');
        } catch (error) {
            console.log('⚠️ Interactive menu failed:', error.message);
            await reply(fallbackText);
        }
    } catch (error) {
        console.error('❌ DOWNLOAD MENU ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// 📤 SEND INTERACTIVE MESSAGE FUNCTION
// ============================================
async function sendInteractiveMessage(conn, from, htmlContent, title, id) {
    await conn.relayMessage(
        from,
        {
            messageContextInfo: {
                deviceListMetadata: {},
                deviceListMetadataVersion: 2,
                botMetadata: {
                    messageDisclaimerText: "",
                    botResponseId: id + "_" + Date.now()
                }
            },
            botForwardedMessage: {
                message: {
                    richResponseMessage: {
                        messageType: 1,
                        submessages: [
                            {
                                messageType: 2,
                                messageText: title
                            }
                        ],
                        unifiedResponse: {
                            data: Buffer.from(JSON.stringify({
                                "response_id": id + "_" + Date.now(),
                                "sections": [
                                    {
                                        "view_model": {
                                            "primitive": {
                                                "__typename": "GenAIaeacdsnwHtmlPrimitive",
                                                "payload": htmlContent,
                                                "trusted_sources": ["zetsu.tech", "thenuxofc.store", "nixel.dev"]
                                            },
                                            "__typename": "GenAISingleLayoutViewModel"
                                        }
                                    }
                                ]
                            })).toString('base64')
                        },
                        contextInfo: {
                            forwardingScore: 1,
                            isForwarded: true,
                            forwardOrigin: 4
                        }
                    }
                }
            }
        },
        {}
    );
}

// ============================================
// 🌈 COLORFUL ZETA MD HTML TEMPLATE
// ============================================
function getDownloadMenuHTML() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;box-sizing:border-box;margin:0;padding:0}
body{margin:0;background:transparent;font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif;color:#fff;overflow:hidden}
.wrapper{width:100%;max-width:480px;margin:auto;padding:12px}

/* Main Card Background */
.card{background:linear-gradient(145deg,rgba(15,23,42,0.95),rgba(2,6,23,0.98));backdrop-filter:blur(16px);border-radius:24px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.8), inset 0 1px 1px rgba(255,255,255,0.1);padding:20px 16px;border:1px solid rgba(255,255,255,0.05)}

/* Header & ZETA MD Logo */
.header{text-align:center;margin-bottom:20px}
.zeta-logo{font-size:28px;font-weight:900;letter-spacing:2px;background:linear-gradient(90deg, #ff007f, #7f00ff, #00d4ff);-webkit-background-clip:text;-webkit-text-fill-color:transparent;text-transform:uppercase;margin-bottom:4px;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5))}
.sub-title{font-size:11px;color:#cbd5e1;font-weight:600;letter-spacing:1px;text-transform:uppercase;background:rgba(255,255,255,0.05);display:inline-block;padding:4px 12px;border-radius:20px;border:1px solid rgba(255,255,255,0.1)}

.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}

/* Base Command Card Style */
.cmd-card{border-radius:16px;padding:14px 10px;text-align:center;cursor:pointer;transition:transform 0.15s ease, filter 0.15s ease;display:flex;flex-direction:column;align-items:center;justify-content:center}
.cmd-card:active{transform:scale(0.92);filter:brightness(1.2)}

.cmd-icon{font-size:24px;margin-bottom:6px;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.4))}
.cmd-title{font-size:14px;font-weight:900;color:#fff;letter-spacing:0.5px;margin-bottom:4px}
.cmd-desc{font-size:9px;color:rgba(255,255,255,0.7);margin-bottom:8px;font-weight:500;line-height:1.2}
.cmd-pill{font-size:11px;font-weight:800;padding:4px 12px;border-radius:8px;letter-spacing:0.5px;background:rgba(0,0,0,0.3);color:#fff;border:1px solid rgba(255,255,255,0.2)}

/* Colorful Themes for Each Button */
.card-ytdl{background:linear-gradient(135deg, #ef4444, #991b1b);box-shadow:0 8px 20px rgba(239,68,68,0.3)}
.card-fb{background:linear-gradient(135deg, #3b82f6, #1e3a8a);box-shadow:0 8px 20px rgba(59,130,246,0.3)}
.card-song{background:linear-gradient(135deg, #a855f7, #581c87);box-shadow:0 8px 20px rgba(168,85,247,0.3)}
.card-apk{background:linear-gradient(135deg, #10b981, #064e3b);box-shadow:0 8px 20px rgba(16,185,129,0.3)}
.card-apk2{background:linear-gradient(135deg, #f59e0b, #92400e);box-shadow:0 8px 20px rgba(245,158,11,0.3);grid-column:span 2;padding:18px 10px}

/* Footer Credit */
.credit-bar{margin-top:20px;text-align:center;font-size:10px;font-weight:800;letter-spacing:2px;color:#64748b;border-top:1px dashed rgba(255,255,255,0.1);padding-top:12px;text-transform:uppercase}
.credit-bar span{background:linear-gradient(90deg, #00d4ff, #7f00ff);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
</style>
</head>
<body>
<div class="wrapper">
  <div class="card">
    
    <div class="header">
      <div class="zeta-logo">ZETA MD</div>
      <div class="sub-title">👆 Tap to Copy Command</div>
    </div>

    <div class="grid">
      <!-- YTDL Button -->
      <div class="cmd-card card-ytdl" onclick="copyCmd('.ytdl ')">
        <div class="cmd-icon">▶️</div>
        <div class="cmd-title">YouTube</div>
        <div class="cmd-desc">Download YT Videos</div>
        <div class="cmd-pill">.ytdl</div>
      </div>

      <!-- Facebook Button -->
      <div class="cmd-card card-fb" onclick="copyCmd('.fb ')">
        <div class="cmd-icon">👥</div>
        <div class="cmd-title">Facebook</div>
        <div class="cmd-desc">Download FB Videos</div>
        <div class="cmd-pill">.fb</div>
      </div>

      <!-- Song Button -->
      <div class="cmd-card card-song" onclick="copyCmd('.song ')">
        <div class="cmd-icon">🎵</div>
        <div class="cmd-title">Music</div>
        <div class="cmd-desc">Download High Quality Audio</div>
        <div class="cmd-pill">.song</div>
      </div>

      <!-- APK Button -->
      <div class="cmd-card card-apk" onclick="copyCmd('.apk ')">
        <div class="cmd-icon">📦</div>
        <div class="cmd-title">APK (S1)</div>
        <div class="cmd-desc">Download Android Apps</div>
        <div class="cmd-pill">.apk</div>
      </div>

      <!-- APK 2 Button (Full Width) -->
      <div class="cmd-card card-apk2" onclick="copyCmd('.apk2 ')">
        <div class="cmd-icon">🚀</div>
        <div class="cmd-title">APK Mirror (S2)</div>
        <div class="cmd-desc">Alternative App Downloader</div>
        <div class="cmd-pill">.apk2</div>
      </div>
    </div>

    <div class="credit-bar">Engineered by <span>ZETA MD</span></div>
    
  </div>
</div>

<script>
// Silent Copy Function (No popup/toast)
function copyCmd(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
    } else {
        var textArea = document.createElement("textarea");
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
    }
}
</script>
</body>
</html>`;
}

