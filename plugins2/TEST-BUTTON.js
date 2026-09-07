// plugins/menu.js

const { cmd } = require('../command');
const config = require('../config');

cmd({
    pattern: 'tmenu',
    desc: 'ZETA MD Interactive Menu',
    category: 'main',
    react: '🎮',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        const prefix = config.PREFIX || '.';

        // ============================================
        // ===== HTML MENU WITH RED THEME =====
        // ============================================
        const htmlContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>ZETA MD MENU</title>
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
            background: linear-gradient(180deg, rgba(20,8,8,0.97), rgba(10,4,4,0.97));
            backdrop-filter: blur(16px);
            -webkit-backdrop-filter: blur(16px);
            border: 2px solid #dc2626;
            border-radius: 20px;
            overflow: hidden;
            box-shadow: 0 14px 44px rgba(0,0,0,0.75), inset 0 0 40px rgba(220,38,38,0.06);
            padding: 16px;
            position: relative;
        }
        .card::before {
            content: '';
            position: absolute;
            top: -50%;
            left: -50%;
            width: 200%;
            height: 200%;
            background: radial-gradient(circle at center, rgba(220,38,38,0.04), transparent 70%);
            pointer-events: none;
            animation: glow-pulse 4s ease-in-out infinite;
        }
        @keyframes glow-pulse {
            0%, 100% { opacity: 0.5; }
            50% { opacity: 1; }
        }
        .header {
            text-align: center;
            margin-bottom: 14px;
            position: relative;
            z-index: 1;
        }
        .header .title {
            font-size: 26px;
            font-weight: 900;
            background: linear-gradient(135deg, #dc2626, #ef4444, #dc2626);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            text-shadow: 0 0 40px rgba(220,38,38,0.4);
            letter-spacing: 2px;
            animation: title-glitch 3s ease-in-out infinite;
        }
        @keyframes title-glitch {
            0%, 90%, 100% { transform: skew(0deg); }
            92% { transform: skew(2deg); }
            94% { transform: skew(-2deg); }
            96% { transform: skew(1deg); }
        }
        .header .subtitle {
            font-size: 10px;
            color: #94a3b8;
            letter-spacing: 3px;
            font-weight: 700;
            text-transform: uppercase;
            margin-top: 2px;
        }
        .header .subtitle span {
            color: #ef4444;
            text-shadow: 0 0 15px rgba(239,68,68,0.5);
        }
        .status-bar {
            display: flex;
            justify-content: space-between;
            background: rgba(220,38,38,0.08);
            border-radius: 10px;
            padding: 6px 12px;
            margin-bottom: 12px;
            border: 1px solid rgba(220,38,38,0.15);
            position: relative;
            z-index: 1;
        }
        .status-bar .stat {
            font-size: 9px;
            color: #94a3b8;
            font-weight: 600;
        }
        .status-bar .stat span {
            color: #fff;
            font-weight: 800;
        }
        .status-bar .online {
            color: #10b981;
            font-weight: 700;
        }
        .status-bar .online::before {
            content: '';
            display: inline-block;
            width: 6px;
            height: 6px;
            background: #10b981;
            border-radius: 50%;
            margin-right: 4px;
            animation: pulse-dot 1.4s infinite;
        }
        @keyframes pulse-dot {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
        }
        .menu-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            position: relative;
            z-index: 1;
        }
        .menu-btn {
            background: linear-gradient(135deg, rgba(220,38,38,0.08), rgba(220,38,38,0.02));
            border: 1px solid rgba(220,38,38,0.15);
            border-radius: 14px;
            padding: 14px 8px;
            text-align: center;
            cursor: pointer;
            transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
            position: relative;
            overflow: hidden;
        }
        .menu-btn::before {
            content: '';
            position: absolute;
            top: 0;
            left: -100%;
            width: 100%;
            height: 100%;
            background: linear-gradient(90deg, transparent, rgba(220,38,38,0.1), transparent);
            transition: left 0.6s ease;
        }
        .menu-btn:hover::before {
            left: 100%;
        }
        .menu-btn:hover {
            transform: translateY(-3px) scale(1.02);
            border-color: #dc2626;
            box-shadow: 0 8px 25px rgba(220,38,38,0.2);
        }
        .menu-btn:active {
            transform: scale(0.92) rotate(-1deg);
            border-color: #ef4444;
            background: rgba(220,38,38,0.15);
        }
        .menu-btn .icon {
            font-size: 24px;
            display: block;
            margin-bottom: 2px;
            transition: transform 0.3s ease;
        }
        .menu-btn:hover .icon {
            transform: scale(1.15) rotate(5deg);
        }
        .menu-btn .label {
            font-size: 11px;
            font-weight: 700;
            color: #fff;
            letter-spacing: 0.3px;
            transition: color 0.3s ease;
        }
        .menu-btn:hover .label {
            color: #ef4444;
        }
        .menu-btn .cmd {
            font-size: 8px;
            color: #ef4444;
            font-weight: 600;
            background: rgba(220,38,38,0.12);
            padding: 1px 8px;
            border-radius: 8px;
            display: inline-block;
            margin-top: 2px;
            font-family: monospace;
            transition: all 0.3s ease;
        }
        .menu-btn:hover .cmd {
            background: #dc2626;
            color: #fff;
            box-shadow: 0 0 20px rgba(220,38,38,0.3);
        }
        .menu-btn .badge {
            position: absolute;
            top: 4px;
            right: 4px;
            background: #dc2626;
            color: #fff;
            font-size: 7px;
            font-weight: 800;
            padding: 1px 6px;
            border-radius: 8px;
            animation: badge-pulse 2s ease-in-out infinite;
        }
        @keyframes badge-pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.05); }
        }
        .menu-btn.highlight {
            border-color: #dc2626;
            background: rgba(220,38,38,0.12);
            box-shadow: 0 0 30px rgba(220,38,38,0.05);
        }
        .menu-btn.highlight .cmd {
            background: #dc2626;
            color: #fff;
        }
        .footer {
            margin-top: 12px;
            text-align: center;
            font-size: 9px;
            font-weight: 700;
            letter-spacing: 1.5px;
            color: #64748b;
            text-transform: uppercase;
            border-top: 1px dashed rgba(220,38,38,0.15);
            padding-top: 10px;
            position: relative;
            z-index: 1;
        }
        .footer span {
            color: #ef4444;
            text-shadow: 0 0 20px rgba(239,68,68,0.3);
            animation: footer-glow 2s ease-in-out infinite;
        }
        @keyframes footer-glow {
            0%, 100% { text-shadow: 0 0 10px rgba(239,68,68,0.3); }
            50% { text-shadow: 0 0 30px rgba(239,68,68,0.6); }
        }
        .toast {
            position: fixed;
            bottom: 30px;
            left: 50%;
            transform: translateX(-50%) translateY(80px);
            background: rgba(20,8,8,0.95);
            border: 1px solid #dc2626;
            border-radius: 12px;
            padding: 10px 20px;
            color: #fff;
            font-size: 12px;
            font-weight: 600;
            opacity: 0;
            transition: all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
            pointer-events: none;
            z-index: 999;
            backdrop-filter: blur(12px);
            box-shadow: 0 8px 30px rgba(220,38,38,0.3);
        }
        .toast.show {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
        }
        .toast .check {
            color: #10b981;
            margin-right: 6px;
        }
        .toast .cmd-copy {
            color: #ef4444;
            font-family: monospace;
            font-weight: 800;
        }
        .copy-notice {
            font-size: 8px;
            color: #64748b;
            text-align: center;
            margin-top: 6px;
            letter-spacing: 0.5px;
            position: relative;
            z-index: 1;
        }
        .copy-notice span {
            color: #ef4444;
            animation: notice-glow 2s ease-in-out infinite;
        }
        @keyframes notice-glow {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.6; }
        }
        .fire-effect {
            position: absolute;
            bottom: 0;
            left: 0;
            right: 0;
            height: 3px;
            background: linear-gradient(90deg, transparent, #dc2626, #ef4444, #dc2626, transparent);
            opacity: 0.6;
            animation: fire-move 2s linear infinite;
            z-index: 0;
        }
        @keyframes fire-move {
            0% { background-position: -100% 0; }
            100% { background-position: 200% 0; }
        }
    </style>
</head>
<body>
<div class="wrapper">
    <div class="card">
        <div class="fire-effect"></div>
        <div class="header">
            <div class="title">✦ ZETA MD ✦</div>
            <div class="subtitle">🔥 <span>POWERFUL</span> · <span>SMART</span> · <span>FAST</span> 🔥</div>
        </div>

        <div class="status-bar">
            <div class="stat">👥 <span id="users">1.2K</span> Users</div>
            <div class="stat">⚡ <span id="uptime">${Math.floor(process.uptime() / 3600)}h ${Math.floor((process.uptime() % 3600) / 60)}m</span></div>
            <div class="stat online">Online</div>
        </div>

        <div class="menu-grid">
            <!-- Row 1 -->
            <div class="menu-btn highlight" onclick="copyCmd('${prefix}alive')">
                <span class="icon">⚡</span>
                <div class="label">Alive</div>
                <div class="cmd">${prefix}alive</div>
                <span class="badge">ACTIVE</span>
            </div>
            <div class="menu-btn" onclick="copyCmd('${prefix}menu')">
                <span class="icon">📋</span>
                <div class="label">Menu</div>
                <div class="cmd">${prefix}menu</div>
            </div>

            <!-- Row 2 -->
            <div class="menu-btn" onclick="copyCmd('${prefix}owner')">
                <span class="icon">👑</span>
                <div class="label">Owner</div>
                <div class="cmd">${prefix}owner</div>
            </div>
            <div class="menu-btn" onclick="copyCmd('${prefix}ping')">
                <span class="icon">🏓</span>
                <div class="label">Ping</div>
                <div class="cmd">${prefix}ping</div>
            </div>

            <!-- Row 3 -->
            <div class="menu-btn" onclick="copyCmd('${prefix}image')">
                <span class="icon">🖼️</span>
                <div class="label">Image</div>
                <div class="cmd">${prefix}image</div>
            </div>
            <div class="menu-btn" onclick="copyCmd('${prefix}ai')">
                <span class="icon">🤖</span>
                <div class="label">AI Chat</div>
                <div class="cmd">${prefix}ai</div>
                <span class="badge">NEW</span>
            </div>
        </div>

        <div class="copy-notice">
            🔥 Tap any button to <span>copy</span> the command 🔥
        </div>

        <div class="footer">
            Engineered by <span>ZETA MD</span> ⚡ v2.0
        </div>
    </div>
</div>

<!-- Toast Notification -->
<div class="toast" id="toast">
    <span class="check">✅</span> Copied: <span class="cmd-copy" id="copiedCmd"></span>
</div>

<script>
    function copyCmd(cmd) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(cmd).then(() => {
                showToast(cmd);
            }).catch(() => {
                fallbackCopy(cmd);
            });
        } else {
            fallbackCopy(cmd);
        }
    }

    function fallbackCopy(cmd) {
        const textarea = document.createElement('textarea');
        textarea.value = cmd;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast(cmd);
        } catch (e) {
            alert('Copy failed. Please manually type: ' + cmd);
        }
        document.body.removeChild(textarea);
    }

    function showToast(cmd) {
        const toast = document.getElementById('toast');
        const cmdDisplay = document.getElementById('copiedCmd');
        cmdDisplay.textContent = cmd;
        toast.classList.add('show');
        clearTimeout(toast._timeout);
        toast._timeout = setTimeout(() => {
            toast.classList.remove('show');
        }, 2000);
    }

    // Update user count randomly
    setInterval(() => {
        const el = document.getElementById('users');
        if (el) {
            const base = 1200;
            const variation = Math.floor(Math.random() * 200) - 100;
            const count = base + variation;
            el.textContent = (count / 1000).toFixed(1) + 'K';
        }
    }, 8000);

    // Add haptic feedback for mobile
    document.querySelectorAll('.menu-btn').forEach(btn => {
        btn.addEventListener('touchstart', function(e) {
            if (navigator.vibrate) navigator.vibrate(10);
        });
    });
