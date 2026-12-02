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
