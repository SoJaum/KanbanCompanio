function createDefaultVideosSeed(isPrimaryJp = true) {
    if (!isPrimaryJp) {
        return { series: [], items: [] };
    }
    return {
        series: [
            { id: "ser_gm", name: "Como Mestrar do Zero", platform: "tiktok", color: "#06b6d4", desc: "Série curta ensinando passo a passo como começar a mestrar RPG." },
            { id: "ser_rev", name: "Reviews & Histórias de RPG", platform: "youtube", color: "#ef4444", desc: "Vídeos longos de análise de sistemas, livros e histórias marcantes." }
        ],
        items: [
            {
                id: "vid_ex1",
                title: "Exemplo: O que vai dentro da minha maleta de Mestre",
                platform: "youtube",
                status: "scripting",
                seriesId: "ser_rev",
                episode: 1,
                thumbIdea: "Maleta aberta na mesa + seta apontando para os dados",
                hook: "Você não precisa gastar uma fortuna para montar um kit de mestre completo.",
                tags: ["rpg", "maleta", "dicas"],
                script: "1. Introdução rápida mostrando a maleta fechada\n2. Compartimento de dados, fichas e marcadores\n3. Escudo do mestre e itens improvisados\n4. Resumo do que realmente faz diferença na mesa",
                cta: "Comenta aí o que nunca falta na sua mochila de RPG!",
                prodNotes: "Gravar plano superior (top-down) na mesa com boa iluminação.",
                createdAt: Date.now() - 2000,
                updatedAt: Date.now() - 2000
            }
        ]
    };
}

function normalizeVideosState(rawV, isPrimaryJp = true) {
    const base = createDefaultVideosSeed(isPrimaryJp);
    if (!rawV || typeof rawV !== "object") return base;
    const validPlats = ["youtube", "shorts", "tiktok", "reels"];
    const validSts = ["idea", "scripting", "filming", "editing", "published"];

    const series = Array.isArray(rawV.series) ? rawV.series.map(s => ({
        id: s.id || uid(),
        name: String(s.name || "Série"),
        platform: validPlats.includes(s.platform) ? s.platform : "youtube",
        color: /^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color : "#ef4444",
        desc: String(s.desc || "")
    })) : [];

    const seriesIds = new Set(series.map(s => s.id));
    const items = Array.isArray(rawV.items) ? rawV.items.map(v => ({
        id: v.id || uid(),
        title: String(v.title || "Ideia de Vídeo"),
        platform: validPlats.includes(v.platform) ? v.platform : "youtube",
        status: validSts.includes(v.status) ? v.status : "idea",
        seriesId: seriesIds.has(v.seriesId) ? v.seriesId : "",
        episode: Math.max(0, parseInt(v.episode, 10) || 0),
        thumbIdea: String(v.thumbIdea || ""),
        hook: String(v.hook || ""),
        tags: Array.isArray(v.tags) ? v.tags.map(t => String(t).trim()).filter(Boolean) : [],
        script: String(v.script || ""),
        cta: String(v.cta || ""),
        prodNotes: String(v.prodNotes || ""),
        createdAt: typeof v.createdAt === "number" ? v.createdAt : Date.now(),
        updatedAt: typeof v.updatedAt === "number" ? v.updatedAt : Date.now()
    })) : [];

    return { series, items };
}

function createDefaultCommissionsSeed(isPrimaryJp = true) {
    if (!isPrimaryJp) return [];
    return [
        {
            id: "comm_ex1",
            title: "Exemplo: Maleta do Mestre Personalizada",
            client: "Cliente Exemplo",
            contact: "@cliente",
            category: "Maleta RPG",
            status: "producing",
            price: 180,
            deposit: 90,
            payStatus: "deposit",
            deadline: "",
            notes: "Edite ou apague este exemplo e cadastre suas encomendas reais.",
            steps: [
                { id: "cs_1", text: "Briefing e orçamento aprovados", done: true },
                { id: "cs_2", text: "Sinal / pagamento confirmado", done: true },
                { id: "cs_3", text: "Separação de materiais / divisórias", done: false },
                { id: "cs_4", text: "Montagem e acabamento", done: false },
                { id: "cs_5", text: "Foto final p/ cliente e entrega", done: false }
            ],
            createdAt: Date.now()
        }
    ];
}

function normalizeCommissionsState(rawC, isPrimaryJp = true) {
    if (!Array.isArray(rawC)) return createDefaultCommissionsSeed(isPrimaryJp);
    const validSt = ["quote", "producing", "finishing", "ready", "delivered"];
    const validPay = ["pending", "deposit", "paid"];
    return rawC.map(c => ({
        id: c.id || uid(),
        title: String(c.title || "Encomenda"),
        client: String(c.client || "Cliente"),
        contact: String(c.contact || ""),
        category: String(c.category || ""),
        status: validSt.includes(c.status) ? c.status : "quote",
        price: Math.max(0, Number(c.price) || 0),
        deposit: Math.max(0, Number(c.deposit) || 0),
        payStatus: validPay.includes(c.payStatus) ? c.payStatus : "pending",
        deadline: /^\d{4}-\d{2}-\d{2}$/.test(String(c.deadline || "")) ? String(c.deadline) : "",
        notes: String(c.notes || ""),
        steps: Array.isArray(c.steps) ? c.steps.map(sp => ({
            id: sp.id || uid(),
            text: String(sp.text || ""),
            done: Boolean(sp.done)
        })).filter(sp => sp.text) : [],
        createdAt: typeof c.createdAt === "number" ? c.createdAt : Date.now()
    }));
}

