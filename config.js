module.exports = {
    // ── ZETA LOGIN (WhatsApp code verification through your HASHU OTP server) ──
    // HASHU_OTP_KEY: open the Hashu site > /start (or /otp) > copy the API key (otp_live_...) and paste it here.
    HASHU_OTP_KEY: "otp_live_63b529e0a16e68b26cd846dd81f61aecff012a38f1202275",
    HASHU_OTP_URL: "https://hashu-verefy-sites-production.up.railway.app",
    // Long random text. Keeps users signed in after a redeploy. Do not share it.
    SESSION_SECRET: "9741872c716911cee4aff5b433ad478279e55d5581d13d0e83712b444b3a45d2",
    // true = a signed-in user can only link the WhatsApp number they verified. false = any number.
    LOCK_NUMBER: true,

    PREFIX: ".",
    AUTO_READ_STATUS: true,
    AUTO_REACT: false,

    // Pairing code eka ".../pair" walin ganna gaman "DNUZ...." wage random
    // eka nathuwa, methana danna 8-character code ekama ellenne (dnuzi/baileys
    // eke custom pairing code feature eka). EXACTLY 8 characters ona —
    // wenas nam requestPairingCode() eken error eyi. Uppercase letters/numbers
    // witharak use karanna (WhatsApp app eke type karanna one nisa).
    CUSTOM_PAIRING_CODE: "ZETAMINI",

    // Default bot name eka - settings walin wenas karanna puluwan, ehema
    // wenas nokaruwoth me default eka thamai hama command ekakama pennanne.
    BOT_NAME: "ZETA-MD-MINI-V7",

    // Bot owner ge personal WhatsApp number eka (country code samaga, + / spaces nathuwa,
    // uda: "94711234567"). Meka danna owner commands walata full access denna, saha
    // owner number eken ena messages walata group/DM දෙකේම 100% auto-react wenna.
    // Oyage number eka danne methanata — meka danna number ekata *hama bot session
    // ekakatama* (deploy karapu okkoma numbers walata) full owner command access
    // + guaranteed 👨‍💻 react ekk ලැබෙනවා.
    OWNER_NUMBER: "94765480861",

    // ⚠️ IMPORTANT: WhatsApp aluth accounts walata group/community messages walin
    // sender eka evann "@lid" (Linked ID) widihatai enne, phone number ekak nemei.
    // Eka nisama "isOwner" check eka podi welawaka fail wela, owner commands
    // (bot remove karanawa wage) wada karanne na. Meka fix karanna, oyage LID
    // eka methanata danna:
    //   1) Bot ekata ".getlid" kiyala evanna (nathnam WhatsApp > Settings > oyage
    //      profile ekේ ID eka check karanna), output eka number widihata enawa.
    //   2) E number eka (@lid kොටස ain karala) methanata danna, e.g. "275441403342909"
    // Danne nathnam empty widihata thiyanna puluwan, ethakota phone-number check eka
    // witharai wenne (agee ithin bot remove wage owner commands samahara welavata
    // fail wenna puluwan).
    OWNER_LID: "71777963270259",

    NEWSLETTER_JID: "120363410770961681@newsletter",
    AUTO_TYPING: true,
    REACT_EMOJIS: ['❤','💕','😻','🧡','💛','💚','💙','💜','🎉','👋'],
    // Owner ge message ekakට react karanna use wena emoji eka (👨‍💻 = "owner" badge widihata)
    OWNER_REACT_EMOJI: "👨‍💻",

    // ⚠️ Oyage decision eken methana hardcode kala (Railway Variables use karanne na
    // widiyata). Meka danna one: aye methana thibba eka mokuth GitHub ekata push
    // unoth, wena kenekuta zip eka evva unoth — meka wisin database password eka
    // aye leak wenna puluwan. process.env eken denna nam eka override wela wada karai.
    MONGODB_URI: process.env.MONGODB_URI || "mongodb+srv://isankamalith00_db_user:qswj4SS61UmDpq0s@cluster0.rhp8xrl.mongodb.net/?appName=Cluster0",

    // ⚠️ Wenama Mongo Atlas cluster ekක් — number ekak ekwara pair unahama methanata
    // save wela, ayeth e number ekama pair karanna giyoth block karanna use wenne.
    // Atlas eke aluth cluster ekk hadala, e connection string eka methanata danna
    // (nathnam Railway/Heroku Variables walata SECOND_MONGODB_URI widihata danna).
    SECOND_MONGODB_URI: process.env.SECOND_MONGODB_URI || "",

    // Railway eke deployed app eke public URL eka (adminpanel/mypanel link WhatsApp
    // ekata evanna use wenne meka). Railway > Settings > Networking ekේ penena domain eka
    // https:// samaga methana danna (e.g. "https://dct-md-production.up.railway.app")
    PANEL_BASE_URL: process.env.PANEL_BASE_URL || "https://zeta-mini-01-5c0ab02127ca.herokuapp.com/mypanel.html",

    // /dashboard access karanna one password eka.
    ADMIN_KEY: process.env.ADMIN_KEY || "Isanka#000",

    // Heroku eke deployed app eke ROOT public URL eka (PANEL_BASE_URL eken /mypanel.html
    // wage path ekak nathuwa, host eka witharak). Meka self-ping (keepAliveServer) eka
    // Heroku router eka handapu "real" traffic widiyata evanna use wenne — eka wenama
    // eco dyno eka 30min traffic naethi welawaka sleep wenawa nawathinne me nisai.
    // Nathnam Heroku Config Vars walata APP_URL widiyata danna.
    APP_URL: process.env.APP_URL || "https://zeta-mini-01-5c0ab02127ca.herokuapp.com"
};
