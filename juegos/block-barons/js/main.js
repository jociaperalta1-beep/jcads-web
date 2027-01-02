/* BLOCK BARONS — interfaz, cuenta común de JC Juegos, sala, tienda, arcade, liga, pase, evento, gemas y encuestas.
   Todo saldo/poder lo decide el servidor (/juegos/mining/*). Sin anuncios con premio. */
import { t, setLang, getLang } from "./i18n.js?v=4";
import { initAudio, sfx, playMusic, setSfx, setMusic, suspend, vibrate } from "./audio.js";
import { Room, drawMiner, RARITY, RAR_COL, rarityOf, minerIcon, rackIcon, decorIcon, skinIcon, coolIcon, plugIcon, furnIcon, premIcon } from "./room.js?v=3";
import { GAMES, thumb } from "./minigames.js?v=4";
import { API_BASE } from "../../js/config.js";
import { mountBanner, clearAd } from "../../js/ads.js";
import { agInterstitial } from "../../js/adsgram.js?v=1";
import { captureRef, guestBody, afterGuest, createEarn } from "../../js/earn.js?v=1";
captureRef();   // ?ref=CODIGO (Invitar amigos): solo cuenta al crear la cuenta

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString(getLang() === "en" ? "en-US" : "es-PY");
const L = () => getLang();
const nm = (o) => (o ? (L() === "en" ? o.en : o.es) : "");
export function fmtH(n) { n = Number(n || 0); if (n >= 1e6) return (n / 1e6).toFixed(2) + " MH/s"; if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + " KH/s"; return Math.round(n) + " H/s"; }
const dur = (s) => { s = Math.max(0, Math.floor(s)); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}:${String(s % 60).padStart(2, "0")}`; };
const LCOL = ["#cd7f32", "#c9d3e6", "#ffd447", "#4ff3ff", "#b58cff", "#ff4fd8"];
const TOKEN = "nn.token", SBJ = "nn.sbjToken", SET = "bb.settings", CATK = "bb.catalog";

let S = null, CAT = null, ME = null, view = "loading", hist = [], shopTab = "miners", lgTab = "now", pack = "p5", buyFlow = false, focusPay = false, room = null, sheetRack = null, mgRun = null;
let settings = Object.assign({ music: true, sfx: true, vibrate: true }, JSON.parse(localStorage.getItem(SET) || "{}"));
let serverSkew = 0;

/* ---------------- API ---------------- */
async function api(path, { method = "GET", body, auth = true } = {}) {
  const h = { "Content-Type": "application/json" }, tok = localStorage.getItem(TOKEN);
  if (auth && tok) h.Authorization = "Bearer " + tok;
  let r;
  try { r = await fetch(API_BASE + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw Object.assign(new Error(t("offline")), { offline: true }); }
  const d = await r.json().catch(() => ({}));
  const date = r.headers.get("date"); if (date) serverSkew = new Date(date).getTime() - Date.now();
  if (!r.ok) throw Object.assign(new Error(typeof d.detail === "string" ? d.detail : t("err")), { status: r.status });
  return d;
}
const now = () => Date.now() + serverSkew;
function setS(s) {
  const prevCoins = S ? S.coins : null; S = s;
  if (s.notes && s.notes.length) queueNotes(s.notes);
  renderChips(prevCoins);
}
async function loadState() { setS(await api("/juegos/mining/state")); }
async function ensureSession() {
  try { CAT = await api("/juegos/mining/catalog", { auth: false }); localStorage.setItem(CATK, JSON.stringify(CAT)); } catch { CAT = JSON.parse(localStorage.getItem(CATK) || "null"); }
  if (localStorage.getItem(TOKEN)) { try { await loadState(); return; } catch (e) { if (e.status === 401) localStorage.removeItem(TOKEN); else throw e; } }
  const r = await api("/juegos/auth/guest", { method: "POST", auth: false, body: await guestBody(L()) });
  afterGuest(r);
  localStorage.setItem(TOKEN, r.token); localStorage.setItem("nn.me", JSON.stringify(r.me)); await loadState();
}
async function loadMe() { try { ME = await api("/juegos/me"); localStorage.setItem("nn.me", JSON.stringify(ME)); } catch { /* nada */ } }

/* ---------------- Navegación ---------------- */
const TOP = ["base", "arcade", "shop", "league", "more"];
function applyI18n() { document.documentElement.lang = L(); $$("[data-t]").forEach((el) => (el.textContent = t(el.dataset.t))); }
function go(name, push = true) {
  if (ED && name !== "base") { if (ED.ops.length) edSave(); else closeSheet(true); }   // salir de la sala con el editor abierto: guarda lo hecho
  if (push && view !== name && view !== "loading") hist.push(view);
  if (TOP.includes(name)) hist = [];
  $$(".view").forEach((v) => (v.hidden = v.id !== "v-" + name)); view = name;
  $$("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.nav === name || (!TOP.includes(name) && b.dataset.nav === "more")));
  earn.stop();
  const R = { tour: () => earn.renderTour($("#earnTour")), invite: () => earn.renderInvite($("#earnInvite")), cash: () => earn.renderCash($("#earnCash")), base: renderBase, arcade: renderArcade, shop: renderShop, league: renderLeague, more: renderMore, pass: renderPass, event: renderEvent, sets: renderSets, gems: renderGems, account: renderAccount, surveys: renderSurveys, settings: renderSettings, help: renderHelp }[name];
  if (R) R();
  placeAds(name);
  playMusic("base");
  $("#views").scrollTop = 0; const sc = $("#v-" + name + " .scroll"); if (sc) sc.scrollTop = 0;
  tgBack();
}
function back() { go(hist.pop() || "more", false); }
/* Telegram Mini App: botón Atrás nativo (js/tg.js). Fuera de Telegram JCTG es null y no hace nada. */
function tgBack() {
  const T = window.JCTG; if (!T) return;
  if (mgRun) return T.back(() => mgRun && mgRun.quit());
  if (view === "base" || view === "loading") return T.back(null);
  T.back(() => { sfx.click(); hist.length ? back() : go("base", false); });
}
const earn = createEarn({ api, lang: L, toast, game: "block-barons", gameName: "BLOCK BARONS", accountGo: 'data-go="account"', arcadeGo: 'data-nav="arcade"' });
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-nav]"); if (n) { initAudio(); sfx.tab(); go(n.dataset.nav); return; }
  const b = e.target.closest("[data-go]"); if (b) { sfx.click(); go(b.dataset.go); return; }
  if (e.target.closest("[data-back]")) { sfx.click(); back(); }
});
function toast(m, ms = 2600) { const el = $("#toast"); el.textContent = m; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), ms); }
function fly(txt, el) { const r = (el || $("#cCoins")).getBoundingClientRect(), d = document.createElement("div"); d.className = "flyc"; d.textContent = txt; d.style.left = r.left + "px"; d.style.top = (r.top + 20) + "px"; $("#fly").appendChild(d); setTimeout(() => d.remove(), 1700); }
const adsOn = () => !S || S.ads !== false;
function placeAds(name) {
  ["adArcade", "adShop", "adLeague", "adMore"].forEach((id) => clearAd($("#" + id)));
  if (!adsOn()) return;
  const slot = { arcade: "adArcade", shop: "adShop", league: "adLeague", more: "adMore" }[name];   // menús; nunca en la sala, minijuegos, encuestas, gemas ni cuenta
  if (slot) mountBanner($("#" + slot), "strip", t("ad"));
}
function renderChips(prev) {
  if (!S) return;
  $("#cCoins").textContent = fmt(S.coins); $("#cGems").textContent = fmt(S.gems); $("#cSoles").textContent = fmt(S.soles);
  $("#cSoles").hidden = !(S.event && S.event.active); $("#cEnergy").textContent = `${S.energy.now}/${S.energy.max}`;
  if (prev != null && S.coins !== prev) { $("#cCoins").classList.remove("bump"); void $("#cCoins").offsetWidth; $("#cCoins").classList.add("bump"); }
  const dot = (nav, on) => { const b = $(`#nav [data-nav=${nav}]`); let d = b.querySelector(".dot"); if (on && !d) { d = document.createElement("i"); d.className = "dot"; b.appendChild(d); } if (!on && d) d.remove(); };
  dot("arcade", S.energy.now >= S.energy.max); dot("more", passClaimable() > 0); dot("base", S.daily.available);
}

/* ---------------- Avisos (ascenso, premio semanal) ---------------- */
let noteQ = [];
function queueNotes(ns) { noteQ.push(...ns); if ($("#m-msg").hidden) nextNote(); }
function nextNote() {
  const n = noteQ.shift(); if (!n) return;
  if (n.t === "promo") { const lg = CAT.leagues[n.league]; msg("🏆", t("promoTitle", { l: nm(lg) }), t("promoText", { g: n.gems })); sfx.promo(); }
  else if (n.t === "weekly") { msg("🥇", t("weeklyTitle"), t("weeklyText", { r: n.rank, w: n.week, g: n.gems })); sfx.promo(); }
  else nextNote();
}
function msg(art, title, text) { $("#msgArt").textContent = art; $("#msgTitle").textContent = title; $("#msgText").textContent = text; $("#m-msg").hidden = false; }
$("#msgOk").addEventListener("click", () => { $("#m-msg").hidden = true; sfx.click(); setTimeout(nextNote, 200); });

