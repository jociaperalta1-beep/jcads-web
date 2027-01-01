/* Survey Bingo JC — app web (sin dependencias) */
import { API_BASE } from "./config.js";
import { ADS_CONFIG } from "./ads-config.js?v=2";
import { T } from "./i18n.js?v=3";
import { pushSupported, registerSW, pushState, enablePush, disablePush, isIOS, isStandalone } from "./push.js?v=1";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const TOKEN_KEY = "sbj.token", LANG_KEY = "sbj.lang";
let lang = new URLSearchParams(location.search).get("lang") || localStorage.getItem(LANG_KEY) || "es";
if (!T[lang]) lang = "es";
let me = null, mode = "login", playing = false, fpCache = "", game = null, pushInfo = null;

const t = (k, vars = {}) => (T[lang][k] || T.es[k] || k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? "");
const fmt = (n) => Number(n || 0).toLocaleString(lang === "es" ? "es-PY" : "en-US");

function applyLang() {
  document.documentElement.lang = lang;
  $$("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  $$("a[data-link]").forEach((a) => { a.href = a.getAttribute("href").split("?")[0] + (lang === "en" ? "?lang=en" : ""); });
  $("#langBtn").textContent = lang === "es" ? "EN" : "ES";
  $("#langSel").value = lang;
  setAuthMode(mode);
  updateDestPlaceholder();
  if (me) { renderMe(); renderBadges(); renderPush(); }
}

function setLang(l) {
  lang = l === "en" ? "en" : "es";
  localStorage.setItem(LANG_KEY, lang);
  applyLang();
  if (token()) api("/surveybingo/me/lang", { method: "POST", body: { lang } }).catch(() => {});
}

function toast(msg, ms = 3200) {
  const el = $("#toast"); el.textContent = msg; el.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { el.hidden = true; }, ms);
}

const token = () => localStorage.getItem(TOKEN_KEY) || "";
async function api(path, { method = "GET", body, auth = true, keepalive = false } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && token()) headers.Authorization = "Bearer " + token();
  let res;
  try { res = await fetch(API_BASE + path, { method, headers, keepalive, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw Object.assign(new Error(t("err_net")), { status: 0 }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth && token()) { localStorage.removeItem(TOKEN_KEY); me = null; show("auth"); }
    let msg = data.detail || t("err_net");
    if (Array.isArray(data.errores) && data.errores.length) msg = data.detail + ": " + data.errores.map((e) => e.campo).join(", ");
    throw Object.assign(new Error(msg), { status: res.status });
  }
  return data;
}

/* Huella del dispositivo (solo atributos estables; se usa para limitar cuentas por dispositivo) */
async function fingerprint() {
  if (fpCache) return fpCache;
  const parts = [navigator.userAgent, navigator.language, navigator.platform, screen.width + "x" + screen.height,
    screen.colorDepth, window.devicePixelRatio, Intl.DateTimeFormat().resolvedOptions().timeZone,
    navigator.hardwareConcurrency, navigator.deviceMemory || "", navigator.maxTouchPoints || 0];
  try {
    const c = document.createElement("canvas"); c.width = 220; c.height = 40;
    const x = c.getContext("2d"); x.textBaseline = "top"; x.font = "16px Arial"; x.fillStyle = "#f60";
    x.fillRect(0, 0, 100, 20); x.fillStyle = "#069"; x.fillText("SurveyBingoJC ✓ 75", 2, 12);
    parts.push(c.toDataURL());
  } catch { /* sin canvas */ }
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    const d = gl && gl.getExtension("WEBGL_debug_renderer_info");
    if (d) parts.push(gl.getParameter(d.UNMASKED_VENDOR_WEBGL), gl.getParameter(d.UNMASKED_RENDERER_WEBGL));
  } catch { /* sin webgl */ }
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("|")));
  fpCache = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return fpCache;
}

function show(which) {
  $("#boot").hidden = true;
  if (which === "auth" && ADS_CONFIG.enabled) { try { mountNative(); } catch { /* sin anuncio */ } }
  $("#auth").hidden = which !== "auth";
  $("#app").hidden = which !== "app";
}

