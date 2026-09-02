// plugins/allgames.js

const { cmd } = require('../command');

// ============================================
// 🎮 GAME 1: HIGHWAY RUSH
// ============================================
cmd({
    pattern: 'cargame',
    desc: '🏎️ Play Highway Rush - Dodge traffic!',
    category: 'fun',
    react: '🏎️',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getCarGameHTML();
    await sendGameMessage(from, conn, reply, '🏎️ Highway Rush', gameHTML, 'Dodge traffic and collect coins! Use LEFT/RIGHT buttons.');
});

// ============================================
// 🎯 GAME 2: DART THROW
// ============================================
cmd({
    pattern: 'dartgame',
    desc: '🎯 Play Dart Throw - Aim & score!',
    category: 'fun',
    react: '🎯',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getDartGameHTML();
    await sendGameMessage(from, conn, reply, '🎯 Dart Throw', gameHTML, 'Aim and throw darts at the targets! Tap the board to score points.');
});

// ============================================
// 🧩 GAME 3: MEMORY MATCH
// ============================================
cmd({
    pattern: 'matchgame',
    desc: '🧩 Play Memory Match - Find pairs!',
    category: 'fun',
    react: '🧩',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getMatchGameHTML();
    await sendGameMessage(from, conn, reply, '🧩 Memory Match', gameHTML, 'Flip cards and find matching pairs! Test your memory.');
});

// ============================================
// 🐍 GAME 4: SNAKE
// ============================================
cmd({
    pattern: 'snakegame',
    desc: '🐍 Play Classic Snake - Eat & grow!',
    category: 'fun',
    react: '🐍',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getSnakeGameHTML();
    await sendGameMessage(from, conn, reply, '🐍 Classic Snake', gameHTML, 'Eat food to grow longer! Don\'t hit walls or yourself.');
});

// ============================================
// 🎲 GAME 5: DICE ROLL
// ============================================
cmd({
    pattern: 'dicegame',
    desc: '🎲 Roll Dice - Casino style!',
    category: 'fun',
    react: '🎲',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getDiceGameHTML();
    await sendGameMessage(from, conn, reply, '🎲 Dice Roll', gameHTML, 'Roll the dice and build your score! How high can you go?');
});

// ============================================
// 🪨 GAME 6: ROCK PAPER SCISSORS
// ============================================
cmd({
    pattern: 'rpsgame',
    desc: '🪨 Play Rock Paper Scissors vs Bot!',
    category: 'fun',
    react: '🪨',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getRPSGameHTML();
    await sendGameMessage(from, conn, reply, '🪨 Rock Paper Scissors', gameHTML, 'Choose Rock, Paper, or Scissors! Beat the bot.');
});

// ============================================
// 💣 GAME 7: MINESWEEPER
// ============================================
cmd({
    pattern: 'minesweeper',
    desc: '💣 Play Minesweeper - Find safe cells!',
    category: 'fun',
    react: '💣',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getMinesweeperHTML();
    await sendGameMessage(from, conn, reply, '💣 Minesweeper', gameHTML, 'Reveal safe cells! Don\'t click the mines.');
});

// ============================================
// 🃏 GAME 8: BLACKJACK
// ============================================
cmd({
    pattern: 'blackjack',
    desc: '🃏 Play Blackjack - Beat the dealer!',
    category: 'fun',
    react: '🃏',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameHTML = getBlackjackHTML();
    await sendGameMessage(from, conn, reply, '🃏 Blackjack', gameHTML, 'Get 21! Beat the dealer\'s hand.');
});

// ============================================
// 📋 GAME LIST COMMAND
// ============================================
cmd({
    pattern: 'games',
    desc: '📋 Show all available games',
    category: 'fun',
    react: '🎮',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    const gameList = `🎮 *ZETA MD GAME CENTER*

┌─────────────────────┐
│  🏎️  .cargame       │  Highway Rush
│  🎯  .dartgame      │  Dart Throw  
│  🧩  .matchgame     │  Memory Match
│  🐍  .snakegame     │  Classic Snake
│  🎲  .dicegame      │  Dice Roll
│  🪨  .rpsgame       │  Rock Paper Scissors
│  💣  .minesweeper   │  Minesweeper
│  🃏  .blackjack     │  Blackjack
└─────────────────────┘

⚡ *Engineered by Udhanika*

💡 *Tip:* Type any command above to play!`;
    await reply(gameList);
});

// ============================================
// 📤 SEND GAME MESSAGE FUNCTION
// ============================================
async function sendGameMessage(from, conn, reply, title, htmlContent, description) {
    try {
        // Try interactive message
        const gameMessage = {
            messageContextInfo: {
                deviceListMetadata: {},
                deviceListMetadataVersion: 2
            },
            interactiveMessage: {
                header: {
                    title: title,
                    subtitle: "🎮 Tap to play",
                    hasMediaAttachment: false
                },
                body: {
                    text: description + "\n\n⚡ Engineered by Udhanika"
                },
                footer: {
                    text: "🎮 ZETA MD Games"
                },
                nativeFlowMessage: {
                    buttons: [
                        {
                            name: "quick_reply",
                            buttonParamsJson: JSON.stringify({
                                display_text: "▶️ PLAY NOW",
                                id: "play_" + Date.now()
                            })
                        }
                    ],
                    messageParamsJson: JSON.stringify({
                        "html_content": htmlContent
                    })
                }
            }
        };

        await conn.relayMessage(from, gameMessage, {});
    } catch (error) {
        console.log('⚠️ Interactive failed, sending text fallback:', error.message);
        await reply(`🎮 *${title}*\n\n${description}\n\n_Engineered by Udhanika_`);
    }
}

