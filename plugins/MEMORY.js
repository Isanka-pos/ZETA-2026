const { cmd } = require('../command');

cmd({ pattern: 'memorygame', desc: 'Play Memory Match Game', category: 'fun', react: '🧠', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(10,25,30,0.97)); border: 2px solid #06b6d4; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #06b6d4; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#06b6d4; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.score-badge { font-size: 20px; font-weight: 900; color: #06b6d4; }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 14px; }
.card-item { background: #1e293b; height: 75px; font-size: 32px; display: flex; align-items: center; justify-content: center; border-radius: 12px; cursor: pointer; border: 1px solid rgba(255,255,255,0.05); }
.card-item:active { transform: scale(0.95); }
.credit-bar { margin-top: 14px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #06b6d4; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Memory Match 🧠</h2></div>
    <div style="text-align:right;"><div class="score-badge" id="sc">0000</div></div>
  </div>
  <div class="grid" id="g"></div>
  <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
var items=["🍎","🍎","🍌","🍌","🍒","🍒","🍇","🍇"], shuffled=items.sort(()=>Math.random()-.5);
var first=null, second=null, lock=false, score=0, scEl=document.getElementById('sc'), g=document.getElementById('g');
shuffled.forEach((icon)=>{
  var el=document.createElement("div"); el.className="card-item"; el.dataset.icon=icon;
  el.onclick=()=>flip(el); g.appendChild(el);
});
function flip(el){
  if(!lock && !el.innerText && el!==first){
    el.innerText=el.dataset.icon;
    if(first){
      second=el;
      if(first.dataset.icon===second.dataset.icon){ score+=20; scEl.textContent=String(score).padStart(4,'0'); first=null; second=null; }
      else { lock=true; setTimeout(()=>{ first.innerText=""; second.innerText=""; first=null; second=null; lock=false; }, 700); }
    } else { first=el; }
  }
}
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("🧠 *Memory Match Ready!*"); }
});
