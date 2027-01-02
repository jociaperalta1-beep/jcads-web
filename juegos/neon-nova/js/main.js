/* NEON NOVA — interfaz, cuenta, armería, gemas y flujo de partidas. */
import { Game } from "./game.js";
import { WORLDS, LEVELS, WEAPONS, SUPPORTS, ARMOR, SKINS, isBossLevel } from "./data.js";
import { t, setLang, getLang } from "./i18n.js?v=2";
import { initAudio, sfx, playMusic, setSfx, setMusic, suspend } from "./audio.js";
import { API_BASE } from "../../js/config.js";
import { mountBanner, clearAd, rewardBreakOn } from "../../js/ads.js";
import { agInterstitial } from "../../js/adsgram.js?v=1";
import { captureRef, guestBody, afterGuest, createEarn } from "../../js/earn.js?v=1";
captureRef();   // ?ref=CODIGO (Invitar amigos): solo cuenta al crear la cuenta

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString(getLang() === "en" ? "en-US" : "es-PY");
const TOKEN = "nn.token", ME = "nn.me", CAT = "nn.catalog", SET = "nn.settings", SCORES = "nn.scores";

let me = null, cat = null, online = true, run = null, game = null, stack = [], current = "loading", armTab = "weapon", pack = "p5", lastLevel = 1, runStartPending = false;
let settings = Object.assign({ music: true, sfx: true, shake: true, vibrate: true, quality: "high" }, JSON.parse(localStorage.getItem(SET) || "{}"));

/* ---------------- API ---------------- */
async function api(path, { method = "GET", body, auth = true } = {}) {
  const h = { "Content-Type": "application/json" };
  const tok = localStorage.getItem(TOKEN);
  if (auth && tok) h.Authorization = "Bearer " + tok;
  let r;
  try { r = await fetch(API_BASE + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw Object.assign(new Error(t("offline")), { offline: true }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(typeof d.detail === "string" ? d.detail : t("err")), { status: r.status });
  return d;
}
function setMe(m) { me = m; localStorage.setItem(ME, JSON.stringify(m)); renderWallet(); }
async function ensureSession() {
  try {
    cat = await api("/juegos/catalog", { auth: false }); localStorage.setItem(CAT, JSON.stringify(cat));
    if (localStorage.getItem(TOKEN)) {
      try { setMe(await api("/juegos/me")); }
      catch (e) { if (e.status === 401) { localStorage.removeItem(TOKEN); } else throw e; }
    }
    if (!localStorage.getItem(TOKEN)) { const r = await api("/juegos/auth/guest", { method: "POST", auth: false, body: await guestBody(getLang()) }); afterGuest(r); localStorage.setItem(TOKEN, r.token); setMe(r.me); }
    online = true;
  } catch (e) {
    online = false;
    cat = cat || JSON.parse(localStorage.getItem(CAT) || "null");
    me = me || JSON.parse(localStorage.getItem(ME) || "null");
  }
  $("#offlineNote").hidden = online;
}
const catItem = (id) => cat && cat.items.find((i) => i.id === id);
const lv = (id) => (me && me.inv && me.inv.lv[id]) || 0;
const rankNum = () => (me && me.rank ? me.rank.rank : 1);
const rankName = (r) => { const x = cat && cat.ranks && cat.ranks[r - 1]; return x ? (getLang() === "en" ? x.en : x.es) : String(r); };
const cleared = () => (me && me.prog ? me.prog.cleared : 0);
const adsOn = () => !me || me.ads !== false;
function loadout() {
  const inv = (me && me.inv) || { lv: { blaster: 1 }, eq: { weapon: "blaster", support: "", skin: "nova" } };
  const eq = inv.eq;
  return { weapon: eq.weapon || "blaster", weaponLv: inv.lv[eq.weapon] || 1, support: eq.support || "", supportLv: inv.lv[eq.support] || 0, skin: eq.skin || "nova",
    armor: { hull: inv.lv.hull || 0, shield: inv.lv.shield || 0, magnet: inv.lv.magnet || 0, bombs: inv.lv.bombs || 0 } };
}

/* ---------------- Pantallas ---------------- */
function applyI18n() {
  document.documentElement.lang = getLang();
  $$("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  $("#step2").textContent = t("step2", { id: (cat && cat.binance_id) || "1139472478" });
}
function show(name, push = true) {
  if (push && current !== name && current !== "loading" && current !== "result") stack.push(current);
  $$(".screen").forEach((s) => (s.hidden = s.id !== "s-" + name));
  current = name;
  earn.stop();
  const r = { invite: () => earn.renderInvite($("#earnInvite")), cash: () => earn.renderCash($("#earnCash")), surveys: renderSurveys, title: renderTitle, map: renderMap, armory: renderArmory, gems: renderGems, account: renderAccount, scores: renderScores, settings: renderSettings }[name];
  if (r) r();
  renderWallet(); placeAds(name);
  if (["invite", "cash", "surveys", "title", "map", "armory", "gems", "account", "scores", "settings", "help"].includes(name)) playMusic("menu");
  tgBack();
}
function back() { show(stack.pop() || "title", false); }
/* Telegram Mini App: botón Atrás nativo (js/tg.js). Fuera de Telegram JCTG es null y no hace nada. */
function tgBack() {
  const T = window.JCTG; if (!T) return;
  if (current === "game") return T.back(() => { if (game && game.running) pause(!game.paused); });
  if (current === "title" || current === "loading") return T.back(null);
  T.back(() => { sfx.click(); current === "result" ? show("title", false) : back(); });
}
const earn = createEarn({ api, lang: getLang, toast, game: "neon-nova", gameName: "NEON NOVA", accountGo: 'data-go="account"', arcadeGo: "" });
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]"); if (!b) return;
  sfx.click(); const g = b.dataset.go; g === "back" ? back() : show(g);
});
function toast(msg, ms = 2600) { const el = $("#toast"); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), ms); }

