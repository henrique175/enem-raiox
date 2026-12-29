// ==================== ENEM RAIO-X v4.3 — PLANEJADOR MED (AULAS VERIFICADAS + PRÉ-TESTE 5Q) ====================
window.ENEM_PLANNER = (() => {
  const MAX_DAILY_REVIEWS = 8;
  const BLOCK_SECONDS = 60 * 60;

  const AREA_META = {
    MT:  { name: "Matemática", color: "#f59e0b", short: "MT", examArea: "MT" },
    CN:  { name: "Natureza", color: "#10b981", short: "CN", examArea: "CN" },
    FIS: { name: "Física", color: "#10b981", short: "Fís", examArea: "CN" },
    QUI: { name: "Química", color: "#14b8a6", short: "Quím", examArea: "CN" },
    BIO: { name: "Biologia", color: "#22c55e", short: "Bio", examArea: "CN" },
    RED: { name: "Redação", color: "#ec4899", short: "RED", examArea: null },
    LC:  { name: "Linguagens", color: "#3b82f6", short: "LC", examArea: "LC" },
    CH:  { name: "Humanas", color: "#8b5cf6", short: "CH", examArea: "CH" }
  };

  const CYCLE_BLOCKS = [
    { id: 1,  area: "MT",  title: "Matemática — Aritmética & Funções",     mode: "40/60", tip: "Pré-teste 5q → 25m aula só onde travou + 35m questões." },
    { id: 2,  area: "FIS", title: "Física — Mecânica & Energia",           mode: "40/60", tip: "Pré-teste 5q → 25m fórmulas ativas + 35m questões ENEM." },
    { id: 3,  area: "LC",  title: "Linguagens — Estudo Reverso",           mode: "Reverso", tip: "15q ENEM (comando primeiro) + análise de erros." },
    { id: 4,  area: "QUI", title: "Química — Geral & Estequiometria",      mode: "40/60", tip: "Pré-teste 5q → 25m aula objetiva + 35m questões ENEM." },
    { id: 5,  area: "CH",  title: "Humanas — Manutenção Reversa",          mode: "Reverso", tip: "15q ENEM + anotar apenas os erros na fila." },
    { id: 6,  area: "MT",  title: "Matemática — Geometria",                mode: "40/60", tip: "Pré-teste 5q → 25m aula visual + 35m questões ENEM." },
    { id: 7,  area: "QUI", title: "Química — Orgânica & Físico-Química",   mode: "40/60", tip: "Pré-teste 5q → 25m funções/reações + 35m questões." },
    { id: 8,  area: "RED", title: "Redação — Escrita Cronometrada",        mode: "1h15", tip: "Projeto de texto + redação completa sem consulta." },
    { id: 9,  area: "BIO", title: "Biologia — Ecologia & Fisiologia",      mode: "40/60", tip: "Pré-teste 5q → 25m resgate ativo + 35m questões ENEM." },
    { id: 10, area: "LC",  title: "Linguagens — Gêneros & Interpretação",  mode: "Reverso", tip: "15q ENEM focando em distratores." },
    { id: 11, area: "MT",  title: "Matemática — Estatística & Probab.",    mode: "40/60", tip: "Pré-teste 5q → 25m teoria + 35m gráficos/probabilidade." },
    { id: 12, area: "FIS", title: "Física — Eletrodinâmica & Circuitos",   mode: "40/60", tip: "Pré-teste 5q → 25m U=Ri, P=Ui + 35m questões." },
    { id: 13, area: "CH",  title: "Humanas — Geografia & Atualidades",     mode: "Reverso", tip: "15q ENEM de geopolítica, agrária e ambiente." },
    { id: 14, area: "MT",  title: "Matemática — Lista Intercalada",        mode: "Misto", tip: "15q misturando 3 temas diferentes." },
    { id: 15, area: "RED", title: "Redação — Correção & Reescrita",        mode: "Ativa", tip: "Avalie C1–C5 e reescreva o pior parágrafo." },
    { id: 16, area: "MT",  title: "Matemática — Erros & FPOs",             mode: "Revisão", tip: "Refaça os erros e chutes (FPO) da semana." },
    { id: 17, area: "BIO", title: "Biologia — Genética & Evolução",        mode: "40/60", tip: "Pré-teste 5q → 25m teoria objetiva + 35m questões." },
    { id: 18, area: "FIS", title: "Física — Ondulatória, Termo & Óptica",  mode: "40/60", tip: "Pré-teste 5q → 25m v=λf, calorimetria, lentes + 35m." },
    { id: 19, area: "RED", title: "Redação — Repertório & C5",             mode: "Lapidação", tip: "Consolidar 3–4 repertórios coringa + C1/C3." },
    { id: 20, area: "MT",  title: "Matemática — Velocidade TRI",           mode: "Ritmo", tip: "15q fáceis/médias cronometradas (meta 90%)." }
  ];

  // 38 Tópicos com palavras-chave para filtragem automática do Pré-Teste de 5 questões reais do ENEM
  const SYLLABUS_WAVES = [
    { id: "mt_w1_1",  wave: 1, area: "MT",  title: "Razão, Proporção e Regra de 3", kw: ["razao", "proporc", "diretamente", "inversamente", "litros", "minutos", "vazao"] },
    { id: "mt_w1_2",  wave: 1, area: "MT",  title: "Porcentagem e Juros", kw: ["%", "porcent", "desconto", "juros", "taxa", "aumento", "lucro", "imposto"] },
    { id: "mt_w1_3",  wave: 1, area: "MT",  title: "Escalas e Conversão de Unidades", kw: ["escala", "mapa", "1:", "quilometro", "centimetro", "metro", "milimetro", "hecta"] },
    { id: "mt_w1_4",  wave: 1, area: "MT",  title: "Estatística (Média, Mediana, Moda) e Gráficos", kw: ["media", "mediana", "moda", "grafico", "tabela", "desvio", "pesquisa"] },
    { id: "mt_w1_5",  wave: 1, area: "MT",  title: "Função do 1º e 2º Grau", kw: ["funcao", "parabola", "maximo", "minimo", "f(x)", "linear", "quadratica", "vertice"] },
    { id: "mt_w1_6",  wave: 1, area: "MT",  title: "Geometria Plana Básica", kw: ["area", "triangulo", "retangulo", "circulo", "perimetro", "quadrado", "pitagoras", "raio"] },
    { id: "bio_w1_1", wave: 1, area: "BIO", title: "Ecologia e Ciclos Biogeoquímicos", kw: ["ecologia", "especie", "biodiversidade", "carbono", "nitrogenio", "floresta", "cadeia", "ecossistema", "poluicao"] },
    { id: "bio_w1_2", wave: 1, area: "BIO", title: "Citologia e Metabolismo", kw: ["celula", "mitocondria", "membrana", "fotossintese", "respiracao", "cloroplasto", "organela", "atp"] },
    { id: "bio_w1_3", wave: 1, area: "BIO", title: "Fisiologia Humana e Imunologia", kw: ["vacina", "anticorpo", "sangue", "hormonio", "insulina", "imun", "sistema nervoso", "digest", "virus", "bacteria"] },
    { id: "qui_w1_1", wave: 1, area: "QUI", title: "Separação de Misturas e Propriedades", kw: ["destilacao", "filtracao", "decantacao", "mistura", "densidade", "ebulicao", "solubilidade", "extracao"] },
    { id: "qui_w1_2", wave: 1, area: "QUI", title: "Ligações e Interações Intermoleculares", kw: ["polar", "apolar", "ligacao", "hidrogenio", "intermolecular", "ionica", "covalente", "soluvel"] },
    { id: "qui_w1_3", wave: 1, area: "QUI", title: "Funções Orgânicas e Estequiometria", kw: ["mol", "massa molar", "estequiometr", "alcool", "ester", "amina", "acido carboxilico", "carbono", "reacao"] },
    { id: "qui_w1_4", wave: 1, area: "QUI", title: "Ácidos, Bases, Sais e pH", kw: ["ph", "acido", "base", "alcalin", "neutraliz", "sal", "hidroxido"] },
    { id: "fis_w1_1", wave: 1, area: "FIS", title: "Cinemática e Gráficos", kw: ["velocidade", "aceleracao", "m/s", "km/h", "trajetoria", "movimento", "deslocamento"] },
    { id: "fis_w1_2", wave: 1, area: "FIS", title: "Leis de Newton, Trabalho e Energia", kw: ["forca", "atrito", "energia", "trabalho", "potencia", "newton", "gravidade", "massa"] },
    { id: "fis_w1_3", wave: 1, area: "FIS", title: "Termometria e Calorimetria", kw: ["calor", "temperatura", "termic", "calorimetro", "celsius", "dilatacao", "conducao", "conveccao"] },
    { id: "fis_w1_4", wave: 1, area: "FIS", title: "Circuitos Elétricos Básicos (U=Ri, P=Ui)", kw: ["resistor", "corrente", "tensao", "volts", "watt", "kwh", "circuito", "lampada", "eletric"] },
    { id: "red_w1_1", wave: 1, area: "RED", title: "Competência 5 (5 Elementos = 200)", kw: [] },
    { id: "red_w1_2", wave: 1, area: "RED", title: "Estrutura Dissertativa Limpa (700 → 880+)", kw: [] },

    { id: "mt_w2_1",  wave: 2, area: "MT",  title: "Geometria Espacial e Projeção Ortogonal", kw: ["volume", "cilindro", "prisma", "cone", "esfera", "cubo", "projecao", "ortogonal", "poliedro"] },
    { id: "mt_w2_3",  wave: 2, area: "MT",  title: "Probabilidade e Análise Combinatória", kw: ["probabilidade", "chance", "sorteio", "combinac", "maneiras", "distintas", "permut", "dado"] },
    { id: "mt_w2_4",  wave: 2, area: "MT",  title: "Trigonometria, PA/PG e Exponencial/Log", kw: ["seno", "cosseno", "tangente", "log", "exponencial", "progressao", "angulo", "graus"] },
    { id: "bio_w2_1", wave: 2, area: "BIO", title: "Genética e Biotecnologia", kw: ["gene", "dna", "rna", "cromossomo", "alelo", "mutacao", "transgenico", "heranca", "proteina"] },
    { id: "bio_w2_2", wave: 2, area: "BIO", title: "Evolução, Botânica e Parasitoses", kw: ["selecao natural", "evolucao", "planta", "folha", "semente", "parasita", "mosquito", "dengue", "malaria"] },
    { id: "qui_w2_1", wave: 2, area: "QUI", title: "Termoquímica e Cinética", kw: ["entalpia", "exotermic", "endotermic", "combustao", "catalisador", "velocidade da reacao", "kj"] },
    { id: "qui_w2_2", wave: 2, area: "QUI", title: "Eletroquímica (Pilhas e Eletrólise)", kw: ["pilha", "bateria", "eletrolise", "oxidacao", "reducao", "anodo", "catodo", "potencial"] },
    { id: "qui_w2_3", wave: 2, area: "QUI", title: "Equilíbrio Químico, Soluções e Orgânica", kw: ["equilibrio", "concentracao", "solucao", "esterificacao", "saponificacao", "hidrolise", "polimero"] },
    { id: "fis_w2_1", wave: 2, area: "FIS", title: "Ondulatória e Acústica", kw: ["onda", "frequencia", "hertz", "som", "sonor", "comprimento de onda", "ressonancia", "doppler"] },
    { id: "fis_w2_2", wave: 2, area: "FIS", title: "Óptica Geométrica e Hidrostática", kw: ["luz", "lente", "espelho", "refracao", "reflexao", "pressao", "empuxo", "flutua", "profundidade"] },
    { id: "fis_w2_3", wave: 2, area: "FIS", title: "Eletromagnetismo e Circuitos Mistos", kw: ["magnet", "ima", "bobina", "inducao", "paralelo", "serie", "resistencia equivalente"] },
    { id: "lc_w2_1",  wave: 2, area: "LC",  title: "Funções da Linguagem, Gêneros e Variação", kw: ["linguagem", "variacao", "oralidade", "genero", "interlocutor", "poema", "cronica", "propaganda"] },
    { id: "ch_w2_1",  wave: 2, area: "CH",  title: "Brasil, Filosofia Política e Geopolítica", kw: ["brasil", "colonia", "republica", "escrav", "democracia", "filosof", "estado", "geopolitic", "territorio"] },
    { id: "red_w2_1", wave: 2, area: "RED", title: "Autoria (C3) e Coesão (C4) → 940+", kw: [] },

    { id: "mt_w3_1",  wave: 3, area: "MT",  title: "Combinatória Complexa, Log e Analítica", kw: ["cartesiano", "circunferencia", "log", "combinat", "equacao da reta", "coordenadas"] },
    { id: "qui_w3_1", wave: 3, area: "QUI", title: "Equilíbrio Iônico e Orgânica Avançada", kw: ["isomer", "quiral", "tampao", "hidrolise", "ka", "constante", "ioniz"] },
    { id: "fis_w3_1", wave: 3, area: "FIS", title: "Geradores/Receptores e MHS", kw: ["gerador", "forca eletromotriz", "oscilacao", "pendulo", "harmonico", "mola"] },
    { id: "bio_w3_1", wave: 3, area: "BIO", title: "Bioquímica Avançada e Populações", kw: ["enzima", "aminoacido", "nucleotideo", "populac", "deriva", "alelo", "proteina"] },
    { id: "red_w3_1", wave: 3, area: "RED", title: "Lapidação Gramatical (C1) → 960+", kw: [] }
  ];

  // Diagnóstico real (diagnostico-enem (1).md — 29/12/2026) + Redação 700 (informado externamente)
  const DEFAULT_BASELINE = {
    title: "Diagnóstico #1 — ENEM 2026 Completo",
    date: "29/12/2026",
    weeklyHours: 20,
    areas: {
      LC:  { real: 29, total: 45, raw: 31, fpo: 2, estMin: 578, estMax: 626, estMid: 602, level: "Nível 3" },
      CH:  { real: 36, total: 45, raw: 36, fpo: 0, estMin: 652, estMax: 698, estMid: 675, level: "Nível 4" },
      CN:  { real: 16, total: 45, raw: 19, fpo: 3, estMin: 528, estMax: 568, estMid: 548, level: "Nível 2" },
      MT:  { real: 15, total: 44, raw: 21, fpo: 6, estMin: 555, estMax: 610, estMid: 582, level: "Nível 2" },
      RED: { score: 700, target: 960, external: true, sourceNote: "Informado externamente" }
    }
  };

  function createInitialDiagQueue() {
    const t = todayIso();
    return [
      { id: "diag_mt_fpo", area: "MT",  title: "Auditar os 6 FPOs (Chute X) de Matemática", note: "15/44 reais vs. 21/44 brutos no ENEM 2026. Refaça sem olhar o gabarito.", priority: 2, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:mt_fpo" },
      { id: "diag_cn_fpo", area: "CN",  title: "Auditar os 3 FPOs (Chute X) de Natureza", note: "16/45 reais vs. 19/45 brutos. Natureza tem peso 4 em Medicina.", priority: 2, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:cn_fpo" },
      { id: "diag_red_700", area: "RED", title: "Redação (700 • informada externamente): fechar C5 = 200", note: "Ponto de partida 700 (informado externamente). Garantir os 5 elementos na C5 e revisar C3 para subir a 880+.", priority: 2, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:red700" },
      { id: "diag_mt_w1a", area: "MT",  title: "Onda 1 MT: Razão, Proporção, Porcentagem e Escala", note: "Meta Fase 1: 15/44 → 27/44.", priority: 1, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:mt_w1a" },
      { id: "diag_fis_w1", area: "FIS", title: "Onda 1 Física: Cinemática, Newton e Circuitos (U=Ri)", note: "Base de CN (16/45 → 26/45 na Fase 1).", priority: 1, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:fis_w1" },
      { id: "diag_qui_w1", area: "QUI", title: "Onda 1 Química: Interações e Estequiometria", note: "Polaridade, funções orgânicas e estequiometria básica.", priority: 1, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:qui_w1" },
      { id: "diag_bio_w1", area: "BIO", title: "Onda 1 Biologia: Ecologia, Citologia e Imuno", note: "Retorno rápido em Ciências da Natureza.", priority: 1, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:bio_w1" },
      { id: "diag_lc_fpo", area: "LC",  title: "Auditar os 2 FPOs de Linguagens", note: "29/45 reais (31 brutos). Treino de comando antes do texto.", priority: 1, stage: 0, dueDate: t, lastReviewed: null, source: "diag2026:lc_fpo" }
    ];
  }

  const LOVE_NOTES = [
    "Um bloquinho de cada vez, Janaína. Tenho um orgulho enorme da sua dedicação — Medicina já tem o seu nome! 🩺💛",
    "Não precisa ser perfeito hoje, só constante. Você é muito mais capaz do que imagina, Jana! ✨",
    "Cada questão revisada hoje é um passo mais perto do seu jaleco. Estou torcendo por você em cada detalhe! 💛",
    "Respira fundo, confia no seu processo e vai no seu ritmo. Eu acredito demais em você, Janaína! 🌿",
    "Seu esforço silencioso de hoje vai virar o sorriso mais bonito no dia da aprovação. Você consegue! 🩺",
    "Se o dia estiver cansado, faça só 1 bloco ou as revisões. Cuidar de você também faz parte da aprovação 💛",
    "Olha o quanto você já avançou! Cada minuto focado aqui está construindo o seu futuro na Medicina ✨"
  ];

  const BLOCK_CHEERS = [
    "Mais 1h garantida, Janaína! Orgulho demais de você 💛",
    "Bloco concluído! Um passo lindo rumo à Medicina 🩺✨",
    "Mandou muito bem, Jana! Dá uma respirada e bebe água 💧",
    "Constância de futura médica! Parabéns por mais esse bloco 💛"
  ];

  function getGreetingForJanaina() {
    const h = new Date().getHours();
    if (h < 12) return "Bom dia, Janaína ☀️";
    if (h < 18) return "Boa tarde, Janaína 💛";
    return "Boa noite, Janaína ✨";
  }

  function getDailyLoveNote() {
    const dayNum = Math.floor(Date.now() / 86400000);
    return LOVE_NOTES[dayNum % LOVE_NOTES.length];
  }

  let uiRevealedId = null;
  let waveFilter = 1;
  let devFilter = "all"; // "all" | "done" | "pending"
  let timerTickHandle = null;
  // Estado efêmero do Modal de Estudo (Pré-Teste 5q + Aulas)
  let studyState = null; // { topicId, step: "gate"|"quiz"|"lessons", loading: false, questions: [], qIdx: 0, chosen: null, hits: 0 }

  function normText(s) {
    return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function addDaysIso(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function parseDiagnosisMarkdown(mdText) {
    const out = JSON.parse(JSON.stringify(DEFAULT_BASELINE));
    const titleM = mdText.match(/^#\s+Diagnóstico ENEM Raio-X\s+[—-]\s+(.+)$/m);
    if (titleM) out.title = titleM[1].trim();
    const dateM = mdText.match(/Data:\s*([0-9/]+)/i);
    if (dateM) out.date = dateM[1].trim();
    const hoursM = mdText.match(/Carga:\s*(\d+)/i);
    if (hoursM) out.weeklyHours = Number(hoursM[1]) || 20;

    const mapArea = [
      { key: "LC", re: /\|\s*Linguagens\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)[–-](\d+)\s*\|\s*([^|]+)\|/i },
      { key: "CH", re: /\|\s*Humanas\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)[–-](\d+)\s*\|\s*([^|]+)\|/i },
      { key: "CN", re: /\|\s*Natureza\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)[–-](\d+)\s*\|\s*([^|]+)\|/i },
      { key: "MT", re: /\|\s*Matemática\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\/(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)[–-](\d+)\s*\|\s*([^|]+)\|/i }
    ];
    let matched = 0;
    mapArea.forEach(({ key, re }) => {
      const m = mdText.match(re);
      if (m) {
        const min = Number(m[6]), max = Number(m[7]);
        out.areas[key] = {
          real: Number(m[1]), total: Number(m[2]), raw: Number(m[3]), fpo: Number(m[5]),
          estMin: min, estMax: max, estMid: Math.round((min + max) / 2), level: m[8].trim()
        };
        matched++;
      }
    });
    const redM = mdText.match(/\|\s*\*\*Redação\*\*\s*\|\s*\*\*(\d+)\/1000\*\*/i);
    if (redM && Number(redM[1]) > 0) {
      out.areas.RED = { score: Number(redM[1]), target: 960, external: false, sourceNote: "Diagnóstico .md" };
    }
    return matched >= 1 ? out : null;
  }

  function createDefaultPlanner() {
    return {
      subTab: "today",
      cycleIndex: 0,
      cycleLap: 1,
      completedBlocks: [],
      blockTimer: { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS },
      srsQueue: createInitialDiagQueue(),
      reviewsDoneToday: { date: todayIso(), count: 0 },
      syllabusDone: {},
      preTests: {}, // { topicId: { score, total, date } }
      baselineDiag: JSON.parse(JSON.stringify(DEFAULT_BASELINE)),
      sisuWeights: { CN: 4, MT: 3, RED: 3, LC: 2, CH: 1 },
      sisuGoal: 830,
      simSliders: { CN: 16, MT: 15, LC: 29, CH: 36, RED: 700 },
      essayLog: [
        { id: "red_ext_700", date: "29/12/2026", theme: "Redação Diagnóstica (Informado externamente)", c1: 140, c2: 140, c3: 140, c4: 140, c5: 140, total: 700, rewritten: false, external: true }
      ]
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
        baselineDiag: root.planner.baselineDiag || def.baselineDiag,
        sisuWeights: { ...def.sisuWeights, ...(root.planner.sisuWeights || {}) },
        blockTimer: { ...def.blockTimer, ...(root.planner.blockTimer || {}) },
        reviewsDoneToday: root.planner.reviewsDoneToday || def.reviewsDoneToday,
        syllabusDone: root.planner.syllabusDone || {},
        preTests: root.planner.preTests || {},
        srsQueue: Array.isArray(root.planner.srsQueue) && root.planner.srsQueue.length ? root.planner.srsQueue : def.srsQueue,
        completedBlocks: Array.isArray(root.planner.completedBlocks) ? root.planner.completedBlocks : [],
        essayLog: Array.isArray(root.planner.essayLog) ? root.planner.essayLog : def.essayLog
      };
      if (!root.planner.baselineDiag.areas?.RED?.score) {
        root.planner.baselineDiag.areas.RED = { ...DEFAULT_BASELINE.areas.RED };
        if (root.planner.simSliders && root.planner.simSliders.RED === 880) root.planner.simSliders.RED = 700;
      }
      if (!root.planner.essayLog.length) root.planner.essayLog = def.essayLog;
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

  function getDueQueue(planner) {
    const today = todayIso();
    const remainingCap = Math.max(0, MAX_DAILY_REVIEWS - (planner.reviewsDoneToday.count || 0));
    const due = planner.srsQueue.filter(it => (it.dueDate || today) <= today);
    const areaWeight = { CN: 4, FIS: 4, QUI: 4, BIO: 4, MT: 4, RED: 3, LC: 2, CH: 1 };
    due.sort((a, b) => {
      if ((b.priority || 0) !== (a.priority || 0)) return (b.priority || 0) - (a.priority || 0);
      const wa = areaWeight[a.area] || 1, wb = areaWeight[b.area] || 1;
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
    if (rating === "again") { it.stage = 0; days = 1; }
    else if (rating === "good") { days = goodIntervals[Math.min(it.stage || 0, goodIntervals.length - 1)]; it.stage = (it.stage || 0) + 1; }
    else if (rating === "easy") { days = easyIntervals[Math.min(Math.floor((it.stage || 0) / 2), easyIntervals.length - 1)]; it.stage = (it.stage || 0) + 2; }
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
      const tag = ev.status === "fpo" ? "FPO" : ev.status === "alert" ? "Alerta C" : "Erro";
      const topicTxt = rev.topic || `Questão ${q}${qData?.sourceYear ? ` (ENEM ${qData.sourceYear})` : ""}`;
      const refEd = activeSim.config.editionId === "mixed_all"
        ? activeSim.mixedDeck?.items?.[q]?.editionId || null
        : activeSim.config.editionId;
      const refQ = activeSim.config.editionId === "mixed_all"
        ? activeSim.mixedDeck?.items?.[q]?.origIndex || q
        : q;

      p.srsQueue.push({
        id: "srs_" + Date.now() + "_" + q + "_" + Math.random().toString(36).slice(2, 5),
        area: area.id, title: `${topicTxt} • Q${q}`,
        note: `[${tag}] Sua: ${ev.resp?.ans || "-"} | Gab: ${ev.official || "?"}${rev.note ? ` — ${rev.note}` : ""}`,
        priority: ev.status === "fpo" || ev.status === "alert" ? 2 : 1,
        stage: 0, dueDate: todayIso(), lastReviewed: null, source: srcKey,
        refEdition: refEd, refQ
      });
      existingKeys.add(srcKey);
      added++;
    }
    return added;
  }

  // ==================== MOTOR DE QUESTÕES POR TÓPICO (TAGS EXATAS + FALLBACK) ====================
  async function loadPreTestQuestions(topic, ctx, count = 5) {
    const areaMap = { LC: [6, 45], CH: [46, 90], CN: [91, 135], MT: [136, 180] };
    const meta = AREA_META[topic.area];
    if (!meta || !meta.examArea) return [];
    const [startQ, endQ] = areaMap[meta.examArea];

    const editions = ["local_2026", "local_2025", "local_2024"];
    for (const edId of editions) {
      if (!ctx.loadedBanks[edId]) {
        try { await ctx.ensureQuestionBank(edId); } catch {}
      }
    }

    const picked = [];
    const used = new Set();

    // 1. Primeiro usa o mapeamento pré-classificado exato (question_tags.js)
    const exactRefs = (window.ENEM_QUESTION_TAGS && window.ENEM_QUESTION_TAGS[topic.id]) || [];
    const shuffledExact = exactRefs.slice().sort(() => Math.random() - 0.5);
    for (const [edId, qNum] of shuffledExact) {
      if (picked.length >= count) break;
      const bank = ctx.loadedBanks[edId];
      const qObj = bank?.byKey?.[String(qNum)];
      if (!qObj || !qObj.correctAlternative || qObj.correctAlternative === "ANULADA") continue;
      const key = `${edId}:${qNum}`;
      if (used.has(key)) continue;
      used.add(key);
      picked.push({ ...qObj, year: bank.year || Number(edId.replace("local_", "")), origQ: qNum });
    }

    // 2. Se precisar completar até count, usa fallback por palavras-chave na mesma área
    if (picked.length < count) {
      const kws = (topic.kw || []).map(normText);
      const fallback = [];
      for (const edId of editions) {
        const bank = ctx.loadedBanks[edId];
        if (!bank?.byKey) continue;
        const yr = bank.year || Number(edId.replace("local_", ""));
        for (let q = startQ; q <= endQ; q++) {
          const key = `${edId}:${q}`;
          if (used.has(key)) continue;
          const qObj = bank.byKey[String(q)];
          if (!qObj || !qObj.correctAlternative || qObj.correctAlternative === "ANULADA") continue;
          const fullTxt = normText((qObj.context || "") + " " + (qObj.alternatives || []).map(a => a.text || "").join(" "));
          const score = kws.reduce((acc, kw) => acc + (fullTxt.includes(kw) ? 1 : 0), 0);
          fallback.push({ ...qObj, year: yr, origQ: q, matchScore: score, rand: Math.random() });
        }
      }
      fallback.sort((a, b) => (b.matchScore - a.matchScore) || (a.rand - b.rand));
      for (const item of fallback) {
        if (picked.length >= count) break;
        picked.push(item);
      }
    }
    return picked;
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

  function render(ctx) {
    const container = document.getElementById("plannerRoot");
    if (!container) return;
    const p = ensurePlanner(ctx.root);

    const navHtml = `
      <div class="planner-subnav">
        <button class="seg-btn ${p.subTab === "today" ? "active" : ""}" data-subtab="today">🎯 Hoje</button>
        <button class="seg-btn ${p.subTab === "cycle" ? "active" : ""}" data-subtab="cycle">🔁 Ciclo & Trilha</button>
        <button class="seg-btn ${p.subTab === "progress" ? "active" : ""}" data-subtab="progress">📈 Desenvolvimento</button>
        <button class="seg-btn ${p.subTab === "sisu" ? "active" : ""}" data-subtab="sisu">🎓 Metas & SISU</button>
      </div>
    `;

    let bodyHtml = "";
    if (p.subTab === "today") bodyHtml = renderTodayView(p);
    else if (p.subTab === "cycle") bodyHtml = renderCycleView(p);
    else if (p.subTab === "progress") bodyHtml = renderProgressView(p, ctx);
    else bodyHtml = renderSisuView(p, ctx);

    const modalHtml = studyState ? renderStudyModal(p, ctx) : "";
    container.innerHTML = navHtml + bodyHtml + modalHtml;
    bindPlannerEvents(container, p, ctx);
    syncBlockTimerUI(p);
  }

  // ==================== MODAL DE ESTUDO (PRÉ-TESTE 5Q COM PULAR + AULAS VERIFICADAS) ====================
  function renderStudyModal(p, ctx) {
    const topic = SYLLABUS_WAVES.find(t => t.id === studyState.topicId);
    if (!topic) return "";
    const m = AREA_META[topic.area] || { name: topic.area, color: "#3b82f6", examArea: null };
    const lessons = (window.ENEM_LESSONS && window.ENEM_LESSONS[topic.id]) || [];
    const savedPre = p.preTests?.[topic.id] || null;
    const isDone = Boolean(p.syllabusDone[topic.id]);

    let contentHtml = "";

    if (studyState.step === "gate") {
      contentHtml = `
        <div class="pretest-gate">
          <div style="font-size:15px;font-weight:700;margin-bottom:6px;">⚡ Regra das 5 Questões Antes da Aula</div>
          <p class="muted" style="margin:0 0 14px;">
            Resolva <strong>5 questões reais do ENEM</strong> deste assunto antes de assistir à aula para medir seu nível real (se acertar 4 ou 5/5, você pode pular a aula!).
          </p>
          ${savedPre ? `<div class="badge badge-blue" style="margin-bottom:12px;">Último pré-teste: ${savedPre.score}/${savedPre.total} (${savedPre.date})</div>` : ""}
          <div class="btn-row" style="flex-direction:column;align-items:stretch;">
            <button class="btn btn-primary" id="btnStartPreTest" ${studyState.loading ? "disabled" : ""}>
              ${studyState.loading ? "⏳ Preparando 5 questões reais do ENEM..." : "⚡ Fazer 5 Questões Antes da Aula"}
            </button>
            <button class="btn btn-ghost" id="btnSkipPreTest">⏭ Pular teste e ir direto para as aulas</button>
          </div>
        </div>
      `;
    } else if (studyState.step === "quiz") {
      const q = studyState.questions[studyState.qIdx];
      if (!q) {
        studyState.step = "lessons";
        return renderStudyModal(p, ctx);
      }
      const extraImgs = (q.files || [])
        .filter(url => ctx.isAllowedImageUrl(url) && !(q.context || "").includes(url))
        .map(url => `<img src="${url}" alt="Imagem da questão" loading="lazy" />`).join("");
      const stemHtml = ctx.renderSafeMarkdown(q.context || "") + extraImgs;
      const altsHtml = (q.alternatives || []).map(a => {
        let cls = "alt-card";
        if (studyState.chosen) {
          if (a.letter === q.correctAlternative) cls += " pretest-correct";
          else if (a.letter === studyState.chosen) cls += " pretest-wrong";
        }
        return `
          <button class="${cls}" data-pre-ans="${a.letter}" ${studyState.chosen ? "disabled" : ""}>
            <span class="alt-letter">${a.letter}</span>
            <div class="alt-body">${escapeHtml(a.text)}</div>
          </button>
        `;
      }).join("");

      contentHtml = `
        <div class="card-header-row" style="margin-bottom:8px;">
          <span class="badge badge-blue">Questão ${studyState.qIdx + 1}/${studyState.questions.length} • ENEM ${q.year} (Q${q.origQ})</span>
          <button class="btn btn-ghost btn-sm" id="btnSkipPreTest">⏭ ${studyState.mode === "srs" ? "Fechar" : "Pular para aulas"}</button>
        </div>
        <div class="q-stem" style="max-height:260px;overflow-y:auto;">${stemHtml}</div>
        <div class="alt-list">${altsHtml}</div>
        ${studyState.chosen ? `
          <div class="card-header-row" style="margin-top:10px;">
            <span class="badge ${studyState.chosen === q.correctAlternative ? "badge-green" : "badge-red"}">
              ${studyState.chosen === q.correctAlternative ? "✓ Acertou!" : `✕ Gabarito: ${q.correctAlternative}`}
            </span>
            <button class="btn btn-primary btn-sm" id="btnNextPreQ">
              ${studyState.qIdx < studyState.questions.length - 1 ? "Próxima →" : (studyState.mode === "srs" ? "Concluir Revisão ✓" : "Ver Resultado & Aulas →")}
            </button>
          </div>
        ` : ""}
      `;
    } else {
      // Etapa "lessons": Veredito do pré-teste (se feito) + Lista de subtópicos com links verificados
      let verdictHtml = "";
      if (savedPre) {
        if (savedPre.score >= 4) {
          verdictHtml = `<div class="srs-done-box" style="margin-bottom:12px;text-align:left;">🟢 <strong>Arrasou, Janaína! (${savedPre.score}/5):</strong> você já domina bem este assunto! Pode pular a aula com tranquilidade e marcar como concluído 💛</div>`;
        } else if (savedPre.score >= 2) {
          verdictHtml = `<div class="alert-banner" style="margin-bottom:12px;">🟡 <strong>Boa base, Jana (${savedPre.score}/5):</strong> você já sabe boa parte! Veja só a aula do subtópico onde travou — rapidinho você fecha isso ✨</div>`;
        } else {
          verdictHtml = `<div class="alert-banner" style="margin-bottom:12px;border-color:var(--danger);">💛 <strong>Fica tranquila, Janaína (${savedPre.score}/5):</strong> descobrir isso agora é ouro puro! Assista às aulas com calma que já já esse assunto vira ponto garantido.</div>`;
        }
      }

      const lessonsHtml = lessons.length
        ? lessons.map(l => `
            <a class="lesson-link-card" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer">
              <div style="flex:1;min-width:0;">
                <div class="lesson-subtopic">${escapeHtml(l.subtopic)}</div>
                <div class="lesson-title">${escapeHtml(l.title)}</div>
                <div class="lesson-meta">📺 ${escapeHtml(l.channel)} • <span style="color:var(--success)">✓ 3× verificada</span></div>
              </div>
              <span class="btn btn-primary btn-sm" style="flex-shrink:0;">▶ Ver</span>
            </a>
          `).join("")
        : `<div class="empty-state">Nenhuma aula vinculada a este tópico.</div>`;

      contentHtml = `
        ${verdictHtml}
        <div class="lessons-list">${lessonsHtml}</div>
        <div class="btn-row" style="margin-top:14px;justify-content:space-between;">
          ${m.examArea ? `<div class="btn-row"><button class="btn btn-ghost btn-sm" id="btnRedoPreTest">⚡ 5q Pré-Teste</button><button class="btn btn-primary btn-sm" id="btnStartList15">📝 Lista 15q</button></div>` : `<span></span>`}
          <button class="btn ${isDone ? "btn-ghost" : "btn-success"} btn-sm" id="btnMarkTopicDoneModal">
            ${isDone ? "✓ Já concluído" : "✓ Concluir Tópico (+1d Revisão)"}
          </button>
        </div>
      `;
    }

    return `
      <div class="modal-backdrop" id="studyModalBackdrop">
        <div class="modal-box study-modal-box">
          <div class="card-header-row" style="margin-bottom:10px;">
            <div>
              <span class="badge" style="background:${m.color}22;color:${m.color};">${m.name} • Onda ${topic.wave}</span>
              <h3 style="margin:4px 0 0;">${escapeHtml(topic.title)}</h3>
            </div>
            <button class="btn btn-ghost btn-sm" id="btnCloseStudyModal">✕</button>
          </div>
          ${contentHtml}
        </div>
      </div>
    `;
  }

  // ==================== SUB-ABA 1: HOJE (MINIMALISTA — 2 PASSOS) ====================
  function renderTodayView(p) {
    const { cappedDue, remainingCap } = getDueQueue(p);
    const doneToday = p.reviewsDoneToday.count || 0;
    const blocksToday = p.completedBlocks.filter(b => b.date === todayIso()).length;
    const blocksWeek = p.completedBlocks.filter(b => b.date >= addDaysIso(-6)).length;
    const curBlock = CYCLE_BLOCKS[p.cycleIndex % CYCLE_BLOCKS.length];
    const meta = AREA_META[curBlock.area] || { name: curBlock.area, color: "#3b82f6", short: curBlock.area };

    // Encontra o próximo tópico pendente desta área na Trilha para abrir direto do cartão Hoje
    const suggestedTopic = SYLLABUS_WAVES.find(t => t.area === curBlock.area && !p.syllabusDone[t.id])
      || SYLLABUS_WAVES.find(t => t.area === curBlock.area);

    let srsHtml = "";
    if (cappedDue.length > 0) {
      const card = cappedDue[0];
      const cMeta = AREA_META[card.area] || { name: card.area, color: "#3b82f6" };
      const isRevealed = uiRevealedId === card.id;
      srsHtml = `
        <div class="srs-card">
          <div class="card-header-row" style="margin-bottom:6px;">
            <span class="badge" style="background:${cMeta.color}22;color:${cMeta.color};">${cMeta.name}</span>
            <span class="muted" style="margin:0;font-size:12px;">${cappedDue.length} restante(s)</span>
          </div>
          <div class="srs-title">${escapeHtml(card.title)}</div>
          ${isRevealed ? `
            <div class="srs-note">${escapeHtml(card.note || "Tente explicar o conceito antes de avançar.").replace(/\n/g, "<br/>")}</div>
            <div class="srs-actions">
              <button class="btn srs-btn-again" data-srs-rate="again" data-srs-id="${card.id}">🔴 Errei<br/><small>1d</small></button>
              <button class="btn srs-btn-good" data-srs-rate="good" data-srs-id="${card.id}">🟡 Bom<br/><small>4–21d</small></button>
              <button class="btn srs-btn-easy" data-srs-rate="easy" data-srs-id="${card.id}">🟢 Fácil<br/><small>14–45d</small></button>
            </div>
          ` : `
            <div class="btn-row" style="margin-top:8px;">
              <button class="btn btn-primary btn-sm" id="btnRevealSrs" data-srs-id="${card.id}">👁 Revelar</button>
              ${card.refEdition && card.refQ ? `<button class="btn btn-ghost btn-sm" id="btnRedoSrsQuestion" data-srs-id="${card.id}">📝 Refazer Questão</button>` : ""}
            </div>
          `}
        </div>
      `;
    } else {
      srsHtml = `<div class="srs-done-box"><strong>✓ Revisões em dia hoje, Janaína!</strong><div class="muted" style="margin:4px 0 0;font-size:12.5px;">Que orgulho de você — sua memória está cada vez mais forte 💛</div></div>`;
    }

    const t = p.blockTimer;
    const elapsed = getBlockElapsed(t);
    const rem = Math.max(0, t.totalSec - elapsed);

    return `
      <div class="jana-banner">
        <div class="jana-greet">${getGreetingForJanaina()}</div>
        <div class="jana-note">${getDailyLoveNote()}</div>
      </div>

      <div class="planner-strip">
        <span>Revisões: <strong>${doneToday}/${Math.min(MAX_DAILY_REVIEWS, doneToday + remainingCap)}</strong></span>
        <span>Hoje: <strong>${blocksToday}h</strong></span>
        <span>Semana: <strong>${blocksWeek}/20h</strong></span>
        <span>Ciclo: <strong>B${curBlock.id}/20</strong></span>
      </div>

      <div class="grid-2">
        <div class="card">
          <h2 style="margin-bottom:10px;">1. Revisão Espaçada</h2>
          ${srsHtml}
          <div class="srs-quick-add">
            <select id="quickSrsArea">
              <option value="MT">MT</option><option value="FIS">Fís</option><option value="QUI">Quím</option>
              <option value="BIO">Bio</option><option value="RED">Red</option><option value="LC">LC</option><option value="CH">CH</option>
            </select>
            <input type="text" id="quickSrsTitle" placeholder="+ Novo item rápido..." />
            <button class="btn btn-ghost btn-sm" id="btnQuickAddSrs">+</button>
          </div>
        </div>

        <div class="card" style="border-top:4px solid ${meta.color};">
          <div class="card-header-row" style="margin-bottom:6px;">
            <span class="badge badge-blue">Bloco ${curBlock.id}/20 • ${curBlock.mode}</span>
            <button class="btn btn-ghost btn-sm" id="btnSkipBlock">Pular →</button>
          </div>
          <h2 style="margin-bottom:4px;">2. ${escapeHtml(curBlock.title)}</h2>
          <p class="muted" style="margin-bottom:12px;">${escapeHtml(curBlock.tip)}</p>

          <div class="planner-timer-box">
            <div class="planner-clock" id="plannerBlockClock">${formatMMSS(rem)}</div>
            <div class="btn-row">
              <button class="btn btn-primary btn-sm" id="btnBlockTimerToggle">${t.running ? "⏸ Pausar" : elapsed > 0 ? "▶ Retomar" : "▶ Iniciar 1h"}</button>
              <button class="btn btn-ghost btn-sm" id="btnBlockTimerReset">↺</button>
            </div>
          </div>

          <div class="btn-row" style="margin-top:12px;">
            ${suggestedTopic ? `<button class="btn btn-ghost" data-open-study="${suggestedTopic.id}" style="flex:1;">📚 Pré-Teste 5q & Aulas</button>` : ""}
            <button class="btn btn-success" id="btnCompleteBlock" style="flex:1;">✓ Concluir Bloco</button>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== SUB-ABA 2: CICLO & TRILHA (COM AULAS E PRÉ-TESTE) ====================
  function renderCycleView(p) {
    const filteredTopics = SYLLABUS_WAVES.filter(t => t.wave === waveFilter);
    const totalDone = Object.keys(p.syllabusDone).length;
    const pctSyllabus = Math.round((totalDone / SYLLABUS_WAVES.length) * 100);

    const topicsHtml = filteredTopics.map(t => {
      const doneDate = p.syllabusDone[t.id];
      const pre = p.preTests?.[t.id];
      const m = AREA_META[t.area] || { color: "#3b82f6", short: t.area };
      const countLessons = (window.ENEM_LESSONS?.[t.id] || []).length;
      return `
        <div class="syllabus-row ${doneDate ? "done" : ""}">
          <input type="checkbox" class="cb-syllabus" data-topic-id="${t.id}" ${doneDate ? "checked" : ""} />
          <span class="badge" style="background:${m.color}22;color:${m.color};min-width:42px;text-align:center;">${m.short}</span>
          <span style="flex:1;">${escapeHtml(t.title)}</span>
          ${pre ? `<span class="badge ${pre.score >= 4 ? "badge-green" : pre.score >= 2 ? "badge-amber" : "badge-red"}">${pre.score}/5</span>` : ""}
          <button class="btn btn-ghost btn-sm" data-open-study="${t.id}">▶ Aulas (${countLessons})</button>
        </div>
      `;
    }).join("");

    const blocksHtml = CYCLE_BLOCKS.map((b, idx) => {
      const m = AREA_META[b.area] || { color: "#3b82f6", short: b.area };
      const isCurrent = idx === (p.cycleIndex % CYCLE_BLOCKS.length);
      const isDoneInLap = idx < (p.cycleIndex % CYCLE_BLOCKS.length);
      return `
        <button class="cycle-tile ${isCurrent ? "current" : ""} ${isDoneInLap ? "done" : ""}" data-jump-block="${idx}" style="border-left:3px solid ${m.color};">
          <div class="cycle-tile-top"><strong>#${String(b.id).padStart(2, "0")} ${m.short}</strong><span>${isCurrent ? "▶" : isDoneInLap ? "✓" : "1h"}</span></div>
          <div class="cycle-tile-sub">${escapeHtml(b.title.split("—")[1]?.trim() || b.title)}</div>
        </button>
      `;
    }).join("");

    return `
      <div class="card" style="margin-bottom:16px;">
        <div class="card-header-row" style="margin-bottom:10px;">
          <h2 style="margin:0;">Trilha & Aulas Gratuitas (${totalDone}/${SYLLABUS_WAVES.length} • ${pctSyllabus}%)</h2>
          <div class="segmented">
            <button class="seg-btn ${waveFilter === 1 ? "active" : ""}" data-wave="1">Onda 1</button>
            <button class="seg-btn ${waveFilter === 2 ? "active" : ""}" data-wave="2">Onda 2</button>
            <button class="seg-btn ${waveFilter === 3 ? "active" : ""}" data-wave="3">Onda 3</button>
          </div>
        </div>
        <div class="syllabus-list">${topicsHtml}</div>
      </div>

      <details class="card clean-fold">
        <summary>
          <span><strong>Ciclo de 20 Blocos (20h/sem)</strong> • 7h CN • 6h MT • 3h Red • 2h LC • 2h CH</span>
        </summary>
        <div class="btn-row" style="margin:10px 0;">
          <button class="btn btn-primary btn-sm" id="btnImportSimErrors">⚡ Importar Erros do Simulado</button>
          <button class="btn btn-ghost btn-sm" id="btnSimuladoSub3">📝 Simulado (-3 blocos)</button>
        </div>
        <div class="cycle-grid">${blocksHtml}</div>
      </details>
    `;
  }

  // ==================== SUB-ABA 3: DESENVOLVIMENTO (EDITAL POR ÁREA + CURVA SVG + STREAK + MEMÓRIA) ====================
  function renderProgressView(p, ctx) {
    const totalTopics = SYLLABUS_WAVES.length;
    const doneCount = Object.keys(p.syllabusDone || {}).length;
    const pctTotal = Math.round((doneCount / totalTopics) * 100);
    const totalHours = (p.completedBlocks || []).length;

    // Pontos para Curva SVG de Evolução até 830+
    const base = p.baselineDiag || DEFAULT_BASELINE;
    const baseWeighted = calcWeightedAvg({
      CN: base.areas.CN.estMid, MT: base.areas.MT.estMid, LC: base.areas.LC.estMid,
      CH: base.areas.CH.estMid, RED: base.areas.RED.score || 700
    }, p.sisuWeights);
    const evoPoints = [{ label: base.date.slice(0, 5), value: baseWeighted }];
    (ctx.root?.simulations || []).forEach((sItem, i) => {
      const stList = ctx.computeAreaStats(sItem);
      const ansSum = stList.reduce((a, b) => a + b.answered, 0);
      if (ansSum < 30) return;
      const byA = {}; stList.forEach(x => { byA[x.area.id] = x.estScore.mid; });
      const redV = ctx.getEssayTotal(sItem) || base.areas.RED.score || 700;
      const wVal = calcWeightedAvg({ CN: byA.CN, MT: byA.MT, LC: byA.LC, CH: byA.CH, RED: redV }, p.sisuWeights);
      evoPoints.push({ label: `Sim ${i + 1}`, value: wVal });
    });
    const evoSvgHtml = window.ENEM_UI ? window.ENEM_UI.renderEvolutionSvg(evoPoints, p.sisuGoal || 830) : "";

    const preEntries = Object.values(p.preTests || {});
    const preAvg = preEntries.length
      ? (preEntries.reduce((s, x) => s + (x.score || 0), 0) / preEntries.length).toFixed(1)
      : null;

    // Mapa de consistência dos últimos 14 dias
    const activeDates = new Set((p.completedBlocks || []).map(b => b.date));
    const days14 = [];
    for (let i = 13; i >= 0; i--) {
      const iso = addDaysIso(-i);
      const count = (p.completedBlocks || []).filter(b => b.date === iso).length;
      days14.push({ iso, label: iso.slice(8, 10) + "/" + iso.slice(5, 7), count, active: activeDates.has(iso) });
    }
    const active14Count = days14.filter(d => d.active).length;

    // Saúde da Memória (SRS)
    const srsLearning = p.srsQueue.filter(x => (x.stage || 0) === 0).length;
    const srsConsolidating = p.srsQueue.filter(x => (x.stage || 0) >= 1 && (x.stage || 0) <= 2).length;
    const srsMastered = p.srsQueue.filter(x => (x.stage || 0) >= 3).length;

    // Planejamento completo dividido por cada área
    const areaOrder = ["MT", "FIS", "QUI", "BIO", "RED", "LC", "CH"];
    const areaCardsHtml = areaOrder.map(areaKey => {
      const meta = AREA_META[areaKey];
      const allInArea = SYLLABUS_WAVES.filter(t => t.area === areaKey);
      const doneInArea = allInArea.filter(t => p.syllabusDone[t.id]).length;
      const pctArea = allInArea.length ? Math.round((doneInArea / allInArea.length) * 100) : 0;
      const hoursArea = (p.completedBlocks || []).filter(b => b.area === areaKey).length;

      const filtered = allInArea.filter(t => {
        if (devFilter === "done") return Boolean(p.syllabusDone[t.id]);
        if (devFilter === "pending") return !p.syllabusDone[t.id];
        return true;
      });
      if (!filtered.length) return "";

      const rowsHtml = filtered.map(t => {
        const doneDate = p.syllabusDone[t.id];
        const pre = p.preTests?.[t.id];
        const srsItem = p.srsQueue.find(x => x.source === `syl:${t.id}`);
        const srsTag = srsItem ? `<span class="muted" style="font-size:11px;margin:0;">🔁 ${srsItem.dueDate.slice(8,10)}/${srsItem.dueDate.slice(5,7)}</span>` : "";
        return `
          <div class="syllabus-row ${doneDate ? "done" : ""}">
            <input type="checkbox" class="cb-syllabus" data-topic-id="${t.id}" ${doneDate ? "checked" : ""} />
            <span class="badge badge-gray" style="min-width:30px;text-align:center;">O${t.wave}</span>
            <span style="flex:1;">${escapeHtml(t.title)}</span>
            ${doneDate ? `<span class="badge badge-green">✓ ${doneDate.slice(8,10)}/${doneDate.slice(5,7)}</span>` : ""}
            ${pre ? `<span class="badge ${pre.score >= 4 ? "badge-green" : pre.score >= 2 ? "badge-amber" : "badge-red"}">${pre.score}/5</span>` : ""}
            ${srsTag}
            <button class="btn btn-ghost btn-sm" data-open-study="${t.id}">▶</button>
          </div>
        `;
      }).join("");

      return `
        <details class="card clean-fold dev-area-card" style="border-left:4px solid ${meta.color};" ${devFilter !== "all" || areaKey === "MT" ? "open" : ""}>
          <summary>
            <div style="flex:1;min-width:0;padding-right:10px;">
              <div class="card-header-row" style="margin-bottom:5px;">
                <strong>${meta.name}</strong>
                <span class="muted" style="margin:0;font-size:12px;">${doneInArea}/${allInArea.length} vistas (${pctArea}%) • ${hoursArea}h</span>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${pctArea}%;background:${meta.color};"></div></div>
            </div>
          </summary>
          <div class="syllabus-list" style="margin-top:10px;">${rowsHtml}</div>
        </details>
      `;
    }).filter(Boolean).join("");

    return `
      <div class="planner-strip">
        <span>Edital: <strong>${doneCount}/${totalTopics} (${pctTotal}%)</strong></span>
        <span>Estudadas: <strong>${totalHours}h</strong></span>
        <span>Pré-testes: <strong>${preAvg ? `${preAvg}/5` : "—"}</strong></span>
        <span>Últimos 14d: <strong>${active14Count}/14 dias</strong></span>
      </div>

      <div class="grid-2" style="margin-bottom:16px;">
        <div class="card">
          <div class="card-header-row" style="margin-bottom:8px;">
            <h3 style="margin:0;">Consistência (Últimos 14 dias)</h3>
            <span class="muted" style="margin:0;font-size:12px;">${active14Count} dias ativos</span>
          </div>
          <div class="streak-grid">
            ${days14.map(d => `
              <div class="streak-day ${d.active ? "active" : ""}" title="${d.label}: ${d.count}h">
                <span>${d.label.slice(0,2)}</span>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px;">Saúde da Memória (Revisão Espaçada)</h3>
          <div class="diag-compact-list">
            <div><span>🔴 Aprendendo</span><strong>${srsLearning}</strong> <small class="muted">(retorno em 1d)</small></div>
            <div><span>🟡 Consolidando</span><strong>${srsConsolidating}</strong> <small class="muted">(4 a 10 dias)</small></div>
            <div><span>🟢 Dominados</span><strong>${srsMastered}</strong> <small class="muted">(21 a 45 dias)</small></div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:16px;">
        <h3 style="margin:0 0 8px;">Curva de Evolução — Média Ponderada até ${p.sisuGoal || 830}+</h3>
        ${evoSvgHtml}
      </div>

      <div class="card-header-row" style="margin-bottom:10px;">
        <h2 style="margin:0;">Conteúdo Completo por Área</h2>
        <div class="segmented">
          <button class="seg-btn ${devFilter === "all" ? "active" : ""}" data-dev-filter="all">Todos (${totalTopics})</button>
          <button class="seg-btn ${devFilter === "done" ? "active" : ""}" data-dev-filter="done">✓ Vistas (${doneCount})</button>
          <button class="seg-btn ${devFilter === "pending" ? "active" : ""}" data-dev-filter="pending">⏳ Faltam (${totalTopics - doneCount})</button>
        </div>
      </div>

      <div class="dev-areas-stack">
        ${areaCardsHtml || `<div class="empty-state">Nenhum tópico neste filtro ainda.</div>`}
      </div>
    `;
  }

  // ==================== SUB-ABA 4: METAS & SISU (LIMPA) ====================
  function renderSisuView(p, ctx) {
    const D = window.ENEM_DATA;
    const stats = ctx.computeAreaStats(ctx.activeSim);
    const activeAnswered = stats.reduce((sum, st) => sum + st.answered, 0);
    const byArea = {};
    stats.forEach(st => { byArea[st.area.id] = st; });
    const base = p.baselineDiag || DEFAULT_BASELINE;
    const useActive = activeAnswered >= 30;

    const essayFromSim = ctx.getEssayTotal(ctx.activeSim);
    const lastLog = p.essayLog.length ? p.essayLog[p.essayLog.length - 1] : null;
    const essayScore = essayFromSim || (lastLog ? lastLog.total : 0) || base.areas.RED.score || 700;
    const isRedExternal = !essayFromSim && (!lastLog || lastLog.external) && Boolean(base.areas.RED.external);

    const curAreas = {
      CN: useActive ? { real: byArea.CN.realHits, total: byArea.CN.validTotal, fpo: byArea.CN.fpo, mid: byArea.CN.estScore.mid } : { real: base.areas.CN.real, total: base.areas.CN.total, fpo: base.areas.CN.fpo, mid: base.areas.CN.estMid },
      MT: useActive ? { real: byArea.MT.realHits, total: byArea.MT.validTotal, fpo: byArea.MT.fpo, mid: byArea.MT.estScore.mid } : { real: base.areas.MT.real, total: base.areas.MT.total, fpo: base.areas.MT.fpo, mid: base.areas.MT.estMid },
      LC: useActive ? { real: byArea.LC.realHits, total: byArea.LC.validTotal, fpo: byArea.LC.fpo, mid: byArea.LC.estScore.mid } : { real: base.areas.LC.real, total: base.areas.LC.total, fpo: base.areas.LC.fpo, mid: base.areas.LC.estMid },
      CH: useActive ? { real: byArea.CH.realHits, total: byArea.CH.validTotal, fpo: byArea.CH.fpo, mid: byArea.CH.estScore.mid } : { real: base.areas.CH.real, total: base.areas.CH.total, fpo: base.areas.CH.fpo, mid: base.areas.CH.estMid }
    };

    const curScores = { CN: curAreas.CN.mid, MT: curAreas.MT.mid, LC: curAreas.LC.mid, CH: curAreas.CH.mid, RED: essayScore };
    const curWeighted = calcWeightedAvg(curScores, p.sisuWeights);

    if (!p.simSliders) {
      p.simSliders = { CN: curAreas.CN.real, MT: curAreas.MT.real, LC: curAreas.LC.real, CH: curAreas.CH.real, RED: essayScore };
    }

    const simScores = {
      CN: D.estimateTRI("CN", p.simSliders.CN).mid,
      MT: D.estimateTRI("MT", p.simSliders.MT).mid,
      LC: D.estimateTRI("LC", p.simSliders.LC).mid,
      CH: D.estimateTRI("CH", p.simSliders.CH).mid,
      RED: Number(p.simSliders.RED) || 0
    };
    const simWeighted = calcWeightedAvg(simScores, p.sisuWeights);
    const diffGoal = +(p.sisuGoal - curWeighted).toFixed(1);

    const essayRows = p.essayLog.slice().reverse().map(e => `
      <div class="essay-log-row">
        <div>
          <strong>${escapeHtml(e.theme)}</strong>
          <div class="muted" style="margin:0;font-size:11px;">${e.date}${e.external ? " • Informado externamente" : ` • C1:${e.c1} C2:${e.c2} C3:${e.c3} C4:${e.c4} C5:${e.c5}`}${e.rewritten ? " • ✓ Reescrita" : ""}</div>
        </div>
        <div class="btn-row">
          <span class="badge ${e.total >= 920 ? "badge-green" : e.total >= 800 ? "badge-blue" : "badge-amber"}">${e.total}</span>
          <button class="btn btn-danger-ghost btn-sm" data-del-essay="${e.id}">✕</button>
        </div>
      </div>
    `).join("");

    return `
      <div class="grid-2" style="margin-bottom:16px;">
        <div class="card">
          <div class="kpi-grid" style="margin-bottom:12px;">
            <div class="kpi-card">
              <div class="label">Média Ponderada Atual</div>
              <div class="value" style="color:var(--primary)">${curWeighted}</div>
              <div class="sub">${base.date} • Pesos ${p.sisuWeights.CN}/${p.sisuWeights.MT}/${p.sisuWeights.RED}/${p.sisuWeights.LC}/${p.sisuWeights.CH}</div>
            </div>
            <div class="kpi-card">
              <div class="label">Meta Medicina • Janaína</div>
              <div class="value" style="color:var(--success)">${p.sisuGoal}</div>
              <div class="sub">${diffGoal > 0 ? `Faltam +${diffGoal} pts — você chega lá 💛` : "Meta atingida! Orgulho demais 🩺✨"}</div>
            </div>
          </div>

          <div class="diag-compact-list">
            <div><span>Natureza</span><strong>${curAreas.CN.real}/${curAreas.CN.total}</strong> <small class="muted">(~${curAreas.CN.mid} • ${curAreas.CN.fpo} FPO)</small></div>
            <div><span>Matemática</span><strong>${curAreas.MT.real}/${curAreas.MT.total}</strong> <small class="muted">(~${curAreas.MT.mid} • ${curAreas.MT.fpo} FPO)</small></div>
            <div><span>Redação</span><strong>${essayScore}/1000</strong> <small class="muted">${isRedExternal ? "(informado externamente)" : ""}</small></div>
            <div><span>Linguagens</span><strong>${curAreas.LC.real}/${curAreas.LC.total}</strong> <small class="muted">(~${curAreas.LC.mid} • ${curAreas.LC.fpo} FPO)</small></div>
            <div><span>Humanas</span><strong>${curAreas.CH.real}/${curAreas.CH.total}</strong> <small class="muted">(~${curAreas.CH.mid} • ${curAreas.CH.fpo} FPO)</small></div>
          </div>

          <details class="clean-fold" style="margin-top:12px;">
            <summary>⚙ Ajustar Pesos SISU ou Importar .MD</summary>
            <div class="btn-row" style="margin:10px 0 8px;">
              <button class="btn btn-ghost btn-sm" id="btnPresetMed">Med (4/3/3/2/1)</button>
              <button class="btn btn-ghost btn-sm" id="btnPresetSimple">Simples (1x)</button>
              <label class="btn btn-ghost btn-sm file-btn">📄 Importar .MD<input type="file" id="inputImportDiagMd" accept=".md,.txt" hidden /></label>
            </div>
            <div class="targets-grid">
              <div class="target-item"><span>CN</span><input type="number" class="sisu-w" data-w="CN" min="1" max="5" step="0.5" value="${p.sisuWeights.CN}" /></div>
              <div class="target-item"><span>MT</span><input type="number" class="sisu-w" data-w="MT" min="1" max="5" step="0.5" value="${p.sisuWeights.MT}" /></div>
              <div class="target-item"><span>RED</span><input type="number" class="sisu-w" data-w="RED" min="1" max="5" step="0.5" value="${p.sisuWeights.RED}" /></div>
              <div class="target-item"><span>LC</span><input type="number" class="sisu-w" data-w="LC" min="1" max="5" step="0.5" value="${p.sisuWeights.LC}" /></div>
              <div class="target-item"><span>CH</span><input type="number" class="sisu-w" data-w="CH" min="1" max="5" step="0.5" value="${p.sisuWeights.CH}" /></div>
            </div>
          </details>
        </div>

        <div class="card">
          <div class="card-header-row" style="margin-bottom:10px;">
            <h2 style="margin:0;">Simulador até 830+</h2>
            <div class="essay-total-pill">${simWeighted}</div>
          </div>
          ${[
            { k: "CN", label: "Natureza", max: 45, step: 1, val: p.simSliders.CN, est: simScores.CN },
            { k: "MT", label: "Matemática", max: 45, step: 1, val: p.simSliders.MT, est: simScores.MT },
            { k: "RED", label: "Redação", max: 1000, step: 20, val: p.simSliders.RED, est: simScores.RED },
            { k: "LC", label: "Linguagens", max: 45, step: 1, val: p.simSliders.LC, est: simScores.LC },
            { k: "CH", label: "Humanas", max: 45, step: 1, val: p.simSliders.CH, est: simScores.CH }
          ].map(sl => `
            <div class="slider-row">
              <div class="slider-top">
                <span><strong>${sl.label}</strong></span>
                <span>${sl.k === "RED" ? `${sl.val}` : `${sl.val}/45 (~${sl.est})`}</span>
              </div>
              <input type="range" class="sisu-slider" data-sl="${sl.k}" min="${sl.k === "RED" ? 400 : 5}" max="${sl.max}" step="${sl.step}" value="${sl.val}" />
            </div>
          `).join("")}
        </div>
      </div>

      <details class="card clean-fold">
        <summary><strong>✍ Diário de Redação</strong> (${p.essayLog.length} registro${p.essayLog.length === 1 ? "" : "s"} • última: ${essayScore})</summary>
        <div class="form-row" style="margin:10px 0 8px;">
          <input type="text" id="essayLogTheme" placeholder="Tema da redação..." />
          <label class="check-item"><input type="checkbox" id="essayLogRewritten" /> <span>Reescrevi o pior parágrafo</span></label>
        </div>
        <div class="targets-grid" style="margin-bottom:10px;">
          ${["C1", "C2", "C3", "C4", "C5"].map(c => `
            <div class="target-item"><span>${c}</span><input type="number" id="essayLog${c}" min="0" max="200" step="40" value="160" /></div>
          `).join("")}
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddEssayLog">+ Salvar Redação</button>
        <div class="essay-log-list" style="margin-top:12px;">${essayRows}</div>
      </details>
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
      if (btn) btn.textContent = "✓ 1h Concluída";
    }
  }

  function markTopicDone(p, tid) {
    const topic = SYLLABUS_WAVES.find(x => x.id === tid);
    p.syllabusDone[tid] = todayIso();
    if (topic && !p.srsQueue.some(x => x.source === `syl:${tid}`)) {
      p.srsQueue.push({
        id: "srs_" + Date.now() + "_" + tid, area: topic.area, title: topic.title,
        note: `Onda ${topic.wave} concluída — faça 2 questões ou resgate ativo.`,
        priority: topic.wave === 1 ? 1 : 0, stage: 0, dueDate: addDaysIso(1), lastReviewed: null, source: `syl:${tid}`
      });
    }
  }

  function bindPlannerEvents(container, p, ctx) {
    container.querySelectorAll("[data-subtab]").forEach(btn => {
      btn.addEventListener("click", () => { p.subTab = btn.dataset.subtab; ctx.scheduleSave(); render(ctx); });
    });

    // Abrir Modal de Estudo (Pré-Teste 5q + Aulas)
    container.querySelectorAll("[data-open-study]").forEach(btn => {
      btn.addEventListener("click", () => {
        const tid = btn.dataset.openStudy;
        const topic = SYLLABUS_WAVES.find(x => x.id === tid);
        const hasExamArea = Boolean(AREA_META[topic?.area]?.examArea);
        studyState = { topicId: tid, step: hasExamArea ? "gate" : "lessons", loading: false, questions: [], qIdx: 0, chosen: null, hits: 0 };
        render(ctx);
      });
    });

    // Eventos do Modal de Estudo
    container.querySelector("#btnCloseStudyModal")?.addEventListener("click", () => { studyState = null; render(ctx); });
    container.querySelector("#studyModalBackdrop")?.addEventListener("click", e => {
      if (e.target.id === "studyModalBackdrop") { studyState = null; render(ctx); }
    });
    container.querySelector("#btnSkipPreTest")?.addEventListener("click", () => {
      if (!studyState) return;
      if (studyState.mode === "srs") { studyState = null; render(ctx); return; }
      studyState.step = "lessons";
      render(ctx);
    });
    const runTopicQuiz = async (qty) => {
      if (!studyState) return;
      const topic = SYLLABUS_WAVES.find(x => x.id === studyState.topicId);
      studyState.loading = true;
      render(ctx);
      const qs = await loadPreTestQuestions(topic, ctx, qty);
      if (!qs.length) {
        studyState.loading = false;
        studyState.step = "lessons";
        window.ENEM_UI?.toast("Sem questões disponíveis offline para este tópico.", "info");
        render(ctx);
        return;
      }
      studyState.loading = false;
      studyState.mode = qty === 15 ? "list15" : "pre5";
      studyState.questions = qs;
      studyState.qIdx = 0;
      studyState.chosen = null;
      studyState.hits = 0;
      studyState.step = "quiz";
      render(ctx);
    };
    container.querySelector("#btnStartPreTest")?.addEventListener("click", () => runTopicQuiz(5));
    container.querySelector("#btnStartList15")?.addEventListener("click", () => runTopicQuiz(15));
    container.querySelector("#btnRedoPreTest")?.addEventListener("click", () => {
      if (!studyState) return;
      studyState.step = "gate";
      render(ctx);
    });
    // Refazer Questão Original direto da Revisão Espaçada
    container.querySelector("#btnRedoSrsQuestion")?.addEventListener("click", async e => {
      const id = e.currentTarget.dataset.srsId;
      const card = p.srsQueue.find(x => x.id === id);
      if (!card || !card.refEdition || !card.refQ) return;
      let bank = ctx.loadedBanks[card.refEdition];
      if (!bank) {
        try { bank = await ctx.ensureQuestionBank(card.refEdition); } catch {}
      }
      const qObj = bank?.byKey?.[String(card.refQ)] || bank?.byKey?.[`${card.refQ}_ingles`];
      if (!qObj) { window.ENEM_UI?.toast("Questão original indisponível offline.", "error"); return; }
      studyState = {
        topicId: SYLLABUS_WAVES[0].id,
        mode: "srs",
        step: "quiz",
        loading: false,
        questions: [{ ...qObj, year: bank.year || "", origQ: card.refQ }],
        qIdx: 0, chosen: null, hits: 0
      };
      render(ctx);
    });
    container.querySelectorAll("[data-pre-ans]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!studyState || studyState.chosen) return;
        const ans = btn.dataset.preAns;
        const q = studyState.questions[studyState.qIdx];
        studyState.chosen = ans;
        if (ans === q.correctAlternative) studyState.hits++;
        render(ctx);
      });
    });
    container.querySelector("#btnNextPreQ")?.addEventListener("click", () => {
      if (!studyState) return;
      if (studyState.qIdx < studyState.questions.length - 1) {
        studyState.qIdx++;
        studyState.chosen = null;
      } else if (studyState.mode === "srs") {
        window.ENEM_UI?.toast(studyState.hits ? "Acertou na revisão, Jana! Que orgulho 💛" : "Sem problema, Jana — marque Errei (+1d) que ela fixa rapidinho ✨", studyState.hits ? "success" : "info");
        studyState = null;
      } else {
        if (studyState.mode === "pre5" || !p.preTests[studyState.topicId]) {
          p.preTests[studyState.topicId] = { score: studyState.hits, total: studyState.questions.length, date: todayIso() };
        }
        window.ENEM_UI?.toast(`Mandou bem, Janaína: ${studyState.hits}/${studyState.questions.length} acertos! 💛`, "success");
        studyState.step = "lessons";
        ctx.scheduleSave();
      }
      render(ctx);
    });
    container.querySelector("#btnMarkTopicDoneModal")?.addEventListener("click", () => {
      if (!studyState) return;
      markTopicDone(p, studyState.topicId);
      ctx.scheduleSave();
      studyState = null;
      render(ctx);
    });

    // SRS
    container.querySelector("#btnRevealSrs")?.addEventListener("click", e => { uiRevealedId = e.currentTarget.dataset.srsId; render(ctx); });
    container.querySelectorAll("[data-srs-rate]").forEach(btn => {
      btn.addEventListener("click", () => { rateSrsItem(p, btn.dataset.srsId, btn.dataset.srsRate); ctx.scheduleSave(); render(ctx); });
    });

    const quickAdd = () => {
      const inp = container.querySelector("#quickSrsTitle");
      const area = container.querySelector("#quickSrsArea")?.value || "MT";
      const title = (inp?.value || "").trim();
      if (!title) return;
      p.srsQueue.push({
        id: "srs_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
        area, title, note: "Revisão adicionada manualmente.",
        priority: (area === "MT" || area === "FIS" || area === "QUI" || area === "BIO") ? 1 : 0,
        stage: 0, dueDate: todayIso(), lastReviewed: null, source: null
      });
      ctx.scheduleSave();
      render(ctx);
    };
    container.querySelector("#btnQuickAddSrs")?.addEventListener("click", quickAdd);
    container.querySelector("#quickSrsTitle")?.addEventListener("keydown", e => { if (e.key === "Enter") quickAdd(); });

    container.querySelector("#btnImportSimErrors")?.addEventListener("click", () => {
      const added = importErrorsFromActiveSim(ctx);
      ctx.scheduleSave();
      window.ENEM_UI?.toast(added > 0 ? `✓ ${added} erro(s)/FPO(s) importados!` : "Nenhum erro novo neste simulado.", added > 0 ? "success" : "info");
      render(ctx);
    });

    container.querySelector("#btnBlockTimerToggle")?.addEventListener("click", () => {
      const t = p.blockTimer;
      if (t.running) { t.elapsedSec = getBlockElapsed(t); t.running = false; t.startedAt = null; }
      else { t.running = true; t.startedAt = Date.now(); }
      ctx.scheduleSave();
      render(ctx);
    });
    container.querySelector("#btnBlockTimerReset")?.addEventListener("click", () => {
      p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
      ctx.scheduleSave();
      const cheer = BLOCK_CHEERS[p.completedBlocks.length % BLOCK_CHEERS.length];
      window.ENEM_UI?.toast(cheer, "success", 3200);
      render(ctx);
    });

    container.querySelector("#btnCompleteBlock")?.addEventListener("click", () => {
      const cur = CYCLE_BLOCKS[p.cycleIndex % CYCLE_BLOCKS.length];
      p.completedBlocks.push({ blockId: cur.id, area: cur.area, date: todayIso(), iso: new Date().toISOString() });
      p.cycleIndex++;
      if (p.cycleIndex >= CYCLE_BLOCKS.length) { p.cycleIndex = 0; p.cycleLap = (p.cycleLap || 1) + 1; }
      p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
      ctx.scheduleSave();
      const cheer = BLOCK_CHEERS[p.completedBlocks.length % BLOCK_CHEERS.length];
      window.ENEM_UI?.toast(cheer, "success", 3200);
      render(ctx);
    });

    container.querySelector("#btnSkipBlock")?.addEventListener("click", () => {
      p.cycleIndex = (p.cycleIndex + 1) % CYCLE_BLOCKS.length;
      p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
      ctx.scheduleSave();
      const cheer = BLOCK_CHEERS[p.completedBlocks.length % BLOCK_CHEERS.length];
      window.ENEM_UI?.toast(cheer, "success", 3200);
      render(ctx);
    });

    container.querySelector("#btnSimuladoSub3")?.addEventListener("click", async () => {
      const ok = window.ENEM_UI
        ? await window.ENEM_UI.confirmDialog({ title: "Simulado Quinzenal (3h)", message: "Registrar Simulado de 3h dentro das 20h semanais e avançar 3 blocos do ciclo?", okText: "Registrar" })
        : confirm("Registrar Simulado Quinzenal (3h) dentro das 20h e avançar 3 blocos?");
      if (!ok) return;
      for (let i = 0; i < 3; i++) {
        const cur = CYCLE_BLOCKS[p.cycleIndex % CYCLE_BLOCKS.length];
        p.completedBlocks.push({ blockId: cur.id, area: "SIM", date: todayIso(), iso: new Date().toISOString() });
        p.cycleIndex++;
        if (p.cycleIndex >= CYCLE_BLOCKS.length) { p.cycleIndex = 0; p.cycleLap = (p.cycleLap || 1) + 1; }
      }
      ctx.scheduleSave();
      window.ENEM_UI?.toast("✓ Simulado de 3h registrado no ciclo!", "success");
      render(ctx);
    });

    container.querySelectorAll("[data-jump-block]").forEach(btn => {
      btn.addEventListener("click", () => {
        p.cycleIndex = Number(btn.dataset.jumpBlock);
        p.blockTimer = { elapsedSec: 0, running: false, startedAt: null, totalSec: BLOCK_SECONDS };
        p.subTab = "today";
        ctx.scheduleSave();
        render(ctx);
      });
    });

    container.querySelectorAll("[data-wave]").forEach(btn => {
      btn.addEventListener("click", () => { waveFilter = Number(btn.dataset.wave); render(ctx); });
    });
    container.querySelectorAll("[data-dev-filter]").forEach(btn => {
      btn.addEventListener("click", () => { devFilter = btn.dataset.devFilter; render(ctx); });
    });
    container.querySelectorAll(".cb-syllabus").forEach(cb => {
      cb.addEventListener("change", () => {
        const tid = cb.dataset.topicId;
        if (cb.checked) markTopicDone(p, tid);
        else delete p.syllabusDone[tid];
        ctx.scheduleSave();
        render(ctx);
      });
    });

    container.querySelector("#inputImportDiagMd")?.addEventListener("change", e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const parsed = parseDiagnosisMarkdown(String(reader.result || ""));
        if (!parsed) { alert("Formato de diagnostico-enem.md não reconhecido."); return; }
        p.baselineDiag = parsed;
        p.simSliders = { CN: parsed.areas.CN.real, MT: parsed.areas.MT.real, LC: parsed.areas.LC.real, CH: parsed.areas.CH.real, RED: parsed.areas.RED.score || 700 };
        ctx.scheduleSave();
        render(ctx);
      };
      reader.readAsText(file);
    });

    container.querySelector("#btnPresetMed")?.addEventListener("click", () => { p.sisuWeights = { CN: 4, MT: 3, RED: 3, LC: 2, CH: 1 }; ctx.scheduleSave(); render(ctx); });
    container.querySelector("#btnPresetSimple")?.addEventListener("click", () => { p.sisuWeights = { CN: 1, MT: 1, RED: 1, LC: 1, CH: 1 }; ctx.scheduleSave(); render(ctx); });
    container.querySelectorAll(".sisu-w").forEach(inp => {
      inp.addEventListener("change", () => { p.sisuWeights[inp.dataset.w] = Math.max(0.5, Number(inp.value) || 1); ctx.scheduleSave(); render(ctx); });
    });
    container.querySelectorAll(".sisu-slider").forEach(sl => {
      sl.addEventListener("input", () => { p.simSliders[sl.dataset.sl] = Number(sl.value); ctx.scheduleSave(); render(ctx); });
    });

    container.querySelector("#btnAddEssayLog")?.addEventListener("click", () => {
      const theme = (container.querySelector("#essayLogTheme")?.value || "").trim() || "Redação Semanal";
      const c1 = Number(container.querySelector("#essayLogC1")?.value) || 0;
      const c2 = Number(container.querySelector("#essayLogC2")?.value) || 0;
      const c3 = Number(container.querySelector("#essayLogC3")?.value) || 0;
      const c4 = Number(container.querySelector("#essayLogC4")?.value) || 0;
      const c5 = Number(container.querySelector("#essayLogC5")?.value) || 0;
      const rewritten = Boolean(container.querySelector("#essayLogRewritten")?.checked);
      p.essayLog.push({ id: "red_" + Date.now(), date: todayIso(), theme, c1, c2, c3, c4, c5, total: Math.min(1000, c1 + c2 + c3 + c4 + c5), rewritten, external: false });
      ctx.scheduleSave();
      render(ctx);
    });
    container.querySelectorAll("[data-del-essay]").forEach(btn => {
      btn.addEventListener("click", () => { p.essayLog = p.essayLog.filter(x => x.id !== btn.dataset.delEssay); ctx.scheduleSave(); render(ctx); });
    });

    if (!timerTickHandle) {
      timerTickHandle = setInterval(() => {
        if (ctx.root?.planner?.blockTimer?.running) syncBlockTimerUI(ctx.root.planner);
      }, 1000);
    }
  }

  return { createDefaultPlanner, ensurePlanner, render };
})();
