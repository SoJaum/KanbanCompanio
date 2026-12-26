// =========================================================
// 17. MÓDULO 7: LEITURAS (COM SUPORTE A OBRAS EM LANÇAMENTO)
// =========================================================
function getReadingTypeLabel(t) {
    return { manga: "Mangá", livro: "Livro", hq: "HQ", webtoon: "Webtoon" }[t] || "Obra";
}

function renderReadings() {
    const statuses = [
        { id: "all", label: "Todas" },
        { id: "reading", label: "Lendo" },
        { id: "ongoing", label: "Em lançamento" },
        { id: "paused", label: "Pausado" },
        { id: "completed", label: "Concluído" }
    ];
    const stFilterEl = document.getElementById("readingStatusFilters");
    if (stFilterEl) {
        stFilterEl.innerHTML = statuses.map(s => `
            <button onclick="app.setReadingStatusFilter('${s.id}')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${activeReadingStatus === s.id ? "btn-primary" : "btn-secondary"}">${s.label}</button>
        `).join("");
    }

    const typeF = document.getElementById("readingTypeFilter")?.value || "all";
    const q = (document.getElementById("readingSearchInput")?.value || "").trim().toLowerCase();

    const filtered = (state.readings || []).filter(r => {
        if (activeReadingStatus === "ongoing") {
            if (!r.ongoing && r.status !== "ongoing") return false;
        } else if (activeReadingStatus !== "all" && r.status !== activeReadingStatus) {
            return false;
        }
        if (typeF !== "all" && r.type !== typeF) return false;
        if (!q) return true;
        return `${r.title} ${r.note}`.toLowerCase().includes(q);
    });

    const grid = document.getElementById("readingsGrid");
    if (!grid) return;
    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full theme-surface-card p-8 text-center theme-muted text-sm">Nenhuma leitura encontrada neste filtro.</div>`;
        return;
    }
    grid.innerHTML = filtered.map(r => {
        const unitLabel = r.unit === "pag" ? "pág." : "cap.";
        const isCaughtUp = r.ongoing && r.total > 0 && r.current >= r.total;
        const pct = r.total > 0 ? Math.min(100, Math.round((r.current / r.total) * 100)) : 0;
        const badge = r.ongoing
            ? `<span class="badge-ongoing text-[10px] font-bold px-2 py-0.5 rounded-full">✨ ${isCaughtUp ? "Em dia" : "Lançando"}</span>`
            : (r.status === "completed"
                ? `<span class="badge-emerald text-[10px] font-bold px-2 py-0.5 rounded-full">✓ Concluído</span>`
                : (r.status === "paused"
                    ? `<span class="badge-amber text-[10px] font-bold px-2 py-0.5 rounded-full">⏸ Pausado</span>`
                    : `<span class="badge-sky text-[10px] font-bold px-2 py-0.5 rounded-full">📖 Lendo</span>`));

        return `
            <div class="theme-surface-card p-4 space-y-3 flex flex-col">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap mb-1">
                            <span class="tag-pill text-[10px] font-bold px-2 py-0.5 rounded-full">${getReadingTypeLabel(r.type)}</span>
                            ${badge}
                        </div>
                        <h4 class="font-bold text-sm theme-text leading-snug">${esc(r.title)}</h4>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button onclick="app.openReadingModal('${r.id}')" class="btn-ghost p-1 text-xs">✏️</button>
                        <button onclick="app.deleteReading('${r.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                    </div>
                </div>

                ${r.note ? `<p class="text-xs theme-muted">${esc(r.note)}</p>` : ""}

                <div class="space-y-1.5 mt-auto">
                    <div class="flex items-center justify-between text-xs mono">
                        <span class="theme-text font-bold">${r.current} ${r.total > 0 ? `/ ${r.total}` : ""} ${unitLabel}</span>
                        <span class="theme-muted">${r.ongoing && r.total === 0 ? "∞" : `${pct}%`}</span>
                    </div>
                    <div class="w-full h-2 rounded-full theme-sub-card overflow-hidden">
                        ${r.ongoing && r.total === 0
                            ? `<div class="h-full w-full ongoing-track"></div>`
                            : `<div class="h-full transition-all" style="width:${pct}%; background-color:var(--accent);"></div>`}
                    </div>
                </div>

                <div class="pt-2 border-t theme-border flex items-center justify-between gap-1.5 flex-wrap">
                    <div class="flex items-center gap-1">
                        <button onclick="app.stepReading('${r.id}', -1)" class="btn-secondary px-2.5 py-1 text-xs font-bold">-1</button>
                        <input type="number" value="${r.current}" onchange="app.setReadingDirect('${r.id}', this.value)" class="w-16 input-themed px-2 py-1 text-xs mono text-center">
                        <button onclick="app.stepReading('${r.id}', 1)" class="btn-primary px-2.5 py-1 text-xs font-bold">+1</button>
                    </div>
                    ${r.ongoing ? `<button onclick="app.incrementReleasedTotal('${r.id}')" class="btn-secondary px-2 py-1 text-[11px] font-semibold" title="Saiu capítulo novo">+1 lançado</button>` : ""}
                </div>
            </div>
        `;
    }).join("");
}

