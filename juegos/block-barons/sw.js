/* BLOCK BARONS — caché del juego (la API y los anuncios nunca se guardan). Sin conexión muestra la última versión. */
const C = "bb-v6";
const CORE = ["./", "index.html", "css/bb.css?v=3", "js/main.js?v=6", "../js/tg.js?v=1", "../js/adsgram.js?v=1", "js/main.js", "js/room.js?v=3", "js/minigames.js?v=3", "js/audio.js", "js/i18n.js?v=3",
  "../js/config.js", "../js/ads.js", "../js/ads-config.js", "../js/earn.js?v=1", "../css/earn.css?v=1", "img/icon-192.png", "manifest.json"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(CORE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("bb-") && x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then((res) => { if (res && res.ok && res.type === "basic") { const cp = res.clone(); caches.open(C).then((c) => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then((m) => m || caches.match(r, { ignoreSearch: true })).then((m) => m || caches.match("index.html"))));
});