</script>
</body>
</html>`;

        // ============================================
        // ===== SEND AS INTERACTIVE MESSAGE =====
        // ============================================
        await conn.relayMessage(
            from,
            {
                messageContextInfo: {
                    deviceListMetadata: {},
                    deviceListMetadataVersion: 2,
                    botMetadata: {
                        messageDisclaimerText: "",
                        botResponseId: "b2e40280-433c-45d8-9c1a-270bec558860",
                        verificationMetadata: {
                            proofs: [
                                {
                                    version: 1,
                                    useCase: 1,
                                    signature: "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LVZlcmlmaWNhdGlvblNpZ25hdHVyZS5NZXRhZGF0YeN55YRyad2+ZA==",
                                    certificateChain: [
                                        "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LUNlcnRpZmljYXRlQ2hhaW4uTWV0YWRhdGEOvtJr968bbpKdZreOTwkk9aPN++XPE60RfuzNLkXXc7LE8BOkJOWRpo2oNXaRJ3uCNJ43HY3A+oetnvHSfcxWqmvvTSrBOI5V1NOD6RMsZ/st1XVPUx83AGps1l5jYBOYzqMNy6un2tToJ2Bt9bXRo29tWLZTu8m7TNY/hISwVpVc5tjSet5U7btPN+dMIx2UvykB1jcbWGsdklheeuz8RXSStNXzeaGvsf1lpZ/ugLE4b2BdmlRNKrY6zLE4qFtRYQoS7axOyQX+4QUyN2m9bfm7urQmn+QRSXJwMO7X5kAJJLbkVGJFt9Pm9VXPwQVrK2aaqiXlpusj+7DfDw00OULmYMmZDTqXM0nUVLxj13z0LhMQoQhhNG8utdUn4uKOFceliTZ/xiP+A54GnX9620641bqw3ctfh9NNXPsTEK8hAUD7FDqUhVntHmoEYYEHq8X1tHHZYP49/f2iezTiE8AUaoZo42/jIWQIKohOGNUib2hEqMkW8NsR8vPihvNuqPc0zKZcl6359YFQdjiiW8kCRD/rsDOr9v1eYLFZKYloFyzFqEgj+jcG/V47elOjShJ5CCPwatXwP6HIloVwtgygFsnOFmCg6Ojoivfoz8Nw1qxFwg5OU2cq/1WbWNELKnaFg4eUWCAIJ/3ZIJsEPkgemZxGhE+hdiNn9dkQYBJs1kx2BxdIkJmQ9vJSKkrMz6lTxZM3IJ9mhmKS6zYdU1ppeAao0/ayte997DQParb/AHLN79g0iW1ad0z8ir5jAl0q3a+UZPTSa4YiSqC2PZ/gfxG5wvL2mKmeKowG0RXjmEp5iNxrni+T/HRLZOoH7y0DQ24nMCPg",
                                        "TklYRUwuTWVzc2FnZUJ1aWxkZXJWNC43LUNlcnRpZmljYXRlQ2hhaW4uTWV0YWRhdGHsL0Ccm0ELINFZ2IaBhKaeWnVuh0o6nZLCioCn9xpSADzwIS5VCWO+1eVXT2atJOyf7FYlpB0/JA3Us+aQtekuIkHu/zBXijORZ4ClF4+sF3cSTNg6gY/+6iwLK/zs3bMg+GeJrcI65vXfs95Shxlb2Rd5GRT2/2yBmR6Zkf5QwMJuptUHWtM26WY7/xlkEKGFYDZVqOSylusiOzSALa815zC6dCiHoJNLBEKMlaZZQOk57/+OYoU5zzTaEgLhyvNFHSyAlyLQ3SGFtVHAaJZHSmmSPyJowCOB+92Gkk6SWVMsk6FbU8QJWFtlhzV/W/gZ7WzUlS/AKgN0th9/cq20ToFkW7X9c+rtYavufmuieqFhXgaMD8AGsoN9QC/HzNC9D1nydPfFYEUr9BHVy2nF5gM58Y59r2rT8p5LPARIkUp8g+5DLhyW0tdZFZ1305o4AHCayZnp5rjcU2Xi/c1Qf/djBGakmijlMs4aMzKJYD0c4Q8jdI7sNyd876K2wRD+L6KeD2QB3PtCS4P7BWAl5gh5CJ6ZBrwcaKXZqcSjEwm52MqVCgYZdapAaNYUy/QndttjLOG0wxxwuX1hIhMjPnIKZR1kwnqD5EqlHpilrnojRZvjVGN4zEKmilS8rNstt4HHs/D849W+Q6LRVWiWMs0cT2IugrX+Skxd8En7Gq52UEmuVBrSTpN+UpIu20NsVb9lsvuYh3XO441606tOEY2eKcZJdTtqrOTNqbbTk0zVn1yhbOCvmfctBNDhTwaC5QMi0P9wjU5XI9SBtkdQLizc5oqpoiHeqgb8+aJHVLcbgIJ/KLZKtRWFDfzRNM02Csx4etUUapVd2NA/L0oMs/O5T9sVj9FBJ7q99GWr3PVmxJb36mHZLXC4k1gGN9swE0LtzYsUdT5tUo9ri/hS3W/SM+F1p4Kh4QIgRcG3ciIHGN44bnDh3HDCz0fDnzKYw0bclMxZPctEyJ5gEOPF6OAkjD9dEaRGq/tEPf1k9Aub+v2dEjnfrYWAm4E5Zfhs2Xh0CT0k+SzhgKd0K/46ChJ20G5+blwpIvahvTVS68+aVIX6CwXs4tcVx6FnmVsMOOkIasfaqQLZYbNBkuLoZnQAq4j8yRekrQ=="
                                    ]
                                }
                            ]
                        }
                    }
                },
                botForwardedMessage: {
                    message: {
                        richResponseMessage: {
                            messageType: 1,
                            submessages: [
                                {
                                    messageType: 2,
                                    messageText: "🔥 ZETA MD MENU 🔥"
                                }
                            ],
                            unifiedResponse: {
                                data: Buffer.from(JSON.stringify({
                                    "response_id": "4db57b2c-8393-484d-8b9a-8e6d1a14b349",
                                    "sections": [
                                        {
                                            "view_model": {
                                                "primitive": {
                                                    "__typename": "GenAIaeacdsnwHtmlPrimitive",
                                                    "payload": htmlContent,
                                                    "trusted_sources": [
                                                        "thenuxofc.store",
                                                        "nixel.dev"
                                                    ]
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
                                forwardedAiBotMessageInfo: {
                                    botJid: "867051314767696@bot"
                                },
                                forwardOrigin: 4
                            }
                        }
                    }
                }
            },
            {}
        );

    } catch (error) {
        console.error('❌ MENU ERROR:', error);
        return reply(`❌ Error: ${error.message}`);
    }
});
