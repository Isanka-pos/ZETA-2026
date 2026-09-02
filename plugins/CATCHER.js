const { cmd } = require('../command');

cmd({ pattern: 'catchgame', desc: 'Play Fruit Catcher', category: 'fun', react: '🧺', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(30,20,10,0.97)); border: 2px solid #f59e0b; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #f59e0b; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#f59e0b; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #f59e0b; }
.best-badge { font-size: 10px; color: #94a3b8; }
#game-container { position: relative; width: 100%; height: 320px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; margin-top: 8px; }
canvas { width: 100%; height: 100%; display: block; background: #1c1917; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 14px; font-weight: bold; border: none; border-radius: 12px; background: #f59e0b; color: #000; cursor: pointer; }
.btn:active { transform: scale(0.96); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #f59e0b; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Fruit Catcher 🧺</h2></div>
    <div style="text-align:right;"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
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
var W=320, H=320; cvs.width=W; cvs.height=H;
var bX=130, fX=160, fY=0, score=0, best=0;
try{ best=parseInt(localStorage.getItem('cat_best')||'0'); }catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
function move(v){ bX=Math.max(0, Math.min(W-60, bX+v)); }
function loop(){
  ctx.fillStyle='#1c1917'; ctx.fillRect(0,0,W,H);
  fY+=4.5;
  if(fY>300 && fX>bX && fX<bX+60){
    score+=10; scoreEl.textContent=String(score).padStart(4,'0'); fY=0; fX=Math.random()*(W-40)+20;
    if(score>best){ best=score; try{localStorage.setItem('cat_best',best);}catch(e){} bestEl.textContent='BEST '+String(best).padStart(4,'0'); }
  }
  if(fY>H){ fY=0; fX=Math.random()*(W-40)+20; }
  ctx.fillStyle='#f59e0b'; ctx.fillRect(bX,300,60,12);
  ctx.fillStyle='#ef4444'; ctx.beginPath(); ctx.arc(fX,fY,10,0,Math.PI*2); ctx.fill();
  requestAnimationFrame(loop);
}
loop();
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("🧺 *Fruit Catcher Ready!*"); }
});
