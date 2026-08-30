// plugins/games-simple.js

const { cmd } = require('../command');

// ============================================
// 🏎️ COMMAND: .GAME
// ============================================
cmd({
    pattern: 'game',
    desc: 'Play Highway Rush game',
    category: 'fun',
    react: '🏎️',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const gameHTML = getHighwayRushHTML();
        // Send as text message with HTML
        await conn.sendMessage(from, {
            text: `🏎️ *Highway Rush Game*\n\nPlay here: https://htmlpreview.github.io/?html=${encodeURIComponent(gameHTML)}`
        });
    } catch (error) {
        console.error('❌ GAME ERROR:', error);
        return reply(`❌ *Game Error:* ${error.message}`);
    }
});

// ============================================
// 🚌 COMMAND: .BUSGAME
// ============================================
cmd({
    pattern: 'busgame',
    desc: 'Play Bus Driver game',
    category: 'fun',
    react: '🚌',
    filename: __filename
},
async (conn, mek, m, { from, reply }) => {
    try {
        const gameHTML = getBusGameHTML();
        await conn.sendMessage(from, {
            text: `🚌 *Bus Driver Game*\n\nPlay here: https://htmlpreview.github.io/?html=${encodeURIComponent(gameHTML)}`
        });
    } catch (error) {
        console.error('❌ BUS GAME ERROR:', error);
        return reply(`❌ *Bus Game Error:* ${error.message}`);
    }
});