// ============================================
// 🏎️ CAR GAME HTML
// ============================================
function getCarGameHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">🏎️ ZETA MD</span>
<span style="color:#10b981;font-weight:900;">HIGHWAY RUSH</span>
</div>
<div style="text-align:center;padding:15px 0;font-size:48px;">🏎️</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">SCORE</span><br><span id="score" style="font-size:20px;font-weight:900;color:#10b981;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">BEST</span><br><span id="best" style="font-size:20px;font-weight:900;color:#f59e0b;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">DODGED</span><br><span id="dodged" style="font-size:20px;font-weight:900;color:#3b82f6;">0</span></div>
</div>
<canvas id="gameCanvas" style="width:100%;height:300px;border-radius:12px;background:#1a2332;margin:10px 0;border:2px solid #1e293b;touch-action:none;"></canvas>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
<button onclick="moveLeft()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;font-weight:800;font-size:16px;">⬅️ LEFT</button>
<button onclick="moveRight()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#ec4899,#db2777);color:#fff;font-weight:800;font-size:16px;">RIGHT ➡️</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 360; canvas.height = 300;
const W = 360, H = 300;
const laneCount = 4, laneW = 60;
let playerX = 150, playerY = 240, lane = 1;
let score = 0, best = 0, dodged = 0;
let traffic = [], coins = [], gameOver = false, frame = 0;
let speed = 3, roadOffset = 0;
try { best = parseInt(localStorage.getItem('car_best') || '0'); } catch(e) {}
document.getElementById('best').textContent = best;

function drawCar(x, y, color) {
    ctx.fillStyle = color || '#f59e0b';
    ctx.shadowColor = 'rgba(245,158,11,0.3)';
    ctx.shadowBlur = 10;
    ctx.fillRect(x-12, y-20, 24, 40);
    ctx.fillStyle = '#0b0f17';
    ctx.fillRect(x-10, y-14, 20, 12);
    ctx.shadowBlur = 0;
}

function spawnTraffic() {
    const laneIdx = Math.floor(Math.random() * laneCount);
    const colors = ['#ef4444','#3b82f6','#10b981','#8b5cf6'];
    traffic.push({ x: 30 + laneIdx * laneW + 30, y: -40, color: colors[laneIdx % colors.length], speed: 1 + Math.random() * 2 });
}

function spawnCoin() {
    coins.push({ x: 30 + Math.floor(Math.random() * laneCount) * laneW + 30, y: -20, collected: false });
}

function update() {
    frame++;
    if (!gameOver) {
        score++;
        if (score > best) { best = score; localStorage.setItem('car_best', String(best)); document.getElementById('best').textContent = best; }
        document.getElementById('score').textContent = score;
        document.getElementById('dodged').textContent = dodged;
        speed = 3 + Math.floor(score / 200);
        if (frame % Math.max(20, 60 - Math.floor(score / 50)) === 0) spawnTraffic();
        if (frame % 40 === 0) spawnCoin();
    }

    // Clear
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#1a2332';
    ctx.fillRect(0, 0, W, H);

    // Road
    ctx.fillStyle = '#263143';
    ctx.fillRect(20, 0, W - 40, H);
    ctx.fillStyle = '#0d7a4f';
    ctx.fillRect(0, 0, 20, H);
    ctx.fillRect(W - 20, 0, 20, H);

    // Road lines
    roadOffset = (roadOffset + speed) % 40;
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    for (let i = 0; i < 4; i++) {
        const x = 20 + i * laneW + 30;
        for (let y = -40 + roadOffset; y < H; y += 40) {
            ctx.fillRect(x - 1.5, y, 3, 20);
        }
    }

    // Coins
    for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.y += speed;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
        ctx.fill();
        if (Math.abs(playerX - c.x) < 16 && Math.abs(playerY - c.y) < 20 && !c.collected && !gameOver) {
            c.collected = true;
            score += 20;
            coins.splice(i, 1);
        } else if (c.y > H) {
            coins.splice(i, 1);
        }
    }

    // Traffic
    for (let i = traffic.length - 1; i >= 0; i--) {
        const t = traffic[i];
        t.y += speed - t.speed;
        drawCar(t.x, t.y, t.color);
        if (Math.abs(playerX - t.x) < 20 && Math.abs(playerY - t.y) < 30 && !gameOver) {
            gameOver = true;
        }
        if (t.y > H + 50) {
            if (!t.scored) { dodged++; t.scored = true; }
            traffic.splice(i, 1);
        }
    }

    // Player
    drawCar(playerX, playerY, '#f59e0b');

    // Game Over
    if (gameOver) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('💥 CRASHED', W/2, H/2 - 10);
        ctx.fillStyle = '#fff';
        ctx.font = '16px Arial';
        ctx.fillText('Score: ' + score, W/2, H/2 + 30);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '12px Arial';
        ctx.fillText('Tap canvas to restart', W/2, H/2 + 60);
    }

    requestAnimationFrame(update);
}

function moveLeft() { if (!gameOver && lane > 0) { lane--; playerX = 30 + lane * laneW + 30; } }
function moveRight() { if (!gameOver && lane < 3) { lane++; playerX = 30 + lane * laneW + 30; } }

canvas.addEventListener('click', function(e) {
    if (gameOver) {
        score = 0; dodged = 0; traffic = []; coins = []; gameOver = false; lane = 1;
        playerX = 30 + lane * laneW + 30;
        document.getElementById('score').textContent = '0';
        return;
    }
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    if (x < W/2) moveLeft(); else moveRight();
});

canvas.addEventListener('touchstart', function(e) {
    e.preventDefault();
    if (gameOver) { score = 0; dodged = 0; traffic = []; coins = []; gameOver = false; lane = 1;
        playerX = 30 + lane * laneW + 30; document.getElementById('score').textContent = '0'; return; }
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const x = (touch.clientX - rect.left) * (W / rect.width);
    if (x < W/2) moveLeft(); else moveRight();
});

