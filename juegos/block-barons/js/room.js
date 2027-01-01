/* BLOCK BARONS — arte pixel 100 % procedural (original, hecho en código): mineros, racks, oficina con el
   minero trabajando, refrigeración, regletas, muebles y la sala viva (ventana día/noche, luces, cables).
   Canvas lógico 360×250; la cámara acerca según lo que hay en la sala. */
export const W = 360, H = 250;
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };
const RACK_YB = 176;          // piso de la fila de racks
const DESK_Y = 212;           // tapa del escritorio (oficina, al frente)

export const MP = {
  pico: { b: "#8d93b0", d: "#3d4160", a: "#6dff8e", f: "vent", r: 0 },
  volt: { b: "#ffd447", d: "#8a5a10", a: "#fff7c2", f: "bolt", r: 0 },
  turbo: { b: "#3fa8ff", d: "#173f80", a: "#d4f1ff", f: "fan", r: 0 },
  cristal: { b: "#27cfc0", d: "#0b5a5a", a: "#c2fff8", f: "crystal", r: 1 },
  torre: { b: "#9b5bff", d: "#3c178a", a: "#ff9bf0", f: "tube", r: 1 },
  titan: { b: "#ff4fd8", d: "#6b1058", a: "#ffd6f6", f: "fan2", r: 2 },
  aurora: { b: "#4de88a", d: "#3e1f8f", a: "#eafff0", f: "aurora", r: 1 },
  dragon: { b: "#ff5a3c", d: "#5e1008", a: "#ffd447", f: "dragon", r: 2 },
  reactor: { b: "#e6f3ff", d: "#2c3a80", a: "#4ff3ff", f: "core", r: 3 },
  coco: { b: "#8f5c2c", d: "#432410", a: "#6dff8e", f: "coco", r: 1 },
  ola: { b: "#2fb6ff", d: "#0b4378", a: "#ffffff", f: "wave", r: 1 },
  solar: { b: "#ff9a3c", d: "#7e3210", a: "#fff08a", f: "sun", r: 2 },
  faro: { b: "#ff4a4a", d: "#f4f4f4", a: "#ffd447", f: "stripe", r: 2 },
  flamenco: { b: "#ff8ac8", d: "#7e2262", a: "#ffffff", f: "flamingo", r: 1 },
  // nuevos 2027-01-01 (r = rareza 0 común · 1 raro · 2 épico · 3 legendario · 4 mítico)
  chispa: { b: "#5b6a8a", d: "#1d2440", a: "#fff36b", f: "spark", r: 0 },
  raton: { b: "#c9c3d9", d: "#3a3350", a: "#ff8ac8", f: "mouse", r: 0 },
  tostadora: { b: "#d6dbe8", d: "#5a3414", a: "#ffb35a", f: "toast", r: 0 },
  lava: { b: "#5a2a1a", d: "#1e0a06", a: "#ff7a1a", f: "lava", r: 1 },
  panal: { b: "#ffb52e", d: "#6b3a06", a: "#fff1a8", f: "hive", r: 1 },
  buho: { b: "#8a6a4a", d: "#2e2016", a: "#4ff3ff", f: "owl", r: 1 },
  lobo: { b: "#a9d8ff", d: "#1a3a6b", a: "#e8fbff", f: "wolf", r: 2 },
  samurai: { b: "#d23c4a", d: "#1a0a14", a: "#e6f3ff", f: "katana", r: 2 },
  fenix: { b: "#ff6a1a", d: "#4a0e06", a: "#ffe14a", f: "phoenix", r: 2 },
  tormenta: { b: "#5a6a9a", d: "#141a36", a: "#fff36b", f: "storm", r: 2 },
  kraken: { b: "#7a3cff", d: "#12062e", a: "#4ff3ff", f: "kraken", r: 3 },
  leviatan: { b: "#1ad6a0", d: "#05302a", a: "#b4fff0", f: "serpent", r: 3 },
  coloso: { b: "#2a1a6a", d: "#06031a", a: "#ff9bf0", f: "galaxy", r: 4 },
  omega: { b: "#141028", d: "#000000", a: "#ffd447", f: "omega", r: 4 },
};
/* Rarezas: color del brillo/etiqueta (la tienda muestra el nombre). */
export const RARITY = ["comun", "raro", "epico", "legendario", "mitico"];
export const RAR_COL = ["#a7b1c4", "#4fa8ff", "#b36bff", "#ffc83a", "#ff4fd8"];
export function rarityOf(id) { return (MP[id] && MP[id].r) || 0; }
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return "#" + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}
function mix(a, b, k) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), f = (s) => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k);
  return "#" + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1);
}
/* Fuente pixel 3×5 para las pantallas */
const FONT = { "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001111001111", "4": "101101111001001", "5": "111100111001111",
  "6": "111100111101111", "7": "111001010010010", "8": "111101111101111", "9": "111101111001111", ".": "000000000000010", "K": "101110100110101", "M": "101111111101101",
  "H": "101101111101101", "/": "001001010100100", "S": "111100111001111", "+": "000010111010000", "J": "001001001101111", "C": "111100100100111", " ": "000000000000000",
  "B": "110101110101110", "L": "100100100100111", "O": "111101101101111", "%": "101001010100101", ":": "000010000010000", "T": "111010010010010", "E": "111100110100111", "N": "101111111111101", "I": "111010010010111", "G": "111100101101111", "A": "010101111101101", "R": "110101110101101", "P": "110101110100100", "W": "101101111111101", "X": "101101010101101", "Y": "101101010010010", "D": "110101101101110", "U": "101101101101111", "V": "101101101101010", "F": "111100110100100", "Z": "111001010100111", "Q": "111101101111001" };
function ptext(g, s, x, y, c) { g.fillStyle = c; let cx = x; for (const ch of String(s).toUpperCase()) { const f = FONT[ch] || FONT[" "]; for (let i = 0; i < 15; i++) if (f[i] === "1") g.fillRect(cx + (i % 3), y + ((i / 3) | 0), 1, 1); cx += 4; } return cx - x; }
function shortH(n) { n = Number(n || 0); if (n >= 1e6) return (n / 1e6).toFixed(1) + "M"; if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + "K"; return String(Math.round(n)); }

