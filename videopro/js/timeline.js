/* ============================================================
   JC VIDEO PRO — Línea de tiempo multipista
   ============================================================ */

import {
  $, store, on, emit, projectDuration, findClip, findTrack, selectClip,
  snapshot, touch, clamp, round, snapTime, escapeHtml, fmtTime,
  TRACK_DEFS, ROW_TRACKS, clipRow, trackRowCount, freeRow, compactRows, compactAllRows,
} from "./core.js";
import { mediaURL } from "./media.js";

let renderer = null;
let drag = null;
let scrub = null;
let rafRuler = 0;

const el = {};

export function initTimeline(rendererInstance) {
  renderer = rendererInstance;
  el.scroll = $("#tlScroll");
  el.content = $("#tlContent");
  el.ruler = $("#tlRuler");
  el.heads = $("#tlHeads");
  el.playhead = $("#tlPlayhead");
  el.zoomLabel = $("#zoomLabel");

  buildLanesContainer();
  bindTimelineEvents();
  bindToolbar();
  renderTimeline();

  on("project", () => renderTimeline());
  on("selection", () => updateSelection());
  on("media", () => renderTimeline());
  on("time", () => {
    updatePlayhead();
    if (store.playing) followPlayhead();
  });

  el.scroll.addEventListener("scroll", () => {
    if (el.heads) el.heads.scrollTop = el.scroll.scrollTop; // nombres de pista siguen el scroll vertical
    cancelAnimationFrame(rafRuler);
    rafRuler = requestAnimationFrame(() => renderRuler());
  }, { passive: true });
  window.addEventListener("resize", () => { renderRuler(); });
  // Celular: al bajar a la línea de tiempo, la vista previa se achica pero queda fija arriba
  const app = document.getElementById("app");
  window.addEventListener("scroll", () => {
    if (!app || drag) return;
    const y = window.scrollY || 0;
    if (y > 70) app.classList.add("tl-focus");
    else if (y < 8) app.classList.remove("tl-focus");
  }, { passive: true });
}

/* ---------------- Filas visibles ----------------
   Orden de arriba hacia abajo: Superposición (filas N…1, la 1 pegada al video),
   Video principal, Textos 1…N, Voz 1…N, Audio 1…N.
   Además, en cada grupo con filas hay una fila «+ Nueva fila» plegada que solo se
   abre mientras arrastras un clip que puede ir ahí. */
function computeLayout() {
  const rows = [];
  for (const track of store.project.tracks) {
    const multi = ROW_TRACKS.includes(track.id);
    const count = trackRowCount(track);
    const list = [];
    for (let r = 0; r < count; r++) list.push({ track, row: r, isNew: false, count });
    if (multi) list.push({ track, row: count, isNew: true, count });
    if (track.id === "t-overlay") list.reverse(); // la fila nueva de superposición va arriba
    rows.push(...list);
  }
  return rows;
}

function rowLabel(slot) {
  if (slot.isNew) return "+ Nueva fila";
  return slot.count > 1 ? `${slot.track.name} ${slot.row + 1}` : slot.track.name;
}

function kindOf(track) { return track.kind === "overlay" ? "overlay" : track.kind; }

function buildHeads(layout) {
  if (!el.heads) return;
  el.heads.innerHTML = '<div class="tl-head-spacer"></div>';
  for (const slot of layout) {
    const head = document.createElement("div");
    head.className = "tl-head" + (slot.isNew ? " newrow" : "");
    head.dataset.kind = kindOf(slot.track);
    head.dataset.track = slot.track.id;
    head.innerHTML = `<span class="dot"></span><span>${escapeHtml(rowLabel(slot))}</span>`;
    el.heads.appendChild(head);
  }
}

let lanesContainer = null;
function buildLanesContainer() {
  if (!lanesContainer) {
    lanesContainer = document.createElement("div");
    lanesContainer.id = "tlLanes";
    el.content.appendChild(lanesContainer);
  }
}

