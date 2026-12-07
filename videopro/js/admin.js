/* ============================================================
   JC VIDEO PRO — Panel de administración (servidor JC ADS)
   Usa la cuenta de administrador de JC ADS. No cambia el plan del navegador.
   ============================================================ */

import { $, escapeHtml } from "./core.js";
import { API_BASE } from "./config.js";

const TOKEN_KEY = "jcvp.adminToken";   // sessionStorage: se borra al cerrar la pestaña

function token() { try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; } }
function setToken(t) { try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }

async function api(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && token()) headers.Authorization = `Bearer ${token()}`;
  const res = await fetch(API_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) {
    const err = new Error((data && data.detail) || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function setStatus(sel, text, error = false) {
  const node = $(sel);
  if (!node) return;
  node.textContent = text;
  node.style.color = error ? "var(--danger)" : "var(--green)";
}

function showApp(show) {
  $("#gate").style.display = show ? "none" : "grid";
  $("#adminApp").hidden = !show;
}

const fmt = (iso) => (iso ? new Date(iso).toLocaleString("es") : "—");

async function loadOrders() {
  const body = $("#ordersBody");
  body.innerHTML = `<tr><td colspan="6" style="color:var(--muted)">Cargando…</td></tr>`;
  try {
    const orders = await api("/videopro/admin/orders?limit=200");
    const paid = orders.filter((o) => o.status === "PAGADO");
    const total = paid.reduce((s, o) => s + Number(o.amount || 0), 0);
    $("#statsGrid").innerHTML = [
      card("Ventas pagadas", paid.length, "órdenes confirmadas"),
      card("Cobrado", `US$ ${total.toFixed(2)}`, "USDT vía Binance Pay"),
      card("Pendientes", orders.filter((o) => o.status === "PENDIENTE").length, "sin pagar todavía"),
      card("Órdenes", orders.length, "últimas 200"),
    ].join("");
    body.innerHTML = orders.length ? orders.map((o) => `
      <tr>
        <td>${escapeHtml(fmt(o.created_at))}</td>
        <td>${escapeHtml(o.plan)}</td>
        <td>${Number(o.amount).toFixed(2)} ${escapeHtml(o.currency)}</td>
        <td>${escapeHtml(o.status)}</td>
        <td>${escapeHtml(o.email || "—")}</td>
        <td>${o.license ? `<code>${escapeHtml(o.license.key)}</code>` : "—"}</td>
      </tr>`).join("") : `<tr><td colspan="6" style="color:var(--muted)">Todavía no hay órdenes.</td></tr>`;
  } catch (err) {
    if (err.status === 401 || err.status === 403) { setToken(""); showApp(false); $("#gateError").textContent = "Sesión vencida o sin permisos de administrador."; return; }
    body.innerHTML = `<tr><td colspan="6" style="color:var(--danger)">${escapeHtml(err.message)}</td></tr>`;
  }
}

function card(label, value, sub) {
  return `<div class="stat-card"><div class="sc-label">${escapeHtml(label)}</div>
    <div class="sc-value">${escapeHtml(String(value))}</div><div class="sc-sub">${escapeHtml(sub)}</div></div>`;
}

function bind() {
  $("#adminEyeBtn")?.addEventListener("click", () => {
    const p = $("#adminPassword");
    p.type = p.type === "password" ? "text" : "password";
  });
  const doLogin = async () => {
    const email = $("#adminEmail").value.trim();
    const password = $("#adminPassword").value;
    const err = $("#gateError");
    if (!email || !password) { err.textContent = "Escribe correo y contraseña."; return; }
    err.textContent = "Entrando… (si el servidor estaba dormido puede tardar hasta 1 minuto)";
    try {
      const res = await api("/auth/login", { method: "POST", body: { email, password }, auth: false });
      if (res?.usuario?.role !== "admin") { err.textContent = "Esta cuenta no es administradora de JC ADS."; return; }
      setToken(res.access_token);
      $("#adminPassword").value = "";
      err.textContent = "";
      $("#adminWho").textContent = `Sesión: ${res.usuario.email}`;
      showApp(true);
      loadOrders();
    } catch (e) {
      err.textContent = e.message || "No se pudo iniciar sesión.";
    }
  };
  $("#gateLoginBtn")?.addEventListener("click", doLogin);
  $("#adminPassword")?.addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
  $("#logoutBtn")?.addEventListener("click", () => { setToken(""); showApp(false); });
  $("#refreshBtn")?.addEventListener("click", loadOrders);

  $("#licCreate")?.addEventListener("click", async () => {
    const days = Number($("#licDays").value) || null;
    try {
      const lic = await api("/videopro/admin/licenses", { method: "POST", body: {
        plan: $("#licPlan").value, email: $("#licEmail").value.trim(), note: $("#licNote").value.trim(),
        ...(days ? { days } : {}) } });
      setStatus("#licStatus", `Licencia creada: ${lic.key} · ${lic.plan} · vence ${fmt(lic.expires_at)}`);
    } catch (e) { setStatus("#licStatus", e.message, true); }
  });
  $("#chkBtn")?.addEventListener("click", async () => {
    try {
      const v = await api("/videopro/license/verify", { method: "POST", body: { key: $("#chkKey").value }, auth: false });
      setStatus("#chkStatus", v.valid ? `Válida · ${v.plan} · vence ${fmt(v.expires_at)}`
        : v.expires_at ? `No válida (vencida o anulada) · vencía ${fmt(v.expires_at)}` : "No existe", !v.valid);
    } catch (e) { setStatus("#chkStatus", e.message, true); }
  });
  $("#revokeBtn")?.addEventListener("click", async () => {
    const key = $("#chkKey").value.trim();
    if (!key || !confirm("¿Anular esta licencia? El cliente vuelve al plan Gratis.")) return;
    try {
      await api(`/videopro/admin/licenses/${encodeURIComponent(key)}/revoke`, { method: "POST" });
      setStatus("#chkStatus", "Licencia anulada.");
    } catch (e) { setStatus("#chkStatus", e.message, true); }
  });
}

bind();
if (token()) {
  showApp(true);
  loadOrders();
} else {
  showApp(false);
}
