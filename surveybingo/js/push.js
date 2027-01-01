/* Survey Bingo JC — notificaciones Web Push.
   El permiso del navegador se pide SOLO cuando la persona toca "Activar notificaciones". */
const SW_URL = "/surveybingo/sw.js", SCOPE = "/surveybingo/";

export const pushSupported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;

export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;

let regP = null;
/* Registra el service worker (sin pedir permisos). */
export function registerSW() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  if (!regP) {
    regP = navigator.serviceWorker.register(SW_URL, { scope: SCOPE, updateViaCache: "none" })
      .then(() => navigator.serviceWorker.getRegistration(SCOPE))
      .catch((err) => { console.warn("[SBJ] SW", err); regP = null; return null; });
  }
  return regP;
}

function keyToBytes(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function currentSub() {
  const reg = await registerSW();
  return reg ? reg.pushManager.getSubscription() : null;
}

/* Estado para pintar el interruptor. */
export async function pushState(api) {
  if (!pushSupported()) return { supported: false, on: false, perm: "unsupported" };
  const perm = Notification.permission;
  const sub = await currentSub().catch(() => null);
  let server = { subscriptions: 0, daily: true };
  try { server = await api("/surveybingo/push/status"); } catch { /* sin conexión */ }
  // Navegador suscripto y permiso vigente: se vuelve a avisar al servidor (cambió la cuenta o la clave).
  if (sub && perm === "granted") {
    try { server = await sendSub(api, sub); } catch { /* reintenta en la próxima carga */ }
  }
  return { supported: true, on: !!sub && perm === "granted", perm, daily: server.daily !== false };
}

async function sendSub(api, sub, extra = {}) {
  const j = sub.toJSON();
  return api("/surveybingo/push/subscribe", { method: "POST", body: { endpoint: j.endpoint, keys: j.keys, ...extra } });
}

/* Llamar solo desde un toque del usuario. */
export async function enablePush(api, daily = true) {
  if (!pushSupported()) throw Object.assign(new Error("unsupported"), { code: "unsupported" });
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw Object.assign(new Error(perm), { code: perm });
  const reg = await registerSW();
  if (!reg) throw Object.assign(new Error("sw"), { code: "sw" });
  const { public_key } = await api("/surveybingo/push/key", { auth: false });
  const key = keyToBytes(public_key);
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    // Si la suscripción es de otra clave (se regeneró en el servidor), se rehace.
    const old = sub.options?.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
    if (old && old.join(",") !== key.join(",")) { await sub.unsubscribe().catch(() => {}); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return sendSub(api, sub, { daily });
}

export async function disablePush(api) {
  const sub = await currentSub().catch(() => null);
  if (!sub) return;
  try { await api("/surveybingo/push/unsubscribe", { method: "POST", body: { endpoint: sub.endpoint } }); } catch { /* sin sesión */ }
  await sub.unsubscribe().catch(() => {});
}
