// =========================================================
// INICIALIZAÇÃO DO KANBAN COMPANION HUB (MONTAGEM DE VIEWS + BOOT)
// =========================================================
const HUB_VIEW_ORDER = [
    "kanban",
    "ideas",
    "links",
    "lists",
    "projects",
    "calendar",
    "readings",
    "radio",
    "pomodoro",
    "voice",
    "energy",
    "boardgames",
    "plan2027",
    "inventory",
    "videos",
    "commissions"
];

function mountHubViews() {
    const views = window.HUB_VIEWS || {};
    const missing = [...HUB_VIEW_ORDER, "modals"].filter(k => typeof views[k] !== "string");
    if (missing.length > 0) {
        throw new Error(`Views não carregadas: ${missing.join(", ")}`);
    }

    const viewport = document.getElementById("moduleViewport");
    const modalsRoot = document.getElementById("modalsRoot");

    if (viewport) {
        viewport.innerHTML = HUB_VIEW_ORDER.map(k => views[k]).join("\n");
    }
    if (modalsRoot) {
        modalsRoot.innerHTML = views.modals;
    }
}

function bootstrapHub() {
    try {
        mountHubViews();
    } catch (err) {
        console.error("Erro ao montar views do Hub:", err);
        const viewport = document.getElementById("moduleViewport");
        if (viewport) {
            viewport.innerHTML = `
                <div class="flex-1 flex items-center justify-center p-6">
                    <div class="theme-surface-card p-6 max-w-md text-center space-y-3">
                        <div class="text-3xl">⚠️</div>
                        <h3 class="font-bold text-base theme-text">Falha ao carregar módulos</h3>
                        <p class="text-xs theme-muted leading-relaxed">
                            Confira se todas as pastas (<span class="mono">css/</span>, <span class="mono">views/</span> e <span class="mono">js/</span>)
                            foram enviadas junto com o <span class="mono">index.html</span>.
                        </p>
                        <div class="text-[11px] mono theme-sub-card p-2 text-red-400 break-words">${esc(err?.message || String(err))}</div>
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
