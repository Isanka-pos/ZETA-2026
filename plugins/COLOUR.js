const { cmd } = require('../command');

cmd({ pattern: 'colorgame', desc: 'Play Color Tap game', category: 'fun', react: '🎨', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(20,15,35,0.97)); border: 2px solid #a855f7; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #a855f7; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#a855f7; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #a855f7; }
.best-badge { font-size: 10px; color: #94a3b8; }
.target-box { background: rgba(255,255,255,0.05); border-radius: 12px; padding: 12px; text-align: center; margin: 10px 0; border: 1px solid rgba(255,255,255,0.1); }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 10px; }
.box { height: 110px; border-radius: 16px; cursor: pointer; transition: transform 0.1s; }
.box:active { transform: scale(0.95); }
.credit-bar { margin-top: 14px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #a855f7; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Color Tap 🎨</h2></div>
    <div style="text-align:right;"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
  </div>
  <div class="target-box"><div style="font-size:10px; color:#94a3b8;">TAP THIS COLOR</div><h1 id="target" style="font-size:26px; font-weight:900; margin-top:2px;">RED</h1></div>
  <div class="grid">
    <div class="box" id="b0" style="background:#ef4444;" onclick="check(0)"></div>
    <div class="box" id="b1" style="background:#3b82f6;" onclick="check(1)"></div>
    <div class="box" id="b2" style="background:#10b981;" onclick="check(2)"></div>
    <div class="box" id="b3" style="background:#f59e0b;" onclick="check(3)"></div>
  </div>
  <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
var colors=["RED","BLUE","GREEN","YELLOW"], hex=["#ef4444","#3b82f6","#10b981","#f59e0b"], targetIdx=0, score=0, best=0;
var scoreEl=document.getElementById('score'), bestEl=document.getElementById('best'), targetEl=document.getElementById('target');
try{ best=parseInt(localStorage.getItem('clr_best')||'0'); }catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
function next(){ targetIdx=Math.floor(Math.random()*4); targetEl.innerText=colors[targetIdx]; targetEl.style.color=hex[targetIdx]; }
function check(idx){
  if(idx===targetIdx){ score+=10; if(score>best){ best=score; try{localStorage.setItem('clr_best',best);}catch(e){} bestEl.textContent='BEST '+String(best).padStart(4,'0'); } }
  else { score=Math.max(0, score-5); }
  scoreEl.textContent=String(score).padStart(4,'0'); next();
}
next();
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("🎨 *Color Tap Ready!*"); }
});