/* ---------------- SALA ---------------- */
function spots() { return CAT ? CAT.room_levels[S.inv.room].spots : 3; }
function renderBase() {
  if (!S) return;
  const lg = S.league; $("#leagueChip").textContent = `${t("league")} ${nm(lg).toUpperCase()}`; $("#leagueChip").style.setProperty("--c", LCOL[lg.i]);
  const d = S.daily, bd = $("#bDaily"); bd.hidden = !d.available; if (d.available) bd.textContent = t("daily", { d: d.next_day }) + " · " + rewardTxt(d.next);
  $("#blkReward").textContent = fmt(lg.reward) + " JC";
  const p = S.power; $("#pwTotal").textContent = fmtH(p.total); $("#pwPerm").textContent = fmtH(p.perm); $("#pwTemp").textContent = "+" + fmtH(p.temp); $("#pwBonus").textContent = `+${p.bonus_pct - (p.cool_pct || 0)} %`;
  $("#pwEquip").textContent = `+${p.cool_pct || 0} %`; const thp = (p.hash || 0) + (p.th || 0); $("#pwThRow").hidden = !thp; $("#pwTh").textContent = "+" + fmtH(thp);
  if (p.plugs) { $("#pwPlugs").textContent = `🔌 ${p.plugs.used}/${p.plugs.cap}`; $("#pwPlugs").style.color = p.plugs.used >= p.plugs.cap ? "var(--yl)" : ""; }
  const share = S.recent[0] ? S.recent[0].s : null;
  $("#blkShare").textContent = share != null ? (share * 100).toFixed(2) + " %" : "—";
  $("#blkEst").textContent = share != null ? "≈ " + fmt(Math.round(lg.reward * share * (p.total / Math.max(1, S.recent[0].p)))) + " JC" : "—";
  if (lg.next) { const pct = (p.total - lg.min) / (lg.next - lg.min) * 100; $("#lgBar").style.width = Math.max(2, Math.min(100, pct)) + "%"; $("#lgNext").textContent = t("toNext", { p: fmtH(lg.next - p.total), l: nm(CAT.leagues[lg.i + 1]) }); }
  else { $("#lgBar").style.width = "100%"; $("#lgNext").textContent = t("maxLeague"); }
  $("#recent").innerHTML = S.recent.length ? S.recent.slice(0, 6).map((r) => `<div class="rec"><span>${t("blockLabel", { b: r.b % 100000 })} · ${nm(CAT.leagues[r.l])} · ${(r.s * 100).toFixed(2)} % ${t("share")}</span><b>+${fmt(r.c)} JC</b></div>`).join("") : `<p class="muted small">${t("noBlocks")}</p>`;
}
function rewardTxt(r) {
  const out = []; if (r.coins) out.push(t("r_coins", { n: fmt(r.coins) })); if (r.gems) out.push(t("r_gems", { n: r.gems })); if (r.soles) out.push(t("r_soles", { n: r.soles }));
  if (r.miner) out.push(nm(CAT.miners[r.miner])); if (r.rack) out.push(nm(CAT.racks[r.rack])); if (r.decor) out.push(nm(CAT.decor[r.decor])); if (r.skin) out.push(nm(CAT.skins[r.skin]));
  return out.join(" + ");
}
function tickBlock() {
  if (!S) return;
  const next = new Date(S.block.next_at).getTime(), left = (next - now()) / 1000, total = S.block.seconds;
  $("#blkTime").textContent = dur(Math.max(0, left)); $("#ringFg").style.strokeDashoffset = String(276.5 * (1 - Math.max(0, Math.min(1, 1 - left / total))));
  if (left <= -2 && !tickBlock.busy) {
    tickBlock.busy = true; const before = S.recent[0] ? S.recent[0].b : -1;
    loadState().then(() => {
      const r = S.recent[0];
      if (r && r.b !== before) { sfx.block(); vibrate(30); room && room.burst(24); fly("+" + fmt(r.c) + " JC"); toast(t("blockMined", { c: fmt(r.c) })); }
      if (view === "base") renderBase();
    }).catch(() => {}).finally(() => setTimeout(() => (tickBlock.busy = false), 8000));
  }
  if (view === "arcade") { const e = S.energy; if (e.now < e.max && e.next_s > 0) { e.next_s--; $("#enNext").textContent = t("enNext", { t: dur(e.next_s) }); if (e.next_s <= 0) loadState().then(() => view === "arcade" && renderArcade()).catch(() => {}); } }
}
function roomLoop() { if (view === "base" && room && S && !document.hidden) room.draw(ED ? Object.assign({}, S, { inv: ED.inv }) : S, spots()); requestAnimationFrame(roomLoop); }
$("#room").addEventListener("click", (e) => {
  const z = room && room.hit(e.clientX, e.clientY); if (!z) return; sfx.click();
  if (z.kind === "office") { const ls = t("officeLines"); room.say(ls[Math.floor(Math.random() * ls.length)]); return; }
  if (ED) {   // editor abierto: tocar un rack lo enfoca; si tenés un minero en la mano, lo pone en el primer lugar libre de ese rack
    if (z.kind !== "rack") return;
    const r = ED.inv.racks.find((x) => x.u === z.u);
    if (ED.hold != null && r) { const i = r.s.indexOf(null); if (i < 0) { toast(t("moreRoom")); return; } edPut(r.u, i, ED.hold); return; }
    return edFocusRack(z.u);
  }
  if (z.kind === "rack") openEditor(z.u); else if ((S.inv.racks || []).some((r) => !r.on)) openEditor(null); else { shopTab = "racks"; go("shop"); }
});
$("#bEdit").addEventListener("click", () => { sfx.click(); ED ? closeSheet() : openEditor(null); });
$("#bDaily").addEventListener("click", async () => {
  try { const r = await api("/juegos/mining/daily/claim", { method: "POST" }); setS(r.state); sfx.buy(); room && room.burst(20); msg("🎁", t("dailyGot", { d: r.streak }), rewardTxt(r.reward)); renderBase(); }
  catch (e) { toast(e.message); }
});

/* ---------------- Editor de sala (2027-01-02) ----------------
   Borrador local: cada cambio se ve al instante en la sala y recién se manda al servidor con «Guardar» (mismas acciones de /mining/room,
   en orden). «Cancelar» descarta todo. PC: panel lateral derecho (la sala queda a la vista). Celular/tablet: hoja inferior ≤ 45 % de la pantalla.
   Colocar: tocá un minero de la bandeja y después un espacio que brilla (o al revés), arrastralo (PC) o tocá un rack en la sala. */
