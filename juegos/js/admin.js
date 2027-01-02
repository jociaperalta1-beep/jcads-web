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
  loadEarn();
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
/* ---------------- Dinero real: comisiones, retiros de la billetera JC Juegos y Torneo del Mes ---------------- */
const ST = { pending: "pendiente", available: "disponible", held: "RETENIDA", cancelled: "anulada", approved: "aprobado", paid: "pagado", rejected: "rechazado" };
let tourMonth = "";
async function loadEarn() {
  try {
    const e = await api("/juegos/admin/earn");
    const T = e.totals;
    $("#earnSum").innerHTML = `Comisiones: pendientes US$ ${esc(T.pending)} · <span class="${T.held !== "0.00" ? "warn" : ""}">retenidas US$ ${esc(T.held)}</span> · liberadas US$ ${esc(T.available)} · saldo total en billeteras US$ ${esc(T.balances)} · retiros por revisar: <b class="${T.payouts_pending ? "warn" : ""}">${T.payouts_pending}</b> · mínimo de retiro US$ ${esc(e.min_withdraw_usd)}`;
    $("#payList").innerHTML = e.payouts.length ? e.payouts.map((w) => `<div class="o"><b>US$ ${esc(w.usd)}</b> · ${esc(w.method)} · <b>${esc(ST[w.status] || w.status)}</b> · ${esc(when(w.created_at))}<br>
      Destino: <code>${esc(w.destination)}</code><br><span class="muted">${esc(w.email)} · jugador ${esc(w.player)} · 18+: ${w.adult ? "sí" : "no"} · IP ${esc(w.ip)} · cuentas en el mismo dispositivo: <span class="${w.same_device_accounts > 1 ? "warn" : ""}">${w.same_device_accounts}</span> · saldo ahora US$ ${esc(w.balance_now_usd)}</span>${w.note ? `<br><i>${esc(w.note)}</i>` : ""}
      ${["pending", "approved"].includes(w.status) ? `<div class="acts">${w.status === "pending" ? `<button class="btn small" data-w="approve" data-id="${w.id}">Aprobar</button>` : ""}<button class="btn primary small" data-w="paid" data-id="${w.id}">Marcar pagado</button><button class="btn small" data-w="reject" data-id="${w.id}">Rechazar (devuelve saldo)</button></div>` : ""}</div>`).join("") : "<p class='muted'>Sin retiros.</p>";
    $("#comList").innerHTML = e.commissions.length ? e.commissions.map((c) => `<div class="o"><b>US$ ${esc(c.usd)}</b> (10 % de ${esc(c.amount)} USDT) · <b class="${c.status === "held" ? "warn" : ""}">${esc(ST[c.status] || c.status)}</b> · ${esc(when(c.created_at))}${c.status === "pending" ? ` → disponible ${esc(when(c.available_at))}` : ""}<br>
      <span class="muted">Invitó: ${esc(c.referrer && c.referrer.email)} · compró: ${esc(c.referee && c.referee.email)} · orden Binance ${esc(c.order && c.order.binance_order_id)} · IP compra ${esc(c.order && c.order.ip)}</span>${c.note ? `<br><i>${esc(c.note)}</i>` : ""}
      ${["pending", "held"].includes(c.status) ? `<div class="acts">${c.status === "held" ? `<button class="btn primary small" data-c="release" data-id="${c.id}">Liberar</button>` : ""}<button class="btn small" data-c="cancel" data-id="${c.id}">Anular</button></div>` : ""}</div>`).join("") : "<p class='muted'>Sin comisiones todavía.</p>";
    $("#tcPct").value = e.tour.pct; $("#tcFixed").value = e.tour.fixed_usd; $("#tcMin").value = e.tour.min_usd;
    if (!tourMonth) { tourMonth = e.tour.previous; $("#tcMonth").value = tourMonth; }
    loadTour();
  } catch (ex) { $("#earnSum").textContent = "No disponible: " + ex.message; }
}
async function loadTour() {
  try {
    const t = await api("/juegos/admin/tour/" + encodeURIComponent(tourMonth));
    const canConfirm = t.ended && t.status !== "confirmed";
    $("#tourBox").innerHTML = `<p>Mes <b>${esc(t.month)}</b> · ${t.status === "confirmed" ? "<b class='ok'>CONFIRMADO</b>" : t.ended ? "<b class='warn'>terminado, falta confirmar</b>" : "en curso (termina " + esc(when(t.ends_at)) + ")"} · pozo <b>US$ ${esc(t.pool_usd)}</b> (ventas del mes anterior US$ ${esc(t.sales_prev_usd)})</p>
      ${t.rows.length ? t.rows.map((r) => `<div class="o">${r.rank ? "#" + r.rank : "<span class='warn'>EXCLUIDO</span>"} · <b>${esc(r.email)}</b> ${r.nick ? "(" + esc(r.nick) + ")" : ""} · ${r.points} pts · ${r.games} partidas en ${r.days} días · premio <b>US$ ${esc(r.prize_usd)}</b><br>
        <span class="muted">jugador ${esc(r.id)} · desde ${esc(when(r.created_at))} · IP alta ${esc(r.signup_ip)} · cuentas en el mismo dispositivo: <span class="${r.same_device_accounts > 1 ? "warn" : ""}">${r.same_device_accounts}</span></span>
        ${t.status !== "confirmed" ? `<div class="acts"><button class="btn small" data-x="${r.excluded ? "0" : "1"}" data-id="${esc(r.id)}">${r.excluded ? "Volver a incluir" : "Excluir (trampa)"}</button></div>` : ""}</div>`).join("") : "<p class='muted'>Nadie sumó puntos ese mes.</p>"}
      ${canConfirm ? `<button class="btn primary" id="tcConfirm" type="button">Confirmar resultados y acreditar premios (una sola vez)</button>` : ""}`;
  } catch (ex) { $("#tourBox").textContent = ex.message; }
}
$("#payList").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-w]"); if (!b) return;
  const note = prompt(b.dataset.w === "paid" ? "¿Ya enviaste el pago? Nota/ID de transacción (el jugador la ve):" : b.dataset.w === "reject" ? "Motivo del rechazo (el saldo vuelve a la billetera):" : "Nota opcional:", ""); if (note === null) return;
  try { await api(`/juegos/admin/payouts/${b.dataset.id}`, { method: "POST", body: { action: b.dataset.w, note } }); loadEarn(); } catch (ex) { alert(ex.message); }
});
$("#comList").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-c]"); if (!b) return;
  const note = prompt(b.dataset.c === "cancel" ? "Motivo de la anulación:" : "Nota (por qué se libera):", ""); if (note === null) return;
  try { await api(`/juegos/admin/commissions/${b.dataset.id}`, { method: "POST", body: { action: b.dataset.c, note } }); loadEarn(); } catch (ex) { alert(ex.message); }
});
$("#tourCfg").addEventListener("submit", async (e) => {
  e.preventDefault();
  try { await api("/juegos/admin/tour/config", { method: "POST", body: { pct: parseFloat($("#tcPct").value || "0"), fixed_usd: parseFloat($("#tcFixed").value || "0"), min_usd: parseFloat($("#tcMin").value || "0") } }); alert("Guardado. Aplica a los meses que no estén confirmados."); loadEarn(); } catch (ex) { alert(ex.message); }
});
$("#tcLoad").addEventListener("click", () => { tourMonth = $("#tcMonth").value.trim(); loadTour(); });
$("#tourBox").addEventListener("click", async (e) => {
  const x = e.target.closest("button[data-x]");
  if (x) { try { await api(`/juegos/admin/tour/${tourMonth}/exclude`, { method: "POST", body: { player: x.dataset.id, exclude: x.dataset.x === "1" } }); loadTour(); } catch (ex) { alert(ex.message); } return; }
  if (e.target.id === "tcConfirm") {
    if (!confirm(`¿Confirmar el Torneo ${tourMonth}? Se acreditan los premios en USDT a las billeteras del top 10. No se puede deshacer.`)) return;
    try { const r = await api(`/juegos/admin/tour/${tourMonth}/confirm`, { method: "POST" }); alert(`Listo: pozo US$ ${r.pool_usd}, ${r.results.length} ganadores acreditados.`); loadEarn(); } catch (ex) { alert(ex.message); }
  }
});

if (tok()) { show(true); load(); } else show(false);
