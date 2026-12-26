// =========================================================
// 22. CONTAS / PERFIS / LOGIN & RENDERIZAÇÃO GLOBAL
// =========================================================
function updateAccountBadgesUI() {
    const avatar = currentAccount?.avatar || "⚡";
    const name = currentAccount?.name || "Usuário";
    const key = currentAccount?.syncKey || syncKey;

    ["sidebarAccountAvatar", "headerAccountAvatar"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = avatar;
    });
    ["sidebarAccountName", "headerAccountName"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = name;
    });
    const keyEl = document.getElementById("sidebarAccountKey");
    if (keyEl) keyEl.textContent = key;
}

function renderAvatarPickerInto(containerId, selectedEmoji, clickFnName) {
    const cont = document.getElementById(containerId);
    if (!cont) return;
    cont.innerHTML = ACCOUNT_AVATARS.map(em => `
        <button type="button" onclick="app.${clickFnName}('${em}')" class="w-9 h-9 rounded-xl flex items-center justify-center text-lg transition-transform hover:scale-110 ${em === selectedEmoji ? "btn-primary scale-105" : "theme-sub-card"}">${em}</button>
    `).join("");
}

function renderAuthScreen() {
    const grid = document.getElementById("authProfilesGrid");
    if (grid) {
        if (accounts.length === 0) {
            grid.innerHTML = `<div class="col-span-full theme-sub-card p-5 text-center space-y-2"><p class="text-xs theme-muted">Nenhuma conta conectada neste aparelho ainda.</p><button type="button" onclick="app.switchAuthTab('create')" class="btn-primary px-4 py-2 text-xs font-bold">+ Criar ou Conectar Minha Conta</button></div>`;
        } else {
            grid.innerHTML = accounts.map(acc => `
                <button type="button" onclick="app.selectAccountForLogin('${acc.id}')" class="theme-sub-card p-4 text-left flex items-center gap-3 theme-hover transition-all hover:scale-[1.01]">
                    <span class="w-11 h-11 rounded-2xl theme-panel border theme-border-strong flex items-center justify-center text-2xl shrink-0">${esc(acc.avatar)}</span>
                    <div class="min-w-0 flex-1">
                        <div class="font-bold text-sm theme-text truncate flex items-center gap-1.5">
                            <span>${esc(acc.name)}</span>
                            ${acc.pin ? `<span class="text-[10px] theme-muted" title="Protegido por PIN">🔒</span>` : ""}
                        </div>
                        <div class="text-[10px] mono theme-muted truncate">${esc(acc.syncKey)}</div>
                    </div>
                </button>
            `).join("");
        }
    }
    const curNewAvatar = document.getElementById("newAccAvatarInput")?.value || "🌸";
    renderAvatarPickerInto("newAccAvatarPicker", curNewAvatar, "selectNewAccAvatar");
}

function renderAll() {
    renderNavs();
    renderHeaderForModule();
    updateAccountBadgesUI();
    renderKanban();
    renderIdeas();
    renderLinks();
    renderLists();
    renderProjects();
    renderCalendar();
    renderReadings();
    renderRadio();
    renderPomodoro();
    renderVoiceNotes();
    renderEnergy();
    renderBoardgames();
    renderPlan2027();
    renderInventory();
    renderVideos();
    renderCommissions();
    updateRtdbStatusUI();
    updateSyncUI();
}