let ED = null;
const edPlaced = (inv) => new Set(inv.racks.filter((r) => r.on).flatMap((r) => r.s.filter((u) => u != null)));
const edPlugs = () => { const cap = (S.power.plugs || {}).cap || 0; return { used: edPlaced(ED.inv).size, cap }; };
function openEditor(rackU, tab) {
  ED = { inv: JSON.parse(JSON.stringify(S.inv)), ops: [], tab: tab || "miners", hold: null, target: null };
  sheetRack = rackU; if (room) room.sel = rackU;
  document.documentElement.style.setProperty("--toph", $(".top").offsetHeight + "px");
  $("#shTitle").textContent = t("editTitle"); renderEditor(); $("#sheet").hidden = false; document.body.classList.add("editing");
  requestAnimationFrame(() => $("#sheet").classList.add("open"));
  if (rackU) edFocusRack(rackU);
}
function closeSheet(force) {
  if (!ED) { $("#sheet").hidden = true; return; }
  if (!force && ED.ops.length && !confirm(t("edDiscard"))) return;
  ED = null; $("#sheet").classList.remove("open"); document.body.classList.remove("editing");
  setTimeout(() => { if (!ED) $("#sheet").hidden = true; }, 220);
  if (room) room.sel = null;
}
$("#shClose").addEventListener("click", () => { sfx.click(); closeSheet(); });
$("#edCancel").addEventListener("click", () => { sfx.click(); closeSheet(true); });
$("#edSave").addEventListener("click", edSave);
addEventListener("keydown", (e) => { if (e.key === "Escape" && ED && !$("#sheet").hidden) { if (ED.hold || ED.target) { ED.hold = ED.target = null; renderEditor(); } else closeSheet(); } });
// aplica una acción al borrador igual que el servidor; devuelve un error o null
function edApply(op) {
  const inv = ED.inv, r = op.rack != null ? inv.racks.find((x) => x.u === op.rack) : null;
  if (op.action === "miner") {
    if (!r || !r.on || op.slot >= r.s.length) return t("moreRoom");
    const already = edPlaced(inv).has(op.miner);
    if (!already && r.s[op.slot] == null && edPlugs().used >= edPlugs().cap) return t("edNoRoomPlugs");
    inv.racks.forEach((x) => (x.s = x.s.map((u) => (u === op.miner ? null : u)))); r.s[op.slot] = op.miner;
  } else if (op.action === "unminer") r.s[op.slot] = null;
  else if (op.action === "rack_on") { const n = inv.racks.filter((x) => x.on && !x.f).length; if (!r.f && n >= spots()) return t("moreRoom"); r.on = true; }
  else if (op.action === "rack_off") { if (r.f) return null; r.on = false; r.s = r.s.map(() => null); }
  else if (op.action === "decor") { if (op.item) inv.placed_decor[op.spot] = op.item; else delete inv.placed_decor[op.spot]; }
  else if (op.action === "skin") inv.skin = op.item;
  return null;
}
function edDo(op) {
  const err = edApply(op); if (err) { toast(err); sfx.miss && sfx.miss(); return false; }
  ED.ops.push(op); ED.hold = ED.target = null; sfx.place(); renderEditor(); return true;
}
function edPut(rackU, slot, minerU) { if (edDo({ action: "miner", rack: rackU, slot, miner: minerU })) { const el = document.querySelector(`#shBody .slot[data-r="${rackU}"][data-i="${slot}"]`); if (el) el.classList.add("pop"); } }
async function edSave() {
  if (!ED || ED.saving) return;
  if (!ED.ops.length) { closeSheet(true); toast(t("edNoChanges")); return; }
  ED.saving = true;
  const ops = ED.ops.slice(); $("#edSave").disabled = true;
  try { for (const op of ops) setS(await api("/juegos/mining/room", { method: "POST", body: op })); }
  catch (e) { toast(e.message, 4000); try { await loadState(); } catch { /* nada */ } $("#edSave").disabled = false; ED.ops = []; closeSheet(true); renderBase(); return; }
  $("#edSave").disabled = false; closeSheet(true); sfx.buy(); toast(t("edSaved")); if (room) room.burst(14); renderBase();
}
function edFocusRack(u) { ED.tab = "miners"; sheetRack = u; if (room) room.sel = u; renderEditor(); const el = $("#rk" + u); if (el) { el.scrollIntoView({ behavior: "smooth", block: "nearest" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); } }
function renderEditor() {
  if (!ED) return;
  const inv = ED.inv, byU = {}; inv.miners.forEach((m) => (byU[m.u] = m.m));
  const placed = edPlaced(inv), free = inv.miners.filter((m) => !placed.has(m.u)).sort((a, c) => CAT.miners[c.m].power - CAT.miners[a.m].power);
  const on = inv.racks.filter((r) => r.on && !r.f), off = inv.racks.filter((r) => !r.on && !r.f), fu = inv.racks.filter((r) => r.f && r.on);
  const holder = (r) => CAT.racks[r.r] || (CAT.furniture || {})[r.r] || { es: r.r, en: r.r, bonus: 0 };
  $$("#edTabs button").forEach((b) => b.classList.toggle("on", b.dataset.edtab === ED.tab));
  const n = ED.ops.length; $("#edSave").textContent = n ? t("edSaveN", { n }) : t("edSave"); $("#edSave").classList.toggle("dirty", n > 0);
  $("#edPend").textContent = n ? t("edPending", { n }) : ""; $("#edPend").hidden = !n;
  const holdName = ED.hold != null && byU[ED.hold] ? nm(CAT.miners[byU[ED.hold]]) : "";
  $("#edHint").innerHTML = ED.tab === "miners" ? (holdName ? `👉 ${esc(t("edHold", { n: holdName }))} <span class="muted">${matchMedia("(pointer:fine)").matches ? t("edHoldDrag") : ""}</span>` : ED.target ? `👇 ${t("edSlotPick")}` : `💡 ${t("edHint")}`)
    : `💡 ${t({ racks: "edRacksHint", decor: "edDecorHint", skin: "edSkinHint" }[ED.tab])}`;
  $("#edHint").classList.toggle("act", !!(holdName || ED.target));
  let h = "";
  if (ED.tab === "miners") {
    const pl = edPlugs();
    h += `<div class="ed-tray"><div class="ed-trayh"><b>${t("edTray")}</b><span class="${pl.used >= pl.cap ? "warn" : ""}">🔌 ${pl.used}/${pl.cap}</span></div>`;
    h += free.length ? `<div class="ed-traylist">${free.map((m) => `<button class="tm ${ED.hold === m.u ? "held" : ""}" data-hold="${m.u}" draggable="true" title="${esc(nm(CAT.miners[m.m]))}"><img src="${minerIcon(m.m)}" alt="" draggable="false"><span>${esc(nm(CAT.miners[m.m]))}</span><small>${fmtH(CAT.miners[m.m].power)}</small></button>`).join("")}</div>`
      : `<p class="muted small">${t("noFree")} <button class="btn small" data-shop="miners">${t("tMiners")} ›</button></p>`;
    h += `</div>`;
    const canPlace = ED.hold != null;
    const rk = (r) => `<div class="rk ${r.u === sheetRack ? "sel" : ""}" id="rk${r.u}" data-rk="${r.u}"><h4><span>${esc(nm(holder(r)))} <small class="muted">${holder(r).bonus ? "· " + t("bonus", { b: holder(r).bonus }) : ""}</small></span><small class="muted">${r.s.filter((u) => u != null).length}/${r.s.length}</small></h4>
      <div class="slots">${r.s.map((u, i) => {
        const tg = ED.target && ED.target.r === r.u && ED.target.i === i ? " target" : "";
        return u != null && byU[u] ? `<button class="slot full${canPlace ? " valid swap" : ""}${tg}" data-r="${r.u}" data-i="${i}" title="${esc(nm(CAT.miners[byU[u]]))}"><img src="${minerIcon(byU[u])}" alt="" draggable="false"><span>${esc(nm(CAT.miners[byU[u]]))}</span><i class="x">✕</i></button>`
          : `<button class="slot${canPlace ? " valid" : ""}${tg}" data-r="${r.u}" data-i="${i}"><b>+</b><span>${t("edFree")}</span></button>`; }).join("")}</div></div>`;
    h += `<div class="ed-racks">${on.map(rk).join("")}${fu.map(rk).join("")}</div>`;
    if (!on.length && !fu.length) h += `<p class="muted small">${t("noStored")}</p>`;
  } else if (ED.tab === "racks") {
    h += `<h3 class="edh">${t("racksPlaced", { n: on.length, m: spots() })}</h3><div class="ed-list">` + on.map((r) => `<div class="ed-row"><img src="${rackIcon(r.r)}" alt=""><div><b>${esc(nm(CAT.racks[r.r]))}</b><small class="muted">${t("slots", { n: r.s.length })}${CAT.racks[r.r].bonus ? " · " + t("bonus", { b: CAT.racks[r.r].bonus }) : ""}</small></div><button class="btn small" data-off="${r.u}">${t("store_")}</button></div>`).join("") + `</div>`;
    if (on.length >= spots()) h += `<button class="btn ghost wide" data-shop="room">${t("moreRoom")} ›</button>`;
    h += `<h3 class="edh">${t("racksStored")}</h3>` + (off.length ? `<div class="ed-list">` + off.map((r) => `<div class="ed-row"><img src="${rackIcon(r.r)}" alt=""><div><b>${esc(nm(CAT.racks[r.r]))}</b><small class="muted">${t("slots", { n: r.s.length })}</small></div><button class="btn small primary" data-on="${r.u}" ${on.length >= spots() ? "disabled" : ""}>${t("place")}</button></div>`).join("") + `</div>` : `<p class="muted small">${t("noStored")}</p>`);
    if (fu.length) h += `<h3 class="edh">${t("furnTitle")}</h3><div class="ed-list">` + fu.map((r) => `<div class="ed-row"><img src="${furnIcon(r.r)}" alt=""><div><b>${esc(nm(holder(r)))}</b><small class="muted">${t("slots", { n: r.s.length })}</small></div></div>`).join("") + `</div>`;
    h += `<button class="btn wide" data-shop="racks">${t("tRacks")} ›</button>`;
  } else if (ED.tab === "decor") {
    if (!inv.decor.length) h += `<p class="muted small">${t("noDecor")}</p><button class="btn wide" data-shop="decor">${t("tDecor")} ›</button>`;
    else h += CAT.decor_spots.map((sp) => { const own = inv.decor.filter((d) => CAT.decor[d].spot === sp); if (!own.length) return "";
      const cur = inv.placed_decor[sp] || "";
      return `<h3 class="edh">${t("spot_" + sp)}</h3><div class="ed-pick"><button class="${!cur ? "on" : ""}" data-spot="${sp}" data-item=""><i class="none">∅</i><span>${t("none")}</span></button>${own.map((d) => `<button class="${d === cur ? "on" : ""}" data-spot="${sp}" data-item="${d}"><img src="${decorIcon(d)}" alt=""><span>${esc(nm(CAT.decor[d]))}</span><small>+${CAT.decor[d].bonus} %</small></button>`).join("")}</div>`; }).join("");
  } else {
    h += `<div class="ed-pick skins">${inv.skins.map((s) => `<button class="${s === inv.skin ? "on" : ""}" data-skin="${s}"><img src="${skinIcon(s)}" alt=""><span>${esc(nm(CAT.skins[s]))}</span></button>`).join("")}</div><button class="btn wide" data-shop="skins">${t("tSkins")} ›</button>`;
  }
  const body = $("#shBody"), st = body.scrollTop; body.innerHTML = h; body.scrollTop = st;
}
$("#edTabs").addEventListener("click", (e) => { const b = e.target.closest("[data-edtab]"); if (!b || !ED) return; sfx.tab(); ED.tab = b.dataset.edtab; ED.hold = ED.target = null; renderEditor(); $("#shBody").scrollTop = 0; });
$("#shBody").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || !ED) return;
  if (b.dataset.shop) { if (ED.ops.length && !confirm(t("edDiscard"))) return; closeSheet(true); shopTab = b.dataset.shop; go("shop"); return; }
  if (b.dataset.off) return edDo({ action: "rack_off", rack: +b.dataset.off });
  if (b.dataset.on) return edDo({ action: "rack_on", rack: +b.dataset.on });
  if (b.dataset.skin) return edDo({ action: "skin", item: b.dataset.skin });
  if (b.dataset.spot != null) return edDo({ action: "decor", spot: b.dataset.spot, item: b.dataset.item || "" });
  if (b.dataset.hold) {
    const u = +b.dataset.hold; sfx.click();
    if (ED.target) { const tg = ED.target; return edPut(tg.r, tg.i, u); }
    ED.hold = ED.hold === u ? null : u; renderEditor(); return;
  }
  if (b.dataset.r) {
    const r = ED.inv.racks.find((x) => x.u === +b.dataset.r), i = +b.dataset.i; sheetRack = r.u; if (room) room.sel = r.u;
    if (ED.hold != null) return edPut(r.u, i, ED.hold);
    if (r.s[i] != null) return edDo({ action: "unminer", rack: r.u, slot: i });
    sfx.click(); ED.target = ED.target && ED.target.r === r.u && ED.target.i === i ? null : { r: r.u, i };
    if (ED.target && !edPlaced(ED.inv).size && !ED.inv.miners.length) { closeSheet(true); shopTab = "miners"; go("shop"); return; }
    renderEditor(); const tr = $("#shBody .ed-tray"); if (ED.target && tr) tr.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});