function createDefaultInventorySeed(isPrimaryJp = true) {
    const categories = [
        { id: "cat_rpg",    name: "Mestrar RPG",    icon: "🎲", color: "#e11d48" },
        { id: "cat_edc",    name: "Dia a Dia",      icon: "🎒", color: "#7852ee" },
        { id: "cat_tech",   name: "Tech & Cabos",   icon: "💻", color: "#0ea5e9" },
        { id: "cat_facul",  name: "Faculdade",      icon: "🎓", color: "#f59e0b" },
        { id: "cat_treino", name: "Treino / Saúde", icon: "🏋️", color: "#10b981" },
        { id: "cat_viagem", name: "Viagem / Evento",icon: "✈️", color: "#ec4899" },
        { id: "cat_outros", name: "Outros",         icon: "📦", color: "#71717a" }
    ];

    const kits = [
        { id: "kit_rpg_gm", name: "Vou Mestrar RPG", icon: "🎲", color: "#e11d48", active: true },
        { id: "kit_edc",    name: "Dia a Dia",       icon: "🎒", color: "#7852ee", active: false },
        { id: "kit_facul",  name: "Faculdade",       icon: "🎓", color: "#f59e0b", active: false },
        { id: "kit_treino", name: "Treino",          icon: "🏋️", color: "#10b981", active: false },
        { id: "kit_evento", name: "Evento / Viagem", icon: "✈️", color: "#0ea5e9", active: false }
    ];

    const items = isPrimaryJp ? [
        { id: "inv_1",  name: "Maleta de RPG (dados, marcadores e fichas)", category: "cat_rpg",    qty: 1, location: "Maleta", note: "Conferir conjunto completo de dados", kits: ["kit_rpg_gm", "kit_evento"], packed: false },
        { id: "inv_2",  name: "Livro de regras da campanha",                category: "cat_rpg",    qty: 1, location: "Bolsa",  note: "Pegar o sistema da sessão do dia", kits: ["kit_rpg_gm"], packed: false },
        { id: "inv_3",  name: "Escudo do Mestre / Apoio",                   category: "cat_rpg",    qty: 1, location: "Maleta", note: "", kits: ["kit_rpg_gm", "kit_evento"], packed: false },
        { id: "inv_4",  name: "Fichário A5 + folhas e anotações",           category: "cat_edc",    qty: 1, location: "Bolsa",  note: "", kits: ["kit_rpg_gm", "kit_edc", "kit_facul"], packed: false },
        { id: "inv_5",  name: "Estojo de canetas / lápis",                  category: "cat_edc",    qty: 1, location: "Bolsa",  note: "", kits: ["kit_rpg_gm", "kit_edc", "kit_facul"], packed: false },
        { id: "inv_6",  name: "Fone de ouvido Bluetooth",                   category: "cat_tech",   qty: 1, location: "Bolsa",  note: "Checar bateria antes de sair", kits: ["kit_edc", "kit_facul", "kit_treino", "kit_evento"], packed: false },
        { id: "inv_7",  name: "Carregador + cabos + powerbank",             category: "cat_tech",   qty: 1, location: "Bolsa",  note: "", kits: ["kit_rpg_gm", "kit_edc", "kit_facul", "kit_evento"], packed: false },
        { id: "inv_8",  name: "Notebook / Tablet (se precisar de escudo ou VTT)", category: "cat_tech", qty: 1, location: "Mesa", note: "", kits: ["kit_rpg_gm", "kit_facul"], packed: false },
        { id: "inv_9",  name: "Garrafa d'água",                             category: "cat_treino", qty: 1, location: "Cozinha", note: "", kits: ["kit_rpg_gm", "kit_edc", "kit_facul", "kit_treino"], packed: false },
        { id: "inv_10", name: "Roupa / luva / toalha de treino",            category: "cat_treino", qty: 1, location: "Guarda-roupa", note: "", kits: ["kit_treino"], packed: false }
    ] : [
        { id: "inv_w1", name: "Carteira, documentos e chaves",              category: "cat_edc",    qty: 1, location: "Bolsa",  note: "", kits: ["kit_edc", "kit_evento"], packed: false },
        { id: "inv_w2", name: "Carregador + fone de ouvido",                category: "cat_tech",   qty: 1, location: "Bolsa",  note: "", kits: ["kit_edc", "kit_evento"], packed: false },
        { id: "inv_w3", name: "Garrafa d'água",                             category: "cat_treino", qty: 1, location: "Cozinha", note: "", kits: ["kit_edc", "kit_treino"], packed: false }
    ];

    return { categories, kits, items };
}

function normalizeInventoryState(rawInv, isPrimaryJp = true) {
    const base = createDefaultInventorySeed(isPrimaryJp);
    if (!rawInv || typeof rawInv !== "object") return base;

    const categories = Array.isArray(rawInv.categories) && rawInv.categories.length > 0
        ? rawInv.categories.map(c => ({
            id: c.id || uid(),
            name: String(c.name || "Categoria"),
            icon: String(c.icon || "📦"),
            color: /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : "#7852ee"
        }))
        : base.categories;

    const kits = Array.isArray(rawInv.kits) && rawInv.kits.length > 0
        ? rawInv.kits.map(k => ({
            id: k.id || uid(),
            name: String(k.name || "Situação"),
            icon: String(k.icon || "🎒"),
            color: /^#[0-9a-f]{6}$/i.test(k.color || "") ? k.color : "#7852ee",
            active: Boolean(k.active)
        }))
        : base.kits;

    const catIds = new Set(categories.map(c => c.id));
    const kitIds = new Set(kits.map(k => k.id));

    const items = Array.isArray(rawInv.items) ? rawInv.items.map(it => ({
        id: it.id || uid(),
        name: String(it.name || "Item"),
        category: catIds.has(it.category) ? it.category : (categories[0]?.id || "cat_outros"),
        qty: Math.max(1, parseInt(it.qty, 10) || 1),
        location: String(it.location || ""),
        note: String(it.note || ""),
        kits: Array.isArray(it.kits) ? it.kits.filter(kid => kitIds.has(kid)) : [],
        packed: Boolean(it.packed)
    })) : [];

    return { categories, kits, items };
}

