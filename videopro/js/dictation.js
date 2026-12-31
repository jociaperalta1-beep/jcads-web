/* ============================================================
   JC VIDEO PRO — Dictado por voz (🎤 Hablar)
   Usa el reconocimiento de voz del navegador (Web Speech API, Chrome/Android).
   Cualquier botón con data-dictate="<selector del campo>" lo activa:
   tocar = empezar a escuchar, tocar otra vez = parar. El texto aparece en vivo.
   ============================================================ */

import { toast } from "./ui.js";

const LANGS_ES = ["es-PY", "es-419", "es-ES"];
let active = null; // { rec, btn, selector, base, finalText, langIdx, stopped }

export function dictationSupported() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/** HTML del botón. `big` = botón grande (para la idea del video IA). */
export function dictateButton(selector, { big = false, label = "Hablar" } = {}) {
  return `<button type="button" class="btn dictate-btn${big ? " big" : ""}" data-dictate="${selector}" aria-label="Dictar por voz" title="Dictar por voz">🎤 <span>${label}</span></button>`;
}

export function initDictation() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest?.("[data-dictate]");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (active && active.btn === btn) { stopDictation(); return; }
    startDictation(btn);
  }, true); // captura: funciona también dentro de ventanas que frenan los clics
}

function langList() {
  const ui = (document.documentElement.lang || "es").slice(0, 2);
  if (ui === "en") return ["en-US"];
  if (ui === "pt") return ["pt-BR"];
  return LANGS_ES;
}

function targetOf(selector) {
  try { return document.querySelector(selector); } catch { return null; }
}

function setBtn(btn, on) {
  if (!btn) return;
  btn.classList.toggle("recording", on);
  const span = btn.querySelector("span");
  if (span) span.textContent = on ? "Escuchando… ⏹ parar" : (btn.dataset.label || "Hablar");
}

export function startDictation(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast("Tu navegador no permite dictado; probá con Chrome", "err", 6000); return; }
  const selector = btn.dataset.dictate;
  const field = targetOf(selector);
  if (!field) return;
  stopDictation();
  if (!btn.dataset.label) btn.dataset.label = btn.querySelector("span")?.textContent || "Hablar";
  const base = field.value && !/\s$/.test(field.value) ? field.value + " " : (field.value || "");
  active = { btn, selector, base, finalText: "", langIdx: 0, stopped: false, gotResult: false };
  run(SR);
}

function run(SR) {
  const st = active;
  if (!st) return;
  const langs = langList();
  const rec = new SR();
  st.rec = rec;
  rec.lang = langs[Math.min(st.langIdx, langs.length - 1)];
  rec.interimResults = true;
  rec.continuous = true;
  rec.maxAlternatives = 1;

  rec.onstart = () => { setBtn(st.btn, true); };
  rec.onresult = (ev) => {
    st.gotResult = true;
    let interim = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) st.finalText += r[0].transcript.trim() + " ";
      else interim += r[0].transcript;
    }
    const field = targetOf(st.selector);
    if (!field) return;
    field.value = (st.base + st.finalText + interim).replace(/\s+/g, " ").trimStart();
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };
  rec.onerror = (ev) => {
    const err = ev.error;
    if ((err === "language-not-supported" || err === "bad-grammar") && st.langIdx < langs.length - 1) {
      st.langIdx++; st.retry = true; return; // onend reintenta con el siguiente idioma
    }
    if (err === "not-allowed" || err === "service-not-allowed") {
      toast("Para dictar, permití el micrófono: tocá el candado 🔒 junto a la dirección → Permisos → Micrófono → Permitir.", "err", 9000);
    } else if (err === "no-speech") {
      toast("No te escuché. Tocá 🎤 Hablar y hablá cerca del teléfono.", "", 5000);
    } else if (err === "network") {
      toast("El dictado necesita internet. Revisá tu conexión.", "err", 6000);
    } else if (err !== "aborted") {
      toast("No se pudo usar el dictado (" + err + ").", "err", 5000);
    }
    st.stopped = true;
  };
  rec.onend = () => {
    if (active !== st) return;
    if (st.retry) { st.retry = false; run(SR); return; }
    const field = targetOf(st.selector);
    if (field) {
      field.value = (st.base + st.finalText).replace(/\s+/g, " ").trim();
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setBtn(st.btn, false);
    active = null;
  };
  try { rec.start(); } catch (err) {
    toast("No se pudo iniciar el dictado: " + (err?.message || err), "err", 5000);
    setBtn(st.btn, false);
    active = null;
  }
}

export function stopDictation() {
  if (!active) return;
  const st = active;
  st.stopped = true;
  try { st.rec?.stop(); } catch { /* ignore */ }
  // si el navegador no avisa el fin, liberar igual
  setTimeout(() => { if (active === st) { setBtn(st.btn, false); active = null; } }, 1500);
}
