// =========================================================
// 16. MÓDULO 6: CALENDÁRIO + AGENDA RPG (RTDB)
// =========================================================
function getVisibleRpgSessions() {
    const showArchived = Boolean(document.getElementById("calShowArchivedRpg")?.checked);
    return Object.values(rtdbSessions || {})
        .filter(s => s && s.data && (showArchived || !s.concluida))
        .sort((a, b) => String(a.data).localeCompare(String(b.data)));
}

function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
}

function dayOfYearIndex(year, monthIdx, day) {
    const d = new Date(year, monthIdx, day);
    const start = new Date(year, 0, 1);
    return Math.floor((d - start) / 86400000);
}

function polarToCartesian(cx, cy, r, angleDeg) {
    const rad = (angleDeg - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeAnnularSector(cx, cy, rInner, rOuter, startDeg, endDeg) {
    const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
    const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
    const p3 = polarToCartesian(cx, cy, rInner, endDeg);
    const p4 = polarToCartesian(cx, cy, rInner, startDeg);
    const largeArc = (endDeg - startDeg) > 180 ? 1 : 0;
    return [
        `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
        `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
        `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
        `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
        "Z"
    ].join(" ");
}

function describeArcPath(cx, cy, r, startDeg, endDeg) {
    const p1 = polarToCartesian(cx, cy, r, startDeg);
    const p2 = polarToCartesian(cx, cy, r, endDeg);
    const largeArc = (endDeg - startDeg) > 180 ? 1 : 0;
    return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

function getBrazilSeasonLabel(monthIdx) {
    if (monthIdx === 11 || monthIdx <= 1) return "☀️ Verão";
    if (monthIdx >= 2 && monthIdx <= 4) return "🍂 Outono";
    if (monthIdx >= 5 && monthIdx <= 7) return "❄️ Inverno";
    return "🌸 Primavera";
}

function renderCircularCalendarWheel(personalEvents, rpgSessions, todayKey) {
    const host = document.getElementById("calendarWheelSvgHost");
    if (!host) return;

    const year = calYear;
    const totalDays = isLeapYear(year) ? 366 : 365;
    const cx = 300, cy = 300;
    const monthsPT = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
    const seasonDefs = [
        { name: "Verão",     icon: "☀️", startM: 11, color: "rgba(245, 158, 11, 0.16)" },
        { name: "Outono",    icon: "🍂", startM: 2,  color: "rgba(234, 88, 12, 0.14)" },
        { name: "Inverno",   icon: "❄️", startM: 5,  color: "rgba(56, 189, 248, 0.15)" },
        { name: "Primavera", icon: "🌸", startM: 8,  color: "rgba(16, 185, 129, 0.15)" }
    ];

    // Mapa de eventos por data dentro do ano exibido
    const eventsByDate = new Map();
    let yearEventsCount = 0;
    (personalEvents || []).forEach(e => {
        if (!e.date || !e.date.startsWith(`${year}-`)) return;
        yearEventsCount++;
        if (!eventsByDate.has(e.date)) eventsByDate.set(e.date, []);
        eventsByDate.get(e.date).push({ color: e.color || "var(--accent)", title: e.title });
    });
    (rpgSessions || []).forEach(s => {
        if (!s.data || !s.data.startsWith(`${year}-`)) return;
        yearEventsCount++;
        if (!eventsByDate.has(s.data)) eventsByDate.set(s.data, []);
        eventsByDate.get(s.data).push({ color: "#38bdf8", title: `🎲 ${s.titulo}` });
    });
    const p27GoalsAll = year === 2027 ? (ensurePlan27State().goals || []) : [];
    p27GoalsAll.forEach(g => {
        if (g.dueDate && g.dueDate.startsWith("2027-")) {
            const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
            yearEventsCount++;
            if (!eventsByDate.has(g.dueDate)) eventsByDate.set(g.dueDate, []);
            eventsByDate.get(g.dueDate).push({ color: area.color, title: `🎯 ${g.title} (${g.progress}%)` });
        }
    });

    // 1) Setores de Estações (anel médio, estilo o mural circular)
    const seasonRanges = [
        { start: 0, end: 80, color: "rgba(245, 158, 11, 0.13)", icon: "☀️" },
        { start: 80, end: 172, color: "rgba(234, 88, 12, 0.11)", icon: "🍂" },
        { start: 172, end: 265, color: "rgba(56, 189, 248, 0.13)", icon: "❄️" },
        { start: 265, end: 355, color: "rgba(16, 185, 129, 0.13)", icon: "🌸" },
        { start: 355, end: totalDays, color: "rgba(245, 158, 11, 0.13)", icon: "" }
    ];
    let svgParts = [];
    let defsParts = [];

    // Fundo suave do disco
    svgParts.push(`<circle cx="${cx}" cy="${cy}" r="286" fill="var(--bg-input)" stroke="var(--border-strong)" stroke-width="2" />`);

    // Quadrantes das estações (r = 128..212)
    seasonRanges.forEach(sr => {
        const a1 = (sr.start / totalDays) * 360;
        const a2 = (sr.end / totalDays) * 360;
        svgParts.push(`<path d="${describeAnnularSector(cx, cy, 128, 212, a1, a2)}" fill="${sr.color}" stroke="none" />`);
        if (sr.icon) {
            const midA = (a1 + a2) / 2;
            const pos = polarToCartesian(cx, cy, 170, midA);
            svgParts.push(`<text x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="16" opacity="0.72">${sr.icon}</text>`);
        }
    });

    // Anel listrado decorativo interno (r = 96..128) inspirado na foto
    const stripeCount = 48;
    for (let i = 0; i < stripeCount; i++) {
        const a1 = (i / stripeCount) * 360;
        const a2 = ((i + 1) / stripeCount) * 360;
        const fill = i % 2 === 0
            ? "color-mix(in srgb, var(--accent) 22%, var(--bg-panel))"
            : "color-mix(in srgb, var(--border-color) 40%, var(--bg-input))";
        svgParts.push(`<path d="${describeAnnularSector(cx, cy, 96, 128, a1, a2)}" fill="${fill}" opacity="0.78" />`);
    }
    svgParts.push(`<circle cx="${cx}" cy="${cy}" r="128" fill="none" stroke="var(--border-strong)" stroke-width="1.4" />`);
    svgParts.push(`<circle cx="${cx}" cy="${cy}" r="96" fill="var(--bg-panel)" stroke="var(--border-strong)" stroke-width="2" />`);

    // 2) Anel dos 12 Meses (r = 212..282) + rótulos curvados
    let dayCursor = 0;
    for (let m = 0; m < 12; m++) {
        const daysInM = new Date(year, m + 1, 0).getDate();
        const startDeg = (dayCursor / totalDays) * 360;
        const endDeg = ((dayCursor + daysInM) / totalDays) * 360;
        const isActiveMonth = m === calMonth;

        const arcFill = isActiveMonth
            ? "color-mix(in srgb, var(--accent) 24%, var(--bg-panel))"
            : (m % 2 === 0 ? "var(--bg-panel)" : "var(--bg-panel-alt)");
        const arcStroke = isActiveMonth ? "var(--accent)" : "var(--border-color)";

        svgParts.push(`
            <path d="${describeAnnularSector(cx, cy, 212, 282, startDeg, endDeg)}"
                  fill="${arcFill}" stroke="${arcStroke}" stroke-width="${isActiveMonth ? 2.2 : 1}"
                  class="cal-wheel-month-arc"
                  onclick="app.selectCalendarMonthFromWheel(${m})">
                <title>${monthsPT[m]} ${year} (clique para focar)</title>
            </path>
        `);

        // Caminho curvado para o nome do mês
        const pathId = `calArcM-${m}`;
        const pad = 2.2;
        defsParts.push(`<path id="${pathId}" d="${describeArcPath(cx, cy, 266, startDeg + pad, endDeg - pad)}" />`);
        svgParts.push(`
            <text font-size="${isActiveMonth ? "11.5" : "10"}" font-weight="${isActiveMonth ? "700" : "600"}"
                  fill="${isActiveMonth ? "var(--accent-text)" : "var(--text-main)"}"
                  style="pointer-events:none; letter-spacing:0.04em;">
                <textPath href="#${pathId}" startOffset="50%" text-anchor="middle">${monthsPT[m].toUpperCase()}</textPath>
            </text>
        `);

        // Tracinhos dos dias deste mês (r = 212..246)
        for (let d = 1; d <= daysInM; d++) {
            const dIdx = dayCursor + (d - 1);
            const angle = ((dIdx + 0.5) / totalDays) * 360;
            const dateKey = `${year}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const isSel = dateKey === selectedDateKey;
            const isTod = dateKey === todayKey;
            const dayEvs = eventsByDate.get(dateKey) || [];

            const isMajor = d === 1 || d % 5 === 0;
            const rIn = 212;
            const rOut = isSel || isTod ? 248 : (isMajor ? 236 : 226);
            const p1 = polarToCartesian(cx, cy, rIn, angle);
            const p2 = polarToCartesian(cx, cy, rOut, angle);

            const tickStroke = isSel
                ? "var(--accent)"
                : (isTod ? "#10b981" : (isMajor ? "var(--border-strong)" : "var(--border-color)"));
            const tickWidth = isSel ? 2.8 : (isTod ? 2.4 : (isMajor ? 1.2 : 0.7));

            svgParts.push(`
                <line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}"
                      stroke="${tickStroke}" stroke-width="${tickWidth}" style="cursor:pointer;"
                      onclick="app.selectCalendarDate('${dateKey}')">
                    <title>${d}/${m + 1}/${year}${dayEvs.length ? ` • ${dayEvs.length} evento(s)` : ""}</title>
                </line>
            `);

            // Pinos coloridos para eventos do dia (como os pins no mural!)
            if (dayEvs.length > 0) {
                dayEvs.slice(0, 3).forEach((ev, eIdx) => {
                    const pinR = 238 - eIdx * 11;
                    const pp = polarToCartesian(cx, cy, pinR, angle);
                    svgParts.push(`
                        <circle cx="${pp.x.toFixed(1)}" cy="${pp.y.toFixed(1)}" r="${isSel ? 5.2 : 4.2}"
                                fill="${ev.color}" stroke="var(--bg-base)" stroke-width="1.3"
                                class="cal-wheel-pin"
                                onclick="app.selectCalendarDate('${dateKey}')">
                            <title>${d}/${m + 1}: ${esc(ev.title)}</title>
                        </circle>
                    `);
                });
            }

            // Ponteiro destaque do dia selecionado
            if (isSel) {
                const selP = polarToCartesian(cx, cy, 200, angle);
                const selTip = polarToCartesian(cx, cy, 212, angle);
                svgParts.push(`<line x1="${selP.x.toFixed(1)}" y1="${selP.y.toFixed(1)}" x2="${selTip.x.toFixed(1)}" y2="${selTip.y.toFixed(1)}" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" />`);
                svgParts.push(`<circle cx="${selP.x.toFixed(1)}" cy="${selP.y.toFixed(1)}" r="4.5" fill="var(--accent)" />`);
            }
            // Bolinha verde de HOJE
            if (isTod) {
                const todP = polarToCartesian(cx, cy, 252, angle);
                svgParts.push(`<circle cx="${todP.x.toFixed(1)}" cy="${todP.y.toFixed(1)}" r="4" fill="#10b981" stroke="var(--bg-base)" stroke-width="1.2"><title>Hoje (${d}/${m + 1}/${year})</title></circle>`);
            }
        }
        dayCursor += daysInM;
    }

    // 2.5) Metas de 2027 no anel dos trimestres (quando o ano exibido é 2027)
    if (year === 2027 && p27GoalsAll.length > 0) {
        const qBounds = {
            Q1: { startDeg: 6,   endDeg: 84 },
            Q2: { startDeg: 96,  endDeg: 174 },
            Q3: { startDeg: 186, endDeg: 264 },
            Q4: { startDeg: 276, endDeg: 354 }
        };
        Object.entries(qBounds).forEach(([qId, qb]) => {
            const qGoals = p27GoalsAll.filter(g => g.quarter === qId);
            if (qGoals.length === 0) return;
            const step = (qb.endDeg - qb.startDeg) / (qGoals.length + 1);
            qGoals.forEach((g, idx) => {
                const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
                const angle = qb.startDeg + step * (idx + 1);
                const rPin = idx % 2 === 0 ? 156 : 184;
                const pt = polarToCartesian(cx, cy, rPin, angle);
                const isDone = g.status === "done";
                svgParts.push(`
                    <g class="cal-wheel-pin" onclick="app.openPlan27GoalModal('${g.id}')">
                        <circle cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="8.5"
                                fill="${area.color}" fill-opacity="${isDone ? "0.45" : "0.92"}"
                                stroke="var(--bg-base)" stroke-width="1.8" />
                        <text x="${pt.x.toFixed(1)}" y="${pt.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="8.5" style="pointer-events:none;">${isDone ? "✓" : area.icon}</text>
                        <title>🎯 ${qId}: ${esc(g.title)} (${g.progress}%) — clique para editar</title>
                    </g>
                `);
            });
        });
    }

    // 3) Medalhão Central: Ano, Estação, Dia Selecionado e Contagem
    const [sy, sm, sd] = selectedDateKey.split("-").map(Number);
    const selLabel = (sy && sm && sd) ? `${String(sd).padStart(2, "0")} ${monthsPT[sm - 1].slice(0, 3)}` : "--";
    svgParts.push(`
        <g style="pointer-events:none;">
            <text x="${cx}" y="${cy - 34}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--accent-text)" style="letter-spacing:0.12em;">RODA DO ANO</text>
            <text x="${cx}" y="${cy + 2}" text-anchor="middle" font-size="34" font-weight="800" fill="var(--text-main)" class="mono">${year}</text>
            <text x="${cx}" y="${cy + 26}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--text-main)">${esc(selLabel)} • ${getBrazilSeasonLabel(calMonth)}</text>
            <text x="${cx}" y="${cy + 46}" text-anchor="middle" font-size="10.5" fill="var(--text-muted)">${yearEventsCount} evento(s) no ano</text>
        </g>
    `);

    host.innerHTML = `
        <svg viewBox="0 0 600 600" class="cal-wheel-svg" role="img" aria-label="Calendário Circular de ${year}">
            <defs>${defsParts.join("")}</defs>
            ${svgParts.join("")}
        </svg>
    `;

    // 4) Faixa interativa dos dias do mês focado (toque fácil no celular)
    const stripTitle = document.getElementById("calWheelMonthBarTitle");
    if (stripTitle) {
        stripTitle.textContent = `${monthsPT[calMonth]} de ${year}`;
    }
    const strip = document.getElementById("calWheelMonthDaysStrip");
    if (strip) {
        const daysInM = new Date(year, calMonth + 1, 0).getDate();
        let stripHtml = "";
        for (let d = 1; d <= daysInM; d++) {
            const key = `${year}-${String(calMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const evs = eventsByDate.get(key) || [];
            const isSel = key === selectedDateKey;
            const isTod = key === todayKey;
            const dotColor = evs[0]?.color || "";
            stripHtml += `
                <button type="button" onclick="app.selectCalendarDate('${key}')" class="w-8 h-8 rounded-lg text-[11px] mono font-bold flex flex-col items-center justify-center relative transition-all ${isSel ? "btn-primary" : (isTod ? "theme-panel border-2" : "theme-panel border theme-border theme-hover theme-text")}" style="${isTod && !isSel ? "border-color:#10b981;" : ""}">
                    <span>${d}</span>
                    ${dotColor ? `<span class="w-1.5 h-1.5 rounded-full absolute bottom-0.5" style="background:${isSel ? "#fff" : dotColor};"></span>` : ""}
                </button>
            `;
        }
        strip.innerHTML = stripHtml;
    }
}

function renderCalendar() {
    const monthLabel = document.getElementById("calendarMonthLabel");
    const daysGrid = document.getElementById("calendarDaysGrid");
    const wheelW = document.getElementById("calendarWheelWrapper");
    const gridW = document.getElementById("calendarGridWrapper");
    const btnW = document.getElementById("btnCalModeWheel");
    const btnG = document.getElementById("btnCalModeGrid");
    if (!daysGrid) return;

    const isWheel = calendarViewMode === "wheel";
    wheelW?.classList.toggle("hidden", !isWheel);
    gridW?.classList.toggle("hidden", isWheel);
    if (btnW) btnW.className = `px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${isWheel ? "btn-primary" : "btn-ghost"}`;
    if (btnG) btnG.className = `px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${!isWheel ? "btn-primary" : "btn-ghost"}`;

    const monthDate = new Date(calYear, calMonth, 1);
    if (monthLabel) {
        monthLabel.textContent = isWheel
            ? `Roda de ${calYear}`
            : monthDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    }

    const firstDow = monthDate.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayKey = formatDateKey(new Date());
    const personalEvents = state.calendar || [];
    const rpgSessions = getVisibleRpgSessions();

    let html = "";
    for (let i = 0; i < firstDow; i++) html += `<div></div>`;
    for (let day = 1; day <= daysInMonth; day++) {
        const key = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const dayPersonal = personalEvents.filter(e => e.date === key);
        const dayRpg = rpgSessions.filter(s => s.data === key);
        const dayGoals27 = (ensurePlan27State().goals || []).filter(g => g.dueDate === key);
        const isSelected = key === selectedDateKey;
        const isToday = key === todayKey;

        const dots = [
            ...dayPersonal.slice(0, 2).map(e => `<span class="w-1.5 h-1.5 rounded-full" style="background:${e.color || "var(--accent)"};"></span>`),
            ...dayRpg.slice(0, 2).map(() => `<span class="w-1.5 h-1.5 rounded-full bg-sky-400"></span>`),
            ...dayGoals27.slice(0, 2).map(g => `<span class="w-1.5 h-1.5 rounded-full" style="background:${(PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira).color};"></span>`)
        ].join("");

        html += `
            <button onclick="app.selectCalendarDate('${key}')" class="aspect-square p-1 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all ${isSelected ? "btn-primary font-bold" : (isToday ? "theme-sub-card font-bold" : "border-transparent btn-ghost")}" style="${isToday && !isSelected ? "border-color: var(--accent);" : ""}">
                <span class="text-xs leading-none">${day}</span>
                <div class="flex items-center gap-0.5 h-1.5">${dots}</div>
            </button>
        `;
    }
    daysGrid.innerHTML = html;
    if (isWheel) {
        renderCircularCalendarWheel(personalEvents, rpgSessions, todayKey);
    }

    // Painel do dia selecionado
    const [sy, sm, sd] = selectedDateKey.split("-").map(Number);
    const selHeading = document.getElementById("selectedDateHeading");
    if (selHeading && sy && sm && sd) {
        selHeading.textContent = new Date(sy, sm - 1, sd).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
    }

    const p27Goals = ensurePlan27State().goals || [];
    const dayPersonal = personalEvents.filter(e => e.date === selectedDateKey).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    const dayRpg = rpgSessions.filter(s => s.data === selectedDateKey);
    const dayGoals27 = p27Goals.filter(g => g.dueDate === selectedDateKey);
    const dayList = document.getElementById("selectedDayEventsList");
    if (dayList) {
        if (dayPersonal.length === 0 && dayRpg.length === 0 && dayGoals27.length === 0) {
            dayList.innerHTML = `<p class="text-xs theme-muted italic">Nenhum compromisso neste dia.</p>`;
        } else {
            dayList.innerHTML = [
                ...dayGoals27.map(g => {
                    const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
                    return `
                        <div class="theme-sub-card p-2.5 flex items-center justify-between gap-2 cursor-pointer theme-hover" onclick="app.openPlan27GoalModal('${g.id}')" style="border-left: 3px solid ${area.color};">
                            <div class="min-w-0">
                                <div class="text-xs font-bold theme-text truncate">🎯 ${esc(g.title)}</div>
                                <div class="text-[11px] theme-muted">${area.short} • <span class="mono">${g.progress}%</span></div>
                            </div>
                            <span class="tag-pill text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">META 2027</span>
                        </div>
                    `;
                }),
                ...dayRpg.map(s => `
                    <div class="theme-sub-card p-2.5 flex items-center justify-between gap-2" style="border-left: 3px solid #38bdf8;">
                        <div class="min-w-0">
                            <div class="text-xs font-bold theme-text truncate">🎲 ${esc(s.titulo)}</div>
                            <div class="text-[11px] theme-muted mono">${esc(s.hora || "--:--")} • ${esc(s.local || "RPG")}</div>
                        </div>
                        <span class="badge-sky text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">RPG</span>
                    </div>
                `),
                ...dayPersonal.map(e => `
                    <div class="theme-sub-card p-2.5 flex items-start justify-between gap-2" style="border-left: 3px solid ${e.color || "var(--accent)"};">
                        <div class="min-w-0">
                            <div class="text-xs font-bold theme-text">${esc(e.title)}</div>
                            <div class="text-[11px] theme-muted">${e.time ? `<span class="mono">${esc(e.time)}</span>` : "Dia inteiro"}${e.note ? ` • ${esc(e.note)}` : ""}</div>
                        </div>
                        <button onclick="app.deleteCalendarEvent('${e.id}')" class="btn-danger-ghost p-1 text-xs shrink-0">🗑️</button>
                    </div>
                `)
            ].join("");
        }
    }

    // Card de Metas de 2027 no Calendário
    const calP27Card = document.getElementById("calPlan27Card");
    if (calP27Card) {
        const activeQ = calMonth <= 2 ? "Q1" : (calMonth <= 5 ? "Q2" : (calMonth <= 8 ? "Q3" : "Q4"));
        const qGoals = p27Goals.filter(g => g.quarter === activeQ);
        const yearGoals = p27Goals.filter(g => g.quarter === "YEAR");

        if (calYear !== 2027) {
            calP27Card.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <div class="text-xs font-bold theme-text">🎯 Metas de 2027 (${p27Goals.length})</div>
                        <div class="text-[11px] theme-muted">Mude a roda para 2027 para ver suas metas nos trimestres.</div>
                    </div>
                    <button onclick="app.goToCalendar2027()" class="btn-primary px-3 py-1.5 text-xs font-bold shrink-0">Ver 2027 →</button>
                </div>
            `;
        } else {
            const showList = [...qGoals, ...yearGoals];
            calP27Card.innerHTML = `
                <div class="flex items-center justify-between gap-2 border-b theme-border pb-2.5">
                    <div>
                        <h4 class="text-xs font-bold uppercase tracking-wider theme-accent-text">🎯 Metas de 2027 • ${activeQ} + Ano Todo</h4>
                        <p class="text-[10px] theme-muted">${qGoals.length} meta(s) em ${activeQ} • ${yearGoals.length} contínua(s)</p>
                    </div>
                    <button onclick="app.switchModule('plan2027')" class="btn-secondary px-2.5 py-1 text-[11px] font-semibold shrink-0">Abrir 2027</button>
                </div>
                ${showList.length === 0
                    ? `<p class="text-xs theme-muted italic">Nenhuma meta cadastrada para ${activeQ} ainda.</p>`
                    : `<div class="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                        ${showList.map(g => {
                            const area = PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira;
                            return `
                                <button type="button" onclick="app.openPlan27GoalModal('${g.id}')" class="w-full theme-sub-card p-2.5 text-left space-y-1.5 theme-hover" style="border-left: 3px solid ${area.color};">
                                    <div class="flex items-center justify-between gap-2">
                                        <span class="text-xs font-bold theme-text truncate ${g.status === "done" ? "line-through opacity-60" : ""}">${area.icon} ${esc(g.title)}</span>
                                        <span class="mono text-[10px] font-bold theme-muted shrink-0">${g.quarter === "YEAR" ? "♾️" : g.quarter} • ${g.progress}%</span>
                                    </div>
                                    <div class="w-full h-1.5 rounded-full theme-panel overflow-hidden">
                                        <div class="h-full" style="width:${g.progress}%; background:${area.color};"></div>
                                    </div>
                                </button>
                            `;
                        }).join("")}
                    </div>`}
            `;
        }
    }

    // Próximos compromissos
    const upcomingEl = document.getElementById("upcomingEventsList");
    if (upcomingEl) {
        const combined = [
            ...personalEvents.filter(e => e.date >= todayKey).map(e => ({ date: e.date, time: e.time || "", title: e.title, color: e.color || "var(--accent)", badge: "" })),
            ...rpgSessions.filter(s => s.data >= todayKey).map(s => ({ date: s.data, time: s.hora || "", title: `🎲 ${s.titulo}`, color: "#38bdf8", badge: "RPG" })),
            ...p27Goals.filter(g => g.dueDate && g.dueDate >= todayKey && g.status !== "done").map(g => ({ date: g.dueDate, time: "", title: `🎯 ${g.title}`, color: (PLAN27_AREAS[g.area] || PLAN27_AREAS.carreira).color, badge: "2027" }))
        ].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)).slice(0, 8);

        upcomingEl.innerHTML = combined.length === 0
            ? `<p class="text-xs theme-muted italic">Agenda livre nos próximos dias.</p>`
            : combined.map(ev => `
                <button onclick="app.selectCalendarDate('${ev.date}')" class="w-full theme-sub-card px-3 py-2 flex items-center justify-between gap-2 text-left theme-hover" style="border-left: 3px solid ${ev.color};">
                    <div class="min-w-0">
                        <div class="text-xs font-semibold theme-text truncate">${esc(ev.title)}</div>
                        <div class="text-[10px] mono theme-muted">${ev.date.split("-").reverse().join("/")}${ev.time ? ` às ${ev.time}` : ""}</div>
                    </div>
                    ${ev.badge ? `<span class="badge-sky text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0">${ev.badge}</span>` : ""}
                </button>
            `).join("");
    }

    // Board completo das Sessões RPG
    const board = document.getElementById("rpgSessionsBoard");
    const cardsEl = document.getElementById("rpgSessionsCards");
    const cntEl = document.getElementById("rpgSessionsCount");
    if (board && cardsEl) {
        if (rpgSessions.length === 0) {
            board.classList.add("hidden");
        } else {
            board.classList.remove("hidden");
            if (cntEl) cntEl.textContent = String(rpgSessions.length);
            const myUid = state.rtdbConfig?.uid || "jp";
            cardsEl.innerHTML = rpgSessions.map(s => {
                const pres = s.presencas || {};
                const myResp = pres[myUid]?.status || "";
                const vou = [], talvez = [], nao = [];
                Object.values(pres).forEach(p => {
                    if (p.status === "vou") vou.push(p.nome);
                    else if (p.status === "talvez") talvez.push(p.nome);
                    else if (p.status === "nao_vou") nao.push(p.nome);
                });
                const campName = s.campanhaId && rtdbCampaigns[s.campanhaId]?.nome ? rtdbCampaigns[s.campanhaId].nome : "";
                const coms = Object.values(s.comentarios || {}).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
                return `
                    <div class="theme-sub-card p-4 space-y-3 ${s.concluida ? "opacity-60" : ""}" style="border-left: 4px solid ${s.concluida ? "#71717a" : "#38bdf8"};">
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <h5 class="font-bold text-sm theme-text">${esc(s.titulo)}</h5>
                                <div class="text-[11px] mono theme-accent-text">${s.data.split("-").reverse().join("/")} às ${esc(s.hora || "--:--")}</div>
                                ${campName ? `<div class="text-[10px] theme-muted mt-0.5">📁 ${esc(campName)}</div>` : ""}
                            </div>
                            ${s.concluida ? `<span class="badge-emerald text-[10px] font-bold px-2 py-0.5 rounded-full">Arquivada</span>` : ""}
                        </div>
                        ${!s.concluida ? `<div class="badge-amber text-[11px] mono font-bold px-2.5 py-1.5 rounded-lg text-center">${esc(calcRpgCountdown(s.data, s.hora))}</div>` : ""}
                        <div class="grid grid-cols-2 gap-2 text-xs">
                            <div><span class="theme-muted text-[10px] block">LOCAL</span><span class="theme-text">${esc(s.local || "A definir")}</span></div>
                            <div><span class="theme-muted text-[10px] block">COMIDA</span><span class="theme-text">${esc(s.comida || "A definir")}</span></div>
                        </div>
                        ${s.notas ? `<p class="text-xs theme-muted italic">"${esc(s.notas)}"</p>` : ""}
                        <div class="text-[11px] space-y-1 theme-panel p-2.5 rounded-lg border theme-border">
                            <div><strong class="text-emerald-400">Vou:</strong> ${vou.length ? esc(vou.join(", ")) : "Nenhum"}</div>
                            <div><strong class="text-amber-400">Talvez:</strong> ${talvez.length ? esc(talvez.join(", ")) : "Nenhum"}</div>
                            <div><strong class="text-red-400">Não vou:</strong> ${nao.length ? esc(nao.join(", ")) : "Nenhum"}</div>
                        </div>
                        ${!s.concluida ? `
                            <div class="grid grid-cols-3 gap-1.5">
                                <button onclick="app.reactRpgSession('${s.id}', 'vou')" class="py-1.5 rounded-lg text-xs font-bold ${myResp === "vou" ? "bg-emerald-500 text-black" : "badge-emerald"}">VOU</button>
                                <button onclick="app.reactRpgSession('${s.id}', 'talvez')" class="py-1.5 rounded-lg text-xs font-bold ${myResp === "talvez" ? "bg-amber-500 text-black" : "badge-amber"}">TALVEZ</button>
                                <button onclick="app.reactRpgSession('${s.id}', 'nao_vou')" class="py-1.5 rounded-lg text-xs font-bold ${myResp === "nao_vou" ? "bg-red-500 text-white" : "badge-red"}">NÃO VOU</button>
                            </div>
                        ` : ""}
                        <div class="pt-2 border-t theme-border space-y-2">
                            <div class="max-h-24 overflow-y-auto space-y-1">
                                ${coms.length === 0 ? `<p class="text-[11px] theme-muted italic">Sem mensagens ainda.</p>` : coms.map(c => `
                                    <div class="text-[11px]"><strong class="theme-accent-text mono">${esc(c.autorNome)}:</strong> <span class="theme-text">${esc(c.texto)}</span></div>
                                `).join("")}
                            </div>
                            ${!s.concluida ? `
                                <form onsubmit="app.sendRpgComment(event, '${s.id}')" class="flex gap-1.5">
                                    <input type="text" id="rpgCom-${s.id}" placeholder="Mensagem para a equipe..." class="flex-1 input-themed px-2.5 py-1.5 text-xs">
                                    <button type="submit" class="btn-secondary px-3 py-1.5 text-xs font-bold">Enviar</button>
                                </form>
                            ` : ""}
                        </div>
                    </div>
                `;
            }).join("");
        }
    }
}

