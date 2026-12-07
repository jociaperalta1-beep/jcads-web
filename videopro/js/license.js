/* ============================================================
   JC VIDEO PRO — Licencias y pagos (Binance Pay, activación automática)

   - El plan Premium/Profesional se activa SOLO con una licencia que el servidor
     de JC ADS confirma (POST /videopro/license/verify).
   - Comprar: POST /videopro/checkout → se abre Binance Pay → la app consulta
     GET /videopro/order/{id} hasta que el pago queda confirmado y recibe la clave.
   ============================================================ */

import { emit, setPlan, setPrices, getPlan } from "./core.js";
import { API_BASE, LICENSE_RECHECK_MS, LICENSE_OFFLINE_GRACE_MS } from "./config.js";

const LICENSE_KEY = "jcvp.license";       // { key, plan, expires_at, checkedAt }
const PENDING_KEY = "jcvp.pendingOrder";  // { order_id, plan, createdAt }
const POLL_MS = 4000;
const POLL_MAX_MS = 45 * 60 * 1000;
const FINAL = new Set(["PAGADO", "VENCIDO", "FALLIDO", "RECHAZADO"]);

let pollTimer = null;
let pollingId = null;

function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key)) || null; } catch { return null; }
}
function writeJSON(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore */ }
}

async function api(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "omit",
  });
  let data = null;
  try { data = await res.json(); } catch { /* sin cuerpo */ }
  if (!res.ok) {
    const err = new Error((data && (data.detail || data.message)) || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ---------------- Estado de la licencia ---------------- */
export function getLicense() {
  return readJSON(LICENSE_KEY);
}

function applyLicense(lic) {
  const ok = lic && lic.plan && lic.plan !== "free" && Date.parse(lic.expires_at) > Date.now();
  setPlan(ok ? lic.plan : "free");
  emit("license", ok ? lic : null);
}

/** Verifica una clave con el servidor. Si es válida la guarda y activa el plan. */
export async function activateKey(key) {
  const clean = String(key || "").replace(/\s+/g, "").toUpperCase();
  if (!clean) throw new Error("Escribe tu clave de licencia.");
  const res = await api("/videopro/license/verify", { method: "POST", body: JSON.stringify({ key: clean }) });
  if (!res?.valid) {
    const msg = res?.expires_at ? "Esa licencia ya venció o fue anulada." : "Clave no encontrada. Revisa que esté bien escrita.";
    throw new Error(msg);
  }
  const lic = { key: clean, plan: res.plan, expires_at: res.expires_at, checkedAt: Date.now() };
  writeJSON(LICENSE_KEY, lic);
  applyLicense(lic);
  return lic;
}

/** Vuelve a verificar la licencia guardada. Sin internet respeta la última verificación (gracia). */
export async function recheckLicense() {
  const lic = getLicense();
  if (!lic?.key) { applyLicense(null); return null; }
  try {
    const res = await api("/videopro/license/verify", { method: "POST", body: JSON.stringify({ key: lic.key }) });
    if (res?.valid) {
      const next = { ...lic, plan: res.plan, expires_at: res.expires_at, checkedAt: Date.now() };
      writeJSON(LICENSE_KEY, next);
      applyLicense(next);
      return next;
    }
    const wasPaid = getPlan() !== "free";
    writeJSON(LICENSE_KEY, { ...lic, plan: "free", invalid: true, checkedAt: Date.now() });
    applyLicense(null);
    if (wasPaid) emit("notify", { msg: "Tu licencia venció o ya no es válida. Volviste al plan Gratis.", type: "err" });
    return null;
  } catch {
    // Sin conexión o servidor dormido: se respeta la última verificación válida por un tiempo
    const fresh = lic.checkedAt && Date.now() - lic.checkedAt < LICENSE_OFFLINE_GRACE_MS && !lic.invalid;
    applyLicense(fresh ? lic : null);
    return fresh ? lic : null;
  }
}

/** Quita la clave de este dispositivo (la licencia sigue existiendo; se puede volver a cargar). */
export function forgetLicense() {
  writeJSON(LICENSE_KEY, null);
  applyLicense(null);
}

/* ---------------- Compra con Binance Pay ---------------- */
export function getPendingOrder() {
  return readJSON(PENDING_KEY);
}

/**
 * Crea la orden y abre Binance Pay. `win` es una pestaña abierta antes (para que el navegador
 * no la bloquee); si no hay, se intenta abrir una nueva.
 */
export async function startCheckout(plan, email = "", win = null) {
  let order;
  try {
    const current = getLicense();
    const renew_key = current?.key && !current.invalid && getPlan() !== "free" ? current.key : "";
    order = await api("/videopro/checkout", { method: "POST", body: JSON.stringify({ plan, email, renew_key }) });
  } catch (err) {
    try { win?.close(); } catch { /* ignore */ }
    throw err;
  }
  writeJSON(PENDING_KEY, { order_id: order.order_id, plan, createdAt: Date.now() });
  const url = order.checkout_url || order.universal_url;
  if (url) {
    if (win && !win.closed) win.location.href = url;
    else window.open(url, "_blank");
  }
  pollOrder(order.order_id);
  return order;
}

/** Consulta la orden cada pocos segundos hasta que se paga (o vence). */
export function pollOrder(orderId) {
  if (!orderId) return;
  if (pollingId === orderId && pollTimer) return;
  stopPolling();
  pollingId = orderId;
  const started = Date.now();
  const tick = async () => {
    let order = null;
    try {
      order = await api(`/videopro/order/${encodeURIComponent(orderId)}`);
    } catch (err) {
      if (err.status === 404) {
        writeJSON(PENDING_KEY, null);
        emit("order", { order_id: orderId, status: "NO_ENCONTRADA" });
        stopPolling();
        return;
      }
    }
    if (order) {
      emit("order", order);
      if (order.status === "PAGADO" && order.license?.key) {
        const lic = { key: order.license.key, plan: order.license.plan,
                      expires_at: order.license.expires_at, checkedAt: Date.now() };
        writeJSON(LICENSE_KEY, lic);
        writeJSON(PENDING_KEY, null);
        applyLicense(lic);
        emit("license-issued", lic);
        stopPolling();
        return;
      }
      if (FINAL.has(order.status)) {
        writeJSON(PENDING_KEY, null);
        stopPolling();
        return;
      }
    }
    if (Date.now() - started > POLL_MAX_MS) { stopPolling(); return; }
    pollTimer = setTimeout(tick, POLL_MS);
  };
  pollTimer = setTimeout(tick, 1500);
}

export function stopPolling() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
  pollingId = null;
}

export function cancelPendingOrder() {
  stopPolling();
  writeJSON(PENDING_KEY, null);
  emit("order", null);
}

/* ---------------- Arranque ---------------- */
export async function loadServerPrices() {
  try {
    const res = await api("/videopro/plans");
    const prices = {};
    for (const p of res?.plans || []) prices[p.id] = Number(p.price);
    setPrices(prices);
    emit("prices", prices);
    return res;
  } catch {
    return null;
  }
}

export function initLicense() {
  // 1) Arranque rápido con la última verificación válida (si es reciente)
  const lic = getLicense();
  if (lic?.key && !lic.invalid && lic.checkedAt && Date.now() - lic.checkedAt < LICENSE_OFFLINE_GRACE_MS) {
    applyLicense(lic);
  }
  // 2) Verificación real con el servidor, y luego cada LICENSE_RECHECK_MS
  recheckLicense();
  setInterval(recheckLicense, LICENSE_RECHECK_MS);
  document.addEventListener("visibilitychange", () => {
    const l = getLicense();
    if (document.visibilityState === "visible" && l?.key && Date.now() - (l.checkedAt || 0) > LICENSE_RECHECK_MS) {
      recheckLicense();
    }
  });
  loadServerPrices();

  // 3) Volver de Binance (?order=...) o una compra que quedó pendiente
  const params = new URLSearchParams(location.search);
  const fromUrl = params.get("order");
  if (fromUrl) {
    writeJSON(PENDING_KEY, { order_id: fromUrl, plan: "", createdAt: Date.now() });
    params.delete("order");
    const clean = location.pathname + (params.toString() ? `?${params}` : "") + location.hash;
    history.replaceState(null, "", clean);
  }
  const pending = getPendingOrder();
  if (pending?.order_id && Date.now() - (pending.createdAt || 0) < 24 * 60 * 60 * 1000) {
    pollOrder(pending.order_id);
    if (fromUrl) setTimeout(() => emit("open-premium"), 400);
  } else if (pending) {
    writeJSON(PENDING_KEY, null);
  }
}
