// ==================== ENEM RAIO-X v4.0 — PLANEJADOR MED (CICLO + SRS + SISU) ====================
window.ENEM_PLANNER = (() => {
  const MAX_DAILY_REVIEWS = 8;
  const BLOCK_SECONDS = 60 * 60; // 1h00 atômica

  const AREA_META = {
    MT:  { name: "Matemática", color: "#f59e0b", short: "MT" },
    CN:  { name: "Ciências da Natureza", color: "#10b981", short: "CN" },
    FIS: { name: "Física (CN)", color: "#10b981", short: "Fís", parent: "CN" },
    QUI: { name: "Química (CN)", color: "#14b8a6", short: "Quím", parent: "CN" },
    BIO: { name: "Biologia (CN)", color: "#22c55e", short: "Bio", parent: "CN" },
    RED: { name: "Redação", color: "#ec4899", short: "RED" },
    LC:  { name: "Linguagens", color: "#3b82f6", short: "LC" },
    CH:  { name: "Humanas", color: "#8b5cf6", short: "CH" }
  };

  // Ciclo Atômico de 20 blocos de 1h00 = 20,0h exatas (7 CN, 6 MT, 3 RED, 2 LC, 2 CH)
  const CYCLE_BLOCKS = [
    { id: 1,  area: "MT",  title: "Matemática — Aritmética & Funções",    mode: "40/60", tip: "25m teoria objetiva (Onda 1→2) + 35m questões ENEM com cronômetro." },
    { id: 2,  area: "FIS", title: "Física — Mecânica & Energia",          mode: "40/60", tip: "25m teoria/fórmulas em folha em branco + 35m exercícios passo a passo." },
    { id: 3,  area: "LC",  title: "Linguagens — Estudo Reverso",          mode: "Reverso 15/85", tip: "Bateria de 15q ENEM (comando antes do texto) + análise dos distratores." },
    { id: 4,  area: "QUI", title: "Química — Geral & Estequiometria",     mode: "40/60", tip: "25m conceitos-chave + 35m questões ENEM sem pular conversão de unidades." },
    { id: 5,  area: "CH",  title: "Humanas — Manutenção Reversa",         mode: "Reverso 15/85", tip: "Você já está em 36/45: faça 15q ENEM e anote só os erros na fila espaçada." },
    { id: 6,  area: "MT",  title: "Matemática — Geometria Plana/Espacial",mode: "40/60", tip: "25m propriedades visuais + 35m questões ENEM (desenhe a figura sempre)." },
    { id: 7,  area: "QUI", title: "Química — Orgânica & Físico-Química",  mode: "40/60", tip: "25m funções/reações ou eletroquímica + 35m questões reais do ENEM." },
    { id: 8,  area: "RED", title: "Redação — Escrita Cronometrada",       mode: "Prática 1h15", tip: "Projeto de texto (10m) + redação completa cronometrada sem consulta." },
    { id: 9,  area: "BIO", title: "Biologia — Ecologia & Fisiologia",     mode: "40/60", tip: "25m mapa mental ativo (Active Recall) + 35m questões contextualizadas." },
    { id: 10, area: "LC",  title: "Linguagens — Gêneros & Interpretação", mode: "Reverso 15/85", tip: "15q ENEM focando em funções da linguagem, arte, tecnologia e literatura." },
    { id: 11, area: "MT",  title: "Matemática — Estatística & Probab.",   mode: "40/60", tip: "25m média/mediana/combinatória + 35m questões de gráficos e tabelas." },
    { id: 12, area: "FIS", title: "Física — Eletrodinâmica & Circuitos",  mode: "40/60", tip: "25m U=Ri, P=Ui, associação de resistores + 35m questões ENEM." },
    { id: 13, area: "CH",  title: "Humanas — Geografia & Atualidades",    mode: "Reverso 15/85", tip: "15q ENEM focando em geopolítica, meio ambiente, agrária e demografia." },
    { id: 14, area: "MT",  title: "Matemática — Lista Intercalada",       mode: "Intercalado", tip: "Misture 12–15 questões de 3 temas diferentes (simula alternância da prova)." },
    { id: 15, area: "RED", title: "Redação — Correção C1–C5 & Reescrita", mode: "Correção Ativa", tip: "Avalie C1–C5, registre no Diário e REESCREVA o seu parágrafo mais fraco." },
    { id: 16, area: "MT",  title: "Matemática — Ataque a Erros & FPOs",   mode: "Caderno Erros", tip: "Refaça sem olhar o gabarito os erros e chutes (FPO) acumulados da semana." },
    { id: 17, area: "BIO", title: "Biologia — Genética, Imuno & Evolução",mode: "40/60", tip: "25m teoria objetiva + 35m questões ENEM (cruzamentos, vacinas, DNA)." },
    { id: 18, area: "FIS", title: "Física — Ondulatória, Termo & Óptica", mode: "40/60", tip: "25m v=λf, calorimetria, lentes/espelhos + 35m questões do ENEM." },
    { id: 19, area: "RED", title: "Redação — Repertório & Estrutura C5",  mode: "Lapidação", tip: "Consolidar 3–4 repertórios coringa + revisar desvios recorrentes de C1/C3." },
    { id: 20, area: "MT",  title: "Matemática — Revisão & Velocidade",    mode: "Ritmo TRI", tip: "15q fáceis/médias cronometradas (meta: 2,5–3 min/q com 90%+ de acerto)." }
  ];

  // Trilha enxuta das 3 Ondas (alto retorno na TRI + pesos Medicina)
  const SYLLABUS_WAVES = [
    // ONDA 1 — Base Blindada (~60% da prova)
    { id: "mt_w1_1", wave: 1, area: "MT",  title: "Razão, Proporção e Regra de 3 (Simples/Composta)" },
    { id: "mt_w1_2", wave: 1, area: "MT",  title: "Porcentagem, Aumentos/Descontos e Juros" },
    { id: "mt_w1_3", wave: 1, area: "MT",  title: "Escalas, Unidades de Medida e Conversões" },
    { id: "mt_w1_4", wave: 1, area: "MT",  title: "Estatística (Média, Mediana, Moda) e Gráficos" },
    { id: "mt_w1_5", wave: 1, area: "MT",  title: "Equação e Função do 1º e 2º Grau" },
    { id: "mt_w1_6", wave: 1, area: "MT",  title: "Geometria Plana Básica (Áreas, Pitágoras, Semelhança)" },
    { id: "bio_w1_1", wave: 1, area: "BIO", title: "Ecologia (Cadeias, Ciclos Biogeoquímicos, Impactos)" },
    { id: "bio_w1_2", wave: 1, area: "BIO", title: "Citologia (Organelas, Membrana, Metabolismo)" },
    { id: "bio_w1_3", wave: 1, area: "BIO", title: "Fisiologia Humana e Imunologia / Vacinas" },
    { id: "qui_w1_1", wave: 1, area: "QUI", title: "Separação de Misturas e Propriedades da Matéria" },
    { id: "qui_w1_2", wave: 1, area: "QUI", title: "Ligações Químicas, Polaridade e Interações Intermoleculares" },
    { id: "qui_w1_3", wave: 1, area: "QUI", title: "Funções Orgânicas e Estequiometria Básica" },
    { id: "qui_w1_4", wave: 1, area: "QUI", title: "Ácidos, Bases, Sais e Escala de pH" },
    { id: "fis_w1_1", wave: 1, area: "FIS", title: "Cinemática (MU, MUV, Gráficos de Movimento)" },
    { id: "fis_w1_2", wave: 1, area: "FIS", title: "Leis de Newton, Trabalho, Energia e Potência" },
    { id: "fis_w1_3", wave: 1, area: "FIS", title: "Termometria e Calorimetria (Sensível/Latente)" },
    { id: "fis_w1_4", wave: 1, area: "FIS", title: "Circuitos Elétricos Básicos (U=Ri, P=Ui, Consumo kWh)" },
    { id: "red_w1_1", wave: 1, area: "RED", title: "Competência 5 (5 Elementos = 200/200 garantidos)" },
    { id: "red_w1_2", wave: 1, area: "RED", title: "Estrutura Dissertativa Limpa (Intro + D1 + D2 + Concl.)" },

    // ONDA 2 — Salto Competitivo (720 -> 800)
    { id: "mt_w2_1", wave: 2, area: "MT",  title: "Geometria Espacial (Prismas, Cilindros, Cones, Esferas)" },
    { id: "mt_w2_2", wave: 2, area: "MT",  title: "Projeção Ortogonal e Visão Espacial" },
    { id: "mt_w2_3", wave: 2, area: "MT",  title: "Probabilidade e Análise Combinatória" },
    { id: "mt_w2_4", wave: 2, area: "MT",  title: "Trigonometria, PA/PG e Função Exponencial/Log" },
    { id: "bio_w2_1", wave: 2, area: "BIO", title: "Genética Clássica, Molecular e Biotecnologia" },
    { id: "bio_w2_2", wave: 2, area: "BIO", title: "Evolução, Botânica e Doenças Parasitárias" },
    { id: "qui_w2_1", wave: 2, area: "QUI", title: "Termoquímica e Cinética Química" },
    { id: "qui_w2_2", wave: 2, area: "QUI", title: "Eletroquímica (Pilhas, Eletrólise, Oxirredução)" },
    { id: "qui_w2_3", wave: 2, area: "QUI", title: "Equilíbrio Químico, Soluções e Reações Orgânicas" },
    { id: "fis_w2_1", wave: 2, area: "FIS", title: "Ondulatória (Acústica, Fenômenos, v=λf)" },
    { id: "fis_w2_2", wave: 2, area: "FIS", title: "Óptica Geométrica e Hidrostática" },
    { id: "fis_w2_3", wave: 2, area: "FIS", title: "Eletromagnetismo e Associação Mista de Resistores" },
    { id: "lc_w2_1",  wave: 2, area: "LC",  title: "Funções da Linguagem, Gêneros e Variação Linguística" },
    { id: "ch_w2_1",  wave: 2, area: "CH",  title: "Brasil Colônia/República, Filosofia Política e Geopolítica" },
    { id: "red_w2_1", wave: 2, area: "RED", title: "Projeto de Texto & Autoria (C3 = 200) e Coesão (C4)" },

    // ONDA 3 — Lapidação Medicina 830+
    { id: "mt_w3_1", wave: 3, area: "MT",  title: "Combinatória Complexa, Logaritmos e Geometria Analítica" },
    { id: "qui_w3_1", wave: 3, area: "QUI", title: "Equilíbrio Iônico (Ka/Kb/Hidrólise) e Orgânica Avançada" },
    { id: "fis_w3_1", wave: 3, area: "FIS", title: "Circuitos Complexos, Geradores/Receptores e MHS" },
    { id: "bio_w3_1", wave: 3, area: "BIO", title: "Bioquímica Avançada e Genética de Populações" },
    { id: "red_w3_1", wave: 3, area: "RED", title: "Lapidação Gramatical Fina (C1 = 200) para 960+" }
  ];

  let uiRevealedId = null;
  let waveFilter = 1;
  let timerTickHandle = null;

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDaysIso(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(s / 60)).padStart(2, "0");
    const r = String(s % 60).padStart(2, "0");
    return `${m}:${r}`;
  }

  function createDefaultPlanner() {
    return {
      subTab: "today",
      cycleIndex: 0,
      cycleLap: 1,
      completedBlocks: [], // [{ blockId, area, date, iso }]
      blockTimer: { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS },
      srsQueue: [], // [{ id, area, title, note, priority, stage, dueDate, lastReviewed, source }]
      reviewsDoneToday: { date: todayIso(), count: 0 },
      syllabusDone: {}, // { topicId: "YYYY-MM-DD" }
      sisuWeights: { CN: 4, MT: 3, RED: 3, LC: 2, CH: 1 },
      sisuGoal: 830,
      simSliders: null, // { CN, MT, LC, CH, RED }
      essayLog: [] // [{ id, date, theme, c1, c2, c3, c4, c5, total, rewritten }]
    };
  }

  function ensurePlanner(root) {
    if (!root.planner || typeof root.planner !== "object") {
      root.planner = createDefaultPlanner();
    } else {
      const def = createDefaultPlanner();
      root.planner = {
        ...def,
        ...root.planner,
        sisuWeights: { ...def.sisuWeights, ...(root.planner.sisuWeights || {}) },
        blockTimer: { ...def.blockTimer, ...(root.planner.blockTimer || {}) },
        reviewsDoneToday: root.planner.reviewsDoneToday || def.reviewsDoneToday,
        syllabusDone: root.planner.syllabusDone || {},
        srsQueue: Array.isArray(root.planner.srsQueue) ? root.planner.srsQueue : [],
        completedBlocks: Array.isArray(root.planner.completedBlocks) ? root.planner.completedBlocks : [],
        essayLog: Array.isArray(root.planner.essayLog) ? root.planner.essayLog : []
      };
    }
    const today = todayIso();
    if (root.planner.reviewsDoneToday.date !== today) {
      root.planner.reviewsDoneToday = { date: today, count: 0 };
    }
    return root.planner;
  }

  function getBlockElapsed(t) {
    if (!t.running || !t.startedAt) return t.elapsedSec || 0;
    return (t.elapsedSec || 0) + Math.floor((Date.now() - t.startedAt) / 1000);
  }

  // Fila diária com Escudo Anti-Culpa (máx. 8/dia, priorizando FPO e CN/MT)
  function getDueQueue(planner) {
    const today = todayIso();
    const remainingCap = Math.max(0, MAX_DAILY_REVIEWS - (planner.reviewsDoneToday.count || 0));
    const due = planner.srsQueue.filter(it => (it.dueDate || today) <= today);
    const areaWeight = { CN: 4, FIS: 4, QUI: 4, BIO: 4, MT: 4, RED: 3, LC: 2, CH: 1 };
    due.sort((a, b) => {
      if ((b.priority || 0) !== (a.priority || 0)) return (b.priority || 0) - (a.priority || 0);
      const wa = areaWeight[a.area] || 1;
      const wb = areaWeight[b.area] || 1;
      if (wb !== wa) return wb - wa;
      return String(a.dueDate).localeCompare(String(b.dueDate));
    });
    return { totalDue: due.length, cappedDue: due.slice(0, remainingCap), remainingCap };
  }

  function rateSrsItem(planner, itemId, rating) {
    const it = planner.srsQueue.find(x => x.id === itemId);
    if (!it) return;
    const goodIntervals = [4, 10, 21, 35, 45];
    const easyIntervals = [14, 30, 45];
    let days = 1;
    if (rating === "again") {
      it.stage = 0;
      days = 1;
    } else if (rating === "good") {
      const idx = Math.min(it.stage || 0, goodIntervals.length - 1);
      days = goodIntervals[idx];
      it.stage = (it.stage || 0) + 1;
    } else if (rating === "easy") {
      const idx = Math.min(Math.floor((it.stage || 0) / 2), easyIntervals.length - 1);
      days = easyIntervals[idx];
      it.stage = (it.stage || 0) + 2;
    }
    it.lastReviewed = todayIso();
    it.dueDate = addDaysIso(days);
    planner.reviewsDoneToday.date = todayIso();
    planner.reviewsDoneToday.count = (planner.reviewsDoneToday.count || 0) + 1;
    uiRevealedId = null;
  }

  function importErrorsFromActiveSim(ctx) {
    const { root, activeSim, evaluateQuestion, getAreaForQuestion, getQuestionData, getTotalQuestions } = ctx;
    const p = ensurePlanner(root);
    const totalQ = getTotalQuestions(activeSim);
    const existingKeys = new Set(p.srsQueue.map(x => x.source).filter(Boolean));
    let added = 0;

    for (let q = 1; q <= totalQ; q++) {
      const ev = evaluateQuestion(q, activeSim);
      if (ev.status !== "fpo" && ev.status !== "alert" && ev.status !== "wrong") continue;
      const srcKey = `${activeSim.id}:Q${q}`;
      if (existingKeys.has(srcKey)) continue;

      const area = getAreaForQuestion(q, activeSim);
      const rev = activeSim.reviews?.[q] || {};
      const qData = getQuestionData(q, activeSim);
      const isFpo = ev.status === "fpo";
      const isAlert = ev.status === "alert";
      const tag = isFpo ? "FPO (Chute)" : isAlert ? "Alerta (C errado)" : "Erro";
      const topicTxt = rev.topic ? `${rev.topic}` : `Questão ${q}${qData?.sourceYear ? ` (ENEM ${qData.sourceYear})` : ""}`;
      const noteParts = [
        `Origem: ${activeSim.title} — Q${q} [${tag}]`,
        `Sua: ${ev.resp?.ans || "-"} (${ev.resp?.conf || "-"}) | Gabarito: ${ev.official || "?"}`,
        rev.cause ? `Causa: ${rev.cause}` : "",
        rev.note ? `Nota: ${rev.note}` : ""
      ].filter(Boolean);

      p.srsQueue.push({
        id: "srs_" + Date.now() + "_" + q + "_" + Math.random().toString(36).slice(2, 5),
        area: area.id,
        title: `${topicTxt} • Q${q}`,
        note: noteParts.join("\n"),
        priority: isFpo ? 2 : (isAlert ? 2 : 1),
        stage: 0,
        dueDate: todayIso(),
        lastReviewed: null,
        source: srcKey
      });
      existingKeys.add(srcKey);
      added++;
    }
    return added;
  }

  function calcWeightedAvg(scores, weights) {
    const keys = ["CN", "MT", "RED", "LC", "CH"];
    let sum = 0, wSum = 0;
    keys.forEach(k => {
      const w = Math.max(0, Number(weights[k]) || 0);
      sum += (Number(scores[k]) || 0) * w;
      wSum += w;
    });
    return wSum > 0 ? +(sum / wSum).toFixed(1) : 0;
  }

  function calcBlocksToday(planner) {
    const t = todayIso();
    return planner.completedBlocks.filter(b => b.date === t).length;
  }

  function calcBlocksLast7Days(planner) {
    const cutoff = addDaysIso(-6);
    return planner.completedBlocks.filter(b => b.date >= cutoff).length;
  }

  function render(ctx) {
    const container = document.getElementById("plannerRoot");
    if (!container) return;
    const p = ensurePlanner(ctx.root);

    // Sub-navegação enxuta de 3 abas
    const navHtml = `
      <div class="planner-subnav">
        <button class="seg-btn ${p.subTab === "today" ? "active" : ""}" data-subtab="today">🎯 Hoje (Execução)</button>
        <button class="seg-btn ${p.subTab === "cycle" ? "active" : ""}" data-subtab="cycle">🔁 Ciclo & Trilha</button>
        <button class="seg-btn ${p.subTab === "sisu" ? "active" : ""}" data-subtab="sisu">🎓 Metas & SISU</button>
      </div>
    `;

    let bodyHtml = "";
    if (p.subTab === "today") bodyHtml = renderTodayView(p, ctx);
    else if (p.subTab === "cycle") bodyHtml = renderCycleView(p, ctx);
    else bodyHtml = renderSisuView(p, ctx);

    container.innerHTML = navHtml + bodyHtml;
    bindPlannerEvents(container, p, ctx);
    syncBlockTimerUI(p);
  }

  // ==================== SUB-ABA 1: HOJE (ZERO DECISÃO) ====================
  function renderTodayView(p, ctx) {
    const { totalDue, cappedDue, remainingCap } = getDueQueue(p);
    const doneToday = p.reviewsDoneToday.count || 0;
    const blocksToday = calcBlocksToday(p);
    const blocksWeek = calcBlocksLast7Days(p);
    const curBlock = CYCLE_BLOCKS[p.cycleIndex % CYCLE_BLOCKS.length];
    const meta = AREA_META[curBlock.area] || { name: curBlock.area, color: "#3b82f6", short: curBlock.area };

    // Passo 1: Fila Espaçada
    let srsHtml = "";
    if (cappedDue.length > 0) {
      const card = cappedDue[0];
      const cMeta = AREA_META[card.area] || { name: card.area, color: "#3b82f6", short: card.area };
      const isRevealed = uiRevealedId === card.id;
      const backlogMsg = totalDue > cappedDue.length
        ? `<span class="muted" style="font-size:11px;">(Escudo anti-culpa ativo: exibindo ${cappedDue.length} de ${totalDue} vencidas hoje)</span>`
        : "";
      srsHtml = `
        <div class="srs-card">
          <div class="card-header-row" style="margin-bottom:8px;">
            <div>
              <span class="badge badge-blue" style="background:${cMeta.color}22;color:${cMeta.color};">${cMeta.name}</span>
              ${card.priority >= 2 ? `<span class="badge badge-red">Prioridade • FPO/Alerta</span>` : ""}
            </div>
            <span class="muted" style="margin:0;font-size:12px;">Restam ${cappedDue.length} hoje</span>
          </div>
          <div class="srs-title">${escapeHtml(card.title)}</div>
          ${isRevealed ? `
            <div class="srs-note">${escapeHtml(card.note || "Tente explicar o conceito/fórmula em voz alta e confira no material.").replace(/\n/g, "<br/>")}</div>
            <div class="srs-actions">
              <button class="btn srs-btn-again" data-srs-rate="again" data-srs-id="${card.id}">🔴 Errei<br/><small>+1 dia</small></button>
              <button class="btn srs-btn-good" data-srs-rate="good" data-srs-id="${card.id}">🟡 Bom<br/><small>+4–21d</small></button>
              <button class="btn srs-btn-easy" data-srs-rate="easy" data-srs-id="${card.id}">🟢 Fácil<br/><small>+14–45d</small></button>
            </div>
          ` : `
            <p class="muted" style="margin:6px 0 12px;">Resgate ativo: tente lembrar a regra, fórmula ou o motivo do erro antes de revelar.</p>
            <button class="btn btn-primary btn-sm" id="btnRevealSrs" data-srs-id="${card.id}">👁 Revelar Anotação</button>
          `}
          ${backlogMsg ? `<div style="margin-top:10px;">${backlogMsg}</div>` : ""}
        </div>
      `;
    } else if (p.srsQueue.length === 0) {
      srsHtml = `
        <div class="empty-state">
          Sua fila de revisão espaçada ainda está vazia.<br/>
          <button class="btn btn-primary btn-sm" id="btnQuickImportErrors" style="margin-top:10px;">⚡ Importar Erros & FPOs do Último Simulado</button>
        </div>
      `;
    } else {
      srsHtml = `
        <div class="srs-done-box">
          <strong>✓ Tudo em dia na revisão hoje!</strong>
          <div class="muted" style="margin:4px 0 0;">Você concluiu ${doneToday} revisão(ões) hoje (${p.srsQueue.length} itens protegidos na sua memória). Agora foque no Passo 2 abaixo.</div>
        </div>
      `;
    }

    const t = p.blockTimer;
    const elapsed = getBlockElapsed(t);
    const rem = Math.max(0, t.totalSec - elapsed);

    return `
      <div class="exam-stats-strip" style="margin-bottom:16px;">
        <div class="stat-chip"><div class="label">Revisões Hoje</div><div class="value" style="color:var(--success)">${doneToday}/${Math.min(MAX_DAILY_REVIEWS, doneToday + remainingCap)}</div></div>
        <div class="stat-chip"><div class="label">Blocos Hoje</div><div class="value">${blocksToday}h</div></div>
        <div class="stat-chip"><div class="label">Últimos 7 dias</div><div class="value" style="color:var(--primary)">${blocksWeek}/20h</div></div>
        <div class="stat-chip"><div class="label">Volta do Ciclo</div><div class="value">#${p.cycleLap} • B${curBlock.id}/20</div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header-row" style="margin-bottom:10px;">
            <div>
              <h2>Passo 1 — Revisão Espaçada (15 min)</h2>
              <p class="muted" style="margin:0;">Teto anti-culpa de 8 itens/dia • FPOs e CN/MT primeiro.</p>
            </div>
          </div>
          ${srsHtml}
          <div class="srs-quick-add">
            <select id="quickSrsArea">
              <option value="MT">MT</option><option value="FIS">Fís</option><option value="QUI">Quím</option>
              <option value="BIO">Bio</option><option value="RED">Red</option><option value="LC">LC</option><option value="CH">CH</option>
            </select>
            <input type="text" id="quickSrsTitle" placeholder="+ Adicionar fórmula/erro em 5s..." />
            <button class="btn btn-ghost btn-sm" id="btnQuickAddSrs">+</button>
          </div>
        </div>

        <div class="card" style="border-top:4px solid ${meta.color};">
          <div class="card-header-row" style="margin-bottom:8px;">
            <div>
              <span class="badge badge-blue">Bloco ${curBlock.id} de 20 • 1h00</span>
              <span class="badge badge-amber">${curBlock.mode}</span>
            </div>
            <button class="btn btn-ghost btn-sm" id="btnSkipBlock" title="Avançar sem contar hora">Pular →</button>
          </div>
          <h2 style="margin-bottom:4px;">Passo 2 — ${escapeHtml(curBlock.title)}</h2>
          <p class="muted" style="margin-bottom:14px;">${escapeHtml(curBlock.tip)}</p>

          <div class="planner-timer-box">
            <div class="planner-clock" id="plannerBlockClock">${formatMMSS(rem)}</div>
            <div class="btn-row">
              <button class="btn btn-primary btn-sm" id="btnBlockTimerToggle">${t.running ? "⏸ Pausar" : elapsed > 0 ? "▶ Retomar" : "▶ Iniciar 1h00"}</button>
              <button class="btn btn-ghost btn-sm" id="btnBlockTimerReset" title="Reiniciar 60 min">↺</button>
            </div>
          </div>

          <div class="btn-row" style="margin-top:14px;">
            <button class="btn btn-success" id="btnCompleteBlock" style="flex:1;">✓ Concluir Bloco & Avançar Ciclo</button>
          </div>
          <p class="muted" style="margin:10px 0 0;font-size:12px;">
            💡 Semanas pares (Simulado Quinzenal): use o botão <strong>"Simulado 60q (-3 blocos)"</strong> na aba <em>Ciclo & Trilha</em> para manter exatamente 20h/sem.
          </p>
        </div>
      </div>
    `;
  }

  // ==================== SUB-ABA 2: CICLO & TRILHA ====================
  function renderCycleView(p, ctx) {
    const blocksHtml = CYCLE_BLOCKS.map((b, idx) => {
      const m = AREA_META[b.area] || { color: "#3b82f6", short: b.area };
      const isCurrent = idx === (p.cycleIndex % CYCLE_BLOCKS.length);
      const isDoneInLap = idx < (p.cycleIndex % CYCLE_BLOCKS.length);
      return `
        <button class="cycle-tile ${isCurrent ? "current" : ""} ${isDoneInLap ? "done" : ""}" data-jump-block="${idx}" style="border-left:4px solid ${m.color};">
          <div class="cycle-tile-top">
            <strong>#${String(b.id).padStart(2, "0")} ${m.short}</strong>
            <span>${isCurrent ? "▶ Agora" : isDoneInLap ? "✓" : "1h"}</span>
          </div>
          <div class="cycle-tile-sub">${escapeHtml(b.title.split("—")[1]?.trim() || b.title)}</div>
        </button>
      `;
    }).join("");

    const filteredTopics = SYLLABUS_WAVES.filter(t => t.wave === waveFilter);
    const totalDone = Object.keys(p.syllabusDone).length;
    const pctSyllabus = Math.round((totalDone / SYLLABUS_WAVES.length) * 100);

    const topicsHtml = filteredTopics.map(t => {
      const doneDate = p.syllabusDone[t.id];
      const m = AREA_META[t.area] || { color: "#3b82f6", short: t.area };
      return `
        <label class="syllabus-row ${doneDate ? "done" : ""}">
          <input type="checkbox" class="cb-syllabus" data-topic-id="${t.id}" ${doneDate ? "checked" : ""} />
          <span class="badge" style="background:${m.color}22;color:${m.color};min-width:44px;text-align:center;">${m.short}</span>
          <span style="flex:1;">${escapeHtml(t.title)}</span>
          <span class="muted" style="margin:0;font-size:11px;">${doneDate ? `✓ ${doneDate}` : "Pendente"}</span>
        </label>
      `;
    }).join("");

    return `
      <div class="card" style="margin-bottom:16px;">
        <div class="card-header-row" style="margin-bottom:10px;">
          <div>
            <h2>Ciclo Atômico de 20 Blocos (20,0h/sem)</h2>
            <p class="muted" style="margin:0;">7h Natureza • 6h Matemática • 3h Redação • 2h Linguagens • 2h Humanas. Toque em um bloco para posicioná-lo como atual.</p>
          </div>
          <div class="btn-row">
            <button class="btn btn-primary btn-sm" id="btnImportSimErrors">⚡ Importar Erros & FPOs</button>
            <button class="btn btn-ghost btn-sm" id="btnSimuladoSub3" title="Registra Simulado Quinzenal de 3h dentro das 20h">📝 Simulado (-3 blocos)</button>
          </div>
        </div>
        <div class="cycle-grid">${blocksHtml}</div>
      </div>

      <div class="card">
        <div class="card-header-row" style="margin-bottom:10px;">
          <div>
            <h2>Trilha de Conteúdos por Onda (${totalDone}/${SYLLABUS_WAVES.length} • ${pctSyllabus}%)</h2>
            <p class="muted" style="margin:0;">Ao marcar um assunto como estudado, ele entra automaticamente na Revisão Espaçada (+1 dia).</p>
          </div>
          <div class="segmented">
            <button class="seg-btn ${waveFilter === 1 ? "active" : ""}" data-wave="1">Onda 1 (Base)</button>
            <button class="seg-btn ${waveFilter === 2 ? "active" : ""}" data-wave="2">Onda 2 (800)</button>
            <button class="seg-btn ${waveFilter === 3 ? "active" : ""}" data-wave="3">Onda 3 (830+)</button>
          </div>
        </div>
        <div class="syllabus-list">${topicsHtml}</div>
      </div>
    `;
  }

  // ==================== SUB-ABA 3: METAS, PESOS SISU & REDAÇÃO ====================
  function renderSisuView(p, ctx) {
    const D = window.ENEM_DATA;
    const stats = ctx.computeAreaStats(ctx.activeSim);
    const byArea = {};
    stats.forEach(st => { byArea[st.area.id] = st; });
    const essayScore = ctx.getEssayTotal(ctx.activeSim) || (p.essayLog.length ? p.essayLog[p.essayLog.length - 1].total : 0);

    const curScores = {
      CN: byArea.CN?.estScore?.mid || 500,
      MT: byArea.MT?.estScore?.mid || 500,
      LC: byArea.LC?.estScore?.mid || 500,
      CH: byArea.CH?.estScore?.mid || 500,
      RED: essayScore || 600
    };
    const curWeighted = calcWeightedAvg(curScores, p.sisuWeights);

    // Inicializa sliders com os acertos reais atuais se ainda não mexidos
    if (!p.simSliders) {
      p.simSliders = {
        CN: Math.min(45, byArea.CN?.realHits || 16),
        MT: Math.min(45, byArea.MT?.realHits || 15),
        LC: Math.min(45, byArea.LC?.realHits || 29),
        CH: Math.min(45, byArea.CH?.realHits || 36),
        RED: essayScore || 880
      };
    }

    const simScores = {
      CN: D.estimateTRI("CN", p.simSliders.CN).mid,
      MT: D.estimateTRI("MT", p.simSliders.MT).mid,
      LC: D.estimateTRI("LC", p.simSliders.LC).mid,
      CH: D.estimateTRI("CH", p.simSliders.CH).mid,
      RED: Number(p.simSliders.RED) || 0
    };
    const simWeighted = calcWeightedAvg(simScores, p.sisuWeights);
    const wSum = Object.values(p.sisuWeights).reduce((a, b) => a + (Number(b) || 0), 0);
    const diffGoal = +(p.sisuGoal - curWeighted).toFixed(1);

    const essayRows = p.essayLog.slice().reverse().map(e => `
      <div class="essay-log-row">
        <div>
          <strong>${escapeHtml(e.theme)}</strong>
          <div class="muted" style="margin:0;font-size:11px;">${e.date} • C1:${e.c1} C2:${e.c2} C3:${e.c3} C4:${e.c4} C5:${e.c5} ${e.rewritten ? "• ✓ Reescrita" : ""}</div>
        </div>
        <div class="btn-row">
          <span class="badge ${e.total >= 920 ? "badge-green" : e.total >= 800 ? "badge-blue" : "badge-amber"}">${e.total}/1000</span>
          <button class="btn btn-danger-ghost btn-sm" data-del-essay="${e.id}">✕</button>
        </div>
      </div>
    `).join("");

    return `
      <div class="grid-2" style="margin-bottom:16px;">
        <div class="card">
          <div class="card-header-row" style="margin-bottom:8px;">
            <h2>Pesos SISU — Medicina (Soma: ${wSum})</h2>
            <div class="btn-row">
              <button class="btn btn-ghost btn-sm" id="btnPresetMed">Med (4/3/3/2/1)</button>
              <button class="btn btn-ghost btn-sm" id="btnPresetSimple">Simples (1x)</button>
            </div>
          </div>
          <div class="targets-grid" style="margin-bottom:12px;">
            <div class="target-item"><span>Natureza</span><input type="number" class="sisu-w" data-w="CN" min="1" max="5" step="0.5" value="${p.sisuWeights.CN}" /></div>
            <div class="target-item"><span>Matemática</span><input type="number" class="sisu-w" data-w="MT" min="1" max="5" step="0.5" value="${p.sisuWeights.MT}" /></div>
            <div class="target-item"><span>Redação</span><input type="number" class="sisu-w" data-w="RED" min="1" max="5" step="0.5" value="${p.sisuWeights.RED}" /></div>
            <div class="target-item"><span>Linguagens</span><input type="number" class="sisu-w" data-w="LC" min="1" max="5" step="0.5" value="${p.sisuWeights.LC}" /></div>
            <div class="target-item"><span>Humanas</span><input type="number" class="sisu-w" data-w="CH" min="1" max="5" step="0.5" value="${p.sisuWeights.CH}" /></div>
          </div>
          <div class="kpi-grid" style="margin-bottom:0;">
            <div class="kpi-card">
              <div class="label">Média Ponderada Atual</div>
              <div class="value" style="color:var(--primary)">${curWeighted}</div>
              <div class="sub">${essayScore ? `Redação: ${essayScore}` : "Redação ref. 600 (faça o Marco Zero)"}</div>
            </div>
            <div class="kpi-card">
              <div class="label">Meta Medicina</div>
              <div class="value" style="color:var(--success)">${p.sisuGoal}</div>
              <div class="sub">${diffGoal > 0 ? `Faltam +${diffGoal} pts` : "Meta atingida ✓"}</div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header-row" style="margin-bottom:8px;">
            <div>
              <h2>Simulador de Salto até 830+</h2>
              <p class="muted" style="margin:0;">Arraste os acertos e veja o impacto na Média Ponderada:</p>
            </div>
            <div class="essay-total-pill" id="simWeightedVal">${simWeighted}</div>
          </div>
          ${[
            { k: "CN", label: "Natureza", max: 45, step: 1, val: p.simSliders.CN, est: simScores.CN },
            { k: "MT", label: "Matemática", max: 45, step: 1, val: p.simSliders.MT, est: simScores.MT },
            { k: "LC", label: "Linguagens", max: 45, step: 1, val: p.simSliders.LC, est: simScores.LC },
            { k: "CH", label: "Humanas", max: 45, step: 1, val: p.simSliders.CH, est: simScores.CH },
            { k: "RED", label: "Redação", max: 1000, step: 20, val: p.simSliders.RED, est: simScores.RED }
          ].map(sl => `
            <div class="slider-row">
              <div class="slider-top">
                <span><strong>${sl.label}</strong> (peso ${p.sisuWeights[sl.k]})</span>
                <span>${sl.k === "RED" ? `${sl.val}/1000` : `${sl.val}/45 → ~${sl.est} pts`}</span>
              </div>
              <input type="range" class="sisu-slider" data-sl="${sl.k}" min="${sl.k === "RED" ? 400 : 5}" max="${sl.max}" step="${sl.step}" value="${sl.val}" />
            </div>
          `).join("")}
        </div>
      </div>

      <div class="card">
        <h2>✍ Diário Semanal de Redação (Meta 960+)</h2>
        <p class="muted">Registre sua redação semanal (Marco Zero + 1 por semana) e marque quando reescrever o pior parágrafo.</p>
        <div class="form-row" style="margin-bottom:8px;">
          <input type="text" id="essayLogTheme" placeholder="Tema da redação (ex: Marco Zero — ENEM 2026 SUS)" />
          <label class="check-item"><input type="checkbox" id="essayLogRewritten" /> <span>Reescrevi o pior parágrafo</span></label>
        </div>
        <div class="targets-grid" style="margin-bottom:10px;">
          ${["C1", "C2", "C3", "C4", "C5"].map(c => `
            <div class="target-item"><span>${c}</span><input type="number" id="essayLog${c}" min="0" max="200" step="40" value="160" /></div>
          `).join("")}
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddEssayLog">+ Salvar Redação no Diário</button>
        <div class="essay-log-list" style="margin-top:14px;">
          ${essayRows || `<div class="empty-state">Nenhuma redação registrada ainda. Comece pelo seu <strong>Marco Zero</strong>!</div>`}
        </div>
      </div>
    `;
  }

  function syncBlockTimerUI(p) {
    const el = document.getElementById("plannerBlockClock");
    if (!el) return;
    const t = p.blockTimer;
    const rem = Math.max(0, t.totalSec - getBlockElapsed(t));
    el.textContent = formatMMSS(rem);
    if (rem === 0 && t.running) {
      t.elapsedSec = t.totalSec;
      t.running = false;
      t.startedAt = null;
      const btn = document.getElementById("btnBlockTimerToggle");
      if (btn) btn.textContent = "✓ 1h00 Concluída!";
    }
  }

  function bindPlannerEvents(container, p, ctx) {
    // Sub-abas
    container.querySelectorAll("[data-subtab]").forEach(btn => {
      btn.addEventListener("click", () => {
        p.subTab = btn.dataset.subtab;
        ctx.scheduleSave();
        render(ctx);
      });
    });

    // SRS: Revelar e Avaliar (3 botões)
    container.querySelector("#btnRevealSrs")?.addEventListener("click", e => {
      uiRevealedId = e.currentTarget.dataset.srsId;
      render(ctx);
    });
    container.querySelectorAll("[data-srs-rate]").forEach(btn => {
      btn.addEventListener("click", () => {
        rateSrsItem(p, btn.dataset.srsId, btn.dataset.srsRate);
        ctx.scheduleSave();
        render(ctx);
      });
    });

    // Quick Add SRS (5 segundos)
    const quickAdd = () => {
      const inp = container.querySelector("#quickSrsTitle");
      const area = container.querySelector("#quickSrsArea")?.value || "MT";
      const title = (inp?.value || "").trim();
      if (!title) return;
      p.srsQueue.push({
        id: "srs_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
        area,
        title,
        note: "Adicionado manualmente para revisão espaçada.",
        priority: (area === "MT" || area === "FIS" || area === "QUI" || area === "BIO") ? 1 : 0,
        stage: 0,
        dueDate: todayIso(),
        lastReviewed: null,
        source: null
      });
      ctx.scheduleSave();
      render(ctx);
    };
    container.querySelector("#btnQuickAddSrs")?.addEventListener("click", quickAdd);
    container.querySelector("#quickSrsTitle")?.addEventListener("keydown", e => { if (e.key === "Enter") quickAdd(); });

    // Importar erros/FPOs do simulado ativo
    const doImport = () => {
      const added = importErrorsFromActiveSim(ctx);
      ctx.scheduleSave();
      alert(added > 0
        ? `✓ ${added} erro(s)/FPO(s) do simulado ativo importados para a Fila de Revisão Espaçada!`
        : "Nenhum erro ou FPO novo para importar deste simulado (ou todos já estão na fila).");
      render(ctx);
    };
    container.querySelector("#btnQuickImportErrors")?.addEventListener("click", doImport);
    container.querySelector("#btnImportSimErrors")?.addEventListener("click", doImport);

    // Cronômetro do bloco de 1h00
    container.querySelector("#btnBlockTimerToggle")?.addEventListener("click", () => {
      const t = p.blockTimer;
      if (t.running) {
        t.elapsedSec = getBlockElapsed(t);
        t.running = false;
        t.startedAt = null;
      } else {
        t.running = true;
        t.startedAt = Date.now();
      }
      ctx.scheduleSave();
      render(ctx);
    });
    container.querySelector("#btnBlockTimerReset")?.addEventListener("click", () => {
      p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
      ctx.scheduleSave();
      render(ctx);
    });

    // Concluir Bloco & Avançar Ciclo
    container.querySelector("#btnCompleteBlock")?.addEventListener("click", () => {
      const cur = CYCLE_BLOCKS[p.cycleIndex % CYCLE_BLOCKS.length];
      p.completedBlocks.push({ blockId: cur.id, area: cur.area, date: todayIso(), iso: new Date().toISOString() });
      p.cycleIndex++;
      if (p.cycleIndex >= CYCLE_BLOCKS.length) {
        p.cycleIndex = 0;
        p.cycleLap = (p.cycleLap || 1) + 1;
      }
      p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
      ctx.scheduleSave();
      render(ctx);
    });

    container.querySelector("#btnSkipBlock")?.addEventListener("click", () => {
      p.cycleIndex = (p.cycleIndex + 1) % CYCLE_BLOCKS.length;
      p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
      ctx.scheduleSave();
      render(ctx);
    });

    // Simulado quinzenal substitui 3 blocos (mantendo 20h)
    container.querySelector("#btnSimuladoSub3")?.addEventListener("click", () => {
      if (!confirm("Registrar Simulado Quinzenal (3h) dentro das 20h da semana?\n\nIsso avança 3 blocos no ciclo atual automaticamente.")) return;
      for (let i = 0; i < 3; i++) {
        const cur = CYCLE_BLOCKS[p.cycleIndex % CYCLE_BLOCKS.length];
        p.completedBlocks.push({ blockId: cur.id, area: "SIM", date: todayIso(), iso: new Date().toISOString() });
        p.cycleIndex++;
        if (p.cycleIndex >= CYCLE_BLOCKS.length) { p.cycleIndex = 0; p.cycleLap = (p.cycleLap || 1) + 1; }
      }
      ctx.scheduleSave();
      render(ctx);
    });

    // Pular para bloco clicado no grid
    container.querySelectorAll("[data-jump-block]").forEach(btn => {
      btn.addEventListener("click", () => {
        p.cycleIndex = Number(btn.dataset.jumpBlock);
        p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
        p.subTab = "today";
        ctx.scheduleSave();
        render(ctx);
      });
    });

    // Trilha de Ondas
    container.querySelectorAll("[data-wave]").forEach(btn => {
      btn.addEventListener("click", () => {
        waveFilter = Number(btn.dataset.wave);
        render(ctx);
      });
    });
    container.querySelectorAll(".cb-syllabus").forEach(cb => {
      cb.addEventListener("change", () => {
        const tid = cb.dataset.topicId;
        const topic = SYLLABUS_WAVES.find(x => x.id === tid);
        if (cb.checked) {
          p.syllabusDone[tid] = todayIso();
          if (topic && !p.srsQueue.some(x => x.source === `syl:${tid}`)) {
            p.srsQueue.push({
              id: "srs_" + Date.now() + "_" + tid,
              area: topic.area,
              title: topic.title,
              note: `Tópico concluído na Onda ${topic.wave}. Faça 2 questões ou resgate ativo de folha em branco.`,
              priority: topic.wave === 1 ? 1 : 0,
              stage: 0,
              dueDate: addDaysIso(1),
              lastReviewed: null,
              source: `syl:${tid}`
            });
          }
        } else {
          delete p.syllabusDone[tid];
        }
        ctx.scheduleSave();
        render(ctx);
      });
    });

    // Pesos SISU & Presets
    container.querySelector("#btnPresetMed")?.addEventListener("click", () => {
      p.sisuWeights = { CN: 4, MT: 3, RED: 3, LC: 2, CH: 1 };
      ctx.scheduleSave();
      render(ctx);
    });
    container.querySelector("#btnPresetSimple")?.addEventListener("click", () => {
      p.sisuWeights = { CN: 1, MT: 1, RED: 1, LC: 1, CH: 1 };
      ctx.scheduleSave();
      render(ctx);
    });
    container.querySelectorAll(".sisu-w").forEach(inp => {
      inp.addEventListener("change", () => {
        p.sisuWeights[inp.dataset.w] = Math.max(0.5, Number(inp.value) || 1);
        ctx.scheduleSave();
        render(ctx);
      });
    });
    container.querySelectorAll(".sisu-slider").forEach(sl => {
      sl.addEventListener("input", () => {
        p.simSliders[sl.dataset.sl] = Number(sl.value);
        ctx.scheduleSave();
        render(ctx);
      });
    });

    // Diário de Redação
    container.querySelector("#btnAddEssayLog")?.addEventListener("click", () => {
      const theme = (container.querySelector("#essayLogTheme")?.value || "").trim() || "Redação Semanal";
      const c1 = Number(container.querySelector("#essayLogC1")?.value) || 0;
      const c2 = Number(container.querySelector("#essayLogC2")?.value) || 0;
      const c3 = Number(container.querySelector("#essayLogC3")?.value) || 0;
      const c4 = Number(container.querySelector("#essayLogC4")?.value) || 0;
      const c5 = Number(container.querySelector("#essayLogC5")?.value) || 0;
      const rewritten = Boolean(container.querySelector("#essayLogRewritten")?.checked);
      p.essayLog.push({
        id: "red_" + Date.now(),
        date: todayIso(),
        theme, c1, c2, c3, c4, c5,
        total: Math.min(1000, c1 + c2 + c3 + c4 + c5),
        rewritten
      });
      ctx.scheduleSave();
      render(ctx);
    });
    container.querySelectorAll("[data-del-essay]").forEach(btn => {
      btn.addEventListener("click", () => {
        p.essayLog = p.essayLog.filter(x => x.id !== btn.dataset.delEssay);
        ctx.scheduleSave();
        render(ctx);
      });
    });

    // Tick do cronômetro de 1h00 a cada segundo
    if (!timerTickHandle) {
      timerTickHandle = setInterval(() => {
        if (ctx.root?.planner?.blockTimer?.running) syncBlockTimerUI(ctx.root.planner);
      }, 1000);
    }
  }

  return { createDefaultPlanner, ensurePlanner, render };
})();