function createDefaultPlan2027Seed() {
    return {
        yearWord: "Ano de Consolidação & Lançamento",
        mantra: "Menos dispersão, mais consistência: terminar o que importa e aproveitar o processo.",
        pillars: [
            "Avançar e lançar projetos autorais",
            "Manter saúde, treino e rotina equilibrados",
            "Organizar finanças e viver boas experiências"
        ],
        goals: [
            {
                id: "g27_ex1",
                title: "Exemplo: Fechar e publicar um marco importante no 1º trimestre",
                area: "carreira",
                quarter: "Q1",
                status: "planned",
                progress: 0,
                notes: "Edite ou apague este exemplo e cadastre suas metas reais para 2027.",
                milestones: [
                    { id: "ms_ex1", text: "Definir escopo enxuto da entrega", done: false },
                    { id: "ms_ex2", text: "Concluir versão testável", done: false },
                    { id: "ms_ex3", text: "Publicar e celebrar", done: false }
                ],
                createdAt: Date.now()
            }
        ],
        habits: [
            { id: "h27_ex1", title: "Treinar / Exercício físico", area: "saude", targetPerWeek: 3, checks: [false, false, false, false, false, false, false] }
        ],
        bucketList: [
            { id: "b27_ex1", text: "Planejar uma viagem especial em 2027", category: "✈️ Viagem / Passeio", done: false }
        ],
        monthlyReviews: {}
    };
}

function normalizePlan2027State(rawP) {
    const base = createDefaultPlan2027Seed();
    if (!rawP || typeof rawP !== "object") return base;
    const validAreas = ["carreira", "estudos", "saude", "financas", "relacionamento", "pessoal"];
    const validQuarters = ["Q1", "Q2", "Q3", "Q4", "YEAR"];
    const validStatuses = ["planned", "doing", "done", "paused"];

    const pillarsRaw = Array.isArray(rawP.pillars) ? rawP.pillars : base.pillars;
    const pillars = [
        String(pillarsRaw[0] ?? ""),
        String(pillarsRaw[1] ?? ""),
        String(pillarsRaw[2] ?? "")
    ];

    const goals = Array.isArray(rawP.goals) ? rawP.goals.map(g => {
        const milestones = Array.isArray(g.milestones) ? g.milestones.map(ms => ({
            id: ms.id || uid(),
            text: String(ms.text || ""),
            done: Boolean(ms.done)
        })).filter(ms => ms.text) : [];
        const status = validStatuses.includes(g.status) ? g.status : "planned";
        let progress = Math.max(0, Math.min(100, parseInt(g.progress, 10) || 0));
        if (milestones.length > 0) {
            const doneCnt = milestones.filter(m => m.done).length;
            progress = Math.round((doneCnt / milestones.length) * 100);
        } else if (status === "done") {
            progress = 100;
        }
        return {
            id: g.id || uid(),
            title: String(g.title || "Meta 2027"),
            area: validAreas.includes(g.area) ? g.area : "carreira",
            quarter: validQuarters.includes(g.quarter) ? g.quarter : "Q1",
            status,
            progress,
            dueDate: /^\d{4}-\d{2}-\d{2}$/.test(String(g.dueDate || "")) ? String(g.dueDate) : "",
            notes: String(g.notes || ""),
            milestones,
            createdAt: typeof g.createdAt === "number" ? g.createdAt : Date.now()
        };
    }) : [];

    const habits = Array.isArray(rawP.habits) ? rawP.habits.map(h => {
        const rawChecks = Array.isArray(h.checks) ? h.checks : [];
        const checks = Array.from({ length: 7 }, (_, i) => Boolean(rawChecks[i]));
        return {
            id: h.id || uid(),
            title: String(h.title || "Hábito"),
            area: validAreas.includes(h.area) ? h.area : "pessoal",
            targetPerWeek: Math.max(1, Math.min(7, parseInt(h.targetPerWeek, 10) || 3)),
            checks
        };
    }) : [];

    const bucketList = Array.isArray(rawP.bucketList) ? rawP.bucketList.map(b => ({
        id: b.id || uid(),
        text: String(b.text || ""),
        category: String(b.category || "🌟 Experiência"),
        done: Boolean(b.done)
    })).filter(b => b.text) : [];

    const monthlyReviews = {};
    if (rawP.monthlyReviews && typeof rawP.monthlyReviews === "object") {
        Object.entries(rawP.monthlyReviews).forEach(([k, v]) => {
            if (v && typeof v === "object") {
                monthlyReviews[k] = {
                    rating: Math.max(0, Math.min(5, parseInt(v.rating, 10) || 0)),
                    highlight: String(v.highlight || ""),
                    adjust: String(v.adjust || "")
                };
            }
        });
    }

    return {
        yearWord: String(rawP.yearWord ?? base.yearWord),
        mantra: String(rawP.mantra ?? base.mantra),
        pillars,
        goals,
        habits,
        bucketList,
        monthlyReviews
    };
}