function renderWallet() {
  const c = fmt(me ? me.coins : 0), g = fmt(me ? me.gems : 0);
  $("#wCoins").textContent = c; $("#wGems").textContent = g;
  $$(".wc").forEach((e) => (e.textContent = c)); $$(".wg").forEach((e) => (e.textContent = g));
  if (me && me.rank) {
    const r = me.rank; $("#rankName").textContent = `${t("rank")} ${r.rank} · ${getLang() === "en" ? r.name_en : r.name_es}`;
    const pct = r.xp_next ? ((r.xp - r.xp_rank_start) / (r.xp_next - r.xp_rank_start)) * 100 : 100;
    $("#rankBar").style.width = Math.max(2, Math.min(100, pct)) + "%";
    $("#rankXp").textContent = r.xp_next ? `${fmt(r.xp)} / ${fmt(r.xp_next)} ${t("xp")}` : `${fmt(r.xp)} ${t("xp")} · MAX`;
  }
}
function placeAds(name) {
  ["adTitle", "adMap", "adArmory"].forEach((id) => clearAd($("#" + id)));
  if (!adsOn()) return;
  const slot = { title: "adTitle", map: "adMap", armory: "adArmory" }[name];
  if (slot) mountBanner($("#" + slot), "strip", t("ad"));
}

/* Título */
function renderTitle() {
  const d = me && me.daily;
  const bd = $("#bDaily");
  if (d && d.available && online) { bd.hidden = false; bd.textContent = `★ ${t("daily")} · ${t("dailyDay", { d: d.next_day })} · +${d.next_coins}${d.next_gems ? " +" + d.next_gems + "◆" : ""}`; }
  else bd.hidden = true;
  const ab = $("#bAdBreak");
  ab.hidden = !(online && adsOn() && rewardBreakOn() && me && me.adbreak && me.adbreak.left > 0);
  if (!ab.hidden) ab.textContent = `▶ ${t("adBreak", { c: me.adbreak.coins })} · ${t("adBreakLeft", { n: me.adbreak.left })}`;
}
$("#bPlay").addEventListener("click", () => { initAudio(); sfx.click(); show("map"); });
$("#bArmory").addEventListener("click", () => show("armory"));
$("#bGems").addEventListener("click", () => show("gems"));
$("#bScores").addEventListener("click", () => show("scores"));
$("#bAccount").addEventListener("click", () => show("account"));
$("#bSettings").addEventListener("click", () => show("settings"));
$("#bHelp").addEventListener("click", () => show("help"));
$("#bSurveys").addEventListener("click", () => show("surveys"));
$("#bDaily").addEventListener("click", async () => {
  try { const r = await api("/juegos/daily/claim", { method: "POST" }); setMe(r.me); sfx.buy(); toast(t("dailyGot", { c: r.coins, g: r.gems ? ` +${r.gems} ◆` : "" })); renderTitle(); }
  catch (e) { toast(e.message); }
});
$("#bAdBreak").addEventListener("click", adBreak);
$("#rAdBreak").addEventListener("click", adBreak);

/* Pausa con bonus (banner + cuenta regresiva; premio por esperar, nunca por clic) */
async function adBreak() {
  initAudio();
  let tok;
  try { tok = (await api("/juegos/adbreak/start", { method: "POST" })).token; } catch (e) { toast(e.message); return; }
  const m = $("#m-adbreak"), btn = $("#abClaim"); m.hidden = false; btn.disabled = true;
  mountBanner($("#adBreakSlot"), "rect", t("ad"));
  let s = (me && me.adbreak && me.adbreak.seconds) || 15; const coins = (me && me.adbreak && me.adbreak.coins) || 75;
  btn.textContent = t("adClaim", { c: coins });
  const tick = () => { $("#abText").textContent = s > 0 ? t("adWait", { s }) : ""; if (s <= 0) { btn.disabled = false; clearInterval(iv); } s--; };
  const iv = setInterval(tick, 1000); tick();
  btn.onclick = async () => {
    btn.disabled = true;
    try { const r = await api("/juegos/adbreak/claim", { method: "POST", body: { token: tok } }); setMe(r.me); sfx.buy(); toast(t("adGot", { c: r.coins })); }
    catch (e) { toast(e.message); }
    close();
  };
  const close = () => { clearInterval(iv); clearAd($("#adBreakSlot")); m.hidden = true; if (current === "title") renderTitle(); if (current === "result") $("#rAdBreak").hidden = true; };
  $("#abClose").onclick = close;
}

