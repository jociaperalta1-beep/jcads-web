/* JC Juegos — dinero real SOLO por invitar amigos (10 % de las compras aprobadas de tus invitados directos) y por el
   Torneo del Mes de BLOCK BARONS (premio promocional). Comprar gemas nunca da dinero: solo ítems del juego.
   Pantallas compartidas por NEON NOVA y BLOCK BARONS: Invitar amigos, Billetera y Torneo del Mes. */
const REF_KEY = "jcg.ref";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const TX = {
  es: {
    invTitle: "Invitá amigos y ganá USDT",
    invLead: "Cuando un amigo que invitaste compra gemas y la compra se aprueba, ganás el {p} % del monto en USDT.",
    invHow: "La comisión queda pendiente {d} días (por reclamos) y después pasa sola a tu Billetera. Un solo nivel: solo cuentan tus amigos directos. Tus propias compras nunca te dan dinero.",
    invGuest: "Para invitar necesitás una cuenta guardada (correo y contraseña). Así tus comisiones no se pierden.",
    saveAcc: "Guardar mi cuenta", yourLink: "Tu enlace", yourCode: "Código", copy: "Copiar", copied: "¡Copiado!",
    share: "Compartir", shareTxt: "Jugá gratis a {g} en JC Juegos conmigo 🎮",
    invited: "Invitados", buyers: "Compraron", earned: "Ganado", pending: "Pendiente", history: "Comisiones",
    noCom: "Todavía no hay comisiones. Compartí tu enlace.", wallet: "Ver mi billetera",
    st_pending: "Pendiente", st_available: "Disponible", st_held: "En revisión", st_cancelled: "Anulada",
    invRules: "No vale invitarse a uno mismo (mismo dispositivo, IP o correo). El amigo queda asociado solo al crear su cuenta con tu enlace, y cada cuenta tiene un solo invitador.",
    cashTitle: "Billetera JC Juegos", balance: "Saldo retirable", pendingCom: "Comisiones pendientes",
    cashLead: "Aquí se juntan tus comisiones por invitar amigos y tus premios del Torneo del Mes. Las compras nunca dan dinero.",
    cashGuest: "Guardá tu cuenta para cobrar comisiones y premios.",
    withdraw: "Retirar", method: "Método", dest: "Billetera USDT o correo de Payoneer", amount: "Monto (US$)",
    min: "Mínimo US$ {m}. Revisamos y pagamos a mano (normalmente en 1–3 días hábiles).", adult: "Soy mayor de 18 años y el destino es mío.",
    adultErr: "Tenés que ser mayor de 18 años para retirar.", wdOk: "Pedido de retiro enviado. Te avisamos al pagarlo.",
    moves: "Movimientos", payouts: "Retiros", noMoves: "Sin movimientos todavía.",
    k_ref: "Comisión por invitado", k_tour: "Premio del torneo", k_withdraw_hold: "Retiro", k_withdraw_refund: "Retiro devuelto", k_adjust: "Ajuste",
    p_pending: "En revisión", p_approved: "Aprobado", p_paid: "Pagado", p_rejected: "Rechazado",
    surveysNote: "El saldo de Encuestas con premio está en su propia billetera (pantalla Encuestas).",
    tourTitle: "Torneo del Mes", pool: "Pozo del mes", endsIn: "Termina en", yourPos: "Tu posición", points: "puntos",
    today: "Hoy cuentan {n}/{m} minijuegos", noRank: "Sin puesto todavía", top: "Top 10", prize: "Premio",
    tourHow: "Cada minijuego de BLOCK BARONS da de 0 a 100 puntos según tu habilidad (lo calcula el servidor con el tiempo real). Por día cuentan tus {m} mejores partidas. Comprar energía, poder, mineros o gemas NO suma puntos.",
    tourPool: "Pozo = {p} % de las ventas de gemas del mes anterior (más un monto fijo que pone JC Juegos). Se reparte entre los 10 primeros: 30/20/12/8/6/6/5/5/4/4 %.",
    tourTerms: "Premio promocional financiado por JC Juegos; no es un rendimiento ni un retorno de compras. Participar es gratis (sin costo de entrada). Solo jugadores reales con cuenta guardada; los mineros simulados no participan. Los resultados los confirma un admin al cierre del mes y el premio se acredita en tu Billetera como USDT retirable (18+).",
    tourGuest: "Guardá tu cuenta para entrar al ranking con premio.", playNow: "Jugar minijuegos",
    lastMonth: "Ganadores de {m}", emptyTop: "Todavía nadie sumó puntos este mes. ¡Sé el primero!", players: "{n} jugadores",
    terms: "Términos",
  },
  en: {
    invTitle: "Invite friends, earn USDT",
    invLead: "When a friend you invited buys gems and the purchase is approved, you earn {p}% of the amount in USDT.",
    invHow: "The commission stays pending for {d} days (disputes) and then moves to your Wallet automatically. Single level: only your direct friends count. Your own purchases never give you money.",
    invGuest: "You need a saved account (email and password) to invite friends, so your commissions are never lost.",
    saveAcc: "Save my account", yourLink: "Your link", yourCode: "Code", copy: "Copy", copied: "Copied!",
    share: "Share", shareTxt: "Play {g} for free on JC Juegos with me 🎮",
    invited: "Invited", buyers: "Bought", earned: "Earned", pending: "Pending", history: "Commissions",
    noCom: "No commissions yet. Share your link.", wallet: "Open my wallet",
    st_pending: "Pending", st_available: "Available", st_held: "Under review", st_cancelled: "Cancelled",
    invRules: "Self-invites don't count (same device, IP or email). A friend is linked only when their account is created with your link, and each account has only one inviter.",
    cashTitle: "JC Juegos Wallet", balance: "Withdrawable balance", pendingCom: "Pending commissions",
    cashLead: "Your friend-invite commissions and Monthly Tournament prizes land here. Purchases never give money.",
    cashGuest: "Save your account to collect commissions and prizes.",
    withdraw: "Withdraw", method: "Method", dest: "USDT wallet or Payoneer email", amount: "Amount (US$)",
    min: "Minimum US$ {m}. We review and pay by hand (usually 1–3 business days).", adult: "I am 18 or older and the destination is mine.",
    adultErr: "You must be 18+ to withdraw.", wdOk: "Withdrawal requested. We'll let you know when it's paid.",
    moves: "Activity", payouts: "Withdrawals", noMoves: "No activity yet.",
    k_ref: "Friend commission", k_tour: "Tournament prize", k_withdraw_hold: "Withdrawal", k_withdraw_refund: "Withdrawal returned", k_adjust: "Adjustment",
    p_pending: "Under review", p_approved: "Approved", p_paid: "Paid", p_rejected: "Rejected",
    surveysNote: "Paid Surveys balance has its own wallet (Surveys screen).",
    tourTitle: "Monthly Tournament", pool: "This month's pool", endsIn: "Ends in", yourPos: "Your position", points: "points",
    today: "{n}/{m} mini-games counted today", noRank: "No position yet", top: "Top 10", prize: "Prize",
    tourHow: "Each BLOCK BARONS mini-game gives 0–100 points based on your skill (computed by the server using real time). Your best {m} games per day count. Buying energy, power, miners or gems does NOT add points.",
    tourPool: "Pool = {p}% of last month's gem sales (plus a fixed amount from JC Juegos). Split among the top 10: 30/20/12/8/6/6/5/5/4/4%.",
    tourTerms: "Promotional prize funded by JC Juegos; it is not a return or yield on purchases. Free to enter (no entry fee). Real players with a saved account only; simulated miners don't take part. An admin confirms results when the month closes and prizes are credited to your Wallet as withdrawable USDT (18+).",
    tourGuest: "Save your account to join the prize ranking.", playNow: "Play mini-games",
    lastMonth: "{m} winners", emptyTop: "Nobody has scored this month yet. Be the first!", players: "{n} players",
    terms: "Terms",
  },
};

