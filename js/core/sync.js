// =========================================================
        // 7. PERSISTÊNCIA LOCAL, MÁQUINA DO TEMPO & REGRAS FIRESTORE
        // =========================================================
        function buildSanitizedPayload(st) {
            return JSON.parse(JSON.stringify(st));
        }

        function saveStateLocally() {
            try {
                const { stateKey } = getStorageKeysForAccount(currentAccount);
                localStorage.setItem(stateKey, JSON.stringify(buildSanitizedPayload(state)));
            } catch (err) {
                console.warn("Falha ao salvar estado local:", err);
            }
        }

        function getLocalSnapshots() {
            try {
                const { snapshotsKey } = getStorageKeysForAccount(currentAccount);
                const raw = localStorage.getItem(snapshotsKey);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) return parsed;
                }
            } catch {}
            return [];
        }

        function saveLocalSnapshot(reason = "Alteração manual", force = false) {
            const now = Date.now();
            if (!force && now - lastSnapshotSavedAt < 15000) return;
            lastSnapshotSavedAt = now;
            try {
                const { snapshotsKey } = getStorageKeysForAccount(currentAccount);
                const snaps = getLocalSnapshots();
                snaps.unshift({
                    id: uid(),
                    createdAt: now,
                    reason,
                    itemCount: countTotalItems(state),
                    data: buildSanitizedPayload(state)
                });
                localStorage.setItem(snapshotsKey, JSON.stringify(snaps.slice(0, MAX_SNAPSHOTS)));
            } catch {}
        }

        function commitUserMutation(reason = "Edição") {
            state.isDefaultSeed = false;
            state.updatedAt = Date.now();
            localDirty = true;
            saveStateLocally();
            saveLocalSnapshot(reason, false);
            scheduleCloudPush();
        }

        function buildFirestoreRulesText(activeKey = syncKey) {
            const allowOthers = Boolean(document.getElementById("rulesAllowOthersToggle")?.checked);
            const allKeys = new Set([DEFAULT_SYNC_KEY, DEFAULT_FIANCEE_SYNC_KEY]);
            accounts.forEach(a => {
                if (a.syncKey) allKeys.add(a.syncKey.trim());
            });
            if (activeKey) allKeys.add(String(activeKey).trim());

            const allowedDocs = [];
            allKeys.forEach(k => {
                allowedDocs.push(`"${k}"`, `"${k}_backup"`);
            });

            if (allowOthers) {
                return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /hubs/{chaveSecreta} {
      allow get, create, update: if chaveSecreta in [${allowedDocs.join(", ")}] || chaveSecreta.size() >= 4;
      allow list, delete: if false;
    }
  }
}`;
            }

            return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /hubs/{chaveSecreta} {
      allow get, create, update: if chaveSecreta in [${allowedDocs.join(", ")}];
      allow list, delete: if false;
    }
  }
}`;
        }

        // =========================================================
        // 8. MOTOR DE SINCRONIZAÇÃO BLINDADA (FIREBASE FIRESTORE)
        // =========================================================
        function isPermissionDeniedError(err) {
            const code = String(err?.code || "");
            const msg = String(err?.message || "");
            return code === "permission-denied" || msg.includes("Missing or insufficient permissions");
        }

        function formatFirestoreError(err) {
            const code = err?.code || "";
            if (isPermissionDeniedError(err)) {
                return `Permissão pendente no Firestore: a chave "${syncKey}" ainda não está na lista de chaves permitidas nas Regras do projeto warhammer-e3ea0.`;
            }
            if (code === "unavailable" || !navigator.onLine) {
                return "Sem conexão com a internet. Os dados continuam salvos localmente neste aparelho.";
            }
            return `Erro Firestore (${code || "desconhecido"}): ${err?.message || "Falha de comunicação"}`;
        }

        function renderSafetyBanner() {
            const banner = document.getElementById("safetyAlertBanner");
            if (!banner) return;

            if (syncStatusState === "conflict" && conflictCloudData) {
                const localCnt = countTotalItems(state);
                const cloudCnt = countTotalItems(conflictCloudData);
                banner.className = "shrink-0 border-b px-3 sm:px-5 py-2.5 z-20 badge-amber";
                banner.innerHTML = `
                    <div class="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                        <div>
                            <strong class="font-bold">⚠️ Conflito Detectado:</strong>
                            Este aparelho tem <b>${localCnt}</b> itens não enviados e a nuvem tem <b>${cloudCnt}</b> itens. Escolha qual versão manter:
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <button onclick="app.resolveConflict('cloud')" class="btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold">Usar Nuvem (${cloudCnt})</button>
                            <button onclick="app.resolveConflict('local')" class="btn-secondary px-3 py-1.5 rounded-lg text-xs font-semibold">Manter Aparelho (${localCnt})</button>
                        </div>
                    </div>
                `;
                banner.classList.remove("hidden");
                return;
            }

            if (syncStatusState === "blocked" && syncBlocked) {
                const localCnt = countTotalItems(state);
                banner.className = "shrink-0 border-b px-3 sm:px-5 py-2.5 z-20 badge-red";
                banner.innerHTML = `
                    <div class="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                        <div>
                            <strong class="font-bold">🛡️ Proteção Anti-Perda Ativada:</strong>
                            O envio automático foi bloqueado porque seus itens caíram de <b>${lastKnownCloudCount}</b> (nuvem) para <b>${localCnt}</b> (local).
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <button onclick="app.resolveAntiWipe('restore')" class="btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold">Restaurar da Nuvem</button>
                            <button onclick="app.resolveAntiWipe('overwrite')" class="btn-danger-outline px-3 py-1.5 rounded-lg text-xs font-semibold">Confirmar e Sobrescrever</button>
                        </div>
                    </div>
                `;
                banner.classList.remove("hidden");
                return;
            }

            if (syncStatusState === "error" && lastSyncErrorIsPermission && dismissedPermBannerKey !== syncKey) {
                banner.className = "shrink-0 border-b px-3 sm:px-5 py-2.5 z-20 badge-amber";
                banner.innerHTML = `
                    <div class="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                        <div class="leading-snug">
                            <strong class="font-bold">🔒 Chave "${esc(syncKey)}" ainda não liberada no Firestore:</strong>
                            seus dados estão salvos localmente. Copie as regras atualizadas e publique no Console do Firebase (<span class="mono">warhammer-e3ea0 → Firestore → Regras</span>).
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                            <button onclick="app.copyFirestoreRules()" class="btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold">📋 Copiar Regras</button>
                            <button onclick="app.retryFirebaseSync()" class="btn-secondary px-3 py-1.5 rounded-lg text-xs font-semibold">🔄 Reconectar</button>
                            <button onclick="app.dismissPermissionBanner()" class="btn-ghost px-2 py-1.5 rounded-lg text-xs" title="Ocultar aviso">✕</button>
                        </div>
                    </div>
                `;
                banner.classList.remove("hidden");
                return;
            }

            banner.classList.add("hidden");
            banner.innerHTML = "";
        }

        function updateSyncUI() {
            const map = {
                connecting: { dot: "bg-amber-400 animate-pulse", text: "Conectando..." },
                synced:     { dot: "bg-emerald-400", text: lastSyncedAt ? `Salvo ${formatTimeHHMM(lastSyncedAt).slice(0, 5)}` : "Sincronizado" },
                saving:     { dot: "bg-sky-400 animate-pulse", text: "Salvando..." },
                offline:    { dot: "bg-zinc-400", text: "Offline (local)" },
                error:      { dot: "bg-red-500", text: lastSyncErrorIsPermission ? "Regra pendente" : "Erro de sync" },
                blocked:    { dot: "bg-red-500 animate-pulse", text: "Anti-Wipe ativo" },
                conflict:   { dot: "bg-amber-500 animate-pulse", text: "Conflito" }
            };
            const cur = map[syncStatusState] || map.connecting;

            ["syncDotHeader", "syncDotSidebar", "cloudModalDot"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.className = `w-2.5 h-2.5 rounded-full shrink-0 ${cur.dot}`;
            });
            ["syncLabelHeader", "syncLabelSidebar", "cloudModalStatusText"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = cur.text;
            });

            const timeEl = document.getElementById("cloudModalTime");
            if (timeEl) timeEl.textContent = lastSyncedAt ? `Último sync: ${formatTimeHHMM(lastSyncedAt)}` : "Ainda não sincronizado";

            const localEl = document.getElementById("cloudLocalCount");
            if (localEl) localEl.textContent = `${countTotalItems(state)} itens`;

            const remoteEl = document.getElementById("cloudRemoteCount");
            if (remoteEl) remoteEl.textContent = lastKnownCloudCount !== null ? `${lastKnownCloudCount} itens` : "--";

            const errEl = document.getElementById("cloudModalErrorDetail");
            if (errEl) {
                if (lastSyncErrorMsg) {
                    errEl.textContent = lastSyncErrorMsg;
                    errEl.classList.remove("hidden");
                } else {
                    errEl.textContent = "";
                    errEl.classList.add("hidden");
                }
            }

            renderSafetyBanner();
        }

        function renderCloudModalDetails() {
            const keyInp = document.getElementById("syncKeyInput");
            if (keyInp) keyInp.value = syncKey;
            const rulesEl = document.getElementById("firestoreRulesCode");
            if (rulesEl) rulesEl.textContent = buildFirestoreRulesText(syncKey);

            const snaps = getLocalSnapshots();
            const countBadge = document.getElementById("snapshotsCountBadge");
            if (countBadge) countBadge.textContent = `${snaps.length} salvos`;

            const listEl = document.getElementById("localSnapshotsList");
            if (listEl) {
                if (snaps.length === 0) {
                    listEl.innerHTML = `<p class="text-[11px] theme-muted italic py-2">Nenhum ponto salvo ainda neste aparelho.</p>`;
                } else {
                    listEl.innerHTML = snaps.map(s => `
                        <div class="theme-sub-card px-3 py-2 flex items-center justify-between gap-2 text-xs">
                            <div class="min-w-0">
                                <div class="font-semibold theme-text truncate">${esc(s.reason)}</div>
                                <div class="text-[10px] mono theme-muted">${new Date(s.createdAt).toLocaleString("pt-BR")} • ${s.itemCount} itens</div>
                            </div>
                            <button onclick="app.restoreLocalSnapshot('${s.id}')" class="btn-secondary px-2.5 py-1 text-[11px] font-semibold shrink-0">Restaurar</button>
                        </div>
                    `).join("");
                }
            }
            updateSyncUI();
        }

        function applyIncomingCloudState(cloudData) {
            saveLocalSnapshot("Antes de receber da nuvem", true);
            const prevRtdbUrl = state.rtdbConfig?.databaseURL || "";
            state = normalizeState(cloudData, false, Boolean(currentAccount?.isPrimaryJp));
            state.isDefaultSeed = false;
            localDirty = false;
            saveStateLocally();
            applyThemeVisual(state.theme);
            renderAll();
            if ((state.rtdbConfig?.databaseURL || "") !== prevRtdbUrl) {
                connectArquivistaRtdb(false);
            }
        }

        function scheduleCloudPush() {
            if (pushDebounceTimer) clearTimeout(pushDebounceTimer);
            if (!cloudReady || syncBlocked) {
                hasPendingWrite = true;
                return;
            }
            hasPendingWrite = true;
            syncStatusState = "saving";
            updateSyncUI();
            pushDebounceTimer = setTimeout(() => {
                executeCloudPush(false);
            }, 450);
        }

        async function executeCloudPush(forceOverride = false) {
            if (!cloudReady && !forceOverride) return;
            if (syncBlocked && !forceOverride) return;
            if (!navigator.onLine) {
                syncStatusState = "offline";
                updateSyncUI();
                return;
            }

            const okSdk = await ensureFirebase();
            if (!okSdk || !db || !fbSdk) {
                syncStatusState = "offline";
                updateSyncUI();
                return;
            }

            const localCnt = countTotalItems(state);

            // Trava Anti-Wipe: impede limpeza acidental de muitos dados de uma vez
            if (!forceOverride && lastKnownCloudCount !== null && lastKnownCloudCount >= 4) {
                const droppedHalf = localCnt < lastKnownCloudCount * 0.5 && (lastKnownCloudCount - localCnt) >= 3;
                if (droppedHalf) {
                    syncBlocked = true;
                    syncStatusState = "blocked";
                    antiWipePendingPayload = buildSanitizedPayload(state);
                    updateSyncUI();
                    showToast("Envio bloqueado pela Proteção Anti-Wipe! Confira o aviso no topo.", "warn");
                    return;
                }
            }

            syncStatusState = "saving";
            updateSyncUI();

            try {
                // Salva backup automático na nuvem antes de sobrescrever (no máximo a cada 60s)
                if (lastCloudSnapshot && (Date.now() - lastBackupWrittenAt > 60000)) {
                    try {
                        const backupRef = fbSdk.doc(db, "hubs", `${syncKey}_backup`);
                        await fbSdk.setDoc(backupRef, {
                            ...buildSanitizedPayload(lastCloudSnapshot),
                            backedUpAt: Date.now(),
                            backedUpBy: deviceId
                        });
                        lastBackupWrittenAt = Date.now();
                    } catch {
                        // Backup secundário não impede a gravação principal
                    }
                }

                const payload = {
                    ...buildSanitizedPayload(state),
                    isDefaultSeed: false,
                    updatedAt: Date.now(),
                    lastWriterDevice: deviceId
                };
                const docRef = fbSdk.doc(db, "hubs", syncKey);
                await fbSdk.setDoc(docRef, payload);

                state.updatedAt = payload.updatedAt;
                saveStateLocally();

                localDirty = false;
                hasPendingWrite = false;
                syncBlocked = false;
                lastKnownCloudCount = localCnt;
                lastCloudSnapshot = buildSanitizedPayload(state);
                lastSyncedAt = Date.now();
                syncStatusState = "synced";
                lastSyncErrorMsg = "";
                lastSyncErrorIsPermission = false;
                updateSyncUI();
            } catch (err) {
                const isOffline = !navigator.onLine || err?.code === "unavailable";
                const isPerm = isPermissionDeniedError(err);
                console.warn(isPerm ? `Escrita Firestore aguardando liberação da chave "${syncKey}" nas Regras.` : "Falha ao salvar no Firestore:", err?.code || err?.message);
                syncStatusState = isOffline ? "offline" : "error";
                lastSyncErrorIsPermission = isPerm;
                lastSyncErrorMsg = formatFirestoreError(err);
                updateSyncUI();
            }
        }

        function attachRealtimeListener() {
            if (unsubscribeSnapshot) {
                try { unsubscribeSnapshot(); } catch {}
                unsubscribeSnapshot = null;
            }
            if (!db || !fbSdk) return;

            const docRef = fbSdk.doc(db, "hubs", syncKey);
            unsubscribeSnapshot = fbSdk.onSnapshot(docRef, (snap) => {
                if (!snap.exists()) return;
                if (snap.metadata.hasPendingWrites) return;
                const data = snap.data();
                if (!data) return;
                if (data.lastWriterDevice === deviceId) return;

                const remoteTs = typeof data.updatedAt === "number" ? data.updatedAt : 0;
                const localTs = typeof state.updatedAt === "number" ? state.updatedAt : 0;
                const remoteCount = countTotalItems(data);

                lastKnownCloudCount = remoteCount;
                lastCloudSnapshot = normalizeState(data, false, Boolean(currentAccount?.isPrimaryJp));

                if (localDirty && remoteTs > localTs) {
                    conflictCloudData = data;
                    syncBlocked = true;
                    syncStatusState = "conflict";
                    updateSyncUI();
                    return;
                }

                if (remoteTs > localTs || state.isDefaultSeed) {
                    applyIncomingCloudState(data);
                    lastSyncedAt = Date.now();
                    syncStatusState = "synced";
                    lastSyncErrorMsg = "";
                    lastSyncErrorIsPermission = false;
                    updateSyncUI();
                }
            }, (err) => {
                const isOffline = !navigator.onLine || err?.code === "unavailable";
                const isPerm = isPermissionDeniedError(err);
                console.warn("Listener Firestore pausado:", err?.code || err?.message);
                syncStatusState = isOffline ? "offline" : "error";
                lastSyncErrorIsPermission = isPerm;
                lastSyncErrorMsg = formatFirestoreError(err);
                updateSyncUI();
            });
        }

        // Handshake obrigatório de leitura ANTES de liberar qualquer escrita na nuvem
        async function connectFirebaseWithHandshake(showFeedback = false) {
            cloudReady = false;
            syncBlocked = false;
            conflictCloudData = null;
            if (unsubscribeSnapshot) {
                try { unsubscribeSnapshot(); } catch {}
                unsubscribeSnapshot = null;
            }
            syncStatusState = navigator.onLine ? "connecting" : "offline";
            lastSyncErrorMsg = "";
            lastSyncErrorIsPermission = false;
            updateSyncUI();

            if (!navigator.onLine) {
                if (showFeedback) showToast("Sem internet no momento. Trabalhando offline.", "warn");
                return;
            }

            const okSdk = await ensureFirebase();
            if (!okSdk || !db || !fbSdk) {
                syncStatusState = "offline";
                updateSyncUI();
                return;
            }

            try {
                const docRef = fbSdk.doc(db, "hubs", syncKey);
                const snap = await fbSdk.getDoc(docRef);

                if (snap.exists()) {
                    const remoteData = snap.data();
                    const remoteNorm = normalizeState(remoteData, false, Boolean(currentAccount?.isPrimaryJp));
                    const remoteCnt = countTotalItems(remoteNorm);
                    const localCnt = countTotalItems(state);
                    const remoteTs = remoteNorm.updatedAt || 0;
                    const localTs = state.updatedAt || 0;

                    lastKnownCloudCount = remoteCnt;
                    lastCloudSnapshot = buildSanitizedPayload(remoteNorm);

                    if (state.isDefaultSeed || localCnt === 0) {
                        applyIncomingCloudState(remoteData);
                        cloudReady = true;
                        lastSyncedAt = Date.now();
                        syncStatusState = "synced";
                        attachRealtimeListener();
                        updateSyncUI();
                        if (showFeedback) showToast("Dados carregados da nuvem!", "success");
                        return;
                    }

                    if (localDirty && localTs > remoteTs) {
                        conflictCloudData = remoteData;
                        syncBlocked = true;
                        cloudReady = true;
                        syncStatusState = "conflict";
                        attachRealtimeListener();
                        updateSyncUI();
                        return;
                    }

                    if (remoteTs >= localTs) {
                        applyIncomingCloudState(remoteData);
                        cloudReady = true;
                        lastSyncedAt = Date.now();
                        syncStatusState = "synced";
                        attachRealtimeListener();
                        updateSyncUI();
                        if (showFeedback) showToast("Sincronizado com a nuvem!", "success");
                        return;
                    }

                    // Local é mais recente e real (sem conflito): libera e sincroniza
                    cloudReady = true;
                    attachRealtimeListener();
                    await executeCloudPush(false);
                    if (showFeedback) showToast("Alterações locais sincronizadas!", "success");
                } else {
                    // Documento ainda não existe na nuvem para esta chave
                    lastKnownCloudCount = 0;
                    cloudReady = true;
                    attachRealtimeListener();
                    if (!state.isDefaultSeed && (localDirty || countTotalItems(state) > 0)) {
                        await executeCloudPush(false);
                    } else {
                        lastSyncedAt = Date.now();
                        syncStatusState = "synced";
                        updateSyncUI();
                    }
                    if (showFeedback) showToast(`Conectado à nuvem (${syncKey})!`, "success");
                }
            } catch (err) {
                const isOffline = !navigator.onLine || err?.code === "unavailable";
                const isPerm = isPermissionDeniedError(err);
                if (isPerm) {
                    console.warn(`Firestore recusou a chave "${syncKey}". Atualize as Regras do Firestore para liberar esta conta (o app continua funcionando localmente).`);
                } else {
                    console.warn("Falha no handshake Firebase:", err?.code || err?.message);
                }
                syncStatusState = isOffline ? "offline" : "error";
                lastSyncErrorIsPermission = isPerm;
                lastSyncErrorMsg = formatFirestoreError(err);
                updateSyncUI();
                if (showFeedback) showToast(lastSyncErrorMsg, isOffline ? "warn" : "error");
            }
        }

        // =========================================================
        // 9. PONTE FIREBASE REALTIME DATABASE (ARQUIVISTA + SOUL DIAL)
        // =========================================================
        function updateRtdbStatusUI() {
            const dotCls = rtdbStatus === "connected" ? "bg-emerald-400" : (rtdbStatus === "connecting" ? "bg-amber-400 animate-pulse" : (rtdbStatus === "error" ? "bg-red-500" : "bg-zinc-400"));
            ["calRtdbDot", "voiceRtdbDot"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.className = `w-2.5 h-2.5 rounded-full shrink-0 ${dotCls}`;
            });
            const calTxt = document.getElementById("calRtdbStatus");
            if (calTxt) calTxt.textContent = rtdbStatusText;
            const voiceTxt = document.getElementById("voiceRtdbStatus");
            if (voiceTxt) voiceTxt.textContent = rtdbStatus === "connected"
                ? `Conectado ao Soul Dial (${Object.keys(rtdbVoiceNotes).length} notas no RTDB)`
                : "Modo Hub (Firestore) — conecte o RTDB para puxar/enviar notas do Soul Dial em tempo real";
        }

        function disconnectRtdbListeners() {
            rtdbUnsubs.forEach(fn => { try { fn(); } catch {} });
            rtdbUnsubs = [];
        }

        async function connectArquivistaRtdb(showFeedback = false) {
            disconnectRtdbListeners();
            const url = (state.rtdbConfig?.databaseURL || "").trim();
            if (!url) {
                rtdbStatus = "disconnected";
                rtdbStatusText = "Desconectado — clique em Configurar Ponte para conectar a Agenda RPG";
                rtdbSessions = {};
                rtdbCampaigns = {};
                rtdbVoiceNotes = {};
                updateRtdbStatusUI();
                renderCalendar();
                renderVoiceNotes();
                return;
            }

            rtdbStatus = "connecting";
            rtdbStatusText = `Conectando a ${url}...`;
            updateRtdbStatusUI();

            const ok = await ensureRtdb(url);
            if (!ok || !rtdb || !rtdbSdk) {
                rtdbStatus = "error";
                rtdbStatusText = "Falha ao conectar ao Realtime Database.";
                updateRtdbStatusUI();
                if (showFeedback) showToast("Não foi possível conectar ao RTDB.", "error");
                return;
            }

            try {
                const unsubCamp = rtdbSdk.onValue(rtdbSdk.ref(rtdb, "campanhas"), (snap) => {
                    rtdbCampaigns = snap.val() || {};
                    renderCalendar();
                }, () => {});

                const unsubSess = rtdbSdk.onValue(rtdbSdk.ref(rtdb, "sessoes_rpg"), (snap) => {
                    rtdbSessions = snap.val() || {};
                    rtdbStatus = "connected";
                    rtdbStatusText = `Conectado (${Object.keys(rtdbSessions).length} sessões • UID: ${state.rtdbConfig?.uid || "jp"})`;
                    updateRtdbStatusUI();
                    renderCalendar();
                }, (err) => {
                    rtdbStatus = "error";
                    rtdbStatusText = `Erro RTDB: ${err?.message || "sem permissão"}`;
                    updateRtdbStatusUI();
                });

                const unsubNotes = rtdbSdk.onValue(rtdbSdk.ref(rtdb, "soul_dial_notas"), (snap) => {
                    rtdbVoiceNotes = snap.val() || {};
                    updateRtdbStatusUI();
                    renderVoiceNotes();
                }, () => {});

                rtdbUnsubs.push(unsubCamp, unsubSess, unsubNotes);

                if (state.rtdbConfig?.listenDialCmd) {
                    lastDialVoiceCmdTs = 0;
                    const unsubCmd = rtdbSdk.onValue(rtdbSdk.ref(rtdb, "soul_dial_notas_cmd"), (snap) => {
                        const cmd = snap.val();
                        if (!cmd || !cmd.timestamp) return;
                        if (lastDialVoiceCmdTs === 0) {
                            lastDialVoiceCmdTs = cmd.timestamp;
                            return;
                        }
                        if (cmd.timestamp !== lastDialVoiceCmdTs) {
                            lastDialVoiceCmdTs = cmd.timestamp;
                            if (cmd.exportar_txt) window.app.exportVoiceNotesTxt();
                            else if (cmd.gravando && !isRecordingVoice) window.app.toggleVoiceRecording();
                            else if (!cmd.gravando && isRecordingVoice) window.app.toggleVoiceRecording();
                        }
                    }, () => {});
                    rtdbUnsubs.push(unsubCmd);
                }

                if (showFeedback) showToast("Ponte Arquivista conectada!", "success");
            } catch (err) {
                rtdbStatus = "error";
                rtdbStatusText = "Erro ao iniciar listeners RTDB.";
                updateRtdbStatusUI();
            }
        }

        function calcRpgCountdown(dataStr, horaStr) {
            if (!dataStr) return "";
            const target = new Date(`${dataStr}T${horaStr || "00:00"}:00`);
            const diff = target - new Date();
            if (diff <= 0) return "A MISSÃO JÁ COMEÇOU (OU PASSOU)";
            const d = Math.floor(diff / 86400000);
            const h = Math.floor((diff % 86400000) / 3600000);
            const m = Math.floor((diff % 3600000) / 60000);
            if (d > 0) return `INICIA EM ${d} DIA(S) E ${h} HORA(S)`;
            if (h > 0) return `INICIA EM ${h} HORA(S) E ${m} MINUTO(S)`;
            return `INICIA EM ${m} MINUTO(S)! PREPARE-SE!`;
        }