/* Mapa */
function renderMap() {
  const c = cleared(), stars = (me && me.prog && me.prog.stars) || {}, best = (me && me.prog && me.prog.best) || {};
  $("#mapWorlds").innerHTML = WORLDS.map((w) => `<div class="world"><h3 style="color:${w.accent}">${t("world")} ${w.id} · ${esc(getLang() === "en" ? w.en : w.es)}</h3><div class="nodes">` +
    [1, 2, 3].map((i) => {
      const L = (w.id - 1) * 3 + i, open = L <= c + 1, st = stars[L] || 0;
      return `<button class="node ${open ? "open" : "lock"} ${L === c + 1 ? "next" : ""} ${isBossLevel(L) ? "boss" : ""}" style="--c:${w.accent}" data-lvl="${L}" ${open ? "" : "disabled"}>
        <b>${L}</b><span class="st">${"★".repeat(st)}${"☆".repeat(3 - st)}</span><small>${open ? (best[L] ? t("best") + " " + fmt(best[L]) : "&nbsp;") : "🔒 " + t("locked")}</small></button>`;
    }).join("") + `</div></div>`).join("");
  const eb = $("#bEndless"), eOpen = c >= ((cat && cat.endless_req) || 3);
  eb.disabled = !eOpen; eb.innerHTML = `∞ ${t("endless")}${eOpen ? (me && me.prog.endless_best ? ` · ${t("best")} ${fmt(me.prog.endless_best)}` : "") : ` · 🔒 ${t("endlessLock", { n: (cat && cat.endless_req) || 3 })}`}`;
  const lo = loadout(), wn = (id, D) => (D[id] ? (getLang() === "en" ? D[id].en : D[id].es) : "—");
  $("#loadoutBox").innerHTML = `${t("loadout")}: <b>${esc(wn(lo.weapon, WEAPONS))} ${t("lv", { n: lo.weaponLv })}</b>${lo.support ? ` + <b>${esc(wn(lo.support, SUPPORTS))}</b>` : ""} · ♥${3 + lo.armor.hull} · ✹${1 + lo.armor.bombs} <button class="btn small" data-go="armory">${t("change")}</button>`;
  $$(".node.open").forEach((b) => b.addEventListener("click", () => startRun(+b.dataset.lvl)));
}
$("#bEndless").addEventListener("click", () => startRun(0));

/* ---------------- Partida ---------------- */
async function startRun(level) {
  if (runStartPending) return; runStartPending = true;
  initAudio(); sfx.click(); lastLevel = level;
  let seed = Math.floor(Math.random() * 1e9), rid = null;
  if (online) {
    try { const r = await api("/juegos/run/start", { method: "POST", body: { level } }); rid = r.run_id; seed = r.seed; }
    catch (e) { if (e.offline) { online = false; toast(t("offline"), 4000); } else { toast(e.message); runStartPending = false; return; } }
  }
  runStartPending = false;
  run = { id: rid, level, revives: 0 };
  $$(".screen").forEach((s) => (s.hidden = true)); current = "game"; tgBack();
  $("#hud").hidden = false;
  game.settings = { shake: settings.shake, vibrate: settings.vibrate, quality: settings.quality };
  game.start({ level, loadout: loadout(), seed });
}
function hudUpdate(g) {
  $("#hScore").textContent = fmt(Math.floor(g.score));
  $("#hCoins").textContent = "● " + g.coins;
  if (g.p) { $("#hBombs").textContent = g.p.bombs; $("#btnBomb").disabled = g.p.bombs <= 0; }
}
function pause(v) {
  if (!game.running) return;
  game.setPaused(v); $("#m-pause").hidden = !v;
  if (v) renderSettingsInto($("#pauseSet"), true);
}
$("#btnPause").addEventListener("click", () => pause(true));
$("#btnBomb").addEventListener("click", (e) => { e.stopPropagation(); game.useBomb(); });
$("#pResume").addEventListener("click", () => pause(false));
$("#pQuit").addEventListener("click", () => { $("#m-pause").hidden = true; const res = game.result(false); game.stop(); finishRun(res, true); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (game && game.running && !game.paused) pause(true); suspend(true); } else suspend(false); });
addEventListener("blur", () => { if (game && game.running && !game.paused && game.state === "play") pause(true); });

function onDeath() {
  const m = $("#m-dead"), need = (cat && cat.revive_gems) || 30, max = (cat && cat.max_revives) || 2;
  const can = online && run && run.id && run.revives < max;
  const enough = me && me.gems >= need;
  $("#dRevive").hidden = !can; $("#dRevive").disabled = !enough; $("#dRevive").textContent = t("revive", { g: need });
  $("#dInfo").textContent = can ? (enough ? `◆ ${fmt(me.gems)}` : t("noGems", { g: need })) : "";
  $("#dGems").hidden = !can || enough;
  m.hidden = false;
}
$("#dRevive").addEventListener("click", async () => {
  $("#dRevive").disabled = true;
  try { const r = await api("/juegos/run/revive", { method: "POST", body: { run_id: run.id } }); setMe(r); run.revives++; $("#m-dead").hidden = true; game.revive(); }
  catch (e) { toast(e.message); $("#dRevive").disabled = false; }
});
$("#dEnd").addEventListener("click", () => { $("#m-dead").hidden = true; const res = game.result(false); game.stop(); finishRun(res); });
$("#dGems").addEventListener("click", () => { $("#m-dead").hidden = true; const res = game.result(false); game.stop(); finishRun(res, true).then(() => show("gems")); });

