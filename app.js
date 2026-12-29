(() => {
  const D = window.ENEM_DATA;
  const DB = window.ENEM_DB;

  let root = null;
  let timerInterval = null;
  let saveTimer = null;
  let deferredInstallPrompt = null;
  let wakeLockSentinel = null;

  // Cache em memória dos bancos de questões baixados: { api_2023: { year, byKey: { "1_ingles": q, "6": q, ... } } }
  const loadedBanks = {};
  const loadingBanks = {};

  const LOCAL_EDITIONS = {
    local_2026: {
      year: 2026,
      url: "./banks/enem2026.json",
      name: "ENEM 2026 — Prova Completa na Tela (Oficial INEP • Offline)",
      sourceLabel: "Cadernos Oficiais INEP (1º Dia Caderno 1 Azul / 2º Dia Caderno 7 Azul, Q159 anulada)",
      hasSpanish: true,
      essayTheme: "A valorização do Sistema Único de Saúde (SUS) como direito universal"
    },
    local_2025: {
      year: 2025,
      url: "./banks/enem2025.json",
      name: "ENEM 2025 — Prova Completa na Tela (Oficial INEP • Offline)",
      sourceLabel: "Cadernos Oficiais INEP (1º Dia Caderno 3 Branco / 2º Dia Caderno 8 Verde, Q132/Q135/Q168 anuladas)",
      hasSpanish: true,
      essayTheme: "Perspectivas acerca do envelhecimento na sociedade brasileira"
    },
    local_2024: {
      year: 2024,
      url: "./banks/enem2024.json",
      name: "ENEM 2024 — Prova Completa na Tela (Embutida Offline)",
      sourceLabel: "banco local embutido (dataset aberto maritaca-ai/enem — não oficial INEP)",
      hasSpanish: false,
      essayTheme: D.editions.enem2024_azul.essayTheme
    }
  };

  const API_EDITIONS = {
    api_2023: { year: 2023, name: "ENEM 2023 — Prova Completa (via api.enem.dev)", essayTheme: "Desafios para o enfrentamento da invisibilidade do trabalho de cuidado realizado pela mulher no Brasil" },
    api_2022: { year: 2022, name: "ENEM 2022 — Prova Completa (via api.enem.dev)", essayTheme: "Desafios para a valorização de comunidades e povos tradicionais no Brasil" },
    api_2021: { year: 2021, name: "ENEM 2021 — Prova Completa (via api.enem.dev)", essayTheme: "Invisibilidade e registro civil: garantia de acesso à cidadania no Brasil" },
    api_2020: { year: 2020, name: "ENEM 2020 — Prova Completa (via api.enem.dev)", essayTheme: "O estigma associado às doenças mentais na sociedade brasileira" }
  };

  function isLocalEdition(editionId) {
    return Boolean(LOCAL_EDITIONS[editionId]);
  }

  function isApiEdition(editionId) {
    return Boolean(API_EDITIONS[editionId]);
  }

  function isMixedEdition(editionId) {
    return editionId === "mixed_all";
  }

  function hasQuestionBank(editionId) {
    return isLocalEdition(editionId) || isApiEdition(editionId) || isMixedEdition(editionId);
  }

  function getAreaRanges(targetSim = sim()) {
    if (isMixedEdition(targetSim.config.editionId)) {
      const perArea = Number(targetSim.mixedDeck?.perArea || targetSim.config.mixedConfig?.perArea || 45);
      return D.areas.map((a, idx) => ({
        ...a,
        start: idx * perArea + 1,
        end: (idx + 1) * perArea,
        count: perArea,
        modularMinutes: Math.round(perArea * 3)
      }));
    }
    return D.areas.map(a => ({ ...a, count: a.end - a.start + 1 }));
  }

  function getTotalQuestions(targetSim = sim()) {
    return getAreaRanges(targetSim).reduce((sum, a) => sum + a.count, 0);
  }

  // ==================== TEMA CLARO / ESCURO (VINCULADO IMEDIATAMENTE) ====================
  function applyTheme(theme) {
    const isLight = theme === "light";
    document.body.classList.toggle("light", isLight);
    try { localStorage.setItem("enem_raiox_theme", isLight ? "light" : "dark"); } catch {}
    const btn = document.getElementById("btnTheme");
    if (btn) {
      btn.textContent = isLight ? "🌙 Escuro" : "☀ Claro";
      btn.title = isLight ? "Mudar para modo escuro" : "Mudar para modo claro";
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", isLight ? "#ffffff" : "#0b1120");
  }

  function initThemeImmediate() {
    let saved = "dark";
    try { saved = localStorage.getItem("enem_raiox_theme") || "dark"; } catch {}
    applyTheme(saved);
    const btn = document.getElementById("btnTheme");
    if (btn && !btn.dataset.themeBound) {
      btn.dataset.themeBound = "1";
      btn.addEventListener("click", () => {
        const next = document.body.classList.contains("light") ? "dark" : "light";
        applyTheme(next);
        if (root) {
          root.theme = next;
          scheduleSave();
        }
      });
    }
  }
  initThemeImmediate();

  function createSimulation(title = "Diagnóstico #1 — ENEM 2026 Completo", editionId = "local_2026") {
    const theme = LOCAL_EDITIONS[editionId]?.essayTheme || API_EDITIONS[editionId]?.essayTheme || D.editions.enem2024_azul.essayTheme;
    return {
      id: "sim_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      title,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      config: {
        mode: "modular",
        language: "ingles",
        editionId,
        mixedConfig: {
          perArea: 45,
          sources: ["local_2026", "local_2025", "local_2024"],
          avoidRepeated: true
        },
        customEditionName: "",
        customAnswers: {},
        customBankId: null,
        targetCourse: "",
        weeklyHours: 20,
        targets: { LC: 680, CH: 720, CN: 720, MT: 800, RED: 900 }
      },
      mixedDeck: null,
      activeSessionId: "LC",
      focusQ: 1,
      timers: {},
      checkpoints: {},
      responses: {},
      reviews: {},
      essay: {
        theme,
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
      viewMode: "focus",
      activeTab: "planner",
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
    root._syncUpdatedAt = Date.now();
    const ind = document.getElementById("saveIndicator");
    if (ind) ind.textContent = "Salvando...";
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      await DB.save(root);
      if (ind) ind.textContent = "✓ Salvo";
      if (window.ENEM_SYNC) window.ENEM_SYNC.scheduleAutoPush();
    }, 180);
  }

  // ==================== CARREGADOR DE QUESTÕES (LOCAL EMBUTIDO + API.ENEM.DEV + CUSTOM) ====================
  async function ensureQuestionBank(editionId, onProgress) {
    if (isLocalEdition(editionId)) {
      if (loadedBanks[editionId]) return loadedBanks[editionId];
      const cached = await DB.loadQuestionBank(editionId);
      if (cached && cached.byKey && Object.keys(cached.byKey).length >= 170) {
        loadedBanks[editionId] = cached;
        return cached;
      }
      if (onProgress) onProgress(`Carregando ${LOCAL_EDITIONS[editionId].name}...`);
      const res = await fetch(LOCAL_EDITIONS[editionId].url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bankObj = await res.json();
      loadedBanks[editionId] = bankObj;
      await DB.saveQuestionBank(editionId, bankObj);
      return bankObj;
    }

    if (!isApiEdition(editionId)) return null;
    if (loadedBanks[editionId]) return loadedBanks[editionId];

    // 1. Tenta carregar do cache offline local (IndexedDB)
    const cached = await DB.loadQuestionBank(editionId);
    if (cached && cached.byKey && Object.keys(cached.byKey).length >= 170) {
      loadedBanks[editionId] = cached;
      return cached;
    }

    if (loadingBanks[editionId]) return loadingBanks[editionId];

    const year = API_EDITIONS[editionId].year;
    loadingBanks[editionId] = (async () => {
      const byKey = {};
      let offset = 0;
      const limit = 50;
      let total = 185;
      let hasMore = true;

      while (hasMore && offset < 250) {
        if (onProgress) onProgress(`Baixando ENEM ${year} via api.enem.dev (${Math.min(offset, total)}/${total})...`);
        const res = await fetch(`https://api.enem.dev/v1/exams/${year}/questions?limit=${limit}&offset=${offset}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        total = data.metadata?.total || total;
        const qs = data.questions || [];
        qs.forEach(q => {
          const idx = Number(q.index);
          if (!idx) return;
          const cleanQ = {
            index: idx,
            title: q.title || `Questão ${idx} — ENEM ${year}`,
            discipline: q.discipline || "",
            language: q.language || null,
            context: q.context || "",
            files: Array.isArray(q.files) ? q.files : [],
            alternativesIntroduction: q.alternativesIntroduction || "",
            correctAlternative: q.correctAlternative || "ANULADA",
            alternatives: Array.isArray(q.alternatives)
              ? q.alternatives.map(a => ({ letter: a.letter, text: a.text || "", file: a.file || null }))
              : []
          };
          if (idx >= 1 && idx <= 5 && cleanQ.language) {
            byKey[`${idx}_${cleanQ.language}`] = cleanQ;
          } else {
            byKey[String(idx)] = cleanQ;
          }
        });
        hasMore = Boolean(data.metadata?.hasMore) && qs.length > 0;
        offset += limit;
      }

      const bankObj = { editionId, year, fetchedAt: new Date().toISOString(), byKey };
      loadedBanks[editionId] = bankObj;
      await DB.saveQuestionBank(editionId, bankObj);
      delete loadingBanks[editionId];
      return bankObj;
    })().catch(err => {
      delete loadingBanks[editionId];
      throw err;
    });

    return loadingBanks[editionId];
  }

  // ==================== MOTOR DE SIMULADO MISTO ESTRATIFICADO ====================
  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function collectPreviouslyAnsweredKeys(excludeSimId) {
    const seen = new Set();
    if (!root || !Array.isArray(root.simulations)) return seen;
    root.simulations.forEach(other => {
      if (other.id === excludeSimId) return;
      const edId = other.config?.editionId;
      Object.entries(other.responses || {}).forEach(([qStr, resp]) => {
        if (!resp || !resp.ans) return;
        const qNum = Number(qStr);
        if (isMixedEdition(edId) && other.mixedDeck?.items?.[qNum]) {
          const ref = other.mixedDeck.items[qNum];
          seen.add(`${ref.editionId}:${ref.sourceKey}`);
        } else if (isLocalEdition(edId) || isApiEdition(edId)) {
          const sk = qNum <= 5 ? `${qNum}_${other.config.language || "ingles"}` : String(qNum);
          seen.add(`${edId}:${sk}`);
        }
      });
    });
    return seen;
  }

  function pickStratifiedFromBuckets(bucketsBySource, count, seenSet, avoidRepeated) {
    const sources = shuffleArray(Object.keys(bucketsBySource).filter(k => bucketsBySource[k].length > 0));
    if (!sources.length) return [];

    // Em cada fonte, embaralha e coloca inéditas primeiro (se avoidRepeated)
    const queues = {};
    sources.forEach(src => {
      const list = shuffleArray(bucketsBySource[src]);
      if (avoidRepeated && seenSet.size > 0) {
        const fresh = list.filter(item => !seenSet.has(`${item.editionId}:${item.sourceKey}`));
        const used = list.filter(item => seenSet.has(`${item.editionId}:${item.sourceKey}`));
        queues[src] = fresh.concat(used);
      } else {
        queues[src] = list;
      }
    });

    // Round-Robin balanceado entre as edições
    const picked = [];
    let progress = true;
    while (picked.length < count && progress) {
      progress = false;
      for (const src of sources) {
        if (picked.length >= count) break;
        if (queues[src].length > 0) {
          picked.push(queues[src].shift());
          progress = true;
        }
      }
    }
    return picked;
  }

  async function generateMixedDeck(targetSim = sim(), onProgress) {
    const mc = targetSim.config.mixedConfig || { perArea: 45, sources: ["local_2026", "local_2025", "local_2024"], avoidRepeated: true };
    const sources = (mc.sources && mc.sources.length) ? mc.sources : ["local_2026", "local_2025", "local_2024"];
    const perArea = [15, 25, 45].includes(Number(mc.perArea)) ? Number(mc.perArea) : 45;
    const lang = targetSim.config.language || "ingles";

    // Carrega todos os bancos selecionados
    for (const src of sources) {
      if (onProgress) onProgress(`Carregando ${LOCAL_EDITIONS[src]?.name || API_EDITIONS[src]?.name || src}...`);
      await ensureQuestionBank(src, onProgress);
    }

    const seenSet = mc.avoidRepeated ? collectPreviouslyAnsweredKeys(targetSim.id) : new Set();
    const items = {};
    let freshCount = 0;
    let totalCount = 0;
    const countsByYear = {};

    const langQuota = Math.max(1, Math.round((perArea / 45) * 5));

    D.areas.forEach((area, areaIdx) => {
      let chosen = [];

      if (area.id === "LC") {
        // 1) Língua Estrangeira (Q1–Q5 no idioma escolhido, fallback para inglês se edição não tiver espanhol)
        const langBuckets = {};
        const ptBuckets = {};
        sources.forEach(src => {
          const bank = loadedBanks[src];
          if (!bank?.byKey) return;
          const yr = bank.year || LOCAL_EDITIONS[src]?.year || API_EDITIONS[src]?.year || 0;
          langBuckets[src] = [];
          ptBuckets[src] = [];
          for (let q = 1; q <= 5; q++) {
            const prefKey = `${q}_${lang}`;
            const sk = bank.byKey[prefKey] ? prefKey : (bank.byKey[`${q}_ingles`] ? `${q}_ingles` : String(q));
            const qObj = bank.byKey[sk];
            if (qObj && qObj.correctAlternative && qObj.correctAlternative !== "ANULADA") {
              langBuckets[src].push({ editionId: src, sourceKey: sk, year: yr, origIndex: q });
            }
          }
          for (let q = 6; q <= 45; q++) {
            const sk = String(q);
            const qObj = bank.byKey[sk];
            if (qObj && qObj.correctAlternative && qObj.correctAlternative !== "ANULADA") {
              ptBuckets[src].push({ editionId: src, sourceKey: sk, year: yr, origIndex: q });
            }
          }
        });
        const langPicked = pickStratifiedFromBuckets(langBuckets, langQuota, seenSet, mc.avoidRepeated);
        const ptPicked = pickStratifiedFromBuckets(ptBuckets, perArea - langPicked.length, seenSet, mc.avoidRepeated);
        chosen = langPicked.concat(ptPicked);
      } else {
        const buckets = {};
        sources.forEach(src => {
          const bank = loadedBanks[src];
          if (!bank?.byKey) return;
          const yr = bank.year || LOCAL_EDITIONS[src]?.year || API_EDITIONS[src]?.year || 0;
          buckets[src] = [];
          for (let q = area.start; q <= area.end; q++) {
            const sk = String(q);
            const qObj = bank.byKey[sk];
            if (qObj && qObj.correctAlternative && qObj.correctAlternative !== "ANULADA") {
              buckets[src].push({ editionId: src, sourceKey: sk, year: yr, origIndex: q });
            }
          }
        });
        chosen = pickStratifiedFromBuckets(buckets, perArea, seenSet, mc.avoidRepeated);
      }

      const startSlot = areaIdx * perArea + 1;
      chosen.forEach((ref, i) => {
        const slot = startSlot + i;
        items[slot] = ref;
        totalCount++;
        if (!seenSet.has(`${ref.editionId}:${ref.sourceKey}`)) freshCount++;
        countsByYear[ref.year] = (countsByYear[ref.year] || 0) + 1;
      });
    });

    targetSim.mixedDeck = {
      perArea,
      sources: sources.slice(),
      avoidRepeated: Boolean(mc.avoidRepeated),
      generatedAt: new Date().toISOString(),
      totalCount,
      freshCount,
      countsByYear,
      items
    };
    scheduleSave();
    return targetSim.mixedDeck;
  }

  async function ensureMixedBanksLoaded(targetSim = sim(), onProgress) {
    if (!targetSim.mixedDeck || !targetSim.mixedDeck.items || !Object.keys(targetSim.mixedDeck.items).length) {
      await generateMixedDeck(targetSim, onProgress);
      return targetSim.mixedDeck;
    }
    const neededSources = new Set(targetSim.mixedDeck.sources || []);
    Object.values(targetSim.mixedDeck.items).forEach(ref => { if (ref?.editionId) neededSources.add(ref.editionId); });
    for (const src of neededSources) {
      if (!loadedBanks[src]) {
        await ensureQuestionBank(src, onProgress);
      }
    }
    return targetSim.mixedDeck;
  }

  function getQuestionData(qNum, targetSim = sim()) {
    const edId = targetSim.config.editionId;
    if (isMixedEdition(edId)) {
      const ref = targetSim.mixedDeck?.items?.[qNum];
      if (!ref) return null;
      const bank = loadedBanks[ref.editionId];
      if (!bank?.byKey) return null;
      const baseQ = bank.byKey[ref.sourceKey];
      if (!baseQ) return null;
      return {
        ...baseQ,
        index: qNum,
        sourceYear: ref.year,
        sourceOrigIndex: ref.origIndex,
        title: `Questão ${qNum} • ENEM ${ref.year} (orig. Q${ref.origIndex})`
      };
    }
    const bankKey = edId === "custom" ? targetSim.config.customBankId : edId;
    if (!bankKey) return null;
    const bank = loadedBanks[bankKey];
    if (!bank || !bank.byKey) return null;
    if (qNum >= 1 && qNum <= 5) {
      return bank.byKey[`${qNum}_${targetSim.config.language}`] || bank.byKey[String(qNum)] || null;
    }
    return bank.byKey[String(qNum)] || null;
  }

  function isAllowedImageUrl(url) {
    if (!url || typeof url !== "string" || url.includes("broken-image.svg")) return false;
    if (/^\.\/banks\/img\/[a-zA-Z0-9_\-\/]+\.(webp|png|jpg|jpeg)$/i.test(url)) return true;
    return url.startsWith("https://enem.dev/") ||
      url.startsWith("https://api.enem.dev/") ||
      url.startsWith("https://raw.githubusercontent.com/");
  }

  // Renderizador Markdown 100% seguro contra XSS (escapa HTML primeiro)
  function renderSafeMarkdown(text) {
    if (!text) return "";
    let safe = escapeHtml(text);
    // Imagens Markdown ![alt](url) — apenas caminhos locais seguros ou domínios permitidos na CSP
    safe = safe.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
      if (!isAllowedImageUrl(url)) return "";
      return `<img src="${url}" alt="${alt || "Imagem da questão"}" loading="lazy" />`;
    });
    // Cabeçalhos simples (## Titulo)
    safe = safe.replace(/^#{1,3}\s+(.+)$/gm, "<strong>$1</strong>");
    // Negrito e itálico
    safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    return safe
      .split(/\n{2,}/)
      .map(p => `<p>${p.replace(/\n/g, "<br/>")}</p>`)
      .join("");
  }

  // ==================== PWA & SERVICE WORKER ====================
  function initPWA() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
      let refreshed = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshed) return;
        refreshed = true;
        window.location.reload();
      });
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
    const ranges = getAreaRanges(targetSim);
    if (targetSim.config.mode === "real") {
      const d1End = ranges[1].end;
      const d2Start = ranges[2].start;
      const d2End = ranges[3].end;
      const d1Min = Math.round((d1End / 90) * 330);
      const d2Min = Math.round(((d2End - d2Start + 1) / 90) * 300);
      return [
        { id: "DAY1", label: `1º Dia (Q1–Q${d1End})`, start: 1, end: d1End, minutes: d1Min },
        { id: "DAY2", label: `2º Dia (Q${d2Start}–Q${d2End})`, start: d2Start, end: d2End, minutes: d2Min }
      ];
    }
    return ranges.map(a => ({
      id: a.id,
      label: `${a.short} (Q${a.start}–${a.end})`,
      start: a.start,
      end: a.end,
      minutes: a.modularMinutes
    }));
  }

  function getAreaForQuestion(qNum, targetSim = sim()) {
    const ranges = getAreaRanges(targetSim);
    return ranges.find(a => qNum >= a.start && qNum <= a.end) || ranges[0];
  }

  function getOfficialAnswer(qNum, targetSim = sim()) {
    const edId = targetSim.config.editionId;
    if (hasQuestionBank(edId) || (edId === "custom" && targetSim.config.customBankId)) {
      const qData = getQuestionData(qNum, targetSim);
      if (qData) return qData.correctAlternative;
    }
    if (edId === "custom") {
      return targetSim.config.customAnswers[qNum] || null;
    }
    const ed = D.editions[edId] || D.editions.enem2024_azul;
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
    const expectedSec = Math.max(60, Math.round(minutes * 60));
    if (!s.timers[sessionId]) {
      s.timers[sessionId] = {
        elapsedSec: 0, running: false, startedAt: null,
        totalSec: expectedSec, extraMode: false, alertsFired: {}
      };
    } else if (s.timers[sessionId].elapsedSec === 0 && !s.timers[sessionId].running && s.timers[sessionId].totalSec !== expectedSec) {
      // Sincroniza duração automaticamente quando o formato muda (ex: 60q -> 45 min/área, 100q -> 75 min/área)
      s.timers[sessionId].totalSec = expectedSec;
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
    if (tabId === "planner" && window.ENEM_PLANNER) {
      window.ENEM_PLANNER.render({
        root,
        activeSim: sim(),
        scheduleSave,
        evaluateQuestion,
        getAreaForQuestion,
        getQuestionData,
        getTotalQuestions,
        computeAreaStats,
        getEssayTotal,
        loadedBanks,
        ensureQuestionBank,
        renderSafeMarkdown,
        isAllowedImageUrl
      });
    }
    tickTimers();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==================== ABA 1: SETUP & SIMULADOS ====================
  function getSimQuickSummary(targetSim) {
    let answered = 0, realHits = 0;
    const totalQ = getTotalQuestions(targetSim);
    for (let q = 1; q <= totalQ; q++) {
      const ev = evaluateQuestion(q, targetSim);
      if (ev.status !== "blank") answered++;
      if (ev.status === "correct") realHits++;
    }
    return { answered, realHits, totalQ };
  }

  function renderSetupTab() {
    const s = sim();
    document.getElementById("activeSimLabel").textContent = s.title;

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
          <div class="sim-item-meta">${dateStr} • ${sum.answered}/${sum.totalQ} resp. • ${sum.realHits} acertos reais</div>
          <div class="sim-item-actions">
            <span class="muted" style="margin:0;font-size:11px;">${item.config.mode === "real" ? "2 Dias" : "Modular"}</span>
            ${root.simulations.length > 1 ? `<button class="btn btn-danger-ghost btn-sm btn-del-sim" data-del="${item.id}">Excluir</button>` : ""}
          </div>
        </div>
      `;
    }).join("");

    simsEl.querySelectorAll(".sim-item").forEach(card => {
      card.addEventListener("click", async e => {
        if (e.target.closest(".btn-del-sim")) return;
        root.activeSimId = card.dataset.sim;
        scheduleSave();
        if (isApiEdition(sim().config.editionId)) {
          await DB.loadQuestionBank(sim().config.editionId).then(b => { if (b) loadedBanks[sim().config.editionId] = b; });
        }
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

    const edId = s.config.editionId;
    const isCustom = edId === "custom";
    const isMixed = isMixedEdition(edId);
    const infoBox = document.getElementById("editionInfoBox");
    document.getElementById("customKeyBox").hidden = !isCustom;
    document.getElementById("mixedConfigBox").hidden = !isMixed;
    infoBox.hidden = isCustom || isMixed;

    if (isMixed) {
      const mc = s.config.mixedConfig || { perArea: 45, sources: ["local_2026", "local_2025", "local_2024"], avoidRepeated: true };
      document.getElementById("selectMixedSize").value = String(mc.perArea || 45);
      document.getElementById("cbMixedAvoidRepeated").checked = mc.avoidRepeated !== false;
      document.querySelectorAll(".mixed-src-cb").forEach(cb => {
        cb.checked = (mc.sources || []).includes(cb.value);
      });
      const sumEl = document.getElementById("mixedDeckSummary");
      if (s.mixedDeck && s.mixedDeck.totalCount) {
        const byYr = Object.entries(s.mixedDeck.countsByYear || {})
          .sort((a, b) => Number(b[0]) - Number(a[0]))
          .map(([yr, c]) => `${yr}: ${c}q`).join(" • ");
        sumEl.innerHTML = `<span class="badge badge-green">✓ ${s.mixedDeck.totalCount}q sorteadas (${s.mixedDeck.freshCount} inéditas)</span> <span style="margin-left:6px;">${byYr}</span>`;
      } else {
        sumEl.textContent = "O caderno será sorteado automaticamente ao iniciar a prova ou clicar em Sortear.";
      }
    } else if (isLocalEdition(edId)) {
      const loc = LOCAL_EDITIONS[edId];
      const isCached = Boolean(loadedBanks[edId]);
      infoBox.innerHTML = `
        <strong>${loc.name}</strong><br/>
        As 180 questões aparecem <strong>uma a uma dentro do app</strong> sem depender de API externa.<br/>
        <small class="muted" style="margin:4px 0 0;display:block;">Fonte: ${loc.sourceLabel}. ${loc.hasSpanish ? "Q1–Q5 disponíveis em Inglês e Espanhol." : "Q1–Q5 disponíveis em Inglês."}</small>
        <div style="margin-top:8px;">
          ${isCached ? `<span class="badge badge-green">✓ Prova carregada e pronta offline</span>` : `<span class="badge badge-blue">Carregamento instantâneo ao abrir a prova</span>`}
        </div>
      `;
    } else if (isApiEdition(edId)) {
      const apiEd = API_EDITIONS[edId];
      const isCached = Boolean(loadedBanks[edId]);
      infoBox.innerHTML = `
        <strong>${apiEd.name}</strong><br/>
        As 180 questões aparecem <strong>uma a uma dentro do app</strong> e ficam salvas offline no celular após o 1º download.<br/>
        <small class="muted" style="margin:4px 0 0;display:block;">Fonte: API pública comunitária <strong>api.enem.dev</strong> (não oficial INEP).</small>
        <div style="margin-top:8px;">
          ${isCached
            ? `<span class="badge badge-green">✓ Prova já salva offline neste aparelho</span>`
            : `<button class="btn btn-primary btn-sm" id="btnPreloadBank">⬇ Baixar via api.enem.dev (Offline)</button> <span class="muted" id="preloadStatus"></span>`}
        </div>
      `;
      const preloadBtn = document.getElementById("btnPreloadBank");
      if (preloadBtn) {
        preloadBtn.addEventListener("click", async () => {
          preloadBtn.disabled = true;
          const st = document.getElementById("preloadStatus");
          try {
            await ensureQuestionBank(edId, msg => { if (st) st.textContent = msg; });
            renderSetupTab();
          } catch {
            if (st) st.textContent = "Falha ao baixar da api.enem.dev. Verifique sua conexão.";
            preloadBtn.disabled = false;
          }
        });
      }
    } else if (edId === "enem2024_azul") {
      infoBox.innerHTML = `
        <strong>ENEM 2024 Regular — Caderno Azul (Modo Cartão-Resposta)</strong><br/>
        Gabarito oficial de todas as 180 questões carregado (incluindo Q129 anulada). Use junto com o PDF oficial do INEP:
        <div style="margin-top:8px;">
          <a href="https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos" target="_blank" rel="noopener" class="link-btn">
            ↗ Baixar PDF Oficial no Portal do INEP
          </a>
        </div>
      `;
    }

    document.getElementById("customEditionName").value = s.config.customEditionName || "";
    const countCustom = Object.keys(s.config.customAnswers || {}).length;
    document.getElementById("customKeyStatus").textContent = countCustom ? `${countCustom} questões.` : "";
  }

  // ==================== ABA 2: PROVA (QUESTÃO COMPLETA + MODO LISTA) ====================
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

  async function renderExamTab() {
    const s = sim();
    const edId = s.config.editionId;
    const bankBanner = document.getElementById("bankLoadBanner");

    // Se for prova completa (Misto, Local ou API), garante que os bancos estejam carregados
    if (isMixedEdition(edId)) {
      const needsLoad = !s.mixedDeck || (s.mixedDeck.sources || []).some(src => !loadedBanks[src]);
      if (needsLoad) {
        bankBanner.hidden = false;
        bankBanner.textContent = "🎲 Preparando e sorteando seu Simulado Misto Estratificado...";
        try {
          await ensureMixedBanksLoaded(s, msg => { bankBanner.textContent = `🎲 ${msg}`; });
          bankBanner.hidden = true;
        } catch {
          bankBanner.innerHTML = `⚠ Não foi possível carregar uma das edições selecionadas para o Simulado Misto. Desmarque edições da API se estiver offline. <button class="btn btn-primary btn-sm" id="btnRetryBank" style="margin-left:8px;">Tentar novamente</button>`;
          document.getElementById("btnRetryBank")?.addEventListener("click", () => renderExamTab());
        }
      } else {
        bankBanner.hidden = true;
      }
    } else if (hasQuestionBank(edId) && !loadedBanks[edId]) {
      bankBanner.hidden = false;
      const srcLabel = isLocalEdition(edId) ? "banco local embutido" : "API comunitária api.enem.dev";
      bankBanner.textContent = `⏳ Carregando questões (${srcLabel})...`;
      try {
        await ensureQuestionBank(edId, msg => { bankBanner.textContent = `⏳ ${msg}`; });
        bankBanner.hidden = true;
      } catch {
        bankBanner.innerHTML = `⚠ Não foi possível carregar as questões agora (${srcLabel}). Você ainda pode usar o cartão-resposta ou tentar novamente. <button class="btn btn-primary btn-sm" id="btnRetryBank" style="margin-left:8px;">Tentar novamente</button>`;
        document.getElementById("btnRetryBank")?.addEventListener("click", () => renderExamTab());
      }
    } else {
      bankBanner.hidden = true;
    }

    const sessions = getSessions(s);
    if (!sessions.some(x => x.id === s.activeSessionId)) s.activeSessionId = sessions[0].id;
    const cur = sessions.find(x => x.id === s.activeSessionId);
    ensureTimer(cur.id, cur.minutes);
    tickTimers();

    if (!s.focusQ || s.focusQ < cur.start || s.focusQ > cur.end) {
      s.focusQ = cur.start;
    }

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

    document.querySelectorAll("#viewModeToggle .seg-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === root.viewMode);
    });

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
      <div class="stat-chip"><div class="label">Resp. (${cur.id})</div><div class="value">${answered}/${total}</div></div>
      <div class="stat-chip"><div class="label">Certeza (${cur.id})</div><div class="value" style="color:var(--success)">${cCount}</div></div>
      <div class="stat-chip"><div class="label">Dúvida (${cur.id})</div><div class="value" style="color:var(--warning)">${dCount}</div></div>
      <div class="stat-chip"><div class="label">Chute (${cur.id})</div><div class="value" style="color:var(--danger)">${xCount}</div></div>
      <div class="stat-chip"><div class="label">⚑ Rev. (${cur.id})</div><div class="value">${flagCount}</div></div>
    `;

    const filter = document.getElementById("filterQuestions").value;
    const qList = [];
    for (let q = cur.start; q <= cur.end; q++) {
      const r = s.responses[q] || {};
      if (filter === "blank" && r.ans) continue;
      if (filter === "flagged" && !r.flagged) continue;
      if (filter === "secondPass" && !r.secondPass) continue;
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
    const qData = getQuestionData(q, s);

    // Monta enunciado + comando + alternativas (se tiver questão completa) OU botões compactos A-E
    let questionBodyHtml = "";
    if (qData) {
      const extraFilesHtml = (qData.files || [])
        .filter(url => isAllowedImageUrl(url) && !(qData.context || "").includes(url))
        .map(url => `<img src="${url}" alt="Imagem da questão ${q}" loading="lazy" />`)
        .join("");

      const stemHtml = renderSafeMarkdown(qData.context) + extraFilesHtml;
      const commandHtml = qData.alternativesIntroduction
        ? `<div class="q-command">${escapeHtml(qData.alternativesIntroduction)}</div>`
        : "";

      const eliminated = Array.isArray(r.eliminated) ? r.eliminated : [];
      const altsHtml = (qData.alternatives || []).map(alt => {
        const imgHtml = isAllowedImageUrl(alt.file)
          ? `<img class="alt-img" src="${alt.file}" alt="Alternativa ${alt.letter}" loading="lazy" />`
          : "";
        const isElim = eliminated.includes(alt.letter);
        return `
          <div class="alt-row-wrap">
            <button class="alt-card ${r.ans === alt.letter ? "selected" : ""} ${isElim ? "eliminated" : ""}" data-ans="${alt.letter}">
              <span class="alt-letter">${alt.letter}</span>
              <div class="alt-body">${escapeHtml(alt.text)}${imgHtml}</div>
            </button>
            <button class="alt-elim-btn ${isElim ? "active" : ""}" data-elim="${alt.letter}" title="Riscar/eliminar alternativa ${alt.letter}">✕</button>
          </div>
        `;
      }).join("");

      questionBodyHtml = `
        ${stemHtml ? `<div class="q-stem">${stemHtml}</div>` : ""}
        ${commandHtml}
        <div class="alt-list">${altsHtml}</div>
      `;
    } else {
      const optsHtml = ["A", "B", "C", "D", "E"].map(letter =>
        `<button class="focus-opt-btn ${r.ans === letter ? "selected" : ""}" data-ans="${letter}">${letter}</button>`
      ).join("");
      questionBodyHtml = `
        <p class="muted" style="margin-bottom:10px;">Modo Cartão-Resposta (use o PDF oficial ao lado). Para ver a questão na tela, escolha <strong>ENEM 2026 / 2025 / 2024</strong> na aba Início.</p>
        <div class="focus-options">${optsHtml}</div>
      `;
    }

    const confHtml = [
      { id: "C", label: "C • Certeza" },
      { id: "D", label: "D • Dúvida" },
      { id: "X", label: "X • Chute" }
    ].map(c =>
      `<button class="focus-conf-btn conf-${c.id} ${r.conf === c.id ? "selected" : ""}" data-conf="${c.id}">${c.label}</button>`
    ).join("");

    const dotsHtml = qList.map(num => {
      const rr = s.responses[num] || {};
      const cls = ["mini-dot", rr.ans ? "answered" : "", rr.flagged ? "flagged" : "", num === q ? "current" : ""].join(" ");
      return `<button class="${cls}" data-jump="${num}">${num}</button>`;
    }).join("");

    container.innerHTML = `
      <div class="focus-card">
        <div class="focus-header">
          <div>
            <div class="focus-qnum">${qData ? escapeHtml(qData.title) : `Questão ${q}`}</div>
            <span class="muted" style="margin:0;color:${area.color}">${area.name} ${r.extraTime ? "• Tempo Extra" : ""}${r.secondPass ? " • 2ª Passada" : ""}</span>
          </div>
          <div class="btn-row">
            <button class="btn btn-ghost btn-sm ${r.secondPass ? "active-toggle" : ""}" id="btnSecondPass" title="Pular difícil para 2ª passada (protege a TRI)">
              ${r.secondPass ? "⏭ 2ª Pass." : "⏭ Pular"}
            </button>
            <button class="btn btn-ghost btn-sm ${r.flagged ? "active-toggle" : ""}" id="btnFocusFlag">
              ${r.flagged ? "⚑ Marcada" : "⚐ Revisar"}
            </button>
          </div>
        </div>

        ${questionBodyHtml}

        <div class="focus-conf-label">Qual seu nível de certeza nesta questão?</div>
        <div class="focus-conf">${confHtml}</div>

        <div class="focus-nav">
          <button class="btn btn-ghost" id="btnFocusPrev" ${idx <= 0 ? "disabled" : ""}>← Anterior</button>
          <button class="btn btn-primary" id="btnFocusNext" ${idx >= qList.length - 1 ? "disabled" : ""}>Próxima →</button>
        </div>

        <div class="focus-mini-map">${dotsHtml}</div>
      </div>
    `;

    container.querySelectorAll(".alt-card, .focus-opt-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        setAnswer(q, btn.dataset.ans, cur);
        renderExamTab();
      });
    });

    // Riscar / Eliminar alternativa (técnica de prova ENEM)
    container.querySelectorAll(".alt-elim-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const letter = btn.dataset.elim;
        const curR = s.responses[q] || {};
        const arr = Array.isArray(curR.eliminated) ? curR.eliminated.slice() : [];
        const pos = arr.indexOf(letter);
        if (pos >= 0) arr.splice(pos, 1);
        else arr.push(letter);
        curR.eliminated = arr;
        s.responses[q] = curR;
        scheduleSave();
        renderExamTab();
      });
    });

    // Modo 2 Passadas (protege a TRI)
    document.getElementById("btnSecondPass")?.addEventListener("click", () => {
      const curR = s.responses[q] || {};
      curR.secondPass = !curR.secondPass;
      s.responses[q] = curR;
      if (curR.secondPass && idx < qList.length - 1) {
        s.focusQ = qList[idx + 1];
        window.ENEM_UI?.toast(`Q${q} enviada para 2ª Passada (TRI protegida)`, "info");
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      scheduleSave();
      renderExamTab();
    });

    // Swipe horizontal no celular para navegar entre questões
    const fCard = container.querySelector(".focus-card");
    if (fCard) {
      let tx = 0, ty = 0;
      fCard.addEventListener("touchstart", e => {
        if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }
      }, { passive: true });
      fCard.addEventListener("touchend", e => {
        if (!e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - tx;
        const dy = e.changedTouches[0].clientY - ty;
        if (Math.abs(dx) > 68 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          if (dx < 0 && idx < qList.length - 1) { s.focusQ = qList[idx + 1]; scheduleSave(); renderExamTab(); window.scrollTo({ top: 0, behavior: "smooth" }); }
          else if (dx > 0 && idx > 0) { s.focusQ = qList[idx - 1]; scheduleSave(); renderExamTab(); window.scrollTo({ top: 0, behavior: "smooth" }); }
        }
      }, { passive: true });
    }

    container.querySelectorAll(".focus-conf-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        setConfidence(q, btn.dataset.conf);
        if (s.responses[q]?.ans && s.responses[q]?.conf && idx < qList.length - 1) {
          s.focusQ = qList[idx + 1];
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        renderExamTab();
      });
    });

    document.getElementById("btnFocusFlag").addEventListener("click", () => {
      toggleFlag(q);
      renderExamTab();
    });
    document.getElementById("btnFocusPrev").addEventListener("click", () => {
      if (idx > 0) { s.focusQ = qList[idx - 1]; scheduleSave(); renderExamTab(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
    document.getElementById("btnFocusNext").addEventListener("click", () => {
      if (idx < qList.length - 1) { s.focusQ = qList[idx + 1]; scheduleSave(); renderExamTab(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
    container.querySelectorAll(".mini-dot").forEach(btn => {
      btn.addEventListener("click", () => {
        s.focusQ = Number(btn.dataset.jump);
        scheduleSave();
        renderExamTab();
        window.scrollTo({ top: 0, behavior: "smooth" });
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
          <span class="q-num" style="cursor:pointer;" data-open-focus="${q}" title="Abrir questão">${`Q${String(q).padStart(2, "0")}${r.flagged ? "⚑" : ""}`}</span>
          <div class="q-options">${opts}</div>
          <div class="q-divider"></div>
          <div class="q-conf">${confs}</div>
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-open-focus]").forEach(el => {
      el.addEventListener("click", () => {
        s.focusQ = Number(el.dataset.openFocus);
        root.viewMode = "focus";
        scheduleSave();
        renderExamTab();
      });
    });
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

  // ==================== ABA 4: CONFERÊNCIA & ERROS (BUG 3 CORRIGIDO) ====================
  function updateReviewSummaryCounters() {
    const s = sim();
    const areaFilter = document.getElementById("reviewAreaFilter").value;
    let totalResp = 0, correctReal = 0, fpoCount = 0, wrongCount = 0, classifiedCount = 0;

    const totalQ = getTotalQuestions(s);
    for (let q = 1; q <= totalQ; q++) {
      const area = getAreaForQuestion(q, s);
      if (areaFilter !== "ALL" && area.id !== areaFilter) continue;
      const ev = evaluateQuestion(q, s);
      if (ev.status === "blank") continue;
      totalResp++;
      if (ev.status === "correct") correctReal++;
      if (ev.status === "fpo") fpoCount++;
      if (ev.status === "alert" || ev.status === "wrong") wrongCount++;
      const actionable = ev.status === "wrong" || ev.status === "alert" || ev.status === "fpo";
      if (actionable && s.reviews[q]?.cause) classifiedCount++;
    }

    document.getElementById("reviewSummaryStrip").innerHTML = `
      <div class="stat-chip"><div class="label">Resp.</div><div class="value">${totalResp}</div></div>
      <div class="stat-chip"><div class="label">Reais</div><div class="value" style="color:var(--success)">${correctReal}</div></div>
      <div class="stat-chip"><div class="label">FPO (X)</div><div class="value" style="color:var(--warning)">${fpoCount}</div></div>
      <div class="stat-chip"><div class="label">Erros</div><div class="value" style="color:var(--danger)">${wrongCount}</div></div>
      <div class="stat-chip"><div class="label">Classif.</div><div class="value" id="statClassifiedVal">${classifiedCount}/${wrongCount + fpoCount}</div></div>
    `;
  }

  function renderReviewTab() {
    const s = sim();
    const areaFilter = document.getElementById("reviewAreaFilter").value;
    const statusFilter = document.getElementById("reviewStatusFilter").value;
    const items = [];

    const totalQ = getTotalQuestions(s);
    for (let q = 1; q <= totalQ; q++) {
      const area = getAreaForQuestion(q, s);
      if (areaFilter !== "ALL" && area.id !== areaFilter) continue;
      const ev = evaluateQuestion(q, s);
      if (ev.status === "blank") continue;

      const actionable = ev.status === "wrong" || ev.status === "alert" || ev.status === "fpo";
      if (statusFilter === "actionable" && !actionable) continue;
      if (statusFilter === "wrong" && ev.status !== "wrong" && ev.status !== "alert") continue;
      if (statusFilter === "fpo" && ev.status !== "fpo") continue;
      if (statusFilter === "alert" && ev.status !== "alert") continue;
      items.push({ q, area, ev });
    }

    // Pré-preenche causa automática para FPO / TMP antes de contar
    items.forEach(({ q, ev }) => {
      const rev = s.reviews[q] || {};
      if (!rev.cause) {
        if (ev.status === "fpo") s.reviews[q] = { ...rev, cause: "FPO" };
        else if ((ev.status === "wrong" || ev.status === "alert") && ev.resp.extraTime) s.reviews[q] = { ...rev, cause: "TMP" };
      }
    });

    updateReviewSummaryCounters();

    const listEl = document.getElementById("reviewList");
    if (!items.length) {
      listEl.innerHTML = `<div class="empty-state">Nenhuma questão neste filtro. Responda na aba <strong>Prova</strong> primeiro.</div>`;
      return;
    }

    const badgeMap = { correct: "badge-green", fpo: "badge-amber", alert: "badge-red", wrong: "badge-red", annulled: "badge-gray", nokey: "badge-gray" };

    listEl.innerHTML = items.map(({ q, area, ev }) => {
      const rev = s.reviews[q] || {};
      const qData = getQuestionData(q, s);

      let previewHtml = "";
      if (qData) {
        const userAlt = (qData.alternatives || []).find(a => a.letter === ev.resp.ans);
        const offAlt = (qData.alternatives || []).find(a => a.letter === ev.official);
        previewHtml = `
          <div class="review-q-preview">
            ${qData.alternativesIntroduction ? `<div><strong>Comando:</strong> ${escapeHtml(qData.alternativesIntroduction)}</div>` : ""}
            ${userAlt && userAlt.text ? `<div style="margin-top:4px;"><strong>Sua (${ev.resp.ans}):</strong> ${escapeHtml(userAlt.text)}</div>` : ""}
            ${offAlt && offAlt.text && ev.official !== ev.resp.ans ? `<div style="margin-top:4px;color:var(--success);"><strong>Correta (${ev.official}):</strong> ${escapeHtml(offAlt.text)}</div>` : ""}
          </div>
        `;
      }

      const causeOpts = [`<option value="">-- Causa Raiz --</option>`].concat(
        D.errorCauses.map(c => `<option value="${c.id}" ${rev.cause === c.id ? "selected" : ""}>${c.label}</option>`)
      ).join("");

      const diffOpts = `
        <option value="">-- Dificuldade Percebida --</option>
        <option value="F" ${rev.diff === "F" ? "selected" : ""}>Fácil (Prioridade Máxima)</option>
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
              ${qData?.sourceYear ? `<span class="badge badge-blue">ENEM ${qData.sourceYear} • orig. Q${qData.sourceOrigIndex}</span>` : ""}
              <span class="badge ${badgeMap[ev.status]}">${ev.label}</span>
              ${ev.resp.extraTime ? `<span class="badge badge-amber">Tempo Extra</span>` : ""}
            </div>
            <div class="muted" style="margin:0;">
              Sua: <strong>${ev.resp.ans}</strong> (${ev.resp.conf || "-"}) | Oficial: <strong style="color:var(--success)">${ev.official}</strong>
            </div>
          </div>
          ${previewHtml}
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

    listEl.querySelectorAll(".rev-cause").forEach(el => el.addEventListener("change", () => {
      updateReview(el.dataset.q, "cause", el.value);
      updateReviewSummaryCounters(); // Bug 3 corrigido: atualiza CLASSIF. imediatamente!
    }));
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

  // ==================== ABA 5: DIAGNÓSTICO (BUGS 1, 2 E ANULADAS CORRIGIDOS) ====================
  function computeAreaStats(targetSim = sim()) {
    return getAreaRanges(targetSim).map(area => {
      let answered = 0, rawHits = 0, realHits = 0, fpo = 0, alertWrong = 0, wrong = 0, annulledTotal = 0, certTotal = 0, certHits = 0;
      for (let q = area.start; q <= area.end; q++) {
        const off = getOfficialAnswer(q, targetSim);
        if (off === "ANULADA") annulledTotal++;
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
      const validTotal = Math.max(1, area.count - annulledTotal);
      // Projeta proporcionalmente na escala oficial de 45 questões (tanto para anuladas quanto para Simulado Misto 60q/100q)
      const scaledHits = Math.round((realHits / validTotal) * 45);
      const estScore = D.estimateTRI(area.id, scaledHits);
      const level = D.classifyLevel(scaledHits);
      const target = targetSim.config.targets[area.id] || 700;
      const gap = Math.max(0, target - estScore.mid);
      return { area, answered, validTotal, annulledTotal, rawHits, realHits, fpo, alertWrong, wrong, certTotal, certHits, estScore, level, target, gap };
    });
  }

  // Bug 2 corrigido: distribui horas em passos de 0,5h fechando EXATAMENTE em weeklyHours e percentuais em 100%
  function computeExactWeeklyPlan(items, totalHours) {
    const totalHalfHours = Math.max(items.length * 2, Math.round(totalHours * 2));
    const sumW = items.reduce((a, b) => a + b.weight, 0) || 1;

    // 1. Distribuição exata de meias-horas (mínimo 1h = 2 meias-horas por área)
    const exactHalf = items.map(it => (it.weight / sumW) * totalHalfHours);
    const allocHalf = exactHalf.map(v => Math.max(2, Math.floor(v)));
    let diffHalf = totalHalfHours - allocHalf.reduce((a, b) => a + b, 0);

    const remainders = exactHalf.map((v, i) => ({ i, rem: v - Math.floor(v) }));
    if (diffHalf > 0) {
      remainders.sort((a, b) => b.rem - a.rem);
      for (let k = 0; k < diffHalf; k++) allocHalf[remainders[k % remainders.length].i]++;
    } else if (diffHalf < 0) {
      remainders.sort((a, b) => a.rem - b.rem);
      let toCut = -diffHalf;
      for (let k = 0; k < remainders.length && toCut > 0; k++) {
        const idx = remainders[k].i;
        if (allocHalf[idx] > 2) { allocHalf[idx]--; toCut--; }
      }
    }

    // 2. Distribuição exata de percentuais fechando em 100%
    const exactPct = allocHalf.map(h => (h / totalHalfHours) * 100);
    const allocPct = exactPct.map(v => Math.floor(v));
    let diffPct = 100 - allocPct.reduce((a, b) => a + b, 0);
    const pctRem = exactPct.map((v, i) => ({ i, rem: v - Math.floor(v) })).sort((a, b) => b.rem - a.rem);
    for (let k = 0; k < diffPct; k++) allocPct[pctRem[k % pctRem.length].i]++;

    return items.map((it, i) => ({
      ...it,
      hours: allocHalf[i] / 2,
      pct: allocPct[i]
    }));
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

    // Aviso de Amostra Insuficiente
    const totalSimQ = getTotalQuestions(s);
    const sampleBanner = document.getElementById("sampleWarningBanner");
    const partialAreas = stats.filter(x => x.answered > 0 && x.answered < 15);
    if (totalAnswered > 0 && (totalAnswered < 30 || partialAreas.length > 0)) {
      sampleBanner.hidden = false;
      sampleBanner.innerHTML = `⚠ <strong>Amostra insuficiente (${totalAnswered}/${totalSimQ} respondidas):</strong> os números abaixo são apenas <strong>parciais</strong>. Responda pelo menos <strong>15 questões por área</strong> para um diagnóstico confiável.`;
    } else {
      sampleBanner.hidden = true;
    }

    const activeScores = stats.filter(x => x.answered > 0).map(x => x.estScore.mid);
    if (essayScore > 0) activeScores.push(essayScore);
    const avgScore = activeScores.length ? Math.round(activeScores.reduce((a, b) => a + b, 0) / activeScores.length) : 0;

    const causeCounts = { LAC: 0, INT: 0, OPE: 0, TMP: 0, FPO: 0 };
    const topicCounts = {};
    const yearStats = {};
    for (let q = 1; q <= totalSimQ; q++) {
      const ev = evaluateQuestion(q, s);
      if (isMixedEdition(s.config.editionId) && ev.status !== "blank" && s.mixedDeck?.items?.[q]) {
        const yr = s.mixedDeck.items[q].year;
        if (!yearStats[yr]) yearStats[yr] = { ans: 0, real: 0, raw: 0 };
        yearStats[yr].ans++;
        if (ev.status === "correct") { yearStats[yr].real++; yearStats[yr].raw++; }
        else if (ev.status === "fpo") { yearStats[yr].raw++; }
      }
      if (ev.status === "wrong" || ev.status === "alert" || ev.status === "fpo") {
        const rev = s.reviews[q] || {};
        const c = rev.cause || (ev.status === "fpo" ? "FPO" : null);
        if (c && causeCounts[c] !== undefined) causeCounts[c]++;
        if (rev.topic && rev.topic !== "Outro") {
          const key = `${getAreaForQuestion(q, s).short}: ${rev.topic}`;
          topicCounts[key] = (topicCounts[key] || 0) + 1;
        }
      }
    }

    const areaDisc = document.getElementById("areaScoreDisclaimer");
    if (areaDisc) {
      if (isMixedEdition(s.config.editionId)) {
        areaDisc.innerHTML = `* <strong>Simulado Misto:</strong> a estimativa projeta proporcionalmente o percentual de acertos para a escala de 45 questões. Como as questões vêm de edições diferentes com níveis de dificuldade distintos, trate esta faixa apenas como <strong>referência aproximada</strong> (não substitui a TRI oficial).`;
      } else {
        areaDisc.textContent = `* Estimativa baseada na faixa histórica de acertos do INEP (2024–2025), ajustada para anuladas. Serve como ordem de grandeza e não substitui o cálculo oficial da TRI por item.`;
      }
    }

    const mixedCard = document.getElementById("mixedEditionBreakdownCard");
    if (mixedCard) {
      const yrEntries = Object.entries(yearStats).sort((a, b) => Number(b[0]) - Number(a[0]));
      if (isMixedEdition(s.config.editionId) && yrEntries.length > 0) {
        mixedCard.hidden = false;
        document.getElementById("mixedEditionBreakdown").innerHTML = yrEntries.map(([yr, st]) => {
          const pct = st.ans ? Math.round((st.real / st.ans) * 100) : 0;
          return `
            <div class="bar-row">
              <div class="bar-row-top">
                <span><strong>ENEM ${yr}</strong> (${st.real}/${st.ans} acertos reais • ${st.raw} brutos)</span>
                <strong>${pct}%</strong>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:var(--primary)"></div></div>
            </div>
          `;
        }).join("");
      } else {
        mixedCard.hidden = true;
      }
    }

    // Bug 1 corrigido: "Faltam +X pts" em vez de "-X pts"
    const insights = [];
    if (totalAnswered === 0 && essayScore === 0) {
      insights.push("Responda pelo menos um bloco na aba <strong>Prova</strong> para receber seu diagnóstico personalizado.");
    } else {
      const answeredAreas = stats.filter(x => x.answered > 0).sort((a, b) => b.gap - a.gap);
      if (answeredAreas.length) {
        const worst = answeredAreas[0];
        if (worst.gap > 0) {
          insights.push(`<strong>Maior prioridade atual: ${worst.area.name}</strong> (${worst.level.name} — faltam <strong>+${worst.gap} pts</strong> estimados para sua meta de ${worst.target}).`);
        } else {
          insights.push(`<strong>Excelente!</strong> Sua estimativa atual em <strong>${worst.area.name}</strong> já atingiu ou superou sua meta de ${worst.target}.`);
        }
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
        if (c5Pts < 200) insights.push(`<strong>Ganho rápido na Redação:</strong> sua C5 está em <strong>${c5Pts}/200</strong>. Completar os 5 elementos da proposta de intervenção rende +${200 - c5Pts} pontos diretos.`);
      }
    }

    document.getElementById("prescriptiveInsights").innerHTML = `
      <h3 style="margin:0;">🩺 Diagnóstico Automático do seu Desempenho</h3>
      <ul class="insight-list">${insights.map(i => `<li>${i}</li>`).join("")}</ul>
    `;

    document.getElementById("dashboardKpis").innerHTML = `
      <div class="kpi-card">
        <div class="label">Média Estimada (Faixa INEP)</div>
        <div class="value" style="color:var(--primary)">${avgScore || "—"}</div>
        <div class="sub">${s.config.targetCourse ? `Meta: ${escapeHtml(s.config.targetCourse)}` : "Estimativa sem chutes (X)"}</div>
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

    const areaCards = stats.map(st => {
      const pct = Math.min(100, Math.round((st.estScore.mid / st.target) * 100));
      const gapTxt = st.gap > 0 ? `Faltam +${st.gap} pts` : "Meta atingida ✓";
      const isPartial = st.answered > 0 && st.answered < 15;
      const badgeCls = !st.answered ? "badge-gray" : isPartial ? "badge-amber" : st.level.badgeClass;
      const badgeTxt = !st.answered ? "Pendente" : isPartial ? `Amostra parcial (${st.answered}/${st.validTotal})` : st.level.name;
      return `
        <div class="area-card" style="border-top-color:${st.area.color}">
          <div class="card-header-row" style="margin-bottom:4px;">
            <h4>${st.area.short}</h4>
            <span class="badge ${badgeCls}">${badgeTxt}</span>
          </div>
          <div class="area-score-big">${st.answered ? `${st.estScore.min}–${st.estScore.max}` : "—"}</div>
          <div class="muted" style="margin-bottom:8px;">
            Reais: <strong>${st.realHits}/${st.validTotal}</strong>${st.annulledTotal ? ` (${st.annulledTotal} anul.)` : ""} • FPO: ${st.fpo}<br/>
            Meta: <strong>${st.target}</strong> ${st.answered ? `• ${gapTxt}` : ""}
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
        <small class="muted">${essayScore ? `Meta: ${redTarget} • ${redGap > 0 ? `Faltam +${redGap} pts` : "Meta atingida ✓"}` : "Avalie na aba Redação."}</small>
      </div>
    `);
    document.getElementById("dashboardAreas").innerHTML = areaCards.join("");

    // Top Assuntos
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

    // Causas de Erro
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

    // Plano Semanal EXATO (Bug 2 corrigido: soma fecha 100% e horas exatas)
    const weeklyHours = Math.max(5, Number(s.config.weeklyHours) || 20);
    const rawPlan = stats.map(st => ({
      name: st.area.short, color: st.area.color,
      weight: (st.answered ? Math.max(30, st.gap) : 80) * st.area.triWeight
    }));
    rawPlan.push({ name: "Redação", color: "#f472b6", weight: (essayScore ? Math.max(40, redGap) : 120) * 1.3 });

    const exactPlan = computeExactWeeklyPlan(rawPlan, weeklyHours);
    const totalAllocHours = exactPlan.reduce((a, b) => a + b.hours, 0);
    const totalAllocPct = exactPlan.reduce((a, b) => a + b.pct, 0);
    document.getElementById("weeklyPlanSubtitle").textContent = `${totalAllocHours.toFixed(1).replace(".0", "")}h/semana distribuídas (${totalAllocPct}%) por gap × retorno estimado.`;

    document.getElementById("weeklyPlanChart").innerHTML = exactPlan.map(item => `
      <div class="bar-row">
        <div class="bar-row-top"><span><strong>${item.name}</strong></span><span><strong>${item.hours.toFixed(1).replace(".0", "")}h/sem</strong> (${item.pct}%)</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, item.pct * 2.2)}%; background:${item.color}"></div></div>
      </div>
    `).join("");

    // Evolução entre Simulados
    const evoEl = document.getElementById("evolutionChart");
    if (root.simulations.length < 2) {
      evoEl.innerHTML = `<div class="empty-state">Quando você criar um 2º simulado (ex.: daqui a 30 dias), sua curva de evolução aparecerá aqui automaticamente.</div>`;
    } else {
      evoEl.innerHTML = root.simulations.map(item => {
        const stList = computeAreaStats(item);
        const scs = stList.filter(x => x.answered > 0).map(x => x.estScore.mid);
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

    // 4 Ondas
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
      { key: "w1", title: "Onda 1 — Urgência (Fáceis)", badge: "badge-red" },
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

    // Ritmo / Tempo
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

  // ==================== EXPORTAÇÃO & MODAL DE BACKUP SEGURO (BUG 4 CORRIGIDO) ====================
  function openBackupModal() {
    document.getElementById("backupPasswordInput").value = "";
    document.getElementById("backupPasswordConfirm").value = "";
    const err = document.getElementById("backupModalError");
    err.hidden = true;
    err.textContent = "";
    document.getElementById("backupModal").hidden = false;
  }

  function closeBackupModal() {
    document.getElementById("backupModal").hidden = true;
  }

  function buildMarkdownReport() {
    const s = sim();
    const stats = computeAreaStats(s);
    const lines = [
      `# Diagnóstico ENEM Raio-X — ${s.title}`,
      `Data: ${new Date().toLocaleDateString("pt-BR")} | Carga: ${s.config.weeklyHours}h/sem`,
      `*Nota: estimativa baseada na faixa histórica de acertos do INEP (2024–2025), não substitui o cálculo oficial da TRI.*`,
      ``,
      `| Área | Reais | Brutos | FPO | Estimativa INEP | Nível |`,
      `| :--- | :---: | :---: | :---: | :---: | :--- |`
    ];
    stats.forEach(st => lines.push(`| ${st.area.short} | ${st.realHits}/${st.validTotal} | ${st.rawHits}/${st.validTotal} | ${st.fpo} | ${st.estScore.min}–${st.estScore.max} | ${st.level.name} |`));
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

    // Eventos do Simulado Misto Estratificado
    document.getElementById("selectMixedSize")?.addEventListener("change", e => {
      const s = sim();
      if (!s.config.mixedConfig) s.config.mixedConfig = { perArea: 45, sources: ["local_2026", "local_2025", "local_2024"], avoidRepeated: true };
      s.config.mixedConfig.perArea = Number(e.target.value);
      const answeredCount = Object.values(s.responses).filter(r => r && r.ans).length;
      if (answeredCount === 0) {
        s.mixedDeck = null;
        s.timers = {};
      }
      scheduleSave();
      renderSetupTab();
      tickTimers();
    });
    document.getElementById("cbMixedAvoidRepeated")?.addEventListener("change", e => {
      const s = sim();
      if (!s.config.mixedConfig) s.config.mixedConfig = { perArea: 45, sources: ["local_2026", "local_2025", "local_2024"], avoidRepeated: true };
      s.config.mixedConfig.avoidRepeated = e.target.checked;
      scheduleSave();
    });
    document.querySelectorAll(".mixed-src-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        const s = sim();
        if (!s.config.mixedConfig) s.config.mixedConfig = { perArea: 45, sources: ["local_2026", "local_2025", "local_2024"], avoidRepeated: true };
        const checked = Array.from(document.querySelectorAll(".mixed-src-cb:checked")).map(el => el.value);
        if (!checked.length) {
          cb.checked = true;
          alert("Selecione pelo menos 1 edição para sortear o simulado misto.");
          return;
        }
        s.config.mixedConfig.sources = checked;
        scheduleSave();
      });
    });
    document.getElementById("btnGenerateMixed")?.addEventListener("click", async () => {
      const s = sim();
      const answeredCount = Object.values(s.responses).filter(r => r && r.ans).length;
      if (answeredCount > 0) {
        const ok = confirm(`Este simulado já tem ${answeredCount} resposta(s) marcada(s). Sortear um novo caderno vai limpar as respostas deste simulado.\n\nDeseja continuar? (Dica: para preservar este histórico, clique em "+ Novo Simulado".)`);
        if (!ok) return;
        s.responses = {};
        s.reviews = {};
        s.timers = {};
        s.checkpoints = {};
        s.focusQ = 1;
      }
      const btn = document.getElementById("btnGenerateMixed");
      const sumEl = document.getElementById("mixedDeckSummary");
      btn.disabled = true;
      try {
        await generateMixedDeck(s, msg => { if (sumEl) sumEl.textContent = msg; });
        renderSetupTab();
      } catch {
        if (sumEl) sumEl.textContent = "Falha ao carregar uma das edições selecionadas. Tente apenas as edições Offline.";
      } finally {
        btn.disabled = false;
      }
    });

    // Modal de Backup Seguro (Bug 4 corrigido: nunca exporta sem criptografia se cancelar)
    document.getElementById("btnExportJson").addEventListener("click", openBackupModal);
    document.getElementById("btnCloseBackupModal").addEventListener("click", closeBackupModal);
    document.getElementById("btnCancelBackupModal").addEventListener("click", closeBackupModal);

    document.getElementById("btnConfirmEncryptedBackup").addEventListener("click", async () => {
      const pwd = document.getElementById("backupPasswordInput").value;
      const pwd2 = document.getElementById("backupPasswordConfirm").value;
      const err = document.getElementById("backupModalError");
      if (!pwd || pwd.length < 6) {
        err.textContent = "Digite uma senha com pelo menos 6 caracteres.";
        err.hidden = false;
        return;
      }
      if (pwd !== pwd2) {
        err.textContent = "As duas senhas não coincidem.";
        err.hidden = false;
        return;
      }
      try {
        const encrypted = await DB.encryptBackup(root, pwd);
        const dateTag = new Date().toISOString().slice(0, 10);
        downloadFile(`enem-raiox-seguro-${dateTag}.json`, JSON.stringify(encrypted, null, 2), "application/json");
        closeBackupModal();
      } catch (e) {
        err.textContent = "Erro ao criptografar: " + e.message;
        err.hidden = false;
      }
    });

    document.getElementById("btnConfirmPlainBackup").addEventListener("click", () => {
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadFile(`enem-raiox-backup-${dateTag}.json`, JSON.stringify(root, null, 2), "application/json");
      closeBackupModal();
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
    document.getElementById("selectEdition").addEventListener("change", async e => {
      const newVal = e.target.value;
      const prevVal = sim().config.editionId;
      const answeredCount = Object.values(sim().responses).filter(r => r && r.ans).length;

      // Proteção: não reaproveitar respostas marcadas silenciosamente em outra prova
      if (answeredCount > 0 && newVal !== prevVal) {
        const createNew = confirm(
          `Este simulado já tem ${answeredCount} resposta(s) marcada(s).\n\n` +
          `Trocar a prova alteraria o gabarito usado para corrigir essas respostas.\n\n` +
          `OK = Criar um NOVO simulado limpo com esta prova (recomendado)\n` +
          `Cancelar = Manter a prova atual sem alterar nada`
        );
        if (!createNew) {
          e.target.value = prevVal;
          return;
        }
        const n = root.simulations.length + 1;
        const edName = LOCAL_EDITIONS[newVal]?.name || API_EDITIONS[newVal]?.name || (newVal === "enem2024_azul" ? "ENEM 2024 Azul" : "Nova Prova");
        const newSim = createSimulation(`Diagnóstico #${n} — ${edName.split("—")[0].trim()}`, newVal);
        newSim.config.targets = { ...sim().config.targets };
        newSim.config.targetCourse = sim().config.targetCourse;
        newSim.config.weeklyHours = sim().config.weeklyHours;
        root.simulations.push(newSim);
        root.activeSimId = newSim.id;
      } else {
        sim().config.editionId = newVal;
        if (isLocalEdition(newVal)) sim().essay.theme = LOCAL_EDITIONS[newVal].essayTheme;
        else if (isApiEdition(newVal)) sim().essay.theme = API_EDITIONS[newVal].essayTheme;
        else if (newVal === "enem2024_azul") sim().essay.theme = D.editions.enem2024_azul.essayTheme;
      }

      if (hasQuestionBank(newVal)) {
        const cached = await DB.loadQuestionBank(newVal);
        if (cached) loadedBanks[newVal] = cached;
      }
      scheduleSave();
      renderSetupTab();
    });

    // Importar Caderno Completo de Questões (.json) para agregar provas novas (2025/2026+)
    document.getElementById("inputImportBankJson").addEventListener("change", e => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 15 * 1024 * 1024) {
        alert("Arquivo muito grande (limite 15MB).");
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = DB.sanitizeObject(JSON.parse(reader.result));
          let byKey = parsed?.byKey || null;
          // Também aceita array simples de questões [{ index, context, alternatives, correctAlternative }]
          if (!byKey && Array.isArray(parsed?.questions || parsed)) {
            const arr = parsed.questions || parsed;
            byKey = {};
            arr.forEach((q, i) => {
              const idx = Number(q.index) || (i + 1);
              byKey[String(idx)] = {
                index: idx,
                title: q.title || `Questão ${idx}`,
                context: q.context || q.question || "",
                files: Array.isArray(q.files) ? q.files : [],
                alternativesIntroduction: q.alternativesIntroduction || "",
                correctAlternative: (q.correctAlternative || q.label || "ANULADA").toUpperCase(),
                alternatives: Array.isArray(q.alternatives) ? q.alternatives.map((a, ai) =>
                  typeof a === "string" ? { letter: ["A","B","C","D","E"][ai], text: a, file: null } : { letter: a.letter, text: a.text || "", file: a.file || null }
                ) : []
              };
            });
          }
          const totalQ = byKey ? Object.keys(byKey).length : 0;
          if (!totalQ) {
            alert("Formato de caderno JSON não reconhecido.");
            return;
          }
          const bankId = "custom_bank_" + sim().id;
          const bankObj = { editionId: bankId, name: file.name.replace(/\.json$/i, ""), byKey };
          loadedBanks[bankId] = bankObj;
          await DB.saveQuestionBank(bankId, bankObj);
          sim().config.editionId = "custom";
          sim().config.customBankId = bankId;
          sim().config.customEditionName = bankObj.name;
          scheduleSave();
          document.getElementById("customBankStatus").textContent = `✓ ${totalQ} questões importadas!`;
          renderSetupTab();
        } catch {
          alert("Arquivo JSON inválido.");
        }
      };
      reader.readAsText(file);
    });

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

    document.querySelectorAll("#viewModeToggle .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        root.viewMode = btn.dataset.view;
        scheduleSave();
        renderExamTab();
      });
    });
    document.getElementById("filterQuestions").addEventListener("change", renderExamTab);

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

    document.getElementById("reviewAreaFilter").addEventListener("change", renderReviewTab);
    document.getElementById("reviewStatusFilter").addEventListener("change", renderReviewTab);

    document.getElementById("btnExportMarkdown").addEventListener("click", () => downloadFile("diagnostico-enem.md", buildMarkdownReport(), "text/markdown"));
    document.getElementById("btnPrintPdf").addEventListener("click", () => window.print());
    document.getElementById("btnShareReport").addEventListener("click", async () => {
      const text = buildMarkdownReport();
      if (navigator.share) {
        try { await navigator.share({ title: `ENEM Raio-X — ${sim().title}`, text }); return; } catch {}
      }
      await navigator.clipboard?.writeText(text);
      alert("Resumo copiado para a área de transferência!");
    });
  }

  function initUI() {
    let localTheme = null;
    try { localTheme = localStorage.getItem("enem_raiox_theme"); } catch {}
    if (localTheme && localTheme !== root.theme) root.theme = localTheme;
    applyTheme(root.theme || "dark");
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

    // Pré-carrega do cache offline se o simulado ativo usar edição completa, misto ou banco custom
    const activeEd = sim().config.editionId;
    if (isMixedEdition(activeEd) && sim().mixedDeck?.sources) {
      for (const src of sim().mixedDeck.sources) {
        const cached = await DB.loadQuestionBank(src);
        if (cached) loadedBanks[src] = cached;
      }
    } else {
      const bankKeyToLoad = activeEd === "custom" ? sim().config.customBankId : (hasQuestionBank(activeEd) ? activeEd : null);
      if (bankKeyToLoad) {
        const cached = await DB.loadQuestionBank(bankKeyToLoad);
        if (cached) loadedBanks[bankKeyToLoad] = cached;
      }
    }

    if (window.ENEM_PLANNER) window.ENEM_PLANNER.ensurePlanner(root);
    bindEvents();
    initUI();
    if (window.ENEM_SYNC) {
      window.ENEM_SYNC.init({
        getRoot: () => root,
        applyRemoteRoot: async remote => {
          root = { ...createDefaultRoot(), ...remote };
          if (!root.simulations || !root.simulations.length) root.simulations = [createSimulation()];
          if (window.ENEM_PLANNER) window.ENEM_PLANNER.ensurePlanner(root);
          await DB.save(root);
          initUI();
        }
      });
    }
  }

  boot();
})();