// arrastrar (PC): de la bandeja a un espacio
$("#shBody").addEventListener("dragstart", (e) => { const b = e.target.closest("[data-hold]"); if (!b || !ED) return; e.dataTransfer.setData("text/plain", b.dataset.hold); e.dataTransfer.effectAllowed = "move"; b.classList.add("dragging"); $$("#shBody .slot").forEach((s) => s.classList.add("valid")); });
$("#shBody").addEventListener("dragend", () => { $$("#shBody .slot.valid").forEach((s) => ED && ED.hold == null && s.classList.remove("valid")); $$("#shBody .dragging").forEach((s) => s.classList.remove("dragging")); });
$("#shBody").addEventListener("dragover", (e) => { const s = e.target.closest(".slot"); if (!s) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; $$("#shBody .slot.over").forEach((x) => x !== s && x.classList.remove("over")); s.classList.add("over"); });
$("#shBody").addEventListener("dragleave", (e) => { const s = e.target.closest(".slot"); if (s && !s.contains(e.relatedTarget)) s.classList.remove("over"); });
$("#shBody").addEventListener("drop", (e) => { const s = e.target.closest(".slot"); if (!s || !ED) return; e.preventDefault(); const u = +e.dataTransfer.getData("text/plain"); if (u) edPut(+s.dataset.r, +s.dataset.i, u); });

/* ---------------- ARCADE ---------------- */
const GT = (id) => ({ name: t("g_" + id), desc: t("g_" + id + "_d"), start: t("tapStart"), perfect: t("perfect"), miss: t("miss"), lives: t("lives"), time: t("time") });
const bestKey = "bb.best";
function renderArcade() {
  const lg = CAT.leagues[S.league.i];
  $("#arcIntro").textContent = t("arcIntro", { b: fmtH(lg.mg_base) });
  const e = S.energy; $("#enNow").textContent = `${e.now}/${e.max}`; $("#enNext").textContent = e.now >= e.max ? t("enFull") : t("enNext", { t: dur(e.next_s) });
  const rb = $("#bRefill"); rb.textContent = t("refill", { g: e.refill_gems }); rb.disabled = e.now >= e.max;
  const best = JSON.parse(localStorage.getItem(bestKey) || "{}"), col = { overclock: "#6dff8e", stack: "#4ff3ff", memory: "#ff4fd8" };
  $("#gameList").innerHTML = Object.keys(GAMES).map((id) => `<button class="game" data-game="${id}" style="--c:${col[id]}"><canvas data-th="${id}"></canvas><div><h4>${esc(t("g_" + id))}</h4><p>${esc(t("g_" + id + "_d"))}</p><span class="best">${best[id] ? t("best") + ": " + best[id] : ""}</span></div><span class="go">▶</span></button>`).join("");
  $$("[data-th]").forEach((c) => thumb(c.dataset.th, c));
  $("#boostList").innerHTML = S.boosts.length ? S.boosts.map((b) => `<div class="boost"><span>${esc(t("g_" + b.source))} · <b class="cy">+${fmtH(b.power)}</b></span><span class="muted">${t("expiresIn", { t: dur((new Date(b.expires_at).getTime() - now()) / 1000) })}</span></div>`).join("") : `<p class="muted small">${t("noBoosts")}</p>`;
  $("#boostCap").textContent = t("boostCap", { c: fmtH(S.power.temp_cap) });
  earn.tourBrief().then((tb) => { if (!tb || view !== "arcade") return; $("#arcTour").hidden = false;
    $("#arcTourT").textContent = t("tourBanner", { p: "US$ " + Number(tb.pool_usd).toFixed(2) });
    $("#arcTourS").textContent = t("tourBannerSub", { n: fmt(tb.my_points), t: dur((new Date(tb.ends_at).getTime() - now()) / 1000) }); });
}
$("#gameList").addEventListener("click", (e) => { const b = e.target.closest("[data-game]"); if (b) playGame(b.dataset.game); });
$("#bRefill").addEventListener("click", async () => {
  if (S.gems < S.energy.refill_gems) { go("gems"); return; }
  try { setS(await api("/juegos/mining/energy/refill", { method: "POST" })); sfx.buy(); renderArcade(); } catch (e) { toast(e.message); }
});
async function playGame(id) {
  initAudio();
  if (S.energy.now <= 0) { toast(t("noEnergy"), 3500); return; }
  let r; try { r = await api("/juegos/mining/mg/start", { method: "POST", body: { game: id } }); } catch (e) { toast(e.message); return; }
  S.energy.now = r.energy; renderChips();
  $("#mg").hidden = false; $("#mgScore").textContent = "0"; $("#mgInfo").textContent = ""; playMusic("arcade");
  const G = GAMES[id]; const g = new G($("#mgCv"), { onScore: (s) => ($("#mgScore").textContent = s), onInfo: (s) => ($("#mgInfo").textContent = s) }, r.seed, GT(id));
  mgRun = g; tgBack();
  const res = await g.run(); mgRun = null; tgBack();
  $("#mg").hidden = true; playMusic("base");
  const best = JSON.parse(localStorage.getItem(bestKey) || "{}"); if (res.score > (best[id] || 0)) { best[id] = res.score; localStorage.setItem(bestKey, JSON.stringify(best)); }
  let out; try { out = await api("/juegos/mining/mg/finish", { method: "POST", body: { run_id: r.run_id, score: res.score } }); setS(out.state); }
  catch (e) { toast(e.message); if (view === "arcade") renderArcade(); return; }
  showResult(id, out);
}
$("#mgQuit").addEventListener("click", () => mgRun && mgRun.quit());
function showResult(id, o) {
  $("#rTitle").textContent = o.power > 0 ? t("resultTitle") : t("resultZero");
  $("#rPower").textContent = o.power > 0 ? "⚡ " + t("powerGot", { p: fmtH(o.power) }) : "⚡ 0";
  const rows = [[t("score"), fmt(o.score)], [t("quality"), Math.round(o.quality * 100) + " %"], [t("seasonXp"), "+" + o.xp]];
  if (o.soles) rows.push([t("solesGot"), "☀ +" + o.soles]);
  $("#rGrid").innerHTML = rows.map(([a, b]) => `<div>${esc(a)} <b>${esc(b)}</b></div>`).join("");
  const notes = []; if (o.capped) notes.push(t("capped")); if (o.pass_level_up) notes.push(t("passUp"));
  $("#rNote").hidden = !notes.length; $("#rNote").textContent = notes.join(" ");
  $("#rAgain").textContent = t("playAgain"); $("#rAgain").disabled = S.energy.now <= 0;
  $("#rAgain").onclick = () => { closeResult(); playGame(id); };
  $("#rBack").onclick = () => { closeResult(); go("base"); };
  clearAd($("#adResult")); if (adsOn()) mountBanner($("#adResult"), "rect", t("ad"));   // entre actividades, nunca durante el juego
  $("#m-result").hidden = false; o.power > 0 ? sfx.win() : sfx.over();
  // Telegram: interstitial Adsgram tras el resultado del minijuego (tope 1 cada 3 min; sin premio; nada si tiene «Sin anuncios»)
  setTimeout(() => agInterstitial("block-barons", !!(S && S.ads !== false), { still: () => !$("#m-result").hidden && !mgRun, pause: (p) => suspend(p) }), 900);
}
function closeResult() { $("#m-result").hidden = true; clearAd($("#adResult")); }

