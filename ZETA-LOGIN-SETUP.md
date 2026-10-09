# ZETA login (register + WhatsApp code) setup

Everything is in config.js. No env variables needed.

1. Hashu site (https://hashu-verefy-sites-production.up.railway.app): sign in, open /start (or /otp), copy the API key (otp_live_...).
   - In /otp set Brand name = ZETA MD (so the WhatsApp message says ZETA MD).
   - In /otp-admin: account approved + has credits (1 credit per code).
   - At least one WhatsApp bot must be online on the Hashu server (/link). That bot sends the codes.
2. config.js (top of the file): paste the key into  HASHU_OTP_KEY: "otp_live_..."
   SESSION_SECRET is already filled with a random value. LOCK_NUMBER: true means users can only link the number they verified (false = any number).
3. Redeploy. Log must show: [zeta-auth] ready ... API key set.
   If codes do not arrive the log shows "[zeta-auth] OTP server said: <reason>".
