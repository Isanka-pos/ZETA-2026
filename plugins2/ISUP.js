// plugins/updown.js — 🌐 WEBSITE UPTIME CHECKER (Clean)
// Single command: .isup
// Modes: basic | bulk | detail | ssl | ports | redirect | headers

const { cmd } = require('../command');
const axios = require('axios');
const dns = require('dns').promises;
const net = require('net');
const tls = require('tls');
const config = require('../config') || {};

// ============================================
// ===== 👇 SETTINGS =====
// ============================================
const HARDCODED_BUTTON_MODE = 'auto';   // 'auto' | 'text'
const COOLDOWN_MS = 8 * 1000;
const CACHE_TTL_MS = 3 * 60 * 1000;
const CACHE_MAX = 100;
const BULK_MAX = 5;
const REDIRECT_MAX = 8;

const BUTTON_MODE = String(
    process.env.UPDOWN_BUTTON_MODE ||
    (config && config.UPDOWN_BUTTON_MODE) ||
    HARDCODED_BUTTON_MODE
).toLowerCase();

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

// ============================================
// ===== FONTS =====
// ============================================
const mono = (text) => {
    const U = Array.from('𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉');
    const L = Array.from('𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣');
    const D = Array.from('𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿');
    return Array.from(String(text)).map(ch => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return U[c - 65];
        if (c >= 97 && c <= 122) return L[c - 97];
        if (c >= 48 && c <= 57) return D[c - 48];
        return ch;
    }).join('');
};
const SMALL = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
    n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};
const small = (t) => Array.from(String(t)).map(ch => SMALL[ch.toLowerCase()] || ch).join('');

const LINE = '━━━━━━━━━━━━━━━━━━';
const FOOTER = `⚡ ${small('powered by zeta-md')}`;
const FOOT = `\n\n${FOOTER}`;

// ============================================
// ===== HELPERS =====
// ============================================
const truncate = (s, n) => {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function normalizeDomain(input) {
    let s = String(input || '').trim().toLowerCase();
    if (!s) return null;
    s = s.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].split('?')[0].split('#')[0];
    if (!s || !s.includes('.') || s.length < 4) return null;
    if (!/^[a-z0-9.\-]+$/.test(s)) return null;
    return s;
}

function fmtDate(d) {
    try {
        const dt = new Date(d);
        if (isNaN(dt.getTime())) return 'Unknown';
        return dt.toISOString().split('T')[0];
    } catch (_) { return 'Unknown'; }
}
function daysUntil(d) {
    try {
        const dt = new Date(d);
        if (isNaN(dt.getTime())) return null;
        return Math.round((dt.getTime() - Date.now()) / (24 * 3600 * 1000));
    } catch (_) { return null; }
}

// ============================================
// ===== STATE =====
// ============================================
const cooldowns = new Map();
const cache = new Map();

function coolLeft(user, ms) {
    const left = (cooldowns.get(user) || 0) + ms - Date.now();
    return left > 0 ? Math.ceil(left / 1000) : 0;
}
function coolSet(user) {
    if (cooldowns.size > 400) {
        const now = Date.now();
        for (const [k, t] of cooldowns) if (now - t > 60000) cooldowns.delete(k);
    }
    cooldowns.set(user, Date.now());
}

