/* BLOCK BARONS — arte pixel 100 % procedural: mineros, racks, decoración y la sala animada (canvas 360×200 lógico). */
export const W = 360, H = 200;
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };

export const MP = {
  pico: { b: "#8d93b0", d: "#3d4160", a: "#6dff8e", f: "vent" },
  volt: { b: "#ffd447", d: "#8a5a10", a: "#fff7c2", f: "bolt" },
  turbo: { b: "#3fa8ff", d: "#173f80", a: "#d4f1ff", f: "fan" },
  cristal: { b: "#27cfc0", d: "#0b5a5a", a: "#c2fff8", f: "crystal" },
  torre: { b: "#9b5bff", d: "#3c178a", a: "#ff9bf0", f: "tube" },
  titan: { b: "#ff4fd8", d: "#6b1058", a: "#ffd6f6", f: "fan2" },
  aurora: { b: "#4de88a", d: "#3e1f8f", a: "#eafff0", f: "aurora" },
  dragon: { b: "#ff5a3c", d: "#5e1008", a: "#ffd447", f: "dragon" },
  reactor: { b: "#e6f3ff", d: "#2c3a80", a: "#4ff3ff", f: "core" },
  coco: { b: "#8f5c2c", d: "#432410", a: "#6dff8e", f: "coco" },
  ola: { b: "#2fb6ff", d: "#0b4378", a: "#ffffff", f: "wave" },
  solar: { b: "#ff9a3c", d: "#7e3210", a: "#fff08a", f: "sun" },
  faro: { b: "#ff4a4a", d: "#f4f4f4", a: "#ffd447", f: "stripe" },
  flamenco: { b: "#ff8ac8", d: "#7e2262", a: "#ffffff", f: "flamingo" },
};
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return "#" + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}
/* Minero de 16×12 px con su rasgo propio. fr = cuadro de animación, led = fase. */
export function drawMiner(g, id, x, y, fr = 0, led = 0) {
  const p = MP[id] || MP.pico, b = p.b, d = p.d, a = p.a, lt = shade(b, 0.35), dk = shade(b, -0.35);
  px(g, x, y + 1, 16, 11, "#0a0618"); px(g, x + 1, y + 2, 14, 9, b); px(g, x + 1, y + 2, 14, 1, lt); px(g, x + 1, y + 10, 14, 1, dk);
  px(g, x + 2, y + 3, 9, 7, d);
  const on = ((fr + led) % 4) < 2;
  px(g, x + 12, y + 4, 2, 1, on ? "#6dff8e" : "#1f5a2c"); px(g, x + 12, y + 6, 2, 1, (fr + led) % 3 ? "#ffd447" : "#5a4a10"); px(g, x + 12, y + 8, 2, 1, dk);
  const X = x + 2, Y = y + 3;
  switch (p.f) {
    case "vent": for (let i = 0; i < 3; i++) px(g, X + 1, Y + 1 + i * 2, 7, 1, shade(d, 0.3)); px(g, X + 7, Y + 5, 1, 1, a); break;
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
  }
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
/* Decoración (cada una dibujada en su lugar) */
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
/* Fondos de sala (skins) */
const SK = {
  garage: { wall: "#1d1040", wall2: "#241450", floor: "#140a2e", floor2: "#1d1142", trim: "#ff4fd8", glow: "#4ff3ff" },
  lab: { wall: "#0f2d3a", wall2: "#123847", floor: "#0b1f29", floor2: "#11303d", trim: "#6dff8e", glow: "#4ff3ff" },
  orbital: { wall: "#141833", wall2: "#1a1f40", floor: "#0c0f22", floor2: "#151a36", trim: "#7af3ff", glow: "#ffd447" },
  atardecer: { wall: "#4a1f3a", wall2: "#5a2644", floor: "#3a2414", floor2: "#4a3020", trim: "#ff9a3c", glow: "#ffd447" },
  aurora: { wall: "#0e1f2e", wall2: "#12283a", floor: "#0a1520", floor2: "#10202e", trim: "#4de88a", glow: "#9b5bff" },
};
function drawWindow(g, skin, t, fr, seed) {
  const x = 130, y = 14, w = 100, h = 58;
  px(g, x - 3, y - 3, w + 6, h + 6, "#07031a"); px(g, x - 2, y - 2, w + 4, h + 4, "#3d4160");
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (skin === "atardecer") {
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "#ff4f8b"); gr.addColorStop(0.55, "#ff9a3c"); gr.addColorStop(1, "#ffd447"); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = "#fff08a"; g.beginPath(); g.arc(x + 50, y + 44, 14, 0, 7); g.fill();
    px(g, x, y + 46, w, 12, "#2f6bd6"); for (let i = 0; i < 8; i++) px(g, x + ((i * 17 + Math.floor(t / 90)) % w), y + 49 + (i % 3) * 3, 6, 1, "#a8e0ff");
    [[x + 12, 1], [x + 86, -1]].forEach(([tx, dir]) => { px(g, tx, y + 20, 3, 30, "#3a1a10"); for (let k = -2; k <= 2; k++) px(g, tx + k * 4 * dir, y + 18 + Math.abs(k) * 2, 6, 2, "#1f3a1a"); });
  } else if (skin === "orbital" || skin === "aurora") {
    px(g, x, y, w, h, skin === "aurora" ? "#07142a" : "#05030f");
    for (let i = 0; i < 40; i++) { const sx = (i * 53 + seed) % w, sy = (i * 29) % h; px(g, x + sx, y + sy, 1, 1, (i + fr) % 7 ? "#c9d3ff" : "#fff"); }
    if (skin === "aurora") { for (let k = 0; k < 3; k++) { g.fillStyle = ["rgba(77,232,138,.35)", "rgba(79,243,255,.3)", "rgba(155,91,255,.3)"][k];
      g.beginPath(); g.moveTo(x, y + 20 + k * 6); for (let i = 0; i <= w; i += 4) g.lineTo(x + i, y + 18 + k * 6 + Math.sin(i / 14 + t / 900 + k) * 6); g.lineTo(x + w, y + 40); g.lineTo(x, y + 40); g.fill(); }
      px(g, x, y + 44, w, 14, "#0b2036"); for (let i = 0; i < w; i += 10) px(g, x + i, y + 40 - (i % 20 ? 4 : 8), 6, 18, "#102a45"); }
    else { g.fillStyle = "#ff8a3c"; g.beginPath(); g.arc(x + 74, y + 40, 18, 0, 7); g.fill(); g.fillStyle = "#c04a10"; g.fillRect(x + 56, y + 38, 36, 3); g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.arc(x + 68, y + 34, 6, 0, 7); g.fill();
      px(g, x + ((Math.floor(t / 60)) % (w + 20)) - 10, y + 14, 6, 2, "#7af3ff"); }
  } else {
    px(g, x, y, w, h, skin === "lab" ? "#06202a" : "#0c0624");
    for (let i = 0; i < 18; i++) px(g, x + (i * 37 % w), y + (i * 17 % 26), 1, 1, "#8d93b0");
    const bs = [[0, 30, 14], [12, 20, 12], [22, 34, 16], [36, 14, 14], [48, 26, 12], [58, 10, 16], [72, 24, 12], [82, 32, 18]];
    bs.forEach(([bx, by, bw], k) => { px(g, x + bx, y + by, bw, h - by, k % 2 ? "#1d1142" : "#170c38");
      for (let wy = by + 3; wy < h - 2; wy += 5) for (let wx = 2; wx < bw - 2; wx += 4) if (((wx * 7 + wy * 13 + k * 5 + Math.floor(t / 1500)) % 5) === 0) px(g, x + bx + wx, y + wy, 2, 2, k % 3 ? "#ffd447" : "#4ff3ff"); });
    if (skin === "garage") for (let i = 0; i < 16; i++) { const rx = (i * 23 + Math.floor(t / 20)) % w, ry = (i * 41 + Math.floor(t / 9)) % h; px(g, x + rx, y + ry, 1, 3, "rgba(160,190,255,.35)"); }
  }
  g.restore();
  px(g, x + w / 2 - 1, y, 2, h, "#3d4160"); px(g, x, y + h / 2 - 1, w, 2, "#3d4160");
}
/* Sala completa. st = estado del servidor. devuelve zonas tocables. */
export class Room {
  constructor(cv) { this.cv = cv; this.low = document.createElement("canvas"); this.low.width = W; this.low.height = H; this.g = this.low.getContext("2d"); this.parts = []; this.zones = []; this.t0 = performance.now(); this.sel = null; this.seed = 7; }
  burst(n = 18) { for (let i = 0; i < n; i++) this.parts.push({ x: 60 + Math.random() * 240, y: 110 + Math.random() * 60, vx: (Math.random() - 0.5) * 0.8, vy: -0.6 - Math.random() * 1.2, l: 60 + Math.random() * 40 }); }
  draw(st, spots) {
    const g = this.g, t = performance.now() - this.t0, fr = Math.floor(t / 180);
    const inv = st ? st.inv : { racks: [], miners: [], placed_decor: {}, skin: "garage" };
    const sk = SK[inv.skin] || SK.garage;
    px(g, 0, 0, W, 128, sk.wall);
    for (let yy = 8; yy < 128; yy += 10) for (let xx = ((yy / 10) % 2) * 10; xx < W; xx += 20) px(g, xx, yy, 19, 9, sk.wall2);
    if (inv.skin === "lab") for (let xx = 0; xx < W; xx += 24) px(g, xx, 0, 1, 128, "rgba(109,255,142,.12)");
    px(g, 0, 0, W, 6, "#07031a"); g.globalAlpha = 0.75 + 0.25 * Math.sin(t / 500); px(g, 20, 3, W - 40, 2, sk.glow); g.globalAlpha = 1;
    g.save(); g.translate(0, 24);
    drawWindow(g, inv.skin, t, fr, this.seed);
    px(g, 76, 68, 46, 3, "#3d4160"); px(g, 80, 71, 2, 4, "#2d3048"); px(g, 116, 71, 2, 4, "#2d3048");
    g.restore();
    // piso
    px(g, 0, 126, W, 3, sk.trim); g.globalAlpha = 0.35; px(g, 0, 125, W, 1, sk.trim); g.globalAlpha = 1;
    px(g, 0, 129, W, 71, sk.floor);
    for (let i = 0; i < 6; i++) px(g, 0, 132 + i * i * 2.2, W, 1, sk.floor2);
    for (let i = -8; i <= 8; i++) { g.strokeStyle = sk.floor2; g.lineWidth = 1; g.beginPath(); g.moveTo(W / 2 + i * 16, 129); g.lineTo(W / 2 + i * 44, 200); g.stroke(); }
    const pd = inv.placed_decor || {};
    g.save(); g.translate(0, 24); ["wall_l", "wall_r", "desk"].forEach((s) => pd[s] && drawDecor(g, pd[s], s, t, fr)); g.restore();
    // racks
    const byU = {}; (inv.miners || []).forEach((m) => (byU[m.u] = m.m));
    const on = (inv.racks || []).filter((r) => r.on), n = spots || Math.max(3, on.length);
    const total = n * 39 + (n - 1) * 4, x0 = Math.round((W - total) / 2), yb = 186;
    this.zones = [];
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 43, r = on[i];
      if (r) {
        const z = drawRack(g, r, x, yb, byU, fr, t);
        if (this.sel === r.u) { g.strokeStyle = "#ffd447"; g.lineWidth = 1; g.strokeRect(z.x - 1.5, z.y - 1.5, z.w + 3, z.h + 1); }
        this.zones.push({ kind: "rack", u: r.u, x: z.x, y: z.y, w: z.w, h: z.h });
        if (Math.random() < 0.012 * r.s.filter((u) => u != null).length) this.parts.push({ x: x + 6 + Math.random() * 27, y: z.y, vx: (Math.random() - 0.5) * 0.3, vy: -0.4 - Math.random() * 0.4, l: 50 });
      } else {
        g.globalAlpha = 0.35 + 0.15 * Math.sin(t / 400 + i); g.strokeStyle = "#a9a4d8"; g.setLineDash([2, 2]); g.strokeRect(x + 0.5, yb - 35.5, 38, 35); g.setLineDash([]);
        px(g, x + 18, yb - 22, 3, 9, "#a9a4d8"); px(g, x + 15, yb - 19, 9, 3, "#a9a4d8"); g.globalAlpha = 1;
        this.zones.push({ kind: "spot", i, x, y: yb - 36, w: 39, h: 36 });
      }
    }
    ["floor_l", "floor_r"].forEach((s) => pd[s] && drawDecor(g, pd[s], s, t, fr));
    // partículas (monedas JC)
    this.parts = this.parts.filter((p) => (p.l -= 1) > 0);
    for (const p of this.parts) { p.x += p.vx; p.y += p.vy; const s = p.l % 20 < 10 ? 3 : 2; g.globalAlpha = Math.min(1, p.l / 25); px(g, p.x, p.y, s, 3, "#ffc83a"); px(g, p.x + (s > 2 ? 1 : 0), p.y + 1, 1, 1, "#fff3b0"); }
    g.globalAlpha = 1;
    // viñeta
    const vg = g.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 220); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // a pantalla
    const cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(cv.clientWidth * dpr), ch = Math.round(cv.clientHeight * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const c = cv.getContext("2d"); c.imageSmoothingEnabled = false;
    // cámara: acerca la sala cuando hay pocos racks (en celular los racks se ven grandes)
    const vw = Math.min(W, Math.max(260, total + 84, 168 * cw / Math.max(1, ch))), vh = Math.min(H, vw * ch / Math.max(1, cw));
    const vx = (W - vw) / 2, vy = Math.max(0, Math.min(H - vh, 196 - vh));
    this.cam = this.cam || { vw, vx, vy }; const k = 0.12; this.cam.vw += (vw - this.cam.vw) * k; this.cam.vx += (vx - this.cam.vx) * k; this.cam.vy += (vy - this.cam.vy) * k;
    const cvw = this.cam.vw, cvh = Math.min(H, cvw * ch / Math.max(1, cw)), sc = cw / cvw;
    this.view = { ox: -this.cam.vx * sc, oy: -this.cam.vy * sc, sc, dpr };
    c.fillStyle = "#07031a"; c.fillRect(0, 0, cw, ch); c.drawImage(this.low, this.cam.vx, this.cam.vy, cvw, cvh, 0, 0, cw, cvh * sc);
  }
  hit(clientX, clientY) {
    const r = this.cv.getBoundingClientRect(), v = this.view; if (!v) return null;
    const x = ((clientX - r.left) * v.dpr - v.ox) / v.sc, y = ((clientY - r.top) * v.dpr - v.oy) / v.sc;
    return this.zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) || null;
  }
}
/* Íconos para la tienda (racks, decor, salas) */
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
export function skinIcon(id) {
  const k = "s:" + id; if (iconCache[k]) return iconCache[k];
  const rm = new Room(document.createElement("canvas")); const st = { inv: { skin: id, racks: [], miners: [], placed_decor: {} } };
  rm.cv.style.width = "0"; const g = rm.g; rm.draw(st, 3);
  const c = document.createElement("canvas"); c.width = 120; c.height = 67; c.getContext("2d").drawImage(rm.low, 60, 6, 240, 134, 0, 0, 120, 67);
  return (iconCache[k] = c.toDataURL());
}
