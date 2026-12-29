// ==================== ENEM RAIO-X v5.0 — UI NATIVA (TOASTS, MODAIS, ZOOM E GRÁFICO SVG) ====================
window.ENEM_UI = (() => {
  let toastTimer = null;

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function toast(message, type = "info", duration = 2600) {
    let el = document.getElementById("enemToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "enemToast";
      el.className = "enem-toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = `enem-toast show toast-${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove("show"); }, duration);
  }

  function confirmDialog({ title = "Confirmar", message = "", okText = "Confirmar", cancelText = "Cancelar", danger = false }) {
    return new Promise(resolve => {
      const wrap = document.createElement("div");
      wrap.className = "modal-backdrop";
      wrap.innerHTML = `
        <div class="modal-box" style="max-width:400px;">
          <h3 style="margin:0 0 8px;">${escapeHtml(title)}</h3>
          <p class="muted" style="margin:0 0 16px;white-space:pre-line;">${escapeHtml(message)}</p>
          <div class="btn-row" style="justify-content:flex-end;">
            <button class="btn btn-ghost btn-sm" id="uiDlgCancel">${escapeHtml(cancelText)}</button>
            <button class="btn ${danger ? "btn-danger-ghost" : "btn-primary"} btn-sm" id="uiDlgOk">${escapeHtml(okText)}</button>
          </div>
        </div>
      `;
      document.body.appendChild(wrap);
      const close = val => { wrap.remove(); resolve(val); };
      wrap.querySelector("#uiDlgCancel").addEventListener("click", () => close(false));
      wrap.querySelector("#uiDlgOk").addEventListener("click", () => close(true));
      wrap.addEventListener("click", e => { if (e.target === wrap) close(false); });
    });
  }

  function promptDialog({ title = "Digite", message = "", defaultValue = "", placeholder = "", okText = "Salvar", cancelText = "Cancelar", isPassword = false }) {
    return new Promise(resolve => {
      const wrap = document.createElement("div");
      wrap.className = "modal-backdrop";
      wrap.innerHTML = `
        <div class="modal-box" style="max-width:400px;">
          <h3 style="margin:0 0 6px;">${escapeHtml(title)}</h3>
          ${message ? `<p class="muted" style="margin:0 0 10px;">${escapeHtml(message)}</p>` : ""}
          <input type="${isPassword ? "password" : "text"}" id="uiPromptInput" value="${escapeHtml(defaultValue)}" placeholder="${escapeHtml(placeholder)}" style="margin-bottom:14px;" />
          <div class="btn-row" style="justify-content:flex-end;">
            <button class="btn btn-ghost btn-sm" id="uiDlgCancel">${escapeHtml(cancelText)}</button>
            <button class="btn btn-primary btn-sm" id="uiDlgOk">${escapeHtml(okText)}</button>
          </div>
        </div>
      `;
      document.body.appendChild(wrap);
      const inp = wrap.querySelector("#uiPromptInput");
      setTimeout(() => { inp.focus(); inp.select(); }, 30);
      const close = val => { wrap.remove(); resolve(val); };
      wrap.querySelector("#uiDlgCancel").addEventListener("click", () => close(null));
      wrap.querySelector("#uiDlgOk").addEventListener("click", () => close(inp.value));
      inp.addEventListener("keydown", e => {
        if (e.key === "Enter") close(inp.value);
        if (e.key === "Escape") close(null);
      });
      wrap.addEventListener("click", e => { if (e.target === wrap) close(null); });
    });
  }

  function openImageZoom(src, alt = "Imagem da questão") {
    if (!src) return;
    let scale = 1;
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop zoom-backdrop";
    wrap.innerHTML = `
      <div class="zoom-toolbar">
        <button class="btn btn-ghost btn-sm" id="zoomOut">−</button>
        <span id="zoomPct" style="color:#fff;font-size:12px;font-weight:700;">100%</span>
        <button class="btn btn-ghost btn-sm" id="zoomIn">+</button>
        <button class="btn btn-primary btn-sm" id="zoomClose">✕ Fechar</button>
      </div>
      <div class="zoom-stage">
        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" id="zoomImg" />
      </div>
    `;
    document.body.appendChild(wrap);
    const img = wrap.querySelector("#zoomImg");
    const pct = wrap.querySelector("#zoomPct");
    const apply = () => {
      img.style.transform = `scale(${scale})`;
      pct.textContent = `${Math.round(scale * 100)}%`;
    };
    wrap.querySelector("#zoomIn").addEventListener("click", () => { scale = Math.min(3, +(scale + 0.35).toFixed(2)); apply(); });
    wrap.querySelector("#zoomOut").addEventListener("click", () => { scale = Math.max(0.8, +(scale - 0.35).toFixed(2)); apply(); });
    img.addEventListener("dblclick", () => { scale = scale > 1.2 ? 1 : 2; apply(); });
    wrap.querySelector("#zoomClose").addEventListener("click", () => wrap.remove());
    wrap.addEventListener("click", e => { if (e.target === wrap || e.target.classList.contains("zoom-stage")) wrap.remove(); });
  }

  // Gráfico SVG leve de evolução da Média Ponderada até a Meta Medicina
  function renderEvolutionSvg(points, goal = 830) {
    if (!points || !points.length) {
      return `<div class="empty-state">Faça novos simulados para acompanhar sua curva até ${goal}+.</div>`;
    }
    const W = 520, H = 175, padL = 38, padR = 18, padT = 18, padB = 28;
    const vals = points.map(p => p.value).concat([goal]);
    const minV = Math.max(400, Math.floor((Math.min(...vals) - 35) / 20) * 20);
    const maxV = Math.min(1000, Math.ceil((Math.max(...vals) + 25) / 20) * 20);
    const span = Math.max(40, maxV - minV);

    const xAt = i => points.length === 1
      ? (padL + W - padR) / 2
      : padL + (i / (points.length - 1)) * (W - padL - padR);
    const yAt = v => padT + ((maxV - v) / span) * (H - padT - padB);

    const goalY = yAt(goal);
    const polyPts = points.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.value).toFixed(1)}`).join(" ");

    const dots = points.map((p, i) => {
      const cx = xAt(i).toFixed(1), cy = yAt(p.value).toFixed(1);
      return `
        <circle cx="${cx}" cy="${cy}" r="5" fill="#3b82f6" stroke="#ffffff" stroke-width="2" />
        <text x="${cx}" y="${(Number(cy) - 9).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${p.value}</text>
        <text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#94a3b8">${escapeHtml(p.label)}</text>
      `;
    }).join("");

    return `
      <svg viewBox="0 0 ${W} ${H}" class="evo-svg" role="img" aria-label="Curva de evolução">
        <line x1="${padL}" y1="${goalY.toFixed(1)}" x2="${W - padR}" y2="${goalY.toFixed(1)}" stroke="#10b981" stroke-width="1.5" stroke-dasharray="5,4" />
        <text x="${W - padR}" y="${(goalY - 4).toFixed(1)}" text-anchor="end" font-size="10" font-weight="700" fill="#10b981">Meta ${goal}</text>
        <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="10" fill="#94a3b8">${maxV}</text>
        <text x="${padL - 6}" y="${H - padB}" text-anchor="end" font-size="10" fill="#94a3b8">${minV}</text>
        ${points.length > 1 ? `<polyline fill="none" stroke="#3b82f6" stroke-width="2.6" points="${polyPts}" />` : ""}
        ${dots}
      </svg>
    `;
  }

  // Intercepta clique global em qualquer imagem dentro de .q-stem ou .alt-img para abrir Zoom Lightbox
  document.addEventListener("click", e => {
    const img = e.target.closest(".q-stem img, .alt-img");
    if (img && img.src) {
      e.preventDefault();
      e.stopPropagation();
      openImageZoom(img.src, img.alt || "Figura da questão");
    }
  });

  // Botão Voltar nativo no Android (Capacitor) — fecha modais antes de sair do app
  if (window.Capacitor?.Plugins?.App?.addListener) {
    window.Capacitor.Plugins.App.addListener("backButton", () => {
      const openModals = document.querySelectorAll(".modal-backdrop:not([hidden])");
      if (openModals.length) {
        const topModal = openModals[openModals.length - 1];
        const closeBtn = topModal.querySelector("#zoomClose, #btnCloseStudyModal, #btnCloseBackupModal, #uiDlgCancel");
        if (closeBtn) closeBtn.click();
        else topModal.remove();
        return;
      }
      window.history.back();
    });
  }

  return { toast, confirmDialog, promptDialog, openImageZoom, renderEvolutionSvg };
})();