window.moveLeft = moveLeft;
window.moveRight = moveRight;
update();
})();
</script>`;
}

// ============================================
// 🎯 DART GAME HTML (Simplified)
// ============================================
function getDartGameHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">🎯 ZETA MD</span>
<span style="color:#10b981;font-weight:900;">DART THROW</span>
</div>
<div style="text-align:center;padding:10px 0;font-size:36px;">🎯</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">SCORE</span><br><span id="dartScore" style="font-size:20px;font-weight:900;color:#10b981;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">BEST</span><br><span id="dartBest" style="font-size:20px;font-weight:900;color:#f59e0b;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">COMBO</span><br><span id="dartCombo" style="font-size:20px;font-weight:900;color:#3b82f6;">x1</span></div>
</div>
<canvas id="dartCanvas" style="width:100%;height:300px;border-radius:12px;background:radial-gradient(ellipse at center,#1a2332,#0f1729);margin:10px 0;border:2px solid #1e293b;touch-action:none;cursor:crosshair;"></canvas>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
<button onclick="resetDart()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#ef4444,#dc2626);color:#fff;font-weight:800;">🔄 RESET</button>
<button onclick="powerDart()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;font-weight:800;">⚡ POWER</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const canvas = document.getElementById('dartCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 360; canvas.height = 300;
const W = 360, H = 300;
let score = 0, best = 0, combo = 1, power = 1;
let targets = [], darts = [], explosions = [];
let gameOver = false;
try { best = parseInt(localStorage.getItem('dart_best') || '0'); } catch(e) {}
document.getElementById('dartBest').textContent = best;

function createTarget() {
    const colors = ['#ef4444','#f59e0b','#3b82f6','#10b981','#8b5cf6','#ec4899'];
    const rings = 3 + Math.floor(Math.random() * 3);
    targets.push({
        x: 40 + Math.random() * (W - 80),
        y: 40 + Math.random() * (H - 100),
        r: 20 + Math.random() * 15,
        rings: rings,
        colors: colors.slice(0, rings),
        points: rings * 8,
        hit: false,
        life: 1,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5
    });
}

function throwDart(x, y) {
    if (gameOver) return;
    let hit = false;
    for (let t of targets) {
        if (t.hit) continue;
        const dx = x - t.x, dy = y - t.y;
        if (dx*dx + dy*dy < t.r*t.r) {
            t.hit = true;
            hit = true;
            score += t.points * power;
            combo++;
            if (score > best) { best = score; localStorage.setItem('dart_best', String(best)); document.getElementById('dartBest').textContent = best; }
            document.getElementById('dartScore').textContent = score;
            document.getElementById('dartCombo').textContent = 'x' + combo;
            // Explosion
            for (let i = 0; i < 20; i++) {
                const a = Math.random() * Math.PI * 2;
                const s = 1 + Math.random() * 3;
                explosions.push({ x: t.x, y: t.y, vx: Math.cos(a)*s, vy: Math.sin(a)*s, color: t.colors[0], life: 1, size: 2+Math.random()*3 });
            }
            break;
        }
    }
    if (!hit) { combo = 1; document.getElementById('dartCombo').textContent = 'x1'; }
    darts.push({ x, y, life: 1 });
}

function resetDart() {
    targets = []; darts = []; explosions = []; score = 0; combo = 1;
    document.getElementById('dartScore').textContent = '0';
    document.getElementById('dartCombo').textContent = 'x1';
    gameOver = false;
    for (let i = 0; i < 5 + Math.floor(best/30); i++) createTarget();
}

function powerDart() {
    power = power === 1 ? 3 : 1;
}

canvas.addEventListener('click', function(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    const y = (e.clientY - rect.top) * (H / rect.height);
    throwDart(x, y);
});

canvas.addEventListener('touchstart', function(e) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches[0];
    const x = (touch.clientX - rect.left) * (W / rect.width);
    const y = (touch.clientY - rect.top) * (H / rect.height);
    throwDart(x, y);
});

window.resetDart = resetDart;
window.powerDart = powerDart;

for (let i = 0; i < 5; i++) createTarget();

function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0f1729';
    ctx.fillRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x < W; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Targets
    for (let t of targets) {
        if (t.hit) { t.life -= 0.02; if (t.life <= 0) continue; }
        t.x += t.vx; t.y += t.vy;
        if (t.x < t.r || t.x > W - t.r) t.vx *= -1;
        if (t.y < t.r || t.y > H - t.r) t.vy *= -1;
        for (let i = t.rings - 1; i >= 0; i--) {
            const r = t.r * (i / t.rings);
            ctx.beginPath();
            ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
            ctx.fillStyle = t.colors[i] || '#f59e0b';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(t.points + 'pts', t.x, t.y + 4);
    }

    // Darts
    for (let d of darts) {
        d.life -= 0.02;
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-2, -10, 4, 10);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, -12, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (d.life <= 0) darts.splice(darts.indexOf(d), 1);
    }

    // Explosions
    for (let e of explosions) {
        e.x += e.vx; e.y += e.vy; e.life -= 0.025;
        ctx.globalAlpha = e.life;
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * e.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (e.life <= 0) explosions.splice(explosions.indexOf(e), 1);
    }

    // Power indicator
    ctx.fillStyle = '#8b5cf6';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('⚡ x' + power, 10, 20);

    if (targets.every(t => t.hit)) {
        gameOver = true;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🎯 PERFECT!', W/2, H/2 - 10);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px Arial';
        ctx.fillText('Score: ' + score, W/2, H/2 + 30);
    }

    requestAnimationFrame(draw);
}
draw();

setInterval(() => {
    if (!gameOver && targets.filter(t => !t.hit).length < 3 + Math.floor(score/50)) {
        createTarget();
    }
}, 2000);
})();
</script>`;
}