// ============================================
// ===== CHECK: Scrape isitdownrightnow.com =====
// ============================================
async function scrapeIsItDownRightNow(domain) {
    try {
        const url = `https://www.isitdownrightnow.com/${domain}.html`;
        const res = await axios.get(url, {
            timeout: 15000,
            maxRedirects: 5,
            validateStatus: () => true,
            headers: {
                'User-Agent': UA,
                'Accept': 'text/html,application/xhtml+xml',
                'Accept-Language': 'en-US,en;q=0.9'
            },
            responseType: 'text',
            maxContentLength: 1024 * 1024
        });
        if (res.status >= 400) return { ok: false, error: `HTTP ${res.status}` };
        const html = String(res.data || '');

        let status = null;
        let responseTime = null;
        let lastChecked = null;

        const upMatch = html.match(/class="[^"]*statusup[^"]*"[^>]*>\s*([^<]{3,120})/i);
        const downMatch = html.match(/class="[^"]*statusdown[^"]*"[^>]*>\s*([^<]{3,120})/i);
        if (upMatch) { status = 'up'; responseTime = upMatch[1].trim(); }
        else if (downMatch) { status = 'down'; responseTime = downMatch[1].trim(); }

        if (!status) {
            if (/is\s+UP\s+and\s+is\s+working/i.test(html)) status = 'up';
            else if (/is\s+DOWN\s+for\s+everyone/i.test(html)) status = 'down';
        }
        if (!status) {
            if (/it is not just you/i.test(html)) status = 'down';
            else if (/it is just you/i.test(html)) status = 'up';
        }

        const lastMatch = html.match(/(?:Last checked|Checked)\s*:?\s*([0-9]{1,2}[:\s\-]?[0-9]{0,2}[^\n<]{0,30})/i);
        if (lastMatch) lastChecked = lastMatch[1].trim();

        if (!responseTime) {
            const rtMatch = html.match(/Response\s*time\s*:?\s*([0-9.]+\s*(?:ms|sec|seconds?))/i);
            if (rtMatch) responseTime = rtMatch[1].trim();
        }

        if (!status) return { ok: false, error: 'Parse failed' };
        return { ok: true, status, responseTime, lastChecked };
    } catch (e) {
        console.error('[UPDOWN] scrape (safe):', e.message);
        return { ok: false, error: truncate(e.message, 100) };
    }
}

// ============================================
// ===== CHECK: Direct HTTP =====
// ============================================
async function directHttpCheck(domain) {
    const start = Date.now();
    const attempts = [
        { url: `https://${domain}`, method: 'GET' },
        { url: `http://${domain}`, method: 'GET' },
        { url: `https://${domain}`, method: 'HEAD' }
    ];
    let lastErr = null;
    for (const at of attempts) {
        try {
            const res = await axios({
                url: at.url,
                method: at.method,
                timeout: 12000,
                maxRedirects: 5,
                validateStatus: () => true,
                headers: { 'User-Agent': UA, 'Accept': 'text/html,*/*' },
                responseType: 'text',
                maxContentLength: 200 * 1024
            });
            const ms = Date.now() - start;
            const server = String(res.headers['server'] || '-').slice(0, 50);
            const powered = String(res.headers['x-powered-by'] || '-').slice(0, 40);
            const finalUrl = res.request?.res?.responseUrl || at.url;

            let status = 'up';
            if (res.status >= 500) status = 'error';
            else if (res.status >= 400) status = 'reachable';

            return { ok: true, status, httpStatus: res.status, ms, server, powered, finalUrl };
        } catch (e) { lastErr = e; }
    }
    const ms = Date.now() - start;
    return { ok: true, status: 'down', error: truncate(lastErr?.message || 'Connection failed', 120), ms };
}

// ============================================
// ===== CHECK: DNS =====
// ============================================
async function checkDns(domain) {
    try {
        const [ipv4, ipv6, cname, mx, ns] = await Promise.all([
            dns.resolve4(domain).catch(() => []),
            dns.resolve6(domain).catch(() => []),
            dns.resolveCname(domain).catch(() => []),
            dns.resolveMx(domain).catch(() => []),
            dns.resolveNs(domain).catch(() => [])
        ]);
        return { ipv4, ipv6, cname, mx, ns };
    } catch (_) {
        return { ipv4: [], ipv6: [], cname: [], mx: [], ns: [] };
    }
}