/* ---------------- Render ---------------- */
export function renderTimeline() {
  if (!store.project || !extrasReady()) return;
  if (drag) { pendingRender = true; return; } // no rehacer el DOM bajo el dedo
  compactAllRows();
  const pps = store.zoom;
  const duration = Math.max(projectDuration(), store.time) + 6;
  const width = Math.max(el.scroll.clientWidth || 600, duration * pps + 60);
  el.content.style.width = width + "px";
  el.content.style.height = "auto";

  const layout = computeLayout();
  buildHeads(layout);
  lanesContainer.innerHTML = "";
  const totalClips = store.project.tracks.reduce((n, t) => n + t.clips.length, 0);

  for (const slot of layout) {
    const { track } = slot;
    const lane = document.createElement("div");
    lane.className = "tl-lane" + (slot.isNew ? " newrow" : "");
    lane.dataset.track = track.id;
    lane.dataset.kind = track.kind;
    lane.dataset.row = String(slot.row);
    if (slot.isNew) lane.dataset.new = "1";
    if (!slot.isNew) {
      for (const clip of track.clips) {
        if ((ROW_TRACKS.includes(track.id) ? clipRow(clip) : 0) !== slot.row) continue;
        lane.appendChild(makeClipEl(track, clip, pps));
      }
    } else {
      lane.innerHTML = '<span class="newrow-label">Suelta aquí para una fila nueva</span>';
    }
    if (!totalClips && track.id === "t-video") {
      const hint = document.createElement("div");
      hint.textContent = "Importa un video y pulsa «+ Pista principal»";
      hint.style.cssText = "position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:10px;color:var(--muted-2);pointer-events:none;white-space:nowrap";
      lane.appendChild(hint);
    }
    lanesContainer.appendChild(lane);
  }

  renderRuler();
  updatePlayhead();
  if (el.zoomLabel) el.zoomLabel.textContent = `${Math.round(pps)} px/s`;
}
let pendingRender = false;

function extrasReady() {
  return el.scroll && el.content && el.ruler && lanesContainer;
}

function makeClipEl(track, clip, pps) {
  const node = document.createElement("div");
  const selected = store.selection?.clipId === clip.id;
  node.className = `tl-clip kind-${clip.kind}${selected ? " selected" : ""}`;
  node.dataset.clip = clip.id;
  node.dataset.track = track.id;
  node.style.left = clip.start * pps + "px";
  node.style.width = Math.max(10, clip.duration * pps) + "px";
  node.title = `${clip.name || "Clip"} · ${fmtTime(clip.start)} → ${fmtTime(clip.start + clip.duration)}`;

  const media = store.media.get(clip.mediaId);
  const badge = clip.voice || clip.recorded ? (clip.recorded ? "MIC" : "VOZ")
    : ({ video: "VIDEO", image: "FOTO", audio: "AUDIO", text: "TEXTO" }[clip.kind] || "CLIP");
  const label = clip.kind === "text" ? (clip.text?.content || "Texto") : (clip.name || media?.name || "Clip");
  const thumbURL = media?.thumb && (clip.kind === "video" || clip.kind === "image")
    ? mediaURL(clip.mediaId) && media.thumb
    : null;

  node.innerHTML = `
    ${thumbURL ? `<img class="clip-thumb" src="${thumbURL}" alt="" draggable="false">` : ""}
    <div class="clip-badge">${badge}</div>
    <div class="clip-label">${escapeHtml(String(label).slice(0, 60))}</div>
    <div class="clip-trim l" title="Recortar inicio"></div>
    <div class="clip-trim r" title="Recortar final"></div>
  `;
  return node;
}

function renderRuler() {
  if (!extrasReady()) return;
  const pps = store.zoom;
  const scrollLeft = el.scroll.scrollLeft || 0;
  const viewW = el.scroll.clientWidth || 600;
  const step = tickStep(pps);
  const t0 = Math.max(0, scrollLeft / pps - step * 2);
  const t1 = (scrollLeft + viewW) / pps + step * 2;
  const frag = document.createDocumentFragment();
  for (let t = Math.floor(t0 / step) * step; t <= t1; t += step) {
    if (t < 0) continue;
    const tick = document.createElement("div");
    tick.className = "tl-tick major";
    tick.style.left = t * pps + "px";
    const label = document.createElement("span");
    label.className = "tl-tick-label";
    label.textContent = tickLabel(t, step);
    tick.appendChild(label);
    frag.appendChild(tick);
  }
  el.ruler.innerHTML = "";
  el.ruler.appendChild(frag);
}

function tickStep(pps) {
  const candidates = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  for (const c of candidates) if (c * pps >= 74) return c;
  return 900;
}