// ============================================
// 🧩 MEMORY MATCH HTML (Simplified)
// ============================================
function getMatchGameHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">🧩 ZETA MD</span>
<span style="color:#10b981;font-weight:900;">MEMORY MATCH</span>
</div>
<div style="text-align:center;padding:10px 0;font-size:36px;">🧩</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">SCORE</span><br><span id="matchScore" style="font-size:20px;font-weight:900;color:#10b981;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">MOVES</span><br><span id="matchMoves" style="font-size:20px;font-weight:900;color:#f59e0b;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">PAIRS</span><br><span id="matchPairs" style="font-size:20px;font-weight:900;color:#3b82f6;">0/8</span></div>
</div>
<div id="matchGrid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0;"></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
<button onclick="resetMatch()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#ef4444,#dc2626);color:#fff;font-weight:800;">🔄 NEW</button>
<button onclick="hintMatch()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;font-weight:800;">💡 HINT</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const emojis = ['🚗','🏎️','🚀','✈️','🚁','🛸','🚲','🏍️'];
let cards = [], flipped = [], matched = 0, moves = 0, score = 0, lock = false, timeout = null;
const grid = document.getElementById('matchGrid');
const scoreEl = document.getElementById('matchScore');
const movesEl = document.getElementById('matchMoves');
const pairsEl = document.getElementById('matchPairs');

function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

function initMatch() {
    const deck = [...emojis, ...emojis];
    cards = shuffle(deck).map((emoji, i) => ({ id: i, emoji, flipped: false, matched: false }));
    flipped = []; matched = 0; moves = 0; score = 0; lock = false;
    if (timeout) clearTimeout(timeout);
    renderMatch();
    updateMatchStats();
}

function renderMatch() {
    grid.innerHTML = cards.map((c, i) => `<div class="mc" data-idx="${i}" style="aspect-ratio:1;background:${c.flipped || c.matched ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,#1e293b,#0f1729)'};border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:24px;border:2px solid ${c.matched ? '#10b981' : c.flipped ? '#f59e0b' : '#1e293b'};cursor:pointer;transition:all 0.2s;">${c.flipped || c.matched ? c.emoji : '❓'}</div>`).join('');
    document.querySelectorAll('.mc').forEach(el => {
        el.addEventListener('click', () => handleMatchClick(parseInt(el.dataset.idx)));
        el.addEventListener('touchend', e => { e.preventDefault(); handleMatchClick(parseInt(el.dataset.idx)); });
    });
}

function updateMatchStats() {
    scoreEl.textContent = score;
    movesEl.textContent = moves;
    pairsEl.textContent = matched + '/8';
}

function handleMatchClick(idx) {
    if (lock) return;
    const card = cards[idx];
    if (card.flipped || card.matched) return;
    if (flipped.length === 2) return;
    card.flipped = true;
    flipped.push(idx);
    renderMatch();
    if (flipped.length === 2) {
        lock = true;
        moves++;
        const [i1, i2] = flipped;
        if (cards[i1].emoji === cards[i2].emoji) {
            cards[i1].matched = cards[i2].matched = true;
            matched++;
            score += 10 + Math.max(0, 10 - moves);
            updateMatchStats();
            flipped = [];
            lock = false;
            renderMatch();
            if (matched === 8) {
                setTimeout(() => alert('🎉 PERFECT! Score: ' + score), 300);
            }
        } else {
            timeout = setTimeout(() => {
                cards[i1].flipped = cards[i2].flipped = false;
                flipped = [];
                lock = false;
                renderMatch();
            }, 700);
        }
        updateMatchStats();
    }
}

function resetMatch() { initMatch(); }
function hintMatch() {
    const unmatched = cards.filter(c => !c.matched && !c.flipped);
    if (unmatched.length >= 2) {
        const pair = unmatched.filter(c => c.emoji === unmatched[0].emoji);
        if (pair.length >= 2) {
            pair.forEach(c => c.flipped = true);
            renderMatch();
            setTimeout(() => { pair.forEach(c => c.flipped = false); renderMatch(); }, 500);
        }
    }
}