// ============================================
// 🏎️ Highway Rush HTML
// ============================================
function getHighwayRushHTML() {
    return `<style>
* { -webkit-tap-highlight-color: transparent; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: #1a1a2e; font-family: Arial, sans-serif; color: #fff; touch-action: none; overflow: hidden; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
.game-container { width: 100%; max-width: 400px; padding: 10px; }
.card { background: linear-gradient(145deg, #16213e, #0f3460); border-radius: 20px; padding: 15px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 2px solid #e94560; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.title { font-size: 14px; font-weight: bold; color: #e94560; }
.score { font-size: 20px; font-weight: bold; color: #00d2ff; }
.stats { display: flex; gap: 8px; margin-bottom: 10px; }
.stat { flex: 1; background: rgba(255,255,255,0.1); border-radius: 10px; padding: 8px; text-align: center; }
.stat-label { font-size: 10px; color: #aaa; }
.stat-value { font-size: 14px; font-weight: bold; color: #fff; }
canvas { width: 100%; height: 350px; border-radius: 10px; background: #1a1a2e; border: 2px solid #2a2a4e; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 12px; font-size: 16px; font-weight: bold; border: none; border-radius: 10px; cursor: pointer; color: #fff; }
.btn-left { background: linear-gradient(135deg, #2196F3, #1565C0); }
.btn-right { background: linear-gradient(135deg, #FF4081, #C2185B); }
.btn:active { transform: scale(0.95); }
.credit { text-align: center; margin-top: 10px; font-size: 11px; color: #888; }
.credit span { color: #e94560; }
</style>
<div class="game-container">
<div class="card">
<div class="header">
<div class="title">🏎️ HIGHWAY RUSH</div>
<div class="score" id="scoreDisplay">0000</div>
</div>
<div class="stats">
<div class="stat"><div class="stat-label">Speed</div><div class="stat-value" id="speedDisplay">60</div></div>
<div class="stat"><div class="stat-label">Combo</div><div class="stat-value" id="comboDisplay">x1</div></div>
<div class="stat"><div class="stat-label">Best</div><div class="stat-value" id="bestDisplay">0000</div></div>
</div>
<canvas id="gameCanvas"></canvas>
<div class="controls">
<button class="btn btn-left" id="leftBtn">⬅️ LEFT</button>
<button class="btn btn-right" id="rightBtn">RIGHT ➡️</button>
</div>
<div class="credit">Engineered by <span>Udhanika</span> ⚡</div>
</div>
</div>
<script>
(function() {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const scoreDisplay = document.getElementById('scoreDisplay');
    const speedDisplay = document.getElementById('speedDisplay');
    const comboDisplay = document.getElementById('comboDisplay');
    const bestDisplay = document.getElementById('bestDisplay');
    
    let W = 360, H = 350;
    canvas.width = W;
    canvas.height = H;
    
    // Game variables
    let score = 0;
    let best = parseInt(localStorage.getItem('highway_best') || '0');
    let speed = 3;
    let combo = 1;
    let gameOver = false;
    let playerX = 180;
    let playerY = 280;
    let targetX = 180;
    let roadOffset = 0;
    let traffic = [];
    let coins = [];
    let particles = [];
    let frame = 0;
    
    bestDisplay.textContent = String(best).padStart(4, '0');
    
    // Player
    const player = { x: 180, y: 280, w: 30, h: 45 };
    
    // Lane system
    const lanes = [80, 180, 280];
    let currentLane = 1;
    
    // Spawn functions
    function spawnCar() {
        const lane = Math.floor(Math.random() * 3);
        traffic.push({
            x: lanes[lane],
            y: -60,
            w: 28,
            h: 42,
            speed: 1.5 + Math.random() * 2,
            color: ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'][Math.floor(Math.random() * 5)]
        });
    }
    
    function spawnCoin() {
        const lane = Math.floor(Math.random() * 3);
        coins.push({
            x: lanes[lane],
            y: -20,
            r: 10,
            collected: false,
            spin: 0
        });
    }
    
    // Update game
    function update() {
        frame++;
        
        if (!gameOver) {
            score++;
            scoreDisplay.textContent = String(score).padStart(4, '0');
            
            if (score > best) {
                best = score;
                localStorage.setItem('highway_best', String(best));
                bestDisplay.textContent = String(best).padStart(4, '0');
            }
            
            speed = 3 + Math.floor(score / 200) * 0.5;
            speedDisplay.textContent = Math.round(speed * 15);
            
            playerX += (targetX - playerX) * 0.15;
            
            // Spawn cars
            if (frame % Math.max(30, 60 - Math.floor(score / 50)) === 0) {
                spawnCar();
            }
            
            // Spawn coins
            if (frame % 50 === 0) {
                spawnCoin();
            }
        }
        
        // Update traffic
        for (let i = traffic.length - 1; i >= 0; i--) {
            const car = traffic[i];
            car.y += speed - car.speed * 0.8;
            
            // Collision detection
            if (Math.abs(playerX - car.x) < 25 && Math.abs(playerY - car.y) < 30 && !gameOver) {
                gameOver = true;
                for (let j = 0; j < 20; j++) {
                    particles.push({
                        x: playerX,
                        y: playerY,
                        vx: (Math.random() - 0.5) * 10,
                        vy: (Math.random() - 0.5) * 10,
                        color: '#ff0000',
                        life: 1
                    });
                }
            }
            
            if (car.y > H + 50) {
                traffic.splice(i, 1);
            }
        }
        
        // Update coins
        for (let i = coins.length - 1; i >= 0; i--) {
            const coin = coins[i];
            coin.y += speed * 0.8;
            coin.spin += 0.1;
            
            if (Math.abs(playerX - coin.x) < 20 && Math.abs(playerY - coin.y) < 25 && !coin.collected && !gameOver) {
                coin.collected = true;
                score += 50 * combo;
                combo = Math.min(combo + 1, 5);
                coins.splice(i, 1);
            }
            
            if (coin.y > H + 30) {
                coins.splice(i, 1);
            }
        }
        
        // Update particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.02;
            if (p.life <= 0) {
                particles.splice(i, 1);
            }
        }
        
        comboDisplay.textContent = 'x' + combo;
    }
    
    // Draw everything
    function draw() {
        ctx.clearRect(0, 0, W, H);
        
        // Background
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, W, H);
        
        // Road
        ctx.fillStyle = '#2a2a4e';
        ctx.fillRect(50, 0, 260, H);
        
        // Road edges
        ctx.fillStyle = '#ff6b6b';
        ctx.fillRect(50, 0, 3, H);
        ctx.fillRect(307, 0, 3, H);
        
        // Lane markings
        ctx.fillStyle = '#ffffff';
        roadOffset = (roadOffset + speed) % 60;
        for (let l = 1; l < 3; l++) {
            const lx = 50 + l * 86.67;
            for (let y = -60 + roadOffset; y < H; y += 60) {
                ctx.fillRect(lx - 2, y, 4, 30);
            }
        }
        
        // Draw traffic
        for (const car of traffic) {
            ctx.fillStyle = car.color;
            ctx.fillRect(car.x - car.w/2, car.y - car.h/2, car.w, car.h);
            // Window
            ctx.fillStyle = '#93c5fd';
            ctx.fillRect(car.x - car.w/2 + 4, car.y - car.h/2 + 5, car.w - 8, car.h/2 - 5);
            // Headlights
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(car.x - car.w/2 + 3, car.y + car.h/2 - 5, 6, 3);
            ctx.fillRect(car.x + car.w/2 - 9, car.y + car.h/2 - 5, 6, 3);
        }
        
        // Draw coins
        for (const coin of coins) {
            const squash = Math.abs(Math.cos(coin.spin));
            ctx.save();
            ctx.translate(coin.x, coin.y);
            ctx.scale(Math.max(0.2, squash), 1);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(0, 0, coin.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
        }
        
        // Draw player (car)
        ctx.save();
        ctx.translate(playerX, playerY);
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(0, 20, 20, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Body
        const grad = ctx.createLinearGradient(0, -22, 0, 22);
        grad.addColorStop(0, '#fbbf24');
        grad.addColorStop(1, '#d97706');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(-15, -22, 30, 44, 5);
        ctx.fill();
        
        // Windows
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(-11, -18, 22, 15);
        
        // Headlights
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-12, 17, 8, 4);
        ctx.fillRect(4, 17, 8, 4);
        
        ctx.restore();
        
        // Draw particles
        for (const p of particles) {
            ctx.globalAlpha = Math.max(p.life, 0);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        
        // Game over screen
        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, W, H);
            
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ef4444';
            ctx.font = 'bold 28px Arial';
            ctx.fillText('💥 CRASHED', W/2, H/2 - 30);
            
            ctx.fillStyle = '#fff';
            ctx.font = '18px Arial';
            ctx.fillText('Score: ' + score, W/2, H/2 + 10);
            
            ctx.fillStyle = '#fbbf24';
            ctx.font = '14px Arial';
            ctx.fillText('TAP TO RESTART', W/2, H/2 + 50);
        }
    }
    
    // Game loop
    function gameLoop() {
        update();
        draw();
        requestAnimationFrame(gameLoop);
    }
    
    // Controls
    function moveLeft() {
        if (gameOver) return;
        if (currentLane > 0) {
            currentLane--;
            targetX = lanes[currentLane];
        }
    }
    
    function moveRight() {
        if (gameOver) return;
        if (currentLane < 2) {
            currentLane++;
            targetX = lanes[currentLane];
        }
    }
    
    function restart() {
        score = 0;
        combo = 1;
        gameOver = false;
        traffic = [];
        coins = [];
        particles = [];
        currentLane = 1;
        targetX = lanes[1];
        playerX = lanes[1];
        speed = 3;
    }
    
    // Event listeners
    document.getElementById('leftBtn').addEventListener('click', moveLeft);
    document.getElementById('rightBtn').addEventListener('click', moveRight);
    
    canvas.addEventListener('click', function(e) {
        if (gameOver) {
            restart();
            return;
        }
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (W / rect.width);
        if (x < W/2) moveLeft();
        else moveRight();
    });
    
    canvas.addEventListener('touchstart', function(e) {
        e.preventDefault();
        if (gameOver) {
            restart();
            return;
        }
        const rect = canvas.getBoundingClientRect();
        const x = (e.touches[0].clientX - rect.left) * (W / rect.width);
        if (x < W/2) moveLeft();
        else moveRight();
    });
    
    // Polyfill for roundRect
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
            if (r > w/2) r = w/2;
            if (r > h/2) r = h/2;
            this.moveTo(x + r, y);
            this.arcTo(x + w, y, x + w, y + h, r);
            this.arcTo(x + w, y + h, x, y + h, r);
            this.arcTo(x, y + h, x, y, r);
            this.arcTo(x, y, x + w, y, r);
            return this;
        };
    }
    
    // Start game
    gameLoop();
})();
</script>`;
}

