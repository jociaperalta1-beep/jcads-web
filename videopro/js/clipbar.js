/* ============================================================
   JC VIDEO PRO — Barra rápida del clip (botones grandes)
   Al tocar un clip aparece encima de la línea de tiempo con:
   Ajustar (automático), Ajustar a…, Cortar aquí, Recortar inicio/fin hasta aquí,
   Mover ◀ ▶, Duplicar, Eliminar y Propiedades.
   ============================================================ */

import {
  $, store, on, emit, findClip, selectClip, snapshot, touch, round, fmtTime,
  splitClipAt, duplicateClip, removeClip, visualEnd, audioEnd, contentEnd,
  overlappingClip, setClipEnd, trimStartTo, trimEndTo, maxClipDuration, escapeHtml,
} from "./core.js";

let renderer = null;
let bar = null;
let showFitMenu = false;

const KIND_LABEL = { video: "🎬 Video", image: "🖼 Foto", audio: "🎵 Música", text: "🔤 Texto" };

export function initClipBar(rendererInstance) {
  renderer = rendererInstance;
  const timeline = $("#timeline");
  if (!timeline) return;
  bar = document.createElement("div");
  bar.className = "clip-bar";
  bar.id = "clipBar";
  bar.hidden = true;
  timeline.insertBefore(bar, timeline.firstChild);
  bar.addEventListener("click", onBarClick);

  on("selection", () => { showFitMenu = false; render(); });
  on("project", () => render());
  on("clip-live", () => updateInfo());
  render();
}

function isMobile() { return window.matchMedia("(max-width: 640px)").matches; }

function current() { return store.selection ? findClip(store.selection.clipId) : null; }

function render() {
  if (!bar) return;
  const found = current();
  const app = $("#app");
  if (!found || store.exporting) {
    bar.hidden = true;
    app?.classList.remove("has-clipbar");
    return;
  }
  const { clip } = found;
  bar.hidden = false;
  app?.classList.add("has-clipbar");
  const fitLabel = clip.kind === "audio" ? "Ajustar al video" : clip.kind === "text" ? "Ajustar al video" : "Ajustar";
  const options = fitOptions(found);
  bar.innerHTML = `
    <div class="cb-head">
      <span class="cb-kind">${KIND_LABEL[clip.kind] || "Clip"}</span>
      <span class="cb-info" id="cbInfo"></span>
      <button class="cb-close" data-cb="close" aria-label="Cerrar">✕</button>
    </div>
    <div class="cb-row">
      <button class="cb-btn primary" data-cb="fit"><b>↔</b><span>${fitLabel}</span></button>
      <button class="cb-btn${showFitMenu ? " on" : ""}" data-cb="fitmenu"><b>⋯</b><span>Ajustar a…</span></button>
      <button class="cb-btn" data-cb="split"><b>✂</b><span>Cortar aquí</span></button>
      <button class="cb-btn" data-cb="trim-start"><b>⇤</b><span>Recortar inicio aquí</span></button>
      <button class="cb-btn" data-cb="trim-end"><b>⇥</b><span>Recortar fin aquí</span></button>
      <button class="cb-btn" data-cb="left"><b>◀</b><span>Mover</span></button>
      <button class="cb-btn" data-cb="right"><b>▶</b><span>Mover</span></button>
      <button class="cb-btn" data-cb="dup"><b>⧉</b><span>Duplicar</span></button>
      <button class="cb-btn danger" data-cb="del"><b>🗑</b><span>Eliminar</span></button>
      <button class="cb-btn" data-cb="props"><b>⚙</b><span>Propiedades</span></button>
    </div>
    ${showFitMenu ? `<div class="cb-fit">
      ${options.length ? options.map((o) => `<button class="cb-chip" data-cb="fit-to" data-target="${o.id}">${escapeHtml(o.label)}</button>`).join("")
        : `<span class="cb-hint">Añade otro clip (video, foto o música) para poder ajustar.</span>`}
    </div>` : ""}
    <div class="cb-tip">${isMobile() ? "Mantén el dedo sobre un clip (vibra) y arrástralo: a los costados cambia el tiempo, arriba/abajo cambia de fila. Bordes gruesos = recortar. Dos dedos = zoom." : "Arrastra el clip a los costados o a otra fila (Textos 2, Audio 2…); los bordes lo alargan o acortan."}</div>
  `;
  updateInfo();
}

