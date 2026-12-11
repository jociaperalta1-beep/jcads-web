/* ============================================================
   JC VIDEO PRO — Creador de video con IA (Pollinations, sin clave)
   Genera narración, imágenes y clips animados reales.

   Límites reales del servicio gratuito de Pollinations (dic. 2026):
   - 1 imagen cada 45 s por IP (responde 402 FREE_LIMIT si se pide antes).
   - Cuando está saturado responde 503 y ese intento TAMBIÉN gasta el turno de 45 s.
   Por eso las imágenes se piden de a una, esperando el turno, con reintento,
   y si la IA sigue ocupada se usa una foto libre (Wikimedia Commons / Openverse)
   para que el video SIEMPRE se termine.
   ============================================================ */

import {
  store, projectDuration, uid, clamp, snapshot, addClip, createTextClip,
  touch, emit, DEFAULT_FILTER, DEFAULT_TRANSFORM, visualEnd,
} from "./core.js";
import { importImageBlob } from "./media.js";
import { createVoiceMedia, addVoiceClipFromMedia, warmUpTTS, DEFAULT_VOICE } from "./voice.js";

const IMAGE_API = "https://image.pollinations.ai/prompt/";
const TEXT_API = "https://text.pollinations.ai/";
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const OPENVERSE_API = "https://api.openverse.org/v1/images/";

const FREE_SLOT_MS = 46000;        // 1 imagen cada 45 s por IP (+1 s de margen)
const IMAGE_TIMEOUT_MS = 75000;
const TEXT_TIMEOUT_MS = 30000;
const AI_TRIES_PER_SCENE = 2;

const STYLE_PROMPTS = {
  cinematico: "cinematic photography, dramatic lighting, shallow depth of field, rich colors",
  neon: "neon cyberpunk lighting, vivid violet and cyan colors, futuristic atmosphere",
  minimal: "minimalist composition, clean background, elegant negative space",
  realista: "photorealistic, natural light, sharp details, documentary style",
  ilustracion: "premium digital illustration, vibrant colors, artistic detail",
};

const SCENE_PROMPTS = [
  "wide establishing shot with strong composition",
  "medium shot with dramatic light and depth",
  "close-up with rich texture and detail",
  "aerial or elevated view with scale",
  "low angle composition with energy",
  "soft ambient final shot with atmosphere",
];

const MOTIONS = {
  zoomIn: { zoomFrom: 1.02, zoomTo: 1.14, panFromX: 0, panToX: 0, panFromY: 0, panToY: 0 },
  zoomOut: { zoomFrom: 1.14, zoomTo: 1.02, panFromX: 0, panToX: 0, panFromY: 0, panToY: 0 },
  panLeft: { zoomFrom: 1.12, zoomTo: 1.12, panFromX: 0.035, panToX: -0.035, panFromY: 0, panToY: 0 },
  panRight: { zoomFrom: 1.12, zoomTo: 1.12, panFromX: -0.035, panToX: 0.035, panFromY: 0, panToY: 0 },
  panUp: { zoomFrom: 1.12, zoomTo: 1.12, panFromX: 0, panToX: 0, panFromY: 0.035, panToY: -0.035 },
  panDown: { zoomFrom: 1.12, zoomTo: 1.12, panFromX: 0, panToX: 0, panFromY: -0.035, panToY: 0.035 },
};
const MOTION_KEYS = Object.keys(MOTIONS);

/* Momento del último pedido de imagen a Pollinations (para respetar el turno de 45 s). */
let lastImageRequestAt = 0;

class AbortedError extends Error {
  constructor() { super("Generación cancelada"); this.name = "AbortError"; }
}

function aiDims() {
  const w = store.project?.width || 1080;
  const h = store.project?.height || 1920;
  const long = 1024;
  if (w === h) return { w: 768, h: 768 };
  if (w > h) return { w: long, h: Math.round((long * h) / w / 2) * 2 };
  return { w: Math.round((long * w) / h / 2) * 2, h: long };
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new AbortedError());
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new AbortedError()); }, { once: true });
  });
}

