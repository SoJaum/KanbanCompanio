// =========================================================
// 13. MÓDULO 3: LINKS & REDES
// =========================================================
function detectPlatform(url) {
    const u = String(url || "").toLowerCase();
    if (u.includes("tiktok.com")) return "TikTok";
    if (u.includes("instagram.com")) return "Instagram";
    if (u.includes("youtube.com") || u.includes("youtu.be")) return "YouTube";
    if (u.includes("twitter.com") || u.includes("x.com")) return "X";
    return "Web";
}

function getPlatformBadgeClass(p) {
    if (p === "TikTok") return "badge-tiktok";
    if (p === "Instagram") return "badge-insta";
    if (p === "YouTube") return "badge-yt";
    if (p === "X") return "badge-x";
    return "badge-web";
}

function renderLinks() {
    const platforms = ["all", "YouTube", "TikTok", "Instagram", "X", "Web"];
    const filterEl = document.getElementById("linkPlatformFilters");
    if (filterEl) {
        filterEl.innerHTML = platforms.map(p => `
            <button onclick="app.setLinkPlatformFilter('${p}')" class="px-2.5 py-1 text-xs font-semibold shrink-0 ${selectedLinkPlatform === p ? "btn-primary" : "btn-secondary"}">${p === "all" ? "Todas" : p}</button>
        `).join("");
    }

    const q = (document.getElementById("linkSearchInput")?.value || "").trim().toLowerCase();
    const stF = document.getElementById("linkStatusFilter")?.value || "pending";

    const filtered = (state.links || []).filter(l => {
        if (selectedLinkPlatform !== "all" && l.platform !== selectedLinkPlatform) return false;
        if (stF === "pending" && l.watched) return false;
        if (stF === "watched" && !l.watched) return false;
        if (!q) return true;
        return `${l.title} ${l.url} ${l.note} ${(l.tags || []).join(" ")}`.toLowerCase().includes(q);
    });

    const grid = document.getElementById("linksGrid");
    if (!grid) return;
    if (filtered.length === 0) {
        grid.innerHTML = `<div class="col-span-full theme-surface-card p-8 text-center theme-muted text-sm">Nenhum link encontrado neste filtro.</div>`;
        return;
    }
    grid.innerHTML = filtered.map(l => `
        <div class="theme-surface-card p-4 flex flex-col gap-2.5 ${l.watched ? "opacity-70" : ""}">
            <div class="flex items-center justify-between gap-2">
                <span class="${getPlatformBadgeClass(l.platform)} text-[10px] font-bold px-2 py-0.5 rounded-full">${esc(l.platform || "Web")}</span>
                <div class="flex items-center gap-1">
                    <button onclick="app.toggleLinkWatched('${l.id}')" class="btn-ghost px-1.5 py-0.5 text-xs" title="Marcar visto/não visto">${l.watched ? "👁️ Visto" : "○ Novo"}</button>
                    <button onclick="app.editLinkItem('${l.id}')" class="btn-ghost p-1 text-xs">✏️</button>
                    <button onclick="app.deleteLinkItem('${l.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                </div>
            </div>
            <a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" class="font-bold text-sm theme-text hover:underline leading-snug ${l.watched ? "line-through" : ""}">${esc(l.title)} ↗</a>
            ${l.note ? `<p class="text-xs theme-muted">${esc(l.note)}</p>` : ""}
            ${(l.tags && l.tags.length) ? `<div class="flex flex-wrap gap-1">${l.tags.map(t => `<span class="tag-pill text-[10px] px-2 py-0.5 rounded-full">${esc(t)}</span>`).join("")}</div>` : ""}
        </div>
    `).join("");
}

// Métodos públicos de Módulo 3: Links & Redes
Object.assign(window.app, {
    // --- Módulo 3: Links & Redes ---
    renderLinks,
    setLinkPlatformFilter: (p) => {
        selectedLinkPlatform = p;
        renderLinks();
    },
    saveLinkItem: (e) => {
        e.preventDefault();
        const editId = document.getElementById("linkEditId").value;
        const url = document.getElementById("linkUrlInput").value.trim();
        const title = document.getElementById("linkTitleInput").value.trim();
        const tags = document.getElementById("linkTagsInput").value.split(",").map(t => t.trim()).filter(Boolean);
        const note = document.getElementById("linkNoteInput").value.trim();
        if (!url || !title) return;
        const platform = detectPlatform(url);

        if (editId) {
            const idx = state.links.findIndex(l => l.id === editId);
            if (idx !== -1) state.links[idx] = { ...state.links[idx], url, title, tags, note, platform };
        } else {
            state.links.unshift({ id: uid(), url, title, tags, note, platform, watched: false, createdAt: Date.now() });
        }
        commitUserMutation(editId ? "Editar link" : "Novo link");
        window.app.resetLinkForm();
        renderLinks();
    },
    resetLinkForm: () => {
        document.getElementById("linkEditId").value = "";
        document.getElementById("linkUrlInput").value = "";
        document.getElementById("linkTitleInput").value = "";
        document.getElementById("linkTagsInput").value = "";
        document.getElementById("linkNoteInput").value = "";
        document.getElementById("btnCancelLinkEdit")?.classList.add("hidden");
        const btn = document.getElementById("btnSubmitLink");
        if (btn) btn.textContent = "Salvar Link";
    },
    editLinkItem: (id) => {
        const l = state.links.find(x => x.id === id);
        if (!l) return;
        document.getElementById("linkEditId").value = l.id;
        document.getElementById("linkUrlInput").value = l.url || "";
        document.getElementById("linkTitleInput").value = l.title || "";
        document.getElementById("linkTagsInput").value = (l.tags || []).join(", ");
        document.getElementById("linkNoteInput").value = l.note || "";
        document.getElementById("btnCancelLinkEdit")?.classList.remove("hidden");
        const btn = document.getElementById("btnSubmitLink");
        if (btn) btn.textContent = "Salvar Alteração";
    },
    toggleLinkWatched: (id) => {
        const l = state.links.find(x => x.id === id);
        if (!l) return;
        l.watched = !l.watched;
        commitUserMutation("Marcar link visto");
        renderLinks();
    },
    deleteLinkItem: async (id) => {
        const ok = await showConfirm("Excluir Link", "Remover este link salvo?", "Excluir", true);
        if (!ok) return;
        state.links = state.links.filter(x => x.id !== id);
        commitUserMutation("Excluir link");
        renderLinks();
    }
});