/* ---------------- TIENDA ---------------- */
function curBtn(cur, cost) { return cur === "gems" ? ["gembtn", "◆ " + fmt(cost)] : cur === "soles" ? ["solbtn", "☀ " + fmt(cost)] : ["coinbtn", "● " + fmt(cost)]; }
function canPay(cur, cost) { return cur === "gems" ? S.gems >= cost : cur === "soles" ? S.soles >= cost : S.coins >= cost; }
function renderShop() {
  const ev = S.event.active; $("#tabEvent").hidden = !ev; if (!ev && shopTab === "event") shopTab = "miners";
  $$("#shopTabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === shopTab));
  $("#shopIntro").textContent = t("shopIntro_" + shopTab, { b: CAT.base_plugs || 6, c: CAT.equip_cap || 32 }); $("#shopIntro").hidden = shopTab === "premium";
  const inv = S.inv, cnt = {}; inv.miners.forEach((m) => (cnt[m.m] = (cnt[m.m] || 0) + 1));
  const cards = [];
  const card = (o) => cards.push(`<div class="card ${o.prem ? "prem" : ""} ${o.ev ? "ev" : ""} ${o.big ? "big" : ""} ${o.rar ? "rar-" + o.rar : ""}">${o.tier ? `<span class="tier t${o.tier}">${["", "S", "M", "L", "XL"][o.tier]}</span>` : ""}${o.prem ? `<span class="badge">${t("premium")}</span>` : o.ev ? `<span class="badge">${t("eventTag")}</span>` : ""}
    <div class="ic">${o.img}</div>${o.rar ? `<span class="rar r-${o.rar}">${t("rar_" + o.rar)}</span>` : ""}<h4>${esc(o.name)}</h4><div class="st">${o.stat}</div>${o.sub ? `<p>${o.sub}</p>` : ""}${o.action}</div>`);
  const buyBtn = (item, cur, cost) => { const [cls, lbl] = curBtn(cur, cost); return `<button class="btn ${cls}" data-buy="${item}" data-cur="${cur}" data-cost="${cost}">${t("buy")} · ${lbl}</button>`; };
  const evOnly = shopTab === "event";
  const jcd = (p) => `<span class="jcd">${t("perDay", { c: fmt(estDay(p)) })}<small>${t("perDayNote")}</small></span>`;
  const cooled = new Set(inv.cooling || []), plugs = inv.plugs || {}, furnOwn = new Set(inv.racks.filter((r) => r.f).map((r) => r.r));
  const coolCard = ([id, c], prem) => card({ prem: c.premium, img: `<img src="${coolIcon(id)}" alt="" style="width:90px;height:66px">`, name: nm(c), stat: t("bonus", { b: c.bonus }), sub: jcd(pctPower(c.bonus)),
    action: cooled.has(id) ? `<button class="btn" disabled>${t("have")}</button>` : buyBtn("cool:" + id, c.cur, c.cost) });
  const plugCard = ([id, c]) => { const n = +plugs[id] || 0; card({ prem: c.premium, img: `<img src="${plugIcon(id)}" alt="" style="width:90px;height:66px">`, name: nm(c), stat: t("plugsTxt", { n: c.plugs }) + (c.bonus ? " · " + t("bonus", { b: c.bonus }) : ""),
    sub: `${t("maxN", { n: c.max })}${n ? ` · <span class="own">${t("ownN", { n })}</span>` : ""}${c.bonus ? jcd(pctPower(c.bonus)) : ""}`, action: n >= c.max ? `<button class="btn" disabled>${t("have")}</button>` : buyBtn("plug:" + id, c.cur, c.cost) }); };
  const furnCard = ([id, c]) => card({ prem: c.premium, img: `<img src="${furnIcon(id)}" alt="" style="width:100px;height:72px">`, name: nm(c), stat: t("slotsHold", { n: c.slots }) + (c.bonus ? " · " + t("bonus", { b: c.bonus }) : ""),
    action: furnOwn.has(id) ? `<button class="btn" disabled>${t("have")}</button>` : buyBtn("furn:" + id, c.cur, c.cost) });
  if (shopTab === "power") Object.entries(CAT.power || {}).filter(([, c]) => !c.premium).forEach(plugCard);
  if (shopTab === "cooling") Object.entries(CAT.cooling || {}).filter(([, c]) => !c.premium).forEach((e) => coolCard(e));
  if (shopTab === "furniture") Object.entries(CAT.furniture || {}).filter(([, c]) => !c.premium).forEach(furnCard);
  if (shopTab === "premium") {
    const sec = (h, p) => cards.push(`<div class="psec"><h3>${h}</h3>${p ? `<p>${p}</p>` : ""}</div>`);
    cards.push(`<div class="phero"><h3>★ PREMIUM</h3><p>${t("shopIntro_premium")}</p></div>`);
    const tierOf = (cost) => cost >= 900 ? 4 : cost >= 280 ? 3 : cost >= 90 ? 2 : 1, tierLbl = ["", "S", "M", "L", "XL"];
    const thCard = ([id, c]) => { const tr = tierOf(c.cost); card({ prem: true, big: tr >= 3, tier: tr, img: `<img src="${premIcon("th", c.days ? tr : 4)}" alt="" style="width:80px;height:58px">`, name: nm(c),
      stat: "⚡ +" + fmtH(c.power) + " · " + (c.days ? t("daysTag", { d: c.days }) : t("permTag")), sub: jcd(c.power), action: buyBtn("hash:" + id, c.cur, c.cost) }); };
    sec(t("secTh"), t("secThPerm")); Object.entries(CAT.hash_packs || {}).filter(([, c]) => !c.days).forEach(thCard);
    sec("⏱ " + (L() === "en" ? "Power Packs · 7 / 30 days" : "Paquetes de Poder · 7 / 30 días"), t("secThP")); Object.entries(CAT.hash_packs || {}).filter(([, c]) => c.days).forEach(thCard);
    const pu = S.power_until ? (new Date(S.power_until).getTime() - now()) / 1000 : 0;
    sec(t("secElec"), (pu > 0 ? `<b class="gr">${t("elecOn", { t: dur(pu) })}</b> · ` : "") + t("secElecP", { d: CAT.electricity_max_days || 60 }));
    Object.entries(CAT.electricity || {}).forEach(([id, c], i) => card({ prem: true, tier: i + 1, img: `<img src="${premIcon("elec", c.days)}" alt="" style="width:80px;height:58px">`, name: nm(c),
      stat: "🔌 " + t("daysTag", { d: c.days }), sub: `<span class="jcd">${t("elecKeep", { c: fmt(estDay("now")) })}<small>${t("perDayNote")}</small></span>`, action: buyBtn("elec:" + id, c.cur, c.cost) }));
    sec(t("secBat"), t("secBatP")); const bats = new Set(inv.bats || []);
    Object.entries(CAT.batteries || {}).forEach(([id, c], i) => card({ prem: true, tier: i + 1, img: `<img src="${premIcon("bat", i + 1)}" alt="" style="width:80px;height:58px">`, name: nm(c),
      stat: "🔋 " + t("energyPlus", { n: c.energy }), sub: `<span class="jcd">${t("batGames", { n: c.energy })}<small>≈ +${fmtH(c.energy * (CAT.leagues[S.league.i].mg_base || 0) * 0.6)} · 24 h</small></span>`,
      action: bats.has(id) ? `<button class="btn" disabled>${t("have")}</button>` : buyBtn("bat:" + id, c.cur, c.cost) }));
    sec(t("secAcc"), t("secAccP"));
    Object.entries(CAT.cooling || {}).filter(([, c]) => c.premium).forEach((e) => coolCard(e));
    Object.entries(CAT.power || {}).filter(([, c]) => c.premium).forEach(plugCard);
    Object.entries(CAT.furniture || {}).filter(([, c]) => c.premium).forEach(furnCard);
    Object.entries(CAT.racks).filter(([, r]) => r.premium).forEach(([id, r]) => card({ prem: true, img: `<img src="${rackIcon(id)}" alt="" style="width:66px;height:72px">`, name: nm(r), stat: t("slots", { n: r.slots }) + " · " + t("bonus", { b: r.bonus }), action: buyBtn("rack:" + id, r.cur, r.cost) }));
    sec(t("secNoAds"), "");
    const na = S.no_ads || (ME && ME.no_ads);
    cards.push(`<div class="noads"><b style="font-size:30px">🚫</b><div><b>${t("noAdsTitle")}</b><p>${t("noAdsTxt")}</p></div>${na || S.ads === false ? `<button class="btn" disabled>${t("noAdsOwned")}</button>` : `<button class="btn gembtn" data-noads="1">◆ ${fmt(CAT.noads_gems || 300)}</button>`}</div>`);
  }
  if (shopTab === "miners" || evOnly) Object.entries(CAT.miners).filter(([, m]) => (evOnly ? m.event : !m.event)).sort((a, b) => a[1].power - b[1].power).forEach(([id, m]) =>
    card({ prem: m.premium, ev: m.event, rar: m.rarity || RARITY[rarityOf(id)], img: `<canvas class="mcv" data-m="${id}" width="26" height="24" aria-label="${esc(nm(m))}"></canvas>`, name: nm(m), stat: "⚡ " + fmtH(m.power), sub: cnt[id] ? `<span class="own">${t("owned", { n: cnt[id] })}</span>` : "",
      action: m.cur === "pass" ? `<button class="btn" disabled>${t("fromPass")}</button>` : buyBtn(id, m.cur, m.cost) }));
  if (shopTab === "racks" || evOnly) Object.entries(CAT.racks).filter(([, r]) => (evOnly ? r.event : !r.event)).forEach(([id, r]) =>
    card({ prem: r.premium, ev: r.event, img: `<img src="${rackIcon(id)}" alt="" style="width:66px;height:72px">`, name: nm(r), stat: t("slots", { n: r.slots }) + (r.bonus ? " · " + t("bonus", { b: r.bonus }) : ""), action: buyBtn("rack:" + id, r.cur, r.cost) }));
  if (shopTab === "decor" || evOnly) Object.entries(CAT.decor).filter(([, d]) => (evOnly ? d.event : !d.event)).forEach(([id, d]) => {
    const own = inv.decor.includes(id);
    card({ prem: d.premium, ev: d.event, img: `<img src="${decorIcon(id)}" alt="" style="width:auto;height:64px">`, name: nm(d), stat: t("bonus", { b: d.bonus }), sub: t("spot_" + d.spot),
      action: own ? `<button class="btn" disabled>${t("have")}</button>` : d.cur === "pass" ? `<button class="btn" disabled>${t("fromPass")}</button>` : buyBtn("decor:" + id, d.cur, d.cost) }); });
  if (shopTab === "skins" || evOnly) Object.entries(CAT.skins).filter(([, s]) => (evOnly ? s.event : !s.event)).forEach(([id, s]) => {
    const own = inv.skins.includes(id), using = inv.skin === id;
    card({ prem: s.premium, ev: s.event, img: `<img src="${skinIcon(id)}" alt="" style="width:120px;height:67px">`, name: nm(s), stat: "",
      action: using ? `<button class="btn" disabled>${t("using")}</button>` : own ? `<button class="btn" data-useskin="${id}">${t("use")}</button>` : s.cur === "pass" ? `<button class="btn" disabled>${t("fromPass")}</button>` : buyBtn("skin:" + id, s.cur, s.cost) }); });
  if (shopTab === "room") {
    CAT.room_levels.forEach((lv, i) => { if (i === 0) return; const done = S.inv.room >= i, next = S.inv.room + 1 === i;
      card({ prem: lv.cur === "gems", img: `<b style="font-size:38px">🏠</b>`, name: t("roomLv", { n: i + 1 }), stat: t("rackSpots", { n: lv.spots }),
        action: done ? `<button class="btn" disabled>${t("have")}</button>` : next ? buyBtn("room", lv.cur, lv.cost) : `<button class="btn" disabled>🔒</button>` }); });
  }
  $("#shopList").innerHTML = cards.join("");
}
/* Mineros vivos en la tienda: cada tarjeta dibuja su minero animado (ventilador, LEDs, brillo, aura por rareza). */
function shopAnim() {
  if (view === "shop" && !document.hidden) {
    const fr = Math.floor(performance.now() / 180);
    document.querySelectorAll("#shopList canvas.mcv").forEach((c, i) => { const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); drawMiner(g, c.dataset.m, 5, 8, fr, i * 3); });
  }
  requestAnimationFrame(shopAnim);
}
requestAnimationFrame(shopAnim);
$("#shopTabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (!b) return; shopTab = b.dataset.tab; sfx.tab(); renderShop(); });
/* Estimado de JC por día que sumaría "p" de poder en la liga actual (los bloques son cada 10 min). p = 0: lo que minás hoy. */
function leagueTotal() { const lb = (S.league_blocks || [])[0]; if (lb && lb.total) return lb.total; const r = S.recent[0]; if (r && r.s) return r.p / r.s; return Math.max(S.power.total * 4, S.league.min * 3, 5000); }
function estDay(p) {
  const P = S.power.total, T = Math.max(leagueTotal(), P), R = S.league.reward, n = CAT.blocks_per_day || 144;
  if (p === "now") return Math.round(n * R * P / Math.max(1, T));
  if (!p) return 0;
  return Math.max(0, Math.round(n * R * ((P + p) / (T + p) - P / Math.max(1, T))));
}
function pctPower(pct) { const room = Math.max(0, (CAT.equip_cap || 32) - (S.power.cool_pct || 0)); return Math.round((S.power.miners || 0) * Math.min(pct, room) / 100); }
$("#shopList").addEventListener("click", async (e) => {
  const na = e.target.closest("[data-noads]");
  if (na) { const g = CAT.noads_gems || 300; if (S.gems < g) { toast(t("notEnough")); go("gems"); return; } if (!confirm(t("noAdsConfirm", { g }))) return; na.disabled = true;
    try { ME = await api("/juegos/noads?game=block-barons", { method: "POST" }); localStorage.setItem("nn.me", JSON.stringify(ME)); await loadState(); sfx.buy(); toast(t("noAdsOk")); placeAds("shop"); renderShop(); } catch (ex) { toast(ex.message); na.disabled = false; } return; }
  const u = e.target.closest("[data-useskin]"); if (u) { try { setS(await api("/juegos/mining/room", { method: "POST", body: { action: "skin", item: u.dataset.useskin } })); sfx.place(); renderShop(); } catch (ex) { toast(ex.message); } return; }
  const b = e.target.closest("[data-buy]"); if (!b) return;
  const cur = b.dataset.cur, cost = +b.dataset.cost;
  if (!canPay(cur, cost)) { if (cur === "gems") { toast(t("notEnough")); go("gems"); } else toast(t("notEnough")); return; }
  b.disabled = true;
  try { const before = S.power.plugs ? S.power.plugs.used : 0; setS(await api("/juegos/mining/buy", { method: "POST", body: { item: b.dataset.buy } })); sfx.buy(); vibrate(20);
    const isMiner = !!CAT.miners[b.dataset.buy]; toast(isMiner && S.power.plugs && S.power.plugs.used === before && S.power.plugs.used >= S.power.plugs.cap ? t("noPlugs") : t("buyOk"), isMiner ? 4200 : 2600); renderShop(); }
  catch (ex) { toast(ex.message); b.disabled = false; }
});

/* ---------------- LIGA ---------------- */
async function renderLeague() {
  $$("#lgTabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === lgTab));
  const box = $("#lgBody");
  if (lgTab === "ladder") {
    box.innerHTML = `<p class="muted small">${t("ladderIntro")}</p><div class="ladder">${CAT.leagues.slice().reverse().map((lg) => `<div class="lad ${lg.i === S.league.i ? "cur" : ""}" style="--c:${LCOL[lg.i]}"><div class="md">${lg.i + 1}</div><div><b>${esc(nm(lg))}</b><small>${t("minPower", { p: fmtH(lg.min) })} · ${t("perBlock", { r: fmt(lg.reward) })}${lg.promo_gems ? " · ◆ " + lg.promo_gems : ""}</small></div></div>`).join("")}</div>`;
    return;
  }
  box.innerHTML = `<p class="muted">…</p>`;
  let d; try { d = await api("/juegos/mining/leaderboard"); } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
  if (lgTab === "now") {
    const mx = Math.max(...d.members.map((m) => m.share), 0.01);
    box.innerHTML = `<div class="panel"><h3>${t("league")} ${esc(nm(CAT.leagues[d.league]))}</h3><p class="muted small">${t("lgNowIntro", { r: fmt(d.reward) })}</p>` +
      d.members.map((m, i) => `<div class="lgrow ${m.me ? "me" : ""}"><span class="n">${i + 1}</span><span class="nm">${m.me ? "★ " : ""}${esc(m.name)}${m.me ? " (" + t("you") + ")" : ""}</span><span class="sh"><u style="width:${(m.share / mx * 100).toFixed(1)}%"></u></span><b>${fmtH(m.power)}</b></div>`).join("") + `</div>`;
  } else {
    const left = (new Date(d.ends_at).getTime() - now()) / 1000;
    box.innerHTML = `<div class="panel"><h3>${t("lgWeek")}</h3><p class="muted small">${t("lgWeekIntro", { t: dur(left) })}</p>` +
      (d.top.length ? d.top.map((r) => `<div class="lgrow ${r.me ? "me" : ""}"><span class="n">${r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}</span><span class="nm">${esc(r.name)}</span><b>${fmt(r.coins)} JC</b><b class="cy">${r.prize ? t("prize", { g: r.prize }) : ""}</b></div>`).join("") : `<p class="muted small">${t("noRank")}</p>`) +
      `<p class="small"><b>${d.my_rank ? t("myRank", { r: d.my_rank, c: fmt(d.my_mined) }) : t("noRank")}</b></p></div>`;
  }
}
$("#lgTabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (!b) return; lgTab = b.dataset.tab; sfx.tab(); renderLeague(); });

/* ---------------- MÁS / PASE / EVENTO / COLECCIONES ---------------- */
function passClaimable() {
  if (!S || !CAT) return 0; const lv = S.pass.level, c = S.pass.claimed || { f: [], p: [] }; let n = 0;
  for (let i = 1; i <= lv; i++) { if (!c.f.includes(i)) n++; if (S.pass.premium && !c.p.includes(i)) n++; } return n;
}
function renderMore() {
  const n = passClaimable(); $("#miPass").textContent = `${t("passLevel", { n: S.pass.level, m: CAT.pass.levels })}${n ? " · " + n + " 🎁" : ""}`;
  $("#miEvent").textContent = S.event.active ? t("evEnds", { t: dur((new Date(S.event.ends_at).getTime() - now()) / 1000) }) : "";
  $("#miSets").textContent = `${S.power.sets.length}/${Object.keys(CAT.sets).length}`;
  $("#miAcc").textContent = S.guest ? t("guestShort") : S.email;
}
function rewardIcon(r) {
  if (r.miner) return `<img src="${minerIcon(r.miner)}" alt="">`; if (r.rack) return `<img src="${rackIcon(r.rack)}" alt="" style="width:28px;height:30px">`;
  if (r.decor) return `<img src="${decorIcon(r.decor)}" alt="" style="width:auto;height:30px">`; if (r.skin) return `<img src="${skinIcon(r.skin)}" alt="" style="width:48px;height:27px">`;
  return "";
}
function renderPass() {
  const P = S.pass, cp = CAT.pass, xpIn = P.xp - P.level * cp.xp;
  $("#passSeason").textContent = t("passSeason", { t: dur((new Date(S.event.ends_at).getTime() - now()) / 1000) });
  $("#passLv").textContent = t("passLevel", { n: P.level, m: cp.levels });
  $("#passBar").style.width = (P.level >= cp.levels ? 100 : Math.max(2, xpIn / cp.xp * 100)) + "%";
  $("#passXp").textContent = P.level >= cp.levels ? "MAX" : `${fmt(xpIn)} / ${fmt(cp.xp)} XP`;
  const pb = $("#bPassPrem"); pb.textContent = P.premium ? t("passPremOn") : t("passPrem", { g: cp.premium_gems }); pb.disabled = P.premium || !S.event.active;
  $(".passhead + p").textContent = t("passHow", { x: cp.xp });
  const c = P.claimed || { f: [], p: [] };
  $("#passList").innerHTML = `<div class="prow"><span></span><small class="muted">${t("free")}</small><small class="muted">◆ ${t("premiumTrack")}</small></div>` +
    cp.free.map((fr, i) => { const lv = i + 1, got = lv <= P.level, pr = cp.premium[i];
      const cell = (r, track, done, prem) => `<div class="rw ${prem ? "prem" : ""} ${done ? "done" : ""} ${!got ? "lock" : ""}">${rewardIcon(r)}<span>${esc(rewardTxt(r))}</span>${done ? `<span class="ok">✓</span>` : got && (!prem || P.premium) ? `<button class="btn small primary" data-claim="${lv}" data-track="${track}">${t("claim")}</button>` : `<span>🔒</span>`}</div>`;
      return `<div class="prow ${got ? "got" : ""}"><div class="lv">${lv}</div>${cell(fr, "free", c.f.includes(lv), false)}${cell(pr, "premium", c.p.includes(lv), true)}</div>`; }).join("");
}
$("#passList").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-claim]"); if (!b) return; b.disabled = true;
  try { const r = await api("/juegos/mining/pass/claim", { method: "POST", body: { level: +b.dataset.claim, track: b.dataset.track } }); setS(r.state); sfx.buy(); toast("🎁 " + rewardTxt(r.reward)); renderPass(); }
  catch (ex) { toast(ex.message); b.disabled = false; }
});
$("#bPassPrem").addEventListener("click", async () => {
  if (S.gems < CAT.pass.premium_gems) { toast(t("notEnough")); go("gems"); return; }
  try { setS(await api("/juegos/mining/pass/premium", { method: "POST" })); sfx.promo(); renderPass(); } catch (e) { toast(e.message); }
});
function drawEventArt() {
  const c = $("#evArt"), g = c.getContext("2d"), w = 320, h = 120; g.imageSmoothingEnabled = false;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#5a1a78"); gr.addColorStop(0.45, "#ff4f8b"); gr.addColorStop(0.75, "#ff9a3c"); gr.addColorStop(1, "#ffd447"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff08a"; g.beginPath(); g.arc(230, 78, 30, 0, 7); g.fill(); for (let i = 0; i < 6; i++) { g.fillStyle = "#ff9a3c"; g.fillRect(196, 70 + i * 6, 68, 2); }
  g.fillStyle = "#2f6bd6"; g.fillRect(0, 92, w, 28); for (let i = 0; i < 30; i++) { g.fillStyle = "#a8e0ff"; g.fillRect((i * 37) % w, 96 + (i % 4) * 6, 10, 1); }
  [[40, 1], [288, -1]].forEach(([x, d]) => { g.fillStyle = "#3a1a10"; for (let k = 0; k < 10; k++) g.fillRect(x + k * d, 90 - k * 6, 5, 7); g.fillStyle = "#1f4a1a"; for (let k = -3; k <= 3; k++) g.fillRect(x + 10 * d + k * 9, 30 + Math.abs(k) * 4, 12, 4); });
  ["coco", "ola", "solar"].forEach((id, i) => { g.save(); g.translate(104 + i * 38, 14); g.scale(2, 2); drawMiner(g, id, 0, 0, 1, i); g.restore(); });
}
function renderEvent() {
  drawEventArt();
  $("#evEnds").textContent = S.event.active ? t("evEnds", { t: dur((new Date(S.event.ends_at).getTime() - now()) / 1000) }) : t("eventOver");
  $("#bEvShop").hidden = !S.event.active;
}
$("#bEvShop").addEventListener("click", () => { shopTab = "event"; go("shop"); });
function renderSets() {
  $("#v-sets .scroll > p").textContent = t("setsIntro", { c: CAT.bonus_cap });
  const placed = new Set(); const byU = {}; S.inv.miners.forEach((m) => (byU[m.u] = m.m));
  S.inv.racks.filter((r) => r.on).forEach((r) => r.s.forEach((u) => u != null && byU[u] && placed.add(byU[u])));
  $("#setList").innerHTML = Object.entries(CAT.sets).map(([id, s]) => { const done = S.power.sets.includes(id);
    return `<div class="panel" style="${done ? "border-color:var(--gr)" : ""}"><h3>${esc(nm(s))}</h3><p class="small ${done ? "gr" : "muted"}" style="margin:-4px 0 8px">${done ? t("setDone", { b: s.bonus }) : t("setTodo", { b: s.bonus })}</p><div class="set">${s.miners.map((m) => `<img src="${minerIcon(m)}" class="${placed.has(m) ? "" : "no"}" title="${esc(nm(CAT.miners[m]))}" alt="">`).join("")}</div></div>`; }).join("");
  $("#medalList").innerHTML = S.medals.length ? S.medals.slice().reverse().map((m) => `<span class="medal">${m.r <= 3 ? ["🥇", "🥈", "🥉"][m.r - 1] : "🏅"} ${t("medal", { w: esc(m.w), r: m.r })}</span>`).join("") : `<p class="muted small">${t("noMedals")}</p>`;
}

