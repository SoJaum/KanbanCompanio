// =========================================================
// 1. CONFIGURAÇÃO FIXA DO FIREBASE (CARREGAMENTO SEGURO)
// =========================================================
const firebaseConfig = {
    apiKey: "AIzaSyCyqqrqseASLA-9diZ8EgzIT0DKSFwL-s8",
    authDomain: "warhammer-e3ea0.firebaseapp.com",
    projectId: "warhammer-e3ea0",
    storageBucket: "warhammer-e3ea0.firebasestorage.app",
    messagingSenderId: "1079297489728",
    appId: "1:1079297489728:web:beee66110ad01c44a9d8a5"
};

let db = null;
let fbSdk = null;

// Ponte opcional para Firebase Realtime Database (calendario.js + ponte_dial.js)
let rtdbApp = null;
let rtdb = null;
let rtdbSdk = null;
let rtdbConnectedUrl = "";
let rtdbUnsubs = [];
let rtdbStatus = "disconnected"; // disconnected | connecting | connected | error
let rtdbStatusText = "Desconectado";
let rtdbSessions = {};
let rtdbCampaigns = {};
let rtdbVoiceNotes = {};
let lastDialVoiceCmdTs = 0;

// Carrega o Firebase dinamicamente para que window.app sempre inicialize
// imediatamente, mesmo se o aparelho estiver offline ou com rede lenta.
async function ensureFirebase() {
    if (db && fbSdk) return true;
    try {
        const [{ initializeApp }, firestoreMod] = await Promise.all([
            import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"),
            import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js")
        ]);
        const fbApp = initializeApp(firebaseConfig);
        db = firestoreMod.getFirestore(fbApp);
        fbSdk = firestoreMod;
        return true;
    } catch (err) {
        console.warn("Firebase SDK indisponível no momento:", err);
        return false;
    }
}

async function ensureRtdb(databaseURL) {
    if (!databaseURL) return false;
    try {
        const [{ initializeApp, deleteApp, getApps }, databaseMod] = await Promise.all([
            import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js"),
            import("https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js")
        ]);
        rtdbSdk = databaseMod;
        if (rtdb && rtdbConnectedUrl === databaseURL) return true;

        const existing = getApps().find(a => a.name === "arquivista-rtdb");
        if (existing) {
            await deleteApp(existing);
        }
        rtdbApp = initializeApp({ databaseURL }, "arquivista-rtdb");
        rtdb = databaseMod.getDatabase(rtdbApp, databaseURL);
        rtdbConnectedUrl = databaseURL;
        return true;
    } catch (err) {
        console.warn("Falha ao inicializar Firebase RTDB:", err);
        return false;
    }
}
