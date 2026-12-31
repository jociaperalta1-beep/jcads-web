/* ============================================================
   JC VIDEO PRO — Paneles laterales y Estudio IA (Estilo Canva)
   ============================================================ */

import {
  $, $$, store, on, emit, snapshot, touch, addClip, createTextClip,
  isPremium, escapeHtml, fmtTime, bytes, clamp, DEFAULT_FILTER, ANIMATIONS,
  isProAnimation,
} from "./core.js";
import { addMediaClip, removeMedia, mediaLabel, importAudioBlob } from "./media.js";
import { generateAIVideo, estimateSeconds } from "./ai.js";
import { voiceOptionsHTML, savedVoice, rememberVoice, addVoiceToProject, previewVoice, stopPreview as stopVoicePreview, warmUpTTS, VOICE_OPTIONS } from "./voice.js";
import { dictateButton } from "./dictation.js";
import { recordPlaysVideo, setRecordPlaysVideo, recorderSupported } from "./recorder.js";
import {
  FREE_LIBRARY, addFreeTrack, downloadFreeTrack, searchFreeMusic, searchITunes,
  creditText, needsCredit, fmtSeconds,
} from "./music.js";
import {
  getMonetization, openDirectLink, grantReward, canExportWithoutWatermark,
  rewardMinutesLeft, rewardActive, hasProAccess, checkAIQuota, recordAIUse, grantExtraAIUses,
  hasProTipsUnlocked, unlockProTips, formatVideoEmbedUrl,
} from "./monetization.js";
import { toast, confirmAction, openModal, closeModal } from "./ui.js";

let currentPanel = "media";

const TITLES = {
  media: "Medios",
  text: "Texto y títulos",
  audio: "Audio y música",
  voice: "Voz: grabar o voz IA",
  effects: "Filtros y color",
  ai: "Herramientas IA",
};

const FILTER_PRESETS = {
  original: { label: "Original", swatch: "linear-gradient(135deg,#334155,#0f172a)", values: {} },
  cine: { label: "Cine", swatch: "linear-gradient(135deg,#1d4ed8,#0b1026)", values: { brightness: 97, contrast: 118, saturate: 88, sepia: 8, hue: 0, grayscale: 0, blur: 0 } },
  calido: { label: "Cálido", swatch: "linear-gradient(135deg,#f59e0b,#7c2d12)", values: { brightness: 105, contrast: 104, saturate: 118, sepia: 16, hue: -4, grayscale: 0, blur: 0 } },
  frio: { label: "Frío", swatch: "linear-gradient(135deg,#38bdf8,#1e1b4b)", values: { brightness: 102, contrast: 107, saturate: 94, sepia: 0, hue: 9, grayscale: 0, blur: 0 } },
  vivo: { label: "Vívido", swatch: "linear-gradient(135deg,#f43f5e,#7c3aed)", values: { brightness: 105, contrast: 112, saturate: 145, sepia: 0, hue: 0, grayscale: 0, blur: 0 } },
  bn: { label: "B/N", swatch: "linear-gradient(135deg,#e5e7eb,#111827)", values: { brightness: 103, contrast: 114, saturate: 0, grayscale: 100, sepia: 0, hue: 0, blur: 0 } },
  vintage: { label: "Vintage", swatch: "linear-gradient(135deg,#d6b98c,#7c5a3a)", values: { brightness: 105, contrast: 94, saturate: 74, sepia: 34, grayscale: 0, hue: -8, blur: 0 } },
  neon: { label: "Neón", premium: true, swatch: "linear-gradient(135deg,#22d3ee,#a855f7)", values: { brightness: 104, contrast: 121, saturate: 162, sepia: 0, hue: 16, grayscale: 0, blur: 0 } },
  cyber: { label: "Cyber", premium: true, swatch: "linear-gradient(135deg,#f0abfc,#0ea5e9)", values: { brightness: 100, contrast: 126, saturate: 142, sepia: 0, hue: -22, grayscale: 0, blur: 0 } },
  sueno: { label: "Sueño", premium: true, swatch: "linear-gradient(135deg,#c4b5fd,#fbcfe8)", values: { brightness: 108, contrast: 92, saturate: 106, sepia: 4, hue: 6, grayscale: 0, blur: 1 } },
};

const TEXT_PRESETS = [
  { key: "title", label: "Título grande", content: "TU TÍTULO AQUÍ", size: 128, weight: 900, y: 0.28, bgOpacity: 0, color: "#ffffff" },
  { key: "sub", label: "Subtítulo", content: "Un subtítulo que impacta", size: 78, weight: 700, y: 0.8, bgOpacity: 0.55, color: "#ffffff" },
  { key: "quote", label: "Cita", content: "“Crea contenido que conecte”", size: 70, weight: 600, y: 0.5, bgOpacity: 0.42, color: "#ffffff" },
  { key: "watermark", label: "Marca de agua", content: "JC VIDEO PRO", size: 44, weight: 800, y: 0.93, bgOpacity: 0, color: "#d8b4fe" },
];

const musicState = {
  term: "",
  results: [],
  loading: false,
  error: "",
  itTerm: "",
  itResults: [],
  itLoading: false,
  itError: "",
  showItunes: false,
  busy: {},          // id de pista -> "add" | "download"
  previewId: null,
  audio: null,
};
const trackIndex = new Map(); // id -> pista (biblioteca incluida + resultados de búsqueda)
FREE_LIBRARY.forEach((t) => trackIndex.set(t.id, t));

let aiJob = null; // generación de video IA en curso (una a la vez)

let lastTextAnimation = "fade";

export function initPanels() {
  const body = $("#panelBody");
  if (!body) return;

  $("#rail")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".rail-btn[data-panel]");
    if (!btn) return;
    setPanel(btn.dataset.panel);
    if (window.innerWidth <= 980) $("#app")?.classList.add("show-panel");
  });

  body.addEventListener("click", onPanelClick);
  body.addEventListener("change", (e) => {
    if (e.target.id === "recPlayVideo") setRecordPlaysVideo(e.target.checked);
    if (e.target.name === "voicePick") {
      rememberVoice(e.target.value);
      $$(".voice-opt").forEach((l) => l.classList.toggle("on", l.dataset.voice === e.target.value));
    }
  });
  body.addEventListener("keydown", (e) => {
    if (e.target.id === "musicQuery" && e.key === "Enter") {
      e.preventDefault();
      doMusicSearch();
    }
    if (e.target.id === "itunesQuery" && e.key === "Enter") {
      e.preventDefault();
      doItunesSearch();
    }
  });

  on("media", () => {
    if (currentPanel === "media" || currentPanel === "audio") renderPanel();
  });
  on("selection", () => {
    if (currentPanel === "effects") renderPanel();
  });
  on("project", () => {
    if (currentPanel === "effects") renderPanel();
  });

  setPanel("media");
}

