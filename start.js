// ── ESM preloader ───────────────────────────────────────────────────────────
// Latest @dnuzi/baileys is a pure-ESM package that uses top-level await.
// On Node 22.12+/24 a plain `require('@whiskeysockets/baileys')` from CommonJS
// code (pair.js + 20 plugins/libs) now throws ERR_REQUIRE_ASYNC_MODULE and the
// dyno crash-loops. Fix: load baileys here with a real async import(), put the
// loaded namespace into require.cache, THEN load pair.js — every existing
// `require('@whiskeysockets/baileys')` keeps working unchanged.
const Module = require('module');

(async () => {
    const name = '@whiskeysockets/baileys';
    const ns = await import(name);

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
