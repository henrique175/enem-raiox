// Service Worker v3.3 — Cache offline nativo de ENEM 2026, 2025 e 2024 + Simulado Misto + Tema Claro/Escuro
const CACHE_NAME = "enem-raiox-v3.3.1";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=3.3",
  "./data.js?v=3.3.1",
  "./db.js?v=3.3.1",
  "./app.js?v=3.3.1",
  "./banks/enem2026.json",
  "./banks/enem2025.json",
  "./banks/enem2024.json",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match("./index.html")))
  );
});