async function finishRun(res, silent) {
  $("#hud").hidden = true; game.stop();
  saveLocalScore(res);
  let srv = null;
  if (online && run && run.id) {
    try { srv = await api("/juegos/run/finish", { method: "POST", body: { run_id: run.id, coins: res.coins, score: res.score, cleared: res.cleared, stars: res.stars, kills: res.kills } }); setMe(srv.me); }
    catch (e) { if (e.offline) online = false; }
  }
  run = null;
  if (silent) { show("map", false); return; }
  showResult(res, srv);
}
function showResult(res, srv) {
  $$(".screen").forEach((s) => (s.hidden = true)); $("#s-result").hidden = false; current = "result"; tgBack();
  playMusic("menu");
  const win = res.cleared && (!srv || srv.cleared);
  $("#rTitle").textContent = win ? t("resultWin") : res.level === 0 ? t("endless") : t("resultLose");
  $("#rStars").innerHTML = res.level ? [1, 2, 3].map((i) => `<span class="${win && i <= res.stars ? "on" : ""}">★</span>`).join("") : "";
  const rows = [[t("score"), fmt(res.score)], [t("kills"), fmt(res.kills)], [t("maxCombo"), res.maxCombo],
    [t("coinsEarned"), srv ? "● " + fmt(srv.coins_given) : online ? "—" : "0"], [t("xpEarned"), srv ? "+" + fmt(srv.xp_gain) : "0"]];
  $("#rGrid").innerHTML = rows.map(([a, b]) => `<div>${esc(a)} <b>${esc(b)}</b></div>`).join("");
  const notes = [];
  if (srv && srv.first_clear) notes.push(t("firstClear"));
  if (srv && srv.capped) notes.push(t("capped"));
  if (!online) notes.push(t("offline"));
  $("#rNote").hidden = !notes.length; $("#rNote").textContent = notes.join(" ");
  $("#rRankUp").hidden = !(srv && srv.rank_up);
  if (srv && srv.rank_up) { $("#rRankUp").textContent = `${t("rankUp")} ${t("rank")} ${me.rank.rank} · ${getLang() === "en" ? me.rank.name_en : me.rank.name_es}`; sfx.power(); }
  const next = $("#rNext");
  if (win && res.level && res.level < LEVELS) { next.textContent = t("next") + " ›"; next.onclick = () => startRun(res.level + 1); }
  else { next.textContent = t("retry"); next.onclick = () => startRun(res.level); }
  $("#rArmory").onclick = () => { stack = ["map"]; show("armory", false); };
  $("#rMap").onclick = () => { stack = ["title"]; show("map", false); };
  // Anuncios SOLO aquí (entre niveles) y en menús — nunca durante la partida
  clearAd($("#adResult"));
  if (adsOn()) mountBanner($("#adResult"), "rect", t("ad"));
  const ab = $("#rAdBreak");
  ab.hidden = !(online && adsOn() && rewardBreakOn() && me && me.adbreak && me.adbreak.left > 0);
  if (!ab.hidden) ab.textContent = `▶ ${t("adBreak", { c: me.adbreak.coins })} · ${t("adBreakLeft", { n: me.adbreak.left })}`;
  renderWallet();
  // Telegram: interstitial Adsgram en esta pausa natural (tope 1 cada 3 min; sin premio; nada si tiene «Sin anuncios»)
  setTimeout(() => agInterstitial("neon-nova", !!(online && me && me.ads !== false), { still: () => current === "result" && !$("#s-result").hidden, pause: (p) => suspend(p) }), 700);
}
function saveLocalScore(res) {
  if (!res.score) return;
  const all = JSON.parse(localStorage.getItem(SCORES) || "[]");
  all.push({ s: res.score, l: res.level, n: (me && me.nick) || "Piloto", d: new Date().toISOString().slice(0, 10) });
  all.sort((a, b) => b.s - a.s); localStorage.setItem(SCORES, JSON.stringify(all.slice(0, 30)));
}

