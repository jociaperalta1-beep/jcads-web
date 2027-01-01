/* JC Juegos — montar anuncios Adsterra (cada banner en su iframe srcdoc, sin choques de atOptions). */
import { ADS_CONFIG } from "./ads-config.js";

export function adsOn() { return !!ADS_CONFIG.enabled; }
export function rewardBreakOn() { return !!(ADS_CONFIG.enabled && ADS_CONFIG.rewardBreak); }
function frame(unit, label) {
  const f = document.createElement("iframe");
  f.width = unit.width; f.height = unit.height; f.title = label || "Anuncio";
  f.setAttribute("scrolling", "no"); f.loading = "lazy"; f.style.border = "0"; f.style.maxWidth = "100%"; f.style.display = "block"; f.style.margin = "0 auto";
  f.srcdoc = `<!doctype html><html><head><base target="_blank"></head><body style="margin:0;overflow:hidden;background:transparent">${unit.html}</body></html>`;
  return f;
}
/* size: "rect" (300x250) | "strip" (728x90 en PC, 320x50 en celular) */
export function mountBanner(slot, size = "rect", label = "Anuncio") {
  if (!slot || !ADS_CONFIG.enabled) return false;
  let unit = ADS_CONFIG.units.rect;
  if (size === "strip") unit = window.matchMedia(`(min-width:${ADS_CONFIG.desktopMinWidth}px)`).matches ? ADS_CONFIG.units.leader : ADS_CONFIG.units.mobile;
  try { slot.innerHTML = `<small class="adlbl">${label}</small>`; slot.appendChild(frame(unit, label)); slot.hidden = false; return true; }
  catch { return false; }
}
let nativeDone = false;
export function mountNative(slot, label = "Anuncio") {
  if (!slot || nativeDone || !ADS_CONFIG.enabled || !ADS_CONFIG.native) return;
  nativeDone = true; const n = ADS_CONFIG.native;
  slot.innerHTML = `<small class="adlbl">${label}</small><div id="container-${n.id}"></div>`;
  const s = document.createElement("script"); s.async = true; s.setAttribute("data-cfasync", "false"); s.src = n.src;
  slot.appendChild(s); slot.hidden = false;
}
export function clearAd(slot) { if (slot) { slot.innerHTML = ""; slot.hidden = true; } }
