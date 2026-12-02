// lib/gem-admin.js — ADMIN-ONLY web panel to give / take 💎 gems.
//
// Mount in pair.js (after app = express()):
//     app.use('/gems', require('./lib/gem-admin')());
// Open  https://<your-app>/gems  and enter the admin key.
//
// Key: env GEM_ADMIN_KEY, else config.js GEM_ADMIN_KEY, else ADMIN_KEY / TREACT_ADMIN_KEY.
// If none is set the panel stays closed (503).
'use strict';

const express = require('express');
const crypto = require('crypto');
const gems = require('./gems');
const engine = require('./boost-engine');

const MAX_FAILS = 6;
const LOCK_MS = 15 * 60 * 1000;

function safeEq(a, b) {
    const ha = crypto.createHash('sha256').update(String(a)).digest();
    const hb = crypto.createHash('sha256').update(String(b)).digest();
    return crypto.timingSafeEqual(ha, hb);
}

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>💎 Gem Admin</title><style>
body{font-family:system-ui,sans-serif;background:#0f1222;color:#e8eaf6;margin:0;padding:16px;max-width:760px;margin:auto}
h1{font-size:20px}.card{background:#181c33;border-radius:12px;padding:14px;margin:12px 0}
input,button{font-size:15px;padding:10px;border-radius:8px;border:1px solid #333a66;background:#10142a;color:#fff;margin:4px 4px 4px 0}
button{background:#5b6cff;border:0;cursor:pointer}button.red{background:#d64550}
table{width:100%;border-collapse:collapse;font-size:14px}td,th{padding:6px;border-bottom:1px solid #262b4d;text-align:left}
#msg{min-height:20px;color:#8be28b}.err{color:#ff8a8a!important}small{color:#9aa0c8}
</style></head><body>
<h1>💎 Gem Admin</h1>
<div class="card"><input id="key" type="password" placeholder="admin key" style="width:70%"><button onclick="save()">Login</button></div>
<div class="card"><b>Give / take gems</b><br>
<input id="num" placeholder="94712345678"><input id="amt" type="number" min="1" placeholder="gems">
<br><button onclick="act('add')">➕ Add</button><button class="red" onclick="act('take')">➖ Take</button><button onclick="bal()">🔎 Balance</button>
<div id="msg"></div></div>
<div class="card"><b>Top holders</b> <button onclick="load()">↻</button><table id="holders"></table></div>
<div class="card"><b>Recent boosts</b><table id="boosts"></table></div>
<div class="card"><b>Auto Boost channels</b><table id="autos"></table></div>
<div class="card"><b>Pool</b><div id="caps"></div></div>
<script>
const $=id=>document.getElementById(id);
function save(){sessionStorage.setItem('gk',$('key').value);load()}
$('key').value=sessionStorage.getItem('gk')||'';
async function api(path,body){
  const r=await fetch('/gems/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','x-gem-key':sessionStorage.getItem('gk')||''},body:JSON.stringify(body||{})});
  const j=await r.json().catch(()=>({}));if(!r.ok||!j.success)throw new Error(j.error||('HTTP '+r.status));return j}
function say(t,bad){const m=$('msg');m.textContent=t;m.className=bad?'err':''}
function rows(el,head,data){el.textContent='';const h=el.insertRow();head.forEach(x=>{const c=document.createElement('th');c.textContent=x;h.appendChild(c)});
  data.forEach(r=>{const tr=el.insertRow();r.forEach(x=>{tr.insertCell().textContent=x})})}
async function act(kind){try{const j=await api(kind,{number:$('num').value,amount:Number($('amt').value)});say('New balance: '+j.balance+' 💎');load()}catch(e){say(e.message,1)}}
async function bal(){try{const j=await api('balance',{number:$('num').value});say('Balance: '+j.balance+' 💎')}catch(e){say(e.message,1)}}
async function load(){try{const j=await api('overview');
  rows($('holders'),['Number','Gems','Spent'],j.holders.map(h=>[h.number,h.gems,h.spent]));
  rows($('boosts'),['When','Number','Kind','Delivered','Cost'],j.boosts.map(b=>[new Date(b.at).toLocaleString(),b.number,b.kind,b.ok+'/'+b.requested,b.cost]));
  rows($('autos'),['Number','Channel','Active','Until'],(j.autos||[]).map(a=>[a.number,a.name||a.jid,a.active?(a.renew?'yes':'ending'):'no',new Date(a.paidUntil).toLocaleString()]));
  const c=j.caps;$('caps').textContent='sessions '+c.sessions+' · follow '+c.follow+' · react '+c.react+' · poll '+c.poll+' · question '+c.question;say('')}catch(e){say(e.message,1)}}
if($('key').value)load();
</script></body></html>`;

const cfgKey = () => { try { return require('../config').GEM_ADMIN_KEY || ''; } catch (_) { return ''; } };

module.exports = function gemAdmin(opts = {}) {
    const getKey = () => opts.adminKey || process.env.GEM_ADMIN_KEY || cfgKey() || process.env.ADMIN_KEY || process.env.TREACT_ADMIN_KEY || '';
    const fails = new Map();   // ip -> { n, until }
    const router = express.Router();

    router.use((req, res, next) => {
        res.set({
            'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY',
            'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'
        });
        next();
    });
    router.use(express.json({ limit: '10kb' }));

    router.get('/', (req, res) => res.type('html').send(PAGE));

    const clientIp = (req) => {
        const xf = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
        return xf.length ? xf[xf.length - 1] : (req.socket && req.socket.remoteAddress) || 'x';
    };

    router.use('/api', (req, res, next) => {
        const key = getKey();
        if (!key) return res.status(503).json({ success: false, error: 'GEM_ADMIN_KEY is not set on the server' });
        const ip = clientIp(req);
        const f = fails.get(ip);
        if (f && f.until > Date.now()) return res.status(429).json({ success: false, error: 'Too many wrong keys. Try later.' });
        const given = req.headers['x-gem-key'];
        if (!given || !safeEq(given, key)) {
            const n = ((f && f.until <= Date.now() ? 0 : f && f.n) || 0) + 1;
            fails.set(ip, { n, until: n >= MAX_FAILS ? Date.now() + LOCK_MS : 0 });
            if (fails.size > 2000) fails.delete(fails.keys().next().value);
            return res.status(401).json({ success: false, error: 'Invalid key' });
        }
        fails.delete(ip);
        next();
    });

    const wrap = (fn) => async (req, res) => {
        try { res.json({ success: true, ...(await fn(req.body || {})) }); }
        catch (e) { res.status(400).json({ success: false, error: e.message }); }
    };

    router.post('/api/add', wrap(async (b) => ({ balance: await gems.grant(b.number, b.amount, 'admin-panel', 'grant') })));
    router.post('/api/take', wrap(async (b) => ({ balance: await gems.take(b.number, b.amount, 'admin-panel', 'take') })));
    router.post('/api/balance', wrap(async (b) => ({ balance: await gems.balance(b.number) })));
    router.post('/api/overview', wrap(async () => ({
        holders: await gems.topHolders(50),
        boosts: await gems.recentBoosts(30),
        caps: engine.capabilities(),
        autos: await require('./autoboost').listAll(50)
    })));

    return router;
};