// ============================================
// 🚌 Bus Game HTML (Simple Version)
// ============================================
function getBusGameHTML() {
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>Bus Driver</title>
<style>
* { -webkit-tap-highlight-color: transparent; box-sizing: border-box; margin: 0; padding: 0; }
body { margin: 0; background: #1a1a2e; font-family: Arial, sans-serif; color: #fff; touch-action: none; overflow: hidden; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
.game-container { width: 100%; max-width: 400px; padding: 10px; }
.card { background: linear-gradient(145deg, #16213e, #0f3460); border-radius: 20px; padding: 15px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 2px solid #00d2ff; }
.header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.title { font-size: 14px; font-weight: bold; color: #00d2ff; }
.score { font-size: 20px; font-weight: bold; color: #fbbf24; }
.stats { display: flex; gap: 8px; margin-bottom: 10px; }
.stat { flex: 1; background: rgba(255,255,255,0.1); border-radius: 10px; padding: 8px; text-align: center; }
.stat-label { font-size: 10px; color: #aaa; }
.stat-value { font-size: 14px; font-weight: bold; color: #fff; }
canvas { width: 100%; height: 350px; border-radius: 10px; background: #1a1a2e; border: 2px solid #2a2a4e; }
.controls { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
.btn { padding: 12px; font-size: 16px; font-weight: bold; border: none; border-radius: 10px; cursor: pointer; color: #fff; }
.btn-left { background: linear-gradient(135deg, #2196F3, #1565C0); }
.btn-right { background: linear-gradient(135deg, #FF4081, #C2185B); }
.btn:active { transform: scale(0.95); }
.credit { text-align: center; margin-top: 10px; font-size: 11px; color: #888; }
.credit span { color: #fbbf24; }
</style>
</head>
<body>
<div class="game-container">
<div class="card">
<div class="header">
<div class="title">🚌 BUS DRIVER</div>
<div class="score" id="scoreDisplay">0000</div>
</div>
<div class="stats">
<div class="stat"><div class="stat-label">Speed</div><div class="stat-value" id="speedDisplay">50</div></div>
<div class="stat"><div class="stat-label">Passengers</div><div class="stat-value" id="passengerDisplay">0</div></div>
<div class="stat"><div class="stat-label">Coins</div><div class="stat-value" id="coinDisplay">0</div></div>
</div>
<canvas id="gameCanvas"></canvas>
<div class="controls">
<button class="btn btn-left" id="leftBtn">⬅️ LEFT</button>
<button class="btn btn-right" id="rightBtn">RIGHT ➡️</button>
</div>
<div class="credit">Engineered by <span>Udhanika</span> ⚡</div>
</div>
</div>
<script>
(function() {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const scoreDisplay = document.getElementById('scoreDisplay');
    const speedDisplay = document.getElementById('speedDisplay');
    const passengerDisplay = document.getElementById('passengerDisplay');
    const coinDisplay = document.getElementById('coinDisplay');
    
    let W = 360, H = 350;
    canvas.width = W;
    canvas.height = H;
    
    let score = 0;
    let speed = 3;
    let passengers = 0;
    let coins = 0;
    let gameOver = false;
    let playerX = 180;
    let playerY = 280;
    let targetX = 180;
    let roadOffset = 0;
    let traffic = [];
    let coinItems = [];
    let passengerItems = [];
    let particles = [];
    let frame = 0;
    
    const lanes = [80, 180, 280];
    let currentLane = 1;
    
    // Draw bus
    function drawBus(x, y) {
        ctx.save();
        ctx.translate(x, y);
        
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(0, 20, 25, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        
        // Body
        const grad = ctx.createLinearGradient(0, -24, 0, 24);
        grad.addColorStop(0, '#fbbf24');
        grad.addColorStop(0.5, '#f59e0b');
        grad.addColorStop(1, '#d97706');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(-18, -24, 36, 48, 6);
        ctx.fill();
        
        // Stripe
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-16, -2, 32, 4);
        
        // Windows
        ctx.fillStyle = '#93c5fd';
        for (let i = 0; i < 4; i++) {
            const wx = -14 + i * 8;
            ctx.fillRect(wx, -18, 6, 12);
        }
        
        // Front window
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(-16, -20, 32, 8);
        
        // Doors
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-4, 14, 8, 8);
        
        // Headlights
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-14, 18, 6, 4);
        ctx.fillRect(8, 18, 6, 4);
        
        // Bus number
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 8px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('SLT', 0, 4);
        
        ctx.restore();
    }
    
    function drawCar(x, y, color) {
        ctx.save();
        ctx.translate(x, y);
        
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.ellipse(0, 18, 15, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-14, -20, 28, 38, 4);
        ctx.fill();
        
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(-10, -16, 20, 12);
        
        ctx.restore();
    }
    
    function spawnCar() {
        const lane = Math.floor(Math.random() * 3);
        traffic.push({
            x: lanes[lane],
            y: -50,
            color: ['#ef4444', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899'][Math.floor(Math.random() * 5)]
        });
    }
    
    function spawnCoin() {
        const lane = Math.floor(Math.random() * 3);
        coinItems.push({ x: lanes[lane], y: -20, r: 8, spin: 0 });
    }
    
    function spawnPassenger() {
        const lane = Math.floor(Math.random() * 3);
        passengerItems.push({ x: lanes[lane], y: -20 });
    }
    
    function update() {
        frame++;
        
        if (!gameOver) {
            score++;
            scoreDisplay.textContent = String(score).padStart(4, '0');
            
            speed = 3 + Math.floor(score / 250) * 0.5;
            speedDisplay.textContent = Math.round(speed * 15);
            
            playerX += (targetX - playerX) * 0.15;
            
            if (frame % Math.max(35, 65 - Math.floor(score / 60)) === 0) {
                spawnCar();
            }
            if (frame % 60 === 0) spawnCoin();
            if (frame % 80 === 0) spawnPassenger();
        }
        
        // Update traffic
        for (let i = traffic.length - 1; i >= 0; i--) {
            const car = traffic[i];
            car.y += speed * 0.8;
            
            if (Math.abs(playerX - car.x) < 25 && Math.abs(playerY - car.y) < 30 && !gameOver) {
                gameOver = true;
                for (let j = 0; j < 20; j++) {
                    particles.push({
                        x: playerX,
                        y: playerY,
                        vx: (Math.random() - 0.5) * 10,
                        vy: (Math.random() - 0.5) * 10,
                        color: '#ff6b6b',
                        life: 1
                    });
                }
            }
            
            if (car.y > H + 50) traffic.splice(i, 1);
        }
        
        // Update coins
        for (let i = coinItems.length - 1; i >= 0; i--) {
            const coin = coinItems[i];
            coin.y += speed * 0.8;
            coin.spin += 0.1;
            
            if (Math.abs(playerX - coin.x) < 20 && Math.abs(playerY - coin.y) < 25 && !gameOver) {
                coins++;
                coinDisplay.textContent = coins;
                coinItems.splice(i, 1);
            }
            
            if (coin.y > H + 30) coinItems.splice(i, 1);
        }
        
        // Update passengers
        for (let i = passengerItems.length - 1; i >= 0; i--) {
            const pass = passengerItems[i];
            pass.y += speed * 0.8;
            
            if (Math.abs(playerX - pass.x) < 22 && Math.abs(playerY - pass.y) < 28 && !gameOver) {
                passengers++;
                passengerDisplay.textContent = passengers;
                score += 30;
                passengerItems.splice(i, 1);
            }
            
            if (pass.y > H + 30) passengerItems.splice(i, 1);
        }
        
        // Update particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.02;
            if (p.life <= 0) particles.splice(i, 1);
        }
    }
    
    function draw() {
        ctx.clearRect(0, 0, W, H);
        
        // Background
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(0, 0, W, H);
        
        // Road
        ctx.fillStyle = '#2a2a4e';
        ctx.fillRect(50, 0, 260, H);
        
        // Road edges
        ctx.fillStyle = '#ff6b6b';
        ctx.fillRect(50, 0, 3, H);
        ctx.fillRect(307, 0, 3, H);
        
        // Lane markings
        ctx.fillStyle = '#ffffff';
        roadOffset = (roadOffset + speed) % 60;
        for (let l = 1; l < 3; l++) {
            const lx = 50 + l * 86.67;
            for (let y = -60 + roadOffset; y < H; y += 60) {
                ctx.fillRect(lx - 2, y, 4, 30);
            }
        }
        
        // Draw traffic
        for (const car of traffic) {
            drawCar(car.x, car.y, car.color);
        }
        
        // Draw coins
        for (const coin of coinItems) {
            const squash = Math.abs(Math.cos(coin.spin));
            ctx.save();
            ctx.translate(coin.x, coin.y);
            ctx.scale(Math.max(0.2, squash), 1);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(0, 0, coin.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        
        // Draw passengers
        for (const pass of passengerItems) {
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath();
            ctx.arc(pass.x, pass.y - 4, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#34d399';
            ctx.fillRect(pass.x - 4, pass.y + 2, 8, 10);
            ctx.fillRect(pass.x - 6, pass.y + 4, 3, 6);
            ctx.fillRect(pass.x + 3, pass.y + 4, 3, 6);
        }
        
        // Draw bus
        drawBus(playerX, playerY);
        
        // Draw particles
        for (const p of particles) {
            ctx.globalAlpha = Math.max(p.life, 0);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        
        if (gameOver) {
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(0, 0, W, H);
            
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ef4444';
            ctx.font = 'bold 28px Arial';
            ctx.fillText('💥 CRASHED', W/2, H/2 - 30);
            
            ctx.fillStyle = '#fff';
            ctx.font = '18px Arial';
            ctx.fillText('Score: ' + score, W/2, H/2 + 10);
            
            ctx.fillStyle = '#fbbf24';
            ctx.font = '14px Arial';
            ctx.fillText('TAP TO RESTART', W/2, H/2 + 50);
        }
    }
    
    function gameLoop() {
        update();
        draw();
        requestAnimationFrame(gameLoop);
    }
    
    function moveLeft() {
        if (gameOver) return;
        if (currentLane > 0) {
            currentLane--;
            targetX = lanes[currentLane];
        }
    }
    
    function moveRight() {
        if (gameOver) return;
        if (currentLane < 2) {
            currentLane++;
            targetX = lanes[currentLane];
        }
    }
    
    function restart() {
        score = 0;
        gameOver = false;
        traffic = [];
        coinItems = [];
        passengerItems = [];
        particles = [];
        currentLane = 1;
        targetX = lanes[1];
        playerX = lanes[1];
        speed = 3;
    }
    
    document.getElementById('leftBtn').addEventListener('click', moveLeft);
    document.getElementById('rightBtn').addEventListener('click', moveRight);
    
    canvas.addEventListener('click', function(e) {
        if (gameOver) { restart(); return; }
        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (W / rect.width);
        if (x < W/2) moveLeft();
        else moveRight();
    });
    
    canvas.addEventListener('touchstart', function(e) {
        e.preventDefault();
        if (gameOver) { restart(); return; }
        const rect = canvas.getBoundingClientRect();
        const x = (e.touches[0].clientX - rect.left) * (W / rect.width);
        if (x < W/2) moveLeft();
        else moveRight();
    });
    
    if (!CanvasRenderingContext2D.prototype.roundRect) {
        CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
            if (r > w/2) r = w/2;
            if (r > h/2) r = h/2;
            this.moveTo(x + r, y);
            this.arcTo(x + w, y, x + w, y + h, r);
            this.arcTo(x + w, y + h, x, y + h, r);
            this.arcTo(x, y + h, x, y, r);
            this.arcTo(x, y, x + w, y, r);
            return this;
        };
    }
    
    gameLoop();
})();
</script>
</body>
</html>`;
}
