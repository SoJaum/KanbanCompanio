// =========================================================
// 5. UTILITÁRIOS DE UI (TOAST, CONFIRMAÇÃO E CLIPBOARD)
// =========================================================
function showToast(msg, type = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    const badgeCls = type === "success" ? "badge-emerald" : (type === "error" ? "badge-red" : (type === "warn" ? "badge-amber" : "theme-surface-card"));
    toast.className = `${badgeCls} px-3.5 py-2.5 rounded-xl text-xs font-semibold theme-modal-shadow animate-slide-up pointer-events-auto flex items-center justify-between gap-2`;
    toast.innerHTML = `<span class="leading-snug">${esc(msg)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transition = "opacity 0.25s ease";
        setTimeout(() => toast.remove(), 260);
    }, 3400);
}

function showConfirm(title, message, okText = "Confirmar", isDanger = false) {
    return new Promise((resolve) => {
        confirmResolver = resolve;
        const modal = document.getElementById("confirmModal");
        const titleEl = document.getElementById("confirmTitle");
        const msgEl = document.getElementById("confirmMessage");
        const okBtn = document.getElementById("confirmOkBtn");
        const cancelBtn = document.getElementById("confirmCancelBtn");
        if (!modal || !okBtn || !cancelBtn) {
            resolve(true);
            return;
        }
        titleEl.textContent = title || "Confirmar";
        msgEl.textContent = message || "";
        okBtn.textContent = okText || "Confirmar";
        okBtn.className = isDanger
            ? "flex-1 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors"
            : "flex-1 btn-primary py-2 rounded-xl text-xs font-semibold";

        const cleanup = (val) => {
            modal.classList.add("hidden");
            okBtn.onclick = null;
            cancelBtn.onclick = null;
            if (confirmResolver) {
                const r = confirmResolver;
                confirmResolver = null;
                r(val);
            }
        };
        okBtn.onclick = () => cleanup(true);
        cancelBtn.onclick = () => cleanup(false);
        modal.classList.remove("hidden");
    });
}

function copyTextSafe(text) {
    try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.top = "-9999px";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) {
            showToast("Copiado para a área de transferência!", "success");
            return true;
        }
    } catch {}
    showToast("Não foi possível copiar automaticamente. Selecione o texto manualmente.", "warn");
    return false;
}

// =========================================================
// 6. TEMAS DE APARÊNCIA (20 TEMAS COMPLETOS)
// =========================================================
function applyThemeVisual(themeId) {
    const themeObj = THEMES.find(t => t.id === themeId) || THEMES[0];
    document.documentElement.setAttribute("data-theme", themeObj.id);
    const meta = document.getElementById("metaThemeColor");
    if (meta) meta.setAttribute("content", themeObj.meta || themeObj.bg);
    const nameEl = document.getElementById("sidebarThemeName");
    if (nameEl) nameEl.textContent = themeObj.name;
    const swatchEl = document.getElementById("sidebarThemeSwatch");
    if (swatchEl) swatchEl.style.backgroundColor = themeObj.accent;
}

function renderThemeModal() {
    const grid = document.getElementById("themeOptionsGrid");
    if (!grid) return;
    const activeTheme = state.theme || "obsidian";
    grid.innerHTML = THEMES.map(t => {
        const isSelected = t.id === activeTheme;
        return `
            <button type="button" onclick="app.applyTheme('${t.id}')" class="text-left p-3 rounded-xl transition-all hover:scale-[1.01] relative overflow-hidden" style="background:${t.panel}; color:${t.text}; border:${isSelected ? `2px solid ${t.accent}` : t.border}; border-radius:${t.radius}; box-shadow:${t.shadow}; font-family:${t.font};">
                <div class="flex items-center justify-between gap-2 mb-2">
                    <span class="font-bold text-sm truncate">${esc(t.name)}</span>
                    <span class="text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0" style="background:${t.accent}; color:${t.bg};">${esc(t.tag)}</span>
                </div>
                <p class="text-[11px] opacity-80 leading-snug mb-2.5">${esc(t.desc)}</p>
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-1.5">
                        <span class="w-4 h-4 rounded-full border border-white/20" style="background:${t.bg};"></span>
                        <span class="w-4 h-4 rounded-full border border-white/20" style="background:${t.panel};"></span>
                        <span class="w-4 h-4 rounded-full border border-white/20" style="background:${t.accent};"></span>
                    </div>
                    ${isSelected ? `<span class="text-[11px] font-bold" style="color:${t.accent};">✓ Ativo</span>` : ""}
                </div>
            </button>
        `;
    }).join("");
}

// =========================================================
// 10. NAVEGAÇÃO (DESKTOP + CELULAR) E CABEÇALHO DINÂMICO
// =========================================================
function renderNavs() {
    const desk = document.getElementById("desktopNav");
    if (desk) {
        desk.innerHTML = MODULES.map(m => {
            const active = m.id === activeModule;
            return `
                <button onclick="app.switchModule('${m.id}')" class="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold border transition-colors ${active ? "nav-item-active" : "border-transparent btn-ghost"}">
                    <span class="${active ? "theme-accent-text" : "theme-muted"} shrink-0">${m.icon}</span>
                    <span class="truncate">${esc(m.fullTitle)}</span>
                </button>
            `;
        }).join("");
    }

    const mobilePrimaryIds = ["kanban", "energy", "calendar", "lists"];
    const mob = document.getElementById("mobileBottomNav");
    if (mob) {
        const items = mobilePrimaryIds.map(id => MODULES.find(m => m.id === id)).filter(Boolean);
        const isMoreActive = !mobilePrimaryIds.includes(activeModule);
        mob.innerHTML = items.map(m => {
            const active = m.id === activeModule;
            return `
                <button onclick="app.switchModule('${m.id}')" class="flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 rounded-lg ${active ? "theme-accent-text font-bold" : "theme-muted"}">
                    ${m.icon}
                    <span class="text-[10px]">${esc(m.label)}</span>
                </button>
            `;
        }).join("") + `
            <button onclick="app.openMobileMore()" class="flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 rounded-lg ${isMoreActive ? "theme-accent-text font-bold" : "theme-muted"}">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
                <span class="text-[10px]">Mais</span>
            </button>
        `;
    }

    const moreGrid = document.getElementById("mobileMoreGrid");
    if (moreGrid) {
        const others = MODULES.filter(m => !mobilePrimaryIds.includes(m.id));
        moreGrid.innerHTML = others.map(m => `
            <button onclick="app.closeModal('mobileMoreSheet'); app.switchModule('${m.id}')" class="theme-sub-card p-3 flex items-center gap-2.5 text-left theme-hover ${m.id === activeModule ? "nav-item-active" : ""}">
                <span class="theme-accent-text shrink-0">${m.icon}</span>
                <span class="text-xs font-semibold theme-text truncate">${esc(m.fullTitle)}</span>
            </button>
        `).join("") + `
            <button onclick="app.closeModal('mobileMoreSheet'); app.openThemeModal()" class="theme-sub-card p-3 flex items-center gap-2.5 text-left theme-hover">
                <span class="text-base">🎨</span>
                <span class="text-xs font-semibold theme-text truncate">Temas</span>
            </button>
            <button onclick="app.closeModal('mobileMoreSheet'); app.openCloudModal()" class="theme-sub-card p-3 flex items-center gap-2.5 text-left theme-hover">
                <span class="text-base">☁️</span>
                <span class="text-xs font-semibold theme-text truncate">Nuvem / Backup</span>
            </button>
            <button onclick="app.closeModal('mobileMoreSheet'); app.openProfileModal()" class="theme-sub-card p-3 flex items-center gap-2.5 text-left theme-hover col-span-2">
                <span class="text-base">${esc(currentAccount?.avatar || "⚡")}</span>
                <span class="text-xs font-semibold theme-text truncate">Conta: ${esc(currentAccount?.name || "Usuário")} (Trocar / PIN)</span>
            </button>
        `;
    }
}

function renderHeaderForModule() {
    const mod = MODULES.find(m => m.id === activeModule) || MODULES[0];
    const iconEl = document.getElementById("headerModuleIcon");
    const titleEl = document.getElementById("headerModuleTitle");
    const subEl = document.getElementById("headerModuleSubtitle");
    const actionsEl = document.getElementById("headerActions");

    if (iconEl) iconEl.innerHTML = mod.icon;
    if (titleEl) titleEl.textContent = mod.fullTitle;
    if (subEl) subEl.textContent = mod.subtitle;

    if (!actionsEl) return;
    if (activeModule === "kanban") {
        actionsEl.innerHTML = `
            <button onclick="app.rollRandomTask()" class="btn-secondary px-2.5 py-1.5 text-xs font-semibold hidden sm:flex items-center gap-1" title="Sortear tarefa pendente">🎲 <span class="hidden md:inline">Sortear</span></button>
            <button onclick="app.openKanbanForm()" class="btn-primary px-3 py-1.5 text-xs font-bold flex items-center gap-1">+ Post-it</button>
        `;
    } else if (activeModule === "projects") {
        actionsEl.innerHTML = `<button onclick="app.openProjectModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Projeto</button>`;
    } else if (activeModule === "readings") {
        actionsEl.innerHTML = `<button onclick="app.openReadingModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Leitura</button>`;
    } else if (activeModule === "radio") {
        actionsEl.innerHTML = `<button onclick="app.openRadioStationModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Estação</button>`;
    } else if (activeModule === "lists") {
        actionsEl.innerHTML = `<button onclick="app.openListModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Lista</button>`;
    } else if (activeModule === "boardgames") {
        actionsEl.innerHTML = `
            <button onclick="app.openBgPlayModal()" class="btn-secondary px-2.5 py-1.5 text-xs font-semibold hidden sm:inline-flex items-center gap-1">🏆 Partida</button>
            <button onclick="app.openBgGameModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Jogo</button>
        `;
    } else if (activeModule === "plan2027") {
        actionsEl.innerHTML = `<button onclick="app.openPlan27GoalModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Meta 2027</button>`;
    } else if (activeModule === "inventory") {
        actionsEl.innerHTML = `<button onclick="app.openInvItemModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Item</button>`;
    } else if (activeModule === "videos") {
        actionsEl.innerHTML = `<button onclick="app.openVideoModal()" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Vídeo</button>`;
    } else if (activeModule === "commissions") {
        actionsEl.innerHTML = `<button onclick="app.openCommissionModal()" class="btn-primary px-2.5 sm:px-3 py-1.5 text-xs font-bold">+<span class="hidden sm:inline"> Encomenda</span></button>`;
    } else {
        actionsEl.innerHTML = "";
    }
}