window.resetMatch = resetMatch;
window.hintMatch = hintMatch;
initMatch();
})();
</script>`;
}

// ============================================
// 🐍 SNAKE GAME HTML (Simplified)
// ============================================
function getSnakeGameHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">🐍 ZETA MD</span>
<span style="color:#10b981;font-weight:900;">SNAKE</span>
</div>
<div style="text-align:center;padding:10px 0;font-size:36px;">🐍</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">SCORE</span><br><span id="snakeScore" style="font-size:20px;font-weight:900;color:#10b981;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">BEST</span><br><span id="snakeBest" style="font-size:20px;font-weight:900;color:#f59e0b;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">LENGTH</span><br><span id="snakeLength" style="font-size:20px;font-weight:900;color:#3b82f6;">3</span></div>
</div>
<canvas id="snakeCanvas" style="width:100%;height:300px;border-radius:12px;background:#0f1729;margin:10px 0;border:2px solid #1e293b;touch-action:none;"></canvas>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
<button onclick="snakeUp()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;font-weight:800;font-size:18px;">⬆</button>
<button onclick="snakeDown()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#8b5cf6,#7c3aed);color:#fff;font-weight:800;font-size:18px;">⬇</button>
<button onclick="resetSnake()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#ef4444,#dc2626);color:#fff;font-weight:800;">🔄</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const canvas = document.getElementById('snakeCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 360; canvas.height = 300;
const SIZE = 20;
const COLS = 18, ROWS = 15;
let snake = [{x:5, y:5}];
let dir = {x:1, y:0}, nextDir = {x:1, y:0};
let food = {x:10, y:5};
let score = 0, best = 0, gameOver = false;
let speed = 150, lastTime = 0;
try { best = parseInt(localStorage.getItem('snake_best') || '0'); } catch(e) {}
document.getElementById('snakeBest').textContent = best;

function spawnFood() {
    let pos;
    do {
        pos = {x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS)};
    } while (snake.some(s => s.x === pos.x && s.y === pos.y));
    food = pos;
}

function resetSnake() {
    snake = [{x:5, y:5}];
    dir = {x:1, y:0};
    nextDir = {x:1, y:0};
    score = 0;
    gameOver = false;
    speed = 150;
    spawnFood();
    document.getElementById('snakeScore').textContent = '0';
    document.getElementById('snakeLength').textContent = '3';
}

function moveSnake() {
    if (gameOver) return;
    dir = {...nextDir};
    const head = {x: snake[0].x + dir.x, y: snake[0].y + dir.y};
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS || snake.some(s => s.x === head.x && s.y === head.y)) {
        gameOver = true;
        return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
        score++;
        speed = Math.max(80, 150 - score * 2);
        if (score > best) { best = score; localStorage.setItem('snake_best', String(best)); document.getElementById('snakeBest').textContent = best; }
        document.getElementById('snakeScore').textContent = score;
        document.getElementById('snakeLength').textContent = snake.length;
        spawnFood();
    } else {
        snake.pop();
    }
}

function drawSnake() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f1729';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x < canvas.width; x += SIZE) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
    for (let y = 0; y < canvas.height; y += SIZE) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }
    
    // Snake
    snake.forEach((s, i) => {
        const ratio = i / snake.length;
        ctx.fillStyle = i === 0 ? '#10b981' : `rgb(${Math.floor(16 + ratio * 200)}, ${Math.floor(185 - ratio * 150)}, ${Math.floor(129 - ratio * 100)})`;
        ctx.shadowColor = 'rgba(16,185,129,0.3)';
        ctx.shadowBlur = 8;
        ctx.fillRect(s.x * SIZE + 2, s.y * SIZE + 2, SIZE - 4, SIZE - 4);
        ctx.shadowBlur = 0;
    });
    
    // Food
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = 'rgba(239,68,68,0.5)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(food.x * SIZE + SIZE/2, food.y * SIZE + SIZE/2, SIZE/2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    
    if (gameOver) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('💀 GAME OVER', canvas.width/2, canvas.height/2 - 10);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '14px Arial';
        ctx.fillText('Score: ' + score + ' | Best: ' + best, canvas.width/2, canvas.height/2 + 30);
    }
}

function snakeUp() { if (dir.y !== 1) nextDir = {x:0, y:-1}; }
function snakeDown() { if (dir.y !== -1) nextDir = {x:0, y:1}; }

// Swipe support
let startX = 0, startY = 0;
canvas.addEventListener('touchstart', e => { const t = e.touches[0]; startX = t.clientX; startY = t.clientY; });
canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    const t = e.touches[0];
    const dx = t.clientX - startX, dy = t.clientY - startY;
    if (Math.abs(dx) > 30 || Math.abs(dy) > 30) {
        if (Math.abs(dx) > Math.abs(dy)) {
            nextDir = dx > 0 ? {x:1, y:0} : {x:-1, y:0};
        } else {
            nextDir = dy > 0 ? {x:0, y:1} : {x:0, y:-1};
        }
        startX = t.clientX;
        startY = t.clientY;
    }
});

window.snakeUp = snakeUp;
window.snakeDown = snakeDown;
window.resetSnake = resetSnake;

resetSnake();

function loop(time) {
    if (time - lastTime > speed) {
        moveSnake();
        drawSnake();
        lastTime = time;
    }
    requestAnimationFrame(loop);
}
loop(0);
})();
</script>`;
}

// ============================================
// 🎲 DICE GAME HTML (Simplified)
// ============================================
function getDiceGameHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">🎲 ZETA MD</span>
<span style="color:#10b981;font-weight:900;">DICE ROLL</span>
</div>
<div style="text-align:center;padding:20px 0;">
<div style="font-size:80px;background:linear-gradient(145deg,#fff,#e2e8f0);width:120px;height:120px;border-radius:20px;display:flex;align-items:center;justify-content:center;margin:auto;color:#0f1729;box-shadow:0 8px 24px rgba(0,0,0,0.4);" id="diceDisplay">⚀</div>
</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">TOTAL</span><br><span id="diceTotal" style="font-size:20px;font-weight:900;color:#10b981;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">BEST</span><br><span id="diceBest" style="font-size:20px;font-weight:900;color:#f59e0b;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">ROLLS</span><br><span id="diceRolls" style="font-size:20px;font-weight:900;color:#3b82f6;">0</span></div>
</div>
<div id="diceHistory" style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center;padding:8px 0;"></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
<button onclick="rollDice()" style="padding:14px;border:none;border-radius:10px;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;font-weight:800;font-size:16px;">🎲 ROLL</button>
<button onclick="resetDice()" style="padding:14px;border:none;border-radius:10px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;font-weight:800;font-size:16px;">🔄 RESET</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const diceValues = ['⚀','⚁','⚂','⚃','⚄','⚅'];
let total = 0, best = 0, rolls = 0, history = [];
try { best = parseInt(localStorage.getItem('dice_best') || '0'); } catch(e) {}
document.getElementById('diceBest').textContent = best;

function rollDice() {
    const val = 1 + Math.floor(Math.random() * 6);
    document.getElementById('diceDisplay').textContent = diceValues[val - 1];
    total += val;
    rolls++;
    history.push(val);
    if (history.length > 12) history.shift();
    if (total > best) { best = total; localStorage.setItem('dice_best', String(best)); document.getElementById('diceBest').textContent = best; }
    document.getElementById('diceTotal').textContent = total;
    document.getElementById('diceRolls').textContent = rolls;
    document.getElementById('diceHistory').innerHTML = history.map(v => `<span style="background:rgba(255,255,255,0.08);padding:4px 10px;border-radius:6px;font-size:12px;font-weight:700;color:#94a3b8;">${diceValues[v-1]}</span>`).join('');
}

