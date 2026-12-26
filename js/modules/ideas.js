// =========================================================
// 12. MÓDULO 2: IDEIAS ALEATÓRIAS
// =========================================================
function renderIdeas() {
    const ideas = state.ideas || [];
    const allTags = Array.from(new Set(ideas.flatMap(i => i.tags || []))).sort();
    const tagContainer = document.getElementById("ideaTagFilters");
    if (tagContainer) {
        tagContainer.innerHTML = [`all`, ...allTags].map(t => {
            const active = selectedIdeaTag === t;
            return `<button onclick="app.setIdeaTagFilter('${esc(t)}')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${active ? "btn-primary" : "btn-secondary"}">${t === "all" ? "Todas" : esc(t)}</button>`;
        }).join("");
    }

    const q = (document.getElementById("ideaSearchInput")?.value || "").trim().toLowerCase();
    const filtered = ideas
        .filter(i => {
            if (selectedIdeaTag !== "all" && !(i.tags || []).includes(selectedIdeaTag)) return false;
            if (!q) return true;
            return `${i.title} ${i.text} ${(i.tags || []).join(" ")}`.toLowerCase().includes(q);
        })
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.createdAt || 0) - (a.createdAt || 0));

    const grid = document.getElementById("ideasGrid");
    if (!grid) return;
    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full theme-surface-card p-8 text-center theme-muted text-sm">Nenhuma ideia encontrada. Capture uma acima!</div>`;
        return;
    }
    grid.innerHTML = filtered.map(i => `
        <div class="theme-surface-card p-4 flex flex-col gap-2.5 ${i.pinned ? "ring-1" : ""}" style="${i.pinned ? "border-color: var(--accent);" : ""}">
            <div class="flex items-start justify-between gap-2">
                <h4 class="font-bold text-sm theme-text leading-snug">${i.pinned ? "📌 " : ""}${esc(i.title || "Ideia rápida")}</h4>
                <div class="flex items-center gap-1 shrink-0">
                    <button onclick="app.toggleIdeaPin('${i.id}')" class="btn-ghost p-1 text-xs" title="Fixar">📌</button>
                    <button onclick="app.editIdea('${i.id}')" class="btn-ghost p-1 text-xs" title="Editar">✏️</button>
                    <button onclick="app.deleteIdea('${i.id}')" class="btn-danger-ghost p-1 text-xs" title="Excluir">🗑️</button>
                </div>
            </div>
            <p class="text-xs theme-muted whitespace-pre-wrap flex-1 leading-relaxed">${esc(i.text)}</p>
            ${(i.tags && i.tags.length) ? `<div class="flex flex-wrap gap-1">${i.tags.map(t => `<span class="tag-pill text-[10px] px-2 py-0.5 rounded-full font-semibold">${esc(t)}</span>`).join("")}</div>` : ""}
            <div class="pt-2 border-t theme-border flex items-center justify-between text-[11px]">
                <span class="theme-muted">${new Date(i.createdAt || Date.now()).toLocaleDateString("pt-BR")}</span>
                <button onclick="app.promoteIdeaToKanban('${i.id}')" class="theme-accent-text font-bold hover:underline">↗ Virar Post-it</button>
            </div>
        </div>
    `).join("");
}

// Métodos públicos de Módulo 2: Ideias
Object.assign(window.app, {
    // --- Módulo 2: Ideias ---
    renderIdeas,
    setIdeaTagFilter: (tag) => {
        selectedIdeaTag = tag;
        renderIdeas();
    },
    saveQuickIdea: (e) => {
        e.preventDefault();
        const editId = document.getElementById("ideaEditId").value;
        const title = document.getElementById("ideaTitleInput").value.trim();
        const text = document.getElementById("ideaTextInput").value.trim();
        const tags = document.getElementById("ideaTagsInput").value.split(",").map(t => t.trim()).filter(Boolean);
        if (!text) return;

        if (editId) {
            const idx = state.ideas.findIndex(i => i.id === editId);
            if (idx !== -1) state.ideas[idx] = { ...state.ideas[idx], title, text, tags };
        } else {
            state.ideas.unshift({ id: uid(), title, text, tags, pinned: false, createdAt: Date.now() });
        }
        commitUserMutation(editId ? "Editar ideia" : "Nova ideia");
        window.app.resetIdeaForm();
        renderIdeas();
    },
    resetIdeaForm: () => {
        document.getElementById("ideaEditId").value = "";
        document.getElementById("ideaTitleInput").value = "";
        document.getElementById("ideaTagsInput").value = "";
        document.getElementById("ideaTextInput").value = "";
        document.getElementById("btnCancelIdeaEdit")?.classList.add("hidden");
        const btn = document.getElementById("btnSubmitIdea");
        if (btn) btn.textContent = "+ Capturar Ideia";
    },
    editIdea: (id) => {
        const idea = state.ideas.find(i => i.id === id);
        if (!idea) return;
        document.getElementById("ideaEditId").value = idea.id;
        document.getElementById("ideaTitleInput").value = idea.title || "";
        document.getElementById("ideaTagsInput").value = (idea.tags || []).join(", ");
        document.getElementById("ideaTextInput").value = idea.text || "";
        document.getElementById("btnCancelIdeaEdit")?.classList.remove("hidden");
        const btn = document.getElementById("btnSubmitIdea");
        if (btn) btn.textContent = "Salvar Alteração";
        document.getElementById("ideaTextInput").focus();
    },
    toggleIdeaPin: (id) => {
        const idea = state.ideas.find(i => i.id === id);
        if (!idea) return;
        idea.pinned = !idea.pinned;
        commitUserMutation("Fixar ideia");
        renderIdeas();
    },
    deleteIdea: async (id) => {
        const ok = await showConfirm("Excluir Ideia", "Apagar esta ideia?", "Excluir", true);
        if (!ok) return;
        state.ideas = state.ideas.filter(i => i.id !== id);
        commitUserMutation("Excluir ideia");
        renderIdeas();
    },
    promoteIdeaToKanban: (id) => {
        const idea = state.ideas.find(i => i.id === id);
        if (!idea) return;
        const code = `ID-${String((state.kanban || []).length + 1).padStart(2, "0")}`;
        state.kanban.push({
            id: uid(),
            code,
            title: idea.title || idea.text.slice(0, 48),
            tag: (idea.tags && idea.tags[0]) || "Ideia",
            desc: idea.text,
            status: "todo",
            timestamp: Date.now(),
            x: 120 + ((state.kanban.length % 4) * 60),
            y: 120 + ((state.kanban.length % 4) * 50),
            links: []
        });
        commitUserMutation("Ideia promovida para Post-it");
        renderKanban();
        showToast(`Enviada ao Kanban como ${code}!`, "success");
    }
});
