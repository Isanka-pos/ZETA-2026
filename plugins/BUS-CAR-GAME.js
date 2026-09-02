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
    await sendGame(from, conn, reply, 'cargame');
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
    await sendGame(from, conn, reply, 'dartgame');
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
    await sendGame(from, conn, reply, 'matchgame');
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
    await sendGame(from, conn, reply, 'snakegame');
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
    await sendGame(from, conn, reply, 'dicegame');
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
    await sendGame(from, conn, reply, 'rpsgame');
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
    await sendGame(from, conn, reply, 'minesweeper');
});

// ============================================
// 🃏 GAME 8: BLACKJACK (Bonus)
// ============================================
cmd({
    pattern: 'blackjack',
    desc: '🃏 Play Blackjack - Beat the dealer!',
    category: 'fun',
    react: '🃏',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    await sendGame(from, conn, reply, 'blackjack');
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
// 🎮 MAIN GAME SENDER FUNCTION
// ============================================
async function sendGame(from, conn, reply, gameType) {
    try {
        const htmlContent = getGameHTML(gameType);
        if (!htmlContent) {
            await reply('❌ Game not found!');
            return;
        }

        // Try to send interactive message
        try {
            await conn.relayMessage(
                from,
                {
                    messageContextInfo: {
                        deviceListMetadata: {},
                        deviceListMetadataVersion: 2,
                        botMetadata: {
                            messageDisclaimerText: "",
                            botResponseId: "game_" + Date.now()
                        }
                    },
                    botForwardedMessage: {
                        message: {
                            richResponseMessage: {
                                messageType: 1,
                                submessages: [
                                    {
                                        messageType: 2,
                                        messageText: getGameTitle(gameType)
                                    }
                                ],
                                unifiedResponse: {
                                    data: Buffer.from(JSON.stringify({
                                        "response_id": "game_" + Date.now(),
                                        "sections": [
                                            {
                                                "view_model": {
                                                    "primitive": {
                                                        "__typename": "GenAIaeacdsnwHtmlPrimitive",
                                                        "payload": htmlContent,
                                                        "trusted_sources": ["zetsu.tech"]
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
            console.log('⚠️ Interactive game failed, sending fallback:', error.message);
            await reply(`🎮 *${getGameTitle(gameType)}*\n\n${getGameDescription(gameType)}\n\n_Engineered by Udhanika_`);
        }
    } catch (error) {
        console.error('❌ GAME ERROR:', error);
        await reply(`❌ *Error:* ${error.message}`);
    }
}

// ============================================
// 📝 GAME CONFIGURATIONS
// ============================================
function getGameTitle(type) {
    const titles = {
        cargame: '🏎️ Highway Rush',
        dartgame: '🎯 Dart Throw',
        matchgame: '🧩 Memory Match',
        snakegame: '🐍 Classic Snake',
        dicegame: '🎲 Dice Roll',
        rpsgame: '🪨 Rock Paper Scissors',
        minesweeper: '💣 Minesweeper',
        blackjack: '🃏 Blackjack'
    };
    return titles[type] || '🎮 Game';
}

function getGameDescription(type) {
    const descs = {
        cargame: 'Dodge traffic and collect coins! Use LEFT/RIGHT buttons.\n\n🏆 Get the highest score!',
        dartgame: 'Aim and throw darts at the targets! Tap the board to score points.\n\n💡 Power up for bonus points!',
        matchgame: 'Flip cards and find matching pairs! Test your memory.\n\n🧠 Remember where cards are!',
        snakegame: 'Eat food to grow longer! Don\'t hit walls or yourself.\n\n🐍 Classic snake action!',
        dicegame: 'Roll the dice and build your score! How high can you go?\n\n🎲 Lucky roll!',
        rpsgame: 'Choose Rock, Paper, or Scissors! Beat the bot.\n\n🤖 Can you win 5 in a row?',
        minesweeper: 'Reveal safe cells! Don\'t click the mines.\n\n💣 Flag mines to stay safe!',
        blackjack: 'Get 21! Beat the dealer\'s hand.\n\n🃏 Double down for big wins!'
    };
    return descs[type] || 'Enjoy the game!';
}

// ============================================
// 🎨 GET GAME HTML CONTENT
// ============================================
function getGameHTML(type) {
    const games = {
        cargame: getCarGameHTML(),
        dartgame: getDartGameHTML(),
        matchgame: getMatchGameHTML(),
        snakegame: getSnakeGameHTML(),
        dicegame: getDiceGameHTML(),
        rpsgame: getRPSGameHTML(),
        minesweeper: getMinesweeperHTML(),
        blackjack: getBlackjackHTML()
    };
    return games[type] || null;
}

// ============================================
// 🏎️ CAR GAME HTML
// ============================================
function getCarGameHTML() {
    return `<style>
* { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: -apple-system, sans-serif; color: #fff; touch-action: none; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,18,26,0.97), rgba(10,12,18,0.97)); backdrop-filter: blur(16px); border: 2px solid #f59e0b; border-radius: 20px; overflow: hidden; box-shadow: 0 14px 44px rgba(0,0,0,0.75); padding: 14px; }
.title { font-size: 10px; letter-spacing: 1.5px; color: #f59e0b; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot{ width:6px; height:6px; border-radius:50%; background:#10b981; animation: pulse 1.4s infinite; }
@keyframes pulse{ 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #10b981; text-shadow: 0 0 12px rgba(16,185,129,0.5); }
.best-badge { font-size: 10px; color: #94a3b8; }
.stat-row { display:flex; gap:8px; margin-bottom:8px; }
.stat-pill { flex:1; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:5px 8px; text-align:center; }
.stat-pill .lbl{ font-size:8px; letter-spacing:1px; color:#64748b; text-transform:uppercase; font-weight:700; }
.stat-pill .val{ font-size:13px; font-weight:900; color:#fff; }
#game-container { position: relative; width: 100%; height: 350px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; }
canvas { width: 100%; height: 100%; display: block; background: #1a2332; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 14px; font-size: 15px; font-weight: 800; border: none; border-radius: 12px; cursor: pointer; color: #fff; text-align: center; }
.btn-left { background: linear-gradient(135deg, #3b82f6, #2563eb); }
.btn-right { background: linear-gradient(135deg, #ec4899, #db2777); }
.btn:active { transform: scale(0.95); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #f59e0b; }
</style>
<body>
<div class="wrapper">
  <div class="card">
    <div class="header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <div>
        <div class="title"><span class="dot"></span>ZETA MD</div>
        <h2 style="font-size:17px; font-weight:900; color:#fff; margin-top:2px;">Highway Rush 🏎️</h2>
      </div>
      <div style="text-align:right;">
        <div class="score-badge" id="score">0000</div>
        <div class="best-badge" id="best">BEST 0000</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat-pill"><div class="lbl">Speed</div><div class="val" id="speedStat">60</div></div>
      <div class="stat-pill"><div class="lbl">Combo</div><div class="val" id="comboStat">x1</div></div>
      <div class="stat-pill"><div class="lbl">Dodged</div><div class="val" id="dodgeStat">0</div></div>
    </div>
    <div id="game-container"><canvas id="c"></canvas></div>
    <div class="controls">
      <button class="btn btn-left" id="leftBtn">⬅️ LEFT</button>
      <button class="btn btn-right" id="rightBtn">RIGHT ➡️</button>
    </div>
    <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
  </div>
</div>
<script>
(function() {
  var cvs = document.getElementById('c');
  var ctx = cvs.getContext('2d');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var speedStatEl = document.getElementById('speedStat');
  var comboStatEl = document.getElementById('comboStat');
  var dodgeStatEl = document.getElementById('dodgeStat');
  var W = 360, H = 350;
  cvs.width = W; cvs.height = H;
  var ROAD_L = 26, ROAD_R = W - 26;
  var laneCount = 4;
  var laneW = (ROAD_R - ROAD_L) / laneCount;
  var lanes = [];
  for (var li = 0; li < laneCount; li++) lanes.push(ROAD_L + laneW * (li + 0.5));
  var currentLane = 1;
  var targetX = lanes[currentLane];
  var playerX = lanes[currentLane];
  var playerY = H - 72;
  var playerTilt = 0;
  var baseSpeed = 5.2;
  var speed = baseSpeed;
  var roadOffset = 0;
  var score = 0;
  var best = 0;
  var dodged = 0;
  var combo = 1;
  var comboTimer = 0;
  var shake = 0;
  var flashAlpha = 0;
  try { best = parseInt(localStorage.getItem('car_best_v2') || '0', 10) || 0; } catch(e){}
  bestEl.textContent = 'BEST ' + String(best).padStart(4, '0');
  var traffic = [];
  var coins = [];
  var particles = [];
  var trees = [];
  var gameOver = false;
  var frame = 0;
  var CAR_PALETTES = [
    { body: '#ef4444', dark: '#991b1b', light: '#fca5a5' },
    { body: '#3b82f6', dark: '#1e3a8a', light: '#93c5fd' },
    { body: '#10b981', dark: '#065f46', light: '#6ee7b7' },
    { body: '#f59e0b', dark: '#92400e', light: '#fcd34d' },
    { body: '#8b5cf6', dark: '#4c1d95', light: '#c4b5fd' },
    { body: '#ec4899', dark: '#831843', light: '#f9a8d4' }
  ];
  for (var tc = 0; tc < 6; tc++) {
    trees.push({ x: Math.random() * W, y: Math.random() * H, side: Math.random() < 0.5 ? 0 : 1, size: 10 + Math.random() * 8 });
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawCar(cx, cy, w, h, pal, isPlayer, tilt) {
    ctx.save();
    ctx.translate(cx, cy);
    if (tilt) ctx.rotate(tilt);
    ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = '#0b0f17';
    var wheelY = [7, h - 16];
    for (var wi = 0; wi < 2; wi++) {
      roundRect(-3, wheelY[wi], 4, 12, 2); ctx.fill();
      roundRect(w - 1, wheelY[wi], 4, 12, 2); ctx.fill();
    }
    var grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, pal.dark);
    grad.addColorStop(0.5, pal.body);
    grad.addColorStop(1, pal.light);
    ctx.fillStyle = grad;
    roundRect(0, 0, w, h, 6);
    ctx.fill();
    ctx.fillStyle = '#0b0f17';
    roundRect(3, 8, w - 6, h * 0.33, 4);
    ctx.fill();
    ctx.fillStyle = '#93c5fd';
    roundRect(5, 10, w - 10, h * 0.33 - 4, 3);
    ctx.fill();
    ctx.restore();
  }
  function explode(x, y, color) {
    for (var i = 0; i < 20; i++) {
      var angle = Math.random() * Math.PI * 2;
      var spd = 2 + Math.random() * 6;
      particles.push({ x: x, y: y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, color: color, life: 1, size: 2 + Math.random() * 3 });
    }
    shake = 10;
    flashAlpha = 0.45;
  }
  function spawnTraffic() {
    var occupied = {};
    for (var i = 0; i < traffic.length; i++) {
      if (traffic[i].y < 90) occupied[traffic[i].lane] = true;
    }
    var free = [];
    for (var l = 0; l < laneCount; l++) if (!occupied[l]) free.push(l);
    if (free.length === 0) return;
    var laneIdx = free[Math.floor(Math.random() * free.length)];
    var pal = CAR_PALETTES[Math.floor(Math.random() * CAR_PALETTES.length)];
    traffic.push({
      lane: laneIdx,
      x: lanes[laneIdx],
      y: -70,
      w: 26,
      h: 44,
      pal: pal,
      speed: 1.8 + Math.random() * 2.2,
      scored: false
    });
  }
  function spawnCoin() {
    var laneIdx = Math.floor(Math.random() * laneCount);
    coins.push({ x: lanes[laneIdx], y: -30, r: 9, collected: false, spin: 0 });
  }
  function drawBackground() {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0d7a4f';
    ctx.fillRect(0, 0, ROAD_L, H);
    ctx.fillRect(ROAD_R, 0, W - ROAD_R, H);
    ctx.fillStyle = '#263143';
    ctx.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, H);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(ROAD_L, 0, 3, H);
    ctx.fillRect(ROAD_R - 3, 0, 3, H);
    if (!gameOver) roadOffset = (roadOffset + speed) % 44;
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    for (var l = 1; l < laneCount; l++) {
      var lx = ROAD_L + laneW * l;
      for (var y = -44 + roadOffset; y < H; y += 44) {
        ctx.fillRect(lx - 2, y, 4, 22);
      }
    }
  }
  function update() {
    frame++;
    ctx.save();
    if (shake > 0) {
      var sx = (Math.random() - 0.5) * shake;
      var sy = (Math.random() - 0.5) * shake;
      ctx.translate(sx, sy);
      shake *= 0.88;
      if (shake < 0.5) shake = 0;
    }
    ctx.clearRect(-10, -10, W + 20, H + 20);
    drawBackground();
    if (!gameOver) {
      score += 1 + Math.floor(combo / 2);
      scoreEl.textContent = String(score).padStart(4, '0');
      if (score > best) {
        best = score;
        try { localStorage.setItem('car_best_v2', String(best)); } catch(e){}
        bestEl.textContent = 'BEST ' + String(best).padStart(4, '0');
      }
      speed = baseSpeed + Math.min(score / 450, 4.0);
      speedStatEl.textContent = Math.round(speed * 18);
      dodgeStatEl.textContent = dodged;
      comboStatEl.textContent = 'x' + combo;
      if (comboTimer > 0) {
        comboTimer--;
      } else if (combo > 1) {
        combo = 1;
      }
      playerX += (targetX - playerX) * 0.25;
      playerTilt = (targetX - playerX) * 0.004;
      var spawnGap = Math.max(24, 44 - Math.floor(score / 160));
      if (frame % spawnGap === 0) spawnTraffic();
      if (frame % 65 === 0) spawnCoin();
    }
    for (var c = coins.length - 1; c >= 0; c--) {
      var coin = coins[c];
      if (!gameOver) { coin.y += speed; coin.spin += 0.15; }
      var squash = Math.abs(Math.cos(coin.spin));
      ctx.save();
      ctx.translate(coin.x, coin.y);
      ctx.scale(Math.max(0.2, squash), 1);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, coin.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      var cdx = Math.abs(playerX - coin.x);
      var cdy = Math.abs(playerY + 20 - coin.y);
      if (cdx < 20 && cdy < 24 && !coin.collected && !gameOver) {
        coin.collected = true;
        score += 40 * combo;
        combo = Math.min(combo + 1, 9);
        comboTimer = 90;
        explode(coin.x, coin.y, '#fbbf24');
        coins.splice(c, 1);
      } else if (coin.y > H + 20) {
        coins.splice(c, 1);
      }
    }
    for (var i = traffic.length - 1; i >= 0; i--) {
      var t = traffic[i];
      if (!gameOver) {
        t.y += (speed - t.speed);
        if (t.y - t.h / 2 > playerY + 10 && !t.scored) {
          t.scored = true;
          dodged++;
        }
      }
      drawCar(t.x, t.y, t.w, t.h, t.pal, false, 0);
      var dx = Math.abs(playerX - t.x);
      var dy = Math.abs(playerY - t.y);
      if (dx < (t.w + 22) / 2 - 4 && dy < (t.h + 40) / 2 - 6 && !gameOver) {
        gameOver = true;
        explode(playerX, playerY + 20, '#f59e0b');
        explode(t.x, t.y + 20, t.pal.body);
      }
      if (t.y > H + 80) traffic.splice(i, 1);
    }
    if (!gameOver) {
      drawCar(playerX, playerY, 26, 44, { body: '#f59e0b', dark: '#92400e', light: '#fde68a' }, true, playerTilt);
    }
    for (var p = particles.length - 1; p >= 0; p--) {
      var pt = particles[p];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life -= 0.04;
      if (pt.life <= 0) { particles.splice(p, 1); continue; }
      ctx.globalAlpha = Math.max(pt.life, 0);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size || 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (flashAlpha > 0.01) {
      ctx.fillStyle = 'rgba(255,255,255,' + flashAlpha + ')';
      ctx.fillRect(0, 0, W, H);
      flashAlpha *= 0.85;
    }
    if (gameOver) {
      ctx.fillStyle = 'rgba(10, 12, 20, 0.85)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ef4444';
      ctx.font = '900 24px sans-serif';
      ctx.fillText('💥 CRASHED', W / 2, H / 2 - 25);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 14px sans-serif';
      ctx.fillText('Score: ' + score, W / 2, H / 2 - 2);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px sans-serif';
      ctx.fillText('Best: ' + best, W / 2, H / 2 + 18);
    }
    ctx.restore();
    requestAnimationFrame(update);
  }
  function moveLeft() {
    if (gameOver) return;
    if (currentLane > 0) currentLane--;
    targetX = lanes[currentLane];
  }
  function moveRight() {
    if (gameOver) return;
    if (currentLane < lanes.length - 1) currentLane++;
    targetX = lanes[currentLane];
  }
  function restart() {
    score = 0;
    dodged = 0;
    combo = 1;
    comboTimer = 0;
    scoreEl.textContent = '0000';
    traffic = [];
    coins = [];
    particles = [];
    currentLane = 1;
    targetX = lanes[currentLane];
    playerX = lanes[currentLane];
    speed = baseSpeed;
    gameOver = false;
  }
  document.getElementById('leftBtn').addEventListener('click', moveLeft);
  document.getElementById('rightBtn').addEventListener('click', moveRight);
  cvs.addEventListener('click', function(e) {
    e.preventDefault();
    if (gameOver) { restart(); return; }
    var rect = cvs.getBoundingClientRect();
    var clickX = (e.clientX - rect.left) * (W / rect.width);
    if (clickX < W / 2) moveLeft(); else moveRight();
  });
  cvs.addEventListener('touchstart', function(e) {
    e.preventDefault();
    if (gameOver) { restart(); return; }
    var rect = cvs.getBoundingClientRect();
    var touch = e.touches[0];
    var clickX = (touch.clientX - rect.left) * (W / rect.width);
    if (clickX < W / 2) moveLeft(); else moveRight();
  });
  update();
})();
</script>
</body>`;
}

// ============================================
// 🎯 DART GAME HTML
// ============================================
function getDartGameHTML() {
    return `<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
body{background:transparent;font-family:'Segoe UI',Arial,sans-serif;touch-action:none;overflow:hidden;}
.wrapper{max-width:420px;margin:auto;padding:12px;}
.card{background:linear-gradient(145deg,#0b1120,#111827);border:2px solid #f59e0b;border-radius:20px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,0.7);}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;}
.title{color:#f59e0b;font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;}
.score{color:#10b981;font-size:24px;font-weight:900;text-shadow:0 0 20px rgba(16,185,129,0.3);}
#c{width:100%;height:360px;border-radius:16px;background:radial-gradient(ellipse at center,#1a2332,#0f1729);border:2px solid #1e293b;cursor:crosshair;}
.controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:12px;}
.btn{padding:12px;border:none;border-radius:10px;font-weight:800;font-size:13px;color:#fff;cursor:pointer;transition:transform 0.1s;}
.btn:active{transform:scale(0.93);}
.btn-reset{background:linear-gradient(135deg,#ef4444,#dc2626);}
.btn-power{background:linear-gradient(135deg,#f59e0b,#d97706);}
.btn-info{background:linear-gradient(135deg,#3b82f6,#2563eb);}
.footer{text-align:center;margin-top:10px;color:#64748b;font-size:10px;font-weight:700;letter-spacing:0.5px;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;}
.footer span{color:#f59e0b;}
</style>
<body>
<div class="wrapper">
<div class="card">
<div class="header">
<div><div class="title">🎯 ZETA MD</div><div style="color:#94a3b8;font-size:12px;font-weight:700;">Dart Throw</div></div>
<div><div class="score" id="scoreDisplay">0</div><div style="color:#64748b;font-size:9px;text-align:right;">BEST <span id="bestDisplay">0</span></div></div>
</div>
<canvas id="c"></canvas>
<div class="controls">
<button class="btn btn-reset" id="resetBtn">↻ RESET</button>
<button class="btn btn-power" id="powerBtn">⚡ POWER</button>
<button class="btn btn-info" id="infoBtn">📊 STATS</button>
</div>
<div class="footer">Engineered by <span>Udhanika</span> ⚡</div>
</div>
</div>
<script>
(function(){
const c=document.getElementById('c'),ctx=c.getContext('2d');
let W=380,H=360;c.width=W;c.height=H;
let score=0,best=0,power=1,combo=0,total=0,lastHit=0;
try{best=parseInt(localStorage.getItem('dart_best')||'0')}catch(e){}
document.getElementById('bestDisplay').textContent=best;
const targets=[],darts=[],explosions=[];
let gameOver=false,aimX=W/2,aimY=H/2;
function createTarget(){
  const r=18+Math.random()*16;
  const ringColors=['#ef4444','#f59e0b','#3b82f6','#10b981','#8b5cf6','#ec4899'];
  const rings=3+Math.floor(Math.random()*3);
  const points=rings*10;
  targets.push({
    x:50+Math.random()*(W-100), y:40+Math.random()*(H-120),
    r:r, rings:rings, colors:ringColors.slice(0,rings),
    points:points, hit:false, life:1, speedX:(Math.random()-0.5)*0.8, speedY:(Math.random()-0.5)*0.8
  });
}
function spawnExplosion(x,y,color){
  for(let i=0;i<30;i++){const a=Math.random()*Math.PI*2,s=1+Math.random()*5;
  explosions.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,color,life:1,size:2+Math.random()*4});}
}
function throwDart(x,y){
  if(gameOver)return;
  let hit=false;
  for(let t of targets){
    if(t.hit)continue;
    const dx=x-t.x,dy=y-t.y,dist=Math.sqrt(dx*dx+dy*dy);
    if(dist<t.r){
      t.hit=true;hit=true;total++;
      const pts=t.points*power;
      score+=pts;
      if(score>best){best=score;localStorage.setItem('dart_best',String(best));document.getElementById('bestDisplay').textContent=best;}
      spawnExplosion(t.x,t.y,t.colors[0]);
      combo++;lastHit=Date.now();
      document.getElementById('scoreDisplay').textContent=score;
      break;
    }
  }
  if(!hit){combo=0;spawnExplosion(x,y,'#64748b');}
  darts.push({x,y,life:1});
}
function resetGame(){
  targets.length=0;darts.length=0;explosions.length=0;score=0;combo=0;total=0;
  document.getElementById('scoreDisplay').textContent='0';
  gameOver=false;
  for(let i=0;i<5+Math.floor(best/50);i++)createTarget();
}
c.addEventListener('click',e=>{const rect=c.getBoundingClientRect();
const x=(e.clientX-rect.left)*(W/rect.width),y=(e.clientY-rect.top)*(H/rect.height);
throwDart(x,y);});
c.addEventListener('touchstart',e=>{e.preventDefault();const rect=c.getBoundingClientRect();
const t=e.touches[0],x=(t.clientX-rect.left)*(W/rect.width),y=(t.clientY-rect.top)*(H/rect.height);
throwDart(x,y);});
document.getElementById('resetBtn').addEventListener('click',resetGame);
document.getElementById('powerBtn').addEventListener('click',()=>{power=power===1?3:1;});
document.getElementById('infoBtn').addEventListener('click',()=>{alert('🎯 DART STATS\\nScore: '+score+'\\nBest: '+best+'\\nCombo: x'+combo+'\\nPower: x'+power+'\\nTotal Hits: '+total);});
for(let i=0;i<6;i++)createTarget();
function draw(){
ctx.clearRect(0,0,W,H);
ctx.fillStyle='#0f1729';ctx.fillRect(0,0,W,H);
ctx.strokeStyle='rgba(255,255,255,0.04)';
for(let x=0;x<W;x+=30){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
for(let y=0;y<H;y+=30){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
for(let t of targets){
  if(t.hit){t.life-=0.02;if(t.life<=0)continue;}
  t.x+=t.speedX;t.y+=t.speedY;
  if(t.x<t.r||t.x>W-t.r)t.speedX*=-1;
  if(t.y<t.r||t.y>H-t.r)t.speedY*=-1;
  for(let i=t.rings-1;i>=0;i--){
    const ratio=i/t.rings;
    ctx.beginPath();ctx.arc(t.x,t.y,t.r*ratio,0,Math.PI*2);
    ctx.fillStyle=t.colors[i]||'#f59e0b';
    ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.3)';ctx.lineWidth=1.5;ctx.stroke();
  }
  ctx.fillStyle='rgba(255,255,255,0.6)';ctx.font='bold 11px Arial';ctx.textAlign='center';
  ctx.fillText(t.points+'pts',t.x,t.y+4);
}
for(let d of darts){d.life-=0.02;
  ctx.save();ctx.translate(d.x,d.y);
  ctx.fillStyle='#94a3b8';ctx.fillRect(-2,-12,4,12);
  ctx.fillStyle='#f59e0b';ctx.beginPath();ctx.arc(0,-14,5,0,Math.PI*2);ctx.fill();
  ctx.restore();
  if(d.life<=0)darts.splice(darts.indexOf(d),1);
}
for(let e of explosions){
  e.x+=e.vx;e.y+=e.vy;e.life-=0.025;
  ctx.globalAlpha=e.life;ctx.fillStyle=e.color;
  ctx.beginPath();ctx.arc(e.x,e.y,e.size*e.life,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=1;
  if(e.life<=0)explosions.splice(explosions.indexOf(e),1);
}
if(combo>1){ctx.fillStyle='#fbbf24';ctx.font='bold 28px Arial';ctx.textAlign='center';
ctx.fillText('x'+combo,W/2,40);}
ctx.fillStyle='#8b5cf6';ctx.font='bold 12px Arial';ctx.textAlign='left';
ctx.fillText('⚡ x'+power,12,24);
if(targets.every(t=>t.hit)){gameOver=true;
  ctx.fillStyle='rgba(0,0,0,0.6)';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#10b981';ctx.font='bold 32px Arial';ctx.textAlign='center';
  ctx.fillText('🎯 PERFECT!',W/2,H/2-10);
  ctx.fillStyle='#94a3b8';ctx.font='16px Arial';
  ctx.fillText('Tap to continue',W/2,H/2+30);
}
requestAnimationFrame(draw);
}
draw();
setInterval(()=>{
  if(!gameOver && targets.filter(t=>!t.hit).length<4+Math.floor(score/80)){
    createTarget();
  }
},2000);
setInterval(()=>{
  if(Date.now()-lastHit>3000)combo=0;
},500);
})();
</script></body>`;
}

// ============================================
// 🧩 MEMORY MATCH HTML
// ============================================
function getMatchGameHTML() {
    return `<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
body{background:transparent;font-family:'Segoe UI',sans-serif;overflow:hidden;}
.wrapper{max-width:440px;margin:auto;padding:10px;}
.card{background:linear-gradient(145deg,#0b1120,#111827);border:2px solid #f59e0b;border-radius:18px;padding:14px;box-shadow:0 16px 48px rgba(0,0,0,0.7);}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;}
.title{color:#f59e0b;font-size:10px;font-weight:800;letter-spacing:1.5px;}
.score{color:#10b981;font-size:20px;font-weight:900;}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0;}
.cell{aspect-ratio:1;background:linear-gradient(135deg,#1e293b,#0f1729);border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:28px;cursor:pointer;border:2px solid #1e293b;transition:all 0.2s;user-select:none;}
.cell.flipped{background:linear-gradient(135deg,#f59e0b,#d97706);border-color:#f59e0b;transform:scale(0.96);}
.cell.matched{background:linear-gradient(135deg,#10b981,#059669);border-color:#10b981;cursor:default;}
.cell:active{transform:scale(0.92);}
.controls{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;}
.btn{padding:10px;border:none;border-radius:10px;font-weight:800;font-size:13px;color:#fff;cursor:pointer;transition:transform 0.1s;}
.btn:active{transform:scale(0.94);}
.btn-reset{background:linear-gradient(135deg,#ef4444,#dc2626);}
.btn-hint{background:linear-gradient(135deg,#3b82f6,#2563eb);}
.footer{text-align:center;margin-top:8px;color:#64748b;font-size:9px;font-weight:700;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;}
.footer span{color:#f59e0b;}
</style>
<body>
<div class="wrapper"><div class="card">
<div class="header">
<div><div class="title">🧩 ZETA MD</div><div style="color:#94a3b8;font-size:11px;font-weight:700;">Memory Match</div></div>
<div><div class="score" id="scoreDisplay">0</div><div style="color:#64748b;font-size:9px;text-align:right;">MOVES <span id="movesDisplay">0</span></div></div>
</div>
<div class="grid" id="grid"></div>
<div class="controls">
<button class="btn btn-reset" id="resetBtn">🔄 NEW GAME</button>
<button class="btn btn-hint" id="hintBtn">💡 HINT</button>
</div>
<div class="footer">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
(function(){
const emojis=['🚗','🏎️','🚀','✈️','🚁','🛸','🚲','🏍️'];
let cards=[],flipped=[],matched=[],moves=0,score=0,lock=false,timeout=null;
const grid=document.getElementById('grid'),scoreEl=document.getElementById('scoreDisplay'),movesEl=document.getElementById('movesDisplay');
function shuffle(arr){for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
function initGame(){
  const deck=[...emojis,...emojis];
  cards=shuffle(deck).map((emoji,i)=>({id:i,emoji,flipped:false,matched:false}));
  flipped=[];matched=[];moves=0;score=0;lock=false;
  if(timeout)clearTimeout(timeout);
  render();updateStats();
}
function render(){
  grid.innerHTML=cards.map((c,i)=>`<div class="cell ${c.flipped?'flipped':''} ${c.matched?'matched':''}" data-idx="${i}">${c.flipped||c.matched?c.emoji:'❓'}</div>`).join('');
  document.querySelectorAll('.cell').forEach(el=>{
    el.addEventListener('click',()=>handleClick(parseInt(el.dataset.idx)));
    el.addEventListener('touchend',e=>{e.preventDefault();handleClick(parseInt(el.dataset.idx));});
  });
}
function updateStats(){scoreEl.textContent=score;movesEl.textContent=moves;}
function handleClick(idx){
  if(lock)return;
  const card=cards[idx];
  if(card.flipped||card.matched)return;
  if(flipped.length===2)return;
  card.flipped=true;flipped.push(idx);render();
  if(flipped.length===2){
    lock=true;moves++;updateStats();
    const [i1,i2]=flipped;
    if(cards[i1].emoji===cards[i2].emoji){
      cards[i1].matched=cards[i2].matched=true;
      score+=10+Math.max(0,10-moves*0.5);
      updateStats();
      flipped=[];lock=false;render();
      if(cards.every(c=>c.matched)){
        setTimeout(()=>{alert('🎉 PERFECT! Score: '+score);},300);
      }
    }else{
      timeout=setTimeout(()=>{
        cards[i1].flipped=cards[i2].flipped=false;
        flipped=[];lock=false;render();
      },800);
    }
  }
}
document.getElementById('resetBtn').addEventListener('click',initGame);
document.getElementById('hintBtn').addEventListener('click',()=>{
  const unmatched=cards.filter(c=>!c.matched&&!c.flipped);
  if(unmatched.length>=2){
    const pair=unmatched.filter(c=>c.emoji===unmatched[0].emoji);
    if(pair.length>=2){pair.forEach(c=>c.flipped=true);render();
    setTimeout(()=>{pair.forEach(c=>c.flipped=false);render();},600);}
  }
});
initGame();
})();
</script></body>`;
}

// ============================================
// 🐍 SNAKE GAME HTML
// ============================================
function getSnakeGameHTML() {
    return `<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
body{background:transparent;font-family:'Segoe UI',sans-serif;overflow:hidden;}
.wrapper{max-width:420px;margin:auto;padding:10px;}
.card{background:linear-gradient(145deg,#0b1120,#111827);border:2px solid #f59e0b;border-radius:18px;padding:14px;box-shadow:0 16px 48px rgba(0,0,0,0.7);}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;}
.title{color:#f59e0b;font-size:10px;font-weight:800;letter-spacing:1.5px;}
.score{color:#10b981;font-size:22px;font-weight:900;}
#c{width:100%;height:360px;border-radius:14px;background:#0f1729;border:2px solid #1e293b;display:block;touch-action:none;}
.controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:10px;}
.btn{padding:12px;border:none;border-radius:10px;font-weight:800;font-size:14px;color:#fff;cursor:pointer;transition:transform 0.1s;}
.btn:active{transform:scale(0.92);}
.btn-up{background:linear-gradient(135deg,#3b82f6,#2563eb);}
.btn-down{background:linear-gradient(135deg,#8b5cf6,#7c3aed);}
.btn-reset{background:linear-gradient(135deg,#ef4444,#dc2626);}
.footer{text-align:center;margin-top:8px;color:#64748b;font-size:9px;font-weight:700;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;}
.footer span{color:#f59e0b;}
</style>
<body>
<div class="wrapper"><div class="card">
<div class="header">
<div><div class="title">🐍 ZETA MD</div><div style="color:#94a3b8;font-size:11px;font-weight:700;">Snake</div></div>
<div><div class="score" id="scoreDisplay">0</div><div style="color:#64748b;font-size:9px;text-align:right;">BEST <span id="bestDisplay">0</span></div></div>
</div>
<canvas id="c"></canvas>
<div class="controls">
<button class="btn btn-up" id="upBtn">⬆</button>
<button class="btn btn-down" id="downBtn">⬇</button>
<button class="btn btn-reset" id="resetBtn">↻</button>
</div>
<div class="footer">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
(function(){
const c=document.getElementById('c'),ctx=c.getContext('2d');
let W=380,H=360;c.width=W;c.height=H;
const SIZE=20,COLS=Math.floor(W/SIZE),ROWS=Math.floor(H/SIZE);
let snake=[{x:5,y:5}],dir={x:1,y:0},nextDir={x:1,y:0},food={x:10,y:5},score=0,best=0,gameOver=false,speed=150;
try{best=parseInt(localStorage.getItem('snake_best')||'0')}catch(e){}
document.getElementById('bestDisplay').textContent=best;
function spawnFood(){
  let pos;
  do{pos={x:Math.floor(Math.random()*COLS),y:Math.floor(Math.random()*ROWS)};}
  while(snake.some(s=>s.x===pos.x&&s.y===pos.y));
  food=pos;
}
function reset(){
  snake=[{x:5,y:5}];dir={x:1,y:0};nextDir={x:1,y:0};score=0;gameOver=false;speed=150;
  spawnFood();document.getElementById('scoreDisplay').textContent='0';
}
function move(){
  if(gameOver)return;
  dir={...nextDir};
  const head={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
  if(head.x<0||head.x>=COLS||head.y<0||head.y>=ROWS||snake.some(s=>s.x===head.x&&s.y===head.y)){
    gameOver=true;return;
  }
  snake.unshift(head);
  if(head.x===food.x&&head.y===food.y){
    score++;speed=Math.max(80,150-score*2);
    if(score>best){best=score;localStorage.setItem('snake_best',String(best));document.getElementById('bestDisplay').textContent=best;}
    document.getElementById('scoreDisplay').textContent=score;
    spawnFood();
  }else{snake.pop();}
}
function draw(){
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#0f1729';ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='rgba(255,255,255,0.04)';
  for(let x=0;x<W;x+=SIZE){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  for(let y=0;y<H;y+=SIZE){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  snake.forEach((s,i)=>{
    const ratio=i/snake.length;
    ctx.fillStyle=i===0?'#10b981':`rgb(${Math.floor(16+ratio*200)},${Math.floor(185-ratio*150)},${Math.floor(129-ratio*100)})`;
    ctx.shadowColor='rgba(16,185,129,0.3)';ctx.shadowBlur=8;
    ctx.fillRect(s.x*SIZE+2,s.y*SIZE+2,SIZE-4,SIZE-4);
    ctx.shadowBlur=0;
  });
  ctx.fillStyle='#ef4444';ctx.shadowColor='rgba(239,68,68,0.5)';ctx.shadowBlur=16;
  ctx.beginPath();ctx.arc(food.x*SIZE+SIZE/2,food.y*SIZE+SIZE/2,SIZE/2-2,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=0;
  if(gameOver){
    ctx.fillStyle='rgba(0,0,0,0.7)';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#ef4444';ctx.font='bold 28px Arial';ctx.textAlign='center';
    ctx.fillText('💀 GAME OVER',W/2,H/2-10);
    ctx.fillStyle='#94a3b8';ctx.font='14px Arial';
    ctx.fillText('Score: '+score+' | Best: '+best,W/2,H/2+30);
  }
}
document.getElementById('upBtn').addEventListener('click',()=>{if(dir.y!==1)nextDir={x:0,y:-1};});
document.getElementById('downBtn').addEventListener('click',()=>{if(dir.y!==-1)nextDir={x:0,y:1};});
document.getElementById('resetBtn').addEventListener('click',reset);
let startX=0,startY=0;
c.addEventListener('touchstart',e=>{const t=e.touches[0];startX=t.clientX;startY=t.clientY;});
c.addEventListener('touchmove',e=>{e.preventDefault();const t=e.touches[0],dx=t.clientX-startX,dy=t.clientY-startY;
if(Math.abs(dx)>30||Math.abs(dy)>30){
  if(Math.abs(dx)>Math.abs(dy)){nextDir=dx>0?{x:1,y:0}:{x:-1,y:0};}
  else{nextDir=dy>0?{x:0,y:1}:{x:0,y:-1};}
  startX=t.clientX;startY=t.clientY;
}});
reset();
let lastTime=0;
function loop(time){
  if(time-lastTime>speed){move();draw();lastTime=time;}
  requestAnimationFrame(loop);
}
loop(0);
})();
</script></body>`;
}

// ============================================
// 🎲 DICE GAME HTML
// ============================================
function getDiceGameHTML() {
    return `<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
body{background:transparent;font-family:'Segoe UI',sans-serif;overflow:hidden;}
.wrapper{max-width:420px;margin:auto;padding:10px;}
.card{background:linear-gradient(145deg,#0b1120,#111827);border:2px solid #f59e0b;border-radius:18px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,0.7);}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;}
.title{color:#f59e0b;font-size:10px;font-weight:800;letter-spacing:1.5px;}
.score{color:#10b981;font-size:24px;font-weight:900;}
.dice-container{display:flex;justify-content:center;gap:20px;padding:20px 0;}
.dice{width:80px;height:80px;background:linear-gradient(145deg,#fff,#e2e8f0);border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:48px;font-weight:900;color:#0f1729;box-shadow:0 8px 24px rgba(0,0,0,0.4);transition:transform 0.3s;}
.dice.rolling{animation:roll 0.5s ease;}
@keyframes roll{0%{transform:rotate(0deg) scale(1);}50%{transform:rotate(180deg) scale(1.2);}100%{transform:rotate(360deg) scale(1);}}
.controls{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;}
.btn{padding:14px;border:none;border-radius:10px;font-weight:800;font-size:15px;color:#fff;cursor:pointer;transition:transform 0.1s;}
.btn:active{transform:scale(0.93);}
.btn-roll{background:linear-gradient(135deg,#f59e0b,#d97706);}
.btn-reset{background:linear-gradient(135deg,#3b82f6,#2563eb);}
.footer{text-align:center;margin-top:8px;color:#64748b;font-size:9px;font-weight:700;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;}
.footer span{color:#f59e0b;}
.history{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px;}
.history span{background:rgba(255,255,255,0.08);padding:4px 10px;border-radius:6px;font-size:12px;font-weight:700;color:#94a3b8;}
</style>
<body>
<div class="wrapper"><div class="card">
<div class="header">
<div><div class="title">🎲 ZETA MD</div><div style="color:#94a3b8;font-size:11px;font-weight:700;">Dice Roll</div></div>
<div><div class="score" id="scoreDisplay">0</div><div style="color:#64748b;font-size:9px;text-align:right;">BEST <span id="bestDisplay">0</span></div></div>
</div>
<div class="dice-container">
<div class="dice" id="dice1"><span id="diceValue1" style="font-size:48px;">⚀</span></div>
</div>
<div style="text-align:center;color:#94a3b8;font-size:13px;font-weight:700;">
Total: <span id="totalDisplay" style="color:#f59e0b;font-size:20px;">0</span>
</div>
<div class="history" id="history"></div>
<div class="controls">
<button class="btn btn-roll" id="rollBtn">🎲 ROLL</button>
<button class="btn btn-reset" id="resetBtn">🔄 RESET</button>
</div>
<div class="footer">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
(function(){
const diceValues=['⚀','⚁','⚂','⚃','⚄','⚅'];
let currentValue=1,total=0,best=0,rolls=0,history=[];
try{best=parseInt(localStorage.getItem('dice_best')||'0')}catch(e){}
document.getElementById('bestDisplay').textContent=best;
const dice1=document.getElementById('dice1'),val1=document.getElementById('diceValue1');
const totalEl=document.getElementById('totalDisplay'),scoreEl=document.getElementById('scoreDisplay'),histEl=document.getElementById('history');
function updateDisplay(){scoreEl.textContent=total;totalEl.textContent=total;}
function addHistory(val){
  history.push(val);
  if(history.length>12)history.shift();
  histEl.innerHTML=history.map(v=>`<span>${diceValues[v-1]}</span>`).join('');
}
function roll(){
  dice1.classList.remove('rolling');
  void dice1.offsetWidth;
  dice1.classList.add('rolling');
  const val=1+Math.floor(Math.random()*6);
  currentValue=val;
  val1.textContent=diceValues[val-1];
  total+=val;rolls++;
  if(total>best){best=total;localStorage.setItem('dice_best',String(best));document.getElementById('bestDisplay').textContent=best;}
  addHistory(val);
  updateDisplay();
}
function reset(){total=0;rolls=0;history=[];updateDisplay();histEl.innerHTML='';}
document.getElementById('rollBtn').addEventListener('click',roll);
document.getElementById('resetBtn').addEventListener('click',reset);
updateDisplay();
})();
</script></body>`;
}

// ============================================
// 🪨 ROCK PAPER SCISSORS HTML
// ============================================
function getRPSGameHTML() {
    return `<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
body{background:transparent;font-family:'Segoe UI',sans-serif;overflow:hidden;}
.wrapper{max-width:420px;margin:auto;padding:10px;}
.card{background:linear-gradient(145deg,#0b1120,#111827);border:2px solid #f59e0b;border-radius:18px;padding:16px;box-shadow:0 16px 48px rgba(0,0,0,0.7);}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;}
.title{color:#f59e0b;font-size:10px;font-weight:800;letter-spacing:1.5px;}
.score{color:#10b981;font-size:22px;font-weight:900;}
.choices{display:flex;justify-content:center;gap:16px;padding:16px 0;}
.choice-btn{width:72px;height:72px;border-radius:50%;border:3px solid #1e293b;background:linear-gradient(135deg,#1e293b,#0f1729);font-size:32px;cursor:pointer;transition:all 0.2s;color:#fff;display:flex;align-items:center;justify-content:center;}
.choice-btn:active{transform:scale(0.88);border-color:#f59e0b;}
.choice-btn.selected{border-color:#f59e0b;background:linear-gradient(135deg,#f59e0b,#d97706);}
.result-box{text-align:center;padding:12px;background:rgba(255,255,255,0.04);border-radius:12px;margin:8px 0;}
.result-text{font-size:20px;font-weight:900;}
.win{color:#10b981;} .lose{color:#ef4444;} .draw{color:#f59e0b;}
.controls{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;}
.btn{padding:12px;border:none;border-radius:10px;font-weight:800;font-size:13px;color:#fff;cursor:pointer;transition:transform 0.1s;}
.btn:active{transform:scale(0.93);}
.btn-reset{background:linear-gradient(135deg,#3b82f6,#2563eb);}
.btn-auto{background:linear-gradient(135deg,#8b5cf6,#7c3aed);}
.footer{text-align:center;margin-top:8px;color:#64748b;font-size:9px;font-weight:700;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;}
.footer span{color:#f59e0b;}
.stats{display:flex;justify-content:center;gap:20px;font-size:12px;font-weight:700;color:#94a3b8;margin:6px 0;}
.stats span{color:#fff;}
</style>
<body>
<div class="wrapper"><div class="card">
<div class="header">
<div><div class="title">🪨 ZETA MD</div><div style="color:#94a3b8;font-size:11px;font-weight:700;">Rock Paper Scissors</div></div>
<div><div class="score" id="scoreDisplay">0</div><div style="color:#64748b;font-size:9px;text-align:right;">W <span id="winsDisplay">0</span> L <span id="lossesDisplay">0</span></div></div>
</div>
<div class="stats">🏆 <span id="streakDisplay">0</span> win streak</div>
<div class="choices">
<button class="choice-btn" data-choice="0">🪨</button>
<button class="choice-btn" data-choice="1">📄</button>
<button class="choice-btn" data-choice="2">✂️</button>
</div>
<div class="result-box"><div class="result-text" id="resultDisplay">Choose your move!</div>
<div style="color:#94a3b8;font-size:13px;">You: <span id="youDisplay">-</span> | Bot: <span id="botDisplay">-</span></div>
</div>
<div class="controls">
<button class="btn btn-reset" id="resetBtn">🔄 RESET</button>
<button class="btn btn-auto" id="autoBtn">🤖 AUTO PLAY</button>
</div>
<div class="footer">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
(function(){
const emojis=['🪨','📄','✂️'];
let score=0,wins=0,losses=0,streak=0,autoTimer=null;
const resultEl=document.getElementById('resultDisplay'),scoreEl=document.getElementById('scoreDisplay');
const winsEl=document.getElementById('winsDisplay'),lossesEl=document.getElementById('lossesDisplay');
const streakEl=document.getElementById('streakDisplay'),youEl=document.getElementById('youDisplay'),botEl=document.getElementById('botDisplay');
function play(playerChoice){
  const botChoice=Math.floor(Math.random()*3);
  youEl.textContent=emojis[playerChoice];
  botEl.textContent=emojis[botChoice];
  let result;
  if(playerChoice===botChoice){result='draw';}
  else if((playerChoice===0&&botChoice===2)||(playerChoice===1&&botChoice===0)||(playerChoice===2&&botChoice===1)){
    result='win';wins++;score+=10;streak++;
  }else{result='lose';losses++;score=Math.max(0,score-5);streak=0;}
  if(score>1000)score=1000;
  resultEl.textContent=result==='win'?'🎉 YOU WIN!':result==='lose'?'😢 YOU LOSE':'🤝 DRAW';
  resultEl.className='result-text '+(result==='win'?'win':result==='lose'?'lose':'draw');
  updateStats();
}
function updateStats(){
  scoreEl.textContent=score;
  winsEl.textContent=wins;
  lossesEl.textContent=losses;
  streakEl.textContent=streak;
}
function resetGame(){score=0;wins=0;losses=0;streak=0;youEl.textContent='-';botEl.textContent='-';
resultEl.textContent='Choose your move!';resultEl.className='result-text';updateStats();
if(autoTimer){clearInterval(autoTimer);autoTimer=null;}
}
document.querySelectorAll('.choice-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const choice=parseInt(btn.dataset.choice);
    document.querySelectorAll('.choice-btn').forEach(b=>b.classList.remove('selected'));
    btn.classList.add('selected');
    play(choice);
  });
});
document.getElementById('resetBtn').addEventListener('click',resetGame);
document.getElementById('autoBtn').addEventListener('click',()=>{
  if(autoTimer){clearInterval(autoTimer);autoTimer=null;return;}
  autoTimer=setInterval(()=>{
    const choice=Math.floor(Math.random()*3);
    document.querySelectorAll('.choice-btn').forEach((b,i)=>b.classList.toggle('selected',i===choice));
    play(choice);
  },800);
});
updateStats();
})();
</script></body>`;
}

// ============================================
// 💣 MINESWEEPER HTML
// ============================================
function getMinesweeperHTML() {
    return `<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
body{background:transparent;font-family:'Segoe UI',sans-serif;overflow:hidden;}
.wrapper{max-width:420px;margin:auto;padding:10px;}
.card{background:linear-gradient(145deg,#0b1120,#111827);border:2px solid #f59e0b;border-radius:18px;padding:14px;box-shadow:0 16px 48px rgba(0,0,0,0.7);}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;}
.title{color:#f59e0b;font-size:10px;font-weight:800;letter-spacing:1.5px;}
.score{color:#10b981;font-size:20px;font-weight:900;}
.grid{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;margin:8px 0;}
.cell{aspect-ratio:1;border-radius:6px;border:2px solid #1e293b;background:linear-gradient(135deg,#1e293b,#0f1729);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;cursor:pointer;color:#fff;transition:all 0.15s;user-select:none;}
.cell:active{transform:scale(0.92);}
.cell.revealed{background:rgba(255,255,255,0.06);border-color:#334155;cursor:default;}
.cell.mine{background:#ef4444;border-color:#dc2626;}
.cell.flag{background:rgba(251,191,36,0.2);border-color:#f59e0b;}
.controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px;}
.btn{padding:10px;border:none;border-radius:8px;font-weight:800;font-size:12px;color:#fff;cursor:pointer;transition:transform 0.1s;}
.btn:active{transform:scale(0.93);}
.btn-reset{background:linear-gradient(135deg,#ef4444,#dc2626);}
.btn-flag{background:linear-gradient(135deg,#f59e0b,#d97706);}
.btn-easy{background:linear-gradient(135deg,#10b981,#059669);}
.footer{text-align:center;margin-top:6px;color:#64748b;font-size:8px;font-weight:700;border-top:1px dashed rgba(255,255,255,0.08);padding-top:6px;}
.footer span{color:#f59e0b;}
</style>
<body>
<div class="wrapper"><div class="card">
<div class="header">
<div><div class="title">💣 ZETA MD</div><div style="color:#94a3b8;font-size:10px;font-weight:700;">Minesweeper</div></div>
<div><div class="score" id="scoreDisplay">0</div><div style="color:#64748b;font-size:8px;text-align:right;">🚩 <span id="flagDisplay">0</span>/<span id="mineDisplay">0</span></div></div>
</div>
<div class="grid" id="grid"></div>
<div class="controls">
<button class="btn btn-reset" id="resetBtn">🔄 NEW</button>
<button class="btn btn-flag" id="flagBtn">🚩 FLAG</button>
<button class="btn btn-easy" id="easyBtn">😊 EASY</button>
</div>
<div class="footer">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
(function(){
const ROWS=8,COLS=8,MINE_COUNT=10;
let grid=[],revealed=[],flagged=[],gameOver=false,flagMode=false,firstClick=true;
const gridEl=document.getElementById('grid'),scoreEl=document.getElementById('scoreDisplay');
const flagDisplay=document.getElementById('flagDisplay'),mineDisplay=document.getElementById('mineDisplay');
function initGame(){
  grid=[];revealed=[];flagged=[];gameOver=false;firstClick=true;flagMode=false;
  for(let r=0;r<ROWS;r++){grid[r]=[];revealed[r]=[];flagged[r]=[];
    for(let c=0;c<COLS;c++){grid[r][c]=0;revealed[r][c]=false;flagged[r][c]=false;}}
  render();updateStats();
}
function placeMines(safeR,safeC){
  let placed=0;
  while(placed<MINE_COUNT){
    const r=Math.floor(Math.random()*ROWS),c=Math.floor(Math.random()*COLS);
    if(grid[r][c]===-1||(Math.abs(r-safeR)<=1&&Math.abs(c-safeC)<=1))continue;
    grid[r][c]=-1;placed++;
  }
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(grid[r][c]===-1)continue;
    let count=0;
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      const nr=r+dr,nc=c+dc;
      if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&grid[nr][nc]===-1)count++;
    }
    grid[r][c]=count;
  }
}
function revealCell(r,c){
  if(gameOver||revealed[r][c]||flagged[r][c])return;
  if(firstClick){placeMines(r,c);firstClick=false;}
  if(grid[r][c]===-1){gameOver=true;revealAll();render();return;}
  revealed[r][c]=true;
  if(grid[r][c]===0){
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
      const nr=r+dr,nc=c+dc;
      if(nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&!revealed[nr][nc])revealCell(nr,nc);
    }
  }
  render();updateStats();
  checkWin();
}
function toggleFlag(r,c){
  if(gameOver||revealed[r][c])return;
  flagged[r][c]=!flagged[r][c];
  render();updateStats();
}
function revealAll(){
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)revealed[r][c]=true;
}
function checkWin(){
  let revealedCount=0,totalSafe=ROWS*COLS-MINE_COUNT;
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(revealed[r][c])revealedCount++;
  if(revealedCount===totalSafe){gameOver=true;render();setTimeout(()=>alert('🎉 YOU WIN!'),300);}
}
function updateStats(){
  let flags=0;for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(flagged[r][c])flags++;
  flagDisplay.textContent=flags;mineDisplay.textContent=MINE_COUNT;
  let score=0;for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(revealed[r][c]&&grid[r][c]>=0)score++;
  scoreEl.textContent=score;
}
function render(){
  gridEl.innerHTML='';
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    const cell=document.createElement('div');
    cell.className='cell';
    if(revealed[r][c]){
      cell.classList.add('revealed');
      if(grid[r][c]===-1){cell.classList.add('mine');cell.textContent='💣';}
      else if(grid[r][c]>0){cell.textContent=grid[r][c];
        const colors=['','#3b82f6','#10b981','#ef4444','#8b5cf6','#f59e0b','#ec4899','#f97316','#64748b'];
        cell.style.color=colors[grid[r][c]]||'#fff';}
    }else if(flagged[r][c]){cell.classList.add('flag');cell.textContent='🚩';}
    cell.addEventListener('click',()=>{if(flagMode)toggleFlag(r,c);else revealCell(r,c);});
    cell.addEventListener('contextmenu',e=>{e.preventDefault();toggleFlag(r,c);});
    gridEl.appendChild(cell);
  }
}
document.getElementById('resetBtn').addEventListener('click',initGame);
document.getElementById('flagBtn').addEventListener('click',()=>{flagMode=!flagMode;document.getElementById('flagBtn').style.borderColor=flagMode?'#f59e0b':'transparent';});
document.getElementById('easyBtn').addEventListener('click',()=>{initGame();});
initGame();
})();
</script></body>`;
}

// ============================================
// 🃏 BLACKJACK HTML
// ============================================
function getBlackjackHTML() {
    return `<style>
*{margin:0;padding:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent;}
body{background:transparent;font-family:'Segoe UI',sans-serif;overflow:hidden;}
.wrapper{max-width:420px;margin:auto;padding:10px;}
.card{background:linear-gradient(145deg,#0b1120,#111827);border:2px solid #f59e0b;border-radius:18px;padding:14px;box-shadow:0 16px 48px rgba(0,0,0,0.7);}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;}
.title{color:#f59e0b;font-size:10px;font-weight:800;letter-spacing:1.5px;}
.score{color:#10b981;font-size:20px;font-weight:900;}
.hand{background:rgba(255,255,255,0.04);border-radius:10px;padding:10px;margin:6px 0;}
.hand-label{color:#94a3b8;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;}
.hand-cards{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;}
.hand-card{background:#fff;color:#0f1729;padding:6px 10px;border-radius:6px;font-size:13px;font-weight:800;min-width:32px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,0.3);}
.hand-card.red{color:#ef4444;}
.hand-total{color:#f59e0b;font-size:16px;font-weight:900;margin-left:8px;}
.controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:10px;}
.btn{padding:12px;border:none;border-radius:8px;font-weight:800;font-size:13px;color:#fff;cursor:pointer;transition:transform 0.1s;}
.btn:active{transform:scale(0.93);}
.btn-hit{background:linear-gradient(135deg,#10b981,#059669);}
.btn-stand{background:linear-gradient(135deg,#3b82f6,#2563eb);}
.btn-reset{background:linear-gradient(135deg,#ef4444,#dc2626);}
.footer{text-align:center;margin-top:8px;color:#64748b;font-size:9px;font-weight:700;border-top:1px dashed rgba(255,255,255,0.08);padding-top:8px;}
.footer span{color:#f59e0b;}
.result{text-align:center;font-size:20px;font-weight:900;padding:8px;}
.win{color:#10b981;} .lose{color:#ef4444;} .draw{color:#f59e0b;}
</style>
<body>
<div class="wrapper"><div class="card">
<div class="header">
<div><div class="title">🃏 ZETA MD</div><div style="color:#94a3b8;font-size:11px;font-weight:700;">Blackjack</div></div>
<div><div class="score" id="scoreDisplay">💰 100</div></div>
</div>
<div class="hand"><div class="hand-label">👤 Your Hand <span class="hand-total" id="playerTotal">0</span></div>
<div class="hand-cards" id="playerCards"></div></div>
<div class="hand"><div class="hand-label">🤖 Dealer <span class="hand-total" id="dealerTotal">0</span></div>
<div class="hand-cards" id="dealerCards"></div></div>
<div id="resultDisplay" class="result"></div>
<div class="controls">
<button class="btn btn-hit" id="hitBtn">🎯 HIT</button>
<button class="btn btn-stand" id="standBtn">✋ STAND</button>
<button class="btn btn-reset" id="resetBtn">🔄 NEW</button>
</div>
<div class="footer">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
(function(){
const suits=['♠','♥','♦','♣'];
const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
let deck=[],player=[],dealer=[],money=100,bet=10,gameOver=false;
function createDeck(){
  deck=[];for(let s of suits)for(let r of ranks){deck.push({rank:r,suit:s,value:r==='A'?11:['J','Q','K'].includes(r)?10:parseInt(r)});}
  shuffle(deck);
}
function shuffle(arr){for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
function cardValue(cards){let total=0,aces=0;
for(let c of cards){total+=c.value;if(c.rank==='A')aces++;}
while(total>21&&aces>0){total-=10;aces--;}return total;}
function drawCard(){return deck.pop();}
function initGame(){
  createDeck();player=[drawCard(),drawCard()];dealer=[drawCard(),drawCard()];gameOver=false;
  document.getElementById('resultDisplay').textContent='';document.getElementById('resultDisplay').className='result';
  render();updateStats();
}
function render(){
  const pEl=document.getElementById('playerCards'),dEl=document.getElementById('dealerCards');
  pEl.innerHTML=player.map(c=>`<span class="hand-card ${['♥','♦'].includes(c.suit)?'red':''}">${c.rank}${c.suit}</span>`).join('');
  const pTotal=cardValue(player);document.getElementById('playerTotal').textContent=pTotal;
  if(gameOver){
    dEl.innerHTML=dealer.map(c=>`<span class="hand-card ${['♥','♦'].includes(c.suit)?'red':''}">${c.rank}${c.suit}</span>`).join('');
    document.getElementById('dealerTotal').textContent=cardValue(dealer);
  }else{
    dEl.innerHTML='<span class="hand-card">'+dealer[0].rank+dealer[0].suit+'</span><span class="hand-card" style="background:#1e293b;color:#64748b;">?</span>';
    document.getElementById('dealerTotal').textContent=dealer[0].value;
  }
}
function updateStats(){document.getElementById('scoreDisplay').textContent='💰 '+money;}
function dealerPlay(){
  while(cardValue(dealer)<17){dealer.push(drawCard());}
  const pTotal=cardValue(player),dTotal=cardValue(dealer);
  let result;
  if(dTotal>21||pTotal>dTotal){result='win';money+=bet*2;}else if(pTotal===dTotal){result='draw';money+=bet;}else{result='lose';}
  gameOver=true;render();
  const el=document.getElementById('resultDisplay');
  if(result==='win'){el.textContent='🎉 YOU WIN +'+bet;el.className='result win';}
  else if(result==='draw'){el.textContent='🤝 PUSH';el.className='result draw';}
  else{el.textContent='😢 YOU LOSE -'+bet;el.className='result lose';}
  if(money<1){el.textContent='💀 GAME OVER - Out of money!';el.className='result lose';}
  updateStats();
}
function hit(){if(gameOver)return;
  player.push(drawCard());
  if(cardValue(player)>21){gameOver=true;dealerPlay();}
  else render();
}
function stand(){if(gameOver)return;dealerPlay();}
document.getElementById('hitBtn').addEventListener('click',hit);
document.getElementById('standBtn').addEventListener('click',stand);
document.getElementById('resetBtn').addEventListener('click',()=>{if(money<1)money=100;initGame();});
initGame();
})();
</script></body>`;
}

// ============================================
// 📋 EXPORT
// ============================================
console.log('🎮 All games loaded successfully!');
console.log('📋 Type .games to see all available games');
console.log('⚡ Engineered by Udhanika');