export function captureRef() {
  try { const r = new URLSearchParams(location.search).get("ref"); if (r && /^[A-Za-z0-9]{5,12}$/.test(r)) localStorage.setItem(REF_KEY, r.toUpperCase()); } catch { /* nada */ }
}
let fpCache = null;
export async function fingerprint() {   // misma huella que Survey Bingo JC
  if (fpCache) return fpCache;
  const parts = [navigator.userAgent, navigator.language, navigator.platform, screen.width + "x" + screen.height, screen.colorDepth, window.devicePixelRatio,
    Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.hardwareConcurrency, navigator.deviceMemory || "", navigator.maxTouchPoints || 0];
  try { const c = document.createElement("canvas"); c.width = 220; c.height = 40; const x = c.getContext("2d"); x.textBaseline = "top"; x.font = "16px Arial"; x.fillStyle = "#f60";
    x.fillRect(0, 0, 100, 20); x.fillStyle = "#069"; x.fillText("SurveyBingoJC ✓ 75", 2, 12); parts.push(c.toDataURL()); } catch { /* sin canvas */ }
  try { const gl = document.createElement("canvas").getContext("webgl"); const d = gl && gl.getExtension("WEBGL_debug_renderer_info"); if (d) parts.push(gl.getParameter(d.UNMASKED_VENDOR_WEBGL), gl.getParameter(d.UNMASKED_RENDERER_WEBGL)); } catch { /* sin webgl */ }
  try { const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("|")));
    return (fpCache = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("")); } catch { return ""; }
}
/** Cuerpo para POST /juegos/auth/guest: idioma + código de invitación guardado + huella (solo al crear la cuenta). */
export async function guestBody(lang) { return { lang, ref: localStorage.getItem(REF_KEY) || "", device_fp: await fingerprint() }; }
export function afterGuest(r) { if (r && r.ref_status && r.ref_status !== "none") localStorage.removeItem(REF_KEY); return r && r.ref_status === "ok"; }