// Métodos públicos de Módulo 6: Calendário + Agenda RPG
Object.assign(window.app, {
    // --- Módulo 6: Calendário + Agenda RPG ---
    renderCalendar,
    setCalendarViewMode: (mode) => {
        calendarViewMode = mode === "grid" ? "grid" : "wheel";
        renderCalendar();
    },
    shiftCalendarNav: (delta) => {
        if (calendarViewMode === "wheel") {
            calYear += delta;
            renderCalendar();
        } else {
            window.app.shiftCalendarMonth(delta);
        }
    },
    selectCalendarMonthFromWheel: (monthIdx) => {
        calMonth = Math.max(0, Math.min(11, parseInt(monthIdx, 10) || 0));
        const [sy, sm, sd] = selectedDateKey.split("-").map(Number);
        const maxDay = new Date(calYear, calMonth + 1, 0).getDate();
        const keepDay = Math.min(maxDay, sd || 1);
        selectedDateKey = `${calYear}-${String(calMonth + 1).padStart(2, "0")}-${String(keepDay).padStart(2, "0")}`;
        renderCalendar();
    },
    shiftCalendarMonth: (delta) => {
        calMonth += delta;
        if (calMonth < 0) { calMonth = 11; calYear--; }
        if (calMonth > 11) { calMonth = 0; calYear++; }
        renderCalendar();
    },
    goToCalendar2027: () => {
        calYear = 2027;
        if (!selectedDateKey.startsWith("2027-")) {
            calMonth = 0;
            selectedDateKey = "2027-01-01";
        }
        renderCalendar();
    },
    jumpToCalendarDate: (dateKey) => {
        if (!dateKey) return;
        window.app.switchModule("calendar");
        window.app.selectCalendarDate(dateKey);
    },
    goToToday: () => {
        const d = new Date();
        calYear = d.getFullYear();
        calMonth = d.getMonth();
        selectedDateKey = formatDateKey(d);
        renderCalendar();
    },
    selectCalendarDate: (dateKey) => {
        selectedDateKey = dateKey;
        const [y, m] = dateKey.split("-").map(Number);
        if (y && m) { calYear = y; calMonth = m - 1; }
        renderCalendar();
    },
    saveQuickCalendarEvent: (e) => {
        e.preventDefault();
        const title = document.getElementById("quickEvTitle").value.trim();
        const time = document.getElementById("quickEvTime").value;
        const color = document.getElementById("quickEvColor").value;
        const note = document.getElementById("quickEvNote").value.trim();
        if (!title) return;
        state.calendar.push({ id: uid(), date: selectedDateKey, time, title, color, note });
        commitUserMutation("Novo compromisso");
        e.target.reset();
        renderCalendar();
    },
    deleteCalendarEvent: (id) => {
        state.calendar = state.calendar.filter(ev => ev.id !== id);
        commitUserMutation("Excluir compromisso");
        renderCalendar();
    },
    openRtdbModal: () => {
        document.getElementById("rtdbUrlInput").value = state.rtdbConfig?.databaseURL || "";
        document.getElementById("rtdbUidInput").value = state.rtdbConfig?.uid || "jp";
        document.getElementById("rtdbShowAllInput").checked = state.rtdbConfig?.showAllSessions !== false;
        document.getElementById("rtdbListenCmdInput").checked = Boolean(state.rtdbConfig?.listenDialCmd);
        document.getElementById("rtdbBridgeModal").classList.remove("hidden");
    },
    saveRtdbConfig: (e) => {
        e.preventDefault();
        state.rtdbConfig = {
            databaseURL: document.getElementById("rtdbUrlInput").value.trim() || DEFAULT_RTDB_URL,
            uid: document.getElementById("rtdbUidInput").value.trim() || "jp",
            showAllSessions: document.getElementById("rtdbShowAllInput").checked,
            listenDialCmd: document.getElementById("rtdbListenCmdInput").checked
        };
        savePermanentRtdbLocal(state.rtdbConfig);
        commitUserMutation("Configurar Ponte RTDB Permanente");
        document.getElementById("rtdbBridgeModal").classList.add("hidden");
        connectArquivistaRtdb(true);
    },
    disconnectRtdb: () => {
        state.rtdbConfig.databaseURL = "";
        savePermanentRtdbLocal(state.rtdbConfig);
        commitUserMutation("Desconectar Ponte RTDB");
        document.getElementById("rtdbBridgeModal").classList.add("hidden");
        connectArquivistaRtdb(false);
        showToast("Ponte RTDB desconectada.", "info");
    },
    reactRpgSession: async (sessionId, status) => {
        if (!rtdb || !rtdbSdk) return;
        const myUid = state.rtdbConfig?.uid || "jp";
        const nome = myUid.split("_")[0].toUpperCase();
        try {
            await rtdbSdk.set(rtdbSdk.ref(rtdb, `sessoes_rpg/${sessionId}/presencas/${myUid}`), {
                nome, status, horaResposta: Date.now()
            });
            showToast("Presença atualizada na agenda RPG!", "success");
        } catch {
            showToast("Sem permissão para votar nesta sessão.", "error");
        }
    },
    sendRpgComment: async (e, sessionId) => {
        e.preventDefault();
        if (!rtdb || !rtdbSdk) return;
        const inp = document.getElementById(`rpgCom-${sessionId}`);
        const texto = (inp?.value || "").trim();
        if (!texto) return;
        const myUid = state.rtdbConfig?.uid || "jp";
        const autorNome = myUid.split("_")[0].toUpperCase();
        try {
            await rtdbSdk.set(rtdbSdk.ref(rtdb, `sessoes_rpg/${sessionId}/comentarios/msg_${Date.now()}`), {
                autorUid: myUid, autorNome, texto, timestamp: Date.now()
            });
            inp.value = "";
        } catch {
            showToast("Erro ao enviar mensagem para a equipe.", "error");
        }
    }
});
