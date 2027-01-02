/* BLOCK BARONS — 3 minijuegos arcade originales (canvas 360×640 lógico, táctil + teclado):
   overclock (reflejos/tiempo), stack (apilar bloques), memory (memoria de pares). Devuelven el puntaje; el servidor lo recorta. */
import { drawMiner, MP } from "./room.js?v=3";
import { sfx, vibrate } from "./audio.js";
const LW = 360, LH = 640;
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const rnd = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

class Base {
  constructor(cv, hooks, seed) { this.cv = cv; this.h = hooks; this.r = rnd(seed || 1); this.score = 0; this.done = false; this.started = false; this.pops = []; this.sparks = []; this.shake = 0; this.t = 0; }
  fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(innerWidth * dpr), ch = Math.round(innerHeight * dpr);
    if (this.cv.width !== cw || this.cv.height !== ch) { this.cv.width = cw; this.cv.height = ch; }
    const sc = Math.min(cw / LW, ch / LH); this.sc = sc; this.ox = (cw - LW * sc) / 2; this.oy = (ch - LH * sc) / 2;
  }
  run() {
    return new Promise((res) => {
      this.res = res; const g = this.cv.getContext("2d"); this.g = g;
      this.onDown = (e) => { if (e.target.closest && e.target.closest(".btn")) return; e.preventDefault(); this.input(this.toLocal(e)); };
      this.onKey = (e) => { if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); this.input(null); } };
      this.cv.parentElement.addEventListener("pointerdown", this.onDown); addEventListener("keydown", this.onKey);
      let last = performance.now();
      const loop = (now) => {
        if (this.stopped) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now; this.t += dt;
        this.fit(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.fillStyle = "#07031a"; g.fillRect(0, 0, this.cv.width, this.cv.height);
        if (this.ox > 24) this.frame(g);   // PC/tablet horizontal: marco neón alrededor del área de juego
        const sh = this.shake > 0 ? (this.shake -= dt, (Math.random() - 0.5) * 8) : 0;
        g.setTransform(this.sc, 0, 0, this.sc, this.ox + sh * this.sc, this.oy); g.save(); g.beginPath(); g.rect(0, 0, LW, LH); g.clip();
        if (this.started && !this.done) this.update(dt); this.render(g, dt); this.fx(g, dt);
        if (!this.started) this.intro(g);
        g.restore(); requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
  }
  frame(g) {
    const cw = this.cv.width, ch = this.cv.height, x0 = this.ox, x1 = this.ox + LW * this.sc, c = this.color || "#4ff3ff";
    const rg = g.createRadialGradient(cw / 2, ch / 2, LW * this.sc * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    rg.addColorStop(0, c + "33"); rg.addColorStop(0.45, "rgba(122,60,255,.12)"); rg.addColorStop(1, "rgba(7,3,26,0)"); g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
    g.fillStyle = "rgba(255,255,255,.035)"; const step = Math.max(24, Math.round(this.sc * 24));
    for (let x = x0 % step; x < cw; x += step) if (x < x0 - 4 || x > x1 + 4) g.fillRect(Math.round(x), 0, 1, ch);
    for (let y = 0; y < ch; y += step) { g.fillRect(0, y, Math.max(0, x0 - 4), 1); g.fillRect(x1 + 4, y, cw, 1); }
    g.shadowColor = c; g.shadowBlur = 18; g.fillStyle = c; g.fillRect(Math.round(x0) - 3, this.oy, 3, LH * this.sc); g.fillRect(Math.round(x1), this.oy, 3, LH * this.sc); g.shadowBlur = 0;
  }
  toLocal(e) { const r = this.cv.getBoundingClientRect(), d = this.cv.width / r.width; return { x: ((e.clientX - r.left) * d - this.ox) / this.sc, y: ((e.clientY - r.top) * d - this.oy) / this.sc }; }
  input(p) { if (!this.started) { this.started = true; sfx.click(); this.begin && this.begin(); return; } if (!this.done) this.tap(p); }
  intro(g) {
    g.fillStyle = "rgba(7,3,26,.72)"; g.fillRect(0, 0, LW, LH);
    g.textAlign = "center"; g.fillStyle = this.color; g.font = "900 34px system-ui"; g.shadowColor = this.color; g.shadowBlur = 16; g.fillText(this.title, LW / 2, 250); g.shadowBlur = 0;
    g.fillStyle = "#e8e6ff"; g.font = "600 16px system-ui"; this.wrap(g, this.desc, LW / 2, 290, 300, 22);
    g.globalAlpha = 0.6 + 0.4 * Math.sin(this.t * 5); g.fillStyle = "#ffd447"; g.font = "900 20px system-ui"; g.fillText(this.startTxt, LW / 2, 420); g.globalAlpha = 1;
  }
  wrap(g, s, x, y, w, lh) { let line = ""; for (const word of s.split(" ")) { const tst = line ? line + " " + word : word; if (g.measureText(tst).width > w) { g.fillText(line, x, y); y += lh; line = word; } else line = tst; } g.fillText(line, x, y); }
  pop(txt, x, y, c = "#ffd447", size = 22) { this.pops.push({ txt, x, y, c, size, l: 1 }); }
  spark(x, y, c, n = 14) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 60 + Math.random() * 180; this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, l: 0.5 + Math.random() * 0.4 }); } }
  fx(g, dt) {
    this.sparks = this.sparks.filter((s) => (s.l -= dt) > 0); for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 300 * dt; g.globalAlpha = Math.min(1, s.l * 2); px(g, s.x, s.y, 3, 3, s.c); }
    g.globalAlpha = 1; g.textAlign = "center";
    this.pops = this.pops.filter((p) => (p.l -= dt * 0.9) > 0);
    for (const p of this.pops) { g.globalAlpha = Math.min(1, p.l * 2); g.fillStyle = p.c; g.font = `900 ${p.size}px system-ui`; g.shadowColor = p.c; g.shadowBlur = 12; g.fillText(p.txt, p.x, p.y - (1 - p.l) * 50); }
    g.shadowBlur = 0; g.globalAlpha = 1;
  }
  setScore(s) { this.score = s; this.h.onScore && this.h.onScore(s); }
  end() { if (this.done) return; this.done = true; setTimeout(() => this.finish(), 900); }
  finish() { this.stop(); this.res({ score: this.score }); }
  stop() { this.stopped = true; this.cv.parentElement.removeEventListener("pointerdown", this.onDown); removeEventListener("keydown", this.onKey); }
  quit() { this.stop(); this.res({ score: this.score, quit: true }); }
  bg(g, c1, c2) { const gr = g.createLinearGradient(0, 0, 0, LH); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, LW, LH);
    g.fillStyle = "rgba(255,255,255,.04)"; for (let y = 0; y < LH; y += 4) g.fillRect(0, y, LW, 1); }
}

