/* ============================================================
   JC VIDEO PRO — Voz en off REAL (MP3)
   El servidor de JC ADS (/videopro/tts) convierte el texto en MP3 con voces
   neurales gratuitas de Microsoft Edge. El MP3 se guarda en la biblioteca y se
   pone como clip de AUDIO en la pista "Voz", así suena en la vista previa y
   queda grabado en el video exportado.
   ============================================================ */

import { store, uid, clamp, snapshot, addClip, createTextClip, emit, touch } from "./core.js";
import { importAudioBlob } from "./media.js";
import { API_BASE } from "./config.js";

export const VOICE_TRACK = "t-voice";
export const TTS_MAX_CHARS = 550; // el servidor acepta 600; dejamos margen
const TTS_TIMEOUT_MS = 70000;      // el servidor gratuito puede tardar ~1 min si estaba dormido

export const VOICE_OPTIONS = [
  { id: "es-MX-DaliaNeural", label: "Mujer · Español (México) — Dalia" },
  { id: "es-MX-JorgeNeural", label: "Hombre · Español (México) — Jorge" },
  { id: "es-AR-ElenaNeural", label: "Mujer · Español (Argentina) — Elena" },
  { id: "es-AR-TomasNeural", label: "Hombre · Español (Argentina) — Tomás" },
  { id: "es-PY-TaniaNeural", label: "Mujer · Español (Paraguay) — Tania" },
  { id: "es-PY-MarioNeural", label: "Hombre · Español (Paraguay) — Mario" },
  { id: "es-ES-ElviraNeural", label: "Mujer · Español (España) — Elvira" },
  { id: "es-ES-AlvaroNeural", label: "Hombre · Español (España) — Álvaro" },
  { id: "en-US-JennyNeural", label: "Mujer · Inglés (EE. UU.) — Jenny" },
  { id: "en-US-GuyNeural", label: "Hombre · Inglés (EE. UU.) — Guy" },
  { id: "pt-BR-FranciscaNeural", label: "Mujer · Portugués (Brasil) — Francisca" },
  { id: "pt-BR-AntonioNeural", label: "Hombre · Portugués (Brasil) — Antônio" },
];
export const DEFAULT_VOICE = "es-MX-DaliaNeural";

const LS_VOICE = "jcvp_voice";
export function savedVoice() {
  try {
    const v = localStorage.getItem(LS_VOICE);
    if (v && VOICE_OPTIONS.some((o) => o.id === v)) return v;
  } catch { /* ignore */ }
  return DEFAULT_VOICE;
}
export function rememberVoice(id) {
  try { if (VOICE_OPTIONS.some((o) => o.id === id)) localStorage.setItem(LS_VOICE, id); } catch { /* ignore */ }
}

export function voiceOptionsHTML(selected = savedVoice()) {
  return VOICE_OPTIONS.map((o) => `<option value="${o.id}"${o.id === selected ? " selected" : ""}>${o.label}</option>`).join("");
}

/** Despierta el servidor gratuito (Render duerme tras 15 min sin uso). */
export function warmUpTTS() {
  try { fetch(`${API_BASE}/videopro/tts/voices`, { cache: "no-store" }).catch(() => {}); } catch { /* ignore */ }
}

/** Parte un texto largo en trozos ≤ max respetando frases. */
export function splitForTTS(text, max = TTS_MAX_CHARS) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= max) return [clean];
  const sentences = clean.match(/[^.!?¡¿…]+[.!?…]*\s*/g) || [clean];
  const out = [];
  let cur = "";
  for (let s of sentences) {
    s = s.trim();
    while (s.length > max) { // frase gigante: cortar por palabras
      const cut = s.lastIndexOf(" ", max) > 40 ? s.lastIndexOf(" ", max) : max;
      if (cur) { out.push(cur); cur = ""; }
      out.push(s.slice(0, cut).trim());
      s = s.slice(cut).trim();
    }
    if (!s) continue;
    if ((cur + " " + s).trim().length > max) { if (cur) out.push(cur); cur = s; }
    else cur = (cur + " " + s).trim();
  }
  if (cur) out.push(cur);
  return out;
}

