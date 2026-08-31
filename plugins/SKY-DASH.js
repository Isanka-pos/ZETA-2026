// plugins/skydash.js

const { cmd } = require('../command');
const config = require('../config');

// ============================================
// 📝 COMMAND: .SKYDASH
// ============================================
cmd({
    pattern: 'skydash',
    desc: 'Play Sky Dash endless runner game',
    category: 'fun',
    react: '🏃',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        // Simple game message first (fallback)
        const gameMessage = `🏃 *SKY DASH GAME*

🎮 *How to Play:*
• Tap JUMP to leap over obstacles
• Tap SLIDE to duck under bars
• Collect stars ⭐ for bonus points
• Survive as long as you can! 🏆

📊 *Features:*
• Real-time scoring
• Combo multiplier
• Speed increases over time
• Best score saved

⚡ *Engineered by Udhanika*

💡 *Note:* Game requires WhatsApp web or latest version`;

        // Try to send interactive game
        try {
            const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; touch-action: none; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,18,26,0.97), rgba(10,12,18,0.97)); backdrop-filter: blur(16px); border: 2px solid #38bdf8; border-radius: 20px; overflow: hidden; box-shadow: 0 14px 44px rgba(0,0,0,0.75); padding: 14px; }
.title { font-size: 10px; letter-spacing: 1.5px; color: #38bdf8; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot{ width:6px; height:6px; border-radius:50%; background:#10b981; animation: pulse 1.4s infinite; }
@keyframes pulse{ 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #10b981; text-shadow: 0 0 12px rgba(16,185,129,0.5); }
.best-badge { font-size: 10px; color: #94a3b8; }
.stat-row { display:flex; gap:8px; margin-bottom:8px; }
.stat-pill { flex:1; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:5px 8px; text-align:center; }
.stat-pill .lbl{ font-size:8px; letter-spacing:1px; color:#64748b; text-transform:uppercase; font-weight:700; }
.stat-pill .val{ font-size:13px; font-weight:900; color:#fff; }
#game-container { position: relative; width: 100%; height: 350px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; }
canvas { width: 100%; height: 100%; display: block; background: #0f1728; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 14px; font-size: 15px; font-weight: 800; border: none; border-radius: 12px; cursor: pointer; color: #fff; text-align: center; }
.btn-jump { background: linear-gradient(135deg, #38bdf8, #0284c7); }
.btn-slide { background: linear-gradient(135deg, #f97316, #ea580c); }
.btn:active { transform: scale(0.95); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #38bdf8; }
</style>
<body>
<div class="wrapper">
  <div class="card">
    <div class="header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <div>
        <div class="title"><span class="dot"></span>ZETA MD</div>
        <h2 style="font-size:17px; font-weight:900; color:#fff; margin-top:2px;">Sky Dash 🏃</h2>
      </div>
      <div style="text-align:right;">
        <div class="score-badge" id="score">0000</div>
        <div class="best-badge" id="best">BEST 0000</div>
      </div>
    </div>

    <div class="stat-row">
      <div class="stat-pill"><div class="lbl">Speed</div><div class="val" id="speedStat">60</div></div>
      <div class="stat-pill"><div class="lbl">Combo</div><div class="val" id="comboStat">x1</div></div>
      <div class="stat-pill"><div class="lbl">Cleared</div><div class="val" id="clearStat">0</div></div>
    </div>

    <div id="game-container">
      <canvas id="c"></canvas>
    </div>

    <div class="controls">
      <button class="btn btn-jump" id="jumpBtn">⬆️ JUMP</button>
      <button class="btn btn-slide" id="slideBtn">⬇️ SLIDE</button>
    </div>

    <div class="credit-bar">
      Engineered by <span>Udhanika</span> ⚡
    </div>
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
  var clearStatEl = document.getElementById('clearStat');

  var W = 360;
  var H = 350;
  cvs.width = W;
  cvs.height = H;

  var GROUND_Y = H - 60;
  var PLAYER_X = 70;
  var PLAYER_W = 30;
  var PLAYER_H_STAND = 42;
  var PLAYER_H_SLIDE = 24;

  var playerY = GROUND_Y - PLAYER_H_STAND;
  var playerH = PLAYER_H_STAND;
  var velY = 0;
  var GRAVITY = 0.85;
  var JUMP_FORCE = -14.5;
  var isJumping = false;
  var isSliding = false;
  var slideTimer = 0;

  var baseSpeed = 5.4;
  var speed = baseSpeed;
  var groundOffset = 0;
  var score = 0;
  var best = 0;
  var cleared = 0;
  var combo = 1;
  var comboTimer = 0;
  var shake = 0;
  var flashAlpha = 0;

  try { best = parseInt(localStorage.getItem('skydash_best_v1') || '0', 10) || 0; } catch(e){}
  bestEl.textContent = 'BEST ' + String(best).padStart(4, '0');

  var obstacles = [];
  var stars = [];
  var particles = [];
  var clouds = [];
  var gameOver = false;
  var frame = 0;

  for (var cc = 0; cc < 5; cc++) {
    clouds.push({ x: Math.random() * W, y: 20 + Math.random() * 80, size: 20 + Math.random() * 16, speed: 0.4 + Math.random() * 0.4 });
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

  function drawPlayer() {
    ctx.save();
    ctx.translate(PLAYER_X, playerY);

    var grad = ctx.createLinearGradient(0, 0, PLAYER_W, playerH);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.5, '#38bdf8');
    grad.addColorStop(1, '#bae6fd');
    ctx.fillStyle = grad;
    roundRect(0, 0, PLAYER_W, playerH, 8);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    var eyeY = isSliding ? playerH * 0.35 : 10;
    roundRect(PLAYER_W - 12, eyeY, 8, 6, 2);
    ctx.fill();

    ctx.restore();
  }

  function explode(x, y, color) {
    for (var i = 0; i < 18; i++) {
      var angle = Math.random() * Math.PI * 2;
      var spd = 2 + Math.random() * 5;
      particles.push({ x: x, y: y, vx: Math.cos(angle) * spd, vy: Math.sin(angle) * spd, color: color, life: 1, size: 2 + Math.random() * 3 });
    }
    shake = 9;
    flashAlpha = 0.4;
  }

  function spawnObstacle() {
    var type = Math.random() < 0.5 ? 'ground' : 'air';
    if (type === 'ground') {
      obstacles.push({ type: 'ground', x: W + 20, w: 24 + Math.random() * 14, h: 34 + Math.random() * 16, scored: false });
    } else {
      obstacles.push({ type: 'air', x: W + 20, w: 34, h: 14, y: GROUND_Y - PLAYER_H_STAND - 6, scored: false });
    }
  }

  function spawnStar() {
    var high = Math.random() < 0.5;
    stars.push({ x: W + 20, y: high ? GROUND_Y - 90 : GROUND_Y - 20, r: 8, collected: false, spin: 0 });
  }

  function drawBackground() {
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b1120');
    sky.addColorStop(1, '#1e293b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    for (var i = 0; i < clouds.length; i++) {
      var cl = clouds[i];
      if (!gameOver) cl.x -= cl.speed;
      if (cl.x < -40) cl.x = W + 40;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.size, 0, Math.PI * 2);
      ctx.arc(cl.x + cl.size * 0.7, cl.y + 4, cl.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#111827';
    ctx.fillRect(0, GROUND_Y + PLAYER_H_STAND, W, H - (GROUND_Y + PLAYER_H_STAND));

    if (!gameOver) groundOffset = (groundOffset + speed) % 40;
    ctx.fillStyle = 'rgba(148,163,184,0.5)';
    for (var gx = -40 + groundOffset; gx < W; gx += 40) {
      ctx.fillRect(gx, GROUND_Y + PLAYER_H_STAND, 22, 3);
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
        try { localStorage.setItem('skydash_best_v1', String(best)); } catch(e){}
        bestEl.textContent = 'BEST ' + String(best).padStart(4, '0');
      }

      speed = baseSpeed + Math.min(score / 420, 4.5);
      speedStatEl.textContent = Math.round(speed * 18);
      clearStatEl.textContent = cleared;
      comboStatEl.textContent = 'x' + combo;

      if (comboTimer > 0) {
        comboTimer--;
      } else if (combo > 1) {
        combo = 1;
      }

      // physics
      if (isJumping) {
        velY += GRAVITY;
        playerY += velY;
        if (playerY >= GROUND_Y - PLAYER_H_STAND) {
          playerY = GROUND_Y - PLAYER_H_STAND;
          velY = 0;
          isJumping = false;
        }
      }

      if (isSliding) {
        slideTimer--;
        playerH = PLAYER_H_SLIDE;
        if (slideTimer <= 0) {
          isSliding = false;
          playerH = PLAYER_H_STAND;
        }
      }

      var spawnGap = Math.max(50, 92 - Math.floor(score / 120));
      if (frame % spawnGap === 0) spawnObstacle();
      if (frame % 70 === 0) spawnStar();
    }

    // Stars
    for (var s = stars.length - 1; s >= 0; s--) {
      var star = stars[s];
      if (!gameOver) { star.x -= speed; star.spin += 0.15; }
      var squash = Math.abs(Math.cos(star.spin));
      ctx.save();
      ctx.translate(star.x, star.y);
      ctx.scale(Math.max(0.2, squash), 1);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      for (var pI = 0; pI < 5; pI++) {
        var ang = (pI * 4 * Math.PI) / 5 - Math.PI / 2;
        var r = pI === 0 ? star.r : star.r;
        ctx.lineTo(Math.cos(ang) * star.r, Math.sin(ang) * star.r);
      }
      ctx.fill();
      ctx.restore();

      var playerCX = PLAYER_X + PLAYER_W / 2;
      var playerCY = playerY + playerH / 2;
      var sdx = Math.abs(playerCX - star.x);
      var sdy = Math.abs(playerCY - star.y);
      if (sdx < 22 && sdy < 26 && !star.collected && !gameOver) {
        star.collected = true;
        score += 35 * combo;
        combo = Math.min(combo + 1, 9);
        comboTimer = 90;
        explode(star.x, star.y, '#facc15');
        stars.splice(s, 1);
      } else if (star.x < -20) {
        stars.splice(s, 1);
      }
    }

    // Obstacles
    for (var i = obstacles.length - 1; i >= 0; i--) {
      var o = obstacles[i];
      if (!gameOver) o.x -= speed;

      if (o.type === 'ground') {
        ctx.fillStyle = '#dc2626';
        roundRect(o.x, GROUND_Y - o.h, o.w, o.h, 4);
        ctx.fill();

        if (!o.scored && o.x + o.w < PLAYER_X) {
          o.scored = true;
          cleared++;
        }

        var pBottom = playerY + playerH;
        var hit = PLAYER_X + PLAYER_W > o.x && PLAYER_X < o.x + o.w && pBottom > GROUND_Y - o.h + 6;
        if (hit && !gameOver) {
          gameOver = true;
          explode(PLAYER_X + PLAYER_W / 2, playerY + playerH / 2, '#38bdf8');
          explode(o.x + o.w / 2, GROUND_Y - o.h / 2, '#dc2626');
        }
      } else {
        ctx.fillStyle = '#a855f7';
        roundRect(o.x, o.y, o.w, o.h, 4);
        ctx.fill();

        if (!o.scored && o.x + o.w < PLAYER_X) {
          o.scored = true;
          cleared++;
        }

        var pTop = playerY;
        var hitAir = PLAYER_X + PLAYER_W > o.x && PLAYER_X < o.x + o.w && pTop < o.y + o.h - 4 && !isSliding;
        if (hitAir && !gameOver) {
          gameOver = true;
          explode(PLAYER_X + PLAYER_W / 2, playerY + playerH / 2, '#38bdf8');
          explode(o.x + o.w / 2, o.y + o.h / 2, '#a855f7');
        }
      }

      if (o.x < -60) obstacles.splice(i, 1);
    }

    // Player
    drawPlayer();

    // Particles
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
      ctx.fillText('💥 GAME OVER', W / 2, H / 2 - 25);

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

  function doJump() {
    if (gameOver) { restart(); return; }
    if (!isJumping && !isSliding) {
      isJumping = true;
      velY = JUMP_FORCE;
    }
  }

  function doSlide() {
    if (gameOver) { restart(); return; }
    if (!isJumping) {
      isSliding = true;
      slideTimer = 34;
    }
  }

  function restart() {
    score = 0;
    cleared = 0;
    combo = 1;
    comboTimer = 0;
    scoreEl.textContent = '0000';
    obstacles = [];
    stars = [];
    particles = [];
    playerY = GROUND_Y - PLAYER_H_STAND;
    playerH = PLAYER_H_STAND;
    velY = 0;
    isJumping = false;
    isSliding = false;
    speed = baseSpeed;
    gameOver = false;
  }

  document.getElementById('jumpBtn').addEventListener('click', doJump);
  document.getElementById('slideBtn').addEventListener('click', doSlide);

  cvs.addEventListener('click', function(e) {
    e.preventDefault();
    if (gameOver) { restart(); return; }
    doJump();
  });

  cvs.addEventListener('touchstart', function(e) {
    e.preventDefault();
    if (gameOver) { restart(); return; }
    doJump();
  });

  update();
})();
</script>
</body>`;

            // Try to send as interactive message
            await conn.relayMessage(
                from,
                {
                    messageContextInfo: {
                        deviceListMetadata: {},
                        deviceListMetadataVersion: 2,
                        botMetadata: {
                            messageDisclaimerText: "",
                            botResponseId: "skydash_" + Date.now()
                        }
                    },
                    botForwardedMessage: {
                        message: {
                            richResponseMessage: {
                                messageType: 1,
                                submessages: [
                                    {
                                        messageType: 2,
                                        messageText: "Sky Dash 🏃"
                                    }
                                ],
                                unifiedResponse: {
                                    data: Buffer.from(JSON.stringify({
                                        "response_id": "skydash_" + Date.now(),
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

            // Fallback: Send simple message with game info
            await reply(gameMessage);
        }

    } catch (error) {
        console.error('❌ GAME ERROR:', error);
        return reply(`❌ *Game Error:* ${error.message}`);
    }
});
