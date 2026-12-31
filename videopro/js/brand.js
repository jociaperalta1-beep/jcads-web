/* ============================================================
   JC VIDEO PRO — «Mi marca» (solo Premium / Profesional)
   Logo propio (guardado en este navegador), posición en 4 esquinas,
   transparencia 10–100 % y pantalla final (logo + texto) de 3, 5 o 7 s.
   ============================================================ */

const BRAND_KEY = "jcvp.brand";
const FONT_STACK = '"Segoe UI Variable Display", "Segoe UI", Inter, system-ui, sans-serif';

const DEFAULTS = {
  logo: "",            // data URL PNG (redimensionado, máx. 512 px)
  logoOn: true,
  corner: "br",        // tl | tr | bl | br
  opacity: 90,         // 10..100
  endOn: false,
  endSec: 3,           // 3 | 5 | 7
  endText: "",
};

let logoImg = null;
let logoSrc = "";

export function getBrand() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(BRAND_KEY)) || {}; } catch { raw = {}; }
  const b = { ...DEFAULTS, ...raw };
  b.opacity = Math.min(100, Math.max(10, Math.round(Number(b.opacity) || 90)));
  b.endSec = [3, 5, 7].includes(Number(b.endSec)) ? Number(b.endSec) : 3;
  if (!["tl", "tr", "bl", "br"].includes(b.corner)) b.corner = "br";
  b.endText = String(b.endText || "").slice(0, 80);
  return b;
}

export function saveBrand(patch = {}) {
  const next = { ...getBrand(), ...patch };
  try {
    localStorage.setItem(BRAND_KEY, JSON.stringify(next));
  } catch {
    return false; // sin espacio (logo muy grande)
  }
  ensureLogo(next.logo);
  return true;
}

function ensureLogo(src) {
  if (!src) { logoImg = null; logoSrc = ""; return null; }
  if (src === logoSrc && logoImg) return logoImg;
  logoSrc = src;
  logoImg = new Image();
  logoImg.src = src;
  return logoImg;
}

/** Espera a que el logo esté listo (antes de exportar). */
export function loadBrandLogo() {
  const b = getBrand();
  const img = ensureLogo(b.logo);
  if (!img) return Promise.resolve(null);
  if (img.complete && img.naturalWidth) return Promise.resolve(img);
  return new Promise((resolve) => {
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    setTimeout(() => resolve(img.naturalWidth ? img : null), 3000);
  });
}

/** Lee un archivo de imagen y lo guarda como PNG de máx. 512 px. */
export function readLogoFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) { reject(new Error("Elige una imagen (PNG, JPG, WEBP o SVG).")); return; }
    if (file.size > 8 * 1024 * 1024) { reject(new Error("La imagen pesa más de 8 MB.")); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 512;
      const scale = Math.min(1, max / Math.max(img.naturalWidth || max, img.naturalHeight || max));
      const w = Math.max(1, Math.round((img.naturalWidth || max) * scale));
      const h = Math.max(1, Math.round((img.naturalHeight || max) * scale));
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      try { resolve(c.toDataURL("image/png")); } catch (e) { reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No se pudo leer la imagen.")); };
    img.src = url;
  });
}

/** Logo en la esquina elegida, sobre cada fotograma. */
export function drawBrandLogo(ctx, W, H, brand = getBrand()) {
  if (!brand.logoOn || !brand.logo) return;
  const img = ensureLogo(brand.logo);
  if (!img || !img.complete || !img.naturalWidth) return;
  const box = Math.min(W, H) * 0.16;
  const s = Math.min(box / img.naturalWidth, box / img.naturalHeight);
  const w = img.naturalWidth * s;
  const h = img.naturalHeight * s;
  const m = Math.min(W, H) * 0.035;
  const x = brand.corner.endsWith("l") ? m : W - w - m;
  const y = brand.corner.startsWith("t") ? m : H - h - m;
  ctx.save();
  ctx.globalAlpha = brand.opacity / 100;
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

/** Pantalla final: fondo oscuro, logo al centro y el texto debajo. p = 0..1 */
export function drawEndScreen(ctx, W, H, p = 0, brand = getBrand()) {
  ctx.save();
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0b0618");
  bg.addColorStop(1, "#05030c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const fade = Math.min(1, p * 4) * Math.min(1, (1 - p) * 6 + 0.15);
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  const img = brand.logo ? ensureLogo(brand.logo) : null;
  const short = Math.min(W, H);
  let textY = H / 2;
  if (img && img.complete && img.naturalWidth) {
    const box = short * 0.42;
    const zoom = 0.94 + 0.06 * Math.min(1, p * 2);
    const s = Math.min(box / img.naturalWidth, box / img.naturalHeight) * zoom;
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    const y = H / 2 - h / 2 - (brand.endText ? short * 0.06 : 0);
    ctx.drawImage(img, W / 2 - w / 2, y, w, h);
    textY = y + h + short * 0.09;
  }
  if (brand.endText) {
    const fs = Math.round(short * 0.055);
    ctx.font = `800 ${fs}px ${FONT_STACK}`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const maxW = W * 0.86;
    // corta en 2 líneas si es largo
    const words = brand.endText.split(/\s+/);
    const lines = [];
    let line = "";
    for (const word of words) {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; } else line = test;
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, W / 2, textY + i * fs * 1.25));
  }
  ctx.restore();
}

/** Segundos extra que suma la pantalla final (0 si está apagada o sin contenido). */
export function endScreenSeconds(brand = getBrand()) {
  return brand.endOn && (brand.logo || brand.endText) ? brand.endSec : 0;
}
