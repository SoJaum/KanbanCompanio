// =========================================================
// 2. CONSTANTES DE ARMAZENAMENTO, TEMAS E MÓDULOS
// =========================================================
const STORAGE_KEY = "kanban_hub_state_v2";
const SYNC_KEY_STORAGE = "kanban_hub_sync_key";
const SNAPSHOTS_KEY = "kanban_hub_snapshots";
const DEVICE_ID_KEY = "kanban_hub_device_id";
const RTDB_LOCAL_KEY = "kanban_hub_rtdb_permanent";
const ACCOUNTS_STORAGE_KEY = "kanban_hub_accounts_v1";
const ACTIVE_ACCOUNT_KEY = "kanban_hub_active_account_v1";
const REMEMBER_ACCOUNT_KEY = "kanban_hub_remember_v1";
const DEFAULT_SYNC_KEY = "Jp";
const DEFAULT_FIANCEE_SYNC_KEY = "Juba";
const DEFAULT_RTDB_URL = "https://arquivista-mobile-default-rtdb.firebaseio.com";
const MAX_SNAPSHOTS = 8;

const ACCOUNT_AVATARS = ["⚡", "🐧", "🌸", "🦊", "🎨", "📚", "🚀", "🌙", "☕", "🎮", "💼", "🌿", "✨"];

const DIFFICULTY_META = {
    easy:   { label: "Leve",   short: "🟢 Leve",   cls: "diff-easy",   cost: 1, mins: 15 },
    medium: { label: "Média",  short: "🟡 Média",  cls: "diff-medium", cost: 2, mins: 35 },
    hard:   { label: "Pesada", short: "🔴 Pesada", cls: "diff-hard",   cost: 3, mins: 60 }
};

