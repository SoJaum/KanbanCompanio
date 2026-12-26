// =========================================================
// 21. MÓDULO 11: ENERGIA & HOJE (PLANEJADOR POR BATERIA)
// =========================================================
function getEnergyConfig(lvl) {
    if (lvl <= 20) return { label: "DESCANSO", budget: 3, maxTasks: 3, allowHard: false, text: "Dia de recuperação: foque apenas em 2 ou 3 tarefas bem leves e deixe o pesado para amanhã." };
    if (lvl <= 45) return { label: "BAIXA", budget: 5, maxTasks: 4, allowHard: false, text: "Energia reduzida: priorize pequenas vitórias (leves e médias) para manter o ritmo sem se esgotar." };
    if (lvl <= 70) return { label: "ESTÁVEL", budget: 9, maxTasks: 6, allowHard: true, text: "Ritmo constante: dá para encarar 1 tarefa pesada e completar com médias e leves." };
    if (lvl <= 85) return { label: "ALTA", budget: 13, maxTasks: 8, allowHard: true, text: "Boa bateria! Ótimo momento para avançar em entregas importantes e limpar pendências." };
    return { label: "TURBO", budget: 18, maxTasks: 10, allowHard: true, text: "Energia no máximo: ataque as tarefas mais pesadas primeiro e aproveite o embalo!" };
}

function getAllPendingEnergyTasks() {
    const list = [];
    if (energySourceFilter === "all" || energySourceFilter === "kanban") {
        (state.kanban || []).filter(k => k.status !== "done").forEach(k => {
            const diffKey = DIFFICULTY_META[k.difficulty] ? k.difficulty : "medium";
            list.push({
                source: "kanban",
                itemId: k.id,
                parentId: "",
                badge: k.code,
                title: k.title,
                sub: k.tag || (k.status === "doing" ? "Em andamento" : "Kanban"),
                difficulty: diffKey,
                priorityWeight: k.status === "doing" ? 3 : 2
            });
        });
    }
    if (energySourceFilter === "all" || energySourceFilter === "projects") {
        (state.projects || []).filter(p => p.status !== "Concluído").forEach(p => {
            (p.features || []).filter(f => f.status !== "done" && !f.done).forEach((f, idx) => {
                // Evita duplicar na visão "Tudo" se este passo já está no Kanban como Post-it
                if (energySourceFilter === "all" && getLinkedKanbanCardForStep(f)) return;
                const diffKey = DIFFICULTY_META[f.difficulty] ? f.difficulty : "medium";
                const pw = (f.status === "doing" ? 4 : (f.priority === "Alta" ? 3 : (f.priority === "Média" ? 2 : 1)));
                list.push({
                    source: "project",
                    itemId: f.id,
                    parentId: p.id,
                    badge: p.name,
                    title: f.title,
                    sub: `Roadmap${f.phase ? ` • ${f.phase}` : ""} • ${f.status === "doing" ? "Atual" : `Prioridade ${f.priority || "Média"}`}`,
                    difficulty: diffKey,
                    priorityWeight: pw
                });
            });
        });
    }
    return list;
}

