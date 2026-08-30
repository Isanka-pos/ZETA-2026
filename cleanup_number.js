// cleanup-number.js
// Meka ZETA-2026 bot ekage server eke (Railway/Heroku/VPS ekakedi, MongoDB ekata
// access thiyena tanaka) run karanna. Denna number ekata related okkoma data
// (Session, UserAuth, UserSettings, Newsletter trial channel) delete karanawa,
// eken passe e number ekata aye clean widihata bot ekak pair karanna puluwan.
//
// USE KARANA WIDIHA:
//   1) Meka file eka ("cleanup-number.js") bot ekage main folder ekata (config.js
//      thiyena tanatama) copy karanna.
//   2) Terminal eke:  node cleanup-number.js 94765480861
//      (94765480861 wenuwata oyage delete karanna one number eka danna)
//
// ⚠️ Meka run kalata passe UNDO karanna bahaa — balaporottu wena number ekama
// check karala thamai run karanna one.

const mongoose = require('mongoose');
const config = require('./config.js'); // config.js eken MONGODB_URI eka gannawa

const rawNumber = process.argv[2];
if (!rawNumber) {
    console.log('❌ Number eka danna: node cleanup-number.js 94765480861');
    process.exit(1);
}

const number = rawNumber.replace(/[^0-9]/g, ''); // + / spaces wage ewa ain karanawa
const sessionId = `dina_${number}`;
const jid = `${number}@s.whatsapp.net`;

const MONGODB_URI = process.env.MONGODB_URI || config.MONGODB_URI || '';
if (!MONGODB_URI) {
    console.log('❌ MONGODB_URI hoyaganna bari una (config.js / env eka check karanna).');
    process.exit(1);
}

// pair.js eke thiyena schema warpath ekama — collection name eka match wenna one
const Session = mongoose.models.Session || mongoose.model('Session', new mongoose.Schema({
    sessionId: String,
    data: Object
}));

const UserSettings = mongoose.models.UserSettings || mongoose.model('UserSettings', new mongoose.Schema({
    jid: { type: String, unique: true }
}, { strict: false }));

const Newsletter = mongoose.models.Newsletter || mongoose.model('Newsletter', new mongoose.Schema({
    jid: String,
    ownerNumber: String
}, { strict: false }));

const UserAuth = mongoose.models.UserAuth || mongoose.model('UserAuth', new mongoose.Schema({
    sessionId: String,
    number: String
}, { strict: false }));

(async () => {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('✅ MongoDB connect una.');
        console.log(`🧹 Number ${number} ekata related data hoyala delete karanawa...`);

        const sessionRes = await Session.deleteMany({ sessionId });
        console.log(`  - Session: ${sessionRes.deletedCount} deleted`);

        const userAuthRes = await UserAuth.deleteMany({ $or: [{ sessionId }, { number }] });
        console.log(`  - UserAuth: ${userAuthRes.deletedCount} deleted`);

        const settingsRes = await UserSettings.deleteMany({ jid });
        console.log(`  - UserSettings: ${settingsRes.deletedCount} deleted`);

        const newsletterRes = await Newsletter.deleteMany({ ownerNumber: number });
        console.log(`  - Newsletter (trial channel): ${newsletterRes.deletedCount} deleted`);

        console.log('✅ Okkoma database data ain karala ivarai. Dan me number eka aye pair karaganna puluwan (.pair command eken nathnam panel eken).');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err.message);
        process.exit(1);
    }
})();
