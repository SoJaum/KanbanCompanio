// =========================================================
// 21.8. MÓDULO 13: PLANOS 2027 (VISÃO, METAS, TRIMESTRES, HÁBITOS & REVISÃO)
// =========================================================
const PLAN27_AREAS = {
    carreira:       { label: "Carreira & Projetos", short: "💼 Carreira", color: "#7852ee", icon: "💼" },
    estudos:        { label: "Estudos",             short: "🎓 Estudos",  color: "#3b82f6", icon: "🎓" },
    saude:          { label: "Saúde & Treino",      short: "💪 Saúde",    color: "#10b981", icon: "💪" },
    financas:       { label: "Finanças",            short: "💰 Finanças", color: "#f59e0b", icon: "💰" },
    relacionamento: { label: "Relacionamento & Lazer", short: "❤️ Lazer", color: "#ec4899", icon: "❤️" },
    pessoal:        { label: "Pessoal & Casa",      short: "🏠 Pessoal",  color: "#06b6d4", icon: "🏠" }
};

const PLAN27_QUARTERS = [
    { id: "Q1", label: "Q1 • Jan–Mar 2027", short: "Q1 (Jan–Mar)", desc: "Começo forte e base do ano" },
    { id: "Q2", label: "Q2 • Abr–Jun 2027", short: "Q2 (Abr–Jun)", desc: "Ritmo e primeiras entregas" },
    { id: "Q3", label: "Q3 • Jul–Set 2027", short: "Q3 (Jul–Set)", desc: "Consolidação e ajustes" },
    { id: "Q4", label: "Q4 • Out–Dez 2027", short: "Q4 (Out–Dez)", desc: "Fechamento e colheita" }
];

const PLAN27_MONTHS = [
    { key: "2027-01", short: "Jan", full: "Janeiro 2027" },
    { key: "2027-02", short: "Fev", full: "Fevereiro 2027" },
    { key: "2027-03", short: "Mar", full: "Março 2027" },
    { key: "2027-04", short: "Abr", full: "Abril 2027" },
    { key: "2027-05", short: "Mai", full: "Maio 2027" },
    { key: "2027-06", short: "Jun", full: "Junho 2027" },
    { key: "2027-07", short: "Jul", full: "Julho 2027" },
    { key: "2027-08", short: "Ago", full: "Agosto 2027" },
    { key: "2027-09", short: "Set", full: "Setembro 2027" },
    { key: "2027-10", short: "Out", full: "Outubro 2027" },
    { key: "2027-11", short: "Nov", full: "Novembro 2027" },
    { key: "2027-12", short: "Dez", full: "Dezembro 2027" }
];

function ensurePlan27State() {
    if (!state.plan2027 || typeof state.plan2027 !== "object") {
        state.plan2027 = createDefaultPlan2027Seed();
    }
    if (!Array.isArray(state.plan2027.goals)) state.plan2027.goals = [];
    if (!Array.isArray(state.plan2027.habits)) state.plan2027.habits = [];
    if (!Array.isArray(state.plan2027.bucketList)) state.plan2027.bucketList = [];
    if (!Array.isArray(state.plan2027.pillars)) state.plan2027.pillars = ["", "", ""];
    if (!state.plan2027.monthlyReviews || typeof state.plan2027.monthlyReviews !== "object") {
        state.plan2027.monthlyReviews = {};
    }
    return state.plan2027;
}

function getPlan27GoalStatusMeta(st) {
    if (st === "done") return { label: "Concluída ✓", cls: "badge-emerald" };
    if (st === "doing") return { label: "Em andamento", cls: "badge-amber" };
    if (st === "paused") return { label: "Pausada", cls: "badge-web" };
    return { label: "Planejada", cls: "badge-sky" };
}

