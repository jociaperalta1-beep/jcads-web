/* Survey Bingo JC — admin de retiros (usa la cuenta administradora del servidor JC ADS). Sin pagos automáticos. */
import { API_BASE } from "./config.js";
const $ = (s) => document.querySelector(s);
const KEY = "sbj.adminToken";
const tok = () => sessionStorage.getItem(KEY) || "";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function api(path, { method = "GET", body, auth = true } = {}) {
  const h = { "Content-Type": "application/json" };
  if (auth && tok()) h.Authorization = "Bearer " + tok();
  const r = await fetch(API_BASE + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.detail || "Error"), { status: r.status });
  return d;
}
function show(on) { $("#gate").hidden = on; $("#panel").hidden = !on; }
async function load() {
  try {
    const s = await api("/surveybingo/admin/summary");
    $("#sum").innerHTML = `Usuarios activos: <b>${s.users}</b> · Monedas en saldos: <b>${s.coins_outstanding}</b> · Retiros pendientes: <b>${s.pending_withdrawals}</b><br>
      CPX: ${s.cpx_enabled ? "activo" : "<span class='warn'>sin clave (muro oculto)</span>"} · app_id ${esc(s.cpx_app_id)} · ${s.coins_per_usd} monedas = US$1 · mínimo US$${s.min_withdraw_usd}`;
    $("#offers").innerHTML = s.recent_offers.length ? s.recent_offers.map((o) => `<div>${esc(o.at.slice(0, 16))} · ${esc(o.provider)} · ${esc(o.trans_id)} · ${esc(o.user)} · ${o.coins} · <b>${esc(o.status)}</b></div>`).join("") : "Sin postbacks todavía.";
    const { withdrawals } = await api("/surveybingo/admin/withdrawals?status=" + encodeURIComponent($("#flt").value));
    $("#list").innerHTML = withdrawals.length ? withdrawals.map((w) => `<div class="wd">
      <b>#${w.id}</b> · ${esc(w.created_at.slice(0, 16))} · <b>US$ ${esc(w.usd)}</b> (${w.coins} monedas) · <b>${esc(w.status)}</b><br>
      ${esc(w.email)} · ${esc(w.method)}: <code>${esc(w.destination)}</code><br>
      <span class="muted">IP ${esc(w.ip)} · saldo actual ${w.balance_now} · cuentas en este dispositivo: </span><span class="${w.same_device_accounts > 1 ? "warn" : ""}">${w.same_device_accounts}</span>
      ${w.note ? `<br><i>${esc(w.note)}</i>` : ""}
      <div class="acts">${w.status === "pending" ? `<button class="btn small" data-a="approve" data-id="${w.id}">Aprobar</button>` : ""}
      ${["pending", "approved"].includes(w.status) ? `<button class="btn small" data-a="paid" data-id="${w.id}">Marcar pagado</button><button class="btn small" data-a="reject" data-id="${w.id}">Rechazar (devuelve monedas)</button>` : ""}</div></div>`).join("") : "<p class='muted'>Nada en esta lista.</p>";
  } catch (e) {
    if (e.status === 401 || e.status === 403) { sessionStorage.removeItem(KEY); show(false); $("#gErr").textContent = "Sesión vencida o sin permisos."; }
    else alert(e.message);
  }
}
$("#gate").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#gErr").textContent = "";
  try {
    const r = await api("/auth/login", { method: "POST", auth: false, body: { email: $("#aEmail").value.trim(), password: $("#aPass").value } });
    if (r?.usuario?.role !== "admin") { $("#gErr").textContent = "Esta cuenta no es administradora."; return; }
    sessionStorage.setItem(KEY, r.access_token); $("#aPass").value = ""; $("#who").textContent = r.usuario.email; show(true); load();
  } catch (ex) { $("#gErr").textContent = ex.message; }
});
$("#list").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-a]"); if (!b) return;
  const a = b.dataset.a, label = { approve: "aprobar", paid: "marcar como PAGADO (solo si ya enviaste el pago a mano)", reject: "rechazar" }[a];
  const note = prompt(`¿Seguro que querés ${label} el retiro #${b.dataset.id}? Nota opcional (el usuario la ve):`, "");
  if (note === null) return;
  try { await api(`/surveybingo/admin/withdrawals/${b.dataset.id}`, { method: "POST", body: { action: a, note } }); load(); } catch (ex) { alert(ex.message); }
});
$("#flt").addEventListener("change", load);
$("#out").addEventListener("click", () => { sessionStorage.removeItem(KEY); show(false); });
if (tok()) { show(true); load(); } else show(false);
