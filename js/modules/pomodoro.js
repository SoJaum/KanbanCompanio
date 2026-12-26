// =========================================================
// 19. MÓDULO 9: POMODORO
// =========================================================
function getPomoDurationSec(mode) {
    const cfg = state.pomodoro || { workMin: 25, shortMin: 5, longMin: 15 };
    if (mode === "short") return (cfg.shortMin || 5) * 60;
    if (mode === "long") return (cfg.longMin || 15) * 60;
    return (cfg.workMin || 25) * 60;
}

function playPomoBeep() {
    if (state.pomodoro?.sound === false) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        [523.25, 659.25, 783.99].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.14, ctx.currentTime + i * 0.16);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + i * 0.16);
            osc.stop(ctx.currentTime + i * 0.16 + 0.36);
        });
    } catch {}
}

function pausePomodoroTimer() {
    pomoRunning = false;
    if (pomoInterval) {
        clearInterval(pomoInterval);
        pomoInterval = null;
    }
    renderPomodoro();
}

function startPomodoroTimer() {
    if (pomoRunning) return;
    pomoRunning = true;
    pomoInterval = setInterval(() => {
        pomoRemainingSec--;
        if (pomoRemainingSec <= 0) {
            handlePomodoroComplete();
        } else {
            renderPomodoro();
        }
    }, 1000);
    renderPomodoro();
}

function handlePomodoroComplete() {
    pausePomodoroTimer();
    playPomoBeep();
    const todayKey = formatDateKey(new Date());
    if (pomoMode === "work") {
        state.pomodoro.completedToday = (state.pomodoro.lastDate === todayKey ? (state.pomodoro.completedToday || 0) : 0) + 1;
        state.pomodoro.lastDate = todayKey;
        commitUserMutation("Ciclo Pomodoro concluído");
        pomoMode = state.pomodoro.completedToday % 4 === 0 ? "long" : "short";
        showToast("🍅 Ciclo de foco concluído! Hora da pausa.", "success");
    } else {
        pomoMode = "work";
        showToast("⏰ Pausa finalizada! Vamos voltar ao foco.", "info");
    }
    pomoTotalSec = getPomoDurationSec(pomoMode);
    pomoRemainingSec = pomoTotalSec;
    renderPomodoro();
    if (state.pomodoro?.autoStart) startPomodoroTimer();
}

function renderPomodoro() {
    const mins = String(Math.floor(Math.max(0, pomoRemainingSec) / 60)).padStart(2, "0");
    const secs = String(Math.max(0, pomoRemainingSec) % 60).padStart(2, "0");
    const clockStr = `${mins}:${secs}`;

    const disp = document.getElementById("pomoDisplay");
    if (disp) disp.textContent = clockStr;

    const pct = pomoTotalSec > 0 ? Math.max(0, Math.min(100, (pomoRemainingSec / pomoTotalSec) * 100)) : 100;
    const bar = document.getElementById("pomoProgressBar");
    if (bar) bar.style.width = `${pct}%`;

    const modeStatus = document.getElementById("pomoModeStatus");
    if (modeStatus) {
        modeStatus.textContent = pomoMode === "work" ? "SESSÃO DE FOCO" : (pomoMode === "short" ? "PAUSA CURTA" : "PAUSA LONGA");
    }

    const tWork = document.getElementById("pomoTabWork");
    const tShort = document.getElementById("pomoTabShort");
    const tLong = document.getElementById("pomoTabLong");
    if (tWork) tWork.className = `py-2 text-xs font-bold transition-colors ${pomoMode === "work" ? "btn-primary" : "btn-ghost"}`;
    if (tShort) tShort.className = `py-2 text-xs font-bold transition-colors ${pomoMode === "short" ? "btn-primary" : "btn-ghost"}`;
    if (tLong) tLong.className = `py-2 text-xs font-bold transition-colors ${pomoMode === "long" ? "btn-primary" : "btn-ghost"}`;

    const toggleBtn = document.getElementById("pomoToggleBtn");
    if (toggleBtn) toggleBtn.textContent = pomoRunning ? "⏸ Pausar" : "▶ Iniciar";

    const badge = document.getElementById("pomoCycleBadge");
    if (badge) badge.textContent = `${state.pomodoro?.completedToday || 0} ciclos hoje`;

    const sel = document.getElementById("pomoTaskSelect");
    if (sel) {
        const pending = (state.kanban || []).filter(k => k.status !== "done");
        const linked = state.pomodoro?.linkedTaskId || "";
        sel.innerHTML = `<option value="">-- Nenhum post-it selecionado --</option>` + pending.map(k => `
            <option value="${k.id}" ${k.id === linked ? "selected" : ""}>[${esc(k.code)}] ${esc(k.title)}</option>
        `).join("");
    }

    const wEl = document.getElementById("pomoCfgWork");
    const sEl = document.getElementById("pomoCfgShort");
    const lEl = document.getElementById("pomoCfgLong");
    const sndEl = document.getElementById("pomoCfgSound");
    const autoEl = document.getElementById("pomoCfgAuto");
    if (wEl && document.activeElement !== wEl) wEl.value = String(state.pomodoro?.workMin || 25);
    if (sEl && document.activeElement !== sEl) sEl.value = String(state.pomodoro?.shortMin || 5);
    if (lEl && document.activeElement !== lEl) lEl.value = String(state.pomodoro?.longMin || 15);
    if (sndEl) sndEl.checked = state.pomodoro?.sound !== false;
    if (autoEl) autoEl.checked = Boolean(state.pomodoro?.autoStart);

    // Pill persistente no topo
    const pill = document.getElementById("headerPomoPill");
    const pillTime = document.getElementById("headerPomoTime");
    if (pill) {
        const show = pomoRunning || pomoRemainingSec < pomoTotalSec;
        pill.classList.toggle("hidden", !show);
        pill.classList.toggle("flex", show);
    }
    if (pillTime) pillTime.textContent = clockStr;
}

