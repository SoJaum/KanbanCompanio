// =========================================================
// 14. MÓDULO 4: LISTAS & CHECKLISTS
// =========================================================
function renderLists() {
    const lists = state.lists || [];
    if (!activeListId || !lists.some(l => l.id === activeListId)) {
        activeListId = lists[0]?.id || null;
    }

    const sb = document.getElementById("listsSidebar");
    if (sb) {
        if (lists.length === 0) {
            sb.innerHTML = `<p class="text-xs theme-muted italic">Nenhuma lista criada ainda.</p>`;
        } else {
            sb.innerHTML = lists.map(l => {
                const total = (l.items || []).length;
                const done = (l.items || []).filter(i => i.done).length;
                const active = l.id === activeListId;
                return `
                    <div onclick="app.selectList('${l.id}')" class="p-2.5 rounded-xl border cursor-pointer flex items-center justify-between gap-2 transition-colors ${active ? "nav-item-active" : "theme-sub-card theme-hover"}">
                        <div class="flex items-center gap-2 min-w-0">
                            <span class="text-base shrink-0">${esc(l.icon || "📝")}</span>
                            <span class="text-xs font-bold theme-text truncate">${esc(l.name)}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <span class="mono text-[10px] theme-muted">${done}/${total}</span>
                            <button onclick="event.stopPropagation(); app.deleteList('${l.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    const box = document.getElementById("activeListContainer");
    if (!box) return;
    const cur = lists.find(l => l.id === activeListId);
    if (!cur) {
        box.innerHTML = `<div class="h-full flex flex-col items-center justify-center text-center py-12 theme-muted"><p class="text-sm">Crie sua primeira lista para começar!</p></div>`;
        return;
    }
    const items = cur.items || [];
    const doneCount = items.filter(i => i.done).length;
    const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;

    box.innerHTML = `
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b theme-border pb-3">
                <div class="flex items-center gap-2">
                    <span class="text-xl">${esc(cur.icon || "📝")}</span>
                    <div>
                        <h3 class="font-bold text-base theme-text">${esc(cur.name)}</h3>
                        <p class="text-[11px] theme-muted">${doneCount} de ${items.length} concluídos (${pct}%)</p>
                    </div>
                </div>
                ${doneCount > 0 ? `<button onclick="app.clearDoneListItems()" class="btn-secondary px-3 py-1.5 text-xs font-semibold">Limpar marcados</button>` : ""}
            </div>
            <div class="w-full h-2 rounded-full theme-sub-card overflow-hidden">
                <div class="h-full transition-all" style="width:${pct}%; background-color:var(--accent);"></div>
            </div>
            <form onsubmit="app.addListItem(event)" class="flex gap-2">
                <input type="text" id="newListItemInput" required placeholder="Adicionar item à lista..." class="flex-1 input-themed px-3 py-2 text-sm">
                <button type="submit" class="btn-primary px-4 py-2 text-xs font-bold shrink-0">+ Adicionar</button>
            </form>
            <div class="space-y-2">
                ${items.length === 0 ? `<p class="text-xs theme-muted italic py-4 text-center">Lista vazia.</p>` : items.map(it => `
                    <div class="theme-sub-card px-3 py-2.5 flex items-center justify-between gap-2">
                        <label class="flex items-center gap-2.5 flex-1 cursor-pointer min-w-0">
                            <input type="checkbox" ${it.done ? "checked" : ""} onchange="app.toggleListItem('${it.id}')" class="w-4 h-4 checkbox-accent rounded shrink-0">
                            <span class="text-sm theme-text break-words ${it.done ? "line-through opacity-55" : ""}">${esc(it.text)}</span>
                        </label>
                        <button onclick="app.deleteListItem('${it.id}')" class="btn-danger-ghost p-1 text-xs shrink-0">✕</button>
                    </div>
                `).join("")}
            </div>
        </div>
    `;
}

// Métodos públicos de Módulo 4: Listas
Object.assign(window.app, {
    // --- Módulo 4: Listas ---
    openListModal: () => {
        document.getElementById("newListIcon").value = "📝";
        document.getElementById("newListName").value = "";
        document.getElementById("listModal").classList.remove("hidden");
    },
    saveNewList: (e) => {
        e.preventDefault();
        const icon = document.getElementById("newListIcon").value.trim() || "📝";
        const name = document.getElementById("newListName").value.trim();
        if (!name) return;
        const newList = { id: uid(), icon, name, items: [] };
        state.lists.push(newList);
        activeListId = newList.id;
        commitUserMutation("Nova lista");
        document.getElementById("listModal").classList.add("hidden");
        renderLists();
    },
    selectList: (id) => {
        activeListId = id;
        renderLists();
    },
    deleteList: async (id) => {
        const ok = await showConfirm("Excluir Lista", "Apagar esta lista e todos os itens dela?", "Excluir", true);
        if (!ok) return;
        state.lists = state.lists.filter(l => l.id !== id);
        activeListId = state.lists[0]?.id || null;
        commitUserMutation("Excluir lista");
        renderLists();
    },
    addListItem: (e) => {
        e.preventDefault();
        const inp = document.getElementById("newListItemInput");
        const text = (inp?.value || "").trim();
        const list = state.lists.find(l => l.id === activeListId);
        if (!text || !list) return;
        list.items.push({ id: uid(), text, done: false });
        commitUserMutation("Novo item na lista");
        renderLists();
        document.getElementById("newListItemInput")?.focus();
    },
    toggleListItem: (itemId) => {
        const list = state.lists.find(l => l.id === activeListId);
        const item = list?.items.find(i => i.id === itemId);
        if (!item) return;
        item.done = !item.done;
        commitUserMutation("Marcar item da lista");
        renderLists();
    },
    deleteListItem: (itemId) => {
        const list = state.lists.find(l => l.id === activeListId);
        if (!list) return;
        list.items = list.items.filter(i => i.id !== itemId);
        commitUserMutation("Remover item da lista");
        renderLists();
    },
    clearDoneListItems: () => {
        const list = state.lists.find(l => l.id === activeListId);
        if (!list) return;
        list.items = list.items.filter(i => !i.done);
        commitUserMutation("Limpar itens marcados");
        renderLists();
    }
});
