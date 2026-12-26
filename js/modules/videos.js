// =========================================================
// 21.10. MÓDULO 15: ESTÚDIO DE VÍDEOS (YT, SÉRIES & ROTEIROS)
// =========================================================
const VIDEO_PLATFORMS = {
    youtube: { label: "YouTube",    icon: "▶️", cls: "badge-yt" },
    shorts:  { label: "YT Shorts",  icon: "⚡", cls: "badge-red" },
    tiktok:  { label: "TikTok",     icon: "🎵", cls: "badge-tiktok" },
    reels:   { label: "Reels/Insta",icon: "📸", cls: "badge-insta" }
};

const VIDEO_STATUSES = [
    { id: "idea",      label: "Ideia",     icon: "💡", cls: "badge-sky" },
    { id: "scripting", label: "Roteiro",   icon: "📝", cls: "tag-pill" },
    { id: "filming",   label: "Gravando",  icon: "🎥", cls: "badge-amber" },
    { id: "editing",   label: "Editando",  icon: "✂️", cls: "badge-ongoing" },
    { id: "published", label: "Publicado", icon: "🚀", cls: "badge-emerald" }
];

function ensureVideosState() {
    if (!state.videos || typeof state.videos !== "object") {
        state.videos = createDefaultVideosSeed(Boolean(currentAccount?.isPrimaryJp));
    }
    if (!Array.isArray(state.videos.series)) state.videos.series = [];
    if (!Array.isArray(state.videos.items)) state.videos.items = [];
    return state.videos;
}

function getVideoStatusMeta(stId) {
    return VIDEO_STATUSES.find(s => s.id === stId) || VIDEO_STATUSES[0];
}

function estimateScriptStats(text) {
    const clean = String(text || "").trim();
    if (!clean) return { words: 0, readTime: "0s" };
    const words = clean.split(/\s+/).filter(Boolean).length;
    const secs = Math.round((words / 135) * 60); // ~135 palavras/min em fala natural
    if (secs < 60) return { words, readTime: `~${secs}s` };
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return { words, readTime: s > 0 ? `~${m}m${String(s).padStart(2, "0")}s` : `~${m}m` };
}