// ============================================
// ===== CHECK: SSL (leak-free) =====
// ============================================
function checkSsl(domain, timeoutMs = 10000) {
    return new Promise((resolve) => {
        let done = false;
        let t1 = null, t2 = null;
        const finish = (v) => {
            if (done) return;
            done = true;
            if (t1) { try { clearTimeout(t1); } catch (_) {} }
            if (t2) { try { clearTimeout(t2); } catch (_) {} }
            resolve(v);
        };
        try {
            const socket = tls.connect({
                host: domain,
                port: 443,
                servername: domain,
                rejectUnauthorized: false,
                timeout: timeoutMs
            }, () => {
                try {
                    const cert = socket.getPeerCertificate();
                    if (!cert || !cert.valid_from) {
                        try { socket.destroy(); } catch (_) {}
                        return finish({ ok: false, error: 'No certificate' });
                    }
                    const info = {
                        ok: true,
                        valid_from: cert.valid_from,
                        valid_to: cert.valid_to,
                        daysLeft: daysUntil(cert.valid_to),
                        issuer: cert.issuer?.O || cert.issuer?.CN || 'Unknown',
                        subject: cert.subject?.CN || domain,
                        authorized: !!socket.authorized,
                        authError: socket.authorizationError ? String(socket.authorizationError).slice(0, 80) : null
                    };
                    try { socket.destroy(); } catch (_) {}
                    finish(info);
                } catch (e) {
                    try { socket.destroy(); } catch (_) {}
                    finish({ ok: false, error: truncate(e.message, 80) });
                }
            });
            socket.on('error', (e) => { try { socket.destroy(); } catch (_) {} finish({ ok: false, error: truncate(e.message, 80) }); });
            socket.on('timeout', () => { try { socket.destroy(); } catch (_) {} finish({ ok: false, error: 'Timeout' }); });
            t1 = setTimeout(() => { try { socket.destroy(); } catch (_) {} finish({ ok: false, error: 'Timeout' }); }, timeoutMs + 500);
        } catch (e) {
            finish({ ok: false, error: truncate(e.message, 80) });
        }
    });
}

// ============================================
// ===== CHECK: TCP Port (leak-free) =====
// ============================================
function checkPort(domain, port, timeoutMs = 4000) {
    return new Promise((resolve) => {
        let done = false;
        let t1 = null;
        const finish = (v) => {
            if (done) return;
            done = true;
            if (t1) { try { clearTimeout(t1); } catch (_) {} }
            resolve(v);
        };
        try {
            const s = net.connect({ host: domain, port, timeout: timeoutMs });
            const start = Date.now();
            s.on('connect', () => { const ms = Date.now() - start; try { s.destroy(); } catch (_) {} finish({ open: true, ms }); });
            s.on('error', () => { try { s.destroy(); } catch (_) {} finish({ open: false }); });
            s.on('timeout', () => { try { s.destroy(); } catch (_) {} finish({ open: false }); });
            t1 = setTimeout(() => { try { s.destroy(); } catch (_) {} finish({ open: false }); }, timeoutMs + 200);
        } catch (_) {
            finish({ open: false });
        }
    });
}

async function checkPorts(domain) {
    const ports = [80, 443, 22, 21, 25, 3306];
    const results = await Promise.all(ports.map(p => checkPort(domain, p).then(r => ({ port: p, ...r }))));
    return results;
}

// ============================================
// ===== CHECK: Redirect Chain =====
// ============================================
async function checkRedirects(domain) {
    const chain = [];
    let current = `https://${domain}`;
    try {
        for (let i = 0; i < REDIRECT_MAX; i++) {
            chain.push(current);
            const res = await axios({
                url: current,
                method: 'GET',
                timeout: 10000,
                maxRedirects: 0,
                validateStatus: () => true,
                headers: { 'User-Agent': UA, 'Accept': 'text/html,*/*' },
                responseType: 'text',
                maxContentLength: 100 * 1024
            });
            if (res.status >= 300 && res.status < 400) {
                const loc = res.headers.location;
                if (!loc) break;
                let next = loc;
                try { next = new URL(loc, current).href; }
                catch (_) {}
                if (chain.includes(next)) { chain.push(`[LOOP] ${next}`); break; }
                current = next;
                continue;
            }
            chain.push(`${current} [HTTP ${res.status}]`);
            break;
        }
    } catch (e) {
        chain.push(`ERROR: ${truncate(e.message, 60)}`);
    }
    return chain;
}

