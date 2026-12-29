// ==================== ENEM DA JANA v5.2 — SINCRONIZAÇÃO CRIPTOGRAFADA (GITHUB GIST PRIVADO) ====================
window.ENEM_SYNC = (() => {
  const CFG_KEY = "enem_raiox_sync_cfg_v1";
  const GIST_FILENAME = "enem-da-jana-sync.enc.json";
  let pushTimer = null;
  let isSyncing = false;
  let hooks = null; // { getRoot, applyRemoteRoot, onStatusChange }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (!raw) return null;
      const cfg = JSON.parse(raw);
      if (cfg && cfg.token && cfg.password) return cfg;
    } catch {}
    return null;
  }

  function saveConfig(cfg) {
    try {
      if (!cfg) localStorage.removeItem(CFG_KEY);
      else localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    } catch {}
  }

  function isConfigured() {
    return Boolean(loadConfig());
  }

  function setStatus(state, label) {
    const btn = document.getElementById("btnCloudSync");
    if (btn) {
      btn.classList.remove("sync-ok", "sync-busy", "sync-err");
      if (state === "ok") btn.classList.add("sync-ok");
      else if (state === "busy") btn.classList.add("sync-busy");
      else if (state === "err") btn.classList.add("sync-err");
      btn.textContent = label || (isConfigured() ? "☁ Nuvem ✓" : "☁ Nuvem");
    }
    if (hooks?.onStatusChange) hooks.onStatusChange(state, label);
  }

  async function ghFetch(path, token, opts = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
      ...opts,
      headers: {
        "Accept": "application/vnd.github+json",
        "Authorization": `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(opts.headers || {})
      }
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => "");
      throw new Error(`GitHub HTTP ${res.status}: ${errTxt.slice(0, 120)}`);
    }
    return res.json();
  }

  async function createPrivateGist(token, encryptedJsonStr) {
    const data = await ghFetch("/gists", token, {
      method: "POST",
      body: JSON.stringify({
        description: "ENEM da Jana — Sincronização Privada Criptografada (AES-256)",
        public: false,
        files: {
          [GIST_FILENAME]: { content: encryptedJsonStr }
        }
      })
    });
    return data.id;
  }

  async function updatePrivateGist(token, gistId, encryptedJsonStr) {
    await ghFetch(`/gists/${encodeURIComponent(gistId)}`, token, {
      method: "PATCH",
      body: JSON.stringify({
        files: {
          [GIST_FILENAME]: { content: encryptedJsonStr }
        }
      })
    });
  }

  async function readPrivateGist(token, gistId) {
    const data = await ghFetch(`/gists/${encodeURIComponent(gistId)}`, token, { method: "GET" });
    const file = data.files?.[GIST_FILENAME];
    if (!file || !file.content) return null;
    return JSON.parse(file.content);
  }

  async function pushNow(silent = false) {
    const cfg = loadConfig();
    if (!cfg || !hooks?.getRoot || !navigator.onLine) return false;
    if (isSyncing) return false;
    isSyncing = true;
    setStatus("busy", "☁ Enviando...");
    try {
      const rootData = hooks.getRoot();
      if (!rootData._syncUpdatedAt) rootData._syncUpdatedAt = Date.now();
      const encrypted = await window.ENEM_DB.encryptBackup(rootData, cfg.password);
      encrypted._syncUpdatedAt = rootData._syncUpdatedAt;
      const str = JSON.stringify(encrypted);

      if (!cfg.gistId) {
        cfg.gistId = await createPrivateGist(cfg.token, str);
        saveConfig(cfg);
      } else {
        await updatePrivateGist(cfg.token, cfg.gistId, str);
      }
      cfg.lastSyncAt = new Date().toISOString();
      saveConfig(cfg);
      setStatus("ok", "☁ Nuvem ✓");
      if (!silent) window.ENEM_UI?.toast("☁ Sincronizado com a nuvem!", "success");
      return true;
    } catch (err) {
      setStatus("err", "☁ Erro");
      if (!silent) window.ENEM_UI?.toast("Falha ao enviar para a nuvem: " + err.message, "error", 3800);
      return false;
    } finally {
      isSyncing = false;
    }
  }

  async function syncBidirectional(silent = false) {
    const cfg = loadConfig();
    if (!cfg || !hooks?.getRoot) return false;
    if (!navigator.onLine) {
      setStatus("idle", "☁ Offline");
      return false;
    }
    if (isSyncing) return false;
    isSyncing = true;
    setStatus("busy", "☁ Sincronizando...");

    try {
      const localRoot = hooks.getRoot();
      const localTs = Number(localRoot._syncUpdatedAt || 0);

      if (!cfg.gistId) {
        isSyncing = false;
        return await pushNow(silent);
      }

      const remoteEnc = await readPrivateGist(cfg.token, cfg.gistId);
      if (!remoteEnc) {
        isSyncing = false;
        return await pushNow(silent);
      }

      const remoteTs = Number(remoteEnc._syncUpdatedAt || 0);
      if (remoteTs > localTs) {
        const decrypted = await window.ENEM_DB.decryptBackup(remoteEnc, cfg.password);
        decrypted._syncUpdatedAt = remoteTs;
        await hooks.applyRemoteRoot(decrypted);
        cfg.lastSyncAt = new Date().toISOString();
        saveConfig(cfg);
        setStatus("ok", "☁ Nuvem ✓");
        if (!silent) window.ENEM_UI?.toast("☁ Dados atualizados do outro aparelho!", "success");
        return true;
      } else if (localTs > remoteTs) {
        isSyncing = false;
        return await pushNow(silent);
      } else {
        cfg.lastSyncAt = new Date().toISOString();
        saveConfig(cfg);
        setStatus("ok", "☁ Nuvem ✓");
        if (!silent) window.ENEM_UI?.toast("☁ Tudo já está em sincronia!", "success");
        return true;
      }
    } catch (err) {
      setStatus("err", "☁ Erro");
      if (!silent) window.ENEM_UI?.toast("Erro na sincronização: " + err.message, "error", 4000);
      return false;
    } finally {
      isSyncing = false;
    }
  }

  function scheduleAutoPush() {
    if (!isConfigured()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushNow(true);
    }, 3500);
  }

  function buildPairingCode(cfg) {
    const payload = JSON.stringify({ t: cfg.token, g: cfg.gistId || "", p: cfg.password });
    return "JANA_SYNC_V1:" + btoa(unescape(encodeURIComponent(payload)));
  }

  function parsePairingCode(code) {
    const trimmed = String(code || "").trim();
    if (!trimmed.startsWith("JANA_SYNC_V1:")) return null;
    try {
      const json = decodeURIComponent(escape(atob(trimmed.slice("JANA_SYNC_V1:".length))));
      const obj = JSON.parse(json);
      if (obj && obj.t && obj.p) {
        return { token: obj.t, gistId: obj.g || "", password: obj.p };
      }
    } catch {}
    return null;
  }

  function openSyncModal() {
    const cfg = loadConfig();
    const wrap = document.createElement("div");
    wrap.className = "modal-backdrop";
    wrap.id = "syncModalBackdrop";

    if (cfg) {
      const lastTxt = cfg.lastSyncAt ? new Date(cfg.lastSyncAt).toLocaleString("pt-BR") : "Ainda não sincronizado";
      wrap.innerHTML = `
        <div class="modal-box" style="max-width:460px;">
          <div class="card-header-row" style="margin-bottom:8px;">
            <h3 style="margin:0;">☁ Sincronização Conectada</h3>
            <button class="btn btn-ghost btn-sm" id="btnCloseSyncModal">✕</button>
          </div>
          <p class="muted" style="margin:0 0 12px;">
            App Android e Versão Web sincronizados automaticamente com criptografia <strong>AES-256</strong> em Gist privado.<br/>
            <small>Última sincronia: ${lastTxt}</small>
          </p>
          <div class="btn-row" style="flex-direction:column;align-items:stretch;gap:8px;">
            <button class="btn btn-primary" id="btnSyncNowModal">🔄 Sincronizar Agora</button>
            <button class="btn btn-ghost" id="btnCopyPairCode">📋 Copiar Código para Conectar Outro Aparelho</button>
            <button class="btn btn-danger-ghost btn-sm" id="btnDisconnectSync">Desconectar Nuvem neste aparelho</button>
          </div>
        </div>
      `;
    } else {
      wrap.innerHTML = `
        <div class="modal-box" style="max-width:480px;max-height:90vh;overflow-y:auto;">
          <div class="card-header-row" style="margin-bottom:8px;">
            <h3 style="margin:0;">☁ Conectar App Android ↔ Web</h3>
            <button class="btn btn-ghost btn-sm" id="btnCloseSyncModal">✕</button>
          </div>
          <p class="muted" style="margin:0 0 12px;">
            Seus dados ficam <strong>100% criptografados (AES-256)</strong> num GitHub Gist privado e sincronizam sozinhos entre celular e computador.
          </p>

          <div class="card-sub" style="margin-top:0;margin-bottom:12px;">
            <h4 style="margin:0 0 6px;font-size:13.5px;">Já configurou no outro aparelho? (Mais rápido)</h4>
            <div class="form-group" style="margin-bottom:8px;">
              <input type="text" id="syncPairCodeInput" placeholder="Cole o código JANA_SYNC_V1:... aqui" />
            </div>
            <button class="btn btn-primary btn-sm" id="btnConnectByCode">🔗 Conectar com Código</button>
          </div>

          <details class="clean-fold">
            <summary><strong>1ª vez? Configurar nova nuvem privada</strong></summary>
            <div style="margin-top:10px;">
              <div class="form-group">
                <label for="syncTokenInput">Token GitHub (permissão apenas <code>gist</code>)</label>
                <input type="password" id="syncTokenInput" placeholder="ghp_... ou github_pat_..." autocomplete="off" />
                <a href="https://github.com/settings/tokens/new?scopes=gist&description=ENEM-da-Jana-Sync" target="_blank" rel="noopener noreferrer" class="link-btn" style="margin-top:6px;">
                  ↗ Gerar Token (só Gist) em 1 clique no GitHub
                </a>
              </div>
              <div class="form-group">
                <label for="syncPwdInput">Senha de Criptografia AES-256 (mín. 6 caracteres)</label>
                <input type="password" id="syncPwdInput" placeholder="Crie uma senha pessoal..." autocomplete="new-password" />
              </div>
              <button class="btn btn-success btn-sm" id="btnActivateNewSync">☁ Ativar Sincronização</button>
            </div>
          </details>
        </div>
      `;
    }

    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector("#btnCloseSyncModal")?.addEventListener("click", close);
    wrap.addEventListener("click", e => { if (e.target === wrap) close(); });

    wrap.querySelector("#btnSyncNowModal")?.addEventListener("click", async () => {
      close();
      await syncBidirectional(false);
    });

    wrap.querySelector("#btnCopyPairCode")?.addEventListener("click", async () => {
      const code = buildPairingCode(cfg);
      try {
        await navigator.clipboard.writeText(code);
        window.ENEM_UI?.toast("📋 Código copiado! Cole no outro aparelho.", "success", 3500);
      } catch {
        window.ENEM_UI?.promptDialog({ title: "Código de Pareamento", message: "Copie este código e cole no outro aparelho:", defaultValue: code, okText: "Fechar" });
      }
    });

    wrap.querySelector("#btnDisconnectSync")?.addEventListener("click", async () => {
      const ok = await window.ENEM_UI.confirmDialog({
        title: "Desconectar Nuvem?",
        message: "Seus dados locais continuam salvos aqui, mas este aparelho deixará de sincronizar.",
        okText: "Desconectar",
        danger: true
      });
      if (!ok) return;
      saveConfig(null);
      setStatus("idle", "☁ Nuvem");
      close();
      window.ENEM_UI?.toast("Sincronização desconectada neste aparelho.", "info");
    });

    wrap.querySelector("#btnConnectByCode")?.addEventListener("click", async () => {
      const raw = wrap.querySelector("#syncPairCodeInput")?.value || "";
      const parsed = parsePairingCode(raw);
      if (!parsed) {
        window.ENEM_UI?.toast("Código inválido. Verifique se copiou inteiro.", "error");
        return;
      }
      saveConfig(parsed);
      close();
      await syncBidirectional(false);
    });

    wrap.querySelector("#btnActivateNewSync")?.addEventListener("click", async () => {
      const token = (wrap.querySelector("#syncTokenInput")?.value || "").trim();
      const password = wrap.querySelector("#syncPwdInput")?.value || "";
      if (!token || token.length < 10) {
        window.ENEM_UI?.toast("Cole um Token GitHub válido (permissão gist).", "error");
        return;
      }
      if (!password || password.length < 6) {
        window.ENEM_UI?.toast("Digite uma senha de criptografia com pelo menos 6 caracteres.", "error");
        return;
      }
      saveConfig({ token, gistId: "", password });
      close();
      await pushNow(false);
    });
  }

  function init(appHooks) {
    hooks = appHooks;
    const btn = document.getElementById("btnCloudSync");
    if (btn && !btn.dataset.syncBound) {
      btn.dataset.syncBound = "1";
      btn.addEventListener("click", openSyncModal);
    }
    setStatus(isConfigured() ? "ok" : "idle", isConfigured() ? "☁ Nuvem ✓" : "☁ Nuvem");

    if (isConfigured()) {
      syncBidirectional(true);
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && isConfigured()) {
        syncBidirectional(true);
      }
    });
    window.addEventListener("online", () => {
      if (isConfigured()) syncBidirectional(true);
    });
  }

  return { init, scheduleAutoPush, syncBidirectional, openSyncModal, isConfigured };
})();
