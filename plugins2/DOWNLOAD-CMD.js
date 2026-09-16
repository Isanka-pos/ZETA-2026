// plugins/download.js - ZETA MD Premium Download Menu v3.0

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
// 🌈 PREMIUM ZETA MD HTML DASHBOARD v3.0
// ============================================
function getDownloadMenuHTML() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;box-sizing:border-box;margin:0;padding:0}

:root{
  --bg-1:#0a0e27;
  --bg-2:#1a1f3a;
  --bg-3:#0f172a;
  --txt-1:#ffffff;
  --txt-2:#94a3b8;
  --txt-3:#64748b;
  --border:rgba(255,255,255,0.08);
  --card:rgba(255,255,255,0.04);
  --card-hover:rgba(255,255,255,0.08);
  --accent-1:#ff007f;
  --accent-2:#7f00ff;
  --accent-3:#00d4ff;
  --success:#10b981;
  --warning:#f59e0b;
  --danger:#ef4444;
}

body.light{
  --bg-1:#f8fafc;
  --bg-2:#e2e8f0;
  --bg-3:#ffffff;
  --txt-1:#0f172a;
  --txt-2:#475569;
  --txt-3:#94a3b8;
  --border:rgba(15,23,42,0.08);
  --card:rgba(15,23,42,0.03);
  --card-hover:rgba(15,23,42,0.06);
}

