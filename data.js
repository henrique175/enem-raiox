// Base de dados oficial verificável — ENEM 2024 Regular (Caderno 1 Azul - 1º Dia / Caderno 7 Azul - 2º Dia)
// Fonte: INEP (gov.br/inep) — incluindo anulação oficial da Questão 129 (Ciências da Natureza)

window.ENEM_DATA = {
  editions: {
    enem2024_azul: {
      id: "enem2024_azul",
      name: "ENEM 2024 Regular — Caderno Azul (Oficial INEP)",
      year: 2024,
      essayTheme: "Desafios para a valorização da herança africana no Brasil",
      inepUrl: "https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem/provas-e-gabaritos",
      annulled: [129],
      // Q1 a Q5 por idioma
      languages: {
        ingles: { 1: "C", 2: "A", 3: "A", 4: "A", 5: "E" },
        espanhol: { 1: "C", 2: "D", 3: "D", 4: "D", 5: "A" }
      },
      // Q6 a Q180
      answers: {
        // Linguagens (6 a 45)
        6: "E", 7: "C", 8: "B", 9: "E", 10: "C",
        11: "E", 12: "D", 13: "D", 14: "C", 15: "B",
        16: "D", 17: "E", 18: "D", 19: "D", 20: "C",
        21: "E", 22: "C", 23: "B", 24: "D", 25: "C",
        26: "B", 27: "C", 28: "E", 29: "A", 30: "D",
        31: "B", 32: "B", 33: "D", 34: "B", 35: "D",
        36: "D", 37: "C", 38: "B", 39: "E", 40: "D",
        41: "A", 42: "D", 43: "E", 44: "E", 45: "B",
        // Ciências Humanas (46 a 90)
        46: "C", 47: "E", 48: "C", 49: "E", 50: "B",
        51: "E", 52: "B", 53: "C", 54: "D", 55: "B",
        56: "A", 57: "D", 58: "D", 59: "E", 60: "B",
        61: "B", 62: "A", 63: "B", 64: "C", 65: "D",
        66: "C", 67: "A", 68: "E", 69: "C", 70: "E",
        71: "D", 72: "A", 73: "D", 74: "B", 75: "A",
        76: "E", 77: "A", 78: "B", 79: "E", 80: "A",
        81: "D", 82: "C", 83: "E", 84: "D", 85: "A",
        86: "D", 87: "A", 88: "C", 89: "B", 90: "C",
        // Ciências da Natureza (91 a 135) — Q129 oficialmente anulada
        91: "B", 92: "C", 93: "E", 94: "A", 95: "A",
        96: "C", 97: "D", 98: "E", 99: "D", 100: "C",
        101: "A", 102: "A", 103: "E", 104: "D", 105: "D",
        106: "D", 107: "E", 108: "B", 109: "B", 110: "D",
        111: "D", 112: "B", 113: "E", 114: "C", 115: "C",
        116: "A", 117: "E", 118: "D", 119: "B", 120: "B",
        121: "A", 122: "A", 123: "A", 124: "C", 125: "C",
        126: "A", 127: "E", 128: "E", 129: "ANULADA", 130: "C",
        131: "B", 132: "B", 133: "C", 134: "E", 135: "D",
        // Matemática (136 a 180)
        136: "A", 137: "B", 138: "B", 139: "A", 140: "B",
        141: "B", 142: "A", 143: "D", 144: "D", 145: "D",
        146: "B", 147: "B", 148: "C", 149: "E", 150: "C",
        151: "E", 152: "A", 153: "D", 154: "C", 155: "E",
        156: "B", 157: "C", 158: "C", 159: "C", 160: "D",
        161: "B", 162: "A", 163: "D", 164: "C", 165: "B",
        166: "E", 167: "D", 168: "A", 169: "E", 170: "C",
        171: "A", 172: "D", 173: "A", 174: "C", 175: "D",
        176: "B", 177: "C", 178: "E", 179: "C", 180: "E"
      }
    }
  },

  areas: [
    {
      id: "LC",
      name: "Linguagens e Códigos",
      short: "Linguagens",
      day: 1,
      start: 1,
      end: 45,
      modularMinutes: 135, // 2h15
      color: "#38bdf8",
      triWeight: 0.9,
      topics: [
        "Interpretação e Gêneros Textuais",
        "Funções da Linguagem",
        "Figuras de Linguagem",
        "Variação Linguística",
        "Coesão e Coerência",
        "Literatura — Modernismo",
        "Literatura Contemporânea",
        "Romantismo / Realismo / Barroco",
        "Artes e Vanguardas",
        "Educação Física e Corpo",
        "Língua Estrangeira (Inglês/Espanhol)",
        "Tecnologias da Informação",
        "Outro"
      ]
    },
    {
      id: "CH",
      name: "Ciências Humanas",
      short: "Humanas",
      day: 1,
      start: 46,
      end: 90,
      modularMinutes: 135, // 2h15
      color: "#a78bfa",
      triWeight: 1.0,
      topics: [
        "História do Brasil — Colônia / Império",
        "História do Brasil — Era Vargas / Ditadura",
        "História Geral — Contemporânea / Guerras",
        "Revolução Industrial / Iluminismo",
        "Geografia Agrária e Conflitos",
        "Meio Ambiente e Clima",
        "Urbanização e Globalização",
        "Geopolítica e Cartografia",
        "Filosofia Antiga / Ética e Política",
        "Contratualismo e Filosofia Moderna",
        "Sociologia — Mundo do Trabalho",
        "Cidadania, Cultura e Desigualdade",
        "Outro"
      ]
    },
    {
      id: "CN",
      name: "Ciências da Natureza",
      short: "Natureza",
      day: 2,
      start: 91,
      end: 135,
      modularMinutes: 135, // 2h15
      color: "#34d399",
      triWeight: 1.25,
      topics: [
        "Biologia — Ecologia e Meio Ambiente",
        "Biologia — Fisiologia Humana",
        "Biologia — Citologia e Energética",
        "Biologia — Genética e Evolução",
        "Biologia — Biotecnologia / Saúde",
        "Química — Estequiometria / Soluções",
        "Química — Termoquímica / Cinética / Equilíbrio",
        "Química — Eletroquímica (Pilhas/Eletrólise)",
        "Química Orgânica e Polímeros",
        "Química — Ligações e Separação de Misturas",
        "Física — Mecânica (Cinemática / Newton / Energia)",
        "Física — Eletrodinâmica (Circuitos / kWh)",
        "Física — Ondulatória e Acústica",
        "Física — Termologia e Calorimetria",
        "Física — Óptica e Magnetismo",
        "Outro"
      ]
    },
    {
      id: "MT",
      name: "Matemática",
      short: "Matemática",
      day: 2,
      start: 136,
      end: 180,
      modularMinutes: 135, // 2h15
      color: "#fb923c",
      triWeight: 1.35,
      topics: [
        "Matemática Básica (Razão / Proporção / Regra de 3)",
        "Porcentagem e Escalas",
        "Estatística (Média / Mediana / Moda / Gráficos)",
        "Geometria Plana (Áreas / Pitágoras)",
        "Geometria Espacial (Volumes / Projeção)",
        "Funções (1º e 2º Grau / Exponencial / Log)",
        "Probabilidade e Análise Combinatória",
        "Matemática Financeira (Juros)",
        "Trigonometria",
        "Sequências (PA / PG) e Matrizes",
        "Geometria Analítica",
        "Outro"
      ]
    }
  ],

  // Pontos de ancoragem TRI baseados nos microdados oficiais 2024-2025: [acertos, min, max]
  triTable: {
    MT: [
      [0, 315, 340], [5, 355, 400], [10, 435, 480], [15, 555, 610],
      [20, 645, 700], [25, 705, 770], [30, 755, 830], [35, 805, 885],
      [40, 865, 950], [45, 955, 980]
    ],
    CN: [
      [0, 308, 330], [5, 360, 395], [10, 435, 460], [15, 515, 555],
      [20, 580, 620], [25, 630, 670], [30, 670, 710], [35, 715, 750],
      [40, 770, 795], [45, 850, 867]
    ],
    CH: [
      [0, 290, 320], [5, 325, 365], [10, 390, 430], [15, 465, 510],
      [20, 520, 570], [25, 560, 610], [30, 600, 645], [35, 640, 685],
      [40, 700, 750], [45, 820, 856]
    ],
    LC: [
      [0, 295, 315], [5, 325, 355], [10, 400, 430], [15, 465, 495],
      [20, 510, 545], [25, 550, 590], [30, 585, 635], [35, 620, 680],
      [40, 675, 750], [45, 790, 796]
    ]
  },

  errorCauses: [
    { id: "LAC", label: "LAC — Lacuna de Conteúdo", desc: "Não sabia a teoria, fórmula ou conceito." },
    { id: "INT", label: "INT — Interpretação / Distrator", desc: "Sabia o tema, mas caiu na pegadinha ou errou o comando." },
    { id: "OPE", label: "OPE — Operacional / Atenção", desc: "Errou conta, sinal, unidade ou leu rápido demais." },
    { id: "TMP", label: "TMP — Tempo / Fadiga", desc: "Faltou tempo ou cansaço derrubou a atenção." },
    { id: "FPO", label: "FPO — Falso Positivo (Chute)", desc: "Acertou chutando (X) — precisa estudar mesmo assim." }
  ],

  essayCompetencies: [
    {
      id: "C1",
      title: "C1 — Norma-Padrão da Língua Escrita",
      guide: "200: até 2 desvios leves e excelente estrutura sintática | 160: poucos desvios | 120: alguns desvios | 80: muitos desvios."
    },
    {
      id: "C2",
      title: "C2 — Tema, Gênero e Repertório Sociocultural",
      guide: "200: abordagem completa do tema + repertório legitimado, pertinente e produtivo | 160: repertório pouco produtivo."
    },
    {
      id: "C3",
      title: "C3 — Projeto de Texto e Argumentação",
      guide: "200: projeto estratégico claro, argumentos bem desenvolvidos sem lacunas | 160: pequenas falhas de desenvolvimento."
    },
    {
      id: "C4",
      title: "C4 — Coesão Textual (Conectivos)",
      guide: "200: conectivos interparágrafos (D1, D2, Conclusão) e intraparágrafos variados, sem repetições excessivas."
    }
  ],

  essayC5Elements: [
    { id: "agente", label: "Agente (quem vai executar?)" },
    { id: "acao", label: "Ação (o que será feito?)" },
    { id: "meio", label: "Meio/Modo (por meio de quê?)" },
    { id: "efeito", label: "Finalidade/Efeito (para quê?)" },
    { id: "detalhamento", label: "Detalhamento (explicação extra de 1 elemento)" }
  ],

  // Interpola faixa TRI [min, mid, max] dado o número de acertos (0 a 45)
  estimateTRI(areaId, hits) {
    const table = this.triTable[areaId];
    if (!table) return { min: 0, mid: 0, max: 0 };
    const clamped = Math.max(0, Math.min(45, hits));
    for (let i = 0; i < table.length - 1; i++) {
      const [h1, min1, max1] = table[i];
      const [h2, min2, max2] = table[i + 1];
      if (clamped >= h1 && clamped <= h2) {
        const t = (clamped - h1) / (h2 - h1);
        const min = Math.round(min1 + t * (min2 - min1));
        const max = Math.round(max1 + t * (max2 - max1));
        return { min, mid: Math.round((min + max) / 2), max };
      }
    }
    const last = table[table.length - 1];
    return { min: last[1], mid: Math.round((last[1] + last[2]) / 2), max: last[2] };
  },

  classifyLevel(realHits) {
    if (realHits < 15) {
      return {
        level: 1,
        name: "Nível 1 — Base",
        badgeClass: "badge-red",
        focus: "80% Fundamentos / 20% Questões fáceis. Prioridade absoluta em zerar lacunas básicas."
      };
    }
    if (realHits < 25) {
      return {
        level: 2,
        name: "Nível 2 — Intermediário",
        badgeClass: "badge-amber",
        focus: "50% Teoria dos temas mais cobrados / 50% Questões + Caderno de Erros."
      };
    }
    if (realHits < 35) {
      return {
        level: 3,
        name: "Nível 3 — Competitivo",
        badgeClass: "badge-blue",
        focus: "30% Revisão cirúrgica / 70% Questões ENEM, blindagem TRI e gestão de tempo."
      };
    }
    return {
      level: 4,
      name: "Nível 4 — Alta Performance",
      badgeClass: "badge-green",
      focus: "15% Aprofundamento / 85% Simulados, eliminação de microerros (INT/OPE) e velocidade."
    };
  }
};
