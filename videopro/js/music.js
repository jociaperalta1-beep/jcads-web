/* ============================================================
   JC VIDEO PRO — Música
   1) "Música libre" incluida en la app (assets/music/): temas completos de Kevin MacLeod
      (incompetech.com) con licencia Creative Commons Attribution 4.0. Se pueden usar en
      videos publicados y monetizados SI se pone el crédito (ver creditText()).
   2) Búsqueda de más música libre con la API de JC ADS (/music/free: Openverse + ccMixter,
      solo licencias que permiten uso comercial; cada pista trae su licencia).
   3) iTunes: SOLO vista previa de 30 s de canciones comerciales con derechos de autor.
      No se pueden añadir al video ni descargar.
   ============================================================ */

import { importAudioBlob } from "./media.js";
import { API_BASE } from "./config.js";

const SEARCH_API = "https://itunes.apple.com/search";
const KM_LICENSE = "CC BY 4.0";
const KM_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";

const km = (id, title, mood, seconds) => ({
  id: `km-${id}`,
  title,
  artist: "Kevin MacLeod",
  mood,
  duration: seconds,
  url: new URL(`../assets/music/km-${id}.mp3`, import.meta.url).href,
  license: KM_LICENSE,
  licenseUrl: KM_LICENSE_URL,
  page: "https://incompetech.com",
  source: "incompetech.com",
});

/* Biblioteca incluida (17 temas completos). Duraciones en segundos. */
export const FREE_LIBRARY = [
  km("carefree", "Carefree", "Alegre", 205),
  km("monkeys-spinning-monkeys", "Monkeys Spinning Monkeys", "Divertido", 125),
  km("fluffing-a-duck", "Fluffing a Duck", "Divertido", 67),
  km("sneaky-snitch", "Sneaky Snitch", "Misterio divertido", 137),
  km("local-forecast-elevator", "Local Forecast - Elevator", "Relajado", 189),
  km("life-of-riley", "Life of Riley", "Positivo", 235),
  km("funky-chunk", "Funky Chunk", "Funk", 239),
  km("easy-lemon", "Easy Lemon", "Tranquilo", 126),
  km("dreamer", "Dreamer", "Calma", 204),
  km("chill-wave", "Chill Wave", "Chill / Lo-fi", 240),
  km("bossa-antigua", "Bossa Antigua", "Bossa nova", 283),
  km("pamgaea", "Pamgaea", "Groove", 169),
  km("latin-industries", "Latin Industries", "Latino intenso", 201),
  km("raving-energy", "Raving Energy", "Electrónica", 268),
  km("cut-and-run", "Cut and Run", "Acción", 215),
  km("heroic-age", "Heroic Age", "Épico", 98),
  km("inspired", "Inspired", "Inspirador", 286),
];

export function creditText(track) {
  if (!track) return "";
  if (track.credit) return track.credit;
  if (track.artist === "Kevin MacLeod") {
    return `"${track.title}" Kevin MacLeod (incompetech.com)\nLicensed under Creative Commons: By Attribution 4.0 License\nhttp://creativecommons.org/licenses/by/4.0/`;
  }
  const lic = track.license || "";
  if (/cc0|dominio p/i.test(lic)) return `"${track.title}" de ${track.artist} (${lic}, no requiere crédito)`;
  return `"${track.title}" de ${track.artist} · Licencia ${lic}${track.licenseUrl ? " (" + track.licenseUrl + ")" : ""}${track.page ? " · " + track.page : ""}`;
}

export function needsCredit(track) {
  return !/cc0|dominio p/i.test(track?.license || "");
}

function slug(value = "pista") {
  return String(value)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "pista";
}

async function fetchWithTimeout(url, ms = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal, mode: "cors" });
  } catch (err) {
    if (err?.name === "AbortError") throw new Error("Tardó demasiado en responder");
    throw new Error("Sin conexión (revisa tu internet)");
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAudioBlob(url, ms = 90000) {
  const res = await fetchWithTimeout(url, ms);
  if (!res.ok) throw new Error(`No se pudo descargar la pista (${res.status})`);
  const blob = await res.blob();
  if (blob.size < 2048) throw new Error("La pista llegó vacía");
  return blob;
}

function extFrom(url, blob) {
  const t = String(blob?.type || "");
  if (t.includes("mpeg")) return "mp3";
  if (t.includes("ogg")) return "ogg";
  if (t.includes("wav")) return "wav";
  if (t.includes("mp4") || t.includes("aac")) return "m4a";
  const m = String(url).split("?")[0].match(/\.([a-z0-9]{2,4})$/i);
  return m ? m[1].toLowerCase() : "mp3";
}

/* ---------- Música libre: añadir a la biblioteca y descargar ---------- */

export async function addFreeTrack(track) {
  const blob = await fetchAudioBlob(track.url);
  const name = `${track.title} — ${track.artist}`;
  return importAudioBlob(blob, {
    name,
    fileName: `${slug(name)}.${extFrom(track.url, blob)}`,
    source: track.source || "Música libre",
    license: track.license,
    author: track.artist,
    credit: creditText(track),
    sourcePage: track.page || "",
    duration: track.duration || 0,
  });
}

export async function downloadFreeTrack(track) {
  const blob = await fetchAudioBlob(track.url);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug(`${track.title} - ${track.artist}`)}.${extFrom(track.url, blob)}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/* Más música libre (API JC ADS: Openverse + ccMixter, solo licencias con uso comercial) */
export async function searchFreeMusic(term) {
  const q = String(term || "").trim();
  if (q.length < 2) return [];
  const res = await fetchWithTimeout(`${API_BASE}/music/free?q=${encodeURIComponent(q)}`, 70000);
  if (res.status === 429) throw new Error("Demasiadas búsquedas seguidas. Espera unos minutos.");
  if (!res.ok) throw new Error("La búsqueda de música libre no está disponible ahora.");
  const data = await res.json();
  const list = Array.isArray(data) ? data : (data.results || []);
  const abs = (u) => (u && u.startsWith("/") ? API_BASE + u : u);
  const toSec = (d) => {
    if (typeof d === "number") return d;
    const parts = String(d || "").split(":").map(Number);
    return parts.length === 2 ? parts[0] * 60 + parts[1] : 0;
  };
  return list.filter((r) => r.audio_url).map((r, i) => ({
    id: `fm-${i}-${slug(r.title)}`,
    title: r.title || "Sin título",
    artist: r.creator || "Autor desconocido",
    mood: r.source || "",
    duration: toSec(r.duration),
    url: abs(r.download_url || r.audio_url),
    previewUrl: abs(r.audio_url),
    license: r.license || "",
    licenseUrl: r.license_url || "",
    page: r.page_url || "",
    source: r.source || "Música libre",
  }));
}

/* ---------- iTunes: solo vista previa (canciones con derechos de autor) ---------- */

export async function searchITunes(term, limit = 12) {
  const query = String(term || "").trim();
  if (!query) return [];
  const url = `${SEARCH_API}?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}&country=US`;
  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`iTunes respondió ${res.status}`);
  const data = await res.json();
  return (data.results || [])
    .filter((item) => item.previewUrl && item.trackName)
    .map((item, index) => ({
      id: String(item.trackId || `track_${index}`),
      title: item.trackName,
      artist: item.artistName || "Artista desconocido",
      album: item.collectionName || "",
      previewUrl: item.previewUrl,
      artwork: item.artworkUrl100 || "",
      duration: 30,
      explicit: item.trackExplicitness === "explicit",
    }));
}

export function fmtSeconds(s) {
  const n = Math.max(0, Math.round(Number(s) || 0));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}