// Utilitários básicos (IDs, escape HTML, datas e ID do dispositivo)
function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function esc(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatDateKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatTimeHHMM(ts) {
    if (!ts) return "--:--";
    return new Date(ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

let deviceId = localStorage.getItem(DEVICE_ID_KEY);
if (!deviceId) {
    deviceId = "dev_" + uid();
    try { localStorage.setItem(DEVICE_ID_KEY, deviceId); } catch {}
}

// =========================================================
// 2.5. SISTEMA DE CONTAS & ISOLAMENTO POR PERFIL
// =========================================================
function sanitizeSyncKey(raw) {
    return String(raw || "")
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

function loadSavedAccounts() {
    const urlParams = new URLSearchParams(window.location.search);
    const isGuestInvite = urlParams.has("novo") || urlParams.has("convidado");

    let legacySyncKey = (localStorage.getItem(SYNC_KEY_STORAGE) || DEFAULT_SYNC_KEY).trim() || DEFAULT_SYNC_KEY;
    if (legacySyncKey === "meu-hub-2026" || legacySyncKey === "juba" || legacySyncKey === "jp") {
        legacySyncKey = DEFAULT_SYNC_KEY;
        try { localStorage.setItem(SYNC_KEY_STORAGE, DEFAULT_SYNC_KEY); } catch {}
    }

    try {
        const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                let migrated = false;
                const normalized = parsed.map(a => {
                    const isJp = Boolean(a.isPrimaryJp || a.id === "acc_jp" || a.syncKey === DEFAULT_SYNC_KEY || a.syncKey === "meu-hub-2026");
                    const isFiancee = !isJp && (a.id === "acc_noiva" || a.syncKey === "noiva-hub-2026" || a.syncKey === "parceira-hub-2026");
                    let key = (a.syncKey || (isJp ? DEFAULT_SYNC_KEY : DEFAULT_FIANCEE_SYNC_KEY)).trim();
                    let name = a.name || (isJp ? "JP" : "Juba");
                    let avatar = a.avatar || (isJp ? "⚡" : "🐧");

                    if (isJp && (key === "meu-hub-2026" || key === "juba" || key === "jp")) {
                        key = DEFAULT_SYNC_KEY;
                        migrated = true;
                    }
                    if (isFiancee && (key === "noiva-hub-2026" || key === "parceira-hub-2026" || key === "juba")) {
                        key = DEFAULT_FIANCEE_SYNC_KEY;
                        migrated = true;
                    }
                    if (isFiancee && name === "Noiva") {
                        name = "Juba";
                        migrated = true;
                    }
                    return {
                        id: a.id || uid(),
                        name,
                        avatar,
                        color: a.color || (isJp ? "#7852ee" : "#0088e8"),
                        syncKey: key,
                        pin: String(a.pin || ""),
                        isPrimaryJp: isJp
                    };
                });
                if (migrated) saveAccountsList(normalized);
                return normalized;
            }
        }
    } catch {}

    // Quando alguém abre pelo link de convite (?novo=1), não pré-carrega suas contas pessoais
    if (isGuestInvite) {
        return [];
    }

    const defaults = [
        {
            id: "acc_jp",
            name: "JP",
            avatar: "⚡",
            color: "#7852ee",
            syncKey: legacySyncKey,
            pin: "",
            isPrimaryJp: true
        },
        {
            id: "acc_noiva",
            name: "Juba",
            avatar: "🐧",
            color: "#0088e8",
            syncKey: DEFAULT_FIANCEE_SYNC_KEY,
            pin: "",
            isPrimaryJp: false
        }
    ];
    saveAccountsList(defaults);
    return defaults;
}

function saveAccountsList(list) {
    try {
        localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(list));
    } catch {}
}

let accounts = loadSavedAccounts();
let currentAccount = null;
let pendingPinAccountId = null;

function getStorageKeysForAccount(acc) {
    const key = (acc?.syncKey || DEFAULT_SYNC_KEY).trim();
    // Mantém compatibilidade total com os dados já existentes da conta principal do JP
    if (acc?.isPrimaryJp) {
        return {
            stateKey: STORAGE_KEY,
            snapshotsKey: SNAPSHOTS_KEY,
            rtdbKey: RTDB_LOCAL_KEY
        };
    }
    return {
        stateKey: `${STORAGE_KEY}__${key}`,
        snapshotsKey: `${SNAPSHOTS_KEY}__${key}`,
        rtdbKey: `${RTDB_LOCAL_KEY}__${key}`
    };
}

function loadPermanentRtdbLocal(acc = currentAccount) {
    try {
        const { rtdbKey } = getStorageKeysForAccount(acc);
        const raw = localStorage.getItem(rtdbKey);
        if (raw) return JSON.parse(raw);
    } catch {}
    return null;
}

function savePermanentRtdbLocal(cfg, acc = currentAccount) {
    try {
        const { rtdbKey } = getStorageKeysForAccount(acc);
        localStorage.setItem(rtdbKey, JSON.stringify(cfg));
    } catch {}
}

const PROJECT_COLORS = [
    { name: "Roxo",      hex: "#7852ee" },
    { name: "Carmesim",  hex: "#e11d48" },
    { name: "Esmeralda", hex: "#10b981" },
    { name: "Âmbar",     hex: "#f59e0b" },
    { name: "Ciano",     hex: "#06b6d4" },
    { name: "Azul",      hex: "#3b82f6" },
    { name: "Rosa",      hex: "#ec4899" },
    { name: "Laranja",   hex: "#f97316" },
    { name: "Lima",      hex: "#84cc16" },
    { name: "Índigo",    hex: "#6366f1" }
];

const THEMES = [
    { id: "obsidian",   name: "Obsidian",             tag: "Clássico",    desc: "Escuro roxo pontilhado",          bg: "#1e1e1e", panel: "#252525", accent: "#7852ee", text: "#e6e7eb", border: "1px solid #34343a", radius: "10px", shadow: "0 3px 10px rgba(0,0,0,0.3)", font: "'Inter', sans-serif", meta: "#1e1e1e" },
    { id: "clubpenguin",name: "Club Penguin",         tag: "🐧 Ilha",     desc: "Neve, gelo azul & botões retrô",  bg: "#d8f1ff", panel: "#ffffff", accent: "#0088e8", text: "#0c2d4d", border: "2px solid #0077cc", radius: "16px", shadow: "0 4px 0 rgba(0,119,204,0.28)", font: "'Fredoka', sans-serif", meta: "#0088e8" },
    { id: "rpg",        name: "Mesa de RPG",          tag: "Fantasia",    desc: "Taverna escura, ouro & carmesim", bg: "#14100d", panel: "#1f1914", accent: "#b8292f", text: "#e0b45c", border: "2px ridge #c89b3c", radius: "6px",  shadow: "0 4px 12px rgba(0,0,0,0.6)", font: "'Cinzel', serif", meta: "#14100d" },
    { id: "scroll",     name: "Elder Scroll",         tag: "Rúnico",      desc: "Pedra escura & pergaminho ouro",  bg: "#121316", panel: "#1c1d21", accent: "#d4af37", text: "#f0d06b", border: "3px double #d4af37", radius: "2px", shadow: "0 4px 12px rgba(0,0,0,0.6)", font: "'Cinzel', serif", meta: "#121316" },
    { id: "subnautica", name: "Subnautica PDA",       tag: "Alterra",     desc: "Abismo oceânico & HUD ciano",     bg: "#041320", panel: "#082035", accent: "#00d9ff", text: "#5eeeff", border: "1px solid #00d9ff", radius: "12px", shadow: "0 0 12px rgba(0,217,255,0.3)", font: "'Space Grotesk', sans-serif", meta: "#041320" },
    { id: "warhammer",  name: "Warhammer 40K",        tag: "Cogitator",   desc: "Grimdark aço, latão & carmesim",  bg: "#11100f", panel: "#1b1917", accent: "#c89b3c", text: "#e6bd63", border: "2px solid #c89b3c", radius: "2px",  shadow: "0 4px 12px rgba(158,27,27,0.4)", font: "'Cinzel', serif", meta: "#11100f" },
    { id: "omnitrix",   name: "Omnitrix OS",          tag: "Alien Tech",  desc: "Preto núcleo & verde radioativo", bg: "#060907", panel: "#101612", accent: "#39ff14", text: "#6bff4f", border: "2px solid #39ff14", radius: "10px", shadow: "0 0 14px rgba(57,255,20,0.35)", font: "'Space Grotesk', sans-serif", meta: "#060907" },
    { id: "radio_retro",name: "Rádio Valvulado",      tag: "Dial AM/FM",  desc: "Madeira escura & brilho âmbar",   bg: "#1a130e", panel: "#261c15", accent: "#ff9e2c", text: "#ffbe6b", border: "2px solid #ff9e2c", radius: "10px", shadow: "0 0 12px rgba(255,158,44,0.3)", font: "'VT323', monospace", meta: "#1a130e" },
    { id: "cyberpunk",  name: "Night City 2077",      tag: "Cyberpunk",   desc: "Amarelo cyber, ciano & neon red", bg: "#0b0a10", panel: "#14121d", accent: "#fcee0a", text: "#00f0ff", border: "1.5px solid #fcee0a", radius: "2px", shadow: "3px 3px 0px #ff003c", font: "'Space Grotesk', sans-serif", meta: "#0b0a10" },
    { id: "vault",      name: "Vault-Tec",            tag: "Retrô-Fut.",  desc: "Azul bunker & amarelo industrial",bg: "#0b1b30", panel: "#122947", accent: "#facc15", text: "#fde047", border: "2px solid #facc15", radius: "6px",  shadow: "0 4px 12px rgba(0,0,0,0.45)", font: "'Space Grotesk', sans-serif", meta: "#0b1b30" },
    { id: "vinho",      name: "Vinho Noturno",        tag: "Serifado",    desc: "Neo-noir carmesim e ouro Cinzel", bg: "#11080c", panel: "#1b0e14", accent: "#d11a48", text: "#e2b46d", border: "1px solid #6e2a45", radius: "6px",  shadow: "0 3px 12px rgba(209,26,72,0.28)", font: "'Cinzel', serif", meta: "#11080c" },
    { id: "crt",        name: "Terminal CRT",         tag: "Scanlines",   desc: "Fósforo verde mono + scanlines",  bg: "#050b07", panel: "#09140d", accent: "#00ff66", text: "#00ff66", border: "1px solid #00cc52", radius: "0px",  shadow: "0 0 10px rgba(0,255,102,0.3)", font: "'VT323', monospace", meta: "#050b07" },
    { id: "nord",       name: "Abismo Nord",          tag: "Suave",       desc: "Azul-ardósia com cantos 16px",    bg: "#2e3440", panel: "#3b4252", accent: "#88c0d0", text: "#eceff4", border: "1px solid rgba(136,192,208,0.3)", radius: "14px", shadow: "0 4px 12px rgba(0,0,0,0.25)", font: "'Inter', sans-serif", meta: "#2e3440" },
    { id: "ambar",      name: "Âmbar Industrial",     tag: "Industrial",  desc: "Sci-fi aço, âmbar e bordas 2px",  bg: "#171511", panel: "#211e18", accent: "#f59e0b", text: "#fbbf24", border: "2px solid #6b5d47", radius: "2px",  shadow: "0 3px 10px rgba(0,0,0,0.45)", font: "'Space Grotesk', sans-serif", meta: "#171511" },
    { id: "claro",      name: "Papel Claro",          tag: "Claro",       desc: "Superfícies brancas e índigo",    bg: "#f5f6f8", panel: "#ffffff", accent: "#5b46e8", text: "#18181b", border: "1px solid #dce0e8", radius: "10px", shadow: "0 3px 10px rgba(0,0,0,0.08)", font: "'Inter', sans-serif", meta: "#f5f6f8" },
    { id: "grimorio",   name: "Grimório / Pergaminho",tag: "Pergaminho",  desc: "Caderno sépia, lacre e Crimson",  bg: "#f2e8d5", panel: "#fbf5e9", accent: "#9e2a2b", text: "#2c1e16", border: "3px double #cbb894", radius: "4px", shadow: "0 3px 8px rgba(44,30,22,0.14)", font: "'Crimson Pro', serif", meta: "#f2e8d5" },
    { id: "synthwave",  name: "Cyber Synthwave",      tag: "Neon Grid",   desc: "Noite neon magenta & ciano",      bg: "#0d051a", panel: "#160a2b", accent: "#ff2a85", text: "#00f0ff", border: "1px solid #ff2a85", radius: "8px",  shadow: "0 0 12px rgba(255,42,133,0.4)", font: "'Space Grotesk', sans-serif", meta: "#0d051a" },
    { id: "blueprint",  name: "Blueprint CAD",        tag: "Cantos Retos",desc: "Planta azul prussiano milimetr.", bg: "#0a1d37", panel: "#0f294d", accent: "#38bdf8", text: "#e6f6ff", border: "1px solid #38bdf8", radius: "2px",  shadow: "0 3px 10px rgba(2,12,27,0.45)", font: "'JetBrains Mono', monospace", meta: "#0a1d37" },
    { id: "matcha",     name: "Bosque Matcha",        tag: "Orgânico",    desc: "Floresta calma e cantos 18px",    bg: "#101a14", panel: "#17251d", accent: "#74c69d", text: "#e8f3e8", border: "1px solid #467359", radius: "16px", shadow: "0 4px 14px rgba(0,0,0,0.3)", font: "'Inter', sans-serif", meta: "#101a14" },
    { id: "brutalista", name: "Neo-Brutalismo",       tag: "Brutalista",  desc: "Bordas pretas e sombra dura",     bg: "#fffdf2", panel: "#ffffff", accent: "#ff521b", text: "#111111", border: "2px solid #111111", radius: "2px",  shadow: "4px 4px 0px #111111", font: "'Space Grotesk', sans-serif", meta: "#fffdf2" },
    { id: "eink",       name: "Mangá E-Ink",          tag: "E-Ink",       desc: "Preto e branco puro estilo HQ",   bg: "#ffffff", panel: "#ffffff", accent: "#000000", text: "#000000", border: "1.5px solid #000000", radius: "2px", shadow: "none", font: "'Crimson Pro', serif", meta: "#ffffff" }
];

const MODULES = [
    {
        id: "kanban", label: "Kanban", fullTitle: "Quadro Kanban", subtitle: "Índice digital dos seus post-its físicos",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>`
    },
    {
        id: "energy", label: "Energia", fullTitle: "Energia & Hoje", subtitle: "Organize o que dá pra fazer conforme sua bateria",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>`
    },
    {
        id: "radio", label: "Rádio", fullTitle: "Rádio YouTube", subtitle: "Playlists do YouTube tocando em loop contínuo",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"></path></svg>`
    },
    {
        id: "pomodoro", label: "Pomodoro", fullTitle: "Pomodoro", subtitle: "Ciclos de foco, pausas e vínculo com o Kanban",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`
    },
    {
        id: "ideas", label: "Ideias", fullTitle: "Ideias Aleatórias", subtitle: "Capture rápido e transforme em post-it",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"></path></svg>`
    },
    {
        id: "voice", label: "Voz", fullTitle: "Notas de Voz", subtitle: "Transcrição por microfone & Diário Soul Dial (.TXT)",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"></path></svg>`
    },
    {
        id: "links", label: "Links", fullTitle: "Links & Redes", subtitle: "Salve vídeos do TikTok, Reels, YouTube e X",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path></svg>`
    },
    {
        id: "lists", label: "Listas", fullTitle: "Listas & Checklists", subtitle: "Mercado, xerox da faculdade e checklists rápidos",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"></path></svg>`
    },
    {
        id: "projects", label: "Projetos", fullTitle: "Projetos Ativos", subtitle: "Roadmaps, prioridades e progresso",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>`
    },
    {
        id: "calendar", label: "Agenda", fullTitle: "Calendário", subtitle: "Compromissos pessoais & Agenda RPG em tempo real",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>`
    },
    {
        id: "readings", label: "Leituras", fullTitle: "Leituras", subtitle: "Livros, mangás, webtoons e HQs em lançamento",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>`
    },
    {
        id: "boardgames", label: "Jogos", fullTitle: "Boardgames", subtitle: "Prateleira de jogos, placar, lugares e dado da vez",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3" stroke-width="2"></rect><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"></circle><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"></circle><circle cx="12" cy="12" r="1.2" fill="currentColor"></circle><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"></circle><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"></circle></svg>`
    },
    {
        id: "plan2027", label: "2027", fullTitle: "Planos 2027", subtitle: "Visão do ano, metas por trimestre, hábitos e revisões mensais",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke-width="2"></circle><circle cx="12" cy="12" r="5" stroke-width="2"></circle><circle cx="12" cy="12" r="1.5" fill="currentColor"></circle></svg>`
    },
    {
        id: "inventory", label: "Mochila", fullTitle: "Inventário & Mochila", subtitle: "Itens por categoria e checklist automático do que levar",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path></svg>`
    },
    {
        id: "videos", label: "Vídeos", fullTitle: "Estúdio de Vídeos", subtitle: "Ideias para YouTube, TikTok, séries e editor de roteiros",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>`
    },
    {
        id: "commissions", label: "Encomendas", fullTitle: "Encomendas", subtitle: "Fila de pedidos, pagamentos e etapas do processo",
        icon: `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>`
    }
];