// ============================================
// ===== CHECK: HTTP Headers =====
// ============================================
async function checkHeaders(domain) {
    try {
        const res = await axios.get(`https://${domain}`, {
            timeout: 12000,
            maxRedirects: 5,
            validateStatus: () => true,
            headers: { 'User-Agent': UA, 'Accept': 'text/html,*/*' },
            responseType: 'text',
            maxContentLength: 50 * 1024
        });
        const h = res.headers || {};
        return {
            ok: true,
            server: h.server || '-',
            powered: h['x-powered-by'] || '-',
            contentType: h['content-type'] || '-',
            hsts: h['strict-transport-security'] || '-',
            csp: h['content-security-policy'] ? '✅' : '❌',
            xframe: h['x-frame-options'] || '-',
            xss: h['x-xss-protection'] || '-',
            cdn: h['cf-ray'] ? 'Cloudflare' : (h['x-amz-cf-id'] ? 'AWS CF' : (h['x-azure-ref'] ? 'Azure' : '-'))
        };
    } catch (e) {
        return { ok: false, error: truncate(e.message, 80) };
    }
}

// ============================================
// ===== COMBINED =====
// ============================================
async function checkDomain(domain) {
    const key = domain;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.t < CACHE_TTL_MS) return hit.v;

    const scraped = await scrapeIsItDownRightNow(domain);
    let result;
    if (scraped.ok && (scraped.status === 'up' || scraped.status === 'down')) {
        result = {
            domain, status: scraped.status, source: 'isitdownrightnow.com',
            responseTime: scraped.responseTime, lastChecked: scraped.lastChecked
        };
    } else {
        const direct = await directHttpCheck(domain);
        result = {
            domain, status: direct.status, source: 'direct-http',
            httpStatus: direct.httpStatus, ms: direct.ms,
            server: direct.server, powered: direct.powered,
            finalUrl: direct.finalUrl, error: direct.error
        };
    }
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, { t: Date.now(), v: result });
    return result;
}

async function checkDomainDetail(domain) {
    const [basic, dnsRes, sslRes, portsRes, headersRes] = await Promise.all([
        checkDomain(domain),
        checkDns(domain),
        checkSsl(domain),
        checkPorts(domain),
        checkHeaders(domain)
    ]);
    return { domain, basic, dns: dnsRes, ssl: sslRes, ports: portsRes, headers: headersRes };
}

// ============================================
// ===== TEXT BUILDERS =====
// ============================================
function statusEmoji(status) {
    if (status === 'up') return { emoji: '🟢', label: 'ONLINE' };
    if (status === 'down') return { emoji: '🔴', label: 'OFFLINE' };
    if (status === 'reachable') return { emoji: '🟡', label: 'REACHABLE' };
    if (status === 'error') return { emoji: '🟠', label: 'SERVER ERROR' };
    return { emoji: '⚪', label: 'UNKNOWN' };
}

function buildResultText(r) {
    const { emoji, label } = statusEmoji(r.status);
    let t = `${emoji} *${mono('WEBSITE STATUS')}*\n${LINE}\n\n`;
    t += `${mono('Domain')} : ${mono(r.domain)}\n`;
    t += `${mono('Status')} : ${emoji} ${mono(label)}\n`;
    if (r.source === 'isitdownrightnow.com') {
        t += `\n📡 *${small('source')}* : isitdownrightnow.com\n`;
        if (r.responseTime) t += `⏱️ Response : ${truncate(r.responseTime, 50)}\n`;
        if (r.lastChecked) t += `🕐 Last checked : ${truncate(r.lastChecked, 40)}\n`;
    } else {
        t += `\n📡 *${small('source')}* : direct-http\n`;
        if (r.httpStatus) t += `📊 HTTP : ${r.httpStatus}\n`;
        if (r.ms) t += `⏱️ Response : ${r.ms} ms\n`;
        if (r.server && r.server !== '-') t += `🖥️ Server : ${truncate(r.server, 40)}\n`;
        if (r.powered && r.powered !== '-') t += `⚙️ Powered by : ${truncate(r.powered, 40)}\n`;
        if (r.error) t += `⚠️ Note : ${truncate(r.error, 80)}\n`;
    }
    return t;
}

function buildBulkText(results) {
    let t = `🌐 *${mono('BULK STATUS CHECK')}*\n${LINE}\n\n`;
    let up = 0, down = 0, other = 0;
    results.forEach((r, i) => {
        if (!r) { t += `${i + 1}. ❓ Unknown\n`; other++; return; }
        const { emoji, label } = statusEmoji(r.status);
        if (r.status === 'up') up++;
        else if (r.status === 'down') down++;
        else other++;
        t += `${i + 1}. ${emoji} ${r.domain} — ${small(label.toLowerCase())}\n`;
    });
    t += `\n📊 ${small('summary')}\n`;
    t += `🟢 Online : ${up}\n🔴 Offline : ${down}\n🟡 Other : ${other}\n`;
    t += `📦 Total : ${results.length}`;
    return t;
}