/* ---------------- Acceso ---------------- */
function setAuthMode(m) {
  mode = m;
  const isUp = m === "signup";
  $("#authTitle").textContent = t(isUp ? "signup" : "login");
  $("#authSubmit").textContent = t(isUp ? "signup" : "login");
  $("#switchText").textContent = t(isUp ? "have_account" : "no_account");
  $("#switchLink").textContent = t(isUp ? "enter" : "create_one");
  $("#acceptRow").hidden = !isUp;
  $("#authPass").autocomplete = isUp ? "new-password" : "current-password";
}

async function submitAuth(e) {
  e.preventDefault();
  const err = $("#authErr"); err.textContent = "";
  const email = $("#authEmail").value.trim(), password = $("#authPass").value;
  if (!email || password.length < 8) { err.textContent = t("password_hint"); return; }
  const btn = $("#authSubmit"); btn.disabled = true;
  try {
    const device_fp = await fingerprint();
    const res = mode === "signup"
      ? await api("/surveybingo/signup", { method: "POST", auth: false, body: { email, password, device_fp, lang, accept_terms: $("#authAccept").checked } })
      : await api("/surveybingo/login", { method: "POST", auth: false, body: { email, password, device_fp } });
    localStorage.setItem(TOKEN_KEY, res.token);
    me = res.me; $("#authPass").value = "";
    enterApp();
  } catch (ex) { err.textContent = ex.message; }
  finally { btn.disabled = false; }
}

/* ---------------- App ---------------- */
function enterApp() {
  show("app"); renderMe(); renderBadges(); emptyCard(); openTab(location.hash.replace("#", "") || "bingo");
}

