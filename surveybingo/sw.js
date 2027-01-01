/* Survey Bingo JC — service worker (alcance /surveybingo/). Solo notificaciones: no guarda nada en caché. */
const SBJ_SW = "sbj-sw-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : "" }; }
  const title = d.title || "Survey Bingo JC";
  e.waitUntil(self.registration.showNotification(title, {
    body: d.body || "",
    tag: d.tag || "sbj",
    renotify: d.tag === "sbj-coins",
    icon: "/surveybingo/img/icon-192.png",
    badge: "/surveybingo/img/badge-96.png",
    lang: d.lang || "es",
    data: { url: d.url || "/surveybingo/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || "/surveybingo/", self.location.origin);
  if (target.origin !== self.location.origin || !target.pathname.startsWith("/surveybingo/")) return;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).pathname.startsWith("/surveybingo/") && "focus" in w) {
        try { await w.navigate(target.href); } catch { /* otra pestaña */ }
        return w.focus();
      }
    }
    return self.clients.openWindow(target.href);
  })());
});