function activateAccountSession(acc, remember = true) {
    // 1) Encerra listeners e timers da conta anterior
    if (pushDebounceTimer) { clearTimeout(pushDebounceTimer); pushDebounceTimer = null; }
    if (unsubscribeSnapshot) { try { unsubscribeSnapshot(); } catch {} unsubscribeSnapshot = null; }
    disconnectRtdbListeners();
    pausePomodoroTimer();
    destroyYtRadioPlayer();
    loadedRadioListId = "";
    const oldRadioHost = document.getElementById("yt-hub-radio-host");
    if (oldRadioHost) oldRadioHost.innerHTML = `<div id="yt-hub-radio-player" class="w-full h-full flex items-center justify-center text-[11px] text-zinc-400">Clique em ▶ Tocar ou escolha uma estação</div>`;

    // 2) Reseta estado de sincronização
    cloudReady = false;
    localDirty = false;
    hasPendingWrite = false;
    syncBlocked = false;
    conflictCloudData = null;
    antiWipePendingPayload = null;
    lastKnownCloudCount = null;
    lastCloudSnapshot = null;
    lastBackupWrittenAt = 0;
    lastSyncedAt = null;
    lastSyncErrorMsg = "";
    lastSyncErrorIsPermission = false;
    dismissedPermBannerKey = "";

    // 3) Define nova conta ativa
    currentAccount = acc;
    syncKey = (acc.syncKey || DEFAULT_SYNC_KEY).trim();
    try {
        localStorage.setItem(ACTIVE_ACCOUNT_KEY, acc.id);
        localStorage.setItem(REMEMBER_ACCOUNT_KEY, remember ? "true" : "false");
        if (acc.isPrimaryJp) localStorage.setItem(SYNC_KEY_STORAGE, syncKey);
    } catch {}

    // 4) Carrega estado isolado da conta
    const loaded = loadStateForAccount(acc);
    state = loaded.state;
    activeListId = state.lists[0]?.id || null;
    activeProjectId = state.projects[0]?.id || null;
    activeRadioStationId = state.radioStations[0]?.id || null;
    activeVideoId = state.videos?.items?.[0]?.id || null;
    pomoMode = "work";
    pomoTotalSec = getPomoDurationSec("work");
    pomoRemainingSec = pomoTotalSec;

    // 5) Aplica tema, renderiza tudo e fecha tela de login
    applyThemeVisual(state.theme);
    document.getElementById("authScreen")?.classList.add("hidden");
    window.app.switchModule(activeModule);
    renderAll();

    // 6) Inicia handshake blindado no Firestore e Ponte RTDB (se configurada)
    connectFirebaseWithHandshake(false);
    connectArquivistaRtdb(false);
}

// Eventos globais de rede e redimensionamento
window.addEventListener("online", () => {
    if (currentAccount) {
        connectFirebaseWithHandshake(false);
        if (state.rtdbConfig?.databaseURL) connectArquivistaRtdb(false);
    }
});
window.addEventListener("offline", () => {
    syncStatusState = "offline";
    updateSyncUI();
});
window.addEventListener("resize", () => {
    if (activeModule === "kanban" && kanbanViewMode === "canvas") {
        requestAnimationFrame(drawKanbanLinks);
    }
});

// =========================================================

