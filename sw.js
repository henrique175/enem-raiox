// Service Worker v4.0 — Cache offline nativo de ENEM 2026/2025/2024 + Simulado Misto + Planejador Med
const CACHE_NAME = "enem-raiox-v4.2";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=4.2",
  "./data.js?v=4.0",
  "./db.js?v=4.0",
  "./planner.js?v=4.2",
  "./app.js?v=4.0",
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
