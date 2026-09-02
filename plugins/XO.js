const { cmd } = require('../command');

cmd({ pattern: 'xogame', desc: 'Play Tic-Tac-Toe vs Bot', category: 'fun', react: '❌', filename: __filename },
async (conn, mek, m, { from, reply }) => {
    try {
        const htmlContent = `<style>
* { -webkit-tap-highlight-color: transparent; user-select: none; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: transparent; font-family: sans-serif; color: #fff; }
.wrapper { width: 100%; max-width: 480px; margin: auto; padding: 12px; }
.card { background: linear-gradient(180deg, rgba(15,23,42,0.97), rgba(25,15,15,0.97)); border: 2px solid #ef4444; border-radius: 20px; padding: 14px; box-shadow: 0 14px 44px rgba(0,0,0,0.75); }
.title { font-size: 10px; letter-spacing: 1.5px; color: #ef4444; font-weight: 800; text-transform: uppercase; display:flex; align-items:center; gap:6px; }
.title .dot { width:6px; height:6px; border-radius:50%; background:#ef4444; animation: pulse 1.4s infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.status-box { background: rgba(255,255,255,0.04); border-radius: 12px; padding: 10px; text-align: center; margin: 10px 0; font-weight: 800; color: #f43f5e; border: 1px solid rgba(255,255,255,0.08); }
.board { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; }
.cell { background: #1e293b; height: 85px; font-size: 38px; display: flex; align-items: center; justify-content: center; border-radius: 14px; cursor: pointer; border: 1px solid rgba(255,255,255,0.05); }
.cell:active { transform: scale(0.96); }
.credit-bar { margin-top: 14px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px dashed rgba(255,255,255,0.12); padding-top: 8px; }
.credit-bar span { color: #ef4444; }
</style>
<body>
<div class="wrapper"><div class="card">
  <div style="display:flex; justify-content:space-between; align-items:center;">
    <div><div class="title"><span class="dot"></span>ZETA MD</div><h2 style="font-size:17px; font-weight:900;">Tic-Tac-Toe ❌⭕</h2></div>
  </div>
  <div class="status-box" id="st">YOUR TURN (❌)</div>
  <div class="board">
    <div class="cell" onclick="play(0)" id="c0"></div><div class="cell" onclick="play(1)" id="c1"></div><div class="cell" onclick="play(2)" id="c2"></div>
    <div class="cell" onclick="play(3)" id="c3"></div><div class="cell" onclick="play(4)" id="c4"></div><div class="cell" onclick="play(5)" id="c5"></div>
    <div class="cell" onclick="play(6)" id="c6"></div><div class="cell" onclick="play(7)" id="c7"></div><div class="cell" onclick="play(8)" id="c8"></div>
  </div>
  <div class="credit-bar">Engineered by <span>Udhanika</span> ⚡</div>
</div></div>
<script>
var b=Array(9).fill(""), active=true, st=document.getElementById('st');
function play(i){
  if(b[i]==="" && active){
    b[i]="X"; document.getElementById("c"+i).innerText="❌";
    if(!checkWin("X")){
      var empty=b.map((v,idx)=>v===""?idx:null).filter(v=>v!==null);
      if(empty.length>0){
        var aiChoice=empty[Math.floor(Math.random()*empty.length)];
        b[aiChoice]="O"; document.getElementById("c"+aiChoice).innerText="⭕"; checkWin("O");
      }
    }
  }
}
function checkWin(p){
  var wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for(var w of wins){
    if(b[w[0]]===p && b[w[1]]===p && b[w[2]]===p){
      st.innerText = p==="X" ? "YOU WON! 🎉" : "BOT WON! 🤖"; active=false; return true;
    }
  }
  return false;
}
</script></body>`;

        await conn.relayMessage(from, { botForwardedMessage: { message: { richResponseMessage: { messageType: 1, unifiedResponse: { data: Buffer.from(JSON.stringify({ "sections": [{ "view_model": { "primitive": { "__typename": "GenAIaeacdsnwHtmlPrimitive", "payload": htmlContent, "trusted_sources": ["zetsu.tech"] } } }] })).toString('base64') } } } } }, {});
    } catch(e) { await reply("❌ *Tic-Tac-Toe Ready!*"); }
});
