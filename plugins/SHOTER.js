const { cmd } = require('../command');

cmd({
    pattern: 'shootergame',
    desc: 'Play Space Shooter game',
    category: 'fun',
    react: '🚀',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; touch-action: none; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(5,10,25,0.97)); backdrop-filter: blur(16px); border: 2px solid #3b82f6; border-radius: 20px; overflow: hidden; box-shadow: 0 14px 44px rgba(0,0,0,0.75); padding: 14px; }
.title { font-size: 10px; letter-spacing: 1.5px; color: #3b82f6; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#3b82f6; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #60a5fa; text-shadow: 0 0 12px rgba(96,165,250,0.5); }
.best-badge { font-size: 10px; color: #94a3b8; }
.stat-row { display:flex; gap:8px; margin-bottom:8px; }
.stat-pill { flex:1; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:5px 8px; text-align:center; }
.stat-pill .lbl { font-size:8px; letter-spacing:1px; color:#64748b; text-transform:uppercase; font-weight:700; }
.stat-pill .val { font-size:13px; font-weight:900; color:#fff; }
#game-container { position: relative; width: 100%; height: 350px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; }
canvas { width: 100%; height: 100%; display: block; background: #030712; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 14px; font-size: 15px; font-weight: 800; border: none; border-radius: 12px; cursor: pointer; color: #fff; text-align: center; }
.btn-left { background: linear-gradient(135deg, #2563eb, #1d4ed8); }
.btn-right { background: linear-gradient(135deg, #3b82f6, #2563eb); }
.btn:active { transform: scale(0.95); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; font-weight: 800; letter-spacing: 1.5px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #3b82f6; }
</style>
<body>
<div class="wrapper">
  <div class="card">
    <div class="header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
      <div>
        <div class="title"><span class="dot"></span>ZETA MD</div>
        <h2 style="font-size:17px; font-weight:900; color:#fff; margin-top:2px;">Space Shooter 🚀</h2>
      </div>
      <div style="text-align:right;">
        <div class="score-badge" id="score">0000</div>
        <div class="best-badge" id="best">BEST 0000</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat-pill"><div class="lbl">Kills</div><div class="val" id="killStat">0</div></div>
      <div class="stat-pill"><div class="lbl">Wave</div><div class="val" id="waveStat">1</div></div>
    </div>
    <div id="game-container"><canvas id="c"></canvas></div>
    <div class="controls">
      <button class="btn btn-left" id="lBtn">⬅️ LEFT</button>
      <button class="btn btn-right" id="rBtn">RIGHT ➡️</button>
    </div>
    <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
  </div>
</div>
<script>
(function() {
  var cvs = document.getElementById('c'), ctx = cvs.getContext('2d');
  var scoreEl = document.getElementById('score'), bestEl = document.getElementById('best');
  var killStatEl = document.getElementById('killStat'), waveStatEl = document.getElementById('waveStat');
  var W = 360, H = 350; cvs.width = W; cvs.height = H;
  var pX = W/2, pY = H - 45, score = 0, best = 0, kills = 0, wave = 1, gameOver = false, bullets = [], enemies = [], particles = [], frame = 0;
  try { best = parseInt(localStorage.getItem('shoot_best_v1')||'0', 10)||0; } catch(e){}
  bestEl.textContent = 'BEST ' + String(best).padStart(4, '0');

  function explode(x,y,col) {
    for(var i=0; i<12; i++) {
      var a = Math.random()*Math.PI*2, spd = Math.random()*4+1;
      particles.push({x:x, y:y, vx:Math.cos(a)*spd, vy:Math.sin(a)*spd, color:col, life:1});
    }
  }
  function restart() {
    pX = W/2; score = 0; kills = 0; wave = 1; bullets = []; enemies = []; particles = []; gameOver = false;
    scoreEl.textContent = '0000'; killStatEl.textContent = '0'; waveStatEl.textContent = '1';
  }
  function update() {
    frame++; ctx.clearRect(0,0,W,H); ctx.fillStyle = '#030712'; ctx.fillRect(0,0,W,H);
    if (!gameOver) {
      if (frame % 12 === 0) bullets.push({x: pX, y: pY - 15});
      if (frame % Math.max(20, 60 - wave*5) === 0) enemies.push({x: Math.random()*(W-40)+20, y: -20, spd: 1.5 + Math.random()*1.5});
      wave = 1 + Math.floor(kills / 15); waveStatEl.textContent = wave;
    }
    // Bullets
    ctx.fillStyle = '#38bdf8';
    for(var b=bullets.length-1; b>=0; b--){
      var bl = bullets[b]; bl.y -= 7; ctx.fillRect(bl.x-2, bl.y, 4, 10);
      if(bl.y < 0) bullets.splice(b,1);
    }
    // Enemies
    for(var e=enemies.length-1; e>=0; e--){
      var en = enemies[e]; if(!gameOver) en.y += en.spd;
      ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(en.x, en.y, 12, 0, Math.PI*2); ctx.fill();
      // Bullet hit check
      for(var b=bullets.length-1; b>=0; b--){
        if(bullets[b] && Math.hypot(bullets[b].x - en.x, bullets[b].y - en.y) < 14){
          explode(en.x, en.y, '#f43f5e'); enemies.splice(e,1); bullets.splice(b,1);
          kills++; score += 20; scoreEl.textContent = String(score).padStart(4,'0'); killStatEl.textContent = kills;
          if(score > best){ best = score; try{localStorage.setItem('shoot_best_v1', String(best));}catch(ex){} bestEl.textContent = 'BEST '+String(best).padStart(4,'0'); }
          break;
        }
      }
      if(en && Math.hypot(pX - en.x, pY - en.y) < 22 && !gameOver){
        gameOver = true; explode(pX, pY, '#3b82f6'); explode(en.x, en.y, '#f43f5e');
      }
      if(en && en.y > H + 20) enemies.splice(e,1);
    }
    // Player Ship
    if(!gameOver){
      ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.moveTo(pX, pY-15); ctx.lineTo(pX-15, pY+12); ctx.lineTo(pX+15, pY+12); ctx.closePath(); ctx.fill();
    }
    // Particles
    for(var pt=particles.length-1; pt>=0; pt--){
      var p = particles[pt]; p.x += p.vx; p.y += p.vy; p.life -= 0.04;
      if(p.life<=0){ particles.splice(pt,1); continue; }
      ctx.globalAlpha = p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI*2); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (gameOver) {
      ctx.fillStyle = 'rgba(3, 7, 18, 0.85)'; ctx.fillRect(0,0,W,H);
      ctx.textAlign = 'center'; ctx.fillStyle = '#ef4444'; ctx.font = '900 22px sans-serif'; ctx.fillText('💥 SHIP DESTROYED', W/2, H/2 - 10);
      ctx.fillStyle = '#94a3b8'; ctx.font = '600 12px sans-serif'; ctx.fillText('Click canvas to Restart', W/2, H/2 + 18);
    }
    requestAnimationFrame(update);
  }
  document.getElementById('lBtn').addEventListener('click', function(){ if(!gameOver) pX = Math.max(25, pX-25); });
  document.getElementById('rBtn').addEventListener('click', function(){ if(!gameOver) pX = Math.min(W-25, pX+25); });
  cvs.addEventListener('click', function(){ if(gameOver) restart(); });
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
    } catch (e) { await reply("🚀 *Space Shooter Game Ready!*"); }
});