function updateInfo() {
  const node = bar?.querySelector("#cbInfo");
  const found = current();
  if (!node || !found) return;
  const c = found.clip;
  node.textContent = `${fmtTime(c.start)} → ${fmtTime(c.start + c.duration)} · ${c.duration.toFixed(1)} s`;
}

/* ---------------- Opciones de ajuste ---------------- */
function fitOptions(found) {
  const { clip } = found;
  const opts = [];
  const vEnd = visualEnd(clip.id);
  const aEnd = audioEnd(clip.id);
  if (vEnd > clip.start + 0.15) opts.push({ id: "video", label: "🎬 Terminar con el video" });
  if (aEnd > clip.start + 0.15) opts.push({ id: "music", label: "🎵 Terminar con la música" });
  const ov = overlappingClip(clip.id);
  if (ov) opts.push({ id: "match", label: `↕ Igual al clip de ${trackRelation(found.track.id, ov.track.id)}` });
  if (store.time > clip.start + 0.15) opts.push({ id: "playhead", label: `⏱ Terminar en el cursor (${fmtTime(store.time)})` });
  return opts;
}

function trackRelation(fromId, toId) {
  const ids = store.project.tracks.map((t) => t.id);
  return ids.indexOf(toId) < ids.indexOf(fromId) ? "arriba" : "abajo";
}

/** Ajuste automático: decide solo a qué largo debe ir el clip. */
export function autoFit(clipId) {
  const found = findClip(clipId);
  if (!found) return { ok: false, msg: "Elige un clip primero." };
  const { clip, track } = found;
  let target = 0;
  let what = "";
  if (clip.kind === "audio") {
    target = visualEnd(clip.id) || contentEnd(["t-text"], clip.id);
    what = "el video";
  } else if (clip.kind === "text") {
    target = visualEnd(clip.id) || audioEnd(clip.id);
    what = visualEnd(clip.id) ? "el video" : "la música";
  } else {
    // Foto o video: primero llenar el hueco hasta el siguiente clip de su pista;
    // si es el último, terminar con la música (o con el resto del proyecto).
    const next = track.clips.filter((c) => c.id !== clip.id && c.start >= clip.start + 0.01)
      .reduce((m, c) => Math.min(m, c.start), Infinity);
    const aEnd = audioEnd(clip.id);
    if (next < Infinity && Math.abs(next - (clip.start + clip.duration)) > 0.05) {
      target = next; what = "el siguiente clip";
    } else if (aEnd > clip.start + 0.15) {
      target = aEnd; what = "la música";
    } else {
      target = contentEnd(null, clip.id); what = "el resto del proyecto";
    }
  }
  return applyEnd(clip, target, what);
}

function fitTo(clipId, mode) {
  const found = findClip(clipId);
  if (!found) return { ok: false, msg: "Elige un clip primero." };
  const { clip } = found;
  if (mode === "video") return applyEnd(clip, visualEnd(clip.id), "el video");
  if (mode === "music") return applyEnd(clip, audioEnd(clip.id), "la música");
  if (mode === "playhead") return applyEnd(clip, store.time, "el cursor");
  if (mode === "match") {
    const ov = overlappingClip(clip.id);
    if (!ov) return { ok: false, msg: "No hay otro clip encima o debajo." };
    snapshot("Igualar clip");
    const before = { start: clip.start, duration: clip.duration };
    clip.start = round(ov.clip.start, 3);
    const res = setClipEnd(clip.id, ov.clip.start + ov.clip.duration, { fadeOutOnTrim: true });
    if (!res.ok) { Object.assign(clip, before); return { ok: false, msg: "No se pudo igualar: no hay espacio en esa pista." }; }
    return { ok: true, msg: `Listo: el clip va igual que el de ${trackRelation(found.track.id, ov.track.id)} (${fmtTime(clip.start)} → ${fmtTime(res.end)}).${res.limited === "media" ? " El archivo es más corto, llegó hasta donde alcanza." : ""}` };
  }
  return { ok: false, msg: "" };
}

