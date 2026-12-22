// Camada de Persistência Robusta & Segura (v3.0):
// - IndexedDB v2: store 'app_state' (simulados do usuário) + store 'question_banks' (cache offline das provas completas)
// - Espelho localStorage + navigator.storage.persist()
// - Proteção contra Prototype Pollution e validação de schema
// - Backup criptografado AES-256-GCM + PBKDF2 (250.000 iterações, salt e IV aleatórios)

window.ENEM_DB = (() => {
  const DB_NAME = "EnemRaioXDB";
  const DB_VERSION = 2;
  const STORE_STATE = "app_state";
  const STORE_BANKS = "question_banks";
  const STATE_KEY = "root_v2";
  const FALLBACK_KEY = "enem_raiox_root_v2";

  let dbInstance = null;

  function openDB() {
    return new Promise((resolve) => {
      if (dbInstance) return resolve(dbInstance);
      if (!("indexedDB" in window)) return resolve(null);
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_STATE)) {
          db.createObjectStore(STORE_STATE);
        }
        if (!db.objectStoreNames.contains(STORE_BANKS)) {
          db.createObjectStore(STORE_BANKS);
        }
      };
      req.onsuccess = () => {
        dbInstance = req.result;
        resolve(dbInstance);
      };
      req.onerror = () => resolve(null);
    });
  }

  async function requestPersistence() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        return await navigator.storage.persist();
      }
    } catch {}
    return false;
  }

  function sanitizeObject(value, depth = 0) {
    if (depth > 12) return null;
    if (value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) {
      return value.slice(0, 600).map(item => sanitizeObject(item, depth + 1));
    }
    const clean = {};
    for (const key of Object.keys(value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
      clean[key] = sanitizeObject(value[key], depth + 1);
    }
    return clean;
  }

  function validateImportedRoot(raw) {
    const clean = sanitizeObject(raw);
    if (!clean || typeof clean !== "object") return null;
    if (!Array.isArray(clean.simulations) || clean.simulations.length === 0) return null;
    const validSims = clean.simulations.filter(s => s && typeof s === "object" && typeof s.id === "string");
    if (!validSims.length) return null;
    clean.simulations = validSims.slice(0, 50);
    return clean;
  }

  // ==================== CRIPTOGRAFIA AES-256-GCM (PBKDF2 250k) ====================
  function toBase64(bytes) {
    let bin = "";
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  function fromBase64(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function deriveKey(password, salt, iterations = 250000) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      "raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function encryptBackup(stateObj, password) {
    if (!crypto?.subtle) throw new Error("Web Crypto indisponível neste navegador.");
    const iterations = 250000;
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt, iterations);
    const plainBytes = new TextEncoder().encode(JSON.stringify(stateObj));
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plainBytes);
    return {
      format: "ENEM_RAIOX_ENCRYPTED_V1",
      alg: "AES-256-GCM",
      kdf: `PBKDF2-SHA256-${iterations}`,
      iterations,
      salt: toBase64(salt),
      iv: toBase64(iv),
      data: toBase64(new Uint8Array(cipherBuf))
    };
  }

  async function decryptBackup(payload, password) {
    if (!crypto?.subtle) throw new Error("Web Crypto indisponível neste navegador.");
    const iterations = Number(payload.iterations) || (String(payload.kdf || "").includes("120000") ? 120000 : 250000);
    const salt = fromBase64(payload.salt);
    const iv = fromBase64(payload.iv);
    const cipher = fromBase64(payload.data);
    const key = await deriveKey(password, salt, iterations);
    const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
    const jsonStr = new TextDecoder().decode(plainBuf);
    return validateImportedRoot(JSON.parse(jsonStr));
  }

  // ==================== STATE DO USUÁRIO ====================
  async function load() {
    await requestPersistence();
    const db = await openDB();
    if (db) {
      try {
        const data = await new Promise((resolve) => {
          const tx = db.transaction(STORE_STATE, "readonly");
          const req = tx.objectStore(STORE_STATE).get(STATE_KEY);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        });
        if (data) return sanitizeObject(data);
      } catch {}
    }

    try {
      const rawV2 = localStorage.getItem(FALLBACK_KEY);
      if (rawV2) return sanitizeObject(JSON.parse(rawV2));
      const rawV1 = localStorage.getItem("enem_raiox_state_v1");
      if (rawV1) return { _migratedV1: sanitizeObject(JSON.parse(rawV1)) };
    } catch {}
    return null;
  }

  async function save(stateObj) {
    const serialized = sanitizeObject(JSON.parse(JSON.stringify(stateObj)));
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(serialized));
    } catch {}

    const db = await openDB();
    if (db) {
      try {
        await new Promise((resolve) => {
          const tx = db.transaction(STORE_STATE, "readwrite");
          tx.objectStore(STORE_STATE).put(serialized, STATE_KEY);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        });
      } catch {}
    }
    return true;
  }

  // ==================== CACHE OFFLINE DE PROVAS COMPLETAS ====================
  async function loadQuestionBank(bankId) {
    const db = await openDB();
    if (!db) return null;
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_BANKS, "readonly");
        const req = tx.objectStore(STORE_BANKS).get(bankId);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function saveQuestionBank(bankId, bankObj) {
    const db = await openDB();
    if (!db) return false;
    try {
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_BANKS, "readwrite");
        tx.objectStore(STORE_BANKS).put(bankObj, bankId);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  return {
    load,
    save,
    loadQuestionBank,
    saveQuestionBank,
    requestPersistence,
    sanitizeObject,
    validateImportedRoot,
    encryptBackup,
    decryptBackup
  };
})();