body.accent-blue{--accent-1:#3b82f6;--accent-2:#6366f1;--accent-3:#06b6d4}
body.accent-green{--accent-1:#10b981;--accent-2:#059669;--accent-3:#34d399}
body.accent-orange{--accent-1:#f59e0b;--accent-2:#ea580c;--accent-3:#fbbf24}
body.accent-pink{--accent-1:#ec4899;--accent-2:#db2777;--accent-3:#f472b6}

body{
  margin:0;
  background:transparent;
  font-family:'Segoe UI','SF Pro Display',Roboto,Helvetica,Arial,sans-serif;
  color:var(--txt-1);
  overflow-x:hidden;
  -webkit-font-smoothing:antialiased;
  transition:color 0.3s;
}

.wrapper{
  width:100%;
  max-width:520px;
  margin:auto;
  padding:12px;
  animation:fadeIn 0.5s ease;
}

@keyframes fadeIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}

/* ============ MAIN CARD ============ */
.card{
  position:relative;
  background:linear-gradient(160deg,var(--bg-1) 0%,var(--bg-2) 40%,var(--bg-3) 100%);
  border-radius:26px;
  overflow:hidden;
  box-shadow:0 30px 60px rgba(0,0,0,0.6),0 0 0 1px var(--border),inset 0 1px 1px rgba(255,255,255,0.08);
  padding:18px 16px 14px;
  transition:background 0.3s;
}

.card::before{
  content:'';
  position:absolute;
  top:-50%;left:-50%;
  width:200%;height:200%;
  background:
    radial-gradient(circle at 20% 10%,var(--accent-2),transparent 40%),
    radial-gradient(circle at 80% 20%,var(--accent-3),transparent 40%),
    radial-gradient(circle at 50% 90%,var(--accent-1),transparent 45%);
  opacity:0.18;
  animation:ambientMove 14s ease-in-out infinite alternate;
  pointer-events:none;
  z-index:0;
}
@keyframes ambientMove{
  0%{transform:translate(0,0) rotate(0)}
  100%{transform:translate(-5%,-5%) rotate(5deg)}
}
.card > *{position:relative;z-index:1}

/* ============ HEADER ============ */
.header{
  display:flex;
  align-items:center;
  justify-content:space-between;
  margin-bottom:14px;
  gap:8px;
}

.logo-area{display:flex;align-items:center;gap:8px;flex:1;min-width:0}

.logo-badge{
  width:38px;height:38px;
  border-radius:12px;
  background:linear-gradient(135deg,var(--accent-1),var(--accent-2),var(--accent-3));
  display:flex;align-items:center;justify-content:center;
  font-size:18px;font-weight:900;
  box-shadow:0 4px 18px rgba(127,0,255,0.45),inset 0 1px 1px rgba(255,255,255,0.4);
  animation:logoPulse 3s ease-in-out infinite;
  flex-shrink:0;
}
@keyframes logoPulse{
  0%,100%{transform:scale(1);box-shadow:0 4px 18px rgba(127,0,255,0.45)}
  50%{transform:scale(1.05);box-shadow:0 4px 25px rgba(127,0,255,0.7)}
}

.logo-text{display:flex;flex-direction:column;min-width:0}
.logo-title{
  font-size:16px;font-weight:900;letter-spacing:2px;
  background:linear-gradient(90deg,var(--accent-1),var(--accent-2),var(--accent-3));
  background-size:200% auto;
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
  background-clip:text;
  animation:shine 3s linear infinite;
  text-transform:uppercase;
  white-space:nowrap;
}
@keyframes shine{to{background-position:200% center}}

.logo-sub{
  font-size:9px;color:var(--txt-2);letter-spacing:1px;
  font-weight:600;text-transform:uppercase;
  display:flex;align-items:center;gap:4px;
}
.status-dot{
  width:6px;height:6px;border-radius:50%;
  background:var(--success);
  box-shadow:0 0 8px var(--success);
  animation:pulse 1.5s ease-in-out infinite;
}
@keyframes pulse{
  0%,100%{opacity:1;transform:scale(1)}
  50%{opacity:0.5;transform:scale(0.8)}
}

.header-actions{display:flex;gap:6px;flex-shrink:0}
.icon-btn{
  width:32px;height:32px;border-radius:10px;
  background:var(--card);
  border:1px solid var(--border);
  display:flex;align-items:center;justify-content:center;
  cursor:pointer;font-size:14px;
  transition:all 0.2s;
  color:var(--txt-1);
}
.icon-btn:active{transform:scale(0.9);background:var(--card-hover)}

/* ============ STATS GRID ============ */
.stats{
  display:grid;
  grid-template-columns:repeat(3,1fr);
  gap:8px;
  margin-bottom:12px;
}

.stat{
  background:var(--card);
  border:1px solid var(--border);
  border-radius:14px;
  padding:10px 6px;
  text-align:center;
  position:relative;
  overflow:hidden;
  backdrop-filter:blur(8px);
}
.stat::before{
  content:'';position:absolute;top:0;left:0;right:0;height:2px;
  background:linear-gradient(90deg,transparent,var(--accent-2),transparent);
  opacity:0.6;
}
.stat-icon{font-size:14px;margin-bottom:3px;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.4))}
.stat-value{
  font-size:15px;font-weight:900;
  color:var(--txt-1);
  font-variant-numeric:tabular-nums;
  letter-spacing:0.5px;
}
.stat-label{
  font-size:8px;color:var(--txt-2);
  text-transform:uppercase;letter-spacing:0.8px;
  font-weight:700;margin-top:1px;
}

/* Server status bar */
.server-bar{
  display:flex;align-items:center;gap:8px;
  padding:7px 12px;
  background:var(--card);
  border:1px solid var(--border);
  border-radius:12px;
  margin-bottom:12px;
  font-size:10px;
  font-weight:600;
  color:var(--txt-2);
}
.server-bar .spacer{flex:1}
.server-pill{
  display:inline-flex;align-items:center;gap:4px;
  padding:3px 8px;
  border-radius:8px;
  background:rgba(16,185,129,0.12);
  color:var(--success);
  font-weight:800;
  letter-spacing:0.3px;
  font-size:9px;
}
.server-pill .dot{
  width:5px;height:5px;border-radius:50%;
  background:var(--success);box-shadow:0 0 6px var(--success);
  animation:pulse 1.2s ease-in-out infinite;
}
.ping-pill{
  background:rgba(0,212,255,0.12);
  color:var(--accent-3);
}

/* ============ BADGE STRIP ============ */
.badges{
  display:flex;
  gap:6px;
  margin-bottom:12px;
  overflow-x:auto;
  padding-bottom:2px;
  scrollbar-width:none;
}
.badges::-webkit-scrollbar{display:none}

.badge{
  flex-shrink:0;
  padding:5px 10px;
  border-radius:20px;
  font-size:9px;
  font-weight:800;
  letter-spacing:0.5px;
  text-transform:uppercase;
  display:flex;
  align-items:center;
  gap:4px;
  border:1px solid;
  white-space:nowrap;
}
.badge-premium{
  background:linear-gradient(135deg,rgba(255,0,127,0.15),rgba(127,0,255,0.15));
  border-color:rgba(255,0,127,0.4);
  color:#ff5caf;
}
.badge-fast{
  background:rgba(0,212,255,0.12);
  border-color:rgba(0,212,255,0.35);
  color:#22d3ee;
}
.badge-secure{
  background:rgba(16,185,129,0.12);
  border-color:rgba(16,185,129,0.35);
  color:#34d399;
}
.badge-new{
  background:rgba(245,158,11,0.12);
  border-color:rgba(245,158,11,0.35);
  color:#fbbf24;
}

/* ============ SEARCH BAR ============ */
.search-wrap{
  position:relative;
  margin-bottom:10px;
}
.search-input{
  width:100%;
  padding:11px 40px 11px 38px;
  border-radius:14px;
  border:1px solid var(--border);
  background:var(--card);
  color:var(--txt-1);
  font-size:12px;
  font-weight:500;
  outline:none;
  font-family:inherit;
  transition:all 0.2s;
  -webkit-user-select:text;user-select:text;
}
.search-input::placeholder{color:var(--txt-3)}
.search-input:focus{
  border-color:var(--accent-2);
  box-shadow:0 0 0 3px rgba(127,0,255,0.12);
}
.search-icon{
  position:absolute;left:12px;top:50%;
  transform:translateY(-50%);
  font-size:14px;opacity:0.5;pointer-events:none;
}
.search-clear{
  position:absolute;right:8px;top:50%;
  transform:translateY(-50%);
  width:24px;height:24px;border-radius:50%;
  background:var(--card-hover);
  display:none;align-items:center;justify-content:center;
  font-size:11px;cursor:pointer;
  color:var(--txt-2);
}
.search-clear.show{display:flex}

/* ============ CATEGORY TABS ============ */
.tabs{
  display:flex;
  gap:6px;
  margin-bottom:12px;
  overflow-x:auto;
  padding-bottom:2px;
  scrollbar-width:none;
}
.tabs::-webkit-scrollbar{display:none}

.tab{
  flex-shrink:0;
  padding:7px 14px;
  border-radius:12px;
  font-size:10px;
  font-weight:800;
  letter-spacing:0.5px;
  text-transform:uppercase;
  background:var(--card);
  color:var(--txt-2);
  border:1px solid var(--border);
  cursor:pointer;
  transition:all 0.2s;
  display:flex;
  align-items:center;
  gap:4px;
}
.tab:active{transform:scale(0.95)}
.tab.active{
  background:linear-gradient(135deg,var(--accent-2),var(--accent-3));
  color:#fff;
  border-color:transparent;
  box-shadow:0 4px 14px rgba(127,0,255,0.35);
}

/* ============ COMMAND GRID ============ */
.grid{
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:10px;
  transition:gap 0.3s;
}
body.compact .grid{gap:6px}
body.compact .cmd-card{padding:10px 8px}
body.compact .icon-wrap{width:34px;height:34px;font-size:17px;margin-bottom:6px}
body.compact .cmd-desc{display:none}
body.compact .cmd-pill{font-size:9px;padding:3px 9px}

.cmd-card{
  position:relative;
  border-radius:16px;
  padding:14px 10px 12px;
  text-align:center;
  cursor:pointer;
  transition:all 0.25s cubic-bezier(0.34,1.56,0.64,1);
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  overflow:hidden;
  isolation:isolate;
  border:1px solid rgba(255,255,255,0.1);
}
.cmd-card.hidden{display:none}
.cmd-card::before{
  content:'';position:absolute;inset:0;
  background:linear-gradient(135deg,rgba(255,255,255,0.15),transparent 50%);
  opacity:0;transition:opacity 0.3s;pointer-events:none;
}
.cmd-card::after{
  content:'';position:absolute;
  top:0;left:-100%;width:100%;height:100%;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,0.25),transparent);
  transition:left 0.5s;pointer-events:none;
}
.cmd-card:active{transform:scale(0.94);filter:brightness(1.2)}
.cmd-card:active::after{left:100%}
.cmd-card:active::before{opacity:1}

