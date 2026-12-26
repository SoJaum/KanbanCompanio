// =========================================================
// 21.5. MÓDULO 12: BOARDGAMES (PRATELEIRA, PLACAR, LUGARES & DADO)
// =========================================================
const BG_WEIGHT_META = {
    light:  { label: "Leve",   short: "🟢 Leve",   cls: "diff-easy" },
    medium: { label: "Médio",  short: "🟡 Médio",  cls: "diff-medium" },
    heavy:  { label: "Pesado", short: "🔴 Pesado", cls: "diff-hard" }
};

const BG_STATUS_META = {
    owned:    { label: "Na Prateleira", cls: "badge-emerald", icon: "🪵" },
    wishlist: { label: "Quero Comprar", cls: "badge-amber",   icon: "✨" },
    borrowed: { label: "Emprestado",    cls: "badge-sky",     icon: "🤝" }
};

const BG_PLACE_META = {
    home:    { label: "Em Casa",        icon: "🏠" },
    luderia: { label: "Luderia",        icon: "🎲" },
    cafe:    { label: "Café / Bar",     icon: "☕" },
    friends: { label: "Casa de Amigos", icon: "🛋️" },
    store:   { label: "Loja / Evento",  icon: "🏪" }
};

function ensureBgState() {
    if (!state.boardgames || typeof state.boardgames !== "object") {
        state.boardgames = createDefaultBoardgamesSeed();
    }
    if (!Array.isArray(state.boardgames.games)) state.boardgames.games = [];
    if (!Array.isArray(state.boardgames.plays)) state.boardgames.plays = [];
    if (!Array.isArray(state.boardgames.places)) state.boardgames.places = [];
    return state.boardgames;
}

function formatBgDateBR(dateStr) {
    if (!dateStr) return "--";
    const parts = String(dateStr).split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
}

function getBgGameStats(gameId) {
    const bg = ensureBgState();
    const plays = bg.plays
        .filter(p => p.gameId === gameId)
        .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.createdAt || 0) - (a.createdAt || 0));
    const lastPlayed = plays[0]?.date || "";
    const winsByPlayer = {};
    let bestScore = null;
    let bestScoreHolder = "";
    let coopWins = 0;

    plays.forEach(p => {
        if (p.isCoop) {
            if (p.coopWon) coopWins++;
        } else {
            (p.players || []).forEach(pl => {
                const nm = String(pl.name || "").trim();
                if (!nm) return;
                if (pl.isWinner) winsByPlayer[nm] = (winsByPlayer[nm] || 0) + 1;
                if (pl.score !== "" && pl.score !== null && pl.score !== undefined && !Number.isNaN(Number(pl.score))) {
                    const sc = Number(pl.score);
                    if (bestScore === null || sc > bestScore) {
                        bestScore = sc;
                        bestScoreHolder = nm;
                    }
                }
            });
        }
    });

    const sortedLeaders = Object.entries(winsByPlayer).sort((a, b) => b[1] - a[1]);
    const topLeader = sortedLeaders.length > 0 ? { name: sortedLeaders[0][0], wins: sortedLeaders[0][1] } : null;

    return {
        playCount: plays.length,
        lastPlayed,
        plays,
        winsByPlayer,
        sortedLeaders,
        topLeader,
        bestScore,
        bestScoreHolder,
        coopWins
    };
}

function buildBgCoverMarkup(game, heightCls = "h-48") {
    const col = game.color || "#7852ee";
    if (game.image) {
        return `
            <div class="bg-box-cover ${heightCls} w-full relative" style="background-color:${col};">
                <img src="${esc(game.image)}" alt="${esc(game.name)}" class="w-full h-full object-cover" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                <div class="hidden w-full h-full flex-col items-center justify-center text-center p-3 text-white" style="background: linear-gradient(145deg, ${col}, color-mix(in srgb, ${col} 45%, #000));">
                    <span class="text-2xl mb-1 opacity-85">🎲</span>
                    <span class="font-bold text-sm leading-tight drop-shadow">${esc(game.name)}</span>
                </div>
                <div class="bg-box-spine"></div>
            </div>
        `;
    }
    return `
        <div class="bg-box-cover ${heightCls} w-full flex flex-col items-center justify-center text-center p-3.5 text-white relative" style="background: linear-gradient(145deg, ${col} 0%, color-mix(in srgb, ${col} 45%, #09090b) 100%);">
            <div class="text-3xl mb-1.5 opacity-90 drop-shadow">🎲</div>
            <div class="font-bold text-sm sm:text-base leading-tight drop-shadow line-clamp-3">${esc(game.name)}</div>
            ${game.category ? `<div class="mt-2 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/30 backdrop-blur-sm max-w-full truncate">${esc(game.category)}</div>` : ""}
            <div class="bg-box-spine"></div>
        </div>
    `;
}

