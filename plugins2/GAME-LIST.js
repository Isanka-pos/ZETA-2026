// plugins/gamelist.js - Interactive Game List with Auto-Run Buttons

const { cmd } = require('../command');
const config = require('../config');

// ============================================
// 🎮 GAMELIST COMMAND
// ============================================
cmd({
    pattern: 'gamelist',
    alias: ['games', 'game', 'play'],
    desc: '🎮 Interactive game list with auto-run buttons',
    category: 'game',
    react: '🎮',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const botName = config.BOT_NAME || 'LEWZ MD';

        // ─── Try Interactive Message with Buttons ───
        try {
            const htmlContent = getGameListHTML(botName);
            await sendInteractiveGameList(conn, from, htmlContent, `🎮 ${botName} Games`);
        } catch (error) {
            console.log('⚠️ Interactive gamelist failed:', error.message);
            await reply(getTextGameList(botName));
        }

    } catch (error) {
        console.error('❌ GAMELIST ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// 📤 SEND INTERACTIVE GAME LIST
// ============================================
async function sendInteractiveGameList(conn, from, htmlContent, title) {
    try {
        await conn.relayMessage(
            from,
            {
                messageContextInfo: {
                    deviceListMetadata: {},
                    deviceListMetadataVersion: 2,
                    botMetadata: {
                        messageDisclaimerText: "",
                        botResponseId: "gamelist_" + Date.now()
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
                                    "response_id": "gamelist_" + Date.now(),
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
    } catch (error) {
        throw error;
    }
}

// ============================================
// 🎨 GAME LIST HTML WITH AUTO-RUN BUTTONS
// ============================================
function getGameListHTML(botName) {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
* {
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none;
    user-select: none;
    box-sizing: border-box;
    margin: 0;
    padding: 0;
}
body {
    margin: 0;
    background: transparent;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    color: #fff;
    touch-action: none;
    overflow: hidden;
}
.wrapper {
    width: 100%;
    max-width: 480px;
    margin: auto;
    padding: 12px;
}
.card {
    background: linear-gradient(180deg, rgba(15,18,26,0.97), rgba(10,12,18,0.97));
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border: 2px solid #f59e0b;
    border-radius: 20px;
    overflow: hidden;
    box-shadow: 0 14px 44px rgba(0,0,0,0.75), inset 0 0 40px rgba(245,158,11,0.06);
    padding: 18px 16px;
}

/* ─── HEADER WITH LOGO ─── */
.header {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 14px;
    padding-bottom: 14px;
    border-bottom: 1px solid rgba(255,255,255,0.06);
}
.logo-container {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: linear-gradient(135deg, #f59e0b, #d97706);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 26px;
    font-weight: 900;
    color: #fff;
    text-shadow: 0 2px 10px rgba(0,0,0,0.5);
    flex-shrink: 0;
    box-shadow: 0 0 30px rgba(245,158,11,0.3);
    border: 2px solid rgba(255,255,255,0.1);
}
.logo-text {
    font-size: 15px;
    font-weight: 900;
    color: #fff;
    line-height: 1.2;
}
.logo-text .sub {
    font-size: 9px;
    font-weight: 400;
    color: #94a3b8;
    letter-spacing: 0.5px;
}
.logo-text .highlight {
    color: #f59e0b;
}

/* ─── BOT NAME REPEAT ─── */
.bot-name-row {
    display: flex;
    flex-direction: column;
    gap: 2px;
    background: rgba(255,255,255,0.03);
    border-radius: 12px;
    padding: 8px 14px;
    margin-bottom: 10px;
    border: 1px solid rgba(255,255,255,0.05);
}
.bot-name-row .name {
    font-size: 13px;
    font-weight: 700;
    color: #f59e0b;
}
.bot-name-row .name.repeat {
    color: #94a3b8;
    font-weight: 600;
    font-size: 12px;
}
.bot-name-row .name.repeat2 {
    color: #64748b;
    font-weight: 500;
    font-size: 11px;
}

/* ─── WHATSAPP MINI SHILANKA ─── */
.sub-title {
    text-align: center;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 2px;
    color: #10b981;
    text-transform: uppercase;
    padding: 6px;
    background: rgba(16,185,129,0.08);
    border-radius: 10px;
    border: 1px solid rgba(16,185,129,0.15);
    margin-bottom: 12px;
}

/* ─── CATEGORIES ─── */
.categories {
    background: rgba(255,255,255,0.03);
    border-radius: 12px;
    padding: 10px 14px;
    border: 1px solid rgba(255,255,255,0.05);
    margin-bottom: 12px;
}
.categories .label {
    font-size: 8px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 1.5px;
    margin-bottom: 6px;
}
.category-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0;
    border-bottom: 1px solid rgba(255,255,255,0.03);
    font-size: 12px;
    font-weight: 600;
    color: #e2e8f0;
}
.category-item:last-child {
    border-bottom: none;
}
.category-item .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #f59e0b;
    flex-shrink: 0;
}
.category-item .cmd {
    color: #94a3b8;
    font-weight: 400;
    font-size: 11px;
}

/* ─── GAME BUTTONS ─── */
.game-buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 12px;
}
.game-btn {
    padding: 14px 8px;
    border: none;
    border-radius: 14px;
    font-size: 12px;
    font-weight: 700;
    color: #fff;
    cursor: pointer;
    text-align: center;
    transition: all 0.2s;
    box-shadow: 0 4px 16px rgba(0,0,0,0.3);
    position: relative;
    overflow: hidden;
}
.game-btn::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: linear-gradient(180deg, rgba(255,255,255,0.1) 0%, transparent 100%);
    pointer-events: none;
}
.game-btn:active {
    transform: scale(0.92);
    opacity: 0.85;
}
.game-btn .icon {
    font-size: 28px;
    display: block;
    margin-bottom: 4px;
    position: relative;
    z-index: 1;
}
.game-btn .label {
    font-size: 11px;
    display: block;
    position: relative;
    z-index: 1;
}
.game-btn .cmd-text {
    font-size: 8px;
    display: block;
    opacity: 0.7;
    margin-top: 2px;
    font-weight: 400;
    position: relative;
    z-index: 1;
}
.game-btn .badge {
    position: absolute;
    top: 6px;
    right: 6px;
    background: rgba(0,0,0,0.4);
    padding: 2px 8px;
    border-radius: 10px;
    font-size: 8px;
    font-weight: 700;
    z-index: 2;
    border: 1px solid rgba(255,255,255,0.1);
}

/* Game Button Colors */
.game-btn.car {
    background: linear-gradient(135deg, #3b82f6, #1d4ed8);
    border: 1px solid rgba(59,130,246,0.3);
}
.game-btn.car .badge { background: rgba(59,130,246,0.5); }

.game-btn.chess {
    background: linear-gradient(135deg, #8b5cf6, #6d28d9);
    border: 1px solid rgba(139,92,246,0.3);
}
.game-btn.chess .badge { background: rgba(139,92,246,0.5); }

.game-btn.flappy {
    background: linear-gradient(135deg, #10b981, #047857);
    border: 1px solid rgba(16,185,129,0.3);
}
.game-btn.flappy .badge { background: rgba(16,185,129,0.5); }

.game-btn.memory {
    background: linear-gradient(135deg, #ec4899, #be185d);
    border: 1px solid rgba(236,72,153,0.3);
}
.game-btn.memory .badge { background: rgba(236,72,153,0.5); }

/* ─── CHANNEL SECTION ─── */
.channel-section {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: rgba(245,158,11,0.06);
    border-radius: 12px;
    padding: 8px 14px;
    border: 1px solid rgba(245,158,11,0.12);
    margin-bottom: 10px;
}
.channel-section .channel-label {
    font-size: 10px;
    font-weight: 700;
    color: #f59e0b;
    letter-spacing: 0.5px;
}
.channel-section .channel-label span {
    color: #94a3b8;
    font-weight: 400;
}
.channel-section .msg-btn {
    padding: 5px 14px;
    border-radius: 8px;
    background: linear-gradient(135deg, #f59e0b, #d97706);
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    border: none;
    cursor: pointer;
}
.channel-section .msg-btn:active {
    transform: scale(0.95);
}

/* ─── FOOTER ─── */
.footer {
    text-align: center;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 1.5px;
    color: #64748b;
    text-transform: uppercase;
    border-top: 1px dashed rgba(255,255,255,0.06);
    padding-top: 10px;
}
.footer span {
    color: #f59e0b;
}

/* ─── TOAST MESSAGE ─── */
.toast {
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0,0,0,0.85);
    color: #fff;
    padding: 10px 20px;
    border-radius: 12px;
    font-size: 13px;
    font-weight: 600;
    z-index: 999;
    border: 1px solid rgba(245,158,11,0.3);
    backdrop-filter: blur(10px);
    opacity: 0;
    transition: opacity 0.3s ease;
    pointer-events: none;
    text-align: center;
    max-width: 90%;
}
.toast.show {
    opacity: 1;
}
</style>
</head>
<body>
<div class="wrapper">
    <div class="card">
        <!-- HEADER WITH LOGO -->
        <div class="header">
            <div class="logo-container">🎮</div>
            <div class="logo-text">
                ${botName}
                <div class="sub">Game Zone 🎮</div>
            </div>
        </div>

        <!-- BOT NAME REPEAT -->
        <div class="bot-name-row">
            <div class="name">🧑‍💻 ${botName}</div>
            <div class="name repeat">🧑‍💻 ${botName}</div>
            <div class="name repeat2">🧑‍💻 ${botName}</div>
        </div>

        <!-- WHATSAPP MINI SHILANKA -->
        <div class="sub-title">📱 WHAT'SAPP MINI SHILANKA</div>

        <!-- CATEGORIES -->
        <div class="categories">
            <div class="label">📂 CATEGORIES</div>
            <div class="category-item">
                <span class="dot"></span> .main
                <span class="cmd">(main commands)</span>
            </div>
            <div class="category-item">
                <span class="dot"></span> .downloadlist
                <span class="cmd">(download commands)</span>
            </div>
            <div class="category-item">
                <span class="dot"></span> .admin
                <span class="cmd">(admin commands)</span>
            </div>
            <div class="category-item">
                <span class="dot"></span> .misc
                <span class="cmd">(misc commands)</span>
            </div>
        </div>

        <!-- 🎮 GAME BUTTONS -->
        <div style="font-size:9px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">🎮 SELECT A GAME</div>
        <div class="game-buttons">
            <!-- Highway Rush -->
            <button class="game-btn car" data-cmd=".cargame" data-name="Highway Rush">
                <span class="badge">🔥</span>
                <span class="icon">🏎️</span>
                <span class="label">Highway Rush</span>
                <span class="cmd-text">.cargame</span>
            </button>
            <!-- Chess -->
            <button class="game-btn chess" data-cmd=".chess" data-name="Chess">
                <span class="badge">♟️</span>
                <span class="icon">♟️</span>
                <span class="label">Chess</span>
                <span class="cmd-text">.chess</span>
            </button>
            <!-- Flappy Bird -->
            <button class="game-btn flappy" data-cmd=".flappy" data-name="Flappy Bird">
                <span class="badge">🐦</span>
                <span class="icon">🐦</span>
                <span class="label">Flappy Bird</span>
                <span class="cmd-text">.flappy</span>
            </button>
            <!-- Memory Match -->
            <button class="game-btn memory" data-cmd=".memory" data-name="Memory Match">
                <span class="badge">🃏</span>
                <span class="icon">🃏</span>
                <span class="label">Memory Match</span>
                <span class="cmd-text">.memory</span>
            </button>
        </div>

        <!-- CHANNEL -->
        <div class="channel-section">
            <div class="channel-label">📢 ${botName} <span>Channel</span></div>
            <button class="msg-btn" onclick="showToast('📢 Join our channel!')">💬 Message</button>
        </div>

        <!-- FOOTER -->
        <div class="footer">
            ⚡ Powered by <span>${botName}</span>
        </div>
    </div>
</div>

<!-- TOAST -->
<div class="toast" id="toast"></div>

<script>
(function() {
    var toast = document.getElementById('toast');
    var toastTimeout = null;

    function showToast(message, isSuccess) {
        toast.textContent = message;
        toast.className = 'toast show';
        if (isSuccess) {
            toast.style.borderColor = '#10b981';
        } else {
            toast.style.borderColor = '#f59e0b';
        }
        if (toastTimeout) clearTimeout(toastTimeout);
        toastTimeout = setTimeout(function() {
            toast.className = 'toast';
        }, 4000);
    }

    // ─── AUTO-RUN GAME ON BUTTON CLICK ───
    document.querySelectorAll('.game-btn').forEach(function(btn) {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            var cmd = this.getAttribute('data-cmd');
            var name = this.getAttribute('data-name');
            
            showToast('⏳ Loading ' + name + '...', false);
            
            var url = 'https://wa.me/?text=' + encodeURIComponent(cmd);
            
            try {
                if (window.ReactNativeWebView) {
                    window.location.href = 'whatsapp://send?text=' + encodeURIComponent(cmd);
                } else {
                    window.open(url, '_blank');
                }
                
                setTimeout(function() {
                    showToast('✅ ' + name + ' started! Type ' + cmd, true);
                }, 1500);
                
            } catch(err) {
                if (navigator.clipboard) {
                    navigator.clipboard.writeText(cmd).then(function() {
                        showToast('📋 Copied: ' + cmd + ' - Paste in chat', true);
                    });
                } else {
                    showToast('📋 Type: ' + cmd + ' in chat', true);
                }
            }
        });
    });

    document.querySelector('.msg-btn').addEventListener('click', function(e) {
        e.preventDefault();
        showToast('📢 ${botName} Channel\nJoin for updates!', true);
    });

    console.log('🎮 Game List Loaded!');
})();
</script>
</body>
</html>`;
}

// ============================================
// 📝 TEXT GAME LIST (Fallback)
// ============================================
function getTextGameList(botName) {
    return `🎮 *GAME LIST*

╭─────────────◉
│ 🏎️ *.cargame* - Highway Rush
│    Dodge traffic & collect coins
│    Difficulty: EASY/MED/HARD
│
│ ♟️ *.chess* - Chess vs AI
│    Play with EASY/MED/HARD
│    UNDO & NEW GAME
│
│ 🐦 *.flappy* - Flappy Bird
│    Fly through pipes
│    EASY/MED/HARD
│
│ 🃏 *.memory* - Memory Match
│    Find matching pairs
│    4x4 / 4x6 / 6x6
│
├─────────────◉
│ 💡 *How to play:*
│ Type any command to start!
│
│ ⚡ Powered by ${botName}
╰─────────────◉

> Type .gamelist again to see this menu`;
}