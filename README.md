# ENEM Raio-X (v3.3) — Simulado Diagnóstico & Plano de Estudos (PWA)

Aplicativo web instalável (PWA) mobile-first para aplicar simulados diagnósticos do ENEM, responder questão por questão dentro do próprio app, detectar falsos positivos, classificar causas de erro e gerar um plano de estudos priorizado.

## Funcionalidades principais
- **🎲 Simulado Misto Aleatório Estratificado (Multi-Provas):**
  - Sorteia questões reais de múltiplas edições (**ENEM 2026 + 2025 + 2024 offline** e, opcionalmente, **2020–2023**) de forma **estratificada e balanceada** por área, idioma (Q1–Q5) e ano.
  - Exclui automaticamente questões anuladas e prioriza **questões inéditas** (evitando repetir itens já respondidos em simulados anteriores).
  - Permite escolher o formato: **Diagnóstico Rápido (60q — 15/área)**, **Meio Simulado (100q — 25/área)** ou **Completo Oficial (180q — 45/área)**, com estimativa INEP proporcional e comparativo de desempenho por edição.
- **Modo Claro & Escuro (1 toque):** alternância imediata no topo (`☀ Claro` / `🌙 Escuro`), persistida localmente e sincronizada com a barra do navegador mobile (`theme-color`).
- **ENEM 2026, 2025 e 2024 completos embutidos offline (`./banks/`):**
  - **ENEM 2026 (Oficial INEP):** 1º Dia Caderno 1 Azul + 2º Dia Caderno 7 Azul (180 questões + Inglês/Espanhol Q1–Q5, gabarito oficial INEP com Q159 anulada, figuras/gráficos recortados em WebP e tema oficial da Redação).
  - **ENEM 2025 (Oficial INEP):** 1º Dia Caderno 3 Branco + 2º Dia Caderno 8 Verde (180 questões + Inglês/Espanhol Q1–Q5, gabarito oficial INEP com Q132/Q135/Q168 anuladas, figuras/gráficos recortados em WebP e tema oficial da Redação).
  - **ENEM 2024:** 180 questões via dataset aberto `maritaca-ai/enem` (não oficial INEP).
- **Edições adicionais (2020–2023) & Importador de Provas Novas (`.json`):** suporte às provas 2020–2023 via API pública comunitária `api.enem.dev` (não oficial INEP, salvas em cache local após download) + importador de cadernos `.json` para agregar provas personalizadas.
- **Aviso de amostra insuficiente & proteção contra troca de prova:** alerta quando há poucas questões respondidas (`< 30` no total ou `< 15` na área) e protege contra reaproveitamento silencioso de respostas ao trocar de edição.
- **Modo Cartão-Resposta:** suporte nativo ao **ENEM 2024 Regular (Caderno Azul — gabarito oficial INEP)** e importação de gabarito de qualquer outra edição para quem resolve em PDF/papel.
- **Marcação de Certeza (`C / D / X`):** detecta **Falsos Positivos** (acertos no chute `X`) e **Alertas de Falsa Confiança** (erros marcados com Certeza `C`).
- **Cronômetro oficial resistente a bloqueio de tela:** registra checkpoints a cada 15 questões, suporta Wake Lock (tela ligada) e etiqueta respostas após o tempo como **Tempo Extra (`TMP`)**.
- **Redação (C1–C5):** cronômetro de 1h15 e avaliação guiada nas 5 competências oficiais do INEP.
- **Diagnóstico & Plano Semanal:** estimativa de nota baseada na faixa histórica do INEP (2024–2025), ranking de assuntos que mais tiraram pontos, Raio-X das causas (`LAC`, `INT`, `OPE`, `TMP`, `FPO`), Matriz das 4 Ondas e distribuição exata das horas semanais.
- **Privacidade & Segurança:**
  - 100% local (nenhuma resposta, nota ou redação sai do aparelho).
  - Content Security Policy (CSP) estrita.
  - Backup opcional criptografado com **AES-256-GCM + PBKDF2 (250.000 iterações)** via Web Crypto API nativa.

## Nota sobre a estimativa de pontuação
A pontuação exibida nas áreas objetivas é uma **estimativa baseada nas faixas históricas de acertos do INEP (2024–2025)**, ajustada para questões anuladas. Ela serve como ordem de grandeza para diagnóstico de nível e **não substitui o cálculo oficial da TRI por item**.

## Licença
Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