function tickLabel(t, step) {
  const m = Math.floor(t / 60);
  const s = t % 60;
  if (step < 1) return `${t.toFixed(1)}s`;
  if (m >= 1) return `${m}:${String(Math.round(s)).padStart(2, "0")}`;
  return `${Math.round(s)}s`;
}

function updatePlayhead() {
  if (!extrasReady()) return;
  const x = store.time * store.zoom;
  el.playhead.style.transform = `translateX(${x}px)`;
}

function followPlayhead() {
  if (!extrasReady()) return;
  const x = store.time * store.zoom;
  const left = el.scroll.scrollLeft;
  const w = el.scroll.clientWidth;
  if (x < left + 24 || x > left + w - 60) {
    el.scroll.scrollLeft = Math.max(0, x - w * 0.35);
  }
}

export function updateSelection() {
  if (!extrasReady()) return;
  el.content.querySelectorAll(".tl-clip").forEach((node) => {
    node.classList.toggle("selected", node.dataset.clip === store.selection?.clipId);
  });
  // Mantener visible (en vertical) la pista del clip elegido, p. ej. Audio en el celular
  requestAnimationFrame(() => {
    const node = el.content.querySelector(".tl-clip.selected");
    if (!node || el.scroll.scrollHeight <= el.scroll.clientHeight + 2) return;
    const lane = node.closest(".tl-lane");
    if (!lane) return;
    const ruler = el.ruler?.offsetHeight || 0;
    const top = lane.offsetTop, bottom = top + lane.offsetHeight;
    if (top < el.scroll.scrollTop + ruler) el.scroll.scrollTop = Math.max(0, top - ruler);
    else if (bottom > el.scroll.scrollTop + el.scroll.clientHeight) el.scroll.scrollTop = bottom - el.scroll.clientHeight + 4;
  });
}

/* ---------------- Interacciones ----------------
   Ratón: arrastrar un clip lo mueve (en el tiempo y a otra fila); los bordes recortan.
   Dedo (estilo CapCut):
   - deslizar = desplazar la línea de tiempo (normal);
   - mantener ~0,25 s sobre un clip (vibra) y arrastrar = moverlo libre en 2D
     (a los costados cambia el inicio, arriba/abajo cambia de fila);
   - los bordes gruesos del clip elegido recortan al instante;
   - dos dedos = zoom (pellizcar). */
function bindTimelineEvents() {
  el.content.addEventListener("pointerdown", onPointerDown);
  el.content.addEventListener("click", onClickEmpty);
  // Mientras se arrastra: nada de desplazar la página ni «tirar para recargar».
  document.addEventListener("touchmove", blockTouchScroll, { passive: false });
  el.content.addEventListener("contextmenu", (ev) => { if (ev.target.closest?.(".tl-clip")) ev.preventDefault(); });
  bindPinchZoom();
}

let longPress = null;
const LONG_PRESS_MS = 250;

function onPointerDown(e) {
  if (e.button !== 0) return;
  if (store.exporting || pinch) return;
  const clipNode = e.target.closest?.(".tl-clip");
  if (clipNode) {
    const found = findClip(clipNode.dataset.clip);
    if (!found) return;
    const onTrim = e.target.classList?.contains("clip-trim");
    if (e.pointerType === "touch") {
      // Bordes del clip ya elegido: recortar al instante. Todo lo demás: pulsación larga.
      if (onTrim && store.selection?.clipId === found.clip.id) {
        beginDrag(e, found, e.target);
        return;
      }
      startLongPress(e, found);
      return;
    }
    beginDrag(e, found, e.target);
    e.preventDefault();
    return;
  }

  if (e.pointerType === "touch") return; // dejar el desplazamiento táctil al navegador

  const rect = el.content.getBoundingClientRect();
  const time = (e.clientX - rect.left) / store.zoom;
  startScrub(time, e);

  function onMove(ev) {
    const t = (ev.clientX - rect.left) / store.zoom;
    if (renderer) renderer.seek(Math.max(0, t));
    emit("scrub", t);
  }
  function onUp() {
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerup", onUp);
  }
  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
}

function contentX(clientX) { return clientX - el.content.getBoundingClientRect().left; }

