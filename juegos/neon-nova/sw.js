/* NEON NOVA — funciona sin conexión después de la primera carga. Nunca guarda la API ni anuncios. */
const C = "nn-v5";
const CORE = ["./", "index.html", "css/game.css?v=2", "js/main.js?v=5", "../js/tg.js?v=1", "../js/adsgram.js?v=1", "js/main.js", "js/game.js", "js/data.js", "js/audio.js", "js/i18n.js?v=2",
  "../js/config.js", "../js/ads.js", "../js/ads-config.js", "../js/earn.js?v=1", "../css/earn.css?v=1", "img/bg1.jpg", "img/bg2.jpg", "img/bg3.jpg", "img/bg4.jpg", "img/icon-192.png", "manifest.json"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(CORE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("nn-") && x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then((res) => { if (res && res.ok && res.type === "basic") { const cp = res.clone(); caches.open(C).then((c) => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then((m) => m || caches.match(r, { ignoreSearch: true })).then((m) => m || caches.match("index.html"))));
});