/* ---------------- Armería ---------------- */
function iconCanvas(kind, id) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.translate(64, 64);
  const color = kind === "weapon" ? WEAPONS[id].color : kind === "support" ? SUPPORTS[id].color : kind === "skin" ? SKINS[id].c1 : "#ffd84d";
  g.shadowColor = color; g.shadowBlur = 18; g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 5; g.lineCap = "round";
  if (kind === "skin") {
    const S = [[[0, -34], [10, -10], [30, 14], [12, 12], [8, 24], [-8, 24], [-12, 12], [-30, 14], [-10, -10]], [[0, -36], [7, -6], [34, 20], [10, 10], [0, 26], [-10, 10], [-34, 20], [-7, -6]], [[0, -32], [14, -14], [26, 4], [34, 22], [12, 14], [0, 22], [-12, 14], [-34, 22], [-26, 4], [-14, -14]], [[0, -38], [6, -20], [22, -4], [30, 24], [8, 14], [0, 20], [-8, 14], [-30, 24], [-22, -4], [-6, -20]], [[0, -36], [12, -18], [20, -20], [32, 6], [20, 22], [8, 14], [0, 24], [-8, 14], [-20, 22], [-32, 6], [-20, -20], [-12, -18]]][SKINS[id].shape];
    g.scale(1.3, 1.3); g.beginPath(); S.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = "rgba(10,16,40,.9)"; g.fill(); g.lineWidth = 3.5; g.stroke();
    g.fillStyle = SKINS[id].c2; g.shadowColor = SKINS[id].c2; g.beginPath(); g.moveTo(0, -20); g.lineTo(6, 0); g.lineTo(0, 8); g.lineTo(-6, 0); g.fill();
  } else if (kind === "armor") { g.font = "bold 64px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(ARMOR[id].icon, 0, 4); }
  else if (kind === "exchange") { g.fillStyle = "#ffd84d"; g.beginPath(); g.arc(-18, 6, 22, 0, 7); g.fill(); g.fillStyle = "#7af3ff"; g.shadowColor = "#7af3ff"; g.beginPath(); g.moveTo(26, -30); g.lineTo(44, -8); g.lineTo(26, 14); g.lineTo(8, -8); g.fill(); }
  else if (id === "blaster") { [-12, 12].forEach((x) => { g.beginPath(); g.moveTo(x, 34); g.lineTo(x, -34); g.stroke(); }); }
  else if (id === "spread") { for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(0, 34); g.lineTo(i * 22, -34); g.stroke(); } }
  else if (id === "laser" || id === "singularity") { g.lineWidth = 14; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(0, 40); g.lineTo(0, -44); g.stroke(); g.globalAlpha = 1; g.lineWidth = 4; g.strokeStyle = "#fff"; g.stroke(); if (id === "singularity") { g.fillStyle = "#000"; g.beginPath(); g.arc(24, -12, 16, 0, 7); g.fill(); g.strokeStyle = color; g.stroke(); } }
  else if (id === "plasma") { g.beginPath(); g.arc(0, -6, 24, 0, 7); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1; g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -6, 9, 0, 7); g.fill(); }
  else if (id === "lance") { g.lineWidth = 6; g.beginPath(); g.moveTo(0, 40); g.lineTo(0, -44); g.moveTo(-20, 30); g.lineTo(-30, -30); g.moveTo(20, 30); g.lineTo(30, -30); g.stroke(); }
  else if (id === "storm") { g.beginPath(); g.moveTo(-30, 36); g.lineTo(-6, 4); g.lineTo(-16, 0); g.lineTo(16, -38); g.lineTo(6, -6); g.lineTo(18, -2); g.lineTo(-8, 36); g.stroke(); }
  else if (id === "missiles") { [-18, 18].forEach((x) => { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, -20); g.lineTo(x + 6, -8); g.moveTo(x, -20); g.lineTo(x - 6, -8); g.stroke(); }); }
  else if (id === "drones") { g.beginPath(); g.arc(0, 0, 34, 0, 7); g.globalAlpha = 0.35; g.stroke(); g.globalAlpha = 1; [0, 2.1, 4.2].forEach((a) => { g.beginPath(); g.arc(Math.cos(a) * 34, Math.sin(a) * 34, 9, 0, 7); g.fill(); }); }
  return c;
}
function renderArmory() {
  $$("#armTabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === armTab));
  if (!cat) { $("#armList").innerHTML = `<p class="muted">${t("offline")}</p>`; return; }
  const items = cat.items.filter((i) => i.kind === armTab).sort((a, b) => (a.rank - b.rank) || ((a.unlock ? a.unlock.cost : 0) - (b.unlock ? b.unlock.cost : 0)));
  const L = getLang(), R = rankNum(), eq = (me && me.inv && me.inv.eq) || {};
  const D = { weapon: WEAPONS, support: SUPPORTS, armor: ARMOR, skin: SKINS }[armTab];
  $("#armList").innerHTML = "";
  for (const it of items) {
    const d = D ? D[it.id] : null, level = lv(it.id), owned = it.kind === "armor" ? true : level >= 1;
    const name = d ? (L === "en" ? d.en : d.es) : it.kind === "exchange" ? `● ${fmt(it.gives_coins)}` : it.id;
    const desc = d ? (L === "en" ? d.en_d : d.es_d) || "" : it.kind === "exchange" ? t("exchangeDesc", { c: fmt(it.gives_coins) }) : "";
    const isEq = eq[it.kind] === it.id, locked = R < it.rank;
    let cost = null, label = "";
    if (it.kind === "exchange") { cost = it.unlock; label = t("buy"); }
    else if (it.kind === "armor") { if (level < it.max_level) { cost = { cur: it.up_cur, cost: it.upgrades[level] }; label = t("upgrade"); } }
    else if (!owned) { cost = it.unlock; label = t("buy"); }
    else if (it.kind !== "skin" && level < it.max_level) { cost = { cur: it.up_cur, cost: it.upgrades[level - 1] }; label = t("upgrade"); }
    const price = cost ? `${cost.cur === "gems" ? "◆" : "●"} ${fmt(cost.cost)}` : "";
    const afford = cost && me && (cost.cur === "gems" ? me.gems : me.coins) >= cost.cost;
    const pipsN = it.kind === "armor" ? it.max_level : it.kind === "skin" || it.kind === "exchange" ? 0 : it.max_level;
    const shown = it.kind === "armor" ? level : level;
    const el = document.createElement("div");
    el.className = `card ${it.premium ? "prem" : ""} ${isEq ? "eq" : ""}`;
    el.style.setProperty("--c", it.kind === "weapon" ? WEAPONS[it.id].color : it.kind === "support" ? SUPPORTS[it.id].color : it.kind === "skin" ? SKINS[it.id].c1 : "#ffd84d");
    el.innerHTML = `${it.premium ? `<span class="badge">${t("premium")}${it.tier ? " · " + t("tier", { t: it.tier }) : ""}</span>` : ""}<div class="ic"></div>
      <h4>${esc(name)}${owned && it.kind !== "skin" && it.kind !== "exchange" ? ` <small class="muted">${t("lv", { n: shown })}</small>` : ""}</h4><p>${esc(desc)}</p>
      ${pipsN ? `<div class="pips">${Array.from({ length: pipsN }, (_, i) => `<i class="${i < shown ? "on" : ""}"></i>`).join("")}</div>` : ""}
      ${locked && !owned ? `<div class="lockmsg">🔒 ${t("needRank", { r: it.rank, n: esc(rankName(it.rank)) })}</div>` : ""}
      <div class="acts"></div>`;
    el.querySelector(".ic").appendChild(iconCanvas(it.kind, it.id));
    const acts = el.querySelector(".acts");
    if (cost && !(locked && !owned && it.kind !== "armor") && !(locked && it.kind === "exchange")) {
      const b = document.createElement("button"); b.className = "btn " + (cost.cur === "gems" ? "gembtn" : "primary"); b.textContent = `${label} · ${price}`;
      if (locked) { b.disabled = true; } 
      b.onclick = () => (afford ? buy(it.id) : cost.cur === "gems" ? show("gems") : toast(t("notEnough")));
      acts.appendChild(b);
    } else if (cost && locked) { const b = document.createElement("button"); b.className = "btn"; b.disabled = true; b.textContent = `${label} · ${price}`; acts.appendChild(b); }
    else if (!cost && it.kind !== "exchange" && (it.kind === "armor" || level >= it.max_level)) { const s = document.createElement("span"); s.className = "btn small"; s.textContent = t("max"); acts.appendChild(s); }
    if (owned && ["weapon", "support", "skin"].includes(it.kind)) {
      const b = document.createElement("button"); b.className = "btn"; b.textContent = isEq ? (it.kind === "support" ? t("unequip") : t("equipped")) : t("equip");
      b.disabled = isEq && it.kind !== "support";
      b.onclick = () => equip(it.kind, isEq ? "" : it.id); acts.appendChild(b);
    }
    $("#armList").appendChild(el);
  }
}
$("#armTabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (!b) return; armTab = b.dataset.tab; sfx.click(); renderArmory(); });
async function buy(id) {
  if (!online) { toast(t("offline")); return; }
  try { setMe(await api("/juegos/shop/buy", { method: "POST", body: { item: id } })); sfx.buy(); toast(t("buyOk")); renderArmory(); }
  catch (e) { toast(e.message); }
}
async function equip(slot, id) {
  try { setMe(await api("/juegos/shop/equip", { method: "POST", body: { slot, item: id } })); sfx.click(); renderArmory(); }
  catch (e) { toast(e.message); }
}

/* ---------------- Gemas ---------------- */
function renderGems() {
  if (!cat) return;
  const first = !(me && me.payer);
  $("#packList").innerHTML = cat.packs.map((p, i) => {
    const bonus = first ? Math.floor(p.gems * cat.first_pack_bonus) : 0;
    return `<button class="pack ${p.id === pack ? "on" : ""} ${p.tag ? "tag-" + p.tag : ""}" data-pack="${p.id}">${p.tag ? `<span class="tagb">${t("tag_" + p.tag)}</span>` : ""}
      <div class="g">${fmt(p.gems)}</div><div class="x">${p.extra_pct ? t("extraPct", { p: p.extra_pct }) : "&nbsp;"}</div><div class="bonus">${bonus ? `+${fmt(bonus)} ${t("gemsWord")} (1ª)` : "&nbsp;"}</div><div class="p">${p.usdt} USDT</div><span class="buyb">${p.id === pack ? "✓ " : ""}${t("buy")}</span></button>`;
  }).join("");
  $$(".pack").forEach((b) => b.addEventListener("click", () => { pack = b.dataset.pack; sfx.click(); renderGems(); focusPay(); }));   // tocar un pack = ir directo a pagar
  const p = cat.packs.find((x) => x.id === pack) || cat.packs[0];
  $("#binId").textContent = cat.binance_id;
  $("#payAmount").innerHTML = `${t("exactAmount")}: <b>${p.usdt} USDT</b> → ◆ ${fmt(p.gems)}`;
  const guest = !me || me.guest;
  $("#gemsLinkNote").hidden = !guest; $("#orderForm").hidden = guest;
  const orders = (me && me.orders) || [];
  $("#orderList").innerHTML = orders.length ? orders.map((o) => `<div class="ord"><span>${esc(o.created_at ? o.created_at.slice(0, 10) : "")} · ${o.amount} USDT · ◆ ${fmt(o.gems + (o.bonus_gems || 0))}<br><small class="muted">#${esc(o.binance_order_id)}</small>${o.note ? `<br><small>${esc(o.note)}</small>` : ""}</span><span class="s s-${o.status}">${t("st_" + o.status)}</span></div>`).join("") : `<p class="muted small">${t("noOrders")}</p>`;
  clearInterval(renderGems.iv);
  if (orders.some((o) => o.status === "pending")) renderGems.iv = setInterval(async () => { if (current !== "gems") return clearInterval(renderGems.iv); try { const before = JSON.stringify(me.orders); setMe(await api("/juegos/me")); if (JSON.stringify(me.orders) !== before) { renderGems(); sfx.buy(); } } catch { /* nada */ } }, 20000);
}
function focusPay() {
  const guest = !me || me.guest, el = guest ? $("#gemsLinkNote") : $("#payBox");
  setTimeout(() => { el.scrollIntoView({ behavior: "smooth", block: guest ? "center" : "start" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    if (!guest && matchMedia("(pointer:fine)").matches) $("#orderId").focus({ preventScroll: true }); }, 60);
}
$("#copyBin").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("#binId").textContent); toast(t("copied")); } catch { toast($("#binId").textContent); } });
$("#orderForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#orderErr").textContent = "";
  try { const r = await api("/juegos/orders", { method: "POST", body: { pack, binance_order_id: $("#orderId").value.trim() } }); setMe(r.me); $("#orderId").value = ""; toast(t("orderSent"), 4000); renderGems(); }
  catch (ex) { $("#orderErr").textContent = ex.message; }
});