function renderBgShelf() {
    const bg = ensureBgState();
    const games = bg.games;
    const plays = bg.plays;

    // Mini KPIs
    const statsEl = document.getElementById("bgCollectionStats");
    if (statsEl) {
        const ownedCnt = games.filter(g => g.status === "owned").length;
        const wishCnt = games.filter(g => g.status === "wishlist").length;
        let mostPlayedName = "--";
        let mostPlayedCnt = 0;
        games.forEach(g => {
            const c = plays.filter(p => p.gameId === g.id).length;
            if (c > mostPlayedCnt) { mostPlayedCnt = c; mostPlayedName = g.name; }
        });
        statsEl.innerHTML = `
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Na Prateleira</div>
                <div class="text-xl font-bold theme-text mono mt-0.5">${ownedCnt} <span class="text-[11px] font-normal theme-muted">jogos</span></div>
            </div>
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Partidas Jogadas</div>
                <div class="text-xl font-bold theme-accent-text mono mt-0.5">${plays.length}</div>
            </div>
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Quero Comprar</div>
                <div class="text-xl font-bold theme-text mono mt-0.5">${wishCnt}</div>
            </div>
            <div class="theme-surface-card p-3">
                <div class="text-[10px] uppercase tracking-wider theme-muted font-bold">Mais Jogado</div>
                <div class="text-xs sm:text-sm font-bold theme-text truncate mt-1.5" title="${esc(mostPlayedName)}">${mostPlayedCnt > 0 ? `${esc(mostPlayedName)} (${mostPlayedCnt}x)` : "Nenhum ainda"}</div>
            </div>
        `;
    }

    // Filtros e ordenação
    const q = (document.getElementById("bgSearchInput")?.value || "").trim().toLowerCase();
    const statusF = document.getElementById("bgStatusFilter")?.value || "all";
    const playersF = document.getElementById("bgPlayersFilter")?.value || "all";
    const weightF = document.getElementById("bgWeightFilter")?.value || "all";
    const sortBy = document.getElementById("bgSortSelect")?.value || "recent";

    const enriched = games.map(g => ({ game: g, stats: getBgGameStats(g.id) }));
    const filtered = enriched.filter(({ game: g }) => {
        if (statusF !== "all" && g.status !== statusF) return false;
        if (weightF !== "all" && g.weight !== weightF) return false;
        if (playersF !== "all") {
            const pNum = parseInt(playersF, 10);
            if (pNum === 2 && !(g.minPlayers <= 2 && g.maxPlayers >= 2)) return false;
            if (pNum >= 3 && g.maxPlayers < pNum) return false;
        }
        if (!q) return true;
        return `${g.name} ${g.category} ${g.notes}`.toLowerCase().includes(q);
    });

    filtered.sort((a, b) => {
        if (sortBy === "most_played") return b.stats.playCount - a.stats.playCount || a.game.name.localeCompare(b.game.name);
        if (sortBy === "rating") return b.game.rating - a.game.rating || b.stats.playCount - a.stats.playCount;
        if (sortBy === "alpha") return a.game.name.localeCompare(b.game.name);
        if (sortBy === "dusty") {
            const da = a.stats.lastPlayed || "0000-00-00";
            const db = b.stats.lastPlayed || "0000-00-00";
            return da.localeCompare(db);
        }
        return (b.game.createdAt || 0) - (a.game.createdAt || 0);
    });

    const cont = document.getElementById("bgShelfContainer");
    if (!cont) return;

    if (filtered.length === 0) {
        cont.innerHTML = `
            <div class="theme-surface-card p-10 text-center space-y-3">
                <div class="text-4xl">🎲</div>
                <p class="text-sm font-bold theme-text">Nenhum jogo encontrado nesta prateleira</p>
                <p class="text-xs theme-muted">Adicione seus boardgames com imagem de capa para montar a estante do casal!</p>
                <button onclick="app.openBgGameModal()" class="btn-primary px-4 py-2 text-xs font-bold">+ Adicionar Primeiro Jogo</button>
            </div>
        `;
        return;
    }

    // Divide em prateleiras (fileiras de 4 jogos no desktop / empilhado responsivo)
    const perShelf = window.innerWidth >= 1024 ? 4 : (window.innerWidth >= 640 ? 3 : 2);
    const shelves = [];
    for (let i = 0; i < filtered.length; i += perShelf) {
        shelves.push(filtered.slice(i, i + perShelf));
    }

    cont.innerHTML = shelves.map((row) => `
        <div class="space-y-0">
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 px-1 sm:px-2 pb-1.5 items-end">
                ${row.map(({ game: g, stats }) => {
                    const st = BG_STATUS_META[g.status] || BG_STATUS_META.owned;
                    const wt = BG_WEIGHT_META[g.weight] || BG_WEIGHT_META.medium;
                    const stars = "★".repeat(g.rating) + "☆".repeat(5 - g.rating);
                    const playersText = g.minPlayers === g.maxPlayers ? `${g.minPlayers} jog.` : `${g.minPlayers}–${g.maxPlayers} jog.`;
                    const leaderText = g.isCoop
                        ? (stats.playCount > 0 ? `🤝 ${stats.coopWins}/${stats.playCount} vit.` : "Cooperativo")
                        : (stats.topLeader ? `👑 ${esc(stats.topLeader.name)} (${stats.topLeader.wins})` : "Sem partidas");
                    return `
                        <div class="theme-surface-card bg-box-card overflow-hidden flex flex-col">
                            <div onclick="app.openBgGameDetail('${g.id}')" class="cursor-pointer relative group">
                                ${buildBgCoverMarkup(g, "h-40 sm:h-48")}
                                <span class="${st.cls} text-[9px] font-bold px-2 py-0.5 rounded-full absolute top-2 right-2 backdrop-blur-sm shadow">${st.icon} ${st.label}</span>
                                ${g.isCoop ? `<span class="badge-sky text-[9px] font-bold px-1.5 py-0.5 rounded-full absolute top-2 left-3 backdrop-blur-sm">Co-op</span>` : ""}
                                <div class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-2.5 pb-2 pt-6 flex items-end justify-between gap-1">
                                    <span class="text-[11px] font-bold text-amber-300 tracking-tighter">${stars}</span>
                                    <span class="text-[10px] mono font-bold text-white/95 bg-black/45 px-1.5 py-0.5 rounded">${stats.playCount}x</span>
                                </div>
                            </div>
                            <div class="p-2.5 sm:p-3 flex-1 flex flex-col gap-1.5">
                                <button onclick="app.openBgGameDetail('${g.id}')" class="text-left font-bold text-xs sm:text-sm theme-text leading-tight line-clamp-2 hover:underline">${esc(g.name)}</button>
                                <div class="flex flex-wrap items-center gap-1 text-[10px] theme-muted">
                                    <span>👥 ${playersText}</span>
                                    <span>•</span>
                                    <span>⏱ ${g.durationMin}m</span>
                                    <span class="${wt.cls} px-1.5 py-0.2 rounded-full font-bold text-[9px] ml-auto">${wt.label}</span>
                                </div>
                                <div class="text-[10px] theme-muted flex items-center justify-between gap-1 pt-1 border-t theme-border mt-auto">
                                    <span class="truncate font-semibold theme-text">${leaderText}</span>
                                    <span class="mono shrink-0" title="Última vez jogado">${stats.lastPlayed ? formatBgDateBR(stats.lastPlayed).slice(0, 5) : "--"}</span>
                                </div>
                                <div class="flex items-center justify-between gap-1 pt-1">
                                    <button onclick="app.openBgPlayModal(null, '${g.id}')" class="flex-1 btn-secondary py-1 text-[10px] font-bold" title="Registrar partida deste jogo">🏆 + Partida</button>
                                    <button onclick="app.openBgGameModal('${g.id}')" class="btn-ghost p-1 text-xs" title="Editar jogo">✏️</button>
                                    <button onclick="app.deleteBgGame('${g.id}')" class="btn-danger-ghost p-1 text-xs" title="Excluir jogo">🗑️</button>
                                </div>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
            <div class="bg-shelf-plank w-full"></div>
        </div>
    `).join("");
}

function renderBgPlays() {
    const bg = ensureBgState();
    const plays = [...bg.plays].sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.createdAt || 0) - (a.createdAt || 0));

    // 1. Placar Geral Acumulado
    const playerStats = {};
    let coopTotal = 0;
    let coopWins = 0;

    plays.forEach(p => {
        if (p.isCoop) {
            coopTotal++;
            if (p.coopWon) coopWins++;
        }
        (p.players || []).forEach(pl => {
            const name = String(pl.name || "").trim();
            if (!name) return;
            const key = name.toLowerCase();
            if (!playerStats[key]) {
                playerStats[key] = { name, wins: 0, played: 0, compPlayed: 0 };
            }
            playerStats[key].played++;
            if (!p.isCoop) {
                playerStats[key].compPlayed++;
                if (pl.isWinner) playerStats[key].wins++;
            }
        });
    });

    const ranking = Object.values(playerStats).sort((a, b) => b.wins - a.wins || b.played - a.played);
    const medals = ["🥇", "🥈", "🥉"];
    const totalCompWins = ranking.reduce((acc, r) => acc + r.wins, 0);

    const sbEl = document.getElementById("bgScoreboardSummary");
    if (sbEl) {
        if (plays.length === 0) {
            sbEl.innerHTML = `<p class="text-xs theme-muted italic text-center py-3">Nenhuma partida registrada ainda. Clique em "+ Registrar Partida" para abrir o placar do casal!</p>`;
        } else {
            const rankCards = ranking.length === 0
                ? ""
                : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    ${ranking.map((r, idx) => {
                        const wr = r.compPlayed > 0 ? Math.round((r.wins / r.compPlayed) * 100) : 0;
                        const share = totalCompWins > 0 ? Math.round((r.wins / totalCompWins) * 100) : 0;
                        return `
                            <div class="theme-sub-card p-3.5 space-y-2 ${idx === 0 && r.wins > 0 ? "border" : ""}" style="${idx === 0 && r.wins > 0 ? "border-color: var(--accent);" : ""}">
                                <div class="flex items-center justify-between gap-2">
                                    <div class="flex items-center gap-2 min-w-0">
                                        <span class="text-lg shrink-0">${medals[idx] || "🎮"}</span>
                                        <span class="font-bold text-sm theme-text truncate">${esc(r.name)}</span>
                                    </div>
                                    <span class="tag-pill mono text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0">${r.wins} vit.</span>
                                </div>
                                <div class="flex items-center justify-between text-[11px] theme-muted">
                                    <span>${r.played} partida(s)</span>
                                    <span class="mono font-semibold">${wr}% vitórias</span>
                                </div>
                                <div class="w-full h-1.5 rounded-full theme-panel overflow-hidden">
                                    <div class="h-full transition-all" style="width:${share}%; background-color:var(--accent);"></div>
                                </div>
                            </div>
                        `;
                    }).join("")}
                   </div>`;

            const uniqueGames = new Set(plays.map(p => p.gameId || p.gameName)).size;
            const lastDate = plays[0]?.date ? formatBgDateBR(plays[0].date) : "--";
            const metaBar = `
                <div class="flex flex-wrap items-center gap-2 text-xs pt-1">
                    <span class="theme-sub-card px-3 py-1.5">🎮 <strong>${plays.length}</strong> partidas</span>
                    <span class="theme-sub-card px-3 py-1.5">🪵 <strong>${uniqueGames}</strong> jogos diferentes</span>
                    <span class="theme-sub-card px-3 py-1.5">📅 Última: <strong class="mono">${lastDate}</strong></span>
                    ${coopTotal > 0 ? `<span class="badge-emerald px-3 py-1.5 rounded-lg font-semibold">🤝 Cooperativos: ${coopWins}/${coopTotal} vitórias</span>` : ""}
                </div>
            `;
            sbEl.innerHTML = rankCards + metaBar;
        }
    }

    // Popular selects de filtro (preservando seleção)
    const gameFilterSel = document.getElementById("bgPlayFilterGame");
    if (gameFilterSel) {
        const prev = gameFilterSel.value || "all";
        const gameOpts = bg.games.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("");
        gameFilterSel.innerHTML = `<option value="all">Todos os jogos</option>` + gameOpts;
        gameFilterSel.value = Array.from(gameFilterSel.options).some(o => o.value === prev) ? prev : "all";
    }

    const winFilterSel = document.getElementById("bgPlayFilterWinner");
    if (winFilterSel) {
        const prevW = winFilterSel.value || "all";
        const names = ranking.map(r => r.name);
        winFilterSel.innerHTML = `<option value="all">Todos os vencedores</option>`
            + names.map(n => `<option value="${esc(n)}">👑 ${esc(n)}</option>`).join("")
            + `<option value="__coop__">🤝 Partidas Cooperativas</option>`;
        winFilterSel.value = Array.from(winFilterSel.options).some(o => o.value === prevW) ? prevW : "all";
    }

    // Aplicar filtros na lista de partidas
    const q = (document.getElementById("bgPlaySearchInput")?.value || "").trim().toLowerCase();
    const fGame = gameFilterSel?.value || "all";
    const fWinner = winFilterSel?.value || "all";

    const filteredPlays = plays.filter(p => {
        if (fGame !== "all" && p.gameId !== fGame) return false;
        if (fWinner === "__coop__" && !p.isCoop) return false;
        if (fWinner !== "all" && fWinner !== "__coop__") {
            const won = (p.players || []).some(pl => pl.isWinner && pl.name.toLowerCase() === fWinner.toLowerCase());
            if (!won) return false;
        }
        if (!q) return true;
        const playersTxt = (p.players || []).map(pl => pl.name).join(" ");
        return `${p.gameName} ${p.placeName} ${p.notes} ${playersTxt} ${formatBgDateBR(p.date)}`.toLowerCase().includes(q);
    });

    const listEl = document.getElementById("bgPlaysList");
    if (!listEl) return;

    if (filteredPlays.length === 0) {
        listEl.innerHTML = `<div class="theme-surface-card p-8 text-center theme-muted text-sm">Nenhuma partida encontrada neste filtro.</div>`;
        return;
    }

    listEl.innerHTML = filteredPlays.map(p => {
        const gObj = bg.games.find(g => g.id === p.gameId);
        const gameTitle = gObj?.name || p.gameName || "Jogo";
        const col = gObj?.color || "#7852ee";
        const thumb = gObj?.image
            ? `<img src="${esc(gObj.image)}" alt="${esc(gameTitle)}" class="w-14 h-16 rounded-lg object-cover shrink-0 border theme-border">`
            : `<div class="w-14 h-16 rounded-lg shrink-0 flex items-center justify-center text-xl text-white font-bold" style="background:${col};">🎲</div>`;

        const outcomeBadge = p.isCoop
            ? (p.coopWon
                ? `<span class="badge-emerald text-[10px] font-bold px-2 py-0.5 rounded-full">🎉 Vitória Co-op</span>`
                : `<span class="badge-red text-[10px] font-bold px-2 py-0.5 rounded-full">💀 Derrota Co-op</span>`)
            : "";

        const playersPills = (p.players || []).map(pl => {
            const hasScore = pl.score !== "" && pl.score !== null && pl.score !== undefined;
            return `
                <span class="${pl.isWinner ? "tag-pill font-bold" : "theme-sub-card theme-text"} px-2.5 py-1 rounded-lg text-xs inline-flex items-center gap-1.5">
                    ${pl.isWinner ? "👑" : ""}
                    <span>${esc(pl.name)}</span>
                    ${hasScore ? `<strong class="mono">${esc(pl.score)} pts</strong>` : ""}
                </span>
            `;
        }).join("");

        return `
            <div class="theme-surface-card p-3.5 sm:p-4 flex flex-col sm:flex-row gap-3 items-start">
                <div class="flex items-start gap-3 w-full sm:w-auto flex-1 min-w-0">
                    ${thumb}
                    <div class="min-w-0 flex-1 space-y-1.5">
                        <div class="flex flex-wrap items-center gap-1.5">
                            <h4 class="font-bold text-sm sm:text-base theme-text truncate">${esc(gameTitle)}</h4>
                            ${outcomeBadge}
                        </div>
                        <div class="flex flex-wrap items-center gap-2 text-[11px] theme-muted">
                            <span class="mono font-semibold theme-accent-text">📅 ${formatBgDateBR(p.date)}</span>
                            ${p.placeName ? `<span>• 📍 ${esc(p.placeName)}</span>` : ""}
                            ${p.durationMin ? `<span>• ⏱ ${p.durationMin} min</span>` : ""}
                        </div>
                        <div class="flex flex-wrap gap-1.5 pt-1">${playersPills}</div>
                        ${p.notes ? `<p class="text-xs theme-muted italic pt-0.5">"${esc(p.notes)}"</p>` : ""}
                    </div>
                </div>
                <div class="flex items-center gap-1 shrink-0 self-end sm:self-start">
                    <button onclick="app.openBgPlayModal('${p.id}')" class="btn-ghost p-1.5 text-xs" title="Editar partida">✏️</button>
                    <button onclick="app.deleteBgPlay('${p.id}')" class="btn-danger-ghost p-1.5 text-xs" title="Excluir partida">🗑️</button>
                </div>
            </div>
        `;
    }).join("");
}

