const { cmd } = require('../command');

cmd({ pattern: 'snakegame', desc: 'Play Neon Snake game', category: 'fun', react: '🐍', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(5,15,25,0.97)); border: 2px solid #10b981; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #10b981; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#10b981; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #10b981; }
.best-badge { font-size: 10px; color: #94a3b8; }
.stat-row { display:flex; gap:8px; margin-bottom:8px; }
.stat-pill { flex:1; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:5px 8px; text-align:center; }
.stat-pill .lbl { font-size:8px; color:#64748b; font-weight:700; }
.stat-pill .val { font-size:13px; font-weight:900; color:#fff; }
#game-container { position: relative; width: 100%; height: 320px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; }
canvas { width: 100%; height: 100%; display: block; background: #0b1329; }
.controls { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; max-width: 200px; margin: 10px auto 0; }
.btn { padding: 12px; font-weight: bold; border: none; border-radius: 10px; background: #1e293b; color: #fff; cursor: pointer; }
.btn:active { background: #10b981; }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #10b981; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Cyber Snake 🐍</h2></div>
    <div style="text-align:right;"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
  </div>
  <div class="stat-row">
    <div class="stat-pill"><div class="lbl">Length</div><div class="val" id="lenStat">1</div></div>
    <div class="stat-pill"><div class="lbl">Speed</div><div class="val" id="spdStat">1x</div></div>
  </div>
  <div id="game-container"><canvas id="c"></canvas></div>
  <div class="controls">
    <div></div><button class="btn" onclick="setD('U')">⬆️</button><div></div>
    <button class="btn" onclick="setD('L')">⬅️</button><button class="btn" onclick="setD('D')">⬇️</button><button class="btn" onclick="setD('R')">➡️</button>
  </div>
  <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
var cvs=document.getElementById('c'), ctx=cvs.getContext('2d'), scoreEl=document.getElementById('score'), bestEl=document.getElementById('best');
var lenEl=document.getElementById('lenStat'), spdEl=document.getElementById('spdStat');
var W=320, H=320; cvs.width=W; cvs.height=H;
var snake=[{x:8,y:8}], food={x:4,y:4}, dx=1, dy=0, score=0, best=0, grid=16, gSize=20;
try{ best=parseInt(localStorage.getItem('snk_best')||'0'); }catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
function setD(d){ if(d==='U'&&dy===0){dx=0;dy=-1;} if(d==='D'&&dy===0){dx=0;dy=1;} if(d==='L'&&dx===0){dx=-1;dy=0;} if(d==='R'&&dx===0){dx=1;dy=0;} }
function loop(){
  var head={x:snake[0].x+dx, y:snake[0].y+dy};
  if(head.x<0||head.x>=gSize||head.y<0||head.y>=gSize||snake.some(s=>s.x===head.x&&s.y===head.y)){
    snake=[{x:8,y:8}]; dx=1; dy=0; score=0; scoreEl.textContent='0000'; lenEl.textContent='1'; return;
  }
  snake.unshift(head);
  if(head.x===food.x && head.y===food.y){
    score+=10; scoreEl.textContent=String(score).padStart(4,'0');
    food={x:Math.floor(Math.random()*gSize), y:Math.floor(Math.random()*gSize)};
    if(score>best){ best=score; try{localStorage.setItem('snk_best',best);}catch(e){} bestEl.textContent='BEST '+String(best).padStart(4,'0'); }
  } else { snake.pop(); }
  lenEl.textContent=snake.length; spdEl.textContent=(1+Math.floor(score/50))+'x';
  ctx.fillStyle='#0b1329'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ef4444'; ctx.beginPath(); ctx.arc(food.x*grid+8, food.y*grid+8, 6, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle='#10b981'; snake.forEach((s,i)=>{ ctx.fillRect(s.x*grid+1, s.y*grid+1, grid-2, grid-2); });
}
setInterval(loop, 120);
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("🐍 *Cyber Snake Ready!*"); }
});