/* Minero de 16×12 px con su rasgo propio. fr = cuadro de animación, led = fase. */
export function drawMiner(g, id, x, y, fr = 0, led = 0) {
  const p = MP[id] || MP.pico, b = p.b, d = p.d, a = p.a, lt = shade(b, 0.35), dk = shade(b, -0.35);
  px(g, x, y + 1, 16, 11, "#0a0618"); px(g, x + 1, y + 2, 14, 9, b); px(g, x + 1, y + 2, 14, 1, lt); px(g, x + 1, y + 10, 14, 1, dk);
  px(g, x + 2, y + 3, 9, 7, d);
  const on = ((fr + led) % 4) < 2, R = p.r || 0, RC0 = RAR_COL[R];
  // aura de rareza por detrás (épico+): borde que late; mítico cambia de color
  if (R >= 2) { const k = 0.45 + 0.35 * Math.sin((fr + led) * 0.7); g.globalAlpha = k;
    const col = R === 4 ? `hsl(${((fr + led) * 24) % 360},100%,62%)` : RC0; px(g, x - 1, y, 18, 1, col); px(g, x - 1, y + 12, 18, 1, col); px(g, x - 1, y, 1, 13, col); px(g, x + 16, y, 1, 13, col); g.globalAlpha = 1; }
  // LEDs que laten + mini ventilador que gira (todos los mineros)
  px(g, x + 12, y + 3, 2, 1, on ? "#6dff8e" : "#1f5a2c"); px(g, x + 12, y + 5, 2, 1, (fr + led) % 3 ? RC0 === "#a7b1c4" ? "#ffd447" : RC0 : "#2a2440");
  { const fx = x + 11, fy = y + 7, q = (fr + led) % 4; px(g, fx, fy, 4, 3, "#0a0618"); const bl = shade(b, 0.55);
    if (q === 0) { px(g, fx, fy + 1, 4, 1, bl); } else if (q === 1) { px(g, fx, fy, 1, 1, bl); px(g, fx + 3, fy + 2, 1, 1, bl); px(g, fx + 1, fy + 1, 2, 1, bl); }
    else if (q === 2) { px(g, fx + 1, fy, 2, 3, bl); } else { px(g, fx + 3, fy, 1, 1, bl); px(g, fx, fy + 2, 1, 1, bl); px(g, fx + 1, fy + 1, 2, 1, bl); }
    px(g, fx + 1 + (q > 1), fy + 1, 1, 1, a); }
  const X = x + 2, Y = y + 3;
  switch (p.f) {
    case "vent": for (let i = 0; i < 3; i++) px(g, X + 1, Y + 1 + i * 2, 7, 1, shade(d, 0.3)); px(g, X + 1 + ((fr + led) % 7), Y + 1 + ((fr >> 1) % 3) * 2, 1, 1, a); break;
    case "bolt": [[5, 0], [4, 1], [3, 2], [4, 3], [5, 3], [4, 4], [3, 5], [2, 6]].forEach(([i, j]) => px(g, X + i, Y + j, 2, 1, on ? a : b)); break;
    case "fan": case "fan2": {
      const cx = p.f === "fan" ? X + 4 : X + 2, n = p.f === "fan" ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const c = cx + k * 5; px(g, c - 3 + (n > 1), Y, 7 - 2 * (n > 1), 7, "#0a0618"); px(g, c, Y + 3, 1, 1, a);
        if (fr % 2) { px(g, c - 2 + (n > 1), Y + 3, 5 - 2 * (n > 1), 1, lt); px(g, c, Y + 1, 1, 5, lt); }
        else { px(g, c - 1, Y + 2, 1, 1, lt); px(g, c + 1, Y + 4, 1, 1, lt); px(g, c + 1, Y + 2, 1, 1, lt); px(g, c - 1, Y + 4, 1, 1, lt); }
      }
      break;
    }
    case "crystal": px(g, X + 3, Y + 1, 3, 5, a); px(g, X + 2, Y + 2, 5, 3, shade(a, -0.2)); px(g, X + 4, Y, 1, 7, "#ffffff"); if (on) px(g, X + 5, Y + 1, 1, 1, "#fff"); break;
    case "tube": px(g, X + 3, Y, 3, 7, "#1a0a3a"); px(g, X + 4, Y + (fr % 4 < 2 ? 1 : 2), 1, 4, a); px(g, X + 1, Y + 3, 1, 1, a); px(g, X + 7, Y + 3, 1, 1, a); break;
    case "aurora": ["#4de88a", "#4ff3ff", "#9b5bff", "#ff4fd8"].forEach((c, i) => px(g, X + ((i + fr) % 4), Y + 1 + i * 1.5, 6, 1, c)); break;
    case "dragon": px(g, X, Y - 3, 1, 3, a); px(g, X + 8, Y - 3, 1, 3, a); px(g, X + 2, Y + 2, 2, 1, on ? "#ffd447" : "#ff7a00"); px(g, X + 5, Y + 2, 2, 1, on ? "#ffd447" : "#ff7a00"); px(g, X + 2, Y + 5, 5, 1, shade(b, 0.2)); break;
    case "core": px(g, X + 2, Y + 1, 5, 5, "#0a0618"); px(g, X + 3, Y + 2, 3, 3, on ? a : shade(a, -0.4)); px(g, X + 4, Y + 3, 1, 1, "#fff"); px(g, X + 1, Y + 3, 1, 1, a); px(g, X + 7, Y + 3, 1, 1, a); break;
    case "coco": px(g, X + 2, Y + 1, 5, 5, "#5a3414"); px(g, X + 3, Y + 2, 1, 1, "#2a1408"); px(g, X + 5, Y + 2, 1, 1, "#2a1408"); px(g, x + 3, y - 2, 4, 2, a); px(g, x + 8, y - 1, 4, 1, a); break;
    case "wave": for (let i = 0; i < 9; i++) px(g, X + i, Y + 2 + Math.round(Math.sin((i + fr) * 0.9) * 1.5), 1, 1, a); px(g, X, Y + 5, 9, 2, shade(b, 0.2)); break;
    case "sun": px(g, X + 3, Y + 2, 3, 3, a); px(g, X + 4, Y, 1, 1, a); px(g, X + 4, Y + 6, 1, 1, a); px(g, X + 1, Y + 3, 1, 1, a); px(g, X + 7, Y + 3, 1, 1, a); if (on) { px(g, X + 2, Y + 1, 1, 1, a); px(g, X + 6, Y + 5, 1, 1, a); } break;
    case "stripe": for (let i = 0; i < 4; i++) px(g, X + i * 2 + 1, Y, 1, 7, "#f4f4f4"); px(g, x + 6, y - 2, 4, 2, on ? a : shade(a, -0.4)); break;
    case "flamingo": px(g, X + 3, Y + 4, 4, 2, "#fff"); px(g, X + 6, Y + 1, 1, 3, "#fff"); px(g, X + 6, Y, 2, 1, "#ffd447"); break;
    case "spark": { px(g, X + 4, Y + 3, 1, 1, "#fff"); if (on) { px(g, X + 2, Y + 3, 5, 1, a); px(g, X + 4, Y + 1, 1, 5, a); } else { px(g, X + 3, Y + 2, 1, 1, a); px(g, X + 5, Y + 4, 1, 1, a); px(g, X + 5, Y + 2, 1, 1, a); px(g, X + 3, Y + 4, 1, 1, a); } break; }
    case "mouse": { px(g, X + 1, Y, 7, 7, "#1a1430"); const q = (fr + led) % 4, sp = [[3, 0], [6, 3], [3, 6], [0, 3]][q]; px(g, X + 1 + sp[0], Y + sp[1], 1, 1, lt); px(g, X + 4 - (sp[0] - 3), Y + 6 - sp[1], 1, 1, lt);
      px(g, X + 3, Y + 4 + (fr % 2), 3, 2, b); px(g, X + 5, Y + 3 + (fr % 2), 1, 1, a); px(g, X + 2, Y + 5, 1, 1, a); break; }
    case "toast": { px(g, X + 1, Y + 4, 7, 3, "#2a1a10"); const up = [0, 1, 2, 3, 2, 1, 0, 0][(fr + led) % 8]; px(g, X + 2, Y + 3 - up, 2, 3 + up, "#e0a050"); px(g, X + 5, Y + 3 - up, 2, 3 + up, "#e0a050"); px(g, X + 2, Y + 3 - up, 2, 1, "#8a4a14"); px(g, X + 5, Y + 3 - up, 2, 1, "#8a4a14"); px(g, X + 1, Y + 6, 7, 1, on ? a : "#5a2a10"); break; }
    case "lava": { for (let i = 0; i < 3; i++) { const yy = 6 - ((fr + led + i * 3) % 7); px(g, X + 1 + i * 3, Y + yy, 2, 2, i % 2 ? "#ffb35a" : a); } px(g, X, Y + 6, 9, 1, "#ff3a1a"); break; }
    case "hive": { [[1, 1], [4, 1], [2, 3], [5, 3], [1, 5], [4, 5]].forEach(([i, j], k) => px(g, X + i, Y + j, 3, 2, (fr + led + k) % 6 === 0 ? "#fff" : k % 2 ? a : b)); px(g, X + 7, Y + ((fr >> 1) % 6), 1, 1, "#1a1430"); break; }
    case "owl": { const bl = (fr + led) % 12 === 0; px(g, X + 1, Y + 1, 3, 3, bl ? d : "#fff"); px(g, X + 5, Y + 1, 3, 3, bl ? d : "#fff"); if (!bl) { px(g, X + 2, Y + 2, 1, 1, a); px(g, X + 6, Y + 2, 1, 1, a); } px(g, X + 4, Y + 3, 1, 2, "#ffb52e"); px(g, X + 1, Y + 5, 7, 1, shade(b, 0.3)); px(g, x + 3, y, 2, 2, b); px(g, x + 9, y, 2, 2, b); break; }
    case "wolf": { px(g, x + 3, y - 1, 2, 3, b); px(g, x + 8, y - 1, 2, 3, b); px(g, X + 1, Y + 2, 2, 1, on ? a : "#4ff3ff"); px(g, X + 6, Y + 2, 2, 1, on ? a : "#4ff3ff"); px(g, X + 3, Y + 4, 3, 2, shade(b, 0.4)); px(g, X + 4, Y + 4, 1, 1, "#0a0618"); if ((fr + led) % 5 === 0) px(g, X + 8, Y, 1, 1, "#fff"); break; }
    case "katana": { for (let i = 0; i < 7; i++) px(g, X + 1 + i, Y + 6 - i, 1, 1, "#c8d4e8"); px(g, X, Y + 6, 2, 1, "#ffd447"); const gi = (fr + led) % 10; if (gi < 7) px(g, X + 1 + gi, Y + 6 - gi, 1, 1, "#fff"); px(g, X + 6, Y + 5, 2, 1, a); break; }
    case "phoenix": { const f2 = (fr + led) % 3; const cs = ["#ffe14a", "#ff9a1a", "#ff3a1a"]; px(g, X + 3, Y + 2, 3, 4, cs[f2]); px(g, X + 4, Y + 1, 1, 1, "#fff");
      px(g, X, Y + 1 + f2 % 2, 3, 2, cs[(f2 + 1) % 3]); px(g, X + 6, Y + 1 + f2 % 2, 3, 2, cs[(f2 + 1) % 3]); px(g, X + 4, Y + 6, 1, 1, cs[(f2 + 2) % 3]); break; }
    case "storm": { px(g, X + 1, Y + 1, 7, 2, "#c8cce0"); px(g, X + 2, Y, 4, 1, "#c8cce0"); const fl = (fr + led) % 6 < 2; if (fl) { px(g, X + 4, Y + 3, 1, 1, a); px(g, X + 3, Y + 4, 1, 1, a); px(g, X + 4, Y + 5, 1, 1, a); px(g, X + 3, Y + 6, 1, 1, "#fff"); }
      else { px(g, X + 2, Y + 4 + (fr % 2), 1, 1, "#4fa8ff"); px(g, X + 6, Y + 5 - (fr % 2), 1, 1, "#4fa8ff"); } break; }
    case "kraken": { px(g, X + 2, Y, 5, 3, b); px(g, X + 3, Y + 1, 1, 1, a); px(g, X + 5, Y + 1, 1, 1, a); for (let i = 0; i < 4; i++) { const w = Math.round(Math.sin((fr + led) * 0.8 + i) ); px(g, X + 1 + i * 2 + w, Y + 3, 1, 2, shade(b, 0.3)); px(g, X + 1 + i * 2 - w, Y + 5, 1, 2, shade(b, 0.3)); } break; }
    case "serpent": { for (let i = 0; i < 9; i++) { const yy = Y + 3 + Math.round(Math.sin((i + fr + led) * 0.7) * 2); px(g, X + i, yy, 1, 2, i % 2 ? b : shade(b, 0.3)); }
      const hy = Y + 3 + Math.round(Math.sin((8 + fr + led) * 0.7) * 2); px(g, X + 8, hy - 1, 1, 1, a); break; }
    case "galaxy": { px(g, X + 4, Y + 3, 1, 1, "#fff"); for (let i = 0; i < 8; i++) { const an = (fr + led) * 0.35 + i * 0.785, rr = 1.2 + (i % 4) * 0.8; px(g, X + 4 + Math.round(Math.cos(an) * rr * 1.2), Y + 3 + Math.round(Math.sin(an) * rr * 0.8), 1, 1, i % 2 ? a : "#4ff3ff"); } break; }
    case "omega": { px(g, X + 2, Y + 1, 5, 5, "#000"); for (let i = 0; i < 10; i++) { const an = (fr + led) * 0.5 + i * 0.628; px(g, X + 4 + Math.round(Math.cos(an) * 4), Y + 3 + Math.round(Math.sin(an) * 2), 1, 1, i % 3 ? a : "#fff"); }
      px(g, X + 4, Y + 3, 1, 1, on ? "#ff4fd8" : "#4ff3ff"); break; }
  }
  // brillo que barre el equipo (todos)
  { const pos = ((fr + led * 3) % 30) - 6; if (pos >= -4 && pos < 16) { g.globalAlpha = 0.28; for (let j = 0; j < 9; j++) { const xx = x + 1 + pos + ((8 - j) >> 1); if (xx >= x + 1 && xx <= x + 14) px(g, xx, y + 2 + j, 1, 1, "#ffffff"); } g.globalAlpha = 1; } }
  // legendario: destellos en las esquinas · mítico: partículas que suben
  if (R >= 3) { const q = (fr + led) % 8, spots = [[x - 1, y], [x + 16, y + 11], [x + 16, y], [x - 1, y + 11]]; const sp = spots[q >> 1];
    if (q % 2 === 0) { px(g, sp[0], sp[1] - 1, 1, 3, "#fff"); px(g, sp[0] - 1, sp[1], 3, 1, "#fff"); } else px(g, sp[0], sp[1], 1, 1, RC0); }
  if (R >= 4) for (let i = 0; i < 3; i++) { const k = (fr + led + i * 5) % 12; if (k < 7) { g.globalAlpha = 1 - k / 7; px(g, x + 3 + ((i * 5 + (fr >> 2)) % 11), y + 1 - k, 1, 1, `hsl(${(i * 120 + fr * 20) % 360},100%,70%)`); } } g.globalAlpha = 1;
}
const iconCache = {};
export function minerIcon(id) {
  if (iconCache[id]) return iconCache[id];
  const c = document.createElement("canvas"); c.width = 20; c.height = 16; const g = c.getContext("2d"); drawMiner(g, id, 2, 3, 1, 0);
  return (iconCache[id] = c.toDataURL());
}
/* Racks */
export const RC = { basic: ["#5b5f7a", "#2d3048", "#8d93b0"], pro: ["#3b6bd6", "#1a2f6b", "#7fb2ff"], titanio: ["#a7b1c4", "#566075", "#eef3ff"],
  neon: ["#2a0f5a", "#12062e", "#ff4fd8"], oro: ["#d99a1c", "#6b4408", "#ffe27a"], playa: ["#c98a48", "#6b4420", "#ffe0a8"] };
