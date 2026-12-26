// =========================================================
// 11. MÓDULO 1: KANBAN (QUADRO INFINITO + LISTA + ARRASTAR)
// =========================================================
function updateZoomUI() {
    const container = document.getElementById("canvas-container");
    const display = document.getElementById("zoomLevelDisplay");
    if (container) container.style.transform = `scale(${currentZoom})`;
    if (display) display.textContent = `${Math.round(currentZoom * 100)}%`;
}

function setKanbanViewMode(mode) {
    kanbanViewMode = mode === "list" ? "list" : "canvas";
    const canvasW = document.getElementById("kanbanCanvasWrapper");
    const listW = document.getElementById("kanbanListWrapper");
    const btnC = document.getElementById("btnModeCanvas");
    const btnL = document.getElementById("btnModeList");

    if (kanbanViewMode === "canvas") {
        canvasW?.classList.remove("hidden");
        listW?.classList.add("hidden");
        btnC?.classList.add("btn-primary");
        btnC?.classList.remove("btn-ghost");
        btnL?.classList.remove("btn-primary");
        btnL?.classList.add("btn-ghost");
    } else {
        canvasW?.classList.add("hidden");
        listW?.classList.remove("hidden");
        btnL?.classList.add("btn-primary");
        btnL?.classList.remove("btn-ghost");
        btnC?.classList.remove("btn-primary");
        btnC?.classList.add("btn-ghost");
    }
    renderKanban();
}

function drawKanbanLinks() {
    const svg = document.getElementById("linksLayer");
    if (!svg) return;
    svg.innerHTML = "";
    const cards = state.kanban || [];
    cards.forEach(src => {
        if (!Array.isArray(src.links) || src.links.length === 0) return;
        const srcEl = document.getElementById(`kcard-${src.id}`);
        if (!srcEl) return;
        const x1 = (src.x || 0) + (srcEl.offsetWidth || 300) / 2;
        const y1 = (src.y || 0) + (srcEl.offsetHeight || 160) / 2;

        src.links.forEach(targetId => {
            const tgt = cards.find(c => c.id === targetId);
            const tgtEl = document.getElementById(`kcard-${targetId}`);
            if (!tgt || !tgtEl) return;
            const x2 = (tgt.x || 0) + (tgtEl.offsetWidth || 300) / 2;
            const y2 = (tgt.y || 0) + (tgtEl.offsetHeight || 160) / 2;
            const dx = Math.abs(x2 - x1) * 0.45;
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("d", `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`);
            path.setAttribute("class", "svg-link-path");
            svg.appendChild(path);
        });
    });
}

function attachCardPointerDrag(cardEl, entry) {
    const handle = cardEl.querySelector(".drag-handle");
    if (!handle) return;

    handle.addEventListener("pointerdown", (e) => {
        if (e.target.closest("button, select, input")) return;
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        cardEl.classList.add("is-dragging");
        const startX = e.clientX;
        const startY = e.clientY;
        const origX = entry.x || 0;
        const origY = entry.y || 0;
        let moved = false;

        const onMove = (ev) => {
            const dx = (ev.clientX - startX) / currentZoom;
            const dy = (ev.clientY - startY) / currentZoom;
            if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
            entry.x = Math.max(12, Math.min(2660, Math.round(origX + dx)));
            entry.y = Math.max(12, Math.min(2760, Math.round(origY + dy)));
            cardEl.style.left = `${entry.x}px`;
            cardEl.style.top = `${entry.y}px`;
            drawKanbanLinks();
        };

        const onUp = (ev) => {
            handle.releasePointerCapture(ev.pointerId);
            handle.removeEventListener("pointermove", onMove);
            handle.removeEventListener("pointerup", onUp);
            handle.removeEventListener("pointercancel", onUp);
            cardEl.classList.remove("is-dragging");
            if (moved) commitUserMutation("Mover Post-it");
        };

        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onUp);
        handle.addEventListener("pointercancel", onUp);
    });
}

function getKanbanStatusStripe(status) {
    if (status === "done") return "var(--status-done)";
    if (status === "doing") return "var(--status-doing)";
    return "var(--status-todo)";
}

