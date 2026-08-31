// plugins/zombiesurvival.js

const { cmd } = require('../command');
const config = require('../config');

// ============================================
// 🧟 COMMAND: .ZOMBIESURVIVAL
// ============================================
cmd({
    pattern: 'zombiesurvival',
    desc: 'Play advanced Zombie Survival game',
    category: 'fun',
    react: '🧟',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        // Simple fallback message
        const gameMessage = `🧟 *ZOMBIE SURVIVAL*

Survive endless zombie waves, unlock powerful weapons, defeat bosses and become the ultimate survivor! 🔥

🎮 Features:
• 10 Weapons
• 10 Zombie Types
• 5 Bosses
• Permanent Upgrades
• Shop
• XP & Levels
• Missions
• Achievements
• Daily Rewards
• Local Leaderboard

⚡ *Engineered by Udhanika*

⚠️ Your WhatsApp version may not support the interactive game.`;

        try {
            const htmlContent = buildZombieSurvivalHTML();

            await conn.relayMessage(
                from,
                {
                    messageContextInfo: {
                        deviceListMetadata: {},
                        deviceListMetadataVersion: 2,
                        botMetadata: {
                            messageDisclaimerText: "",
                            botResponseId: "zombiesurvival_" + Date.now()
                        }
                    },
                    botForwardedMessage: {
                        message: {
                            richResponseMessage: {
                                messageType: 1,
                                submessages: [
                                    {
                                        messageType: 2,
                                        messageText: "Zombie Survival 🧟"
                                    }
                                ],
                                unifiedResponse: {
                                    data: Buffer.from(JSON.stringify({
                                        "response_id": "zombiesurvival_" + Date.now(),
                                        "sections": [
                                            {
                                                "view_model": {
                                                    "primitive": {
                                                        "__typename": "GenAIaeacdsnwHtmlPrimitive",
                                                        "payload": htmlContent,
                                                        "trusted_sources": ["zetsu.tech"]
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
            console.log('⚠️ Interactive game failed, sending fallback:', error.message);
            await reply(gameMessage);
        }

    } catch (error) {
        console.error('❌ ZOMBIE SURVIVAL ERROR:', error);
        return reply(`❌ *Game Error:* ${error.message}`);
    }
});

// ============================================
// HTML BUILDER — returns the full self-contained game document
// ============================================
function buildZombieSurvivalHTML() {
return `<style>
* { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; box-sizing: border-box; margin: 0; padding: 0; touch-action: none; }
html, body { width: 100%; height: 100%; overflow: hidden; background: #05070c; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #fff; }
#zsWrap { position: relative; width: 100%; max-width: 480px; margin: auto; height: 640px; border-radius: 18px; overflow: hidden; border: 2px solid #22d3ee; box-shadow: 0 14px 44px rgba(0,0,0,0.8); background: #05070c; }
#zsCanvas { position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: block; background: #05070c; }
.zs-glass { background: linear-gradient(180deg, rgba(10,14,22,0.92), rgba(6,9,15,0.96)); backdrop-filter: blur(10px); border: 1px solid rgba(34,211,238,0.35); border-radius: 16px; box-shadow: 0 8px 30px rgba(0,0,0,0.6); }
.zs-screen { position: absolute; inset: 0; display: none; flex-direction: column; padding: 14px; overflow-y: auto; z-index: 5; }
.zs-screen.active { display: flex; }
.zs-title { text-align: center; font-size: 24px; font-weight: 900; letter-spacing: 1px; text-shadow: 0 0 16px rgba(34,211,238,0.7); margin-bottom: 2px; }
.zs-sub { text-align: center; font-size: 10px; letter-spacing: 3px; color: #4ade80; font-weight: 800; margin-bottom: 10px; }
.zs-brand { text-align: center; font-size: 9px; letter-spacing: 2px; color: #a78bfa; font-weight: 800; }
.zs-footer { text-align: center; font-size: 9px; color: #94a3b8; margin-top: auto; padding-top: 8px; border-top: 1px dashed rgba(255,255,255,0.12); }
.zs-footer span { color: #22d3ee; font-weight: 800; }
.zs-profile { display:flex; justify-content:space-between; gap:6px; margin: 8px 0; }
.zs-pill { flex:1; padding:6px 4px; text-align:center; border-radius:10px; font-size:10px; font-weight:800; }
.zs-btn { padding: 12px 10px; margin: 5px 0; border-radius: 12px; border: none; font-weight: 900; font-size: 14px; color: #fff; cursor: pointer; text-align:center; }
.zs-btn:active { transform: scale(0.96); }
.zs-btn-play { background: linear-gradient(135deg,#22c55e,#15803d); box-shadow: 0 0 18px rgba(34,197,94,0.5); font-size:16px; }
.zs-btn-menu { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); }
.zs-grid2 { display:grid; grid-template-columns: 1fr 1fr; gap:8px; }
.zs-row { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; border-radius:10px; background: rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); margin-bottom:6px; }
.zs-back { position:absolute; top:10px; right:10px; z-index:20; background: rgba(0,0,0,0.5); border:1px solid rgba(255,255,255,0.2); color:#fff; border-radius:8px; padding:4px 10px; font-size:12px; font-weight:800; }
#zsHud { position:absolute; top:0; left:0; right:0; padding:8px; z-index:4; pointer-events:none; }
#zsHudTop { display:flex; justify-content:space-between; font-size:10px; font-weight:800; }
#zsBars { margin-top:4px; }
.zs-barTrack { width:100%; height:9px; border-radius:5px; background: rgba(255,255,255,0.12); overflow:hidden; margin-top:3px; }
.zs-barFill { height:100%; border-radius:5px; }
#zsBossBar { display:none; margin-top:6px; }
#zsCombo { position:absolute; top:70px; left:0; right:0; text-align:center; font-size:20px; font-weight:900; color:#facc15; text-shadow:0 0 10px #f59e0b; z-index:4; pointer-events:none; }
#zsBanner { position:absolute; top:40%; left:0; right:0; text-align:center; z-index:6; pointer-events:none; }
#zsControls { position:absolute; bottom:0; left:0; right:0; z-index:6; padding:10px; display:flex; justify-content:space-between; align-items:flex-end; }
#zsJoyBase { width:92px; height:92px; border-radius:50%; background: rgba(255,255,255,0.08); border:2px solid rgba(34,211,238,0.5); position:relative; }
#zsJoyStick { width:40px; height:40px; border-radius:50%; background: rgba(34,211,238,0.7); position:absolute; left:26px; top:26px; }
.zs-actionCol { display:flex; flex-direction:column; align-items:flex-end; gap:8px; }
.zs-actBtn { width:64px; height:64px; border-radius:50%; border:2px solid rgba(255,255,255,0.25); font-size:11px; font-weight:900; color:#fff; display:flex; align-items:center; justify-content:center; text-align:center; }
#zsFireBtn { width:78px; height:78px; background: radial-gradient(circle, #ef4444, #7f1d1d); box-shadow:0 0 20px rgba(239,68,68,0.6); font-size:13px; }
#zsAbilityBtn { background: radial-gradient(circle, #a855f7, #4c1d95); }
#zsReloadBtn { background: radial-gradient(circle, #f59e0b, #78350f); }
#zsPauseBtn { position:absolute; top:8px; right:8px; z-index:7; width:30px; height:30px; border-radius:8px; background: rgba(0,0,0,0.45); border:1px solid rgba(255,255,255,0.2); color:#fff; font-size:14px; }
.zs-cardRow { display:flex; flex-direction:column; gap:8px; margin-top:10px; }
.zs-card { padding:10px; border-radius:12px; text-align:left; }
.zs-toast { position:absolute; left:10px; right:10px; top:100px; text-align:center; z-index:8; padding:8px; border-radius:10px; font-size:12px; font-weight:800; display:none; }
input.zs-input { width:100%; padding:10px; border-radius:10px; background: rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); color:#fff; font-size:14px; margin-top:8px; }
</style>
<body>
<div id="zsWrap">
  <canvas id="zsCanvas"></canvas>

  <div id="zsHud" style="display:none;">
    <div id="zsHudTop">
      <div>SCORE <b id="zsScore">0</b><br><span style="color:#94a3b8">BEST <span id="zsBest">0</span></span></div>
      <div style="text-align:center">WAVE <b id="zsWave">1</b><br><span style="color:#94a3b8">KILLS <span id="zsKills">0</span></span></div>
      <div style="text-align:right">🪙 <b id="zsCoinsHud">0</b><br><span style="color:#94a3b8" id="zsAmmoHud">-/-</span></div>
    </div>
    <div id="zsBars">
      <div style="font-size:9px; color:#f87171;">❤️ HP</div>
      <div class="zs-barTrack"><div class="zs-barFill" id="zsHpFill" style="width:100%;background:linear-gradient(90deg,#dc2626,#f87171);"></div></div>
      <div style="font-size:9px; color:#38bdf8; margin-top:3px;">LV <span id="zsLevelHud">1</span> XP</div>
      <div class="zs-barTrack"><div class="zs-barFill" id="zsXpFill" style="width:0%;background:linear-gradient(90deg,#0284c7,#38bdf8);"></div></div>
      <div id="zsBossBar">
        <div style="font-size:9px; color:#a855f7;" id="zsBossName">BOSS</div>
        <div class="zs-barTrack"><div class="zs-barFill" id="zsBossFill" style="width:100%;background:linear-gradient(90deg,#7e22ce,#c084fc);"></div></div>
      </div>
      <div id="zsBuffs" style="margin-top:4px; font-size:14px;"></div>
    </div>
  </div>

  <div id="zsCombo"></div>
  <div id="zsBanner"></div>
  <div id="zsToast" class="zs-toast zs-glass"></div>
  <button id="zsPauseBtn" style="display:none;">⏸️</button>

  <div id="zsControls" style="display:none;">
    <div id="zsJoyBase"><div id="zsJoyStick"></div></div>
    <div class="zs-actionCol">
      <button id="zsAbilityBtn" class="zs-actBtn">⚡<br>ABILITY</button>
      <button id="zsFireBtn" class="zs-actBtn">🔥<br>FIRE</button>
      <button id="zsReloadBtn" class="zs-actBtn">🔄<br>RELOAD</button>
    </div>
  </div>

  <!-- MAIN MENU -->
  <div id="scr-menu" class="zs-screen active">
    <div class="zs-title">🧟 ZOMBIE SURVIVAL</div>
    <div class="zs-sub">SURVIVE. UPGRADE. DESTROY.</div>
    <div class="zs-profile">
      <div class="zs-pill zs-glass">LV <span id="mLevel">1</span></div>
      <div class="zs-pill zs-glass">⭐ <span id="mXp">0</span>/<span id="mXpMax">100</span></div>
      <div class="zs-pill zs-glass">🪙 <span id="mCoins">0</span></div>
      <div class="zs-pill zs-glass">💀 <span id="mKills">0</span></div>
    </div>
    <button class="zs-btn zs-btn-play" id="btnPlay">▶️ PLAY</button>
    <div class="zs-grid2">
      <button class="zs-btn zs-btn-menu" id="btnArmory">🔫 ARMORY</button>
      <button class="zs-btn zs-btn-menu" id="btnShop">🛒 SHOP</button>
      <button class="zs-btn zs-btn-menu" id="btnUpgrades">⬆️ UPGRADES</button>
      <button class="zs-btn zs-btn-menu" id="btnLeaderboard">🏆 LEADERBOARD</button>
      <button class="zs-btn zs-btn-menu" id="btnMissions">🎯 MISSIONS</button>
      <button class="zs-btn zs-btn-menu" id="btnAchievements">🏅 ACHIEVEMENTS</button>
      <button class="zs-btn zs-btn-menu" id="btnDaily">🎁 DAILY</button>
      <button class="zs-btn zs-btn-menu" id="btnSettings">⚙️ SETTINGS</button>
    </div>
    <div class="zs-footer">Engineered by <span>Udhanika</span> ⚡ · ZETA MD</div>
  </div>

  <!-- ARMORY -->
  <div id="scr-armory" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">🔫 ARMORY</div>
    <div id="armoryList" style="margin-top:8px;"></div>
  </div>

  <!-- SHOP -->
  <div id="scr-shop" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">🛒 SHOP</div>
    <div class="zs-sub">🪙 <span id="shopCoins">0</span></div>
    <div id="shopList" style="margin-top:6px;"></div>
  </div>

  <!-- UPGRADES -->
  <div id="scr-upgrades" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">⬆️ PERMANENT UPGRADES</div>
    <div class="zs-sub">🪙 <span id="upgCoins">0</span></div>
    <div id="upgList" style="margin-top:6px;"></div>
  </div>

  <!-- LEADERBOARD -->
  <div id="scr-leaderboard" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">🏆 LOCAL LEADERBOARD</div>
    <div id="lbList" style="margin-top:8px;"></div>
  </div>

  <!-- MISSIONS -->
  <div id="scr-missions" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">🎯 DAILY MISSIONS</div>
    <div id="missionsList" style="margin-top:8px;"></div>
  </div>

  <!-- ACHIEVEMENTS -->
  <div id="scr-achievements" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">🏅 ACHIEVEMENTS</div>
    <div id="achList" style="margin-top:8px;"></div>
  </div>

  <!-- DAILY REWARD -->
  <div id="scr-daily" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">🎁 DAILY REWARD</div>
    <div id="dailyList" style="margin-top:8px;"></div>
    <button class="zs-btn zs-btn-play" id="btnClaimDaily">CLAIM</button>
  </div>

  <!-- SETTINGS -->
  <div id="scr-settings" class="zs-screen">
    <button class="zs-back" data-back>✕</button>
    <div class="zs-title" style="font-size:18px;">⚙️ SETTINGS</div>
    <div class="zs-row"><span>🔊 Sound</span><button class="zs-btn zs-btn-menu" id="toggleSound" style="width:70px;margin:0;">ON</button></div>
    <div class="zs-row"><span>📳 Vibration</span><button class="zs-btn zs-btn-menu" id="toggleVibe" style="width:70px;margin:0;">ON</button></div>
    <div class="zs-row"><span>🎨 Quality</span><button class="zs-btn zs-btn-menu" id="toggleQuality" style="width:70px;margin:0;">HIGH</button></div>
    <button class="zs-btn zs-btn-menu" id="btnResetData" style="border-color:#ef4444; color:#f87171; margin-top:14px;">🗑️ RESET ALL DATA</button>
    <div id="resetConfirm" style="display:none; margin-top:10px;" class="zs-glass">
      <div style="padding:10px;">
        <div style="font-weight:900; color:#f87171;">⚠️ ARE YOU SURE?</div>
        <div style="font-size:11px; color:#cbd5e1; margin:6px 0;">This will delete all progress.</div>
        <div class="zs-grid2">
          <button class="zs-btn zs-btn-menu" id="btnCancelReset">CANCEL</button>
          <button class="zs-btn" style="background:#ef4444;" id="btnConfirmReset">RESET</button>
        </div>
      </div>
    </div>
  </div>

  <!-- LEVEL UP CARD SCREEN -->
  <div id="scr-levelup" class="zs-screen">
    <div class="zs-title" style="font-size:20px;">⬆️ LEVEL UP!</div>
    <div class="zs-sub" style="color:#e2e8f0;">CHOOSE ONE</div>
    <div class="zs-cardRow" id="levelupCards"></div>
  </div>

  <!-- PAUSE MENU -->
  <div id="scr-pause" class="zs-screen">
    <div class="zs-title" style="font-size:20px;">⏸️ GAME PAUSED</div>
    <button class="zs-btn zs-btn-play" id="btnResume">▶️ RESUME</button>
    <button class="zs-btn zs-btn-menu" id="btnRestart">🔄 RESTART</button>
    <button class="zs-btn zs-btn-menu" id="btnPauseMenu">🏠 MAIN MENU</button>
  </div>

  <!-- GAME OVER -->
  <div id="scr-gameover" class="zs-screen">
    <div class="zs-title" style="font-size:24px; color:#ef4444;">💀 GAME OVER</div>
    <div class="zs-glass" style="padding:12px; margin-top:8px;">
      <div class="zs-grid2" style="font-size:12px; text-align:center;">
        <div>SCORE<br><b id="goScore" style="font-size:18px;">0</b></div>
        <div>WAVE<br><b id="goWave" style="font-size:18px;">0</b></div>
        <div>KILLS<br><b id="goKills" style="font-size:18px;">0</b></div>
        <div>LEVEL<br><b id="goLevel" style="font-size:18px;">0</b></div>
        <div>COINS<br><b id="goCoins" style="font-size:18px;">0</b></div>
        <div>BEST<br><b id="goBest" style="font-size:18px;">0</b></div>
      </div>
    </div>
    <input class="zs-input" id="goNickname" maxlength="12" placeholder="Enter nickname for leaderboard">
    <button class="zs-btn zs-btn-play" id="btnSaveScore">SAVE SCORE</button>
    <button class="zs-btn zs-btn-menu" id="btnPlayAgain">🔄 PLAY AGAIN</button>
    <button class="zs-btn zs-btn-menu" id="btnGoMenu">🏠 MAIN MENU</button>
    <button class="zs-btn zs-btn-menu" id="btnGoLeaderboard">🏆 LEADERBOARD</button>
  </div>

</div>

<script>
(function(){
'use strict';

// ============================================
// DATA TABLES
// ============================================
var WEAPONS = [
  { id:'pistol', name:'Pistol', icon:'🔫', damage:25, fireRate:350, magazine:12, reloadTime:900, bulletSpeed:9, spread:0.03, projectiles:1, price:0, unlocked:true, level:1 },
  { id:'smg', name:'SMG', icon:'🔥', damage:14, fireRate:100, magazine:35, reloadTime:1400, bulletSpeed:10, spread:0.09, projectiles:1, price:800, unlocked:false, level:1 },
  { id:'shotgun', name:'Shotgun', icon:'💥', damage:65, fireRate:800, magazine:6, reloadTime:1600, bulletSpeed:8, spread:0.22, projectiles:5, price:1500, unlocked:false, level:1 },
  { id:'rifle', name:'Assault Rifle', icon:'⚔️', damage:32, fireRate:180, magazine:30, reloadTime:1500, bulletSpeed:11, spread:0.05, projectiles:1, price:2200, unlocked:false, level:1 },
  { id:'sniper', name:'Sniper', icon:'🎯', damage:180, fireRate:1200, magazine:5, reloadTime:1800, bulletSpeed:16, spread:0.005, projectiles:1, price:3200, unlocked:false, level:1 },
  { id:'plasma', name:'Plasma Gun', icon:'⚡', damage:80, fireRate:300, magazine:20, reloadTime:1300, bulletSpeed:12, spread:0.02, projectiles:1, price:4500, unlocked:false, level:1 },
  { id:'rocket', name:'Rocket Launcher', icon:'🚀', damage:250, fireRate:1500, magazine:3, reloadTime:2200, bulletSpeed:7, spread:0.01, projectiles:1, price:6500, unlocked:false, level:1, aoe:70 },
  { id:'flamethrower', name:'Flamethrower', icon:'🔥', damage:12, fireRate:60, magazine:80, reloadTime:1700, bulletSpeed:6, spread:0.25, projectiles:1, price:5000, unlocked:false, level:1, dot:true },
  { id:'railgun', name:'Railgun', icon:'⚡', damage:500, fireRate:2200, magazine:2, reloadTime:2600, bulletSpeed:20, spread:0, projectiles:1, price:9000, unlocked:false, level:1, pierce:true },
  { id:'infinity', name:'Infinity Blaster', icon:'🌌', damage:750, fireRate:250, magazine:50, reloadTime:1000, bulletSpeed:14, spread:0.01, projectiles:1, price:15000, unlocked:false, level:1 }
];
for (var wi=0; wi<WEAPONS.length; wi++){ WEAPONS[wi].ammo = WEAPONS[wi].magazine; }

var ZOMBIE_TYPES = [
  { type:'walker', hp:60, speed:0.8, damage:8, size:16, color:'#4ade80', xp:8, coinMin:5, coinMax:15, attackCooldown:900 },
  { type:'runner', hp:40, speed:1.8, damage:7, size:14, color:'#facc15', xp:10, coinMin:10, coinMax:20, attackCooldown:700 },
  { type:'tank', hp:350, speed:0.45, damage:25, size:26, color:'#78716c', xp:35, coinMin:25, coinMax:50, attackCooldown:1200 },
  { type:'crawler', hp:55, speed:2.3, damage:10, size:12, color:'#f97316', xp:12, coinMin:8, coinMax:18, attackCooldown:650 },
  { type:'spitter', hp:90, speed:0.7, damage:14, size:16, color:'#84cc16', xp:18, coinMin:12, coinMax:22, attackCooldown:1400, ranged:true },
  { type:'bomber', hp:100, speed:1.0, damage:35, size:18, color:'#dc2626', xp:20, coinMin:15, coinMax:28, attackCooldown:1000, explodes:true },
  { type:'vampire', hp:130, speed:1.5, damage:12, size:17, color:'#be123c', xp:24, coinMin:16, coinMax:30, attackCooldown:900, regen:true },
  { type:'shield', hp:250, speed:0.6, damage:18, size:20, color:'#0ea5e9', xp:28, coinMin:20, coinMax:36, attackCooldown:1000, shielded:true },
  { type:'mutant', hp:600, speed:0.75, damage:40, size:28, color:'#7c3aed', xp:50, coinMin:35, coinMax:60, attackCooldown:1100 },
  { type:'reaper', hp:1000, speed:1.1, damage:45, size:24, color:'#111827', xp:80, coinMin:50, coinMax:90, attackCooldown:1000, teleports:true }
];

var BOSSES = [
  { name:'The Butcher', icon:'🪓', hp:1800, speed:0.6, damage:40, color:'#dc2626', ability:'melee-smash' },
  { name:'Toxic King', icon:'☣️', hp:2400, speed:0.55, damage:30, color:'#84cc16', ability:'poison' },
  { name:'Shadow Reaper', icon:'☠️', hp:3000, speed:0.7, damage:35, color:'#1f2937', ability:'teleport' },
  { name:'Mega Mutant', icon:'👹', hp:4200, speed:0.5, damage:55, color:'#7c3aed', ability:'ground-slam' },
  { name:'Death Machine', icon:'💀', hp:5500, speed:0.5, damage:45, color:'#0ea5e9', ability:'ranged-barrage' }
];

var ABILITIES = [
  { id:'bomb', name:'Bomb', icon:'🔥', cooldown:9000, desc:'Damages all nearby zombies' },
  { id:'lightning', name:'Lightning', icon:'⚡', cooldown:11000, desc:'Hits multiple enemies' },
  { id:'freeze', name:'Freeze', icon:'❄️', cooldown:14000, desc:'Slows all zombies' },
  { id:'nuclear', name:'Nuclear Blast', icon:'☢️', cooldown:25000, desc:'Massive area damage' },
  { id:'shield', name:'Energy Shield', icon:'🛡️', cooldown:16000, desc:'Temporary invulnerability' }
];

var POWERUP_TYPES = ['medkit','rapidfire','doubledmg','shield','magnet','slowtime','infiniteammo'];
var POWERUP_ICON = { medkit:'❤️', rapidfire:'⚡', doubledmg:'💥', shield:'🛡️', magnet:'🧲', slowtime:'❄️', infiniteammo:'🔥' };

var PERM_UPGRADES = [
  { id:'maxhp', cat:'Survivor', name:'Max HP', icon:'❤️', perLevel:0.06, max:20, baseCost:150 },
  { id:'movespeed', cat:'Survivor', name:'Movement Speed', icon:'🏃', perLevel:0.03, max:15, baseCost:150 },
  { id:'armor', cat:'Survivor', name:'Armor', icon:'🛡️', perLevel:1, max:20, baseCost:180 },
  { id:'lifesteal', cat:'Survivor', name:'Life Steal', icon:'🩸', perLevel:0.01, max:10, baseCost:220 },
  { id:'damage', cat:'Combat', name:'Damage', icon:'🔫', perLevel:0.05, max:20, baseCost:200 },
  { id:'critchance', cat:'Combat', name:'Critical Chance', icon:'🎯', perLevel:0.01, max:20, baseCost:200 },
  { id:'critdamage', cat:'Combat', name:'Critical Damage', icon:'💥', perLevel:0.05, max:20, baseCost:200 },
  { id:'firerate', cat:'Combat', name:'Fire Rate', icon:'⚡', perLevel:0.03, max:15, baseCost:220 },
  { id:'coinbonus', cat:'Economy', name:'Coin Bonus', icon:'🪙', perLevel:0.05, max:15, baseCost:180 },
  { id:'xpbonus', cat:'Economy', name:'XP Bonus', icon:'⭐', perLevel:0.05, max:15, baseCost:180 },
  { id:'dropchance', cat:'Economy', name:'Drop Chance', icon:'🎁', perLevel:0.03, max:10, baseCost:200 },
  { id:'magnetrange', cat:'Utility', name:'Magnet Range', icon:'🧲', perLevel:0.06, max:15, baseCost:150 },
  { id:'pickuprange', cat:'Utility', name:'Pickup Range', icon:'📦', perLevel:0.05, max:15, baseCost:150 }
];

var ACHIEVEMENTS = [
  { id:'firstblood', name:'FIRST BLOOD', desc:'Kill your first zombie', cond:function(s){return s.lifetimeKills>=1;} },
  { id:'slayer', name:'ZOMBIE SLAYER', desc:'Kill 100 zombies', cond:function(s){return s.lifetimeKills>=100;} },
  { id:'massacre', name:'MASSACRE', desc:'Kill 1000 zombies', cond:function(s){return s.lifetimeKills>=1000;} },
  { id:'bosshunter', name:'BOSS HUNTER', desc:'Defeat 10 bosses', cond:function(s){return s.lifetimeBossKills>=10;} },
  { id:'survivor', name:'SURVIVOR', desc:'Reach Wave 10', cond:function(s){return s.bestWave>=10;} },
  { id:'legend', name:'LEGEND', desc:'Reach Wave 25', cond:function(s){return s.bestWave>=25;} },
  { id:'rich', name:'RICH', desc:'Collect 10,000 coins', cond:function(s){return s.lifetimeCoins>=10000;} },
  { id:'arsenal', name:'ARSENAL', desc:'Unlock 5 weapons', cond:function(s){return countUnlockedWeapons()>=5;} },
  { id:'fullarsenal', name:'FULL ARSENAL', desc:'Unlock all weapons', cond:function(s){return countUnlockedWeapons()>=WEAPONS.length;} },
  { id:'critmaster', name:'CRITICAL MASTER', desc:'Get 100 critical hits', cond:function(s){return s.lifetimeCrits>=100;} },
  { id:'untouchable', name:'UNTOUCHABLE', desc:'Survive 5 waves without taking damage', cond:function(s){return s.noDamageWaveStreak>=5;} },
  { id:'comboking', name:'COMBO KING', desc:'Reach x20 combo', cond:function(s){return s.bestCombo>=20;} },
  { id:'nuclear', name:'NUCLEAR', desc:'Use Nuclear Blast 25 times', cond:function(s){return s.nuclearUses>=25;} },
  { id:'maxpower', name:'MAX POWER', desc:'Max one permanent upgrade', cond:function(s){return hasMaxedUpgrade();} },
  { id:'immortal', name:'IMMORTAL', desc:'Reach Wave 50', cond:function(s){return s.bestWave>=50;} }
];

var MISSION_POOL = [
  { id:'kill50', desc:'🧟 Kill 50 Zombies', target:50, type:'kills', reward:500 },
  { id:'kill100', desc:'🔫 Kill 100 Zombies', target:100, type:'kills', reward:1000 },
  { id:'wave10', desc:'🌊 Reach Wave 10', target:10, type:'wave', reward:1500 },
  { id:'boss1', desc:'💀 Defeat 1 Boss', target:1, type:'boss', reward:2000 },
  { id:'crit20', desc:'🎯 Get 20 Critical Hits', target:20, type:'crits', reward:750 }
];

var DAILY_REWARDS = [100,200,300,500,750,1000,'weapon'];

// ============================================
// SAVE / LOAD SYSTEM
// ============================================
var SAVE_KEY = 'zombiesurvival_save_v2';
var BEST_KEY = 'zombiesurvival_best_v2';
var STATS_KEY = 'zombiesurvival_stats_v2';
var SETTINGS_KEY = 'zombiesurvival_settings_v2';
var LB_KEY = 'zombiesurvival_leaderboard_v2';
var MISSIONS_KEY = 'zombiesurvival_missions_v2';
var DAILY_KEY = 'zombiesurvival_daily_v2';

function safeGet(key, fallback){
  try {
    var raw = localStorage.getItem(key);
    if (!raw) return fallback;
    var parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch(e){
    try { localStorage.removeItem(key); } catch(e2){}
    return fallback;
  }
}
function safeSet(key, val){
  try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch(e){ return false; }
}

var defaultSave = function(){
  return {
    coins: 0, level: 1, xp: 0, xpMax: 100,
    weapons: JSON.parse(JSON.stringify(WEAPONS)),
    permUpgrades: {}
  };
};
var defaultStats = function(){
  return {
    lifetimeKills:0, lifetimeBossKills:0, lifetimeCoins:0, lifetimeCrits:0,
    bestWave:0, bestCombo:0, noDamageWaveStreak:0, nuclearUses:0,
    achievements: {}
  };
};
var defaultSettings = function(){ return { sound:true, vibration:true, quality:'high' }; };

var SAVE = safeGet(SAVE_KEY, defaultSave());
var BEST = safeGet(BEST_KEY, 0);
var STATS = safeGet(STATS_KEY, defaultStats());
var SETTINGS = safeGet(SETTINGS_KEY, defaultSettings());
var LEADERBOARD = safeGet(LB_KEY, []);
var MISSIONS_STATE = safeGet(MISSIONS_KEY, null);
var DAILY_STATE = safeGet(DAILY_KEY, { streak:0, lastClaim:null });

// merge weapon unlock data safely if new weapons were added since last save
if (!SAVE.weapons || SAVE.weapons.length < WEAPONS.length) {
  var have = {};
  (SAVE.weapons||[]).forEach(function(w){ have[w.id]=w; });
  var merged = WEAPONS.map(function(w){
    return have[w.id] ? have[w.id] : JSON.parse(JSON.stringify(w));
  });
  SAVE.weapons = merged;
}

function todayStr(){ var d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); }

function ensureMissions(){
  var t = todayStr();
  if (!MISSIONS_STATE || MISSIONS_STATE.date !== t) {
    MISSIONS_STATE = { date:t, progress:{}, claimed:{} };
    MISSION_POOL.forEach(function(ms){ MISSIONS_STATE.progress[ms.id]=0; MISSIONS_STATE.claimed[ms.id]=false; });
    safeSet(MISSIONS_KEY, MISSIONS_STATE);
  }
}
ensureMissions();

function saveAll(){
  safeSet(SAVE_KEY, SAVE);
  safeSet(BEST_KEY, BEST);
  safeSet(STATS_KEY, STATS);
  safeSet(SETTINGS_KEY, SETTINGS);
  safeSet(LB_KEY, LEADERBOARD);
  safeSet(MISSIONS_KEY, MISSIONS_STATE);
  safeSet(DAILY_KEY, DAILY_STATE);
}

function countUnlockedWeapons(){
  var c=0; SAVE.weapons.forEach(function(w){ if(w.unlocked) c++; }); return c;
}
function hasMaxedUpgrade(){
  for (var i=0;i<PERM_UPGRADES.length;i++){
    var u=PERM_UPGRADES[i];
    if ((SAVE.permUpgrades[u.id]||0) >= u.max) return true;
  }
  return false;
}

// ============================================
// SOUND (Web Audio API, generated tones only)
// ============================================
var audioCtx = null;
function getAudioCtx(){
  if (!SETTINGS.sound) return null;
  try {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    return audioCtx;
  } catch(e){ return null; }
}
function playTone(freq, duration, type, vol){
  try {
    var ctx = getAudioCtx();
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    gain.gain.value = (vol!==undefined?vol:0.08);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (duration||0.1));
    osc.stop(ctx.currentTime + (duration||0.1) + 0.02);
  } catch(e){ /* silently disable */ }
}
var SFX = {
  shoot:function(){ playTone(420,0.06,'square',0.05); },
  reload:function(){ playTone(220,0.15,'sawtooth',0.05); },
  hit:function(){ playTone(160,0.05,'square',0.06); },
  zombieDeath:function(){ playTone(90,0.2,'sawtooth',0.07); },
  coin:function(){ playTone(880,0.08,'sine',0.05); },
  xp:function(){ playTone(660,0.08,'sine',0.04); },
  levelup:function(){ playTone(523,0.12,'sine',0.08); playTone(784,0.18,'sine',0.08); },
  bossWarning:function(){ playTone(110,0.4,'sawtooth',0.1); },
  bossDeath:function(){ playTone(70,0.6,'sawtooth',0.12); },
  click:function(){ playTone(500,0.04,'square',0.04); },
  gameover:function(){ playTone(140,0.5,'sawtooth',0.1); },
  powerup:function(){ playTone(700,0.15,'triangle',0.07); },
  ability:function(){ playTone(300,0.25,'sawtooth',0.09); }
};
function vibrate(pattern){
  try { if (SETTINGS.vibration && navigator.vibrate) navigator.vibrate(pattern); } catch(e){}
}

// ============================================
// DOM refs
// ============================================
function $(id){ return document.getElementById(id); }
var canvas = $('zsCanvas');
var ctx2d = null;
try { ctx2d = canvas.getContext('2d'); } catch(e){ ctx2d = null; }

var screens = ['menu','armory','shop','upgrades','leaderboard','missions','achievements','daily','settings','levelup','pause','gameover'];
function showScreen(name){
  screens.forEach(function(s){ $('scr-'+s).classList.remove('active'); });
  if (name) $('scr-'+name).classList.add('active');
}
function hideAllScreens(){ screens.forEach(function(s){ $('scr-'+s).classList.remove('active'); }); }

// ============================================
// CANVAS SIZE / RESPONSIVE
// ============================================
var W = 360, H = 640, DPR = 1;
function resizeCanvas(){
  try {
    var wrap = $('zsWrap');
    var rect = wrap.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height;
    canvas.width = Math.floor(W*DPR);
    canvas.height = Math.floor(H*DPR);
    canvas.style.width = W+'px';
    canvas.style.height = H+'px';
    if (ctx2d) ctx2d.setTransform(DPR,0,0,DPR,0,0);
  } catch(e){}
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);
document.addEventListener('visibilitychange', function(){
  if (document.hidden && RUN.active && !RUN.paused) pauseGame();
});

// ============================================
// RUN STATE
// ============================================
var RUN = {
  active:false, paused:false, over:false,
  wave:1, score:0, kills:0, combo:1, comboTimer:0,
  player:null, weaponId:'pistol',
  zombies:[], bullets:[], particles:[], coinsDrop:[], powerups:[], floatTexts:[],
  boss:null, bossActive:false,
  spawnTimer:0, waveZombiesToSpawn:0, waveZombiesAlive:0, waveClearedAt:0, waveCountdown:0, waveState:'active',
  abilityCooldowns:{}, activeBuffs:{},
  atmosphere:'day', atmosphereShift:0, bloodMoon:false,
  screenShake:0,
  runXpEvents:0, permApplied:false,
  noDamageThisWave:true,
  joyActive:false, joyDX:0, joyDY:0,
  aimAngle:0
};

function permMult(id){
  var lvl = SAVE.permUpgrades[id]||0;
  var def = PERM_UPGRADES.filter(function(u){return u.id===id;})[0];
  if (!def) return 0;
  return lvl*def.perLevel;
}

function newPlayer(){
  var maxHp = Math.round(100*(1+permMult('maxhp')));
  return {
    x: W/2, y: H/2, r: 14,
    maxHealth: maxHp, health: maxHp,
    speed: 2.2*(1+permMult('movespeed')),
    damageMult: 1+permMult('damage'),
    fireRateMult: 1+permMult('firerate'),
    criticalChance: 0.05+permMult('critchance'),
    criticalDamage: 1.5+permMult('critdamage'),
    armor: permMult('armor')*1,
    lifeSteal: permMult('lifesteal'),
    magnetRange: 40*(1+permMult('magnetrange')),
    pickupRange: 24*(1+permMult('pickuprange')),
    facing: 0
  };
}

function currentWeapon(){
  var list = SAVE.weapons;
  for (var i=0;i<list.length;i++) if (list[i].id===RUN.weaponId) return list[i];
  return list[0];
}

// ============================================
// GAME INIT / START
// ============================================
function startRun(){
  RUN.active = true; RUN.paused=false; RUN.over=false;
  RUN.wave = 1; RUN.score=0; RUN.kills=0; RUN.combo=1; RUN.comboTimer=0;
  RUN.zombies=[]; RUN.bullets=[]; RUN.particles=[]; RUN.coinsDrop=[]; RUN.powerups=[]; RUN.floatTexts=[];
  RUN.boss=null; RUN.bossActive=false;
  RUN.abilityCooldowns={}; RUN.activeBuffs={};
  RUN.atmosphere='day'; RUN.atmosphereShift=0; RUN.bloodMoon=false;
  RUN.player = newPlayer();
  var w = currentWeapon(); w.ammo = w.magazine;
  RUN.player.facing = 0;
  RUN.noDamageThisWave = true;
  hideAllScreens();
  $('zsHud').style.display='block';
  $('zsControls').style.display='flex';
  $('zsPauseBtn').style.display='block';
  $('zsBest').textContent = BEST;
  startWave();
  lastTs = performance.now();
  if (!rafId) rafId = requestAnimationFrame(loop);
}

function backToMenu(){
  RUN.active=false;
  $('zsHud').style.display='none';
  $('zsControls').style.display='none';
  $('zsPauseBtn').style.display='none';
  refreshMenuProfile();
  showScreen('menu');
}

function pauseGame(){
  if (!RUN.active || RUN.over) return;
  RUN.paused = true;
  showScreen('pause');
}
function resumeGame(){
  RUN.paused = false;
  hideAllScreens();
  lastTs = performance.now();
}

// ============================================
// WAVE MANAGEMENT
// ============================================
function waveDifficulty(wave){
  return {
    hpMult: 1 + (wave-1)*0.14,
    speedMult: Math.min(1 + (wave-1)*0.03, 2.2),
    dmgMult: 1 + (wave-1)*0.08,
    count: Math.min(6 + Math.floor(wave*1.8), 40)
  };
}

function startWave(){
  RUN.waveState = 'active';
  RUN.noDamageThisWave = true;
  var isBossWave = RUN.wave % 5 === 0;
  updateAtmosphere();
  maybeTriggerRandomEvent();
  if (isBossWave) {
    spawnBoss();
  } else {
    var diff = waveDifficulty(RUN.wave);
    RUN.waveZombiesToSpawn = diff.count;
    RUN.waveZombiesAlive = 0;
    RUN.spawnTimer = 0;
  }
}

function updateAtmosphere(){
  var phase = Math.floor((RUN.wave-1)/3) % 4;
  RUN.atmosphere = ['day','dusk','night','bloodmoon'][phase];
  RUN.bloodMoon = RUN.atmosphere==='bloodmoon';
}

function maybeTriggerRandomEvent(){
  if (Math.random() < 0.18 && RUN.wave>2) {
    var events = ['bloodmoon','goldrush','toxicstorm','powersurge','bossrush'];
    var ev = events[Math.floor(Math.random()*events.length)];
    triggerEvent(ev);
  }
}
function triggerEvent(ev){
  var labels = { bloodmoon:'🩸 BLOOD MOON', goldrush:'💰 GOLD RUSH', toxicstorm:'☣️ TOXIC STORM', powersurge:'⚡ POWER SURGE', bossrush:'👑 BOSS RUSH' };
  showBanner(labels[ev]||ev, 2200);
  RUN.activeBuffs['event_'+ev] = Date.now() + 15000;
  if (ev==='bloodmoon') RUN.bloodMoon = true;
  if (ev==='bossrush') {
    for (var i=0;i<3;i++) spawnZombie(true);
  }
}

function spawnZombie(elite){
  var diff = waveDifficulty(RUN.wave);
  var def = ZOMBIE_TYPES[Math.floor(Math.random()*ZOMBIE_TYPES.length)];
  var angle = Math.random()*Math.PI*2;
  var dist = Math.max(W,H)*0.62;
  var x = RUN.player.x + Math.cos(angle)*dist;
  var y = RUN.player.y + Math.sin(angle)*dist;
  var hpMult = diff.hpMult * (elite?1.6:1) * (RUN.bloodMoon?1.25:1);
  var spMult = diff.speedMult * (elite?1.2:1) * (RUN.bloodMoon?1.3:1);
  var z = {
    def:def, x:x, y:y, hp:Math.round(def.hp*hpMult), maxHp:Math.round(def.hp*hpMult),
    speed:def.speed*spMult, damage:Math.round(def.damage*diff.dmgMult),
    size:def.size, attackTimer:0, regenTimer:0, teleTimer: def.teleports?3000+Math.random()*2000:0,
    slowUntil:0
  };
  RUN.zombies.push(z);
  RUN.waveZombiesAlive++;
}

function spawnBoss(){
  var idx = Math.min(Math.floor(RUN.wave/5)-1, BOSSES.length-1);
  var def = BOSSES[idx];
  var diff = waveDifficulty(RUN.wave);
  RUN.boss = {
    def:def, x:RUN.player.x, y: -80,
    hp: Math.round(def.hp*(1+(RUN.wave-5)*0.06)), maxHp: Math.round(def.hp*(1+(RUN.wave-5)*0.06)),
    speed: def.speed, damage: Math.round(def.damage*diff.dmgMult),
    attackTimer:0, abilityTimer:2500, size:44
  };
  RUN.bossActive = true;
  $('zsBossBar').style.display='block';
  $('zsBossName').textContent = def.icon+' '+def.name.toUpperCase();
  SFX.bossWarning(); vibrate([80,60,80,60,160]);
  showBanner('⚠️⚠️⚠️ BOSS INCOMING! ⚠️⚠️⚠️\\nPREPARE YOURSELF!', 2400);
}

function onWaveCleared(){
  RUN.waveState = 'cleared';
  RUN.score += 500; RUN.player.health = Math.min(RUN.player.maxHealth, RUN.player.health + RUN.player.maxHealth*0.1);
  gainXP(150);
  addCoins(250);
  if (RUN.noDamageThisWave) STATS.noDamageWaveStreak++; else STATS.noDamageWaveStreak=0;
  STATS.bestWave = Math.max(STATS.bestWave, RUN.wave);
  checkAchievements();
  showBanner('🔥 WAVE CLEARED!\\n+500 XP  +250 🪙', 1600);
  RUN.waveCountdown = 3000;
  setTimeout(function countdownStep(){
    if (!RUN.active) return;
    RUN.wave++;
    startWave();
  }, 2600);
}

// ============================================
// COMBAT
// ============================================
function fire(){
  if (!RUN.active || RUN.paused || RUN.over) return;
  var w = currentWeapon();
  var now = performance.now();
  w._lastFire = w._lastFire||0;
  var fr = w.fireRate / (RUN.player.fireRateMult) / (RUN.activeBuffs.rapidfire? 1.8:1);
  if (now - w._lastFire < fr) return;
  var infinite = RUN.activeBuffs.infiniteammo && Date.now() < RUN.activeBuffs.infiniteammo;
  if (!infinite && w.ammo<=0) { reload(); return; }
  w._lastFire = now;
  if (!infinite) w.ammo--;
  updateAmmoHud();

  var target = nearestZombieOrBoss();
  var angle;
  if (target) {
    angle = Math.atan2(target.y-RUN.player.y, target.x-RUN.player.x);
  } else {
    angle = RUN.player.facing;
  }
  RUN.player.facing = angle;

  var shots = w.projectiles||1;
  for (var i=0;i<shots;i++){
    var spread = (Math.random()-0.5)*w.spread*2 + (shots>1?(i-(shots-1)/2)*0.12:0);
    var a = angle+spread;
    RUN.bullets.push({
      x:RUN.player.x, y:RUN.player.y, vx:Math.cos(a)*w.bulletSpeed, vy:Math.sin(a)*w.bulletSpeed,
      damage: w.damage*(1+w.level*0.08)*RUN.player.damageMult*(RUN.activeBuffs.doubledmg?2:1),
      aoe: w.aoe||0, pierce: !!w.pierce, dot: !!w.dot, life: 90
    });
  }
  spawnMuzzleFlash();
  SFX.shoot(); vibrate(8);
}

function reload(){
  var w = currentWeapon();
  if (w._reloading) return;
  w._reloading = true;
  SFX.reload();
  setTimeout(function(){ w.ammo = w.magazine; w._reloading=false; updateAmmoHud(); }, w.reloadTime/(RUN.player.fireRateMult));
}

function nearestZombieOrBoss(){
  var best=null, bd=Infinity;
  RUN.zombies.forEach(function(z){
    var d = dist2(z.x,z.y,RUN.player.x,RUN.player.y);
    if (d<bd){ bd=d; best=z; }
  });
  if (RUN.boss) {
    var d2 = dist2(RUN.boss.x,RUN.boss.y,RUN.player.x,RUN.player.y);
    if (d2<bd){ bd=d2; best=RUN.boss; }
  }
  return best;
}
function dist2(x1,y1,x2,y2){ var dx=x1-x2, dy=y1-y2; return dx*dx+dy*dy; }

function damageTarget(target, dmg, isBoss){
  var crit = Math.random() < RUN.player.criticalChance;
  var finalDmg = dmg * (crit ? RUN.player.criticalDamage : 1);
  target.hp -= finalDmg;
  spawnFloatText(target.x, target.y, (crit?'💥 CRITICAL! ':'')+'-'+Math.round(finalDmg), crit?'#facc15':'#f87171');
  if (crit){ STATS.lifetimeCrits++; missionProgress('crits',1); }
  spawnParticles(target.x, target.y, 6, '#dc2626');
  if (RUN.player.lifeSteal>0) { RUN.player.health = Math.min(RUN.player.maxHealth, RUN.player.health + finalDmg*RUN.player.lifeSteal); }
  SFX.hit();
  if (target.hp<=0) {
    if (isBoss) killBoss(); else killZombie(target);
  }
}

function killZombie(z){
  var idx = RUN.zombies.indexOf(z);
  if (idx>=0) RUN.zombies.splice(idx,1);
  RUN.waveZombiesAlive = Math.max(0, RUN.waveZombiesAlive-1);
  RUN.kills++; STATS.lifetimeKills++;
  registerCombo();
  var coinVal = Math.round((z.def.coinMin + Math.random()*(z.def.coinMax-z.def.coinMin)) * (1+permMult('coinbonus')));
  RUN.coinsDrop.push({ x:z.x, y:z.y, val:coinVal, vy:-2 });
  gainXP(Math.round(z.def.xp*(1+permMult('xpbonus'))));
  spawnParticles(z.x, z.y, 14, z.def.color);
  spawnFloatText(z.x, z.y-10, '+'+coinVal+'🪙', '#facc15');
  SFX.zombieDeath(); vibrate(10);
  if (Math.random() < 0.12*(1+permMult('dropchance'))) spawnPowerup(z.x, z.y);
  missionProgress('kills',1);
  checkAchievements();
  if (RUN.waveState==='active' && RUN.waveZombiesAlive<=0 && RUN.waveZombiesToSpawn<=0) onWaveCleared();
}

function killBoss(){
  var boss = RUN.boss;
  RUN.bossActive = false;
  RUN.boss = null;
  $('zsBossBar').style.display='none';
  RUN.kills++; STATS.lifetimeKills++; STATS.lifetimeBossKills++;
  var reward = 500+Math.floor(Math.random()*1000);
  addCoins(reward);
  gainXP(600);
  spawnParticles(boss.x, boss.y, 40, boss.def.color);
  spawnFloatText(boss.x, boss.y, '+'+reward+'🪙 BOSS DOWN', '#a855f7');
  SFX.bossDeath(); vibrate([100,60,100,60,200]);
  RUN.screenShake = 18;
  missionProgress('boss',1);
  checkAchievements();
  onWaveCleared();
}

function registerCombo(){
  RUN.combo = Math.min(RUN.combo+1, 999);
  RUN.comboTimer = 2200;
  STATS.bestCombo = Math.max(STATS.bestCombo, RUN.combo);
  if (RUN.combo>1) {
    $('zsCombo').textContent = 'KILL x'+RUN.combo+' COMBO';
    $('zsCombo').style.opacity='1';
  }
}

function addCoins(v){
  SAVE.coins += v; STATS.lifetimeCoins += v;
  RUN.score += v;
}

function gainXP(v){
  SAVE.xp += v;
  RUN.runXpEvents++;
  while (SAVE.xp >= SAVE.xpMax) {
    SAVE.xp -= SAVE.xpMax;
    SAVE.level++;
    SAVE.xpMax = Math.round(SAVE.xpMax*1.18);
    onLevelUp();
  }
  updateXpHud();
}

function onLevelUp(){
  SFX.levelup(); vibrate([40,40,40]);
  if (RUN.active) {
    RUN.paused = true;
    showLevelUpCards();
  }
}

var RUN_UPGRADE_POOL = [
  { id:'hp', label:'❤️ MAX HP +20', apply:function(){ RUN.player.maxHealth+=20; RUN.player.health+=20; } },
  { id:'dmg', label:'🔫 DAMAGE +15%', apply:function(){ RUN.player.damageMult*=1.15; } },
  { id:'fr', label:'⚡ FIRE RATE +10%', apply:function(){ RUN.player.fireRateMult*=1.10; } },
  { id:'spd', label:'🏃 SPEED +10%', apply:function(){ RUN.player.speed*=1.10; } },
  { id:'arm', label:'🛡️ ARMOR +5', apply:function(){ RUN.player.armor+=5; } },
  { id:'crit', label:'🎯 CRITICAL +5%', apply:function(){ RUN.player.criticalChance+=0.05; } },
  { id:'mag', label:'🧲 MAGNET RANGE +25%', apply:function(){ RUN.player.magnetRange*=1.25; } },
  { id:'life', label:'❤️ LIFE STEAL +2%', apply:function(){ RUN.player.lifeSteal+=0.02; } },
  { id:'critdmg', label:'💥 CRITICAL DAMAGE +20%', apply:function(){ RUN.player.criticalDamage+=0.2; } }
];

function showLevelUpCards(){
  var pool = RUN_UPGRADE_POOL.slice();
  var picks = [];
  for (var i=0;i<3 && pool.length>0;i++){
    var idx = Math.floor(Math.random()*pool.length);
    picks.push(pool.splice(idx,1)[0]);
  }
  var el = $('levelupCards'); el.innerHTML='';
  picks.forEach(function(p){
    var btn = document.createElement('button');
    btn.className='zs-btn zs-btn-menu zs-card';
    btn.textContent = p.label;
    btn.onclick = function(){
      p.apply(); SFX.click();
      RUN.paused=false; hideAllScreens();
      lastTs = performance.now();
    };
    el.appendChild(btn);
  });
  showScreen('levelup');
}

// ============================================
// PARTICLES / FLOATING TEXT / MUZZLE
// ============================================
function particleCap(){ return SETTINGS.quality==='low' ? 60 : 220; }
function spawnParticles(x,y,count,color){
  if (RUN.particles.length > particleCap()) return;
  for (var i=0;i<count;i++){
    var a = Math.random()*Math.PI*2, sp=1+Math.random()*4;
    RUN.particles.push({ x:x,y:y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, life:1, color:color, size:2+Math.random()*3 });
  }
}
function spawnMuzzleFlash(){
  var p = RUN.player;
  RUN.particles.push({ x:p.x+Math.cos(p.facing)*18, y:p.y+Math.sin(p.facing)*18, vx:0, vy:0, life:0.4, color:'#fde68a', size:6, flash:true });
}
function spawnFloatText(x,y,text,color){
  RUN.floatTexts.push({ x:x,y:y,text:text,color:color,life:1 });
}
function spawnPowerup(x,y){
  var t = POWERUP_TYPES[Math.floor(Math.random()*POWERUP_TYPES.length)];
  RUN.powerups.push({ x:x,y:y,type:t,life:9000 });
}

// ============================================
// MISSIONS / ACHIEVEMENTS
// ============================================
function missionProgress(type, amount){
  ensureMissions();
  MISSION_POOL.forEach(function(ms){
    if (ms.type===type && !MISSIONS_STATE.claimed[ms.id]) {
      MISSIONS_STATE.progress[ms.id] = Math.min(ms.target, (MISSIONS_STATE.progress[ms.id]||0) + amount);
    }
  });
}
function missionProgressAbsolute(type, value){
  ensureMissions();
  MISSION_POOL.forEach(function(ms){
    if (ms.type===type && !MISSIONS_STATE.claimed[ms.id]) {
      MISSIONS_STATE.progress[ms.id] = Math.max(MISSIONS_STATE.progress[ms.id]||0, Math.min(ms.target, value));
    }
  });
}
function checkAchievements(){
  var unlocked = [];
  ACHIEVEMENTS.forEach(function(a){
    if (!STATS.achievements[a.id] && a.cond(STATS)) {
      STATS.achievements[a.id] = true;
      unlocked.push(a);
    }
  });
  if (unlocked.length) {
    showToast('🏅 ACHIEVEMENT UNLOCKED! '+unlocked.map(function(a){return a.name;}).join(', '), '#facc15');
  }
}

// ============================================
// UI: BANNER / TOAST
// ============================================
var bannerTimeout=null;
function showBanner(text, ms){
  var el = $('zsBanner');
  el.innerHTML = '<div class="zs-glass" style="display:inline-block;padding:10px 16px;font-weight:900;white-space:pre-line;">'+escapeHtml(text)+'</div>';
  el.style.display='block';
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(function(){ el.style.display='none'; }, ms||1800);
}
var toastTimeout=null;
function showToast(text, color){
  var el = $('zsToast');
  el.textContent = text;
  el.style.borderColor = color||'#22d3ee';
  el.style.display='block';
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(function(){ el.style.display='none'; }, 2200);
}
function escapeHtml(str){
  return String(str).replace(/[&<>"']/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
}

// ============================================
// HUD updates
// ============================================
function updateAmmoHud(){
  var w = currentWeapon();
  $('zsAmmoHud').textContent = w.icon+' '+w.ammo+'/'+w.magazine;
}
function updateXpHud(){
  $('zsLevelHud').textContent = SAVE.level;
  $('zsXpFill').style.width = Math.min(100, (SAVE.xp/SAVE.xpMax)*100)+'%';
  $('zsCoinsHud').textContent = SAVE.coins;
}

// ============================================
// INPUT: joystick + buttons
// ============================================
var joyBase = $('zsJoyBase'), joyStick = $('zsJoyStick');
function joyReset(){ RUN.joyActive=false; RUN.joyDX=0; RUN.joyDY=0; joyStick.style.left='26px'; joyStick.style.top='26px'; }
function joyHandle(clientX, clientY){
  var rect = joyBase.getBoundingClientRect();
  var cx = rect.left+rect.width/2, cy = rect.top+rect.height/2;
  var dx = clientX-cx, dy = clientY-cy;
  var max = rect.width/2;
  var d = Math.sqrt(dx*dx+dy*dy);
  if (d>max){ dx = dx/d*max; dy = dy/d*max; }
  RUN.joyDX = dx/max; RUN.joyDY = dy/max;
  joyStick.style.left = (26+dx*0.6)+'px';
  joyStick.style.top = (26+dy*0.6)+'px';
}
joyBase.addEventListener('touchstart', function(e){ e.preventDefault(); RUN.joyActive=true; var t=e.touches[0]; joyHandle(t.clientX,t.clientY); }, {passive:false});
joyBase.addEventListener('touchmove', function(e){ e.preventDefault(); if(!RUN.joyActive) return; var t=e.touches[0]; joyHandle(t.clientX,t.clientY); }, {passive:false});
joyBase.addEventListener('touchend', function(e){ e.preventDefault(); joyReset(); }, {passive:false});
joyBase.addEventListener('mousedown', function(e){ RUN.joyActive=true; joyHandle(e.clientX,e.clientY); });
window.addEventListener('mousemove', function(e){ if(RUN.joyActive) joyHandle(e.clientX,e.clientY); });
window.addEventListener('mouseup', function(){ if(RUN.joyActive) joyReset(); });

var fireHeld=false;
$('zsFireBtn').addEventListener('touchstart', function(e){ e.preventDefault(); fireHeld=true; }, {passive:false});
$('zsFireBtn').addEventListener('touchend', function(e){ e.preventDefault(); fireHeld=false; }, {passive:false});
$('zsFireBtn').addEventListener('mousedown', function(){ fireHeld=true; });
window.addEventListener('mouseup', function(){ fireHeld=false; });

$('zsReloadBtn').addEventListener('click', function(){ reload(); });
$('zsAbilityBtn').addEventListener('click', function(){ activateAbility(); });
$('zsPauseBtn').addEventListener('click', function(){ pauseGame(); });

canvas.addEventListener('touchmove', function(e){ e.preventDefault(); }, {passive:false});
canvas.addEventListener('touchstart', function(e){ e.preventDefault(); }, {passive:false});

// ============================================
// ABILITIES
// ============================================
var currentAbilityId = 'bomb';
function activateAbility(){
  if (!RUN.active || RUN.paused) return;
  var now = Date.now();
  var cd = RUN.abilityCooldowns[currentAbilityId]||0;
  if (now < cd) return;
  var def = ABILITIES.filter(function(a){return a.id===currentAbilityId;})[0];
  RUN.abilityCooldowns[currentAbilityId] = now + def.cooldown;
  SFX.ability(); vibrate(30);
  applyAbilityEffect(currentAbilityId);
}
function applyAbilityEffect(id){
  var p = RUN.player;
  if (id==='bomb') {
    RUN.zombies.slice().forEach(function(z){ if (dist2(z.x,z.y,p.x,p.y) < 130*130) damageTarget(z, 220); });
    if (RUN.boss && dist2(RUN.boss.x,RUN.boss.y,p.x,p.y) < 150*150) damageTarget(RUN.boss, 300, true);
    spawnParticles(p.x,p.y,30,'#f97316');
    RUN.screenShake = 12;
  } else if (id==='lightning') {
    var targets = RUN.zombies.slice(0,6);
    targets.forEach(function(z){ damageTarget(z, 140); spawnParticles(z.x,z.y,8,'#facc15'); });
  } else if (id==='freeze') {
    RUN.zombies.forEach(function(z){ z.slowUntil = Date.now()+4000; });
    if (RUN.boss) RUN.boss.speed *= 0.5;
    spawnParticles(p.x,p.y,20,'#38bdf8');
  } else if (id==='nuclear') {
    RUN.zombies.slice().forEach(function(z){ damageTarget(z, 900); });
    if (RUN.boss) damageTarget(RUN.boss, 900, true);
    spawnParticles(p.x,p.y,50,'#22c55e');
    RUN.screenShake = 20;
    STATS.nuclearUses = (STATS.nuclearUses||0)+1;
    checkAchievements();
  } else if (id==='shield') {
    RUN.activeBuffs.shield = Date.now()+5000;
  }
}

// ============================================
// UPDATE LOOP
// ============================================
var lastTs = 0, rafId = null;
function loop(ts){
  rafId = requestAnimationFrame(loop);
  var dt = Math.min(48, ts-lastTs);
  lastTs = ts;
  if (!ctx2d) return;
  if (RUN.active && !RUN.paused && !RUN.over) update(dt);
  render();
}

function update(dt){
  var p = RUN.player;

  // movement
  var mvx = RUN.joyDX, mvy = RUN.joyDY;
  var mlen = Math.sqrt(mvx*mvx+mvy*mvy);
  if (mlen>0.15){
    p.x += (mvx/Math.max(mlen,1))*p.speed*(dt/16)*mlen;
    p.y += (mvy/Math.max(mlen,1))*p.speed*(dt/16)*mlen;
    p.x = Math.max(p.r, Math.min(W-p.r, p.x));
    p.y = Math.max(p.r, Math.min(H-p.r, p.y));
  }

  if (fireHeld) fire();

  // combo timer
  if (RUN.comboTimer>0){ RUN.comboTimer -= dt; if (RUN.comboTimer<=0){ RUN.combo=1; $('zsCombo').style.opacity='0'; } }

  // spawn regular zombies
  if (RUN.waveState==='active' && !RUN.bossActive) {
    RUN.spawnTimer -= dt;
    var gap = Math.max(280, 900 - RUN.wave*20);
    if (RUN.spawnTimer<=0 && RUN.waveZombiesToSpawn>0) {
      spawnZombie(false);
      RUN.waveZombiesToSpawn--;
      RUN.spawnTimer = gap;
    }
    if (RUN.waveZombiesToSpawn<=0 && RUN.waveZombiesAlive<=0 && RUN.zombies.length===0) onWaveCleared();
  }

  // power-up spawn timer
  RUN._puTimer = (RUN._puTimer||0) - dt;
  if (RUN._puTimer<=0){ RUN._puTimer = 7000+Math.random()*4000; if (Math.random()<0.5) spawnPowerup(Math.random()*W, Math.random()*H); }

  // zombies AI
  RUN.zombies.forEach(function(z){
    var slow = z.slowUntil && Date.now()<z.slowUntil ? 0.35 : 1;
    var dx=p.x-z.x, dy=p.y-z.y, d=Math.sqrt(dx*dx+dy*dy)||1;
    z.x += (dx/d)*z.speed*slow*(dt/16);
    z.y += (dy/d)*z.speed*slow*(dt/16);
    z.attackTimer -= dt;
    if (d < z.size+p.r+4 && z.attackTimer<=0) {
      z.attackTimer = z.def.attackCooldown;
      damagePlayer(z.damage);
    }
    if (z.def.regen) { z.regenTimer -= dt; if (z.regenTimer<=0){ z.hp = Math.min(z.maxHp, z.hp+z.maxHp*0.01); z.regenTimer=800; } }
  });

  // boss AI
  if (RUN.boss) {
    var b = RUN.boss;
    var bdx=p.x-b.x, bdy=p.y-b.y, bd=Math.sqrt(bdx*bdx+bdy*bdy)||1;
    if (bd>90) { b.x += (bdx/bd)*b.speed*(dt/16); b.y += (bdy/bd)*b.speed*(dt/16); }
    b.attackTimer -= dt; b.abilityTimer -= dt;
    if (bd < b.size+p.r+10 && b.attackTimer<=0) { b.attackTimer=1200; damagePlayer(b.damage); }
    if (b.abilityTimer<=0) { b.abilityTimer = 4500; RUN.screenShake=10; spawnParticles(b.x,b.y,14,b.def.color); }
  }

  // bullets
  for (var i=RUN.bullets.length-1;i>=0;i--){
    var bl = RUN.bullets[i];
    bl.x += bl.vx*(dt/16); bl.y += bl.vy*(dt/16); bl.life--;
    var hit=false;
    for (var j=RUN.zombies.length-1;j>=0;j--){
      var z = RUN.zombies[j];
      if (dist2(bl.x,bl.y,z.x,z.y) < (z.size+4)*(z.size+4)) {
        damageTarget(z, bl.damage);
        if (bl.aoe) RUN.zombies.slice().forEach(function(z2){ if (z2!==z && dist2(z2.x,z2.y,bl.x,bl.y)<bl.aoe*bl.aoe) damageTarget(z2, bl.damage*0.6); });
        hit=true;
        if (!bl.pierce) break;
      }
    }
    if (!hit && RUN.boss && dist2(bl.x,bl.y,RUN.boss.x,RUN.boss.y) < (RUN.boss.size+4)*(RUN.boss.size+4)) {
      damageTarget(RUN.boss, bl.damage, true);
      hit = !bl.pierce;
    }
    if (hit && !bl.pierce) { RUN.bullets.splice(i,1); continue; }
    if (bl.life<=0 || bl.x<-20||bl.x>W+20||bl.y<-20||bl.y>H+20) RUN.bullets.splice(i,1);
  }

  // coins magnet + pickup
  for (var c=RUN.coinsDrop.length-1;c>=0;c--){
    var coin = RUN.coinsDrop[c];
    var cd = Math.sqrt(dist2(coin.x,coin.y,p.x,p.y));
    if (cd < p.magnetRange) { coin.x += (p.x-coin.x)*0.2; coin.y += (p.y-coin.y)*0.2; }
    if (cd < p.pickupRange) { addCoins(coin.val); SFX.coin(); RUN.coinsDrop.splice(c,1); }
  }

  // powerups
  for (var pu=RUN.powerups.length-1;pu>=0;pu--){
    var powu = RUN.powerups[pu];
    powu.life -= dt;
    var pd = Math.sqrt(dist2(powu.x,powu.y,p.x,p.y));
    if (pd < p.pickupRange+10) { applyPowerup(powu.type); RUN.powerups.splice(pu,1); continue; }
    if (powu.life<=0) RUN.powerups.splice(pu,1);
  }

  // particles
  for (var pi=RUN.particles.length-1;pi>=0;pi--){
    var pt = RUN.particles[pi];
    pt.x+=pt.vx; pt.y+=pt.vy; pt.life-=0.03;
    if (pt.life<=0) RUN.particles.splice(pi,1);
  }
  for (var ft=RUN.floatTexts.length-1;ft>=0;ft--){
    var f = RUN.floatTexts[ft];
    f.y -= 0.6; f.life -= 0.02;
    if (f.life<=0) RUN.floatTexts.splice(ft,1);
  }

  if (RUN.screenShake>0) RUN.screenShake *= 0.9;
  updateBossHud();
  updateAmmoHud(); updateXpHud();
}

function applyPowerup(type){
  SFX.powerup(); vibrate(20);
  var now = Date.now();
  if (type==='medkit') { RUN.player.health = Math.min(RUN.player.maxHealth, RUN.player.health+RUN.player.maxHealth*0.4); }
  else if (type==='rapidfire') RUN.activeBuffs.rapidfire = now+8000;
  else if (type==='doubledmg') RUN.activeBuffs.doubledmg = now+8000;
  else if (type==='shield') RUN.activeBuffs.shield = now+6000;
  else if (type==='magnet') RUN.player.magnetRange *= 3, RUN.activeBuffs.magnet = now+8000;
  else if (type==='slowtime') { RUN.zombies.forEach(function(z){ z.slowUntil = now+6000; }); RUN.activeBuffs.slowtime = now+6000; }
  else if (type==='infiniteammo') RUN.activeBuffs.infiniteammo = now+8000;
  renderBuffIcons();
}
function renderBuffIcons(){
  var now = Date.now();
  var icons = [];
  Object.keys(RUN.activeBuffs).forEach(function(k){
    if (RUN.activeBuffs[k] > now && POWERUP_ICON[k]) icons.push(POWERUP_ICON[k]);
  });
  $('zsBuffs').textContent = icons.join(' ');
}

function damagePlayer(dmg){
  if (RUN.activeBuffs.shield && Date.now()<RUN.activeBuffs.shield) return;
  var reduced = Math.max(1, dmg - RUN.player.armor);
  RUN.player.health -= reduced;
  RUN.noDamageThisWave = false;
  RUN.screenShake = 6;
  $('zsHpFill').style.width = Math.max(0,(RUN.player.health/RUN.player.maxHealth)*100)+'%';
  if (RUN.player.health<=0) endRun();
}

function updateBossHud(){
  if (RUN.boss) {
    $('zsBossFill').style.width = Math.max(0,(RUN.boss.hp/RUN.boss.maxHp)*100)+'%';
  }
}

// ============================================
// RENDER
// ============================================
function render(){
  if (!ctx2d) return;
  ctx2d.save();
  if (RUN.screenShake>0.3) {
    ctx2d.translate((Math.random()-0.5)*RUN.screenShake, (Math.random()-0.5)*RUN.screenShake);
  }
  ctx2d.clearRect(-20,-20,W+40,H+40);
  drawBackground();

  if (RUN.active) {
    // coins
    ctx2d.fillStyle='#facc15';
    RUN.coinsDrop.forEach(function(c){ ctx2d.beginPath(); ctx2d.arc(c.x,c.y,5,0,Math.PI*2); ctx2d.fill(); });
    // powerups
    RUN.powerups.forEach(function(pu){
      ctx2d.font='18px sans-serif'; ctx2d.textAlign='center';
      ctx2d.fillText(POWERUP_ICON[pu.type]||'⭐', pu.x, pu.y+6);
    });
    // zombies
    RUN.zombies.forEach(function(z){ drawZombie(z); });
    // boss
    if (RUN.boss) drawBoss(RUN.boss);
    // bullets
    ctx2d.fillStyle='#fef08a';
    RUN.bullets.forEach(function(b){ ctx2d.beginPath(); ctx2d.arc(b.x,b.y,3,0,Math.PI*2); ctx2d.fill(); });
    // player
    drawPlayer();
    // particles
    RUN.particles.forEach(function(pt){
      ctx2d.globalAlpha = Math.max(0,pt.life);
      ctx2d.fillStyle = pt.color;
      ctx2d.beginPath(); ctx2d.arc(pt.x,pt.y,pt.size||3,0,Math.PI*2); ctx2d.fill();
      ctx2d.globalAlpha=1;
    });
    // floating text
    ctx2d.textAlign='center';
    RUN.floatTexts.forEach(function(f){
      ctx2d.globalAlpha = Math.max(0,f.life);
      ctx2d.fillStyle = f.color;
      ctx2d.font='700 12px sans-serif';
      ctx2d.fillText(f.text, f.x, f.y);
      ctx2d.globalAlpha=1;
    });
  }
  ctx2d.restore();
}

function drawBackground(){
  var colors = {
    day:['#1e293b','#334155'], dusk:['#3b1f3f','#7c2d12'], night:['#05070c','#111827'], bloodmoon:['#1a0505','#3f0d0d']
  };
  var pal = colors[RUN.atmosphere]||colors.day;
  var g = ctx2d.createLinearGradient(0,0,0,H);
  g.addColorStop(0,pal[0]); g.addColorStop(1,pal[1]);
  ctx2d.fillStyle=g; ctx2d.fillRect(0,0,W,H);

  if (RUN.bloodMoon) {
    ctx2d.fillStyle='rgba(220,38,38,0.55)';
    ctx2d.beginPath(); ctx2d.arc(W*0.8,60,26,0,Math.PI*2); ctx2d.fill();
  }

  RUN._bg = RUN._bg || genBuildings();
  ctx2d.fillStyle='#0b1220';
  RUN._bg.forEach(function(bld){
    ctx2d.fillRect(bld.x,H-bld.h-60,bld.w,bld.h);
    ctx2d.fillStyle='rgba(250,204,21,0.15)';
    for (var wx=0; wx<bld.w-8; wx+=12){
      for (var wy=0; wy<bld.h-8; wy+=16){
        if ((wx+wy)%3===0) ctx2d.fillRect(bld.x+wx+3,H-bld.h-60+wy+3,4,6);
      }
    }
    ctx2d.fillStyle='#0b1220';
  });

  ctx2d.fillStyle='rgba(30,41,59,0.9)';
  ctx2d.fillRect(0,H-60,W,60);
  ctx2d.strokeStyle='rgba(255,255,255,0.06)';
  for (var cx=10; cx<W; cx+=60){ ctx2d.beginPath(); ctx2d.moveTo(cx,H-60); ctx2d.lineTo(cx+30,H); ctx2d.stroke(); }

  ctx2d.fillStyle='rgba(0,0,0,0.35)';
  ctx2d.fillRect(0,0,W,H);
  ctx2d.fillStyle= RUN.bloodMoon? 'rgba(127,29,29,0.18)':'rgba(0,0,0,0)';
  ctx2d.fillRect(0,0,W,H);
}
function genBuildings(){
  var arr=[]; var x=0;
  while (x<W){
    var w = 30+Math.random()*40;
    var h = 60+Math.random()*160;
    arr.push({x:x,w:w,h:h});
    x += w+4;
  }
  return arr;
}

function drawPlayer(){
  var p = RUN.player;
  ctx2d.save();
  ctx2d.translate(p.x,p.y);
  ctx2d.rotate(p.facing);
  var grad = ctx2d.createLinearGradient(-p.r,-p.r,p.r,p.r);
  grad.addColorStop(0,'#0284c7'); grad.addColorStop(1,'#7dd3fc');
  ctx2d.fillStyle = RUN.activeBuffs.shield && Date.now()<RUN.activeBuffs.shield ? '#38bdf8' : grad;
  ctx2d.beginPath(); ctx2d.arc(0,0,p.r,0,Math.PI*2); ctx2d.fill();
  ctx2d.fillStyle='#0f172a';
  ctx2d.fillRect(p.r-4,-3,10,6);
  ctx2d.restore();
  if (RUN.activeBuffs.shield && Date.now()<RUN.activeBuffs.shield) {
    ctx2d.strokeStyle='rgba(56,189,248,0.7)'; ctx2d.lineWidth=2;
    ctx2d.beginPath(); ctx2d.arc(p.x,p.y,p.r+8,0,Math.PI*2); ctx2d.stroke();
  }
  ctx2d.strokeStyle='rgba(255,255,255,0.4)'; ctx2d.lineWidth=8;
  ctx2d.beginPath(); ctx2d.arc(p.x,p.y,p.maxHealth>0? p.r+14:0,0,Math.PI*2*(p.health/p.maxHealth)); ctx2d.stroke();
}

function drawZombie(z){
  ctx2d.fillStyle = z.def.color;
  ctx2d.beginPath(); ctx2d.arc(z.x,z.y,z.size,0,Math.PI*2); ctx2d.fill();
  if (z.def.shielded) { ctx2d.strokeStyle='#0ea5e9'; ctx2d.lineWidth=3; ctx2d.beginPath(); ctx2d.arc(z.x,z.y,z.size+4,0,Math.PI*2); ctx2d.stroke(); }
  var hpPct = Math.max(0,z.hp/z.maxHp);
  ctx2d.fillStyle='rgba(0,0,0,0.5)'; ctx2d.fillRect(z.x-z.size,z.y-z.size-10,z.size*2,4);
  ctx2d.fillStyle='#22c55e'; ctx2d.fillRect(z.x-z.size,z.y-z.size-10,z.size*2*hpPct,4);
}
function drawBoss(b){
  ctx2d.fillStyle = b.def.color;
  ctx2d.beginPath(); ctx2d.arc(b.x,b.y,b.size,0,Math.PI*2); ctx2d.fill();
  ctx2d.font='22px sans-serif'; ctx2d.textAlign='center';
  ctx2d.fillText(b.def.icon, b.x, b.y+8);
}

// ============================================
// GAME OVER / RESTART
// ============================================
function endRun(){
  RUN.active=false; RUN.over=true; RUN.paused=false;
  BEST = Math.max(BEST, RUN.score);
  STATS.bestWave = Math.max(STATS.bestWave, RUN.wave);
  checkAchievements();
  saveAll();
  SFX.gameover(); vibrate([120,80,120,80,240]);
  RUN.screenShake = 16;
  $('goScore').textContent = RUN.score;
  $('goWave').textContent = RUN.wave;
  $('goKills').textContent = RUN.kills;
  $('goLevel').textContent = SAVE.level;
  $('goCoins').textContent = SAVE.coins;
  $('goBest').textContent = BEST;
  hideAllScreens();
  showScreen('gameover');
}

// ============================================
// MENU / SCREEN RENDERERS
// ============================================
function refreshMenuProfile(){
  $('mLevel').textContent = SAVE.level;
  $('mXp').textContent = SAVE.xp;
  $('mXpMax').textContent = SAVE.xpMax;
  $('mCoins').textContent = SAVE.coins;
  $('mKills').textContent = STATS.lifetimeKills;
}

function renderArmory(){
  var el = $('armoryList'); el.innerHTML='';
  SAVE.weapons.forEach(function(w){
    var row = document.createElement('div'); row.className='zs-row';
    var left = document.createElement('div');
    left.innerHTML = '<b>'+w.icon+' '+w.name+'</b><br><span style="font-size:10px;color:#94a3b8;">DMG '+w.damage+' · LV '+w.level+'</span>';
    var right = document.createElement('button'); right.className='zs-btn zs-btn-menu'; right.style.margin='0'; right.style.width='90px';
    if (!w.unlocked) { right.textContent='🔒 '+w.price+'🪙'; right.onclick=function(){ buyWeapon(w); }; }
    else if (RUN.weaponId===w.id) { right.textContent='EQUIPPED'; right.disabled=true; right.style.opacity='0.6'; }
    else { right.textContent='EQUIP'; right.onclick=function(){ RUN.weaponId=w.id; SFX.click(); renderArmory(); }; }
    row.appendChild(left); row.appendChild(right);
    el.appendChild(row);
  });
}
function buyWeapon(w){
  if (SAVE.coins < w.price) { showToast('Not enough coins 🪙', '#ef4444'); return; }
  SAVE.coins -= w.price; w.unlocked = true; SFX.click(); saveAll(); renderArmory(); checkAchievements();
}

function renderShop(){
  $('shopCoins').textContent = SAVE.coins;
  var el = $('shopList'); el.innerHTML='';
  var sections = [
    { label:'🔫 WEAPONS', items: SAVE.weapons.filter(function(w){return !w.unlocked;}).map(function(w){
      return { name:w.icon+' '+w.name, price:w.price, action:function(){ buyWeapon(w); renderShop(); } };
    })},
    { label:'⬆️ WEAPON UPGRADE', items: SAVE.weapons.filter(function(w){return w.unlocked;}).map(function(w){
      var cost = Math.round(300*Math.pow(1.4,w.level));
      return { name:w.icon+' '+w.name+' → LV '+(w.level+1), price:cost, action:function(){
        if (SAVE.coins<cost) { showToast('Not enough coins 🪙','#ef4444'); return; }
        SAVE.coins-=cost; w.level++; w.damage=Math.round(w.damage*1.12); SFX.click(); saveAll(); renderShop();
      }};
    })},
    { label:'❤️ HEALTH', items:[ { name:'Full Heal (in-run)', price:200, action:function(){
      if (SAVE.coins<200){ showToast('Not enough coins 🪙','#ef4444'); return; }
      SAVE.coins-=200; if (RUN.active) RUN.player.health=RUN.player.maxHealth; SFX.click(); saveAll(); renderShop();
    }} ]},
    { label:'⚡ ABILITIES', items: ABILITIES.map(function(a){
      return { name:a.icon+' Set Active: '+a.name, price:0, action:function(){ currentAbilityId=a.id; SFX.click(); showToast('Ability set: '+a.name,'#a855f7'); }};
    })},
    { label:'🎁 ITEMS', items:[ { name:'🧲 Magnet Boost (in-run)', price:150, action:function(){
      if (SAVE.coins<150){ showToast('Not enough coins 🪙','#ef4444'); return; }
      SAVE.coins-=150; if (RUN.active) RUN.player.magnetRange*=1.5; SFX.click(); saveAll(); renderShop();
    }} ]}
  ];
  sections.forEach(function(sec){
    var h = document.createElement('div'); h.style.cssText='font-size:11px;font-weight:900;color:#22d3ee;margin:8px 0 4px;'; h.textContent=sec.label;
    el.appendChild(h);
    sec.items.forEach(function(it){
      var row = document.createElement('div'); row.className='zs-row';
      row.innerHTML = '<span>'+it.name+'</span>';
      var btn = document.createElement('button'); btn.className='zs-btn zs-btn-menu'; btn.style.cssText='margin:0;width:80px;';
      btn.textContent = it.price>0 ? it.price+'🪙' : 'SET';
      btn.onclick = it.action;
      row.appendChild(btn);
      el.appendChild(row);
    });
  });
}

function renderUpgrades(){
  $('upgCoins').textContent = SAVE.coins;
  var el = $('upgList'); el.innerHTML='';
  var cats = {};
  PERM_UPGRADES.forEach(function(u){ (cats[u.cat]=cats[u.cat]||[]).push(u); });
  Object.keys(cats).forEach(function(catName){
    var h = document.createElement('div'); h.style.cssText='font-size:11px;font-weight:900;color:#22d3ee;margin:8px 0 4px;'; h.textContent=catName.toUpperCase();
    el.appendChild(h);
    cats[catName].forEach(function(u){
      var lvl = SAVE.permUpgrades[u.id]||0;
      var cost = Math.round(u.baseCost*Math.pow(1.28,lvl));
      var row = document.createElement('div'); row.className='zs-row';
      var maxed = lvl>=u.max;
      row.innerHTML = '<span>'+u.icon+' '+u.name+' LV '+lvl+'/'+u.max+'<br><span style="font-size:9px;color:#94a3b8;">+'+Math.round(u.perLevel*100)+'% per level</span></span>';
      var btn = document.createElement('button'); btn.className='zs-btn zs-btn-menu'; btn.style.cssText='margin:0;width:80px;';
      btn.textContent = maxed?'MAX':cost+'🪙';
      btn.disabled = maxed;
      btn.onclick = function(){
        if (SAVE.coins<cost) { showToast('Not enough coins 🪙','#ef4444'); return; }
        SAVE.coins -= cost; SAVE.permUpgrades[u.id] = lvl+1; SFX.click(); saveAll(); renderUpgrades(); checkAchievements();
      };
      row.appendChild(btn);
      el.appendChild(row);
    });
  });
}

function renderLeaderboard(){
  var el = $('lbList'); el.innerHTML='';
  var list = LEADERBOARD.slice().sort(function(a,b){return b.score-a.score;}).slice(0,10);
  if (list.length===0) {
    var defaults = [['SURVIVOR',18900],['ZOMBIE',14250],['HUNTER',10500],['LEGEND',8750],['ROOKIE',4200]];
    list = defaults.map(function(d){ return {name:d[0], score:d[1]}; });
  }
  list.forEach(function(entry, i){
    var row = document.createElement('div'); row.className='zs-row';
    row.innerHTML = '<span>'+(i+1)+'. '+escapeHtml(entry.name)+'</span><b>'+entry.score.toLocaleString()+'</b>';
    el.appendChild(row);
  });
}

function renderMissions(){
  ensureMissions();
  var el = $('missionsList'); el.innerHTML='';
  MISSION_POOL.forEach(function(ms){
    var prog = MISSIONS_STATE.progress[ms.id]||0;
    var done = prog>=ms.target;
    var claimed = MISSIONS_STATE.claimed[ms.id];
    var row = document.createElement('div'); row.className='zs-row';
    row.innerHTML = '<span>'+ms.desc+'<br><span style="font-size:10px;color:#94a3b8;">'+prog+'/'+ms.target+'</span></span>';
    var btn = document.createElement('button'); btn.className='zs-btn zs-btn-menu'; btn.style.cssText='margin:0;width:90px;';
    if (claimed) { btn.textContent='CLAIMED'; btn.disabled=true; btn.style.opacity='0.5'; }
    else if (done) { btn.textContent='CLAIM +'+ms.reward; btn.onclick=function(){ MISSIONS_STATE.claimed[ms.id]=true; addCoins(ms.reward); saveAll(); SFX.coin(); renderMissions(); refreshMenuProfile(); }; }
    else { btn.textContent=ms.reward+'🪙'; btn.disabled=true; btn.style.opacity='0.6'; }
    row.appendChild(btn);
    el.appendChild(row);
  });
}

function renderAchievements(){
  var el = $('achList'); el.innerHTML='';
  ACHIEVEMENTS.forEach(function(a){
    var unlocked = !!STATS.achievements[a.id];
    var row = document.createElement('div'); row.className='zs-row';
    row.style.opacity = unlocked?'1':'0.5';
    row.innerHTML = '<span>'+(unlocked?'🏅':'🔒')+' <b>'+a.name+'</b><br><span style="font-size:10px;color:#94a3b8;">'+a.desc+'</span></span>';
    el.appendChild(row);
  });
}

function renderDaily(){
  var el = $('dailyList'); el.innerHTML='';
  var today = todayStr();
  var canClaim = DAILY_STATE.lastClaim !== today;
  DAILY_REWARDS.forEach(function(r, i){
    var day = i+1;
    var reached = day <= (DAILY_STATE.streak%7)+ (canClaim?1:0);
    var row = document.createElement('div'); row.className='zs-row';
    var rewardLabel = r==='weapon' ? 'RARE WEAPON' : r+' COINS';
    row.style.opacity = (day <= DAILY_STATE.streak%7) ? '0.5' : '1';
    row.innerHTML = '<span>DAY '+day+'</span><b>'+rewardLabel+'</b>';
    el.appendChild(row);
  });
  $('btnClaimDaily').disabled = !canClaim;
  $('btnClaimDaily').style.opacity = canClaim?'1':'0.5';
  $('btnClaimDaily').textContent = canClaim ? 'CLAIM DAY '+((DAILY_STATE.streak%7)+1) : 'ALREADY CLAIMED TODAY';
}
$('btnClaimDaily').addEventListener('click', function(){
  var today = todayStr();
  if (DAILY_STATE.lastClaim===today) return;
  var dayIdx = DAILY_STATE.streak%7;
  var reward = DAILY_REWARDS[dayIdx];
  if (reward==='weapon') {
    var locked = SAVE.weapons.filter(function(w){return !w.unlocked;});
    if (locked.length) { locked[0].unlocked=true; showToast('🎁 Unlocked '+locked[0].name+'!','#a78bfa'); }
    else addCoins(1000);
  } else {
    addCoins(reward);
  }
  DAILY_STATE.streak++; DAILY_STATE.lastClaim = today;
  SFX.coin(); vibrate(20); saveAll(); renderDaily(); refreshMenuProfile();
});

function renderSettings(){
  $('toggleSound').textContent = SETTINGS.sound?'ON':'OFF';
  $('toggleVibe').textContent = SETTINGS.vibration?'ON':'OFF';
  $('toggleQuality').textContent = SETTINGS.quality==='high'?'HIGH':'LOW';
}
$('toggleSound').addEventListener('click', function(){ SETTINGS.sound=!SETTINGS.sound; saveAll(); renderSettings(); });
$('toggleVibe').addEventListener('click', function(){ SETTINGS.vibration=!SETTINGS.vibration; saveAll(); renderSettings(); });
$('toggleQuality').addEventListener('click', function(){ SETTINGS.quality = SETTINGS.quality==='high'?'low':'high'; saveAll(); renderSettings(); });
$('btnResetData').addEventListener('click', function(){ $('resetConfirm').style.display='block'; });
$('btnCancelReset').addEventListener('click', function(){ $('resetConfirm').style.display='none'; });
$('btnConfirmReset').addEventListener('click', function(){
  try {
    [SAVE_KEY,BEST_KEY,STATS_KEY,SETTINGS_KEY,LB_KEY,MISSIONS_KEY,DAILY_KEY].forEach(function(k){ localStorage.removeItem(k); });
  } catch(e){}
  SAVE = defaultSave(); BEST = 0; STATS = defaultStats(); SETTINGS = defaultSettings(); LEADERBOARD=[]; DAILY_STATE={streak:0,lastClaim:null};
  ensureMissions();
  $('resetConfirm').style.display='none';
  refreshMenuProfile(); renderSettings();
  showToast('All data reset','#ef4444');
});

// ============================================
// NAV WIRING
// ============================================
document.querySelectorAll('[data-back]').forEach(function(btn){
  btn.addEventListener('click', function(){ SFX.click(); hideAllScreens(); showScreen('menu'); refreshMenuProfile(); });
});
$('btnPlay').addEventListener('click', function(){ SFX.click(); startRun(); });
$('btnArmory').addEventListener('click', function(){ SFX.click(); renderArmory(); showScreen('armory'); });
$('btnShop').addEventListener('click', function(){ SFX.click(); renderShop(); showScreen('shop'); });
$('btnUpgrades').addEventListener('click', function(){ SFX.click(); renderUpgrades(); showScreen('upgrades'); });
$('btnLeaderboard').addEventListener('click', function(){ SFX.click(); renderLeaderboard(); showScreen('leaderboard'); });
$('btnMissions').addEventListener('click', function(){ SFX.click(); renderMissions(); showScreen('missions'); });
$('btnAchievements').addEventListener('click', function(){ SFX.click(); renderAchievements(); showScreen('achievements'); });
$('btnDaily').addEventListener('click', function(){ SFX.click(); renderDaily(); showScreen('daily'); });
$('btnSettings').addEventListener('click', function(){ SFX.click(); renderSettings(); showScreen('settings'); });

$('btnResume').addEventListener('click', function(){ SFX.click(); resumeGame(); });
$('btnRestart').addEventListener('click', function(){ SFX.click(); startRun(); });
$('btnPauseMenu').addEventListener('click', function(){ SFX.click(); RUN.active=false; $('zsHud').style.display='none'; $('zsControls').style.display='none'; $('zsPauseBtn').style.display='none'; refreshMenuProfile(); showScreen('menu'); });

$('btnSaveScore').addEventListener('click', function(){
  var nickRaw = $('goNickname').value || 'SURVIVOR';
  var nick = escapeHtml(nickRaw).slice(0,12);
  LEADERBOARD.push({ name:nick, score:RUN.score });
  LEADERBOARD = LEADERBOARD.sort(function(a,b){return b.score-a.score;}).slice(0,10);
  saveAll(); SFX.coin();
  $('btnSaveScore').disabled = true; $('btnSaveScore').style.opacity='0.5';
});
$('btnPlayAgain').addEventListener('click', function(){ SFX.click(); $('btnSaveScore').disabled=false; $('btnSaveScore').style.opacity='1'; $('goNickname').value=''; startRun(); });
$('btnGoMenu').addEventListener('click', function(){ SFX.click(); backToMenu(); });
$('btnGoLeaderboard').addEventListener('click', function(){ SFX.click(); renderLeaderboard(); showScreen('leaderboard'); });

// ============================================
// BOOT
// ============================================
try {
  refreshMenuProfile();
  updateAmmoHud();
} catch(e){ console.log('Zombie Survival init warning:', e && e.message); }

})();
</script>
</body>`;
}
