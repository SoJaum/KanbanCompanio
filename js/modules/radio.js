// =========================================================
// 18. MÓDULO 8: RÁDIO YOUTUBE (IFRAME DIRETO + API ATTACH)
// =========================================================
function extractYouTubePlaylistId(raw) {
    const str = String(raw || "").trim();
    if (!str) return "";
    const internalVid = str.match(/^vid:([a-zA-Z0-9_-]{11})$/);
    if (internalVid) return `vid:${internalVid[1]}`;

    const vidMatch = str.match(/(?:[?&]v=|youtu\.be\/|\/live\/|\/shorts\/|\/embed\/)([a-zA-Z0-9_-]{11})/);
    const listMatch = str.match(/[?&]list=([a-zA-Z0-9_-]+)/);

    if (listMatch) {
        const listId = listMatch[1];
        // Mixes dinâmicos (RD...) ou Assistir Mais Tarde (WL) não funcionam em embeds externos
        if (/^(RD|WL)/i.test(listId) && vidMatch) {
            return `vid:${vidMatch[1]}`;
        }
        return listId;
    }
    if (/^(PL|UU|LL|FL|OLAK5uy_)[a-zA-Z0-9_-]{8,}$/.test(str)) return str;
    if (vidMatch) return `vid:${vidMatch[1]}`;
    if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return `vid:${str}`;
    return "";
}

function getStationYouTubeUrl(listId) {
    if (!listId) return "https://www.youtube.com";
    if (listId.startsWith("vid:")) return `https://www.youtube.com/watch?v=${listId.slice(4)}`;
    return `https://www.youtube.com/playlist?list=${listId}`;
}

function getSafeHttpOrigin() {
    try {
        if (location.origin && location.origin !== "null" && /^https?:\/\//i.test(location.origin)) {
            return location.origin;
        }
    } catch {}
    return "";
}