function populateKanbanProjectSelects() {
    const projects = state.projects || [];
    const filterSel = document.getElementById("kanbanProjectFilter");
    if (filterSel) {
        const prev = filterSel.value || "all";
        filterSel.innerHTML = `<option value="all">Todos projetos</option><option value="none">Avulsos (sem projeto)</option>` +
            projects.map(p => `<option value="${esc(p.id)}">📁 ${esc(p.name)}</option>`).join("");
        filterSel.value = Array.from(filterSel.options).some(o => o.value === prev) ? prev : "all";
    }
    ["kdProject", "kmProject"].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const prev = sel.value || "";
        sel.innerHTML = `<option value="">-- Nenhum projeto --</option>` +
            projects.map(p => `<option value="${esc(p.id)}">📁 ${esc(p.name)} (${esc(p.prefix || deriveProjectPrefix(p.name))})</option>`).join("");
        sel.value = Array.from(sel.options).some(o => o.value === prev) ? prev : "";
    });
}

function getKanbanProjectMeta(card) {
    if (!card) return null;
    const projects = state.projects || [];
    if (card.featureId) {
        for (const p of projects) {
            const idx = (p.features || []).findIndex(f => f.id === card.featureId || f.kanbanId === card.id);
            if (idx !== -1) {
                return { proj: p, feat: p.features[idx], stepNum: idx + 1 };
            }
        }
    }
    if (card.projectId) {
        const p = projects.find(x => x.id === card.projectId);
        if (p) return { proj: p, feat: null, stepNum: 0 };
    }
    return null;
}

