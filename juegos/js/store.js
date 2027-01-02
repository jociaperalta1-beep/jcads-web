/* JC Juegos — tienda: idioma ES/EN, packs en vivo desde la API, anuncios solo para jugadores gratis. */
import { API_BASE } from "./config.js";
import { captureRef } from "./earn.js?v=1";
captureRef();   // ?ref=CODIGO de "Invitar amigos": se guarda hasta que el juego cree la cuenta
import { mountBanner, mountNative } from "./ads.js";
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
let lang = localStorage.getItem("nn.lang") || "es";
function apply() {
  document.documentElement.lang = lang;
  $$("[data-es]").forEach((el) => { el.textContent = el.dataset[lang] || el.dataset.es; });
  $("#lang").textContent = lang === "es" ? "EN" : "ES";
}
$("#lang").addEventListener("click", () => { lang = lang === "es" ? "en" : "es"; localStorage.setItem("nn.lang", lang); apply(); });
$("#copyBin").addEventListener("click", async () => {
  const v = $("#binId").textContent; try { await navigator.clipboard.writeText(v); } catch { /* nada */ }
  const t = document.createElement("div"); t.className = "toast"; t.textContent = (lang === "es" ? "Copiado: " : "Copied: ") + v; document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
});
apply();
// Packs y Binance ID desde el servidor (los precios viven allá)
fetch(API_BASE + "/juegos/catalog").then((r) => r.json()).then((c) => {
  if (!c || !c.packs) return;
  const fmt = (n) => Number(n).toLocaleString(lang === "en" ? "en-US" : "es-PY");
  const en = lang === "en", tagT = { best: en ? "★ Best value" : "★ Mejor valor", popular: en ? "🔥 Most popular" : "🔥 Más popular" };
  const usd = (u) => String(Number(u));
  $("#packs").innerHTML = c.packs.map((p) => `<a class="pack ${p.tag ? "tag-" + p.tag : ""}" href="block-barons/?buy=${encodeURIComponent(p.id)}" title="${en ? "Buy" : "Comprar"} ◆ ${fmt(p.gems)} · ${usd(p.usdt)} USDT">${p.tag ? `<span class="tagb">${tagT[p.tag] || ""}</span>` : ""}<div class="g">◆ ${fmt(p.gems)}</div><div class="x">${p.extra_pct ? `+${p.extra_pct} % ${en ? "extra" : "extra"}` : "&nbsp;"}</div><div class="b">+${fmt(Math.floor(p.gems * c.first_pack_bonus))} (1ª)</div><div class="p">${usd(p.usdt)} USDT</div><span class="buyb">${en ? "Buy" : "Comprar"}</span></a>`).join("");
  $("#binId").textContent = c.binance_id;
}).catch(() => {});
// Anuncios: a quien ya compró gemas (ads:false en su sesión del juego) no se le muestran
let ads = true; try { const me = JSON.parse(localStorage.getItem("nn.me") || "null"); if (me && me.ads === false) ads = false; } catch { /* nada */ }
if (ads) { mountBanner($("#adTop"), "strip", "Anuncio"); mountNative($("#adNative"), "Anuncio"); }