function beginDrag(e, found, target, { immediate = false } = {}) {
  const mode = target?.classList?.contains("l") ? "trim-l"
    : target?.classList?.contains("r") ? "trim-r"
    : "move";
  // Con el dedo, elegir el clip al SOLTAR (si aparece la barra del clip ahora, todo se corre bajo el dedo)
  if (!(e.pointerType === "touch" && mode === "move")) selectClip(found.clip.id);
  if (renderer?.playing) renderer.pause();
  const node = el.content.querySelector(`.tl-clip[data-clip="${CSS.escape(found.clip.id)}"]`);
  const nodeRect = node?.getBoundingClientRect();
  drag = {
    mode,
    clipId: found.clip.id,
    kind: found.clip.kind,
    originTrack: found.track.id,
    originRow: ROW_TRACKS.includes(found.track.id) ? clipRow(found.clip) : 0,
    startX: e.clientX,
    startY: e.clientY,
    startCX: contentX(e.clientX),
    grabDX: nodeRect ? e.clientX - nodeRect.left : 0,
    grabDY: nodeRect ? e.clientY - nodeRect.top : 0,
    lastX: e.clientX,
    lastY: e.clientY,
    pps: store.zoom,
    touch: e.pointerType === "touch",
    orig: {
      start: found.clip.start,
      duration: found.clip.duration,
      in: found.clip.in || 0,
      speed: found.clip.speed || 1,
    },
    target: null,
    newStart: found.clip.start,
    moved: false,
    pointerId: e.pointerId,
  };
  if (immediate) liftClip();
  try { el.content.setPointerCapture?.(e.pointerId); } catch { /* ignore */ }
  document.addEventListener("pointermove", onDragMove);
  document.addEventListener("pointerup", onDragUp);
  document.addEventListener("pointercancel", onDragUp);
}

/** El clip «se levanta»: sombra en su lugar, copia flotante bajo el dedo. */
function liftClip() {
  if (!drag || drag.moved) return;
  snapshot(drag.mode === "move" ? "Mover clip" : "Recortar clip");
  drag.moved = true;
  markDragging(true);
  if (drag.mode === "move") {
    const node = clipNode(drag.clipId);
    if (node) {
      const ghost = node.cloneNode(true);
      ghost.classList.add("tl-ghost");
      ghost.classList.remove("dragging");
      ghost.style.width = node.style.width;
      el.content.appendChild(ghost);
      drag.ghost = ghost;
      node.classList.add("drag-source");
      const tip = document.createElement("div");
      tip.className = "tl-ghost-time";
      ghost.appendChild(tip);
      drag.ghostTime = tip;
    }
    const drop = document.createElement("div");
    drop.className = "tl-drop";
    drop.style.width = Math.max(10, drag.orig.duration * drag.pps) + "px";
    drag.dropEl = drop;
  }
  const snap = document.createElement("div");
  snap.className = "tl-snapline";
  snap.hidden = true;
  el.content.appendChild(snap);
  drag.snapEl = snap;
  startAutoScroll();
  positionDrag();
}

function clipNode(id) { return el.content.querySelector(`.tl-clip[data-clip="${CSS.escape(id)}"]`); }

function startLongPress(e, found) {
  cancelLongPress();
  const lp = {
    pointerId: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY,
    clipId: found.clip.id, target: e.target, fired: false,
  };
  const node = e.target.closest?.(".tl-clip");
  node?.classList.add("pressing");
  lp.node = node;
  lp.timer = setTimeout(() => {
    const f = findClip(lp.clipId);
    if (!f || longPress !== lp) return;
    lp.fired = true;
    try { navigator.vibrate?.(10); } catch { /* ignore */ }
    const down = { clientX: lp.x, clientY: lp.y, pointerId: lp.pointerId, pointerType: "touch" };
    cancelLongPress();
    beginDrag(down, f, null, { immediate: false });
    if (drag) { drag.lastX = lp.lastX; drag.lastY = lp.lastY; liftClip(); }
  }, LONG_PRESS_MS);
  lp.onMove = (ev) => {
    if (ev.pointerId !== lp.pointerId) return;
    lp.lastX = ev.clientX; lp.lastY = ev.clientY;
    if (Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) cancelLongPress(); // es un desplazamiento
  };
  lp.onEnd = () => cancelLongPress();
  document.addEventListener("pointermove", lp.onMove);
  document.addEventListener("pointerup", lp.onEnd);
  document.addEventListener("pointercancel", lp.onEnd);
  longPress = lp;
}

function cancelLongPress() {
  if (!longPress) return;
  clearTimeout(longPress.timer);
  longPress.node?.classList.remove("pressing");
  document.removeEventListener("pointermove", longPress.onMove);
  document.removeEventListener("pointerup", longPress.onEnd);
  document.removeEventListener("pointercancel", longPress.onEnd);
  longPress = null;
}

