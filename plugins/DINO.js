const { cmd } = require('../command');

cmd({ pattern: 'dinogame', desc: 'Play Dino Runner', category: 'fun', react: '🦖', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(15,25,15,0.97)); border: 2px solid #84cc16; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #84cc16; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#84cc16; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #84cc16; }
.best-badge { font-size: 10px; color: #94a3b8; }
.stat-row { display:flex; gap:8px; margin-bottom:8px; }
.stat-pill { flex:1; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:5px 8px; text-align:center; }
.stat-pill .lbl { font-size:8px; color:#64748b; font-weight:700; }
.stat-pill .val { font-size:13px; font-weight:900; color:#fff; }
#game-container { position: relative; width: 100%; height: 260px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; }
canvas { width: 100%; height: 100%; display: block; background: #0f172a; }
.btn { width: 100%; padding: 14px; font-weight: bold; border: none; border-radius: 12px; background: #84cc16; color: #000; margin-top: 10px; cursor: pointer; }
.btn:active { transform: scale(0.97); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #84cc16; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Dino Runner 🦖</h2></div>
    <div style="text-align:right;"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
  </div>
  <div class="stat-row">
    <div class="stat-pill"><div class="lbl">Obstacles</div><div class="val" id="obsStat">0</div></div>
    <div class="stat-pill"><div class="lbl">Status</div><div class="val" id="stStat">RUNNING</div></div>
  </div>
  <div id="game-container"><canvas id="c"></canvas></div>
  <button class="btn" onclick="jump()">JUMP 🦖</button>
  <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
var cvs=document.getElementById('c'), ctx=cvs.getContext('2d'), scoreEl=document.getElementById('score'), bestEl=document.getElementById('best');
var obsEl=document.getElementById('obsStat'), stEl=document.getElementById('stStat');
var W=320, H=260; cvs.width=W; cvs.height=H;
var dY=190, dV=0, isJ=false, obsX=320, score=0, best=0, passed=0, over=false;
try{ best=parseInt(localStorage.getItem('dino_best')||'0'); }catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
function jump(){ if(!isJ && !over){ dV=-11; isJ=true; } if(over){ dY=190; obsX=320; score=0; passed=0; over=false; stEl.textContent='RUNNING'; } }
function loop(){
  ctx.fillStyle='#0f172a'; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#334155'; ctx.beginPath(); ctx.moveTo(0,220); ctx.lineTo(W,220); ctx.stroke();
  if(!over){ dV+=0.6; dY+=dV; if(dY>=190){ dY=190; isJ=false; } obsX-=5; if(obsX<-20){ obsX=320; score+=10; passed++; } }
  if(obsX<50 && obsX>20 && dY>160){ over=true; stEl.textContent='CRASHED'; }
  scoreEl.textContent=String(score).padStart(4,'0'); obsEl.textContent=passed;
  if(score>best){ best=score; try{localStorage.setItem('dino_best',best);}catch(e){} bestEl.textContent='BEST '+String(best).padStart(4,'0'); }
  ctx.fillStyle='#84cc16'; ctx.fillRect(30,dY,20,30);
  ctx.fillStyle='#ef4444'; ctx.fillRect(obsX,190,15,30);
  requestAnimationFrame(loop);
}
loop();
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("🦖 *Dino Runner Ready!*"); }
});