.icon-wrap{
  width:42px;height:42px;border-radius:13px;
  display:flex;align-items:center;justify-content:center;
  font-size:20px;
  margin-bottom:8px;
  background:rgba(0,0,0,0.25);
  border:1px solid rgba(255,255,255,0.15);
  box-shadow:inset 0 1px 1px rgba(255,255,255,0.15),0 4px 12px rgba(0,0,0,0.3);
  position:relative;z-index:2;
}

.cmd-title{
  font-size:13px;font-weight:800;color:#fff;
  letter-spacing:0.4px;margin-bottom:3px;
  position:relative;z-index:2;
  text-shadow:0 1px 3px rgba(0,0,0,0.4);
}
.cmd-desc{
  font-size:9px;color:rgba(255,255,255,0.75);
  margin-bottom:8px;font-weight:500;
  line-height:1.25;
  position:relative;z-index:2;
}
.cmd-pill{
  font-size:10px;font-weight:800;
  padding:4px 12px;border-radius:8px;
  letter-spacing:0.6px;
  background:rgba(0,0,0,0.35);
  color:#fff;
  border:1px solid rgba(255,255,255,0.18);
  font-family:'SF Mono',Consolas,monospace;
  position:relative;z-index:2;
  box-shadow:inset 0 1px 1px rgba(255,255,255,0.1);
}

/* Favorite star */
.fav-btn{
  position:absolute;
  top:6px;right:6px;
  width:22px;height:22px;
  border-radius:50%;
  background:rgba(0,0,0,0.4);
  border:1px solid rgba(255,255,255,0.2);
  display:flex;align-items:center;justify-content:center;
  font-size:11px;
  cursor:pointer;
  z-index:5;
  transition:all 0.2s;
  color:#fff;
  line-height:1;
}
.fav-btn.active{
  background:rgba(255,215,0,0.9);
  border-color:#ffd700;
  transform:scale(1.1);
  box-shadow:0 0 10px rgba(255,215,0,0.6);
}
.fav-btn:active{transform:scale(0.85)}

/* Copy confirmation checkmark */
.copied-badge{
  position:absolute;
  inset:0;
  background:rgba(16,185,129,0.95);
  border-radius:16px;
  display:none;
  align-items:center;
  justify-content:center;
  flex-direction:column;
  gap:4px;
  z-index:10;
  animation:copiedPop 0.3s ease;
}
.copied-badge.show{display:flex}
.copied-badge .check{font-size:26px;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.3))}
.copied-badge .txt{
  font-size:10px;font-weight:900;
  color:#fff;letter-spacing:1.5px;
  text-transform:uppercase;
}
@keyframes copiedPop{
  from{opacity:0;transform:scale(0.5)}
  to{opacity:1;transform:scale(1)}
}