function markDragging(on) {
  el.content.classList.toggle("dragging", on);
  const body = el.content.closest(".timeline-body");
  const kindClass = drag ? `drag-kind-${drag.kind}` : "";
  const fromMain = drag?.originTrack === "t-video";
  if (body) {
    body.classList.toggle("tl-drag", on && drag?.mode === "move" && !fromMain);
    for (const k of ["video", "image", "audio", "text"]) body.classList.toggle(`drag-kind-${k}`, on && kindClass === `drag-kind-${k}` && drag?.mode === "move" && !fromMain);
  }
  document.documentElement.classList.toggle("tl-dragging", on);
  const node = drag && clipNode(drag.clipId);
  if (node) node.classList.toggle("dragging", on);
  document.body.style.cursor = on ? (drag?.mode === "move" ? "grabbing" : "ew-resize") : "";
}

/** Mientras se arrastra un clip con el dedo, el navegador no debe desplazar nada. */
function blockTouchScroll(ev) {
  if ((drag && drag.touch) || (longPress && longPress.fired)) { if (ev.cancelable) ev.preventDefault(); }
}

/** Imanes: el inicio o el final del clip se pegan a 0, al cursor y a los bordes de otros clips. */
function snapMove(start, clipId, duration, pps, px) {
  const s = snapTime(start, clipId, px, pps);
  const endRaw = start + duration;
  const e = snapTime(endRaw, clipId, px, pps);
  const ds = Math.abs(s - start), de = Math.abs(e - endRaw);
  if (s !== start && (e === endRaw || ds <= de)) return { start: s, at: s };
  if (e !== endRaw) return { start: e - duration, at: e };
  return { start, at: null };
}

function startScrub(time, e) {
  if (store.exporting) return;
  if (renderer?.playing) renderer.pause();
  if (renderer) renderer.seek(Math.max(0, time));
  emit("scrub", time);
  e.preventDefault();
}

function onClickEmpty(e) {
  if (store.exporting) return;
  if (justDragged) { justDragged = false; return; }
  const clipNodeEl = e.target.closest?.(".tl-clip");
  if (clipNodeEl) {
    if (store.selection?.clipId !== clipNodeEl.dataset.clip && findClip(clipNodeEl.dataset.clip)) {
      if (renderer?.playing) renderer.pause();
      selectClip(clipNodeEl.dataset.clip);
    }
    return;
  }
  if (e.target.closest?.(".tl-lane.newrow")) return;
  const rect = el.content.getBoundingClientRect();
  const time = (e.clientX - rect.left) / store.zoom;
  if (renderer?.playing) renderer.pause();
  if (renderer) renderer.seek(Math.max(0, time));
}
let justDragged = false;

function onDragMove(e) {
  if (!drag || (e.pointerId !== undefined && drag.pointerId !== undefined && e.pointerId !== drag.pointerId)) return;
  drag.lastX = e.clientX;
  drag.lastY = e.clientY;
  if (!drag.moved) {
    if (drag.touch && drag.mode === "move") return; // con el dedo se mueve solo tras la pulsación larga
    if (Math.abs(e.clientX - drag.startX) < 3 && Math.abs(e.clientY - drag.startY) < 3) return;
    liftClip();
  }
  if (drag.touch && e.cancelable) e.preventDefault();
  positionDrag();
}

/** Calcula y dibuja la posición del arrastre a partir del último punto del puntero
    (se llama también desde el auto-desplazamiento). */