function renderEnergy() {
    const lvl = state.energy?.level ?? 60;
    const cfg = getEnergyConfig(lvl);

    const arc = document.getElementById("energyGaugeArc");
    if (arc) {
        const maxLen = 344;
        arc.style.strokeDashoffset = String(Math.round(maxLen * (1 - lvl / 100)));
    }
    const pctEl = document.getElementById("energyPercentText");
    if (pctEl) pctEl.textContent = `${lvl}%`;
    const lblEl = document.getElementById("energyStateLabel");
    if (lblEl) lblEl.textContent = cfg.label;
    const slider = document.getElementById("energySlider");
    if (slider) slider.value = String(lvl);
    const guide = document.getElementById("energyGuidanceText");
    if (guide) guide.textContent = cfg.text;

    const confirmedBadge = document.getElementById("energyConfirmedBadge");
    if (confirmedBadge) {
        const isTodayConfirmed = state.energy?.confirmedAt > 0 && state.energy?.lastDate === formatDateKey(new Date());
        confirmedBadge.classList.toggle("hidden", !isTodayConfirmed);
    }

    document.querySelectorAll(".energy-preset-btn").forEach(btn => {
        const pVal = parseInt(btn.dataset.preset, 10);
        btn.className = `energy-preset-btn py-1.5 text-[11px] font-semibold ${pVal === lvl ? "btn-primary" : "btn-secondary"}`;
    });

    // Filtros de origem
    const srcEl = document.getElementById("energySourceFilters");
    if (srcEl) {
        srcEl.innerHTML = [
            { id: "all", label: "Tudo" },
            { id: "kanban", label: "Kanban" },
            { id: "projects", label: "Projetos" }
        ].map(f => `
            <button onclick="app.setEnergySourceFilter('${f.id}')" class="px-2.5 py-1 text-xs font-semibold ${energySourceFilter === f.id ? "btn-primary" : "btn-secondary"}">${f.label}</button>
        `).join("");
    }

    // Seleciona tarefas de hoje conforme bateria e dificuldade
    const allTasks = getAllPendingEnergyTasks();
    const sorted = [...allTasks].sort((a, b) => {
        const ca = DIFFICULTY_META[a.difficulty].cost;
        const cb = DIFFICULTY_META[b.difficulty].cost;
        if (!cfg.allowHard) {
            if (ca !== cb) return ca - cb;
            return b.priorityWeight - a.priorityWeight;
        }
        if (b.priorityWeight !== a.priorityWeight) return b.priorityWeight - a.priorityWeight;
        return cb - ca;
    });

    const todayTasks = [];
    const overflowTasks = [];
    let usedBudget = 0;

    sorted.forEach(t => {
        const cost = DIFFICULTY_META[t.difficulty].cost;
        const canFit = todayTasks.length < cfg.maxTasks && (usedBudget + cost <= cfg.budget) && (cfg.allowHard || t.difficulty !== "hard");
        if (canFit) {
            todayTasks.push(t);
            usedBudget += cost;
        } else {
            overflowTasks.push(t);
        }
    });

    // Se sobrou orçamento mas só existem tarefas pesadas, inclui pelo menos 1 essencial
    if (todayTasks.length === 0 && overflowTasks.length > 0) {
        todayTasks.push(overflowTasks.shift());
    }

    const totalMins = todayTasks.reduce((acc, t) => acc + DIFFICULTY_META[t.difficulty].mins, 0);
    const finishDate = new Date(Date.now() + totalMins * 60000);
    const planTitle = document.getElementById("energyPlanTitle");
    if (planTitle) planTitle.textContent = `${todayTasks.length} ${todayTasks.length === 1 ? "ação recomendada" : "ações recomendadas"} em ${lvl}%`;

    const counts = { easy: 0, medium: 0, hard: 0 };
    todayTasks.forEach(t => counts[t.difficulty]++);
    const breakdown = document.getElementById("energyPlanBreakdown");
    if (breakdown) breakdown.textContent = `🟢 ${counts.easy} leve(s) • 🟡 ${counts.medium} média(s) • 🔴 ${counts.hard} pesada(s)`;

    const timeEl = document.getElementById("energyTimeEstimate");
    if (timeEl) timeEl.textContent = totalMins >= 60 ? `~${Math.floor(totalMins / 60)}h ${totalMins % 60}m` : `~${totalMins} min`;
    const clockEl = document.getElementById("energyFinishClock");
    if (clockEl) clockEl.textContent = totalMins > 0 ? `término ~${finishDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "sem pendências";

    // Lista de ações de hoje
    const listEl = document.getElementById("energyActionsList");
    if (listEl) {
        if (todayTasks.length === 0) {
            listEl.innerHTML = `<div class="theme-sub-card p-6 text-center text-xs theme-muted">Tudo concluído! Nenhuma tarefa pendente no Kanban ou Projetos. 🎉</div>`;
        } else {
            listEl.innerHTML = todayTasks.map(t => {
                const diff = DIFFICULTY_META[t.difficulty];
                return `
                    <div class="theme-sub-card p-3 flex items-center justify-between gap-3">
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-1.5 flex-wrap mb-0.5">
                                <span class="tag-pill mono text-[10px] font-bold px-1.5 py-0.5 rounded-full">${esc(t.badge)}</span>
                                <span class="text-[10px] theme-muted truncate">${esc(t.sub)}</span>
                            </div>
                            <div class="text-xs sm:text-sm font-bold theme-text truncate">${esc(t.title)}</div>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                            <button onclick="app.cycleTaskDifficulty('${t.source}', '${t.itemId}', '${t.parentId}')" class="${diff.cls} text-[10px] font-bold px-2 py-1 rounded-full" title="Alterar dificuldade">${diff.short} (${diff.mins}m)</button>
                            <button onclick="app.completeTaskFromEnergy('${t.source}', '${t.itemId}', '${t.parentId}')" class="btn-secondary px-2.5 py-1 text-xs font-bold" title="Concluir tarefa">✓</button>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    const overflowEl = document.getElementById("energyOverflowNote");
    if (overflowEl) {
        overflowEl.textContent = overflowTasks.length > 0
            ? `+ ${overflowTasks.length} tarefa(s) redistribuída(s) para os próximos dias da semana.`
            : "Todas as suas tarefas pendentes cabem no plano de hoje!";
    }

    // Grade de pontinhos dos próximos 7 dias
    const weekGrid = document.getElementById("energyWeekGrid");
    if (weekGrid) {
        const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
        const buckets = Array.from({ length: 7 }, () => []);
        buckets[0] = todayTasks;
        overflowTasks.forEach((t, idx) => {
            const daySlot = 1 + (idx % 6);
            buckets[daySlot].push(t);
        });

        const now = new Date();
        weekGrid.innerHTML = buckets.map((tasks, i) => {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
            const lbl = i === 0 ? "Hoje" : dayNames[d.getDay()];
            const dots = tasks.slice(0, 12).map(() => `<span class="energy-dot ${i === 0 ? "energy-dot-today" : "energy-dot-spill"}"></span>`).join("");
            return `
                <div class="theme-sub-card p-2 flex flex-col items-center justify-between min-h-[112px] ${i === 0 ? "border" : ""}" style="${i === 0 ? "border-color: var(--accent);" : ""}">
                    <span class="text-[10px] font-bold ${i === 0 ? "theme-accent-text" : "theme-muted"}">${lbl}</span>
                    <div class="flex flex-wrap justify-center gap-1 my-2 content-end flex-1 items-end">${dots || `<span class="text-[10px] theme-muted opacity-40">•</span>`}</div>
                    <span class="mono text-[10px] theme-muted">${tasks.length}</span>
                </div>
            `;
        }).join("");
    }
}