/* ---------------- GEMAS (packs USDT Binance, manual; mismo flujo que NEON NOVA) ---------------- */
async function renderGems() {
  await loadMe();
  $("#step2").textContent = t("step2", { id: CAT.binance_id });
  const first = !(ME && ME.payer);
  $("#packList").innerHTML = CAT.packs.map((p, i) => { const bonus = first ? Math.floor(p.gems * CAT.first_pack_bonus) : 0;
    return `<button class="pack ${p.id === pack ? "on" : ""} ${p.tag ? "tag-" + p.tag : ""}" data-pack="${p.id}">${p.tag ? `<span class="tagb">${t("tag_" + p.tag)}</span>` : ""}<div class="g">${fmt(p.gems)}</div><div class="x">${p.extra_pct ? t("extraPct", { p: p.extra_pct }) : "&nbsp;"}</div><div class="bonus">${bonus ? `+${fmt(bonus)} (1ª)` : "&nbsp;"}</div><div class="p">${p.usdt} USDT</div><span class="buyb">${p.id === pack ? "✓ " : ""}${t("buy")}</span></button>`; }).join("");
  const p = CAT.packs.find((x) => x.id === pack) || CAT.packs[0];
  $("#binId").textContent = CAT.binance_id; $("#payAmount").innerHTML = `${t("exactAmount")}: <b>${p.usdt} USDT</b> → ◆ ${fmt(p.gems)}`;
  const guest = !ME || ME.guest; $("#gemsLinkNote").hidden = !guest; $("#orderForm").hidden = guest;
  if (focusPay) { focusPay = false; const el = guest ? $("#gemsLinkNote") : $("#payBox");
    setTimeout(() => { el.scrollIntoView({ behavior: "smooth", block: guest ? "center" : "start" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
      if (!guest && matchMedia("(pointer:fine)").matches) $("#orderId").focus({ preventScroll: true }); }, 60); }
  const orders = (ME && ME.orders) || [];
  $("#orderList").innerHTML = orders.length ? orders.map((o) => `<div class="ord"><span>${esc(o.created_at ? o.created_at.slice(0, 10) : "")} · ${esc(o.amount)} USDT · ◆ ${fmt(o.gems + (o.bonus_gems || 0))}<br><small class="muted">#${esc(o.binance_order_id)}</small>${o.note ? `<br><small>${esc(o.note)}</small>` : ""}</span><span class="s s-${esc(o.status)}">${t("st_" + o.status)}</span></div>`).join("") : `<p class="muted small">${t("noOrders")}</p>`;
}
$("#packList").addEventListener("click", (e) => { const b = e.target.closest("[data-pack]"); if (!b) return; pack = b.dataset.pack; sfx.click(); focusPay = true; buyFlow = true; renderGems(); });   // tocar un pack = ir directo a pagar (o a guardar la cuenta si es invitado)
$("#copyBin").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("#binId").textContent); toast(t("copied")); } catch { toast($("#binId").textContent); } });
$("#orderForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#orderErr").textContent = "";
  try { await api("/juegos/orders", { method: "POST", body: { pack, binance_order_id: $("#orderId").value.trim(), game: "block-barons" } }); $("#orderId").value = ""; toast(t("orderSent"), 4000); renderGems(); }
  catch (ex) { $("#orderErr").textContent = ex.message; }
});