export function setPanel(name) {
  if (!TITLES[name]) return;
  if (name === "ai") {
    openAiStudioModal();
    return;
  }
  if (name !== "audio" && musicState.audio) {
    try { musicState.audio.pause(); } catch { /* ignore */ }
    musicState.previewId = null;
  }
  currentPanel = name;
  $$(".rail-btn[data-panel]").forEach((b) => b.classList.toggle("active", b.dataset.panel === name));
  const title = $("#panelTitle");
  if (title) title.textContent = TITLES[name];
  renderPanel();
}

export function renderPanel() {
  const body = $("#panelBody");
  if (!body || !store.project) return;
  if (currentPanel === "media") body.innerHTML = mediaPanelHTML();
  else if (currentPanel === "text") body.innerHTML = textPanelHTML();
  else if (currentPanel === "audio") body.innerHTML = audioPanelHTML();
  else if (currentPanel === "voice") body.innerHTML = voicePanelHTML();
  else if (currentPanel === "effects") body.innerHTML = effectsPanelHTML();
  else if (currentPanel === "ai") body.innerHTML = aiPanelHTML();
}

function mediaPanelHTML() {
  const list = [...store.media.values()].sort((a, b) => b.id.localeCompare(a.id));
  return `
    <div class="import-row">
      <button class="btn primary" data-action="import">
        <svg viewBox="0 0 24 24"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3h16v-3"/></svg>
        Importar archivos
      </button>
    </div>
    <div class="side-label">Biblioteca · ${list.length}</div>
    ${list.length ? `<div class="media-grid">${list.map(mediaCardHTML).join("")}</div>` : `
      <div class="empty-note">
        <strong>Tu biblioteca está vacía</strong>
        Importa videos, fotos o música desde tu dispositivo.<br>
        También puedes arrastrarlos al área de vista previa.
      </div>`}
  `;
}

function mediaCardHTML(media) {
  const isVideo = media.type === "video";
  const isImage = media.type === "image";
  const isAudio = media.type === "audio";
  const thumb = media.thumb
    ? `<img src="${media.thumb}" alt="" loading="lazy">`
    : `<div style="width:100%;height:100%;display:grid;place-items:center;background:linear-gradient(135deg,#064e3b,#0f172a);font-size:18px;color:#6ee7b7">♪</div>`;
  return `
    <div class="media-card" data-media="${media.id}">
      <div class="mc-thumb" data-action="add" title="Añadir a la línea de tiempo">
        ${thumb}
        <span class="mc-kind">${(isVideo ? "VIDEO" : isImage ? "FOTO" : "AUDIO")}</span>
        <span class="mc-dur">${escapeHtml(mediaLabel(media))}</span>
      </div>
      <div class="mc-info">
        <div class="mc-name" title="${escapeHtml(media.name)}">${escapeHtml(media.name)}</div>
        <div class="mc-actions">
          <button class="mc-add" data-action="add">+ ${isAudio ? "Audio" : "Pista"}</button>
          ${isVideo || isImage ? `<button class="mc-add" data-action="overlay">Sup.</button>` : ""}
          ${media.credit ? `<button class="mc-add" data-action="media-credit" title="Copiar crédito de la licencia">©</button>` : ""}
          <button class="mc-del" data-action="delete-media" title="Eliminar de la biblioteca">✕</button>
        </div>
      </div>
    </div>`;
}

function textPanelHTML() {
  return `
    <div class="ai-card" style="margin-bottom:12px">
      <div class="dictate-head"><label>Escribí o dictá tu texto</label>${dictateButton("#quickText")}</div>
      <textarea class="textarea" id="quickText" rows="2" placeholder="Ej: ¡Oferta solo por hoy!"></textarea>
      <button class="btn primary wide" data-action="quick-text-add" style="margin-top:8px">+ Añadir texto en el cursor</button>
    </div>
    <div class="side-label">Añadir texto en el cursor</div>
    <div class="chip-row">
      ${TEXT_PRESETS.map((p) => `<button class="chip" data-action="text-preset" data-preset="${p.key}">${p.label}</button>`).join("")}
    </div>
    <div class="side-label" style="margin-top:16px">Animaciones estilo CapCut</div>
    <div class="chip-row">
      ${Object.entries(ANIMATIONS).filter(([key]) => key !== "none").map(([key, value]) => `
        <button class="chip" data-action="text-anim" data-anim="${key}" title="${value.pro ? "PRO" : "Gratis"}">
          ${value.label}${value.pro ? " · PRO" : ""}
        </button>`).join("")}
    </div>
  `;
}

function trackRowHTML(t) {
  const playing = musicState.previewId === t.id;
  const busy = musicState.busy[t.id];
  const credit = needsCredit(t);
  return `
    <div class="music-row" data-track="${escapeHtml(t.id)}" style="display:flex;gap:8px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:10px;margin-bottom:6px">
      <button class="btn tiny ${playing ? "primary" : "ghost"}" data-action="music-play" title="Escuchar" aria-label="Escuchar" style="width:34px;min-width:34px;padding:6px 0">${playing ? "❚❚" : "▶"}</button>
      <div style="flex:1;min-width:0">
        <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(t.title)}</div>
        <div style="font-size:11px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(t.artist)}${t.mood ? " · " + escapeHtml(t.mood) : ""}${t.duration ? " · " + fmtSeconds(t.duration) : ""}</div>
        <div style="font-size:11px;margin-top:2px">
          <span style="color:#6ee7b7;font-weight:700">${escapeHtml(t.license || "Licencia libre")}</span>
          ${credit ? `· <a href="#" data-action="music-credit" style="color:inherit;text-decoration:underline">copiar crédito</a>` : "· sin crédito obligatorio"}
        </div>
      </div>
      <button class="btn tiny primary" data-action="music-add" ${busy ? "disabled" : ""} title="Añadir al video">${busy === "add" ? "…" : "+ Usar"}</button>
      <button class="btn tiny ghost" data-action="music-download" ${busy ? "disabled" : ""} title="Descargar al teléfono" aria-label="Descargar">${busy === "download" ? "…" : "⬇"}</button>
    </div>`;
}

const VOICE_SAMPLES = {
  es: "Hola, esta es mi voz para tu video.",
  en: "Hi! This is my voice for your video.",
  pt: "Olá! Esta é a minha voz para o seu vídeo.",
};
let voicePreviewing = null;

