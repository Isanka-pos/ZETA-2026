// plugins/zombiesurvival.js

const { cmd } = require('../command');
const config = require('../config');

cmd({
    pattern: 'zombiesurvival',
    desc: 'Play advanced Zombie Survival game',
    category: 'fun',
    react: '🧟',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {

    try {
        const htmlContent = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<style>
*{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;box-sizing:border-box;margin:0;padding:0}
body{margin:0;background:#0a0e17;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#fff;touch-action:none;overflow:hidden;height:100vh;width:100vw;position:fixed;top:0;left:0}
#game-wrapper{width:100%;height:100%;max-width:480px;margin:auto;position:relative;overflow:hidden;background:#0a0e17}
#game-container{width:100%;height:100%;position:relative;display:flex;flex-direction:column}
#game-canvas-wrapper{flex:1;position:relative;min-height:0;background:#0a0e17}
#game-canvas{width:100%;height:100%;display:block;touch-action:none;background:#0f1728}
.glass-panel{background:rgba(10,14,23,0.92);backdrop-filter:blur(16px);border:2px solid rgba(56,189,248,0.3);border-radius:16px;box-shadow:0 8px 32px rgba(0,0,0,0.8)}
.game-ui{position:absolute;top:0;left:0;right:0;bottom:0;pointer-events:none}
.game-ui>*{pointer-events:auto}
.hud-top{position:absolute;top:8px;left:8px;right:8px;display:flex;justify-content:space-between;align-items:flex-start;gap:4px}
.hud-box{background:rgba(0,0,0,0.75);backdrop-filter:blur(8px);border:1px solid rgba(56,189,248,0.2);border-radius:10px;padding:4px 10px;font-size:10px;font-weight:700;color:#94a3b8;min-width:60px;text-align:center}
.hud-box .val{color:#fff;font-size:14px;display:block}
.hud-box .lbl{font-size:7px;text-transform:uppercase;letter-spacing:0.5px;color:#64748b}
.hud-health{position:absolute;bottom:70px;left:50%;transform:translateX(-50%);width:80%;max-width:300px;background:rgba(0,0,0,0.7);border-radius:12px;padding:3px;border:1px solid rgba(239,68,68,0.3)}
.hud-health-bar{height:8px;background:linear-gradient(90deg,#ef4444,#f97316,#22c55e);border-radius:8px;transition:width 0.3s;width:100%}
.hud-health-text{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:8px;font-weight:800;color:#fff;text-shadow:0 0 8px rgba(0,0,0,0.8)}
.hud-bottom{position:absolute;bottom:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-end;gap:8px}
.joystick-area{width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,0.05);border:2px solid rgba(56,189,248,0.3);position:relative;touch-action:none;flex-shrink:0}
.joystick-knob{width:44px;height:44px;border-radius:50%;background:radial-gradient(circle,#38bdf8,#0284c7);position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);box-shadow:0 0 20px rgba(56,189,248,0.3);touch-action:none}
.controls-right{display:flex;flex-direction:column;gap:6px;align-items:flex-end}
.control-btn{width:64px;height:64px;border-radius:50%;border:none;font-size:20px;font-weight:800;color:#fff;display:flex;align-items:center;justify-content:center;touch-action:none;box-shadow:0 4px 16px rgba(0,0,0,0.5);transition:transform 0.1s}
.control-btn:active{transform:scale(0.92)}
.btn-fire{background:linear-gradient(135deg,#ef4444,#dc2626);font-size:14px;border:2px solid rgba(239,68,68,0.5)}
.btn-ability{width:44px;height:44px;background:linear-gradient(135deg,#8b5cf6,#7c3aed);font-size:14px;border:2px solid rgba(139,92,246,0.4)}
.btn-reload{width:40px;height:40px;background:rgba(255,255,255,0.1);font-size:12px;border:1px solid rgba(255,255,255,0.2)}
.menu-overlay{position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.85);backdrop-filter:blur(12px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;z-index:100}
.menu-title{font-size:32px;font-weight:900;background:linear-gradient(135deg,#38bdf8,#22c55e);-webkit-background-clip:text;-webkit-text-fill-color:transparent;text-shadow:none;margin-bottom:4px}
.menu-sub{font-size:12px;color:#94a3b8;letter-spacing:4px;text-transform:uppercase;margin-bottom:16px}
.menu-btn{width:100%;max-width:280px;padding:14px 20px;margin:4px 0;border:none;border-radius:12px;font-size:14px;font-weight:700;color:#fff;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);transition:all 0.2s;text-align:center;cursor:pointer}
.menu-btn:active{transform:scale(0.97);background:rgba(255,255,255,0.12)}
.menu-btn.primary{background:linear-gradient(135deg,#38bdf8,#0284c7);border:none}
.menu-btn.danger{background:linear-gradient(135deg,#ef4444,#dc2626);border:none}
.menu-btn.success{background:linear-gradient(135deg,#22c55e,#16a34a);border:none}
.menu-btn.purple{background:linear-gradient(135deg,#8b5cf6,#7c3aed);border:none}
.menu-btn.orange{background:linear-gradient(135deg,#f97316,#ea580c);border:none}
.menu-profile{display:flex;gap:12px;align-items:center;background:rgba(255,255,255,0.04);border-radius:12px;padding:10px 16px;margin:8px 0;border:1px solid rgba(255,255,255,0.06);width:100%;max-width:280px}
.menu-profile .stat{font-size:10px;color:#94a3b8;text-align:center}
.menu-profile .stat .num{font-size:16px;font-weight:800;color:#fff;display:block}
.modal{position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.88);backdrop-filter:blur(12px);display:none;flex-direction:column;align-items:center;justify-content:center;padding:16px;z-index:200;overflow-y:auto}
.modal.active{display:flex}
.modal-content{width:100%;max-width:400px;max-height:90vh;overflow-y:auto;background:rgba(10,14,23,0.95);border:1px solid rgba(56,189,248,0.2);border-radius:16px;padding:20px;box-shadow:0 16px 48px rgba(0,0,0,0.8)}
.modal-title{font-size:22px;font-weight:800;color:#38bdf8;text-align:center;margin-bottom:12px}
.modal-close{position:absolute;top:12px;right:16px;font-size:24px;color:#64748b;background:none;border:none;cursor:pointer}
.shop-item{display:flex;justify-content:space-between;align-items:center;padding:10px;margin:4px 0;background:rgba(255,255,255,0.03);border-radius:8px;border:1px solid rgba(255,255,255,0.05)}
.shop-item .name{font-weight:700;font-size:13px}
.shop-item .price{font-size:11px;color:#facc15}
.shop-item .btn-buy{padding:4px 12px;border:none;border-radius:6px;background:#22c55e;color:#fff;font-weight:700;font-size:11px;cursor:pointer}
.shop-item .btn-buy:disabled{background:#475569;cursor:not-allowed}
.upgrade-card{background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);border-radius:10px;padding:12px;margin:6px 0;cursor:pointer;transition:all 0.2s;text-align:center}
.upgrade-card:active{transform:scale(0.97);background:rgba(255,255,255,0.08)}
.upgrade-card .icon{font-size:24px}
.upgrade-card .name{font-weight:700;font-size:13px;margin:4px 0}
.upgrade-card .desc{font-size:10px;color:#94a3b8}
.achievement-item{display:flex;align-items:center;gap:10px;padding:8px;background:rgba(255,255,255,0.03);border-radius:8px;margin:3px 0}
.achievement-item.unlocked{border-left:3px solid #22c55e}
.achievement-item.locked{opacity:0.5;border-left:3px solid #475569}
.achievement-item .icon{font-size:20px}
.achievement-item .info{flex:1}
.achievement-item .info .name{font-size:12px;font-weight:700}
.achievement-item .info .desc{font-size:9px;color:#94a3b8}
.combo-display{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:48px;font-weight:900;color:#facc15;text-shadow:0 0 30px rgba(250,204,21,0.5);pointer-events:none;opacity:0;transition:all 0.3s}
.combo-display.active{opacity:1;transform:translate(-50%,-70%) scale(1.2)}
.damage-number{position:absolute;font-weight:900;font-size:18px;pointer-events:none;animation:floatUp 0.8s forwards}
@keyframes floatUp{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-60px) scale(1.3)}}
.boss-warning{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:28px;font-weight:900;color:#ef4444;text-shadow:0 0 40px rgba(239,68,68,0.6);text-align:center;pointer-events:none;animation:pulseWarning 0.6s ease-in-out infinite alternate}
@keyframes pulseWarning{0%{opacity:0.6;transform:translate(-50%,-50%) scale(1)}100%{opacity:1;transform:translate(-50%,-50%) scale(1.05)}}
.level-up-overlay{position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.8);backdrop-filter:blur(8px);display:none;flex-direction:column;align-items:center;justify-content:center;z-index:150;padding:20px}
.level-up-overlay.active{display:flex}
.level-up-title{font-size:28px;font-weight:900;background:linear-gradient(135deg,#facc15,#f59e0b);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:16px}
.level-up-cards{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;width:100%;max-width:360px}
.powerup-indicator{position:absolute;top:60px;right:8px;display:flex;flex-direction:column;gap:4px;pointer-events:none}
.powerup-badge{background:rgba(0,0,0,0.7);border:1px solid rgba(255,255,255,0.1);border-radius:6px;padding:2px 8px;font-size:9px;font-weight:700;display:flex;align-items:center;gap:4px}
.powerup-badge .timer{color:#94a3b8}
.ability-cooldown{position:absolute;bottom:80px;right:12px;width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,0.7);border:2px solid rgba(139,92,246,0.4);display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:#c084fc}
.ability-cooldown.ready{border-color:#22c55e;color:#22c55e}
.weapon-indicator{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,0.7);border-radius:8px;padding:2px 10px;font-size:10px;font-weight:700;color:#94a3b8;border:1px solid rgba(255,255,255,0.05)}
.weapon-indicator .name{color:#fff}
.toast{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,0.85);padding:12px 24px;border-radius:12px;font-size:14px;font-weight:700;color:#fff;border:1px solid rgba(255,255,255,0.1);pointer-events:none;opacity:0;transition:opacity 0.3s}
.toast.show{opacity:1}
::-webkit-scrollbar{width:4px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:#38bdf8;border-radius:4px}
@media(max-width:380px){.menu-title{font-size:24px}.control-btn{width:52px;height:52px;font-size:16px}.joystick-area{width:80px;height:80px}.joystick-knob{width:34px;height:34px}.hud-box{font-size:8px;padding:2px 6px}.hud-box .val{font-size:11px}}
</style>
</head>
<body>
<div id="game-wrapper">
<div id="game-container">
<div id="game-canvas-wrapper">
<canvas id="game-canvas"></canvas>

<div id="hud-top" class="hud-top">
<div class="hud-box"><span class="lbl">Wave</span><span class="val" id="hud-wave">1</span></div>
<div class="hud-box"><span class="lbl">Score</span><span class="val" id="hud-score">0</span></div>
<div class="hud-box"><span class="lbl">Kills</span><span class="val" id="hud-kills">0</span></div>
<div class="hud-box"><span class="lbl">Best</span><span class="val" id="hud-best">0</span></div>
</div>

<div class="hud-health" id="hud-health-container">
<div class="hud-health-bar" id="hud-health-bar" style="width:100%"></div>
<div class="hud-health-text" id="hud-health-text">100/100</div>
</div>

<div id="combo-display" class="combo-display">x1</div>

<div class="powerup-indicator" id="powerup-indicator"></div>

<div class="ability-cooldown" id="ability-cooldown">⚡</div>

<div class="weapon-indicator" id="weapon-indicator">🔫 <span class="name" id="weapon-name">Pistol</span> <span id="weapon-ammo">12/12</span></div>

<div class="hud-bottom">
<div class="joystick-area" id="joystick-area">
<div class="joystick-knob" id="joystick-knob"></div>
</div>
<div class="controls-right">
<button class="control-btn btn-fire" id="btn-fire">🔥</button>
<div style="display:flex;gap:4px;align-items:center">
<button class="control-btn btn-ability" id="btn-ability">⚡</button>
<button class="control-btn btn-reload" id="btn-reload">⟳</button>
</div>
</div>
</div>

<div id="menu-overlay" class="menu-overlay">
<div class="menu-title">🧟 ZOMBIE SURVIVAL</div>
<div class="menu-sub">SURVIVE. UPGRADE. DESTROY.</div>
<div class="menu-profile">
<div class="stat"><span class="num" id="menu-level">1</span>LEVEL</div>
<div class="stat"><span class="num" id="menu-xp">0/100</span>XP</div>
<div class="stat"><span class="num" id="menu-coins">0</span>🪙</div>
<div class="stat"><span class="num" id="menu-kills">0</span>💀</div>
</div>
<button class="menu-btn primary" onclick="startGame()">▶️ PLAY</button>
<button class="menu-btn" onclick="showArmory()">🔫 ARMORY</button>
<button class="menu-btn" onclick="showShop()">🛒 SHOP</button>
<button class="menu-btn" onclick="showUpgrades()">⬆️ UPGRADES</button>
<button class="menu-btn" onclick="showLeaderboard()">🏆 LEADERBOARD</button>
<button class="menu-btn" onclick="showMissions()">🎯 MISSIONS</button>
<button class="menu-btn" onclick="showAchievements()">🏅 ACHIEVEMENTS</button>
<button class="menu-btn" onclick="showSettings()">⚙️ SETTINGS</button>
<div style="font-size:9px;color:#475569;margin-top:8px">Engineered by Udhanika ⚡</div>
</div>

<div id="pause-overlay" class="menu-overlay" style="display:none">
<div class="menu-title">⏸️ PAUSED</div>
<button class="menu-btn primary" onclick="resumeGame()">▶️ RESUME</button>
<button class="menu-btn" onclick="restartGame()">🔄 RESTART</button>
<button class="menu-btn" onclick="quitToMenu()">🏠 MAIN MENU</button>
</div>

<div id="gameover-overlay" class="menu-overlay" style="display:none">
<div class="menu-title" style="color:#ef4444;-webkit-text-fill-color:#ef4444">💀 GAME OVER</div>
<div class="menu-profile">
<div class="stat"><span class="num" id="go-score">0</span>SCORE</div>
<div class="stat"><span class="num" id="go-wave">0</span>WAVE</div>
<div class="stat"><span class="num" id="go-kills">0</span>KILLS</div>
<div class="stat"><span class="num" id="go-level">0</span>LEVEL</div>
<div class="stat"><span class="num" id="go-coins">0</span>🪙</div>
</div>
<div style="font-size:12px;color:#94a3b8;margin:4px 0">BEST: <span id="go-best">0</span></div>
<button class="menu-btn primary" onclick="restartGame()">🔄 PLAY AGAIN</button>
<button class="menu-btn" onclick="quitToMenu()">🏠 MAIN MENU</button>
<button class="menu-btn" onclick="showLeaderboard()">🏆 LEADERBOARD</button>
</div>

<div id="levelup-overlay" class="level-up-overlay">
<div class="level-up-title">⬆️ LEVEL UP!</div>
<div id="levelup-cards" class="level-up-cards"></div>
</div>

<div id="modal" class="modal">
<div class="modal-content" id="modal-content">
<button class="modal-close" onclick="closeModal()">✕</button>
<div id="modal-body"></div>
</div>
</div>

<div id="toast" class="toast"></div>
<div id="boss-warning" class="boss-warning" style="display:none">⚠️ BOSS INCOMING!</div>
</div>
</div>
</div>

<script>
// ============================================
// ZOMBIE SURVIVAL — COMPLETE GAME ENGINE
// ============================================

(function(){
"use strict";

// === CANVAS SETUP ===
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;

function resizeCanvas() {
const container = document.getElementById('game-canvas-wrapper');
const rect = container.getBoundingClientRect();
W = rect.width || 360;
H = rect.height || 500;
canvas.width = W;
canvas.height = H;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// === CONSTANTS ===
const PI = Math.PI;
const TAU = PI * 2;
const PLAYER_RADIUS = 16;
const ZOMBIE_BASE_RADIUS = 14;
const BULLET_RADIUS = 4;
const COIN_RADIUS = 8;
const POWERUP_RADIUS = 12;
const MAX_PARTICLES = 300;
const MAX_ZOMBIES = 50;
const MAX_BULLETS = 100;
const MAX_FLOATING_TEXTS = 40;

// === SAVE KEYS ===
const SAVE_KEY = 'zombiesurvival_save_v2';
const BEST_KEY = 'zombiesurvival_best_v2';
const STATS_KEY = 'zombiesurvival_stats_v2';
const SETTINGS_KEY = 'zombiesurvival_settings_v2';

// === GAME STATE ===
let gameRunning = false;
let gamePaused = false;
let gameOver = false;
let animFrameId = null;
let frameCount = 0;
let deltaTime = 0;
let lastTime = 0;

// === PLAYER ===
let player = {
x: 0, y: 0,
radius: PLAYER_RADIUS,
maxHealth: 100,
health: 100,
speed: 2.8,
damage: 25,
fireRate: 350,
fireTimer: 0,
magazine: 12,
maxMagazine: 12,
ammo: 12,
reloadTime: 1200,
reloadTimer: 0,
isReloading: false,
criticalChance: 0.05,
criticalDamage: 1.5,
armor: 0,
lifeSteal: 0,
magnetRange: 120,
moveSpeed: 2.8,
level: 1,
xp: 0,
xpNext: 100,
coins: 0,
kills: 0,
score: 0,
weaponIndex: 0,
angle: 0,
firing: false,
shootCooldown: 0,
abilityCooldown: 0,
abilityMaxCooldown: 120,
powerups: [],
invincible: 0
};

// === WEAPONS ===
const WEAPONS = [
{id:'pistol',name:'Pistol',icon:'🔫',damage:25,fireRate:350,magazine:12,reloadTime:1200,bulletSpeed:12,spread:0.06,projectiles:1,price:0,unlocked:true,level:1},
{id:'smg',name:'SMG',icon:'🔥',damage:14,fireRate:100,magazine:35,reloadTime:1500,bulletSpeed:13,spread:0.12,projectiles:1,price:500,unlocked:false,level:1},
{id:'shotgun',name:'Shotgun',icon:'💥',damage:65,fireRate:800,magazine:6,reloadTime:2000,bulletSpeed:11,spread:0.25,projectiles:5,price:1200,unlocked:false,level:1},
{id:'assault',name:'Assault Rifle',icon:'⚔️',damage:32,fireRate:180,magazine:30,reloadTime:1800,bulletSpeed:14,spread:0.08,projectiles:1,price:2500,unlocked:false,level:1},
{id:'sniper',name:'Sniper',icon:'🎯',damage:180,fireRate:1200,magazine:5,reloadTime:2500,bulletSpeed:20,spread:0.02,projectiles:1,price:4000,unlocked:false,level:1},
{id:'plasma',name:'Plasma Gun',icon:'⚡',damage:80,fireRate:300,magazine:20,reloadTime:1600,bulletSpeed:15,spread:0.04,projectiles:1,price:6000,unlocked:false,level:1},
{id:'rocket',name:'Rocket Launcher',icon:'🚀',damage:250,fireRate:1500,magazine:3,reloadTime:2800,bulletSpeed:8,spread:0.03,projectiles:1,price:10000,unlocked:false,level:1},
{id:'flame',name:'Flamethrower',icon:'🔥',damage:12,fireRate:60,magazine:50,reloadTime:2000,bulletSpeed:6,spread:0.3,projectiles:3,price:8000,unlocked:false,level:1},
{id:'railgun',name:'Railgun',icon:'⚡',damage:500,fireRate:2200,magazine:2,reloadTime:3000,bulletSpeed:25,spread:0.01,projectiles:1,price:15000,unlocked:false,level:1},
{id:'infinity',name:'Infinity Blaster',icon:'🌌',damage:750,fireRate:250,magazine:50,reloadTime:1800,bulletSpeed:18,spread:0.05,projectiles:1,price:25000,unlocked:false,level:1}
];

// === ZOMBIE TYPES ===
const ZOMBIE_TYPES = [
{type:'walker',hp:60,speed:0.8,damage:8,size:1,color:'#22c55e',xp:10,coinReward:8,attackCooldown:40},
{type:'runner',hp:40,speed:1.8,damage:7,size:0.85,color:'#facc15',xp:15,coinReward:12,attackCooldown:30},
{type:'tank',hp:350,speed:0.45,damage:25,size:1.5,color:'#8b5cf6',xp:40,coinReward:30,attackCooldown:60},
{type:'crawler',hp:55,speed:2.3,damage:10,size:0.7,color:'#ec4899',xp:12,coinReward:10,attackCooldown:25},
{type:'spitter',hp:90,speed:0.7,damage:12,size:1,color:'#22d3ee',xp:20,coinReward:15,attackCooldown:50,range:true},
{type:'bomber',hp:100,speed:1,damage:20,size:1.1,color:'#f97316',xp:25,coinReward:20,attackCooldown:40,explode:true},
{type:'vampire',hp:130,speed:1.5,damage:9,size:1,color:'#ef4444',xp:22,coinReward:18,attackCooldown:35,regen:true},
{type:'shield',hp:250,speed:0.6,damage:15,size:1.2,color:'#3b82f6',xp:30,coinReward:25,attackCooldown:45,shield:true},
{type:'mutant',hp:600,speed:0.75,damage:30,size:1.6,color:'#a855f7',xp:60,coinReward:45,attackCooldown:50},
{type:'reaper',hp:1000,speed:1.1,damage:35,size:1.3,color:'#000',xp:80,coinReward:60,attackCooldown:40,teleport:true}
];

// === BOSSES ===
const BOSSES = [
{name:'The Butcher',hp:800,speed:0.5,damage:30,size:2,color:'#dc2626',xp:300,coinReward:500,ability:'melee'},
{name:'Toxic King',hp:1200,speed:0.4,damage:25,size:2.2,color:'#22d3ee',xp:400,coinReward:600,ability:'poison'},
{name:'Shadow Reaper',hp:1500,speed:0.7,damage:35,size:1.8,color:'#8b5cf6',xp:500,coinReward:750,ability:'teleport'},
{name:'Mega Mutant',hp:2000,speed:0.35,damage:40,size:2.5,color:'#a855f7',xp:600,coinReward:900,ability:'slam'},
{name:'Death Machine',hp:3000,speed:0.3,damage:50,size:2.8,color:'#000',xp:800,coinReward:1200,ability:'ranged'}
];

// === PERMANENT UPGRADES ===
const PERM_UPGRADES = {
maxHp:{name:'Max HP',icon:'❤️',levels:20,base:10,perLevel:10,current:0},
moveSpeed:{name:'Movement Speed',icon:'🏃',levels:20,base:2.8,perLevel:0.15,current:0},
armor:{name:'Armor',icon:'🛡️',levels:15,base:0,perLevel:2,current:0},
lifeSteal:{name:'Life Steal',icon:'❤️',levels:10,base:0,perLevel:0.02,current:0},
damage:{name:'Damage',icon:'🔫',levels:20,base:25,perLevel:3,current:0},
criticalChance:{name:'Critical Chance',icon:'🎯',levels:15,base:0.05,perLevel:0.02,current:0},
criticalDamage:{name:'Critical Damage',icon:'💥',levels:15,base:1.5,perLevel:0.1,current:0},
fireRate:{name:'Fire Rate',icon:'⚡',levels:15,base:350,perLevel:-12,current:0},
coinBonus:{name:'Coin Bonus',icon:'🪙',levels:10,base:1,perLevel:0.1,current:0},
xpBonus:{name:'XP Bonus',icon:'⭐',levels:10,base:1,perLevel:0.1,current:0},
magnetRange:{name:'Magnet Range',icon:'🧲',levels:10,base:120,perLevel:15,current:0}
};

// === ACHIEVEMENTS ===
const ACHIEVEMENTS = [
{id:'first_blood',name:'First Blood',desc:'Kill your first zombie',icon:'🩸',unlocked:false,progress:0,target:1},
{id:'zombie_slayer',name:'Zombie Slayer',desc:'Kill 100 zombies',icon:'🧟',unlocked:false,progress:0,target:100},
{id:'massacre',name:'Massacre',desc:'Kill 1000 zombies',icon:'💀',unlocked:false,progress:0,target:1000},
{id:'boss_hunter',name:'Boss Hunter',desc:'Defeat 10 bosses',icon:'👹',unlocked:false,progress:0,target:10},
{id:'survivor',name:'Survivor',desc:'Reach Wave 10',icon:'🏃',unlocked:false,progress:0,target:10},
{id:'legend',name:'Legend',desc:'Reach Wave 25',icon:'🌟',unlocked:false,progress:0,target:25},
{id:'rich',name:'Rich',desc:'Collect 10,000 coins',icon:'💰',unlocked:false,progress:0,target:10000},
{id:'arsenal',name:'Arsenal',desc:'Unlock 5 weapons',icon:'🔫',unlocked:false,progress:0,target:5},
{id:'full_arsenal',name:'Full Arsenal',desc:'Unlock all weapons',icon:'⚡',unlocked:false,progress:0,target:10},
{id:'critical_master',name:'Critical Master',desc:'Get 100 critical hits',icon:'🎯',unlocked:false,progress:0,target:100},
{id:'untouchable',name:'Untouchable',desc:'Survive 5 waves without damage',icon:'🛡️',unlocked:false,progress:0,target:5},
{id:'combo_king',name:'Combo King',desc:'Reach x20 combo',icon:'🔥',unlocked:false,progress:0,target:20},
{id:'nuclear',name:'Nuclear',desc:'Use Nuclear Blast 25 times',icon:'☢️',unlocked:false,progress:0,target:25},
{id:'max_power',name:'Max Power',desc:'Max one permanent upgrade',icon:'💪',unlocked:false,progress:0,target:1},
{id:'immortal',name:'Immortal',desc:'Reach Wave 50',icon:'👑',unlocked:false,progress:0,target:50}
];

// === MISSIONS ===
const MISSIONS = [
{id:'kill_50',name:'Kill 50 Zombies',desc:'Kill 50 zombies',icon:'🧟',progress:0,target:50,reward:500,claimed:false},
{id:'kill_100',name:'Kill 100 Zombies',desc:'Kill 100 zombies',icon:'💀',progress:0,target:100,reward:1000,claimed:false},
{id:'wave_10',name:'Reach Wave 10',desc:'Reach Wave 10',icon:'🌊',progress:0,target:10,reward:1500,claimed:false},
{id:'boss_1',name:'Defeat 1 Boss',desc:'Defeat 1 boss',icon:'👹',progress:0,target:1,reward:2000,claimed:false},
{id:'critical_20',name:'20 Critical Hits',desc:'Get 20 critical hits',icon:'🎯',progress:0,target:20,reward:750,claimed:false}
];

// === DAILY REWARD ===
let dailyReward = {day:0,claimed:false,lastClaim:0};

// === GAME OBJECTS ===
let zombies = [];
let bullets = [];
let particles = [];
let floatingTexts = [];
let coins = [];
let powerups = [];
let bosses = [];
let combo = 1;
let comboTimer = 0;
let wave = 1;
let waveTimer = 0;
let waveInProgress = false;
let waveCleared = false;
let spawnTimer = 0;
let bossActive = false;
let currentBoss = null;
let score = 0;
let bestScore = 0;
let totalKills = 0;
let totalCoinsCollected = 0;
let gameTime = 0;
let damageFlash = 0;
let screenShake = 0;
let dayPhase = 0;
let eventActive = null;
let eventTimer = 0;
let bossWarningTimer = 0;
let showBossWarning = false;
let levelUpChoices = [];
let isLevelUp = false;
let untouchableWaveCount = 0;
let criticalHits = 0;
let nuclearUses = 0;
let comboHistory = 0;
let abilityActive = false;
let abilityTimer = 0;
let activePowerups = {};
let playerNickname = 'YOU';

// === AUDIO ===
let audioCtx = null;
let soundEnabled = true;

function initAudio() {
try {
audioCtx = new (window.AudioContext || window.webkitAudioContext)();
} catch(e) { soundEnabled = false; }
}

function playTone(freq, duration, type, vol) {
if(!soundEnabled || !audioCtx) return;
try {
const osc = audioCtx.createOscillator();
const gain = audioCtx.createGain();
osc.type = type || 'sine';
osc.frequency.value = freq;
gain.gain.value = vol || 0.15;
gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
osc.connect(gain);
gain.connect(audioCtx.destination);
osc.start();
osc.stop(audioCtx.currentTime + duration);
} catch(e) {}
}

function playShoot() { playTone(800,0.08,'sawtooth',0.12); }
function playReload() { playTone(300,0.2,'sine',0.1); }
function playHit() { playTone(200,0.05,'square',0.08); }
function playDeath() { playTone(150,0.3,'sawtooth',0.1); }
function playCoin() { playTone(1200,0.08,'sine',0.1); }
function playXP() { playTone(900,0.1,'sine',0.08); }
function playLevelUp() { playTone(500,0.15,'sine',0.12); setTimeout(()=>playTone(700,0.15,'sine',0.12),150); setTimeout(()=>playTone(900,0.2,'sine',0.12),300); }
function playBossWarning() { playTone(100,0.3,'sawtooth',0.15); setTimeout(()=>playTone(80,0.3,'sawtooth',0.15),300); }
function playBossDeath() { playTone(400,0.5,'sawtooth',0.2); setTimeout(()=>playTone(300,0.5,'sawtooth',0.2),300); }
function playGameOver() { playTone(400,0.3,'sawtooth',0.15); setTimeout(()=>playTone(300,0.3,'sawtooth',0.15),300); setTimeout(()=>playTone(200,0.5,'sawtooth',0.15),600); }
function playPowerup() { playTone(1000,0.1,'sine',0.12); setTimeout(()=>playTone(1200,0.1,'sine',0.12),100); }
function playAbility() { playTone(600,0.2,'sawtooth',0.2); setTimeout(()=>playTone(800,0.2,'sawtooth',0.2),150); }

// === VIBRATION ===
function vibrate(pattern) {
try {
if(navigator.vibrate) navigator.vibrate(pattern);
} catch(e) {}
}

// === UTILITY ===
function rand(min,max) { return Math.random() * (max - min) + min; }
function randInt(min,max) { return Math.floor(rand(min,max+1)); }
function dist(a,b) { return Math.hypot(a.x-b.x, a.y-b.y); }
function clamp(v,min,max) { return Math.max(min,Math.min(max,v)); }
function lerp(a,b,t) { return a + (b-a)*t; }

function getWeapon() { return WEAPONS[player.weaponIndex]; }
function getWeaponStats() {
const w = getWeapon();
const p = player;
let dmg = w.damage + PERM_UPGRADES.damage.current;
let rate = Math.max(40, w.fireRate - PERM_UPGRADES.fireRate.current);
let mag = w.magazine;
return {damage:dmg, fireRate:rate, magazine:mag};
}

function getPermValue(key) {
const up = PERM_UPGRADES[key];
if(!up) return 0;
return up.base + up.current * up.perLevel;
}

function getPlayerDamage() {
return getWeaponStats().damage + PERM_UPGRADES.damage.current;
}

function getPlayerFireRate() {
return getWeaponStats().fireRate;
}

function getPlayerSpeed() {
return getPermValue('moveSpeed');
}

function getPlayerMaxHP() {
return getPermValue('maxHp');
}

function getPlayerArmor() {
return getPermValue('armor');
}

function getPlayerLifeSteal() {
return getPermValue('lifeSteal');
}

function getPlayerCritChance() {
return getPermValue('criticalChance');
}

function getPlayerCritDamage() {
return getPermValue('criticalDamage');
}

function getPlayerMagnetRange() {
return getPermValue('magnetRange');
}

function getCoinBonus() {
return getPermValue('coinBonus');
}

function getXPBonus() {
return getPermValue('xpBonus');
}

// === SAVE/LODA ===
function saveGame() {
try {
const data = {
player:{
level:player.level,xp:player.xp,xpNext:player.xpNext,
coins:player.coins,kills:player.kills,score:player.score,
weaponIndex:player.weaponIndex
},
weapons:WEAPONS.map(w => ({id:w.id,unlocked:w.unlocked,level:w.level})),
permUpgrades:Object.fromEntries(Object.entries(PERM_UPGRADES).map(([k,v]) => [k,{current:v.current}])),
achievements:ACHIEVEMENTS.map(a => ({id:a.id,unlocked:a.unlocked,progress:a.progress})),
missions:MISSIONS.map(m => ({id:m.id,progress:m.progress,claimed:m.claimed})),
dailyReward:dailyReward,
totalKills,totalCoinsCollected,score,best:bestScore
};
localStorage.setItem(SAVE_KEY, JSON.stringify(data));
localStorage.setItem(BEST_KEY, String(bestScore));
} catch(e) {}
}

function loadGame() {
try {
const raw = localStorage.getItem(SAVE_KEY);
if(!raw) return;
const data = JSON.parse(raw);
if(data.player) {
player.level = data.player.level || 1;
player.xp = data.player.xp || 0;
player.xpNext = data.player.xpNext || 100;
player.coins = data.player.coins || 0;
player.kills = data.player.kills || 0;
player.score = data.player.score || 0;
player.weaponIndex = data.player.weaponIndex || 0;
}
if(data.weapons) {
data.weapons.forEach(wd => {
const w = WEAPONS.find(w => w.id === wd.id);
if(w) { w.unlocked = wd.unlocked; w.level = wd.level || 1; }
});
}
if(data.permUpgrades) {
Object.entries(data.permUpgrades).forEach(([k,v]) => {
if(PERM_UPGRADES[k]) PERM_UPGRADES[k].current = v.current || 0;
});
}
if(data.achievements) {
data.achievements.forEach(ad => {
const a = ACHIEVEMENTS.find(a => a.id === ad.id);
if(a) { a.unlocked = ad.unlocked; a.progress = ad.progress || 0; }
});
}
if(data.missions) {
data.missions.forEach(md => {
const m = MISSIONS.find(m => m.id === md.id);
if(m) { m.progress = md.progress || 0; m.claimed = md.claimed || false; }
});
}
if(data.dailyReward) dailyReward = data.dailyReward;
if(data.totalKills) totalKills = data.totalKills;
if(data.totalCoinsCollected) totalCoinsCollected = data.totalCoinsCollected;
if(data.score) score = data.score;
if(data.best) bestScore = data.best;
} catch(e) { console.warn('Save load error',e); }
}

function loadBest() {
try {
const b = localStorage.getItem(BEST_KEY);
if(b) bestScore = parseInt(b) || 0;
} catch(e) {}
}

// === INIT ===
function initGame() {
loadBest();
loadGame();
updateUI();
updateHUD();
updateMenuStats();
}

// === UI UPDATES ===
function updateUI() {
document.getElementById('menu-level').textContent = player.level;
document.getElementById('menu-xp').textContent = player.xp + '/' + player.xpNext;
document.getElementById('menu-coins').textContent = player.coins;
document.getElementById('menu-kills').textContent = player.kills;
document.getElementById('hud-wave').textContent = wave;
document.getElementById('hud-score').textContent = score;
document.getElementById('hud-kills').textContent = player.kills;
document.getElementById('hud-best').textContent = bestScore;
updateHealthBar();
updateWeaponUI();
}

function updateHealthBar() {
const pct = Math.max(0, (player.health / getPlayerMaxHP()) * 100);
document.getElementById('hud-health-bar').style.width = pct + '%';
document.getElementById('hud-health-text').textContent = Math.floor(player.health) + '/' + Math.floor(getPlayerMaxHP());
}

function updateWeaponUI() {
const w = getWeapon();
document.getElementById('weapon-name').textContent = w.name;
document.getElementById('weapon-ammo').textContent = player.ammo + '/' + w.magazine;
document.getElementById('weapon-indicator').querySelector('.icon').textContent = w.icon;
}

function updateHUD() {
updateUI();
}

function updateMenuStats() {
document.getElementById('menu-level').textContent = player.level;
document.getElementById('menu-xp').textContent = player.xp + '/' + player.xpNext;
document.getElementById('menu-coins').textContent = player.coins;
document.getElementById('menu-kills').textContent = player.kills;
}

// === SPAWN FUNCTIONS ===
function spawnZombie() {
if(zombies.length >= MAX_ZOMBIES) return;
const types = ZOMBIE_TYPES;
let typeIdx = Math.floor(Math.random() * types.length);
if(wave < 3 && typeIdx > 1) typeIdx = Math.floor(Math.random() * 2);
if(wave < 5 && typeIdx > 3) typeIdx = Math.floor(Math.random() * 4);
const zt = types[typeIdx];
const angle = rand(0, TAU);
const dist = 80 + rand(20, 80);
const x = player.x + Math.cos(angle) * (W/2 + dist);
const y = player.y + Math.sin(angle) * (H/2 + dist);
const hpMult = 1 + (wave - 1) * 0.08;
const speedMult = 1 + (wave - 1) * 0.03;
const dmgMult = 1 + (wave - 1) * 0.04;
const zombie = {
type: zt.type,
hp: zt.hp * hpMult,
maxHp: zt.hp * hpMult,
speed: zt.speed * speedMult,
damage: zt.damage * dmgMult,
size: zt.size,
color: zt.color,
xp: zt.xp * (1 + (wave-1)*0.05),
coinReward: zt.coinReward * (1 + (wave-1)*0.05),
attackCooldown: zt.attackCooldown,
x, y,
radius: ZOMBIE_BASE_RADIUS * zt.size,
angle: 0,
attackTimer: 0,
isAttacking: false,
hitTimer: 0,
special: zt.range || zt.explode || zt.regen || zt.shield || zt.teleport || false,
alive: true,
shieldActive: zt.shield || false,
regenTimer: 0,
teleportTimer: 0,
explodeTimer: 0
};
zombies.push(zombie);
}

function spawnBoss() {
if(bossActive || bosses.length > 0) return;
const idx = Math.min(Math.floor((wave - 5) / 5), BOSSES.length - 1);
const bd = BOSSES[idx] || BOSSES[0];
const hpMult = 1 + (wave - 5) * 0.15;
const boss = {
name: bd.name,
hp: bd.hp * hpMult,
maxHp: bd.hp * hpMult,
speed: bd.speed * (1 + (wave-5)*0.02),
damage: bd.damage * (1 + (wave-5)*0.03),
size: bd.size,
color: bd.color,
xp: bd.xp * (1 + (wave-5)*0.05),
coinReward: bd.coinReward * (1 + (wave-5)*0.05),
ability: bd.ability,
x: W/2 + rand(-80,80),
y: -60,
radius: ZOMBIE_BASE_RADIUS * bd.size * 1.8,
angle: 0,
attackTimer: 0,
isAttacking: false,
hitTimer: 0,
alive: true,
abilityTimer: 0,
phase: 0
};
bosses.push(boss);
bossActive = true;
currentBoss = boss;
showBossWarning = true;
bossWarningTimer = 120;
playBossWarning();
vibrate([200,100,200]);
document.getElementById('boss-warning').style.display = 'block';
setTimeout(() => {
document.getElementById('boss-warning').style.display = 'none';
}, 3000);
}

function spawnCoin(x,y,value) {
const bonus = getCoinBonus();
const finalVal = Math.floor(value * bonus);
coins.push({x,y,radius:COIN_RADIUS,value:finalVal,alive:true,vy:rand(-2,-0.5),bob:0});
}

function spawnPowerup(x,y) {
const types = ['medkit','rapid_fire','double_damage','shield','magnet','slow_time','infinite_ammo'];
const icons = ['❤️','⚡','💥','🛡️','🧲','❄️','♾️'];
const idx = Math.floor(Math.random() * types.length);
const type = types[idx];
powerups.push({
x,y,radius:POWERUP_RADIUS,type,icon:icons[idx],alive:true,
vy:rand(-1.5,-0.3),duration:type==='medkit'?0:300,bob:0
});
}

function spawnParticles(x,y,color,count,spread,life) {
for(let i=0;i<Math.min(count,30);i++) {
if(particles.length >= MAX_PARTICLES) break;
const angle = rand(0,TAU);
const speed = rand(1,spread||5);
particles.push({
x:x+rand(-4,4),y:y+rand(-4,4),
vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
radius:rand(2,5),color:color,
life:life||40, maxLife:life||40,
gravity:rand(0.05,0.15)
});
}
}

function spawnFloatingText(x,y,text,color,size) {
if(floatingTexts.length >= MAX_FLOATING_TEXTS) return;
floatingTexts.push({x,y,text,color,size:size||18,life:50,maxLife:50,vy:-2});
}

// === COMBAT ===
function shoot() {
const w = getWeapon();
if(player.isReloading) return;
if(player.ammo <= 0) { reloadWeapon(); return; }
const stats = getWeaponStats();
const now = Date.now();
if(now - player.shootCooldown < stats.fireRate) return;
player.shootCooldown = now;
player.ammo--;
const angle = player.angle + rand(-w.spread,w.spread);
const dmg = getPlayerDamage() + PERM_UPGRADES.damage.current;
const isCrit = Math.random() < getPlayerCritChance();
const finalDmg = isCrit ? dmg * getPlayerCritDamage() : dmg;
const count = w.projectiles || 1;
for(let i=0;i<count;i++) {
const a = angle + rand(-w.spread,w.spread) * (i - (count-1)/2) * 0.5;
const speed = w.bulletSpeed || 12;
bullets.push({
x:player.x+Math.cos(a)*(player.radius+8),
y:player.y+Math.sin(a)*(player.radius+8),
vx:Math.cos(a)*speed,
vy:Math.sin(a)*speed,
damage:finalDmg,
isCrit:isCrit,
radius:BULLET_RADIUS,
life:120,
alive:true,
trail:[]
});
}
if(isCrit) {
spawnFloatingText(player.x+rand(-20,20), player.y-30, '💥 CRITICAL!', '#facc15', 22);
criticalHits++;
}
spawnParticles(player.x+Math.cos(angle)*(player.radius+12), player.y+Math.sin(angle)*(player.radius+12), '#ffaa00', 8, 4, 20);
playShoot();
vibrate(20);
updateWeaponUI();
if(player.ammo <= 0) reloadWeapon();
}

function reloadWeapon() {
const w = getWeapon();
if(player.isReloading || player.ammo === w.magazine) return;
player.isReloading = true;
player.reloadTimer = w.reloadTime || 1200;
playReload();
vibrate(50);
setTimeout(() => {
player.isReloading = false;
player.ammo = w.magazine;
updateWeaponUI();
}, w.reloadTime);
}

function damageZombie(zombie, damage, isCrit) {
if(!zombie.alive) return;
if(zombie.shieldActive) {
zombie.shieldActive = false;
spawnParticles(zombie.x,zombie.y,'#3b82f6',15,6,25);
spawnFloatingText(zombie.x,zombie.y-20, '🛡️ SHIELD BREAK!', '#3b82f6', 16);
return;
}
zombie.hp -= damage;
zombie.hitTimer = 8;
spawnParticles(zombie.x,zombie.y, zombie.color, 8, 4, 20);
if(isCrit) {
spawnFloatingText(zombie.x+rand(-15,15), zombie.y-rand(10,20), '💥 '+Math.floor(damage), '#facc15', 20);
} else {
spawnFloatingText(zombie.x+rand(-10,10), zombie.y-rand(8,16), '-'+Math.floor(damage), '#ff6b6b', 16);
}
playHit();
if(zombie.hp <= 0) {
killZombie(zombie);
}
}

function killZombie(zombie) {
if(!zombie.alive) return;
zombie.alive = false;
const xpGain = Math.floor(zombie.xp * getXPBonus());
const coinGain = Math.floor(zombie.coinReward * getCoinBonus());
player.kills++;
totalKills++;
player.score += zombie.xp;
score += zombie.xp;
spawnParticles(zombie.x,zombie.y,zombie.color,20,6,30);
spawnParticles(zombie.x,zombie.y,'#ff6b6b',10,4,20);
spawnCoin(zombie.x+rand(-10,10), zombie.y+rand(-10,10), coinGain);
gainXP(xpGain);
combo++;
comboTimer = 90;
if(combo > comboHistory) comboHistory = combo;
if(combo >= 20) {
ACHIEVEMENTS.find(a=>a.id==='combo_king').progress = Math.max(ACHIEVEMENTS.find(a=>a.id==='combo_king').progress, 20);
}
playDeath();
vibrate(30);
updateUI();
}

function damagePlayer(damage) {
if(player.invincible > 0) return;
const armor = getPlayerArmor();
const actualDmg = Math.max(1, damage * (1 - armor / 100));
player.health -= actualDmg;
damageFlash = 12;
screenShake = 8;
spawnParticles(player.x,player.y,'#ef4444',10,4,20);
vibrate(50);
if(player.health <= 0) {
player.health = 0;
gameOverHandler();
}
updateHealthBar();
}

// === XP & LEVEL ===
function gainXP(amount) {
player.xp += amount;
spawnFloatingText(player.x+rand(-30,30), player.y-rand(20,40), '+' + amount + ' XP', '#22c55e', 16);
playXP();
while(player.xp >= player.xpNext) {
player.xp -= player.xpNext;
player.level++;
player.xpNext = Math.floor(player.xpNext * 1.25);
levelUpHandler();
}
updateUI();
}

function levelUpHandler() {
isLevelUp = true;
playLevelUp();
const choices = [];
const possible = [
{id:'maxHp',name:'Max HP +20',icon:'❤️',apply:()=>{PERM_UPGRADES.maxHp.current += 2;}},
{id:'damage',name:'Damage +15%',icon:'🔫',apply:()=>{PERM_UPGRADES.damage.current += 3;}},
{id:'fireRate',name:'Fire Rate +10%',icon:'⚡',apply:()=>{PERM_UPGRADES.fireRate.current += 2;}},
{id:'moveSpeed',name:'Speed +10%',icon:'🏃',apply:()=>{PERM_UPGRADES.moveSpeed.current += 1;}},
{id:'armor',name:'Armor +5',icon:'🛡️',apply:()=>{PERM_UPGRADES.armor.current += 1;}},
{id:'criticalChance',name:'Critical +5%',icon:'🎯',apply:()=>{PERM_UPGRADES.criticalChance.current += 1;}},
{id:'magnetRange',name:'Magnet Range +25%',icon:'🧲',apply:()=>{PERM_UPGRADES.magnetRange.current += 2;}},
{id:'lifeSteal',name:'Life Steal +2%',icon:'❤️',apply:()=>{PERM_UPGRADES.lifeSteal.current += 1;}},
{id:'criticalDamage',name:'Critical Damage +20%',icon:'💥',apply:()=>{PERM_UPGRADES.criticalDamage.current += 1;}}
];
const shuffled = possible.sort(()=>Math.random()-0.5);
for(let i=0;i<3 && i<shuffled.length;i++) choices.push(shuffled[i]);
levelUpChoices = choices;
showLevelUpUI(choices);
}

function showLevelUpUI(choices) {
const overlay = document.getElementById('levelup-overlay');
const container = document.getElementById('levelup-cards');
container.innerHTML = '';
choices.forEach(c => {
const div = document.createElement('div');
div.className = 'upgrade-card';
div.innerHTML = \`<div class="icon">\${c.icon}</div><div class="name">\${c.name}</div>\`;
div.onclick = () => {
c.apply();
closeLevelUp();
saveGame();
updateUI();
};
container.appendChild(div);
});
overlay.classList.add('active');
gamePaused = true;
}

function closeLevelUp() {
document.getElementById('levelup-overlay').classList.remove('active');
gamePaused = false;
isLevelUp = false;
}

// === WAVE SYSTEM ===
function startWave() {
waveInProgress = true;
waveCleared = false;
spawnTimer = 0;
const spawnCount = Math.min(3 + wave * 2, 20 + wave);
for(let i=0;i<spawnCount;i++) {
setTimeout(()=>{ if(gameRunning) spawnZombie(); }, i * 400);
}
if(wave % 5 === 0 && wave > 0) {
setTimeout(()=>{ if(gameRunning) spawnBoss(); }, 1500);
}
}

function completeWave() {
if(waveCleared) return;
waveCleared = true;
waveInProgress = false;
const xpReward = 100 + wave * 20;
const coinReward = 50 + wave * 10;
gainXP(xpReward);
player.coins += coinReward;
spawnFloatingText(W/2, H/2-30, '🔥 WAVE CLEARED!', '#facc15', 28);
spawnFloatingText(W/2, H/2+10, '+' + xpReward + ' XP  +' + coinReward + ' 🪙', '#22c55e', 18);
playLevelUp();
vibrate(100);
setTimeout(() => {
wave++;
updateUI();
if(wave % 5 === 0) {
showBossWarning = true;
bossWarningTimer = 120;
document.getElementById('boss-warning').style.display = 'block';
setTimeout(() => {
document.getElementById('boss-warning').style.display = 'none';
}, 3000);
}
startWave();
}, 2500);
}

// === ABILITIES ===
function activateAbility() {
if(player.abilityCooldown > 0) return;
if(abilityActive) return;
playAbility();
vibrate(100);
const abilities = [
{id:'bomb',name:'Bomb',icon:'💣',execute:()=>{
spawnParticles(player.x,player.y,'#f97316',40,8,30);
zombies.forEach(z => {
if(z.alive && dist(z,player) < 200) {
damageZombie(z, 150 + player.level * 10, false);
spawnParticles(z.x,z.y,'#ff6b6b',15,5,25);
}
});
spawnFloatingText(player.x, player.y-50, '💣 BOMB!', '#f97316', 24);
}},
{id:'lightning',name:'Lightning',icon:'⚡',execute:()=>{
const targets = zombies.filter(z=>z.alive && dist(z,player)<300);
targets.sort((a,b)=>dist(a,player)-dist(b,player));
const hit = targets.slice(0,5);
hit.forEach(z => {
damageZombie(z, 80 + player.level * 5, true);
spawnParticles(z.x,z.y,'#22d3ee',20,5,20);
});
spawnFloatingText(player.x, player.y-50, '⚡ LIGHTNING!', '#22d3ee', 24);
}},
{id:'freeze',name:'Freeze',icon:'❄️',execute:()=>{
zombies.forEach(z => {
if(z.alive && dist(z,player)<250) {
z.speed *= 0.2;
z.hitTimer = 30;
spawnParticles(z.x,z.y,'#22d3ee',10,3,20);
}
});
spawnFloatingText(player.x, player.y-50, '❄️ FREEZE!', '#22d3ee', 24);
}},
{id:'nuclear',name:'Nuclear Blast',icon:'☢️',execute:()=>{
spawnParticles(player.x,player.y,'#ef4444',60,12,40);
spawnParticles(player.x,player.y,'#facc15',40,10,35);
zombies.forEach(z => {
if(z.alive && dist(z,player) < 350) {
damageZombie(z, 300 + player.level * 20, true);
spawnParticles(z.x,z.y,'#ff6b6b',25,6,30);
}
});
bosses.forEach(b => {
if(b.alive && dist(b,player) < 350) {
b.hp -= 200 + player.level * 10;
spawnParticles(b.x,b.y,'#ef4444',30,8,35);
}
});
nuclearUses++;
spawnFloatingText(player.x, player.y-60, '☢️ NUCLEAR!', '#ef4444', 28);
screenShake = 20;
vibrate(200);
}},
{id:'shield',name:'Energy Shield',icon:'🛡️',execute:()=>{
player.invincible = 180;
spawnParticles(player.x,player.y,'#3b82f6',25,6,30);
spawnFloatingText(player.x, player.y-40, '🛡️ SHIELD!', '#3b82f6', 22);
}}
];
const ability = abilities[Math.floor(Math.random() * abilities.length)];
ability.execute();
player.abilityCooldown = player.abilityMaxCooldown;
abilityActive = true;
abilityTimer = 30;
setTimeout(()=>{ abilityActive = false; }, 1000);
}

// === COMBO UPDATE ===
function updateCombo() {
if(comboTimer > 0) {
comboTimer--;
} else if(combo > 1) {
combo = 1;
}
const display = document.getElementById('combo-display');
if(combo > 1) {
display.textContent = 'x' + combo + ' COMBO';
display.classList.add('active');
} else {
display.classList.remove('active');
}
}

// === POWERUPS ===
function collectPowerup(pu) {
pu.alive = false;
const p = player;
switch(pu.type) {
case 'medkit':
p.health = Math.min(p.health + 30, getPlayerMaxHP());
spawnFloatingText(p.x,p.y-20,'❤️ +30 HP','#ef4444',18);
break;
case 'rapid_fire':
activePowerups.rapid_fire = 300;
spawnFloatingText(p.x,p.y-20,'⚡ RAPID FIRE!','#facc15',18);
break;
case 'double_damage':
activePowerups.double_damage = 300;
spawnFloatingText(p.x,p.y-20,'💥 DOUBLE DAMAGE!','#ff6b6b',18);
break;
case 'shield':
p.invincible = 300;
spawnFloatingText(p.x,p.y-20,'🛡️ SHIELD!','#3b82f6',18);
break;
case 'magnet':
activePowerups.magnet = 300;
spawnFloatingText(p.x,p.y-20,'🧲 MAGNET!','#8b5cf6',18);
break;
case 'slow_time':
activePowerups.slow_time = 300;
spawnFloatingText(p.x,p.y-20,'❄️ SLOW TIME!','#22d3ee',18);
break;
case 'infinite_ammo':
activePowerups.infinite_ammo = 300;
spawnFloatingText(p.x,p.y-20,'♾️ INFINITE AMMO!','#22c55e',18);
break;
}
playPowerup();
vibrate(40);
updatePowerupUI();
}

function updatePowerupUI() {
const container = document.getElementById('powerup-indicator');
container.innerHTML = '';
Object.entries(activePowerups).forEach(([key, timer]) => {
if(timer > 0) {
const badge = document.createElement('div');
badge.className = 'powerup-badge';
const icons = {rapid_fire:'⚡',double_damage:'💥',shield:'🛡️',magnet:'🧲',slow_time:'❄️',infinite_ammo:'♾️'};
badge.innerHTML = icons[key] + ' ' + Math.ceil(timer/60) + 's';
container.appendChild(badge);
}
});
if(player.invincible > 0) {
const badge = document.createElement('div');
badge.className = 'powerup-badge';
badge.innerHTML = '🛡️ ' + Math.ceil(player.invincible/60) + 's';
container.appendChild(badge);
}
}

// === UPDATE ===
function update() {
if(!gameRunning || gamePaused || gameOver) return;
const dt = 1/60;
frameCount++;
gameTime += dt;
const p = player;
const w = getWeapon();
const speed = getPlayerSpeed();

// Player movement from joystick
// Joystick handled in events

// Cooldowns
if(p.shootCooldown > 0) p.shootCooldown -= getPlayerFireRate();
if(p.abilityCooldown > 0) p.abilityCooldown--;
if(p.invincible > 0) p.invincible--;
if(damageFlash > 0) damageFlash--;
if(screenShake > 0) screenShake *= 0.92;
if(bossWarningTimer > 0) bossWarningTimer--;

// Powerups
Object.keys(activePowerups).forEach(k => {
activePowerups[k]--;
if(activePowerups[k] <= 0) delete activePowerups[k];
});
updatePowerupUI();

// Combo
updateCombo();

// Reload
if(p.isReloading) {
p.reloadTimer -= 16;
if(p.reloadTimer <= 0) {
p.isReloading = false;
p.ammo = w.magazine;
updateWeaponUI();
}
}

// Health regen from life steal
const ls = getPlayerLifeSteal();
if(ls > 0 && p.health < getPlayerMaxHP()) {
p.health = Math.min(p.health + ls * 0.05, getPlayerMaxHP());
updateHealthBar();
}

// Auto aim - find nearest zombie
let nearest = null;
let nearDist = Infinity;
zombies.forEach(z => {
if(!z.alive) return;
const d = dist(p, z);
if(d < nearDist) { nearDist = d; nearest = z; }
});
if(nearest) {
p.angle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
}

// Spawn zombies
if(waveInProgress && !waveCleared) {
const spawnRate = Math.max(20, 120 - wave * 3);
if(zombies.length < MAX_ZOMBIES && frameCount % spawnRate === 0) {
spawnZombie();
}
}

// Update zombies
zombies.forEach(z => {
if(!z.alive) return;
z.angle = Math.atan2(p.y - z.y, p.x - z.x);
const d = dist(z, p);
const moveSpeed = z.speed * (activePowerups.slow_time ? 0.4 : 1);
if(d > 20) {
z.x += Math.cos(z.angle) * moveSpeed;
z.y += Math.sin(z.angle) * moveSpeed;
}
if(z.hitTimer > 0) z.hitTimer--;
if(z.regenTimer > 0) z.regenTimer--;
if(z.teleportTimer > 0) z.teleportTimer--;
if(z.explodeTimer > 0) z.explodeTimer--;
if(z.attackTimer > 0) z.attackTimer--;

// Regen for vampire
if(z.type === 'vampire' && z.regenTimer <= 0) {
z.hp = Math.min(z.hp + 0.5, z.maxHp);
z.regenTimer = 30;
}

// Teleport for reaper
if(z.type === 'reaper' && z.teleportTimer <= 0 && d < 300) {
const angle = rand(0, TAU);
const dist2 = rand(80, 150);
z.x = p.x + Math.cos(angle) * dist2;
z.y = p.y + Math.sin(angle) * dist2;
z.teleportTimer = 120;
spawnParticles(z.x,z.y,'#8b5cf6',15,5,20);
}

// Attack
if(d < z.radius + p.radius + 8 && z.attackTimer <= 0) {
damagePlayer(z.damage);
z.attackTimer = z.attackCooldown || 40;
spawnParticles(p.x,p.y,'#ef4444',8,3,15);
}

// Check if zombie is in player magnet range
if(d < getPlayerMagnetRange() && activePowerups.magnet) {
const angle = Math.atan2(p.y - z.y, p.x - z.x);
z.x += Math.cos(angle) * 0.5;
z.y += Math.sin(angle) * 0.5;
}
});

// Zombie cleanup
zombies = zombies.filter(z => z.alive);

// Update bullets
bullets.forEach(b => {
if(!b.alive) return;
b.x += b.vx;
b.y += b.vy;
b.life--;
if(b.life <= 0 || b.x < -20 || b.x > W+20 || b.y < -20 || b.y > H+20) {
b.alive = false;
return;
}
// Check collision with zombies
zombies.forEach(z => {
if(!z.alive) return;
if(dist(b,z) < b.radius + z.radius) {
b.alive = false;
const isCrit = b.isCrit || false;
damageZombie(z, b.damage, isCrit);
if(isCrit) {
spawnParticles(z.x,z.y,'#facc15',12,4,20);
}
spawnParticles(z.x,z.y,'#ff6b6b',8,3,15);
}
});
// Check collision with bosses
bosses.forEach(boss => {
if(!boss.alive) return;
if(dist(b,boss) < b.radius + boss.radius) {
b.alive = false;
boss.hp -= b.damage;
spawnParticles(boss.x,boss.y,'#ef4444',12,4,20);
spawnFloatingText(boss.x+rand(-20,20), boss.y-rand(10,20), '-' + Math.floor(b.damage), '#ef4444', 20);
if(boss.hp <= 0) killBoss(boss);
}
});
});
bullets = bullets.filter(b => b.alive);

// Update coins
coins.forEach(c => {
if(!c.alive) return;
c.y += c.vy || 0;
c.vy = (c.vy || 0) + 0.05;
c.bob += 0.05;
const d = dist(c, p);
if(d < c.radius + p.radius + 8) {
c.alive = false;
p.coins += c.value;
totalCoinsCollected += c.value;
score += c.value;
spawnParticles(c.x,c.y,'#facc15',8,3,15);
spawnFloatingText(c.x,c.y-15, '+' + c.value + ' 🪙', '#facc15', 14);
playCoin();
saveGame();
updateUI();
}
if(c.y > H+20) c.alive = false;
});
coins = coins.filter(c => c.alive);

// Update powerups
powerups.forEach(pu => {
if(!pu.alive) return;
pu.y += pu.vy || 0;
pu.vy = (pu.vy || 0) + 0.03;
pu.bob += 0.05;
const d = dist(pu, p);
if(d < pu.radius + p.radius + 8) {
collectPowerup(pu);
}
if(pu.y > H+20) pu.alive = false;
});
powerups = powerups.filter(pu => pu.alive);

// Update particles
particles.forEach(pt => {
pt.x += pt.vx;
pt.y += pt.vy;
pt.vy += pt.gravity || 0.1;
pt.life--;
pt.radius *= 0.99;
});
particles = particles.filter(pt => pt.life > 0 && pt.radius > 0.5);

// Update floating texts
floatingTexts.forEach(ft => {
ft.y += ft.vy || -1;
ft.life--;
});
floatingTexts = floatingTexts.filter(ft => ft.life > 0);

// Update bosses
bosses.forEach(boss => {
if(!boss.alive) return;
boss.angle = Math.atan2(p.y - boss.y, p.x - boss.x);
const d = dist(boss, p);
const moveSpeed = boss.speed * (activePowerups.slow_time ? 0.4 : 1);
if(d > 40) {
boss.x += Math.cos(boss.angle) * moveSpeed;
boss.y += Math.sin(boss.angle) * moveSpeed;
}
boss.attackTimer--;
if(boss.attackTimer <= 0 && d < boss.radius + p.radius + 20) {
damagePlayer(boss.damage);
boss.attackTimer = 60;
spawnParticles(p.x,p.y,'#ef4444',15,5,25);
screenShake = 10;
}
// Boss abilities
boss.abilityTimer--;
if(boss.abilityTimer <= 0 && boss.ability) {
switch(boss.ability) {
case 'teleport':
const ang = rand(0,TAU);
const dist2 = rand(100,200);
boss.x = p.x + Math.cos(ang)*dist2;
boss.y = p.y + Math.sin(ang)*dist2;
spawnParticles(boss.x,boss.y,'#8b5cf6',20,6,25);
boss.abilityTimer = 200;
break;
case 'poison':
zombies.forEach(z => {
if(z.alive && dist(z,boss)<150) {
damageZombie(z, 20, false);
}
});
spawnParticles(boss.x,boss.y,'#22d3ee',25,6,25);
boss.abilityTimer = 180;
break;
case 'slam':
spawnParticles(boss.x,boss.y,'#a855f7',40,10,30);
screenShake = 15;
zombies.forEach(z => {
if(z.alive && dist(z,boss)<120) {
damageZombie(z, 50, false);
}
});
boss.abilityTimer = 240;
break;
case 'ranged':
const angle = Math.atan2(p.y - boss.y, p.x - boss.x);
for(let i=0;i<5;i++) {
const a = angle + rand(-0.3,0.3);
bullets.push({
x:boss.x+Math.cos(a)*(boss.radius+10),
y:boss.y+Math.sin(a)*(boss.radius+10),
vx:Math.cos(a)*6,
vy:Math.sin(a)*6,
damage:15,
isCrit:false,
radius:6,
life:60,
alive:true,
trail:[]
});
}
boss.abilityTimer = 150;
break;
default:
boss.abilityTimer = 100;
}
}
});
bosses = bosses.filter(b => b.alive);

// Check wave clear
if(waveInProgress && !waveCleared && zombies.length === 0 && bosses.length === 0 && !bossActive) {
completeWave();
}

// Update UI
if(frameCount % 10 === 0) {
updateUI();
document.getElementById('ability-cooldown').textContent = player.abilityCooldown > 0 ? Math.ceil(player.abilityCooldown/60) : '⚡';
document.getElementById('ability-cooldown').className = player.abilityCooldown > 0 ? 'ability-cooldown' : 'ability-cooldown ready';
}
}

function killBoss(boss) {
boss.alive = false;
bossActive = false;
const xpGain = Math.floor(boss.xp * getXPBonus());
const coinGain = Math.floor(boss.coinReward * getCoinBonus());
player.coins += coinGain;
gainXP(xpGain);
score += boss.xp * 2;
spawnParticles(boss.x,boss.y,'#ef4444',40,10,40);
spawnParticles(boss.x,boss.y,'#facc15',30,8,35);
spawnFloatingText(boss.x, boss.y-40, '💀 BOSS DEFEATED!', '#facc15', 26);
playBossDeath();
vibrate(200);
const bh = ACHIEVEMENTS.find(a=>a.id==='boss_hunter');
if(bh) bh.progress++;
saveGame();
updateUI();
}

// === DRAW ===
function draw() {
ctx.clearRect(0, 0, W, H);

// Background
drawBackground();

// Screen shake
if(screenShake > 0.5) {
ctx.save();
const sx = (Math.random()-0.5)*screenShake;
const sy = (Math.random()-0.5)*screenShake;
ctx.translate(sx, sy);
}

// Draw coins
coins.forEach(c => {
if(!c.alive) return;
ctx.beginPath();
ctx.arc(c.x, c.y + Math.sin(c.bob)*2, c.radius, 0, TAU);
ctx.fillStyle = '#facc15';
ctx.fill();
ctx.strokeStyle = '#f59e0b';
ctx.lineWidth = 2;
ctx.stroke();
ctx.fillStyle = '#000';
ctx.font = '10px sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('$', c.x, c.y + Math.sin(c.bob)*2);
});

// Draw powerups
powerups.forEach(pu => {
if(!pu.alive) return;
ctx.beginPath();
ctx.arc(pu.x, pu.y + Math.sin(pu.bob)*2, pu.radius, 0, TAU);
ctx.fillStyle = 'rgba(0,0,0,0.6)';
ctx.fill();
ctx.strokeStyle = '#fff';
ctx.lineWidth = 2;
ctx.stroke();
ctx.font = '16px sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText(pu.icon, pu.x, pu.y + Math.sin(pu.bob)*2);
});

// Draw zombies
zombies.forEach(z => {
if(!z.alive) return;
ctx.save();
ctx.translate(z.x, z.y);
if(z.hitTimer > 0) {
ctx.shadowColor = '#fff';
ctx.shadowBlur = 20;
}
// Body
const radius = z.radius;
ctx.beginPath();
ctx.arc(0, 0, radius, 0, TAU);
ctx.fillStyle = z.color;
ctx.fill();
ctx.strokeStyle = 'rgba(0,0,0,0.3)';
ctx.lineWidth = 2;
ctx.stroke();
// Eyes
const eyeOff = radius * 0.4;
const eyeR = radius * 0.2;
ctx.fillStyle = '#ff0000';
ctx.beginPath();
ctx.arc(-eyeOff, -4, eyeR, 0, TAU);
ctx.fill();
ctx.beginPath();
ctx.arc(eyeOff, -4, eyeR, 0, TAU);
ctx.fill();
ctx.fillStyle = '#fff';
ctx.beginPath();
ctx.arc(-eyeOff-2, -6, 2, 0, TAU);
ctx.fill();
ctx.beginPath();
ctx.arc(eyeOff-2, -6, 2, 0, TAU);
ctx.fill();
// Shield indicator
if(z.shieldActive) {
ctx.strokeStyle = '#3b82f6';
ctx.lineWidth = 3;
ctx.setLineDash([4,4]);
ctx.beginPath();
ctx.arc(0, 0, radius + 6, 0, TAU);
ctx.stroke();
ctx.setLineDash([]);
}
// HP bar
if(z.hp < z.maxHp) {
const barW = radius * 1.6;
const pct = z.hp / z.maxHp;
ctx.fillStyle = 'rgba(0,0,0,0.6)';
ctx.fillRect(-barW/2, -radius-10, barW, 4);
ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#facc15' : '#ef4444';
ctx.fillRect(-barW/2, -radius-10, barW * pct, 4);
}
ctx.restore();
});

// Draw bosses
bosses.forEach(boss => {
if(!boss.alive) return;
ctx.save();
ctx.translate(boss.x, boss.y);
const r = boss.radius;
// Glow
ctx.shadowColor = boss.color;
ctx.shadowBlur = 30;
// Body
ctx.beginPath();
ctx.arc(0, 0, r, 0, TAU);
const grad = ctx.createRadialGradient(0,0,0,0,0,r);
grad.addColorStop(0, boss.color);
grad.addColorStop(1, '#000');
ctx.fillStyle = grad;
ctx.fill();
ctx.shadowBlur = 0;
ctx.strokeStyle = '#fff';
ctx.lineWidth = 3;
ctx.stroke();
// Crown
ctx.fillStyle = '#facc15';
ctx.font = '20px sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText('👑', 0, -r-10);
// Name
ctx.fillStyle = '#fff';
ctx.font = 'bold 10px sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'bottom';
ctx.fillText(boss.name, 0, -r-14);
// HP bar
const barW = r * 2.2;
const pct = boss.hp / boss.maxHp;
ctx.fillStyle = 'rgba(0,0,0,0.7)';
ctx.fillRect(-barW/2, -r-24, barW, 6);
ctx.fillStyle = '#ef4444';
ctx.fillRect(-barW/2, -r-24, barW * pct, 6);
ctx.fillStyle = '#fff';
ctx.font = '6px sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.fillText(Math.floor(boss.hp) + '/' + Math.floor(boss.maxHp), 0, -r-21);
ctx.restore();
});

// Draw bullets
bullets.forEach(b => {
if(!b.alive) return;
ctx.beginPath();
ctx.arc(b.x, b.y, b.radius, 0, TAU);
ctx.fillStyle = b.isCrit ? '#facc15' : '#ffaa00';
ctx.fill();
ctx.shadowColor = '#ffaa00';
ctx.shadowBlur = 10;
ctx.fill();
ctx.shadowBlur = 0;
});

// Draw player
drawPlayer();

// Draw particles
particles.forEach(pt => {
const alpha = pt.life / pt.maxLife;
ctx.globalAlpha = alpha;
ctx.beginPath();
ctx.arc(pt.x, pt.y, pt.radius, 0, TAU);
ctx.fillStyle = pt.color;
ctx.fill();
ctx.globalAlpha = 1;
});

// Draw floating texts
floatingTexts.forEach(ft => {
const alpha = ft.life / ft.maxLife;
ctx.globalAlpha = alpha;
ctx.fillStyle = ft.color || '#fff';
ctx.font = 'bold ' + (ft.size || 18) + 'px sans-serif';
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';
ctx.shadowColor = 'rgba(0,0,0,0.8)';
ctx.shadowBlur = 8;
ctx.fillText(ft.text, ft.x, ft.y);
ctx.shadowBlur = 0;
ctx.globalAlpha = 1;
});

// Damage flash
if(damageFlash > 0) {
ctx.fillStyle = 'rgba(255,0,0,' + (damageFlash/30) + ')';
ctx.fillRect(0, 0, W, H);
}

// Day/night overlay
if(dayPhase > 0) {
const alpha = dayPhase / 100 * 0.3;
ctx.fillStyle = 'rgba(0,0,0,' + alpha + ')';
ctx.fillRect(0, 0, W, H);
}

// Screen shake restore
if(screenShake > 0.5) {
ctx.restore();
}
}

function drawPlayer() {
const p = player;
ctx.save();
ctx.translate(p.x, p.y);
// Glow
if(p.invincible > 0 && Math.floor(Date.now()/100)%2===0) {
ctx.shadowColor = '#3b82f6';
ctx.shadowBlur = 40;
}
// Body
const r = p.radius;
ctx.beginPath();
ctx.arc(0, 0, r, 0, TAU);
const grad = ctx.createRadialGradient(0,0,0,0,0,r);
grad.addColorStop(0, '#38bdf8');
grad.addColorStop(1, '#0284c7');
ctx.fillStyle = grad;
ctx.fill();
ctx.strokeStyle = '#22c55e';
ctx.lineWidth = 3;
ctx.stroke();
// Direction indicator
const angle = p.angle;
ctx.beginPath();
ctx.moveTo(Math.cos(angle)*r*1.2, Math.sin(angle)*r*1.2);
ctx.lineTo(Math.cos(angle+0.4)*r*0.6, Math.sin(angle+0.4)*r*0.6);
ctx.lineTo(Math.cos(angle-0.4)*r*0.6, Math.sin(angle-0.4)*r*0.6);
ctx.closePath();
ctx.fillStyle = '#22c55e';
ctx.fill();
// Eyes
const eyeOff = r * 0.3;
ctx.fillStyle = '#fff';
ctx.beginPath();
ctx.arc(-eyeOff, -3, 4, 0, TAU);
ctx.fill();
ctx.beginPath();
ctx.arc(eyeOff, -3, 4, 0, TAU);
ctx.fill();
ctx.fillStyle = '#0a0e17';
ctx.beginPath();
ctx.arc(-eyeOff + Math.cos(angle)*1.5, -3 + Math.sin(angle)*1.5, 2, 0, TAU);
ctx.fill();
ctx.beginPath();
ctx.arc(eyeOff + Math.cos(angle)*1.5, -3 + Math.sin(angle)*1.5, 2, 0, TAU);
ctx.fill();
// Helmet
ctx.strokeStyle = '#22c55e';
ctx.lineWidth = 2;
ctx.beginPath();
ctx.arc(0, -r*0.3, r*0.5, PI+0.3, TAU-0.3);
ctx.stroke();
// Weapon
ctx.save();
ctx.rotate(angle);
ctx.fillStyle = '#475569';
ctx.fillRect(r, -3, 12, 6);
ctx.fillStyle = '#1e293b';
ctx.fillRect(r+10, -4, 6, 8);
ctx.restore();
ctx.shadowBlur = 0;
ctx.restore();
}

function drawBackground() {
// Sky gradient
const grad = ctx.createLinearGradient(0,0,0,H);
if(dayPhase > 70) {
grad.addColorStop(0, '#1a0a0a');
grad.addColorStop(0.5, '#2d0a0a');
grad.addColorStop(1, '#0a0e17');
} else if(dayPhase > 40) {
grad.addColorStop(0, '#1a1a2e');
grad.addColorStop(0.5, '#16213e');
grad.addColorStop(1, '#0a0e17');
} else {
grad.addColorStop(0, '#1a1a3e');
grad.addColorStop(0.5, '#16213e');
grad.addColorStop(1, '#0a0e17');
}
ctx.fillStyle = grad;
ctx.fillRect(0,0,W,H);

// Buildings
const buildingColors = ['#1a1a2e','#16213e','#0f1a2e','#1e1e3e'];
for(let i=0;i<12;i++) {
const bx = i * 35 + 5;
const bw = 25 + Math.random()*15;
const bh = 40 + Math.random()*80;
const by = H - 60 - bh;
ctx.fillStyle = buildingColors[i%buildingColors.length];
ctx.fillRect(bx, by, bw, bh);
// Windows
for(let wy=by+8; wy<by+bh-8; wy+=12) {
for(let wx=bx+4; wx<bx+bw-4; wx+=10) {
const lit = Math.random() > 0.3;
ctx.fillStyle = lit ? (dayPhase>70?'#3d1a1a':'#facc15') : '#1a1a2e';
ctx.fillRect(wx, wy, 5, 6);
}
}
}
// Ground
ctx.fillStyle = '#0a0e17';
ctx.fillRect(0, H-60, W, 60);
// Road lines
for(let i=0;i<W;i+=40) {
ctx.fillStyle = 'rgba(255,255,255,0.05)';
ctx.fillRect(i + (frameCount*2 % 40) - 40, H-30, 20, 2);
}
// Fog
const fogGrad = ctx.createLinearGradient(0,H-60,0,H);
fogGrad.addColorStop(0, 'rgba(10,14,23,0)');
fogGrad.addColorStop(1, 'rgba(10,14,23,0.2)');
ctx.fillStyle = fogGrad;
ctx.fillRect(0, H-60, W, 60);
}

// === GAME LOOP ===
function gameLoop(timestamp) {
if(!gameRunning) return;
deltaTime = timestamp - lastTime;
lastTime = timestamp;
if(!gamePaused && !gameOver) {
update();
}
draw();
animFrameId = requestAnimationFrame(gameLoop);
}

// === GAME CONTROL FUNCTIONS ===
function startGame() {
document.getElementById('menu-overlay').style.display = 'none';
document.getElementById('gameover-overlay').style.display = 'none';
document.getElementById('pause-overlay').style.display = 'none';
gameRunning = true;
gamePaused = false;
gameOver = false;
player.x = W/2;
player.y = H/2;
player.health = getPlayerMaxHP();
player.ammo = getWeapon().magazine;
wave = 1;
score = 0;
combo = 1;
zombies = [];
bullets = [];
particles = [];
floatingTexts = [];
coins = [];
powerups = [];
bosses = [];
bossActive = false;
currentBoss = null;
waveInProgress = false;
waveCleared = false;
spawnTimer = 0;
screenShake = 0;
damageFlash = 0;
dayPhase = 0;
eventActive = null;
eventTimer = 0;
untouchableWaveCount = 0;
updateUI();
setTimeout(() => { startWave(); }, 500);
if(!animFrameId) {
lastTime = performance.now();
animFrameId = requestAnimationFrame(gameLoop);
}
}

function pauseGame() {
gamePaused = true;
document.getElementById('pause-overlay').style.display = 'flex';
}

function resumeGame() {
gamePaused = false;
document.getElementById('pause-overlay').style.display = 'none';
}

function restartGame() {
gameRunning = false;
if(animFrameId) {
cancelAnimationFrame(animFrameId);
animFrameId = null;
}
document.getElementById('gameover-overlay').style.display = 'none';
document.getElementById('pause-overlay').style.display = 'none';
document.getElementById('levelup-overlay').classList.remove('active');
startGame();
}

function quitToMenu() {
gameRunning = false;
gamePaused = false;
gameOver = false;
if(animFrameId) {
cancelAnimationFrame(animFrameId);
animFrameId = null;
}
document.getElementById('gameover-overlay').style.display = 'none';
document.getElementById('pause-overlay').style.display = 'none';
document.getElementById('levelup-overlay').classList.remove('active');
document.getElementById('menu-overlay').style.display = 'flex';
saveGame();
}

function gameOverHandler() {
gameOver = true;
gameRunning = false;
if(score > bestScore) {
bestScore = score;
localStorage.setItem(BEST_KEY, String(bestScore));
}
document.getElementById('go-score').textContent = Math.floor(score);
document.getElementById('go-wave').textContent = wave;
document.getElementById('go-kills').textContent = player.kills;
document.getElementById('go-level').textContent = player.level;
document.getElementById('go-coins').textContent = player.coins;
document.getElementById('go-best').textContent = bestScore;
document.getElementById('gameover-overlay').style.display = 'flex';
playGameOver();
vibrate(500);
saveGame();
updateUI();
}

// === MENU FUNCTIONS ===
function showArmory() {
const modal = document.getElementById('modal');
const body = document.getElementById('modal-body');
body.innerHTML = '<div class="modal-title">🔫 ARMORY</div>';
WEAPONS.forEach(w => {
const div = document.createElement('div');
div.className = 'shop-item';
div.innerHTML = \`
<span class="name">\${w.icon} \${w.name}</span>
<span style="font-size:11px;color:#94a3b8">Lv.\${w.level}</span>
<span style="font-size:11px;color:\${w.unlocked?'#22c55e':'#ef4444'}">\${w.unlocked?'✅ UNLOCKED':'🔒 LOCKED'}</span>
\`;
if(w.unlocked) {
div.onclick = () => {
player.weaponIndex = WEAPONS.indexOf(w);
player.ammo = w.magazine;
updateWeaponUI();
showToast('🔫 ' + w.name + ' equipped!');
closeModal();
};
div.style.cursor = 'pointer';
}
body.appendChild(div);
});
modal.classList.add('active');
}

function showShop() {
const modal = document.getElementById('modal');
const body = document.getElementById('modal-body');
body.innerHTML = \`<div class="modal-title">🛒 SHOP</div>
<div style="text-align:center;color:#facc15;font-size:18px;font-weight:800;margin:4px 0">🪙 \${player.coins}</div>
<div style="font-size:12px;color:#94a3b8;text-align:center;margin-bottom:8px">🔫 WEAPONS</div>\`;
WEAPONS.forEach(w => {
if(w.unlocked) return;
const div = document.createElement('div');
div.className = 'shop-item';
div.innerHTML = \`
<span class="name">\${w.icon} \${w.name}</span>
<span class="price">🪙 \${w.price}</span>
<button class="btn-buy" \${player.coins>=w.price?'':'disabled'}>BUY</button>
\`;
const btn = div.querySelector('.btn-buy');
btn.onclick = () => {
if(player.coins >= w.price) {
player.coins -= w.price;
w.unlocked = true;
showToast('✅ ' + w.name + ' unlocked!');
saveGame();
updateUI();
showShop();
}
};
body.appendChild(div);
});
// Upgrades section
const upDiv = document.createElement('div');
upDiv.innerHTML = \`<div style="font-size:12px;color:#94a3b8;text-align:center;margin:12px 0 8px">⬆️ WEAPON UPGRADES</div>\`;
body.appendChild(upDiv);
WEAPONS.forEach(w => {
if(!w.unlocked) return;
const div = document.createElement('div');
div.className = 'shop-item';
const price = Math.floor(100 * Math.pow(1.5, w.level-1));
div.innerHTML = \`
<span class="name">\${w.icon} \${w.name}</span>
<span style="font-size:10px;color:#94a3b8">Lv.\${w.level}</span>
<span class="price">🪙 \${price}</span>
<button class="btn-buy" \${player.coins>=price?'':'disabled'}>UPGRADE</button>
\`;
const btn = div.querySelector('.btn-buy');
btn.onclick = () => {
if(player.coins >= price) {
player.coins -= price;
w.level++;
w.damage = Math.floor(w.damage * 1.1);
w.fireRate = Math.floor(w.fireRate * 0.95);
w.magazine = Math.floor(w.magazine * 1.05);
showToast('⬆️ ' + w.name + ' upgraded to Lv.' + w.level + '!');
saveGame();
updateUI();
showShop();
}
};
body.appendChild(div);
});
modal.classList.add('active');
}

function showUpgrades() {
const modal = document.getElementById('modal');
const body = document.getElementById('modal-body');
body.innerHTML = '<div class="modal-title">⬆️ PERMANENT UPGRADES</div>';
Object.entries(PERM_UPGRADES).forEach(([key, up]) => {
const div = document.createElement('div');
div.className = 'shop-item';
const price = Math.floor(50 * Math.pow(1.8, up.current));
const maxed = up.current >= up.levels;
div.innerHTML = \`
<span class="name">\${up.icon} \${up.name}</span>
<span style="font-size:10px;color:#94a3b8">Lv.\${up.current}/\${up.levels}</span>
<span class="price">\${maxed?'MAX':('🪙 '+price)}</span>
<button class="btn-buy" \${player.coins>=price && !maxed?'':'disabled'}>UPGRADE</button>
\`;
const btn = div.querySelector('.btn-buy');
btn.onclick = () => {
if(player.coins >= price && up.current < up.levels) {
player.coins -= price;
up.current++;
if(up.current >= up.levels) {
ACHIEVEMENTS.find(a=>a.id==='max_power').progress = 1;
}
showToast('⬆️ ' + up.name + ' upgraded to Lv.' + up.current + '!');
saveGame();
updateUI();
showUpgrades();
}
};
body.appendChild(div);
});
modal.classList.add('active');
}

function showLeaderboard() {
const modal = document.getElementById('modal');
const body = document.getElementById('modal-body');
let entries = [];
try {
const raw = localStorage.getItem('zombiesurvival_leaderboard');
if(raw) entries = JSON.parse(raw);
} catch(e) {}
if(!entries.length) {
entries = [
{name:'SURVIVOR',score:18900},{name:'ZOMBIE',score:14250},
{name:'HUNTER',score:10500},{name:'LEGEND',score:8750}
];
}
entries.push({name:playerNickname || 'YOU', score:bestScore || score});
entries.sort((a,b)=>b.score-a.score);
entries = entries.slice(0,10);
body.innerHTML = \`<div class="modal-title">🏆 LEADERBOARD</div>
<div style="font-size:10px;color:#64748b;text-align:center;margin-bottom:8px">LOCAL HIGH SCORES</div>\`;
entries.forEach((e,i) => {
const div = document.createElement('div');
div.className = 'shop-item';
const medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':i+1;
div.innerHTML = \`
<span style="font-weight:700;font-size:13px">\${medal} \${e.name}</span>
<span style="font-size:14px;font-weight:800;color:#facc15">\${e.score}</span>
\`;
body.appendChild(div);
});
modal.classList.add('active');
}

function showMissions() {
const modal = document.getElementById('modal');
const body = document.getElementById('modal-body');
body.innerHTML = '<div class="modal-title">🎯 MISSIONS</div>';
MISSIONS.forEach(m => {
const div = document.createElement('div');
div.className = 'shop-item';
const done = m.progress >= m.target;
const claimed = m.claimed;
div.innerHTML = \`
<span class="name">\${m.icon} \${m.name}</span>
<span style="font-size:10px;color:#94a3b8">\${Math.min(m.progress,m.target)}/\${m.target}</span>
<span style="font-size:10px;color:\${claimed?'#22c55e':done?'#facc15':'#64748b'}">\${claimed?'✅ CLAIMED':done?'🪙 '+m.reward:'⏳'}</span>
\`;
if(done && !claimed) {
div.style.cursor = 'pointer';
div.onclick = () => {
m.claimed = true;
player.coins += m.reward;
showToast('🎯 ' + m.name + ' completed! +' + m.reward + ' 🪙');
saveGame();
updateUI();
showMissions();
};
}
body.appendChild(div);
});
modal.classList.add('active');
}

function showAchievements() {
const modal = document.getElementById('modal');
const body = document.getElementById('modal-body');
body.innerHTML = '<div class="modal-title">🏅 ACHIEVEMENTS</div>';
ACHIEVEMENTS.forEach(a => {
const div = document.createElement('div');
div.className = 'achievement-item ' + (a.unlocked?'unlocked':'locked');
div.innerHTML = \`
<span class="icon">\${a.icon}</span>
<div class="info">
<div class="name">\${a.unlocked?'✅ ':''}\${a.name}</div>
<div class="desc">\${a.desc}</div>
</div>
<span style="font-size:10px;color:#94a3b8">\${a.unlocked?'🏆':Math.min(a.progress,a.target)+'/'+a.target}</span>
\`;
body.appendChild(div);
});
modal.classList.add('active');
}

function showSettings() {
const modal = document.getElementById('modal');
const body = document.getElementById('modal-body');
body.innerHTML = \`<div class="modal-title">⚙️ SETTINGS</div>
<div class="shop-item"><span class="name">🔊 Sound</span><button class="btn-buy" onclick="toggleSound()">\${soundEnabled?'ON':'OFF'}</button></div>
<div class="shop-item"><span class="name">📳 Vibration</span><button class="btn-buy" onclick="toggleVibration()">ON</button></div>
<div class="shop-item"><span class="name">🗑️ Reset All Data</span><button class="btn-buy" style="background:#ef4444" onclick="confirmReset()">RESET</button></div>
\`;
modal.classList.add('active');
}

function toggleSound() {
soundEnabled = !soundEnabled;
showSettings();
}

function confirmReset() {
if(confirm('⚠️ ARE YOU SURE? This will delete all progress!')) {
localStorage.removeItem(SAVE_KEY);
localStorage.removeItem(BEST_KEY);
location.reload();
}
}

function showToast(msg) {
const el = document.getElementById('toast');
el.textContent = msg;
el.classList.add('show');
setTimeout(() => el.classList.remove('show'), 2000);
}

function closeModal() {
document.getElementById('modal').classList.remove('active');
}

// === JOYSTICK ===
let joystickActive = false;
let joystickData = {x:0,y:0};
const joystickArea = document.getElementById('joystick-area');
const joystickKnob = document.getElementById('joystick-knob');

function handleJoystickStart(e) {
e.preventDefault();
joystickActive = true;
handleJoystickMove(e);
}

function handleJoystickMove(e) {
e.preventDefault();
if(!joystickActive) return;
const rect = joystickArea.getBoundingClientRect();
const cx = rect.left + rect.width/2;
const cy = rect.top + rect.height/2;
let tx, ty;
if(e.touches) {
tx = e.touches[0].clientX;
ty = e.touches[0].clientY;
} else {
tx = e.clientX;
ty = e.clientY;
}
let dx = tx - cx;
let dy = ty - cy;
const maxDist = rect.width/2 - 22;
const dist2 = Math.hypot(dx, dy);
let normX = 0, normY = 0;
if(dist2 > 5) {
const ratio = Math.min(dist2, maxDist) / dist2;
normX = (dx / maxDist) * ratio;
normY = (dy / maxDist) * ratio;
}
joystickData.x = clamp(normX, -1, 1);
joystickData.y = clamp(normY, -1, 1);
const kx = joystickData.x * maxDist;
const ky = joystickData.y * maxDist;
joystickKnob.style.transform = 'translate(calc(-50% + ' + kx + 'px), calc(-50% + ' + ky + 'px))';
// Move player
if(gameRunning && !gamePaused && !gameOver) {
const speed = getPlayerSpeed() * (activePowerups.slow_time ? 0.4 : 1);
player.x += joystickData.x * speed;
player.y += joystickData.y * speed;
player.x = clamp(player.x, player.radius+10, W-player.radius-10);
player.y = clamp(player.y, player.radius+10, H-player.radius-10);
}
}

function handleJoystickEnd(e) {
e.preventDefault();
joystickActive = false;
joystickData.x = 0;
joystickData.y = 0;
joystickKnob.style.transform = 'translate(-50%, -50%)';
}

joystickArea.addEventListener('touchstart', handleJoystickStart, {passive:false});
joystickArea.addEventListener('touchmove', handleJoystickMove, {passive:false});
joystickArea.addEventListener('touchend', handleJoystickEnd, {passive:false});
joystickArea.addEventListener('touchcancel', handleJoystickEnd, {passive:false});
joystickArea.addEventListener('mousedown', handleJoystickStart);
document.addEventListener('mousemove', handleJoystickMove);
document.addEventListener('mouseup', handleJoystickEnd);

// === BUTTON EVENTS ===
document.getElementById('btn-fire').addEventListener('click', (e) => {
e.preventDefault();
if(gameRunning && !gamePaused && !gameOver) {
shoot();
}
});

document.getElementById('btn-fire').addEventListener('touchstart', (e) => {
e.preventDefault();
if(gameRunning && !gamePaused && !gameOver) {
shoot();
}
}, {passive:false});

document.getElementById('btn-ability').addEventListener('click', (e) => {
e.preventDefault();
if(gameRunning && !gamePaused && !gameOver) {
activateAbility();
}
});

document.getElementById('btn-ability').addEventListener('touchstart', (e) => {
e.preventDefault();
if(gameRunning && !gamePaused && !gameOver) {
activateAbility();
}
}, {passive:false});

document.getElementById('btn-reload').addEventListener('click', (e) => {
e.preventDefault();
if(gameRunning && !gamePaused && !gameOver) {
reloadWeapon();
}
});

document.getElementById('btn-reload').addEventListener('touchstart', (e) => {
e.preventDefault();
if(gameRunning && !gamePaused && !gameOver) {
reloadWeapon();
}
}, {passive:false});

// Keyboard controls
document.addEventListener('keydown', (e) => {
if(e.key === ' ' || e.key === 'f') {
e.preventDefault();
if(gameRunning && !gamePaused && !gameOver) shoot();
}
if(e.key === 'r') {
if(gameRunning && !gamePaused && !gameOver) reloadWeapon();
}
if(e.key === 'q') {
if(gameRunning && !gamePaused && !gameOver) activateAbility();
}
if(e.key === 'p' || e.key === 'Escape') {
if(gameRunning && !gameOver) {
if(gamePaused) resumeGame();
else pauseGame();
}
}
});

// === CANVAS AUTO AIM INDICATOR ===
// Draw target indicator on canvas draw
const origDraw = draw;
draw = function() {
origDraw();
// Draw aim indicator
if(gameRunning && !gamePaused && !gameOver) {
let nearest = null;
let nearDist = Infinity;
zombies.forEach(z => {
if(!z.alive) return;
const d = dist(z, player);
if(d < nearDist) { nearDist = d; nearest = z; }
});
if(nearest) {
ctx.beginPath();
ctx.arc(nearest.x, nearest.y, nearest.radius + 6, 0, TAU);
ctx.strokeStyle = 'rgba(255,255,255,0.2)';
ctx.lineWidth = 1;
ctx.setLineDash([3,5]);
ctx.stroke();
ctx.setLineDash([]);
}
}
};

// === VISIBILITY CHANGE ===
document.addEventListener('visibilitychange', () => {
if(document.hidden && gameRunning && !gameOver) {
pauseGame();
}
});

// === INITIALIZE ===
initGame();
initAudio();

// Expose functions globally
window.startGame = startGame;
window.pauseGame = pauseGame;
window.resumeGame = resumeGame;
window.restartGame = restartGame;
window.quitToMenu = quitToMenu;
window.showArmory = showArmory;
window.showShop = showShop;
window.showUpgrades = showUpgrades;
window.showLeaderboard = showLeaderboard;
window.showMissions = showMissions;
window.showAchievements = showAchievements;
window.showSettings = showSettings;
window.closeModal = closeModal;
window.toggleSound = toggleSound;
window.confirmReset = confirmReset;
window.showToast = showToast;

console.log('🧟 Zombie Survival loaded successfully!');
})();
</script>
</body>
</html>`;

        // Try to send interactive game
        try {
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

            // Fallback message
            await reply(`🧟 *ZOMBIE SURVIVAL*

Survive endless zombie waves, unlock powerful weapons, defeat bosses and become the ultimate survivor! 🔥

🎮 *Features:*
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

⚠️ Your WhatsApp version may not support the interactive game.

*Engineered by Udhanika ⚡*`);
        }

    } catch (error) {
        console.error('❌ ZOMBIE SURVIVAL ERROR:', error);
        return reply(`❌ *Game Error:* ${error.message}`);
    }
});
`;