/* ============================================================
   JC VIDEO PRO — Service Worker (PWA instalable y offline)
   Funciona en cualquier carpeta (p. ej. jcads.net/videopro/): todas las rutas son relativas.
   Estrategia: red primero (siempre la versión nueva), caché solo si no hay conexión.
   Nunca guarda la API de pagos/licencias ni los anuncios (son de otros dominios).
   ============================================================ */

const CACHE = "jcvp-v15"; // v15 (2026-12-31c): PC — línea de tiempo completa (todas las filas), la página baja con la ruedita, anuncio debajo
// prev: // v14 (2026-12-31b): línea de tiempo estilo CapCut (filas, arrastre 2D, pellizcar), vista previa fija, grabar voz, dictado
// prev: // v13 (2026-12-31): pago manual, banner 300x250 plan Gratis, «Mi marca» Premium
// prev: // v12 (2026-12-26): PC se desplaza con la ruedita
// prev: // v9 (2026-12-11): celular se desliza arriba/abajo, todas las pistas visibles
// v8: // v8 (2026-12-07): voz en off REAL (MP3 del servidor /videopro/tts) en videos IA y en "Añadir voz al video", pista Voz, ducking de música
// v6 (2026-12-07): diseño para celular (Propiedades como hoja inferior, línea de tiempo desplazable)
// v5 (2026-12-07): IA con turnos/fotos libres + Música libre
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css?v=20261231c",
  "./js/config.js",
  "./js/ads-config.js",
  "./js/core.js",
  "./js/storage.js",
  "./js/ui.js",
  "./js/media.js",
  "./js/renderer.js",
  "./js/timeline.js",
  "./js/inspector.js",
  "./js/clipbar.js",
  "./js/dictation.js",
  "./js/recorder.js",
  "./js/panels.js",
  "./js/premium.js",
  "./js/brand.js",
  "./js/main.js?v=20261231c",
  "./assets/binance-qr.png",
  "./js/license.js",
  "./js/monetization.js",
  "./js/exporter.js",
  "./js/ai.js",
  "./js/voice.js",
  "./js/music.js",
  "./js/main.js",
  "./assets/icon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(ASSETS.map((a) => cache.add(a).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("jcvp-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;            // API, anuncios, CDN: directo a la red
  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;  // solo archivos de esta app

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: request.mode === "navigate" })
        .then((hit) => hit || (request.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});