function positionDrag() {
  if (!drag || !drag.moved) return;
  const found = findClip(drag.clipId);
  if (!found) return;
  const clip = found.clip;
  const pps = drag.pps;
  const snapPx = drag.touch ? 14 : 8;
  const cx = contentX(drag.lastX);

  if (drag.mode === "move") {
    let raw = Math.max(0, (cx - drag.grabDX) / pps);
    const sn = snapMove(raw, clip.id, drag.orig.duration, pps, snapPx);
    const start = round(Math.max(0, sn.start), 3);
    drag.newStart = start;
    showSnap(sn.at);
    const target = resolveTargetLane(drag.lastX, drag.lastY);
    drag.target = target;
    document.querySelectorAll(".tl-lane.hover-target").forEach((l) => { if (l !== target) l.classList.remove("hover-target"); });
    if (target) {
      target.classList.add("hover-target");
      if (drag.dropEl.parentNode !== target) target.appendChild(drag.dropEl);
      drag.dropEl.style.left = start * pps + "px";
    }
    // copia flotante: horizontal en el punto imantado, vertical libre bajo el dedo
    if (drag.ghost) {
      const crect = el.content.getBoundingClientRect();
      const top = drag.lastY - crect.top - drag.grabDY;
      drag.ghost.style.left = start * pps + "px";
      drag.ghost.style.top = top + "px";
      if (drag.ghostTime) drag.ghostTime.textContent = fmtTime(start);
    }
    emit("clip-live", { ...clip, start });
    return;
  }

  const dx = (cx - drag.startCX) / pps;
  if (drag.mode === "trim-l") {
    const maxStart = drag.orig.start + drag.orig.duration - 0.15;
    const minStartByMedia = drag.orig.start - (drag.orig.in || 0) / (clip.speed || 1);
    let start = clamp(drag.orig.start + dx, Math.max(0, minStartByMedia), maxStart);
    const snapped = snapTime(start, clip.id, snapPx, pps);
    showSnap(snapped !== start ? snapped : null);
    start = clamp(snapped, Math.max(0, minStartByMedia), maxStart);
    const delta = start - drag.orig.start;
    clip.start = round(start, 3);
    clip.in = Math.max(0, round((drag.orig.in || 0) + delta * (clip.speed || 1), 3));
    clip.duration = round(drag.orig.duration - delta, 3);
  } else if (drag.mode === "trim-r") {
    const md = store.media.get(clip.mediaId);
    const maxDur = clip.kind === "video" || clip.kind === "audio"
      ? Math.max(0.1, ((md?.duration || clip.duration) - (drag.orig.in || 0)) / (clip.speed || 1))
      : 3600;
    let end = drag.orig.start + drag.orig.duration + dx;
    const snapped = snapTime(end, clip.id, snapPx, pps);
    showSnap(snapped !== end ? snapped : null);
    clip.duration = round(clamp(snapped - drag.orig.start, 0.1, maxDur), 3);
  }
  const node = clipNode(clip.id);
  if (node) {
    node.style.left = clip.start * pps + "px";
    node.style.width = Math.max(10, clip.duration * pps) + "px";
  }
  emit("clip-live", clip);
}

function showSnap(time) {
  if (!drag?.snapEl) return;
  if (time === null || time === undefined) { drag.snapEl.hidden = true; return; }
  drag.snapEl.hidden = false;
  drag.snapEl.style.transform = `translateX(${time * drag.pps}px)`;
}

function laneAccepts(lane) {
  if (!lane || !drag) return false;
  const trackId = lane.dataset.track;
  if (drag.originTrack === "t-video") return trackId === "t-video"; // video principal: solo reordenar
  const def = TRACK_DEFS.find((t) => t.id === trackId);
  return !!def && def.accepts.includes(drag.kind);
}

/** Fila bajo el dedo (o la más cercana de su tipo). Si no acepta el clip, la de origen. */
function resolveTargetLane(x, y) {
  const lanes = [...lanesContainer.querySelectorAll(".tl-lane")].filter((l) => l.offsetHeight > 4);
  let best = null, bestDist = Infinity;
  for (const lane of lanes) {
    if (!laneAccepts(lane)) continue;
    const r = lane.getBoundingClientRect();
    const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
    if (d < bestDist) { bestDist = d; best = lane; }
  }
  // Muy lejos de cualquier fila válida: se queda en su fila
  if (!best || bestDist > 60) {
    best = lanesContainer.querySelector(`.tl-lane[data-track="${drag.originTrack}"][data-row="${drag.originRow}"]:not(.newrow)`);
  }
  return best;
}