/** ctx: { api(path, opts), lang(), toast(msg), game: "neon-nova"|"block-barons", gameName, accountGo, arcadeGo } */
export function createEarn(ctx) {
  const T = (k, v = {}) => String((TX[ctx.lang()] || TX.es)[k] ?? TX.es[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
  const money = (s) => `US$ ${Number(s || 0).toFixed(2)}`;
  const day = (s) => (s ? new Date(s).toLocaleDateString(ctx.lang() === "en" ? "en-US" : "es-PY") : "");
  const dur = (sec) => { sec = Math.max(0, Math.floor(sec)); const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return d ? `${d}d ${h}h ${m}m` : `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`; };
  const acctBtn = `<button class="btn primary wide" ${ctx.accountGo}>${T("saveAcc")}</button>`;
  let timer = null;
  const stop = () => { if (timer) { clearInterval(timer); timer = null; } };

  async function renderInvite(el) {
    stop(); el.innerHTML = `<p class="muted small">…</p>`;
    let r; try { r = await ctx.api(`/juegos/ref?game=${ctx.game}`); } catch (e) { el.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    const stats = `<div class="earn-stats"><div><b>${r.invited}</b><small>${T("invited")}</small></div><div><b>${r.buyers}</b><small>${T("buyers")}</small></div>
      <div><b class="ok">${money(r.earned_usd)}</b><small>${T("earned")}</small></div><div><b class="warnc">${money(r.pending_usd)}</b><small>${T("pending")}</small></div></div>`;
    const share = r.link ? (() => { const txt = T("shareTxt", { g: ctx.gameName }), u = encodeURIComponent(r.link), tx = encodeURIComponent(txt);
      return `<div class="panel earn-link"><small>${T("yourLink")}</small><div class="earn-url" id="erLink">${esc(r.link)}</div>
        <div class="earn-code">${T("yourCode")}: <b>${esc(r.code)}</b></div>
        <div class="earn-share"><button class="btn primary" id="erCopy" type="button">📋 ${T("copy")}</button>
        <a class="btn earn-wa" href="https://wa.me/?text=${tx}%20${u}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn earn-tg" href="https://t.me/share/url?url=${u}&text=${tx}" target="_blank" rel="noopener">Telegram</a>
        ${navigator.share ? `<button class="btn" id="erShare" type="button">↗ ${T("share")}</button>` : ""}</div></div>`; })()
      : `<div class="panel"><p>${T("invGuest")}</p>${acctBtn}</div>`;
    el.innerHTML = `<div class="panel earn-hero"><div class="earn-big">🤝 ${r.pct} %</div><h3>${T("invTitle")}</h3><p>${T("invLead", { p: r.pct })}</p><p class="muted small">${T("invHow", { d: r.hold_days })}</p></div>
      ${share}${stats}
      <div class="panel"><h3>${T("history")}</h3>${r.commissions.length ? r.commissions.map((c) => `<div class="ord"><span>${esc(day(c.created_at))} · ${esc(c.friend)} · ${esc(c.amount)} USDT<br><small class="muted">${c.status === "pending" ? "→ " + esc(day(c.available_at)) : ""}</small></span><span><b>${money(c.usd)}</b><br><small class="earn-st earn-${esc(c.status)}">${T("st_" + c.status)}</small></span></div>`).join("") : `<p class="muted small">${T("noCom")}</p>`}</div>
      <button class="btn wide" data-go="cash">💵 ${T("wallet")}</button>
      <p class="muted small">${T("invRules")} <a href="../terminos.html#dinero" target="_blank">${T("terms")} ↗</a></p>`;
    const cp = el.querySelector("#erCopy"); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(r.link); ctx.toast(T("copied")); } catch { ctx.toast(r.link); } };
    const sh = el.querySelector("#erShare"); if (sh) sh.onclick = () => navigator.share({ title: ctx.gameName, text: T("shareTxt", { g: ctx.gameName }), url: r.link }).catch(() => {});
  }

  async function renderCash(el) {
    stop(); el.innerHTML = `<p class="muted small">…</p>`;
    let c; try { c = await ctx.api("/juegos/cash"); } catch (e) { el.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    const form = c.guest ? `<div class="panel"><p>${T("cashGuest")}</p>${acctBtn}</div>` : `<form class="panel" id="erWd"><h3>${T("withdraw")}</h3><p class="muted small">${T("min", { m: Number(c.min_usd).toFixed(2) })}</p>
      <label><span>${T("method")}</span><select id="erMethod"><option value="USDT_BEP20">USDT · BEP20 (BSC)</option><option value="USDT_TRC20">USDT · TRC20 (Tron)</option><option value="PAYONEER">Payoneer</option></select></label>
      <label><span>${T("dest")}</span><input id="erDest" autocomplete="off" required></label>
      <label><span>${T("amount")}</span><input id="erAmt" type="number" min="${c.min_usd}" step="0.01" value="${Math.max(Number(c.min_usd), Number(c.balance_usd)).toFixed(2)}" required></label>
      <label class="chk"><input type="checkbox" id="er18"> <span>${T("adult")}</span></label>
      <p class="err" id="erErr"></p><button class="btn primary wide" ${c.balance_cents < c.min_cents ? "disabled" : ""}>${T("withdraw")}</button></form>`;
    el.innerHTML = `<div class="panel earn-hero"><small>${T("balance")}</small><div class="earn-big">${money(c.balance_usd)}</div>
        <p class="muted small">${T("pendingCom")}: <b>${money(c.pending_usd)}</b></p><p class="small">${T("cashLead")}</p></div>
      ${form}
      <div class="panel"><h3>${T("payouts")}</h3>${c.payouts.length ? c.payouts.map((w) => `<div class="ord"><span>${esc(day(w.created_at))} · ${money(w.usd)} · ${esc(w.method)}<br><small class="muted">${esc(w.destination)}</small>${w.note ? `<br><small>${esc(w.note)}</small>` : ""}</span><span class="s s-${w.status === "paid" ? "approved" : w.status === "approved" ? "pending" : esc(w.status)}">${T("p_" + w.status)}</span></div>`).join("") : `<p class="muted small">${T("noMoves")}</p>`}</div>
      <div class="panel"><h3>${T("moves")}</h3>${c.history.length ? c.history.map((h) => `<div class="ord"><span>${esc(day(h.at))} · ${T("k_" + h.kind)}${h.ref ? ` <small class="muted">${esc(h.ref.replace("tour:", "").replace(/:(\d+)$/, " · #$1"))}</small>` : ""}</span><b class="${h.cents >= 0 ? "ok" : ""}">${h.cents >= 0 ? "+" : "−"}${money(Math.abs(h.cents) / 100)}</b></div>`).join("") : `<p class="muted small">${T("noMoves")}</p>`}</div>
      <p class="muted small">${T("surveysNote")}</p>`;
    const f = el.querySelector("#erWd");
    if (f) f.onsubmit = async (e) => {
      e.preventDefault(); const err = f.querySelector("#erErr"); err.textContent = "";
      if (!f.querySelector("#er18").checked) { err.textContent = T("adultErr"); return; }
      try { await ctx.api("/juegos/cash/withdraw", { method: "POST", body: { method: f.querySelector("#erMethod").value, destination: f.querySelector("#erDest").value.trim(),
          cents: Math.round(parseFloat(f.querySelector("#erAmt").value) * 100), adult: true, device_fp: await fingerprint() } });
        ctx.toast(T("wdOk")); renderCash(el); } catch (ex) { err.textContent = ex.message; }
    };
  }

  async function renderTour(el) {
    stop(); el.innerHTML = `<p class="muted small">…</p>`;
    let t; try { t = await ctx.api("/juegos/tour"); } catch (e) { el.innerHTML = `<p class="err">${esc(e.message)}</p>`; return; }
    const mName = (m) => new Date(m + "-15T12:00:00").toLocaleDateString(ctx.lang() === "en" ? "en-US" : "es-PY", { month: "long", year: "numeric" });
    const end = new Date(t.ends_at).getTime();
    const rows = t.top.length ? t.top.map((r) => `<div class="earn-row ${r.me ? "me" : ""} ${r.rank <= 3 ? "r" + r.rank : ""}"><span class="earn-rk">${["🥇", "🥈", "🥉"][r.rank - 1] || r.rank}</span><span class="earn-nm">${esc(r.name)}</span><span class="earn-pt">${Number(r.points).toLocaleString()} <small>${T("points")}</small></span><span class="earn-pz">${money(r.prize_usd)}</span></div>`).join("")
      : `<p class="muted small">${T("emptyTop")}</p>`;
    el.innerHTML = `<div class="panel earn-hero earn-tour"><small>🏆 ${T("tourTitle")} · ${esc(mName(t.month))}</small><div class="earn-big">${money(t.pool_usd)}</div><small>${T("pool")}</small>
        <div class="earn-cd"><small>${T("endsIn")}</small><b id="erCd">${dur((end - Date.now()) / 1000)}</b></div></div>
      <div class="panel earn-me"><div><small>${T("yourPos")}</small><b>${t.my_rank ? "#" + t.my_rank : T("noRank")}</b></div><div><small>${T("points")}</small><b>${Number(t.my_points).toLocaleString()}</b></div>
        <div class="earn-today"><small>${T("today", { n: t.today_counted, m: t.daily_games })}</small><i><u style="width:${Math.round(100 * t.today_counted / t.daily_games)}%"></u></i></div>
        ${t.guest ? `<p class="small">${T("tourGuest")}</p>${acctBtn}` : ""}${ctx.arcadeGo ? `<button class="btn primary wide" ${ctx.arcadeGo}>▶ ${T("playNow")}</button>` : ""}</div>
      <div class="panel"><div class="earn-th"><h3>${T("top")}</h3><small class="muted">${T("players", { n: t.players })}</small></div>
        <div class="earn-prz">${t.prizes_usd.map((p, i) => `<span>${i + 1}º ${money(p)}</span>`).join("")}</div>${rows}</div>
      ${t.last && t.last.winners.length ? `<div class="panel"><h3>${T("lastMonth", { m: esc(mName(t.last.month)) })}</h3>${t.last.winners.map((w) => `<div class="earn-row"><span class="earn-rk">${w.rank}</span><span class="earn-nm">${esc(w.name)}</span><span class="earn-pt">${Number(w.points).toLocaleString()}</span><span class="earn-pz">${money(w.prize_usd)}</span></div>`).join("")}</div>` : ""}
      <div class="panel"><p class="small">${T("tourHow", { m: t.daily_games })}</p><p class="small">${T("tourPool", { p: t.pct })}</p><p class="muted small">${T("tourTerms")} <a href="../terminos.html#dinero" target="_blank">${T("terms")} ↗</a></p></div>`;
    const cd = el.querySelector("#erCd");
    timer = setInterval(() => { if (!cd.isConnected || el.closest("[hidden]")) { stop(); return; } cd.textContent = dur((end - Date.now()) / 1000); }, 1000);
  }
  async function tourBrief() { try { return await ctx.api("/juegos/tour"); } catch { return null; } }
  return { renderInvite, renderCash, renderTour, tourBrief, stop, T };
}