function renderVideosListTab() {
    const vs = ensureVideosState();
    const items = vs.items;

    // Mini KPIs
    const statsEl = document.getElementById("vidStatsBar");
    if (statsEl) {
        const counts = { idea: 0, scripting: 0, filming: 0, editing: 0, published: 0 };
        items.forEach(v => { if (counts[v.status] !== undefined) counts[v.status]++; });
        statsEl.innerHTML = VIDEO_STATUSES.map(st => `
            <button type="button" onclick="app.setVideoStatusFilter('${st.id}')" class="theme-surface-card p-2.5 text-left theme-hover transition-all ${activeVideoStatusFilter === st.id ? "ring-1" : ""}" style="${activeVideoStatusFilter === st.id ? "border-color: var(--accent);" : ""}">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold truncate">${st.icon} ${st.label}</div>
                <div class="text-lg font-bold theme-text mono mt-0.5">${counts[st.id]}</div>
            </button>
        `).join("");
    }

    // Pills de Status
    const stEl = document.getElementById("vidStatusFilters");
    if (stEl) {
        stEl.innerHTML = [
            `<button onclick="app.setVideoStatusFilter('all')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${activeVideoStatusFilter === "all" ? "btn-primary" : "btn-secondary"}">Todos (${items.length})</button>`,
            ...VIDEO_STATUSES.map(st => {
                const cnt = items.filter(v => v.status === st.id).length;
                const act = activeVideoStatusFilter === st.id;
                return `<button onclick="app.setVideoStatusFilter('${st.id}')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${act ? "btn-primary" : "btn-secondary"}">${st.icon} ${st.label} (${cnt})</button>`;
            })
        ].join("");
    }

    // Select de Séries
    const serSel = document.getElementById("vidSeriesFilter");
    if (serSel) {
        const prev = serSel.value || "all";
        serSel.innerHTML = `<option value="all">Todas séries</option><option value="none">Vídeos avulsos</option>` +
            vs.series.map(s => `<option value="${esc(s.id)}">📺 ${esc(s.name)}</option>`).join("");
        serSel.value = Array.from(serSel.options).some(o => o.value === prev) ? prev : "all";
    }

    const q = (document.getElementById("vidSearchInput")?.value || "").trim().toLowerCase();
    const platF = document.getElementById("vidPlatformFilter")?.value || "all";
    const serF = serSel?.value || "all";

    const filtered = items.filter(v => {
        if (activeVideoStatusFilter !== "all" && v.status !== activeVideoStatusFilter) return false;
        if (platF !== "all" && v.platform !== platF) return false;
        if (serF === "none" && v.seriesId) return false;
        if (serF !== "all" && serF !== "none" && v.seriesId !== serF) return false;
        if (!q) return true;
        return `${v.title} ${v.hook} ${v.script} ${v.thumbIdea} ${(v.tags || []).join(" ")}`.toLowerCase().includes(q);
    });

    const grid = document.getElementById("vidListGrid");
    if (!grid) return;
    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full theme-surface-card p-8 text-center space-y-3">
                <div class="text-3xl">🎬</div>
                <p class="text-sm font-bold theme-text">Nenhum vídeo ou ideia neste filtro</p>
                <button onclick="app.openVideoModal()" class="btn-primary px-4 py-2 text-xs font-bold">+ Cadastrar Ideia de Vídeo</button>
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered.map(v => {
        const plat = VIDEO_PLATFORMS[v.platform] || VIDEO_PLATFORMS.youtube;
        const st = getVideoStatusMeta(v.status);
        const ser = v.seriesId ? vs.series.find(s => s.id === v.seriesId) : null;
        const stats = estimateScriptStats(v.script);
        const borderCol = ser?.color || "var(--accent)";

        return `
            <div class="theme-surface-card p-4 space-y-3 flex flex-col min-w-0" style="border-top: 4px solid ${borderCol};">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span class="${plat.cls} text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">${plat.icon} ${plat.label}</span>
                        <span class="${st.cls} text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">${st.icon} ${st.label}</span>
                        ${ser ? `<span class="theme-sub-card text-[10px] font-bold px-2 py-0.5 theme-text truncate max-w-[180px]" style="border-left: 3px solid ${ser.color};">📺 ${esc(ser.name)}${v.episode ? ` #${v.episode}` : ""}</span>` : ""}
                    </div>
                    <div class="flex items-center gap-0.5 shrink-0">
                        <button onclick="app.openVideoModal('${v.id}')" class="btn-ghost p-1 text-xs" title="Editar detalhes">✏️</button>
                        <button onclick="app.deleteVideoItem('${v.id}')" class="btn-danger-ghost p-1 text-xs" title="Excluir vídeo">🗑️</button>
                    </div>
                </div>

                <div class="space-y-1 min-w-0">
                    <h4 class="font-bold text-sm sm:text-base theme-text leading-snug break-words ${v.status === "published" ? "opacity-75" : ""}">${esc(v.title)}</h4>
                    ${v.hook ? `<p class="text-xs theme-muted leading-relaxed break-words"><strong>🎣 Gancho:</strong> ${esc(v.hook)}</p>` : ""}
                    ${v.thumbIdea ? `<p class="text-[11px] theme-muted truncate">🖼️ <strong>Thumb:</strong> ${esc(v.thumbIdea)}</p>` : ""}
                </div>

                ${(v.tags && v.tags.length > 0) ? `
                    <div class="flex flex-wrap gap-1">
                        ${v.tags.map(t => `<span class="tag-pill text-[10px] px-2 py-0.5 rounded-full font-semibold">#${esc(t)}</span>`).join("")}
                    </div>
                ` : ""}

                <div class="theme-sub-card px-3 py-2 flex items-center justify-between gap-2 text-[11px] mt-auto">
                    <span class="theme-muted">
                        ${stats.words > 0 ? `📝 Roteiro: <strong class="theme-text mono">${stats.words} pal.</strong> (${stats.readTime})` : "📝 Sem roteiro escrito ainda"}
                    </span>
                    <button onclick="app.openVideoInScriptEditor('${v.id}')" class="theme-accent-text font-bold hover:underline shrink-0">
                        ${stats.words > 0 ? "Editar Roteiro →" : "Escrever Roteiro →"}
                    </button>
                </div>

                <div class="pt-2 border-t theme-border flex flex-wrap items-center justify-between gap-2">
                    <select onchange="app.changeVideoStatus('${v.id}', this.value)" class="input-themed px-2 py-1 text-[11px] font-semibold">
                        ${VIDEO_STATUSES.map(s => `<option value="${s.id}" ${v.status === s.id ? "selected" : ""}>${s.icon} ${s.label}</option>`).join("")}
                    </select>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button onclick="app.promoteVideoToKanban('${v.id}')" class="btn-secondary px-2 py-1 text-[11px] font-semibold" title="Enviar para o Quadro Kanban">📌 Post-it</button>
                        <button onclick="app.openVideoInScriptEditor('${v.id}')" class="btn-primary px-2.5 py-1 text-[11px] font-bold">📝 Roteiro</button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

function renderVideoSeriesTab() {
    const vs = ensureVideosState();
    const grid = document.getElementById("vidSeriesGrid");
    if (!grid) return;

    if (vs.series.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full theme-surface-card p-8 text-center space-y-3">
                <div class="text-3xl">📺</div>
                <p class="text-sm font-bold theme-text">Nenhuma série cadastrada ainda</p>
                <p class="text-xs theme-muted">Crie séries para organizar episódios de YouTube, TikTok ou Reels em sequência.</p>
                <button onclick="app.openVideoSeriesModal()" class="btn-primary px-4 py-2 text-xs font-bold">+ Criar Primeira Série</button>
            </div>
        `;
        return;
    }

    grid.innerHTML = vs.series.map(s => {
        const plat = VIDEO_PLATFORMS[s.platform] || VIDEO_PLATFORMS.youtube;
        const eps = vs.items
            .filter(v => v.seriesId === s.id)
            .sort((a, b) => (a.episode || 999) - (b.episode || 999) || (a.createdAt || 0) - (b.createdAt || 0));
        const pubCnt = eps.filter(v => v.status === "published").length;
        const pct = eps.length ? Math.round((pubCnt / eps.length) * 100) : 0;

        return `
            <div class="theme-surface-card p-4 space-y-3 flex flex-col" style="border-top: 4px solid ${s.color || "#ef4444"};">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5 flex-wrap mb-1">
                            <span class="${plat.cls} text-[10px] font-bold px-2 py-0.5 rounded-full">${plat.icon} ${plat.label}</span>
                            <span class="mono text-[10px] theme-muted">${pubCnt}/${eps.length} publicados (${pct}%)</span>
                        </div>
                        <h4 class="font-bold text-base theme-text truncate">${esc(s.name)}</h4>
                        ${s.desc ? `<p class="text-xs theme-muted mt-0.5">${esc(s.desc)}</p>` : ""}
                    </div>
                    <div class="flex items-center gap-0.5 shrink-0">
                        <button onclick="app.openVideoSeriesModal('${s.id}')" class="btn-ghost p-1 text-xs">✏️</button>
                        <button onclick="app.deleteVideoSeries('${s.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                    </div>
                </div>

                <div class="w-full h-1.5 rounded-full theme-sub-card overflow-hidden">
                    <div class="h-full transition-all" style="width:${pct}%; background:${s.color || "var(--accent)"};"></div>
                </div>

                <div class="space-y-1.5 flex-1">
                    ${eps.length === 0
                        ? `<p class="text-xs theme-muted italic py-3 text-center">Nenhum episódio nesta série ainda.</p>`
                        : eps.map(ep => {
                            const st = getVideoStatusMeta(ep.status);
                            return `
                                <div class="theme-sub-card px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                                    <button type="button" onclick="app.openVideoInScriptEditor('${ep.id}')" class="flex items-center gap-2 min-w-0 flex-1 text-left hover:underline">
                                        <span class="mono font-bold theme-accent-text shrink-0">${ep.episode ? `Ep.${ep.episode}` : "•"}</span>
                                        <span class="theme-text font-semibold truncate ${ep.status === "published" ? "line-through opacity-65" : ""}">${esc(ep.title)}</span>
                                    </button>
                                    <span class="${st.cls} text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0">${st.icon} ${st.label}</span>
                                </div>
                            `;
                        }).join("")}
                </div>

                <div class="pt-2 border-t theme-border flex items-center justify-between gap-2">
                    <button onclick="app.openVideoModal(null, '${s.id}')" class="btn-primary px-3 py-1.5 text-xs font-bold">+ Novo Episódio</button>
                    <button onclick="app.filterVideosBySeries('${s.id}')" class="btn-secondary px-3 py-1.5 text-xs font-semibold">Ver na Lista</button>
                </div>
            </div>
        `;
    }).join("");
}

function renderVideoScriptEditor() {
    const vs = ensureVideosState();
    const items = vs.items;

    if (!activeVideoId || !items.some(v => v.id === activeVideoId)) {
        activeVideoId = items[0]?.id || null;
    }

    const q = (document.getElementById("vidScriptListSearch")?.value || "").trim().toLowerCase();
    const sideList = items.filter(v => !q || `${v.title} ${v.script}`.toLowerCase().includes(q));

    const sb = document.getElementById("vidScriptsSidebar");
    if (sb) {
        if (sideList.length === 0) {
            sb.innerHTML = `<p class="text-xs theme-muted italic py-3 text-center">Nenhum vídeo cadastrado.</p>`;
        } else {
            sb.innerHTML = sideList.map(v => {
                const act = v.id === activeVideoId;
                const st = getVideoStatusMeta(v.status);
                const stats = estimateScriptStats(v.script);
                return `
                    <button type="button" onclick="app.selectVideoForScript('${v.id}')" class="w-full p-2.5 rounded-xl border text-left transition-colors ${act ? "nav-item-active" : "theme-sub-card theme-hover"}">
                        <div class="text-xs font-bold theme-text truncate">${esc(v.title)}</div>
                        <div class="flex items-center justify-between text-[10px] theme-muted mt-0.5">
                            <span>${st.icon} ${st.label}</span>
                            <span class="mono">${stats.words > 0 ? `${stats.words} pal.` : "vazio"}</span>
                        </div>
                    </button>
                `;
            }).join("");
        }
    }

    const host = document.getElementById("vidScriptEditorHost");
    if (!host) return;
    const cur = items.find(v => v.id === activeVideoId);
    if (!cur) {
        host.innerHTML = `
            <div class="text-center py-12 space-y-3">
                <div class="text-4xl">📝</div>
                <div class="text-sm font-bold theme-text">Nenhum vídeo selecionado</div>
                <p class="text-xs theme-muted">Crie uma ideia de vídeo para começar a escrever e salvar seus roteiros.</p>
                <button onclick="app.openVideoModal()" class="btn-primary px-4 py-2 text-xs font-bold">+ Criar Vídeo / Roteiro</button>
            </div>
        `;
        return;
    }

    const plat = VIDEO_PLATFORMS[cur.platform] || VIDEO_PLATFORMS.youtube;
    const ser = cur.seriesId ? vs.series.find(s => s.id === cur.seriesId) : null;
    const stats = estimateScriptStats(cur.script);

    host.innerHTML = `
        <form onsubmit="app.saveActiveVideoScript(event)" class="space-y-3.5">
            <div class="flex flex-wrap items-start justify-between gap-2 border-b theme-border pb-3">
                <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 flex-wrap mb-1">
                        <span class="${plat.cls} text-[10px] font-bold px-2 py-0.5 rounded-full">${plat.icon} ${plat.label}</span>
                        ${ser ? `<span class="tag-pill text-[10px] font-bold px-2 py-0.5 rounded-full">📺 ${esc(ser.name)}${cur.episode ? ` #${cur.episode}` : ""}</span>` : ""}
                        <span id="vidScriptLiveStats" class="mono text-[10px] theme-muted">${stats.words} palavras • ${stats.readTime}</span>
                    </div>
                    <input type="text" id="vidEdTitle" value="${esc(cur.title)}" required class="w-full input-themed px-2.5 py-1.5 text-sm sm:text-base font-bold">
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <select id="vidEdStatus" class="input-themed px-2 py-1.5 text-xs font-semibold">
                        ${VIDEO_STATUSES.map(s => `<option value="${s.id}" ${cur.status === s.id ? "selected" : ""}>${s.icon} ${s.label}</option>`).join("")}
                    </select>
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block text-[11px] theme-muted mb-1">🎣 Gancho / Abertura (Hook)</label>
                    <input type="text" id="vidEdHook" value="${esc(cur.hook || "")}" placeholder="Primeiros segundos para prender atenção..." class="w-full input-themed px-3 py-2 text-xs sm:text-sm">
                </div>
                <div>
                    <label class="block text-[11px] theme-muted mb-1">🖼️ Ideia de Thumbnail / Capa</label>
                    <input type="text" id="vidEdThumb" value="${esc(cur.thumbIdea || "")}" placeholder="Visual da capa e texto curto..." class="w-full input-themed px-3 py-2 text-xs sm:text-sm">
                </div>
            </div>

            <div>
                <div class="flex items-center justify-between mb-1">
                    <label class="text-[11px] font-bold theme-muted">📝 Roteiro Completo / Tópicos</label>
                    <span class="text-[10px] theme-muted">Dica: use [CORTE], [B-ROLL] ou tópicos para se guiar</span>
                </div>
                <textarea id="vidEdScript" rows="11" oninput="app.updateScriptLiveCounter(this.value)" placeholder="Escreva seu roteiro aqui..." class="w-full input-themed p-3 text-xs sm:text-sm leading-relaxed resize-y font-sans">${esc(cur.script || "")}</textarea>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block text-[11px] theme-muted mb-1">📣 CTA / Encerramento</label>
                    <input type="text" id="vidEdCta" value="${esc(cur.cta || "")}" placeholder="Ex: Comenta qual sistema você quer ver..." class="w-full input-themed px-3 py-2 text-xs">
                </div>
                <div>
                    <label class="block text-[11px] theme-muted mb-1">🎥 Notas de Gravação / Trilha / B-roll</label>
                    <input type="text" id="vidEdNotes" value="${esc(cur.prodNotes || "")}" placeholder="Ex: Trilha lo-fi, gravar close dos dados..." class="w-full input-themed px-3 py-2 text-xs">
                </div>
            </div>

            <div class="pt-2 border-t theme-border flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <button type="button" onclick="app.copyActiveVideoScript()" class="btn-secondary px-3 py-2 text-xs font-semibold">📋 Copiar</button>
                    <button type="button" onclick="app.exportActiveVideoScriptTxt()" class="btn-secondary px-3 py-2 text-xs font-semibold">💾 Baixar .TXT</button>
                </div>
                <button type="submit" class="btn-primary px-5 py-2 text-xs sm:text-sm font-bold">💾 Salvar Roteiro</button>
            </div>
        </form>
    `;
}

function renderVideos() {
    document.querySelectorAll(".vid-subtab-btn").forEach(btn => {
        const act = btn.dataset.vidtab === activeVideosTab;
        btn.className = `vid-subtab-btn px-3 py-2 text-xs font-bold shrink-0 ${act ? "btn-primary" : "btn-ghost"}`;
    });
    document.querySelectorAll(".vid-subview").forEach(el => {
        el.classList.toggle("hidden", el.id !== `vidSub-${activeVideosTab}`);
    });

    renderVideosListTab();
    renderVideoSeriesTab();
    renderVideoScriptEditor();
}

// Métodos públicos de Módulo 15: Estúdio de Vídeos
Object.assign(window.app, {
    renderVideos,
    renderVideoScriptEditor,
    setVideosTab: (tab) => {
        activeVideosTab = ["ideas", "series", "scripts"].includes(tab) ? tab : "ideas";
        renderVideos();
    },
    setVideoStatusFilter: (st) => {
        activeVideoStatusFilter = st || "all";
        renderVideos();
    },
    filterVideosBySeries: (seriesId) => {
        activeVideosTab = "ideas";
        renderVideos();
        const sel = document.getElementById("vidSeriesFilter");
        if (sel) sel.value = seriesId || "all";
        renderVideos();
    },
    openVideoModal: (editId = null, preselectSeriesId = null) => {
        const vs = ensureVideosState();
        const v = editId ? vs.items.find(x => x.id === editId) : null;
        document.getElementById("videoModalTitle").textContent = v ? "✏️ Editar Vídeo" : "🎬 Nova Ideia de Vídeo";
        document.getElementById("vidEditId").value = v?.id || "";
        document.getElementById("vidTitleInput").value = v?.title || "";

        const serSel = document.getElementById("vidSeriesInput");
        if (serSel) {
            serSel.innerHTML = `<option value="">-- Vídeo avulso (sem série) --</option>` +
                vs.series.map(s => `<option value="${esc(s.id)}">📺 ${esc(s.name)}</option>`).join("");
            serSel.value = v?.seriesId || preselectSeriesId || "";
        }

        const chosenSeries = vs.series.find(s => s.id === (v?.seriesId || preselectSeriesId));
        const nextEp = (!v && preselectSeriesId)
            ? (vs.items.filter(x => x.seriesId === preselectSeriesId).reduce((m, x) => Math.max(m, x.episode || 0), 0) + 1)
            : "";

        document.getElementById("vidPlatformInput").value = v?.platform || chosenSeries?.platform || "youtube";
        document.getElementById("vidStatusInput").value = v?.status || "idea";
        document.getElementById("vidEpisodeInput").value = v?.episode ? String(v.episode) : (nextEp ? String(nextEp) : "");
        document.getElementById("vidThumbInput").value = v?.thumbIdea || "";
        document.getElementById("vidHookInput").value = v?.hook || "";
        document.getElementById("vidTagsInput").value = (v?.tags || []).join(", ");
        document.getElementById("vidScriptInput").value = v?.script || "";

        document.getElementById("videoItemModal").classList.remove("hidden");
    },
    saveVideoItem: (e) => {
        e.preventDefault();
        const vs = ensureVideosState();
        const editId = document.getElementById("vidEditId").value;
        const title = document.getElementById("vidTitleInput").value.trim();
        if (!title) return;

        const platform = document.getElementById("vidPlatformInput").value;
        const status = document.getElementById("vidStatusInput").value;
        const seriesId = document.getElementById("vidSeriesInput").value || "";
        const episode = Math.max(0, parseInt(document.getElementById("vidEpisodeInput").value, 10) || 0);
        const thumbIdea = document.getElementById("vidThumbInput").value.trim();
        const hook = document.getElementById("vidHookInput").value.trim();
        const tags = document.getElementById("vidTagsInput").value.split(",").map(t => t.trim()).filter(Boolean);
        const script = document.getElementById("vidScriptInput").value;

        if (editId) {
            const idx = vs.items.findIndex(x => x.id === editId);
            if (idx !== -1) {
                vs.items[idx] = { ...vs.items[idx], title, platform, status, seriesId, episode, thumbIdea, hook, tags, script, updatedAt: Date.now() };
            }
        } else {
            const nv = {
                id: uid(), title, platform, status, seriesId, episode, thumbIdea, hook, tags, script,
                cta: "", prodNotes: "", createdAt: Date.now(), updatedAt: Date.now()
            };
            vs.items.unshift(nv);
            activeVideoId = nv.id;
        }

        commitUserMutation(editId ? "Editar vídeo" : "Nova ideia de vídeo");
        document.getElementById("videoItemModal").classList.add("hidden");
        renderVideos();
        showToast(editId ? "Vídeo atualizado!" : "Ideia de vídeo salva!", "success");
    },
    deleteVideoItem: async (id) => {
        const ok = await showConfirm("Excluir Vídeo", "Remover este vídeo e o roteiro salvo dele?", "Excluir", true);
        if (!ok) return;
        const vs = ensureVideosState();
        vs.items = vs.items.filter(x => x.id !== id);
        if (activeVideoId === id) activeVideoId = vs.items[0]?.id || null;
        commitUserMutation("Excluir vídeo");
        renderVideos();
    },
    changeVideoStatus: (id, newStatus) => {
        const v = ensureVideosState().items.find(x => x.id === id);
        if (!v) return;
        v.status = newStatus;
        v.updatedAt = Date.now();
        commitUserMutation("Alterar status do vídeo");
        renderVideos();
    },
    openVideoInScriptEditor: (id) => {
        activeVideoId = id;
        activeVideosTab = "scripts";
        renderVideos();
    },
    selectVideoForScript: (id) => {
        activeVideoId = id;
        renderVideoScriptEditor();
    },
    updateScriptLiveCounter: (val) => {
        const el = document.getElementById("vidScriptLiveStats");
        if (!el) return;
        const st = estimateScriptStats(val);
        el.textContent = `${st.words} palavras • ${st.readTime}`;
    },
    saveActiveVideoScript: (e) => {
        e.preventDefault();
        const vs = ensureVideosState();
        const cur = vs.items.find(x => x.id === activeVideoId);
        if (!cur) return;
        const title = document.getElementById("vidEdTitle").value.trim();
        if (!title) return;
        cur.title = title;
        cur.status = document.getElementById("vidEdStatus").value;
        cur.hook = document.getElementById("vidEdHook").value.trim();
        cur.thumbIdea = document.getElementById("vidEdThumb").value.trim();
        cur.script = document.getElementById("vidEdScript").value;
        cur.cta = document.getElementById("vidEdCta").value.trim();
        cur.prodNotes = document.getElementById("vidEdNotes").value.trim();
        if (cur.status === "idea" && cur.script.trim().length > 20) {
            cur.status = "scripting";
        }
        cur.updatedAt = Date.now();
        commitUserMutation("Salvar roteiro de vídeo");
        renderVideos();
        showToast("💾 Roteiro salvo com sucesso!", "success");
    },
    copyActiveVideoScript: () => {
        const cur = ensureVideosState().items.find(x => x.id === activeVideoId);
        if (!cur) return;
        const hook = document.getElementById("vidEdHook")?.value || cur.hook || "";
        const script = document.getElementById("vidEdScript")?.value || cur.script || "";
        const cta = document.getElementById("vidEdCta")?.value || cur.cta || "";
        const full = `${cur.title}

${hook ? `GANCHO:
${hook}

` : ""}ROTEIRO:
${script}${cta ? `

CTA:
${cta}` : ""}`;
        copyTextSafe(full);
    },
    exportActiveVideoScriptTxt: () => {
        const cur = ensureVideosState().items.find(x => x.id === activeVideoId);
        if (!cur) return;
        const title = document.getElementById("vidEdTitle")?.value || cur.title;
        const hook = document.getElementById("vidEdHook")?.value || cur.hook || "";
        const thumb = document.getElementById("vidEdThumb")?.value || cur.thumbIdea || "";
        const script = document.getElementById("vidEdScript")?.value || cur.script || "";
        const cta = document.getElementById("vidEdCta")?.value || cur.cta || "";
        const notes = document.getElementById("vidEdNotes")?.value || cur.prodNotes || "";

        let txt = `TÍTULO: ${title}
`;
        if (thumb) txt += `THUMBNAIL: ${thumb}
`;
        txt += `==========================================

`;
        if (hook) txt += `[GANCHO / ABERTURA]
${hook}

`;
        txt += `[ROTEIRO]
${script}

`;
        if (cta) txt += `[CTA / ENCERRAMENTO]
${cta}

`;
        if (notes) txt += `[NOTAS DE GRAVAÇÃO]
${notes}
`;

        const slug = sanitizeSyncKey(title).toLowerCase().slice(0, 40) || "roteiro";
        const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `roteiro_${slug}.txt`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Roteiro exportado em .TXT!", "success");
    },
    promoteVideoToKanban: (id) => {
        const v = ensureVideosState().items.find(x => x.id === id);
        if (!v) return;
        const code = `VID-${String((state.kanban || []).length + 1).padStart(2, "0")}`;
        state.kanban.push({
            id: uid(),
            code,
            title: `🎬 ${v.title}`,
            tag: VIDEO_PLATFORMS[v.platform]?.label || "Vídeo",
            desc: v.hook || v.thumbIdea || "Produção de vídeo",
            status: v.status === "published" ? "done" : (v.status === "idea" ? "todo" : "doing"),
            difficulty: v.platform === "youtube" ? "hard" : "medium",
            projectId: "",
            featureId: "",
            onPhysicalBoard: false,
            timestamp: Date.now(),
            x: 100 + ((state.kanban.length % 4) * 65),
            y: 100 + ((state.kanban.length % 4) * 55),
            links: []
        });
        commitUserMutation("Vídeo enviado ao Kanban");
        renderKanban();
        renderEnergy();
        showToast(`📌 Enviado ao Kanban como ${code}!`, "success");
    },
    openVideoSeriesModal: (editId = null) => {
        const vs = ensureVideosState();
        const s = editId ? vs.series.find(x => x.id === editId) : null;
        document.getElementById("videoSeriesModalTitle").textContent = s ? "✏️ Editar Série" : "📺 Nova Série / Quadro";
        document.getElementById("vsEditId").value = s?.id || "";
        document.getElementById("vsNameInput").value = s?.name || "";
        document.getElementById("vsPlatformInput").value = s?.platform || "youtube";
        document.getElementById("vsColorInput").value = s?.color || "#ef4444";
        document.getElementById("vsDescInput").value = s?.desc || "";
        document.getElementById("videoSeriesModal").classList.remove("hidden");
    },
    saveVideoSeries: (e) => {
        e.preventDefault();
        const vs = ensureVideosState();
        const editId = document.getElementById("vsEditId").value;
        const name = document.getElementById("vsNameInput").value.trim();
        if (!name) return;
        const platform = document.getElementById("vsPlatformInput").value;
        const color = document.getElementById("vsColorInput").value || "#ef4444";
        const desc = document.getElementById("vsDescInput").value.trim();

        if (editId) {
            const idx = vs.series.findIndex(x => x.id === editId);
            if (idx !== -1) vs.series[idx] = { ...vs.series[idx], name, platform, color, desc };
        } else {
            vs.series.push({ id: uid(), name, platform, color, desc });
        }
        commitUserMutation(editId ? "Editar série de vídeos" : "Nova série de vídeos");
        document.getElementById("videoSeriesModal").classList.add("hidden");
        renderVideos();
        showToast(`Série "${name}" salva!`, "success");
    },
    deleteVideoSeries: async (id) => {
        const vs = ensureVideosState();
        const s = vs.series.find(x => x.id === id);
        if (!s) return;
        const ok = await showConfirm("Excluir Série", `Remover a série "${s.name}"? (Os vídeos e roteiros continuam salvos como avulsos.)`, "Excluir", true);
        if (!ok) return;
        vs.series = vs.series.filter(x => x.id !== id);
        vs.items.forEach(v => { if (v.seriesId === id) v.seriesId = ""; });
        commitUserMutation("Excluir série de vídeos");
        renderVideos();
    }
});
