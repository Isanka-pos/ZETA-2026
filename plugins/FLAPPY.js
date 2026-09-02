const { cmd } = require('../command');

cmd({
    pattern: 'flappygame',
    desc: 'Play Cyber Flappy Bird game',
    category: 'fun',
    react: '🐤',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; touch-action: none; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(10,15,30,0.97)); backdrop-filter: blur(16px); border: 2px solid #10b981; border-radius: 20px; overflow: hidden; box-shadow: 0 14px 44px rgba(0,0,0,0.75); padding: 14px; }
.title { font-size: 10px; letter-spacing: 1.5px; color: #10b981; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#10b981; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #38bdf8; text-shadow: 0 0 12px rgba(56,189,248,0.5); }
.best-badge { font-size: 10px; color: #94a3b8; }
.stat-row { display:flex; gap:8px; margin-bottom:8px; }
.stat-pill { flex:1; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:5px 8px; text-align:center; }
.stat-pill .lbl { font-size:8px; letter-spacing:1px; color:#64748b; text-transform:uppercase; font-weight:700; }
.stat-pill .val { font-size:13px; font-weight:900; color:#fff; }
#game-container { position: relative; width: 100%; height: 350px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; }
canvas { width: 100%; height: 100%; display: block; background: #0f172a; }
.controls { margin-top: 10px; }
.btn { width:100%; padding: 14px; font-size: 16px; font-weight: 800; border: none; border-radius: 12px; cursor: pointer; color: #fff; background: linear-gradient(135deg, #10b981, #059669); text-align: center; box-shadow: 0 4px 15px rgba(16,185,129,0.3); }
.btn:active { transform: scale(0.97); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #10b981; }
</style>
<body>
<div class="wrapper">
  <div class="card">
    <div class="header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <div>
        <div class="title"><span class="dot"></span>ZETA MD</div>
        <h2 style="font-size:17px; font-weight:900; color:#fff; margin-top:2px;">Cyber Flappy 🐤</h2>
      </div>
      <div style="text-align:right;">
        <div class="score-badge" id="score">0000</div>
        <div class="best-badge" id="best">BEST 0000</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat-pill"><div class="lbl">Passed</div><div class="val" id="pipeStat">0</div></div>
      <div class="stat-pill"><div class="lbl">Combo</div><div class="val" id="comboStat">x1</div></div>
    </div>
    <div id="game-container"><canvas id="c"></canvas></div>
    <div class="controls"><button class="btn" id="jumpBtn">🚀 BOOST / JUMP</button></div>
    <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
  </div>
</div>
<script>
(function() {
  var cvs = document.getElementById('c'), ctx = cvs.getContext('2d');
  var scoreEl = document.getElementById('score'), bestEl = document.getElementById('best');
  var pipeStatEl = document.getElementById('pipeStat'), comboStatEl = document.getElementById('comboStat');
  var W = 360, H = 350; cvs.width = W; cvs.height = H;
  var bX = 70, bY = 150, bV = 0, g = 0.38, score = 0, best = 0, passedPipes = 0, combo = 1, gameOver = false, pipes = [], particles = [], frame = 0;
  try { best = parseInt(localStorage.getItem('flap_best_v1')||'0', 10)||0; } catch(e){}
  bestEl.textContent = 'BEST ' + String(best).padStart(4, '0');

  function jump() {
    if (gameOver) { restart(); return; }
    bV = -6.2;
    for(var i=0; i<8; i++) particles.push({x: bX, y: bY+10, vx: (Math.random()-0.5)*3, vy: Math.random()*2+1, color: '#38bdf8', life: 1});
  }
  function restart() {
    bY = 150; bV = 0; pipes = []; particles = []; score = 0; passedPipes = 0; combo = 1; gameOver = false;
    scoreEl.textContent = '0000'; pipeStatEl.textContent = '0'; comboStatEl.textContent = 'x1';
  }
  function spawnPipe() {
    var gap = 115, topH = Math.random() * (H - gap - 90) + 40;
    pipes.push({ x: W, top: topH, bottom: H - topH - gap, passed: false });
  }
  function update() {
    frame++; ctx.clearRect(0,0,W,H);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0,0,W,H);
    if (!gameOver) {
      bV += g; bY += bV;
      if (bY > H - 15 || bY < 0) gameOver = true;
      if (frame % 85 === 0) spawnPipe();
    }
    // Pipes
    for (var i = pipes.length - 1; i >= 0; i--) {
      var p = pipes[i]; if (!gameOver) p.x -= 2.3;
      var grad = ctx.createLinearGradient(p.x, 0, p.x + 44, 0);
      grad.addColorStop(0, '#059669'); grad.addColorStop(1, '#10b981');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x, 0, 44, p.top);
      ctx.fillRect(p.x, H - p.bottom, 44, p.bottom);
      if (!p.passed && p.x < bX) {
        p.passed = true; passedPipes++; score += 10 * combo; combo = Math.min(combo+1, 5);
        scoreEl.textContent = String(score).padStart(4, '0');
        pipeStatEl.textContent = passedPipes; comboStatEl.textContent = 'x' + combo;
        if (score > best) { best = score; try{localStorage.setItem('flap_best_v1', String(best));}catch(e){} bestEl.textContent = 'BEST ' + String(best).padStart(4, '0'); }
      }
      if (bX + 12 > p.x && bX - 12 < p.x + 44 && (bY - 12 < p.top || bY + 12 > H - p.bottom)) gameOver = true;
      if (p.x < -50) pipes.splice(i, 1);
    }
    // Bird
    ctx.save(); ctx.translate(bX, bY); ctx.rotate(Math.min(Math.PI/4, Math.max(-Math.PI/4, bV * 0.08)));
    ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(5, -4, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(6, -4, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Particles
    for(var pt=particles.length-1; pt>=0; pt--){
      var p = particles[pt]; p.x += p.vx; p.y += p.vy; p.life -= 0.05;
      if(p.life<=0){ particles.splice(pt,1); continue; }
      ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (gameOver) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; ctx.fillRect(0,0,W,H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ef4444'; ctx.font = '900 22px sans-serif'; ctx.fillText('💥 CRASHED', W/2, H/2 - 10);
      ctx.fillStyle = '#fff'; ctx.font = '600 13px sans-serif'; ctx.fillText('Tap Boost to Restart', W/2, H/2 + 18);
    }
    requestAnimationFrame(update);
  }
  document.getElementById('jumpBtn').addEventListener('click', jump);
  cvs.addEventListener('touchstart', function(e){ e.preventDefault(); jump(); });
  update();
})();
</script></body>`;

        await conn.relayMessage(from, {
            botForwardedMessage: {
                message: {
                    richResponseMessage: {
                        messageType: 1,
                        unifiedResponse: {
                            data: Buffer.from(JSON.stringify({
                                "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }]
                            })).toString('base64')
                        }
                    }
                }
            }
        }, {});
    } catch (e) { await reply("🐤 *Cyber Flappy Game Ready!*"); }
});