function voicePanelHTML() {
  const sel = savedVoice();
  const canRec = recorderSupported();
  return `
    <div class="ai-card rec-card">
      <h3>🎤 Grabar mi voz</h3>
      <p>Cuenta 3-2-1, el video se reproduce desde el cursor (${fmtTime(store.time)}) y vos hablás. La grabación queda en la pista <b>Voz</b>, se exporta con el video y la música baja sola mientras hablás.</p>
      <button class="btn rec-big wide" data-action="record-voice" ${canRec ? "" : "disabled"}>🎤 Grabar voz</button>
      ${canRec ? "" : `<p class="mini-help" style="color:#fca5a5">Este navegador no puede grabar audio. Probá con Chrome.</p>`}
      <label class="brand-check" style="margin-top:8px"><input type="checkbox" id="recPlayVideo" ${recordPlaysVideo() ? "checked" : ""}> Reproducir el video mientras grabo</label>
      <p class="mini-help">Consejo: usá auriculares para que la música del video no se grabe junto con tu voz.</p>
    </div>

    <div class="ai-card" style="margin-top:14px">
      <h3>🗣️ Voz con IA (texto a voz)</h3>
      <p>Escribí o dictá el texto, probá las voces y tocá «Añadir voz al video».</p>
      <div class="field-row" style="margin-top:8px">
        <div class="dictate-head"><label>Texto a narrar</label>${dictateButton("#voiceText")}</div>
        <textarea class="textarea" id="voiceText" rows="3" placeholder="Escribe el texto para la voz en off..."></textarea>
      </div>
      <div class="side-label" style="margin-top:10px">Elegí una voz (▶ para escucharla)</div>
      <div class="voice-list">
        ${VOICE_OPTIONS.map((o) => `
          <label class="voice-opt${o.id === sel ? " on" : ""}" data-voice="${o.id}">
            <input type="radio" name="voicePick" value="${o.id}" ${o.id === sel ? "checked" : ""}>
            <span class="voice-name">${escapeHtml(o.label)}</span>
            <button type="button" class="btn tiny ghost" data-action="voice-try" data-voice="${o.id}" aria-label="Escuchar ${escapeHtml(o.label)}">▶ Probar</button>
          </label>`).join("")}
      </div>
      <button class="btn primary wide" data-action="voice-panel-add" style="margin-top:10px">Añadir voz al video</button>
      <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px"><input type="checkbox" id="voiceSubs" checked> Añadir también el subtítulo</label>
    </div>
  `;
}

async function tryVoice(voiceId, btn) {
  if (voicePreviewing === voiceId) { stopVoicePreview(); voicePreviewing = null; resetTryButtons(); return; }
  const lang = voiceId.slice(0, 2);
  const typed = ($("#voiceText")?.value || "").trim();
  const sample = typed ? typed.split(/(?<=[.!?])\s/)[0].slice(0, 160) : (VOICE_SAMPLES[lang] || VOICE_SAMPLES.es);
  stopVoicePreview();
  resetTryButtons();
  voicePreviewing = voiceId;
  if (btn) { btn.disabled = true; btn.textContent = "…"; }
  try {
    const audio = await previewVoice(sample, voiceId);
    if (voicePreviewing !== voiceId) return;
    if (btn) { btn.disabled = false; btn.textContent = "■ Parar"; }
    audio.onended = () => { if (voicePreviewing === voiceId) { voicePreviewing = null; resetTryButtons(); } };
  } catch (err) {
    voicePreviewing = null;
    resetTryButtons();
    toast("No se pudo escuchar la voz, probá de nuevo. " + (err?.message ? "(" + err.message + ")" : ""), "err", 6000);
  }
}
function resetTryButtons() {
  $$("[data-action=voice-try]").forEach((b) => { b.disabled = false; b.textContent = "▶ Probar"; });
}

export function openVoicePanel() {
  setPanel("voice");
  if (window.innerWidth <= 980) $("#app")?.classList.add("show-panel");
}

function audioPanelHTML() {
  const audioList = [...store.media.values()].filter((m) => m.type === "audio");
  const it = musicState;
  return `
    <div class="voice-shortcuts">
      <button class="btn rec-big" data-action="record-voice">🎤 Grabar voz</button>
      <button class="btn accent" data-action="goto-voice-panel">🗣️ Voz con IA (texto a voz)</button>
    </div>
    <div class="import-row" style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn primary" data-action="music-import-phone">📱 Subir música de mi teléfono</button>
    </div>
    <p class="mini-help" style="margin-top:6px">MP3, M4A, WAV, OGG, AAC u OPUS desde tus archivos o descargas.</p>

    <div class="side-label" style="margin-top:14px">Tu audio en este proyecto · ${audioList.length}</div>
    ${audioList.length ? `<div class="media-grid">${audioList.map(mediaCardHTML).join("")}</div>` : `
      <div class="empty-note"><strong>Sin audio todavía</strong>Elige una canción de “Música libre” o sube la tuya.</div>`}

    <div class="ai-card" style="margin-top:16px">
      <h3>🎵 Música libre (canciones completas)</h3>
      <p style="font-size:12px">Puedes usarlas en videos publicados y monetizados (TikTok, YouTube, Reels). Licencia <b>CC BY 4.0</b>: pon el crédito en la descripción del video (botón “copiar crédito”).</p>
      <div style="margin-top:8px">${FREE_LIBRARY.map(trackRowHTML).join("")}</div>
    </div>

    <div class="ai-card" style="margin-top:14px">
      <h3>🔎 Buscar más música libre</h3>
      <p style="font-size:12px">Resultados de Openverse y ccMixter, solo con licencias que permiten uso comercial. Revisa la licencia de cada pista.</p>
      <div style="display:flex;gap:6px;margin-top:8px">
        <input class="text-input" id="musicQuery" placeholder="Ej: happy, piano, lofi, epic" value="${escapeHtml(it.term)}" style="flex:1;min-width:0">
        <button class="btn primary tiny" data-action="music-search">${it.loading ? "…" : "Buscar"}</button>
      </div>
      ${it.error ? `<p class="mini-help" style="color:#fca5a5;margin-top:6px">${escapeHtml(it.error)}</p>` : ""}
      ${it.results.length ? `<div style="margin-top:8px">${it.results.map(trackRowHTML).join("")}</div>` : ""}
    </div>

    <div class="ai-card" style="margin-top:14px;opacity:.92">
      <h3>🔒 Canciones comerciales (iTunes)</h3>
      <p style="font-size:12px"><b>Solo vista previa de 30 s, con derechos de autor.</b> No se pueden usar en videos publicados, por eso no se pueden añadir ni descargar.</p>
      ${it.showItunes ? `
        <div style="display:flex;gap:6px;margin-top:8px">
          <input class="text-input" id="itunesQuery" placeholder="Artista o canción" value="${escapeHtml(it.itTerm)}" style="flex:1;min-width:0">
          <button class="btn ghost tiny" data-action="itunes-search">${it.itLoading ? "…" : "Buscar"}</button>
        </div>
        ${it.itError ? `<p class="mini-help" style="color:#fca5a5;margin-top:6px">${escapeHtml(it.itError)}</p>` : ""}
        ${it.itResults.map((t) => `
          <div class="music-row" data-itunes="${escapeHtml(t.id)}" style="display:flex;gap:8px;align-items:center;padding:6px 0">
            <button class="btn tiny ${musicState.previewId === "it-" + t.id ? "primary" : "ghost"}" data-action="itunes-play" style="min-width:38px">${musicState.previewId === "it-" + t.id ? "❚❚" : "▶"}</button>
            <div style="flex:1;min-width:0;font-size:12px"><b>${escapeHtml(t.title)}</b><br><span style="opacity:.7">${escapeHtml(t.artist)} · solo vista previa</span></div>
          </div>`).join("")}
      ` : `<button class="btn ghost tiny" data-action="itunes-show" style="margin-top:6px">Mostrar vista previa de canciones comerciales</button>`}
    </div>
  `;
}

