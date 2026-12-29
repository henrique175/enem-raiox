// Service Worker v5.0 — UX nativa (ui-ux.js), tags exatas (question_tags.js), Riscar X, 2ª Passada, Listas 15q e Gráfico SVG
const CACHE_NAME = "enem-raiox-v5.2";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css?v=5.2",
  "./data.js?v=5.2",
  "./db.js?v=5.2",
  "./ui-ux.js?v=5.2",
  "./sync.js?v=5.2",
  "./question_tags.js?v=5.2",
  "./lessons.js?v=5.2",
  "./planner.js?v=5.2",
  "./app.js?v=5.2",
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
