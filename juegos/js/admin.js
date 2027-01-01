/* JC Juegos — admin: aprobar/rechazar compras de gemas, buscar jugadores, ajustar saldo, contraseña temporal. */
import { API_BASE } from "./config.js";
const $ = (s) => document.querySelector(s);
const KEY = "jcg.adminToken", tok = () => sessionStorage.getItem(KEY) || "";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function api(path, { method = "GET", body, auth = true } = {}) {
  const h = { "Content-Type": "application/json" }; if (auth && tok()) h.Authorization = "Bearer " + tok();
  const r = await fetch(API_BASE + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.detail || "Error"), { status: r.status }); return d;
}
function show(on) { $("#gate").hidden = on; $("#panel").hidden = !on; }
const when = (s) => (s ? new Date(s).toLocaleString() : "");
async function load() {
  try {
    const s = await api("/juegos/admin/summary");
    $("#sum").innerHTML = `Jugadores: <b>${s.players}</b> (con correo ${s.linked}) · Compras pendientes: <b class="${s.pending_orders ? "warn" : ""}">${s.pending_orders}</b> · Aprobadas: ${s.approved_orders} (US$ ${s.usdt_approved}) · Partidas 24 h: ${s.runs_today} · Binance ID ${esc(s.binance_id)}`;
    if (s.packs) $("#sum").innerHTML += `<br><small class="muted">Packs (precios del servidor): ${s.packs.map((p) => `${esc(p.usdt)} USDT → ◆ ${Number(p.gems).toLocaleString()}${p.extra_pct ? ` (+${p.extra_pct} %)` : ""}${p.tag === "best" ? " ★ Mejor valor" : p.tag === "popular" ? " 🔥 Más popular" : ""}`).join(" · ")} · 1.ª compra +${Math.round((s.first_pack_bonus || 0) * 100)} %</small>`;
    try { const b = await api("/juegos/mining/admin/summary");
      const lg = Object.entries(b.by_league || {}).map(([k, v]) => `${esc(k)} ${v}`).join(" · ") || "—";
      $("#bbSum").innerHTML = `Jugadores: <b>${b.players}</b> · activos 24 h: <b>${b.active_24h}</b> (${lg}) · partidas de minijuegos 24 h: ${b.games_24h} · pase premium: ${b.pass_premium} · gemas gastadas en el juego: ◆ ${b.gems_spent} · monedas JC minadas (total): ${Number(b.coins_mined_total).toLocaleString()} · último bloque: #${esc(b.last_block || "—")} · mineros simulados: ${b.bots} · compras pendientes desde el juego: <b class="${b.orders_pending ? "warn" : ""}">${b.orders_pending}</b>`;
    } catch { $("#bbSum").textContent = "No disponible"; }
    const { orders } = await api("/juegos/admin/orders?status=" + encodeURIComponent($("#flt").value));
    $("#list").innerHTML = orders.length ? orders.map((o) => `<div class="o">
      <b>${esc(o.amount)} USDT</b> → ◆ ${o.gems}${o.bonus_gems ? " +" + o.bonus_gems : ""} · <b>${esc(o.status)}</b> · ${esc(o.game)} · ${esc(when(o.created_at))}<br>
      ID de orden Binance: <code>${esc(o.binance_order_id)}</code>${o.same_binance_id_orders > 1 ? ` <span class="warn">(informado ${o.same_binance_id_orders} veces)</span>` : ""}<br>
      <span class="muted">${esc(o.email)} · jugador ${esc(o.player && o.player.id)} · gemas actuales ${o.player ? o.player.gems : "?"} · IP ${esc(o.ip)}</span>${o.note ? `<br><i>${esc(o.note)}</i>` : ""}
      ${o.status === "pending" ? `<div class="acts"><button class="btn primary small" data-a="approve" data-id="${o.id}">Aprobar y acreditar</button><button class="btn small" data-a="reject" data-id="${o.id}">Rechazar</button></div>` : ""}</div>`).join("") : "<p class='muted'>Nada en esta lista.</p>";
  } catch (e) {
    if (e.status === 401 || e.status === 403) { sessionStorage.removeItem(KEY); show(false); $("#gErr").textContent = "Sesión vencida o sin permisos."; } else alert(e.message);
  }
}
$("#gate").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#gErr").textContent = "";
  try { const r = await api("/auth/login", { method: "POST", auth: false, body: { email: $("#aEmail").value.trim(), password: $("#aPass").value } });
    if (r?.usuario?.role !== "admin") { $("#gErr").textContent = "Esta cuenta no es administradora."; return; }
    sessionStorage.setItem(KEY, r.access_token); $("#aPass").value = ""; $("#who").textContent = r.usuario.email; show(true); load(); }
  catch (ex) { $("#gErr").textContent = ex.message; }
});
$("#list").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-a]"); if (!b) return;
  const a = b.dataset.a;
  const note = prompt(a === "approve" ? "¿Confirmás que el pago llegó por el monto exacto? Nota opcional (el jugador la ve):" : "Motivo del rechazo (el jugador lo ve):", "");
  if (note === null) return;
  try { await api(`/juegos/admin/orders/${b.dataset.id}`, { method: "POST", body: { action: a, note } }); load(); } catch (ex) { alert(ex.message); }
});
async function searchPlayers() {
  try { const { players } = await api("/juegos/admin/players?q=" + encodeURIComponent($("#q").value.trim()));
    $("#players").innerHTML = players.length ? players.map((p) => `<div class="o"><b>${esc(p.email)}</b> · ${esc(p.id)} ${p.nick ? "· " + esc(p.nick) : ""}<br>● ${p.coins} · ◆ ${p.gems} · rango ${p.rank} (${p.xp} XP) · niveles ${p.cleared} · desde ${esc(when(p.created_at))}
      <div class="acts"><button class="btn small" data-p="adjust" data-id="${esc(p.id)}">Ajustar gemas/monedas</button>${p.email !== "(invitado)" ? `<button class="btn small" data-p="reset" data-id="${esc(p.id)}">Contraseña temporal</button>` : ""}</div></div>`).join("") : "<p class='muted'>Sin resultados.</p>"; }
  catch (e) { alert(e.message); }
}
$("#search").addEventListener("click", searchPlayers);
$("#players").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-p]"); if (!b) return;
  try {
    if (b.dataset.p === "adjust") {
      const gems = parseInt(prompt("Gemas a sumar (negativo para restar):", "0") || "0", 10), coins = parseInt(prompt("Monedas a sumar (negativo para restar):", "0") || "0", 10);
      const note = prompt("Nota (motivo):", "soporte") || ""; if (!gems && !coins) return;
      await api(`/juegos/admin/players/${b.dataset.id}/adjust`, { method: "POST", body: { gems, coins, note } });
    } else {
      if (!confirm("¿Generar una contraseña temporal? La anterior deja de servir.")) return;
      const r = await api(`/juegos/admin/players/${b.dataset.id}/reset-password`, { method: "POST" });
      prompt(`Contraseña temporal para ${r.email} (pasásela por soporte):`, r.temp_password);
    }
    searchPlayers();
  } catch (ex) { alert(ex.message); }
});
$("#flt").addEventListener("change", load);
$("#out").addEventListener("click", () => { sessionStorage.removeItem(KEY); show(false); });
if (tok()) { show(true); load(); } else show(false);
