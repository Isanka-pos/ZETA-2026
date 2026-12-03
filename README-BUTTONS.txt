BUTTON FIX
  lib/dnuzi-compat.js   new library-independent button sender (own mode) + fallback chain
  pair.js               also reads legacy list replies (listResponseMessage)
  package.json          baileys -> npm:@itsliaaa/baileys@latest

Then:  npm install   and redeploy.

How it works
  itsliaaa / dnuzi build -> buttons sent by the library (nativeFlow)
  any other build        -> bot builds the interactive message itself + <biz> node ("own" mode)
  if a button send fails -> tries the other path, then plain text (plugin never crashes)
  Handles: interactiveButtons, nativeFlow, buttons, list (sections), templateButtons.
  .buttons off still works.

If buttons still do not show on your phone, set env  BUTTON_MODE=own  and redeploy
(BUTTON_MODE=nativeFlow forces library mode).

UPDATE 2
  package.json   baileys -> official @whiskeysockets/baileys 6.7.18 (same as dcl-mini-bot)
                 buttons run in "own" mode (lib/dnuzi-compat.js) so they do not depend on the fork.
  plugins2/YT-SUPUN.js   .ytv / .yta  (Supun API)  + button callback .ytv_get
  Boost:  after deploy send  .boostcaps  -> check  poll / question  counts are > 0

UPDATE 3 (from the ASTA bot)
  package.json         baileys -> npm:@hashu-baileys/baileys@1.0.0 (same as ASTA; has voteChannelPoll)
  lib/boost-engine.js  .bpoll uses sock.voteChannelPoll (native) first, raw vote as fallback
                       .bquestion looks for the fork's question method by name, else proto fallback
  lib/dnuzi-compat.js  private chat (inbox): list -> classic buttons + biz/bot nodes (ASTA "zanta" mode);
                       groups keep native lists.  env BTN_PRIVATE=native turns the inbox conversion off.
  After deploy:  .boostcaps  and  .pollcaps  (owner) -> send me the output if .bquestion says not supported