/* -------- Auto-desplazamiento cerca de los bordes -------- */
let autoRaf = 0;
function startAutoScroll() {
  cancelAnimationFrame(autoRaf);
  const step = () => {
    if (!drag || !drag.moved) return;
    const r = el.scroll.getBoundingClientRect();
    const edge = drag.touch ? 44 : 30;
    let dx = 0, dy = 0;
    // Solo si el dedo va HACIA ese borde (si empezaste cerca del borde y vas al revés, no se mueve)
    const goingL = drag.lastX - drag.startX < -6, goingR = drag.lastX - drag.startX > 6;
    const goingU = drag.lastY - drag.startY < -6, goingD = drag.lastY - drag.startY > 6;
    if (goingL && drag.lastX < r.left + edge) dx = -Math.ceil((r.left + edge - drag.lastX) / 3);
    else if (goingR && drag.lastX > r.right - edge) dx = Math.ceil((drag.lastX - (r.right - edge)) / 3);
    if (dx) {
      const before = el.scroll.scrollLeft;
      if (dx > 0 && el.scroll.scrollLeft + el.scroll.clientWidth >= el.scroll.scrollWidth - 2 && drag.mode !== "trim-l") {
        el.content.style.width = (el.content.offsetWidth + 200) + "px"; // estirar para poder seguir
      }
      el.scroll.scrollLeft = before + dx;
    }
    if (drag.mode === "move") {
      const canScrollInner = el.scroll.scrollHeight > el.scroll.clientHeight + 2;
      if (canScrollInner) {
        if (goingU && drag.lastY < r.top + edge) dy = -Math.ceil((r.top + edge - drag.lastY) / 4);
        else if (goingD && drag.lastY > r.bottom - edge) dy = Math.ceil((drag.lastY - (r.bottom - edge)) / 4);
        if (dy) el.scroll.scrollTop += dy;
      } else {
        // Celular: la página entera se desplaza. Arriba queda la vista previa fija.
        const stage = document.getElementById("stage");
        const sr = stage?.getBoundingClientRect();
        const sticky = stage && getComputedStyle(stage).position === "sticky";
        // PC: la barra superior queda fija arriba; el borde útil empieza debajo de ella
        const bar = document.querySelector(".topbar");
        const barSticky = bar && getComputedStyle(bar).position === "sticky";
        const visibleTop = Math.max(r.top, sticky && sr ? sr.bottom : 0, barSticky ? bar.getBoundingClientRect().bottom : 0, 0);
        const vh = window.innerHeight;
        const wEdge = drag.touch ? edge : 56; // con mouse, zona de auto-desplazamiento más generosa
        if (goingD && drag.lastY > vh - wEdge) dy = Math.ceil((drag.lastY - (vh - wEdge)) / 4);
        else if (goingU && drag.lastY < visibleTop + wEdge && window.scrollY > 0 && r.top < visibleTop) dy = -Math.ceil((visibleTop + wEdge - drag.lastY) / 4);
        if (dy) window.scrollBy(0, dy);
      }
    }
    if (dx || dy) positionDrag();
    autoRaf = requestAnimationFrame(step);
  };
  autoRaf = requestAnimationFrame(step);
}

function onDragUp(e) {
  if (drag && e && e.pointerId !== undefined && drag.pointerId !== undefined && e.pointerId !== drag.pointerId) return;
  document.removeEventListener("pointermove", onDragMove);
  document.removeEventListener("pointerup", onDragUp);
  document.removeEventListener("pointercancel", onDragUp);
  cancelAnimationFrame(autoRaf);
  if (!drag) { document.body.style.cursor = ""; return; }
  const current = drag;
  markDragging(false);
  drag = null;
  current.ghost?.remove();
  current.dropEl?.remove();
  current.snapEl?.remove();
  el.content.querySelectorAll(".drag-source").forEach((n) => n.classList.remove("drag-source"));
  document.querySelectorAll(".tl-lane.hover-target").forEach((l) => l.classList.remove("hover-target"));

  if (current.touch && current.mode === "move" && store.selection?.clipId !== current.clipId) selectClip(current.clipId);
  if (current.moved && current.mode === "move" && e?.type !== "pointercancel") {
    applyMove(current);
  } else if (current.moved && current.mode === "move") {
    // cancelado por el sistema: dejar el clip donde estaba
  }

  if (current.moved) {
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 350);
    touch();
    pendingRender = false;
    emit("project");
    emit("change");
  } else if (pendingRender) {
    pendingRender = false;
    renderTimeline();
  }
}

