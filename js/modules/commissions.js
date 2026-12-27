// =========================================================
// 21.11. MÓDULO 16: ENCOMENDAS & COMISSÕES (PROCESSO E FILA)
// =========================================================
const COMM_STATUSES = [
    { id: "quote",     label: "Orçamento / Fila", icon: "📋", cls: "badge-sky",     color: "#0ea5e9" },
    { id: "producing", label: "Em Produção",      icon: "🛠️", cls: "badge-amber",   color: "#f59e0b" },
    { id: "finishing", label: "Acabamento",       icon: "🎨", cls: "badge-ongoing", color: "#a855f7" },
    { id: "ready",     label: "Pronto / Envio",   icon: "📦", cls: "tag-pill",      color: "#7852ee" },
    { id: "delivered", label: "Entregue",         icon: "✅", cls: "badge-emerald", color: "#10b981" }
];

const COMM_PAY_META = {
    pending: { label: "Pendente",   icon: "🔴", cls: "badge-red" },
    deposit: { label: "Sinal pago", icon: "🟡", cls: "badge-amber" },
    paid:    { label: "Pago total", icon: "🟢", cls: "badge-emerald" }
};

const DEFAULT_COMM_STEPS = [
    "Briefing e orçamento aprovados",
    "Sinal / pagamento confirmado",
    "Separação de materiais / arquivos",
    "Produção / montagem principal",
    "Acabamento, testes e foto p/ cliente",
    "Embalagem e entrega / envio"
];

function ensureCommissionsState() {
    if (!Array.isArray(state.commissions)) {
        state.commissions = createDefaultCommissionsSeed(Boolean(currentAccount?.isPrimaryJp));
    }
    return state.commissions;
}

function getCommStatusMeta(stId) {
    return COMM_STATUSES.find(s => s.id === stId) || COMM_STATUSES[0];
}