export function rackSize(slots) { const rows = Math.ceil(slots / 2); return { w: 39, h: rows * 13 + 9, rows }; }
export function drawRack(g, r, x, yb, minersByU, fr, t) {
  const slots = r.s.length, { w, h, rows } = rackSize(slots), y = yb - h, c = RC[r.r] || RC.basic;
  px(g, x - 1, y - 1, w + 2, h + 2, "#07031a"); px(g, x, y, w, h, c[1]); px(g, x, y, w, 3, c[0]); px(g, x, y, w, 1, c[2]);
  px(g, x, yb - 4, w, 4, c[0]); px(g, x + 2, yb, 3, 2, "#07031a"); px(g, x + w - 5, yb, 3, 2, "#07031a");
  // barra de estado con LEDs que corren
  for (let i = 0; i < 6; i++) px(g, x + 4 + i * 3, y + 1, 1, 1, (fr + i) % 6 === 0 ? "#6dff8e" : "#1d4a2a");
  px(g, x + w - 6, y + 1, 2, 1, (fr >> 2) % 2 ? "#ff4fd8" : "#4a1040");
  if (r.r === "neon" || r.r === "oro") { g.globalAlpha = 0.5 + 0.3 * Math.sin(t / 300); px(g, x - 1, y, 1, h, c[2]); px(g, x + w, y, 1, h, c[2]); g.globalAlpha = 1; }
  if (r.r === "playa") for (let i = 0; i < w; i += 6) px(g, x + i, y + 1, 1, 2, c[1]);
  for (let i = 0; i < slots; i++) {
    const col = i % 2, row = Math.floor(i / 2), sx = x + 3 + col * 17, sy = y + 4 + row * 13;
    px(g, sx, sy, 16, 12, shade(c[1], -0.3));
    const u = r.s[i];
    if (u != null && minersByU[u]) drawMiner(g, minersByU[u], sx, sy, fr, u * 3);
    else { px(g, sx + 7, sy + 5, 2, 2, "rgba(255,255,255,.12)"); }
  }
  return { x, y, w, h: h + 2, rows };
}
/* Decoración (dibujada en sus coordenadas de siempre; la sala la traslada a su lugar) */
function drawDecor(g, id, spot, t, fr) {
  switch (id) {
    case "poster": px(g, 30, 24, 30, 38, "#07031a"); px(g, 31, 25, 28, 36, "#ff4fd8"); px(g, 33, 27, 24, 20, "#2a0f5a"); px(g, 40, 33, 10, 10, "#ffd447"); px(g, 37, 41, 16, 2, "#ff9a3c"); px(g, 34, 50, 22, 2, "#4ff3ff"); px(g, 34, 54, 14, 2, "#4ff3ff"); break;
    case "tabla": px(g, 38, 18, 12, 46, "#07031a"); px(g, 39, 19, 10, 44, "#4ff3ff"); px(g, 39, 38, 10, 3, "#ff9a3c"); px(g, 43, 19, 2, 44, "#ffffff"); break;
    case "letrero": { const on = Math.sin(t / 250) > -0.8; g.globalAlpha = on ? 1 : 0.35; px(g, 288, 26, 48, 26, "#07031a"); g.strokeStyle = "#ff4fd8"; g.lineWidth = 2; g.strokeRect(290, 28, 44, 22);
      g.fillStyle = "#4ff3ff"; g.font = "bold 14px monospace"; g.textBaseline = "middle"; g.fillText("JC", 302, 40); g.globalAlpha = 1; break; }
    case "flamingo": { const gl = 0.6 + 0.4 * Math.sin(t / 400); g.globalAlpha = gl; px(g, 300, 30, 14, 8, "#ff8ac8"); px(g, 312, 20, 2, 12, "#ff8ac8"); px(g, 312, 18, 6, 3, "#ff8ac8"); px(g, 304, 38, 1, 12, "#ff8ac8"); px(g, 308, 38, 1, 12, "#ff8ac8"); g.globalAlpha = 1; break; }
    case "lampara": px(g, 92, 66, 8, 2, "#07031a"); px(g, 93, 56, 6, 10, "#2a0f5a"); px(g, 94, 57 + (fr % 4), 2, 2, "#ff9a3c"); px(g, 96, 62 - (fr % 3), 2, 2, "#ffd447"); px(g, 92, 54, 8, 2, "#8d93b0"); break;
    case "acuario": px(g, 84, 54, 26, 14, "#07031a"); px(g, 85, 55, 24, 12, "#124f8a"); px(g, 85, 64, 24, 3, "#c98a48"); px(g, 87 + (Math.floor(t / 200) % 18), 58, 3, 2, "#ff9a3c"); px(g, 104 - (Math.floor(t / 260) % 16), 61, 3, 2, "#6dff8e"); px(g, 90, 59 - (fr % 4), 1, 1, "#d4f1ff"); break;
    case "planta": px(g, 8, 176, 14, 10, "#8f5c2c"); px(g, 7, 175, 16, 2, "#c98a48"); px(g, 14, 158, 2, 18, "#2f9a4a"); px(g, 8, 162, 7, 4, "#4de88a"); px(g, 16, 156, 7, 4, "#4de88a"); px(g, 10, 168, 5, 3, "#2f9a4a"); break;
    case "arcade": px(g, 4, 140, 24, 46, "#07031a"); px(g, 5, 141, 22, 44, "#3c178a"); px(g, 7, 146, 18, 14, "#0a0618"); px(g, 8 + (fr % 2) * 8, 150, 6, 6, fr % 2 ? "#ff4fd8" : "#4ff3ff"); px(g, 9, 166, 3, 3, "#ff5a78"); px(g, 18, 166, 3, 3, "#6dff8e"); px(g, 5, 141, 22, 3, "#ff4fd8"); break;
    case "gato": { const bl = Math.floor(t / 180) % 20 === 0; px(g, 334, 172, 18, 12, "#8d93b0"); px(g, 336, 164, 12, 10, "#8d93b0"); px(g, 336, 162, 2, 3, "#8d93b0"); px(g, 346, 162, 2, 3, "#8d93b0");
      px(g, 338, 167, 2, bl ? 1 : 2, "#4ff3ff"); px(g, 344, 167, 2, bl ? 1 : 2, "#4ff3ff"); px(g, 352, 174 + (fr % 2), 4, 2, "#8d93b0"); px(g, 336, 184, 4, 2, "#3d4160"); px(g, 346, 184, 4, 2, "#3d4160"); break; }
  }
}
const SPOT_OFF = { wall_l: [0, 18], wall_r: [0, 24], desk: [50, 144], floor_l: [-3, 58], floor_r: [-222, 58] };   // el gato se sienta junto a la silla