function resetDice() {
    total = 0; rolls = 0; history = [];
    document.getElementById('diceTotal').textContent = '0';
    document.getElementById('diceRolls').textContent = '0';
    document.getElementById('diceHistory').innerHTML = '';
    document.getElementById('diceDisplay').textContent = '⚀';
}

window.rollDice = rollDice;
window.resetDice = resetDice;
})();
</script>`;
}

// ============================================
// 🪨 ROCK PAPER SCISSORS HTML
// ============================================
function getRPSGameHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">🪨 ZETA MD</span>
<span style="color:#10b981;font-weight:900;">RPS</span>
</div>
<div style="text-align:center;padding:10px 0;font-size:36px;">🪨📄✂️</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">SCORE</span><br><span id="rpsScore" style="font-size:20px;font-weight:900;color:#10b981;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">WINS</span><br><span id="rpsWins" style="font-size:20px;font-weight:900;color:#f59e0b;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">STREAK</span><br><span id="rpsStreak" style="font-size:20px;font-weight:900;color:#3b82f6;">0</span></div>
</div>
<div style="display:flex;justify-content:center;gap:16px;padding:12px 0;">
<button onclick="playRPS(0)" style="width:64px;height:64px;border-radius:50%;border:3px solid #1e293b;background:linear-gradient(135deg,#1e293b,#0f1729);font-size:28px;cursor:pointer;color:#fff;">🪨</button>
<button onclick="playRPS(1)" style="width:64px;height:64px;border-radius:50%;border:3px solid #1e293b;background:linear-gradient(135deg,#1e293b,#0f1729);font-size:28px;cursor:pointer;color:#fff;">📄</button>
<button onclick="playRPS(2)" style="width:64px;height:64px;border-radius:50%;border:3px solid #1e293b;background:linear-gradient(135deg,#1e293b,#0f1729);font-size:28px;cursor:pointer;color:#fff;">✂️</button>
</div>
<div style="text-align:center;padding:10px;background:rgba(255,255,255,0.04);border-radius:10px;">
<div id="rpsResult" style="font-size:18px;font-weight:900;color:#f59e0b;">Choose your move!</div>
<div style="color:#94a3b8;font-size:13px;">You: <span id="rpsYou">-</span> | Bot: <span id="rpsBot">-</span></div>
</div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
<button onclick="resetRPS()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;font-weight:800;">🔄 RESET</button>
<button onclick="autoRPS()" style="padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#8b5cf6,#7c3aed);color:#fff;font-weight:800;">🤖 AUTO</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const emojis = ['🪨','📄','✂️'];
let score = 0, wins = 0, streak = 0, autoTimer = null;

function playRPS(playerChoice) {
    const botChoice = Math.floor(Math.random() * 3);
    document.getElementById('rpsYou').textContent = emojis[playerChoice];
    document.getElementById('rpsBot').textContent = emojis[botChoice];
    let result;
    if (playerChoice === botChoice) { result = 'draw'; }
    else if ((playerChoice === 0 && botChoice === 2) || (playerChoice === 1 && botChoice === 0) || (playerChoice === 2 && botChoice === 1)) {
        result = 'win'; wins++; score += 10; streak++;
    } else {
        result = 'lose'; score = Math.max(0, score - 5); streak = 0;
    }
    if (score > 1000) score = 1000;
    const el = document.getElementById('rpsResult');
    if (result === 'win') { el.textContent = '🎉 YOU WIN!'; el.style.color = '#10b981'; }
    else if (result === 'lose') { el.textContent = '😢 YOU LOSE!'; el.style.color = '#ef4444'; }
    else { el.textContent = '🤝 DRAW'; el.style.color = '#f59e0b'; }
    document.getElementById('rpsScore').textContent = score;
    document.getElementById('rpsWins').textContent = wins;
    document.getElementById('rpsStreak').textContent = streak;
}

function resetRPS() {
    score = 0; wins = 0; streak = 0;
    document.getElementById('rpsScore').textContent = '0';
    document.getElementById('rpsWins').textContent = '0';
    document.getElementById('rpsStreak').textContent = '0';
    document.getElementById('rpsResult').textContent = 'Choose your move!';
    document.getElementById('rpsResult').style.color = '#f59e0b';
    document.getElementById('rpsYou').textContent = '-';
    document.getElementById('rpsBot').textContent = '-';
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
}

function autoRPS() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; return; }
    autoTimer = setInterval(() => {
        const choice = Math.floor(Math.random() * 3);
        playRPS(choice);
    }, 700);
}

window.playRPS = playRPS;
window.resetRPS = resetRPS;
window.autoRPS = autoRPS;
})();
</script>`;
}

// ============================================
// 💣 MINESWEEPER HTML (Simplified)
// ============================================
function getMinesweeperHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">💣 ZETA MD</span>
<span style="color:#10b981;font-weight:900;">MINESWEEPER</span>
</div>
<div style="text-align:center;padding:10px 0;font-size:36px;">💣</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">REVEALED</span><br><span id="mineScore" style="font-size:20px;font-weight:900;color:#10b981;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">FLAGS</span><br><span id="mineFlags" style="font-size:20px;font-weight:900;color:#f59e0b;">0</span></div>
<div><span style="color:#64748b;font-size:10px;">MINES</span><br><span id="mineCount" style="font-size:20px;font-weight:900;color:#ef4444;">10</span></div>
</div>
<div id="mineGrid" style="display:grid;grid-template-columns:repeat(8,1fr);gap:3px;margin:10px 0;"></div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
<button onclick="resetMine()" style="padding:10px;border:none;border-radius:8px;background:linear-gradient(135deg,#ef4444,#dc2626);color:#fff;font-weight:800;">🔄 NEW</button>
<button onclick="toggleFlag()" id="flagBtnMine" style="padding:10px;border:none;border-radius:8px;background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;font-weight:800;">🚩 FLAG</button>
<button onclick="easyMine()" style="padding:10px;border:none;border-radius:8px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;">😊 EASY</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const ROWS = 8, COLS = 8, MINES = 10;
let grid = [], revealed = [], flagged = [], gameOver = false, flagMode = false, firstClick = true;