function renderBgPlaces() {
    const bg = ensureBgState();
    const places = [...bg.places].sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || a.name.localeCompare(b.name));
    const grid = document.getElementById("bgPlacesGrid");
    if (!grid) return;

    if (places.length === 0) {
        grid.innerHTML = `<div class="col-span-full theme-surface-card p-8 text-center theme-muted text-sm">Nenhum lugar cadastrado ainda. Cadastre sua mesa de casa, luderias e cafés favoritos!</div>`;
        return;
    }

    grid.innerHTML = places.map(pl => {
        const meta = BG_PLACE_META[pl.type] || BG_PLACE_META.luderia;
        const playsHere = bg.plays
            .filter(p => p.placeId === pl.id || (p.placeName && p.placeName.toLowerCase() === pl.name.toLowerCase()))
            .sort((a, b) => String(b.date).localeCompare(String(a.date)));
        const lastVisit = playsHere[0]?.date ? formatBgDateBR(playsHere[0].date) : "Nunca visitado";

        return `
            <div class="theme-surface-card p-4 flex flex-col gap-2.5 ${pl.favorite ? "border" : ""}" style="${pl.favorite ? "border-color: var(--accent);" : ""}">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <span class="text-xl shrink-0">${meta.icon}</span>
                        <div class="min-w-0">
                            <h4 class="font-bold text-sm theme-text truncate">${pl.favorite ? "⭐ " : ""}${esc(pl.name)}</h4>
                            <span class="text-[10px] theme-muted">${meta.label}${pl.fee ? ` • ${esc(pl.fee)}` : ""}</span>
                        </div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                        <button onclick="app.openBgPlaceModal('${pl.id}')" class="btn-ghost p-1 text-xs">✏️</button>
                        <button onclick="app.deleteBgPlace('${pl.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                    </div>
                </div>

                ${pl.address ? `<div class="text-xs theme-muted">📌 ${esc(pl.address)}</div>` : ""}
                ${pl.notes ? `<p class="text-xs theme-muted flex-1">${esc(pl.notes)}</p>` : `<div class="flex-1"></div>`}

                <div class="theme-sub-card px-2.5 py-2 flex items-center justify-between text-[11px]">
                    <span class="theme-text font-semibold">🎲 ${playsHere.length} partida(s)</span>
                    <span class="theme-muted mono">${lastVisit}</span>
                </div>

                <div class="flex items-center justify-between gap-2 pt-1">
                    <button onclick="app.openBgPlayModal(null, null, '${pl.id}')" class="flex-1 btn-secondary py-1.5 text-xs font-bold">+ Partida aqui</button>
                    ${pl.link ? `<a href="${esc(pl.link)}" target="_blank" rel="noopener noreferrer" class="btn-primary px-3 py-1.5 text-xs font-bold">Mapa ↗</a>` : ""}
                </div>
            </div>
        `;
    }).join("");
}