/* ---------------- Cuenta ---------------- */
function renderAccount() {
  const guest = !me || me.guest;
  $("#accInfo").innerHTML = guest ? `<b>${t("guest")}</b><p class="muted small">${t("guestWarn")}</p>` : `<b>${esc(t("loggedAs", { e: me.email }))}</b><p class="muted small">${t("rank")} ${me.rank.rank} · ◆ ${fmt(me.gems)} · ● ${fmt(me.coins)}</p>`;
  $("#linkForm").hidden = !guest; $("#loginWarn").hidden = !guest; $("#bLogout").hidden = guest;
  $("#nick").value = (me && me.nick) || "";
}
$("#linkForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#linkErr").textContent = "";
  try { const r = await api("/juegos/auth/link", { method: "POST", body: { email: $("#lEmail").value.trim(), password: $("#lPass").value, accept_terms: $("#lTerms").checked } });
    localStorage.setItem(TOKEN, r.token); setMe(r.me); $("#lPass").value = ""; toast(t("buyOk")); renderAccount(); }
  catch (ex) { $("#linkErr").textContent = ex.message; }
});
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#loginErr").textContent = "";
  try { const r = await api("/juegos/auth/login", { method: "POST", auth: false, body: { email: $("#iEmail").value.trim(), password: $("#iPass").value } });
    localStorage.setItem(TOKEN, r.token); setMe(r.me); $("#iPass").value = ""; toast(t("buyOk")); renderAccount(); }
  catch (ex) { $("#loginErr").textContent = ex.message; }
});
$("#saveNick").addEventListener("click", async () => { try { setMe(await api("/juegos/me/profile", { method: "POST", body: { nick: $("#nick").value } })); toast(t("buyOk")); } catch (e) { toast(e.message); } });
$("#bLogout").addEventListener("click", async () => { localStorage.removeItem(TOKEN); localStorage.removeItem(ME); me = null; await ensureSession(); show("title", false); stack = []; });
$("#bDelete").addEventListener("click", async () => {
  const c = prompt(t("deleteConfirm")); if (c !== "BORRAR") return;
  try { await api("/juegos/me/delete", { method: "POST", body: { confirm: "BORRAR" } }); localStorage.removeItem(TOKEN); localStorage.removeItem(ME); me = null; toast(t("deleted")); await ensureSession(); show("title", false); stack = []; }
  catch (e) { toast(e.message); }
});