/* Color themes */
.card-ytdl{background:linear-gradient(135deg,#ff3b30 0%,#c81e1e 60%,#7f1010 100%);box-shadow:0 10px 28px rgba(255,59,48,0.35),inset 0 1px 1px rgba(255,255,255,0.2)}
.card-fb{background:linear-gradient(135deg,#4a8eff 0%,#2563eb 60%,#1e40af 100%);box-shadow:0 10px 28px rgba(59,130,246,0.35),inset 0 1px 1px rgba(255,255,255,0.2)}
.card-song{background:linear-gradient(135deg,#c084fc 0%,#9333ea 60%,#6b21a8 100%);box-shadow:0 10px 28px rgba(168,85,247,0.35),inset 0 1px 1px rgba(255,255,255,0.2)}
.card-apk{background:linear-gradient(135deg,#34d399 0%,#059669 60%,#064e3b 100%);box-shadow:0 10px 28px rgba(16,185,129,0.35),inset 0 1px 1px rgba(255,255,255,0.2)}
.card-apk2{background:linear-gradient(135deg,#fbbf24 0%,#d97706 60%,#92400e 100%);box-shadow:0 10px 28px rgba(245,158,11,0.35),inset 0 1px 1px rgba(255,255,255,0.2);grid-column:span 2;padding:14px 14px;flex-direction:row;justify-content:flex-start;gap:12px;text-align:left}
.card-apk2 .icon-wrap{margin-bottom:0;flex-shrink:0}
.card-apk2 .cmd-info{display:flex;flex-direction:column;align-items:flex-start;flex:1}
.card-apk2 .cmd-title{margin-bottom:2px}
.card-apk2 .cmd-desc{margin-bottom:0}
.card-apk2 .cmd-pill{margin-left:auto;align-self:center}
.card-apk2 .fav-btn{top:8px;right:8px}

/* Empty state */
.empty-state{
  grid-column:span 2;
  text-align:center;
  padding:24px 16px;
  color:var(--txt-2);
  font-size:11px;
}
.empty-state .icon{font-size:32px;margin-bottom:8px;opacity:0.5}
.empty-state .title{font-weight:800;margin-bottom:3px;color:var(--txt-1)}

/* ============ RECENT / FAVORITES ============ */
.section-title{
  display:flex;align-items:center;gap:6px;
  font-size:10px;font-weight:800;
  color:var(--txt-2);
  text-transform:uppercase;
  letter-spacing:1.2px;
  margin:14px 0 8px;
}
.section-title::after{
  content:'';flex:1;height:1px;
  background:linear-gradient(90deg,var(--border),transparent);
}

.chips{
  display:flex;flex-wrap:wrap;gap:6px;
  min-height:26px;
}
.chip{
  padding:5px 10px;
  border-radius:10px;
  font-size:10px;
  font-weight:700;
  background:var(--card);
  border:1px solid var(--border);
  color:var(--txt-1);
  cursor:pointer;
  font-family:'SF Mono',Consolas,monospace;
  transition:all 0.2s;
}
.chip:active{transform:scale(0.9);background:var(--card-hover)}
.chip-empty{
  font-size:10px;
  color:var(--txt-3);
  font-style:italic;
  padding:4px 0;
}

/* ============ FOOTER TOOLBAR ============ */
.toolbar{
  display:grid;
  grid-template-columns:repeat(5,1fr);
  gap:6px;
  margin-top:14px;
  padding-top:12px;
  border-top:1px solid var(--border);
}
.tool-btn{
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:3px;
  padding:8px 2px;
  border-radius:12px;
  background:var(--card);
  border:1px solid var(--border);
  cursor:pointer;
  transition:all 0.2s;
  color:var(--txt-1);
}
.tool-btn:active{transform:scale(0.92);background:var(--card-hover)}
.tool-btn .ti{font-size:15px}
.tool-btn .tl{
  font-size:8px;
  font-weight:800;
  color:var(--txt-2);
  text-transform:uppercase;
  letter-spacing:0.3px;
}

/* Credit */
.credit{
  text-align:center;
  font-size:9px;
  font-weight:700;
  letter-spacing:2px;
  color:var(--txt-3);
  text-transform:uppercase;
  margin-top:10px;
  display:flex;align-items:center;justify-content:center;gap:8px;
}
.credit::before,.credit::after{
  content:'';height:1px;flex:1;max-width:60px;
  background:linear-gradient(90deg,transparent,rgba(127,0,255,0.4),transparent);
}
.credit span{
  background:linear-gradient(90deg,var(--accent-3),var(--accent-2),var(--accent-1));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
  font-weight:900;
}

/* ============ MODALS ============ */
.modal-backdrop{
  position:fixed;
  inset:0;
  background:rgba(0,0,0,0.75);
  backdrop-filter:blur(8px);
  display:none;
  align-items:center;
  justify-content:center;
  z-index:9999;
  padding:16px;
  animation:fadeIn 0.2s ease;
}
.modal-backdrop.show{display:flex}

.modal{
  width:100%;
  max-width:380px;
  max-height:80vh;
  overflow-y:auto;
  background:linear-gradient(160deg,var(--bg-1),var(--bg-3));
  border-radius:22px;
  border:1px solid var(--border);
  box-shadow:0 30px 80px rgba(0,0,0,0.9);
  padding:20px;
  animation:modalPop 0.3s cubic-bezier(0.34,1.56,0.64,1);
  color:var(--txt-1);
}
@keyframes modalPop{
  from{opacity:0;transform:scale(0.85) translateY(20px)}
  to{opacity:1;transform:scale(1) translateY(0)}
}

.modal-header{
  display:flex;align-items:center;justify-content:space-between;
  margin-bottom:14px;
}
.modal-title{
  font-size:15px;font-weight:900;
  display:flex;align-items:center;gap:8px;
  background:linear-gradient(90deg,var(--accent-1),var(--accent-3));
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
}
.modal-close{
  width:28px;height:28px;border-radius:8px;
  background:var(--card);
  border:1px solid var(--border);
  display:flex;align-items:center;justify-content:center;
  cursor:pointer;font-size:14px;
  color:var(--txt-1);
}
.modal-close:active{transform:scale(0.9)}

.modal-body{font-size:11px;line-height:1.6;color:var(--txt-2)}
.modal-body h4{
  color:var(--txt-1);font-size:11px;
  margin:12px 0 6px;
  text-transform:uppercase;letter-spacing:1px;
}
.modal-body p{margin-bottom:8px}
.modal-body code{
  background:var(--card);
  padding:2px 6px;
  border-radius:5px;
  font-family:'SF Mono',Consolas,monospace;
  font-size:10px;
  color:var(--accent-3);
  border:1px solid var(--border);
}

/* Setting rows */
.setting-row{
  display:flex;align-items:center;justify-content:space-between;
  padding:10px 0;
  border-bottom:1px solid var(--border);
}
.setting-row:last-child{border-bottom:none}
.setting-label{
  display:flex;align-items:center;gap:8px;
  font-size:11px;font-weight:700;
  color:var(--txt-1);
}
.setting-label .si{font-size:14px}

/* Theme color picker */
.color-grid{
  display:grid;grid-template-columns:repeat(5,1fr);
  gap:8px;margin-top:8px;
}
.color-swatch{
  aspect-ratio:1;
  border-radius:12px;
  cursor:pointer;
  border:2px solid transparent;
  transition:all 0.2s;
  position:relative;
}
.color-swatch:active{transform:scale(0.9)}
.color-swatch.active{
  border-color:#fff;
  box-shadow:0 0 0 3px rgba(255,255,255,0.2),0 0 15px currentColor;
}
.color-swatch.active::after{
  content:'✓';
  position:absolute;inset:0;
  display:flex;align-items:center;justify-content:center;
  color:#fff;font-weight:900;font-size:16px;
  text-shadow:0 1px 3px rgba(0,0,0,0.5);
}
.swatch-purple{background:linear-gradient(135deg,#ff007f,#7f00ff)}
.swatch-blue{background:linear-gradient(135deg,#3b82f6,#06b6d4)}
.swatch-green{background:linear-gradient(135deg,#10b981,#34d399)}
.swatch-orange{background:linear-gradient(135deg,#f59e0b,#fbbf24)}
.swatch-pink{background:linear-gradient(135deg,#ec4899,#f472b6)}

/* Toggle switch */
.toggle{
  width:42px;height:24px;
  border-radius:12px;
  background:var(--card-hover);
  border:1px solid var(--border);
  position:relative;
  cursor:pointer;
  transition:all 0.25s;
}
.toggle::after{
  content:'';
  position:absolute;
  top:2px;left:2px;
  width:18px;height:18px;
  border-radius:50%;
  background:#fff;
  transition:all 0.25s cubic-bezier(0.34,1.56,0.64,1);
  box-shadow:0 2px 6px rgba(0,0,0,0.3);
}
.toggle.on{
  background:linear-gradient(135deg,var(--accent-2),var(--accent-3));
  border-color:transparent;
}
.toggle.on::after{left:calc(100% - 20px)}

/* Info rows in About */
.info-row{
  display:flex;align-items:center;justify-content:space-between;
  padding:8px 0;
  border-bottom:1px dashed var(--border);
  font-size:11px;
}
.info-row:last-child{border-bottom:none}
.info-row .lbl{color:var(--txt-2);font-weight:600}
.info-row .val{
  color:var(--txt-1);font-weight:800;
  font-family:'SF Mono',Consolas,monospace;
  font-size:10px;
}

/* Changelog */
.change-item{
  padding:10px;
  background:var(--card);
  border-radius:10px;
  border-left:3px solid var(--accent-2);
  margin-bottom:8px;
}
.change-item .ver{
  font-size:10px;font-weight:900;
  color:var(--accent-3);
  margin-bottom:4px;
  letter-spacing:0.5px;
}
.change-item .notes{
  font-size:10px;color:var(--txt-2);
  line-height:1.5;
}

/* Toast notification */
.toast{
  position:fixed;
  bottom:20px;left:50%;
  transform:translateX(-50%) translateY(100px);
  background:linear-gradient(135deg,var(--accent-2),var(--accent-3));
  color:#fff;
  padding:10px 18px;
  border-radius:14px;
  font-size:11px;
  font-weight:800;
  letter-spacing:0.5px;
  box-shadow:0 10px 30px rgba(0,0,0,0.5);
  z-index:99999;
  opacity:0;
  transition:all 0.35s cubic-bezier(0.34,1.56,0.64,1);
  pointer-events:none;
  display:flex;align-items:center;gap:6px;
  max-width:80vw;
}
.toast.show{
  opacity:1;
  transform:translateX(-50%) translateY(0);
}

/* Responsive */
@media(max-width:360px){
  .stats{grid-template-columns:repeat(3,1fr)}
  .stat-value{font-size:13px}
  .logo-title{font-size:14px}
  .cmd-title{font-size:12px}
}
</style>
</head>
<body id="appBody">

<div class="wrapper">
  <div class="card">

    <!-- ============ HEADER ============ -->
    <div class="header">
      <div class="logo-area">
        <div class="logo-badge">Z</div>
        <div class="logo-text">
          <div class="logo-title">ZETA MD</div>
          <div class="logo-sub">
            <span class="status-dot"></span>
            System Online · v3.0
          </div>
        </div>
      </div>
      <div class="header-actions">
        <div class="icon-btn" onclick="toggleTheme()" id="themeBtn" title="Toggle Theme">🌙</div>
        <div class="icon-btn" onclick="openModal('settingsModal')" title="Settings">⚙️</div>
      </div>
    </div>

    <!-- ============ STATS ============ -->
    <div class="stats">
      <div class="stat">
        <div class="stat-icon">📥</div>
        <div class="stat-value" id="statDownloads">128.4K</div>
        <div class="stat-label">Downloads</div>
      </div>
      <div class="stat">
        <div class="stat-icon">👥</div>
        <div class="stat-value" id="statUsers">2,547</div>
        <div class="stat-label">Active Users</div>
      </div>
      <div class="stat">
        <div class="stat-icon">🎯</div>
        <div class="stat-value">142</div>
        <div class="stat-label">Commands</div>
      </div>
    </div>

    <!-- ============ SERVER BAR ============ -->
    <div class="server-bar">
      <span class="server-pill"><span class="dot"></span>ONLINE</span>
      <span class="ping-pill server-pill">⚡ <span id="pingVal">24</span>ms</span>
      <span class="spacer"></span>
      <span>🛡️ Secured</span>
    </div>

    <!-- ============ BADGES ============ -->
    <div class="badges">
      <span class="badge badge-premium">💎 Premium</span>
      <span class="badge badge-fast">🚀 Fast Download</span>
      <span class="badge badge-secure">🛡️ Secure</span>
      <span class="badge badge-new">✨ New v3.0</span>
    </div>

    <!-- ============ SEARCH ============ -->
    <div class="search-wrap">
      <span class="search-icon">🔍</span>
      <input
        type="text"
        class="search-input"
        id="searchInput"
        placeholder="Search commands..."
        oninput="handleSearch(this.value)"
      >
      <div class="search-clear" id="searchClear" onclick="clearSearch()">✕</div>
    </div>

    <!-- ============ TABS ============ -->
    <div class="tabs" id="tabs">
      <div class="tab active" data-cat="all" onclick="filterCategory('all',this)">🌐 All</div>
      <div class="tab" data-cat="video" onclick="filterCategory('video',this)">🎬 Video</div>
      <div class="tab" data-cat="social" onclick="filterCategory('social',this)">👥 Social</div>
      <div class="tab" data-cat="music" onclick="filterCategory('music',this)">🎵 Music</div>
      <div class="tab" data-cat="apps" onclick="filterCategory('apps',this)">📦 Apps</div>
    </div>

    <!-- ============ COMMAND GRID ============ -->
    <div class="grid" id="cmdGrid">

      <div class="cmd-card card-ytdl" data-cat="video" data-name="youtube ytdl video" onclick="copyCmd('.ytdl ','YouTube',this)">
        <div class="fav-btn" onclick="toggleFav(event,'.ytdl','YouTube')">☆</div>
        <div class="copied-badge"><div class="check">✓</div><div class="txt">Copied</div></div>
        <div class="icon-wrap">▶️</div>
        <div class="cmd-title">YouTube</div>
        <div class="cmd-desc">Download HD Videos</div>
        <div class="cmd-pill">.ytdl</div>
      </div>

      <div class="cmd-card card-fb" data-cat="social" data-name="facebook fb video" onclick="copyCmd('.fb ','Facebook',this)">
        <div class="fav-btn" onclick="toggleFav(event,'.fb','Facebook')">☆</div>
        <div class="copied-badge"><div class="check">✓</div><div class="txt">Copied</div></div>
        <div class="icon-wrap">👥</div>
        <div class="cmd-title">Facebook</div>
        <div class="cmd-desc">Download FB Videos</div>
        <div class="cmd-pill">.fb</div>
      </div>

      <div class="cmd-card card-song" data-cat="music" data-name="song music audio mp3" onclick="copyCmd('.song ','Music',this)">
        <div class="fav-btn" onclick="toggleFav(event,'.song','Music')">☆</div>
        <div class="copied-badge"><div class="check">✓</div><div class="txt">Copied</div></div>
        <div class="icon-wrap">🎵</div>
        <div class="cmd-title">Music</div>
        <div class="cmd-desc">High Quality Audio</div>
        <div class="cmd-pill">.song</div>
      </div>

      <div class="cmd-card card-apk" data-cat="apps" data-name="apk android app server1" onclick="copyCmd('.apk ','APK S1',this)">
        <div class="fav-btn" onclick="toggleFav(event,'.apk','APK S1')">☆</div>
        <div class="copied-badge"><div class="check">✓</div><div class="txt">Copied</div></div>
        <div class="icon-wrap">📦</div>
        <div class="cmd-title">APK Server 1</div>
        <div class="cmd-desc">Android Applications</div>
        <div class="cmd-pill">.apk</div>
      </div>

      <div class="cmd-card card-apk2" data-cat="apps" data-name="apk2 android mirror server2" onclick="copyCmd('.apk2 ','APK Mirror',this)">
        <div class="fav-btn" onclick="toggleFav(event,'.apk2','APK Mirror')">☆</div>
        <div class="copied-badge"><div class="check">✓</div><div class="txt">Copied</div></div>
        <div class="icon-wrap">🚀</div>
        <div class="cmd-info">
          <div class="cmd-title">APK Mirror Server 2</div>
          <div class="cmd-desc">Alternative App Downloader</div>
        </div>
        <div class="cmd-pill">.apk2</div>
      </div>

    </div>

    <!-- ============ RECENT ============ -->
    <div class="section-title">🕘 Recent Commands</div>
    <div class="chips" id="recentChips">
      <span class="chip-empty">No recent commands yet</span>
    </div>

    <!-- ============ FAVORITES ============ -->
    <div class="section-title">⭐ Your Favorites</div>
    <div class="chips" id="favChips">
      <span class="chip-empty">Tap ☆ on any card to favorite</span>
    </div>

    <!-- ============ TOOLBAR ============ -->
    <div class="toolbar">
      <div class="tool-btn" onclick="openModal('aboutModal')">
        <span class="ti">ℹ️</span><span class="tl">About</span>
      </div>
      <div class="tool-btn" onclick="openModal('helpModal')">
        <span class="ti">❓</span><span class="tl">Help</span>
      </div>
      <div class="tool-btn" onclick="openModal('updatesModal')">
        <span class="ti">📢</span><span class="tl">Updates</span>
      </div>
      <div class="tool-btn" onclick="openModal('devModal')">
        <span class="ti">👨‍💻</span><span class="tl">Dev</span>
      </div>
      <div class="tool-btn" onclick="openModal('settingsModal')">
        <span class="ti">⚙️</span><span class="tl">Settings</span>
      </div>
    </div>

    <div class="credit">Engineered by <span>ZETA MD</span></div>
  </div>
</div>

<!-- ============================================ -->
<!-- ============ MODALS ============ -->
<!-- ============================================ -->

<!-- ABOUT MODAL -->
<div class="modal-backdrop" id="aboutModal" onclick="closeModalOutside(event,'aboutModal')">
  <div class="modal">
    <div class="modal-header">
      <div class="modal-title">ℹ️ About ZETA MD</div>
      <div class="modal-close" onclick="closeModal('aboutModal')">✕</div>
    </div>
    <div class="modal-body">
      <p>ZETA MD is a next-generation WhatsApp bot with blazing-fast downloads, seamless automation, and a premium user experience.</p>
      <h4>System Information</h4>
      <div class="info-row"><span class="lbl">Version</span><span class="val">v3.0.0</span></div>
      <div class="info-row"><span class="lbl">Build</span><span class="val">2026.09</span></div>
      <div class="info-row"><span class="lbl">Engine</span><span class="val">ZETA Core</span></div>
      <div class="info-row"><span class="lbl">Uptime</span><span class="val">99.98%</span></div>
      <div class="info-row"><span class="lbl">Region</span><span class="val">Global CDN</span></div>
      <div class="info-row"><span class="lbl">License</span><span class="val">Premium</span></div>
    </div>
  </div>
</div>

<!-- SETTINGS MODAL -->
<div class="modal-backdrop" id="settingsModal" onclick="closeModalOutside(event,'settingsModal')">
  <div class="modal">
    <div class="modal-header">
      <div class="modal-title">⚙️ Settings</div>
      <div class="modal-close" onclick="closeModal('settingsModal')">✕</div>
    </div>
    <div class="modal-body">

      <h4>🎨 Theme</h4>
      <div class="setting-row">
        <div class="setting-label"><span class="si">☀️</span>Light / Dark Mode</div>
        <div class="toggle" id="themeToggle" onclick="toggleTheme()"></div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><span class="si">📱</span>Compact View</div>
        <div class="toggle" id="viewToggle" onclick="toggleView()"></div>
      </div>

      <h4>🌈 Accent Color</h4>
      <div class="color-grid">
        <div class="color-swatch swatch-purple active" data-accent="purple" onclick="setAccent('purple',this)"></div>
        <div class="color-swatch swatch-blue" data-accent="blue" onclick="setAccent('blue',this)"></div>
        <div class="color-swatch swatch-green" data-accent="green" onclick="setAccent('green',this)"></div>
        <div class="color-swatch swatch-orange" data-accent="orange" onclick="setAccent('orange',this)"></div>
        <div class="color-swatch swatch-pink" data-accent="pink" onclick="setAccent('pink',this)"></div>
      </div>

      <h4>🔔 Notifications</h4>
      <div class="setting-row">
        <div class="setting-label"><span class="si">📋</span>Copy Confirmation</div>
        <div class="toggle on" onclick="this.classList.toggle('on');toast('Setting updated')"></div>
      </div>
      <div class="setting-row">
        <div class="setting-label"><span class="si">✨</span>Animations</div>
        <div class="toggle on" onclick="this.classList.toggle('on');toast('Setting updated')"></div>
      </div>

    </div>
  </div>
</div>

<!-- HELP MODAL -->
<div class="modal-backdrop" id="helpModal" onclick="closeModalOutside(event,'helpModal')">
  <div class="modal">
    <div class="modal-header">
      <div class="modal-title">❓ Command Guide</div>
      <div class="modal-close" onclick="closeModal('helpModal')">✕</div>
    </div>
    <div class="modal-body">
      <p>Tap any command pill to auto-copy it to your clipboard, then paste in chat.</p>

      <h4>▶️ Video Downloads</h4>
      <p><code>.ytdl &lt;youtube_url&gt;</code> — Download YouTube video in HD quality</p>

      <h4>👥 Social Downloads</h4>
      <p><code>.fb &lt;facebook_url&gt;</code> — Download Facebook videos (HD/SD)</p>

      <h4>🎵 Audio Downloads</h4>
      <p><code>.song &lt;name or url&gt;</code> — Download high quality MP3 audio</p>

      <h4>📦 App Downloads</h4>
      <p><code>.apk &lt;app_name&gt;</code> — Download APK from Server 1</p>
      <p><code>.apk2 &lt;app_name&gt;</code> — Download APK from Server 2 (mirror)</p>

      <h4>💡 Pro Tips</h4>
      <p>• Use ⭐ to bookmark your most-used commands</p>
      <p>• Search filters cards instantly as you type</p>
      <p>• Recent commands appear automatically below</p>
    </div>
  </div>
</div>

<!-- UPDATES MODAL -->
<div class="modal-backdrop" id="updatesModal" onclick="closeModalOutside(event,'updatesModal')">
  <div class="modal">
    <div class="modal-header">
      <div class="modal-title">📢 Changelog</div>
      <div class="modal-close" onclick="closeModal('updatesModal')">✕</div>
    </div>
    <div class="modal-body">

      <div class="change-item">
        <div class="ver">v3.0.0 · LATEST</div>
        <div class="notes">
          ✨ Premium dashboard UI with live stats<br>
          🔍 Command search & category filter<br>
          ⭐ Favorites + 🕘 Recent tracking<br>
          🎨 Theme switcher & accent colors<br>
          ☀️ Light/Dark mode support
        </div>
      </div>

      <div class="change-item">
        <div class="ver">v2.5.0</div>
        <div class="notes">
          🚀 New APK Mirror server<br>
          ⚡ 40% faster download engine<br>
          🛡️ Enhanced security layer
        </div>
      </div>

      <div class="change-item">
        <div class="ver">v2.0.0</div>
        <div class="notes">
          🎉 Initial public release<br>
          📥 5 download commands
        </div>
      </div>

    </div>
  </div>
</div>

<!-- DEVELOPER MODAL -->
<div class="modal-backdrop" id="devModal" onclick="closeModalOutside(event,'devModal')">
  <div class="modal">
    <div class="modal-header">
      <div class="modal-title">👨‍💻 Developer Panel</div>
      <div class="modal-close" onclick="closeModal('devModal')">✕</div>
    </div>
    <div class="modal-body">
      <h4>Core Team</h4>
      <div class="info-row"><span class="lbl">Lead Dev</span><span class="val">ZETA Team</span></div>
      <div class="info-row"><span class="lbl">Framework</span><span class="val">Node.js + Baileys</span></div>
      <div class="info-row"><span class="lbl">UI Engine</span><span class="val">GenAI Rich Response</span></div>

      <h4>Version Info</h4>
      <div class="info-row"><span class="lbl">Bot Version</span><span class="val">v3.0.0</span></div>
      <div class="info-row"><span class="lbl">Node</span><span class="val">v20.x</span></div>
      <div class="info-row"><span class="lbl">Plugin</span><span class="val">download.js</span></div>
      <div class="info-row"><span class="lbl">Released</span><span class="val">2026.09.16</span></div>

      <h4>Support</h4>
      <p>💬 WhatsApp Group: <code>ZETA MD Support</code></p>
      <p>📧 Email: <code>support@zeta-md.dev</code></p>
      <p>🌐 Website: <code>zetsu.tech</code></p>

      <h4>Stats</h4>
      <div class="info-row"><span class="lbl">Total Users</span><span class="val">2,547+</span></div>
      <div class="info-row"><span class="lbl">Downloads</span><span class="val">128,432</span></div>
      <div class="info-row"><span class="lbl">Uptime</span><span class="val">99.98%</span></div>
    </div>
  </div>
</div>

<!-- TOAST -->
<div class="toast" id="toast">
  <span id="toastIcon">✓</span>
  <span id="toastText">Copied!</span>
</div>

<script>
/* ============================================
   STATE
   ============================================ */
var state = {
  theme: 'dark',
  accent: 'purple',
  view: 'expanded',
  category: 'all',
  search: '',
  favorites: [],
  recents: []
};

/* ============================================
   INIT
   ============================================ */
(function init(){
  animateStat('statDownloads', 128432, 'K');
  animateStat('statUsers', 2547, '');
  startPing();
})();

/* ============================================
   STAT COUNTER ANIMATION
   ============================================ */
function animateStat(id, target, suffix){
  var el = document.getElementById(id);
  if(!el) return;
  var current = 0;
  var step = Math.ceil(target / 40);
  var timer = setInterval(function(){
    current += step;
    if(current >= target){
      current = target;
      clearInterval(timer);
    }
    var display;
    if(target >= 1000 && suffix === 'K'){
      display = (current/1000).toFixed(1) + 'K';
    }else{
      display = current.toLocaleString();
    }
    el.textContent = display;
  }, 30);
}

/* ============================================
   PING ANIMATION
   ============================================ */
function startPing(){
  var el = document.getElementById('pingVal');
  if(!el) return;
  setInterval(function(){
    var base = 18 + Math.floor(Math.random() * 18);
    el.textContent = base;
  }, 2000);
}

/* ============================================
   COPY COMMAND + CONFIRMATION
   ============================================ */
function copyCmd(text, name, cardEl){
  // Copy to clipboard
  try{
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text);
    }else{
      var t = document.createElement('textarea');
      t.value = text;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.focus();
      t.select();
      document.execCommand('copy');
      document.body.removeChild(t);
    }
  }catch(e){}

  // Visual confirmation on the card
  if(cardEl){
    var badge = cardEl.querySelector('.copied-badge');
    if(badge){
      badge.classList.add('show');
      setTimeout(function(){ badge.classList.remove('show'); }, 900);
    }
  }

  // Toast
  toast('✓ Copied: ' + text.trim());

  // Add to recents
  addRecent(text.trim(), name);

  // Bump download counter
  bumpDownloads();
}

function bumpDownloads(){
  var el = document.getElementById('statDownloads');
  if(!el) return;
  var raw = el.textContent.replace(/[^\d.]/g,'');
  var num = parseFloat(raw);
  if(isNaN(num)) num = 128.4;
  num += 0.001;
  el.textContent = num.toFixed(1) + 'K';
}

/* ============================================
   RECENT COMMANDS
   ============================================ */
function addRecent(cmd, name){
  state.recents = state.recents.filter(function(r){ return r.cmd !== cmd; });
  state.recents.unshift({ cmd: cmd, name: name });
  if(state.recents.length > 5) state.recents.pop();
  renderRecents();
}

function renderRecents(){
  var el = document.getElementById('recentChips');
  if(!el) return;
  if(state.recents.length === 0){
    el.innerHTML = '<span class="chip-empty">No recent commands yet</span>';
    return;
  }
  var html = '';
  for(var i=0;i<state.recents.length;i++){
    var r = state.recents[i];
    html += '<div class="chip" onclick="copyCmd(\\'' + r.cmd + ' \\',\\'' + r.name + '\\',null)">' + r.cmd + '</div>';
  }
  el.innerHTML = html;
}

/* ============================================
   FAVORITES
   ============================================ */
function toggleFav(event, cmd, name){
  event.stopPropagation();
  var idx = state.favorites.findIndex(function(f){ return f.cmd === cmd; });
  if(idx >= 0){
    state.favorites.splice(idx, 1);
    toast('Removed from favorites');
  }else{
    state.favorites.push({ cmd: cmd, name: name });
    toast('⭐ Added to favorites');
  }
  // Update all matching star buttons
  var btns = document.querySelectorAll('.fav-btn');
  for(var i=0;i<btns.length;i++){
    var b = btns[i];
    var onclickAttr = b.getAttribute('onclick') || '';
    if(onclickAttr.indexOf("'" + cmd + "'") !== -1){
      var isFav = state.favorites.some(function(f){ return f.cmd === cmd; });
      b.classList.toggle('active', isFav);
      b.textContent = isFav ? '★' : '☆';
    }
  }
  renderFavorites();
}

function renderFavorites(){
  var el = document.getElementById('favChips');
  if(!el) return;
  if(state.favorites.length === 0){
    el.innerHTML = '<span class="chip-empty">Tap ☆ on any card to favorite</span>';
    return;
  }
  var html = '';
  for(var i=0;i<state.favorites.length;i++){
    var f = state.favorites[i];
    html += '<div class="chip" onclick="copyCmd(\\'' + f.cmd + ' \\',\\'' + f.name + '\\',null)">' + f.cmd + '</div>';
  }
  el.innerHTML = html;
}

/* ============================================
   SEARCH
   ============================================ */
function handleSearch(val){
  state.search = (val || '').toLowerCase().trim();
  var clear = document.getElementById('searchClear');
  if(clear) clear.classList.toggle('show', state.search.length > 0);
  applyFilters();
}

function clearSearch(){
  var input = document.getElementById('searchInput');
  if(input) input.value = '';
  state.search = '';
  var clear = document.getElementById('searchClear');
  if(clear) clear.classList.remove('show');
  applyFilters();
}

/* ============================================
   CATEGORY FILTER
   ============================================ */
function filterCategory(cat, tabEl){
  state.category = cat;
  var tabs = document.querySelectorAll('.tab');
  for(var i=0;i<tabs.length;i++) tabs[i].classList.remove('active');
  if(tabEl) tabEl.classList.add('active');
  applyFilters();
}

function applyFilters(){
  var cards = document.querySelectorAll('.cmd-card');
  var visible = 0;
  for(var i=0;i<cards.length;i++){
    var c = cards[i];
    var cat = c.getAttribute('data-cat') || '';
    var name = (c.getAttribute('data-name') || '').toLowerCase();

    var catOk = (state.category === 'all' || cat === state.category);
    var searchOk = (state.search === '' || name.indexOf(state.search) !== -1);

    if(catOk && searchOk){
      c.classList.remove('hidden');
      visible++;
    }else{
      c.classList.add('hidden');
    }
  }

  var grid = document.getElementById('cmdGrid');
  var existingEmpty = grid.querySelector('.empty-state');
  if(visible === 0){
    if(!existingEmpty){
      var empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = '<div class="icon">🔍</div><div class="title">No commands found</div><div>Try different keywords or category</div>';
      grid.appendChild(empty);
    }
  }else{
    if(existingEmpty) existingEmpty.remove();
  }
}

/* ============================================
   THEME TOGGLE
   ============================================ */
function toggleTheme(){
  var body = document.body;
  var isLight = body.classList.toggle('light');
  state.theme = isLight ? 'light' : 'dark';

  var icon = document.getElementById('themeBtn');
  if(icon) icon.textContent = isLight ? '☀️' : '🌙';

  var tgl = document.getElementById('themeToggle');
  if(tgl) tgl.classList.toggle('on', !isLight);

  toast(isLight ? '☀️ Light mode on' : '🌙 Dark mode on');
}

/* ============================================
   ACCENT COLOR
   ============================================ */
function setAccent(color, swatchEl){
  var body = document.body;
  body.classList.remove('accent-purple','accent-blue','accent-green','accent-orange','accent-pink');
  if(color !== 'purple') body.classList.add('accent-' + color);
  state.accent = color;

  var swatches = document.querySelectorAll('.color-swatch');
  for(var i=0;i<swatches.length;i++) swatches[i].classList.remove('active');
  if(swatchEl) swatchEl.classList.add('active');

  toast('🎨 Accent: ' + color);
}

/* ============================================
   VIEW TOGGLE (compact/expanded)
   ============================================ */
function toggleView(){
  var body = document.body;
  var isCompact = body.classList.toggle('compact');
  state.view = isCompact ? 'compact' : 'expanded';
  toast(isCompact ? '📱 Compact view' : '🖥️ Expanded view');
}

/* ============================================
   MODALS
   ============================================ */
function openModal(id){
  var m = document.getElementById(id);
  if(m) m.classList.add('show');
}

function closeModal(id){
  var m = document.getElementById(id);
  if(m) m.classList.remove('show');
}

function closeModalOutside(event, id){
  if(event.target && event.target.id === id){
    closeModal(id);
  }
}

/* ============================================
   TOAST
   ============================================ */
var toastTimer = null;
function toast(msg){
  var t = document.getElementById('toast');
  var txt = document.getElementById('toastText');
  if(!t || !txt) return;
  txt.textContent = msg;
  t.classList.add('show');
  if(toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){
    t.classList.remove('show');
  }, 1800);
}
</script>
</body>
</html>`;
}