function getBgDiceEligibleGames() {
    const bg = ensureBgState();
    const ownedOnly = document.getElementById("bgDiceOwnedOnly")?.checked !== false;
    const playersVal = document.getElementById("bgDicePlayers")?.value || "any";
    const maxTimeVal = document.getElementById("bgDiceMaxTime")?.value || "any";
    const weightVal = document.getElementById("bgDiceWeight")?.value || "any";

    return bg.games.filter(g => {
        if (ownedOnly && g.status !== "owned") return false;
        if (weightVal !== "any" && g.weight !== weightVal) return false;
        if (maxTimeVal !== "any" && g.durationMin > parseInt(maxTimeVal, 10)) return false;
        if (playersVal !== "any") {
            const p = parseInt(playersVal, 10);
            if (p === 5) {
                if (g.maxPlayers < 5) return false;
            } else if (!(g.minPlayers <= p && g.maxPlayers >= p)) {
                return false;
            }
        }
        return true;
    });
}

function renderBgDicePool() {
    const eligible = getBgDiceEligibleGames();
    const cntEl = document.getElementById("bgDiceEligibleCount");
    if (cntEl) cntEl.textContent = String(eligible.length);
    const listEl = document.getElementById("bgDiceCandidatesList");
    if (listEl) {
        if (eligible.length === 0) {
            listEl.innerHTML = `<span class="text-[11px] theme-muted italic">Nenhum jogo bate com esses filtros.</span>`;
        } else {
            listEl.innerHTML = eligible.map(g => `<span class="theme-sub-card px-2 py-0.5 text-[11px] theme-text">${esc(g.name)}</span>`).join("");
        }
    }
}

function renderBgDiceWinner(game) {
    const box = document.getElementById("bgDiceResultCard");
    if (!box || !game) return;
    const stats = getBgGameStats(game.id);
    const wt = BG_WEIGHT_META[game.weight] || BG_WEIGHT_META.medium;
    const playersText = game.minPlayers === game.maxPlayers ? `${game.minPlayers} jog.` : `${game.minPlayers}–${game.maxPlayers} jog.`;

    box.classList.remove("hidden");
    box.innerHTML = `
        <div class="theme-sub-card p-4 flex flex-col sm:flex-row gap-4 items-center sm:items-stretch border-2 animate-slide-up" style="border-color: var(--accent);">
            <div class="w-28 shrink-0 rounded-xl overflow-hidden">${buildBgCoverMarkup(game, "h-36")}</div>
            <div class="flex-1 flex flex-col justify-between gap-2 text-center sm:text-left min-w-0">
                <div class="space-y-1">
                    <div class="text-[10px] uppercase tracking-widest font-bold theme-accent-text">🎉 Jogo da Vez Escolhido!</div>
                    <h4 class="font-bold text-lg theme-text leading-tight">${esc(game.name)}</h4>
                    <div class="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 text-xs theme-muted">
                        <span>👥 ${playersText}</span>
                        <span>•</span>
                        <span>⏱ ${game.durationMin} min</span>
                        <span class="${wt.cls} text-[10px] font-bold px-2 py-0.5 rounded-full">${wt.short}</span>
                    </div>
                    <div class="text-[11px] theme-muted pt-0.5">
                        ${stats.playCount > 0
                            ? `Jogado ${stats.playCount}x • Última vez: <strong class="mono">${formatBgDateBR(stats.lastPlayed)}</strong>`
                            : "✨ Ainda não jogaram este jogo (ou sem partidas registradas)!"}
                    </div>
                </div>
                <div class="flex flex-wrap gap-2 pt-2 justify-center sm:justify-start">
                    <button onclick="app.openBgPlayModal(null, '${game.id}')" class="btn-primary px-4 py-2 text-xs font-bold">🏆 Jogar &amp; Registrar Partida</button>
                    <button onclick="app.rollBoardgameDice()" class="btn-secondary px-3 py-2 text-xs font-semibold">🎲 Rolar Outro</button>
                </div>
            </div>
        </div>
    `;
}