/* ---------------- Encuestas + billetera (cuenta de Survey Bingo JC; sin anuncios en esta pantalla) ---------------- */
const SBJ = "nn.sbjToken";
let svMode = "signup", svTab = "wall", fpCache = null;
async function fingerprint() {  // misma huella que Survey Bingo JC (límite de cuentas por dispositivo)
  if (fpCache) return fpCache;
  const parts = [navigator.userAgent, navigator.language, navigator.platform, screen.width + "x" + screen.height,
    screen.colorDepth, window.devicePixelRatio, Intl.DateTimeFormat().resolvedOptions().timeZone,
    navigator.hardwareConcurrency, navigator.deviceMemory || "", navigator.maxTouchPoints || 0];
  try { const c = document.createElement("canvas"); c.width = 220; c.height = 40; const x = c.getContext("2d"); x.textBaseline = "top"; x.font = "16px Arial"; x.fillStyle = "#f60";
    x.fillRect(0, 0, 100, 20); x.fillStyle = "#069"; x.fillText("SurveyBingoJC ✓ 75", 2, 12); parts.push(c.toDataURL()); } catch { /* sin canvas */ }
  try { const gl = document.createElement("canvas").getContext("webgl"); const d = gl && gl.getExtension("WEBGL_debug_renderer_info");
    if (d) parts.push(gl.getParameter(d.UNMASKED_VENDOR_WEBGL), gl.getParameter(d.UNMASKED_RENDERER_WEBGL)); } catch { /* sin webgl */ }
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("|")));
  fpCache = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return fpCache;
}
async function sbj(path, { method = "GET", body } = {}) {
  const h = { "Content-Type": "application/json" }, tok = localStorage.getItem(SBJ);
  if (tok) h.Authorization = "Bearer " + tok;
  let r; try { r = await fetch(API_BASE + "/surveybingo" + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error(t("offline")); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && tok && !path.startsWith("/login")) localStorage.removeItem(SBJ); throw Object.assign(new Error(typeof d.detail === "string" ? d.detail : t("err")), { status: r.status }); }
  return d;
}
function svAuthMode(mode) {
  svMode = mode; $("#svAuthTitle").textContent = mode === "signup" ? t("svSignup") : t("svLogin");
  $("#svSubmit").textContent = mode === "signup" ? t("svSignup") : t("login");
  $("#svSwitch").textContent = mode === "signup" ? t("svToLogin") : t("svToSignup");
  $("#svSignupExtra").hidden = mode !== "signup"; $("#svPass").autocomplete = mode === "signup" ? "new-password" : "current-password";
}
async function renderSurveys() {
  const tok = localStorage.getItem(SBJ);
  $("#svAuth").hidden = !!tok; $("#svIn").hidden = !tok;
  if (!tok) { svAuthMode(svMode); if (me && me.email && !$("#svEmail").value) $("#svEmail").value = me.email; return; }
  try {
    const s = await sbj("/me");
    $("#svCoins").textContent = fmt(s.coins); $("#svUsd").textContent = ` ≈ US$ ${Number(s.usd).toFixed(2)}`;
    const minC = Math.round(s.min_withdraw_usd * s.coins_per_usd);
    $("#svMin").textContent = t("svMinTxt", { m: fmt(minC), u: s.min_withdraw_usd }); $("#svAmt").min = minC; if (!$("#svAmt").value) $("#svAmt").value = Math.max(minC, s.coins);
    if (me && !me.surveys?.linked && online) { try { setMe(await api("/juegos/surveys/link", { method: "POST", body: { sbj_token: tok } })); } catch { /* ya vinculada a otro jugador */ } }
    $("#svLinkNote").textContent = me && me.surveys?.linked ? t("svLinked") : "";
    $("#svWall").hidden = svTab !== "wall"; $("#svWalletBox").hidden = svTab !== "wallet";
    $("#svTabWall").classList.toggle("primary", svTab === "wall"); $("#svTabWallet").classList.toggle("primary", svTab === "wallet");
    if (svTab === "wall" && !$("#svFrame").src) { const w = (await sbj("/walls")).walls.find((x) => x.id === "cpx" && x.enabled); if (w) $("#svFrame").src = w.url; }
    if (svTab === "wallet") {
      const hst = await sbj("/history");
      $("#svHist").innerHTML = hst.withdrawals.length ? hst.withdrawals.map((w) => `<div class="ord"><span>${esc(w.created_at.slice(0, 10))} · US$ ${esc(w.usd)} · ${esc(w.method)}<br><small class="muted">${esc(w.destination)}</small>${w.note ? `<br><small>${esc(w.note)}</small>` : ""}</span><span class="s s-${w.status === "paid" ? "approved" : w.status}">${t("st_" + w.status + (w.status === "paid" ? "" : "_w"))}</span></div>`).join("") : `<p class="muted small">${t("svNoHist")}</p>`;
    }
  } catch (e) { if (e.status === 401) return renderSurveys(); toast(e.message); }
}
$("#svSwitch").addEventListener("click", (e) => { e.preventDefault(); $("#svErr").textContent = ""; svAuthMode(svMode === "signup" ? "login" : "signup"); });
$("#svAuth").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#svErr").textContent = "";
  if (svMode === "signup" && !$("#sv18").checked) { $("#svErr").textContent = t("sv18Err"); return; }
  try {
    const device_fp = await fingerprint(), email = $("#svEmail").value.trim(), password = $("#svPass").value;
    const r = svMode === "signup" ? await sbj("/signup", { method: "POST", body: { email, password, device_fp, lang: getLang(), accept_terms: $("#svTerms").checked } })
      : await sbj("/login", { method: "POST", body: { email, password, device_fp } });
    localStorage.setItem(SBJ, r.token); $("#svPass").value = ""; renderSurveys();
  } catch (ex) { $("#svErr").textContent = ex.message; }
});
$("#svTabWall").addEventListener("click", () => { svTab = "wall"; renderSurveys(); });
$("#svTabWallet").addEventListener("click", () => { svTab = "wallet"; renderSurveys(); });
$("#svWd").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#svWdErr").textContent = "";
  try { await sbj("/withdrawals", { method: "POST", body: { method: $("#svMethod").value, destination: $("#svDest").value.trim(), coins: parseInt($("#svAmt").value, 10), device_fp: await fingerprint() } });
    toast(t("svWdOk"), 4000); $("#svDest").value = ""; renderSurveys(); }
  catch (ex) { $("#svWdErr").textContent = ex.message; }
});
$("#svLogout").addEventListener("click", async () => {
  localStorage.removeItem(SBJ); $("#svFrame").removeAttribute("src");
  if (online && me && me.surveys?.linked) { try { setMe(await api("/juegos/surveys/unlink", { method: "POST" })); } catch { /* nada */ } }
  renderSurveys();
});