function createDefaultBoardgamesSeed() {
    return {
        games: [
            {
                id: "bg_ex1",
                name: "Exemplo: Azul",
                image: "",
                color: "#0ea5e9",
                category: "Abstrato / Estratégia",
                status: "owned",
                minPlayers: 2,
                maxPlayers: 4,
                durationMin: 35,
                weight: "light",
                rating: 5,
                isCoop: false,
                notes: "Ótimo para partidas rápidas em 2 jogadores.",
                createdAt: Date.now() - 2000
            },
            {
                id: "bg_ex2",
                name: "Exemplo: Codenames Duet",
                image: "",
                color: "#10b981",
                category: "Palavras / Cooperativo",
                status: "owned",
                minPlayers: 2,
                maxPlayers: 4,
                durationMin: 20,
                weight: "light",
                rating: 4,
                isCoop: true,
                notes: "Cooperativo para jogar a dois.",
                createdAt: Date.now() - 1000
            }
        ],
        plays: [],
        places: [
            {
                id: "bgp_casa",
                name: "Nossa Sala",
                type: "home",
                address: "Em casa",
                fee: "Grátis",
                link: "",
                notes: "Nossa mesa principal de jogatina.",
                favorite: true
            }
        ]
    };
}

function normalizeBoardgamesState(rawBg) {
    const fallback = createDefaultBoardgamesSeed();
    if (!rawBg || typeof rawBg !== "object") {
        return { games: [], plays: [], places: fallback.places };
    }
    const rawGames = Array.isArray(rawBg.games) ? rawBg.games : [];
    const rawPlays = Array.isArray(rawBg.plays) ? rawBg.plays : [];
    const rawPlaces = Array.isArray(rawBg.places) ? rawBg.places : [];

    const games = rawGames.map(g => ({
        id: g.id || uid(),
        name: String(g.name || "Jogo sem nome"),
        image: String(g.image || ""),
        color: /^#[0-9a-f]{6}$/i.test(g.color || "") ? g.color : "#7852ee",
        category: String(g.category || ""),
        status: ["owned", "wishlist", "borrowed"].includes(g.status) ? g.status : "owned",
        minPlayers: Math.max(1, parseInt(g.minPlayers, 10) || 2),
        maxPlayers: Math.max(1, parseInt(g.maxPlayers, 10) || 4),
        durationMin: Math.max(5, parseInt(g.durationMin, 10) || 45),
        weight: ["light", "medium", "heavy"].includes(g.weight) ? g.weight : "medium",
        rating: Math.max(1, Math.min(5, parseInt(g.rating, 10) || 4)),
        isCoop: Boolean(g.isCoop),
        notes: String(g.notes || ""),
        createdAt: typeof g.createdAt === "number" ? g.createdAt : Date.now()
    }));

    const plays = rawPlays.map(p => ({
        id: p.id || uid(),
        gameId: String(p.gameId || ""),
        gameName: String(p.gameName || "Jogo"),
        date: String(p.date || formatDateKey(new Date())),
        durationMin: parseInt(p.durationMin, 10) || 0,
        placeId: String(p.placeId || ""),
        placeName: String(p.placeName || ""),
        isCoop: Boolean(p.isCoop),
        coopWon: p.coopWon !== false,
        players: Array.isArray(p.players) ? p.players.map(pl => ({
            name: String(pl.name || "Jogador"),
            score: pl.score === "" || pl.score === null || pl.score === undefined ? "" : Number(pl.score),
            isWinner: Boolean(pl.isWinner)
        })) : [],
        notes: String(p.notes || ""),
        createdAt: typeof p.createdAt === "number" ? p.createdAt : Date.now()
    }));

    const places = rawPlaces.map(pl => ({
        id: pl.id || uid(),
        name: String(pl.name || "Lugar"),
        type: ["home", "luderia", "cafe", "friends", "store"].includes(pl.type) ? pl.type : "luderia",
        address: String(pl.address || ""),
        fee: String(pl.fee || ""),
        link: String(pl.link || ""),
        notes: String(pl.notes || ""),
        favorite: Boolean(pl.favorite)
    }));

    return { games, plays, places };
}

