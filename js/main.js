// =========================================================
// INICIALIZAÇÃO DO KANBAN COMPANION HUB (CARREGADOR DE VIEWS + BOOT)
// =========================================================
const HUB_VIEW_FILES = [
    "./views/kanban.html",
    "./views/ideas.html",
    "./views/links.html",
    "./views/lists.html",
    "./views/projects.html",
    "./views/calendar.html",
    "./views/readings.html",
    "./views/radio.html",
    "./views/pomodoro.html",
    "./views/voice.html",
    "./views/energy.html",
    "./views/boardgames.html",
    "./views/plan2027.html",
    "./views/inventory.html"
];

async function loadHubViews() {
    const viewport = document.getElementById("moduleViewport");
    const modalsRoot = document.getElementById("modalsRoot");

    const [viewsHtml, modalsHtml] = await Promise.all([
        Promise.all(HUB_VIEW_FILES.map(async (path) => {
            const res = await fetch(path);
            if (!res.ok) throw new Error(`Falha ao carregar ${path} (${res.status})`);
            return res.text();
        })),
        fetch("./views/modals.html").then(async (res) => {
            if (!res.ok) throw new Error(`Falha ao carregar ./views/modals.html (${res.status})`);
            return res.text();
        })
    ]);

    if (viewport) {
        viewport.innerHTML = viewsHtml.join("\n");
    }
    if (modalsRoot) {
        modalsRoot.innerHTML = modalsHtml;
    }
}

async function bootstrapHub() {
    try {
        await loadHubViews();
    } catch (err) {
        console.error("Erro ao carregar views do Hub:", err);
        const viewport = document.getElementById("moduleViewport");
        if (viewport) {
            viewport.innerHTML = `
                <div class="flex-1 flex items-center justify-center p-6">
                    <div class="theme-surface-card p-6 max-w-md text-center space-y-3">
                        <div class="text-3xl">⚠️</div>
                        <h3 class="font-bold text-base theme-text">Abra o Hub via servidor HTTP/HTTPS</h3>
                        <p class="text-xs theme-muted leading-relaxed">
                            Como o projeto agora está modularizado em sub-arquivos (<span class="mono">views/*.html</span>),
                            navegadores bloqueiam o carregamento direto por <span class="mono">file://</span>.
                            Abra pelo <strong>Live Server</strong> do VS Code ou pelo seu link no <strong>GitHub Pages</strong>.
                        </p>
                    </div>
                </div>
            `;
        }
        return;
    }

    // Listener de edição manual da Sync Key na tela de criar conta
    const newAccKeyEl = document.getElementById("newAccKeyInput");
    if (newAccKeyEl) {
        newAccKeyEl.addEventListener("input", () => {
            newAccKeyEl.dataset.manualEdited = newAccKeyEl.value.trim() ? "true" : "";
        });
    }

    // Login automático ou tela de perfis
    const rememberedAccId = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
    const shouldRemember = localStorage.getItem(REMEMBER_ACCOUNT_KEY) !== "false";
    const autoAcc = shouldRemember && rememberedAccId
        ? accounts.find(a => a.id === rememberedAccId)
        : null;

    if (autoAcc) {
        activateAccountSession(autoAcc, true);
    } else {
        applyThemeVisual("obsidian");
        renderAuthScreen();
        window.app.switchAuthTab(accounts.length === 0 ? "create" : "select");
        document.getElementById("authScreen")?.classList.remove("hidden");
    }

    // Pré-carrega script da API do YouTube
    setTimeout(() => {
        ensureYouTubeApi();
    }, 800);

    // Registra Service Worker apenas em HTTPS / localhost (PWA GitHub Pages)
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
        const registerSw = () => {
            navigator.serviceWorker.register("./sw.js").catch(() => {});
        };
        if (document.readyState === "complete") registerSw();
        else window.addEventListener("load", registerSw);
    }
}

bootstrapHub();