function applyEnd(clip, target, what) {
  if (!target || target <= clip.start + 0.15) {
    return { ok: false, msg: what === "el video" ? "Añade primero un video o una foto para ajustar la música." : `No hay ${what} para ajustar este clip.` };
  }
  if (Math.abs(target - (clip.start + clip.duration)) < 0.03) {
    return { ok: true, msg: `Ya termina junto con ${what} ✓`, same: true };
  }
  snapshot("Ajustar clip");
  const res = setClipEnd(clip.id, target, { fadeOutOnTrim: true });
  if (!res.ok) return { ok: false, msg: "No se pudo ajustar: el clip empieza después." };
  let msg = `Listo ✓ Ahora termina con ${what} (${fmtTime(res.end)}).`;
  if (res.limited === "media") msg = `El archivo es más corto que ${what}: se alargó hasta donde alcanza (${fmtTime(res.end)}).`;
  if (res.limited === "next") msg = `Se ajustó hasta el siguiente clip de su pista (${fmtTime(res.end)}).`;
  if (clip.kind === "audio" && clip.fadeOut) msg += " Con fundido suave al final.";
  return { ok: true, msg };
}

/* ---------------- Botones ---------------- */
function done(res, label) {
  if (res && res.msg) emit("notify", { msg: res.msg, type: res.ok ? "ok" : "err" });
  if (res?.ok && !res.same) {
    touch();
    emit("project");
    emit("change");
    renderer?.seek?.(store.time);
  }
}

function onBarClick(e) {
  const btn = e.target.closest("[data-cb]");
  if (!btn) return;
  const found = current();
  const action = btn.dataset.cb;
  if (action === "close") { selectClip(null); $("#app")?.classList.remove("show-inspector"); return; }
  if (!found) return;
  const { clip } = found;
  if (renderer?.playing) renderer.pause();

  switch (action) {
    case "fit": done(autoFit(clip.id)); break;
    case "fitmenu": showFitMenu = !showFitMenu; render(); break;
    case "fit-to": showFitMenu = false; done(fitTo(clip.id, btn.dataset.target)); render(); break;
    case "split": {
      snapshot("Dividir clip");
      if (splitClipAt(store.time, clip.id)) emit("notify", { msg: "Cortado ✓ Quedaron dos partes.", type: "ok" });
      else emit("notify", { msg: "Mueve la línea del cursor dentro de este clip y toca de nuevo «Cortar aquí».", type: "err" });
      break;
    }
    case "trim-start": {
      snapshot("Recortar inicio");
      if (trimStartTo(clip.id, store.time)) done({ ok: true, msg: "Listo ✓ Se quitó la parte de antes del cursor." });
      else emit("notify", { msg: "Pon la línea del cursor dentro del clip, en el punto donde quieres que empiece.", type: "err" });
      break;
    }
    case "trim-end": {
      snapshot("Recortar final");
      if (trimEndTo(clip.id, store.time)) done({ ok: true, msg: "Listo ✓ Se quitó la parte de después del cursor." });
      else if (store.time > clip.start + clip.duration + 0.05) done(applyEnd(clip, store.time, "el cursor"));
      else emit("notify", { msg: "Pon la línea del cursor dentro del clip, en el punto donde quieres que termine.", type: "err" });
      break;
    }
    case "left":
    case "right": {
      snapshot("Mover clip");
      const step = action === "left" ? -0.5 : 0.5;
      clip.start = round(Math.max(0, clip.start + step), 3);
      done({ ok: true });
      break;
    }
    case "dup": snapshot("Duplicar clip"); duplicateClip(clip.id); emit("notify", { msg: "Copia creada ✓", type: "ok" }); break;
    case "del": snapshot("Eliminar clip"); removeClip(clip.id); emit("notify", { msg: "Clip eliminado. Puedes deshacer con ↶.", type: "" }); break;
    case "props": $("#app")?.classList.toggle("show-inspector"); break;
    default: break;
  }
}

/** Al añadir música: si ya hay video/fotos y la música es más larga, cortarla al largo del video con fundido de 1 s. */
export function autoFitNewAudio(clip) {
  if (!clip || clip.kind !== "audio") return null;
  const vEnd = visualEnd();
  if (vEnd <= clip.start + 1 || clip.start + clip.duration <= vEnd + 0.05) return null;
  snapshot("Ajustar música al video"); // así ↶ Deshacer devuelve la música entera
  clip.duration = round(vEnd - clip.start, 3);
  clip.fadeOut = Math.min(1, clip.duration / 3);
  touch();
  emit("project");
  return `La música se cortó al largo del video (${fmtTime(vEnd)}) con fundido de 1 s. Si la quieres entera, toca ↶ Deshacer.`;
}

export { maxClipDuration };