/* Fondos de sala (skins) */
const SK = {
  garage: { wall: "#1d1040", wall2: "#241450", floor: "#140a2e", floor2: "#1d1142", trim: "#ff4fd8", glow: "#4ff3ff" },
  lab: { wall: "#0f2d3a", wall2: "#123847", floor: "#0b1f29", floor2: "#11303d", trim: "#6dff8e", glow: "#4ff3ff" },
  orbital: { wall: "#141833", wall2: "#1a1f40", floor: "#0c0f22", floor2: "#151a36", trim: "#7af3ff", glow: "#ffd447" },
  atardecer: { wall: "#4a1f3a", wall2: "#5a2644", floor: "#3a2414", floor2: "#4a3020", trim: "#ff9a3c", glow: "#ffd447" },
  aurora: { wall: "#0e1f2e", wall2: "#12283a", floor: "#0a1520", floor2: "#10202e", trim: "#4de88a", glow: "#9b5bff" },
};
/* Luz del día según la hora del dispositivo: 0 noche … 1 pleno día. */
export function dayLight(d = new Date()) {
  const h = typeof window !== "undefined" && window.__bbHour != null ? window.__bbHour : d.getHours() + d.getMinutes() / 60;   // __bbHour: solo pruebas
  if (h < 5.5 || h >= 20.5) return 0;
  if (h < 8) return (h - 5.5) / 2.5;
  if (h < 17.5) return 1;
  return 1 - (h - 17.5) / 3;
}
function skyCols(day) {
  const N = ["#04021a", "#1a0f3a"], D = ["#ff6a8a", "#ffb35a"], Y = ["#3f8ff0", "#b8e4ff"];
  if (day < 0.5) { const k = day * 2; return [mix(N[0], D[0], k * 0.7), mix(N[1], D[1], k)]; }
  const k = (day - 0.5) * 2; return [mix(D[0], Y[0], k), mix(D[1], Y[1], k)];
}
const WIN = { x: 126, y: 30, w: 100, h: 58 };
function drawWindow(g, skin, t, fr, seed, day) {
  const { x, y, w, h } = WIN;
  px(g, x - 3, y - 3, w + 6, h + 6, "#07031a"); px(g, x - 2, y - 2, w + 4, h + 4, "#3d4160");
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (skin === "orbital" || skin === "aurora") {
    px(g, x, y, w, h, skin === "aurora" ? "#07142a" : "#05030f");
    for (let i = 0; i < 40; i++) { const sx = (i * 53 + seed) % w, sy = (i * 29) % h; px(g, x + sx, y + sy, 1, 1, (i + fr) % 7 ? "#c9d3ff" : "#fff"); }
    if (skin === "aurora") { for (let k = 0; k < 3; k++) { g.fillStyle = ["rgba(77,232,138,.35)", "rgba(79,243,255,.3)", "rgba(155,91,255,.3)"][k];
      g.beginPath(); g.moveTo(x, y + 20 + k * 6); for (let i = 0; i <= w; i += 4) g.lineTo(x + i, y + 18 + k * 6 + Math.sin(i / 14 + t / 900 + k) * 6); g.lineTo(x + w, y + 40); g.lineTo(x, y + 40); g.fill(); }
      px(g, x, y + 44, w, 14, "#0b2036"); for (let i = 0; i < w; i += 10) px(g, x + i, y + 40 - (i % 20 ? 4 : 8), 6, 18, "#102a45"); }
    else { g.fillStyle = "#ff8a3c"; g.beginPath(); g.arc(x + 74, y + 40, 18, 0, 7); g.fill(); g.fillStyle = "#c04a10"; g.fillRect(x + 56, y + 38, 36, 3); g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.arc(x + 68, y + 34, 6, 0, 7); g.fill();
      px(g, x + ((Math.floor(t / 60)) % (w + 20)) - 10, y + 14, 6, 2, "#7af3ff"); }
  } else if (skin === "atardecer") {
    const k = Math.min(1, day * 1.3), gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, mix("#1a0f3a", "#ff4f8b", k)); gr.addColorStop(0.55, mix("#3a1f5a", "#ff9a3c", k)); gr.addColorStop(1, mix("#4a2a6a", "#ffd447", k)); g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (day > 0.15) { g.fillStyle = "#fff08a"; g.beginPath(); g.arc(x + 50, y + 44 - day * 10, 12, 0, 7); g.fill(); }
    else { g.fillStyle = "#f4f0d0"; g.beginPath(); g.arc(x + 70, y + 14, 5, 0, 7); g.fill(); for (let i = 0; i < 14; i++) px(g, x + (i * 37 % w), y + (i * 13 % 30), 1, 1, "#fff"); }
    px(g, x, y + 46, w, 12, mix("#0b2a5a", "#2f6bd6", k)); for (let i = 0; i < 8; i++) px(g, x + ((i * 17 + Math.floor(t / 90)) % w), y + 49 + (i % 3) * 3, 6, 1, "#a8e0ff");
    [[x + 12, 1], [x + 86, -1]].forEach(([tx, dir]) => { px(g, tx, y + 20, 3, 30, "#3a1a10"); for (let kk = -2; kk <= 2; kk++) px(g, tx + kk * 4 * dir, y + 18 + Math.abs(kk) * 2, 6, 2, "#1f3a1a"); });
  } else {
    // ciudad: cielo según la hora real (amanecer, día, atardecer, noche)
    const [c0, c1] = skyCols(day), gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, skin === "lab" ? mix(c0, "#06303a", 0.35) : c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(x, y, w, h);
    if (day < 0.35) { for (let i = 0; i < 22; i++) px(g, x + (i * 37 % w), y + (i * 17 % 30), 1, 1, (i + fr) % 9 ? "#b9c3ff" : "#fff"); g.fillStyle = "#f4f0d0"; g.beginPath(); g.arc(x + 80, y + 12, 5, 0, 7); g.fill(); g.fillStyle = mix(c0, "#000", 0.1); g.beginPath(); g.arc(x + 82, y + 11, 4, 0, 7); g.fill(); }
    else { const sy = y + 34 - day * 24; g.fillStyle = day > 0.8 ? "#fff6c8" : "#ffd27a"; g.beginPath(); g.arc(x + 22, sy, 6, 0, 7); g.fill();
      for (let i = 0; i < 3; i++) { const cx = x + ((i * 41 + t / (140 + i * 40)) % (w + 30)) - 15, cy = y + 8 + i * 7; g.globalAlpha = 0.75 * day; px(g, cx, cy, 14, 3, "#ffffff"); px(g, cx + 3, cy - 2, 7, 2, "#ffffff"); g.globalAlpha = 1; } }
    const night = 1 - day, bs = [[0, 30, 14], [12, 20, 12], [22, 34, 16], [36, 14, 14], [48, 26, 12], [58, 10, 16], [72, 24, 12], [82, 32, 18]];
    bs.forEach(([bx, by, bw], k) => { px(g, x + bx, y + by, bw, h - by, mix(k % 2 ? "#1d1142" : "#170c38", k % 2 ? "#5a6a9a" : "#4a5888", day * 0.8));
      for (let wy = by + 3; wy < h - 2; wy += 5) for (let wx = 2; wx < bw - 2; wx += 4) if (((wx * 7 + wy * 13 + k * 5 + Math.floor(t / 1500)) % 5) < (night > 0.5 ? 2 : 1)) px(g, x + bx + wx, y + wy, 2, 2, day > 0.6 ? "#9fb6d8" : (k % 3 ? "#ffd447" : "#4ff3ff")); });
    // antena con luz roja
    px(g, x + 64, y + 2, 1, 8, "#2a2050"); if ((fr >> 2) % 2) px(g, x + 63, y + 1, 3, 2, "#ff4a4a");
    if (skin === "garage" && day < 0.6) for (let i = 0; i < 16; i++) { const rx = (i * 23 + Math.floor(t / 20)) % w, ry = (i * 41 + Math.floor(t / 9)) % h; px(g, x + rx, y + ry, 1, 3, "rgba(160,190,255,.35)"); }
  }
  // reflejo del vidrio
  g.globalAlpha = 0.08; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x + 10, y); g.lineTo(x + 30, y); g.lineTo(x + 4, y + h); g.lineTo(x - 16, y + h); g.fill(); g.globalAlpha = 1;
  g.restore();
  px(g, x + w / 2 - 1, y, 2, h, "#3d4160"); px(g, x, y + h / 2 - 1, w, 2, "#3d4160");
  px(g, x - 5, y + h + 3, w + 10, 3, "#3d4160"); px(g, x - 5, y + h + 3, w + 10, 1, "#5a5f84");   // alféizar
}