function initMine() {
    grid = []; revealed = []; flagged = []; gameOver = false; firstClick = true; flagMode = false;
    for (let r = 0; r < ROWS; r++) {
        grid[r] = []; revealed[r] = []; flagged[r] = [];
        for (let c = 0; c < COLS; c++) {
            grid[r][c] = 0; revealed[r][c] = false; flagged[r][c] = false;
        }
    }
    renderMine();
    updateMineStats();
}

function placeMines(safeR, safeC) {
    let placed = 0;
    while (placed < MINES) {
        const r = Math.floor(Math.random() * ROWS), c = Math.floor(Math.random() * COLS);
        if (grid[r][c] === -1 || (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1)) continue;
        grid[r][c] = -1; placed++;
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (grid[r][c] === -1) continue;
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && grid[nr][nc] === -1) count++;
        }
        grid[r][c] = count;
    }
}

function revealMine(r, c) {
    if (gameOver || revealed[r][c] || flagged[r][c]) return;
    if (firstClick) { placeMines(r, c); firstClick = false; }
    if (grid[r][c] === -1) { gameOver = true; revealAllMine(); renderMine(); return; }
    revealed[r][c] = true;
    if (grid[r][c] === 0) {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !revealed[nr][nc]) revealMine(nr, nc);
        }
    }
    renderMine();
    updateMineStats();
    checkMineWin();
}

function toggleFlagMine(r, c) {
    if (gameOver || revealed[r][c]) return;
    flagged[r][c] = !flagged[r][c];
    renderMine();
    updateMineStats();
}

function revealAllMine() {
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) revealed[r][c] = true;
}

function checkMineWin() {
    let revealedCount = 0, totalSafe = ROWS * COLS - MINES;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (revealed[r][c]) revealedCount++;
    if (revealedCount === totalSafe) { gameOver = true; renderMine(); setTimeout(() => alert('🎉 YOU WIN!'), 300); }
}

function updateMineStats() {
    let flags = 0; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (flagged[r][c]) flags++;
    document.getElementById('mineFlags').textContent = flags;
    document.getElementById('mineCount').textContent = MINES;
    let score = 0; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (revealed[r][c] && grid[r][c] >= 0) score++;
    document.getElementById('mineScore').textContent = score;
}

function renderMine() {
    const gridEl = document.getElementById('mineGrid');
    gridEl.innerHTML = '';
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        cell.style.cssText = 'aspect-ratio:1;border-radius:4px;border:2px solid #1e293b;background:linear-gradient(135deg,#1e293b,#0f1729);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;cursor:pointer;color:#fff;transition:all 0.15s;';
        if (revealed[r][c]) {
            cell.style.background = 'rgba(255,255,255,0.06)';
            cell.style.borderColor = '#334155';
            cell.style.cursor = 'default';
            if (grid[r][c] === -1) { cell.style.background = '#ef4444'; cell.style.borderColor = '#dc2626'; cell.textContent = '💣'; }
            else if (grid[r][c] > 0) {
                cell.textContent = grid[r][c];
                const colors = ['','#3b82f6','#10b981','#ef4444','#8b5cf6','#f59e0b','#ec4899','#f97316','#64748b'];
                cell.style.color = colors[grid[r][c]] || '#fff';
            }
        } else if (flagged[r][c]) {
            cell.style.background = 'rgba(251,191,36,0.2)';
            cell.style.borderColor = '#f59e0b';
            cell.textContent = '🚩';
        }
        cell.addEventListener('click', () => { if (flagMode) toggleFlagMine(r, c); else revealMine(r, c); });
        cell.addEventListener('contextmenu', e => { e.preventDefault(); toggleFlagMine(r, c); });
        gridEl.appendChild(cell);
    }
}

function resetMine() { initMine(); }
function toggleFlag() { flagMode = !flagMode; document.getElementById('flagBtnMine').style.borderColor = flagMode ? '#f59e0b' : 'transparent'; }
function easyMine() { initMine(); }

window.resetMine = resetMine;
window.toggleFlag = toggleFlag;
window.easyMine = easyMine;
initMine();
})();
</script>`;
}

// ============================================
// 🃏 BLACKJACK HTML (Simplified)
// ============================================
function getBlackjackHTML() {
    return `<div style="padding:10px;background:linear-gradient(180deg,#0b1120,#111827);border-radius:15px;border:2px solid #f59e0b;font-family:Arial,sans-serif;color:#fff;max-width:400px;margin:auto;">