/* Espera mostrando una cuenta regresiva (cada segundo) */
async function countdown(ms, signal, onTick) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    onTick?.(Math.ceil((end - Date.now()) / 1000));
    await sleep(Math.min(1000, Math.max(0, end - Date.now())), signal);
  }
}

async function fetchWithTimeout(url, ms, signal, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const relay = () => controller.abort();
  signal?.addEventListener("abort", relay, { once: true });
  try {
    return await fetch(url, { ...init, signal: controller.signal, mode: "cors", cache: "no-store" });
  } catch (err) {
    if (signal?.aborted) throw new AbortedError();
    if (err?.name === "AbortError") throw new Error("El servicio tardó demasiado en responder");
    throw new Error("Sin conexión con el servicio (revisa tu internet)");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", relay);
  }
}

/* Lee "Retry after 32s" del cuerpo JSON o el header Retry-After */
async function retryAfterMs(res) {
  let secs = Number(res.headers.get("retry-after")) || 0;
  try {
    const data = await res.clone().json();
    const msg = String(data?.error?.message || data?.message || "");
    const m = msg.match(/retry after (\d+)\s*s/i);
    if (m) secs = Math.max(secs, Number(m[1]));
  } catch { /* cuerpo no JSON */ }
  return secs * 1000;
}