function formatBRL(val) {
    const num = Number(val) || 0;
    return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function renderCommissions() {
    const list = ensureCommissionsState();

    // KPIs
    const statsEl = document.getElementById("commStatsBar");
    if (statsEl) {
        const activeList = list.filter(c => c.status !== "delivered");
        const prodCnt = list.filter(c => c.status === "producing" || c.status === "finishing").length;
        const totalValue = activeList.reduce((acc, c) => acc + (Number(c.price) || 0), 0);
        const totalReceived = list.reduce((acc, c) => {
            if (c.payStatus === "paid") return acc + (Number(c.price) || 0);
            if (c.payStatus === "deposit") return acc + (Number(c.deposit) || 0);
            return acc;
        }, 0);

        statsEl.innerHTML = `
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Na Fila / Ativas</div>
                <div class="text-xl font-bold theme-text mono mt-0.5">${activeList.length}</div>
            </div>
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Em Produção</div>
                <div class="text-xl font-bold text-amber-400 mono mt-0.5">${prodCnt}</div>
            </div>
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Em Aberto (R$)</div>
                <div class="text-base sm:text-lg font-bold theme-accent-text mono mt-1 truncate">${formatBRL(totalValue)}</div>
            </div>
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Recebido Total</div>
                <div class="text-base sm:text-lg font-bold text-emerald-400 mono mt-1 truncate">${formatBRL(totalReceived)}</div>
            </div>
        `;
    }

    // Filtros de Status
    const stEl = document.getElementById("commStatusFilters");
    if (stEl) {
        const activeCnt = list.filter(c => c.status !== "delivered").length;
        stEl.innerHTML = [
            `<button onclick="app.setCommStatusFilter('active')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${activeCommStatusFilter === "active" ? "btn-primary" : "btn-secondary"}">Ativas (${activeCnt})</button>`,
            `<button onclick="app.setCommStatusFilter('all')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${activeCommStatusFilter === "all" ? "btn-primary" : "btn-secondary"}">Todas (${list.length})</button>`,
            ...COMM_STATUSES.map(st => {
                const cnt = list.filter(c => c.status === st.id).length;
                const act = activeCommStatusFilter === st.id;
                return `<button onclick="app.setCommStatusFilter('${st.id}')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${act ? "btn-primary" : "btn-secondary"}">${st.icon} ${st.label} (${cnt})</button>`;
            })
        ].join("");
    }

    const q = (document.getElementById("commSearchInput")?.value || "").trim().toLowerCase();
    const payF = document.getElementById("commPayFilter")?.value || "all";
    const sortBy = document.getElementById("commSortSelect")?.value || "deadline";

    const filtered = list.filter(c => {
        if (activeCommStatusFilter === "active" && c.status === "delivered") return false;
        if (activeCommStatusFilter !== "all" && activeCommStatusFilter !== "active" && c.status !== activeCommStatusFilter) return false;
        if (payF !== "all" && c.payStatus !== payF) return false;
        if (!q) return true;
        return `${c.title} ${c.client} ${c.contact} ${c.category} ${c.notes}`.toLowerCase().includes(q);
    });

    filtered.sort((a, b) => {
        if (sortBy === "value") return (Number(b.price) || 0) - (Number(a.price) || 0);
        if (sortBy === "recent") return (b.createdAt || 0) - (a.createdAt || 0);
        const da = a.deadline || "9999-12-31";
        const db = b.deadline || "9999-12-31";
        return da.localeCompare(db) || (b.createdAt || 0) - (a.createdAt || 0);
    });

    const grid = document.getElementById("commissionsGrid");
    if (!grid) return;

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full theme-surface-card p-8 text-center space-y-3">
                <div class="text-3xl">🛠️</div>
                <p class="text-sm font-bold theme-text">Nenhuma encomenda encontrada neste filtro</p>
                <button onclick="app.openCommissionModal()" class="btn-primary px-4 py-2 text-xs font-bold">+ Cadastrar Encomenda</button>
            </div>
        `;
        return;
    }

    const todayKey = formatDateKey(new Date());

    grid.innerHTML = filtered.map(c => {
        const st = getCommStatusMeta(c.status);
        const pay = COMM_PAY_META[c.payStatus] || COMM_PAY_META.pending;
        const steps = c.steps || [];
        const doneSteps = steps.filter(s => s.done).length;
        const pct = steps.length ? Math.round((doneSteps / steps.length) * 100) : (c.status === "delivered" ? 100 : 0);
        const isLate = Boolean(c.deadline && c.deadline < todayKey && c.status !== "delivered");
        const remaining = c.payStatus === "paid"
            ? 0
            : Math.max(0, (Number(c.price) || 0) - (c.payStatus === "deposit" ? (Number(c.deposit) || 0) : 0));

        return `
            <div class="theme-surface-card p-4 space-y-3 flex flex-col min-w-0" style="border-top: 4px solid ${st.color};">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span class="${st.cls} text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">${st.icon} ${st.label}</span>
                        <span class="${pay.cls} text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">${pay.icon} ${pay.label}</span>
                        ${c.category ? `<span class="theme-sub-card text-[10px] font-semibold px-2 py-0.5 theme-muted shrink-0">${esc(c.category)}</span>` : ""}
                    </div>
                    <div class="flex items-center gap-0.5 shrink-0">
                        <button onclick="app.openCommissionModal('${c.id}')" class="btn-ghost p-1 text-xs" title="Editar encomenda">✏️</button>
                        <button onclick="app.deleteCommission('${c.id}')" class="btn-danger-ghost p-1 text-xs" title="Excluir encomenda">🗑️</button>
                    </div>
                </div>

                <div class="space-y-1 min-w-0">
                    <h4 class="font-bold text-sm sm:text-base theme-text leading-snug break-words ${c.status === "delivered" ? "opacity-75" : ""}">${esc(c.title)}</h4>
                    <div class="flex flex-wrap items-center gap-2 text-xs theme-muted">
                        <span>👤 <strong class="theme-text">${esc(c.client)}</strong></span>
                        ${c.contact ? `<span>• ${esc(c.contact)}</span>` : ""}
                        ${c.deadline ? `<span class="mono ${isLate ? "text-red-400 font-bold" : ""}">• 📅 ${c.deadline.split("-").reverse().join("/")}${isLate ? " (Atrasado)" : ""}</span>` : ""}
                    </div>
                    ${c.notes ? `<p class="text-xs theme-muted leading-relaxed break-words whitespace-pre-line pt-0.5">${esc(c.notes)}</p>` : ""}
                </div>

                <!-- Resumo Financeiro -->
                <div class="theme-sub-card px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                        <span class="theme-muted">Total:</span>
                        <strong class="mono theme-text">${formatBRL(c.price)}</strong>
                        ${c.deposit > 0 ? `<span class="theme-muted ml-2">Sinal:</span> <strong class="mono theme-text">${formatBRL(c.deposit)}</strong>` : ""}
                    </div>
                    <div class="mono text-[11px] font-bold ${remaining === 0 ? "text-emerald-400" : "theme-accent-text"}">
                        ${remaining === 0 ? "✓ Quitado" : `Falta ${formatBRL(remaining)}`}
                    </div>
                </div>

                <!-- Progresso das Etapas -->
                <div class="space-y-1">
                    <div class="flex items-center justify-between text-[11px] mono theme-muted">
                        <span>Etapas do processo (${doneSteps}/${steps.length})</span>
                        <strong class="theme-text">${pct}%</strong>
                    </div>
                    <div class="w-full h-2 rounded-full theme-sub-card overflow-hidden">
                        <div class="h-full transition-all duration-300" style="width:${pct}%; background-color:${st.color};"></div>
                    </div>
                </div>

                <!-- Checklist das Etapas -->
                <div class="space-y-1.5 flex-1">
                    ${steps.map(sp => `
                        <div class="theme-sub-card px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
                            <label class="flex items-center gap-2 flex-1 cursor-pointer min-w-0">
                                <input type="checkbox" ${sp.done ? "checked" : ""} onchange="app.toggleCommissionStep('${c.id}', '${sp.id}')" class="w-3.5 h-3.5 checkbox-accent rounded shrink-0">
                                <span class="theme-text break-words ${sp.done ? "line-through opacity-55" : ""}">${esc(sp.text)}</span>
                            </label>
                            <button onclick="app.deleteCommissionStep('${c.id}', '${sp.id}')" class="btn-danger-ghost p-0.5 text-[11px] shrink-0">✕</button>
                        </div>
                    `).join("")}

                    <form onsubmit="app.addCommissionStep(event, '${c.id}')" class="flex gap-1.5 pt-1">
                        <input type="text" id="commStepInp-${c.id}" placeholder="+ Adicionar etapa do processo..." class="flex-1 input-themed px-2.5 py-1.5 text-xs">
                        <button type="submit" class="btn-secondary px-2.5 py-1.5 text-xs font-bold shrink-0">+</button>
                    </form>
                </div>

                <!-- Rodapé de Ações Rápidas -->
                <div class="pt-2.5 border-t theme-border flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <select onchange="app.changeCommissionStatus('${c.id}', this.value)" class="input-themed px-2 py-1 text-[11px] font-semibold">
                            ${COMM_STATUSES.map(s => `<option value="${s.id}" ${c.status === s.id ? "selected" : ""}>${s.icon} ${s.label}</option>`).join("")}
                        </select>
                        <select onchange="app.changeCommissionPayStatus('${c.id}', this.value)" class="input-themed px-2 py-1 text-[11px] font-semibold">
                            <option value="pending" ${c.payStatus === "pending" ? "selected" : ""}>🔴 Pendente</option>
                            <option value="deposit" ${c.payStatus === "deposit" ? "selected" : ""}>🟡 Sinal pago</option>
                            <option value="paid" ${c.payStatus === "paid" ? "selected" : ""}>🟢 Pago total</option>
                        </select>
                    </div>
                    <button onclick="app.promoteCommissionToKanban('${c.id}')" class="btn-secondary px-2.5 py-1 text-[11px] font-semibold shrink-0" title="Criar Post-it no Kanban">📌 Post-it</button>
                        <button onclick="app.copyMaleta3DLink('${c.id}')" class="btn-secondary px-2.5 py-1 text-[11px] font-semibold shrink-0" title="Copiar link do configurador 3D para este cliente">📐 Link 3D</button>
                    <button onclick="app.generateMdfCutImage('${c.id}')" class="btn-secondary px-2.5 py-1 text-[11px] font-semibold shrink-0" title="Gerar imagem com plano de corte para a fábrica de MDF">🪵 Ficha MDF</button>
                    </div>
            </div>
        `;
    }).join("");
}


// =========================================================
// IMPORTAÇÃO DE PLANILHA (.XLSX / .XLS / .CSV) SEM DUPLICAR
// =========================================================
function normCommText(str) {
    return String(str || "")
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ");
}

function normCommContact(raw) {
    const clean = String(raw || "").trim();
    if (!clean) return "";
    const digits = clean.replace(/\D+/g, "");
    // Se parecer telefone/WhatsApp (8+ dígitos), compara só os números (removendo DDI 55 se houver)
    if (digits.length >= 8) {
        if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) {
            return digits.slice(2);
        }
        return digits;
    }
    return normCommText(clean).replace(/^@+/, "");
}

function parseCsvRowsFallback(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const nxt = text[i + 1];
        if (inQuotes) {
            if (ch === '"' && nxt === '"') { field += '"'; i++; }
            else if (ch === '"') { inQuotes = false; }
            else { field += ch; }
        } else {
            if (ch === '"') { inQuotes = true; }
            else if (ch === "," || ch === ";") { row.push(field); field = ""; }
            else if (ch === "\r" && nxt === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; }
            else if (ch === "\n" || ch === "\r") { row.push(field); rows.push(row); row = []; field = ""; }
            else { field += ch; }
        }
    }
    if (field.length > 0 || row.length > 0) {
        row.push(field);
        rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0];
    return rows.slice(1).map(r => {
        const obj = {};
        headers.forEach((h, idx) => { obj[h] = r[idx] ?? ""; });
        return obj;
    });
}

function pickRowField(normObj, keywords) {
    for (const kw of keywords) {
        for (const [k, v] of Object.entries(normObj)) {
            if (k.includes(kw)) {
                const s = String(v ?? "").trim();
                if (s && s.toLowerCase() !== "nan") return s;
            }
        }
    }
    return "";
}

function parseSpreadsheetTimestamp(rawVal) {
    if (!rawVal) return Date.now();
    if (rawVal instanceof Date && !Number.isNaN(rawVal.getTime())) return rawVal.getTime();
    if (typeof rawVal === "number" && rawVal > 20000) {
        return Math.round((rawVal - 25569) * 86400 * 1000);
    }
    const parsed = Date.parse(String(rawVal));
    return Number.isNaN(parsed) ? Date.now() : parsed;
}

// Métodos públicos de Módulo 16: Encomendas
Object.assign(window.app, {
    importCommissionsSpreadsheet: async (event) => {
        const file = event.target?.files?.[0];
        if (!file) return;
        const inputEl = event.target;

        try {
            let rawRows = [];
            const lowerName = file.name.toLowerCase();

            if (typeof window.XLSX !== "undefined") {
                const buf = await file.arrayBuffer();
                const wb = window.XLSX.read(buf, { type: "array", cellDates: true });
                const firstSheet = wb.SheetNames[0];
                if (!firstSheet) throw new Error("Planilha sem abas.");
                rawRows = window.XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: "" });
            } else if (lowerName.endsWith(".csv")) {
                const txt = await file.text();
                rawRows = parseCsvRowsFallback(txt);
            } else {
                showToast("Biblioteca de Excel ainda carregando ou sem internet. Tente novamente em instantes ou exporte como .CSV.", "warn");
                inputEl.value = "";
                return;
            }

            if (!Array.isArray(rawRows) || rawRows.length === 0) {
                showToast("A planilha está vazia ou não possui linhas de respostas.", "warn");
                inputEl.value = "";
                return;
            }

            const list = ensureCommissionsState();
            const existingNames = new Set();
            const existingContacts = new Set();

            list.forEach(c => {
                const nn = normCommText(c.client);
                const nc = normCommContact(c.contact);
                if (nn) existingNames.add(nn);
                if (nc && nc.length >= 5) existingContacts.add(nc);
            });

            let added = 0;
            let skipped = 0;

            rawRows.forEach((row) => {
                const normObj = {};
                Object.entries(row || {}).forEach(([k, v]) => {
                    normObj[normCommText(k)] = v;
                });

                const client = pickRowField(normObj, ["prefer", "chamado", "cliente", "nome"]);
                const contact = pickRowField(normObj, ["whatsapp", "contato", "instagram", "tiktok", "telefone", "celular"]);

                if (!client && !contact) return;

                const normName = normCommText(client);
                const normCont = normCommContact(contact);

                const isDuplicate =
                    (normName && existingNames.has(normName)) ||
                    (normCont && normCont.length >= 5 && existingContacts.has(normCont));

                if (isDuplicate) {
                    skipped++;
                    return;
                }

                const extColor = pickRowField(normObj, ["cor", "externa"]);
                const innerFinish = pickRowField(normObj, ["acabamento", "abas", "interna"]);
                const tables = pickRowField(normObj, ["tabelas", "sistema", "impressas"]);
                const customIdea = pickRowField(normObj, ["personalizacao", "especial", "ideia"]);
                const budget = pickRowField(normObj, ["valor estimado", "orcamento", "valor"]);
                const urgency = pickRowField(normObj, ["para quando", "prazo", "quando"]);
                const comments = pickRowField(normObj, ["duvida", "comentario", "observa"]);
                const rawTs = Object.entries(normObj).find(([k]) => k.includes("carimbo") || k.includes("data/hora"))?.[1];

                const noteParts = [];
                if (extColor) noteParts.push(`🎨 Cor externa: ${extColor}`);
                if (innerFinish) noteParts.push(`📌 Abas internas: ${innerFinish}`);
                if (tables) noteParts.push(`📖 Tabelas: ${tables}`);
                if (customIdea) noteParts.push(`✨ Personalização: ${customIdea}`);
                if (budget) noteParts.push(`💰 Orçamento: ${budget}`);
                if (urgency) noteParts.push(`⏳ Prazo desejado: ${urgency}`);
                if (comments) noteParts.push(`💬 Obs: ${comments}`);

                const title = extColor ? `Maleta RPG — ${extColor}` : "Maleta / Escudo de Mestre RPG";

                list.unshift({
                    id: uid(),
                    title,
                    client: client || contact,
                    contact: contact || "",
                    category: "Maleta RPG",
                    status: "quote",
                    price: 0,
                    deposit: 0,
                    payStatus: "pending",
                    deadline: "",
                    notes: noteParts.join("\n"),
                    steps: DEFAULT_COMM_STEPS.map(text => ({ id: uid(), text, done: false })),
                    createdAt: parseSpreadsheetTimestamp(rawTs)
                });

                if (normName) existingNames.add(normName);
                if (normCont && normCont.length >= 5) existingContacts.add(normCont);
                added++;
            });

            if (added > 0) {
                commitUserMutation(`Importar ${added} encomenda(s) da planilha`);
                renderCommissions();
                showToast(`✅ ${added} nova(s) encomenda(s) adicionada(s)!${skipped > 0 ? ` (${skipped} já estavam na lista)` : ""}`, "success");
            } else if (skipped > 0) {
                showToast(`ℹ️ Nenhuma novidade: todos os ${skipped} clientes da planilha já estão cadastrados.`, "info");
            } else {
                showToast("Não encontrei colunas de cliente/contato reconhecíveis na planilha.", "warn");
            }
        } catch (err) {
            console.error("Erro ao importar planilha de encomendas:", err);
            showToast("Erro ao ler a planilha. Verifique se é um arquivo .xlsx, .xls ou .csv válido.", "error");
        } finally {
            inputEl.value = "";
        }
    },

    renderCommissions,
    setCommStatusFilter: (st) => {
        activeCommStatusFilter = st || "active";
        renderCommissions();
    },
    openCommissionModal: (editId = null) => {
        const list = ensureCommissionsState();
        const c = editId ? list.find(x => x.id === editId) : null;
        document.getElementById("commModalTitle").textContent = c ? "✏️ Editar Encomenda" : "🛠️ Nova Encomenda";
        document.getElementById("commEditId").value = c?.id || "";
        document.getElementById("commTitleInput").value = c?.title || "";
        document.getElementById("commClientInput").value = c?.client || "";
        document.getElementById("commContactInput").value = c?.contact || "";
        document.getElementById("commCategoryInput").value = c?.category || "";
        document.getElementById("commStatusInput").value = c?.status || "quote";
        document.getElementById("commPriceInput").value = c?.price ?? "";
        document.getElementById("commDepositInput").value = c?.deposit ?? "";
        document.getElementById("commPayStatusInput").value = c?.payStatus || "pending";
        document.getElementById("commDeadlineInput").value = c?.deadline || "";
        document.getElementById("commNotesInput").value = c?.notes || "";
        document.getElementById("commStepsInput").value = DEFAULT_COMM_STEPS.join("\n");
        document.getElementById("commInitialStepsWrap")?.classList.toggle("hidden", Boolean(c));
        document.getElementById("commissionModal").classList.remove("hidden");
    },
    saveCommission: (e) => {
        e.preventDefault();
        const list = ensureCommissionsState();
        const editId = document.getElementById("commEditId").value;
        const title = document.getElementById("commTitleInput").value.trim();
        const client = document.getElementById("commClientInput").value.trim();
        if (!title || !client) return;

        const contact = document.getElementById("commContactInput").value.trim();
        const category = document.getElementById("commCategoryInput").value.trim();
        const status = document.getElementById("commStatusInput").value;
        const price = Math.max(0, parseFloat(document.getElementById("commPriceInput").value) || 0);
        const deposit = Math.max(0, parseFloat(document.getElementById("commDepositInput").value) || 0);
        const payStatus = document.getElementById("commPayStatusInput").value;
        const deadline = (document.getElementById("commDeadlineInput").value || "").trim();
        const notes = document.getElementById("commNotesInput").value.trim();

        if (editId) {
            const idx = list.findIndex(x => x.id === editId);
            if (idx !== -1) {
                list[idx] = { ...list[idx], title, client, contact, category, status, price, deposit, payStatus, deadline, notes };
            }
        } else {
            const rawLines = (document.getElementById("commStepsInput").value || "")
                .split("\n")
                .map(l => l.trim())
                .filter(Boolean);
            const steps = (rawLines.length > 0 ? rawLines : DEFAULT_COMM_STEPS).map(text => ({ id: uid(), text, done: false }));
            list.unshift({
                id: uid(), title, client, contact, category, status, price, deposit, payStatus, deadline, notes, steps, createdAt: Date.now()
            });
        }

        commitUserMutation(editId ? "Editar encomenda" : "Nova encomenda");
        document.getElementById("commissionModal").classList.add("hidden");
        renderCommissions();
        showToast(editId ? "Encomenda atualizada!" : "Encomenda cadastrada na fila!", "success");
    },
    deleteCommission: async (id) => {
        const ok = await showConfirm("Excluir Encomenda", "Remover esta encomenda permanentemente?", "Excluir", true);
        if (!ok) return;
        state.commissions = ensureCommissionsState().filter(c => c.id !== id);
        commitUserMutation("Excluir encomenda");
        renderCommissions();
    },
    changeCommissionStatus: (id, newStatus) => {
        const c = ensureCommissionsState().find(x => x.id === id);
        if (!c) return;
        c.status = newStatus;
        commitUserMutation("Atualizar estágio da encomenda");
        renderCommissions();
    },
    changeCommissionPayStatus: (id, newPay) => {
        const c = ensureCommissionsState().find(x => x.id === id);
        if (!c) return;
        c.payStatus = newPay;
        commitUserMutation("Atualizar pagamento da encomenda");
        renderCommissions();
    },
    addCommissionStep: (e, commId) => {
        e.preventDefault();
        const inp = document.getElementById(`commStepInp-${commId}`);
        const text = (inp?.value || "").trim();
        const c = ensureCommissionsState().find(x => x.id === commId);
        if (!text || !c) return;
        if (!Array.isArray(c.steps)) c.steps = [];
        c.steps.push({ id: uid(), text, done: false });
        commitUserMutation("Nova etapa de encomenda");
        renderCommissions();
    },
    toggleCommissionStep: (commId, stepId) => {
        const c = ensureCommissionsState().find(x => x.id === commId);
        const sp = c?.steps?.find(s => s.id === stepId);
        if (!c || !sp) return;
        sp.done = !sp.done;
        const doneCnt = c.steps.filter(s => s.done).length;
        if (doneCnt > 0 && c.status === "quote") c.status = "producing";
        if (doneCnt === c.steps.length && c.steps.length > 0 && c.status !== "delivered") c.status = "ready";
        commitUserMutation("Marcar etapa de encomenda");
        renderCommissions();
    },
    deleteCommissionStep: (commId, stepId) => {
        const c = ensureCommissionsState().find(x => x.id === commId);
        if (!c) return;
        c.steps = (c.steps || []).filter(s => s.id !== stepId);
        commitUserMutation("Remover etapa de encomenda");
        renderCommissions();
    },
    promoteCommissionToKanban: (id) => {
        const c = ensureCommissionsState().find(x => x.id === id);
        if (!c) return;
        const code = `ENC-${String((state.kanban || []).length + 1).padStart(2, "0")}`;
        state.kanban.push({
            id: uid(),
            code,
            title: `🛠️ ${c.title} (${c.client})`,
            tag: c.category || "Encomenda",
            desc: `${c.notes || ""}${c.deadline ? `\nPrazo: ${c.deadline.split("-").reverse().join("/")}` : ""}`.trim(),
            status: c.status === "delivered" ? "done" : (c.status === "quote" ? "todo" : "doing"),
            difficulty: "hard",
            projectId: "",
            featureId: "",
            onPhysicalBoard: false,
            timestamp: Date.now(),
            x: 100 + ((state.kanban.length % 4) * 65),
            y: 100 + ((state.kanban.length % 4) * 55),
            links: []
        });
        commitUserMutation("Encomenda enviada ao Kanban");
        renderKanban();
renderEnergy();
        showToast(`📌 Encomenda enviada ao Kanban como ${code}!`, "success");
    },
    copyMaleta3DLink: (commId = "") => {
        const baseUrl = location.href.replace(/[^/]*$/, "") + "maleta3d.html";
        if (!commId) {
            copyTextSafe(baseUrl);
            return;
        }
        const c = ensureCommissionsState().find(x => x.id === commId);
        if (!c) return;
        const qs = new URLSearchParams({
            id: c.id,
            cliente: c.client || "",
            contato: c.contact || "",
            cor: (c.title || "").replace(/^Maleta RPG\s*[—-]\s*/i, "")
        });
        copyTextSafe(`${baseUrl}?${qs.toString()}`);
        showToast("Link 3D personalizado copiado! Mande para o cliente.", "success");
    },
    syncMaleta3DOrders: async () => {
        const okSdk = await ensureFirebase();
        if (!okSdk || !db || !fbSdk) {
            showToast("Sem conexão com o Firebase.", "error");
            return;
        }
        try {
            const snap = await fbSdk.getDocs(fbSdk.collection(db, "maleta_pedidos"));
            const list = ensureCommissionsState();
            let updated = 0;
            let created = 0;

            snap.forEach((docSnap) => {
                const d = docSnap.data();
                if (!d || !d.client) return;

                const specLine = `📐 3D CONFIRMADO: ${d.height}cm (A) × ${d.width}cm (L — portas ${d.doorWidth}cm) × ${d.depth}cm (P) | Interna: ${d.internalDepth}cm | 🎨 ${d.color}`;
                const existing = list.find(c =>
                    (d.commissionId && c.id === d.commissionId) ||
                    (normCommText(c.client) === normCommText(d.client))
                );

                if (existing) {
                    if ((existing.notes || "").includes(specLine)) return;
                    existing.title = `Maleta RPG — ${d.color}`;
                    existing.notes = `${specLine}\n${existing.notes || ""}`.trim();
                    updated++;
                } else {
                    list.unshift({
                        id: uid(),
                        title: `Maleta RPG — ${d.color}`,
                        client: d.client,
                        contact: d.contact || "",
                        category: "Maleta RPG",
                        status: "quote",
                        price: 0,
                        deposit: 0,
                        payStatus: "pending",
                        deadline: "",
                        notes: specLine,
                        steps: DEFAULT_COMM_STEPS.map(text => ({ id: uid(), text, done: false })),
                        createdAt: d.confirmedAt || Date.now()
                    });
                    created++;
                }
            });

            if (updated > 0 || created > 0) {
                commitUserMutation(`Sincronizar 3D (${created} novas, ${updated} atualizadas)`);
                renderCommissions();
                showToast(`✅ 3D sincronizado: ${created} nova(s) e ${updated} atualizada(s)!`, "success");
            } else {
                showToast("Nenhuma confirmação 3D nova no momento.", "info");
            }
        } catch (err) {
            console.error(err);
            showToast("Erro ao puxar pedidos 3D. Confira as regras do Firestore.", "error");
        }
    },

    generateMdfCutImage: (commId) => {
        const c = ensureCommissionsState().find(x => x.id === commId);
        if (!c) return;

        // 1. Extrai medidas confirmadas no 3D (ou usa a base padrão 30x50x7)
        const m = String(c.notes || "").match(/3D CONFIRMADO:\s*([\d.]+)cm\s*\(A\)\s*×\s*([\d.]+)cm.*?×\s*([\d.]+)cm\s*\(P\)\s*\|\s*Interna:\s*([\d.]+)cm/i);
        const H = m ? parseFloat(m[1]) : 30;
        const W = m ? parseFloat(m[2]) : 50;
        const D = m ? parseFloat(m[3]) : 7;
        const IntD = m ? parseFloat(m[4]) : 5.2;

        const e = 0.9; // espessura MDF 9mm (0.9 cm)
        const wP = +(W / 2).toFixed(1);
        const dHalf = +(D / 2).toFixed(1);
        const dStrip = +(dHalf - e).toFixed(1);
        const hInner = +(H - 2 * e).toFixed(1);

        const cor = (c.title || "").replace(/^Maleta RPG\s*[—-]\s*/i, "") || "A definir";

        // 2. Cria Canvas técnico (900 x 640 px — leve e nítido p/ WhatsApp)
        const canvas = document.createElement("canvas");
        canvas.width = 900;
        canvas.height = 640;
        const ctx = canvas.getContext("2d");

        // Fundo branco
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 900, 640);

        // Cabeçalho
        ctx.fillStyle = "#18181b";
        ctx.fillRect(0, 0, 900, 74);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 22px system-ui, sans-serif";
        ctx.fillText("FICHA DE CORTE MDF — MALETA DO MESTRE", 28, 34);
        ctx.fillStyle = "#fbbf24";
        ctx.font = "bold 14px system-ui, sans-serif";
        ctx.fillText(`Cliente: ${c.client}   |   Cor: ${cor}   |   MDF: 9mm (0,9 cm)`, 28, 58);

        // Resumo de medidas externas
        ctx.fillStyle = "#f4f4f5";
        ctx.fillRect(28, 92, 844, 42);
        ctx.strokeStyle = "#d4d4d8";
        ctx.strokeRect(28, 92, 844, 42);
        ctx.fillStyle = "#18181b";
        ctx.font = "bold 14px monospace";
        ctx.fillText(
            `EXTERNO: ${H}cm (Alt) × ${W}cm (Larg) × ${D}cm (Prof)   |   PORTAS: 2× ${wP}cm   |   INTERNO: ${IntD}cm`,
            42, 118
        );

        // 3. Desenho técnico 2D (Esquerda: vista aberta | Direita: perfil)
        const drawY = 178;
        const scale = Math.min(340 / (W * 2), 150 / H);
        const drawW = W * scale;
        const drawH = H * scale;
        const drawDoor = wP * scale;
        const startX = 48;

        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 2;
        ctx.fillStyle = "#fef3c7";

        // Porta esquerda + Corpo central + Porta direita
        ctx.fillRect(startX, drawY, drawDoor, drawH);
        ctx.strokeRect(startX, drawY, drawDoor, drawH);
        ctx.fillRect(startX + drawDoor, drawY, drawW, drawH);
        ctx.strokeRect(startX + drawDoor, drawY, drawW, drawH);
        ctx.fillRect(startX + drawDoor + drawW, drawY, drawDoor, drawH);
        ctx.strokeRect(startX + drawDoor + drawW, drawY, drawDoor, drawH);

        // Rótulos no desenho
        ctx.fillStyle = "#18181b";
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        ctx.fillText(`PORTA (${wP}cm)`, startX + drawDoor / 2, drawY + drawH / 2 + 4);
        ctx.fillText(`CORPO (${W}cm)`, startX + drawDoor + drawW / 2, drawY + drawH / 2 + 4);
        ctx.fillText(`PORTA (${wP}cm)`, startX + drawDoor + drawW + drawDoor / 2, drawY + drawH / 2 + 4);
        ctx.fillText(`← Largura aberta: ${W * 2} cm →`, startX + drawDoor + drawW / 2, drawY - 12);

        // Cota de altura
        ctx.textAlign = "left";
        ctx.fillText(`↕ ${H}cm`, startX + drawDoor * 2 + drawW + 10, drawY + drawH / 2 + 4);

        // Vista de perfil (Profundidade fechada)
        const profX = 620;
        const profW = Math.max(44, D * 9);
        ctx.fillStyle = "#e4e4e7";
        ctx.fillRect(profX, drawY, profW / 2, drawH);
        ctx.strokeRect(profX, drawY, profW / 2, drawH);
        ctx.fillRect(profX + profW / 2, drawY, profW / 2, drawH);
        ctx.strokeRect(profX + profW / 2, drawY, profW / 2, drawH);
        ctx.fillStyle = "#18181b";
        ctx.textAlign = "center";
        ctx.fillText(`PERFIL (${D}cm)`, profX + profW / 2, drawY - 12);
        ctx.font = "11px monospace";
        ctx.fillText(`${dHalf} + ${dHalf}cm`, profX + profW / 2, drawY + drawH + 18);

        // 4. Tabela de Plano de Corte (15 peças)
        ctx.textAlign = "left";
        const tblY = 385;
        ctx.fillStyle = "#18181b";
        ctx.font = "bold 15px system-ui, sans-serif";
        ctx.fillText("PLANO DE CORTE — LISTA DE PEÇAS (MDF 9mm | Fundo sobreposto)", 28, tblY);

        const rows = [
            ["QTD", "PEÇA", "MEDIDA (cm)", "OBSERVAÇÃO"],
            ["1×", "Fundo do Corpo Central", `${W} × ${H} cm`, "Painel traseiro principal"],
            ["2×", "Topo / Base do Corpo", `${W} × ${dStrip} cm`, `Prof. corpo (${dHalf}) - 0,9cm`],
            ["2×", "Laterais do Corpo", `${hInner} × ${dStrip} cm`, `Alt (${H}) - 1,8cm (encaixe)`],
            ["2×", "Fundos das Portas", `${wP} × ${H} cm`, "1 p/ cada porta lateral"],
            ["4×", "Topo / Base das Portas", `${wP} × ${dStrip} cm`, "2 p/ cada porta"],
            ["4×", "Laterais das Portas", `${hInner} × ${dStrip} cm`, "2 p/ cada porta"]
        ];

        rows.forEach((r, i) => {
            const y = tblY + 14 + i * 30;
            if (i === 0) {
                ctx.fillStyle = "#27272a";
                ctx.fillRect(28, y, 844, 28);
                ctx.fillStyle = "#ffffff";
                ctx.font = "bold 12px monospace";
            } else {
                ctx.fillStyle = i % 2 === 0 ? "#f4f4f5" : "#ffffff";
                ctx.fillRect(28, y, 844, 28);
                ctx.strokeStyle = "#e4e4e7";
                ctx.strokeRect(28, y, 844, 28);
                ctx.fillStyle = "#18181b";
                ctx.font = "13px monospace";
            }
            ctx.fillText(r[0], 40, y + 19);
            ctx.fillText(r[1], 110, y + 19);
            ctx.font = i === 0 ? "bold 12px monospace" : "bold 13px monospace";
            ctx.fillText(r[2], 380, y + 19);
            ctx.font = i === 0 ? "bold 12px monospace" : "12px system-ui, sans-serif";
            ctx.fillText(r[3], 560, y + 19);
        });

        // Rodapé
        ctx.fillStyle = "#71717a";
        ctx.font = "11px system-ui, sans-serif";
        ctx.fillText("Total: 15 peças em MDF 9mm • Conferir sentido do corte e descontos conforme serra da marcenaria.", 28, 624);

        // 5. Baixa o PNG automaticamente
        const slug = sanitizeSyncKey(c.client || "cliente").toLowerCase().slice(0, 30) || "maleta";
        const a = document.createElement("a");
        a.download = `corte_mdf_${slug}.png`;
        a.href = canvas.toDataURL("image/png");
        a.click();
        showToast("🪵 Ficha de corte MDF baixada em PNG!", "success");
    }

    
});