function effectsPanelHTML() {
  const selected = store.selection ? store.project.tracks.flatMap((t) => t.clips).find((c) => c.id === store.selection.clipId) : null;
  const target = selected && (selected.kind === "video" || selected.kind === "image")
    ? `Aplicar a: <b>${escapeHtml(selected.name || "clip")}</b>`
    : "Selecciona un clip de video o foto";
  const premium = isPremium();
  return `
    <div class="side-label">Filtros de color</div>
    <p class="mini-help" style="margin-bottom:10px">${target}</p>
    <div class="filter-grid">
      ${Object.entries(FILTER_PRESETS).map(([key, p]) => `
        <button class="filter-tile ${p.premium && !premium ? "locked" : ""}" data-action="filter" data-filter="${key}">
          <span class="ft-swatch" style="background:${p.swatch}"></span>${p.label}
        </button>`).join("")}
    </div>
    <button class="btn tiny wide ghost" data-action="filter-all" style="margin-top:12px">Aplicar el filtro a todos</button>
  `;
}

function aiPanelHTML() {
  const quota = checkAIQuota();
  const reward = rewardActive();

  return `
    <div style="margin-bottom:12px; font-weight:700; font-size:15px; display:flex; align-items:center; justify-content:space-between;">
      <span>✨ Estudio IA Profesional</span>
      <button class="btn tiny primary" data-action="open-ai-studio">Ampliar</button>
    </div>

    <!-- Video & Images Card -->
    <div class="ai-card" style="margin-bottom:14px;">
      <h3>🎬 Creador de Video & Imágenes</h3>
      <p>Describe tu idea para generar un vídeo completo con escenas e imágenes reales de Pollinations AI.</p>
      <div class="field-row" style="margin-top:8px">
        <div class="dictate-head"><label>Idea o guion</label>${dictateButton("#panelAiIdea", { big: true })}</div>
        <textarea class="textarea" id="panelAiIdea" rows="3" placeholder="Ej: Paisaje ciberespacial futurista con neón violeta..."></textarea>
      </div>
      <div class="field-row" style="margin-top:8px">
        <label>Escenas</label>
        <select class="select" id="panelAiScenes">
          <option value="3">3 escenas</option>
          <option value="4" selected>4 escenas</option>
          <option value="5">5 escenas</option>
          <option value="6">6 escenas</option>
        </select>
      </div>
      <div class="field-row" style="margin-top:8px">
        <label>Estilo visual</label>
        <select class="select" id="panelAiStyle">
          <option value="cinematico">Cinemático dramático</option>
          <option value="neon">Neón Cyberpunk</option>
          <option value="minimal">Minimalista elegante</option>
          <option value="realista">Fotorealista</option>
          <option value="ilustracion">Ilustración digital</option>
        </select>
      </div>
      <div class="field-row" style="margin-top:8px">
        <label>Imágenes</label>
        <select class="select" id="panelAiMode">
          <option value="auto" selected>Automático: IA + fotos libres si la IA está ocupada (recomendado)</option>
          <option value="photos">Rápido: solo fotos libres (≈20 s)</option>
          <option value="ai">Solo imágenes IA (lento: ≈1 min por escena)</option>
        </select>
      </div>
      <div class="field-row" style="margin-top:8px">
        <label>Voz en off</label>
        <select class="select" id="panelAiVoiceOn">
          <option value="1" selected>Sí, con voz real (recomendado)</option>
          <option value="0">No, solo subtítulos</option>
        </select>
      </div>
      <div class="field-row" style="margin-top:8px">
        <label>Voz del narrador</label>
        <select class="select" id="panelAiVoice">${voiceOptionsHTML()}</select>
      </div>
      <div class="quota-badge" style="margin-top:8px">
        Usos de IA hoy: <strong>${quota.unlimited ? "Ilimitados (Premium/Pro)" : `${quota.remaining} de ${quota.limit} disponibles`}</strong>
      </div>
      <button class="btn primary wide" data-action="panel-ai-create" style="margin-top:10px">Generar Video con IA</button>
    </div>

    <!-- Music Card -->
    <div class="ai-card" style="margin-bottom:14px;">
      <h3>🎵 Música para tu video</h3>
      <p>17 canciones completas de música libre para usar en videos publicados, o sube la tuya desde el teléfono.</p>
      <button class="btn accent wide" data-action="goto-free-music" style="margin-top:8px">Abrir Música libre</button>
    </div>

    <!-- Voiceover Card -->
    <div class="ai-card" style="margin-bottom:14px;">
      <h3>🎙️ Guiones y Voz en Off con IA</h3>
      <p>Convierte texto en voz natural (MP3 real) que queda grabada en el video exportado.</p>
      <div class="field-row" style="margin-top:8px">
        <div class="dictate-head"><label>Texto a narrar</label>${dictateButton("#panelVoiceText")}</div>
        <textarea class="textarea" id="panelVoiceText" rows="3" placeholder="Escribe el texto para la voz en off..."></textarea>
      </div>
      <div class="field-row" style="margin-top:8px">
        <label>Voz</label>
        <select class="select" id="panelVoiceSelect">
          ${voiceOptionsHTML()}
        </select>
      </div>
      <div style="display:flex; gap:8px; margin-top:10px;">
        <button class="btn ghost" data-action="panel-voice-speak" style="flex:1">Escuchar voz</button>
        <button class="btn primary" data-action="panel-voice-add" style="flex:1">Añadir voz al video</button>
      </div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px"><input type="checkbox" id="panelVoiceSubs" checked> Añadir también el subtítulo</label>
    </div>
  `;
}

