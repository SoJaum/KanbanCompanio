// =========================================================
// 20. MÓDULO 10: NOTAS DE VOZ (SOUL DIAL + HUB)
// =========================================================
function getAllMergedVoiceNotes() {
    const localNotes = (state.voiceNotes || []).map(n => ({ ...n, source: "local" }));
    const rtdbList = Object.entries(rtdbVoiceNotes || {}).map(([id, n]) => ({
        id,
        hora: n.hora || "",
        texto: n.texto || "",
        timestamp: n.timestamp || 0,
        source: "rtdb"
    }));
    return [...rtdbList, ...localNotes].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
}

async function persistVoiceNote(texto) {
    const clean = String(texto || "").trim();
    if (!clean) return;
    const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    if (rtdbStatus === "connected" && rtdb && rtdbSdk) {
        try {
            await rtdbSdk.push(rtdbSdk.ref(rtdb, "soul_dial_notas"), {
                hora,
                texto: clean,
                timestamp: Date.now()
            });
            showToast("Nota de voz salva no Soul Dial (RTDB)!", "success");
            return;
        } catch {}
    }
    state.voiceNotes.unshift({ id: uid(), hora, texto: clean, timestamp: Date.now() });
    commitUserMutation("Nova nota de voz");
    renderVoiceNotes();
    showToast("Nota de voz salva!", "success");
}

function initVoiceRecognition() {
    if (voiceRecognition) return voiceRecognition;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    const rec = new SR();
    rec.lang = "pt-BR";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
        isRecordingVoice = true;
        const box = document.getElementById("voiceStatusBox");
        const btn = document.getElementById("btnVoiceRecordToggle");
        if (box) box.innerHTML = `<span class="text-red-400 font-bold">🔴 ESCUTANDO...</span> Fale sua nota agora!`;
        if (btn) btn.textContent = "⏹️ Parar & Salvar";
    };
    rec.onresult = (ev) => {
        let fin = "", partial = "";
        for (let i = 0; i < ev.results.length; i++) {
            const t = ev.results[i][0].transcript;
            if (ev.results[i].isFinal) fin += t + " ";
            else partial += t;
        }
        voiceLiveBuffer = (fin + partial).trim();
        const box = document.getElementById("voiceStatusBox");
        if (box && voiceLiveBuffer) box.innerHTML = `🎙️ <strong class="theme-text">"${esc(voiceLiveBuffer)}"</strong>`;
    };
    rec.onerror = (ev) => {
        const box = document.getElementById("voiceStatusBox");
        if (ev.error === "not-allowed" && box) {
            box.innerHTML = `⚠️ Permita o acesso ao microfone no navegador para gravar notas de voz.`;
        }
    };
    rec.onend = () => {
        isRecordingVoice = false;
        const btn = document.getElementById("btnVoiceRecordToggle");
        const box = document.getElementById("voiceStatusBox");
        if (btn) btn.textContent = "🎙️ Gravar Nota de Voz";
        const captured = (voiceLiveBuffer || "").trim();
        voiceLiveBuffer = "";
        if (captured) {
            if (box) box.innerHTML = `✅ Nota capturada: <strong class="theme-text">"${esc(captured)}"</strong>`;
            persistVoiceNote(captured);
        } else if (box) {
            box.innerHTML = `Toque em <strong>🎙️ Gravar Nota de Voz</strong> e fale em português.`;
        }
    };
    voiceRecognition = rec;
    return rec;
}