// Métodos públicos de Módulo 9: Pomodoro
Object.assign(window.app, {
    // --- Módulo 9: Pomodoro ---
    setPomoMode: (mode) => {
        if (!["work", "short", "long"].includes(mode)) return;
        pausePomodoroTimer();
        pomoMode = mode;
        pomoTotalSec = getPomoDurationSec(pomoMode);
        pomoRemainingSec = pomoTotalSec;
        renderPomodoro();
    },
    togglePomodoro: () => {
        if (pomoRunning) pausePomodoroTimer();
        else startPomodoroTimer();
    },
    resetPomodoro: () => {
        pausePomodoroTimer();
        pomoTotalSec = getPomoDurationSec(pomoMode);
        pomoRemainingSec = pomoTotalSec;
        renderPomodoro();
    },
    skipPomodoroPhase: () => {
        handlePomodoroComplete();
    },
    setPomoLinkedTask: (taskId) => {
        state.pomodoro.linkedTaskId = taskId || "";
        commitUserMutation("Vincular tarefa ao Pomodoro");
        renderPomodoro();
    },
    completePomoLinkedTask: () => {
        const taskId = state.pomodoro?.linkedTaskId;
        if (!taskId) {
            showToast("Selecione um Post-it primeiro.", "warn");
            return;
        }
        const card = state.kanban.find(k => k.id === taskId);
        if (!card) return;
        card.status = "done";
        state.pomodoro.linkedTaskId = "";
        commitUserMutation("Concluir Post-it pelo Pomodoro");
        renderKanban();
        renderEnergy();
        renderPomodoro();
        showToast(`Post-it ${card.code} marcado como Concluído!`, "success");
    },
    updatePomoConfig: () => {
        const w = Math.max(1, Math.min(120, parseInt(document.getElementById("pomoCfgWork")?.value, 10) || 25));
        const s = Math.max(1, Math.min(60, parseInt(document.getElementById("pomoCfgShort")?.value, 10) || 5));
        const l = Math.max(1, Math.min(60, parseInt(document.getElementById("pomoCfgLong")?.value, 10) || 15));
        const snd = document.getElementById("pomoCfgSound")?.checked !== false;
        const auto = Boolean(document.getElementById("pomoCfgAuto")?.checked);

        state.pomodoro.workMin = w;
        state.pomodoro.shortMin = s;
        state.pomodoro.longMin = l;
        state.pomodoro.sound = snd;
        state.pomodoro.autoStart = auto;

        if (!pomoRunning) {
            pomoTotalSec = getPomoDurationSec(pomoMode);
            pomoRemainingSec = pomoTotalSec;
        }
        commitUserMutation("Configurar Pomodoro");
        renderPomodoro();
    }
});