// Métodos públicos de Módulo 11: Energia & Hoje
Object.assign(window.app, {
    // --- Módulo 11: Energia & Dificuldade ---
    setEnergyLevel: (val, persist = true) => {
        const lvl = Math.max(10, Math.min(100, parseInt(val, 10) || 60));
        if (!state.energy) state.energy = { level: lvl, confirmedAt: 0, lastDate: formatDateKey(new Date()) };
        state.energy.level = lvl;
        state.energy.lastDate = formatDateKey(new Date());
        renderEnergy();
        if (persist) commitUserMutation("Ajustar energia do dia");
    },
    setEnergySourceFilter: (src) => {
        energySourceFilter = src;
        renderEnergy();
    },
    confirmEnergyPlan: () => {
        if (!state.energy) state.energy = { level: 60, confirmedAt: 0, lastDate: formatDateKey(new Date()) };
        state.energy.confirmedAt = Date.now();
        state.energy.lastDate = formatDateKey(new Date());
        commitUserMutation("Confirmar plano de energia");
        renderEnergy();
        showToast(`Plano de hoje confirmado em ${state.energy.level}% de energia!`, "success");
    },
    cycleTaskDifficulty: (source, itemId, parentId = "") => {
        const order = ["easy", "medium", "hard"];
        if (source === "kanban") {
            const card = state.kanban.find(k => k.id === itemId);
            if (!card) return;
            const idx = order.indexOf(card.difficulty || "medium");
            card.difficulty = order[(idx + 1) % order.length];
            syncKanbanCardToRoadmap(card, card.status);
            commitUserMutation("Alterar dificuldade Post-it");
            renderKanban();
            renderProjects();
            renderEnergy();
        } else if (source === "project") {
            const proj = state.projects.find(p => p.id === parentId);
            const feat = proj?.features.find(f => f.id === itemId);
            if (!proj || !feat) return;
            const idx = order.indexOf(feat.difficulty || "medium");
            feat.difficulty = order[(idx + 1) % order.length];
            syncStepToLinkedCard(proj, feat);
            commitUserMutation("Alterar dificuldade Passo");
            renderProjects();
            renderKanban();
            renderEnergy();
        }
    },
    completeTaskFromEnergy: (source, itemId, parentId = "") => {
        if (source === "kanban") {
            const card = state.kanban.find(k => k.id === itemId);
            if (!card) return;
            const prev = card.status;
            card.status = "done";
            const hasLinkedStep = Boolean(getKanbanProjectMeta(card)?.feat);
            syncKanbanCardToRoadmap(card, prev);
            commitUserMutation("Concluir Post-it pela Energia");
            renderKanban();
            renderProjects();
            renderEnergy();
            if (!hasLinkedStep) showToast(`Post-it ${card.code} concluído!`, "success");
        } else if (source === "project") {
            const proj = state.projects.find(p => p.id === parentId);
            const feat = proj?.features.find(f => f.id === itemId);
            if (!proj || !feat) return;
            const hadCard = Boolean(getLinkedKanbanCardForStep(feat));
            feat.status = "done";
            feat.done = true;
            syncStepToLinkedCard(proj, feat);
            handleStepCompletedProgression(proj, feat, hadCard);
            commitUserMutation("Concluir Passo pela Energia");
            renderProjects();
            renderKanban();
            renderEnergy();
        }
    }
});