/* ---------------- CUENTA (común a JC Juegos) ---------------- */
function renderAccount() {
  const guest = S.guest;
  $("#accInfo").innerHTML = guest ? `<b>${t("guest")}</b><p class="muted small">${t("guestWarn")}</p>` : `<b>${esc(t("loggedAs", { e: S.email }))}</b><p class="muted small">◆ ${fmt(S.gems)} · ● ${fmt(S.coins)} JC · ${esc(nm(S.league))}</p>`;
  $("#linkForm").hidden = !guest; $("#loginWarn").hidden = !guest; $("#bLogout").hidden = guest; $("#nick").value = S.nick || "";
}
$("#linkForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#linkErr").textContent = "";
  try { const r = await api("/juegos/auth/link", { method: "POST", body: { email: $("#lEmail").value.trim(), password: $("#lPass").value, accept_terms: $("#lTerms").checked } });
    localStorage.setItem(TOKEN, r.token); $("#lPass").value = ""; await loadState(); toast(t("buyOk")); renderAccount(); if (buyFlow) { buyFlow = false; focusPay = true; go("gems"); } }
  catch (ex) { $("#linkErr").textContent = ex.message; }
});
$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#loginErr").textContent = "";
  try { const r = await api("/juegos/auth/login", { method: "POST", auth: false, body: { email: $("#iEmail").value.trim(), password: $("#iPass").value } });
    localStorage.setItem(TOKEN, r.token); $("#iPass").value = ""; await loadState(); toast(t("buyOk")); renderAccount(); if (buyFlow) { buyFlow = false; focusPay = true; go("gems"); } }
  catch (ex) { $("#loginErr").textContent = ex.message; }
});
$("#saveNick").addEventListener("click", async () => { try { await api("/juegos/me/profile", { method: "POST", body: { nick: $("#nick").value } }); await loadState(); toast(t("buyOk")); } catch (e) { toast(e.message); } });
$("#bLogout").addEventListener("click", async () => { localStorage.removeItem(TOKEN); localStorage.removeItem("nn.me"); S = null; await ensureSession(); go("base"); });
$("#bDelete").addEventListener("click", async () => {
  const c = prompt(t("deleteConfirm")); if (c !== "BORRAR") return;
  try { await api("/juegos/me/delete", { method: "POST", body: { confirm: "BORRAR" } }); localStorage.removeItem(TOKEN); localStorage.removeItem("nn.me"); toast(t("deleted")); await ensureSession(); go("base"); }
  catch (e) { toast(e.message); }
});