function buildDetailText(d) {
    const b = d.basic;
    const { emoji, label } = statusEmoji(b.status);
    let t = `${emoji} *${mono('DETAILED REPORT')}*\n${LINE}\n\n`;
    t += `🌐 *${mono('Domain')}* : ${mono(d.domain)}\n`;
    t += `${emoji} *${mono('Status')}* : ${mono(label)}\n`;

    if (b.source === 'isitdownrightnow.com') {
        t += `📡 Source : isitdownrightnow.com\n`;
        if (b.responseTime) t += `⏱️ Response : ${truncate(b.responseTime, 50)}\n`;
    } else {
        t += `📡 Source : direct-http\n`;
        if (b.httpStatus) t += `📊 HTTP : ${b.httpStatus}\n`;
        if (b.ms) t += `⏱️ Response : ${b.ms} ms\n`;
        if (b.server && b.server !== '-') t += `🖥️ Server : ${truncate(b.server, 40)}\n`;
    }

    const dnsR = d.dns;
    if (dnsR.ipv4.length || dnsR.ipv6.length || dnsR.ns.length) {
        t += `\n🔗 *${small('dns')}*\n`;
        if (dnsR.ipv4.length) t += `• IPv4 : ${dnsR.ipv4.slice(0, 3).join(', ')}\n`;
        if (dnsR.ipv6.length) t += `• IPv6 : ✅\n`;
        if (dnsR.ns.length) t += `• NS : ${dnsR.ns.slice(0, 2).join(', ')}\n`;
        if (dnsR.mx.length) t += `• MX : ✅ (${dnsR.mx.length} records)\n`;
    }

    const ssl = d.ssl;
    if (ssl.ok) {
        t += `\n🔒 *${small('ssl certificate')}*\n`;
        t += `• Issuer : ${truncate(ssl.issuer, 40)}\n`;
        t += `• Valid till : ${fmtDate(ssl.valid_to)}\n`;
        if (ssl.daysLeft != null) {
            const warn = ssl.daysLeft < 30 ? '⚠️ ' : '';
            t += `• Expires in : ${warn}${ssl.daysLeft} days\n`;
        }
        t += `• Valid : ${ssl.authorized ? '✅ Yes' : '⚠️ Issue'}\n`;
    } else if (ssl.error) {
        t += `\n🔒 *${small('ssl')}* : ❌ ${truncate(ssl.error, 50)}\n`;
    }

    const ports = d.ports || [];
    const openPorts = ports.filter(p => p.open);
    if (ports.length) {
        t += `\n🔌 *${small('ports')}* (${openPorts.length}/${ports.length} open)\n`;
        const list = ports.map(p => `${p.port}${p.open ? '✅' : '❌'}`).join('  ');
        t += `• ${list}\n`;
    }

    const h = d.headers;
    if (h && h.ok) {
        t += `\n📋 *${small('http headers')}*\n`;
        if (h.server !== '-') t += `• Server : ${truncate(h.server, 40)}\n`;
        if (h.powered !== '-') t += `• Powered : ${truncate(h.powered, 40)}\n`;
        if (h.cdn !== '-') t += `• CDN : ${h.cdn}\n`;
        t += `• HSTS : ${h.hsts !== '-' ? '✅' : '❌'}\n`;
        t += `• CSP : ${h.csp}\n`;
    }

    return t;
}