/* ---- Equipos de la oficina ---- */
function drawClock(g, x, y) {
  const d = new Date(), hh = d.getHours() % 12, mm = d.getMinutes();
  px(g, x, y, 15, 15, "#07031a"); px(g, x + 1, y + 1, 13, 13, "#e8e6ff"); px(g, x + 7, y + 2, 1, 1, "#3d4160"); px(g, x + 7, y + 12, 1, 1, "#3d4160"); px(g, x + 2, y + 7, 1, 1, "#3d4160"); px(g, x + 12, y + 7, 1, 1, "#3d4160");
  g.strokeStyle = "#1a1030"; g.lineWidth = 1; const cx = x + 7.5, cy = y + 7.5;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin((hh + mm / 60) / 12 * 6.283) * 3.2, cy - Math.cos((hh + mm / 60) / 12 * 6.283) * 3.2); g.stroke();
  g.strokeStyle = "#ff4fd8"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(mm / 60 * 6.283) * 5, cy - Math.cos(mm / 60 * 6.283) * 5); g.stroke();
}
function drawTablero(g, x, y, fr, n) {
  px(g, x, y, 26, 36, "#07031a"); px(g, x + 1, y + 1, 24, 34, "#5a5f84"); px(g, x + 3, y + 3, 20, 30, "#2d3048");
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { px(g, x + 5 + c * 4, y + 5 + r * 7, 3, 5, "#8d93b0"); px(g, x + 5 + c * 4, y + 5 + r * 7 + ((r + c + fr) % 7 === 0 ? 3 : 0), 3, 2, "#e8e6ff"); }
  px(g, x + 19, y + 30, 3, 2, (fr >> 1) % 2 ? "#6dff8e" : "#1f5a2c"); px(g, x + 9, y + 14, 8, 6, "#ffd447"); px(g, x + 12, y + 15, 2, 4, "#07031a");
  if (n > 1) ptext(g, "X" + n, x + 4, y + 29, "#ffd447");
}
function drawSplit(g, x, y, t) {
  px(g, x, y, 56, 13, "#07031a"); px(g, x + 1, y + 1, 54, 11, "#eef0ff"); px(g, x + 1, y + 9, 54, 3, "#c9ccea"); px(g, x + 4, y + 10, 48, 1, "#5a5f84");
  px(g, x + 46, y + 3, 2, 1, "#6dff8e"); ptext(g, "18", x + 38, y + 3, "#4ff3ff");
  for (let i = 0; i < 5; i++) { const k = ((t / 700 + i / 5) % 1), yy = y + 14 + k * 16; g.globalAlpha = 0.35 * (1 - k); px(g, x + 6 + i * 10 + Math.sin(k * 6 + i) * 2, yy, 6, 1, "#bfefff"); }
  g.globalAlpha = 1;
}
function drawCeilingFan(g, x, y, t) {
  px(g, x, 0, 1, y, "#3d4160"); px(g, x - 3, y, 7, 4, "#5a5f84"); px(g, x - 2, y + 4, 5, 2, "#ffd447");
  const a = Math.sin(t / 45), b = Math.cos(t / 45);
  px(g, x - Math.round(18 * Math.abs(a)), y + 1, Math.round(18 * Math.abs(a)), 2, "#8d93b0"); px(g, x + 1, y + 1, Math.round(18 * Math.abs(b)), 2, "#6a6f94");
}
function drawDeskFan(g, x, y, fr) {
  px(g, x + 4, y + 10, 2, 4, "#3d4160"); px(g, x + 1, y + 13, 8, 2, "#2d3048");
  px(g, x, y, 11, 11, "#07031a"); px(g, x + 1, y + 1, 9, 9, "#8d93b0"); px(g, x + 2, y + 2, 7, 7, "#2d3048");
  if (fr % 2) { px(g, x + 2, y + 5, 7, 1, "#bfefff"); px(g, x + 5, y + 2, 1, 7, "#bfefff"); } else { px(g, x + 3, y + 3, 1, 1, "#bfefff"); px(g, x + 7, y + 7, 1, 1, "#bfefff"); px(g, x + 7, y + 3, 1, 1, "#bfefff"); px(g, x + 3, y + 7, 1, 1, "#bfefff"); }
  px(g, x + 5, y + 5, 1, 1, "#ffd447");
}
function drawRgbFans(g, x, y, t) {   // RGB sobre la PC
  for (let i = 0; i < 2; i++) { const hue = (t / 12 + i * 120) % 360; g.fillStyle = `hsl(${hue},100%,60%)`; g.fillRect(x, y + i * 8, 7, 7); px(g, x + 2, y + 2 + i * 8, 3, 3, "#07031a"); }
}
function drawTank(g, x, y, t, fr, byU, miners) {   // tanque de inmersión
  px(g, x, y, 40, 40, "#07031a"); px(g, x + 1, y + 1, 38, 38, "#8d93b0");
  const gr = g.createLinearGradient(0, y + 6, 0, y + 38); gr.addColorStop(0, "#4ff3ff"); gr.addColorStop(1, "#1a4aa8"); g.fillStyle = gr; g.globalAlpha = 0.8; g.fillRect(x + 3, y + 6, 34, 31); g.globalAlpha = 1;
  for (let i = 0; i < 2; i++) { px(g, x + 5 + i * 16, y + 20, 14, 14, "#0a0618"); if (miners[i]) drawMiner(g, miners[i], x + 4 + i * 16, y + 21, fr, i * 5); }
  for (let i = 0; i < 7; i++) { const k = ((t / 1100 + i / 7) % 1); px(g, x + 6 + (i * 5) % 28, y + 36 - k * 28, 1, 1, "#e8ffff"); }
  px(g, x + 3, y + 6, 34, 1, "#c8ffff"); px(g, x, y, 40, 3, "#5a5f84"); px(g, x + 30, y + 1, 4, 1, (fr >> 1) % 2 ? "#6dff8e" : "#1f5a2c");
}
function drawPipes(g, racks, t) {   // refrigeración líquida sobre los racks
  if (!racks.length) return;
  const y = Math.min(...racks.map((z) => z.y)) - 5, x0 = racks[0].x - 10, x1 = racks[racks.length - 1].x + racks[racks.length - 1].w + 2;
  px(g, x0, y, x1 - x0, 2, "#1a4aa8"); racks.forEach((z) => px(g, z.x + 18, y + 2, 2, z.y - y - 2, "#1a4aa8"));
  for (let i = 0; i < (x1 - x0) / 6; i++) px(g, x0 + ((i * 6 + t / 40) % (x1 - x0)), y, 2, 1, "#8ff8ff");
  px(g, x0 - 2, y - 2, 8, 26, "#07031a"); px(g, x0 - 1, y - 1, 6, 24, "#2a3a6a"); const lv = 14 + Math.sin(t / 600) * 2; px(g, x0, y + 22 - lv, 4, lv, "#4ff3ff");
}
function drawStrips(g, racks, nStrips, smart, fr) {
  const y = RACK_YB + 3;
  racks.forEach((z, i) => {
    if (i >= nStrips) return;
    const sx = z.x + 8; px(g, sx, y, 22, 4, "#07031a"); px(g, sx + 1, y + 1, 20, 2, smart && i % 2 ? "#2a0f5a" : "#e8e6ff");
    for (let k = 0; k < 4; k++) px(g, sx + 3 + k * 5, y + 1, 2, 2, "#3d4160");
    px(g, sx + 19, y + 1, 1, 1, (fr + i) % 4 < 2 ? "#ff4a4a" : "#ffb0b0");
    if (smart && i % 2) { g.globalAlpha = 0.6; px(g, sx, y + 4, 22, 1, "#ff4fd8"); g.globalAlpha = 1; }
    // cables del rack a la regleta
    px(g, z.x + 10, RACK_YB, 1, 3, "#07031a"); px(g, z.x + 28, RACK_YB, 1, 3, "#07031a");
  });
}
function drawUps(g, x, y, fr) {
  px(g, x, y, 14, 20, "#07031a"); px(g, x + 1, y + 1, 12, 18, "#1a1030"); px(g, x + 3, y + 3, 8, 3, "#0a0618");
  for (let i = 0; i < 4; i++) px(g, x + 3 + i * 2, y + 4, 1, 1, i <= (fr >> 1) % 4 ? "#6dff8e" : "#1f5a2c");
  px(g, x + 2, y + 16, 10, 1, "#ff4fd8"); ptext(g, "U", x + 5, y + 9, "#4ff3ff");
}
/* Mesa, estante y vitrina (sostienen mineros) */
function drawHolderFurn(g, r, byU, fr, t) {
  const slotsAt = [];
  if (r.r === "estante") {
    const x = 250, y = 102; px(g, x, y, 56, 3, "#8f5c2c"); px(g, x, y, 56, 1, "#c98a48"); px(g, x + 4, y + 3, 2, 5, "#3d4160"); px(g, x + 50, y + 3, 2, 5, "#3d4160");
    for (let i = 0; i < 3; i++) slotsAt.push([x + 2 + i * 18, y - 12]);
  } else if (r.r === "mesa") {
    const x = 166, y = 222; px(g, x, y, 74, 4, "#07031a"); px(g, x + 1, y, 72, 3, "#5a5f84"); px(g, x + 1, y, 72, 1, "#8d93b0");
    px(g, x + 4, y + 4, 3, 18, "#2d3048"); px(g, x + 67, y + 4, 3, 18, "#2d3048"); px(g, x + 4, y + 14, 66, 2, "#2d3048");
    for (let i = 0; i < 4; i++) slotsAt.push([x + 2 + i * 18, y - 12]);
  } else if (r.r === "vitrina") {
    const x = 290, y = 194; px(g, x - 1, y - 1, 41, 52, "#07031a"); px(g, x, y, 39, 50, "#1a0f3a");
    g.globalAlpha = 0.55 + 0.25 * Math.sin(t / 380); px(g, x - 1, y, 1, 50, "#ff4fd8"); px(g, x + 39, y, 1, 50, "#4ff3ff"); g.globalAlpha = 1;
    for (let i = 0; i < 6; i++) slotsAt.push([x + 3 + (i % 2) * 17, y + 4 + Math.floor(i / 2) * 15]);
    for (let i = 1; i < 3; i++) px(g, x + 1, y + 1 + i * 15, 37, 1, "#4a3a8a");
  } else if (r.r === "escritorio_neon") {
    const x = 166, y = 160; // escritorio gamer sobre la pared (flotante) detrás de la mesa
    px(g, x, y + 12, 92, 4, "#07031a"); px(g, x + 1, y + 12, 90, 3, "#2a0f5a"); g.globalAlpha = 0.6 + 0.3 * Math.sin(t / 300); px(g, x + 1, y + 15, 90, 1, "#ff4fd8"); g.globalAlpha = 1;
    for (let i = 0; i < 5; i++) slotsAt.push([x + 2 + i * 18, y]);
  }
  slotsAt.forEach(([sx, sy], i) => { const u = r.s[i]; if (u != null && byU[u]) drawMiner(g, byU[u], sx, sy, fr, u * 3); else { g.globalAlpha = 0.35; px(g, sx + 1, sy + 2, 14, 10, "#07031a"); px(g, sx + 7, sy + 6, 2, 2, "#a9a4d8"); g.globalAlpha = 1; } });
  if (r.r === "vitrina") { g.globalAlpha = 0.12; px(g, 290, 194, 39, 50, "#c8f0ff"); g.globalAlpha = 1; }
  if (!slotsAt.length) return null;
  const xs = slotsAt.map((s) => s[0]), ys = slotsAt.map((s) => s[1]);
  return { x: Math.min(...xs) - 2, y: Math.min(...ys) - 2, w: Math.max(...xs) - Math.min(...xs) + 20, h: Math.max(...ys) - Math.min(...ys) + 18 };
}