<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #1e293b;">
<span style="color:#f59e0b;font-weight:800;">🃏 ZETA MD</span>
<span style="color:#10b981;font-weight:900;">BLACKJACK</span>
</div>
<div style="text-align:center;padding:10px 0;font-size:36px;">🃏</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;text-align:center;background:rgba(255,255,255,0.05);border-radius:10px;padding:8px;">
<div><span style="color:#64748b;font-size:10px;">MONEY</span><br><span id="bjMoney" style="font-size:20px;font-weight:900;color:#10b981;">💰 100</span></div>
<div><span style="color:#64748b;font-size:10px;">BET</span><br><span id="bjBet" style="font-size:20px;font-weight:900;color:#f59e0b;">10</span></div>
<div><span style="color:#64748b;font-size:10px;">RESULT</span><br><span id="bjResult" style="font-size:16px;font-weight:900;color:#94a3b8;">-</span></div>
</div>
<div style="background:rgba(255,255,255,0.04);border-radius:10px;padding:8px;margin:6px 0;">
<div style="color:#94a3b8;font-size:10px;font-weight:700;">👤 YOUR HAND <span id="bjPlayerTotal" style="color:#f59e0b;">0</span></div>
<div id="bjPlayerCards" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;"></div>
</div>
<div style="background:rgba(255,255,255,0.04);border-radius:10px;padding:8px;margin:6px 0;">
<div style="color:#94a3b8;font-size:10px;font-weight:700;">🤖 DEALER <span id="bjDealerTotal" style="color:#f59e0b;">0</span></div>
<div id="bjDealerCards" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;"></div>
</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
<button onclick="bjHit()" style="padding:12px;border:none;border-radius:8px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;">🎯 HIT</button>
<button onclick="bjStand()" style="padding:12px;border:none;border-radius:8px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#fff;font-weight:800;">✋ STAND</button>
<button onclick="bjReset()" style="padding:12px;border:none;border-radius:8px;background:linear-gradient(135deg,#ef4444,#dc2626);color:#fff;font-weight:800;">🔄 NEW</button>
</div>
<div style="text-align:center;margin-top:10px;color:#64748b;font-size:9px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;">Engineered by <span style="color:#f59e0b;">Udhanika</span> ⚡</div>
</div>
<script>
(function() {
const suits = ['♠','♥','♦','♣'];
const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
let deck = [], player = [], dealer = [], money = 100, bet = 10, gameOver = false;

function createDeck() {
    deck = [];
    for (let s of suits) for (let r of ranks) {
        deck.push({rank: r, suit: s, value: r === 'A' ? 11 : ['J','Q','K'].includes(r) ? 10 : parseInt(r)});
    }
    shuffle(deck);
}

function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

function cardValue(cards) {
    let total = 0, aces = 0;
    for (let c of cards) { total += c.value; if (c.rank === 'A') aces++; }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
}

function drawCard() { return deck.pop(); }

function initBJ() {
    createDeck();
    player = [drawCard(), drawCard()];
    dealer = [drawCard(), drawCard()];
    gameOver = false;
    document.getElementById('bjResult').textContent = '-';
    document.getElementById('bjResult').style.color = '#94a3b8';
    renderBJ();
    updateBJStats();
}

function renderBJ() {
    const pEl = document.getElementById('bjPlayerCards');
    const dEl = document.getElementById('bjDealerCards');
    pEl.innerHTML = player.map(c => `<span style="background:#fff;color:#0f1729;padding:4px 8px;border-radius:4px;font-size:12px;font-weight:800;${['♥','♦'].includes(c.suit) ? 'color:#ef4444;' : ''}">${c.rank}${c.suit}</span>`).join('');
    document.getElementById('bjPlayerTotal').textContent = cardValue(player);
    if (gameOver) {
        dEl.innerHTML = dealer.map(c => `<span style="background:#fff;color:#0f1729;padding:4px 8px;border-radius:4px;font-size:12px;font-weight:800;${['♥','♦'].includes(c.suit) ? 'color:#ef4444;' : ''}">${c.rank}${c.suit}</span>`).join('');
        document.getElementById('bjDealerTotal').textContent = cardValue(dealer);
    } else {
        dEl.innerHTML = `<span style="background:#fff;color:#0f1729;padding:4px 8px;border-radius:4px;font-size:12px;font-weight:800;">${dealer[0].rank}${dealer[0].suit}</span><span style="background:#1e293b;color:#64748b;padding:4px 8px;border-radius:4px;font-size:12px;font-weight:800;">?</span>`;
        document.getElementById('bjDealerTotal').textContent = dealer[0].value;
    }
}

function updateBJStats() {
    document.getElementById('bjMoney').textContent = '💰 ' + money;
    document.getElementById('bjBet').textContent = bet;
}

function dealerPlayBJ() {
    while (cardValue(dealer) < 17) { dealer.push(drawCard()); }
    const pTotal = cardValue(player), dTotal = cardValue(dealer);
    let result;
    if (dTotal > 21 || pTotal > dTotal) { result = 'win'; money += bet * 2; }
    else if (pTotal === dTotal) { result = 'draw'; money += bet; }
    else { result = 'lose'; }
    gameOver = true;
    renderBJ();
    const el = document.getElementById('bjResult');
    if (result === 'win') { el.textContent = '🎉 WIN +' + bet; el.style.color = '#10b981'; }
    else if (result === 'draw') { el.textContent = '🤝 PUSH'; el.style.color = '#f59e0b'; }
    else { el.textContent = '😢 LOSE -' + bet; el.style.color = '#ef4444'; }
    if (money < 1) { el.textContent = '💀 OUT OF MONEY!'; el.style.color = '#ef4444'; }
    updateBJStats();
}

function bjHit() {
    if (gameOver) return;
    player.push(drawCard());
    if (cardValue(player) > 21) { gameOver = true; dealerPlayBJ(); }
    else renderBJ();
}

function bjStand() { if (gameOver) return; dealerPlayBJ(); }
function bjReset() { if (money < 1) money = 100; initBJ(); }

window.bjHit = bjHit;
window.bjStand = bjStand;
window.bjReset = bjReset;
initBJ();
})();
</script>`;
}

// ============================================
// ✅ EXPORT
// ============================================
console.log('🎮 All 8 games loaded successfully!');
console.log('📋 Type .games to see all available games');
console.log('⚡ Engineered by Udhanika');