function renderKanban() {
    populateKanbanProjectSelects();
    const q = (document.getElementById("kanbanSearch")?.value || "").trim().toLowerCase();
    const statusF = document.getElementById("kanbanStatusFilter")?.value || "all";
    const projF = document.getElementById("kanbanProjectFilter")?.value || "all";
    const physF = document.getElementById("kanbanPhysicalFilter")?.value || "all";

    const allKanban = state.kanban || [];
    const physCnt = allKanban.filter(k => k.onPhysicalBoard).length;
    const digiCnt = allKanban.length - physCnt;
    const physCounterEl = document.getElementById("kanbanPhysicalCounter");
    if (physCounterEl) {
        physCounterEl.innerHTML = `<span title="Colados no mural físico">📌 ${physCnt}</span><span class="opacity-40">|</span><span title="Apenas digitais">💻 ${digiCnt}</span>`;
    }

    const filtered = allKanban.filter(k => {
        if (statusF !== "all" && k.status !== statusF) return false;
        if (projF === "none" && k.projectId) return false;
        if (projF !== "all" && projF !== "none" && k.projectId !== projF) return false;
        if (physF === "physical" && !k.onPhysicalBoard) return false;
        if (physF === "digital" && k.onPhysicalBoard) return false;
        if (!q) return true;
        const meta = getKanbanProjectMeta(k);
        const pName = meta?.proj?.name || "";
        return `${k.code} ${k.title} ${k.tag} ${k.desc} ${pName}`.toLowerCase().includes(q);
    });

    const emptyCanvas = document.getElementById("kanbanEmptyCanvas");
    if (emptyCanvas) {
        emptyCanvas.classList.toggle("hidden", filtered.length > 0);
        emptyCanvas.classList.toggle("flex", filtered.length === 0);
    }

    if (kanbanViewMode === "canvas") {
        const grid = document.getElementById("kanbanCanvasGrid");
        if (!grid) return;
        grid.innerHTML = "";
        filtered.forEach((k, idx) => {
            if (typeof k.x !== "number") k.x = 60 + (idx % 4) * 330;
            if (typeof k.y !== "number") k.y = 60 + Math.floor(idx / 4) * 230;
            const diff = DIFFICULTY_META[k.difficulty] || DIFFICULTY_META.medium;
            const pMeta = getKanbanProjectMeta(k);
            const card = document.createElement("div");
            card.id = `kcard-${k.id}`;
            card.className = "kanban-card overflow-hidden";
            card.style.left = `${k.x}px`;
            card.style.top = `${k.y}px`;
            card.style.borderTop = `3px solid ${getKanbanStatusStripe(k.status)}`;
            if (pMeta?.proj?.color) {
                card.style.borderLeft = `4px solid ${pMeta.proj.color}`;
            }

            const projPillHtml = pMeta ? `
                <button type="button" onclick="app.jumpToProjectRoadmap('${esc(pMeta.proj.id)}')" class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full theme-sub-card theme-hover max-w-full" title="Abrir Roadmap deste projeto">
                    <span class="w-2 h-2 rounded-full shrink-0" style="background:${pMeta.proj.color};"></span>
                    <span class="truncate theme-text">${esc(pMeta.proj.name)}${pMeta.stepNum ? ` • Passo #${pMeta.stepNum}` : ""}</span>
                </button>
            ` : "";

            card.innerHTML = `
                <div class="drag-handle px-3 py-2 theme-panel-alt border-b theme-border flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="mono text-xs font-bold theme-accent-text shrink-0">${esc(k.code)}</span>
                        ${k.tag ? `<span class="tag-pill text-[10px] px-1.5 py-0.5 rounded-full truncate">${esc(k.tag)}</span>` : ""}
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button onclick="app.cycleTaskDifficulty('kanban', '${k.id}')" class="${diff.cls} text-[10px] font-bold px-1.5 py-0.5 rounded-full" title="Clique para alternar dificuldade">${diff.short}</button>
                        <button onclick="app.openLinkModal('${k.id}')" class="btn-ghost p-1 text-xs" title="Ligar dependências">🔗</button>
                        <button onclick="app.openKanbanForm('${k.id}')" class="btn-ghost p-1 text-xs" title="Editar">✏️</button>
                        <button onclick="app.deleteKanbanEntry('${k.id}')" class="btn-danger-ghost p-1 text-xs" title="Excluir">🗑️</button>
                    </div>
                </div>
                <div class="p-3 space-y-2">
                    ${projPillHtml}
                    <h4 class="font-bold text-sm theme-text leading-snug ${k.status === "done" ? "line-through opacity-65" : ""}">${esc(k.title)}</h4>
                    ${k.desc ? `<p class="text-xs theme-muted whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">${esc(k.desc)}</p>` : ""}
                    <div class="pt-2 border-t theme-border flex items-center justify-between gap-1.5 flex-wrap">
                        <select onchange="app.changeKanbanStatus('${k.id}', this.value)" class="input-themed px-2 py-1 text-[11px] font-semibold">
                            <option value="todo" ${k.status === "todo" ? "selected" : ""}>A Fazer</option>
                            <option value="doing" ${k.status === "doing" ? "selected" : ""}>Em Andamento</option>
                            <option value="done" ${k.status === "done" ? "selected" : ""}>Concluído</option>
                        </select>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button type="button" onclick="app.toggleKanbanPhysical('${k.id}')" class="${k.onPhysicalBoard ? "badge-amber font-bold" : "btn-secondary opacity-75"} px-2 py-0.5 rounded-full text-[10px] transition-all" title="${k.onPhysicalBoard ? "Está no mural físico — clique para marcar como só digital" : "Só digital — clique para marcar que está no mural físico"}">
                                ${k.onPhysicalBoard ? "📌 No Mural" : "💻 Digital"}
                            </button>
                            ${(k.links && k.links.length) ? `<span class="text-[10px] mono theme-muted">🔗 ${k.links.length}</span>` : ""}
                        </div>
                    </div>
                </div>
            `;
            attachCardPointerDrag(card, k);
            grid.appendChild(card);
        });
        requestAnimationFrame(drawKanbanLinks);
        updateZoomUI();
    } else {
        const listGrid = document.getElementById("kanbanListGrid");
        if (!listGrid) return;
        if (filtered.length === 0) {
            listGrid.innerHTML = `<div class="col-span-full theme-surface-card p-8 text-center theme-muted text-sm">Nenhum post-it encontrado.</div>`;
            return;
        }
        listGrid.innerHTML = filtered.map(k => {
            const diff = DIFFICULTY_META[k.difficulty] || DIFFICULTY_META.medium;
            const pMeta = getKanbanProjectMeta(k);
            const projPillHtml = pMeta ? `
                <button type="button" onclick="app.jumpToProjectRoadmap('${esc(pMeta.proj.id)}')" class="inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full theme-sub-card theme-hover w-fit max-w-full" title="Abrir Roadmap deste projeto">
                    <span class="w-2 h-2 rounded-full shrink-0" style="background:${pMeta.proj.color};"></span>
                    <span class="truncate theme-text">${esc(pMeta.proj.name)}${pMeta.stepNum ? ` • Passo #${pMeta.stepNum}` : ""}</span>
                </button>
            ` : "";
            return `
                <div id="klist-${k.id}" class="theme-surface-card overflow-hidden flex flex-col" style="border-top: 3px solid ${getKanbanStatusStripe(k.status)}; ${pMeta?.proj?.color ? `border-left: 4px solid ${pMeta.proj.color};` : ""}">
                    <div class="px-3.5 py-2.5 theme-panel-alt border-b theme-border flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5 min-w-0">
                            <span class="mono text-xs font-bold theme-accent-text">${esc(k.code)}</span>
                            ${k.tag ? `<span class="tag-pill text-[10px] px-2 py-0.5 rounded-full truncate">${esc(k.tag)}</span>` : ""}
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button onclick="app.cycleTaskDifficulty('kanban', '${k.id}')" class="${diff.cls} text-[10px] font-bold px-1.5 py-0.5 rounded-full">${diff.short}</button>
                            <button onclick="app.openKanbanForm('${k.id}')" class="btn-ghost p-1 text-xs">✏️</button>
                            <button onclick="app.deleteKanbanEntry('${k.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                        </div>
                    </div>
                    <div class="p-3.5 space-y-2 flex-1 flex flex-col">
                        ${projPillHtml}
                        <h4 class="font-bold text-sm theme-text ${k.status === "done" ? "line-through opacity-65" : ""}">${esc(k.title)}</h4>
                        ${k.desc ? `<p class="text-xs theme-muted whitespace-pre-wrap flex-1">${esc(k.desc)}</p>` : `<div class="flex-1"></div>`}
                        <div class="pt-2 border-t theme-border flex items-center justify-between gap-2 flex-wrap">
                            <select onchange="app.changeKanbanStatus('${k.id}', this.value)" class="input-themed px-2 py-1 text-xs font-semibold">
                                <option value="todo" ${k.status === "todo" ? "selected" : ""}>A Fazer</option>
                                <option value="doing" ${k.status === "doing" ? "selected" : ""}>Em Andamento</option>
                                <option value="done" ${k.status === "done" ? "selected" : ""}>Concluído</option>
                            </select>
                            <button type="button" onclick="app.toggleKanbanPhysical('${k.id}')" class="${k.onPhysicalBoard ? "badge-amber font-bold" : "btn-secondary opacity-75"} px-2.5 py-1 rounded-full text-[11px] transition-all" title="${k.onPhysicalBoard ? "Está no mural físico — clique para marcar como só digital" : "Só digital — clique para marcar que está no mural físico"}">
                                ${k.onPhysicalBoard ? "📌 No Mural" : "💻 Só Digital"}
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join("");
    }
}

// Métodos públicos de Módulo 1: Kanban
Object.assign(window.app, {
    // --- Módulo 1: Kanban ---
    renderKanban,
    setKanbanViewMode,
    changeZoom: (delta) => {
        currentZoom = Math.max(0.3, Math.min(2, +(currentZoom + delta).toFixed(2)));
        updateZoomUI();
    },
    resetZoom: () => {
        currentZoom = 1;
        updateZoomUI();
    },
    openKanbanForm: (editId = null) => {
        populateKanbanProjectSelects();
        const entry = editId ? (state.kanban || []).find(e => e.id === editId) : null;
        const meta = entry ? getKanbanProjectMeta(entry) : null;
        const isDesktop = window.innerWidth >= 768;
        const p = isDesktop ? "kd" : "km";

        document.getElementById(isDesktop ? "desktopKanbanFormTitle" : "mobileKanbanFormTitle").textContent = entry ? "Editar Post-it" : "Novo Post-it Digital";
        document.getElementById(`${p}Id`).value = entry?.id || "";
        document.getElementById(`${p}Code`).value = entry?.code || "";
        document.getElementById(`${p}Status`).value = entry?.status || "todo";
        document.getElementById(`${p}Difficulty`).value = entry?.difficulty || "medium";
        document.getElementById(`${p}Title`).value = entry?.title || "";
        document.getElementById(`${p}Tag`).value = entry?.tag || "";
        document.getElementById(`${p}Desc`).value = entry?.desc || "";
        const projSel = document.getElementById(`${p}Project`);
        if (projSel) projSel.value = entry?.projectId || meta?.proj?.id || "";
        const physChk = document.getElementById(`${p}Physical`);
        if (physChk) physChk.checked = Boolean(entry?.onPhysicalBoard);

        const hintEl = document.getElementById(`${p}RoadmapHint`);
        if (hintEl) {
            if (meta?.feat) {
                hintEl.textContent = `🔗 Sincronizado com o Passo #${meta.stepNum} de "${meta.proj.name}"`;
                hintEl.classList.remove("hidden");
            } else {
                hintEl.textContent = "";
                hintEl.classList.add("hidden");
            }
        }

        if (isDesktop) {
            const drawer = document.getElementById("kanbanDesktopDrawer");
            drawer.classList.remove("hidden");
            drawer.classList.add("flex");
            document.getElementById("kdCode").focus();
        } else {
            document.getElementById("kanbanFormModal").classList.remove("hidden");
        }
    },
    closeKanbanForm: () => {
        const drawer = document.getElementById("kanbanDesktopDrawer");
        if (drawer) {
            drawer.classList.add("hidden");
            drawer.classList.remove("flex");
        }
        document.getElementById("kanbanFormModal")?.classList.add("hidden");
    },
    saveKanbanEntry: (e, source) => {
        e.preventDefault();
        const p = source === "mobile" ? "km" : "kd";
        const id = document.getElementById(`${p}Id`).value;
        const code = document.getElementById(`${p}Code`).value.trim();
        const status = document.getElementById(`${p}Status`).value;
        const difficulty = document.getElementById(`${p}Difficulty`)?.value || "medium";
        const title = document.getElementById(`${p}Title`).value.trim();
        const tag = document.getElementById(`${p}Tag`).value.trim();
        const desc = document.getElementById(`${p}Desc`).value.trim();
        const projectId = document.getElementById(`${p}Project`)?.value || "";
        const onPhysicalBoard = Boolean(document.getElementById(`${p}Physical`)?.checked);
        if (!code || !title) return;

        if (id) {
            const idx = state.kanban.findIndex(k => k.id === id);
            if (idx !== -1) {
                const prevStatus = state.kanban[idx].status;
                const prevProj = state.kanban[idx].projectId;
                const keepFeatureId = (prevProj === projectId) ? (state.kanban[idx].featureId || "") : "";
                if (!keepFeatureId && state.kanban[idx].featureId) {
                    (state.projects || []).forEach(pr => (pr.features || []).forEach(ft => { if (ft.kanbanId === id) ft.kanbanId = ""; }));
                }
                state.kanban[idx] = { ...state.kanban[idx], code, status, difficulty, title, tag, desc, projectId, featureId: keepFeatureId, onPhysicalBoard, timestamp: Date.now() };
                syncKanbanCardToRoadmap(state.kanban[idx], prevStatus);
            }
        } else {
            const cw = document.getElementById("kanbanCanvasWrapper");
            const posX = cw ? Math.max(40, Math.round((cw.scrollLeft + 120) / currentZoom)) : 80;
            const posY = cw ? Math.max(40, Math.round((cw.scrollTop + 90) / currentZoom)) : 80;
            state.kanban.push({
                id: uid(), code, status, difficulty, title, tag, desc, projectId, featureId: "", onPhysicalBoard,
                timestamp: Date.now(), x: posX, y: posY, links: []
            });
        }

        commitUserMutation(id ? "Editar Post-it" : "Novo Post-it");
        renderKanban();
        renderProjects();
        renderEnergy();
        window.app.closeKanbanForm();
        showToast(id ? "Post-it atualizado!" : "Post-it salvo!", "success");
    },
    toggleKanbanPhysical: (id) => {
        const item = (state.kanban || []).find(k => k.id === id);
        if (!item) return;
        item.onPhysicalBoard = !item.onPhysicalBoard;
        commitUserMutation(item.onPhysicalBoard ? "Marcar Post-it no mural físico" : "Remover Post-it do mural físico");
        renderKanban();
        showToast(item.onPhysicalBoard ? `📌 ${item.code} marcado como no mural físico!` : `💻 ${item.code} marcado como só digital.`, "info");
    },
    changeKanbanStatus: (id, newStatus) => {
        const item = state.kanban.find(k => k.id === id);
        if (!item) return;
        const prevStatus = item.status;
        item.status = newStatus;
        syncKanbanCardToRoadmap(item, prevStatus);
        commitUserMutation("Alterar estágio Post-it");
        renderKanban();
        renderProjects();
        renderEnergy();
    },
    deleteKanbanEntry: async (id) => {
        const ok = await showConfirm("Excluir Post-it", "Remover este cartão do quadro permanentemente? (Se estiver ligado a um passo do Roadmap, o passo continua salvo.)", "Excluir", true);
        if (!ok) return;
        state.kanban = state.kanban.filter(k => k.id !== id);
        state.kanban.forEach(k => {
            if (Array.isArray(k.links)) k.links = k.links.filter(l => l !== id);
        });
        (state.projects || []).forEach(pr => {
            (pr.features || []).forEach(ft => {
                if (ft.kanbanId === id) ft.kanbanId = "";
            });
        });
        commitUserMutation("Excluir Post-it");
        renderKanban();
        renderProjects();
        renderEnergy();
    },
    openLinkModal: (id) => {
        activeLinkingCardId = id;
        const source = state.kanban.find(k => k.id === id);
        if (!source) return;
        const others = state.kanban.filter(k => k.id !== id);
        const list = document.getElementById("linkModalList");

        if (others.length === 0) {
            list.innerHTML = `<p class="text-xs theme-muted italic py-2">Crie outros post-its para criar ligações.</p>`;
        } else {
            list.innerHTML = others.map(t => {
                const checked = (source.links || []).includes(t.id);
                return `
                    <label class="theme-sub-card p-2.5 flex items-center gap-3 cursor-pointer theme-hover">
                        <input type="checkbox" value="${t.id}" ${checked ? "checked" : ""} class="w-4 h-4 checkbox-accent rounded">
                        <div class="min-w-0">
                            <div class="mono text-xs font-bold theme-accent-text">${esc(t.code)}</div>
                            <div class="text-xs theme-text truncate">${esc(t.title)}</div>
                        </div>
                    </label>
                `;
            }).join("");
        }
        document.getElementById("linkModal").classList.remove("hidden");
    },
    saveKanbanLinks: () => {
        const source = state.kanban.find(k => k.id === activeLinkingCardId);
        if (source) {
            const boxes = document.querySelectorAll("#linkModalList input[type='checkbox']");
            source.links = Array.from(boxes).filter(b => b.checked).map(b => b.value);
            commitUserMutation("Atualizar ligações Kanban");
            renderKanban();
        }
        document.getElementById("linkModal").classList.add("hidden");
    },
    rollRandomTask: () => {
        const pending = (state.kanban || []).filter(k => k.status !== "done");
        const box = document.getElementById("randomTaskContent");
        if (pending.length === 0) {
            box.innerHTML = `<div class="text-base font-bold text-emerald-400">Tudo limpo! 🎉</div><p class="text-xs theme-muted mt-1">Nenhuma tarefa pendente no momento.</p>`;
        } else {
            const pick = pending[Math.floor(Math.random() * pending.length)];
            box.innerHTML = `
                <div class="mono text-xl font-bold theme-accent-text mb-2">${esc(pick.code)}</div>
                <div class="text-base font-bold theme-text mb-2">${esc(pick.title)}</div>
                ${pick.tag ? `<span class="tag-pill text-[11px] font-semibold px-2.5 py-0.5 rounded-full inline-block mb-2">${esc(pick.tag)}</span>` : ""}
                ${pick.desc ? `<p class="text-xs theme-muted mt-2 text-left whitespace-pre-wrap max-h-32 overflow-y-auto">${esc(pick.desc)}</p>` : ""}
            `;
        }
        document.getElementById("randomModal").classList.remove("hidden");
    }
});
