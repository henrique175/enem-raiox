(() => {
  const D = window.ENEM_DATA;
  const DB = window.ENEM_DB;

  let root = null;
  let timerInterval = null;
  let saveTimer = null;
  let deferredInstallPrompt = null;
  let wakeLockSentinel = null;

  function createSimulation(title = "Diagnóstico #1 — ENEM 2024 Azul") {
    return {
      id: "sim_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      title,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      config: {
        mode: "modular",
        language: "ingles",
        editionId: "enem2024_azul",
        customEditionName: "",
        customAnswers: {},
        targetCourse: "",
        weeklyHours: 20,
        targets: { LC: 680, CH: 720, CN: 720, MT: 800, RED: 900 }
      },
      activeSessionId: "LC",
      focusQ: 1,
      timers: {},
      checkpoints: {},
      responses: {}, // qNum: { ans, conf, extraTime, flagged }
      reviews: {},   // qNum: { cause, diff, topic, note }
      essay: {
        theme: D.editions.enem2024_azul.essayTheme,
        notes: "",
        scores: { C1: 0, C2: 0, C3: 0, C4: 0 },
        c5: { agente: false, acao: false, meio: false, efeito: false, detalhamento: false },
        timer: { elapsedSec: 0, running: false, startedAt: null, totalSec: 75 * 60 }
      }
    };
  }

  function createDefaultRoot() {
    const first = createSimulation();
    return {
      theme: "dark",
      soundOn: true,
      viewMode: window.innerWidth <= 768 ? "focus" : "list",
      activeTab: "setup",
      activeSimId: first.id,
      simulations: [first]
    };
  }

  function sim() {
    const found = root.simulations.find(s => s.id === root.activeSimId);
    if (found) return found;
    root.activeSimId = root.simulations[0].id;
    return root.simulations[0];
  }

  function scheduleSave() {
    const s = sim();
    s.updatedAt = new Date().toISOString();
    const ind = document.getElementById("saveIndicator");
    if (ind) ind.textContent = "Salvando...";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      await DB.save(root);
      if (ind) ind.textContent = "✓ Salvo";
    }, 180);
  }

  // ==================== PWA & SERVICE WORKER ====================
  function initPWA() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    window.addEventListener("beforeinstallprompt", e => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const btn = document.getElementById("btnInstallPwa");
      if (btn) btn.hidden = false;
    });

    const installBtn = document.getElementById("btnInstallPwa");
    if (installBtn) {
      installBtn.addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.hidden = true;
      });
    }

    // Dica para iOS Safari (não dispara beforeinstallprompt)
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (isIos && !isStandalone) {
      const hint = document.getElementById("iosInstallHint");
      if (hint) hint.hidden = false;
    }
  }

  async function toggleWakeLock() {
    const btn = document.getElementById("btnWakeLock");
    if (!("wakeLock" in navigator)) {
      alert("Seu navegador não suporta manter a tela ligada automaticamente.");
      return;
    }
    if (wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
      btn.classList.remove("active-toggle");
      return;
    }
    try {
      wakeLockSentinel = await navigator.wakeLock.request("screen");
      btn.classList.add("active-toggle");
      wakeLockSentinel.addEventListener("release", () => {
        wakeLockSentinel = null;
        btn.classList.remove("active-toggle");
      });
    } catch {}
  }

  // ==================== SESSÕES & GABARITO ====================
  function getSessions(targetSim = sim()) {
    if (targetSim.config.mode === "real") {
      return [
        { id: "DAY1", label: "1º Dia (LC+CH)", start: 1, end: 90, minutes: 330 },
        { id: "DAY2", label: "2º Dia (CN+MT)", start: 91, end: 180, minutes: 300 }
      ];
    }
    return D.areas.map(a => ({
      id: a.id,
      label: `${a.short} (Q${a.start}–${a.end})`,
      start: a.start,
      end: a.end,
      minutes: a.modularMinutes
    }));
  }

  function getAreaForQuestion(qNum) {
    return D.areas.find(a => qNum >= a.start && qNum <= a.end) || D.areas[0];
  }

  function getOfficialAnswer(qNum, targetSim = sim()) {
    if (targetSim.config.editionId === "custom") {
      return targetSim.config.customAnswers[qNum] || null;
    }
    const ed = D.editions[targetSim.config.editionId] || D.editions.enem2024_azul;
    if (qNum >= 1 && qNum <= 5) {
      return ed.languages[targetSim.config.language]?.[qNum] || null;
    }
    return ed.answers[qNum] || null;
  }

  function evaluateQuestion(qNum, targetSim = sim()) {
    const resp = targetSim.responses[qNum];
    const official = getOfficialAnswer(qNum, targetSim);
    if (!resp || !resp.ans) return { status: "blank", label: "Em branco", official, resp };
    if (!official) return { status: "nokey", label: "Sem gabarito", official: "?", resp };
    if (official === "ANULADA") return { status: "annulled", label: "Anulada (INEP)", official, resp };
    if (resp.ans === official) {
      if (resp.conf === "X") return { status: "fpo", label: "Falso Positivo (Chute X)", official, resp };
      return { status: "correct", label: "Acerto Real", official, resp };
    }
    if (resp.conf === "C") return { status: "alert", label: "Alerta! Errou com Certeza (C)", official, resp };
    return { status: "wrong", label: "Erro", official, resp };
  }

  // ==================== CRONÔMETRO ====================
  function ensureTimer(sessionId, minutes) {
    const s = sim();
    if (!s.timers[sessionId]) {
      s.timers[sessionId] = {
        elapsedSec: 0, running: false, startedAt: null,
        totalSec: minutes * 60, extraMode: false, alertsFired: {}
      };
    }
    return s.timers[sessionId];
  }

  function getCurrentElapsed(t) {
    if (!t.running || !t.startedAt) return t.elapsedSec;
    return t.elapsedSec + Math.floor((Date.now() - t.startedAt) / 1000);
  }

  function formatHMS(totalSec) {
    const neg = totalSec < 0;
    const abs = Math.abs(Math.floor(totalSec));
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    const s = abs % 60;
    const pad = n => String(n).padStart(2, "0");
    return `${neg ? "+" : ""}${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  function notifyUser(freq = 880, dur = 240) {
    if (!root.soundOn) return;
    if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, dur);
    } catch {}
  }

  function tickTimers() {
    if (!root) return;
    const s = sim();
    const sessions = getSessions(s);
    const cur = sessions.find(x => x.id === s.activeSessionId) || sessions[0];
    if (cur) {
      const t = ensureTimer(cur.id, cur.minutes);
      const elapsed = getCurrentElapsed(t);
      const remaining = t.totalSec - elapsed;
      if (t.running) {
        if (remaining <= 1800 && remaining > 1795 && !t.alertsFired.m30) {
          t.alertsFired.m30 = true; notifyUser(660, 260); scheduleSave();
        }
        if (remaining <= 600 && remaining > 595 && !t.alertsFired.m10) {
          t.alertsFired.m10 = true; notifyUser(880, 300); scheduleSave();
        }
        if (remaining <= 0 && !t.extraMode) {
          t.extraMode = true; notifyUser(520, 450); scheduleSave();
        }
      }
      renderTimerBar(cur, t, elapsed, remaining);
    }

    const et = s.essay.timer;
    const eRem = et.totalSec - getCurrentElapsed(et);
    const eEl = document.getElementById("essayClock");
    if (eEl) {
      eEl.textContent = formatHMS(eRem);
      eEl.style.color = eRem <= 0 ? "var(--danger)" : eRem <= 600 ? "var(--warning)" : "";
    }
  }

  function renderTimerBar(session, t, elapsed, remaining) {
    const bar = document.getElementById("globalTimerBar");
    bar.hidden = root.activeTab !== "exam";
    document.getElementById("timerSessionLabel").textContent = session.label;
    document.getElementById("timerClock").textContent = formatHMS(remaining);

    const pill = document.getElementById("timerModePill");
    if (remaining <= 0) {
      pill.textContent = "Extra (TMP)"; pill.className = "timer-mode-pill danger";
    } else if (remaining <= 600) {
      pill.textContent = "≤ 10 min"; pill.className = "timer-mode-pill warning";
    } else if (t.running) {
      pill.textContent = "Rodando"; pill.className = "timer-mode-pill";
    } else {
      pill.textContent = elapsed > 0 ? "Pausado" : "Pronto"; pill.className = "timer-mode-pill";
    }

    const pct = Math.min(100, Math.round((elapsed / t.totalSec) * 100));
    document.getElementById("timerProgressFill").style.width = `${pct}%`;
    document.getElementById("btnTimerToggle").textContent = t.running ? "⏸" : "▶";
    document.getElementById("extraTimeBanner").hidden = !(remaining <= 0 || t.extraMode);
  }

  // ==================== NAVEGAÇÃO ====================
  function switchTab(tabId) {
    root.activeTab = tabId;
    scheduleSave();
    document.querySelectorAll(".tab, .bnav-btn").forEach(el => {
      el.classList.toggle("active", el.dataset.tab === tabId);
    });
    document.querySelectorAll(".panel").forEach(el => {
      el.classList.toggle("active", el.id === `tab-${tabId}`);
    });
    if (tabId === "setup") renderSetupTab();
    if (tabId === "exam") renderExamTab();
    if (tabId === "essay") renderEssayTab();
    if (tabId === "review") renderReviewTab();
    if (tabId === "dashboard") renderDashboardTab();
    tickTimers();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==================== ABA 1: SETUP & SIMULADOS ====================
  function getSimQuickSummary(targetSim) {
    let answered = 0, realHits = 0;
    for (let q = 1; q <= 180; q++) {
      const ev = evaluateQuestion(q, targetSim);
      if (ev.status !== "blank") answered++;
      if (ev.status === "correct") realHits++;
    }
    return { answered, realHits };
  }

  function renderSetupTab() {
    const s = sim();
    document.getElementById("activeSimLabel").textContent = s.title;

    // Lista de simulados salvos
    const simsEl = document.getElementById("simsList");
    simsEl.innerHTML = root.simulations.map(item => {
      const sum = getSimQuickSummary(item);
      const isAct = item.id === s.id;
      const dateStr = new Date(item.createdAt).toLocaleDateString("pt-BR");
      return `
        <div class="sim-item ${isAct ? "active" : ""}" data-sim="${item.id}">
          <div class="sim-item-top">
            <span class="sim-item-title">${escapeHtml(item.title)}</span>
            ${isAct ? `<span class="badge badge-blue">Ativo</span>` : ""}
          </div>
          <div class="sim-item-meta">${dateStr} • ${sum.answered}/180 resp. • ${sum.realHits} acertos reais</div>
          <div class="sim-item-actions">
            <span class="muted" style="margin:0;font-size:11px;">${item.config.mode === "real" ? "2 Dias" : "Modular"}</span>
            ${root.simulations.length > 1 ? `<button class="btn btn-danger-ghost btn-sm btn-del-sim" data-del="${item.id}">Excluir</button>` : ""}
          </div>
        </div>
      `;
    }).join("");

    simsEl.querySelectorAll(".sim-item").forEach(card => {
      card.addEventListener("click", e => {
        if (e.target.closest(".btn-del-sim")) return;
        root.activeSimId = card.dataset.sim;
        scheduleSave();
        renderSetupTab();
        tickTimers();
      });
    });

    simsEl.querySelectorAll(".btn-del-sim").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        if (!confirm("Excluir este simulado do histórico?")) return;
        root.simulations = root.simulations.filter(x => x.id !== btn.dataset.del);
        if (root.activeSimId === btn.dataset.del) root.activeSimId = root.simulations[0].id;
        scheduleSave();
        renderSetupTab();
      });
    });

    document.getElementById("inputSimTitle").value = s.title;
    document.getElementById("selectMode").value = s.config.mode;
    document.getElementById("selectLanguage").value = s.config.language;
    document.getElementById("selectEdition").value = s.config.editionId;
    document.getElementById("inputTargetCourse").value = s.config.targetCourse;
    document.getElementById("inputWeeklyHours").value = s.config.weeklyHours;
    document.getElementById("targetLC").value = s.config.targets.LC;
    document.getElementById("targetCH").value = s.config.targets.CH;
    document.getElementById("targetCN").value = s.config.targets.CN;
    document.getElementById("targetMT").value = s.config.targets.MT;
    document.getElementById("targetRED").value = s.config.targets.RED;

    const isCustom = s.config.editionId === "custom";
    document.getElementById("editionInfoBox").hidden = isCustom;
    document.getElementById("customKeyBox").hidden = !isCustom;
    document.getElementById("customEditionName").value = s.config.customEditionName || "";
    const countCustom = Object.keys(s.config.customAnswers || {}).length;
    document.getElementById("customKeyStatus").textContent = countCustom ? `${countCustom} questões.` : "";
  }

  // ==================== ABA 2: PROVA (MODO FOCO + MODO LISTA) ====================
  function setAnswer(q, ans, curSession) {
    const s = sim();
    const curResp = s.responses[q] || {};
    const t = ensureTimer(curSession.id, curSession.minutes);
    const isExtra = t.extraMode || getCurrentElapsed(t) > t.totalSec;
    if (curResp.ans === ans) {
      delete curResp.ans;
    } else {
      curResp.ans = ans;
      if (isExtra) curResp.extraTime = true;
    }
    s.responses[q] = curResp;
    recordCheckpointIfNeeded(curSession, t);
    scheduleSave();
  }

  function setConfidence(q, conf) {
    const s = sim();
    const curResp = s.responses[q] || {};
    curResp.conf = curResp.conf === conf ? undefined : conf;
    s.responses[q] = curResp;
    scheduleSave();
  }

  function toggleFlag(q) {
    const s = sim();
    const curResp = s.responses[q] || {};
    curResp.flagged = !curResp.flagged;
    s.responses[q] = curResp;
    scheduleSave();
  }

  function recordCheckpointIfNeeded(session, timer) {
    const s = sim();
    let answered = 0;
    for (let q = session.start; q <= session.end; q++) {
      if (s.responses[q]?.ans) answered++;
    }
    if (!s.checkpoints[session.id]) s.checkpoints[session.id] = {};
    const cp = s.checkpoints[session.id];
    const elapsed = getCurrentElapsed(timer);
    if (elapsed <= 0) return;
    [15, 30, 45, 60, 75, 90].forEach(mark => {
      if (answered >= mark && !cp[mark]) cp[mark] = elapsed;
    });
  }

  function renderExamTab() {
    const s = sim();
    const sessions = getSessions(s);
    if (!sessions.some(x => x.id === s.activeSessionId)) s.activeSessionId = sessions[0].id;
    const cur = sessions.find(x => x.id === s.activeSessionId);
    ensureTimer(cur.id, cur.minutes);

    // Garante que focusQ esteja dentro da sessão atual
    if (!s.focusQ || s.focusQ < cur.start || s.focusQ > cur.end) {
      s.focusQ = cur.start;
    }

    // Pills de sessão
    const pillsEl = document.getElementById("sessionPills");
    pillsEl.innerHTML = sessions.map(x => {
      let ansCount = 0;
      for (let q = x.start; q <= x.end; q++) if (s.responses[q]?.ans) ansCount++;
      return `<button class="session-pill ${x.id === cur.id ? "active" : ""}" data-session="${x.id}">
        ${x.label} • ${ansCount}/${x.end - x.start + 1}
      </button>`;
    }).join("");

    pillsEl.querySelectorAll(".session-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        s.activeSessionId = btn.dataset.session;
        const nextSess = sessions.find(x => x.id === s.activeSessionId);
        s.focusQ = nextSess.start;
        scheduleSave();
        renderExamTab();
        tickTimers();
      });
    });

    // Toggle Modo Foco vs Lista
    document.querySelectorAll("#viewModeToggle .seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === root.viewMode);
    });

    // Stats strip
    let answered = 0, cCount = 0, dCount = 0, xCount = 0, flagCount = 0;
    const total = cur.end - cur.start + 1;
    for (let q = cur.start; q <= cur.end; q++) {
      const r = s.responses[q];
      if (r?.ans) answered++;
      if (r?.conf === "C") cCount++;
      if (r?.conf === "D") dCount++;
      if (r?.conf === "X") xCount++;
      if (r?.flagged) flagCount++;
    }
    document.getElementById("examStatsStrip").innerHTML = `
      <div class="stat-chip"><div class="label">Resp.</div><div class="value">${answered}/${total}</div></div>
      <div class="stat-chip"><div class="label">Certeza</div><div class="value" style="color:var(--success)">${cCount}</div></div>
      <div class="stat-chip"><div class="label">Dúvida</div><div class="value" style="color:var(--warning)">${dCount}</div></div>
      <div class="stat-chip"><div class="label">Chute</div><div class="value" style="color:var(--danger)">${xCount}</div></div>
      <div class="stat-chip"><div class="label">⚑ Rev.</div><div class="value">${flagCount}</div></div>
    `;

    // Lista filtrada de números de questões
    const filter = document.getElementById("filterQuestions").value;
    const qList = [];
    for (let q = cur.start; q <= cur.end; q++) {
      const r = s.responses[q] || {};
      if (filter === "blank" && r.ans) continue;
      if (filter === "flagged" && !r.flagged) continue;
      if (filter === "D" && r.conf !== "D") continue;
      if (filter === "X" && r.conf !== "X") continue;
      qList.push(q);
    }

    const focusEl = document.getElementById("focusContainer");
    const listEl = document.getElementById("answerSheet");

    if (root.viewMode === "focus") {
      focusEl.hidden = false;
      listEl.hidden = true;
      renderFocusView(focusEl, cur, qList);
    } else {
      focusEl.hidden = true;
      listEl.hidden = false;
      renderListView(listEl, cur, qList);
    }
  }

  function renderFocusView(container, cur, qList) {
    const s = sim();
    if (!qList.length) {
      container.innerHTML = `<div class="empty-state">Nenhuma questão corresponde a este filtro.</div>`;
      return;
    }
    if (!qList.includes(s.focusQ)) s.focusQ = qList[0];
    const q = s.focusQ;
    const r = s.responses[q] || {};
    const idx = qList.indexOf(q);
    const area = getAreaForQuestion(q);

    const optsHtml = ["A", "B", "C", "D", "E"].map(letter =>
      `<button class="focus-opt-btn ${r.ans === letter ? "selected" : ""}" data-ans="${letter}">${letter}</button>`
    ).join("");

    const confHtml = [
      { id: "C", label: "C • Certeza" },
      { id: "D", label: "D • Dúvida" },
      { id: "X", label: "X • Chute" }
    ].map(c =>
      `<button class="focus-conf-btn conf-${c.id} ${r.conf === c.id ? "selected" : ""}" data-conf="${c.id}">${c.label}</button>`
    ).join("");

    const dotsHtml = qList.map(num => {
      const rr = s.responses[num] || {};
      const cls = [
        "mini-dot",
        rr.ans ? "answered" : "",
        rr.flagged ? "flagged" : "",
        num === q ? "current" : ""
      ].join(" ");
      return `<button class="${cls}" data-jump="${num}">${num}</button>`;
    }).join("");

    container.innerHTML = `
      <div class="focus-card">
        <div class="focus-header">
          <div>
            <div class="focus-qnum">Questão ${q}</div>
            <span class="muted" style="margin:0;color:${area.color}">${area.name} ${r.extraTime ? "• Tempo Extra" : ""}</span>
          </div>
          <button class="btn btn-ghost btn-sm ${r.flagged ? "active-toggle" : ""}" id="btnFocusFlag">
            ${r.flagged ? "⚑ Marcada" : "⚐ Revisar"}
          </button>
        </div>

        <div class="focus-options">${optsHtml}</div>

        <div class="focus-conf-label">Nível de Certeza (detecta Falsos Positivos):</div>
        <div class="focus-conf">${confHtml}</div>

        <div class="focus-nav">
          <button class="btn btn-ghost" id="btnFocusPrev" ${idx <= 0 ? "disabled" : ""}>← Anterior</button>
          <button class="btn btn-primary" id="btnFocusNext" ${idx >= qList.length - 1 ? "disabled" : ""}>Próxima →</button>
        </div>

        <div class="focus-mini-map">${dotsHtml}</div>
      </div>
    `;

    container.querySelectorAll(".focus-opt-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        setAnswer(q, btn.dataset.ans, cur);
        renderExamTab();
      });
    });

    container.querySelectorAll(".focus-conf-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        setConfidence(q, btn.dataset.conf);
        // Se já marcou alternativa e agora marcou confiança, avança suavemente para a próxima
        if (s.responses[q]?.ans && s.responses[q]?.conf && idx < qList.length - 1) {
          s.focusQ = qList[idx + 1];
        }
        renderExamTab();
      });
    });

    document.getElementById("btnFocusFlag").addEventListener("click", () => {
      toggleFlag(q);
      renderExamTab();
    });
    document.getElementById("btnFocusPrev").addEventListener("click", () => {
      if (idx > 0) { s.focusQ = qList[idx - 1]; scheduleSave(); renderExamTab(); }
    });
    document.getElementById("btnFocusNext").addEventListener("click", () => {
      if (idx < qList.length - 1) { s.focusQ = qList[idx + 1]; scheduleSave(); renderExamTab(); }
    });
    container.querySelectorAll(".mini-dot").forEach(btn => {
      btn.addEventListener("click", () => {
        s.focusQ = Number(btn.dataset.jump);
        scheduleSave();
        renderExamTab();
      });
    });
  }

  function renderListView(container, cur, qList) {
    const s = sim();
    if (!qList.length) {
      container.innerHTML = `<div class="empty-state">Nenhuma questão corresponde a este filtro.</div>`;
      return;
    }
    container.innerHTML = qList.map(q => {
      const r = s.responses[q] || {};
      const opts = ["A", "B", "C", "D", "E"].map(l =>
        `<button class="opt-btn ${r.ans === l ? "selected" : ""}" data-q="${q}" data-ans="${l}">${l}</button>`
      ).join("");
      const confs = ["C", "D", "X"].map(c =>
        `<button class="conf-btn conf-${c} ${r.conf === c ? "selected" : ""}" data-q="${q}" data-conf="${c}">${c}</button>`
      ).join("");
      return `
        <div class="q-row ${r.extraTime ? "extra-time" : ""}">
          <span class="q-num">Q${String(q).padStart(2, "0")}${r.flagged ? "⚑" : ""}</span>
          <div class="q-options">${opts}</div>
          <div class="q-divider"></div>
          <div class="q-conf">${confs}</div>
        </div>
      `;
    }).join("");

    container.querySelectorAll(".opt-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        setAnswer(Number(btn.dataset.q), btn.dataset.ans, cur);
        renderExamTab();
      });
    });
    container.querySelectorAll(".conf-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        setConfidence(Number(btn.dataset.q), btn.dataset.conf);
        renderExamTab();
      });
    });
  }

  // ==================== ABA 3: REDAÇÃO ====================
  function getEssayTotal(targetSim = sim()) {
    const sc = targetSim.essay.scores;
    const c5Count = Object.values(targetSim.essay.c5).filter(Boolean).length;
    return (sc.C1 || 0) + (sc.C2 || 0) + (sc.C3 || 0) + (sc.C4 || 0) + c5Count * 40;
  }

  function renderEssayTab() {
    const s = sim();
    document.getElementById("inputEssayTheme").value = s.essay.theme || "";
    document.getElementById("inputEssayNotes").value = s.essay.notes || "";

    const listEl = document.getElementById("essayCompetenciesList");
    listEl.innerHTML = D.essayCompetencies.map(comp => {
      const val = s.essay.scores[comp.id] || 0;
      const pills = [0, 40, 80, 120, 160, 200].map(v =>
        `<button class="score-pill ${val === v ? "selected" : ""}" data-comp="${comp.id}" data-val="${v}">${v}</button>`
      ).join("");
      return `
        <div class="comp-card">
          <div class="comp-card-top">
            <strong>${comp.title}</strong>
            <div class="score-pills">${pills}</div>
          </div>
          <small class="muted">${comp.guide}</small>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll(".score-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        s.essay.scores[btn.dataset.comp] = Number(btn.dataset.val);
        scheduleSave();
        renderEssayTab();
      });
    });

    const c5El = document.getElementById("essayC5Checklist");
    c5El.innerHTML = D.essayC5Elements.map(item => `
      <label class="check-item">
        <input type="checkbox" data-c5="${item.id}" ${s.essay.c5[item.id] ? "checked" : ""} />
        <span>${item.label}</span>
      </label>
    `).join("");

    c5El.querySelectorAll("input[type=checkbox]").forEach(chk => {
      chk.addEventListener("change", () => {
        s.essay.c5[chk.dataset.c5] = chk.checked;
        scheduleSave();
        renderEssayTab();
      });
    });

    const c5Score = Object.values(s.essay.c5).filter(Boolean).length * 40;
    document.getElementById("c5ScoreBadge").textContent = `${c5Score} pts`;
    document.getElementById("essayTotalScore").textContent = `${getEssayTotal(s)} / 1000`;
    const et = s.essay.timer;
    document.getElementById("btnEssayTimerToggle").textContent = et.running ? "⏸ Pausar" : et.elapsedSec > 0 ? "▶ Retomar" : "▶ Iniciar";
  }

  // ==================== ABA 4: CONFERÊNCIA & ERROS ====================
  function renderReviewTab() {
    const s = sim();
    const areaFilter = document.getElementById("reviewAreaFilter").value;
    const statusFilter = document.getElementById("reviewStatusFilter").value;

    let totalResp = 0, correctReal = 0, fpoCount = 0, wrongCount = 0, classifiedCount = 0;
    const items = [];

    for (let q = 1; q <= 180; q++) {
      const area = getAreaForQuestion(q);
      if (areaFilter !== "ALL" && area.id !== areaFilter) continue;
      const ev = evaluateQuestion(q, s);
      if (ev.status === "blank") continue;

      totalResp++;
      if (ev.status === "correct") correctReal++;
      if (ev.status === "fpo") fpoCount++;
      if (ev.status === "alert" || ev.status === "wrong") wrongCount++;

      const actionable = ev.status === "wrong" || ev.status === "alert" || ev.status === "fpo";
      if (actionable && s.reviews[q]?.cause) classifiedCount++;

      if (statusFilter === "actionable" && !actionable) continue;
      if (statusFilter === "wrong" && ev.status !== "wrong" && ev.status !== "alert") continue;
      if (statusFilter === "fpo" && ev.status !== "fpo") continue;
      if (statusFilter === "alert" && ev.status !== "alert") continue;
      items.push({ q, area, ev });
    }

    document.getElementById("reviewSummaryStrip").innerHTML = `
      <div class="stat-chip"><div class="label">Resp.</div><div class="value">${totalResp}</div></div>
      <div class="stat-chip"><div class="label">Reais</div><div class="value" style="color:var(--success)">${correctReal}</div></div>
      <div class="stat-chip"><div class="label">FPO (X)</div><div class="value" style="color:var(--warning)">${fpoCount}</div></div>
      <div class="stat-chip"><div class="label">Erros</div><div class="value" style="color:var(--danger)">${wrongCount}</div></div>
      <div class="stat-chip"><div class="label">Classif.</div><div class="value">${classifiedCount}/${wrongCount + fpoCount}</div></div>
    `;

    const listEl = document.getElementById("reviewList");
    if (!items.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhuma questão neste filtro. Responda na aba <strong>Prova</strong> primeiro.</div>`;
      return;
    }

    const badgeMap = { correct: "badge-green", fpo: "badge-amber", alert: "badge-red", wrong: "badge-red", annulled: "badge-gray", nokey: "badge-gray" };

    listEl.innerHTML = items.map(({ q, area, ev }) => {
      const rev = s.reviews[q] || {};
      const defaultCause = rev.cause || (ev.status === "fpo" ? "FPO" : ev.resp.extraTime ? "TMP" : "");
      if (!rev.cause && defaultCause) s.reviews[q] = { ...rev, cause: defaultCause };

      const causeOpts = [`<option value="">-- Causa Raiz --</option>`].concat(
        D.errorCauses.map(c => `<option value="${c.id}" ${defaultCause === c.id ? "selected" : ""}>${c.label}</option>`)
      ).join("");

      const diffOpts = `
        <option value="">-- Dificuldade TRI --</option>
        <option value="F" ${rev.diff === "F" ? "selected" : ""}>Fácil (Emergência TRI)</option>
        <option value="M" ${rev.diff === "M" ? "selected" : ""}>Média</option>
        <option value="D" ${rev.diff === "D" ? "selected" : ""}>Difícil</option>
      `;

      const topicOpts = [`<option value="">-- Assunto / Tema --</option>`].concat(
        area.topics.map(t => `<option value="${t}" ${rev.topic === t ? "selected" : ""}>${t}</option>`)
      ).join("");

      const showControls = ev.status !== "correct" && ev.status !== "annulled";
      return `
        <div class="review-card status-${ev.status}">
          <div class="review-card-top">
            <div>
              <strong>Q${q}</strong> • <span style="color:${area.color}">${area.short}</span>
              <span class="badge ${badgeMap[ev.status]}">${ev.label}</span>
              ${ev.resp.extraTime ? `<span class="badge badge-amber">Tempo Extra</span>` : ""}
            </div>
            <div class="muted" style="margin:0;">
              Sua: <strong>${ev.resp.ans}</strong> (${ev.resp.conf || "-"}) | Oficial: <strong style="color:var(--success)">${ev.official}</strong>
            </div>
          </div>
          ${showControls ? `
            <div class="review-controls">
              <select class="rev-cause" data-q="${q}">${causeOpts}</select>
              <select class="rev-diff" data-q="${q}">${diffOpts}</select>
              <select class="rev-topic" data-q="${q}">${topicOpts}</select>
              <input type="text" class="rev-note" data-q="${q}" placeholder="Por que errei / distrator?" value="${escapeHtml(rev.note || "")}" />
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    scheduleSave();

    listEl.querySelectorAll(".rev-cause").forEach(el => el.addEventListener("change", () => updateReview(el.dataset.q, "cause", el.value)));
    listEl.querySelectorAll(".rev-diff").forEach(el => el.addEventListener("change", () => updateReview(el.dataset.q, "diff", el.value)));
    listEl.querySelectorAll(".rev-topic").forEach(el => el.addEventListener("change", () => updateReview(el.dataset.q, "topic", el.value)));
    listEl.querySelectorAll(".rev-note").forEach(el => el.addEventListener("input", () => updateReview(el.dataset.q, "note", el.value)));
  }

  function updateReview(qNum, field, val) {
    const s = sim();
    if (!s.reviews[qNum]) s.reviews[qNum] = {};
    s.reviews[qNum][field] = val;
    scheduleSave();
  }

  // ==================== ABA 5: DIAGNÓSTICO AVANÇADO ====================
  function computeAreaStats(targetSim = sim()) {
    return D.areas.map(area => {
      let answered = 0, rawHits = 0, realHits = 0, fpo = 0, alertWrong = 0, wrong = 0, certTotal = 0, certHits = 0;
      for (let q = area.start; q <= area.end; q++) {
        const ev = evaluateQuestion(q, targetSim);
        if (ev.status === "blank") continue;
        answered++;
        if (ev.resp.conf === "C") {
          certTotal++;
          if (ev.status === "correct") certHits++;
        }
        if (ev.status === "correct") { rawHits++; realHits++; }
        else if (ev.status === "fpo") { rawHits++; fpo++; }
        else if (ev.status === "alert") { alertWrong++; wrong++; }
        else if (ev.status === "wrong") { wrong++; }
      }
      const triReal = D.estimateTRI(area.id, realHits);
      const level = D.classifyLevel(realHits);
      const target = targetSim.config.targets[area.id] || 700;
      const gap = Math.max(0, target - triReal.mid);
      return { area, answered, rawHits, realHits, fpo, alertWrong, wrong, certTotal, certHits, triReal, level, target, gap };
    });
  }

  function renderDashboardTab() {
    const s = sim();
    const stats = computeAreaStats(s);
    const essayScore = getEssayTotal(s);

    document.getElementById("diagHeaderSub").textContent = `${s.title} • Atualizado em ${new Date(s.updatedAt).toLocaleDateString("pt-BR")}`;

    const totalAnswered = stats.reduce((a, b) => a + b.answered, 0);
    const totalRaw = stats.reduce((a, b) => a + b.rawHits, 0);
    const totalReal = stats.reduce((a, b) => a + b.realHits, 0);
    const totalFpo = stats.reduce((a, b) => a + b.fpo, 0);
    const totalAlert = stats.reduce((a, b) => a + b.alertWrong, 0);
    const totalCert = stats.reduce((a, b) => a + b.certTotal, 0);
    const totalCertHits = stats.reduce((a, b) => a + b.certHits, 0);
    const certAcc = totalCert ? Math.round((totalCertHits / totalCert) * 100) : 0;

    const activeScores = stats.filter(x => x.answered > 0).map(x => x.triReal.mid);
    if (essayScore > 0) activeScores.push(essayScore);
    const avgScore = activeScores.length ? Math.round(activeScores.reduce((a, b) => a + b, 0) / activeScores.length) : 0;

    // 1. Diagnóstico Prescritivo Automático
    const causeCounts = { LAC: 0, INT: 0, OPE: 0, TMP: 0, FPO: 0 };
    const topicCounts = {};
    for (let q = 1; q <= 180; q++) {
      const ev = evaluateQuestion(q, s);
      if (ev.status === "wrong" || ev.status === "alert" || ev.status === "fpo") {
        const rev = s.reviews[q] || {};
        const c = rev.cause || (ev.status === "fpo" ? "FPO" : null);
        if (c && causeCounts[c] !== undefined) causeCounts[c]++;
        if (rev.topic && rev.topic !== "Outro") {
          const key = `${getAreaForQuestion(q).short}: ${rev.topic}`;
          topicCounts[key] = (topicCounts[key] || 0) + 1;
        }
      }
    }

    const insights = [];
    if (totalAnswered === 0 && essayScore === 0) {
      insights.push("Responda pelo menos um bloco na aba <strong>Prova</strong> para receber seu diagnóstico personalizado.");
    } else {
      const answeredAreas = stats.filter(x => x.answered > 0).sort((a, b) => b.gap - a.gap);
      if (answeredAreas.length) {
        const worst = answeredAreas[0];
        insights.push(`<strong>Maior prioridade atual: ${worst.area.name}</strong> (${worst.level.name}, gap de <strong>-${worst.gap} pts</strong> para sua meta de ${worst.target}).`);
      }
      if (totalFpo >= 3) {
        insights.push(`<strong>Atenção aos Falsos Positivos:</strong> você acertou <strong>${totalFpo} questões no chute (X)</strong>. Sua pontuação bruta parece maior, mas esses temas precisam entrar na revisão.`);
      }
      if (totalAlert >= 3) {
        insights.push(`<strong>Alerta de Falsa Confiança:</strong> você errou <strong>${totalAlert} questões marcadas com Certeza (C)</strong> — revise esses itens para corrigir vícios de interpretação ou conceitos trocados.`);
      }
      const topCause = Object.entries(causeCounts).sort((a, b) => b[1] - a[1])[0];
      if (topCause && topCause[1] > 0) {
        const mapMsg = {
          LAC: "Sua maior perda hoje é <strong>Lacuna de Conteúdo (LAC)</strong>: priorize teoria objetiva dos temas mais cobrados + listas básicas.",
          INT: "Sua maior perda é <strong>Interpretação / Distratores (INT)</strong>: você conhece a matéria, mas está caindo no comando/pegadinha. Treine ler o comando antes do texto.",
          OPE: "Sua maior perda é <strong>Erro Operacional/Atenção (OPE)</strong>: pontos fáceis perdidos por conta/leitura. Adote dupla checagem antes de marcar.",
          TMP: "Sua maior perda é <strong>Tempo/Fadiga (TMP)</strong>: adote a estratégia de 2 passadas (faça as fáceis/curtas primeiro e pule as longas).",
          FPO: "Alto índice de <strong>chutes (FPO)</strong>: reforce a base dos assuntos de maior incidência para ganhar segurança real."
        };
        insights.push(mapMsg[topCause[0]]);
      }
      if (essayScore > 0 && essayScore < (s.config.targets.RED || 900)) {
        const c5Pts = Object.values(s.essay.c5).filter(Boolean).length * 40;
        if (c5Pts < 200) insights.push(`<strong>Ganho rápido na Redação:</strong> sua C5 está em <strong>${c5Pts}/200</strong>. Completar os 5 elementos da proposta de intervenção é o jeito mais rápido de ganhar +${200 - c5Pts} pontos.`);
      }
    }

    document.getElementById("prescriptiveInsights").innerHTML = `
      <h3 style="margin:0;">🩺 Diagnóstico Automático do seu Desempenho</h3>
      <ul class="insight-list">${insights.map(i => `<li>${i}</li>`).join("")}</ul>
    `;

    // 2. KPIs
    document.getElementById("dashboardKpis").innerHTML = `
      <div class="kpi-card">
        <div class="label">Média Estimada (Real)</div>
        <div class="value" style="color:var(--primary)">${avgScore || "—"}</div>
        <div class="sub">${s.config.targetCourse ? `Meta: ${escapeHtml(s.config.targetCourse)}` : "TRI real sem chutes"}</div>
      </div>
      <div class="kpi-card">
        <div class="label">Acertos Reais</div>
        <div class="value">${totalReal} <span style="font-size:14px;color:var(--muted)">(${totalRaw} brutos)</span></div>
        <div class="sub">${totalAnswered} respondidas</div>
      </div>
      <div class="kpi-card">
        <div class="label">Falsos Positivos (X)</div>
        <div class="value" style="color:var(--warning)">${totalFpo}</div>
        <div class="sub">Chutes que mascaram lacuna</div>
      </div>
      <div class="kpi-card">
        <div class="label">Precisão na Certeza (C)</div>
        <div class="value" style="color:${certAcc >= 80 ? "var(--success)" : "var(--warning)"}">${totalCert ? certAcc + "%" : "—"}</div>
        <div class="sub">${totalCertHits}/${totalCert} com Certeza</div>
      </div>
    `;

    // 3. Cards por Área + Redação
    const areaCards = stats.map(st => {
      const pct = Math.min(100, Math.round((st.triReal.mid / st.target) * 100));
      return `
        <div class="area-card" style="border-top-color:${st.area.color}">
          <div class="card-header-row" style="margin-bottom:4px;">
            <h4>${st.area.short}</h4>
            <span class="badge ${st.answered ? st.level.badgeClass : "badge-gray"}">${st.answered ? st.level.name : "Pendente"}</span>
          </div>
          <div class="area-score-big">${st.answered ? `${st.triReal.min}–${st.triReal.max}` : "—"}</div>
          <div class="muted" style="margin-bottom:8px;">
            Reais: <strong>${st.realHits}/45</strong> (FPO: ${st.fpo}) • Meta: <strong>${st.target}</strong>
          </div>
          <div class="bar-track" style="margin-bottom:8px;">
            <div class="bar-fill" style="width:${st.answered ? pct : 0}%; background:${st.area.color}"></div>
          </div>
          <small class="muted">${st.answered ? st.level.focus : "Responda esta área na aba Prova."}</small>
        </div>
      `;
    });

    const redTarget = s.config.targets.RED || 900;
    const redGap = Math.max(0, redTarget - essayScore);
    const c5Pts = Object.values(s.essay.c5).filter(Boolean).length * 40;
    areaCards.push(`
      <div class="area-card" style="border-top-color:#f472b6">
        <div class="card-header-row" style="margin-bottom:4px;">
          <h4>Redação</h4>
          <span class="badge ${essayScore ? "badge-blue" : "badge-gray"}">${essayScore ? `${essayScore} pts` : "Pendente"}</span>
        </div>
        <div class="area-score-big">${essayScore || "—"} <span style="font-size:13px;color:var(--muted)">/ 1000</span></div>
        <div class="muted" style="margin-bottom:8px;">C1:${s.essay.scores.C1} • C2:${s.essay.scores.C2} • C3:${s.essay.scores.C3} • C4:${s.essay.scores.C4} • C5:${c5Pts}</div>
        <div class="bar-track" style="margin-bottom:8px;">
          <div class="bar-fill" style="width:${Math.min(100, Math.round((essayScore / redTarget) * 100))}%; background:#f472b6"></div>
        </div>
        <small class="muted">${essayScore ? `Meta: ${redTarget} (Gap: -${redGap} pts)` : "Avalie na aba Redação."}</small>
      </div>
    `);
    document.getElementById("dashboardAreas").innerHTML = areaCards.join("");

    // 4. Top Assuntos que mais tiraram pontos
    const sortedTopics = Object.entries(topicCounts).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const maxTopic = sortedTopics[0]?.[1] || 1;
    document.getElementById("topTopicsChart").innerHTML = !sortedTopics.length
      ? `<div class="empty-state">Selecione o <strong>Assunto</strong> dos seus erros na aba <strong>Erros</strong> para ver o ranking.</div>`
      : sortedTopics.map(([name, cnt]) => `
          <div class="bar-row">
            <div class="bar-row-top"><span>${escapeHtml(name)}</span><strong>${cnt} erro(s)</strong></div>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.round((cnt / maxTopic) * 100)}%; background:var(--danger)"></div></div>
          </div>
        `).join("");

    // 5. Causas de Erro
    const totalCauses = Object.values(causeCounts).reduce((a, b) => a + b, 0);
    const maxCause = Math.max(1, ...Object.values(causeCounts));
    document.getElementById("causesChart").innerHTML = !totalCauses
      ? `<div class="empty-state">Classifique as causas na aba <strong>Erros</strong>.</div>`
      : D.errorCauses.map(c => {
          const cnt = causeCounts[c.id];
          const pct = Math.round((cnt / totalCauses) * 100);
          return `
            <div class="bar-row">
              <div class="bar-row-top"><span><strong>${c.id}</strong> — ${c.label.split("—")[1]}</span><span><strong>${cnt}</strong> (${pct}%)</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.round((cnt / maxCause) * 100)}%"></div></div>
            </div>
          `;
        }).join("");

    // 6. Plano Semanal
    const weeklyHours = Number(s.config.weeklyHours) || 20;
    document.getElementById("weeklyPlanSubtitle").textContent = `${weeklyHours}h/semana distribuídas por gap × peso TRI.`;
    const planItems = stats.map(st => ({
      name: st.area.short, color: st.area.color,
      weight: (st.answered ? Math.max(30, st.gap) : 80) * st.area.triWeight
    }));
    planItems.push({ name: "Redação", color: "#f472b6", weight: (essayScore ? Math.max(40, redGap) : 120) * 1.3 });
    const sumW = planItems.reduce((a, b) => a + b.weight, 0);
    document.getElementById("weeklyPlanChart").innerHTML = planItems.map(item => {
      const hrs = Math.max(1, Math.round((item.weight / sumW) * weeklyHours * 2) / 2);
      const pct = Math.round((hrs / weeklyHours) * 100);
      return `
        <div class="bar-row">
          <div class="bar-row-top"><span><strong>${item.name}</strong></span><span><strong>${hrs}h/sem</strong> (${pct}%)</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, pct * 2.2)}%; background:${item.color}"></div></div>
        </div>
      `;
    }).join("");

    // 7. Evolução entre Simulados
    const evoEl = document.getElementById("evolutionChart");
    if (root.simulations.length < 2) {
      evoEl.innerHTML = `<div class="empty-state">Quando você criar um 2º simulado (ex.: daqui a 30 dias), sua curva de evolução aparecerá aqui automaticamente.</div>`;
    } else {
      evoEl.innerHTML = root.simulations.map(item => {
        const stList = computeAreaStats(item);
        const scs = stList.filter(x => x.answered > 0).map(x => x.triReal.mid);
        const red = getEssayTotal(item);
        if (red > 0) scs.push(red);
        const avg = scs.length ? Math.round(scs.reduce((a, b) => a + b, 0) / scs.length) : 0;
        const pct = Math.min(100, Math.round((avg / 900) * 100));
        return `
          <div class="bar-row">
            <div class="bar-row-top"><span>${escapeHtml(item.title)}</span><strong>${avg || "—"} pts</strong></div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%; background:var(--purple)"></div></div>
          </div>
        `;
      }).join("");
    }

    // 8. 4 Ondas
    const waves = { w1: [], w2: [], w3: [], w4: [] };
    for (let q = 1; q <= 180; q++) {
      const ev = evaluateQuestion(q, s);
      if (ev.status !== "wrong" && ev.status !== "alert" && ev.status !== "fpo") continue;
      const rev = s.reviews[q] || {};
      const label = `Q${q} (${getAreaForQuestion(q).short}) — ${rev.topic || "Sem tema"} [${rev.cause || "?"}]`;
      if (rev.diff === "F") waves.w1.push(label);
      else if (rev.diff === "M" && (rev.cause === "INT" || rev.cause === "OPE")) waves.w2.push(label);
      else if (rev.diff === "D") waves.w4.push(label);
      else waves.w3.push(label);
    }
    const waveDefs = [
      { key: "w1", title: "Onda 1 — Urgência TRI (Fáceis)", badge: "badge-red" },
      { key: "w2", title: "Onda 2 — Ganho Rápido (INT/OPE)", badge: "badge-amber" },
      { key: "w3", title: "Onda 3 — Construção (LAC/FPO)", badge: "badge-blue" },
      { key: "w4", title: "Onda 4 — Teto (Difíceis)", badge: "badge-green" }
    ];
    document.getElementById("wavesGrid").innerHTML = waveDefs.map(w => {
      const arr = waves[w.key];
      return `
        <div class="wave-card">
          <div class="card-header-row" style="margin-bottom:4px;"><h4>${w.title}</h4><span class="badge ${w.badge}">${arr.length}</span></div>
          ${arr.length
            ? `<ul class="wave-list">${arr.slice(0, 7).map(x => `<li>${escapeHtml(x)}</li>`).join("")}${arr.length > 7 ? `<li><em>+ ${arr.length - 7}...</em></li>` : ""}</ul>`
            : `<p class="muted" style="margin:4px 0 0;">Nenhum item.</p>`}
        </div>
      `;
    }).join("");

    // 9. Ritmo / Tempo
    const sessions = getSessions(s);
    const rows = sessions.map(sess => {
      const t = s.timers[sess.id];
      const elapsed = t ? getCurrentElapsed(t) : 0;
      let ans = 0;
      for (let q = sess.start; q <= sess.end; q++) if (s.responses[q]?.ans) ans++;
      const mpq = ans && elapsed ? (elapsed / 60 / ans).toFixed(2) : "—";
      const cp = s.checkpoints[sess.id] || {};
      const cpStr = Object.keys(cp).length ? Object.entries(cp).map(([k, v]) => `Q${k}:${Math.round(v / 60)}m`).join(" • ") : "—";
      return `<tr><td><strong>${sess.label}</strong></td><td>${formatHMS(elapsed)}</td><td>${ans}/${sess.end - sess.start + 1}</td><td>${mpq !== "—" ? mpq + " min/q" : "—"}</td><td>${cpStr}</td></tr>`;
    }).join("");
    document.getElementById("timingReport").innerHTML = `
      <table class="timing-table">
        <thead><tr><th>Bloco</th><th>Tempo</th><th>Resp.</th><th>Ritmo</th><th>Checkpoints</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  // ==================== EXPORTAÇÃO & PARSER ====================
  function buildMarkdownReport() {
    const s = sim();
    const stats = computeAreaStats(s);
    const lines = [
      `# Diagnóstico ENEM Raio-X — ${s.title}`,
      `Data: ${new Date().toLocaleDateString("pt-BR")} | Carga: ${s.config.weeklyHours}h/sem`,
      ``,
      `| Área | Reais | Brutos | FPO | TRI Estimada | Nível |`,
      `| :--- | :---: | :---: | :---: | :---: | :--- |`
    ];
    stats.forEach(st => lines.push(`| ${st.area.short} | ${st.realHits}/45 | ${st.rawHits}/45 | ${st.fpo} | ${st.triReal.min}–${st.triReal.max} | ${st.level.name} |`));
    lines.push(`| **Redação** | **${getEssayTotal(s)}/1000** | — | — | ${getEssayTotal(s)} | Meta ${s.config.targets.RED} |`);
    return lines.join("\n");
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }

  function parseCustomKey(text) {
    const result = {};
    const pairRegex = /(\d{1,3})\s*[:.\-\)]?\s*(ANULADA|\*|[A-Ea-e])\b/g;
    let match, found = 0;
    while ((match = pairRegex.exec(text)) !== null) {
      const q = Number(match[1]);
      if (q >= 1 && q <= 180) {
        result[q] = match[2].toUpperCase() === "*" ? "ANULADA" : match[2].toUpperCase();
        found++;
      }
    }
    if (found >= 5) return result;
    const tokens = text.toUpperCase().match(/ANULADA|\*|[A-E]/g) || [];
    tokens.slice(0, 180).forEach((tok, idx) => { result[idx + 1] = tok === "*" ? "ANULADA" : tok; });
    return result;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  // ==================== EVENTOS ====================
  function bindEvents() {
    document.querySelectorAll(".tab, .bnav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.getElementById("btnTheme").addEventListener("click", () => {
      root.theme = root.theme === "dark" ? "light" : "dark";
      document.body.classList.toggle("light", root.theme === "light");
      scheduleSave();
    });

    document.getElementById("btnExportJson").addEventListener("click", async () => {
      const usePass = confirm("Deseja proteger este backup com SENHA (Criptografia AES-256)?\n\nOK = Criptografado com senha (mais seguro)\nCancelar = JSON normal");
      const dateTag = new Date().toISOString().slice(0, 10);
      if (usePass) {
        const pwd = prompt("Crie uma senha para proteger o backup (guarde-a bem, não há recuperação):");
        if (!pwd || pwd.length < 4) {
          alert("Senha muito curta (mínimo 4 caracteres). Exportação cancelada.");
          return;
        }
        try {
          const encrypted = await DB.encryptBackup(root, pwd);
          downloadFile(`enem-raiox-seguro-${dateTag}.json`, JSON.stringify(encrypted, null, 2), "application/json");
          return;
        } catch (err) {
          alert("Falha ao criptografar: " + err.message);
          return;
        }
      }
      downloadFile(`enem-raiox-backup-${dateTag}.json`, JSON.stringify(root, null, 2), "application/json");
    });

    document.getElementById("inputImportJson").addEventListener("change", e => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        alert("Arquivo muito grande (limite 5MB).");
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(reader.result);
          let validated = null;
          if (parsed && parsed.format === "ENEM_RAIOX_ENCRYPTED_V1") {
            const pwd = prompt("Este backup está criptografado (AES-256). Digite a senha:");
            if (!pwd) return;
            try {
              validated = await DB.decryptBackup(parsed, pwd);
            } catch {
              alert("Senha incorreta ou arquivo corrompido.");
              return;
            }
          } else {
            validated = DB.validateImportedRoot(parsed);
          }

          if (validated) {
            root = { ...createDefaultRoot(), ...validated };
            scheduleSave();
            initUI();
            alert("Backup restaurado e validado com sucesso!");
          } else {
            alert("Formato de backup inválido ou corrompido.");
          }
        } catch { alert("Arquivo JSON inválido."); }
      };
      reader.readAsText(file);
    });

    document.getElementById("btnNewSim").addEventListener("click", () => {
      const n = root.simulations.length + 1;
      const title = prompt("Nome do novo simulado:", `Diagnóstico #${n} — ${new Date().toLocaleDateString("pt-BR")}`);
      if (!title) return;
      const newSim = createSimulation(title.trim());
      // Copia metas do simulado atual para agilizar
      newSim.config.targets = { ...sim().config.targets };
      newSim.config.targetCourse = sim().config.targetCourse;
      newSim.config.weeklyHours = sim().config.weeklyHours;
      root.simulations.push(newSim);
      root.activeSimId = newSim.id;
      scheduleSave();
      renderSetupTab();
    });

    document.getElementById("inputSimTitle").addEventListener("input", e => {
      sim().title = e.target.value || "Simulado";
      document.getElementById("activeSimLabel").textContent = sim().title;
      scheduleSave();
    });
    document.getElementById("selectMode").addEventListener("change", e => { sim().config.mode = e.target.value; scheduleSave(); });
    document.getElementById("selectLanguage").addEventListener("change", e => { sim().config.language = e.target.value; scheduleSave(); });
    document.getElementById("selectEdition").addEventListener("change", e => { sim().config.editionId = e.target.value; scheduleSave(); renderSetupTab(); });
    document.getElementById("btnParseCustomKey").addEventListener("click", () => {
      const parsed = parseCustomKey(document.getElementById("customKeyText").value);
      const cnt = Object.keys(parsed).length;
      if (!cnt) { document.getElementById("customKeyStatus").textContent = "Nenhuma letra encontrada."; return; }
      sim().config.customEditionName = document.getElementById("customEditionName").value.trim() || "Prova Personalizada";
      sim().config.customAnswers = parsed;
      scheduleSave();
      document.getElementById("customKeyStatus").textContent = `✓ ${cnt} questões carregadas!`;
    });

    document.getElementById("inputTargetCourse").addEventListener("input", e => { sim().config.targetCourse = e.target.value; scheduleSave(); });
    document.getElementById("inputWeeklyHours").addEventListener("input", e => { sim().config.weeklyHours = Number(e.target.value) || 20; scheduleSave(); });
    ["LC", "CH", "CN", "MT", "RED"].forEach(k => {
      document.getElementById(`target${k}`).addEventListener("input", e => { sim().config.targets[k] = Number(e.target.value) || 700; scheduleSave(); });
    });

    document.getElementById("btnGoToExam").addEventListener("click", () => switchTab("exam"));
    document.getElementById("btnFinishSession").addEventListener("click", () => switchTab("review"));

    // Modo Foco vs Lista
    document.querySelectorAll("#viewModeToggle .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        root.viewMode = btn.dataset.view;
        scheduleSave();
        renderExamTab();
      });
    });
    document.getElementById("filterQuestions").addEventListener("change", renderExamTab);

    // Cronômetro
    document.getElementById("btnTimerToggle").addEventListener("click", () => {
      const s = sim();
      const sessions = getSessions(s);
      const cur = sessions.find(x => x.id === s.activeSessionId) || sessions[0];
      const t = ensureTimer(cur.id, cur.minutes);
      if (t.running) { t.elapsedSec = getCurrentElapsed(t); t.running = false; t.startedAt = null; }
      else { t.running = true; t.startedAt = Date.now(); }
      scheduleSave();
      tickTimers();
    });

    document.getElementById("btnTimerReset").addEventListener("click", () => {
      if (!confirm("Reiniciar o cronômetro deste bloco?")) return;
      const s = sim();
      const sessions = getSessions(s);
      const cur = sessions.find(x => x.id === s.activeSessionId) || sessions[0];
      s.timers[cur.id] = { elapsedSec: 0, running: false, startedAt: null, totalSec: cur.minutes * 60, extraMode: false, alertsFired: {} };
      s.checkpoints[cur.id] = {};
      scheduleSave();
      tickTimers();
    });

    document.getElementById("btnWakeLock").addEventListener("click", toggleWakeLock);
    document.getElementById("btnToggleSound").addEventListener("click", e => {
      root.soundOn = !root.soundOn;
      e.target.textContent = root.soundOn ? "🔔" : "🔕";
      scheduleSave();
    });

    // Redação
    document.getElementById("inputEssayTheme").addEventListener("input", e => { sim().essay.theme = e.target.value; scheduleSave(); });
    document.getElementById("inputEssayNotes").addEventListener("input", e => { sim().essay.notes = e.target.value; scheduleSave(); });
    document.getElementById("btnEssayTimerToggle").addEventListener("click", () => {
      const et = sim().essay.timer;
      if (et.running) { et.elapsedSec = getCurrentElapsed(et); et.running = false; et.startedAt = null; }
      else { et.running = true; et.startedAt = Date.now(); }
      scheduleSave();
      renderEssayTab();
      tickTimers();
    });
    document.getElementById("btnEssayTimerReset").addEventListener("click", () => {
      sim().essay.timer = { elapsedSec: 0, running: false, startedAt: null, totalSec: 75 * 60 };
      scheduleSave();
      renderEssayTab();
      tickTimers();
    });

    // Erros
    document.getElementById("reviewAreaFilter").addEventListener("change", renderReviewTab);
    document.getElementById("reviewStatusFilter").addEventListener("change", renderReviewTab);

    // Dashboard
    document.getElementById("btnExportMarkdown").addEventListener("click", () => downloadFile("diagnostico-enem.md", buildMarkdownReport(), "text/markdown"));
    document.getElementById("btnPrintPdf").addEventListener("click", () => window.print());
    document.getElementById("btnShareReport").addEventListener("click", async () => {
      const text = buildMarkdownReport();
      if (navigator.share) {
        try { await navigator.share({ title: `ENEM Raio-X — ${sim().title}`, text }); return; } catch {}
      }
      await navigator.clipboard?.writeText(text);
      alert("Resumo copiado para a área de transferência! Cole no WhatsApp ou Bloco de Notas.");
    });
  }

  function initUI() {
    document.body.classList.toggle("light", root.theme === "light");
    document.getElementById("btnToggleSound").textContent = root.soundOn ? "🔔" : "🔕";
    renderSetupTab();
    switchTab(root.activeTab || "setup");
    if (!timerInterval) timerInterval = setInterval(tickTimers, 1000);
    tickTimers();
  }

  async function boot() {
    initPWA();
    const loaded = await DB.load();
    if (!loaded) {
      root = createDefaultRoot();
      await DB.save(root);
    } else if (loaded._migratedV1) {
      const v1 = loaded._migratedV1;
      root = createDefaultRoot();
      root.theme = v1.theme || "dark";
      root.soundOn = v1.soundOn !== false;
      Object.assign(root.simulations[0], {
        config: { ...root.simulations[0].config, ...(v1.config || {}) },
        timers: v1.timers || {},
        checkpoints: v1.checkpoints || {},
        responses: v1.responses || {},
        reviews: v1.reviews || {},
        essay: { ...root.simulations[0].essay, ...(v1.essay || {}) }
      });
      await DB.save(root);
    } else {
      root = { ...createDefaultRoot(), ...loaded };
      if (!root.simulations || !root.simulations.length) root.simulations = [createSimulation()];
    }
    bindEvents();
    initUI();
  }

  boot();
})();