/** Aplica el movimiento: nuevo inicio + fila/pista de destino (crea filas si hace falta). */
export function applyMove(current) {
  const found = findClip(current.clipId);
  if (!found) return;
  const clip = found.clip;
  clip.start = round(Math.max(0, current.newStart), 3);
  const lane = current.target;
  let trackId = found.track.id;
  let row = ROW_TRACKS.includes(trackId) ? clipRow(clip) : 0;
  if (lane) {
    trackId = lane.dataset.track;
    row = Number(lane.dataset.row) || 0;
  }
  const target = findTrack(trackId);
  if (!target) return;
  if (target !== found.track) {
    found.track.clips.splice(found.index, 1);
    target.clips.push(clip);
    store.selection = { clipId: clip.id, trackId };
  }
  if (ROW_TRACKS.includes(trackId)) {
    // Si en esa fila ya hay algo en ese momento, va a la siguiente libre (o a una nueva)
    const r = freeRow(target, clip.start, clip.duration, row, clip.id);
    if (r) clip.row = r; else delete clip.row;
  } else delete clip.row;
  compactRows(found.track);
  compactRows(target);
  emit("selection", store.selection);
}

/* -------- Pellizcar para zoom (dos dedos) -------- */
let pinch = null;
function bindPinchZoom() {
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  el.scroll.addEventListener("touchstart", (ev) => {
    if (ev.touches.length !== 2 || drag) return;
    cancelLongPress();
    const rect = el.scroll.getBoundingClientRect();
    const midX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2 - rect.left;
    pinch = { d0: dist(ev.touches), z0: store.zoom, anchorT: (el.scroll.scrollLeft + midX) / store.zoom, midX, raf: 0 };
  }, { passive: true });
  el.scroll.addEventListener("touchmove", (ev) => {
    if (!pinch || ev.touches.length !== 2) return;
    if (ev.cancelable) ev.preventDefault();
    const rect = el.scroll.getBoundingClientRect();
    pinch.midX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2 - rect.left;
    pinch.next = pinch.z0 * (dist(ev.touches) / Math.max(10, pinch.d0));
    if (pinch.raf) return;
    pinch.raf = requestAnimationFrame(() => {
      if (!pinch) return;
      pinch.raf = 0;
      relayoutZoom(pinch.next); // sin rehacer el DOM: el navegador sigue entregando los toques
      el.scroll.scrollLeft = Math.max(0, pinch.anchorT * store.zoom - pinch.midX);
    });
  }, { passive: false });
  const end = (ev) => {
    if (pinch && ev.touches.length < 2) {
      cancelAnimationFrame(pinch.raf);
      const keep = el.scroll.scrollLeft;
      pinch = null;
      renderTimeline();
      el.scroll.scrollLeft = keep;
    }
  };
  el.scroll.addEventListener("touchend", end, { passive: true });
  el.scroll.addEventListener("touchcancel", end, { passive: true });
}

/* ---------------- Barra de herramientas ---------------- */
function bindToolbar() {
  $("#btnZoomIn")?.addEventListener("click", () => setZoom(store.zoom * 1.35));
  $("#btnZoomOut")?.addEventListener("click", () => setZoom(store.zoom / 1.35));
  $("#btnFitTimeline")?.addEventListener("click", fitTimeline);
}

/** Cambia el zoom moviendo los clips existentes (para pellizcar sin perder el gesto). */
function relayoutZoom(value) {
  store.zoom = clamp(Math.round(value), 10, 480);
  const pps = store.zoom;
  const duration = Math.max(projectDuration(), store.time) + 6;
  el.content.style.width = Math.max(el.scroll.clientWidth || 600, duration * pps + 60) + "px";
  el.content.querySelectorAll(".tl-clip").forEach((node) => {
    const f = findClip(node.dataset.clip);
    if (!f) return;
    node.style.left = f.clip.start * pps + "px";
    node.style.width = Math.max(10, f.clip.duration * pps) + "px";
  });
  renderRuler();
  updatePlayhead();
  if (el.zoomLabel) el.zoomLabel.textContent = `${Math.round(pps)} px/s`;
}

export function setZoom(value) {
  store.zoom = clamp(Math.round(value), 10, 480);
  renderTimeline();
}

export function fitTimeline() {
  const w = (el.scroll?.clientWidth || 800) - 50;
  const duration = Math.max(4, projectDuration());
  setZoom(w / duration);
}

export function scrollToTime(time, center = false) {
  if (!extrasReady()) return;
  const x = time * store.zoom;
  const w = el.scroll.clientWidth;
  if (center) el.scroll.scrollLeft = Math.max(0, x - w / 2);
  else if (x < el.scroll.scrollLeft || x > el.scroll.scrollLeft + w - 40) {
    el.scroll.scrollLeft = Math.max(0, x - 60);
  }
}