function renderPlan27VisionAndGoals() {
    const p27 = ensurePlan27State();
    const goals = p27.goals;
    const totalGoals = goals.length;
    const doneGoals = goals.filter(g => g.status === "done").length;
    const doingGoals = goals.filter(g => g.status === "doing").length;
    const avgProgress = totalGoals ? Math.round(goals.reduce((acc, g) => acc + (g.progress || 0), 0) / totalGoals) : 0;

    // Contagem regressiva / status para 2027
    const now = new Date();
    const start2027 = new Date(2027, 0, 1);
    const end2027 = new Date(2027, 11, 31, 23, 59, 59);
    let timeBannerText = "";
    if (now < start2027) {
        const daysLeft = Math.ceil((start2027 - now) / 86400000);
        timeBannerText = `⏳ Faltam ${daysLeft} dia(s) para começar 2027`;
    } else if (now <= end2027) {
        const yearPct = Math.max(0, Math.min(100, Math.round(((now - start2027) / (end2027 - start2027)) * 100)));
        timeBannerText = `📆 ${yearPct}% de 2027 decorrido`;
    } else {
        timeBannerText = `🏁 Arquivo de 2027`;
    }

    const visionCard = document.getElementById("p27VisionCard");
    if (visionCard) {
        const pillars = (p27.pillars || []).filter(x => String(x || "").trim());
        visionCard.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div class="space-y-1 min-w-0 flex-1">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="tag-pill text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full">🧭 NORTE DE 2027</span>
                        <span class="text-[11px] mono theme-muted">${timeBannerText}</span>
                    </div>
                    <h3 class="font-bold text-lg sm:text-xl theme-text break-words">${esc(p27.yearWord || "Defina o tema de 2027")}</h3>
                    ${p27.mantra ? `<p class="text-xs sm:text-sm theme-muted italic leading-relaxed">"${esc(p27.mantra)}"</p>` : ""}
                </div>
                <button onclick="app.openPlan27VisionModal()" class="btn-secondary px-3 py-1.5 text-xs font-semibold shrink-0 self-start">✏️ Editar Visão</button>
            </div>

            ${pillars.length > 0 ? `
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    ${pillars.map((pl, idx) => `
                        <div class="theme-sub-card p-3 flex items-start gap-2.5">
                            <span class="w-6 h-6 rounded-full tag-pill flex items-center justify-center text-xs font-bold mono shrink-0">${idx + 1}</span>
                            <span class="text-xs font-semibold theme-text leading-snug break-words">${esc(pl)}</span>
                        </div>
                    `).join("")}
                </div>
            ` : ""}

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div class="theme-sub-card p-2.5">
                    <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Metas 2027</div>
                    <div class="text-lg font-bold theme-text mono">${totalGoals}</div>
                </div>
                <div class="theme-sub-card p-2.5">
                    <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Em Andamento</div>
                    <div class="text-lg font-bold text-amber-400 mono">${doingGoals}</div>
                </div>
                <div class="theme-sub-card p-2.5">
                    <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Concluídas</div>
                    <div class="text-lg font-bold text-emerald-400 mono">${doneGoals}</div>
                </div>
                <div class="theme-sub-card p-2.5">
                    <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Progresso Geral</div>
                    <div class="text-lg font-bold theme-accent-text mono">${avgProgress}%</div>
                </div>
            </div>

            <div class="w-full h-2 rounded-full theme-sub-card overflow-hidden">
                <div class="h-full transition-all duration-300" style="width:${avgProgress}%; background-color:var(--accent);"></div>
            </div>
        `;
    }

    // Filtros de Área
    const areaFilterEl = document.getElementById("p27AreaFilters");
    if (areaFilterEl) {
        const areaKeys = ["all", ...Object.keys(PLAN27_AREAS)];
        areaFilterEl.innerHTML = areaKeys.map(ak => {
            const isAct = activePlan27Area === ak;
            if (ak === "all") {
                return `<button onclick="app.setPlan27AreaFilter('all')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${isAct ? "btn-primary" : "btn-secondary"}">Todas (${goals.length})</button>`;
            }
            const meta = PLAN27_AREAS[ak];
            const cnt = goals.filter(g => g.area === ak).length;
            return `<button onclick="app.setPlan27AreaFilter('${ak}')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${isAct ? "btn-primary" : "btn-secondary"}">${meta.short}${cnt > 0 ? ` (${cnt})` : ""}</button>`;
        }).join("");
    }

    const q = (document.getElementById("p27SearchInput")?.value || "").trim().toLowerCase();
    const qF = document.getElementById("p27QuarterFilter")?.value || "all";
    const stF = document.getElementById("p27StatusFilter")?.value || "all";

    const filtered = goals.filter(g => {
        if (activePlan27Area !== "all" && g.area !== activePlan27Area) return false;
        if (qF !== "all" && g.quarter !== qF) return false;
        if (stF !== "all" && g.status !== stF) return false;
        if (!q) return true;
        const msTxt = (g.milestones || []).map(m => m.text).join(" ");
        return `${g.title} ${g.notes} ${msTxt}`.toLowerCase().includes(q);
    });

    const grid = document.getElementById("p27GoalsGrid");
    if (!grid) return;
    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full theme-surface-card p-8 text-center space-y-3">
                <div class="text-3xl">🎯</div>
                <p class="text-sm font-bold theme-text">Nenhuma meta encontrada neste filtro</p>
                <button onclick="app.openPlan27GoalModal()" class="btn-primary px-4 py-2 text-xs font-bold">+ Criar Meta para 2027</button>
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered.map(g => {
        const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
        const stMeta = getPlan27GoalStatusMeta(g.status);
        const qLabel = g.quarter === "YEAR" ? "♾️ Ano Todo" : `📅 ${g.quarter}`;
        const milestones = g.milestones || [];
        const doneMs = milestones.filter(m => m.done).length;

        return `
            <div class="theme-surface-card p-4 space-y-3 flex flex-col min-w-0" style="border-top: 4px solid ${area.color};">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0" style="background:${area.color};">${area.short}</span>
                        <span class="theme-sub-card text-[10px] font-bold mono px-2 py-0.5 theme-text shrink-0">${qLabel}</span>
                        ${g.dueDate ? `<button type="button" onclick="app.jumpToCalendarDate('${g.dueDate}')" class="tag-pill text-[10px] font-bold mono px-2 py-0.5 rounded-full hover:underline shrink-0" title="Ver na Roda de 2027">🎯 ${g.dueDate.split("-").reverse().join("/")}</button>` : ""}
                        <span class="${stMeta.cls} text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">${stMeta.label}</span>
                    </div>
                    <div class="flex items-center gap-0.5 shrink-0">
                        <button onclick="app.openPlan27GoalModal('${g.id}')" class="btn-ghost p-1 text-xs" title="Editar meta">✏️</button>
                        <button onclick="app.deletePlan27Goal('${g.id}')" class="btn-danger-ghost p-1 text-xs" title="Excluir meta">🗑️</button>
                    </div>
                </div>

                <div class="space-y-1 min-w-0">
                    <h4 class="font-bold text-sm sm:text-base theme-text leading-snug break-words ${g.status === "done" ? "line-through opacity-65" : ""}">${esc(g.title)}</h4>
                    ${g.notes ? `<p class="text-xs theme-muted leading-relaxed break-words">${esc(g.notes)}</p>` : ""}
                </div>

                <!-- Progresso -->
                <div class="space-y-1">
                    <div class="flex items-center justify-between text-[11px] mono theme-muted">
                        <span>${milestones.length > 0 ? `${doneMs}/${milestones.length} marcos` : "Progresso"}</span>
                        <strong class="theme-text">${g.progress}%</strong>
                    </div>
                    <div class="w-full h-2 rounded-full theme-sub-card overflow-hidden">
                        <div class="h-full transition-all duration-300" style="width:${g.progress}%; background-color:${area.color};"></div>
                    </div>
                </div>

                <!-- Checklist de Marcos -->
                <div class="space-y-1.5 flex-1">
                    ${milestones.map(ms => `
                        <div class="theme-sub-card px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
                            <label class="flex items-center gap-2 flex-1 cursor-pointer min-w-0">
                                <input type="checkbox" ${ms.done ? "checked" : ""} onchange="app.togglePlan27Milestone('${g.id}', '${ms.id}')" class="w-3.5 h-3.5 checkbox-accent rounded shrink-0">
                                <span class="theme-text break-words ${ms.done ? "line-through opacity-55" : ""}">${esc(ms.text)}</span>
                            </label>
                            <button onclick="app.deletePlan27Milestone('${g.id}', '${ms.id}')" class="btn-danger-ghost p-0.5 text-[11px] shrink-0">✕</button>
                        </div>
                    `).join("")}

                    <form onsubmit="app.addPlan27Milestone(event, '${g.id}')" class="flex gap-1.5 pt-1">
                        <input type="text" id="p27MsInp-${g.id}" placeholder="+ Adicionar marco / passo..." class="flex-1 input-themed px-2.5 py-1.5 text-xs">
                        <button type="submit" class="btn-secondary px-2.5 py-1.5 text-xs font-bold shrink-0">+</button>
                    </form>
                </div>

                <!-- Rodapé: Status rápido + Integrações com Projetos e Kanban -->
                <div class="pt-2.5 border-t theme-border flex flex-wrap items-center justify-between gap-2">
                    <select onchange="app.changePlan27GoalStatus('${g.id}', this.value)" class="input-themed px-2 py-1 text-[11px] font-semibold">
                        <option value="planned" ${g.status === "planned" ? "selected" : ""}>Planejada</option>
                        <option value="doing" ${g.status === "doing" ? "selected" : ""}>Em andamento</option>
                        <option value="done" ${g.status === "done" ? "selected" : ""}>Concluída ✓</option>
                        <option value="paused" ${g.status === "paused" ? "selected" : ""}>Pausada</option>
                    </select>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button onclick="app.promotePlan27GoalToProject('${g.id}')" class="btn-secondary px-2 py-1 text-[11px] font-semibold" title="Criar um Projeto com Roadmap usando os marcos desta meta">📁 Virar Projeto</button>
                        <button onclick="app.promotePlan27GoalToKanban('${g.id}')" class="btn-secondary px-2 py-1 text-[11px] font-semibold" title="Mandar esta meta como Post-it para o Kanban">📌 Post-it</button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

function renderPlan27Quarters() {
    const p27 = ensurePlan27State();
    const goals = p27.goals;
    const board = document.getElementById("p27QuartersBoard");
    if (board) {
        board.innerHTML = PLAN27_QUARTERS.map(q => {
            const qGoals = goals.filter(g => g.quarter === q.id);
            const doneCnt = qGoals.filter(g => g.status === "done").length;
            const overloadWarn = qGoals.length >= 6 ? `<span class="badge-amber text-[10px] font-bold px-2 py-0.5 rounded-full">⚠️ Carregado</span>` : "";
            return `
                <div class="theme-surface-card p-4 space-y-3 flex flex-col">
                    <div class="flex items-start justify-between gap-2 border-b theme-border pb-2.5">
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <h4 class="font-bold text-sm sm:text-base theme-text">${q.label}</h4>
                                ${overloadWarn}
                            </div>
                            <p class="text-[11px] theme-muted">${q.desc} • ${doneCnt}/${qGoals.length} concluídas</p>
                        </div>
                        <button onclick="app.openPlan27GoalModal(null, '${q.id}')" class="btn-secondary px-2.5 py-1 text-xs font-bold shrink-0">+ Meta</button>
                    </div>

                    <div class="space-y-2 flex-1">
                        ${qGoals.length === 0
                            ? `<p class="text-xs theme-muted italic py-4 text-center">Nenhuma meta planejada para ${q.id} ainda.</p>`
                            : qGoals.map(g => {
                                const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
                                return `
                                    <div class="theme-sub-card p-2.5 space-y-1.5" style="border-left: 3px solid ${area.color};">
                                        <div class="flex items-start justify-between gap-2">
                                            <div class="min-w-0 flex-1">
                                                <div class="text-xs font-bold theme-text break-words ${g.status === "done" ? "line-through opacity-60" : ""}">${area.icon} ${esc(g.title)}</div>
                                                <div class="text-[10px] mono theme-muted mt-0.5">${g.progress}% concluído</div>
                                            </div>
                                            <select onchange="app.movePlan27GoalQuarter('${g.id}', this.value)" class="input-themed px-1.5 py-0.5 text-[10px] shrink-0" title="Mover trimestre">
                                                <option value="Q1" ${g.quarter === "Q1" ? "selected" : ""}>Q1</option>
                                                <option value="Q2" ${g.quarter === "Q2" ? "selected" : ""}>Q2</option>
                                                <option value="Q3" ${g.quarter === "Q3" ? "selected" : ""}>Q3</option>
                                                <option value="Q4" ${g.quarter === "Q4" ? "selected" : ""}>Q4</option>
                                                <option value="YEAR" ${g.quarter === "YEAR" ? "selected" : ""}>Ano</option>
                                            </select>
                                        </div>
                                        <div class="w-full h-1.5 rounded-full theme-panel overflow-hidden">
                                            <div class="h-full" style="width:${g.progress}%; background:${area.color};"></div>
                                        </div>
                                    </div>
                                `;
                            }).join("")}
                    </div>
                </div>
            `;
        }).join("");
    }

    const yearBoard = document.getElementById("p27YearLongBoard");
    if (yearBoard) {
        const yearGoals = goals.filter(g => g.quarter === "YEAR");
        if (yearGoals.length === 0) {
            yearBoard.innerHTML = "";
        } else {
            yearBoard.innerHTML = `
                <div class="theme-surface-card p-4 space-y-3">
                    <div class="flex items-center justify-between border-b theme-border pb-2.5">
                        <h4 class="font-bold text-sm theme-text">♾️ Metas Contínuas (Ano Todo 2027)</h4>
                        <span class="tag-pill mono text-[11px] font-bold px-2 py-0.5 rounded-full">${yearGoals.length}</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        ${yearGoals.map(g => {
                            const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
                            return `
                                <div class="theme-sub-card p-3 space-y-1.5" style="border-left: 3px solid ${area.color};">
                                    <div class="text-xs font-bold theme-text ${g.status === "done" ? "line-through opacity-60" : ""}">${area.icon} ${esc(g.title)}</div>
                                    <div class="flex items-center justify-between text-[10px] mono theme-muted">
                                        <span>${g.progress}%</span>
                                        <button onclick="app.openPlan27GoalModal('${g.id}')" class="hover:underline theme-accent-text">Editar</button>
                                    </div>
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>
            `;
        }
    }
}

function renderPlan27HabitsAndBucket() {
    const p27 = ensurePlan27State();
    const dayLabels = ["S", "T", "Q", "Q", "S", "S", "D"];

    const hList = document.getElementById("p27HabitsList");
    if (hList) {
        if (p27.habits.length === 0) {
            hList.innerHTML = `<p class="text-xs theme-muted italic text-center py-5">Nenhum hábito-âncora cadastrado para 2027 ainda.</p>`;
        } else {
            hList.innerHTML = p27.habits.map(h => {
                const area = PLAN27_AREAS[h.area] || PLAN27_AREAS.pessoal;
                const doneCount = (h.checks || []).filter(Boolean).length;
                const hitGoal = doneCount >= h.targetPerWeek;
                return `
                    <div class="theme-sub-card p-3 space-y-2.5" style="border-left: 3px solid ${area.color};">
                        <div class="flex items-center justify-between gap-2">
                            <div class="min-w-0">
                                <div class="text-xs sm:text-sm font-bold theme-text truncate">${area.icon} ${esc(h.title)}</div>
                                <div class="text-[10px] mono ${hitGoal ? "text-emerald-400 font-bold" : "theme-muted"}">${doneCount}/${h.targetPerWeek} esta semana ${hitGoal ? "✓ Meta batida!" : ""}</div>
                            </div>
                            <button onclick="app.deletePlan27Habit('${h.id}')" class="btn-danger-ghost p-1 text-xs shrink-0">🗑️</button>
                        </div>
                        <div class="grid grid-cols-7 gap-1.5">
                            ${dayLabels.map((dl, di) => {
                                const chk = Boolean(h.checks && h.checks[di]);
                                return `
                                    <button type="button" onclick="app.togglePlan27HabitDay('${h.id}', ${di})" class="py-1.5 rounded-lg text-xs font-bold mono transition-all ${chk ? "btn-primary" : "theme-panel border theme-border theme-muted theme-hover"}">
                                        ${chk ? "✓" : dl}
                                    </button>
                                `;
                            }).join("")}
                        </div>
                    </div>
                `;
            }).join("");
        }
    }

    const bList = document.getElementById("p27BucketList");
    if (bList) {
        if (p27.bucketList.length === 0) {
            bList.innerHTML = `<p class="text-xs theme-muted italic text-center py-5">Adicione experiências e coisas legais que quer viver em 2027!</p>`;
        } else {
            bList.innerHTML = p27.bucketList.map(b => `
                <div class="theme-sub-card px-3 py-2.5 flex items-center justify-between gap-2">
                    <label class="flex items-start gap-2.5 flex-1 cursor-pointer min-w-0">
                        <input type="checkbox" ${b.done ? "checked" : ""} onchange="app.togglePlan27Bucket('${b.id}')" class="w-4 h-4 mt-0.5 checkbox-accent rounded shrink-0">
                        <div class="min-w-0">
                            <div class="text-xs sm:text-sm font-semibold theme-text break-words ${b.done ? "line-through opacity-55" : ""}">${esc(b.text)}</div>
                            <div class="text-[10px] theme-muted">${esc(b.category)}</div>
                        </div>
                    </label>
                    <button onclick="app.deletePlan27Bucket('${b.id}')" class="btn-danger-ghost p-1 text-xs shrink-0">✕</button>
                </div>
            `).join("");
        }
    }
}

function renderPlan27MonthlyReviews() {
    const p27 = ensurePlan27State();
    const picker = document.getElementById("p27MonthsPicker");
    if (picker) {
        picker.innerHTML = PLAN27_MONTHS.map(m => {
            const rev = p27.monthlyReviews[m.key];
            const hasData = rev && (rev.rating > 0 || rev.highlight || rev.adjust);
            const isAct = activePlan27ReviewMonth === m.key;
            return `
                <button type="button" onclick="app.selectPlan27ReviewMonth('${m.key}')" class="p-2 rounded-xl border text-center transition-all ${isAct ? "btn-primary font-bold" : "theme-sub-card theme-hover"}">
                    <div class="text-xs font-bold">${m.short}</div>
                    <div class="text-[10px] mt-0.5 ${isAct ? "opacity-95" : "theme-muted"}">${rev?.rating ? "★".repeat(rev.rating) : (hasData ? "✓ Salvo" : "—")}</div>
                </button>
            `;
        }).join("");
    }

    const editor = document.getElementById("p27MonthEditor");
    if (!editor) return;
    const monthObj = PLAN27_MONTHS.find(m => m.key === activePlan27ReviewMonth) || PLAN27_MONTHS[0];
    const rev = p27.monthlyReviews[monthObj.key] || { rating: 0, highlight: "", adjust: "" };

    editor.innerHTML = `
        <form onsubmit="app.savePlan27MonthlyReview(event)" class="space-y-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h4 class="font-bold text-sm sm:text-base theme-text">📝 Revisão de ${monthObj.full}</h4>
                <div class="flex items-center gap-1">
                    ${[1, 2, 3, 4, 5].map(star => `
                        <button type="button" onclick="app.setPlan27ReviewRating(${star})" class="px-1.5 py-1 text-lg leading-none transition-transform hover:scale-125 ${star <= (rev.rating || 0) ? "text-amber-400" : "theme-muted opacity-35"}" title="${star} estrela(s)">★</button>
                    `).join("")}
                </div>
            </div>

            <div>
                <label class="block text-[11px] theme-muted mb-1">🏆 Maior vitória / conquista do mês</label>
                <textarea id="p27RevHighlightInput" rows="3" placeholder="O que deu certo neste mês de 2027?" class="w-full input-themed p-2.5 text-xs sm:text-sm resize-y">${esc(rev.highlight || "")}</textarea>
            </div>

            <div>
                <label class="block text-[11px] theme-muted mb-1">🔧 O que ajustar para o próximo mês</label>
                <textarea id="p27RevAdjustInput" rows="3" placeholder="O que travou e como melhorar no mês que vem?" class="w-full input-themed p-2.5 text-xs sm:text-sm resize-y">${esc(rev.adjust || "")}</textarea>
            </div>

            <div class="flex justify-end">
                <button type="submit" class="btn-primary px-5 py-2 text-xs font-bold">💾 Salvar Revisão de ${monthObj.short}</button>
            </div>
        </form>
    `;
}

function renderPlan2027() {
    document.querySelectorAll(".p27-subtab-btn").forEach(btn => {
        const isAct = btn.dataset.p27tab === activePlan27Tab;
        btn.className = `p27-subtab-btn px-3 py-2 text-xs font-bold shrink-0 ${isAct ? "btn-primary" : "btn-ghost"}`;
    });
    document.querySelectorAll(".p27-subview").forEach(el => {
        el.classList.toggle("hidden", el.id !== `p27Sub-${activePlan27Tab}`);
    });

    renderPlan27VisionAndGoals();
    renderPlan27Quarters();
    renderPlan27HabitsAndBucket();
    renderPlan27MonthlyReviews();
}

// Métodos públicos de Módulo 13: Planos 2027
Object.assign(window.app, {
    // --- Módulo 13: Planos 2027 ---
    renderPlan2027,
    setPlan27Tab: (tab) => {
        activePlan27Tab = ["goals", "quarters", "habits", "reviews"].includes(tab) ? tab : "goals";
        renderPlan2027();
    },
    setPlan27AreaFilter: (area) => {
        activePlan27Area = area || "all";
        renderPlan2027();
    },
    openPlan27VisionModal: () => {
        const p27 = ensurePlan27State();
        document.getElementById("p27YearWordInput").value = p27.yearWord || "";
        document.getElementById("p27MantraInput").value = p27.mantra || "";
        document.getElementById("p27Pillar1Input").value = p27.pillars?.[0] || "";
        document.getElementById("p27Pillar2Input").value = p27.pillars?.[1] || "";
        document.getElementById("p27Pillar3Input").value = p27.pillars?.[2] || "";
        document.getElementById("p27VisionModal").classList.remove("hidden");
    },
    savePlan27Vision: (e) => {
        e.preventDefault();
        const p27 = ensurePlan27State();
        p27.yearWord = document.getElementById("p27YearWordInput").value.trim();
        p27.mantra = document.getElementById("p27MantraInput").value.trim();
        p27.pillars = [
            document.getElementById("p27Pillar1Input").value.trim(),
            document.getElementById("p27Pillar2Input").value.trim(),
            document.getElementById("p27Pillar3Input").value.trim()
        ];
        commitUserMutation("Atualizar Visão 2027");
        document.getElementById("p27VisionModal").classList.add("hidden");
        renderPlan2027();
        showToast("Visão de 2027 salva!", "success");
    },
    openPlan27GoalModal: (editId = null, preselectQuarter = null) => {
        const p27 = ensurePlan27State();
        const g = editId ? p27.goals.find(x => x.id === editId) : null;
        document.getElementById("p27GoalModalTitle").textContent = g ? "✏️ Editar Meta 2027" : "🎯 Nova Meta para 2027";
        document.getElementById("p27GoalEditId").value = g?.id || "";
        document.getElementById("p27GoalTitleInput").value = g?.title || "";
        document.getElementById("p27GoalAreaInput").value = g?.area || (activePlan27Area !== "all" ? activePlan27Area : "carreira");
        document.getElementById("p27GoalQuarterInput").value = g?.quarter || preselectQuarter || "Q1";
        document.getElementById("p27GoalStatusInput").value = g?.status || "planned";
        const prog = g?.progress || 0;
        document.getElementById("p27GoalProgressInput").value = String(prog);
        document.getElementById("p27GoalProgVal").textContent = `${prog}%`;
        const dInp = document.getElementById("p27GoalDateInput");
        if (dInp) dInp.value = g?.dueDate || "";
        document.getElementById("p27GoalNotesInput").value = g?.notes || "";
        document.getElementById("p27GoalMilestonesInput").value = "";
        document.getElementById("p27InitialMilestonesWrap")?.classList.toggle("hidden", Boolean(g));
        document.getElementById("p27GoalModal").classList.remove("hidden");
    },
    savePlan27Goal: (e) => {
        e.preventDefault();
        const p27 = ensurePlan27State();
        const editId = document.getElementById("p27GoalEditId").value;
        const title = document.getElementById("p27GoalTitleInput").value.trim();
        if (!title) return;

        const area = document.getElementById("p27GoalAreaInput").value;
        const quarter = document.getElementById("p27GoalQuarterInput").value;
        const status = document.getElementById("p27GoalStatusInput").value;
        const dueDate = (document.getElementById("p27GoalDateInput")?.value || "").trim();
        const notes = document.getElementById("p27GoalNotesInput").value.trim();
        let progress = parseInt(document.getElementById("p27GoalProgressInput").value, 10) || 0;

        if (editId) {
            const idx = p27.goals.findIndex(x => x.id === editId);
            if (idx !== -1) {
                const existing = p27.goals[idx];
                if ((existing.milestones || []).length > 0) {
                    const doneCnt = existing.milestones.filter(m => m.done).length;
                    progress = Math.round((doneCnt / existing.milestones.length) * 100);
                } else if (status === "done") {
                    progress = 100;
                }
                p27.goals[idx] = { ...existing, title, area, quarter, status, progress, dueDate, notes };
            }
        } else {
            const rawLines = (document.getElementById("p27GoalMilestonesInput").value || "")
                .split("\n")
                .map(l => l.trim())
                .filter(Boolean);
            const milestones = rawLines.map(text => ({ id: uid(), text, done: false }));
            if (status === "done" && milestones.length === 0) progress = 100;
            p27.goals.unshift({
                id: uid(), title, area, quarter, status, progress, dueDate, notes, milestones, createdAt: Date.now()
            });
        }

        commitUserMutation(editId ? "Editar meta 2027" : "Nova meta 2027");
        document.getElementById("p27GoalModal").classList.add("hidden");
        renderPlan2027();
        renderCalendar();
        showToast(editId ? "Meta atualizada!" : "Meta adicionada ao plano de 2027!", "success");
    },
    deletePlan27Goal: async (id) => {
        const ok = await showConfirm("Excluir Meta 2027", "Remover esta meta do seu planejamento de 2027?", "Excluir", true);
        if (!ok) return;
        const p27 = ensurePlan27State();
        p27.goals = p27.goals.filter(g => g.id !== id);
        commitUserMutation("Excluir meta 2027");
        renderPlan2027();
    },
    changePlan27GoalStatus: (id, newStatus) => {
        const g = ensurePlan27State().goals.find(x => x.id === id);
        if (!g) return;
        g.status = newStatus;
        if (newStatus === "done" && (g.milestones || []).length === 0) g.progress = 100;
        commitUserMutation("Alterar status meta 2027");
        renderPlan2027();
    },
    movePlan27GoalQuarter: (id, newQuarter) => {
        const g = ensurePlan27State().goals.find(x => x.id === id);
        if (!g) return;
        g.quarter = newQuarter;
        commitUserMutation("Mover trimestre meta 2027");
        renderPlan2027();
        showToast(`Meta movida para ${newQuarter === "YEAR" ? "Ano Todo" : newQuarter}!`, "info");
    },
    addPlan27Milestone: (e, goalId) => {
        e.preventDefault();
        const inp = document.getElementById(`p27MsInp-${goalId}`);
        const text = (inp?.value || "").trim();
        const g = ensurePlan27State().goals.find(x => x.id === goalId);
        if (!text || !g) return;
        if (!Array.isArray(g.milestones)) g.milestones = [];
        g.milestones.push({ id: uid(), text, done: false });
        const doneCnt = g.milestones.filter(m => m.done).length;
        g.progress = Math.round((doneCnt / g.milestones.length) * 100);
        commitUserMutation("Novo marco em meta 2027");
        renderPlan2027();
    },
    togglePlan27Milestone: (goalId, msId) => {
        const g = ensurePlan27State().goals.find(x => x.id === goalId);
        const ms = g?.milestones?.find(m => m.id === msId);
        if (!g || !ms) return;
        ms.done = !ms.done;
        const doneCnt = g.milestones.filter(m => m.done).length;
        g.progress = g.milestones.length ? Math.round((doneCnt / g.milestones.length) * 100) : g.progress;
        if (g.progress === 100) g.status = "done";
        else if (g.progress > 0 && g.status === "planned") g.status = "doing";
        else if (g.progress < 100 && g.status === "done") g.status = "doing";
        commitUserMutation("Marcar marco 2027");
        renderPlan2027();
    },
    deletePlan27Milestone: (goalId, msId) => {
        const g = ensurePlan27State().goals.find(x => x.id === goalId);
        if (!g) return;
        g.milestones = (g.milestones || []).filter(m => m.id !== msId);
        if (g.milestones.length > 0) {
            const doneCnt = g.milestones.filter(m => m.done).length;
            g.progress = Math.round((doneCnt / g.milestones.length) * 100);
        }
        commitUserMutation("Remover marco 2027");
        renderPlan2027();
    },
    promotePlan27GoalToProject: (goalId) => {
        const g = ensurePlan27State().goals.find(x => x.id === goalId);
        if (!g) return;
        const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
        const np = {
            id: uid(),
            name: g.title,
            prefix: deriveProjectPrefix(g.title),
            autoPromoteNext: true,
            status: g.status === "done" ? "Concluído" : "Ativo",
            color: area.color,
            desc: g.notes || `Meta de 2027 (${g.quarter === "YEAR" ? "Ano Todo" : g.quarter})`,
            features: (g.milestones || []).map(ms => ({
                id: uid(),
                title: ms.text,
                phase: g.quarter === "YEAR" ? "2027" : g.quarter,
                desc: "",
                priority: "Média",
                difficulty: "medium",
                status: ms.done ? "done" : "todo",
                done: Boolean(ms.done),
                kanbanId: ""
            }))
        };
        state.projects.push(np);
        activeProjectId = np.id;
        commitUserMutation("Meta 2027 promovida para Projeto");
        renderProjects();
        renderKanban();
        window.app.switchModule("projects");
        showToast(`📁 Projeto "${np.name}" criado com ${(np.features || []).length} passos!`, "success");
    },
    promotePlan27GoalToKanban: (goalId) => {
        const g = ensurePlan27State().goals.find(x => x.id === goalId);
        if (!g) return;
        const code = `27-${String((state.kanban || []).length + 1).padStart(2, "0")}`;
        state.kanban.push({
            id: uid(),
            code,
            title: g.title,
            tag: g.quarter === "YEAR" ? "2027" : `2027-${g.quarter}`,
            desc: g.notes || "Meta do Plano 2027",
            status: g.status === "done" ? "done" : (g.status === "doing" ? "doing" : "todo"),
            difficulty: "medium",
            projectId: "",
            featureId: "",
            onPhysicalBoard: false,
            timestamp: Date.now(),
            x: 100 + ((state.kanban.length % 4) * 70),
            y: 100 + ((state.kanban.length % 4) * 55),
            links: []
        });
        commitUserMutation("Meta 2027 enviada ao Kanban");
        renderKanban();
        renderEnergy();
        showToast(`📌 Enviada ao Kanban como ${code}!`, "success");
    },
    addPlan27Habit: (e) => {
        e.preventDefault();
        const p27 = ensurePlan27State();
        const title = document.getElementById("p27HabitTitleInput").value.trim();
        const area = document.getElementById("p27HabitAreaInput").value;
        const targetPerWeek = parseInt(document.getElementById("p27HabitTargetInput").value, 10) || 3;
        if (!title) return;
        p27.habits.push({
            id: uid(), title, area, targetPerWeek,
            checks: [false, false, false, false, false, false, false]
        });
        e.target.reset();
        commitUserMutation("Novo hábito 2027");
        renderPlan2027();
    },
    togglePlan27HabitDay: (habitId, dayIdx) => {
        const h = ensurePlan27State().habits.find(x => x.id === habitId);
        if (!h) return;
        if (!Array.isArray(h.checks) || h.checks.length !== 7) {
            h.checks = [false, false, false, false, false, false, false];
        }
        h.checks[dayIdx] = !h.checks[dayIdx];
        commitUserMutation("Marcar hábito 2027");
        renderPlan2027();
    },
    resetPlan27HabitWeek: async () => {
        const ok = await showConfirm("Nova Semana de Hábitos", "Zerar as marcações desta semana de todos os hábitos de 2027?", "Zerar Semana");
        if (!ok) return;
        ensurePlan27State().habits.forEach(h => {
            h.checks = [false, false, false, false, false, false, false];
        });
        commitUserMutation("Nova semana hábitos 2027");
        renderPlan2027();
        showToast("Semana zerada! Bom recomeço.", "success");
    },
    deletePlan27Habit: (habitId) => {
        const p27 = ensurePlan27State();
        p27.habits = p27.habits.filter(h => h.id !== habitId);
        commitUserMutation("Excluir hábito 2027");
        renderPlan2027();
    },
    addPlan27Bucket: (e) => {
        e.preventDefault();
        const p27 = ensurePlan27State();
        const text = document.getElementById("p27BucketTextInput").value.trim();
        const category = document.getElementById("p27BucketCatInput").value;
        if (!text) return;
        p27.bucketList.unshift({ id: uid(), text, category, done: false });
        document.getElementById("p27BucketTextInput").value = "";
        commitUserMutation("Novo item Bucket List 2027");
        renderPlan2027();
    },
    togglePlan27Bucket: (id) => {
        const b = ensurePlan27State().bucketList.find(x => x.id === id);
        if (!b) return;
        b.done = !b.done;
        commitUserMutation("Marcar Bucket List 2027");
        renderPlan2027();
    },
    deletePlan27Bucket: (id) => {
        const p27 = ensurePlan27State();
        p27.bucketList = p27.bucketList.filter(x => x.id !== id);
        commitUserMutation("Excluir item Bucket List 2027");
        renderPlan2027();
    },
    selectPlan27ReviewMonth: (monthKey) => {
        activePlan27ReviewMonth = monthKey;
        renderPlan27MonthlyReviews();
    },
    setPlan27ReviewRating: (star) => {
        const p27 = ensurePlan27State();
        if (!p27.monthlyReviews[activePlan27ReviewMonth]) {
            p27.monthlyReviews[activePlan27ReviewMonth] = { rating: 0, highlight: "", adjust: "" };
        }
        p27.monthlyReviews[activePlan27ReviewMonth].rating = star;
        // Preserva o que já foi digitado antes de re-renderizar
        const hInp = document.getElementById("p27RevHighlightInput");
        const aInp = document.getElementById("p27RevAdjustInput");
        if (hInp) p27.monthlyReviews[activePlan27ReviewMonth].highlight = hInp.value;
        if (aInp) p27.monthlyReviews[activePlan27ReviewMonth].adjust = aInp.value;
        commitUserMutation("Avaliar mês 2027");
        renderPlan27MonthlyReviews();
    },
    savePlan27MonthlyReview: (e) => {
        e.preventDefault();
        const p27 = ensurePlan27State();
        const cur = p27.monthlyReviews[activePlan27ReviewMonth] || { rating: 0, highlight: "", adjust: "" };
        cur.highlight = (document.getElementById("p27RevHighlightInput")?.value || "").trim();
        cur.adjust = (document.getElementById("p27RevAdjustInput")?.value || "").trim();
        p27.monthlyReviews[activePlan27ReviewMonth] = cur;
        commitUserMutation("Salvar revisão mensal 2027");
        renderPlan27MonthlyReviews();
        showToast("Revisão mensal salva!", "success");
    }
});