/* ---------------- ENCUESTAS (Survey Bingo JC; sin anuncios en esta pantalla) ---------------- */
let svMode = "signup", svTab = "wall", fpCache = null;
async function fingerprint() {   // misma huella que Survey Bingo JC (límite de cuentas por dispositivo)
  if (fpCache) return fpCache;
  const parts = [navigator.userAgent, navigator.language, navigator.platform, screen.width + "x" + screen.height, screen.colorDepth, window.devicePixelRatio,
    Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.hardwareConcurrency, navigator.deviceMemory || "", navigator.maxTouchPoints || 0];
  try { const c = document.createElement("canvas"); c.width = 220; c.height = 40; const x = c.getContext("2d"); x.textBaseline = "top"; x.font = "16px Arial"; x.fillStyle = "#f60";
    x.fillRect(0, 0, 100, 20); x.fillStyle = "#069"; x.fillText("SurveyBingoJC ✓ 75", 2, 12); parts.push(c.toDataURL()); } catch { /* sin canvas */ }
  try { const gl = document.createElement("canvas").getContext("webgl"); const d = gl && gl.getExtension("WEBGL_debug_renderer_info"); if (d) parts.push(gl.getParameter(d.UNMASKED_VENDOR_WEBGL), gl.getParameter(d.UNMASKED_RENDERER_WEBGL)); } catch { /* sin webgl */ }
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("|")));
  return (fpCache = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""));
}
async function sbj(path, { method = "GET", body } = {}) {
  const h = { "Content-Type": "application/json" }, tok = localStorage.getItem(SBJ); if (tok) h.Authorization = "Bearer " + tok;
  let r; try { r = await fetch(API_BASE + "/surveybingo" + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Error(t("offline")); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (r.status === 401 && tok && !path.startsWith("/login")) localStorage.removeItem(SBJ); throw Object.assign(new Error(typeof d.detail === "string" ? d.detail : t("err")), { status: r.status }); }
  return d;
}
function svAuthMode(m) { svMode = m; $("#svAuthTitle").textContent = m === "signup" ? t("svSignup") : t("svLogin"); $("#svSubmit").textContent = m === "signup" ? t("svSignup") : t("login");
  $("#svSwitch").textContent = m === "signup" ? t("svToLogin") : t("svToSignup"); $("#svSignupExtra").hidden = m !== "signup"; }
async function renderSurveys() {
  const tok = localStorage.getItem(SBJ); $("#svAuth").hidden = !!tok; $("#svIn").hidden = !tok;
  if (!tok) { svAuthMode(svMode); if (S.email && !$("#svEmail").value) $("#svEmail").value = S.email; return; }
  try {
    const s = await sbj("/me"); $("#svCoins").textContent = fmt(s.coins); $("#svUsd").textContent = ` ≈ US$ ${Number(s.usd).toFixed(2)}`;
    const minC = Math.round(s.min_withdraw_usd * s.coins_per_usd); $("#svMin").textContent = t("svMinTxt", { m: fmt(minC), u: s.min_withdraw_usd }); $("#svAmt").min = minC; if (!$("#svAmt").value) $("#svAmt").value = Math.max(minC, s.coins);
    let linked = false; try { const me = await api("/juegos/me"); linked = me.surveys && me.surveys.linked; if (!linked) { const r = await api("/juegos/surveys/link", { method: "POST", body: { sbj_token: tok } }); linked = r.surveys && r.surveys.linked; } } catch { /* vinculada a otro jugador */ }
    $("#svLinkNote").textContent = linked ? t("svLinked") : "";
    $("#svWall").hidden = svTab !== "wall"; $("#svWalletBox").hidden = svTab !== "wallet";
    $("#svTabWall").classList.toggle("primary", svTab === "wall"); $("#svTabWallet").classList.toggle("primary", svTab === "wallet");
    if (svTab === "wall" && !$("#svFrame").src) { const w = (await sbj("/walls")).walls.find((x) => x.id === "cpx" && x.enabled); if (w) $("#svFrame").src = w.url; }
    if (svTab === "wallet") { const hs = await sbj("/history");
      $("#svHist").innerHTML = hs.withdrawals.length ? hs.withdrawals.map((w) => `<div class="ord"><span>${esc(w.created_at.slice(0, 10))} · US$ ${esc(w.usd)} · ${esc(w.method)}<br><small class="muted">${esc(w.destination)}</small>${w.note ? `<br><small>${esc(w.note)}</small>` : ""}</span><span class="s s-${w.status === "paid" ? "approved" : esc(w.status)}">${t("st_" + w.status + (w.status === "paid" ? "" : "_w"))}</span></div>`).join("") : `<p class="muted small">${t("svNoHist")}</p>`; }
  } catch (e) { if (e.status === 401) return renderSurveys(); toast(e.message); }
}
$("#svSwitch").addEventListener("click", (e) => { e.preventDefault(); $("#svErr").textContent = ""; svAuthMode(svMode === "signup" ? "login" : "signup"); });
$("#svAuth").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#svErr").textContent = "";
  if (svMode === "signup" && !$("#sv18").checked) { $("#svErr").textContent = t("sv18Err"); return; }
  try { const device_fp = await fingerprint(), email = $("#svEmail").value.trim(), password = $("#svPass").value;
    const r = svMode === "signup" ? await sbj("/signup", { method: "POST", body: { email, password, device_fp, lang: L(), accept_terms: $("#svTerms").checked } }) : await sbj("/login", { method: "POST", body: { email, password, device_fp } });
    localStorage.setItem(SBJ, r.token); $("#svPass").value = ""; renderSurveys(); }
  catch (ex) { $("#svErr").textContent = ex.message; }
});
$("#svTabWall").addEventListener("click", () => { svTab = "wall"; renderSurveys(); });
$("#svTabWallet").addEventListener("click", () => { svTab = "wallet"; renderSurveys(); });
$("#svWd").addEventListener("submit", async (e) => {
  e.preventDefault(); $("#svWdErr").textContent = "";
  try { await sbj("/withdrawals", { method: "POST", body: { method: $("#svMethod").value, destination: $("#svDest").value.trim(), coins: parseInt($("#svAmt").value, 10), device_fp: await fingerprint() } }); toast(t("svWdOk"), 4000); $("#svDest").value = ""; renderSurveys(); }
  catch (ex) { $("#svWdErr").textContent = ex.message; }
});
$("#svLogout").addEventListener("click", async () => { localStorage.removeItem(SBJ); $("#svFrame").removeAttribute("src"); try { await api("/juegos/surveys/unlink", { method: "POST" }); } catch { /* nada */ } renderSurveys(); });

/* ---------------- AJUSTES / AYUDA ---------------- */
function renderSettings() {
  const rows = [["music", t("music")], ["sfx", t("sound")], ["vibrate", t("vibration")]];
  $("#setBox").innerHTML = rows.map(([k, l]) => `<div class="setrow"><span>${l}</span><button class="tog ${settings[k] ? "on" : ""}" data-k="${k}">${settings[k] ? "ON" : "OFF"}</button></div>`).join("") +
    `<div class="setrow"><span>${t("language")}</span><button class="tog on" data-k="lang">${L() === "en" ? "English" : "Español"}</button></div>`;
}
$("#setBox").addEventListener("click", (e) => {
  const b = e.target.closest(".tog"); if (!b) return; const k = b.dataset.k;
  if (k === "lang") { setLang(L() === "en" ? "es" : "en"); applyI18n(); api("/juegos/me/profile", { method: "POST", body: { lang: L() } }).catch(() => {}); }
  else settings[k] = !settings[k];
  localStorage.setItem(SET, JSON.stringify(settings)); applySettings(); sfx.click(); renderSettings();
});
function applySettings() { setSfx(settings.sfx); setMusic(settings.music); localStorage.setItem("bb.vib", settings.vibrate ? "1" : "0"); }
function renderHelp() { $("#faq").innerHTML = t("faq").map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("") + `<p class="muted small">${t("noCash")}</p>`; }

/* ---------------- Arranque ---------------- */
document.addEventListener("visibilitychange", () => { suspend(document.hidden); if (!document.hidden && S) loadState().then(() => view === "base" && renderBase()).catch(() => {}); });
$("#logoBtn").addEventListener("click", () => go("base"));
async function boot() {
  applyI18n(); applySettings();
  room = new Room($("#room"));
  try { await ensureSession(); }
  catch (e) { $("#v-loading p").textContent = e.message || t("offline"); setTimeout(boot, 5000); return; }
  applyI18n(); const h0 = location.hash.slice(1); go(["tour", "invite", "cash"].includes(h0) ? h0 : "base", false); renderChips();
  // ?buy=p10 (desde la tienda jcads.net/juegos): abre Gemas con ese pack elegido; si es invitado, la pantalla pide guardar la cuenta primero
  const bq = new URLSearchParams(location.search).get("buy");
  if (bq) { try { history.replaceState(null, "", location.pathname + location.hash); } catch { /* nada */ }
    if (CAT && CAT.packs.some((p) => p.id === bq)) { pack = bq; buyFlow = true; focusPay = true; go("gems"); } }
  requestAnimationFrame(roomLoop); setInterval(tickBlock, 1000); tickBlock();
  setInterval(() => { if (!document.hidden && view === "base") loadState().then(() => view === "base" && renderBase()).catch(() => {}); }, 60000);
  const unlock = () => { initAudio(); applySettings(); playMusic("base"); removeEventListener("pointerdown", unlock); removeEventListener("keydown", unlock); };
  addEventListener("pointerdown", unlock); addEventListener("keydown", unlock);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  window.__bb = { get S() { return S; }, go, room, playGame, get mg() { return mgRun; } };   // para pruebas automáticas
}
boot();