/* ---- El minero de la oficina (original): de espaldas en su silla, trabajando en 3 monitores ---- */
const SKIN = "#e8a77a", HAIR = "#3a2418", HOOD = "#2b6fd9", HOOD2 = "#4f93ff", HOODD = "#1a4aa0", PHONES = "#ff4fd8";
function drawOffice(g, t, fr, st, office, items) {
  const X = 36, Y = DESK_Y;
  // PC torre con RGB bajo el escritorio
  px(g, 140, Y + 8, 16, 26, "#07031a"); px(g, 141, Y + 9, 14, 24, "#1a1030"); px(g, 143, Y + 11, 10, 14, "#0a0618");
  for (let i = 0; i < 2; i++) { const hue = (t / 20 + i * 90) % 360; g.fillStyle = `hsl(${hue},100%,60%)`; g.fillRect(145, Y + 12 + i * 6, 6, 5); px(g, 147, Y + 14 + i * 6, 2, 1, "#0a0618"); }
  px(g, 143, Y + 28, 3, 1, (fr >> 1) % 2 ? "#6dff8e" : "#1f5a2c");
  // escritorio
  px(g, X, Y, 126, 5, "#07031a"); px(g, X + 1, Y, 124, 3, "#4a3f7a"); px(g, X + 1, Y, 124, 1, "#7a6fb0");
  g.globalAlpha = 0.55 + 0.25 * Math.sin(t / 500); px(g, X + 2, Y + 4, 122, 1, "#ff4fd8"); g.globalAlpha = 1;
  px(g, X + 3, Y + 5, 3, 27, "#2d3048"); px(g, X + 120, Y + 5, 3, 27, "#2d3048");
  px(g, X + 6, Y + 5, 26, 12, "#2a2050"); px(g, X + 7, Y + 6, 24, 4, "#342a66"); px(g, X + 7, Y + 11, 24, 4, "#342a66"); px(g, X + 17, Y + 7, 4, 1, "#8d93b0"); px(g, X + 17, Y + 12, 4, 1, "#8d93b0");
  // brazo de monitores
  px(g, 90, Y - 14, 2, 14, "#3d4160"); px(g, 60, Y - 16, 62, 2, "#3d4160"); px(g, 86, Y - 1, 10, 1, "#2d3048");
  // 3 monitores con datos en vivo
  const mon = (x, y, w, h, fn) => { px(g, x - 1, y - 1, w + 2, h + 2, "#07031a"); px(g, x, y, w, h, "#071426"); g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip(); fn(x + 1, y + 1, w - 2, h - 2); g.restore(); px(g, x + w / 2 - 1, y + h + 1, 2, 1, "#6dff8e"); };
  const power = st && st.power ? st.power.total : 0, tsec = t / 1000;
  mon(44, 178, 30, 20, (x, y, w, h) => {      // gráfico de hash (línea que corre)
    for (let i = 0; i < w; i += 5) px(g, x + i, y, 1, h, "#0d2238");
    let prev = null; for (let i = 0; i < w; i++) { const v = Math.sin((i + tsec * 14) / 5) * 3 + Math.sin((i + tsec * 14) / 2.3) * 1.5 + (i / w) * 4; const yy = Math.round(y + h - 5 - v - 3); px(g, x + i, yy, 1, 1, "#6dff8e"); if (prev != null && Math.abs(prev - yy) > 1) px(g, x + i, Math.min(prev, yy), 1, Math.abs(prev - yy), "#3fbf5e"); prev = yy; }
    ptext(g, "H/S", x + 1, y + 1, "#4ff3ff");
  });
  mon(76, 174, 34, 24, (x, y, w, h) => {      // poder total + barras
    ptext(g, shortH(power), x + 2, y + 2, "#ffd447");
    for (let i = 0; i < 7; i++) { const v = 3 + Math.round(5 * (0.5 + 0.5 * Math.sin(tsec * 2.2 + i * 1.3))); px(g, x + 2 + i * 4, y + h - 2 - v, 3, v, i % 2 ? "#ff4fd8" : "#4ff3ff"); }
    if (office.cheer > 0) { px(g, x, y, w, h, "rgba(255,200,58,.25)"); ptext(g, "+JC", x + 8, y + 9, "#ffffff"); }
  });
  mon(112, 178, 30, 20, (x, y, w, h) => {     // bloque: progreso + hashes que corren
    const left = st && st.block ? Math.max(0, (new Date(st.block.next_at).getTime() - Date.now()) / 1000) : 300, tot = st && st.block ? st.block.seconds : 600;
    ptext(g, "BLK", x + 1, y + 1, "#ff9bf0"); px(g, x + 1, y + 7, w - 2, 2, "#1a2a44"); px(g, x + 1, y + 7, Math.round((w - 2) * (1 - left / tot)), 2, "#ffd447");
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const k = (i * 13 + r * 7 + Math.floor(tsec * 6)) % 11; if (k < 6) px(g, x + 1 + i * 4, y + 11 + r * 2, 3, 1, k < 2 ? "#6dff8e" : "#2f7a8a"); }
  });
  // teclado, mouse, taza
  px(g, 74, Y - 3, 30, 3, "#07031a"); px(g, 75, Y - 3, 28, 2, "#3d4160"); for (let i = 0; i < 7; i++) px(g, 76 + i * 4, Y - 3, 3, 1, (office.typing && ((fr + i) % 5 === 0)) ? "#4ff3ff" : "#5a5f84");
  px(g, 108, Y - 2, 4, 2, "#8d93b0");
  if (office.act !== "sip") { px(g, 124, Y - 7, 6, 7, "#e8e6ff"); px(g, 130, Y - 5, 2, 3, "#e8e6ff"); px(g, 125, Y - 7, 4, 1, "#5a3414");
    for (let i = 0; i < 3; i++) { const k = ((t / 900 + i / 3) % 1); g.globalAlpha = 0.5 * (1 - k); px(g, 126 + Math.round(Math.sin(k * 7 + i) * 1.5), Y - 9 - k * 10, 1, 2, "#ffffff"); } g.globalAlpha = 1; }
  // router con LEDs
  px(g, 40, Y - 4, 14, 4, "#1a1030"); px(g, 42, Y - 8, 1, 4, "#3d4160"); px(g, 51, Y - 8, 1, 4, "#3d4160"); for (let i = 0; i < 4; i++) px(g, 43 + i * 2, Y - 3, 1, 1, (fr + i * 2) % 5 < 2 ? "#6dff8e" : "#1f5a2c");
  if (items.deskFan) drawDeskFan(g, 56, Y - 15, fr);
  // silla
  const cx = 86, bob = office.act === "cheer" ? -Math.abs(Math.round(Math.sin(t / 90) * 2)) : office.typing ? ((fr % 4) === 0 ? 1 : 0) : 0;
  px(g, cx - 1, Y + 18, 3, 8, "#2d3048"); px(g, cx - 12, Y + 27, 25, 2, "#2d3048"); px(g, cx - 13, Y + 29, 3, 2, "#07031a"); px(g, cx - 1, Y + 29, 3, 2, "#07031a"); px(g, cx + 11, Y + 29, 3, 2, "#07031a");
  px(g, cx - 12, Y + 15, 25, 4, "#1a1433"); px(g, cx - 12, Y + 15, 25, 1, "#3a3060");
  // cuerpo (buzo) detrás del respaldo
  const by = Y - 10 + bob;
  px(g, cx - 9, by, 19, 16, HOOD); px(g, cx - 9, by, 19, 2, HOOD2); px(g, cx - 4, by + 1, 9, 4, HOODD); px(g, cx - 3, by + 2, 7, 2, HOOD);   // capucha caída
  // brazos
  const act = office.act;
  if (act === "stretch" || act === "cheer") {
    const up = act === "cheer" ? Math.round(Math.sin(t / 90)) : 0;
    px(g, cx - 12, by - 14 + up, 4, 16, HOOD); px(g, cx + 9, by - 14 - up, 4, 16, HOOD); px(g, cx - 12, by - 17 + up, 4, 3, SKIN); px(g, cx + 9, by - 17 - up, 4, 3, SKIN);
  } else if (act === "sip") {
    px(g, cx - 12, by + 2, 4, 10, HOOD); px(g, cx + 9, by - 6, 4, 10, HOOD); px(g, cx + 10, by - 11, 5, 6, "#e8e6ff"); px(g, cx + 11, by - 11, 3, 1, "#5a3414"); px(g, cx + 9, by - 7, 3, 2, SKIN);
  } else {
    const a = office.typing ? (fr % 2) : 0;
    px(g, cx - 12, by + 2 + a, 4, 10, HOOD); px(g, cx + 9, by + 2 + (1 - a), 4, 10, HOOD); px(g, cx - 12, by + 2 + a, 4, 1, HOOD2); px(g, cx + 9, by + 3 - a, 4, 1, HOOD2);
  }
  // respaldo de la silla (tapa la parte baja del buzo)
  px(g, cx - 11, Y - 1, 23, 17, "#07031a"); px(g, cx - 10, Y, 21, 15, "#221a44"); px(g, cx - 10, Y, 21, 1, "#4ff3ff"); px(g, cx - 10, Y, 1, 15, "#2e2458"); px(g, cx - 3, Y + 4, 7, 7, "#2e2458");
  // cabeza
  const hy = by - 13 + (act === "sip" ? -1 : 0), look = office.look;   // look: -1 izq, 0 frente, 1 perfil der.
  px(g, cx - 2, hy + 11, 5, 3, SKIN);   // cuello
  px(g, cx - 6, hy, 13, 12, HAIR); px(g, cx - 5, hy - 1, 11, 2, HAIR); px(g, cx - 4, hy + 1, 3, 1, "#5a3a28"); px(g, cx + 1, hy + 2, 4, 1, "#5a3a28");
  if (look === 1) {   // gira la cara a la derecha (se ve su perfil)
    px(g, cx + 2, hy + 4, 5, 8, SKIN); px(g, cx + 7, hy + 7, 1, 2, SKIN); px(g, cx + 4, hy + 6, 1, 1, "#1a1030"); px(g, cx + 4, hy + 5, 2, 1, HAIR);
    if (act === "cheer") { px(g, cx + 4, hy + 9, 3, 1, "#a0303a"); } else px(g, cx + 5, hy + 9, 2, 1, "#a05a4a");
    px(g, cx - 7, hy + 3, 3, 6, PHONES); px(g, cx - 6, hy - 2, 9, 2, PHONES);
  } else {
    px(g, cx - 8 + (look < 0 ? 1 : 0), hy + 4, 3, 6, PHONES); px(g, cx + 6 + (look < 0 ? 1 : 0), hy + 4, 3, 6, PHONES); px(g, cx - 6, hy - 2, 13, 2, PHONES);
    px(g, cx - 6 + (look < 0 ? 0 : 0), hy + 6, 1, 2, SKIN); px(g, cx + 6, hy + 6, 1, 2, SKIN);
  }
  // luz de las pantallas sobre el pelo
  g.globalAlpha = 0.18; px(g, cx - 5, hy - 1, 11, 2, "#4ff3ff"); g.globalAlpha = 1;
  // burbuja de pensamiento cuando está concentrado
  if (office.think > 0) { const a = Math.min(1, office.think / 30); g.globalAlpha = a; px(g, cx + 8, hy - 6, 2, 2, "#e8e6ff"); px(g, cx + 11, hy - 11, 3, 3, "#e8e6ff"); px(g, cx + 13, hy - 24, 20, 11, "#e8e6ff"); ptext(g, "$JC", cx + 16, hy - 21, "#2a0f5a"); g.globalAlpha = 1; }
  return { x: 36, y: 170, w: 126, h: 75 };
}