/* ---------------- 1. OVERCLOCK ---------------- */
export class Overclock extends Base {
  constructor(cv, hooks, seed, T) { super(cv, hooks, seed); this.title = T.name; this.desc = T.desc; this.startTxt = T.start; this.color = "#6dff8e"; this.T = T; }
  begin() { this.p = 0.05; this.dir = 1; this.speed = 0.55; this.w = 0.28; this.c = 0.6; this.lives = 3; this.heat = 0; this.h.onInfo(this.T.lives.replace("{n}", this.lives)); }
  update(dt) { this.p += this.dir * this.speed * dt; if (this.p > 1) { this.p = 1; this.dir = -1; } if (this.p < 0) { this.p = 0; this.dir = 1; } this.heat = Math.max(0, this.heat - dt * 0.3); }
  tap() {
    const d = Math.abs(this.p - this.c);
    if (d <= this.w / 2) {
      const perfect = d < this.w * 0.14; this.setScore(this.score + (perfect ? 2 : 1)); this.heat = Math.min(1, this.heat + 0.35);
      if (perfect) { sfx.perfect(); this.pop(this.T.perfect, 180, 400, "#ffd447", 30); this.spark(40 + this.p * 280, 470, "#ffd447", 22); vibrate(20); }
      else { sfx.hit(); this.pop("+1", 40 + this.p * 280, 430, "#6dff8e"); this.spark(40 + this.p * 280, 470, "#6dff8e"); }
      this.w = Math.max(0.07, this.w * 0.93); this.speed = Math.min(2.7, this.speed * 1.065);
      this.c = this.w / 2 + this.r() * (1 - this.w); if (this.r() < 0.5) this.dir *= -1;
    } else {
      this.lives--; sfx.miss(); vibrate(60); this.shake = 0.3; this.pop(this.T.miss, 180, 400, "#ff5a78", 28); this.h.onInfo(this.T.lives.replace("{n}", Math.max(0, this.lives)));
      if (this.lives <= 0) { sfx.over(); this.end(); }
    }
  }
  render(g) {
    this.bg(g, "#0a1a12", "#07031a");
    const hot = this.heat || 0, s = this.score, ghz = (3.2 + s * 0.15).toFixed(2);
    // chip
    const cx = 180, cy = 230, R = 92;
    for (let i = 0; i < 9; i++) { px(g, cx - R + 14 + i * 20, cy - R - 14, 6, 14, "#c9a23a"); px(g, cx - R + 14 + i * 20, cy + R, 6, 14, "#c9a23a"); px(g, cx - R - 14, cy - R + 14 + i * 20, 14, 6, "#c9a23a"); px(g, cx + R, cy - R + 14 + i * 20, 14, 6, "#c9a23a"); }
    px(g, cx - R, cy - R, R * 2, R * 2, "#1c2a22"); px(g, cx - R + 6, cy - R + 6, R * 2 - 12, R * 2 - 12, "#24382d");
    const glow = `rgba(${Math.round(80 + 175 * hot)},${Math.round(255 - 160 * hot)},${Math.round(140 - 100 * hot)},1)`;
    g.shadowColor = glow; g.shadowBlur = 20 + hot * 30; px(g, cx - 44, cy - 44, 88, 88, glow); g.shadowBlur = 0;
    px(g, cx - 38, cy - 38, 76, 76, "#0a1a12"); g.fillStyle = glow; g.font = "900 30px monospace"; g.textAlign = "center"; g.fillText("JC", cx, cy - 2);
    g.font = "700 13px monospace"; g.fillText(ghz + " GHz", cx, cy + 22);
    for (let i = 0; i < 4; i++) { const a = this.t * (4 + s * 0.3) + i * 1.57; px(g, cx + Math.cos(a) * 60 - 2, cy + Math.sin(a) * 60 - 2, 4, 4, glow); }
    // barra
    const bx = 30, by = 450, bw = 300, bh = 40;
    px(g, bx - 4, by - 4, bw + 8, bh + 8, "#07031a"); px(g, bx, by, bw, bh, "#1a1434");
    for (let i = 0; i <= 20; i++) px(g, bx + i * 15, by + bh - (i % 5 ? 8 : 14), 1, i % 5 ? 8 : 14, "#3d4160");
    if (this.started) {
      const zx = bx + (this.c - this.w / 2) * bw, zw = this.w * bw;
      px(g, zx, by, zw, bh, "rgba(109,255,142,.35)"); px(g, zx, by, 2, bh, "#6dff8e"); px(g, zx + zw - 2, by, 2, bh, "#6dff8e");
      px(g, bx + (this.c - this.w * 0.14) * bw, by, this.w * 0.28 * bw, bh, "rgba(255,212,71,.55)");
      const nx = bx + this.p * bw; g.shadowColor = "#fff"; g.shadowBlur = 10; px(g, nx - 2, by - 14, 4, bh + 28, "#ffffff"); g.shadowBlur = 0;
      g.fillStyle = "#fff"; g.beginPath(); g.moveTo(nx - 9, by - 20); g.lineTo(nx + 9, by - 20); g.lineTo(nx, by - 10); g.fill();
    }
    g.fillStyle = "#a9a4d8"; g.font = "700 14px system-ui"; g.textAlign = "center"; g.fillText("TAP / SPACE", 180, 530);
    // temperatura
    px(g, 30, 570, 300, 10, "#1a1434"); const tg = g.createLinearGradient(30, 0, 330, 0); tg.addColorStop(0, "#4ff3ff"); tg.addColorStop(0.6, "#ffd447"); tg.addColorStop(1, "#ff5a78"); g.fillStyle = tg; g.fillRect(30, 570, 300 * Math.min(1, 0.15 + hot * 0.85), 10);
  }
}

