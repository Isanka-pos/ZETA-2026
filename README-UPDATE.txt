ZETA - all updated files (copy over your project, keep the same folders)

  pair.js                    405 fix (WA version refresh, circuit breaker, jitter) + baileys diagnostic
  package.json               baileys -> npm:@hashu-baileys/baileys@1.0.0 , + https-proxy-agent
  lib/dnuzi-compat.js        auto button mode + text fallback (no plugin crash)
  lib/wolvarex-music.js      NEW - Wolvarex music API client
  plugins/ACD-SONG.js        .song  -> Wolvarex API
  plugins2/CSONG.js          .csong -> Wolvarex API

Then:  npm install   and redeploy.
Optional env: WOLVAREX_MUSIC_KEY, WA_VERSION="2,3000,xxxxxxxxxx", WA_PROXY=http://user:pass@host:port, BUTTON_MODE=nativeFlow|passthrough