/* Sala completa. st = estado del servidor. */
export class Room {
  constructor(cv) { this.cv = cv; this.low = document.createElement("canvas"); this.low.width = W; this.low.height = H; this.g = this.low.getContext("2d"); this.parts = []; this.zones = []; this.t0 = performance.now(); this.sel = null; this.seed = 7;
    this.office = { act: "type", until: 0, look: 0, typing: true, cheer: 0, think: 0, next: 4000 }; this.bubble = null; }
  /* Monedas que salen de los racks cuando paga un bloque; el minero festeja. */
  burst(n = 18) {
    const rz = this.zones.filter((z) => z.kind === "rack"); const src = rz.length ? rz : [{ x: 120, y: 120, w: 120 }];
    for (let i = 0; i < n; i++) { const z = src[i % src.length]; this.parts.push({ c: 1, x: z.x + 4 + Math.random() * (z.w - 8), y: z.y + 4, vx: (Math.random() - 0.5) * 1.1, vy: -1.2 - Math.random() * 1.4, g: 0.035, l: 80 + Math.random() * 40 }); }
    this.office.act = "cheer"; this.office.look = 1; this.office.until = performance.now() + 2600; this.office.cheer = 150;
  }
  say(txt, ms = 2400) { this.bubble = { txt, until: performance.now() + ms }; }
  _officeTick(now) {
    const o = this.office;
    if (now > o.until) {
      const r = Math.random();
      if (o.act !== "type") { o.act = "type"; o.look = 0; o.typing = true; o.until = now + 5000 + Math.random() * 6000; }
      else if (r < 0.28) { o.act = "sip"; o.look = 0; o.typing = false; o.until = now + 2200; }
      else if (r < 0.45) { o.act = "stretch"; o.typing = false; o.until = now + 1800; }
      else if (r < 0.7) { o.act = "look"; o.look = Math.random() < 0.5 ? -1 : 1; o.typing = false; o.until = now + 1600; }
      else { o.act = "type"; o.look = 0; o.typing = true; o.think = 70; o.until = now + 4000 + Math.random() * 4000; }
    }
    if (o.cheer > 0) o.cheer--; if (o.think > 0) o.think--;
  }
  draw(st, spots) {
    const g = this.g, nowp = performance.now(), t = nowp - this.t0, fr = Math.floor(t / 180), day = dayLight();
    this._officeTick(nowp);
    const inv = st ? st.inv : { racks: [], miners: [], placed_decor: {}, skin: "garage", cooling: [], plugs: {} };
    const sk = SK[inv.skin] || SK.garage, cool = new Set(inv.cooling || []), plugs = inv.plugs || {};
    const space = inv.skin === "orbital" || inv.skin === "aurora";
    // pared
    px(g, 0, 0, W, 132, sk.wall);
    for (let yy = 8; yy < 132; yy += 10) for (let xx = ((yy / 10) % 2) * 10; xx < W; xx += 20) px(g, xx, yy, 19, 9, sk.wall2);
    if (inv.skin === "lab") for (let xx = 0; xx < W; xx += 24) px(g, xx, 0, 1, 132, "rgba(109,255,142,.12)");
    // techo, bandeja de cables y tira de luz
    px(g, 0, 0, W, 8, "#07031a"); g.globalAlpha = 0.75 + 0.25 * Math.sin(t / 500); px(g, 20, 6, W - 40, 1, sk.glow); g.globalAlpha = 1;
    px(g, 0, 10, W, 3, "#2d3048"); px(g, 0, 10, W, 1, "#5a5f84"); for (let xx = 4; xx < W; xx += 16) px(g, xx, 13, 1, 2, "#2d3048");
    drawWindow(g, inv.skin, t, fr, this.seed, space ? 0 : day);
    // rayo de sol por la ventana (día)
    if (!space && day > 0.2) { g.globalAlpha = 0.07 * day; g.fillStyle = "#fff2c8"; g.beginPath(); g.moveTo(WIN.x, WIN.y + WIN.h); g.lineTo(WIN.x + WIN.w, WIN.y + WIN.h); g.lineTo(WIN.x + WIN.w + 50, H); g.lineTo(WIN.x + 40, H); g.fill(); g.globalAlpha = 1;
      for (let i = 0; i < 10; i++) { const k = ((t / 7000 + i * 0.13) % 1); px(g, WIN.x + 20 + ((i * 29) % 90) + k * 30, WIN.y + WIN.h + 10 + ((i * 41) % 100) - k * 20, 1, 1, "rgba(255,240,200,.5)"); } }
    drawClock(g, 236, 44);
    if (plugs.tablero) drawTablero(g, 84, 44, fr, plugs.tablero);
    if (cool.has("split")) drawSplit(g, 266, 22, t);
    if (cool.has("techo")) drawCeilingFan(g, 56, 18, t);
    // lámparas colgantes
    [104, 246].forEach((lx) => { px(g, lx, 13, 1, 9, "#3d4160"); px(g, lx - 5, 22, 11, 4, "#1a1030"); px(g, lx - 4, 25, 9, 1, "#ffe8a8"); });
    // tomas de pared
    for (let xx = 30; xx < W; xx += 66) { px(g, xx, 118, 6, 8, "#d8d6f0"); px(g, xx + 1, 120, 1, 2, "#3d4160"); px(g, xx + 4, 120, 1, 2, "#3d4160"); }
    // piso
    px(g, 0, 130, W, 3, sk.trim); g.globalAlpha = 0.35; px(g, 0, 129, W, 1, sk.trim); g.globalAlpha = 1;
    px(g, 0, 133, W, H - 133, sk.floor);
    for (let i = 0; i < 8; i++) px(g, 0, 136 + i * i * 1.8, W, 1, sk.floor2);
    for (let i = -9; i <= 9; i++) { g.strokeStyle = sk.floor2; g.lineWidth = 1; g.beginPath(); g.moveTo(W / 2 + i * 16, 133); g.lineTo(W / 2 + i * 44, H); g.stroke(); }
    const pd = inv.placed_decor || {};
    const dec = (s) => { if (!pd[s]) return; const [ox, oy] = SPOT_OFF[s]; g.save(); g.translate(ox, oy); drawDecor(g, pd[s], s, t, fr); g.restore(); };
    dec("wall_l"); dec("wall_r");
    // racks (fila del fondo) + muebles
    const byU = {}; (inv.miners || []).forEach((m) => (byU[m.u] = m.m));
    const all = inv.racks || [], furn = all.filter((r) => r.f && r.on), on = all.filter((r) => r.on && !r.f), n = spots || Math.max(3, on.length);
    const step = n >= 7 ? 42 : 43, total = n * 39 + (n - 1) * (step - 39), x0 = Math.round((W - total) / 2);
    this.zones = [];
    const rackZones = [];
    furn.filter((r) => r.r === "estante").forEach((r) => { const z = drawHolderFurn(g, r, byU, fr, t); if (z) this.zones.push({ kind: "rack", u: r.u, ...z }); });
    for (let i = 0; i < n; i++) {
      const x = x0 + i * step, r = on[i];
      if (r) {
        const z = drawRack(g, r, x, RACK_YB, byU, fr, t); rackZones.push(z);
        if (this.sel === r.u) { g.strokeStyle = "#ffd447"; g.lineWidth = 1; g.strokeRect(z.x - 1.5, z.y - 1.5, z.w + 3, z.h + 1); }
        this.zones.push({ kind: "rack", u: r.u, x: z.x, y: z.y, w: z.w, h: z.h });
        // calor que sube (más con más mineros; menos con refrigeración)
        const busy = r.s.filter((u) => u != null).length, heat = Math.max(1, Math.round(busy * (cool.size ? 0.5 : 0.9)));
        for (let k = 0; k < heat; k++) { const ph = ((t / 1400 + k / heat + i * 0.37) % 1), hx = z.x + 5 + ((k * 11 + i * 7) % 29) + Math.sin(ph * 9 + k) * 2; g.globalAlpha = 0.16 * (1 - ph); px(g, hx, z.y - 2 - ph * 22, 1, 4, "#ffb0a0"); }
        g.globalAlpha = 1;
        // cables que bajan de la bandeja
        px(g, z.x + 8, 13, 1, z.y - 13, "#07031a"); px(g, z.x + 30, 13, 1, z.y - 13, ["#ff4fd8", "#4ff3ff", "#ffd447"][i % 3]); px(g, z.x + 29, 13, 1, 2, "#07031a");
      } else {
        g.globalAlpha = 0.35 + 0.15 * Math.sin(t / 400 + i); g.strokeStyle = "#a9a4d8"; g.setLineDash([2, 2]); g.strokeRect(x + 0.5, RACK_YB - 35.5, 38, 35); g.setLineDash([]);
        px(g, x + 18, RACK_YB - 22, 3, 9, "#a9a4d8"); px(g, x + 15, RACK_YB - 19, 9, 3, "#a9a4d8"); g.globalAlpha = 1;
        this.zones.push({ kind: "spot", i, x, y: RACK_YB - 36, w: 39, h: 36 });
      }
    }
    if (cool.has("liquida")) drawPipes(g, rackZones, t);
    const nStrips = Object.entries(plugs).reduce((a, [k, v]) => a + (k === "tablero" || k === "ups" ? 0 : +v || 0), 0);
    drawStrips(g, rackZones, nStrips, !!plugs.smart, fr);
    if (plugs.ups && rackZones.length) { const last = rackZones[rackZones.length - 1]; drawUps(g, Math.min(W - 16, last.x + last.w + 3), RACK_YB - 20, fr); }
    // frente: decoración de piso, oficina, mesa, tanque, vitrina
    dec("floor_l");
    furn.filter((r) => r.r === "escritorio_neon").forEach((r) => { const z = drawHolderFurn(g, r, byU, fr, t); if (z) this.zones.push({ kind: "rack", u: r.u, ...z }); });
    const oz = drawOffice(g, t, fr, st, this.office, { deskFan: cool.has("ventilador") });
    this.zones.push({ kind: "office", ...oz });
    dec("desk");
    if (cool.has("rgb")) drawRgbFans(g, 157, DESK_Y + 10, t);
    furn.filter((r) => r.r === "mesa" || r.r === "vitrina").forEach((r) => { const z = drawHolderFurn(g, r, byU, fr, t); if (z) this.zones.push({ kind: "rack", u: r.u, ...z }); });
    if (cool.has("inmersion")) { const ms = (inv.miners || []).slice(-2).map((m) => m.m); drawTank(g, 246, 204, t, fr, byU, ms); }
    dec("floor_r");
    // partículas: monedas JC (bloque pagado) y chispas de hash
    if (Math.random() < 0.05 * Math.min(6, rackZones.length)) { const z = rackZones[(Math.random() * rackZones.length) | 0]; this.parts.push({ c: 0, x: z.x + 4 + Math.random() * 31, y: z.y + 6 + Math.random() * (z.h - 12), vx: 0, vy: -0.25, g: 0, l: 30 }); }
    this.parts = this.parts.filter((p) => (p.l -= 1) > 0);
    for (const p of this.parts) { p.vy += p.g; p.x += p.vx; p.y += p.vy; g.globalAlpha = Math.min(1, p.l / 25);
      if (p.c) { const s = p.l % 20 < 10 ? 3 : 2; px(g, p.x, p.y, s, 3, "#ffc83a"); px(g, p.x + (s > 2 ? 1 : 0), p.y + 1, 1, 1, "#fff3b0"); }
      else px(g, p.x, p.y, 1, 1, "#8ff8ff"); }
    g.globalAlpha = 1;
    // iluminación: la sala se oscurece de noche y brillan pantallas, lámparas, racks y neón
    const dark = space ? 0.3 : 0.08 + 0.3 * (1 - day);
    g.fillStyle = `rgba(6,3,24,${dark.toFixed(3)})`; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = "lighter";
    const glow = (x, y, r, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c.replace("A", a)); gr.addColorStop(1, c.replace("A", 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    const flick = 0.92 + 0.08 * Math.sin(t / 97) * Math.sin(t / 233);
    [104, 246].forEach((lx) => { g.fillStyle = `rgba(255,220,150,${(0.05 + 0.08 * (1 - day)) * flick})`; g.beginPath(); g.moveTo(lx - 4, 26); g.lineTo(lx + 5, 26); g.lineTo(lx + 34, 132); g.lineTo(lx - 33, 132); g.fill(); glow(lx, 26, 16, "rgba(255,220,150,A)", 0.35); });
    glow(92, 188, 46, "rgba(79,200,255,A)", 0.22 + 0.06 * Math.sin(t / 300));
    rackZones.forEach((z, i) => glow(z.x + z.w / 2, z.y + z.h / 2, 30, i % 2 ? "rgba(255,79,216,A)" : "rgba(79,243,255,A)", 0.07 + 0.05 * (1 - day)));
    if (pd.wall_r === "letrero" || pd.wall_r === "flamingo") glow(312, 63, 34, "rgba(255,79,216,A)", 0.16);
    if (this.office.cheer > 0) glow(92, 186, 60, "rgba(255,200,58,A)", 0.25 * this.office.cheer / 150);
    g.restore();
    // viñeta
    const vg = g.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, 240); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.42)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // ---- a pantalla, con cámara ----
    const cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(cv.clientWidth * dpr), ch = Math.round(cv.clientHeight * dpr);
    if (!cw || !ch) return;
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    const A = cw / Math.max(1, ch);
    // lo que tiene que verse: la oficina, los racks y los muebles/equipos que haya
    let bx0 = 0, bx1 = 166; this.zones.forEach((z) => { if (z.kind !== "office") { bx0 = Math.min(bx0, z.x - 6); bx1 = Math.max(bx1, z.x + z.w + 6); } });
    if (cool.has("inmersion")) bx1 = Math.max(bx1, 292);
    let vw = Math.min(W, Math.max(bx1 - bx0, 226 * A, 250)), vh = vw / A;
    if (vh > H) { vh = H; vw = Math.min(W, H * A); }
    const vx = Math.max(0, Math.min(W - vw, (bx0 + bx1) / 2 - vw / 2)), vy = Math.max(0, H - vh);
    this.cam = this.cam || { vw, vx, vy }; const k = 0.12; this.cam.vw += (vw - this.cam.vw) * k; this.cam.vx += (vx - this.cam.vx) * k; this.cam.vy += (vy - this.cam.vy) * k;
    const cvw = this.cam.vw, cvh = Math.min(H, cvw / A), sc = cw / cvw, ox = 0, oy = (ch - cvh * sc) / 2;
    this.view = { ox: -this.cam.vx * sc + ox, oy: -this.cam.vy * sc + oy, sc, dpr };
    c.fillStyle = "#07031a"; c.fillRect(0, 0, cw, ch); c.drawImage(this.low, this.cam.vx, this.cam.vy, cvw, cvh, ox, oy, cw, cvh * sc);
    // burbuja de diálogo (texto nítido, fuera del pixel-art)
    if (this.bubble && nowp < this.bubble.until) {
      const bx = (100 - this.cam.vx) * sc, byy = (166 - this.cam.vy) * sc + oy, fs = Math.round(12 * dpr);
      c.font = `800 ${fs}px system-ui,sans-serif`; const tw = c.measureText(this.bubble.txt).width, pw = tw + 18 * dpr, ph = fs + 14 * dpr;
      const x = Math.max(6 * dpr, Math.min(cw - pw - 6 * dpr, bx)), y = Math.max(6 * dpr, byy - ph);
      c.fillStyle = "rgba(255,255,255,.96)"; c.beginPath(); c.roundRect ? c.roundRect(x, y, pw, ph, 8 * dpr) : c.rect(x, y, pw, ph); c.fill();
      c.beginPath(); c.moveTo(x + 14 * dpr, y + ph); c.lineTo(x + 22 * dpr, y + ph); c.lineTo(x + 12 * dpr, y + ph + 8 * dpr); c.fill();
      c.fillStyle = "#2a0f5a"; c.textBaseline = "middle"; c.fillText(this.bubble.txt, x + 9 * dpr, y + ph / 2 + dpr);
    }
  }
  hit(clientX, clientY) {
    const r = this.cv.getBoundingClientRect(), v = this.view; if (!v) return null;
    const x = ((clientX - r.left) * v.dpr - v.ox) / v.sc, y = ((clientY - r.top) * v.dpr - v.oy) / v.sc;
    return this.zones.find((z) => z.kind !== "office" && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) || this.zones.find((z) => z.kind === "office" && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) || null;
  }
}
/* Íconos para la tienda */
export function rackIcon(id) {
  const k = "r:" + id; if (iconCache[k]) return iconCache[k];
  const c = document.createElement("canvas"); c.width = 44; c.height = 48; const g = c.getContext("2d");
  const slots = { basic: 4, pro: 6, titanio: 8, neon: 8, oro: 10, playa: 6 }[id] || 4, r = { r: id, s: Array(slots).fill(null) };
  const byU = {}; ["pico", "turbo", "cristal", "volt"].forEach((m, i) => { byU[i + 1] = m; if (i < slots) r.s[i] = i + 1; });
  drawRack(g, r, 2, 46, byU, 1, 0);
  return (iconCache[k] = c.toDataURL());
}
export function decorIcon(id) {
  const k = "d:" + id; if (iconCache[k]) return iconCache[k];
  const box = { poster: [28, 22, 34, 42], tabla: [34, 16, 20, 50], letrero: [284, 22, 56, 34], flamingo: [296, 14, 26, 40], lampara: [86, 50, 20, 20], acuario: [82, 50, 30, 20], planta: [4, 152, 22, 36], arcade: [2, 138, 28, 50], gato: [330, 158, 28, 30] }[id];
  const c = document.createElement("canvas"); c.width = box[2]; c.height = box[3]; const g = c.getContext("2d"); g.translate(-box[0], -box[1]); drawDecor(g, id, "", 0, 1);
  return (iconCache[k] = c.toDataURL());
}
function iconOf(k, w, h, fn) { if (iconCache[k]) return iconCache[k]; const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); fn(g); return (iconCache[k] = c.toDataURL()); }
export function coolIcon(id) {
  return iconOf("c:" + id, 60, 44, (g) => {
    if (id === "ventilador") { g.translate(22, 14); g.scale(1.4, 1.4); drawDeskFan(g, 0, 0, 1); }
    else if (id === "techo") { g.translate(30, -6); drawCeilingFan(g, 0, 20, 300); }
    else if (id === "split") drawSplit(g, 2, 6, 300);
    else if (id === "liquida") { const z = [{ x: 14, y: 20, w: 39, h: 22 }]; px(g, 14, 20, 39, 22, "#2d3048"); drawPipes(g, z, 900); }
    else if (id === "inmersion") drawTank(g, 10, 2, 900, 1, {}, ["turbo", "cristal"]);
    else if (id === "rgb") { g.translate(18, 6); g.scale(2, 2); drawRgbFans(g, 0, 0, 900); }
  });
}
export function plugIcon(id) {
  return iconOf("p:" + id, 60, 44, (g) => {
    if (id === "tablero") drawTablero(g, 17, 4, 1, 1);
    else if (id === "ups") { g.translate(16, 2); g.scale(2, 2); drawUps(g, 0, 0, 3); }
    else { const n = id === "regleta" ? 4 : 8, w = n * 5 + 4; g.translate((60 - w * 1.5) / 2, 14); g.scale(1.5, 1.5);
      px(g, 0, 0, w, 7, "#07031a"); px(g, 1, 1, w - 2, 5, id === "smart" ? "#2a0f5a" : "#e8e6ff"); for (let k = 0; k < n; k++) { px(g, 3 + k * 5, 2, 1, 3, "#3d4160"); px(g, 5 + k * 5, 2, 1, 3, "#3d4160"); }
      if (id === "smart") px(g, 1, 7, w - 2, 1, "#ff4fd8"); px(g, w - 3, 2, 1, 1, "#ff4a4a"); px(g, -6, 3, 6, 1, "#07031a"); }
  });
}
export function furnIcon(id) {
  return iconOf("f:" + id, 80, 58, (g) => {
    const r = { r: id, s: [1, 2, null, 3, null, null] }, byU = { 1: "turbo", 2: "volt", 3: "cristal" };
    const off = { estante: [-242, -80], mesa: [-163, -198], vitrina: [-270, -192], escritorio_neon: [-164, -150] }[id];
    g.save(); if (id === "escritorio_neon") { g.scale(0.82, 0.82); } g.translate(off[0], off[1]); drawHolderFurn(g, r, byU, 1, 0); g.restore();
  });
}
const ITEM_ICON = { th: ["#ffd447", "TH"], elec: ["#6dff8e", "⚡"], bat: ["#4ff3ff", "▮"] };
export function premIcon(kind, lvl = 1) {
  return iconOf("q:" + kind + lvl, 60, 44, (g) => {
    if (kind === "bat") { const h = 14 + lvl * 4; px(g, 22, 40 - h, 16, h, "#07031a"); px(g, 23, 41 - h, 14, h - 2, "#1a1030"); px(g, 27, 37 - h, 6, 3, "#8d93b0");
      for (let i = 0; i < lvl + 2; i++) px(g, 25, 36 - i * 5, 10, 3, "#6dff8e"); return; }
    if (kind === "elec") { px(g, 14, 6, 32, 32, "#07031a"); px(g, 15, 7, 30, 30, "#123a2a"); [[30, 9], [27, 13], [24, 17], [28, 18], [32, 18], [29, 22], [26, 26], [23, 30]].forEach(([x, y]) => px(g, x, y, 5, 4, "#ffd447")); ptext(g, lvl + "D", 17, 30, "#6dff8e"); return; }
    // Paquete de Poder: chip dorado
    px(g, 14, 6, 32, 32, "#07031a"); px(g, 16, 8, 28, 28, lvl > 3 ? "#ff4fd8" : "#ffd447"); px(g, 20, 12, 20, 20, "#2a0f5a");
    for (let i = 0; i < 6; i++) { px(g, 10, 10 + i * 4, 4, 2, "#8d93b0"); px(g, 46, 10 + i * 4, 4, 2, "#8d93b0"); }
    ptext(g, "PWR", 24, 16, "#ffd447"); ptext(g, lvl > 3 ? "INF" : String(lvl), lvl > 3 ? 24 : 28, 24, "#4ff3ff");
  });
}
export function skinIcon(id) {
  const k = "s:" + id; if (iconCache[k]) return iconCache[k];
  const rm = new Room(document.createElement("canvas")); const st = { inv: { skin: id, racks: [], miners: [], placed_decor: {}, cooling: [], plugs: {} } };
  rm.draw(st, 3);
  const c = document.createElement("canvas"); c.width = 120; c.height = 67; c.getContext("2d").drawImage(rm.low, 40, 14, 280, 156, 0, 0, 120, 67);
  return (iconCache[k] = c.toDataURL());
}