/* ---------------- Estudio IA Completo (Estilo Canva) ---------------- */
export function openAiStudioModal() {
  const quota = checkAIQuota();
  const reward = rewardActive();

  openModal(`
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
      <h2>✨ Estudio IA Profesional (Estilo Canva)</h2>
      <button class="icon-btn" data-close>✕</button>
    </div>
    <p class="modal-sub">Crea videos con IA, agrega música libre y voces en off.</p>

    <div class="ai-tabs" style="display:flex; gap:8px; margin-bottom:16px; border-bottom:1px solid var(--line); padding-bottom:8px;">
      <button class="btn primary tiny" data-aitab="video">🎬 Creador de Videos & Imágenes</button>
      <button class="btn ghost tiny" data-aitab="music">🎵 Música</button>
      <button class="btn ghost tiny" data-aitab="voice">🎙️ Guiones y Voz en Off</button>
    </div>

    <div id="aiTabContent" style="max-height:58vh; overflow-y:auto; padding-right:6px;">
      <!-- Tab Video/Images -->
      <div class="ai-tab-pane" data-pane="video">
        <div class="ai-card">
          <h3>Creador de Videos con IA</h3>
          <p>Describe tu idea y genera escenas reales con movimiento y títulos animados.</p>
          <div class="field-row" style="margin-top:10px">
            <div class="dictate-head"><label>Idea o descripción amplia</label>${dictateButton("#modalAiIdea", { big: true })}</div>
            <textarea class="textarea" id="modalAiIdea" rows="3" placeholder="Ej: Paisaje ciberespacial futurista con neón violeta y coches voladores..."></textarea>
          </div>
          <div class="field-row" style="margin-top:8px">
            <label>Número de escenas</label>
            <select class="select" id="modalAiScenes">
              <option value="3">3 escenas</option>
              <option value="4" selected>4 escenas</option>
              <option value="5">5 escenas</option>
              <option value="6">6 escenas</option>
            </select>
          </div>
          <div class="field-row" style="margin-top:8px">
            <label>Estilo visual</label>
            <select class="select" id="modalAiStyle">
              <option value="cinematico">Cinemático dramático</option>
              <option value="neon">Neón Cyberpunk</option>
              <option value="minimal">Minimalista elegante</option>
              <option value="realista">Fotorealista</option>
              <option value="ilustracion">Ilustración digital</option>
            </select>
          </div>
          <div class="field-row" style="margin-top:8px">
            <label>Imágenes</label>
            <select class="select" id="modalAiMode">
              <option value="auto" selected>Automático: IA + fotos libres si la IA está ocupada (recomendado)</option>
          <option value="photos">Rápido: solo fotos libres (≈20 s)</option>
          <option value="ai">Solo imágenes IA (lento: ≈1 min por escena)</option>
            </select>
          </div>
          <div class="field-row" style="margin-top:8px">
            <label>Voz en off</label>
            <select class="select" id="modalAiVoiceOn">
              <option value="1" selected>Sí, con voz real (recomendado)</option>
              <option value="0">No, solo subtítulos</option>
            </select>
          </div>
          <div class="field-row" style="margin-top:8px">
            <label>Voz del narrador</label>
            <select class="select" id="modalAiVoice">${voiceOptionsHTML()}</select>
          </div>
          <p class="mini-help" style="margin-top:6px">La IA gratuita crea 1 imagen cada 45 segundos. Si está ocupada, la escena se completa con una foto libre (Wikimedia/Openverse) para que el video siempre se termine.</p>
          <div class="quota-badge" style="margin-top:10px">
            Usos de IA hoy: <strong>${quota.unlimited ? "Ilimitados (Premium/Pro)" : `${quota.remaining} de ${quota.limit} disponibles`}</strong>
          </div>
          <button class="btn primary wide" id="modalAiCreateBtn" style="margin-top:10px">Generar Video Completo con IA</button>
        </div>
      </div>

      <!-- Tab Music -->
      <div class="ai-tab-pane" data-pane="music" style="display:none;">
        <div class="ai-card">
          <h3>Música para tu video</h3>
          <p>Usa canciones completas de <b>Música libre</b> (se pueden publicar, con crédito) o sube tu propia música desde el teléfono.</p>
          <button class="btn accent wide" id="modalGotoFreeMusicBtn" style="margin-top:10px">🎵 Abrir Música libre (17 canciones)</button>
          <div style="margin:14px 0; padding:12px; border:2px dashed var(--line-strong); border-radius:10px; text-align:center;">
            <p style="margin:0 0 8px; font-size:13px; font-weight:600;">Sube tu propia música (.mp3 / .m4a / .wav)</p>
            <button class="btn primary" id="modalUploadMusicBtn">Seleccionar archivo de audio</button>
          </div>
        </div>
      </div>

      <!-- Tab Voice -->
      <div class="ai-tab-pane" data-pane="voice" style="display:none;">
        <div class="ai-card">
          <h3>Guiones y Voz en Off con IA</h3>
          <p>Escribe tu guion: se crea una voz natural (MP3 real) que se añade a la pista <b>Voz</b> y suena en el video exportado.</p>
          <div class="field-row" style="margin-top:10px">
            <div class="dictate-head"><label>Texto a narrar</label>${dictateButton("#modalVoiceText")}</div>
            <textarea class="textarea" id="modalVoiceText" rows="3" placeholder="Escribe el mensaje para la voz en off del video..."></textarea>
          </div>
          <div class="field-row" style="margin-top:8px">
            <label>Voz</label>
            <select class="select" id="modalVoiceSelect">
              ${voiceOptionsHTML()}
            </select>
          </div>
          <div style="display:flex; gap:8px; margin-top:10px;">
            <button class="btn ghost" id="modalVoiceSpeakBtn" style="flex:1">Escuchar voz</button>
            <button class="btn primary" id="modalVoiceAddBtn" style="flex:1">Añadir voz al video</button>
          </div>
          <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px"><input type="checkbox" id="modalVoiceSubs" checked> Añadir también el subtítulo</label>
        </div>
      </div>
    </div>

    <div class="modal-actions" style="margin-top:16px;">
      <button class="btn primary" data-close>Cerrar Estudio IA</button>
    </div>
  `, { wide: true });

  const modal = $("#modal");
  modal?.addEventListener("click", (e) => {
    const tabBtn = e.target.closest("[data-aitab]");
    if (tabBtn) {
      const targetPane = tabBtn.dataset.aitab;
      modal.querySelectorAll("[data-aitab]").forEach(b => {
        b.classList.toggle("primary", b === tabBtn);
        b.classList.toggle("ghost", b !== tabBtn);
      });
      modal.querySelectorAll(".ai-tab-pane").forEach(pane => {
        pane.style.display = pane.dataset.pane === targetPane ? "block" : "none";
      });
    }

    if (e.target.id === "modalUploadMusicBtn") {
      closeModal(true);
      pickPhoneMusic();
    }

    if (e.target.id === "modalGotoFreeMusicBtn") {
      closeModal(true);
      openAudioPanel();
    }

    if (e.target.id === "modalAiCreateBtn") {
      const idea = $("#modalAiIdea")?.value.trim();
      const scenes = Number($("#modalAiScenes")?.value || 4);
      const style = $("#modalAiStyle")?.value || "cinematico";
      const imageMode = $("#modalAiMode")?.value || "auto";
      const voiceover = $("#modalAiVoiceOn")?.value !== "0";
      const voice = $("#modalAiVoice")?.value || savedVoice();
      if (!idea) { toast("Escribe una idea para el video.", "err"); return; }
      rememberVoice(voice);
      closeModal(true);
      runAIVideo({ idea, scenes, style, imageMode, voiceover, voice });
    }
  });

  $("#modalVoiceSpeakBtn")?.addEventListener("click", () => {
    speakWithServer($("#modalVoiceText")?.value, $("#modalVoiceSelect")?.value, $("#modalVoiceSpeakBtn"));
  });

  $("#modalVoiceAddBtn")?.addEventListener("click", async () => {
    const ok = await addVoiceFromUI($("#modalVoiceText")?.value, $("#modalVoiceSelect")?.value,
      $("#modalVoiceSubs")?.checked !== false, $("#modalVoiceAddBtn"));
    if (ok) closeModal(true);
  });
}

