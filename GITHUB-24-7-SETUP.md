# ZETA bot — GitHub 24/7 setup

1. Me project eka GitHub repo ekakata push karanna (main branch).
2. Repo eka **PRIVATE** nam: Settings > Actions walata yanna, hari. (Private repo ekata free minutes 2000/mas witharai — 24/7 ekata madi.)
   Repo eka **PUBLIC** nam (minutes unlimited): sessions danna *wenama PRIVATE repo ekak* hadanna, ekata
   `contents: read & write` thiyena token ekak (fine-grained PAT) hadala secrets walata danna:
   - `SESSION_REPO`      = `username/private-sessions-repo`
   - `SESSION_GH_TOKEN`  = token eka
3. (optional) Secrets: `MONGODB_URI`, `ADMIN_KEY`, `REACT_API_KEY`
4. Heroku/Railway eke thiyena bot eka OFF karanna (same session 2 thanaka run wenna ba).
5. Actions tab > "ZETA Bot 24/7" > Run workflow. Pahu push ekak gahuwath auto redeploy wenawa.
6. Bot eka connect una gaman owner number ekata WhatsApp eken pair/dashboard link eka enawa.
