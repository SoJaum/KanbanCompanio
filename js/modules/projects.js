// =========================================================
// 15. MÓDULO 5: PROJETOS ATIVOS
// =========================================================
function renderProjectColorSwatches(selectedHex) {
    const hidden = document.getElementById("projColorInput");
    if (hidden) hidden.value = selectedHex || "#7852ee";
    const cont = document.getElementById("projectColorSwatches");
    if (!cont) return;
    cont.innerHTML = PROJECT_COLORS.map(c => `
        <button type="button" onclick="app.selectProjectFormColor('${c.hex}')" title="${c.name}" class="w-7 h-7 rounded-full transition-transform hover:scale-110 ${c.hex.toLowerCase() === (selectedHex || "").toLowerCase() ? "ring-2 ring-offset-2 ring-white scale-110" : ""}" style="background-color:${c.hex};"></button>
    `).join("") + `<input type="color" value="${esc(selectedHex || "#7852ee")}" onchange="app.selectProjectFormColor(this.value)" class="w-7 h-7 input-themed p-0.5 cursor-pointer" title="Cor personalizada">`;
}

function getLinkedKanbanCardForStep(feat) {
    if (!feat) return null;
    if (feat.kanbanId) {
        const byId = (state.kanban || []).find(k => k.id === feat.kanbanId);
        if (byId) return byId;
    }
    return (state.kanban || []).find(k => k.featureId === feat.id) || null;
}

function getProjectRoadmapMetrics(proj) {
    const steps = proj?.features || [];
    const total = steps.length;
    const done = steps.filter(f => f.status === "done" || f.done).length;
    const doing = steps.filter(f => f.status === "doing").length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    let currentIndex = steps.findIndex(f => f.status === "doing");
    if (currentIndex === -1) {
        currentIndex = steps.findIndex(f => f.status !== "done" && !f.done);
    }
    const currentStep = currentIndex !== -1 ? steps[currentIndex] : null;

    let nextIndex = -1;
    if (currentIndex !== -1) {
        for (let i = currentIndex + 1; i < steps.length; i++) {
            if (steps[i].status !== "done" && !steps[i].done) {
                nextIndex = i;
                break;
            }
        }
        if (nextIndex === -1) {
            for (let i = 0; i < currentIndex; i++) {
                if (steps[i].status !== "done" && !steps[i].done) {
                    nextIndex = i;
                    break;
                }
            }
        }
    }
    const nextStep = nextIndex !== -1 ? steps[nextIndex] : null;
    const linkedCount = steps.filter(f => Boolean(getLinkedKanbanCardForStep(f))).length;
    const orphanProjCards = (state.kanban || []).filter(k => k.projectId === proj.id && !k.featureId);

    return { total, done, doing, pct, currentStep, currentIndex, nextStep, nextIndex, linkedCount, orphanProjCards };
}

function generateNextProjectPostitCode(proj) {
    const prefix = sanitizeProjectPrefix(proj?.prefix) || deriveProjectPrefix(proj?.name || "PRJ");
    const existingCodes = new Set((state.kanban || []).map(k => String(k.code || "").toUpperCase()));
    let num = 1;
    while (existingCodes.has(`${prefix}-${String(num).padStart(2, "0")}`) && num < 999) {
        num++;
    }
    return `${prefix}-${String(num).padStart(2, "0")}`;
}

function createOrSyncKanbanForStep(proj, feat, forceStatus = null) {
    if (!proj || !feat) return null;
    let card = getLinkedKanbanCardForStep(feat);
    const targetStatus = forceStatus || feat.status || (feat.done ? "done" : "todo");

    if (card) {
        card.status = targetStatus;
        card.title = feat.title;
        card.difficulty = feat.difficulty || "medium";
        card.projectId = proj.id;
        card.featureId = feat.id;
        if (feat.desc && !card.desc) card.desc = feat.desc;
        feat.kanbanId = card.id;
        return card;
    }

    // Posicionamento inteligente no quadro infinito: encadeia ao lado do passo anterior do mesmo projeto
    const steps = proj.features || [];
    const myIdx = steps.findIndex(f => f.id === feat.id);
    let prevCard = null;
    for (let i = myIdx - 1; i >= 0; i--) {
        const c = getLinkedKanbanCardForStep(steps[i]);
        if (c) { prevCard = c; break; }
    }

    let posX = 80 + ((state.kanban || []).length % 4) * 330;
    let posY = 80 + Math.floor((state.kanban || []).length / 4) * 230;
    if (prevCard && typeof prevCard.x === "number" && typeof prevCard.y === "number") {
        posX = prevCard.x + 340;
        posY = prevCard.y;
        if (posX > 2400) {
            posX = 80;
            posY = Math.min(2700, prevCard.y + 240);
        }
    }

    const code = generateNextProjectPostitCode(proj);
    const newCard = {
        id: uid(),
        code,
        title: feat.title,
        tag: feat.phase || proj.name,
        desc: feat.desc || `Passo #${myIdx + 1} do roadmap de ${proj.name}`,
        status: targetStatus,
        difficulty: feat.difficulty || "medium",
        projectId: proj.id,
        featureId: feat.id,
        timestamp: Date.now(),
        x: posX,
        y: posY,
        links: []
    };

    state.kanban.push(newCard);
    feat.kanbanId = newCard.id;

    // Liga automaticamente a seta SVG do passo anterior para este novo passo
    if (prevCard) {
        if (!Array.isArray(prevCard.links)) prevCard.links = [];
        if (!prevCard.links.includes(newCard.id)) prevCard.links.push(newCard.id);
    }
    return newCard;
}

function syncStepToLinkedCard(proj, feat) {
    const card = getLinkedKanbanCardForStep(feat);
    if (!card) return;
    card.status = feat.status;
    card.title = feat.title;
    card.difficulty = feat.difficulty || "medium";
    card.projectId = proj.id;
    card.featureId = feat.id;
}