/* ---------------- Récords / Ajustes ---------------- */
function renderScores() {
  const all = JSON.parse(localStorage.getItem(SCORES) || "[]");
  $("#scoreList").innerHTML = all.length ? all.slice(0, 15).map((s, i) => `<div class="sc"><span>${i + 1}. ${esc(s.n)} · ${s.l ? t("sector") + " " + s.l : "∞"} · <small class="muted">${esc(s.d)}</small></span><b>${fmt(s.s)}</b></div>`).join("") : `<p class="muted">${t("noScores")}</p>`;
}
function renderSettingsInto(box, compact) {
  const rows = [["music", t("music")], ["sfx", t("sound")], ["shake", t("shake")], ["vibrate", t("vibration")]];
  box.innerHTML = rows.map(([k, l]) => `<div class="set"><span>${l}</span><button class="tog ${settings[k] ? "on" : ""}" data-k="${k}">${settings[k] ? "ON" : "OFF"}</button></div>`).join("") +
    `<div class="set"><span>${t("quality")}</span><button class="tog on" data-k="quality">${settings.quality === "low" ? t("low") : t("high")}</button></div>` +
    (compact ? "" : `<div class="set"><span>${t("language")}</span><button class="tog on" data-k="lang">${getLang() === "en" ? "English" : "Español"}</button></div>`);
  box.querySelectorAll(".tog").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.k;
    if (k === "lang") { setLang(getLang() === "en" ? "es" : "en"); applyI18n(); if (online && me) api("/juegos/me/profile", { method: "POST", body: { lang: getLang() } }).catch(() => {}); }
    else if (k === "quality") settings.quality = settings.quality === "low" ? "high" : "low";
    else settings[k] = !settings[k];
    localStorage.setItem(SET, JSON.stringify(settings)); applySettings(); sfx.click(); renderSettingsInto(box, compact);
  }));
}
function renderSettings() { renderSettingsInto($("#setList"), false); }
function applySettings() { setSfx(settings.sfx); setMusic(settings.music); if (game) game.settings = { shake: settings.shake, vibrate: settings.vibrate, quality: settings.quality }; }

/* ---------------- Arranque ---------------- */
async function boot() {
  applyI18n();
  game = new Game($("#cv"), {
    t, worldName: (w) => (getLang() === "en" ? w.en : w.es), bossName: (b) => (getLang() === "en" ? b.en : b.es),
    onHud: hudUpdate, onDeath, onResize: (r) => { const h = $("#hud"); Object.assign(h.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px", right: "auto", bottom: "auto" }); }, onPauseRequest: () => pause(!game.paused),
    onEnd: (res) => finishRun(res), onBoss: () => {},
  });
  window.__nn = game; // para pruebas automáticas
  await ensureSession();
  applyI18n(); applySettings();
  show("title", false);
  const unlock = () => { initAudio(); applySettings(); playMusic("menu"); removeEventListener("pointerdown", unlock); removeEventListener("keydown", unlock); };
  addEventListener("pointerdown", unlock); addEventListener("keydown", unlock);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
boot();