function renderBoardgames() {
    // Atualiza visual das sub-abas
    document.querySelectorAll(".bg-subtab-btn").forEach(btn => {
        const isAct = btn.dataset.bgtab === activeBgTab;
        btn.className = `bg-subtab-btn px-3 py-2 text-xs font-bold shrink-0 ${isAct ? "btn-primary" : "btn-ghost"}`;
    });
    document.querySelectorAll(".bg-subview").forEach(el => {
        el.classList.toggle("hidden", el.id !== `bgSub-${activeBgTab}`);
    });

    renderBgShelf();
    renderBgPlays();
    renderBgPlaces();
    renderBgDicePool();
}

function appendBgPlayPlayerRow(name = "", score = "", isWinner = false) {
    const cont = document.getElementById("bgPlayPlayersRows");
    if (!cont) return;
    const row = document.createElement("div");
    row.className = "bg-play-player-row theme-sub-card p-2 flex items-center gap-2";
    row.innerHTML = `
        <input type="text" class="bg-pl-name flex-1 input-themed px-2.5 py-1.5 text-xs sm:text-sm" placeholder="Nome do jogador" value="${esc(name)}" required>
        <input type="number" step="any" class="bg-pl-score w-20 sm:w-24 input-themed px-2 py-1.5 text-xs mono text-center" placeholder="Pts" value="${score !== "" && score !== null && score !== undefined ? esc(score) : ""}">
        <label class="flex items-center gap-1 px-2 py-1.5 rounded-lg theme-panel border theme-border cursor-pointer text-xs select-none shrink-0" title="Marcar como vencedor">
            <input type="checkbox" class="bg-pl-win checkbox-accent" ${isWinner ? "checked" : ""}>
            <span>👑</span>
        </label>
        <button type="button" onclick="this.closest('.bg-play-player-row').remove()" class="btn-danger-ghost p-1 text-xs shrink-0" title="Remover jogador">✕</button>
    `;
    cont.appendChild(row);
}

function updateBgGameModalPreview() {
    const box = document.getElementById("bgGamePreviewBox");
    if (!box) return;
    const imgData = document.getElementById("bgGameImageData")?.value || "";
    const imgUrl = (document.getElementById("bgGameImageUrlInput")?.value || "").trim();
    const finalImg = imgData || imgUrl;
    const color = document.getElementById("bgGameColorInput")?.value || "#7852ee";
    const name = (document.getElementById("bgGameNameInput")?.value || "").trim() || "Capa do Jogo";

    box.style.background = finalImg ? color : `linear-gradient(145deg, ${color}, color-mix(in srgb, ${color} 45%, #000))`;
    if (finalImg) {
        box.innerHTML = `<img src="${esc(finalImg)}" alt="Prévia" class="w-full h-full object-cover"><div class="bg-box-spine"></div>`;
    } else {
        box.innerHTML = `<div class="flex flex-col items-center justify-center p-2 text-white"><span class="text-xl mb-1">🎲</span><span class="text-[11px] font-bold leading-tight line-clamp-3">${esc(name)}</span></div><div class="bg-box-spine"></div>`;
    }
}

