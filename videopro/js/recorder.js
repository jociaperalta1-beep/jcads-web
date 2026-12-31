/* ============================================================
   JC VIDEO PRO — 🎤 Grabar voz con el micrófono
   Cuenta 3-2-1, reproduce el video desde el cursor mientras hablás y pone la
   grabación como clip en la pista «Voz» en ese momento. Suena en la vista previa,
   queda en el video exportado y la música baja al 30 % mientras suena (como la voz IA).
   La grabación se convierte a WAV para que se pueda adelantar/recortar sin fallas.
   ============================================================ */

import { store, $, snapshot, touch, emit, fmtTime } from "./core.js";
import { importAudioBlob } from "./media.js";
import { addVoiceClipFromMedia, VOICE_TRACK } from "./voice.js";
import { toast } from "./ui.js";

let renderer = null;
let session = null;
const LS_PLAY = "jcvp_rec_play";

export function initRecorder(rendererInstance) {
  renderer = rendererInstance;
  document.addEventListener("click", (e) => {
    if (e.target.closest?.("[data-action=record-voice]")) { e.preventDefault(); e.stopPropagation(); startRecordingFlow(); }
  }, true);
}

export function recordPlaysVideo() {
  try { return localStorage.getItem(LS_PLAY) !== "0"; } catch { return true; }
}
export function setRecordPlaysVideo(on) {
  try { localStorage.setItem(LS_PLAY, on ? "1" : "0"); } catch { /* ignore */ }
}

export function recorderSupported() {
  return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
}

function pickMime() {
  const list = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  for (const m of list) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch { /* ignore */ } }
  return "";
}

function micDeniedMessage(err) {
  const name = err?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "No tengo permiso para usar el micrófono. Tocá el candado 🔒 junto a la dirección → Permisos → Micrófono → Permitir, y volvé a tocar «🎤 Grabar voz».";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No encontré un micrófono en este dispositivo.";
  if (name === "NotReadableError") return "El micrófono está ocupado por otra app (llamada, WhatsApp…). Cerrala y probá de nuevo.";
  return "No se pudo abrir el micrófono" + (err?.message ? " (" + err.message + ")" : "") + ".";
}

/* ---------------- Interfaz flotante (no tapa la vista previa) ---------------- */
function overlay() {
  let ov = $("#recOverlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "recOverlay";
    ov.className = "rec-overlay";
    document.body.appendChild(ov);
    ov.addEventListener("click", (e) => {
      const a = e.target.closest("[data-rec]");
      if (!a) return;
      if (a.dataset.rec === "stop") stopRecording();
      if (a.dataset.rec === "cancel") cancelRecording();
    });
  }
  return ov;
}

function countdownBubble(n) {
  let b = $("#recCount");
  const stage = $("#stageCanvasWrap") || document.body;
  if (!b) {
    b = document.createElement("div");
    b.id = "recCount";
    b.className = "rec-count";
    stage.appendChild(b);
  }
  b.textContent = String(n);
  b.hidden = !n;
  b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
}

function renderBar(state) {
  const ov = overlay();
  ov.hidden = false;
  if (state === "asking") {
    ov.innerHTML = `<div class="rec-bar"><span class="rec-msg">🎤 Pidiendo permiso para el micrófono…</span>
      <button class="btn ghost" data-rec="cancel">Cancelar</button></div>`;
  } else if (state === "count") {
    ov.innerHTML = `<div class="rec-bar"><span class="rec-msg">Preparate… empieza en un momento</span>
      <button class="btn ghost" data-rec="cancel">Cancelar</button></div>`;
  } else if (state === "rec") {
    ov.innerHTML = `<div class="rec-bar recording"><span class="rec-dot"></span>
      <span class="rec-msg">Grabando · <b id="recTime">00:00.0</b></span>
      <button class="btn rec-stop" data-rec="stop">■ Detener</button></div>`;
  } else if (state === "saving") {
    ov.innerHTML = `<div class="rec-bar"><span class="rec-msg">Guardando tu voz…</span></div>`;
  }
}

function hideBar() {
  const ov = $("#recOverlay");
  if (ov) { ov.hidden = true; ov.innerHTML = ""; }
  countdownBubble(0);
}