function openTab(name) {
  if (!["bingo", "earn", "wallet", "account"].includes(name)) name = "bingo";
  $$(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  $$(".panel").forEach((p) => { p.hidden = p.id !== "tab-" + name; });
  history.replaceState(null, "", location.pathname + location.search + "#" + name);
  if (name === "earn") loadWalls();
  if (name === "account") loadPush();
  if (name === "wallet") { refreshMe(); loadHistory(); }
}

async function refreshMe() {
  try { me = await api("/surveybingo/me"); renderMe(); renderBadges(); } catch { /* ya avisado */ }
}

function renderMe() {
  if (!me) return;
  $("#lvl").textContent = me.level; $("#xp").textContent = fmt(me.xp);
  $("#lvlBar").style.width = Math.min(100, (me.xp_in_level / me.xp_for_next) * 100) + "%";
  $("#cardsLeft").textContent = me.cards_left_today; $("#gamesN").textContent = fmt(me.games);
  $("#coins").textContent = fmt(me.coins);
  $("#usd").textContent = t("approx", { usd: (me.usd || 0).toFixed(2) });
  $("#rate").textContent = t("rate", { c: fmt(me.coins_per_usd) });
  $("#minTxt").textContent = t("min", { m: Number(me.min_withdraw_usd).toFixed(2) });
  $("#wdCoins").min = Math.round(me.min_withdraw_usd * me.coins_per_usd);
  if (!$("#wdCoins").value) $("#wdCoins").placeholder = fmt(me.coins);
  $("#accEmail").textContent = me.email;
  $("#playBtn").disabled = playing || me.cards_left_today <= 0;
  if (!playing && me.cards_left_today <= 0) $("#bingoMsg").textContent = t("no_cards");
}

const BADGE_ICONS = { first_game: "🎉", ten_games: "🔟", fifty_games: "🏅", fast_bingo: "⚡", level_5: "🌟" };
function renderBadges() {
  const have = new Set(me?.badges || []);
  $("#badges").innerHTML = Object.keys(BADGE_ICONS).map((b) =>
    `<span class="badge ${have.has(b) ? "on" : ""}" title="${t("b_" + b)}"><i>${BADGE_ICONS[b]}</i>${t("b_" + b)}</span>`).join("");
}

/* ---------------- Bingo (solo diversión) ---------------- */
const LETTERS = ["B", "I", "N", "G", "O"];
function letterOf(n) { return LETTERS[Math.floor((n - 1) / 15)]; }
function emptyCard() { drawCard([[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], true); }
function drawCard(card, blank = false) {
  const head = "<tr>" + LETTERS.map((l, i) => `<th class="c${i}">${l}</th>`).join("") + "</tr>";
  const rows = card.map((row, r) => "<tr>" + row.map((n, c) => {
    const free = r === 2 && c === 2;
    return `<td id="cell-${r}-${c}" class="${free ? "free marked" : ""}">${free ? "★" : blank ? "" : n}</td>`;
  }).join("") + "</tr>").join("");
  $("#bingoCard").innerHTML = head + rows;
}

async function play() {
  if (playing) return;
  playing = true; $("#playBtn").disabled = true; $("#bingoMsg").textContent = t("playing");
  $("#lastBalls").innerHTML = "";
  let g;
  try { g = await api("/surveybingo/bingo/start", { method: "POST" }); }
  catch (ex) { playing = false; $("#bingoMsg").textContent = ex.message; renderMe(); return; }
  drawCard(g.card);
  game = { id: g.game_id, finishP: null };
  const pos = {}; g.card.forEach((row, r) => row.forEach((n, c) => { if (n) pos[n] = [r, c]; }));
  const delay = () => Number($("#speedSel").value) || 650;
  for (let i = 0; i < g.draw.length; i++) {
    const n = g.draw[i];
    const ball = $("#ball"); ball.textContent = letterOf(n) + " " + n;
    ball.className = "bigball c" + LETTERS.indexOf(letterOf(n)); void ball.offsetWidth; ball.classList.add("pop");
    const li = document.createElement("span"); li.textContent = n; li.className = "mini c" + LETTERS.indexOf(letterOf(n));
    $("#lastBalls").prepend(li); while ($("#lastBalls").children.length > 8) $("#lastBalls").lastChild.remove();
    if (pos[n]) $(`#cell-${pos[n][0]}-${pos[n][1]}`).classList.add("marked");
    $("#bingoMsg").textContent = `${t("playing")} ${i + 1} ${t("balls")}`;
    // Si la partida ya se cerró porque la página quedó en segundo plano, al volver se muestra el final rápido.
    await new Promise((r) => setTimeout(r, game.finishP ? 40 : delay()));
  }
  g.line.forEach(([r, c]) => $(`#cell-${r}-${c}`).classList.add("win"));
  try {
    const res = await (game.finishP || finishGame(document.hidden));
    me = res.me;
    $("#bingoMsg").textContent = `${t("bingo_win", { n: res.stars })} · ${res.balls} ${t("balls")}`;
    toast(t("bingo_win", { n: res.stars }));
    (res.new_badges || []).forEach((b) => setTimeout(() => toast(BADGE_ICONS[b] + " " + t("b_" + b)), 1800));
  } catch (ex) { $("#bingoMsg").textContent = ex.message; }
  playing = false; game = null; renderMe(); renderBadges();
}

/* Cierra la partida en el servidor. notify=true: la página está oculta y el resultado llega por notificación. */
function finishGame(notify) {
  return api("/surveybingo/bingo/finish", { method: "POST", keepalive: notify, body: { game_id: game.id, notify } });
}

/* ---------------- Notificaciones ---------------- */
async function loadPush() {
  if (!me) return;
  pushInfo = await pushState(api);
  renderPush();
}

function renderPush() {
  const box = $("#pushBox"); if (!box) return;
  const info = pushInfo || { supported: pushSupported(), on: false, perm: window.Notification ? Notification.permission : "unsupported", daily: true };
  const tg = $("#pushToggle"), hint = $("#pushHint");
  tg.checked = !!info.on; tg.disabled = false;
  $("#pushDaily").checked = info.daily !== false;
  $("#pushDailyRow").hidden = !info.on;
  $("#pushTestBtn").hidden = !info.on;
  let h = "";
  if (!info.supported) h = isIOS() && !isStandalone() ? t("push_ios") : t("push_unsupported");
  else if (info.perm === "denied") h = t("push_denied");
  else if (!info.on) h = isIOS() && !isStandalone() ? t("push_ios") : t("push_info");
  else h = t("push_on_info");
  hint.textContent = h;
  tg.disabled = !info.supported || (info.perm === "denied" && !info.on);
}

async function togglePush() {
  const tg = $("#pushToggle"); tg.disabled = true;
  try {
    if (tg.checked) {
      const st = await enablePush(api, $("#pushDaily").checked);
      pushInfo = { supported: true, on: true, perm: "granted", daily: st.daily };
      toast(t("push_enabled"));
    } else {
      await disablePush(api);
      pushInfo = { ...(pushInfo || {}), supported: true, on: false, perm: Notification.permission };
      toast(t("push_disabled"));
    }
  } catch (ex) {
    pushInfo = { supported: pushSupported(), on: false, perm: window.Notification ? Notification.permission : "unsupported", daily: true };
    toast(ex.code === "denied" ? t("push_denied") : ex.code === "default" ? t("push_dismissed") : (ex.status ? ex.message : t("push_error")), 4500);
  }
  renderPush();
}

async function setDaily() {
  try { await api("/surveybingo/push/prefs", { method: "POST", body: { daily: $("#pushDaily").checked } }); if (pushInfo) pushInfo.daily = $("#pushDaily").checked; }
  catch (ex) { toast(ex.message); }
}

async function testPush() {
  const b = $("#pushTestBtn"); b.disabled = true;
  try { const r = await api("/surveybingo/push/test", { method: "POST" }); toast(r.accepted ? t("push_test_ok") : t("push_error"), 4000); }
  catch (ex) { toast(ex.message); }
  setTimeout(() => { b.disabled = false; }, 4000);
}

/* ---------------- Encuestas ---------------- */
async function loadWalls() {
  const box = $("#walls"); box.innerHTML = `<p class="muted center">${t("loading")}</p>`;
  try {
    const { walls } = await api("/surveybingo/walls");
    const on = walls.filter((w) => w.enabled), off = walls.filter((w) => !w.enabled);
    let html = "";
    if (!on.length) html += `<div class="card"><p>${t("unavailable")}</p></div>`;
    on.forEach((w) => {
      html += `<div class="card wall"><div class="row"><b>${w.name}</b>
        <a class="btn small" href="${w.url}" target="_blank" rel="noopener">${t("open_wall")}</a></div>
        <iframe src="${w.url}" title="${w.name}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"></iframe></div>`;
    });
    html += `<div class="card"><div class="soon">${off.map((w) => `<span>${w.name} · <i>${t("soon")}</i></span>`).join("")}</div></div>`;
    box.innerHTML = html;
  } catch (ex) { box.innerHTML = `<div class="card"><p class="err">${ex.message}</p></div>`; }
}

/* ---------------- Billetera ---------------- */
function updateDestPlaceholder() { const m = $("#wdMethod").value; $("#wdDest").placeholder = t("ph_" + m); }

async function loadHistory() {
  const ul = $("#hist");
  try {
    const h = await api("/surveybingo/history");
    const items = [
      ...h.withdrawals.map((w) => ({ at: w.created_at, html: `<span>${t("m_" + w.method)} · US$ ${w.usd}<br><small class="muted">${esc(w.destination)}${w.note ? " · " + esc(w.note) : ""}</small></span><b class="st ${w.status}">${t("st_" + w.status)}</b>` })),
      ...h.ledger.filter((l) => !l.kind.startsWith("withdraw")).map((l) => ({ at: l.at, html: `<span>${t("k_" + l.kind)}<br><small class="muted">${new Date(l.at).toLocaleString(lang)}</small></span><b class="${l.coins < 0 ? "neg" : "pos"}">${l.coins > 0 ? "+" : ""}${fmt(l.coins)}</b>` })),
    ].sort((a, b) => b.at.localeCompare(a.at));
    ul.innerHTML = items.length ? items.map((i) => `<li>${i.html}</li>`).join("") : `<li class="muted">${t("nothing")}</li>`;
  } catch (ex) { ul.innerHTML = `<li class="err">${ex.message}</li>`; }
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

async function submitWithdraw(e) {
  e.preventDefault();
  const err = $("#wdErr"); err.textContent = "";
  const coins = parseInt($("#wdCoins").value || me?.coins || 0, 10);
  const btn = $("#wdBtn"); btn.disabled = true;
  try {
    const res = await api("/surveybingo/withdrawals", { method: "POST", body: {
      method: $("#wdMethod").value, destination: $("#wdDest").value.trim(), coins, device_fp: await fingerprint() } });
    me = res.me; renderMe(); toast(t("w_sent")); $("#wdDest").value = ""; $("#wdCoins").value = ""; loadHistory();
  } catch (ex) { err.textContent = ex.message; }
  finally { btn.disabled = false; }
}

/* ---------------- Cuenta ---------------- */
async function logout() {
  // Al salir, este navegador deja de recibir avisos de la cuenta (la próxima cuenta tiene que activarlos).
  if (token()) await disablePush(api).catch(() => {});
  localStorage.removeItem(TOKEN_KEY); me = null; pushInfo = null; show("auth");
}
async function deleteAccount() {
  const pw = prompt(t("delete_warn"));
  if (!pw) return;
  try {
    await api("/surveybingo/me/delete", { method: "POST", body: { password: pw } });
    try { const reg = await registerSW(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch { /* nada */ }
    toast(t("deleted")); localStorage.removeItem(TOKEN_KEY); me = null; pushInfo = null; show("auth");
  }
  catch (ex) { toast(ex.message, 5000); }
}

/* ---------------- Anuncios (Adsterra display; nunca dan monedas ni estrellas) ---------------- */
function mountBanner(slotId, unit) {
  const slot = $("#" + slotId);
  if (!slot || !unit) return;
  const f = document.createElement("iframe");
  f.width = unit.width; f.height = unit.height; f.title = t("ad");
  f.setAttribute("scrolling", "no"); f.style.border = "0"; f.style.maxWidth = "100%";
  f.srcdoc = `<!doctype html><html><head><base target="_blank"></head><body style="margin:0;overflow:hidden">${unit.html}</body></html>`;
  slot.innerHTML = `<small>${t("ad")}</small>`; slot.appendChild(f); slot.hidden = false;
}
let topIsDesktop = null;
function mountTopAd() {
  const desk = window.matchMedia(`(min-width:${ADS_CONFIG.desktopMinWidth}px)`).matches;
  if (desk === topIsDesktop) return;
  topIsDesktop = desk;
  mountBanner("adTop", desk ? ADS_CONFIG.units.top_desktop : ADS_CONFIG.units.top_mobile);
}
let nativeMounted = false;
function mountNative() {
  if (nativeMounted || !ADS_CONFIG.native) return;
  nativeMounted = true;
  const slot = $("#adNative"), n = ADS_CONFIG.native;
  slot.innerHTML = `<small>${t("ad")}</small><div id="container-${n.id}"></div>`;
  const s = document.createElement("script");
  s.async = true; s.setAttribute("data-cfasync", "false"); s.src = n.src;
  slot.appendChild(s); slot.hidden = false;
}
function mountAds() {
  if (!ADS_CONFIG.enabled) return;
  try {
    mountTopAd();
    window.matchMedia(`(min-width:${ADS_CONFIG.desktopMinWidth}px)`).addEventListener("change", mountTopAd);
    mountBanner("adBingo", ADS_CONFIG.units.bingo);
  } catch { /* un anuncio roto nunca frena la app */ }
}

/* ---------------- Inicio ---------------- */
$("#authForm").addEventListener("submit", submitAuth);
$("#switchLink").addEventListener("click", (e) => { e.preventDefault(); $("#authErr").textContent = ""; setAuthMode(mode === "login" ? "signup" : "login"); });
$("#langBtn").addEventListener("click", () => setLang(lang === "es" ? "en" : "es"));
$("#langSel").addEventListener("change", (e) => setLang(e.target.value));
$$(".tab").forEach((b) => b.addEventListener("click", () => openTab(b.dataset.tab)));
$("#playBtn").addEventListener("click", play);
$("#wdMethod").addEventListener("change", updateDestPlaceholder);
$("#wdForm").addEventListener("submit", submitWithdraw);
$("#logoutBtn").addEventListener("click", logout);
$("#deleteBtn").addEventListener("click", deleteAccount);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game && !game.finishP) {
    // La persona se fue en medio del sorteo: se cierra la partida ya y el "¡Bingo!" llega como notificación.
    game.finishP = finishGame(true);
    game.finishP.catch(() => {});
  }
  if (!document.hidden && me && !$("#tab-wallet").hidden) refreshMe();
});
window.addEventListener("hashchange", () => { if (me) openTab(location.hash.replace("#", "")); });
$("#pushToggle").addEventListener("change", togglePush);
$("#pushDaily").addEventListener("change", setDaily);
$("#pushTestBtn").addEventListener("click", testPush);

applyLang();
mountAds();
registerSW();  // solo registra el service worker; el permiso se pide al tocar "Activar notificaciones"
(async () => {
  if (!token()) { show("auth"); return; }
  try { me = await api("/surveybingo/me"); enterApp(); } catch { show("auth"); return; }
  loadPush();
})();