// Métodos públicos de Módulo 12: Boardgames
Object.assign(window.app, {
    // --- Módulo 12: Boardgames ---
    renderBoardgames,
    setBgTab: (tab) => {
        activeBgTab = ["shelf", "plays", "places", "dice"].includes(tab) ? tab : "shelf";
        renderBoardgames();
    },
    updateBgGamePreview: () => updateBgGameModalPreview(),
    onBgImageUrlInput: (val) => {
        if (val.trim()) {
            const hid = document.getElementById("bgGameImageData");
            if (hid) hid.value = "";
        }
        updateBgGameModalPreview();
    },
    onBgImageFileSelected: (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const maxW = 360;
                const maxH = 440;
                let w = img.width;
                let h = img.height;
                const ratio = Math.min(maxW / w, maxH / h, 1);
                w = Math.round(w * ratio);
                h = Math.round(h * ratio);
                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, w, h);
                const compressed = canvas.toDataURL("image/jpeg", 0.74);
                document.getElementById("bgGameImageData").value = compressed;
                document.getElementById("bgGameImageUrlInput").value = "";
                updateBgGameModalPreview();
                showToast("Foto otimizada para a prateleira!", "success");
            };
            img.onerror = () => showToast("Não foi possível ler essa imagem.", "error");
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
        event.target.value = "";
    },
    clearBgGameImage: () => {
        document.getElementById("bgGameImageData").value = "";
        document.getElementById("bgGameImageUrlInput").value = "";
        updateBgGameModalPreview();
    },
    openBgGameModal: (editId = null) => {
        const bg = ensureBgState();
        const g = editId ? bg.games.find(x => x.id === editId) : null;
        document.getElementById("bgGameModalTitle").textContent = g ? "✏️ Editar Jogo" : "🎲 Novo Jogo na Prateleira";
        document.getElementById("bgGameEditId").value = g?.id || "";
        document.getElementById("bgGameNameInput").value = g?.name || "";
        document.getElementById("bgGameCategoryInput").value = g?.category || "";
        document.getElementById("bgGameStatusInput").value = g?.status || "owned";
        document.getElementById("bgGameMinPInput").value = g?.minPlayers || 2;
        document.getElementById("bgGameMaxPInput").value = g?.maxPlayers || 4;
        document.getElementById("bgGameDurInput").value = g?.durationMin || 45;
        document.getElementById("bgGameWeightInput").value = g?.weight || "medium";
        document.getElementById("bgGameRatingInput").value = String(g?.rating || 4);
        document.getElementById("bgGameCoopInput").checked = Boolean(g?.isCoop);
        document.getElementById("bgGameNotesInput").value = g?.notes || "";
        document.getElementById("bgGameColorInput").value = g?.color || PROJECT_COLORS[bg.games.length % PROJECT_COLORS.length].hex;

        const isDataUrl = Boolean(g?.image && g.image.startsWith("data:"));
        document.getElementById("bgGameImageData").value = isDataUrl ? g.image : "";
        document.getElementById("bgGameImageUrlInput").value = (!isDataUrl && g?.image) ? g.image : "";
        updateBgGameModalPreview();
        document.getElementById("bgGameModal").classList.remove("hidden");
    },
    saveBgGame: (e) => {
        e.preventDefault();
        const bg = ensureBgState();
        const editId = document.getElementById("bgGameEditId").value;
        const name = document.getElementById("bgGameNameInput").value.trim();
        if (!name) return;

        const imgData = document.getElementById("bgGameImageData").value;
        const imgUrl = document.getElementById("bgGameImageUrlInput").value.trim();
        const minP = Math.max(1, parseInt(document.getElementById("bgGameMinPInput").value, 10) || 2);
        const maxP = Math.max(minP, parseInt(document.getElementById("bgGameMaxPInput").value, 10) || minP);

        const payload = {
            id: editId || uid(),
            name,
            image: imgData || imgUrl,
            color: document.getElementById("bgGameColorInput").value || "#7852ee",
            category: document.getElementById("bgGameCategoryInput").value.trim(),
            status: document.getElementById("bgGameStatusInput").value,
            minPlayers: minP,
            maxPlayers: maxP,
            durationMin: Math.max(5, parseInt(document.getElementById("bgGameDurInput").value, 10) || 45),
            weight: document.getElementById("bgGameWeightInput").value,
            rating: Math.max(1, Math.min(5, parseInt(document.getElementById("bgGameRatingInput").value, 10) || 4)),
            isCoop: document.getElementById("bgGameCoopInput").checked,
            notes: document.getElementById("bgGameNotesInput").value.trim(),
            createdAt: editId ? (bg.games.find(x => x.id === editId)?.createdAt || Date.now()) : Date.now()
        };

        if (editId) {
            const idx = bg.games.findIndex(x => x.id === editId);
            if (idx !== -1) bg.games[idx] = payload;
        } else {
            bg.games.unshift(payload);
        }

        commitUserMutation(editId ? "Editar boardgame" : "Novo boardgame na prateleira");
        document.getElementById("bgGameModal").classList.add("hidden");
        renderBoardgames();
        showToast(editId ? "Jogo atualizado!" : "Jogo adicionado à prateleira!", "success");
    },
    deleteBgGame: async (id) => {
        const bg = ensureBgState();
        const g = bg.games.find(x => x.id === id);
        if (!g) return;
        const ok = await showConfirm("Remover da Prateleira", `Excluir "${g.name}" da coleção? (As partidas já registradas continuam no histórico.)`, "Excluir", true);
        if (!ok) return;
        bg.games = bg.games.filter(x => x.id !== id);
        commitUserMutation("Excluir boardgame");
        document.getElementById("bgGameDetailModal")?.classList.add("hidden");
        renderBoardgames();
    },
    openBgGameDetail: (id) => {
        const bg = ensureBgState();
        const g = bg.games.find(x => x.id === id);
        if (!g) return;
        const stats = getBgGameStats(g.id);
        const st = BG_STATUS_META[g.status] || BG_STATUS_META.owned;
        const wt = BG_WEIGHT_META[g.weight] || BG_WEIGHT_META.medium;
        const stars = "★".repeat(g.rating) + "☆".repeat(5 - g.rating);
        const playersText = g.minPlayers === g.maxPlayers ? `${g.minPlayers} jog.` : `${g.minPlayers}–${g.maxPlayers} jog.`;

        document.getElementById("bgDetailTitle").textContent = g.name;
        const body = document.getElementById("bgDetailBody");
        body.innerHTML = `
            <div class="flex flex-col sm:flex-row gap-4">
                <div class="w-36 mx-auto sm:mx-0 shrink-0 rounded-xl overflow-hidden">${buildBgCoverMarkup(g, "h-44")}</div>
                <div class="flex-1 space-y-2.5 min-w-0">
                    <div class="flex flex-wrap gap-1.5">
                        <span class="${st.cls} text-[10px] font-bold px-2 py-0.5 rounded-full">${st.icon} ${st.label}</span>
                        <span class="${wt.cls} text-[10px] font-bold px-2 py-0.5 rounded-full">${wt.short}</span>
                        ${g.isCoop ? `<span class="badge-sky text-[10px] font-bold px-2 py-0.5 rounded-full">🤝 Cooperativo</span>` : ""}
                        ${g.category ? `<span class="tag-pill text-[10px] font-bold px-2 py-0.5 rounded-full">${esc(g.category)}</span>` : ""}
                    </div>
                    <div class="text-sm font-bold text-amber-400">${stars}</div>
                    <div class="text-xs theme-muted flex flex-wrap gap-3">
                        <span>👥 ${playersText}</span>
                        <span>⏱ ~${g.durationMin} min</span>
                        <span>🎮 ${stats.playCount} partida(s)</span>
                    </div>
                    <div class="text-xs theme-muted">
                        Última jogatina: <strong class="mono theme-text">${stats.lastPlayed ? formatBgDateBR(stats.lastPlayed) : "Nunca registrado"}</strong>
                    </div>
                    ${stats.bestScore !== null ? `<div class="text-xs theme-muted">🏅 Recorde: <strong class="mono theme-accent-text">${stats.bestScore} pts</strong> (${esc(stats.bestScoreHolder)})</div>` : ""}
                    ${g.notes ? `<p class="text-xs theme-text theme-sub-card p-2.5">${esc(g.notes)}</p>` : ""}
                    <div class="flex flex-wrap gap-2 pt-1">
                        <button onclick="app.closeModal('bgGameDetailModal'); app.openBgPlayModal(null, '${g.id}')" class="btn-primary px-3.5 py-2 text-xs font-bold">🏆 + Registrar Partida</button>
                        <button onclick="app.closeModal('bgGameDetailModal'); app.openBgGameModal('${g.id}')" class="btn-secondary px-3 py-2 text-xs font-semibold">✏️ Editar</button>
                    </div>
                </div>
            </div>

            ${!g.isCoop && stats.sortedLeaders.length > 0 ? `
                <div class="theme-sub-card p-3 space-y-2">
                    <div class="text-xs font-bold theme-text">👑 Placar neste jogo</div>
                    <div class="flex flex-wrap gap-2">
                        ${stats.sortedLeaders.map(([nm, w], i) => `<span class="${i === 0 ? "tag-pill font-bold" : "theme-panel border theme-border"} px-2.5 py-1 rounded-lg text-xs">${i === 0 ? "🥇 " : ""}${esc(nm)}: <strong class="mono">${w}</strong></span>`).join("")}
                    </div>
                </div>
            ` : ""}

            <div class="space-y-2">
                <div class="text-xs font-bold uppercase tracking-wider theme-muted">Histórico deste jogo (${stats.plays.length})</div>
                ${stats.plays.length === 0
                    ? `<p class="text-xs theme-muted italic">Nenhuma partida registrada para este jogo ainda.</p>`
                    : stats.plays.slice(0, 10).map(p => `
                        <div class="theme-sub-card p-2.5 flex items-center justify-between gap-2 text-xs">
                            <div class="min-w-0">
                                <div class="mono font-bold theme-accent-text">${formatBgDateBR(p.date)}${p.placeName ? ` • ${esc(p.placeName)}` : ""}</div>
                                <div class="theme-text truncate mt-0.5">
                                    ${p.isCoop
                                        ? (p.coopWon ? "🎉 Vitória Cooperativa" : "💀 Derrota Cooperativa")
                                        : (p.players || []).map(pl => `${pl.isWinner ? "👑" : ""}${esc(pl.name)}${pl.score !== "" ? ` (${pl.score})` : ""}`).join(" vs ")}
                                </div>
                            </div>
                            <button onclick="app.closeModal('bgGameDetailModal'); app.openBgPlayModal('${p.id}')" class="btn-ghost p-1 text-xs shrink-0">✏️</button>
                        </div>
                    `).join("")}
            </div>
        `;
        document.getElementById("bgGameDetailModal").classList.remove("hidden");
    },

    // --- Partidas & Placar ---
    openBgPlayModal: (editId = null, preselectGameId = null, preselectPlaceId = null) => {
        const bg = ensureBgState();
        const play = editId ? bg.plays.find(p => p.id === editId) : null;
        document.getElementById("bgPlayModalTitle").textContent = play ? "✏️ Editar Partida" : "🏆 Registrar Partida";
        document.getElementById("bgPlayEditId").value = play?.id || "";

        // Select de Jogos
        const gSel = document.getElementById("bgPlayGameSelect");
        gSel.innerHTML = bg.games.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("")
            + `<option value="__custom__">+ Outro jogo (fora da coleção)</option>`;

        if (play) {
            const exists = bg.games.some(g => g.id === play.gameId);
            gSel.value = exists ? play.gameId : "__custom__";
            document.getElementById("bgPlayCustomGameInput").value = exists ? "" : (play.gameName || "");
        } else if (preselectGameId && bg.games.some(g => g.id === preselectGameId)) {
            gSel.value = preselectGameId;
            document.getElementById("bgPlayCustomGameInput").value = "";
        } else {
            gSel.value = bg.games[0]?.id || "__custom__";
            document.getElementById("bgPlayCustomGameInput").value = "";
        }
        window.app.onBgPlayGameChange(Boolean(play));

        // Data e duração
        document.getElementById("bgPlayDateInput").value = play?.date || formatDateKey(new Date());
        const selectedGame = bg.games.find(g => g.id === gSel.value);
        document.getElementById("bgPlayDurationInput").value = play?.durationMin || selectedGame?.durationMin || "";

        // Select de Lugares
        const pSel = document.getElementById("bgPlayPlaceSelect");
        pSel.innerHTML = `<option value="">-- Não informado --</option>`
            + bg.places.map(pl => `<option value="${pl.id}">${esc(pl.name)}</option>`).join("")
            + `<option value="__custom__">+ Outro lugar...</option>`;

        if (play) {
            if (play.placeId && bg.places.some(pl => pl.id === play.placeId)) {
                pSel.value = play.placeId;
                document.getElementById("bgPlayCustomPlaceInput").value = "";
            } else if (play.placeName) {
                pSel.value = "__custom__";
                document.getElementById("bgPlayCustomPlaceInput").value = play.placeName;
            } else {
                pSel.value = "";
            }
        } else if (preselectPlaceId && bg.places.some(pl => pl.id === preselectPlaceId)) {
            pSel.value = preselectPlaceId;
        } else {
            const fav = bg.places.find(pl => pl.favorite) || bg.places[0];
            pSel.value = fav ? fav.id : "";
        }
        window.app.onBgPlayPlaceChange();

        // Cooperativo
        const coopCheck = document.getElementById("bgPlayCoopToggle");
        coopCheck.checked = play ? Boolean(play.isCoop) : Boolean(selectedGame?.isCoop);
        const coopRadios = document.querySelectorAll("input[name='bgCoopOutcome']");
        coopRadios.forEach(r => { r.checked = (r.value === (play?.coopWon === false ? "loss" : "win")); });
        window.app.onBgPlayCoopToggle();

        // Jogadores (pré-preenchido com JP e Juba se for partida nova)
        const rowsCont = document.getElementById("bgPlayPlayersRows");
        rowsCont.innerHTML = "";
        if (play && Array.isArray(play.players) && play.players.length > 0) {
            play.players.forEach(pl => appendBgPlayPlayerRow(pl.name, pl.score, pl.isWinner));
        } else {
            appendBgPlayPlayerRow("JP", "", false);
            appendBgPlayPlayerRow("Juba", "", false);
        }

        document.getElementById("bgPlayNotesInput").value = play?.notes || "";
        document.getElementById("bgPlayModal").classList.remove("hidden");
    },
    onBgPlayGameChange: (keepCoop = false) => {
        const gSel = document.getElementById("bgPlayGameSelect");
        const isCustom = gSel.value === "__custom__";
        document.getElementById("bgPlayCustomGameWrap")?.classList.toggle("hidden", !isCustom);
        if (!isCustom && !keepCoop) {
            const g = ensureBgState().games.find(x => x.id === gSel.value);
            if (g) {
                document.getElementById("bgPlayCoopToggle").checked = Boolean(g.isCoop);
                window.app.onBgPlayCoopToggle();
                const durEl = document.getElementById("bgPlayDurationInput");
                if (durEl && !durEl.value) durEl.value = g.durationMin || "";
            }
        }
    },
    onBgPlayPlaceChange: () => {
        const pSel = document.getElementById("bgPlayPlaceSelect");
        document.getElementById("bgPlayCustomPlaceWrap")?.classList.toggle("hidden", pSel.value !== "__custom__");
    },
    onBgPlayCoopToggle: () => {
        const isCoop = Boolean(document.getElementById("bgPlayCoopToggle")?.checked);
        document.getElementById("bgPlayCoopOutcomeWrap")?.classList.toggle("hidden", !isCoop);
        document.getElementById("bgBtnAutoWinner")?.classList.toggle("hidden", isCoop);
    },
    addBgPlayPlayerRow: () => {
        appendBgPlayPlayerRow("", "", false);
    },
    autoDetectBgPlayWinner: () => {
        const rows = Array.from(document.querySelectorAll(".bg-play-player-row"));
        let maxScore = -Infinity;
        rows.forEach(r => {
            const val = r.querySelector(".bg-pl-score")?.value;
            if (val !== "" && val !== undefined && !Number.isNaN(Number(val))) {
                maxScore = Math.max(maxScore, Number(val));
            }
        });
        if (maxScore === -Infinity) {
            showToast("Digite as pontuações primeiro para detectar quem venceu.", "warn");
            return;
        }
        rows.forEach(r => {
            const val = r.querySelector(".bg-pl-score")?.value;
            const cb = r.querySelector(".bg-pl-win");
            if (cb) cb.checked = (val !== "" && Number(val) === maxScore);
        });
        showToast("Maior pontuação marcada como vencedora!", "success");
    },
    saveBgPlay: (e) => {
        e.preventDefault();
        const bg = ensureBgState();
        const editId = document.getElementById("bgPlayEditId").value;
        const gSelVal = document.getElementById("bgPlayGameSelect").value;
        let gameId = "";
        let gameName = "";

        if (gSelVal === "__custom__") {
            gameName = document.getElementById("bgPlayCustomGameInput").value.trim();
            if (!gameName) {
                showToast("Informe o nome do jogo jogado.", "warn");
                return;
            }
        } else {
            const gObj = bg.games.find(g => g.id === gSelVal);
            gameId = gObj?.id || "";
            gameName = gObj?.name || "Jogo";
        }

        const date = document.getElementById("bgPlayDateInput").value || formatDateKey(new Date());
        const durationMin = parseInt(document.getElementById("bgPlayDurationInput").value, 10) || 0;
        const pSelVal = document.getElementById("bgPlayPlaceSelect").value;
        let placeId = "";
        let placeName = "";
        if (pSelVal === "__custom__") {
            placeName = document.getElementById("bgPlayCustomPlaceInput").value.trim();
        } else if (pSelVal) {
            const plObj = bg.places.find(pl => pl.id === pSelVal);
            placeId = plObj?.id || "";
            placeName = plObj?.name || "";
        }

        const isCoop = Boolean(document.getElementById("bgPlayCoopToggle").checked);
        const coopWon = document.querySelector("input[name='bgCoopOutcome']:checked")?.value !== "loss";

        const players = Array.from(document.querySelectorAll(".bg-play-player-row")).map(r => {
            const nm = (r.querySelector(".bg-pl-name")?.value || "").trim();
            const scRaw = r.querySelector(".bg-pl-score")?.value;
            const win = Boolean(r.querySelector(".bg-pl-win")?.checked);
            return {
                name: nm,
                score: scRaw === "" || scRaw === undefined ? "" : Number(scRaw),
                isWinner: isCoop ? coopWon : win
            };
        }).filter(pl => pl.name);

        if (players.length === 0) {
            showToast("Adicione pelo menos um jogador na partida.", "warn");
            return;
        }

        // Se competitivo, ninguém foi marcado com coroa mas há pontuações, detecta automaticamente o maior
        if (!isCoop && !players.some(pl => pl.isWinner)) {
            const scored = players.filter(pl => pl.score !== "" && !Number.isNaN(pl.score));
            if (scored.length > 0) {
                const maxS = Math.max(...scored.map(pl => pl.score));
                players.forEach(pl => { if (pl.score === maxS) pl.isWinner = true; });
            }
        }

        const payload = {
            id: editId || uid(),
            gameId,
            gameName,
            date,
            durationMin,
            placeId,
            placeName,
            isCoop,
            coopWon,
            players,
            notes: document.getElementById("bgPlayNotesInput").value.trim(),
            createdAt: editId ? (bg.plays.find(p => p.id === editId)?.createdAt || Date.now()) : Date.now()
        };

        if (editId) {
            const idx = bg.plays.findIndex(p => p.id === editId);
            if (idx !== -1) bg.plays[idx] = payload;
        } else {
            bg.plays.unshift(payload);
        }

        commitUserMutation(editId ? "Editar partida de boardgame" : "Nova partida de boardgame");
        document.getElementById("bgPlayModal").classList.add("hidden");
        renderBoardgames();
        showToast("Partida salva no placar!", "success");
    },
    deleteBgPlay: async (id) => {
        const ok = await showConfirm("Excluir Partida", "Remover esta partida do histórico e do placar?", "Excluir", true);
        if (!ok) return;
        const bg = ensureBgState();
        bg.plays = bg.plays.filter(p => p.id !== id);
        commitUserMutation("Excluir partida de boardgame");
        renderBoardgames();
    },

    // --- Lugares para Jogar ---
    openBgPlaceModal: (editId = null) => {
        const bg = ensureBgState();
        const pl = editId ? bg.places.find(x => x.id === editId) : null;
        document.getElementById("bgPlaceModalTitle").textContent = pl ? "✏️ Editar Lugar" : "📍 Novo Lugar para Jogar";
        document.getElementById("bgPlaceEditId").value = pl?.id || "";
        document.getElementById("bgPlaceNameInput").value = pl?.name || "";
        document.getElementById("bgPlaceTypeInput").value = pl?.type || "luderia";
        document.getElementById("bgPlaceFeeInput").value = pl?.fee || "";
        document.getElementById("bgPlaceAddressInput").value = pl?.address || "";
        document.getElementById("bgPlaceLinkInput").value = pl?.link || "";
        document.getElementById("bgPlaceNotesInput").value = pl?.notes || "";
        document.getElementById("bgPlaceFavInput").checked = Boolean(pl?.favorite);
        document.getElementById("bgPlaceModal").classList.remove("hidden");
    },
    saveBgPlace: (e) => {
        e.preventDefault();
        const bg = ensureBgState();
        const editId = document.getElementById("bgPlaceEditId").value;
        const name = document.getElementById("bgPlaceNameInput").value.trim();
        if (!name) return;

        const payload = {
            id: editId || uid(),
            name,
            type: document.getElementById("bgPlaceTypeInput").value,
            fee: document.getElementById("bgPlaceFeeInput").value.trim(),
            address: document.getElementById("bgPlaceAddressInput").value.trim(),
            link: document.getElementById("bgPlaceLinkInput").value.trim(),
            notes: document.getElementById("bgPlaceNotesInput").value.trim(),
            favorite: document.getElementById("bgPlaceFavInput").checked
        };

        if (editId) {
            const idx = bg.places.findIndex(x => x.id === editId);
            if (idx !== -1) bg.places[idx] = payload;
        } else {
            bg.places.push(payload);
        }
        commitUserMutation(editId ? "Editar lugar de boardgames" : "Novo lugar de boardgames");
        document.getElementById("bgPlaceModal").classList.add("hidden");
        renderBoardgames();
        showToast("Lugar salvo!", "success");
    },
    deleteBgPlace: async (id) => {
        const ok = await showConfirm("Excluir Lugar", "Remover este lugar da lista?", "Excluir", true);
        if (!ok) return;
        const bg = ensureBgState();
        bg.places = bg.places.filter(x => x.id !== id);
        commitUserMutation("Excluir lugar de boardgames");
        renderBoardgames();
    },

    // --- Dado do Jogo da Vez ---
    updateBgDicePool: () => renderBgDicePool(),
    rollBoardgameDice: () => {
        if (bgDiceIsRolling) return;
        const eligible = getBgDiceEligibleGames();
        if (eligible.length === 0) {
            showToast("Nenhum jogo encontrado com esses filtros! Ajuste os filtros do dado.", "warn");
            return;
        }

        bgDiceIsRolling = true;
        const prioritizeDusty = document.getElementById("bgDicePrioritizeDusty")?.checked !== false;
        const weightedPool = [];

        eligible.forEach(g => {
            const stats = getBgGameStats(g.id);
            let weight = 1;
            if (prioritizeDusty) {
                if (!stats.lastPlayed) {
                    weight = 4; // nunca jogado tem maior chance
                } else {
                    const daysAgo = Math.max(0, Math.floor((Date.now() - new Date(`${stats.lastPlayed}T12:00:00`).getTime()) / 86400000));
                    weight = daysAgo >= 30 ? 3 : (daysAgo >= 7 ? 2 : 1);
                }
            }
            // Evita repetir imediatamente o último sorteado se houver mais de 1 opção
            if (eligible.length > 1 && g.id === bgLastRolledGameId) {
                weight = Math.max(1, Math.floor(weight / 2));
            }
            for (let i = 0; i < weight; i++) weightedPool.push(g);
        });

        const chosen = weightedPool[Math.floor(Math.random() * weightedPool.length)] || eligible[0];
        bgLastRolledGameId = chosen.id;

        const diceBtn = document.getElementById("bgDiceVisualBtn");
        const diceFace = document.getElementById("bgDiceFace");
        const ticker = document.getElementById("bgDiceTicker");
        const rollBtn = document.getElementById("bgDiceRollBtn");
        const faces = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅", "🎲"];

        diceBtn?.classList.add("bg-dice-rolling");
        if (rollBtn) rollBtn.disabled = true;

        let ticks = 0;
        const maxTicks = 16;
        const iv = setInterval(() => {
            ticks++;
            const rndGame = eligible[Math.floor(Math.random() * eligible.length)];
            if (diceFace) diceFace.textContent = faces[ticks % faces.length];
            if (ticker) ticker.textContent = `Sorteando: ${rndGame.name}...`;
            if (ticks >= maxTicks) {
                clearInterval(iv);
                diceBtn?.classList.remove("bg-dice-rolling");
                if (diceFace) diceFace.textContent = "🎲";
                if (ticker) ticker.textContent = `Resultado: ${chosen.name}!`;
                if (rollBtn) rollBtn.disabled = false;
                bgDiceIsRolling = false;
                renderBgDiceWinner(chosen);
            }
        }, 75);
    }
});