/* ---------------- 2. TORRE DE BLOQUES ---------------- */
export class Stack extends Base {
  constructor(cv, hooks, seed, T) { super(cv, hooks, seed); this.title = T.name; this.desc = T.desc; this.startTxt = T.start; this.color = "#4ff3ff"; this.T = T; this.begin0(); }
  begin0() { this.bh = 24; this.blocks = [{ x: 80, w: 200 }]; this.cur = null; this.fall = []; this.cam = 0; this.camT = 0; }
  begin() { this.spawn(); }
  spawn() { const last = this.blocks[this.blocks.length - 1], n = this.blocks.length; const sp = Math.min(330, 120 + n * 9); this.cur = { x: this.r() < 0.5 ? -last.w : LW, w: last.w, v: sp * (this.r() < 0.5 ? 1 : -1) }; if (this.cur.x < 0) this.cur.v = Math.abs(this.cur.v); else this.cur.v = -Math.abs(this.cur.v); }
  yOf(i) { return 590 - i * this.bh; }
  update(dt) {
    const c = this.cur; if (c) { c.x += c.v * dt; if (c.x > LW - c.w * 0.2 && c.v > 0) c.v = -c.v; if (c.x < -c.w * 0.8 && c.v < 0) c.v = -c.v; }
    this.fall = this.fall.filter((f) => (f.y += (f.vy += 900 * dt) * dt) < LH + 400);
    const target = Math.max(0, (this.blocks.length - 14) * this.bh); this.cam += (target - this.cam) * Math.min(1, dt * 6);
  }
  tap() {
    const c = this.cur, last = this.blocks[this.blocks.length - 1]; if (!c) return;
    const y = this.yOf(this.blocks.length); let dx = c.x - last.x;
    if (Math.abs(dx) < 5) { dx = 0; c.x = last.x; }
    const left = Math.max(c.x, last.x), right = Math.min(c.x + c.w, last.x + last.w), ov = right - left;
    if (ov <= 0) { this.fall.push({ x: c.x, w: c.w, y, vy: 0, i: this.blocks.length }); this.cur = null; sfx.over(); vibrate(80); this.shake = 0.35; this.end(); return; }
    if (dx === 0) { sfx.perfect(); this.pop(this.T.perfect, 180, y - this.cam * 0 - 40 + this.cam, "#ffd447", 26); this.spark(c.x + c.w / 2, y + this.cam, "#ffd447", 18); vibrate(15);
      this.perf = (this.perf || 0) + 1; let w = c.w; if (this.perf >= 3 && w < 200) { w = Math.min(200, w + 10); this.perf = 0; }
      this.blocks.push({ x: c.x - (w - c.w) / 2, w }); }
    else { this.perf = 0; sfx.drop(); const cut = c.w - ov; this.fall.push({ x: dx > 0 ? right : c.x, w: cut, y, vy: 0, i: this.blocks.length }); this.blocks.push({ x: left, w: ov }); }
    this.setScore(this.blocks.length - 1); this.spawn();
  }
  col(i) { return `hsl(${(190 + i * 11) % 360},90%,${58 - (i % 2) * 6}%)`; }
  blk(g, x, y, w, i) {
    const c = this.col(i); px(g, x, y, w, this.bh, "#07031a"); px(g, x + 1, y + 1, w - 2, this.bh - 2, c); px(g, x + 1, y + 1, w - 2, 3, "rgba(255,255,255,.45)"); px(g, x + 1, y + this.bh - 4, w - 2, 3, "rgba(0,0,0,.3)");
    for (let k = 8; k < w - 8; k += 12) px(g, x + k, y + 10, 4, 3, (k + i) % 24 < 12 ? "#0a0618" : "#ffffffaa");
  }
  render(g) {
    const h = this.blocks.length; const sky = Math.min(1, h / 40);
    this.bg(g, `hsl(${250 - sky * 60},60%,${10 + sky * 6}%)`, "#07031a");
    for (let i = 0; i < 50; i++) px(g, (i * 71) % LW, ((i * 137) + this.cam * 0.3) % LH, 2, 2, i % 5 ? "#3d4160" : "#a9a4d8");
    g.save(); g.translate(0, this.cam);
    px(g, 60, 614, 240, 30, "#1a1434"); px(g, 60, 614, 240, 3, "#ff4fd8");
    this.blocks.forEach((b, i) => this.blk(g, b.x, this.yOf(i), b.w, i));
    if (this.cur && this.started) { this.blk(g, this.cur.x, this.yOf(h), this.cur.w, h); g.globalAlpha = 0.25; px(g, this.cur.x, this.yOf(h) + this.bh, this.cur.w, 2, "#fff"); g.globalAlpha = 1; }
    this.fall.forEach((f) => this.blk(g, f.x, f.y, f.w, f.i));
    g.restore();
    g.fillStyle = "rgba(255,255,255,.75)"; g.font = "900 64px system-ui"; g.textAlign = "center"; g.globalAlpha = 0.18; g.fillText(String(this.score), 180, 140); g.globalAlpha = 1;
  }
}