// =========================================================
// 23. API PÚBLICA GLOBAL (window.app — BASE)
// =========================================================
window.app = {
    // --- Navegação e Modais ---
    switchModule: (modId) => {
        if (!MODULES.some(m => m.id === modId)) modId = "kanban";
        activeModule = modId;
        document.querySelectorAll(".module-view").forEach(el => {
            el.classList.toggle("hidden", el.id !== `view-${modId}`);
        });
        renderNavs();
        renderHeaderForModule();
        if (modId === "kanban") {
            setKanbanViewMode(kanbanViewMode);
        } else if (modId === "energy") {
            renderEnergy();
        } else if (modId === "calendar") {
            renderCalendar();
        } else if (modId === "radio") {
            renderRadio();
            ensureYouTubeApi();
            window.app.toggleYtVideoDock(true);
        } else if (modId === "pomodoro") {
            renderPomodoro();
        } else if (modId === "voice") {
            renderVoiceNotes();
        } else if (modId === "projects") {
            renderProjects();
        } else if (modId === "boardgames") {
            renderBoardgames();
        } else if (modId === "plan2027") {
            renderPlan2027();
        } else if (modId === "inventory") {
            renderInventory();
        } else if (modId === "videos") {
            renderVideos();
        } else if (modId === "commissions") {
            renderCommissions();
        }
    },
    openMobileMore: () => {
        renderNavs();
        document.getElementById("mobileMoreSheet")?.classList.remove("hidden");
    },
    closeModal: (id) => {
        document.getElementById(id)?.classList.add("hidden");
    },

    // --- Temas ---
    openThemeModal: () => {
        renderThemeModal();
        document.getElementById("themeModal")?.classList.remove("hidden");
    },
    applyTheme: (themeId) => {
        if (!THEMES.some(t => t.id === themeId)) return;
        state.theme = themeId;
        applyThemeVisual(themeId);
        renderThemeModal();
        commitUserMutation("Trocar tema");
    },

    // --- Contas & Login ---
    openProfileModal: () => {
        if (!currentAccount) return;
        document.getElementById("profAvatarInput").value = currentAccount.avatar || "⚡";
        document.getElementById("profNameInput").value = currentAccount.name || "";
        document.getElementById("profSyncKeyReadonly").value = currentAccount.syncKey || syncKey;
        const hint = document.getElementById("profSyncKeyHint");
        if (hint) hint.textContent = currentAccount.syncKey || syncKey;
        document.getElementById("profPinInput").value = currentAccount.pin || "";
        renderAvatarPickerInto("profAvatarPicker", currentAccount.avatar || "⚡", "selectProfileAvatar");
        const rmBtn = document.getElementById("btnRemoveProfileShortcut");
        if (rmBtn) rmBtn.classList.toggle("hidden", accounts.length <= 1);
        document.getElementById("profileModal")?.classList.remove("hidden");
    },
    selectProfileAvatar: (emoji) => {
        document.getElementById("profAvatarInput").value = emoji;
        renderAvatarPickerInto("profAvatarPicker", emoji, "selectProfileAvatar");
    },
    saveProfileSettings: (e) => {
        e.preventDefault();
        if (!currentAccount) return;
        const name = document.getElementById("profNameInput").value.trim();
        const avatar = document.getElementById("profAvatarInput").value || "⚡";
        const pin = document.getElementById("profPinInput").value;
        if (!name) return;
        currentAccount.name = name;
        currentAccount.avatar = avatar;
        currentAccount.pin = pin;
        saveAccountsList(accounts);
        updateAccountBadgesUI();
        renderNavs();
        document.getElementById("profileModal")?.classList.add("hidden");
        showToast("Perfil atualizado!", "success");
    },
    removeCurrentAccountShortcut: async () => {
        if (!currentAccount || accounts.length <= 1) return;
        const ok = await showConfirm("Remover Atalho", `Remover "${currentAccount.name}" da tela de login deste aparelho? (Os dados na nuvem continuam salvos.)`, "Remover", true);
        if (!ok) return;
        accounts = accounts.filter(a => a.id !== currentAccount.id);
        saveAccountsList(accounts);
        document.getElementById("profileModal")?.classList.add("hidden");
        window.app.logoutAccount();
    },
    logoutAccount: () => {
        if (unsubscribeSnapshot) { try { unsubscribeSnapshot(); } catch {} unsubscribeSnapshot = null; }
        disconnectRtdbListeners();
        pausePomodoroTimer();
        currentAccount = null;
        pendingPinAccountId = null;
        try { localStorage.removeItem(ACTIVE_ACCOUNT_KEY); } catch {}
        document.getElementById("authPinBox")?.classList.add("hidden");
        renderAuthScreen();
        window.app.switchAuthTab("select");
        document.getElementById("authScreen")?.classList.remove("hidden");
    },
    switchAuthTab: (tab) => {
        const isSelect = tab !== "create";
        document.getElementById("authSelectPanel")?.classList.toggle("hidden", !isSelect);
        document.getElementById("authCreatePanel")?.classList.toggle("hidden", isSelect);
        const tSel = document.getElementById("authTabSelect");
        const tCre = document.getElementById("authTabCreate");
        if (tSel) tSel.className = `py-2 text-xs font-bold ${isSelect ? "btn-primary" : "btn-ghost"}`;
        if (tCre) tCre.className = `py-2 text-xs font-bold ${!isSelect ? "btn-primary" : "btn-ghost"}`;
    },
    selectAccountForLogin: (accId) => {
        const acc = accounts.find(a => a.id === accId);
        if (!acc) return;
        const remember = document.getElementById("authRememberMe")?.checked !== false;
        if (acc.pin) {
            pendingPinAccountId = acc.id;
            document.getElementById("authPinAvatar").textContent = acc.avatar || "⚡";
            document.getElementById("authPinName").textContent = acc.name;
            const pinInp = document.getElementById("authPinInput");
            pinInp.value = "";
            document.getElementById("authPinBox")?.classList.remove("hidden");
            pinInp.focus();
        } else {
            activateAccountSession(acc, remember);
        }
    },
    submitAuthPin: (e) => {
        e.preventDefault();
        const acc = accounts.find(a => a.id === pendingPinAccountId);
        if (!acc) return;
        const entered = document.getElementById("authPinInput").value;
        if (entered !== acc.pin) {
            showToast("PIN ou senha incorreto.", "error");
            return;
        }
        const remember = document.getElementById("authRememberMe")?.checked !== false;
        document.getElementById("authPinBox")?.classList.add("hidden");
        activateAccountSession(acc, remember);
    },
    cancelAuthPin: () => {
        pendingPinAccountId = null;
        document.getElementById("authPinBox")?.classList.add("hidden");
    },
    selectNewAccAvatar: (emoji) => {
        document.getElementById("newAccAvatarInput").value = emoji;
        renderAvatarPickerInto("newAccAvatarPicker", emoji, "selectNewAccAvatar");
    },
    suggestSyncKeyFromName: (val) => {
        const keyInp = document.getElementById("newAccKeyInput");
        if (!keyInp || keyInp.dataset.manualEdited === "true") return;
        const slug = sanitizeSyncKey(val).toLowerCase();
        keyInp.value = slug ? `${slug}-hub-2026` : "";
    },
    createOrConnectAccount: (e) => {
        e.preventDefault();
        const name = document.getElementById("newAccNameInput").value.trim();
        const avatar = document.getElementById("newAccAvatarInput").value || "🌸";
        const pin = document.getElementById("newAccPinInput").value;
        const key = sanitizeSyncKey(document.getElementById("newAccKeyInput").value);
        if (!name || !key) {
            showToast("Informe um nome e uma chave válida.", "warn");
            return;
        }
        const existing = accounts.find(a => a.syncKey === key);
        let targetAcc;
        if (existing) {
            existing.name = name;
            existing.avatar = avatar;
            existing.pin = pin;
            targetAcc = existing;
        } else {
            targetAcc = { id: `acc_${uid()}`, name, avatar, color: "#ec4899", syncKey: key, pin, isPrimaryJp: false };
            accounts.push(targetAcc);
        }
        saveAccountsList(accounts);
        e.target.reset();
        const keyInp = document.getElementById("newAccKeyInput");
        if (keyInp) keyInp.dataset.manualEdited = "";
        const remember = document.getElementById("authRememberMe")?.checked !== false;
        activateAccountSession(targetAcc, remember);
        showToast(`Bem-vindo(a), ${name}!`, "success");
    },

    // --- Nuvem / Backup / Regras ---
    openCloudModal: () => {
        renderCloudModalDetails();
        document.getElementById("cloudModal")?.classList.remove("hidden");
    },
    changeSyncKey: () => {
        const nextKey = sanitizeSyncKey(document.getElementById("syncKeyInput")?.value);
        if (!nextKey) {
            showToast("Digite uma chave válida (letras, números e hífen).", "warn");
            return;
        }
        syncKey = nextKey;
        if (currentAccount) {
            currentAccount.syncKey = nextKey;
            saveAccountsList(accounts);
            if (currentAccount.isPrimaryJp) localStorage.setItem(SYNC_KEY_STORAGE, nextKey);
            updateAccountBadgesUI();
        }
        dismissedPermBannerKey = "";
        renderCloudModalDetails();
        connectFirebaseWithHandshake(true);
    },
    manualPullFromCloud: async () => {
        const ok = await showConfirm("Puxar da Nuvem", "Substituir os dados locais pela versão atual salva no Firebase?", "Puxar da Nuvem");
        if (!ok) return;
        localDirty = false;
        syncBlocked = false;
        state.isDefaultSeed = true;
        await connectFirebaseWithHandshake(true);
        renderCloudModalDetails();
    },
    manualForcePush: async () => {
        const ok = await showConfirm("Forçar Envio para Nuvem", `Enviar todos os ${countTotalItems(state)} itens deste aparelho para a nuvem agora?`, "Forçar Envio", true);
        if (!ok) return;
        cloudReady = true;
        syncBlocked = false;
        await executeCloudPush(true);
        renderCloudModalDetails();
        showToast("Dados enviados para a nuvem!", "success");
    },
    restoreCloudBackup: async () => {
        const okSdk = await ensureFirebase();
        if (!okSdk || !db || !fbSdk) {
            showToast("Sem conexão com o Firebase.", "error");
            return;
        }
        try {
            const snap = await fbSdk.getDoc(fbSdk.doc(db, "hubs", `${syncKey}_backup`));
            if (!snap.exists()) {
                showToast("Nenhum _backup encontrado na nuvem para esta chave.", "warn");
                return;
            }
            const backupData = snap.data();
            const ok = await showConfirm("Restaurar _backup da Nuvem", `Restaurar backup com ${countTotalItems(backupData)} itens?`, "Restaurar");
            if (!ok) return;
            applyIncomingCloudState(backupData);
            commitUserMutation("Restaurado _backup da nuvem");
            renderCloudModalDetails();
            showToast("Backup da nuvem restaurado!", "success");
        } catch (err) {
            showToast(formatFirestoreError(err), "error");
        }
    },
    copyFirestoreRules: () => {
        copyTextSafe(buildFirestoreRulesText(syncKey));
    },
    updateFirestoreRulesPreview: () => {
        const rulesEl = document.getElementById("firestoreRulesCode");
        if (rulesEl) rulesEl.textContent = buildFirestoreRulesText(syncKey);
    },
    copyInviteLink: () => {
        const cleanUrl = location.href.split("?")[0].split("#")[0];
        copyTextSafe(`${cleanUrl}?novo=1`);
    },
    retryFirebaseSync: () => {
        dismissedPermBannerKey = "";
        connectFirebaseWithHandshake(true);
    },
    dismissPermissionBanner: () => {
        dismissedPermBannerKey = syncKey;
        renderSafetyBanner();
    },
    restoreLocalSnapshot: async (snapId) => {
        const snaps = getLocalSnapshots();
        const found = snaps.find(s => s.id === snapId);
        if (!found) return;
        const ok = await showConfirm("Restaurar Ponto Local", `Voltar para "${found.reason}" (${found.itemCount} itens)?`, "Restaurar");
        if (!ok) return;
        state = normalizeState(found.data, false);
        applyThemeVisual(state.theme);
        renderAll();
        commitUserMutation("Restaurado snapshot local");
        renderCloudModalDetails();
        showToast("Snapshot local restaurado!", "success");
    },
    resolveConflict: async (choice) => {
        if (choice === "cloud" && conflictCloudData) {
            applyIncomingCloudState(conflictCloudData);
            conflictCloudData = null;
            syncBlocked = false;
            syncStatusState = "synced";
            lastSyncedAt = Date.now();
            updateSyncUI();
            showToast("Versão da nuvem aplicada!", "success");
        } else if (choice === "local") {
            conflictCloudData = null;
            syncBlocked = false;
            await executeCloudPush(true);
            showToast("Versão deste aparelho enviada à nuvem!", "success");
        }
    },
    resolveAntiWipe: async (choice) => {
        if (choice === "restore") {
            syncBlocked = false;
            localDirty = false;
            await connectFirebaseWithHandshake(true);
        } else if (choice === "overwrite") {
            const ok = await showConfirm("Sobrescrever Nuvem?", "Tem certeza que deseja confirmar esta redução de itens na nuvem?", "Confirmar", true);
            if (!ok) return;
            syncBlocked = false;
            await executeCloudPush(true);
            showToast("Nuvem atualizada conforme confirmado.", "success");
        }
    },
    exportFullJson: () => {
        const payload = buildSanitizedPayload(state);
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `kanban_hub_backup_${formatDateKey(new Date())}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Backup JSON exportado!", "success");
    },
    importJsonFile: (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const parsed = JSON.parse(ev.target.result);
                let nextState;
                if (Array.isArray(parsed)) {
                    nextState = normalizeState({ ...state, kanban: parsed }, false);
                } else if (parsed && typeof parsed === "object") {
                    nextState = normalizeState(parsed, false);
                } else {
                    throw new Error("Formato inválido");
                }
                const ok = await showConfirm("Importar Backup JSON", `Carregar arquivo com ${countTotalItems(nextState)} itens?`, "Importar");
                if (!ok) return;
                saveLocalSnapshot("Antes de importar JSON");
                state = nextState;
                applyThemeVisual(state.theme);
                renderAll();
                commitUserMutation("Importação JSON");
                renderCloudModalDetails();
                showToast("Backup importado com sucesso!", "success");
            } catch {
                showToast("Arquivo JSON inválido ou corrompido.", "error");
            }
        };
        reader.readAsText(file);
        event.target.value = "";
    }
};