function buildSslText(d) {
    const ssl = d.ssl;
    let t = `🔒 *${mono('SSL CERTIFICATE')}*\n${LINE}\n\n`;
    t += `${mono('Domain')} : ${mono(d.domain)}\n\n`;
    if (!ssl.ok) {
        t += `❌ *${mono('FAILED')}*\n\n${truncate(ssl.error || 'Unknown error', 100)}`;
        return t;
    }
    t += `• Issuer : ${truncate(ssl.issuer, 50)}\n`;
    t += `• Subject : ${truncate(ssl.subject, 50)}\n`;
    t += `• Valid from : ${fmtDate(ssl.valid_from)}\n`;
    t += `• Valid to : ${fmtDate(ssl.valid_to)}\n`;
    if (ssl.daysLeft != null) {
        const w = ssl.daysLeft < 30 ? '⚠️ ' : (ssl.daysLeft < 90 ? '🟡 ' : '🟢 ');
        t += `• Expires : ${w}${ssl.daysLeft} days\n`;
    }
    t += `• Valid : ${ssl.authorized ? '✅ Yes' : '❌ No'}\n`;
    if (ssl.authError) t += `• Auth : ${truncate(ssl.authError, 60)}\n`;
    return t;
}

function buildPortsText(d) {
    let t = `🔌 *${mono('PORT SCAN')}*\n${LINE}\n\n`;
    t += `${mono('Domain')} : ${mono(d.domain)}\n\n`;
    const names = { 80: 'HTTP', 443: 'HTTPS', 22: 'SSH', 21: 'FTP', 25: 'SMTP', 3306: 'MySQL' };
    let open = 0;
    d.ports.forEach(p => {
        const label = names[p.port] || '';
        if (p.open) {
            t += `✅ *${p.port}* ${label} — open (${p.ms}ms)\n`;
            open++;
        } else {
            t += `❌ ${p.port} ${label} — closed\n`;
        }
    });
    t += `\n📊 ${small('summary')} : ${open}/${d.ports.length} open`;
    return t;
}

function buildRedirectText(domain, chain) {
    let t = `🔀 *${mono('REDIRECT CHAIN')}*\n${LINE}\n\n`;
    t += `${mono('Domain')} : ${mono(domain)}\n\n`;
    chain.forEach((u, i) => {
        const arrow = i === 0 ? '🌐' : '↳';
        t += `${arrow} ${truncate(u, 70)}\n`;
    });
    t += `\n📊 ${small('total hops')} : ${Math.max(0, chain.length - 1)}`;
    return t;
}

function buildHeadersText(d) {
    const h = d.headers;
    let t = `📋 *${mono('HTTP HEADERS')}*\n${LINE}\n\n`;
    t += `${mono('Domain')} : ${mono(d.domain)}\n\n`;
    if (!h || !h.ok) {
        t += `❌ ${truncate(h?.error || 'Failed', 100)}`;
        return t;
    }
    t += `🖥️ Server : ${truncate(h.server, 50)}\n`;
    t += `⚙️ Powered : ${truncate(h.powered, 50)}\n`;
    t += `📄 Content-Type : ${truncate(h.contentType, 50)}\n`;
    if (h.cdn !== '-') t += `🌍 CDN : ${h.cdn}\n`;
    t += `\n🔐 *${small('security')}*\n`;
    t += `• HSTS : ${h.hsts !== '-' ? '✅' : '❌'}\n`;
    t += `• CSP : ${h.csp}\n`;
    t += `• X-Frame : ${truncate(h.xframe, 30)}\n`;
    t += `• XSS-Prot : ${truncate(h.xss, 30)}\n`;
    return t;
}

function helpText(prefix) {
    return (
        `🌐 *${mono('UPTIME CHECKER')}*\n${LINE}\n\n` +
        `*${small('basic')}:*\n` +
        `• ${prefix}isup <domain>\n` +
        `• ${prefix}isup <d1> <d2> ...  (bulk, max ${BULK_MAX})\n\n` +
        `*${small('detailed')}:*\n` +
        `• ${prefix}isup <domain> detail\n` +
        `• ${prefix}isup <domain> ssl\n` +
        `• ${prefix}isup <domain> ports\n` +
        `• ${prefix}isup <domain> redirect\n` +
        `• ${prefix}isup <domain> headers\n\n` +
        `*${small('example')}:*\n` +
        `• ${prefix}isup google.com\n` +
        `• ${prefix}isup github.com detail\n` +
        `• ${prefix}isup google.com github.com\n\n` +
        `*${small('modes')}* : detail · ssl · ports · redirect · headers` + FOOT
    );
}

