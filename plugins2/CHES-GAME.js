// plugins/game.js - All Games in One File

const { cmd } = require('../command');
const config = require('../config');

// ============================================
// 🏎️ GAME 1: HIGHWAY RUSH
// ============================================
cmd({
    pattern: 'cargame',
    alias: ['highway', 'race', 'car'],
    desc: '🏎️ Play Highway Rush - Dodge traffic & collect coins!',
    category: 'game',
    react: '🏎️',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const gameMessage = `🏎️ *HIGHWAY RUSH GAME*

🎮 *How to Play:*
• Use LEFT/RIGHT buttons
• Collect coins 🪙
• Avoid traffic 🚗
• Get high score! 🏆

📊 *Features:*
• Real-time scoring
• Combo system
• Speed increases
• Best score saved

⚡ *Engineered by ${config.BOT_NAME || 'ZETA'}*

💡 *Note:* Game requires WhatsApp web or latest version`;

        try {
            const htmlContent = getHighwayHTML();
            await sendInteractiveMessage(conn, from, htmlContent, '🏎️ Highway Rush', 'game_highway');
        } catch (error) {
            console.log('⚠️ Interactive game failed:', error.message);
            await reply(gameMessage);
        }
    } catch (error) {
        console.error('❌ GAME ERROR:', error);
        return reply(`❌ *Game Error:* ${error.message}`);
    }
});

