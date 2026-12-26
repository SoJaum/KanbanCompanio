// =========================================================
// 21.9. MÓDULO 14: INVENTÁRIO & MOCHILA (O QUE LEVAR)
// =========================================================
function ensureInventoryState() {
    if (!state.inventory || typeof state.inventory !== "object") {
        state.inventory = createDefaultInventorySeed(Boolean(currentAccount?.isPrimaryJp));
    }
    if (!Array.isArray(state.inventory.categories) || state.inventory.categories.length === 0) {
        state.inventory.categories = createDefaultInventorySeed(Boolean(currentAccount?.isPrimaryJp)).categories;
    }
    if (!Array.isArray(state.inventory.kits) || state.inventory.kits.length === 0) {
        state.inventory.kits = createDefaultInventorySeed(Boolean(currentAccount?.isPrimaryJp)).kits;
    }
    if (!Array.isArray(state.inventory.items)) state.inventory.items = [];
    return state.inventory;
}

function renderInventoryPackView() {
    const inv = ensureInventoryState();
    const kitSel = document.getElementById("invKitsSelector");
    if (kitSel) {
        kitSel.innerHTML = inv.kits.map(k => {
            const count = inv.items.filter(it => (it.kits || []).includes(k.id)).length;
            const act = Boolean(k.active);
            return `
                <div onclick="app.toggleInvKitActive('${k.id}')" class="p-3 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between gap-2 select-none ${act ? "shadow-md" : "theme-sub-card theme-hover opacity-80"}" style="${act ? `border-color:${k.color}; background: color-mix(in srgb, ${k.color} 16%, var(--bg-input));` : ""}">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="text-lg shrink-0">${esc(k.icon || "🎒")}</span>
                        <div class="min-w-0">
                            <div class="text-xs font-bold theme-text truncate">${esc(k.name)}</div>
                            <div class="text-[10px] mono theme-muted">${count} ${count === 1 ? "item" : "itens"}</div>
                        </div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <span class="w-4 h-4 rounded-full border flex items-center justify-center text-[10px] font-bold" style="${act ? `background:${k.color}; border-color:${k.color}; color:#fff;` : "border-color: var(--border-strong);"}">${act ? "✓" : ""}</span>
                        ${inv.kits.length > 1 ? `<button type="button" onclick="event.stopPropagation(); app.deleteInvKit('${k.id}')" class="btn-danger-ghost p-0.5 text-[10px]" title="Excluir situação">✕</button>` : ""}
                    </div>
                </div>
            `;
        }).join("");
    }

    const packBox = document.getElementById("invPackContainer");
    if (!packBox) return;

    const activeKits = inv.kits.filter(k => k.active);
    if (activeKits.length === 0) {
        packBox.innerHTML = `
            <div class="text-center py-8 space-y-2">
                <div class="text-3xl">🎒</div>
                <div class="text-sm font-bold theme-text">Marque uma situação acima para ver o que levar</div>
                <p class="text-xs theme-muted">Por exemplo, clique em <strong>🎲 Vou Mestrar RPG</strong> para abrir a lista da sua mesa na hora.</p>
            </div>
        `;
        return;
    }

    const activeKitIds = new Set(activeKits.map(k => k.id));
    const neededItems = inv.items.filter(it => (it.kits || []).some(kid => activeKitIds.has(kid)));
    const packedCount = neededItems.filter(it => it.packed).length;
    const totalNeeded = neededItems.length;
    const pct = totalNeeded ? Math.round((packedCount / totalNeeded) * 100) : 0;
    const allReady = totalNeeded > 0 && packedCount === totalNeeded;

    // Agrupa os itens necessários por categoria
    const grouped = [];
    inv.categories.forEach(cat => {
        const list = neededItems.filter(it => it.category === cat.id);
        if (list.length > 0) grouped.push({ cat, list });
    });
    const otherList = neededItems.filter(it => !inv.categories.some(c => c.id === it.category));
    if (otherList.length > 0) {
        grouped.push({ cat: { id: "other", name: "Outros", icon: "📦", color: "#71717a" }, list: otherList });
    }

    const activeNames = activeKits.map(k => `${k.icon} ${k.name}`).join(" + ");

    packBox.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b theme-border pb-3">
            <div class="min-w-0">
                <div class="text-[10px] font-bold uppercase tracking-widest theme-accent-text">CHECKLIST DA MOCHILA</div>
                <h4 class="font-bold text-sm sm:text-base theme-text truncate">${esc(activeNames)}</h4>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap shrink-0">
                <span class="mono text-xs font-bold px-2.5 py-1 rounded-full ${allReady ? "badge-emerald" : "tag-pill"}">${packedCount}/${totalNeeded} (${pct}%)</span>
                ${packedCount > 0 ? `<button onclick="app.resetInvPacked()" class="btn-secondary px-2.5 py-1.5 text-xs font-semibold" title="Desmarcar tudo para próxima vez">↺ Desmarcar</button>` : ""}
                <button onclick="app.openInvItemModal(null, true)" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Item aqui</button>
            </div>
        </div>

        <div class="w-full h-2.5 rounded-full theme-sub-card overflow-hidden">
            <div class="h-full transition-all duration-300" style="width:${pct}%; background-color:${allReady ? "#10b981" : "var(--accent)"};"></div>
        </div>

        ${allReady ? `
            <div class="badge-emerald px-4 py-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-between gap-2">
                <span>✅ Tudo conferido e na mochila! Pronto para sair.</span>
                <button onclick="app.resetInvPacked()" class="btn-secondary px-2.5 py-1 text-[11px] font-semibold shrink-0">Resetar</button>
            </div>
        ` : ""}

        ${totalNeeded === 0 ? `
            <div class="theme-sub-card p-6 text-center space-y-2">
                <p class="text-xs theme-muted">Nenhum item vinculado a esta situação ainda.</p>
                <button onclick="app.openInvItemModal(null, true)" class="btn-primary px-3.5 py-2 text-xs font-bold">+ Cadastrar Primeiro Item</button>
            </div>
        ` : `
            <div class="space-y-4">
                ${grouped.map(({ cat, list }) => `
                    <div class="space-y-2">
                        <div class="flex items-center gap-1.5 text-xs font-bold theme-muted uppercase tracking-wider">
                            <span>${esc(cat.icon)}</span>
                            <span>${esc(cat.name)}</span>
                            <span class="mono text-[10px] opacity-75">(${list.filter(i => i.packed).length}/${list.length})</span>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            ${list.map(it => `
                                <div class="theme-sub-card px-3 py-2.5 flex items-start justify-between gap-2 transition-all ${it.packed ? "opacity-60" : ""}" style="border-left: 3px solid ${cat.color};">
                                    <label class="flex items-start gap-2.5 flex-1 cursor-pointer min-w-0">
                                        <input type="checkbox" ${it.packed ? "checked" : ""} onchange="app.toggleInvItemPacked('${it.id}')" class="w-4 h-4 mt-0.5 checkbox-accent rounded shrink-0">
                                        <div class="min-w-0 flex-1">
                                            <div class="text-xs sm:text-sm font-bold theme-text break-words ${it.packed ? "line-through" : ""}">
                                                ${esc(it.name)}${it.qty > 1 ? ` <span class="mono text-[11px] theme-accent-text">×${it.qty}</span>` : ""}
                                            </div>
                                            ${(it.location || it.note) ? `<div class="text-[11px] theme-muted truncate">${it.location ? `📍 ${esc(it.location)}` : ""}${it.location && it.note ? " • " : ""}${it.note ? esc(it.note) : ""}</div>` : ""}
                                        </div>
                                    </label>
                                    <button onclick="app.openInvItemModal('${it.id}')" class="btn-ghost p-1 text-xs shrink-0" title="Editar item">✏️</button>
                                </div>
                            `).join("")}
                        </div>
                    </div>
                `).join("")}
            </div>
        `}
    `;
}

function renderInventoryCatalogView() {
    const inv = ensureInventoryState();
    const catEl = document.getElementById("invCategoryFilters");
    if (catEl) {
        catEl.innerHTML = [
            `<button onclick="app.setInvCatFilter('all')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${activeInvCatFilter === "all" ? "btn-primary" : "btn-secondary"}">Todas (${inv.items.length})</button>`,
            ...inv.categories.map(c => {
                const cnt = inv.items.filter(it => it.category === c.id).length;
                const act = activeInvCatFilter === c.id;
                return `<button onclick="app.setInvCatFilter('${c.id}')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${act ? "btn-primary" : "btn-secondary"}">${esc(c.icon)} ${esc(c.name)} (${cnt})</button>`;
            })
        ].join("");
    }

    const kitSel = document.getElementById("invKitFilterSelect");
    if (kitSel) {
        const prev = kitSel.value || "all";
        kitSel.innerHTML = `<option value="all">Todas situações</option>` +
            inv.kits.map(k => `<option value="${k.id}">${esc(k.icon)} ${esc(k.name)}</option>`).join("");
        kitSel.value = Array.from(kitSel.options).some(o => o.value === prev) ? prev : "all";
    }

    const q = (document.getElementById("invSearchInput")?.value || "").trim().toLowerCase();
    const kitF = kitSel?.value || "all";

    const filtered = inv.items.filter(it => {
        if (activeInvCatFilter !== "all" && it.category !== activeInvCatFilter) return false;
        if (kitF !== "all" && !(it.kits || []).includes(kitF)) return false;
        if (!q) return true;
        return `${it.name} ${it.location} ${it.note}`.toLowerCase().includes(q);
    });

    const grid = document.getElementById("invCatalogGrid");
    if (!grid) return;
    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full theme-surface-card p-8 text-center theme-muted text-sm">Nenhum item encontrado neste filtro.</div>`;
        return;
    }

    grid.innerHTML = filtered.map(it => {
        const cat = inv.categories.find(c => c.id === it.category) || { name: "Outros", icon: "📦", color: "#71717a" };
        const itemKits = (it.kits || []).map(kid => inv.kits.find(k => k.id === kid)).filter(Boolean);
        return `
            <div class="theme-surface-card p-3.5 space-y-2.5 flex flex-col" style="border-left: 4px solid ${cat.color};">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style="background:${cat.color};">${esc(cat.icon)} ${esc(cat.name)}</span>
                        <h4 class="font-bold text-sm theme-text mt-1.5 break-words">${esc(it.name)}${it.qty > 1 ? ` <span class="mono text-xs theme-accent-text">×${it.qty}</span>` : ""}</h4>
                    </div>
                    <div class="flex items-center gap-0.5 shrink-0">
                        <button onclick="app.openInvItemModal('${it.id}')" class="btn-ghost p-1 text-xs">✏️</button>
                        <button onclick="app.deleteInvItem('${it.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                    </div>
                </div>
                ${it.location ? `<div class="text-xs theme-muted">📍 ${esc(it.location)}</div>` : ""}
                ${it.note ? `<p class="text-[11px] theme-muted">${esc(it.note)}</p>` : ""}
                <div class="pt-2 border-t theme-border flex flex-wrap gap-1 mt-auto">
                    ${itemKits.length > 0
                        ? itemKits.map(k => `<span class="tag-pill text-[10px] font-semibold px-2 py-0.5 rounded-full">${esc(k.icon)} ${esc(k.name)}</span>`).join("")
                        : `<span class="text-[10px] theme-muted italic">Sem situação vinculada</span>`}
                </div>
            </div>
        `;
    }).join("");
}

function renderInventory() {
    document.querySelectorAll(".inv-subtab-btn").forEach(btn => {
        const act = btn.dataset.invtab === activeInvTab;
        btn.className = `inv-subtab-btn px-3 py-2 text-xs font-bold shrink-0 ${act ? "btn-primary" : "btn-ghost"}`;
    });
    document.querySelectorAll(".inv-subview").forEach(el => {
        el.classList.toggle("hidden", el.id !== `invSub-${activeInvTab}`);
    });

    renderInventoryPackView();
    renderInventoryCatalogView();
}

// Métodos públicos de Módulo 14: Inventário & Mochila
Object.assign(window.app, {
    // --- Módulo 14: Inventário & Mochila ---
    renderInventory,
    setInvTab: (tab) => {
        activeInvTab = tab === "catalog" ? "catalog" : "pack";
        renderInventory();
    },
    setInvCatFilter: (catId) => {
        activeInvCatFilter = catId || "all";
        renderInventory();
    },
    toggleInvKitActive: (kitId) => {
        const inv = ensureInventoryState();
        const k = inv.kits.find(x => x.id === kitId);
        if (!k) return;
        k.active = !k.active;
        commitUserMutation("Alternar situação do inventário");
        renderInventory();
    },
    toggleInvItemPacked: (itemId) => {
        const inv = ensureInventoryState();
        const it = inv.items.find(x => x.id === itemId);
        if (!it) return;
        it.packed = !it.packed;
        commitUserMutation("Marcar item na mochila");
        renderInventory();
    },
    resetInvPacked: () => {
        const inv = ensureInventoryState();
        inv.items.forEach(it => { it.packed = false; });
        commitUserMutation("Resetar checklist da mochila");
        renderInventory();
        showToast("Checklist da mochila resetado!", "info");
    },
    openInvItemModal: (editId = null, preselectActiveKits = false) => {
        const inv = ensureInventoryState();
        const it = editId ? inv.items.find(x => x.id === editId) : null;
        document.getElementById("invItemModalTitle").textContent = it ? "✏️ Editar Item" : "🎒 Novo Item no Inventário";
        document.getElementById("invItemEditId").value = it?.id || "";
        document.getElementById("invItemNameInput").value = it?.name || "";
        document.getElementById("invItemQtyInput").value = String(it?.qty || 1);
        document.getElementById("invItemLocInput").value = it?.location || "";
        document.getElementById("invItemNoteInput").value = it?.note || "";

        const catSel = document.getElementById("invItemCatInput");
        if (catSel) {
            catSel.innerHTML = inv.categories.map(c => `<option value="${c.id}">${esc(c.icon)} ${esc(c.name)}</option>`).join("");
            catSel.value = it?.category || (activeInvCatFilter !== "all" ? activeInvCatFilter : (inv.categories[0]?.id || ""));
        }

        const kitBox = document.getElementById("invItemKitsCheckboxes");
        if (kitBox) {
            const selectedKits = it
                ? new Set(it.kits || [])
                : new Set(preselectActiveKits ? inv.kits.filter(k => k.active).map(k => k.id) : []);
            kitBox.innerHTML = inv.kits.map(k => `
                <label class="theme-sub-card px-2.5 py-2 flex items-center gap-2 text-xs cursor-pointer select-none">
                    <input type="checkbox" value="${k.id}" ${selectedKits.has(k.id) ? "checked" : ""} class="inv-item-kit-chk w-3.5 h-3.5 checkbox-accent rounded">
                    <span class="theme-text truncate">${esc(k.icon)} ${esc(k.name)}</span>
                </label>
            `).join("");
        }

        document.getElementById("invItemModal").classList.remove("hidden");
    },
    saveInvItem: (e) => {
        e.preventDefault();
        const inv = ensureInventoryState();
        const editId = document.getElementById("invItemEditId").value;
        const name = document.getElementById("invItemNameInput").value.trim();
        const category = document.getElementById("invItemCatInput").value;
        const qty = Math.max(1, parseInt(document.getElementById("invItemQtyInput").value, 10) || 1);
        const location = document.getElementById("invItemLocInput").value.trim();
        const note = document.getElementById("invItemNoteInput").value.trim();
        const kits = Array.from(document.querySelectorAll(".inv-item-kit-chk:checked")).map(cb => cb.value);
        if (!name) return;

        if (editId) {
            const idx = inv.items.findIndex(x => x.id === editId);
            if (idx !== -1) inv.items[idx] = { ...inv.items[idx], name, category, qty, location, note, kits };
        } else {
            inv.items.unshift({ id: uid(), name, category, qty, location, note, kits, packed: false });
        }

        commitUserMutation(editId ? "Editar item inventário" : "Novo item inventário");
        document.getElementById("invItemModal").classList.add("hidden");
        renderInventory();
        showToast(editId ? "Item atualizado!" : "Item adicionado ao inventário!", "success");
    },
    deleteInvItem: async (id) => {
        const ok = await showConfirm("Excluir Item", "Remover este item do inventário?", "Excluir", true);
        if (!ok) return;
        const inv = ensureInventoryState();
        inv.items = inv.items.filter(x => x.id !== id);
        commitUserMutation("Excluir item inventário");
        renderInventory();
    },
    openInvKitModal: () => {
        document.getElementById("invKitIconInput").value = "🎯";
        document.getElementById("invKitNameInput").value = "";
        document.getElementById("invKitColorInput").value = "#7852ee";
        document.getElementById("invKitModal").classList.remove("hidden");
    },
    saveInvKit: (e) => {
        e.preventDefault();
        const inv = ensureInventoryState();
        const icon = document.getElementById("invKitIconInput").value.trim() || "🎒";
        const name = document.getElementById("invKitNameInput").value.trim();
        const color = document.getElementById("invKitColorInput").value || "#7852ee";
        if (!name) return;
        inv.kits.push({ id: uid(), name, icon, color, active: true });
        commitUserMutation("Nova situação de inventário");
        document.getElementById("invKitModal").classList.add("hidden");
        renderInventory();
        showToast(`Situação "${name}" criada!`, "success");
    },
    deleteInvKit: async (kitId) => {
        const inv = ensureInventoryState();
        const k = inv.kits.find(x => x.id === kitId);
        if (!k) return;
        const ok = await showConfirm("Excluir Situação", `Remover a situação "${k.name}"? (Os itens continuam no catálogo.)`, "Excluir", true);
        if (!ok) return;
        inv.kits = inv.kits.filter(x => x.id !== kitId);
        inv.items.forEach(it => { it.kits = (it.kits || []).filter(kid => kid !== kitId); });
        commitUserMutation("Excluir situação inventário");
        renderInventory();
    },
    openInvCatModal: () => {
        document.getElementById("invCatIconInput").value = "📦";
        document.getElementById("invCatNameInput").value = "";
        document.getElementById("invCatColorInput").value = "#0ea5e9";
        document.getElementById("invCatModal").classList.remove("hidden");
    },
    saveInvCategory: (e) => {
        e.preventDefault();
        const inv = ensureInventoryState();
        const icon = document.getElementById("invCatIconInput").value.trim() || "📦";
        const name = document.getElementById("invCatNameInput").value.trim();
        const color = document.getElementById("invCatColorInput").value || "#0ea5e9";
        if (!name) return;
        inv.categories.push({ id: uid(), name, icon, color });
        commitUserMutation("Nova categoria de inventário");
        document.getElementById("invCatModal").classList.add("hidden");
        renderInventory();
        showToast(`Categoria "${name}" criada!`, "success");
    }
});