function renderVoiceNotes() {
    const notes = getAllMergedVoiceNotes();
    const cnt = document.getElementById("voiceNotesCount");
    if (cnt) cnt.textContent = `${notes.length} ${notes.length === 1 ? "nota" : "notas"}`;
    const list = document.getElementById("voiceNotesList");
    if (!list) return;
    if (notes.length === 0) {
        list.innerHTML = `<div class="col-span-full theme-surface-card p-8 text-center theme-muted text-sm">Nenhuma nota de voz gravada ainda.</div>`;
        return;
    }
    list.innerHTML = notes.map((n, idx) => {
        const enc = encodeURIComponent(n.texto);
        return `
            <div class="theme-surface-card p-3.5 flex flex-col gap-2.5" style="border-left: 3px solid ${n.source === "rtdb" ? "#06b6d4" : "var(--accent)"};">
                <div class="flex items-center justify-between gap-2">
                    <span class="mono text-[10px] font-bold ${n.source === "rtdb" ? "text-cyan-400" : "theme-accent-text"}">
                        ${n.source === "rtdb" ? "🎙️ SOUL DIAL" : "📝 HUB"} #${notes.length - idx} • ${esc(n.hora || "--:--")}
                    </span>
                    <button onclick="app.deleteVoiceNote('${n.source}', '${n.id}')" class="btn-danger-ghost p-1 text-xs">🗑️</button>
                </div>
                <p class="text-xs sm:text-sm theme-text whitespace-pre-wrap leading-relaxed flex-1">${esc(n.texto)}</p>
                <div class="pt-2 border-t theme-border flex items-center gap-2 text-[11px]">
                    <button onclick="app.voiceNoteToIdea(decodeURIComponent('${enc}'))" class="btn-secondary px-2 py-1 text-[11px] font-semibold">💡 Virar Ideia</button>
                    <button onclick="app.voiceNoteToKanban(decodeURIComponent('${enc}'))" class="btn-secondary px-2 py-1 text-[11px] font-semibold">📌 Virar Post-it</button>
                </div>
            </div>
        `;
    }).join("");
}

// Métodos públicos de Módulo 10: Notas de Voz
Object.assign(window.app, {
    // --- Módulo 10: Notas de Voz ---
    toggleVoiceRecording: () => {
        const rec = initVoiceRecognition();
        if (!rec) {
            showToast("Seu navegador não suporta reconhecimento de voz (use Chrome/Edge).", "warn");
            return;
        }
        if (isRecordingVoice) {
            try { rec.stop(); } catch {}
        } else {
            voiceLiveBuffer = "";
            try { rec.start(); } catch {
                try { rec.stop(); } catch {}
            }
        }
    },
    saveManualVoiceNote: (e) => {
        e.preventDefault();
        const inp = document.getElementById("voiceManualInput");
        const text = (inp?.value || "").trim();
        if (!text) return;
        inp.value = "";
        persistVoiceNote(text);
    },
    deleteVoiceNote: async (source, id) => {
        const ok = await showConfirm("Excluir Nota", "Apagar esta nota de voz?", "Excluir", true);
        if (!ok) return;
        if (source === "rtdb" && rtdb && rtdbSdk) {
            try {
                await rtdbSdk.remove(rtdbSdk.ref(rtdb, `soul_dial_notas/${id}`));
                showToast("Nota removida do Soul Dial!", "success");
            } catch {
                showToast("Erro ao apagar nota no RTDB.", "error");
            }
        } else {
            state.voiceNotes = state.voiceNotes.filter(n => n.id !== id);
            commitUserMutation("Excluir nota de voz");
            renderVoiceNotes();
        }
    },
    voiceNoteToIdea: (texto) => {
        state.ideas.unshift({
            id: uid(),
            title: "Nota de Voz",
            text: texto,
            tags: ["Voz"],
            pinned: false,
            createdAt: Date.now()
        });
        commitUserMutation("Nota de voz para Ideia");
        renderIdeas();
        showToast("Enviada para Ideias Aleatórias!", "success");
    },
    voiceNoteToKanban: (texto) => {
        const code = `VOZ-${String((state.kanban || []).length + 1).padStart(2, "0")}`;
        state.kanban.push({
            id: uid(),
            code,
            title: texto.slice(0, 50),
            tag: "Voz",
            desc: texto,
            status: "todo",
            timestamp: Date.now(),
            x: 100 + ((state.kanban.length % 4) * 55),
            y: 100 + ((state.kanban.length % 4) * 55),
            links: []
        });
        commitUserMutation("Nota de voz para Post-it");
        renderKanban();
        showToast(`Criado Post-it ${code} no Kanban!`, "success");
    },
    exportVoiceNotesTxt: () => {
        const notes = getAllMergedVoiceNotes().slice().reverse();
        if (notes.length === 0) {
            showToast("Nenhuma nota gravada para exportar.", "warn");
            return;
        }
        let txt = "==========================================\n";
        txt += "   DIÁRIO DE CAMPO - THE SOUL DIAL (.TXT)\n";
        txt += "==========================================\n\n";
        notes.forEach((n, idx) => {
            txt += `[NOTA #${idx + 1} - ${n.hora || "Registro"}]\n${n.texto}\n\n------------------------------------------\n\n`;
        });
        const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `anotacoes_soul_dial_${formatDateKey(new Date())}.txt`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Arquivo .TXT exportado com sucesso!", "success");
    }
});