function createDefaultSeedState(isPrimaryJp = true) {
    const todayKey = formatDateKey(new Date());
    if (!isPrimaryJp) {
        // Seed limpo e independente para outras contas (com tema Club Penguin pronto)
        return {
            theme: "clubpenguin",
            updatedAt: 0,
            isDefaultSeed: true,
            kanban: [
                { id: "wel1", code: "TR-01", title: "Primeira tarefa do dia", tag: "Trabalho", desc: "Edite ou apague este exemplo e adicione suas próprias tarefas.", status: "todo", difficulty: "easy", timestamp: Date.now(), x: 80, y: 80, links: [] }
            ],
            ideas: [
                { id: "idea_w1", title: "Espaço de Ideias", text: "Anote aqui ideias soltas do seu trabalho ou rotina.", tags: ["Geral"], pinned: false, createdAt: Date.now() }
            ],
            links: [],
            lists: [
                {
                    id: "lst_geral", name: "Mercado", icon: "🛒",
                    items: [
                        { id: "li_w1", text: "Primeiro item da lista", done: false }
                    ]
                }
            ],
            projects: [
                {
                    id: "proj_w1", name: "Meu Trabalho", status: "Ativo", color: "#ec4899", desc: "Organize metas, demandas e entregas por aqui.",
                    features: [
                        { id: "pf_w1", title: "Definir prioridades da semana", priority: "Alta", difficulty: "medium", done: false }
                    ]
                }
            ],
            calendar: [
                { id: "ev_w1", date: todayKey, time: "10:00", title: "Organizar semana no Hub", color: "#ec4899", note: "" }
            ],
            readings: [],
            radioStations: [
                { id: "rs_lofi", name: "Lo-Fi Foco", listId: "PL6NdkXsPL07KN01gH2vucrHCEyyNmVEx4", genre: "Lo-Fi / Trabalho", color: "#ec4899" }
            ],
            pomodoro: {
                workMin: 25,
                shortMin: 5,
                longMin: 15,
                sound: true,
                autoStart: false,
                completedToday: 0,
                lastDate: todayKey,
                linkedTaskId: ""
            },
            voiceNotes: [],
            energy: {
                level: 60,
                confirmedAt: 0,
                lastDate: todayKey
            },
            boardgames: createDefaultBoardgamesSeed(),
            plan2027: createDefaultPlan2027Seed(),
            inventory: createDefaultInventorySeed(false),
            videos: createDefaultVideosSeed(false),
            commissions: createDefaultCommissionsSeed(false),
            rtdbConfig: {
                databaseURL: "",
                uid: "",
                showAllSessions: false,
                listenDialCmd: false
            }
        };
    }

    return {
        theme: "obsidian",
        updatedAt: 0,
        isDefaultSeed: true,
        kanban: [
            { id: "def1", code: "LR-01", title: "Mexer no Last Ride", tag: "LastRide", desc: "Desenvolvimento principal no Godot", status: "doing", difficulty: "hard", timestamp: Date.now() - 3000, x: 80, y: 80, links: ["def2"] },
            { id: "def2", code: "ARQ-02", title: "Cartas Arquivista", tag: "Arquivista", desc: "Gerador ou UI das cápsulas/cartas", status: "todo", difficulty: "medium", timestamp: Date.now() - 2000, x: 460, y: 120, links: [] },
            { id: "def3", code: "DEV-01", title: "Organizar Mural Físico", tag: "Dev", desc: "Revisar post-its concluídos no mural de giz", status: "done", difficulty: "easy", timestamp: Date.now() - 1000, x: 80, y: 380, links: [] }
        ],
        ideas: [
            { id: "idea1", title: "Modo foco com som ambiente", text: "Adicionar um timer rápido ou lista de prioridades diárias.", tags: ["Companion"], pinned: true, createdAt: Date.now() }
        ],
        links: [
            { id: "lnk1", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", title: "Referência de UI escura minimalista", platform: "YouTube", tags: ["UI", "Design"], note: "Usar como inspiração", watched: false, createdAt: Date.now() }
        ],
        lists: [
            {
                id: "lst_mercado", name: "Mercado", icon: "🛒",
                items: [
                    { id: "li1", text: "Café em pó", done: false },
                    { id: "li2", text: "Leite e pão", done: false }
                ]
            },
            {
                id: "lst_xerox", name: "Xerox da Faculdade", icon: "🖨️",
                items: [
                    { id: "li3", text: "Lista de exercícios (frente e verso)", done: false }
                ]
            }
        ],
        projects: [
            {
                id: "proj_arq", name: "O Arquivista", status: "Ativo", color: "#7852ee", desc: "Sistema de cápsulas, cartas e arquivo pessoal.",
                features: [
                    { id: "pf1", title: "Layout das cartas e tags", priority: "Alta", difficulty: "medium", done: false },
                    { id: "pf2", title: "Filtro rápido por categoria", priority: "Média", difficulty: "easy", done: true }
                ]
            },
            {
                id: "proj_comp", name: "Kanban Companion", status: "Ativo", color: "#10b981", desc: "Hub digital blindado complementar aos post-its físicos.",
                features: [
                    { id: "pf3", title: "Sincronização blindada no Firebase", priority: "Alta", difficulty: "hard", done: true },
                    { id: "pf4", title: "Testar instalação PWA no celular", priority: "Média", difficulty: "easy", done: false }
                ]
            }
        ],
        calendar: [
            { id: "ev1", date: todayKey, time: "19:00", title: "Revisar post-its da semana", color: "#7852ee", note: "Sincronizar mural físico e digital" }
        ],
        readings: [
            { id: "rd1", title: "Exemplo: Duna", type: "livro", status: "reading", unit: "pag", ongoing: false, current: 42, total: 680, note: "Livro 1" },
            { id: "rd2", title: "Exemplo: Sakamoto Days", type: "manga", status: "ongoing", unit: "cap", ongoing: true, current: 185, total: 190, note: "Sai aos domingos" }
        ],
        radioStations: [
            { id: "rs_dial", name: "Raging Sea (Soul Dial)", listId: "PLTA17GMvLH5Flee6xVSPq-MLP0qP0ygOb", genre: "Trilha / RPG", color: "#e11d48" }
        ],
        pomodoro: {
            workMin: 25,
            shortMin: 5,
            longMin: 15,
            sound: true,
            autoStart: false,
            completedToday: 0,
            lastDate: todayKey,
            linkedTaskId: ""
        },
        voiceNotes: [],
        energy: {
            level: 60,
            confirmedAt: 0,
            lastDate: todayKey
        },
        boardgames: createDefaultBoardgamesSeed(),
        plan2027: createDefaultPlan2027Seed(),
        inventory: createDefaultInventorySeed(true),
        videos: createDefaultVideosSeed(true),
        commissions: createDefaultCommissionsSeed(true),
        rtdbConfig: {
            databaseURL: DEFAULT_RTDB_URL,
            uid: "jp",
            showAllSessions: true,
            listenDialCmd: true
        }
    };
}

// Normaliza tipo, unidade e status das leituras (compatível com backups antigos)
function normalizeReadingItem(r) {
    const typeMap = { "Livro": "livro", "livro": "livro", "Mangá": "manga", "Manga": "manga", "manga": "manga", "HQ": "hq", "hq": "hq", "Webtoon": "webtoon", "webtoon": "webtoon" };
    const unitMap = { "Pág": "pag", "Pag": "pag", "pag": "pag", "Cap": "cap", "cap": "cap", "Ed": "cap" };
    const statusMap = { "Lendo": "reading", "Quero Ler": "reading", "reading": "reading", "Em lançamento": "ongoing", "ongoing": "ongoing", "Pausado": "paused", "paused": "paused", "Concluído": "completed", "completed": "completed" };

    const type = typeMap[r.type] || "livro";
    const unit = unitMap[r.unit] || (type === "livro" ? "pag" : "cap");
    const ongoing = Boolean(r.ongoing || r.status === "ongoing" || r.status === "Em lançamento");
    let status = statusMap[r.status] || (ongoing ? "ongoing" : "reading");
    if (ongoing && status === "completed") status = "ongoing";

    const current = Math.max(0, parseInt(r.current, 10) || 0);
    let total = parseInt(r.total, 10);
    if (!Number.isFinite(total) || total < 0) total = ongoing ? 0 : Math.max(1, current || 100);
    if (!ongoing && total < 1) total = Math.max(1, current || 1);

    return {
        id: r.id || uid(),
        title: r.title || "Sem título",
        type,
        unit,
        ongoing,
        status,
        current,
        total,
        note: r.note || ""
    };
}

function sanitizeProjectPrefix(raw) {
    return String(raw || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase()
        .slice(0, 6);
}

function deriveProjectPrefix(name) {
    const words = String(name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .trim()
        .split(/\s+/)
        .filter(w => w.length > 0 && !["o", "a", "os", "as", "de", "da", "do", "das", "dos", "e"].includes(w.toLowerCase()));
    if (words.length >= 2) {
        return (words[0][0] + words[1][0] + (words[2]?.[0] || "")).toUpperCase().slice(0, 4);
    }
    if (words.length === 1) {
        return words[0].slice(0, 3).toUpperCase();
    }
    return "PRJ";
}

// Normaliza projetos garantindo cor, prefixo e passos guiados (compatível com backups antigos)
function normalizeProjectItem(p, idx) {
    const fallbackColor = PROJECT_COLORS[idx % PROJECT_COLORS.length].hex;
    const rawFeats = Array.isArray(p.features) ? p.features : [];
    const name = p.name || "Projeto";
    const prefix = sanitizeProjectPrefix(p.prefix) || deriveProjectPrefix(name);
    return {
        id: p.id || uid(),
        name,
        prefix,
        autoPromoteNext: p.autoPromoteNext !== false,
        status: p.status || "Ativo",
        color: /^#[0-9a-f]{6}$/i.test(p.color || "") ? p.color : fallbackColor,
        desc: p.desc || "",
        features: rawFeats.map(f => {
            const st = ["todo", "doing", "done"].includes(f.status) ? f.status : (f.done ? "done" : "todo");
            return {
                id: f.id || uid(),
                title: String(f.title || "Passo sem título"),
                phase: String(f.phase || "").trim(),
                desc: String(f.desc || "").trim(),
                priority: ["Alta", "Média", "Baixa"].includes(f.priority) ? f.priority : "Média",
                difficulty: DIFFICULTY_META[f.difficulty] ? f.difficulty : "medium",
                status: st,
                done: st === "done",
                kanbanId: String(f.kanbanId || "")
            };
        })
    };
}

function reconcileProjectKanbanLinks(kanbanArr, projectsArr) {
    const cardMap = new Map((kanbanArr || []).map(k => [k.id, k]));
    const featLookup = new Map();
    (projectsArr || []).forEach(p => {
        (p.features || []).forEach(f => {
            featLookup.set(f.id, { proj: p, feat: f });
            if (f.kanbanId) {
                const card = cardMap.get(f.kanbanId);
                if (card) {
                    card.projectId = p.id;
                    card.featureId = f.id;
                } else {
                    f.kanbanId = "";
                }
            }
        });
    });
    (kanbanArr || []).forEach(k => {
        if (k.featureId && featLookup.has(k.featureId)) {
            const { proj, feat } = featLookup.get(k.featureId);
            k.projectId = proj.id;
            if (!feat.kanbanId) feat.kanbanId = k.id;
        } else if (k.featureId && !featLookup.has(k.featureId)) {
            k.featureId = "";
        }
    });
}

// Normaliza qualquer objeto de estado para garantir todas as propriedades
function normalizeState(raw, fallbackIsSeed = false, isPrimaryJp = Boolean(currentAccount?.isPrimaryJp)) {
    const base = createDefaultSeedState(isPrimaryJp);
    if (!raw || typeof raw !== "object") return base;
    const todayKey = formatDateKey(new Date());
    const rawPomo = raw.pomodoro && typeof raw.pomodoro === "object" ? raw.pomodoro : {};
    const rawEnergy = raw.energy && typeof raw.energy === "object" ? raw.energy : {};
    const localRtdb = loadPermanentRtdbLocal();
    const rawRtdb = raw.rtdbConfig && typeof raw.rtdbConfig === "object" ? raw.rtdbConfig : {};

    let resolvedRtdbUrl = String(rawRtdb.databaseURL ?? localRtdb?.databaseURL ?? (isPrimaryJp ? DEFAULT_RTDB_URL : "")).trim();
    if (isPrimaryJp && (!resolvedRtdbUrl || resolvedRtdbUrl.includes("warhammer-e3ea0-default-rtdb"))) {
        resolvedRtdbUrl = DEFAULT_RTDB_URL;
    }
    const resolvedUid = String(rawRtdb.uid ?? localRtdb?.uid ?? (isPrimaryJp ? "jp" : "")).trim();

    const validTheme = THEMES.some(t => t.id === raw.theme) ? raw.theme : "obsidian";
    const rawKanban = Array.isArray(raw.kanban) ? raw.kanban : (Array.isArray(raw.entries) ? raw.entries : base.kanban);
    const rawProjects = Array.isArray(raw.projects) ? raw.projects : base.projects;
    const rawReadings = Array.isArray(raw.readings) ? raw.readings : base.readings;

    const normResult = {
        theme: validTheme,
        updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : Date.now(),
        isDefaultSeed: typeof raw.isDefaultSeed === "boolean" ? raw.isDefaultSeed : fallbackIsSeed,
        kanban: rawKanban.map(k => ({
            ...k,
            id: k.id || uid(),
            status: k.status || "todo",
            difficulty: DIFFICULTY_META[k.difficulty] ? k.difficulty : "medium",
            projectId: String(k.projectId || ""),
            featureId: String(k.featureId || ""),
            onPhysicalBoard: Boolean(k.onPhysicalBoard),
            links: Array.isArray(k.links) ? k.links : []
        })),
        ideas: Array.isArray(raw.ideas) ? raw.ideas : base.ideas,
        links: Array.isArray(raw.links) ? raw.links : base.links,
        lists: Array.isArray(raw.lists) ? raw.lists : base.lists,
        projects: rawProjects.map((p, i) => normalizeProjectItem(p, i)),
        calendar: Array.isArray(raw.calendar) ? raw.calendar : base.calendar,
        readings: rawReadings.map(r => normalizeReadingItem(r)),
        radioStations: Array.isArray(raw.radioStations) && raw.radioStations.length > 0
            ? raw.radioStations.map(s => ({
                id: s.id || uid(),
                name: String(s.name || "Estação"),
                listId: extractYouTubePlaylistId(s.listId || s.url || "") || String(s.listId || "").trim(),
                genre: String(s.genre || ""),
                color: /^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color : "#7852ee"
            })).filter(s => s.listId)
            : base.radioStations,
        pomodoro: {
            workMin: Math.max(1, parseInt(rawPomo.workMin, 10) || 25),
            shortMin: Math.max(1, parseInt(rawPomo.shortMin, 10) || 5),
            longMin: Math.max(1, parseInt(rawPomo.longMin, 10) || 15),
            sound: rawPomo.sound !== false,
            autoStart: Boolean(rawPomo.autoStart),
            completedToday: rawPomo.lastDate === todayKey ? (parseInt(rawPomo.completedToday, 10) || 0) : 0,
            lastDate: todayKey,
            linkedTaskId: rawPomo.linkedTaskId || ""
        },
        voiceNotes: Array.isArray(raw.voiceNotes) ? raw.voiceNotes : [],
        energy: {
            level: Math.max(10, Math.min(100, parseInt(rawEnergy.level, 10) || 60)),
            confirmedAt: rawEnergy.lastDate === todayKey ? (parseInt(rawEnergy.confirmedAt, 10) || 0) : 0,
            lastDate: todayKey
        },
        boardgames: normalizeBoardgamesState(raw.boardgames),
        plan2027: normalizePlan2027State(raw.plan2027),
        inventory: normalizeInventoryState(raw.inventory, isPrimaryJp),
        videos: normalizeVideosState(raw.videos, isPrimaryJp),
        commissions: normalizeCommissionsState(raw.commissions, isPrimaryJp),
        rtdbConfig: {
            databaseURL: resolvedRtdbUrl,
            uid: resolvedUid || (isPrimaryJp ? "jp" : ""),
            showAllSessions: rawRtdb.showAllSessions !== undefined ? Boolean(rawRtdb.showAllSessions) : isPrimaryJp,
            listenDialCmd: rawRtdb.listenDialCmd !== undefined ? Boolean(rawRtdb.listenDialCmd) : isPrimaryJp
        }
    };
    reconcileProjectKanbanLinks(normResult.kanban, normResult.projects);
    return normResult;
}

// Conta todos os itens reais do Hub (usado na Trava Anti-Wipe e Conflitos)
function countTotalItems(st) {
    if (!st) return 0;
    const listItems = (st.lists || []).reduce((acc, l) => acc + (Array.isArray(l.items) ? l.items.length : 0), 0);
    const projFeatures = (st.projects || []).reduce((acc, p) => acc + (Array.isArray(p.features) ? p.features.length : 0), 0);
    return (
        (st.kanban ? st.kanban.length : 0) +
        (st.ideas ? st.ideas.length : 0) +
        (st.links ? st.links.length : 0) +
        listItems +
        projFeatures +
        (st.calendar ? st.calendar.length : 0) +
        (st.readings ? st.readings.length : 0) +
        (st.radioStations ? st.radioStations.length : 0) +
        (st.voiceNotes ? st.voiceNotes.length : 0) +
        (st.boardgames?.games ? st.boardgames.games.length : 0) +
        (st.boardgames?.plays ? st.boardgames.plays.length : 0) +
        (st.boardgames?.places ? st.boardgames.places.length : 0) +
        (st.plan2027?.goals ? st.plan2027.goals.length : 0) +
        (st.plan2027?.habits ? st.plan2027.habits.length : 0) +
        (st.plan2027?.bucketList ? st.plan2027.bucketList.length : 0) +
        (st.inventory?.items ? st.inventory.items.length : 0) +
        (st.videos?.items ? st.videos.items.length : 0) +
        (Array.isArray(st.commissions) ? st.commissions.length : 0)
    );
}

// Carrega o estado isolado de uma conta específica (resgatando chaves antigas para o JP)
function loadStateForAccount(acc) {
    const isPrimaryJp = Boolean(acc?.isPrimaryJp);
    const { stateKey } = getStorageKeysForAccount(acc);
    try {
        const raw = localStorage.getItem(stateKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object") {
                return { state: normalizeState(parsed, false, isPrimaryJp), migratedFrom: null };
            }
        }

        // Apenas a conta principal do JP herda chaves legadas antigas
        if (isPrimaryJp) {
            const legacyKeys = ["kanban_hub_data", "hub_cache", "kanban_index_data"];
            for (const key of legacyKeys) {
                const legacyRaw = localStorage.getItem(key);
                if (!legacyRaw) continue;
                const parsed = JSON.parse(legacyRaw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const migrated = createDefaultSeedState(true);
                    migrated.kanban = parsed;
                    migrated.isDefaultSeed = false;
                    migrated.updatedAt = Date.now();
                    localStorage.setItem(stateKey, JSON.stringify(migrated));
                    return { state: migrated, migratedFrom: key };
                } else if (parsed && typeof parsed === "object" && (Array.isArray(parsed.kanban) || Array.isArray(parsed.entries))) {
                    const migrated = normalizeState({
                        ...parsed,
                        kanban: parsed.kanban || parsed.entries || []
                    }, false, true);
                    migrated.isDefaultSeed = false;
                    localStorage.setItem(stateKey, JSON.stringify(migrated));
                    return { state: migrated, migratedFrom: key };
                }
            }
        }
    } catch (err) {
        console.warn("Falha ao ler localStorage da conta, iniciando semente padrão:", err);
    }

    return { state: createDefaultSeedState(isPrimaryJp), migratedFrom: null };
}

// =========================================================
// 4. ESTADO GLOBAL & CONTROLE DE SINCRONIZAÇÃO BLINDADA
// =========================================================
let state = createDefaultSeedState(true);

// Estado de UI (não persistido na nuvem)
let activeModule = "kanban";
let kanbanViewMode = window.innerWidth < 768 ? "list" : "canvas";
let currentZoom = 1;
let activeLinkingCardId = null;
let selectedIdeaTag = "all";
let selectedLinkPlatform = "all";
let activeListId = null;
let activeProjectId = null;
let roadmapPhaseFilter = "all";
let roadmapHideDone = false;
let quickColorProjectId = null;
let activeReadingStatus = "all";
let energySourceFilter = "all"; // all | kanban | projects
let activeBgTab = "shelf"; // shelf | plays | places | dice
let bgDiceIsRolling = false;
let bgLastRolledGameId = null;
let activePlan27Tab = "goals"; // goals | quarters | habits | reviews
let activePlan27Area = "all";
let activePlan27ReviewMonth = "2027-01";
let calendarViewMode = "wheel"; // wheel | grid
let activeInvTab = "pack"; // pack | catalog
let activeInvCatFilter = "all";
let activeVideosTab = "ideas"; // ideas | series | scripts
let activeVideoStatusFilter = "all";
let activeVideoId = null;
let activeCommStatusFilter = "active"; // active | all | quote | producing | finishing | ready | delivered

const nowDate = new Date();
let calYear = nowDate.getFullYear();
let calMonth = nowDate.getMonth();
let selectedDateKey = formatDateKey(nowDate);

// Variáveis da Arquitetura Anti-Perda do Firebase
let syncKey = DEFAULT_SYNC_KEY;
let cloudReady = false;             // Trava de Handshake: proibido gravar antes do 1º getDoc
let localDirty = false;             // Dirty Flag explícito: só fica true em edições do usuário
let hasPendingWrite = false;        // Indica debounce aguardando envio
let syncBlocked = false;            // Ativado pela Trava Anti-Wipe ou Conflito
let conflictCloudData = null;       // Guarda snapshot da nuvem quando há conflito real
let antiWipePendingPayload = null;  // Guarda payload retido pela trava anti-wipe
let lastKnownCloudCount = null;     // Última contagem conhecida na nuvem
let lastCloudSnapshot = null;       // Último estado real lido da nuvem (para _backup)
let lastBackupWrittenAt = 0;        // Timestamp do último backup _backup gravado
let lastSyncedAt = null;            // Horário do último sync bem-sucedido
let lastSyncErrorMsg = "";          // Detalhe legível de erro (se houver)
let lastSyncErrorIsPermission = false;
let dismissedPermBannerKey = "";
let syncStatusState = "connecting"; // connecting | synced | saving | offline | error | blocked | conflict
let unsubscribeSnapshot = null;
let pushDebounceTimer = null;

// Estado do Rádio YouTube
let ytApiLoading = false;
let ytRadioReady = false;
let ytRadioPlayer = null;
let ytDockVisible = false;
let activeRadioStationId = null;
let loadedRadioListId = "";
let radioIsPlaying = false;
let radioBuffering = false;
let radioShuffle = false;
let radioVolume = 70;
let radioCurrentTitle = "Selecione uma estação abaixo para sintonizar";
let radioTrackInfo = "Faixa --";
let radioStatusMsg = "Pronto para tocar";
let pendingRadioLoad = null;
let radioLoadToken = 0;
let radioConsecutiveErrors = 0;
let radioApiFailed = false;
let ytApiTimeout = null;

// Estado do Pomodoro
let pomoMode = "work";
let pomoRunning = false;
let pomoTotalSec = 25 * 60;
let pomoRemainingSec = 25 * 60;
let pomoInterval = null;

// Estado de Notas de Voz
let voiceRecognition = null;
let isRecordingVoice = false;
let voiceLiveBuffer = "";

// Controle do modal de confirmação
let confirmResolver = null;
let lastSnapshotSavedAt = 0;