// ============================================
// ♟️ GAME 2: CHESS
// ============================================
cmd({
    pattern: 'chess',
    alias: ['chessgame', 'playchess'],
    desc: '♟️ Play Chess against AI with difficulty levels!',
    category: 'game',
    react: '♟️',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const gameMessage = `♟️ *CHESS GAME*

🎮 *How to Play:*
• Click a piece to select
• Click highlighted square to move
• Play against AI

📊 *Features:*
• EASY/MED/HARD difficulty
• UNDO moves
• NEW GAME
• Captured pieces display

⚡ *Engineered by ${config.BOT_NAME || 'ZETA'}*

💡 *Note:* Game requires WhatsApp web or latest version`;

        try {
            const htmlContent = getChessHTML();
            await sendInteractiveMessage(conn, from, htmlContent, '♟️ Chess vs AI', 'game_chess');
        } catch (error) {
            console.log('⚠️ Interactive game failed:', error.message);
            await reply(gameMessage);
        }
    } catch (error) {
        console.error('❌ CHESS ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// 🐦 GAME 3: FLAPPY BIRD
// ============================================
cmd({
    pattern: 'flappy',
    alias: ['bird', 'flappybird'],
    desc: '🐦 Play Flappy Bird - Fly through pipes!',
    category: 'game',
    react: '🐦',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const gameMessage = `🐦 *FLAPPY BIRD GAME*

🎮 *How to Play:*
• Tap/Click to fly
• Avoid pipes
• Get high score! 🏆

📊 *Features:*
• EASY/MED/HARD difficulty
• Real-time scoring
• Best score saved

⚡ *Engineered by ${config.BOT_NAME || 'ZETA'}*

💡 *Note:* Game requires WhatsApp web or latest version`;

        try {
            const htmlContent = getFlappyHTML();
            await sendInteractiveMessage(conn, from, htmlContent, '🐦 Flappy Bird', 'game_flappy');
        } catch (error) {
            console.log('⚠️ Interactive game failed:', error.message);
            await reply(gameMessage);
        }
    } catch (error) {
        console.error('❌ FLAPPY ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// 🃏 GAME 4: MEMORY MATCH
// ============================================
cmd({
    pattern: 'memory',
    alias: ['match', 'cards', 'mem'],
    desc: '🃏 Play Memory Card Match - Find matching pairs!',
    category: 'game',
    react: '🃏',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const gameMessage = `🃏 *MEMORY MATCH GAME*

🎮 *How to Play:*
• Click cards to flip
• Find matching pairs
• Complete all pairs!

📊 *Features:*
• 4x4 / 4x6 / 6x6 grids
• Move counter
• Best score saved

⚡ *Engineered by ${config.BOT_NAME || 'ZETA'}*

💡 *Note:* Game requires WhatsApp web or latest version`;

        try {
            const htmlContent = getMemoryHTML();
            await sendInteractiveMessage(conn, from, htmlContent, '🃏 Memory Match', 'game_memory');
        } catch (error) {
            console.log('⚠️ Interactive game failed:', error.message);
            await reply(gameMessage);
        }
    } catch (error) {
        console.error('❌ MEMORY ERROR:', error);
        return reply(`❌ *Error:* ${error.message}`);
    }
});

// ============================================
// 📤 SEND INTERACTIVE MESSAGE FUNCTION
// ============================================
async function sendInteractiveMessage(conn, from, htmlContent, title, id) {
    try {
        await conn.relayMessage(
            from,
            {
                messageContextInfo: {
                    deviceListMetadata: {},
                    deviceListMetadataVersion: 2,
                    botMetadata: {
                        messageDisclaimerText: "",
                        botResponseId: id + "_" + Date.now()
                    }
                },
                botForwardedMessage: {
                    message: {
                        richResponseMessage: {
                            messageType: 1,
                            submessages: [
                                {
                                    messageType: 2,
                                    messageText: title
                                }
                            ],
                            unifiedResponse: {
                                data: Buffer.from(JSON.stringify({
                                    "response_id": id + "_" + Date.now(),
                                    "sections": [
                                        {
                                            "view_model": {
                                                "primitive": {
                                                    "__typename": "GenAIaeacdsnwHtmlPrimitive",
                                                    "payload": htmlContent,
                                                    "trusted_sources": ["zetsu.tech", "thenuxofc.store", "nixel.dev"]
                                                },
                                                "__typename": "GenAISingleLayoutViewModel"
                                            }
                                        }
                                    ]
                                })).toString('base64')
                            },
                            contextInfo: {
                                forwardingScore: 1,
                                isForwarded: true,
                                forwardOrigin: 4
                            }
                        }
                    }
                }
            },
            {}
        );
    } catch (error) {
        throw error;
    }
}

// ============================================
// 🏎️ HIGHWAY RUSH HTML
// ============================================
function getHighwayHTML() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;box-sizing:border-box;margin:0;padding:0}
body{margin:0;background:transparent;font-family:sans-serif;color:#fff;touch-action:none;overflow:hidden}
.wrapper{width:100%;max-width:480px;margin:auto;padding:12px}
.card{background:linear-gradient(180deg,rgba(15,18,26,0.97),rgba(10,12,18,0.97));backdrop-filter:blur(16px);border:2px solid #f59e0b;border-radius:20px;overflow:hidden;box-shadow:0 14px 44px rgba(0,0,0,0.75);padding:14px}
.title{font-size:10px;letter-spacing:1.5px;color:#f59e0b;font-weight:800;text-transform:uppercase;display:flex;align-items:center;gap:6px}
.title .dot{width:6px;height:6px;border-radius:50%;background:#10b981;animation:pulse 1.4s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.score-badge{font-size:20px;font-weight:900;color:#10b981;text-shadow:0 0 12px rgba(16,185,129,0.5)}
.best-badge{font-size:10px;color:#94a3b8}
.stat-row{display:flex;gap:8px;margin-bottom:8px}
.stat-pill{flex:1;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:5px 8px;text-align:center}
.stat-pill .lbl{font-size:8px;letter-spacing:1px;color:#64748b;text-transform:uppercase;font-weight:700}
.stat-pill .val{font-size:13px;font-weight:900;color:#fff}
#game-container{position:relative;width:100%;height:350px;border-radius:14px;overflow:hidden;border:2px solid #1e293b}
canvas{width:100%;height:100%;display:block;background:#1a2332}
.controls{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.btn{padding:14px;font-size:15px;font-weight:800;border:none;border-radius:12px;cursor:pointer;color:#fff;text-align:center}
.btn-left{background:linear-gradient(135deg,#3b82f6,#2563eb)}
.btn-right{background:linear-gradient(135deg,#ec4899,#db2777)}
.btn:active{transform:scale(0.95)}
.credit-bar{margin-top:10px;text-align:center;font-size:10px;font-weight:800;letter-spacing:1.5px;color:#94a3b8;border-top:1px dashed rgba(255,255,255,0.12);padding-top:8px}
.credit-bar span{color:#f59e0b}
</style>
<body>
<div class="wrapper"><div class="card">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
<div><div class="title"><span class="dot"></span>${config.BOT_NAME || 'ZETA'}</div><h2 style="font-size:17px;font-weight:900;color:#fff;margin-top:2px">Highway Rush 🏎️</h2></div>
<div style="text-align:right"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
</div>
<div class="stat-row">
<div class="stat-pill"><div class="lbl">Speed</div><div class="val" id="speedStat">60</div></div>
<div class="stat-pill"><div class="lbl">Combo</div><div class="val" id="comboStat">x1</div></div>
<div class="stat-pill"><div class="lbl">Dodged</div><div class="val" id="dodgeStat">0</div></div>
</div>
<div id="game-container"><canvas id="c"></canvas></div>
<div class="controls"><button class="btn btn-left" id="leftBtn">⬅️ LEFT</button><button class="btn btn-right" id="rightBtn">RIGHT ➡️</button></div>
<div class="credit-bar">Engineered by <span>${config.BOT_NAME || 'ZETA'}</span> ⚡</div>
</div></div>
<script>
(function(){
var cvs=document.getElementById('c'),ctx=cvs.getContext('2d'),scoreEl=document.getElementById('score'),bestEl=document.getElementById('best'),speedStatEl=document.getElementById('speedStat'),comboStatEl=document.getElementById('comboStat'),dodgeStatEl=document.getElementById('dodgeStat');
var W=360,H=350;cvs.width=W;cvs.height=H;
var ROAD_L=26,ROAD_R=W-26,laneCount=4,laneW=(ROAD_R-ROAD_L)/laneCount,lanes=[];for(var li=0;li<laneCount;li++)lanes.push(ROAD_L+laneW*(li+0.5));
var currentLane=1,targetX=lanes[currentLane],playerX=lanes[currentLane],playerY=H-72,playerTilt=0,baseSpeed=5.2,speed=baseSpeed,roadOffset=0,score=0,best=0,dodged=0,combo=1,comboTimer=0,shake=0,flashAlpha=0;
try{best=parseInt(localStorage.getItem('car_best_v2')||'0',10)||0}catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
var traffic=[],coins=[],particles=[],trees=[],gameOver=false,frame=0;
var CAR_PALETTES=[{body:'#ef4444',dark:'#991b1b',light:'#fca5a5'},{body:'#3b82f6',dark:'#1e3a8a',light:'#93c5fd'},{body:'#10b981',dark:'#065f46',light:'#6ee7b7'},{body:'#f59e0b',dark:'#92400e',light:'#fcd34d'},{body:'#8b5cf6',dark:'#4c1d95',light:'#c4b5fd'},{body:'#ec4899',dark:'#831843',light:'#f9a8d4'}];
for(var tc=0;tc<6;tc++)trees.push({x:Math.random()*W,y:Math.random()*H,side:Math.random()<0.5?0:1,size:10+Math.random()*8});
function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function drawCar(cx,cy,w,h,pal,isPlayer,tilt){ctx.save();ctx.translate(cx,cy);if(tilt)ctx.rotate(tilt);ctx.translate(-w/2,-h/2);ctx.fillStyle='#0b0f17';var wheelY=[7,h-16];for(var wi=0;wi<2;wi++){roundRect(-3,wheelY[wi],4,12,2);ctx.fill();roundRect(w-1,wheelY[wi],4,12,2);ctx.fill()}var grad=ctx.createLinearGradient(0,0,w,0);grad.addColorStop(0,pal.dark);grad.addColorStop(0.5,pal.body);grad.addColorStop(1,pal.light);ctx.fillStyle=grad;roundRect(0,0,w,h,6);ctx.fill();ctx.fillStyle='#0b0f17';roundRect(3,8,w-6,h*0.33,4);ctx.fill();ctx.fillStyle='#93c5fd';roundRect(5,10,w-10,h*0.33-4,3);ctx.fill();ctx.restore()}
function explode(x,y,color){for(var i=0;i<20;i++){var angle=Math.random()*Math.PI*2,spd=2+Math.random()*6;particles.push({x:x,y:y,vx:Math.cos(angle)*spd,vy:Math.sin(angle)*spd,color:color,life:1,size:2+Math.random()*3})}shake=10;flashAlpha=0.45}
function spawnTraffic(){var occupied={};for(var i=0;i<traffic.length;i++){if(traffic[i].y<90)occupied[traffic[i].lane]=true}var free=[];for(var l=0;l<laneCount;l++)if(!occupied[l])free.push(l);if(free.length===0)return;var laneIdx=free[Math.floor(Math.random()*free.length)],pal=CAR_PALETTES[Math.floor(Math.random()*CAR_PALETTES.length)];traffic.push({lane:laneIdx,x:lanes[laneIdx],y:-70,w:26,h:44,pal:pal,speed:1.8+Math.random()*2.2,scored:false})}
function spawnCoin(){var laneIdx=Math.floor(Math.random()*laneCount);coins.push({x:lanes[laneIdx],y:-30,r:9,collected:false,spin:0})}
function drawBackground(){ctx.fillStyle='#1e293b';ctx.fillRect(0,0,W,H);ctx.fillStyle='#0d7a4f';ctx.fillRect(0,0,ROAD_L,H);ctx.fillRect(ROAD_R,0,W-ROAD_R,H);ctx.fillStyle='#263143';ctx.fillRect(ROAD_L,0,ROAD_R-ROAD_L,H);ctx.fillStyle='#fde68a';ctx.fillRect(ROAD_L,0,3,H);ctx.fillRect(ROAD_R-3,0,3,H);if(!gameOver)roadOffset=(roadOffset+speed)%44;ctx.fillStyle='rgba(226,232,240,0.85)';for(var l=1;l<laneCount;l++){var lx=ROAD_L+laneW*l;for(var y=-44+roadOffset;y<H;y+=44){ctx.fillRect(lx-2,y,4,22)}}}
function update(){frame++;ctx.save();if(shake>0){var sx=(Math.random()-0.5)*shake,sy=(Math.random()-0.5)*shake;ctx.translate(sx,sy);shake*=0.88;if(shake<0.5)shake=0}ctx.clearRect(-10,-10,W+20,H+20);drawBackground();if(!gameOver){score+=1+Math.floor(combo/2);scoreEl.textContent=String(score).padStart(4,'0');if(score>best){best=score;try{localStorage.setItem('car_best_v2',String(best))}catch(e){}bestEl.textContent='BEST '+String(best).padStart(4,'0')}speed=baseSpeed+Math.min(score/450,4.0);speedStatEl.textContent=Math.round(speed*18);dodgeStatEl.textContent=dodged;comboStatEl.textContent='x'+combo;if(comboTimer>0){comboTimer--}else if(combo>1){combo=1}playerX+=(targetX-playerX)*0.25;playerTilt=(targetX-playerX)*0.004;var spawnGap=Math.max(24,44-Math.floor(score/160));if(frame%spawnGap===0)spawnTraffic();if(frame%65===0)spawnCoin()}for(var c=coins.length-1;c>=0;c--){var coin=coins[c];if(!gameOver){coin.y+=speed;coin.spin+=0.15}var squash=Math.abs(Math.cos(coin.spin));ctx.save();ctx.translate(coin.x,coin.y);ctx.scale(Math.max(0.2,squash),1);ctx.fillStyle='#fbbf24';ctx.beginPath();ctx.arc(0,0,coin.r,0,Math.PI*2);ctx.fill();ctx.restore();var cdx=Math.abs(playerX-coin.x),cdy=Math.abs(playerY+20-coin.y);if(cdx<20&&cdy<24&&!coin.collected&&!gameOver){coin.collected=true;score+=40*combo;combo=Math.min(combo+1,9);comboTimer=90;explode(coin.x,coin.y,'#fbbf24');coins.splice(c,1)}else if(coin.y>H+20){coins.splice(c,1)}}for(var i=traffic.length-1;i>=0;i--){var t=traffic[i];if(!gameOver){t.y+=(speed-t.speed);if(t.y-t.h/2>playerY+10&&!t.scored){t.scored=true;dodged++}}drawCar(t.x,t.y,t.w,t.h,t.pal,false,0);var dx=Math.abs(playerX-t.x),dy=Math.abs(playerY-t.y);if(dx<(t.w+22)/2-4&&dy<(t.h+40)/2-6&&!gameOver){gameOver=true;explode(playerX,playerY+20,'#f59e0b');explode(t.x,t.y+20,t.pal.body)}if(t.y>H+80)traffic.splice(i,1)}if(!gameOver){drawCar(playerX,playerY,26,44,{body:'#f59e0b',dark:'#92400e',light:'#fde68a'},true,playerTilt)}for(var p=particles.length-1;p>=0;p--){var pt=particles[p];pt.x+=pt.vx;pt.y+=pt.vy;pt.life-=0.04;if(pt.life<=0){particles.splice(p,1);continue}ctx.globalAlpha=Math.max(pt.life,0);ctx.fillStyle=pt.color;ctx.beginPath();ctx.arc(pt.x,pt.y,pt.size||3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}if(flashAlpha>0.01){ctx.fillStyle='rgba(255,255,255,'+flashAlpha+')';ctx.fillRect(0,0,W,H);flashAlpha*=0.85}if(gameOver){ctx.fillStyle='rgba(10,12,20,0.85)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#ef4444';ctx.font='900 24px sans-serif';ctx.fillText('💥 CRASHED',W/2,H/2-25);ctx.fillStyle='#ffffff';ctx.font='800 14px sans-serif';ctx.fillText('Score: '+score,W/2,H/2-2);ctx.fillStyle='#94a3b8';ctx.font='600 11px sans-serif';ctx.fillText('Best: '+best,W/2,H/2+18)}ctx.restore();requestAnimationFrame(update)}
function moveLeft(){if(gameOver)return;if(currentLane>0)currentLane--;targetX=lanes[currentLane]}
function moveRight(){if(gameOver)return;if(currentLane<lanes.length-1)currentLane++;targetX=lanes[currentLane]}
function restart(){score=0;dodged=0;combo=1;comboTimer=0;scoreEl.textContent='0000';traffic=[];coins=[];particles=[];currentLane=1;targetX=lanes[currentLane];playerX=lanes[currentLane];speed=baseSpeed;gameOver=false}
document.getElementById('leftBtn').addEventListener('click',moveLeft);document.getElementById('rightBtn').addEventListener('click',moveRight);
cvs.addEventListener('click',function(e){e.preventDefault();if(gameOver){restart();return}var rect=cvs.getBoundingClientRect(),clickX=(e.clientX-rect.left)*(W/rect.width);if(clickX<W/2)moveLeft();else moveRight()});
cvs.addEventListener('touchstart',function(e){e.preventDefault();if(gameOver){restart();return}var rect=cvs.getBoundingClientRect(),touch=e.touches[0],clickX=(touch.clientX-rect.left)*(W/rect.width);if(clickX<W/2)moveLeft();else moveRight()});
update();
})();
</script>
</body>
</html>`;
}

// ============================================
// ♟️ CHESS HTML
// ============================================
function getChessHTML() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;box-sizing:border-box;margin:0;padding:0}
body{margin:0;background:transparent;font-family:sans-serif;color:#fff;touch-action:none;overflow:hidden}
.wrapper{width:100%;max-width:480px;margin:auto;padding:12px}
.card{background:linear-gradient(180deg,rgba(15,18,26,0.97),rgba(10,12,18,0.97));backdrop-filter:blur(16px);border:2px solid #f59e0b;border-radius:20px;overflow:hidden;box-shadow:0 14px 44px rgba(0,0,0,0.75);padding:14px}
.title{font-size:10px;letter-spacing:1.5px;color:#f59e0b;font-weight:800;text-transform:uppercase;display:flex;align-items:center;gap:6px}
.title .dot{width:6px;height:6px;border-radius:50%;background:#10b981;animation:pulse 1.4s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.difficulty-row{display:flex;gap:8px;margin:8px 0}
.diff-btn{flex:1;padding:8px 0;border:2px solid #1e293b;border-radius:10px;background:transparent;color:#94a3b8;font-size:11px;font-weight:700;text-transform:uppercase;cursor:pointer;transition:all .2s}
.diff-btn.active{border-color:#f59e0b;color:#f59e0b;background:rgba(245,158,11,0.1)}
.turn-indicator{text-align:center;font-size:12px;font-weight:700;color:#94a3b8;margin-bottom:8px}
.turn-indicator span{color:#10b981;text-transform:uppercase}
#game-container{position:relative;width:100%;max-width:400px;margin:0 auto;border-radius:14px;overflow:hidden;border:2px solid #1e293b}
canvas{width:100%;height:auto;display:block;aspect-ratio:1/1;background:#1a2332}
.controls{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.btn{padding:14px;font-size:14px;font-weight:800;border:none;border-radius:12px;cursor:pointer;color:#fff;text-align:center}
.btn-undo{background:linear-gradient(135deg,#8b5cf6,#7c3aed)}
.btn-new{background:linear-gradient(135deg,#10b981,#059669)}
.btn:active{transform:scale(0.95)}
.game-status{text-align:center;font-size:14px;font-weight:700;color:#fbbf24;margin-top:8px;padding:6px;border-radius:8px;background:rgba(251,191,36,0.1);border:1px solid rgba(251,191,36,0.2)}
.credit-bar{margin-top:10px;text-align:center;font-size:10px;font-weight:800;letter-spacing:1.5px;color:#94a3b8;border-top:1px dashed rgba(255,255,255,0.12);padding-top:8px}
.credit-bar span{color:#f59e0b}
.captured{display:flex;gap:4px;flex-wrap:wrap;min-height:24px;padding:4px;background:rgba(0,0,0,0.3);border-radius:8px;margin:4px 0;font-size:14px}
.captured-label{font-size:8px;color:#64748b;text-transform:uppercase;letter-spacing:1px}
</style>
<body>
<div class="wrapper"><div class="card">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
<div><div class="title"><span class="dot"></span>${config.BOT_NAME || 'ZETA'}</div><h2 style="font-size:17px;font-weight:900;color:#fff;margin-top:2px">Chess ♟️</h2></div>
<div style="text-align:right"><div style="font-size:16px;font-weight:900;color:#f59e0b" id="statusBadge">VS AI</div><div style="font-size:10px;color:#94a3b8" id="moveCount">Moves: 0</div></div>
</div>
<div class="difficulty-row"><button class="diff-btn active" data-diff="easy">EASY</button><button class="diff-btn" data-diff="med">MED</button><button class="diff-btn" data-diff="hard">HARD</button></div>
<div class="turn-indicator" id="turnIndicator">Your move <span>(White)</span></div>
<div id="game-container"><canvas id="c"></canvas></div>
<div class="captured" id="capturedWhite"><span class="captured-label">⚪ White captured:</span></div>
<div class="captured" id="capturedBlack"><span class="captured-label">⚫ Black captured:</span></div>
<div class="controls"><button class="btn btn-undo" id="undoBtn">↩️ UNDO</button><button class="btn btn-new" id="newBtn">🔄 NEW GAME</button></div>
<div class="game-status" id="gameStatus">White's turn to move</div>
<div class="credit-bar">Engineered by <span>${config.BOT_NAME || 'ZETA'}</span> ⚡</div>
</div></div>
<script>
(function(){
var cvs=document.getElementById('c'),ctx=cvs.getContext('2d');
var SIZE=8,board=[],turn='w',selected=null,validMoves=[],moveHistory=[],moveCount=0,gameOver=false,difficulty='med',capturedWhite=[],capturedBlack=[],aiThinking=false;
var PIECE_VALUES={p:1,n:3,b:3,r:5,q:9,k:100};
function initBoard(){board=[['r','n','b','q','k','b','n','r'],['p','p','p','p','p','p','p','p'],['','','','','','','',''],['','','','','','','',''],['','','','','','','',''],['','','','','','','',''],['P','P','P','P','P','P','P','P'],['R','N','B','Q','K','B','N','R']];turn='w';selected=null;validMoves=[];moveHistory=[];moveCount=0;gameOver=false;capturedWhite=[];capturedBlack=[];aiThinking=false;updateUI()}
function getPieceColor(p){if(!p)return null;return p===p.toUpperCase()?'w':'b'}
function cloneBoard(b){return b.map(r=>[...r])}
function findKing(b,c){var king=c==='w'?'K':'k';for(var r=0;r<SIZE;r++)for(var c2=0;c2<SIZE;c2++)if(b[r][c2]===king)return{r:r,c:c2};return null}
function inBounds(r,c){return r>=0&&r<SIZE&&c>=0&&c<SIZE}
function getLegalMoves(b,r,c,checkKing){var piece=b[r][c];if(!piece)return[];var color=getPieceColor(piece),moves=[],enemy=color==='w'?'b':'w',type=piece.toLowerCase();if(type==='p'){var dir=color==='w'?-1:1,startRow=color==='w'?6:1;if(inBounds(r+dir,c)&&!b[r+dir][c]){moves.push({r:r+dir,c:c});if(r===startRow&&!b[r+2*dir][c])moves.push({r:r+2*dir,c:c})}for(var dc of[-1,1])if(inBounds(r+dir,c+dc)&&b[r+dir][c+dc]&&getPieceColor(b[r+dir][c+dc])===enemy)moves.push({r:r+dir,c:c+dc})}else if(type==='n'){var knightMoves=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];for(var km of knightMoves){var nr=r+km[0],nc=c+km[1];if(inBounds(nr,nc)&&(!b[nr][nc]||getPieceColor(b[nr][nc])===enemy))moves.push({r:nr,c:nc})}}else if(type==='b'){for(var d of[[-1,-1],[-1,1],[1,-1],[1,1]])for(var i=1;i<SIZE;i++){var nr=r+d[0]*i,nc=c+d[1]*i;if(!inBounds(nr,nc))break;if(!b[nr][nc])moves.push({r:nr,c:nc});else{if(getPieceColor(b[nr][nc])===enemy)moves.push({r:nr,c:nc});break}}}else if(type==='r'){for(var d of[[-1,0],[1,0],[0,-1],[0,1]])for(var i=1;i<SIZE;i++){var nr=r+d[0]*i,nc=c+d[1]*i;if(!inBounds(nr,nc))break;if(!b[nr][nc])moves.push({r:nr,c:nc});else{if(getPieceColor(b[nr][nc])===enemy)moves.push({r:nr,c:nc});break}}}else if(type==='q'){for(var d of[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]])for(var i=1;i<SIZE;i++){var nr=r+d[0]*i,nc=c+d[1]*i;if(!inBounds(nr,nc))break;if(!b[nr][nc])moves.push({r:nr,c:nc});else{if(getPieceColor(b[nr][nc])===enemy)moves.push({r:nr,c:nc});break}}}else if(type==='k'){for(var d of[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]){var nr=r+d[0],nc=c+d[1];if(inBounds(nr,nc)&&(!b[nr][nc]||getPieceColor(b[nr][nc])===enemy))moves.push({r:nr,c:nc})}}if(checkKing!==false){var filtered=[];for(var m of moves){var testBoard=cloneBoard(b);testBoard[m.r][m.c]=testBoard[r][c];testBoard[r][c]='';if(!isInCheck(testBoard,color))filtered.push(m)}return filtered}return moves}
function isInCheck(b,c){var king=findKing(b,c);if(!king)return true;var enemy=c==='w'?'b':'w';for(var r=0;r<SIZE;r++)for(var c2=0;c2<SIZE;c2++){var piece=b[r][c2];if(piece&&getPieceColor(piece)===enemy){var attacks=getLegalMoves(b,r,c2,false);for(var a of attacks)if(a.r===king.r&&a.c===king.c)return true}}return false}
function getAllMoves(b,c){var moves=[];for(var r=0;r<SIZE;r++)for(var c2=0;c2<SIZE;c2++){var piece=b[r][c2];if(piece&&getPieceColor(piece)===c){var legal=getLegalMoves(b,r,c2);for(var m of legal)moves.push({fromR:r,fromC:c2,toR:m.r,toC:m.c})}}return moves}
function makeMove(b,fromR,fromC,toR,toC){var captured=b[toR][toC];b[toR][toC]=b[fromR][fromC];b[fromR][fromC]='';return captured}
function undoMove(b,fromR,fromC,toR,toC,captured){b[fromR][fromC]=b[toR][toC];b[toR][toC]=captured}
function evaluateBoard(b){var score=0;for(var r=0;r<SIZE;r++)for(var c=0;c<SIZE;c++){var piece=b[r][c];if(!piece)continue;var val=PIECE_VALUES[piece.toLowerCase()]||0;if(piece===piece.toUpperCase())score+=val;else score-=val}return score}
function minimax(b,depth,alpha,beta,isMaximizing,color){if(depth===0)return{score:evaluateBoard(b)};var moves=getAllMoves(b,color);if(moves.length===0){if(isInCheck(b,color))return{score:isMaximizing?-9999+(10-depth):9999-(10-depth)};return{score:0}}var bestMove=moves[0];if(isMaximizing){var maxEval=-Infinity;for(var m of moves){var testBoard=cloneBoard(b),captured=makeMove(testBoard,m.fromR,m.fromC,m.toR,m.toC),result=minimax(testBoard,depth-1,alpha,beta,false,color==='w'?'b':'w');undoMove(testBoard,m.fromR,m.fromC,m.toR,m.toC,captured);if(result.score>maxEval){maxEval=result.score;bestMove=m}alpha=Math.max(alpha,maxEval);if(beta<=alpha)break}return{score:maxEval,move:bestMove}}else{var minEval=Infinity;for(var m of moves){var testBoard=cloneBoard(b),captured=makeMove(testBoard,m.fromR,m.fromC,m.toR,m.toC),result=minimax(testBoard,depth-1,alpha,beta,true,color==='w'?'b':'w');undoMove(testBoard,m.fromR,m.fromC,m.toR,m.toC,captured);if(result.score<minEval){minEval=result.score;bestMove=m}beta=Math.min(beta,minEval);if(beta<=alpha)break}return{score:minEval,move:bestMove}}}
function getAIMove(){var depth=difficulty==='easy'?1:difficulty==='med'?2:3;var result=minimax(board,depth,-Infinity,Infinity,false,'b');return result.move}
function drawBoard(){var rect=cvs.getBoundingClientRect(),size=rect.width;cvs.width=size;cvs.height=size;var cellSize=size/SIZE,colors=['#f0d9b5','#b58863'];for(var r=0;r<SIZE;r++)for(var c=0;c<SIZE;c++){ctx.fillStyle=colors[(r+c)%2];ctx.fillRect(c*cellSize,r*cellSize,cellSize,cellSize)}if(selected){ctx.fillStyle='rgba(255,255,0,0.4)';ctx.fillRect(selected.c*cellSize,selected.r*cellSize,cellSize,cellSize)}for(var m of validMoves){ctx.fillStyle='rgba(0,255,0,0.3)';ctx.beginPath();ctx.arc(m.c*cellSize+cellSize/2,m.r*cellSize+cellSize/2,cellSize/4,0,Math.PI*2);ctx.fill()}var pieceUnicode={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};ctx.textAlign='center';ctx.textBaseline='middle';for(var r=0;r<SIZE;r++)for(var c=0;c<SIZE;c++){var piece=board[r][c];if(!piece)continue;var color=getPieceColor(piece);ctx.fillStyle=color==='w'?'#fff':'#000';ctx.shadowColor='rgba(0,0,0,0.5)';ctx.shadowBlur=5;ctx.font=(cellSize*0.8)+'px serif';ctx.fillText(pieceUnicode[piece]||piece,c*cellSize+cellSize/2,r*cellSize+cellSize/2+2);ctx.shadowBlur=0;ctx.strokeStyle=color==='w'?'#aaa':'#333';ctx.lineWidth=1;ctx.strokeText(pieceUnicode[piece]||piece,c*cellSize+cellSize/2,r*cellSize+cellSize/2+2)}}
function makePlayerMove(fromR,fromC,toR,toC){var captured=makeMove(board,fromR,fromC,toR,toC);moveHistory.push({fromR:fromR,fromC:fromC,toR:toR,toC:toC,captured:captured,piece:board[toR][toC]});moveCount++;document.getElementById('moveCount').textContent='Moves: '+moveCount;if(captured){if(captured===captured.toUpperCase())capturedWhite.push(captured);else capturedBlack.push(captured);updateCaptured()}turn='b';selected=null;validMoves=[];updateUI();var moves=getAllMoves(board,turn);if(moves.length===0){gameOver=true;if(isInCheck(board,turn))document.getElementById('gameStatus').textContent='🏆 Checkmate! '+(turn==='w'?'Black':'White')+' wins!';else document.getElementById('gameStatus').textContent='🤝 Stalemate! Draw!';document.getElementById('turnIndicator').textContent='Game Over';drawBoard();return}aiThinking=true;document.getElementById('turnIndicator').textContent='AI thinking 🤔';document.getElementById('gameStatus').textContent='AI is thinking...';drawBoard();setTimeout(function(){var aiMove=getAIMove();if(aiMove){var captured2=makeMove(board,aiMove.fromR,aiMove.fromC,aiMove.toR,aiMove.toC);moveHistory.push({fromR:aiMove.fromR,fromC:aiMove.fromC,toR:aiMove.toR,toC:aiMove.toC,captured:captured2,piece:board[aiMove.toR][aiMove.toC]});moveCount++;document.getElementById('moveCount').textContent='Moves: '+moveCount;if(captured2){if(captured2===captured2.toUpperCase())capturedWhite.push(captured2);else capturedBlack.push(captured2);updateCaptured()}turn='w';aiThinking=false;var moves2=getAllMoves(board,turn);if(moves2.length===0){gameOver=true;if(isInCheck(board,turn))document.getElementById('gameStatus').textContent='🏆 Checkmate! '+(turn==='w'?'Black':'White')+' wins!';else document.getElementById('gameStatus').textContent='🤝 Stalemate! Draw!';document.getElementById('turnIndicator').textContent='Game Over'}else{document.getElementById('gameStatus').textContent='Your turn (White)';document.getElementById('turnIndicator').innerHTML='Your move <span>(White)</span>'}updateUI()}else{aiThinking=false;turn='w';document.getElementById('gameStatus').textContent='Your turn (White)';document.getElementById('turnIndicator').innerHTML='Your move <span>(White)</span>';updateUI()}},300)}
function handleCanvasClick(e){if(aiThinking||gameOver)return;var rect=cvs.getBoundingClientRect(),clientX=e.clientX||(e.touches&&e.touches[0].clientX),clientY=e.clientY||(e.touches&&e.touches[0].clientY),x=(clientX-rect.left)*(cvs.width/rect.width),y=(clientY-rect.top)*(cvs.height/rect.height),cellSize=cvs.width/SIZE,r=Math.floor(y/cellSize),c=Math.floor(x/cellSize);if(r<0||r>=SIZE||c<0||c>=SIZE)return;var piece=board[r][c];if(selected){for(var m of validMoves){if(m.r===r&&m.c===c){makePlayerMove(selected.r,selected.c,r,c);return}}if(piece&&getPieceColor(piece)==='w'){selected={r:r,c:c};validMoves=getLegalMoves(board,r,c);updateUI();return}selected=null;validMoves=[];updateUI();return}if(piece&&getPieceColor(piece)==='w'){var moves=getLegalMoves(board,r,c);if(moves.length>0){selected={r:r,c:c};validMoves=moves;updateUI()}}}
function undoMove(){if(aiThinking||gameOver||moveHistory.length===0)return;for(var i=0;i<2&&moveHistory.length>0;i++){var last=moveHistory.pop();board[last.fromR][last.fromC]=last.piece;board[last.toR][last.toC]=last.captured||'';moveCount--;if(last.captured){if(last.captured===last.captured.toUpperCase())capturedWhite.pop();else capturedBlack.pop();updateCaptured()}}turn='w';selected=null;validMoves=[];gameOver=false;document.getElementById('moveCount').textContent='Moves: '+moveCount;document.getElementById('gameStatus').textContent='Your turn (White)';document.getElementById('turnIndicator').innerHTML='Your move <span>(White)</span>';updateUI()}
function newGame(){if(aiThinking)return;initBoard();gameOver=false;document.getElementById('gameStatus').textContent='Your turn (White)';document.getElementById('turnIndicator').innerHTML='Your move <span>(White)</span>';document.getElementById('moveCount').textContent='Moves: 0';capturedWhite=[];capturedBlack=[];updateCaptured();updateUI()}
function updateUI(){drawBoard()}
function updateCaptured(){document.getElementById('capturedWhite').innerHTML='<span class="captured-label">⚪ White captured:</span> '+capturedWhite.map(p=>'♟♞♝♜♛♚'['pnbrqk'.indexOf(p.toLowerCase())]||p).join(' ');document.getElementById('capturedBlack').innerHTML='<span class="captured-label">⚫ Black captured:</span> '+capturedBlack.map(p=>'♟♞♝♜♛♚'['pnbrqk'.indexOf(p.toLowerCase())]||p).join(' ')}
cvs.addEventListener('pointerdown',handleCanvasClick);cvs.addEventListener('touchstart',function(e){e.preventDefault();handleCanvasClick(e)});
document.getElementById('undoBtn').addEventListener('click',undoMove);document.getElementById('newBtn').addEventListener('click',newGame);
document.querySelectorAll('.diff-btn').forEach(function(btn){btn.addEventListener('click',function(e){e.preventDefault();document.querySelectorAll('.diff-btn').forEach(function(b){b.classList.remove('active')});this.classList.add('active');difficulty=this.getAttribute('data-diff');newGame()})});
initBoard();updateUI();window.addEventListener('resize',function(){drawBoard()});setTimeout(function(){drawBoard()},100);
})();
</script>
</body>
</html>`;
}

// ============================================
// 🐦 FLAPPY BIRD HTML
// ============================================
function getFlappyHTML() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;box-sizing:border-box;margin:0;padding:0}
body{margin:0;background:transparent;font-family:sans-serif;color:#fff;touch-action:none;overflow:hidden}
.wrapper{width:100%;max-width:480px;margin:auto;padding:12px}
.card{background:linear-gradient(180deg,rgba(15,18,26,0.97),rgba(10,12,18,0.97));backdrop-filter:blur(16px);border:2px solid #f59e0b;border-radius:20px;overflow:hidden;box-shadow:0 14px 44px rgba(0,0,0,0.75);padding:14px}
.title{font-size:10px;letter-spacing:1.5px;color:#f59e0b;font-weight:800;text-transform:uppercase;display:flex;align-items:center;gap:6px}
.title .dot{width:6px;height:6px;border-radius:50%;background:#10b981;animation:pulse 1.4s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.score-badge{font-size:20px;font-weight:900;color:#10b981;text-shadow:0 0 12px rgba(16,185,129,0.5)}
.best-badge{font-size:10px;color:#94a3b8}
.diff-row{display:flex;gap:8px;margin:8px 0}
.diff-btn{flex:1;padding:8px 0;border:2px solid #1e293b;border-radius:10px;background:transparent;color:#94a3b8;font-size:11px;font-weight:700;text-transform:uppercase;cursor:pointer;transition:all .2s}
.diff-btn.active{border-color:#f59e0b;color:#f59e0b;background:rgba(245,158,11,0.1)}
#game-container{position:relative;width:100%;height:450px;border-radius:14px;overflow:hidden;border:2px solid #1e293b}
canvas{width:100%;height:100%;display:block;background:#1a2332}
.restart-btn{width:100%;padding:12px;border-radius:10px;border:2px solid #1e293b;background:transparent;color:#94a3b8;font-weight:700;font-size:12px;text-transform:uppercase;cursor:pointer;margin-top:10px}
.restart-btn:active{transform:scale(0.95)}
.credit-bar{margin-top:10px;text-align:center;font-size:10px;font-weight:800;letter-spacing:1.5px;color:#94a3b8;border-top:1px dashed rgba(255,255,255,0.12);padding-top:8px}
.credit-bar span{color:#f59e0b}
</style>
<body>
<div class="wrapper"><div class="card">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
<div><div class="title"><span class="dot"></span>${config.BOT_NAME || 'ZETA'}</div><h2 style="font-size:17px;font-weight:900;color:#fff;margin-top:2px">Flappy Bird 🐦</h2></div>
<div style="text-align:right"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
</div>
<div class="diff-row"><button class="diff-btn active" data-diff="easy">EASY</button><button class="diff-btn" data-diff="med">MED</button><button class="diff-btn" data-diff="hard">HARD</button></div>
<div id="game-container"><canvas id="c"></canvas></div>
<button class="restart-btn" id="restartBtn">🔄 NEW GAME</button>
<div class="credit-bar">Engineered by <span>${config.BOT_NAME || 'ZETA'}</span> ⚡</div>
</div></div>
<script>
(function(){
var c=document.getElementById('c'),ctx=c.getContext('2d'),scoreEl=document.getElementById('score'),bestEl=document.getElementById('best');
var W=360,H=450;c.width=W;c.height=H;
var bird={x:50,y:H/2,r:15,vy:0,gravity:0.25,jump:-5.5},pipes=[],frame=0,score=0,best=0,gameOver=false,difficulty='med',pipeGap=120,pipeSpeed=3;
try{best=parseInt(localStorage.getItem('flappy_best')||'0',10)||0}catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
function getGap(){return difficulty==='easy'?150:difficulty==='hard'?90:120}
function getSpeed(){return difficulty==='easy'?2:difficulty==='hard'?4.5:3}
function drawBackground(){var grad=ctx.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#87CEEB');grad.addColorStop(0.6,'#4A90D9');grad.addColorStop(1,'#2C3E50');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);ctx.fillStyle='#2ECC71';ctx.fillRect(0,H-30,W,30);ctx.fillStyle='#27AE60';for(var i=0;i<W;i+=20)ctx.fillRect(i,H-30,2,10)}
function drawBird(){ctx.save();ctx.translate(bird.x,bird.y);var angle=bird.vy*0.1;if(angle>0.5)angle=0.5;ctx.rotate(angle);ctx.fillStyle='#F1C40F';ctx.beginPath();ctx.arc(0,0,bird.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#E67E22';ctx.beginPath();ctx.arc(0,0,bird.r-4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#FFFFFF';ctx.beginPath();ctx.arc(5,-4,4,0,Math.PI*2);ctx.fill();ctx.fillStyle='#000';ctx.beginPath();ctx.arc(6,-4,2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#E67E22';ctx.beginPath();ctx.moveTo(bird.r,0);ctx.lineTo(bird.r+12,-4);ctx.lineTo(bird.r+12,4);ctx.closePath();ctx.fill();ctx.restore()}
function drawPipes(){ctx.shadowColor='rgba(0,0,0,0.3)';ctx.shadowBlur=10;for(var i=0;i<pipes.length;i++){var p=pipes[i];ctx.fillStyle='#27AE60';ctx.shadowBlur=10;ctx.fillRect(p.x,0,30,p.top);ctx.fillRect(p.x,p.top+p.gap,30,H-p.top-p.gap);ctx.fillStyle='#2ECC71';ctx.fillRect(p.x-4,p.top-20,38,20);ctx.fillRect(p.x-4,p.top+p.gap,38,20)}ctx.shadowBlur=0}
function update(){frame++;ctx.clearRect(0,0,W,H);drawBackground();if(!gameOver){bird.vy+=bird.gravity;bird.y+=bird.vy;pipeSpeed=getSpeed();pipeGap=getGap();if(frame%Math.floor(120/pipeSpeed)===0){var top=Math.random()*(H-pipeGap-100)+50;pipes.push({x:W,top:top,gap:pipeGap,scored:false})}}bird.y=Math.max(bird.r,Math.min(H-30-bird.r,bird.y));for(var i=pipes.length-1;i>=0;i--){var p=pipes[i];if(!gameOver)p.x-=pipeSpeed;if(p.x+30<0){pipes.splice(i,1);continue}if(!p.scored&&p.x+15<bird.x-bird.r){p.scored=true;if(!gameOver){score++;scoreEl.textContent=String(score).padStart(4,'0');if(score>best){best=score;try{localStorage.setItem('flappy_best',String(best))}catch(e){}bestEl.textContent='BEST '+String(best).padStart(4,'0')}}}if(!gameOver){if(bird.x+bird.r>p.x&&bird.x-bird.r<p.x+30){if(bird.y-bird.r<p.top||bird.y+bird.r>p.top+p.gap){gameOver=true}}}}if(!gameOver&&bird.y+bird.r>H-30){gameOver=true}drawPipes();drawBird();if(gameOver){ctx.fillStyle='rgba(0,0,0,0.6)';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#EF4444';ctx.font='900 28px sans-serif';ctx.fillText('GAME OVER',W/2,H/2-30);ctx.fillStyle='#FFF';ctx.font='800 16px sans-serif';ctx.fillText('Score: '+score,W/2,H/2+10);ctx.fillStyle='#94A3B8';ctx.font='600 12px sans-serif';ctx.fillText('Best: '+best,W/2,H/2+35);ctx.fillStyle='#FBBF24';ctx.font='700 14px sans-serif';ctx.fillText('TAP TO RESTART',W/2,H/2+65)}requestAnimationFrame(update)}
function jump(){if(gameOver){reset();return}bird.vy=bird.jump}
function reset(){bird.y=H/2;bird.vy=0;pipes=[];score=0;scoreEl.textContent='0000';frame=0;gameOver=false}
document.getElementById('c').addEventListener('click',function(e){e.preventDefault();jump()});document.getElementById('c').addEventListener('touchstart',function(e){e.preventDefault();jump()});document.getElementById('restartBtn').addEventListener('click',reset);
document.querySelectorAll('.diff-btn').forEach(function(btn){btn.addEventListener('click',function(e){e.preventDefault();document.querySelectorAll('.diff-btn').forEach(function(b){b.classList.remove('active')});this.classList.add('active');difficulty=this.getAttribute('data-diff');reset()})});
update();
})();
</script>
</body>
</html>`;
}

// ============================================
// 🃏 MEMORY MATCH HTML
// ============================================
function getMemoryHTML() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;box-sizing:border-box;margin:0;padding:0}
body{margin:0;background:transparent;font-family:sans-serif;color:#fff;touch-action:none;overflow:hidden}
.wrapper{width:100%;max-width:480px;margin:auto;padding:12px}
.card{background:linear-gradient(180deg,rgba(15,18,26,0.97),rgba(10,12,18,0.97));backdrop-filter:blur(16px);border:2px solid #f59e0b;border-radius:20px;overflow:hidden;box-shadow:0 14px 44px rgba(0,0,0,0.75);padding:14px}
.title{font-size:10px;letter-spacing:1.5px;color:#f59e0b;font-weight:800;text-transform:uppercase;display:flex;align-items:center;gap:6px}
.title .dot{width:6px;height:6px;border-radius:50%;background:#10b981;animation:pulse 1.4s infinite}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}
.score-badge{font-size:20px;font-weight:900;color:#10b981;text-shadow:0 0 12px rgba(16,185,129,0.5)}
.best-badge{font-size:10px;color:#94a3b8}
.stat-row{display:flex;gap:8px;margin-bottom:8px}
.stat-pill{flex:1;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:5px 8px;text-align:center}
.stat-pill .lbl{font-size:8px;letter-spacing:1px;color:#64748b;text-transform:uppercase;font-weight:700}
.stat-pill .val{font-size:13px;font-weight:900;color:#fff}
.diff-row{display:flex;gap:8px;margin:8px 0}
.diff-btn{flex:1;padding:8px 0;border:2px solid #1e293b;border-radius:10px;background:transparent;color:#94a3b8;font-size:11px;font-weight:700;text-transform:uppercase;cursor:pointer;transition:all .2s}
.diff-btn.active{border-color:#f59e0b;color:#f59e0b;background:rgba(245,158,11,0.1)}
#game-container{position:relative;width:100%;height:400px;border-radius:14px;overflow:hidden;border:2px solid #1e293b;padding:8px;background:#1a2332;display:grid;gap:8px}
.mem-card{background:linear-gradient(135deg,#1e293b,#0f172a);border-radius:10px;display:flex;justify-content:center;align-items:center;font-size:28px;cursor:pointer;border:2px solid #334155;transition:all .3s ease;min-height:60px}
.mem-card.flipped{background:linear-gradient(135deg,#f59e0b,#d97706);border-color:#f59e0b;transform:scale(0.95)}
.mem-card.matched{background:linear-gradient(135deg,#10b981,#059669);border-color:#10b981;cursor:default;opacity:0.7}
.mem-card:active{transform:scale(0.9)}
.restart-btn{width:100%;padding:12px;border-radius:10px;border:2px solid #1e293b;background:transparent;color:#94a3b8;font-weight:700;font-size:12px;text-transform:uppercase;cursor:pointer;margin-top:10px}
.restart-btn:active{transform:scale(0.95)}
.credit-bar{margin-top:10px;text-align:center;font-size:10px;font-weight:800;letter-spacing:1.5px;color:#94a3b8;border-top:1px dashed rgba(255,255,255,0.12);padding-top:8px}
.credit-bar span{color:#f59e0b}
</style>
<body>
<div class="wrapper"><div class="card">
<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
<div><div class="title"><span class="dot"></span>${config.BOT_NAME || 'ZETA'}</div><h2 style="font-size:17px;font-weight:900;color:#fff;margin-top:2px">Memory Match 🃏</h2></div>
<div style="text-align:right"><div class="score-badge" id="score">0000</div><div class="best-badge" id="best">BEST 0000</div></div>
</div>
<div class="diff-row"><button class="diff-btn active" data-diff="4">4×4</button><button class="diff-btn" data-diff="6">4×6</button><button class="diff-btn" data-diff="8">6×6</button></div>
<div class="stat-row"><div class="stat-pill"><div class="lbl">Moves</div><div class="val" id="movesStat">0</div></div><div class="stat-pill"><div class="lbl">Matches</div><div class="val" id="matchesStat">0</div></div></div>
<div id="game-container"></div>
<button class="restart-btn" id="restartBtn">🔄 NEW GAME</button>
<div class="credit-bar">Engineered by <span>${config.BOT_NAME || 'ZETA'}</span> ⚡</div>
</div></div>
<script>
(function(){
var container=document.getElementById('game-container'),scoreEl=document.getElementById('score'),bestEl=document.getElementById('best'),movesStatEl=document.getElementById('movesStat'),matchesStatEl=document.getElementById('matchesStat');
var gridSize=4,cards=[],flipped=[],matched=[],moves=0,matches=0,score=0,best=0,canFlip=true,timeout=null;
try{best=parseInt(localStorage.getItem('memory_best')||'0',10)||0}catch(e){}
bestEl.textContent='BEST '+String(best).padStart(4,'0');
var emojis=['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔','🐧','🐦','🐤','🐣','🐺','🦄','🐴','🦋'];
function initGame(size){gridSize=size;var total=size*size,pairs=total/2,selectedEmojis=[];for(var i=0;i<pairs;i++)selectedEmojis.push(emojis[i%emojis.length]);var deck=[];for(var i=0;i<pairs;i++){deck.push(selectedEmojis[i]);deck.push(selectedEmojis[i])}for(var i=deck.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),temp=deck[i];deck[i]=deck[j];deck[j]=temp}cards=deck;flipped=[];matched=[];moves=0;matches=0;score=0;canFlip=true;if(timeout){clearTimeout(timeout);timeout=null}render()}
function render(){var cols=gridSize;container.style.gridTemplateColumns='repeat('+cols+',1fr)';container.innerHTML='';for(var i=0;i<cards.length;i++){var el=document.createElement('div');el.className='mem-card';el.dataset.index=i;if(matched.includes(i)){el.classList.add('matched');el.textContent=cards[i]}else if(flipped.includes(i)){el.classList.add('flipped');el.textContent=cards[i]}else{el.textContent='❓'}el.addEventListener('click',function(e){e.preventDefault();handleCardClick(parseInt(this.dataset.index))});el.addEventListener('touchstart',function(e){e.preventDefault();handleCardClick(parseInt(this.dataset.index))});container.appendChild(el)}scoreEl.textContent=String(score).padStart(4,'0');movesStatEl.textContent=moves;matchesStatEl.textContent=matches}
function handleCardClick(index){if(!canFlip)return;if(flipped.includes(index))return;if(matched.includes(index))return;if(flipped.length===2)return;flipped.push(index);render();if(flipped.length===2){canFlip=false;moves++;var idx1=flipped[0],idx2=flipped[1];if(cards[idx1]===cards[idx2]){matched.push(idx1,idx2);matches++;score+=10;if(score>best){best=score;try{localStorage.setItem('memory_best',String(best))}catch(e){}bestEl.textContent='BEST '+String(best).padStart(4,'0')}flipped=[];canFlip=true;render();if(matched.length===cards.length){setTimeout(function(){alert('🎉 You won! Score: '+score)},300)}}else{timeout=setTimeout(function(){flipped=[];canFlip=true;render();timeout=null},800)}render()}}
document.getElementById('restartBtn').addEventListener('click',function(e){e.preventDefault();if(timeout){clearTimeout(timeout);timeout=null}initGame(gridSize)});
document.querySelectorAll('.diff-btn').forEach(function(btn){btn.addEventListener('click',function(e){e.preventDefault();document.querySelectorAll('.diff-btn').forEach(function(b){b.classList.remove('active')});this.classList.add('active');var size=parseInt(this.getAttribute('data-diff'));if(size===4)gridSize=4;else if(size===6)gridSize=6;else if(size===8)gridSize=8;else gridSize=4;if(timeout){clearTimeout(timeout);timeout=null}initGame(gridSize)})});
initGame(4);
})();
</script>
</body>
</html>`;
}