function handleStepCompletedProgression(proj, completedFeat, hadLinkedCard = false) {
    if (!proj) return;
    const metrics = getProjectRoadmapMetrics(proj);
    if (!metrics.currentStep) {
        showToast(`🎉 Todos os passos de "${proj.name}" foram concluídos!`, "success");
        return;
    }
    const nextStep = metrics.currentStep;
    const nextNum = metrics.currentIndex + 1;

    if (proj.autoPromoteNext) {
        nextStep.status = "doing";
        nextStep.done = false;
        if (hadLinkedCard || getLinkedKanbanCardForStep(nextStep)) {
            const nextCard = createOrSyncKanbanForStep(proj, nextStep, "doing");
            showToast(`✅ Concluído! Próximo passo ativado no Kanban: ${nextCard.code} — ${nextStep.title}`, "success");
        } else {
            showToast(`✅ Concluído! Agora siga para o Passo #${nextNum}: ${nextStep.title}`, "success");
        }
    } else {
        showToast(`✅ Concluído! Próximo passo em ${proj.name}: #${nextNum} ${nextStep.title}`, "info");
    }
}

function syncKanbanCardToRoadmap(card, prevStatus = null) {
    const meta = getKanbanProjectMeta(card);
    if (!meta || !meta.feat) return;
    const { proj, feat } = meta;
    const wasDone = feat.status === "done" || feat.done;

    feat.status = ["todo", "doing", "done"].includes(card.status) ? card.status : "todo";
    feat.done = feat.status === "done";
    feat.difficulty = card.difficulty || "medium";
    feat.title = card.title;
    feat.kanbanId = card.id;

    if (feat.status === "done" && !wasDone && prevStatus !== "done") {
        handleStepCompletedProgression(proj, feat, true);
    }
}

