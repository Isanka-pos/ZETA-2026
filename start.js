// ── ESM preloader ───────────────────────────────────────────────────────────
// @sasa-dev/void-baileys (aliased as @whiskeysockets/baileys) is a pure-ESM package that uses top-level await.
// On Node 22.12+/24 a plain `require('@whiskeysockets/baileys')` from CommonJS
// code (pair.js + 20 plugins/libs) now throws ERR_REQUIRE_ASYNC_MODULE and the
// dyno crash-loops. Fix: load baileys here with a real async import(), put the
// loaded namespace into require.cache, THEN load pair.js — every existing
// `require('@whiskeysockets/baileys')` keeps working unchanged.
const Module = require('module');

(async () => {
    const name = '@whiskeysockets/baileys';
    let ns = await import(name);

    // @sasa-dev/void-baileys may ship as ESM or CJS. If it is CJS, Node wraps
    // module.exports as `default`; flatten so that both
    // `const { default: makeWASocket, useMultiFileAuthState } = require(...)`
    // and `require(...).proto` keep working in pair.js / plugins.
    if (typeof ns.default !== 'function' && ns.default && typeof ns.default === 'object') {
        const inner = ns.default;
        ns = { ...inner, ...ns, default: typeof inner.default === 'function' ? inner.default : inner.makeWASocket };
    }
    if (typeof ns.default !== 'function' && typeof ns.makeWASocket === 'function') {
        ns = { ...ns, default: ns.makeWASocket };
    }

    const resolved = require.resolve(name);
    const mod = new Module(resolved, module);
    mod.filename = resolved;
    mod.paths = Module._nodeModulePaths(require('path').dirname(resolved));
    mod.exports = ns;           // namespace: { default: makeWASocket, proto, ... }
    mod.loaded = true;
    require.cache[resolved] = mod;

    require('./pair.js');
})().catch((err) => {
    console.error('❌ Failed to start bot:', err);
    process.exit(1);
});