/* ---------------- Flujo ---------------- */
export async function startRecordingFlow() {
  if (session) return;
  if (store.exporting) { toast("Esperá a que termine la exportación.", ""); return; }
  if (!recorderSupported()) { toast("Este navegador no puede grabar audio. Probá con Chrome.", "err", 6000); return; }
  document.getElementById("app")?.classList.remove("show-panel");
  if (renderer?.playing) renderer.pause();
  session = { state: "asking", startTime: store.time, chunks: [], cancelled: false };
  const s = session;
  renderBar("asking");
  try {
    s.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch (err) {
    console.warn("[JCVP mic]", err);
    hideBar();
    session = null;
    toast(micDeniedMessage(err), "err", 10000);
    return;
  }
  if (s.cancelled) { stopTracks(s); return; }
  // 3-2-1
  renderBar("count");
  for (const n of [3, 2, 1]) {
    countdownBubble(n);
    try { navigator.vibrate?.(15); } catch { /* ignore */ }
    await new Promise((r) => setTimeout(r, 800));
    if (s.cancelled) { stopTracks(s); countdownBubble(0); return; }
  }
  countdownBubble(0);
  const mime = pickMime();
  try {
    s.rec = mime ? new MediaRecorder(s.stream, { mimeType: mime }) : new MediaRecorder(s.stream);
  } catch (err) {
    stopTracks(s); hideBar(); session = null;
    toast("No se pudo empezar a grabar: " + (err?.message || err), "err", 6000);
    return;
  }
  s.rec.ondataavailable = (ev) => { if (ev.data?.size) s.chunks.push(ev.data); };
  s.rec.onstop = () => finishRecording(s);
  s.startTime = store.time;
  s.rec.start(250);
  s.t0 = performance.now();
  s.state = "rec";
  renderBar("rec");
  if (recordPlaysVideo() && renderer) renderer.play();
  s.timer = setInterval(() => {
    const el = $("#recTime");
    if (el) el.textContent = fmtTime((performance.now() - s.t0) / 1000);
  }, 100);
}

function stopTracks(s) {
  try { s.stream?.getTracks().forEach((t) => t.stop()); } catch { /* ignore */ }
  clearInterval(s.timer);
  if (session === s) session = null;
  hideBar();
}

export function stopRecording() {
  const s = session;
  if (!s) return;
  if (s.state !== "rec") { cancelRecording(); return; }
  s.state = "saving";
  s.elapsed = (performance.now() - s.t0) / 1000;
  clearInterval(s.timer);
  if (renderer?.playing) renderer.pause();
  renderBar("saving");
  try { s.rec.stop(); } catch { finishRecording(s); }
}

export function cancelRecording() {
  const s = session;
  if (!s) return;
  s.cancelled = true;
  if (s.rec && s.rec.state !== "inactive") { try { s.rec.onstop = null; s.rec.stop(); } catch { /* ignore */ } }
  if (renderer?.playing) renderer.pause();
  stopTracks(s);
}

async function finishRecording(s) {
  try { s.stream?.getTracks().forEach((t) => t.stop()); } catch { /* ignore */ }
  try {
    if (s.cancelled) return;
    const raw = new Blob(s.chunks, { type: s.rec?.mimeType || "audio/webm" });
    if (raw.size < 200 || (s.elapsed || 0) < 0.3) { toast("La grabación quedó vacía. Probá de nuevo.", "err"); return; }
    const { blob, duration } = await toWav(raw).catch(() => ({ blob: raw, duration: s.elapsed }));
    const dur = duration || s.elapsed;
    const label = `Mi voz · ${fmtTime(s.startTime)}`;
    const ext = blob.type.includes("wav") ? "wav" : blob.type.includes("mp4") ? "m4a" : "webm";
    const mediaId = await importAudioBlob(blob, {
      name: label, fileName: `jc_mi_voz_${Date.now()}.${ext}`, duration: dur,
      source: "Grabación con el micrófono", license: "Grabación propia",
    });
    const media = store.media.get(mediaId);
    if (media && !(media.duration > 0)) media.duration = dur;
    snapshot("Grabar voz");
    const clip = addVoiceClipFromMedia(mediaId, s.startTime, dur, label);
    if (clip) {
      clip.recorded = true;
      touch();
      emit("project");
      store.selection = { clipId: clip.id, trackId: VOICE_TRACK };
      emit("selection", store.selection);
      renderer?.seek(s.startTime);
      toast(`Voz grabada en la pista Voz (${fmtTime(s.startTime)} → ${fmtTime(s.startTime + dur)}). Dale ▶ para escucharla.`, "ok", 6000);
    }
  } catch (err) {
    console.warn("[JCVP mic] guardar", err);
    toast("No se pudo guardar la grabación: " + (err?.message || err), "err", 7000);
  } finally {
    if (session === s) session = null;
    hideBar();
  }
}

/** Decodifica la grabación y la guarda como WAV mono 16 bits (se adelanta y recorta sin fallas). */
async function toWav(blob) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const n = buf.length, rate = buf.sampleRate, chs = buf.numberOfChannels;
    const mono = new Float32Array(n);
    for (let c = 0; c < chs; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / chs; }
    const out = new DataView(new ArrayBuffer(44 + n * 2));
    const w = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
    w(0, "RIFF"); out.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
    w(36, "data"); out.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, mono[i])); out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
    return { blob: new Blob([out.buffer], { type: "audio/wav" }), duration: buf.duration };
  } finally {
    try { ctx.close(); } catch { /* ignore */ }
  }
}