// ============================================
// ===== BUTTON ENGINE =====
// ============================================
async function sendUI(conn, from, mek, spec) {
    try {
        const btns = [];
        for (const b of spec.buttons || []) {
            if (b.type === 'reply') btns.push({ buttonId: b.id, buttonText: { displayText: truncate(b.text, 25) }, type: 1 });
            else if (b.type === 'url') btns.push({ buttonId: b.url, buttonText: { displayText: truncate(b.text, 25) }, type: 2, url: b.url });
        }
        if (btns.length && BUTTON_MODE !== 'text') {
            return await conn.sendMessage(from, {
                text: spec.text,
                footer: spec.footer || FOOTER,
                buttons: btns.slice(0, 3),
                headerType: 1
            }, { quoted: mek });
        }
    } catch (e) { console.error('[UPDOWN] button (safe):', e.message); }

    let text = spec.text;
    if (spec.buttons && spec.buttons.length) {
        const cmds = spec.buttons.filter(b => b.type === 'reply');
        if (cmds.length) {
            text += `\n\n⌨️ *${small('commands')}:*\n` + cmds.map(b => `• ${b.text} → ${b.id}`).join('\n');
        }
    }
    text += `\n\n${spec.footer || FOOTER}`;
    return conn.sendMessage(from, { text }, { quoted: mek });
}