function cleanLine(line) {
  return String(line || "")
    .replace(/^```[\s\S]*?```$/g, "")
    .replace(/^\s*[-*•]\s*/, "")
    .replace(/^\s*\d+[.)-]\s*/, "")
    .replace(/^["“'«]+|["”'»]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseNarration(text, count) {
  const raw = String(text || "").replace(/```/g, "").trim();
  const lines = raw.split(/\n+/).map(cleanLine).filter((line) => line.length > 2);
  const sentences = raw.split(/(?<=[.!?])\s+/).map(cleanLine).filter((line) => line.length > 2);
  const merged = [...lines, ...sentences].filter((line, index, arr) => arr.indexOf(line) === index);
  return merged.slice(0, count).map((line) => line.slice(0, 120));
}

function fallbackNarration(idea, count) {
  const topic = idea.trim().replace(/[.!?]+$/, "");
  const base = [
    `Descubre ${topic}`,
    "Una historia que despierta los sentidos",
    "Cada plano cuenta una emoción",
    "Imagina, crea y comparte",
    "El futuro se ve mejor en movimiento",
    "Tu marca merece brillar",
  ];
  return Array.from({ length: count }, (_, i) => base[i % base.length]);
}

/* Texto con IA: 2 intentos con espera corta; si falla, devuelve null */
async function askText(prompt, signal) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const url = `${TEXT_API}${encodeURIComponent(prompt)}?seed=${Math.floor(Math.random() * 1e9)}`;
      const res = await fetchWithTimeout(url, TEXT_TIMEOUT_MS, signal);
      if (res.ok) {
        const text = (await res.text()).trim();
        if (text && !text.startsWith("{")) return text;
      } else if (attempt === 0) {
        const wait = Math.min(15000, (await retryAfterMs(res)) || 4000);
        await sleep(wait, signal);
        continue;
      }
    } catch (err) {
      if (err instanceof AbortedError) throw err;
      console.warn("[JCVP IA] texto", err);
      if (attempt === 0) await sleep(2500, signal);
    }
  }
  return null;
}

export async function generateNarration(idea, count, signal) {
  const prompt = [
    `Escribe exactamente ${count} frases muy cortas en español para narrar un video vertical sobre: ${idea}.`,
    "Cada frase debe tener máximo 12 palabras, ser original, emocional y no incluir numeración, comillas ni explicaciones.",
    "Devuelve solo las frases, una por línea.",
    "Al final agrega una última línea que empiece con KEYWORDS: y 2 a 4 palabras clave en inglés para buscar una foto de este tema.",
  ].join(" ");
  // Un solo pedido de texto (el servicio gratuito limita los pedidos seguidos por IP)
  const text = await askText(prompt, signal);
  const kwMatch = String(text || "").match(/KEYWORDS?\s*:\s*(.+)/i);
  const keywords = kwMatch ? kwMatch[1].replace(/[^a-zA-Z\s-]/g, " ").replace(/\s+/g, " ").trim().toLowerCase() : "";
  const body = String(text || "").replace(/KEYWORDS?\s*:.*$/gim, "");
  const lines = parseNarration(body, count);
  if (lines.length >= count) return { lines: lines.slice(0, count), fallback: false, keywords };
  const missing = fallbackNarration(idea, count).slice(lines.length);
  return { lines: [...lines, ...missing].slice(0, count), fallback: true, keywords };
}

const ES_EN = {
  gato: "cat", perro: "dog", luna: "moon", sol: "sun", mar: "sea", playa: "beach", ciudad: "city", noche: "night",
  bosque: "forest", montana: "mountain", rio: "river", coche: "car", auto: "car", comida: "food", cafe: "coffee",
  flores: "flowers", flor: "flower", espacio: "space", astronauta: "astronaut", futuro: "future", amor: "love",
  familia: "family", ninos: "children", nino: "child", mujer: "woman", hombre: "man", deporte: "sport", futbol: "football",
  musica: "music", tecnologia: "technology", negocio: "business", dinero: "money", lluvia: "rain", nieve: "snow",
  cielo: "sky", estrellas: "stars", caballo: "horse", pajaro: "bird", pajaros: "birds", campo: "countryside",
  paraguay: "paraguay", iglesia: "church", casa: "house", tienda: "shop", ropa: "clothes", moda: "fashion",
};

function quickKeywords(idea) {
  const words = idea.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").split(/\s+/);
  const en = words.map((w) => ES_EN[w]).filter(Boolean);
  if (en.length) return [...new Set(en)].slice(0, 3).join(" ");
  return words.filter((w) => w.length > 3).slice(0, 3).join(" ");
}

async function englishKeywords(idea, signal) {
  const quick = quickKeywords(idea);
  if (quick) return quick;
  const text = await askText(
    `Translate this video idea into 2 to 4 simple English keywords for searching a stock photo. Reply with only the keywords separated by spaces, nothing else: ${idea}`,
    signal,
  );
  const kw = String(text || "").replace(/[^a-zA-Z\s-]/g, " ").replace(/\s+/g, " ").trim();
  if (kw && kw.split(" ").length <= 8) return kw.toLowerCase();
  return idea.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9\s]/g, " ").trim();
}

/* ---------- Imagen IA (Pollinations) ---------- */

class BusyError extends Error {}

async function pollinationsImage(prompt, seed, dims, model, signal, onWait) {
  // Respetar el turno gratuito: 1 pedido cada 45 s por IP
  const wait = lastImageRequestAt + FREE_SLOT_MS - Date.now();
  if (lastImageRequestAt && wait > 0) await countdown(wait, signal, onWait);
  lastImageRequestAt = Date.now();

  const url = `${IMAGE_API}${encodeURIComponent(prompt)}?width=${dims.w}&height=${dims.h}&seed=${seed}&nologo=true&model=${model}`;
  const res = await fetchWithTimeout(url, IMAGE_TIMEOUT_MS, signal);
  if (res.status === 402 || res.status === 429 || res.status === 503 || res.status === 502 || res.status === 504) {
    const ms = await retryAfterMs(res);
    // 402 = turno gratuito no cumplido: el servidor dice cuántos segundos faltan
    if (res.status === 402 && ms) lastImageRequestAt = Date.now() + ms - FREE_SLOT_MS;
    throw new BusyError(res.status === 402 ? "Límite gratuito de la IA (1 imagen cada 45 s)" : "La IA de imágenes está saturada");
  }
  if (!res.ok) throw new Error(`La IA de imágenes respondió ${res.status}`);
  const type = res.headers.get("content-type") || "";
  if (!type.startsWith("image/")) throw new Error("La IA no devolvió una imagen válida");
  const blob = await res.blob();
  if (blob.size < 1024) throw new Error("La imagen generada llegó vacía");
  return blob;
}

/* ---------- Fotos libres (Wikimedia Commons y Openverse) ---------- */

const photoCache = new Map(); // keywords -> lista de candidatas

function stripHtml(s) {
  const div = document.createElement("div");
  div.innerHTML = String(s || "");
  return (div.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80);
}

function allowedLicense(lic) {
  const l = String(lic || "").toLowerCase();
  if (!l) return false;
  if (l.includes("nc") || l.includes("nd") || l.includes("fair use") || l.includes("non-free")) return false;
  return l.includes("cc0") || l.includes("public domain") || l.includes("pd") || l.includes("cc by") || l.includes("cc-by") || l === "attribution";
}

async function commonsCandidates(keywords, vertical, signal) {
  const params = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: `${keywords} filetype:bitmap`, gsrnamespace: "6",
    gsrlimit: "24", prop: "imageinfo", iiprop: "url|size|mime|extmetadata",
    iiextmetadatafilter: "LicenseShortName|Artist", iiurlwidth: "960", format: "json", origin: "*",
  });
  const res = await fetchWithTimeout(`${COMMONS_API}?${params}`, 20000, signal);
  if (!res.ok) throw new Error(`Wikimedia ${res.status}`);
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  return pages.map((p) => {
    const ii = p.imageinfo?.[0] || {};
    const meta = ii.extmetadata || {};
    return {
      url: ii.thumburl || ii.url,
      width: ii.width, height: ii.height, mime: ii.mime,
      license: meta.LicenseShortName?.value || "",
      author: stripHtml(meta.Artist?.value) || "Autor en Wikimedia Commons",
      page: ii.descriptionurl || "",
      source: "Wikimedia Commons",
    };
  }).filter((c) => c.url && /jpe?g|png|webp/.test(c.mime || "") && allowedLicense(c.license))
    .sort((a, b) => {
      const pd = (c) => (/cc0|public domain/i.test(c.license) ? 0 : 1);
      const ori = (c) => (vertical ? (c.height >= c.width ? 0 : 1) : 0);
      return pd(a) + ori(a) - (pd(b) + ori(b));
    });
}

async function openverseCandidates(keywords, signal) {
  const params = new URLSearchParams({ q: keywords, license: "cc0,pdm,by,by-sa", page_size: "20", mature: "false" });
  const res = await fetchWithTimeout(`${OPENVERSE_API}?${params}`, 20000, signal);
  if (!res.ok) throw new Error(`Openverse ${res.status}`);
  const data = await res.json();
  return (data.results || []).map((r) => ({
    url: r.thumbnail || r.url,
    width: r.width, height: r.height,
    license: `${String(r.license || "").toUpperCase() === "PDM" ? "Dominio público" : "CC " + String(r.license || "").toUpperCase()} ${r.license_version || ""}`.trim(),
    author: r.creator || "Autor en Openverse",
    page: r.foreign_landing_url || "",
    source: "Openverse",
  })).filter((c) => c.url);
}

async function freePhoto(keywords, index, vertical, signal) {
  const key = keywords.toLowerCase();
  if (!photoCache.has(key)) {
    let list = [];
    for (const fn of [() => commonsCandidates(keywords, vertical, signal), () => openverseCandidates(keywords, signal)]) {
      try { list = await fn(); } catch (err) {
        if (err instanceof AbortedError) throw err;
        console.warn("[JCVP IA] fotos libres", err);
      }
      if (list.length) break;
    }
    // Si la búsqueda exacta no trae nada, probar con la primera palabra
    if (!list.length && key.includes(" ")) {
      try { list = await commonsCandidates(key.split(" ")[0], vertical, signal); } catch { /* ignorar */ }
    }
    photoCache.set(key, list);
  }
  const list = photoCache.get(key) || [];
  for (let k = 0; k < Math.min(list.length, 4); k++) {
    const cand = list[(index + k) % list.length];
    try {
      const res = await fetchWithTimeout(cand.url, 30000, signal);
      if (!res.ok) continue;
      const blob = await res.blob();
      if (blob.size < 2048 || !String(blob.type).startsWith("image/")) continue;
      return { blob, credit: cand };
    } catch (err) {
      if (err instanceof AbortedError) throw err;
    }
  }
  return null;
}

/* Último recurso: fondo degradado generado en el teléfono (sin internet) */
async function gradientImage(dims, index) {
  const canvas = document.createElement("canvas");
  canvas.width = dims.w;
  canvas.height = dims.h;
  const ctx = canvas.getContext("2d");
  const palettes = [["#7c3aed", "#0f172a"], ["#0ea5e9", "#1e1b4b"], ["#f43f5e", "#312e81"], ["#10b981", "#0f172a"], ["#f59e0b", "#7c2d12"], ["#a855f7", "#0c4a6e"]];
  const [a, b] = palettes[index % palettes.length];
  const g = ctx.createLinearGradient(0, 0, dims.w, dims.h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, dims.w, dims.h);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.9));
}

/* ---------- Generador principal ---------- */

/**
 * @param {object} opts
 * @param {string} opts.idea
 * @param {number} opts.scenes 3–6
 * @param {string} opts.style
 * @param {"auto"|"ai"|"photos"} opts.imageMode
 *   auto   = IA y, si está ocupada, foto libre (recomendado)
 *   ai     = solo IA (espera los turnos; si falla del todo usa foto libre igual)
 *   photos = solo fotos libres (rápido)
 * @param {AbortSignal} opts.signal
 * @param {(p:{phase:string,pct:number,message:string})=>void} opts.onProgress
 */
export async function generateAIVideo({
  idea, scenes = 4, style = "cinematico", imageMode = "auto", voiceover = true, voice = DEFAULT_VOICE,
  signal, onProgress = () => {},
} = {}) {
  const cleanIdea = String(idea || "").trim();
  if (!cleanIdea) throw new Error("Escribe una idea para el video");
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error("No hay conexión a internet");
  const count = clamp(Math.round(Number(scenes) || 4), 3, 6);
  const styleText = STYLE_PROMPTS[style] || STYLE_PROMPTS.cinematico;
  const dims = aiDims();
  const vertical = dims.h > dims.w;
  const seedBase = Math.floor(Math.random() * 1e9);
  const pctFor = (i, frac = 0) => 10 + Math.round(((i + frac) / count) * 80);

  onProgress({ phase: "script", pct: 3, message: "Escribiendo la narración con IA…" });
  const narration = await generateNarration(cleanIdea, count, signal);

  // Voz en off: se pide en paralelo con las imágenes (el servidor de voz crea un MP3 por escena)
  let voicePromise = null;
  if (voiceover) {
    warmUpTTS();
    voicePromise = (async () => {
      const out = new Array(count).fill(null);
      let failed = 0;
      for (let i = 0; i < count; i++) {
        const line = String(narration.lines[i] || "").trim();
        if (!line) continue;
        if (signal?.aborted) break;
        try {
          out[i] = await createVoiceMedia(line, voice, { signal });
        } catch (err) {
          if (err?.name === "AbortError") break;
          console.warn("[JCVP IA] voz escena", i + 1, err);
          failed += 1;
        }
      }
      return { out, failed };
    })();
  }

  let keywords = narration.keywords || null;
  const getKeywords = async () => {
    if (!keywords) keywords = await englishKeywords(cleanIdea, signal);
    return keywords;
  };
  if (imageMode === "photos") {
    onProgress({ phase: "script", pct: 8, message: "Buscando fotos libres para tu idea…" });
    await getKeywords();
  }

  const generated = [];
  const credits = [];
  let aiOk = 0;
  let photoCount = 0;
  let colorCount = 0;
  let aiFailStreak = 0;
  let model = "flux";

  for (let i = 0; i < count; i++) {
    if (signal?.aborted) throw new AbortedError();
    const label = `Escena ${i + 1} de ${count}`;
    const sceneText = `${cleanIdea}. ${SCENE_PROMPTS[i % SCENE_PROMPTS.length]}. ${styleText}. ${vertical ? "vertical" : "horizontal"} composition, high detail, no text, no logos, no watermark.`;
    let blob = null;
    let credit = null;

    // En modo automático, si la IA falló en 2 escenas seguidas, el resto va con fotos libres
    const tryAI = imageMode === "ai" || (imageMode === "auto" && aiFailStreak < 2);
    if (tryAI) {
      for (let attempt = 0; attempt < AI_TRIES_PER_SCENE && !blob; attempt++) {
        try {
          onProgress({ phase: "image", pct: pctFor(i), message: `${label}: creando imagen con IA…` });
          blob = await pollinationsImage(sceneText, seedBase + i * 977 + attempt, dims, model, signal, (s) => {
            onProgress({ phase: "wait", pct: pctFor(i), message: `${label}: esperando el turno gratuito de la IA (${s} s)…` });
          });
        } catch (err) {
          if (err instanceof AbortedError) throw err;
          console.warn("[JCVP IA] imagen", err);
          if (err instanceof BusyError) model = model === "flux" ? "turbo" : "flux";
        }
      }
      if (blob) { aiOk += 1; aiFailStreak = 0; credit = { source: "Pollinations IA", license: "Imagen generada por IA" }; }
      else aiFailStreak += 1;
    }

    if (!blob) {
      onProgress({ phase: "photo", pct: pctFor(i, 0.5), message: `${label}: la IA está ocupada, buscando una foto libre…` });
      const photo = await freePhoto(await getKeywords(), i, vertical, signal);
      if (photo) {
        blob = photo.blob;
        credit = photo.credit;
        photoCount += 1;
      }
    }
    if (!blob) {
      // sin IA ni fotos: reutilizar una imagen ya creada o un fondo de color
      if (generated.length) {
        generated.push({ ...generated[generated.length - 1], sceneIndex: i, text: narration.lines[i] || "", motion: MOTIONS[MOTION_KEYS[i % MOTION_KEYS.length]] });
        continue;
      }
      blob = await gradientImage(dims, i);
      credit = { source: "JC VIDEO PRO", license: "Fondo generado" };
      colorCount += 1;
    }

    const mediaId = await importImageBlob(blob, {
      name: `IA · ${cleanIdea.slice(0, 34)} · ${i + 1}`,
      fileName: `jc_ia_${Date.now()}_${i + 1}.jpg`,
      source: credit?.source || "Pollinations",
      license: credit?.license || "",
      author: credit?.author || "",
      sourcePage: credit?.page || "",
      credit: credit?.author ? `Foto: ${credit.author} · ${credit.license} · ${credit.source}${credit.page ? " " + credit.page : ""}` : "",
      prompt: sceneText,
    });
    if (credit && credit.author) credits.push(`Foto: ${credit.author} · ${credit.license} · ${credit.source}${credit.page ? " (" + credit.page + ")" : ""}`);
    generated.push({
      mediaId,
      sceneIndex: i,
      text: narration.lines[i] || "",
      motion: MOTIONS[MOTION_KEYS[i % MOTION_KEYS.length]],
    });
  }

  if (!generated.length) throw new Error("No se pudo crear ninguna escena. Revisa tu conexión e intenta de nuevo.");

  let voices = null;
  let voiceFailed = 0;
  if (voicePromise) {
    onProgress({ phase: "voice", pct: 92, message: "Terminando la voz en off…" });
    const res = await voicePromise;
    if (signal?.aborted) throw new AbortedError();
    voices = res.out;
    voiceFailed = res.failed;
  }
  const voiceCount = voices ? voices.filter(Boolean).length : 0;

  onProgress({ phase: "timeline", pct: 94, message: "Montando escenas, voz y textos en la línea de tiempo…" });
  snapshot("Crear video con IA");
  // Las escenas nuevas van después del último video/foto (no después de una música larga)
  const vEndBefore = visualEnd();
  const startBase = vEndBefore > 0 ? vEndBefore + 0.25 : 0;
  let cursor = startBase;
  let firstClipId = null;

  generated.forEach((scene, index) => {
    const v = voices ? voices[scene.sceneIndex ?? index] : null;
    const VOICE_LEAD = 0.3;
    // la escena dura al menos 4 s, o lo que dure la voz + un respiro
    const sceneDur = v?.duration ? Math.max(4, Math.round((v.duration + VOICE_LEAD + 0.45) * 100) / 100) : 4;
    const clip = {
      id: uid("clip"),
      kind: "image",
      mediaId: scene.mediaId,
      name: `Escena IA ${index + 1}`,
      start: cursor,
      duration: sceneDur,
      in: 0,
      volume: 1,
      speed: 1,
      filter: { ...DEFAULT_FILTER },
      transform: { ...DEFAULT_TRANSFORM },
      motion: { ...scene.motion },
    };
    addClip("t-video", clip);
    if (!firstClipId) firstClipId = clip.id;

    if (v?.mediaId) addVoiceClipFromMedia(v.mediaId, cursor + VOICE_LEAD, v.duration || sceneDur - 0.6, `Voz IA ${index + 1}`);

    if (scene.text) {
      const subtitle = createTextClip({
        content: scene.text,
        start: cursor + (v ? VOICE_LEAD : 0.35),
        duration: v?.duration ? Math.max(1, v.duration) : 3.2,
        y: 0.8,
      });
      subtitle.text.size = 62;
      subtitle.text.weight = 700;
      subtitle.text.bgOpacity = 0.45;
      subtitle.text.animation = "slide";
      subtitle.name = "Narración IA";
      addClip("t-text", subtitle);
    }
    cursor += sceneDur + 0.05;
  });

  const title = createTextClip({
    content: cleanIdea.slice(0, 64),
    start: startBase + 0.15,
    duration: 2.6,
    y: 0.2,
  });
  title.text.size = 92;
  title.text.weight = 900;
  title.text.bgOpacity = 0;
  title.text.animation = "zoom";
  title.name = "Título IA";
  addClip("t-text", title);

  // Música más larga que el video: se corta al final del video con fundido (como al añadirla)
  const vEndAfter = visualEnd();
  const musicTrack = store.project.tracks.find((t) => t.id === "t-audio");
  let musicTrimmed = false;
  if (musicTrack && vEndAfter > 0) {
    musicTrack.clips = musicTrack.clips.filter((c) => c.start < vEndAfter - 0.2);
    for (const c of musicTrack.clips) {
      if (c.start + c.duration > vEndAfter + 0.05) {
        c.duration = Math.round((vEndAfter - c.start) * 1000) / 1000;
        c.fadeOut = Math.min(1, c.duration / 3);
        musicTrimmed = true;
      }
    }
  }
  if (musicTrimmed) setTimeout(() => emit("notify", { msg: "La música se cortó al largo del video, con fundido. Si la quieres entera, toca ↶ Deshacer.", type: "ok" }), 600);

  touch();
  emit("project");
  emit("change");
  if (firstClipId) {
    store.selection = { clipId: firstClipId, trackId: "t-video" };
    emit("selection", store.selection);
  }

  onProgress({ phase: "done", pct: 100, message: "Video listo en la línea de tiempo." });
  return {
    count: generated.length,
    aiImages: aiOk,
    freePhotos: photoCount,
    colorBackgrounds: colorCount,
    credits,
    fallbackNarration: narration.fallback,
    voiceRequested: !!voiceover,
    voiceClips: voiceCount,
    voiceFailed: voiceover ? (voiceCount === 0 ? -1 : voiceFailed) : 0,
    start: startBase,
    end: cursor,
    firstClipId,
  };
}

export function estimateSeconds(scenes, imageMode) {
  const n = clamp(Math.round(Number(scenes) || 4), 3, 6);
  if (imageMode === "photos") return 15 + n * 3;
  return 10 + n * 50;
}