/** Pide el MP3 al servidor. Devuelve un Blob audio/mpeg. */
export async function fetchTTS(text, voice = DEFAULT_VOICE, { rate = 0, signal, tries = 2 } = {}) {
  const body = JSON.stringify({ text: String(text || "").slice(0, 600), voice, rate });
  let lastErr = null;
  for (let attempt = 0; attempt < tries; attempt++) {
    if (signal?.aborted) throw Object.assign(new Error("Generación cancelada"), { name: "AbortError" });
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => ctrl.abort(), TTS_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/videopro/tts`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body, signal: ctrl.signal,
      });
      if (!res.ok) {
        let msg = `error ${res.status}`;
        try { msg = (await res.json()).detail || msg; } catch { /* ignore */ }
        lastErr = new Error(msg);
        if (res.status === 400) break; // texto inválido: no reintentar
      } else {
        const blob = await res.blob();
        if (blob.size > 800) return new Blob([blob], { type: "audio/mpeg" });
        lastErr = new Error("audio vacío");
      }
    } catch (err) {
      if (signal?.aborted) throw Object.assign(new Error("Generación cancelada"), { name: "AbortError" });
      lastErr = err;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw lastErr || new Error("No se pudo crear la voz");
}

/** Crea la voz, la guarda en la biblioteca y devuelve { mediaId, duration }. */
export async function createVoiceMedia(text, voice = DEFAULT_VOICE, opts = {}) {
  const blob = await fetchTTS(text, voice, opts);
  const short = String(text).replace(/\s+/g, " ").trim().slice(0, 28);
  const mediaId = await importAudioBlob(blob, {
    name: `Voz · ${short}`,
    fileName: `jc_voz_${Date.now()}.mp3`,
    source: "Voz IA (Microsoft Edge TTS)",
    license: "Voz sintética generada para tu video",
  });
  const duration = store.media.get(mediaId)?.duration || 0;
  return { mediaId, duration };
}

/** Pone un clip de voz (audio real) en la pista Voz. */
export function addVoiceClipFromMedia(mediaId, start, duration, name) {
  const clip = {
    id: uid("clip"),
    kind: "audio",
    mediaId,
    name: name || store.media.get(mediaId)?.name || "Voz",
    start: Math.max(0, start),
    duration: clamp(duration || 1, 0.3, 3600),
    in: 0,
    volume: 1,
    speed: 1,
    voice: true,
    filter: { brightness: 100, contrast: 100, saturate: 100, sepia: 0, grayscale: 0, hue: 0, blur: 0 },
    transform: { scale: 1, x: 0, y: 0, rotation: 0 },
  };
  return addClip(VOICE_TRACK, clip);
}

/**
 * Botón "Añadir voz al video": crea el MP3 (en trozos si el texto es largo),
 * lo pone en la pista Voz desde `start` y, si se pide, el subtítulo.
 */
export async function addVoiceToProject(text, { voice = DEFAULT_VOICE, start = store.time, subtitles = true, signal } = {}) {
  const parts = splitForTTS(text);
  if (!parts.length) throw new Error("Escribe un texto");
  const made = [];
  for (const part of parts) made.push({ part, ...(await createVoiceMedia(part, voice, { signal })) });
  snapshot("Añadir voz IA");
  let cursor = start;
  let first = null;
  for (const m of made) {
    const dur = m.duration || Math.max(1.5, m.part.split(/\s+/).length * 0.42);
    const clip = addVoiceClipFromMedia(m.mediaId, cursor, dur, `Voz IA · ${m.part.slice(0, 20)}`);
    if (!first) first = clip;
    if (subtitles) {
      const sub = createTextClip({ content: m.part, start: cursor, duration: dur, y: 0.8 });
      sub.name = "Subtítulo voz";
      sub.text.size = 58;
      sub.text.weight = 700;
      sub.text.bgOpacity = 0.45;
      addClip("t-text", sub);
    }
    cursor += dur + 0.15;
  }
  touch();
  emit("project");
  emit("change");
  if (first) {
    store.selection = { clipId: first.id, trackId: VOICE_TRACK };
    emit("selection", store.selection);
  }
  return { clips: made.length, start, end: cursor };
}

/* ------------ Escuchar (vista previa con el MP3 real) ------------ */
let previewAudio = null;
const previewCache = new Map();
export async function previewVoice(text, voice = DEFAULT_VOICE) {
  const clean = splitForTTS(text)[0];
  if (!clean) throw new Error("Escribe un texto");
  stopPreview();
  const key = voice + "|" + clean;
  let url = previewCache.get(key);
  if (!url) {
    const blob = await fetchTTS(clean, voice);
    url = URL.createObjectURL(blob);
    previewCache.set(key, url);
  }
  previewAudio = new Audio(url);
  await previewAudio.play();
  return previewAudio;
}
export function stopPreview() {
  try { previewAudio?.pause(); } catch { /* ignore */ }
  previewAudio = null;
}