function buildYouTubeEmbedUrl(listId, autoplay = true) {
    const safeOrigin = getSafeHttpOrigin();
    const originParam = safeOrigin ? `&origin=${encodeURIComponent(safeOrigin)}` : "";
    const auto = autoplay ? 1 : 0;
    if (listId.startsWith("vid:")) {
        const vid = listId.slice(4);
        return `https://www.youtube.com/embed/${encodeURIComponent(vid)}?autoplay=${auto}&loop=1&playlist=${encodeURIComponent(vid)}&playsinline=1&rel=0&modestbranding=1&enablejsapi=1${originParam}`;
    }
    return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}&autoplay=${auto}&loop=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1${originParam}`;
}

function ensureYouTubeApi() {
    if (location.protocol === "file:") {
        updateRadioUI();
        return;
    }
    if (window.YT && window.YT.Player) {
        attachYtApiToCurrentIframe();
        return;
    }
    if (ytApiLoading) return;
    ytApiLoading = true;
    radioApiFailed = false;

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
        ytApiLoading = false;
        if (ytApiTimeout) { clearTimeout(ytApiTimeout); ytApiTimeout = null; }
        if (typeof prevReady === "function") { try { prevReady(); } catch {} }
        attachYtApiToCurrentIframe();
    };

    const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!existingScript) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        tag.onerror = () => {
            ytApiLoading = false;
            radioApiFailed = true;
            radioStatusMsg = "API JS indisponível — use os controles diretamente no Player YT.";
            updateRadioUI();
        };
        document.head.appendChild(tag);
    }
}

function destroyYtRadioPlayer() {
    try {
        if (ytRadioPlayer && typeof ytRadioPlayer.destroy === "function") {
            ytRadioPlayer.destroy();
        }
    } catch {}
    ytRadioPlayer = null;
    ytRadioReady = false;
    radioIsPlaying = false;
    radioBuffering = false;
}

function attachYtApiToCurrentIframe(shouldAutoplay = false) {
    const iframe = document.getElementById("yt-hub-radio-iframe");
    if (!iframe || !window.YT || !window.YT.Player) return;
    if (ytRadioPlayer) return;

    const myToken = radioLoadToken;
    try {
        ytRadioPlayer = new window.YT.Player("yt-hub-radio-iframe", {
            events: {
                onReady: (ev) => {
                    if (myToken !== radioLoadToken) return;
                    ytRadioReady = true;
                    try {
                        ev.target.setVolume(radioVolume);
                        ev.target.setLoop(true);
                        if (radioShuffle && !loadedRadioListId.startsWith("vid:")) {
                            ev.target.setShuffle(true);
                        }
                        if (shouldAutoplay) {
                            ev.target.unMute();
                            ev.target.playVideo();
                        }
                    } catch {}
                    updateRadioUI();
                },
                onStateChange: (ev) => {
                    if (myToken !== radioLoadToken) return;
                    const YTState = window.YT?.PlayerState || {};
                    radioIsPlaying = ev.data === YTState.PLAYING;
                    radioBuffering = ev.data === YTState.BUFFERING;

                    if (radioIsPlaying) {
                        radioConsecutiveErrors = 0;
                    }

                    try {
                        const info = ev.target.getVideoData?.();
                        if (info?.title) radioCurrentTitle = info.title;
                        const pl = ev.target.getPlaylist?.();
                        const idx = ev.target.getPlaylistIndex?.();
                        if (Array.isArray(pl) && pl.length > 0 && idx >= 0) {
                            radioTrackInfo = `Faixa ${idx + 1} / ${pl.length}`;
                        } else {
                            radioTrackInfo = "Loop ativo";
                        }
                    } catch {}

                    if (ev.data === YTState.ENDED) {
                        try {
                            const pl = ev.target.getPlaylist?.();
                            const idx = ev.target.getPlaylistIndex?.();
                            if (Array.isArray(pl) && pl.length > 0) {
                                if (idx >= pl.length - 1) ev.target.playVideoAt(0);
                                else ev.target.nextVideo();
                            } else {
                                ev.target.seekTo(0);
                                ev.target.playVideo();
                            }
                        } catch {}
                    }

                    if (ev.data === YTState.PLAYING) {
                        radioStatusMsg = "Tocando em loop contínuo";
                    } else if (ev.data === YTState.BUFFERING) {
                        radioStatusMsg = "Carregando faixa...";
                    } else if (ev.data === YTState.PAUSED) {
                        radioStatusMsg = "Pausado";
                    } else if (ev.data === YTState.CUED) {
                        radioStatusMsg = "Pronto — clique em ▶ Tocar ou no Play do vídeo";
                    }
                    updateRadioUI();
                },
                onError: (ev) => {
                    if (myToken !== radioLoadToken) return;
                    const code = ev.data;
                    radioIsPlaying = false;
                    radioBuffering = false;
                    radioConsecutiveErrors++;

                    if ((code === 101 || code === 150) && radioConsecutiveErrors <= 5) {
                        radioStatusMsg = `Faixa bloqueada p/ embed (cód. ${code}) — pulando para próxima...`;
                        updateRadioUI();
                        setTimeout(() => {
                            if (myToken !== radioLoadToken) return;
                            try {
                                const pl = ev.target.getPlaylist?.();
                                if (Array.isArray(pl) && pl.length > 1) {
                                    ev.target.nextVideo();
                                } else {
                                    radioStatusMsg = "O dono deste vídeo bloqueou reprodução fora do YouTube (cód. 150). Use outro vídeo/playlist.";
                                    updateRadioUI();
                                }
                            } catch {}
                        }, 700);
                        return;
                    }

                    if (code === 153) {
                        radioStatusMsg = "Erro 153 do YouTube (bloqueio de origem/referer). Abra via GitHub Pages (HTTPS).";
                    } else if (code === 2) {
                        radioStatusMsg = "ID de playlist inválido (cód. 2). Edite a estação e cole o link da playlist.";
                    } else if (code === 100) {
                        radioStatusMsg = "Playlist/vídeo privado ou removido (cód. 100). Deixe como Público ou Não listado.";
                    } else {
                        radioStatusMsg = `Erro do YouTube (cód. ${code}). Verifique se a playlist é Pública/Não listada.`;
                    }
                    setYtDockVisual(true);
                    updateRadioUI();
                }
            }
        });
    } catch (err) {
        console.warn("Falha ao anexar YT.Player ao iframe:", err);
    }
}

function setYtDockVisual(visible) {
    ytDockVisible = Boolean(visible);
    const dock = document.getElementById("ytRadioDock");
    const host = document.getElementById("yt-hub-radio-host");
    const minBtn = document.getElementById("ytDockMinBtn");
    if (!dock) return;

    if (ytDockVisible) {
        dock.style.opacity = "1";
        dock.style.pointerEvents = "auto";
        dock.style.transform = "translateY(0)";
        if (host) {
            host.style.height = "186px";
            host.style.padding = "6px";
        }
        if (minBtn) minBtn.textContent = "—";
    } else if (radioIsPlaying || loadedRadioListId) {
        // Mantém barra compacta visível com o iframe ativo (1px) para o navegador não pausar o áudio
        dock.style.opacity = "0.95";
        dock.style.pointerEvents = "auto";
        dock.style.transform = "translateY(0)";
        if (host) {
            host.style.height = "1px";
            host.style.padding = "0px";
        }
        if (minBtn) minBtn.textContent = "▢";
    } else {
        dock.style.opacity = "0";
        dock.style.pointerEvents = "none";
        dock.style.transform = "translateY(16px)";
        if (minBtn) minBtn.textContent = "—";
    }
}

function mountStationIframe(listId, autoplay = true) {
    if (!listId) return;
    const host = document.getElementById("yt-hub-radio-host");
    if (!host) return;

    if (/^WL$/i.test(listId)) {
        radioStatusMsg = 'A playlist "Assistir mais tarde" (WL) é privada e o YouTube não permite tocar fora do site.';
        updateRadioUI();
        showToast("Crie uma playlist Pública ou Não listada no YouTube.", "warn");
        return;
    }

    radioLoadToken++;
    const myToken = radioLoadToken;
    radioConsecutiveErrors = 0;

    // Remove player antigo e monta um <iframe> real já com referrerpolicy e allow ANTES do carregamento
    destroyYtRadioPlayer();
    loadedRadioListId = listId;

    // Mantém o dock visível (sem recursão) para que Chrome/Mobile nunca bloqueiem o iframe
    setYtDockVisual(true);

    const embedSrc = buildYouTubeEmbedUrl(listId, autoplay);
    host.innerHTML = "";
    const iframe = document.createElement("iframe");
    iframe.id = "yt-hub-radio-iframe";
    iframe.src = embedSrc;
    iframe.width = "100%";
    iframe.height = "174";
    iframe.title = "Player Rádio YouTube";
    iframe.frameBorder = "0";
    iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    iframe.style.cssText = "width:100%; height:174px; border-radius:8px; background:#000; display:block;";
    host.appendChild(iframe);

    radioBuffering = autoplay;
    radioStatusMsg = autoplay
        ? "Sintonizando... Se o navegador bloquear o som automático, toque no Play vermelho no Player YT."
        : "Estação carregada — clique em ▶ Tocar ou no Play do vídeo.";
    updateRadioUI();

    // Conecta a API JS sobre o iframe real para controlar volume, próxima faixa, loop e título
    iframe.addEventListener("load", () => {
        if (myToken !== radioLoadToken) return;
        if (window.YT && window.YT.Player && !ytRadioPlayer) {
            attachYtApiToCurrentIframe(autoplay);
        }
    });
    if (window.YT && window.YT.Player) {
        attachYtApiToCurrentIframe(autoplay);
    } else {
        ensureYouTubeApi();
    }

    // Watchdog suave: destrava bolinha de buffering caso o navegador exija toque manual dentro do vídeo
    if (autoplay) {
        setTimeout(() => {
            if (myToken !== radioLoadToken) return;
            if (!radioIsPlaying) {
                radioBuffering = false;
                radioStatusMsg = "Toque no botão Play (▶) dentro do Player YT no canto para iniciar o áudio.";
                updateRadioUI();
            }
        }, 4000);
    }
}

function loadPlaylistIntoPlayer(listId, autoplay = true) {
    mountStationIframe(listId, autoplay);
}

function updateRadioUI() {
    const stations = state.radioStations || [];
    const cur = stations.find(s => s.id === activeRadioStationId) || stations[0] || null;
    const liveDot = document.getElementById("radioLiveDot");
    if (liveDot) {
        liveDot.className = `w-2.5 h-2.5 rounded-full shrink-0 ${radioIsPlaying ? "bg-emerald-400 animate-pulse" : (radioBuffering ? "bg-amber-400 animate-pulse" : "bg-zinc-500")}`;
    }
    const badge = document.getElementById("radioStationBadge");
    if (badge) badge.textContent = cur ? cur.name : "Nenhuma estação";
    const track = document.getElementById("radioTrackCounter");
    if (track) track.textContent = radioTrackInfo;
    const title = document.getElementById("radioNowPlayingTitle");
    if (title) title.textContent = radioCurrentTitle;
    const status = document.getElementById("radioStatusText");
    if (status) status.textContent = radioStatusMsg;

    const diag = document.getElementById("radioDiagText");
    if (diag) {
        const proto = location.protocol || "?";
        const apiSt = ytRadioReady ? "API conectada" : (radioApiFailed ? "Embed direto" : "Embed pronto");
        const idShow = cur?.listId || "--";
        diag.textContent = `[${proto} • ${apiSt} • ID: ${idShow}]`;
    }

    const fileWarn = document.getElementById("radioFileProtocolWarn");
    if (fileWarn) {
        fileWarn.classList.toggle("hidden", location.protocol !== "file:");
    }

    const playBtn = document.getElementById("radioPlayPauseBtn");
    if (playBtn) playBtn.textContent = radioIsPlaying ? "⏸ Pausar" : "▶ Tocar";
    const shufBtn = document.getElementById("radioShuffleBtn");
    if (shufBtn) {
        shufBtn.className = `px-2.5 py-1.5 text-xs font-semibold ${radioShuffle ? "btn-primary" : "btn-secondary"}`;
    }
    const volSlider = document.getElementById("radioVolumeSlider");
    if (volSlider) volSlider.value = String(radioVolume);
    const volLabel = document.getElementById("radioVolumeLabel");
    if (volLabel) volLabel.textContent = `${radioVolume}%`;

    const dockTitle = document.getElementById("ytDockTitle");
    if (dockTitle) {
        dockTitle.textContent = radioIsPlaying ? `🔊 ${radioCurrentTitle || cur?.name || "Rádio"}` : `📺 ${cur?.name || "Player YouTube"}`;
    }

    // Mini-pill persistente no cabeçalho
    const pill = document.getElementById("headerRadioPill");
    const pillBtn = document.getElementById("headerRadioPlayBtn");
    const pillTitle = document.getElementById("headerRadioTitle");
    if (pill) {
        const showPill = radioIsPlaying || Boolean(loadedRadioListId);
        pill.classList.toggle("hidden", !showPill);
        pill.classList.toggle("flex", showPill);
    }
    if (pillBtn) pillBtn.textContent = radioIsPlaying ? "⏸" : "▶";
    if (pillTitle) pillTitle.textContent = radioCurrentTitle || cur?.name || "Rádio";
}

function renderRadio() {
    const stations = state.radioStations || [];
    if (!activeRadioStationId && stations.length > 0) activeRadioStationId = stations[0].id;
    const cnt = document.getElementById("radioStationsCount");
    if (cnt) cnt.textContent = `${stations.length} ${stations.length === 1 ? "estação" : "estações"}`;
    const grid = document.getElementById("radioStationsGrid");
    if (grid) {
        if (stations.length === 0) {
            grid.innerHTML = `<div class="col-span-full theme-sub-card p-6 text-center text-xs theme-muted">Adicione sua primeira playlist do YouTube clicando em "+ Estação".</div>`;
        } else {
            grid.innerHTML = stations.map(s => {
                const isActive = s.id === activeRadioStationId;
                return `
                    <div onclick="app.selectRadioStation('${esc(s.id)}', true)" class="theme-sub-card p-3 cursor-pointer flex items-center justify-between gap-2 transition-all theme-hover ${isActive ? "ring-1" : ""}" style="border-left: 4px solid ${s.color || "var(--accent)"}; ${isActive ? `border-color:${s.color || "var(--accent)"};` : ""}">
                        <div class="min-w-0">
                            <div class="text-xs font-bold theme-text truncate">${isActive && radioIsPlaying ? "🔊 " : ""}${esc(s.name)}</div>
                            <div class="text-[10px] theme-muted truncate">${esc(s.genre || "Playlist YouTube")}</div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                            <button onclick="event.stopPropagation(); app.openRadioStationModal('${s.id}')" class="btn-ghost p-1 text-xs">✏️</button>
                            <button onclick="event.stopPropagation(); app.deleteRadioStation('${s.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                        </div>
                    </div>
                `;
            }).join("");
        }
    }
    updateRadioUI();
}

// Métodos públicos de Módulo 8: Rádio YouTube
Object.assign(window.app, {
    // --- Módulo 8: Rádio YouTube ---
    toggleYtVideoDock: (forceState = null) => {
        const nextVis = forceState !== null ? Boolean(forceState) : !ytDockVisible;
        setYtDockVisual(nextVis);
        if (nextVis && !document.getElementById("yt-hub-radio-iframe")) {
            const st = (state.radioStations || []).find(s => s.id === activeRadioStationId) || (state.radioStations || [])[0];
            if (st && st.listId && location.protocol !== "file:") {
                mountStationIframe(st.listId, false);
            }
        }
    },
    reloadRadioPlayer: () => {
        const st = (state.radioStations || []).find(s => s.id === activeRadioStationId) || (state.radioStations || [])[0];
        if (!st) {
            showToast("Adicione uma estação primeiro.", "warn");
            return;
        }
        activeRadioStationId = st.id;
        radioApiFailed = false;
        radioCurrentTitle = `Recarregando ${st.name}...`;
        mountStationIframe(st.listId, true);
        renderRadio();
    },
    openCurrentStationOnYouTube: () => {
        const st = (state.radioStations || []).find(s => s.id === activeRadioStationId) || (state.radioStations || [])[0];
        const url = getStationYouTubeUrl(st?.listId || loadedRadioListId);
        window.open(url, "_blank", "noopener,noreferrer");
    },
    openRadioStationModal: (editId = null) => {
        const st = editId ? state.radioStations.find(x => x.id === editId) : null;
        document.getElementById("radioStationModalTitle").textContent = st ? "Editar Estação" : "Nova Estação de Rádio (Playlist YT)";
        document.getElementById("rsEditId").value = st?.id || "";
        document.getElementById("rsNameInput").value = st?.name || "";
        document.getElementById("rsUrlInput").value = st?.listId ? getStationYouTubeUrl(st.listId) : "";
        document.getElementById("rsGenreInput").value = st?.genre || "";
        document.getElementById("rsColorInput").value = st?.color || "#7852ee";
        document.getElementById("radioStationModal").classList.remove("hidden");
    },
    saveRadioStation: (e) => {
        e.preventDefault();
        const editId = document.getElementById("rsEditId").value;
        const name = document.getElementById("rsNameInput").value.trim();
        const rawUrl = document.getElementById("rsUrlInput").value.trim();
        const listId = extractYouTubePlaylistId(rawUrl);
        const genre = document.getElementById("rsGenreInput").value.trim();
        const color = document.getElementById("rsColorInput").value || "#7852ee";

        if (!listId) {
            showToast("Cole uma URL de playlist do YouTube (?list=PL...) ou de vídeo/live.", "warn");
            return;
        }
        if (/^WL$/i.test(listId)) {
            showToast("A lista 'Assistir mais tarde' (WL) é privada. Use uma playlist Pública ou Não listada.", "warn");
            return;
        }
        if (/[?&]list=RD/i.test(rawUrl) && listId.startsWith("vid:")) {
            showToast("Mix automático (RD) é bloqueado fora do YT — salvamos o vídeo principal em loop!", "info");
        }
        if (editId) {
            const idx = state.radioStations.findIndex(s => s.id === editId);
            if (idx !== -1) state.radioStations[idx] = { ...state.radioStations[idx], name, listId, genre, color };
        } else {
            const ns = { id: uid(), name, listId, genre, color };
            state.radioStations.push(ns);
            activeRadioStationId = ns.id;
        }
        commitUserMutation(editId ? "Editar estação rádio" : "Nova estação rádio");
        document.getElementById("radioStationModal").classList.add("hidden");
        renderRadio();
        showToast(`Estação "${name}" salva!`, "success");
    },
    deleteRadioStation: async (id) => {
        const ok = await showConfirm("Remover Estação", "Excluir esta playlist do Rádio?", "Remover", true);
        if (!ok) return;
        state.radioStations = state.radioStations.filter(s => s.id !== id);
        if (activeRadioStationId === id) activeRadioStationId = state.radioStations[0]?.id || null;
        commitUserMutation("Remover estação rádio");
        renderRadio();
    },
    selectRadioStation: (id, autoplay = true) => {
        const st = state.radioStations.find(s => s.id === id);
        if (!st) return;
        activeRadioStationId = st.id;
        radioCurrentTitle = st.name;
        mountStationIframe(st.listId, autoplay);
        renderRadio();
    },
    toggleRadioPlay: () => {
        const st = state.radioStations.find(s => s.id === activeRadioStationId) || state.radioStations[0];
        if (!st) {
            showToast("Adicione uma estação primeiro.", "warn");
            return;
        }
        activeRadioStationId = st.id;
        if (!ytRadioReady || !ytRadioPlayer || loadedRadioListId !== st.listId) {
            mountStationIframe(st.listId, true);
            renderRadio();
            return;
        }
        try {
            if (radioIsPlaying) {
                ytRadioPlayer.pauseVideo();
            } else {
                if (!ytDockVisible) setYtDockVisual(true);
                ytRadioPlayer.unMute();
                ytRadioPlayer.setVolume(radioVolume);
                ytRadioPlayer.playVideo();
                radioBuffering = true;
                radioStatusMsg = "Retomando reprodução...";
                updateRadioUI();
            }
        } catch {
            mountStationIframe(st.listId, true);
        }
    },
    radioNextTrack: () => {
        try { if (ytRadioReady && ytRadioPlayer) ytRadioPlayer.nextVideo(); } catch {}
    },
    radioPrevTrack: () => {
        try { if (ytRadioReady && ytRadioPlayer) ytRadioPlayer.previousVideo(); } catch {}
    },
    radioNextStation: () => {
        const list = state.radioStations || [];
        if (list.length < 2) return;
        const idx = list.findIndex(s => s.id === activeRadioStationId);
        const next = list[(idx + 1) % list.length];
        window.app.selectRadioStation(next.id, true);
    },
    radioPrevStation: () => {
        const list = state.radioStations || [];
        if (list.length < 2) return;
        const idx = list.findIndex(s => s.id === activeRadioStationId);
        const prev = list[(idx - 1 + list.length) % list.length];
        window.app.selectRadioStation(prev.id, true);
    },
    toggleRadioShuffle: () => {
        radioShuffle = !radioShuffle;
        try { if (ytRadioReady && ytRadioPlayer) ytRadioPlayer.setShuffle(radioShuffle); } catch {}
        updateRadioUI();
    },
    setRadioVolume: (val) => {
        radioVolume = Math.max(0, Math.min(100, parseInt(val, 10) || 70));
        try { if (ytRadioReady && ytRadioPlayer) ytRadioPlayer.setVolume(radioVolume); } catch {}
        updateRadioUI();
    }
});