function renderProjects() {
    const projects = state.projects || [];
    if (!activeProjectId || !projects.some(p => p.id === activeProjectId)) {
        activeProjectId = projects[0]?.id || null;
        roadmapPhaseFilter = "all";
    }

    const grid = document.getElementById("projectsGrid");
    if (grid) {
        if (projects.length === 0) {
            grid.innerHTML = `<div class="w-full sm:col-span-full theme-surface-card p-6 sm:p-8 text-center theme-muted text-sm">Nenhum projeto cadastrado. Clique em "+ Projeto" no topo.</div>`;
        } else {
            grid.innerHTML = projects.map(p => {
                const m = getProjectRoadmapMetrics(p);
                const active = p.id === activeProjectId;
                const col = p.color || "#7852ee";
                const stCls = p.status === "Concluído" ? "badge-emerald" : (p.status === "Em Pausa" ? "badge-amber" : "badge-sky");
                const prefix = p.prefix || deriveProjectPrefix(p.name);
                const nextPreview = m.currentStep
                    ? `<div class="theme-sub-card px-2.5 py-1.5 text-[11px] flex items-center gap-1.5 min-w-0">
                           <span class="shrink-0 font-bold" style="color:${col};">${m.currentStep.status === "doing" ? "▶" : "👉"}</span>
                           <span class="theme-text truncate font-medium">#${m.currentIndex + 1} ${esc(m.currentStep.title)}</span>
                       </div>`
                    : (m.total > 0
                        ? `<div class="badge-emerald px-2.5 py-1 rounded-lg text-[11px] font-bold text-center">🎉 Roadmap 100% concluído!</div>`
                        : `<div class="text-[11px] theme-muted italic">Sem passos no roadmap ainda</div>`);

                return `
                    <div onclick="app.selectProject('${p.id}')" class="w-[82vw] max-w-[300px] sm:w-auto sm:max-w-none shrink-0 snap-start theme-surface-card p-3.5 sm:p-4 cursor-pointer space-y-2.5 sm:space-y-3 transition-all ${active ? "ring-2" : ""}" style="border-top: 4px solid ${col}; ${active ? `box-shadow: 0 0 0 1px ${col};` : ""}">
                        <div class="flex items-start justify-between gap-2 min-w-0">
                            <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                <button type="button" onclick="event.stopPropagation(); app.openQuickProjectColor('${p.id}')" class="w-4 h-4 rounded-full shrink-0 border border-white/30 hover:scale-125 transition-transform" style="background-color:${col};" title="Trocar cor do projeto"></button>
                                <h4 class="font-bold text-sm theme-text truncate">${esc(p.name)}</h4>
                                <span class="mono text-[10px] font-bold px-1.5 py-0.5 rounded theme-sub-card theme-muted shrink-0">${esc(prefix)}</span>
                            </div>
                            <div class="flex items-center gap-0.5 shrink-0">
                                <span class="${stCls} text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full">${esc(p.status)}</span>
                                <button onclick="event.stopPropagation(); app.openProjectModal('${p.id}')" class="btn-ghost p-1 text-xs" title="Editar projeto">✏️</button>
                                <button onclick="event.stopPropagation(); app.deleteProject('${p.id}')" class="btn-danger-ghost p-1 text-xs" title="Excluir projeto">🗑️</button>
                            </div>
                        </div>
                        ${p.desc ? `<p class="text-xs theme-muted line-clamp-2">${esc(p.desc)}</p>` : ""}
                        ${nextPreview}
                        <div class="space-y-1">
                            <div class="flex justify-between text-[11px] mono theme-muted">
                                <span>${m.done}/${m.total} passos • 📌 ${m.linkedCount}</span>
                                <span>${m.pct}%</span>
                            </div>
                            <div class="w-full h-1.5 rounded-full theme-sub-card overflow-hidden">
                                <div class="h-full transition-all" style="width:${m.pct}%; background-color:${col};"></div>
                            </div>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    const panel = document.getElementById("activeProjectPanel");
    if (!panel) return;
    const cur = projects.find(p => p.id === activeProjectId);
    if (!cur) {
        panel.innerHTML = `<p class="text-xs theme-muted text-center py-6">Selecione ou crie um projeto acima para montar seu Roadmap guiado.</p>`;
        return;
    }

    const col = cur.color || "#7852ee";
    const prefix = cur.prefix || deriveProjectPrefix(cur.name);
    const steps = cur.features || [];
    const m = getProjectRoadmapMetrics(cur);
    const phases = Array.from(new Set(steps.map(f => f.phase).filter(Boolean)));
    if (roadmapPhaseFilter !== "all" && !phases.includes(roadmapPhaseFilter)) {
        roadmapPhaseFilter = "all";
    }

    // 1) Cartão Guia "AGORA / PRÓXIMO PASSO" (Responsivo para celular e desktop)
    let guideHtml = "";
    if (m.total === 0) {
        guideHtml = `
            <div class="theme-sub-card p-4 sm:p-5 text-center space-y-2 border-dashed">
                <div class="text-2xl">🧭</div>
                <div class="text-sm font-bold theme-text">Monte a trilha de passos de ${esc(cur.name)}</div>
                <p class="text-xs theme-muted max-w-md mx-auto">Adicione abaixo os passos na ordem que deseja executar. O Hub vai destacar sempre o passo da vez e sincronizar direto com seus Post-its do Kanban.</p>
            </div>
        `;
    } else if (!m.currentStep) {
        guideHtml = `
            <div class="badge-emerald p-4 sm:p-5 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                    <span class="text-3xl shrink-0">🏆</span>
                    <div class="min-w-0">
                        <div class="text-sm sm:text-base font-bold">Roadmap 100% Concluído!</div>
                        <div class="text-xs opacity-90">Todos os ${m.total} passos de ${esc(cur.name)} foram finalizados. Adicione novos passos abaixo para a próxima versão.</div>
                    </div>
                </div>
                <button onclick="app.openProjectModal('${cur.id}')" class="btn-secondary w-full sm:w-auto px-3 py-2 text-xs font-bold shrink-0">Atualizar Status</button>
            </div>
        `;
    } else {
        const cs = m.currentStep;
        const csNum = m.currentIndex + 1;
        const isDoing = cs.status === "doing";
        const csCard = getLinkedKanbanCardForStep(cs);
        const csDiff = DIFFICULTY_META[cs.difficulty] || DIFFICULTY_META.medium;
        const csPrioCls = cs.priority === "Alta" ? "badge-red" : (cs.priority === "Baixa" ? "badge-emerald" : "badge-amber");

        guideHtml = `
            <div class="theme-sub-card p-3.5 sm:p-5 space-y-3 relative overflow-hidden min-w-0" style="border: 2px solid ${col}; background: linear-gradient(135deg, color-mix(in srgb, ${col} 12%, var(--bg-input)) 0%, var(--bg-input) 70%);">
                <!-- Linha superior: status + badges -->
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span class="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white shrink-0" style="background:${col};">
                            ${isDoing ? "▶ EXECUTANDO AGORA" : "🎯 PRÓXIMO PASSO"}
                        </span>
                        <span class="mono text-[11px] font-bold theme-muted shrink-0">PASSO ${csNum}/${m.total}</span>
                        ${cs.phase ? `<span class="tag-pill text-[10px] font-bold px-2 py-0.5 rounded-full truncate max-w-[160px]">📍 ${esc(cs.phase)}</span>` : ""}
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <button type="button" onclick="app.cycleTaskDifficulty('project', '${cs.id}', '${cur.id}')" class="${csDiff.cls} text-[10px] font-bold px-2 py-0.5 rounded-full">${csDiff.short} (${csDiff.mins}m)</button>
                        <span class="${csPrioCls} text-[10px] font-bold px-2 py-0.5 rounded-full">${esc(cs.priority)}</span>
                        ${csCard
                            ? `<button onclick="app.jumpToKanbanCard('${csCard.id}')" class="tag-pill mono text-[10px] font-bold px-2 py-0.5 rounded-full hover:underline" title="Abrir este Post-it no Kanban">📌 ${esc(csCard.code)} ↗</button>`
                            : `<span class="text-[10px] theme-muted italic">Sem Post-it</span>`}
                    </div>
                </div>

                <!-- Título e descrição do passo atual -->
                <div class="space-y-1 min-w-0">
                    <h4 class="font-bold text-base sm:text-lg theme-text leading-snug break-words">${esc(cs.title)}</h4>
                    ${cs.desc ? `<p class="text-xs theme-muted leading-relaxed break-words">${esc(cs.desc)}</p>` : ""}
                </div>

                <!-- Botões de ação (Full-width no celular para clique fácil) -->
                <div class="space-y-2 pt-1">
                    <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                        ${isDoing
                            ? `<button onclick="app.completeRoadmapStepAndAdvance('${cur.id}', '${cs.id}')" class="btn-primary w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">✅ Concluir &amp; Seguir p/ Próximo</button>`
                            : `<button onclick="app.startRoadmapStep('${cur.id}', '${cs.id}')" class="btn-primary w-full sm:w-auto px-4 py-2.5 sm:py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5">▶ Iniciar Passo Agora</button>
                               <button onclick="app.completeRoadmapStepAndAdvance('${cur.id}', '${cs.id}')" class="btn-secondary w-full sm:w-auto px-3.5 py-2 text-xs font-bold flex items-center justify-center gap-1">✓ Já Concluí</button>`}
                        <div class="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 sm:ml-auto">
                            ${csCard
                                ? `<button onclick="app.jumpToKanbanCard('${csCard.id}')" class="btn-secondary px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold truncate text-center">📌 ${esc(csCard.code)}</button>`
                                : `<button onclick="app.pushStepToKanban('${cur.id}', '${cs.id}')" class="btn-secondary px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold truncate text-center">📌 + Post-it</button>`}
                            <button onclick="app.focusStepInPomodoro('${cur.id}', '${cs.id}')" class="btn-secondary px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold text-center" title="Vincular este passo ao timer Pomodoro">🍅 Focar</button>
                            <button onclick="app.openRoadmapStepModal('${cur.id}', '${cs.id}')" class="btn-secondary sm:btn-ghost px-2 sm:px-2.5 py-2 text-[11px] sm:text-xs font-semibold text-center">✏️ Editar</button>
                        </div>
                    </div>
                </div>

                ${m.nextStep ? `
                    <div class="pt-2.5 border-t theme-border flex items-center justify-between gap-2 text-[11px] theme-muted min-w-0">
                        <span class="truncate min-w-0">⏭️ <strong>Em seguida:</strong> #${m.nextIndex + 1} — ${esc(m.nextStep.title)}</span>
                        ${m.nextStep.phase ? `<span class="shrink-0 opacity-75">(${esc(m.nextStep.phase)})</span>` : ""}
                    </div>
                ` : `
                    <div class="pt-2.5 border-t theme-border text-[11px] theme-accent-text font-semibold">
                        🏁 Este é o último passo pendente do roadmap!
                    </div>
                `}
            </div>
        `;
    }

    // 2) Timeline sequencial de todos os passos
    const visibleSteps = steps
        .map((f, idx) => ({ feat: f, idx }))
        .filter(({ feat }) => {
            if (roadmapPhaseFilter !== "all" && feat.phase !== roadmapPhaseFilter) return false;
            if (roadmapHideDone && (feat.status === "done" || feat.done)) return false;
            return true;
        });

    const phasePillsHtml = phases.length > 0 ? `
        <div class="w-full min-w-0 overflow-x-auto no-scrollbar pb-0.5">
            <div class="flex items-center gap-1.5 w-max">
                <button onclick="app.setRoadmapPhaseFilter('all')" class="px-2.5 py-1 text-[11px] font-semibold shrink-0 ${roadmapPhaseFilter === "all" ? "btn-primary" : "btn-secondary"}">Todas fases (${steps.length})</button>
                ${phases.map(ph => {
                    const cnt = steps.filter(f => f.phase === ph).length;
                    const act = roadmapPhaseFilter === ph;
                    return `<button onclick="app.setRoadmapPhaseFilter('${esc(ph)}')" class="px-2.5 py-1 text-[11px] font-semibold shrink-0 ${act ? "btn-primary" : "btn-secondary"}">📍 ${esc(ph)} (${cnt})</button>`;
                }).join("")}
            </div>
        </div>
    ` : "";

    const timelineHtml = visibleSteps.length === 0
        ? `<p class="text-xs theme-muted italic text-center py-5">Nenhum passo visível neste filtro.</p>`
        : visibleSteps.map(({ feat: f, idx }, vIdx) => {
            const isDone = f.status === "done" || f.done;
            const isDoing = f.status === "doing";
            const isCurrent = m.currentStep && m.currentStep.id === f.id;
            const isLastVis = vIdx === visibleSteps.length - 1;
            const linkedCard = getLinkedKanbanCardForStep(f);
            const pCls = f.priority === "Alta" ? "badge-red" : (f.priority === "Baixa" ? "badge-emerald" : "badge-amber");
            const diff = DIFFICULTY_META[f.difficulty] || DIFFICULTY_META.medium;

            const nodeStyle = isDone
                ? `background-color: var(--status-done); color: #fff; border-color: var(--status-done);`
                : (isCurrent
                    ? `background-color: ${col}; color: #fff; border-color: ${col}; --rm-color: ${col};`
                    : `background-color: var(--bg-panel); color: var(--text-muted); border-color: var(--border-strong);`);

            const nodeIcon = isDone ? "✓" : (isDoing ? "▶" : String(idx + 1));

            return `
                <div class="flex items-stretch gap-2 sm:gap-3 min-w-0">
                    <!-- Coluna do Nó + Trilho vertical -->
                    <div class="flex flex-col items-center shrink-0 w-6 sm:w-7 pt-1">
                        <button type="button" onclick="app.toggleProjectFeature('${f.id}')" class="w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 flex items-center justify-center text-[10px] sm:text-[11px] font-bold mono shrink-0 transition-transform hover:scale-110 ${isCurrent && !isDone ? "rm-node-active" : ""}" style="${nodeStyle}" title="${isDone ? "Marcar como pendente" : "Marcar passo como concluído"}">
                            ${nodeIcon}
                        </button>
                        ${!isLastVis ? `<div class="w-0.5 flex-1 my-1 rounded-full" style="background-color: ${isDone ? "var(--status-done)" : "var(--border-color)"}; min-height: 16px;"></div>` : ""}
                    </div>

                    <!-- Card do Passo (Empilha texto em cima e barra de ações embaixo no celular) -->
                    <div class="flex-1 min-w-0 pb-2.5">
                        <div class="theme-sub-card px-3 py-2.5 transition-all min-w-0 ${isDone ? "opacity-65" : ""}" style="${isCurrent && !isDone ? `border-color: ${col}; box-shadow: 0 0 0 1px color-mix(in srgb, ${col} 40%, transparent);` : ""}">
                            <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 min-w-0">
                                <!-- Conteúdo textual (100% largura no celular) -->
                                <div class="min-w-0 flex-1 space-y-1">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        ${isCurrent && !isDone ? `<span class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full text-white" style="background:${col};">${isDoing ? "EM ANDAMENTO" : "PRÓXIMO"}</span>` : ""}
                                        ${f.phase ? `<span class="text-[10px] font-semibold theme-muted">📍 ${esc(f.phase)}</span>` : ""}
                                        ${linkedCard
                                            ? `<button type="button" onclick="app.jumpToKanbanCard('${linkedCard.id}')" class="tag-pill mono text-[10px] font-bold px-1.5 py-0.5 rounded-full hover:underline" title="Ver este Post-it no Kanban">📌 ${esc(linkedCard.code)}</button>`
                                            : ""}
                                    </div>
                                    <div class="text-xs sm:text-sm font-bold theme-text break-words leading-snug ${isDone ? "line-through" : ""}">${esc(f.title)}</div>
                                    ${f.desc ? `<p class="text-[11px] theme-muted leading-snug break-words">${esc(f.desc)}</p>` : ""}
                                </div>

                                <!-- Barra de controles (linha dedicada com borda superior no celular; inline no desktop) -->
                                <div class="flex items-center justify-between sm:justify-end gap-1.5 pt-2 mt-1 border-t theme-border sm:border-t-0 sm:pt-0 sm:mt-0 shrink-0 flex-wrap">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        ${!isDone && !isDoing ? `<button type="button" onclick="app.startRoadmapStep('${cur.id}', '${f.id}')" class="btn-secondary px-2 py-1 sm:px-1.5 sm:py-0.5 text-[10px] font-bold" title="Começar este passo agora">▶</button>` : ""}
                                        ${!linkedCard && !isDone ? `<button type="button" onclick="app.pushStepToKanban('${cur.id}', '${f.id}')" class="btn-secondary px-2 py-1 sm:py-0.5 text-[10px] font-bold" title="Criar Post-it sincronizado no Kanban">+ Post-it</button>` : ""}
                                        <button type="button" onclick="app.cycleTaskDifficulty('project', '${f.id}', '${cur.id}')" class="${diff.cls} text-[10px] font-bold px-2 py-0.5 rounded-full" title="Alternar dificuldade">${diff.short}</button>
                                        <span class="${pCls} text-[10px] font-bold px-1.5 py-0.5 rounded-full hidden sm:inline">${esc(f.priority)}</span>
                                    </div>
                                    <div class="flex items-center gap-0.5 shrink-0">
                                        <button type="button" onclick="app.moveProjectFeature('${f.id}', -1)" class="btn-ghost px-1.5 py-1 sm:px-1 sm:py-0.5 text-xs ${idx === 0 ? "opacity-30 pointer-events-none" : ""}" title="Subir na ordem">↑</button>
                                        <button type="button" onclick="app.moveProjectFeature('${f.id}', 1)" class="btn-ghost px-1.5 py-1 sm:px-1 sm:py-0.5 text-xs ${idx === steps.length - 1 ? "opacity-30 pointer-events-none" : ""}" title="Descer na ordem">↓</button>
                                        <button type="button" onclick="app.openRoadmapStepModal('${cur.id}', '${f.id}')" class="btn-ghost p-1.5 sm:p-1 text-xs" title="Editar passo / vínculo">✏️</button>
                                        <button type="button" onclick="app.deleteProjectFeature('${f.id}')" class="btn-danger-ghost p-1.5 sm:p-1 text-xs" title="Remover passo">✕</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join("");

    // 3) Post-its avulsos marcados com este projeto (não ligados a um passo ainda)
    const orphanHtml = m.orphanProjCards.length > 0 ? `
        <div class="pt-3 border-t theme-border space-y-2 min-w-0">
            <div class="flex items-center justify-between">
                <span class="text-[11px] font-bold uppercase tracking-wider theme-muted">📌 Post-its fora da trilha (${m.orphanProjCards.length})</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${m.orphanProjCards.map(k => `
                    <div class="theme-sub-card px-3 py-2 flex items-center justify-between gap-2 text-xs min-w-0">
                        <button onclick="app.jumpToKanbanCard('${k.id}')" class="flex items-center gap-1.5 min-w-0 text-left flex-1 hover:underline">
                            <span class="mono font-bold theme-accent-text shrink-0">${esc(k.code)}</span>
                            <span class="theme-text truncate">${esc(k.title)}</span>
                        </button>
                        <button onclick="app.importKanbanCardAsStep('${cur.id}', '${k.id}')" class="btn-secondary px-2 py-1 text-[10px] font-bold shrink-0" title="Adicionar na trilha do roadmap">+ Passo</button>
                    </div>
                `).join("")}
            </div>
        </div>
    ` : "";

    panel.innerHTML = `
        <div class="space-y-4 sm:space-y-5 min-w-0">
            <!-- Cabeçalho do Projeto Ativo -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b theme-border pb-3 min-w-0">
                <div class="flex items-center gap-2.5 min-w-0 flex-1">
                    <span class="w-4 h-4 rounded-full shrink-0" style="background-color:${col};"></span>
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2 flex-wrap">
                            <h3 class="font-bold text-base sm:text-lg theme-text truncate max-w-full">Roadmap: ${esc(cur.name)}</h3>
                            <span class="mono text-[10px] font-bold px-2 py-0.5 rounded-full theme-sub-card theme-accent-text shrink-0">${esc(prefix)}-XX</span>
                        </div>
                        ${cur.desc ? `<p class="text-xs theme-muted break-words mt-0.5">${esc(cur.desc)}</p>` : ""}
                    </div>
                </div>

                <div class="flex items-center gap-1.5 flex-wrap shrink-0">
                    <label class="theme-sub-card px-2.5 py-1.5 text-[11px] font-semibold theme-text flex items-center gap-1.5 cursor-pointer select-none" title="Ao concluir o passo atual, ativa o próximo automaticamente">
                        <input type="checkbox" ${cur.autoPromoteNext ? "checked" : ""} onchange="app.toggleProjectAutoPromote('${cur.id}', this.checked)" class="checkbox-accent rounded">
                        <span>⚡ Auto-próximo</span>
                    </label>
                    <button onclick="app.openKanbanFilteredByProject('${cur.id}')" class="btn-secondary px-2.5 py-1.5 text-xs font-semibold">📌 Kanban</button>
                    <button onclick="app.openQuickProjectColor('${cur.id}')" class="btn-secondary px-2.5 py-1.5 text-xs font-semibold">🎨 Cor</button>
                </div>
            </div>

            <!-- Barra de Progresso Geral -->
            <div class="space-y-1.5">
                <div class="flex items-center justify-between text-xs mono">
                    <span class="theme-text font-bold">${m.done} de ${m.total} passos concluídos</span>
                    <span class="theme-accent-text font-bold">${m.pct}%</span>
                </div>
                <div class="w-full h-2.5 rounded-full theme-sub-card overflow-hidden">
                    <div class="h-full transition-all duration-300" style="width:${m.pct}%; background-color:${col};"></div>
                </div>
            </div>

            <!-- Cartão Guia do Passo Atual / Próximo -->
            ${guideHtml}

            <!-- Formulário Rápido: Adicionar Novo Passo na Trilha -->
            <form onsubmit="app.addProjectFeature(event)" class="theme-sub-card p-3 sm:p-3.5 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-bold theme-text">+ Adicionar Passo ao Roadmap</span>
                    <label class="flex items-center gap-1.5 text-[11px] theme-muted cursor-pointer select-none">
                        <input type="checkbox" id="newFeatCreatePostitInput" class="checkbox-accent rounded">
                        <span>📌 Já criar Post-it</span>
                    </label>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-12 gap-2">
                    <input type="text" id="newFeatTitleInput" required placeholder="Ex: Criar inventário, Testar build..." class="col-span-2 sm:col-span-5 input-themed px-3 py-2 text-sm">
                    <input type="text" id="newFeatPhaseInput" list="roadmapPhaseSuggestions" placeholder="Fase (ex: Core)" class="col-span-2 sm:col-span-2 input-themed px-2.5 py-2 text-xs">
                    <select id="newFeatPriorityInput" class="col-span-1 sm:col-span-2 input-themed px-2 py-2 text-xs">
                        <option value="Alta">Alta</option>
                        <option value="Média" selected>Média</option>
                        <option value="Baixa">Baixa</option>
                    </select>
                    <select id="newFeatDiffInput" class="col-span-1 sm:col-span-2 input-themed px-2 py-2 text-xs">
                        <option value="easy">🟢 Leve</option>
                        <option value="medium" selected>🟡 Média</option>
                        <option value="hard">🔴 Pesada</option>
                    </select>
                    <button type="submit" class="col-span-2 sm:col-span-1 btn-primary py-2 text-xs font-bold">
                        <span class="sm:hidden">+ Adicionar Passo</span>
                        <span class="hidden sm:inline">+</span>
                    </button>
                </div>
                <input type="text" id="newFeatDescInput" placeholder="Critério de pronto ou nota curta (opcional)..." class="w-full input-themed px-3 py-1.5 text-xs">
            </form>

            <!-- Filtros da Trilha + Timeline Visual -->
            <div class="space-y-2.5 min-w-0">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <h4 class="text-xs font-bold uppercase tracking-wider theme-muted">Trilha Sequencial (${steps.length})</h4>
                    <label class="flex items-center gap-1.5 text-[11px] theme-muted cursor-pointer select-none shrink-0">
                        <input type="checkbox" ${roadmapHideDone ? "checked" : ""} onchange="app.toggleRoadmapHideDone(this.checked)" class="checkbox-accent rounded">
                        <span>Ocultar concluídos</span>
                    </label>
                </div>
                ${phasePillsHtml}

                <div class="pt-1">${timelineHtml}</div>
            </div>

            ${orphanHtml}
        </div>
    `;
}

// Métodos públicos de Módulo 5: Projetos & Roadmap
Object.assign(window.app, {
    // --- Módulo 5: Projetos & Roadmap Guiado ---
    openProjectModal: (editId = null) => {
        const p = editId ? state.projects.find(x => x.id === editId) : null;
        document.getElementById("projectModalTitle").textContent = p ? "Editar Projeto" : "Novo Projeto";
        document.getElementById("projEditId").value = p?.id || "";
        document.getElementById("projNameInput").value = p?.name || "";
        document.getElementById("projPrefixInput").value = p?.prefix || (p ? deriveProjectPrefix(p.name) : "");
        document.getElementById("projStatusInput").value = p?.status || "Ativo";
        document.getElementById("projAutoPromoteInput").checked = p ? p.autoPromoteNext !== false : true;
        document.getElementById("projDescInput").value = p?.desc || "";
        renderProjectColorSwatches(p?.color || PROJECT_COLORS[state.projects.length % PROJECT_COLORS.length].hex);
        document.getElementById("projectModal").classList.remove("hidden");
    },
    selectProjectFormColor: (hex) => {
        renderProjectColorSwatches(hex);
    },
    openQuickProjectColor: (id) => {
        const p = state.projects.find(x => x.id === id);
        if (!p) return;
        quickColorProjectId = id;
        const grid = document.getElementById("quickProjectColorGrid");
        const picker = document.getElementById("quickProjColorPicker");
        if (picker) picker.value = p.color || "#7852ee";
        if (grid) {
            grid.innerHTML = PROJECT_COLORS.map(c => `
                <button type="button" onclick="app.applyQuickProjectColor('${c.hex}')" title="${c.name}" class="w-8 h-8 rounded-full transition-transform hover:scale-110 ${c.hex.toLowerCase() === (p.color || "").toLowerCase() ? "ring-2 ring-offset-2 ring-white scale-110" : ""}" style="background-color:${c.hex};"></button>
            `).join("");
        }
        document.getElementById("projectColorModal").classList.remove("hidden");
    },
    applyQuickProjectColor: (hex) => {
        const p = state.projects.find(x => x.id === quickColorProjectId);
        if (!p) return;
        p.color = hex;
        commitUserMutation("Alterar cor do projeto");
        document.getElementById("projectColorModal").classList.add("hidden");
        renderProjects();
        renderKanban();
    },
    saveProject: (e) => {
        e.preventDefault();
        const editId = document.getElementById("projEditId").value;
        const name = document.getElementById("projNameInput").value.trim();
        const rawPrefix = document.getElementById("projPrefixInput")?.value || "";
        const prefix = sanitizeProjectPrefix(rawPrefix) || deriveProjectPrefix(name);
        const status = document.getElementById("projStatusInput").value;
        const autoPromoteNext = document.getElementById("projAutoPromoteInput")?.checked !== false;
        const color = document.getElementById("projColorInput").value || "#7852ee";
        const desc = document.getElementById("projDescInput").value.trim();
        if (!name) return;

        if (editId) {
            const idx = state.projects.findIndex(p => p.id === editId);
            if (idx !== -1) state.projects[idx] = { ...state.projects[idx], name, prefix, autoPromoteNext, status, color, desc };
        } else {
            const np = { id: uid(), name, prefix, autoPromoteNext, status, color, desc, features: [] };
            state.projects.push(np);
            activeProjectId = np.id;
            roadmapPhaseFilter = "all";
        }
        commitUserMutation(editId ? "Editar projeto" : "Novo projeto");
        document.getElementById("projectModal").classList.add("hidden");
        renderProjects();
        renderKanban();
    },
    selectProject: (id) => {
        activeProjectId = id;
        roadmapPhaseFilter = "all";
        renderProjects();
    },
    toggleProjectAutoPromote: (projId, checked) => {
        const p = state.projects.find(x => x.id === projId);
        if (!p) return;
        p.autoPromoteNext = Boolean(checked);
        commitUserMutation("Configurar auto-próximo do roadmap");
        showToast(checked ? "Auto-avanço ativado: ao concluir um passo, o próximo já entra em foco!" : "Auto-avanço desativado.", "info");
    },
    setRoadmapPhaseFilter: (phase) => {
        roadmapPhaseFilter = phase || "all";
        renderProjects();
    },
    toggleRoadmapHideDone: (checked) => {
        roadmapHideDone = Boolean(checked);
        renderProjects();
    },
    deleteProject: async (id) => {
        const ok = await showConfirm("Excluir Projeto", "Remover este projeto e todos os passos do roadmap? (Post-its no Kanban continuarão salvos como avulsos.)", "Excluir", true);
        if (!ok) return;
        state.projects = state.projects.filter(p => p.id !== id);
        (state.kanban || []).forEach(k => {
            if (k.projectId === id) { k.projectId = ""; k.featureId = ""; }
        });
        activeProjectId = state.projects[0]?.id || null;
        commitUserMutation("Excluir projeto");
        renderProjects();
        renderKanban();
    },
    addProjectFeature: (e) => {
        e.preventDefault();
        const proj = state.projects.find(p => p.id === activeProjectId);
        const title = document.getElementById("newFeatTitleInput").value.trim();
        const phase = (document.getElementById("newFeatPhaseInput")?.value || "").trim();
        const desc = (document.getElementById("newFeatDescInput")?.value || "").trim();
        const priority = document.getElementById("newFeatPriorityInput").value;
        const difficulty = document.getElementById("newFeatDiffInput")?.value || "medium";
        const createPostit = Boolean(document.getElementById("newFeatCreatePostitInput")?.checked);
        if (!proj || !title) return;

        const newStep = {
            id: uid(),
            title,
            phase,
            desc,
            priority,
            difficulty,
            status: "todo",
            done: false,
            kanbanId: ""
        };
        proj.features.push(newStep);

        let toastMsg = "Passo adicionado ao roadmap!";
        if (createPostit) {
            const card = createOrSyncKanbanForStep(proj, newStep, "todo");
            toastMsg = `Passo criado e enviado ao Kanban como ${card.code}!`;
        }

        commitUserMutation("Novo passo no roadmap");
        renderProjects();
        renderKanban();
        renderEnergy();
        showToast(toastMsg, "success");
    },
    startRoadmapStep: (projId, featId) => {
        const proj = state.projects.find(p => p.id === projId);
        const feat = proj?.features.find(f => f.id === featId);
        if (!proj || !feat) return;
        feat.status = "doing";
        feat.done = false;
        const card = createOrSyncKanbanForStep(proj, feat, "doing");
        commitUserMutation("Iniciar passo do roadmap");
        renderProjects();
        renderKanban();
        renderEnergy();
        showToast(`▶ Passo iniciado e ativo no Kanban como ${card.code}!`, "success");
    },
    completeRoadmapStepAndAdvance: (projId, featId) => {
        const proj = state.projects.find(p => p.id === projId);
        const feat = proj?.features.find(f => f.id === featId);
        if (!proj || !feat) return;
        const hadCard = Boolean(getLinkedKanbanCardForStep(feat));
        feat.status = "done";
        feat.done = true;
        syncStepToLinkedCard(proj, feat);
        handleStepCompletedProgression(proj, feat, hadCard);
        commitUserMutation("Concluir passo do roadmap");
        renderProjects();
        renderKanban();
        renderEnergy();
    },
    pushStepToKanban: (projId, featId) => {
        const proj = state.projects.find(p => p.id === projId);
        const feat = proj?.features.find(f => f.id === featId);
        if (!proj || !feat) return;
        const existing = getLinkedKanbanCardForStep(feat);
        if (existing) {
            window.app.jumpToKanbanCard(existing.id);
            return;
        }
        const card = createOrSyncKanbanForStep(proj, feat, feat.status || "todo");
        commitUserMutation("Enviar passo para Post-it");
        renderProjects();
        renderKanban();
        renderEnergy();
        showToast(`📌 Post-it ${card.code} criado no Kanban e sincronizado!`, "success");
    },
    importKanbanCardAsStep: (projId, cardId) => {
        const proj = state.projects.find(p => p.id === projId);
        const card = (state.kanban || []).find(k => k.id === cardId);
        if (!proj || !card) return;
        const step = {
            id: uid(),
            title: card.title,
            phase: card.tag && card.tag !== proj.name ? card.tag : "",
            desc: card.desc || "",
            priority: "Média",
            difficulty: card.difficulty || "medium",
            status: card.status || "todo",
            done: card.status === "done",
            kanbanId: card.id
        };
        proj.features.push(step);
        card.projectId = proj.id;
        card.featureId = step.id;
        commitUserMutation("Importar Post-it para o Roadmap");
        renderProjects();
        renderKanban();
        renderEnergy();
        showToast(`Post-it ${card.code} integrado à trilha do Roadmap!`, "success");
    },
    moveProjectFeature: (featId, delta) => {
        const proj = state.projects.find(p => p.id === activeProjectId);
        if (!proj || !Array.isArray(proj.features)) return;
        const idx = proj.features.findIndex(f => f.id === featId);
        const nextIdx = idx + delta;
        if (idx === -1 || nextIdx < 0 || nextIdx >= proj.features.length) return;
        const [moved] = proj.features.splice(idx, 1);
        proj.features.splice(nextIdx, 0, moved);
        commitUserMutation("Reordenar passos do roadmap");
        renderProjects();
        renderKanban();
    },
    toggleProjectFeature: (featId) => {
        const proj = state.projects.find(p => p.id === activeProjectId);
        const feat = proj?.features.find(f => f.id === featId);
        if (!proj || !feat) return;
        const wasDone = feat.status === "done" || feat.done;
        const hadCard = Boolean(getLinkedKanbanCardForStep(feat));
        feat.status = wasDone ? "todo" : "done";
        feat.done = !wasDone;
        syncStepToLinkedCard(proj, feat);
        if (feat.done) {
            handleStepCompletedProgression(proj, feat, hadCard);
        }
        commitUserMutation("Alterar status de passo do roadmap");
        renderProjects();
        renderKanban();
        renderEnergy();
    },
    openRoadmapStepModal: (projId, featId) => {
        const proj = state.projects.find(p => p.id === projId);
        const feat = proj?.features.find(f => f.id === featId);
        if (!proj || !feat) return;

        document.getElementById("rmStepProjId").value = proj.id;
        document.getElementById("rmStepId").value = feat.id;
        document.getElementById("rmStepTitleInput").value = feat.title || "";
        document.getElementById("rmStepPhaseInput").value = feat.phase || "";
        document.getElementById("rmStepStatusInput").value = feat.status || (feat.done ? "done" : "todo");
        document.getElementById("rmStepPriorityInput").value = feat.priority || "Média";
        document.getElementById("rmStepDiffInput").value = feat.difficulty || "medium";
        document.getElementById("rmStepDescInput").value = feat.desc || "";

        const kSel = document.getElementById("rmStepKanbanSelect");
        if (kSel) {
            const linked = getLinkedKanbanCardForStep(feat);
            const available = (state.kanban || []).filter(k => !k.featureId || k.featureId === feat.id || k.id === feat.kanbanId);
            kSel.innerHTML = `<option value="">-- Sem Post-it vinculado --</option>` +
                available.map(k => `<option value="${k.id}" ${linked && linked.id === k.id ? "selected" : ""}>[${esc(k.code)}] ${esc(k.title)}</option>`).join("");
        }
        document.getElementById("roadmapStepModal").classList.remove("hidden");
    },
    saveRoadmapStepEdit: (e) => {
        e.preventDefault();
        const projId = document.getElementById("rmStepProjId").value;
        const featId = document.getElementById("rmStepId").value;
        const proj = state.projects.find(p => p.id === projId);
        const feat = proj?.features.find(f => f.id === featId);
        if (!proj || !feat) return;

        const prevDone = feat.status === "done" || feat.done;
        const title = document.getElementById("rmStepTitleInput").value.trim();
        if (!title) return;

        const oldCard = getLinkedKanbanCardForStep(feat);
        const chosenKanbanId = document.getElementById("rmStepKanbanSelect").value;

        if (oldCard && oldCard.id !== chosenKanbanId) {
            oldCard.featureId = "";
        }

        feat.title = title;
        feat.phase = document.getElementById("rmStepPhaseInput").value.trim();
        feat.status = document.getElementById("rmStepStatusInput").value;
        feat.done = feat.status === "done";
        feat.priority = document.getElementById("rmStepPriorityInput").value;
        feat.difficulty = document.getElementById("rmStepDiffInput").value;
        feat.desc = document.getElementById("rmStepDescInput").value.trim();
        feat.kanbanId = chosenKanbanId;

        if (chosenKanbanId) {
            const newCard = (state.kanban || []).find(k => k.id === chosenKanbanId);
            if (newCard) {
                newCard.projectId = proj.id;
                newCard.featureId = feat.id;
                newCard.status = feat.status;
                newCard.title = feat.title;
                newCard.difficulty = feat.difficulty;
            }
        }

        if (feat.done && !prevDone) {
            handleStepCompletedProgression(proj, feat, Boolean(chosenKanbanId));
        }

        commitUserMutation("Editar passo do roadmap");
        document.getElementById("roadmapStepModal").classList.add("hidden");
        renderProjects();
        renderKanban();
        renderEnergy();
        showToast("Passo atualizado!", "success");
    },
    deleteProjectFeature: (featId) => {
        const proj = state.projects.find(p => p.id === activeProjectId);
        if (!proj) return;
        const feat = proj.features.find(f => f.id === featId);
        if (feat) {
            const card = getLinkedKanbanCardForStep(feat);
            if (card) card.featureId = "";
        }
        proj.features = proj.features.filter(f => f.id !== featId);
        commitUserMutation("Remover passo do roadmap");
        renderProjects();
        renderKanban();
        renderEnergy();
    },
    jumpToProjectRoadmap: (projId) => {
        if (projId && (state.projects || []).some(p => p.id === projId)) {
            activeProjectId = projId;
            roadmapPhaseFilter = "all";
        }
        window.app.switchModule("projects");
        renderProjects();
    },
    openKanbanFilteredByProject: (projId) => {
        window.app.switchModule("kanban");
        populateKanbanProjectSelects();
        const pf = document.getElementById("kanbanProjectFilter");
        if (pf) pf.value = projId || "all";
        const sf = document.getElementById("kanbanStatusFilter");
        if (sf) sf.value = "all";
        renderKanban();
    },
    jumpToKanbanCard: (cardId) => {
        const card = (state.kanban || []).find(k => k.id === cardId);
        if (!card) {
            showToast("Post-it não encontrado no Kanban.", "warn");
            return;
        }
        window.app.switchModule("kanban");
        const search = document.getElementById("kanbanSearch");
        if (search) search.value = "";
        const sf = document.getElementById("kanbanStatusFilter");
        if (sf && sf.value !== "all" && sf.value !== card.status) sf.value = "all";
        const pf = document.getElementById("kanbanProjectFilter");
        if (pf && pf.value !== "all" && pf.value !== card.projectId) pf.value = "all";
        const phf = document.getElementById("kanbanPhysicalFilter");
        if (phf && phf.value !== "all") phf.value = "all";
        renderKanban();

        setTimeout(() => {
            if (kanbanViewMode === "canvas") {
                const wrapper = document.getElementById("kanbanCanvasWrapper");
                const el = document.getElementById(`kcard-${card.id}`);
                if (wrapper && el) {
                    const targetX = Math.max(0, (card.x || 0) * currentZoom - wrapper.clientWidth / 2 + 150);
                    const targetY = Math.max(0, (card.y || 0) * currentZoom - wrapper.clientHeight / 2 + 90);
                    wrapper.scrollTo({ left: targetX, top: targetY, behavior: "smooth" });
                    el.classList.remove("kcard-flash");
                    void el.offsetWidth;
                    el.classList.add("kcard-flash");
                }
            } else {
                const el = document.getElementById(`klist-${card.id}`);
                if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                    el.classList.remove("kcard-flash");
                    void el.offsetWidth;
                    el.classList.add("kcard-flash");
                }
            }
        }, 80);
    },
    focusStepInPomodoro: (projId, featId) => {
        const proj = state.projects.find(p => p.id === projId);
        const feat = proj?.features.find(f => f.id === featId);
        if (!proj || !feat) return;
        if (feat.status === "todo") {
            feat.status = "doing";
            feat.done = false;
        }
        const card = createOrSyncKanbanForStep(proj, feat, feat.status);
        state.pomodoro.linkedTaskId = card.id;
        commitUserMutation("Focar passo do roadmap no Pomodoro");
        renderProjects();
        renderKanban();
        window.app.switchModule("pomodoro");
        showToast(`🍅 Pomodoro vinculado ao passo ${card.code}: ${feat.title}`, "success");
    }
});
