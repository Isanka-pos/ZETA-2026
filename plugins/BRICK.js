const { cmd } = require('../command');

cmd({ pattern: 'brickgame', desc: 'Play Neon Brick Breaker', category: 'fun', react: '🧱', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(25,10,25,0.97)); border: 2px solid #ec4899; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #ec4899; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#ec4899; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #ec4899; }
.best-badge { font-size: 10px; color: #94a3b8; }
.stat-row { display:flex; gap:8px; margin-bottom:8px; }
.stat-pill { flex:1; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:5px 8px; text-align:center; }
.stat-pill .lbl { font-size:8px; color:#64748b; font-weight:700; }
.stat-pill .val { font-size:13px; font-weight:900; color:#fff; }
#game-container { position: relative; width: 100%; height: 320px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; }
canvas { width: 100%; height: 100%; display: block; background: #110d1a; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 14px; font-weight: bold; border: none; border-radius: 12px; background: #ec4899; color: #fff; cursor: pointer; }
.btn:active { transform: scale(0.96); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #ec4899; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Brick Breaker 🧱</h2></div>
    <div style="text-align:right;"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
  </div>
  <div class="stat-row">
    <div class="stat-pill"><div class="lbl">Bricks</div><div class="val" id="brkStat">20</div></div>
    <div class="stat-pill"><div class="lbl">Lives</div><div class="val" id="livStat">❤️❤️❤️</div></div>
  </div>
  <div id="game-container"><canvas id="c"></canvas></div>
  <div class="controls">
    <button class="btn" onclick="move(-35)">⬅️ LEFT</button>
    <button class="btn" onclick="move(35)">RIGHT ➡️</button>
  </div>
  <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
var cvs=document.getElementById('c'), ctx=cvs.getContext('2d'), scoreEl=document.getElementById('score'), bestEl=document.getElementById('best');
var brkEl=document.getElementById('brkStat'), livEl=document.getElementById('livStat');
var W=320, H=320; cvs.width=W; cvs.height=H;
var pX=120, bX=160, bY=200, dx=3, dy=-3, score=0, best=0, lives=3, bricks=[];
try{ best=parseInt(localStorage.getItem('brk_best')||'0'); }catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
function resetBricks(){ bricks=[]; for(var r=0;r<4;r++) for(var c=0;c<5;c++) bricks.push({x:60*c+12, y:24*r+30, act:true}); }
resetBricks();
function move(v){ pX=Math.max(0, Math.min(W-80, pX+v)); }
function draw(){
  ctx.fillStyle='#110d1a'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#ec4899'; ctx.fillRect(pX,300,80,10);
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(bX,bY,6,0,Math.PI*2); ctx.fill();
  bX+=dx; bY+=dy;
  if(bX<6||bX>W-6) dx=-dx;
  if(bY<6) dy=-dy;
  if(bY>294 && bX>pX && bX<pX+80) dy=-Math.abs(dy);
  if(bY>H){ lives--; livEl.textContent='❤️'.repeat(lives); bX=160; bY=200; dy=-3; if(lives<=0){ score=0; lives=3; resetBricks(); livEl.textContent='❤️❤️❤️'; } }
  var remaining=0;
  bricks.forEach(b=>{
    if(b.act){
      remaining++; ctx.fillStyle='#f59e0b'; ctx.fillRect(b.x,b.y,54,18);
      if(bX>b.x && bX<b.x+54 && bY>b.y && bY<b.y+18){ b.act=false; dy=-dy; score+=10; scoreEl.textContent=String(score).padStart(4,'0'); }
    }
  });
  brkEl.textContent=remaining;
  if(score>best){ best=score; try{localStorage.setItem('brk_best',best);}catch(e){} bestEl.textContent='BEST '+String(best).padStart(4,'0'); }
  requestAnimationFrame(draw);
}
draw();
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("🧱 *Brick Breaker Ready!*"); }
});
