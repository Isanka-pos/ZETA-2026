// movie-apis.js
// ═══════════════════════════════════════════════════════════════════════
//  🎬 MOVIE PLUGINS — API BASE URL + API KEY okkoma methana (wenama file ekak)
// ═══════════════════════════════════════════════════════════════════════
//  Plugin walata base url / key hardcode karanna epa — okkoma methanin gannawa.
//  Wenas karanna:
//    1) Meh file eke default eka wenas karanna, NATHNAM (hodai)
//    2) Heroku → Settings → Config Vars walata env var ekak danna
//       (env var eka thiyenawanam e eka default eka override karanawa).
//
//  ⚠️ Keys GitHub/zip eka ekka yanawanam, env vars walata damma methana default
//     eka empty ("") karanna. (Key nathnam plugin eka wada karanne na.)
// ═══════════════════════════════════════════════════════════════════════

const env = process.env;

module.exports = {
    // ── Zanta (api.zanta-mini.store) — ACD-MOVIE, ZSUB, fakef_sinhalasub_llama ──
    ZANTA_BASE:   env.ZANTA_API_BASE   || "https://api.zanta-mini.store",
    ZANTA_KEY:    env.ZANTA_API_KEY    || "zan_w8lSd1pK_t79f2pa52p",   // ACD-MOVIE, ZSUB
    ZANTA_KEY_2:  env.ZANTA_API_KEY_2  || "zan_FLUs8y9T_fcz7cgi12p",   // fakef_sinhalasub_llama

    // ── Chamindu (api.chamindu.site) — SINHALA-SUB, CINESUBZ, HELATV ──
    // BASE eka "/api/v1/movies" dakwa; plugin eka eka passe /sinhalasub, /cinesubz, /helaflix/tv ekathu karanawa
    CHAMINDU_BASE: env.CHAMINDU_API_BASE || "https://api.chamindu.site/api/v1/movies",
    CHAMINDU_KEY:  env.CHAMINDU_API_KEY  || "chama_api_3daf60150f2638c85758346a13162706",

    // ── Vajira Official (vajira-official-apis.vercel.app) — DCT-SINHALASUB (cinesubz2) ──
    VAJIRA_BASE:  env.VAJIRA_API_BASE  || "https://vajira-official-apis.vercel.app",
    VAJIRA_KEY:   env.VAJIRA_API_KEY   || "vajira-VajiraOfficial2003",

    // ── VajiraOFC (vajiraofc-apis.vercel.app) — thenkiri ──
    VAJIRAOFC_BASE: env.VAJIRAOFC_API_BASE || "https://vajiraofc-apis.vercel.app",
    VAJIRAOFC_KEY:  env.VAJIRAOFC_API_KEY  || "hashimdtech@gmail.com:vajira-97489",

    // ── Laksidu (minibot.laksidu.site) — SINHALASUB ──
    LAKSIDU_BASE: env.LAKSIDU_API_BASE || "https://minibot.laksidu.site",
    LAKSIDU_KEY:  env.LAKSIDU_API_KEY  || "lakiya_f42cceedcc492a07cc1135b7db5f3c8da57bc3a1d992fdd55c91d6ef03b2c07e",

    // ── Flixora (movieweb heroku app) — FLIXORA (key nathi) ──
    FLIXORA_BASE: env.FLIXORA_API_BASE || "https://movieweb-4ac961e309c6.herokuapp.com",
};