// Métodos públicos de Módulo 7: Leituras
Object.assign(window.app, {
    // --- Módulo 7: Leituras ---
    renderReadings,
    setReadingStatusFilter: (st) => {
        activeReadingStatus = st;
        renderReadings();
    },
    openReadingModal: (editId = null) => {
        const r = editId ? state.readings.find(x => x.id === editId) : null;
        document.getElementById("readingModalTitle").textContent = r ? "Editar Leitura" : "Nova Leitura";
        document.getElementById("readEditId").value = r?.id || "";
        document.getElementById("readTitleInput").value = r?.title || "";
        document.getElementById("readTypeInput").value = r?.type || "manga";
        document.getElementById("readStatusInput").value = r?.status || "reading";
        document.getElementById("readOngoingInput").checked = Boolean(r?.ongoing);
        document.getElementById("readUnitInput").value = r?.unit || "cap";
        document.getElementById("readCurrentInput").value = r?.current ?? 0;
        document.getElementById("readTotalInput").value = r?.total > 0 ? r.total : "";
        document.getElementById("readNoteInput").value = r?.note || "";
        window.app.onReadingOngoingToggle();
        document.getElementById("readingModal").classList.remove("hidden");
    },
    onReadingTypeChange: () => {
        const t = document.getElementById("readTypeInput").value;
        document.getElementById("readUnitInput").value = t === "livro" ? "pag" : "cap";
        window.app.onReadingOngoingToggle();
    },
    onReadingOngoingToggle: () => {
        const ongoing = document.getElementById("readOngoingInput").checked;
        const unit = document.getElementById("readUnitInput").value;
        const totalLabel = document.getElementById("readTotalLabel");
        const totalInput = document.getElementById("readTotalInput");
        const statusSelect = document.getElementById("readStatusInput");

        if (ongoing) {
            if (totalLabel) totalLabel.textContent = unit === "pag" ? "Últ. pág (opc.)" : "Últ. cap (opc.)";
            if (totalInput) totalInput.required = false;
            if (statusSelect && statusSelect.value === "reading") statusSelect.value = "ongoing";
        } else {
            if (totalLabel) totalLabel.textContent = "Total *";
            if (totalInput) totalInput.required = true;
            if (statusSelect && statusSelect.value === "ongoing") statusSelect.value = "reading";
        }
    },
    saveReading: (e) => {
        e.preventDefault();
        const editId = document.getElementById("readEditId").value;
        const title = document.getElementById("readTitleInput").value.trim();
        const type = document.getElementById("readTypeInput").value;
        const ongoing = document.getElementById("readOngoingInput").checked;
        let status = document.getElementById("readStatusInput").value;
        const unit = document.getElementById("readUnitInput").value;
        const current = Math.max(0, parseInt(document.getElementById("readCurrentInput").value, 10) || 0);
        let total = parseInt(document.getElementById("readTotalInput").value, 10) || 0;
        const note = document.getElementById("readNoteInput").value.trim();
        if (!title) return;

        if (!ongoing && total < 1) total = Math.max(1, current || 100);
        if (!ongoing && current >= total) status = "completed";
        if (ongoing && status === "completed") status = "ongoing";

        const obj = { id: editId || uid(), title, type, ongoing, status, unit, current, total, note };
        if (editId) {
            const idx = state.readings.findIndex(r => r.id === editId);
            if (idx !== -1) state.readings[idx] = obj;
        } else {
            state.readings.unshift(obj);
        }
        commitUserMutation(editId ? "Editar leitura" : "Nova leitura");
        document.getElementById("readingModal").classList.add("hidden");
        renderReadings();
    },
    stepReading: (id, delta) => {
        const r = state.readings.find(x => x.id === id);
        if (!r) return;
        let next = Math.max(0, (r.current || 0) + delta);
        if (r.ongoing) {
            r.current = next;
            if (r.total > 0 && next > r.total) r.total = next;
        } else {
            r.current = r.total > 0 ? Math.min(r.total, next) : next;
            if (r.total > 0 && r.current >= r.total) r.status = "completed";
            else if (r.status === "completed") r.status = "reading";
        }
        commitUserMutation("Atualizar leitura");
        renderReadings();
    },
    setReadingDirect: (id, val) => {
        const r = state.readings.find(x => x.id === id);
        if (!r) return;
        const num = Math.max(0, parseInt(val, 10) || 0);
        r.current = (!r.ongoing && r.total > 0) ? Math.min(r.total, num) : num;
        if (r.ongoing && r.total > 0 && r.current > r.total) r.total = r.current;
        if (!r.ongoing && r.total > 0 && r.current >= r.total) r.status = "completed";
        commitUserMutation("Editar progresso leitura");
        renderReadings();
    },
    incrementReleasedTotal: (id) => {
        const r = state.readings.find(x => x.id === id);
        if (!r) return;
        r.total = Math.max(r.total || 0, r.current || 0) + 1;
        commitUserMutation("Novo capítulo lançado");
        renderReadings();
        showToast(`Total lançado de "${r.title}" atualizado para ${r.total}!`, "info");
    },
    deleteReading: async (id) => {
        const ok = await showConfirm("Excluir Leitura", "Remover esta obra da sua lista?", "Excluir", true);
        if (!ok) return;
        state.readings = state.readings.filter(x => x.id !== id);
        commitUserMutation("Excluir leitura");
        renderReadings();
    }
});