// ============================================
// ===== MAIN CMD =====
// ============================================
cmd({
    pattern: 'isup',
    desc: '🌐 Check if a website is online or offline',
    category: 'tools',
    react: '🌐',
    filename: __filename
},
async (conn, mek, m, { from, reply, args, sender }) => {
    const prefix = (config && config.PREFIX) || '.';
    const userId = String(sender || mek.key?.participant || from || '').split('@')[0].split(':')[0];

    const react = (e) => conn.sendMessage(from, { react: { text: e, key: mek.key } }).catch(() => {});
    const del = async (msg) => { if (msg?.key) await conn.sendMessage(from, { delete: msg.key }).catch(() => {}); };

    try {
        const words = (args || []).map(String).filter(Boolean);
        const input = words.join(' ').trim();

        // Help
        if (!input || /^(help|h|\?)$/i.test(input) || words.some(w => /^(help|h|\?)$/i.test(w))) {
            return reply(helpText(prefix));
        }

        // Mode detection (last word)
        const MODES = new Set(['detail', 'ssl', 'ports', 'redirect', 'headers']);
        let mode = null;
        let domainInputs = words.slice();
        const last = String(domainInputs[domainInputs.length - 1] || '').toLowerCase();
        if (MODES.has(last) && domainInputs.length > 1) {
            mode = last;
            domainInputs = domainInputs.slice(0, -1);
        }

        // Normalize + dedupe domains
        const seen = new Set();
        const domains = [];
        for (const w of domainInputs) {
            const d = normalizeDomain(w);
            if (d && !seen.has(d)) { seen.add(d); domains.push(d); }
        }

        if (!domains.length) {
            return reply(
                `❌ *${mono('INVALID DOMAIN')}*\n${LINE}\n\n"${truncate(input, 60)}"\n\n` +
                `Valid domain එකක් දෙන්න.\nඋදා: \`${prefix}isup google.com\``
            );
        }

        if (domains.length > BULK_MAX) {
            return reply(`⚠️ එකවර domains ${BULK_MAX}ක් විතරයි check කරන්න පුළුවන්. (ඔයා දුන්නේ ${domains.length})`);
        }

        if (mode && domains.length > 1) {
            return reply(`⚠️ \`${mode}\` mode එකට එකම domain එකක් විතරයි දෙන්න පුළුවන්.`);
        }

        const left = coolLeft(userId, COOLDOWN_MS);
        if (left) return reply(`⏱️ තව *${left}s* ඉන්න.`);
        coolSet(userId);
        await react('🌐');

        const loadingText =
            `🌐 *${mono('CHECKING...')}*\n${LINE}\n\n` +
            `${mono('Target')} : ${mono(truncate(domains.join(', '), 55))}\n` +
            (mode ? `${mono('Mode')} : ${mono(mode)}\n` : '') +
            `\n⏳ හොයනවා...`;
        const loading = await reply(loadingText);

        // ===== Single domain =====
        if (domains.length === 1) {
            const domain = domains[0];

            if (mode === 'ssl') {
                const ssl = await checkSsl(domain);
                const text = buildSslText({ domain, ssl });
                const sent = await sendUI(conn, from, mek, {
                    text,
                    buttons: [
                        { type: 'reply', text: '🔄 Recheck', id: `${prefix}isup ${domain} ssl` },
                        { type: 'url', text: '🌐 Visit', url: `https://${domain}` }
                    ]
                });
                if (sent) { await del(loading); await react('🔒'); }
                return;
            }

            if (mode === 'ports') {
                const ports = await checkPorts(domain);
                const text = buildPortsText({ domain, ports });
                const sent = await sendUI(conn, from, mek, {
                    text,
                    buttons: [
                        { type: 'reply', text: '🔄 Recheck', id: `${prefix}isup ${domain} ports` },
                        { type: 'reply', text: '📋 Detail', id: `${prefix}isup ${domain} detail` }
                    ]
                });
                if (sent) { await del(loading); await react('🔌'); }
                return;
            }

            if (mode === 'redirect') {
                const chain = await checkRedirects(domain);
                const text = buildRedirectText(domain, chain);
                const sent = await sendUI(conn, from, mek, {
                    text,
                    buttons: [
                        { type: 'reply', text: '🔄 Recheck', id: `${prefix}isup ${domain} redirect` },
                        { type: 'url', text: '🌐 Visit', url: `https://${domain}` }
                    ]
                });
                if (sent) { await del(loading); await react('🔀'); }
                return;
            }

            if (mode === 'headers') {
                const headers = await checkHeaders(domain);
                const text = buildHeadersText({ domain, headers });
                const sent = await sendUI(conn, from, mek, {
                    text,
                    buttons: [
                        { type: 'reply', text: '🔄 Recheck', id: `${prefix}isup ${domain} headers` },
                        { type: 'reply', text: '📋 Detail', id: `${prefix}isup ${domain} detail` }
                    ]
                });
                if (sent) { await del(loading); await react('📋'); }
                return;
            }

            if (mode === 'detail') {
                const d = await checkDomainDetail(domain);
                const text = buildDetailText(d);
                const sent = await sendUI(conn, from, mek, {
                    text,
                    buttons: [
                        { type: 'reply', text: '🔄 Recheck', id: `${prefix}isup ${domain} detail` },
                        { type: 'reply', text: '🔒 SSL', id: `${prefix}isup ${domain} ssl` },
                        { type: 'url', text: '🌐 Visit', url: `https://${domain}` }
                    ]
                });
                if (sent) { await del(loading); await react(d.basic.status === 'up' ? '🟢' : '🔴'); }
                return;
            }

            // Basic
            const result = await checkDomain(domain);
            const text = buildResultText(result);
            const sent = await sendUI(conn, from, mek, {
                text,
                buttons: [
                    { type: 'reply', text: '🔄 Recheck', id: `${prefix}isup ${domain}` },
                    { type: 'reply', text: '📋 Detail', id: `${prefix}isup ${domain} detail` },
                    { type: 'url', text: '🌐 Visit', url: `https://${domain}` }
                ]
            });
            if (sent) {
                await del(loading);
                await react(result.status === 'up' ? '🟢' : result.status === 'down' ? '🔴' : '🟡');
            }
            return;
        }

        // ===== Bulk =====
        const results = [];
        for (const d of domains) {
            try { results.push(await checkDomain(d)); }
            catch (e) { results.push(null); console.error('[UPDOWN] bulk item (safe):', e.message); }
            await sleep(400);
        }
        const text = buildBulkText(results);
        const sent = await sendUI(conn, from, mek, {
            text,
            buttons: [
                { type: 'reply', text: '🔄 Recheck All', id: `${prefix}isup ${domains.join(' ')}` }
            ]
        });
        if (sent) { await del(loading); await react('✅'); }
    } catch (error) {
        console.error('❌ UPDOWN Error:', error.message);
        await reply(`❌ ${truncate(error.message, 120)}`).catch(() => {});
    }
});

module.exports = {
    checkDomain, checkDomainDetail, scrapeIsItDownRightNow,
    directHttpCheck, checkDns, checkSsl, checkPorts, checkRedirects, checkHeaders,
    normalizeDomain
};