/* ---------------- Voz real (MP3 del servidor) ---------------- */
async function speakWithServer(text, voice, btn) {
  text = String(text || "").trim();
  if (!text) { toast("Escribe un texto.", "err"); return; }
  const label = btn?.textContent;
  if (btn) { btn.disabled = true; btn.textContent = "Creando voz…"; }
  try {
    rememberVoice(voice);
    await previewVoice(text, voice || savedVoice());
    toast("Reproduciendo la voz…", "");
  } catch (err) {
    console.warn("[JCVP voz]", err);
    toast("No se pudo crear la voz, probá de nuevo. " + (err?.message ? "(" + err.message + ")" : ""), "err", 6000);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

let voiceBusy = false;
async function addVoiceFromUI(text, voice, subtitles, btn) {
  text = String(text || "").trim();
  if (!text) { toast("Escribe un texto.", "err"); return false; }
  if (voiceBusy) { toast("Ya estoy creando una voz, esperá un momento.", ""); return false; }
  voiceBusy = true;
  const label = btn?.textContent;
  if (btn) { btn.disabled = true; btn.textContent = "Creando voz…"; }
  toast("Creando la voz en off… (puede tardar unos segundos)", "", 4000);
  try {
    rememberVoice(voice);
    const res = await addVoiceToProject(text, { voice: voice || savedVoice(), start: store.time, subtitles });
    toast(`Voz añadida a la pista Voz${subtitles ? " con subtítulo" : ""} (${fmtTime(res.start)} → ${fmtTime(res.end)}). Dale ▶ para escucharla.`, "ok", 6000);
    return true;
  } catch (err) {
    console.warn("[JCVP voz]", err);
    toast("No se pudo crear la voz, probá de nuevo. " + (err?.message ? "(" + err.message + ")" : ""), "err", 7000);
    return false;
  } finally {
    voiceBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

function onPanelClick(e) {
  const actionEl = e.target.closest("[data-action]");
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  if (action === "open-ai-studio" || action === "open-ai-music") {
    openAiStudioModal();
    return;
  }

  if (action === "panel-ai-create") {
    const idea = $("#panelAiIdea")?.value.trim();
    const scenes = Number($("#panelAiScenes")?.value || 4);
    const style = $("#panelAiStyle")?.value || "cinematico";
    const imageMode = $("#panelAiMode")?.value || "auto";
    const voiceover = $("#panelAiVoiceOn")?.value !== "0";
    const voice = $("#panelAiVoice")?.value || savedVoice();
    if (!idea) { toast("Escribe una idea para el video.", "err"); return; }
    rememberVoice(voice);
    runAIVideo({ idea, scenes, style, imageMode, voiceover, voice });
    return;
  }

  if (action === "panel-upload-music" || action === "music-import-phone") {
    pickPhoneMusic();
    return;
  }

  if (action === "goto-free-music") {
    openAudioPanel();
    return;
  }

  if (action.startsWith("music-") || action.startsWith("itunes-")) {
    e.preventDefault();
    onMusicAction(action, actionEl);
    return;
  }

  if (action === "goto-voice-panel") { openVoicePanel(); return; }
  if (action === "record-voice") return; // lo maneja recorder.js
  if (action === "voice-try") {
    e.preventDefault();
    tryVoice(actionEl.dataset.voice, actionEl);
    return;
  }
  if (action === "voice-panel-add") {
    const voice = document.querySelector("input[name=voicePick]:checked")?.value || savedVoice();
    stopVoicePreview(); voicePreviewing = null; resetTryButtons();
    addVoiceFromUI($("#voiceText")?.value, voice, $("#voiceSubs")?.checked !== false, actionEl);
    return;
  }
  if (action === "quick-text-add") {
    const txt = ($("#quickText")?.value || "").trim();
    if (!txt) { toast("Escribí o dictá un texto.", "err"); return; }
    snapshot("Añadir texto");
    const clip = createTextClip({ content: txt, start: store.time, duration: 4, y: 0.5 });
    addClip("t-text", clip);
    store.selection = { clipId: clip.id, trackId: "t-text" };
    emit("selection", store.selection);
    $("#quickText").value = "";
    toast("Texto añadido en " + fmtTime(clip.start) + ".", "ok");
    return;
  }

  if (action === "panel-voice-speak") {
    speakWithServer($("#panelVoiceText")?.value, $("#panelVoiceSelect")?.value, actionEl);
    return;
  }

  if (action === "panel-voice-add") {
    addVoiceFromUI($("#panelVoiceText")?.value, $("#panelVoiceSelect")?.value,
      $("#panelVoiceSubs")?.checked !== false, actionEl);
    return;
  }

  if (action === "import") {
    $("#fileMedia")?.click();
    return;
  }

  if (action === "open-premium") {
    emit("open-premium");
    return;
  }

  if (action === "text-preset") {
    addTextPreset(actionEl.dataset.preset);
    return;
  }

  if (action === "text-anim") {
    applyTextAnimation(actionEl.dataset.anim);
    return;
  }

  if (action === "filter") {
    applyFilter(actionEl.dataset.filter);
    return;
  }

  if (action === "filter-all") {
    applyFilterAll();
    return;
  }

  const media = findMediaFrom(e);
  if (!media) return;

  if (action === "add") {
    const trackId = media.type === "audio" ? "t-audio" : "t-video";
    const clip = addMediaClip(media.id, trackId);
    if (clip) {
      toast("Clip añadido a la línea de tiempo.", "ok");
      emit("project");
    }
    return;
  }

  if (action === "overlay") {
    const clip = addMediaClip(media.id, "t-overlay");
    if (clip) {
      toast("Clip añadido a superposición.", "ok");
      emit("project");
    }
    return;
  }

  if (action === "media-credit") {
    copyText(media.credit).then((ok) => toast(ok ? "Crédito copiado. Pégalo en la descripción de tu video." : media.credit, ok ? "ok" : "", 6000));
    return;
  }

  if (action === "delete-media") {
    removeMedia(media.id);
    emit("project");
    toast("Archivo eliminado de la biblioteca.", "ok");
  }
}

function findMediaFrom(e) {
  const card = e.target.closest("[data-media]");
  return card ? store.media.get(card.dataset.media) : null;
}

function addTextPreset(key) {
  const preset = TEXT_PRESETS.find((p) => p.key === key);
  if (!preset) return;
  snapshot("Añadir texto");
  const clip = createTextClip({
    content: preset.content,
    size: preset.size,
    start: store.time,
    duration: 4,
    y: preset.y,
  });
  clip.text.weight = preset.weight;
  clip.text.bgOpacity = preset.bgOpacity;
  clip.text.color = preset.color;
  clip.text.animation = lastTextAnimation || "fade";
  clip.name = preset.label;
  addClip("t-text", clip);
  store.selection = { clipId: clip.id, trackId: "t-text" };
  emit("selection", store.selection);
  emit("project");
  emit("change");
  toast("Texto añadido.", "ok");
}

function applyTextAnimation(key) {
  if (!ANIMATIONS[key]) return;
  if (isProAnimation(key) && !hasProAccess()) {
    emit("open-premium");
    toast("Esta animación es PRO.", "err");
    return;
  }
  const found = store.selection ? store.project.tracks.flatMap((t) => t.clips).find((c) => c.id === store.selection.clipId) : null;
  if (found && found.kind === "text") {
    snapshot("Animación de texto");
    found.text = found.text || {};
    found.text.animation = key;
    touch();
    emit("change");
    toast(`Animación aplicada: ${ANIMATIONS[key].label}`, "ok");
  } else {
    lastTextAnimation = key;
    toast(`Próximo texto usará: ${ANIMATIONS[key].label}`, "ok");
  }
}

function applyFilter(key) {
  const preset = FILTER_PRESETS[key];
  if (!preset) return;
  if (preset.premium && !isPremium()) {
    emit("open-premium");
    toast("Este filtro es Premium.", "err");
    return;
  }
  const found = store.selection ? store.project.tracks.flatMap((t) => t.clips).find((c) => c.id === store.selection.clipId) : null;
  if (!found || (found.kind !== "video" && found.kind !== "image")) {
    toast("Selecciona un clip de video o foto para aplicar el filtro.", "err");
    return;
  }
  snapshot("Aplicar filtro");
  found.filter = { ...DEFAULT_FILTER, ...(preset.values || {}) };
  touch();
  emit("change");
  toast(`Filtro aplicado: ${preset.label}`, "ok");
}

function applyFilterAll() {
  snapshot("Aplicar filtro a todos");
  const visualClips = store.project.tracks.filter((t) => t.id === "t-video" || t.id === "t-overlay").flatMap((t) => t.clips);
  if (!visualClips.length) {
    toast("No hay clips visuales en el proyecto.", "err");
    return;
  }
  toast("Filtro aplicado a todos los clips visuales.", "ok");
}

/* ---------------- Generación de video IA con barra de progreso ---------------- */

function progressBox() {
  let box = document.getElementById("aiProgress");
  if (!box) {
    box = document.createElement("div");
    box.id = "aiProgress";
    box.setAttribute("role", "status");
    box.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:9999;max-width:460px;margin:0 auto;background:#111827;color:#fff;border:1px solid rgba(168,85,247,.6);border-radius:14px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.45);font-size:13px";
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <strong>✨ Creando video con IA</strong>
        <button type="button" data-ai-cancel class="btn tiny ghost">Cancelar</button>
      </div>
      <div data-ai-msg style="margin:8px 0 8px;line-height:1.35">Preparando…</div>
      <div style="height:6px;background:rgba(255,255,255,.15);border-radius:6px;overflow:hidden">
        <div data-ai-bar style="height:100%;width:2%;background:linear-gradient(90deg,#a855f7,#22d3ee);transition:width .4s"></div>
      </div>
      <div data-ai-hint style="margin-top:6px;font-size:11px;opacity:.7"></div>`;
    document.body.appendChild(box);
  }
  return box;
}

function runAIVideo({ idea, scenes, style, imageMode, voiceover = true, voice = savedVoice() }) {
  if (aiJob) {
    toast("Ya hay un video con IA en preparación. Espera a que termine o cancélalo.", "err", 5000);
    return;
  }
  if (navigator.onLine === false) {
    toast("No hay conexión a internet. Conéctate y vuelve a intentar.", "err", 6000);
    return;
  }
  const controller = new AbortController();
  aiJob = controller;
  const box = progressBox();
  box.hidden = false;
  const secs = estimateSeconds(scenes, imageMode);
  box.querySelector("[data-ai-hint]").textContent = `Tiempo aproximado: ${secs >= 60 ? Math.round(secs / 60) + " min" : secs + " s"}. Puedes seguir editando mientras tanto; no cierres la página.`;
  box.querySelector("[data-ai-cancel]").onclick = () => controller.abort();
  const setP = ({ pct, message }) => {
    box.querySelector("[data-ai-msg]").textContent = message || "";
    box.querySelector("[data-ai-bar]").style.width = `${clamp(pct || 0, 2, 100)}%`;
  };
  // Evitar que el teléfono apague la pantalla durante la espera (si el navegador lo permite)
  let wakeLock = null;
  try { navigator.wakeLock?.request("screen").then((l) => { wakeLock = l; }).catch(() => {}); } catch { /* ignore */ }

  if (voiceover) warmUpTTS();
  generateAIVideo({ idea, scenes, style, imageMode, voiceover, voice, signal: controller.signal, onProgress: setP })
    .then((res) => {
      const parts = [];
      if (res.aiImages) parts.push(`${res.aiImages} con IA`);
      if (res.freePhotos) parts.push(`${res.freePhotos} con fotos libres`);
      if (res.colorBackgrounds) parts.push(`${res.colorBackgrounds} con fondo de color porque la IA y las fotos no respondieron`);
      const voiceTxt = res.voiceClips ? ` con voz en off (${res.voiceClips} ${res.voiceClips === 1 ? "parte" : "partes"})` : "";
      toast(`¡Video listo! ${res.count} escenas${voiceTxt}${parts.length ? " (" + parts.join(", ") + ")" : ""}. Dale ▶ para verlo.`, "ok", 7000);
      if (res.voiceRequested && res.voiceFailed === -1) {
        toast("No se pudo crear la voz, probá de nuevo. El video quedó con subtítulos; podés añadir la voz desde Herramientas IA → Añadir voz al video.", "err", 10000);
      } else if (res.voiceRequested && res.voiceFailed > 0) {
        toast(`La voz no se pudo crear en ${res.voiceFailed} escena(s); esas quedaron solo con subtítulo.`, "", 8000);
      }
      if (res.credits?.length) {
        toast("Algunas fotos piden crédito: está guardado en cada foto de la biblioteca.", "", 6000);
        console.info("[JCVP IA] Créditos de fotos:\n" + res.credits.join("\n"));
      }
    })
    .catch((err) => {
      if (err?.name === "AbortError") toast("Generación cancelada.", "", 4000);
      else toast("No se pudo crear el video: " + (err?.message || err), "err", 8000);
    })
    .finally(() => {
      aiJob = null;
      box.hidden = true;
      try { wakeLock?.release?.(); } catch { /* ignore */ }
    });
}

/* ---------------- Música ---------------- */

function openAudioPanel() {
  setPanel("audio");
  if (window.innerWidth <= 980) $("#app")?.classList.add("show-panel");
}

function pickPhoneMusic() {
  const input = document.createElement("input");
  input.type = "file";
  // audio/* abre el selector de archivos de Android; las extensiones ayudan a algunos gestores
  input.accept = "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac";
  input.style.display = "none";
  document.body.appendChild(input);
  input.onchange = async () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    try {
      toast("Cargando tu música…", "");
      const mediaId = await importAudioBlob(file, { name: file.name.replace(/\.[^.]+$/, ""), fileName: file.name, source: "Mi teléfono" });
      const clip = addMediaClip(mediaId, "t-audio");
      emit("project");
      if (currentPanel !== "audio") openAudioPanel(); else renderPanel();
      toast(clip ? "Tu música se añadió a la pista de audio." : "Tu música está en la biblioteca.", "ok");
    } catch (err) {
      toast("No se pudo leer ese archivo de audio. Prueba con MP3 o M4A.", "err", 6000);
    }
  };
  input.click();
}

function stopPreview() {
  if (musicState.audio) {
    try { musicState.audio.pause(); } catch { /* ignore */ }
  }
  musicState.previewId = null;
}

function togglePreview(id, url) {
  if (musicState.previewId === id) {
    stopPreview();
    renderPanel();
    return;
  }
  stopPreview();
  if (!musicState.audio) {
    musicState.audio = new Audio();
    musicState.audio.preload = "none";
    musicState.audio.addEventListener("ended", () => { musicState.previewId = null; if (currentPanel === "audio") renderPanel(); });
    musicState.audio.addEventListener("error", () => {
      if (musicState.previewId) toast("No se pudo reproducir la vista previa.", "err");
      musicState.previewId = null;
      if (currentPanel === "audio") renderPanel();
    });
  }
  musicState.audio.src = url;
  musicState.previewId = id;
  musicState.audio.play().catch(() => {
    musicState.previewId = null;
    toast("Toca de nuevo ▶ para escuchar.", "");
    renderPanel();
  });
  renderPanel();
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* ignore */ }
    ta.remove();
    return ok;
  }
}

async function onMusicAction(action, el) {
  if (action === "music-search") return doMusicSearch();
  if (action === "itunes-search") return doItunesSearch();
  if (action === "itunes-show") { musicState.showItunes = true; renderPanel(); return; }
  if (action === "itunes-play") {
    const id = el.closest("[data-itunes]")?.dataset.itunes;
    const t = musicState.itResults.find((x) => x.id === id);
    if (t) togglePreview("it-" + t.id, t.previewUrl);
    return;
  }

  const id = el.closest("[data-track]")?.dataset.track;
  const track = trackIndex.get(id);
  if (!track) return;

  if (action === "music-play") { togglePreview(track.id, track.previewUrl || track.url); return; }

  if (action === "music-credit") {
    const ok = await copyText(creditText(track));
    toast(ok ? "Crédito copiado. Pégalo en la descripción de tu video." : creditText(track), ok ? "ok" : "", 6000);
    return;
  }

  if (action === "music-add" || action === "music-download") {
    if (musicState.busy[track.id]) return;
    musicState.busy[track.id] = action === "music-add" ? "add" : "download";
    renderPanel();
    try {
      if (action === "music-add") {
        toast(`Descargando "${track.title}"…`, "");
        const mediaId = await addFreeTrack(track);
        const clip = addMediaClip(mediaId, "t-audio");
        emit("project");
        toast(clip ? `"${track.title}" añadida a la pista de audio. Recuerda poner el crédito.` : "Añadida a la biblioteca.", "ok", 5000);
      } else {
        await downloadFreeTrack(track);
        toast(`"${track.title}" descargada en tu teléfono.`, "ok");
      }
    } catch (err) {
      toast("No se pudo " + (action === "music-add" ? "añadir" : "descargar") + " la canción: " + (err?.message || err), "err", 6000);
    } finally {
      delete musicState.busy[track.id];
      if (currentPanel === "audio") renderPanel();
    }
  }
}

async function doMusicSearch() {
  const q = ($("#musicQuery")?.value || "").trim();
  musicState.term = q;
  if (q.length < 2) { toast("Escribe al menos 2 letras (en inglés da más resultados: happy, piano…).", "err"); return; }
  musicState.loading = true;
  musicState.error = "";
  renderPanel();
  try {
    const results = await searchFreeMusic(q);
    results.forEach((t) => trackIndex.set(t.id, t));
    musicState.results = results;
    if (!results.length) musicState.error = "Sin resultados. Prueba otra palabra en inglés (happy, piano, epic, lofi).";
  } catch (err) {
    musicState.results = [];
    musicState.error = err?.message || "La búsqueda no está disponible ahora.";
  } finally {
    musicState.loading = false;
    renderPanel();
  }
}

async function doItunesSearch() {
  const q = ($("#itunesQuery")?.value || "").trim();
  musicState.itTerm = q;
  if (!q) return;
  musicState.itLoading = true;
  musicState.itError = "";
  renderPanel();
  try {
    musicState.itResults = await searchITunes(q, 10);
    if (!musicState.itResults.length) musicState.itError = "Sin resultados.";
  } catch (err) {
    musicState.itResults = [];
    musicState.itError = err?.message || "iTunes no responde.";
  } finally {
    musicState.itLoading = false;
    renderPanel();
  }
}
