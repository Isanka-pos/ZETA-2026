// diag405.js — decides WHY WhatsApp answers 405.  Run on the SAME host as the bot (Railway shell / temp start command):
//     node diag405.js
// Optional: WA_PROXY=http://user:pass@host:port node diag405.js     (tests through a proxy)
//
// It opens brand-new, unpaired connections (no creds, nothing is written, no account is touched) and reports whether
// WhatsApp lets the handshake through (it sends a QR = handshake OK) or rejects it (405 = IP / version / library).
const axios = require('axios');

(async () => {
    // BAILEYS_PKG lets you test another library build, e.g.
    //   npm i --no-save wa-latest@npm:@whiskeysockets/baileys@latest && BAILEYS_PKG=wa-latest node diag405.js
    const PKG = process.env.BAILEYS_PKG || '@whiskeysockets/baileys';
    console.log('Testing library:', PKG);
    let ns = await import(PKG);
    if (typeof ns.default !== 'function' && ns.default && typeof ns.default === 'object') {
        const inner = ns.default;
        ns = { ...inner, ...ns, default: typeof inner.default === 'function' ? inner.default : inner.makeWASocket };
    }
    const makeWASocket = typeof ns.default === 'function' ? ns.default : ns.makeWASocket;
    const { initAuthCreds } = ns;
    const pino = require('pino');

    let agent;
    if (process.env.WA_PROXY) {
        const { HttpsProxyAgent } = require('https-proxy-agent');
        agent = new HttpsProxyAgent(process.env.WA_PROXY);
        console.log('Using proxy:', process.env.WA_PROXY.replace(/\/\/.*@/, '//***@'));
    }

    // public IP of this host
    try { const r = await axios.get('https://api.ipify.org?format=json', { timeout: 8000 }); console.log('Host public IP:', r.data.ip); } catch (_) {}
    try { const r = await axios.get('https://ipinfo.io/json', { timeout: 8000 }); console.log('IP info:', r.data.org, '|', r.data.city, r.data.country); } catch (_) {}

    // candidate versions
    const versions = [{ label: 'library default', version: undefined }];
    try { if (typeof ns.fetchLatestBaileysVersion === 'function') { const r = await ns.fetchLatestBaileysVersion(); if (r && r.version) versions.push({ label: `fetchLatestBaileysVersion (isLatest=${r.isLatest})`, version: r.version }); } } catch (_) {}
    try {
        const r = await axios.get('https://web.whatsapp.com/sw.js', { timeout: 10000, headers: { 'User-Agent': 'Mozilla/5.0 Chrome/124 Safari/537.36' } });
        const m = String(r.data).match(/"client_revision":\s*(\d+)/);
        if (m) versions.push({ label: 'web.whatsapp.com client_revision', version: [2, 3000, parseInt(m[1], 10)] });
    } catch (_) {}

    async function attempt({ label, version }) {
        return new Promise((resolve) => {
            const sock = makeWASocket({
                ...(version ? { version } : {}),
                logger: pino({ level: 'silent' }),
                printQRInTerminal: false,
                auth: { creds: initAuthCreds(), keys: { get: async () => ({}), set: async () => {} } },
                browser: (ns.Browsers && ns.Browsers.ubuntu) ? ns.Browsers.ubuntu('Chrome') : ['Ubuntu', 'Chrome', '22.04.4'],
                ...(agent ? { agent, fetchAgent: agent } : {})
            });
            const done = (res) => { try { sock.ev.removeAllListeners(); sock.ws && sock.ws.terminate && sock.ws.terminate(); } catch (_) {} resolve(res); };
            const timer = setTimeout(() => done({ ok: false, why: 'timeout 30s (no QR, no close)' }), 30000);
            sock.ev.on('connection.update', (u) => {
                if (u.qr) { clearTimeout(timer); done({ ok: true, why: 'QR received -> handshake accepted' }); }
                if (u.connection === 'close') {
                    clearTimeout(timer);
                    const e = u.lastDisconnect && u.lastDisconnect.error;
                    done({ ok: false, why: `closed code=${e && e.output && e.output.statusCode} msg=${e && e.message}` });
                }
            });
        });
    }

    console.log('\n=== WhatsApp handshake test ===');
    const results = [];
    for (const v of versions) {
        const r = await attempt(v);
        results.push({ ...v, ...r });
        console.log(`${r.ok ? '✅' : '❌'} [${v.label}] ${v.version ? v.version.join('.') : ''} -> ${r.why}`);
        await new Promise((r2) => setTimeout(r2, 4000));
    }

    console.log('\n=== VERDICT ===');
    if (results.every((r) => r.ok)) console.log('Handshake OK from this host. 405 is tied to the saved sessions/creds (or reconnect pattern) — not IP/version. Send me this output.');
    else if (results.some((r) => r.ok)) console.log('Only some versions work -> WA version problem. Use the working one: set Railway variable WA_VERSION=<version above>.');
    else console.log('ALL handshakes rejected -> this host/IP (datacenter) or the library build is blocked. Try: another Railway region, WA_PROXY (residential), or the official @whiskeysockets/baileys@latest.');
    process.exit(0);
})().catch((e) => { console.error('diag failed:', e); process.exit(1); });
