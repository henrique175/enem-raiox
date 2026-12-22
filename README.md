# ENEM Raio-X — Simulado Diagnóstico & Plano de Estudos (PWA)

Aplicativo web instalável (PWA) mobile-first para aplicar simulados diagnósticos oficiais do ENEM, responder questão por questão dentro do próprio app, detectar falsos positivos, classificar causas de erro e gerar um plano de estudos priorizado.

## Funcionalidades principais
- **Questões oficiais dentro do aplicativo:** carrega provas oficiais do ENEM (2023, 2022, 2021, 2020) via API aberta `api.enem.dev` com enunciado, imagens, comando e alternativas A–E clicáveis — salvas em cache local (IndexedDB) para uso **100% offline** após o download inicial.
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
