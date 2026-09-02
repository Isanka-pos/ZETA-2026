const { cmd } = require('../command');

cmd({ pattern: 'ponggame', desc: 'Play Cyber Pong vs Bot', category: 'fun', react: '🏓', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; overflow: hidden; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(20,10,35,0.97)); border: 2px solid #8b5cf6; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #8b5cf6; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#8b5cf6; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 18px; font-weight: 900; color: #8b5cf6; }
#game-container { position: relative; width: 100%; height: 320px; border-radius: 14px; overflow: hidden; border: 2px solid #1e293b; margin-top: 8px; }
canvas { width: 100%; height: 100%; display: block; background: #0f172a; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 14px; font-weight: bold; border: none; border-radius: 12px; background: #8b5cf6; color: #fff; cursor: pointer; }
.btn:active { transform: scale(0.96); }
.credit-bar { margin-top: 10px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #8b5cf6; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Cyber Pong 🏓</h2></div>
    <div class="score-badge" id="sc">YOU 0 : 0 BOT</div>
  </div>
  <div id="game-container"><canvas id="c"></canvas></div>
  <div class="controls">
    <button class="btn" onclick="move(-35)">⬅️ LEFT</button>
    <button class="btn" onclick="move(35)">RIGHT ➡️</button>
  </div>
  <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
var cvs=document.getElementById('c'), ctx=cvs.getContext('2d'), scEl=document.getElementById('sc');
var W=320, H=320; cvs.width=W; cvs.height=H;
var pX=120, aiX=120, bX=160, bY=160, vx=2.5, vy=3.5, pScore=0, aiScore=0;
function move(v){ pX=Math.max(0, Math.min(W-80, pX+v)); }
function loop(){
  ctx.fillStyle='#0f172a'; ctx.fillRect(0,0,W,H);
  bX+=vx; bY+=vy;
  if(bX<6||bX>W-6) vx=-vx;
  aiX += (bX - (aiX+40)) * 0.08;
  ctx.fillStyle='#ef4444'; ctx.fillRect(aiX,10,80,10);
  ctx.fillStyle='#10b981'; ctx.fillRect(pX,300,80,10);
  if(bY<25 && bX>aiX && bX<aiX+80) vy=Math.abs(vy);
  if(bY>290 && bX>pX && bX<pX+80) vy=-Math.abs(vy);
  if(bY<0){ pScore++; bX=160; bY=160; vy=3.5; }
  if(bY>H){ aiScore++; bX=160; bY=160; vy=-3.5; }
  scEl.textContent='YOU '+pScore+' : '+aiScore+' BOT';
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(bX,bY,6,0,Math.PI*2); ctx.fill();
  requestAnimationFrame(loop);
}
loop();
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("🏓 *Cyber Pong Ready!*"); }
});