/* ---------------- 3. MEMORIA DE CHIPS ---------------- */
export class Memory extends Base {
  constructor(cv, hooks, seed, T) { super(cv, hooks, seed); this.title = T.name; this.desc = T.desc; this.startTxt = T.start; this.color = "#ff4fd8"; this.T = T; this.round = 0; this.time = 60; this.combo = 0; this.cards = []; this.open = []; this.lock = 0; }
  begin() { this.deal(); }
  deal() {
    const grids = [[3, 4], [4, 4], [4, 5]], [cols, rows] = grids[Math.min(this.round, 2)], pairs = cols * rows / 2;
    const ids = Object.keys(MP).sort(() => this.r() - 0.5).slice(0, pairs), deck = [...ids, ...ids];
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const cw = Math.min(78, 320 / cols - 8), ch = cw * 1.15, gx = (LW - cols * (cw + 8) + 8) / 2, gy = 120 + (440 - rows * (ch + 8)) / 2;
    this.cards = deck.map((id, i) => ({ id, x: gx + (i % cols) * (cw + 8), y: gy + Math.floor(i / cols) * (ch + 8), w: cw, h: ch, f: 0, up: false, done: false, d: i * 0.03 }));
    this.open = []; this.dealt = this.t;
  }
  update(dt) {
    this.time -= dt; this.h.onInfo(this.T.time.replace("{s}", Math.max(0, Math.ceil(this.time))));
    if (this.time <= 0) { this.time = 0; sfx.over(); this.end(); return; }
    for (const c of this.cards) c.f += ((c.up || c.done ? 1 : 0) - c.f) * Math.min(1, dt * 14);
    if (this.lock > 0 && (this.lock -= dt) <= 0) { this.open.forEach((c) => (c.up = false)); this.open = []; }
  }
  tap(p) {
    if (!p || this.lock > 0) return;
    const c = this.cards.find((k) => !k.done && !k.up && p.x >= k.x && p.x <= k.x + k.w && p.y >= k.y && p.y <= k.y + k.h); if (!c) return;
    c.up = true; this.open.push(c); sfx.flip();
    if (this.open.length === 2) {
      const [a, b] = this.open;
      if (a.id === b.id) { a.done = b.done = true; this.open = []; this.combo++; const add = 10 + (this.combo - 1) * 2; this.setScore(this.score + add); sfx.match(); this.pop("+" + add, (a.x + b.x) / 2 + a.w / 2, Math.min(a.y, b.y), "#ff4fd8"); this.spark(b.x + b.w / 2, b.y + b.h / 2, "#ff4fd8");
        if (this.cards.every((k) => k.done)) { const bonus = Math.ceil(this.time / 4); this.setScore(this.score + bonus); sfx.win(); this.pop(this.T.perfect, 180, 100, "#ffd447", 30); this.round++;
          if (this.round >= 3) { this.end(); } else { this.time += 12; setTimeout(() => this.deal(), 700); } } }
      else { this.combo = 0; this.lock = 0.6; }
    }
  }
  render(g) {
    this.bg(g, "#240a33", "#07031a");
    for (let i = 0; i < 12; i++) { g.globalAlpha = 0.12; px(g, (i * 97 + this.t * 20) % LW, (i * 53) % LH, 40, 2, "#ff4fd8"); } g.globalAlpha = 1;
    for (const c of this.cards) {
      const k = Math.abs(Math.cos(c.f * Math.PI)), face = c.f > 0.5, w = c.w * Math.max(0.06, k), x = c.x + (c.w - w) / 2;
      const appear = Math.min(1, Math.max(0, (this.t - this.dealt - c.d) * 5)); if (appear <= 0) continue; g.globalAlpha = appear;
      px(g, x - 2, c.y - 2, w + 4, c.h + 4, "#07031a");
      if (face) { px(g, x, c.y, w, c.h, c.done ? "#2a1a50" : "#3a2470"); px(g, x, c.y, w, 3, "rgba(255,255,255,.3)");
        if (k > 0.3) { g.save(); const s = Math.min(w, c.w) / 22; g.translate(x + w / 2 - 8 * s, c.y + c.h / 2 - 6 * s); g.scale(s, s); drawMiner(g, c.id, 0, 0, Math.floor(this.t * 5), 1); g.restore(); }
        if (c.done) { g.strokeStyle = "#6dff8e"; g.lineWidth = 2; g.strokeRect(x + 1, c.y + 1, w - 2, c.h - 2); } }
      else { px(g, x, c.y, w, c.h, "#ff4fd8"); px(g, x + 3, c.y + 3, w - 6, c.h - 6, "#5a1a78"); for (let yy = c.y + 8; yy < c.y + c.h - 6; yy += 8) px(g, x + 6, yy, Math.max(0, w - 12), 2, "#7a2a9a");
        if (w > 30) { g.fillStyle = "#ffd447"; g.font = "900 18px monospace"; g.textAlign = "center"; g.fillText("JC", x + w / 2, c.y + c.h / 2 + 6); } }
      g.globalAlpha = 1;
    }
    g.fillStyle = "#a9a4d8"; g.font = "700 14px system-ui"; g.textAlign = "center"; g.fillText(`${this.round + 1} / 3`, 180, 610);
  }
}
export const GAMES = { overclock: Overclock, stack: Stack, memory: Memory };
/* Miniaturas para la lista del arcade */
export function thumb(id, cv) {
  const g = cv.getContext("2d"); cv.width = 96; cv.height = 96; g.imageSmoothingEnabled = false;
  if (id === "overclock") { px(g, 0, 0, 96, 96, "#0a1a12"); px(g, 28, 14, 40, 40, "#24382d"); px(g, 36, 22, 24, 24, "#6dff8e"); px(g, 40, 26, 16, 16, "#0a1a12"); for (let i = 0; i < 4; i++) { px(g, 30 + i * 10, 8, 4, 6, "#c9a23a"); px(g, 30 + i * 10, 54, 4, 6, "#c9a23a"); }
    px(g, 8, 68, 80, 14, "#1a1434"); px(g, 46, 68, 20, 14, "rgba(109,255,142,.5)"); px(g, 56, 62, 3, 26, "#fff"); }
  else if (id === "stack") { px(g, 0, 0, 96, 96, "#160a40"); for (let i = 0; i < 6; i++) { const w = 60 - i * 5, x = 18 + i * 2 + (i % 2) * 3; px(g, x, 84 - i * 12, w, 11, `hsl(${190 + i * 11},90%,58%)`); px(g, x, 84 - i * 12, w, 2, "rgba(255,255,255,.5)"); } px(g, 40, 6, 44, 11, "hsl(266,90%,58%)"); }
  else { px(g, 0, 0, 96, 96, "#240a33"); [[8, 10], [50, 10], [8, 52], [50, 52]].forEach(([x, y], i) => { px(g, x, y, 38, 36, i % 3 ? "#ff4fd8" : "#3a2470"); if (i % 3 === 0) drawMiner(g, i ? "turbo" : "volt", x + 11, y + 12, 1, 0); else px(g, x + 3, y + 3, 32, 30, "#5a1a78"); }); }
}
