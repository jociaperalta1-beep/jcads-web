/* NEON NOVA — motor del juego (canvas 2D, 60 fps, mundo lógico 540x960).
   Original de JC ADS Studio. Sin dependencias externas. */
import { W, H, WORLDS, worldOf, isBossLevel, WEAPONS, SUPPORTS, SKINS, ENEMIES, BOSSES, difficulty } from "./data.js";
import { sfx, playMusic } from "./audio.js";

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------------- Sprites pre-renderizados (glow barato) ---------------- */
const cache = new Map();
function glow(color, r) {
  const k = "g" + color + r;
  if (cache.has(k)) return cache.get(k);
  const c = document.createElement("canvas"); c.width = c.height = r * 2;
  const g = c.getContext("2d"), gr = g.createRadialGradient(r, r, 0, r, r, r);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.18, color); gr.addColorStop(0.45, color + "66"); gr.addColorStop(1, color + "00");
  g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); cache.set(k, c); return c;
}
function sprite(key, size, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"); g.translate(size / 2, size / 2); draw(g); cache.set(key, c); return c;
}
function neonPath(g, pts, stroke, fill, lw = 3, blur = 14) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.shadowColor = stroke; g.shadowBlur = blur; g.lineWidth = lw; g.strokeStyle = stroke; g.lineJoin = "round";
  if (fill) { g.fillStyle = fill; g.fill(); }
  g.stroke(); g.shadowBlur = 0;
}
const SHIP_SHAPES = [
  [[0, -34], [10, -10], [30, 14], [12, 12], [8, 24], [-8, 24], [-12, 12], [-30, 14], [-10, -10]],
  [[0, -36], [7, -6], [34, 20], [10, 10], [0, 26], [-10, 10], [-34, 20], [-7, -6]],
  [[0, -32], [14, -14], [26, 4], [34, 22], [12, 14], [0, 22], [-12, 14], [-34, 22], [-26, 4], [-14, -14]],
  [[0, -38], [6, -20], [22, -4], [30, 24], [8, 14], [0, 20], [-8, 14], [-30, 24], [-22, -4], [-6, -20]],
  [[0, -36], [12, -18], [20, -20], [32, 6], [20, 22], [8, 14], [0, 24], [-8, 14], [-20, 22], [-32, 6], [-20, -20], [-12, -18]],
];
function shipSprite(skin) {
  const s = SKINS[skin] || SKINS.nova;
  return sprite("ship" + skin, 110, (g) => {
    neonPath(g, SHIP_SHAPES[s.shape], s.c1, "rgba(10,16,40,.92)", 3, 18);
    g.beginPath(); g.moveTo(0, -20); g.lineTo(6, 0); g.lineTo(0, 8); g.lineTo(-6, 0); g.closePath();
    g.shadowColor = s.c2; g.shadowBlur = 16; g.fillStyle = s.c2; g.fill(); g.shadowBlur = 0;
    g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -8, 2.5, 0, TAU); g.fill();
  });
}
function poly(n, r, rot = 0) { const p = []; for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; }
function enemySprite(type, color, elite) {
  const key = "e" + type + color + (elite ? 1 : 0);
  const e = ENEMIES[type], r = e.r, size = Math.ceil(r * 2 + 40);
  return sprite(key, size, (g) => {
    const fill = "rgba(12,8,30,.88)";
    if (type === "dart") neonPath(g, [[0, r], [r * 0.8, -r * 0.7], [0, -r * 0.3], [-r * 0.8, -r * 0.7]], color, fill);
    else if (type === "weaver") { neonPath(g, poly(4, r, Math.PI / 4), color, fill); neonPath(g, poly(4, r * 0.45, 0), color, null, 2, 8); }
    else if (type === "gunner") { neonPath(g, poly(6, r, Math.PI / 6), color, fill); g.fillStyle = color; g.fillRect(-3, r * 0.2, 6, r * 0.9); }
    else if (type === "diver") neonPath(g, [[0, r * 1.2], [r * 0.6, -r * 0.2], [r, -r], [0, -r * 0.5], [-r, -r], [-r * 0.6, -r * 0.2]], color, fill);
    else if (type === "tank") { neonPath(g, poly(8, r, Math.PI / 8), color, fill, 4); neonPath(g, poly(8, r * 0.55, 0), color, null, 2, 10); }
    else if (type === "splitter") { neonPath(g, poly(3, r, Math.PI / 2), color, fill); neonPath(g, poly(3, r * 0.5, -Math.PI / 2), color, null, 2, 8); }
    else if (type === "mine") { neonPath(g, poly(10, r, 0).map(([x, y], i) => (i % 2 ? [x * 0.55, y * 0.55] : [x, y])), color, fill); }
    else if (type === "rock") neonPath(g, poly(9, r, 0).map(([x, y], i) => [x * (0.78 + ((i * 37) % 10) / 40), y * (0.78 + ((i * 53) % 10) / 40)]), color, "rgba(30,34,52,.95)", 2, 6);
    if (elite) { g.strokeStyle = "#fff"; g.globalAlpha = 0.5; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, r + 6, 0, TAU); g.stroke(); }
    g.fillStyle = "#fff"; g.globalAlpha = 0.9; g.beginPath(); g.arc(0, 0, Math.max(2, r * 0.14), 0, TAU); g.fill();
  });
}

/* ---------------- Juego ---------------- */
export class Game {
  constructor(canvas, hooks) {
    this.cv = canvas; this.g = canvas.getContext("2d", { alpha: false }); this.hooks = hooks;
    this.running = false; this.paused = false; this.settings = { shake: true, vibrate: true, quality: "high" };
    this.bgImgs = WORLDS.map((w) => { const i = new Image(); i.src = w.bg; return i; });
    this.stars = [0, 1, 2].map((l) => Array.from({ length: 50 + l * 30 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.6 + l * 0.7 + Math.random() })));
    this.keys = {}; this.pointer = null; this.mouse = null;
    this.resize(); this.bindInput();
    this.last = performance.now(); this.menuMode = true; this.menuT = 0;
    requestAnimationFrame((t) => this.frame(t));
  }
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.cv.clientWidth || window.innerWidth, h = this.cv.clientHeight || window.innerHeight;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.dpr = dpr; this.cw = w; this.ch = h;
    this.scale = Math.min(w / W, h / H); this.ox = (w - W * this.scale) / 2; this.oy = (h - H * this.scale) / 2;
    this.hooks && this.hooks.onResize && this.hooks.onResize({ x: this.ox, y: this.oy, w: W * this.scale, h: H * this.scale });
  }
  toWorld(cx, cy) { return { x: (cx - this.ox) / this.scale, y: (cy - this.oy) / this.scale }; }
  bindInput() {
    addEventListener("resize", () => this.resize());
    addEventListener("keydown", (e) => {
      this.keys[e.code] = true;
      if (!this.running) return;
      if ((e.code === "Space" || e.code === "KeyB") && !this.paused) { this.useBomb(); e.preventDefault(); }
      if (e.code === "Escape" || e.code === "KeyP") this.hooks.onPauseRequest?.();
    });
    addEventListener("keyup", (e) => { this.keys[e.code] = false; });
    const cv = this.cv;
    cv.addEventListener("pointerdown", (e) => {
      if (!this.running || this.paused) return;
      cv.setPointerCapture?.(e.pointerId);
      const now = performance.now();
      if (e.pointerType !== "mouse") {
        if (this.lastTap && now - this.lastTap < 280) this.useBomb();
        this.lastTap = now;
        this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      } else this.mouse = this.toWorld(e.clientX, e.clientY);
    });
    cv.addEventListener("pointermove", (e) => {
      if (!this.running || this.paused || !this.p) return;
      if (e.pointerType === "mouse") { this.mouse = this.toWorld(e.clientX, e.clientY); return; }
      if (!this.pointer || this.pointer.id !== e.pointerId) return;
      const k = 1.35 / this.scale;
      this.p.x = clamp(this.p.x + (e.clientX - this.pointer.x) * k, 20, W - 20);
      this.p.y = clamp(this.p.y + (e.clientY - this.pointer.y) * k, 60, H - 40);
      this.pointer.x = e.clientX; this.pointer.y = e.clientY;
    });
    const up = (e) => { if (this.pointer && this.pointer.id === e.pointerId) this.pointer = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("mouseleave", () => { this.mouse = null; });
  }

  /* ---------- Partida ---------- */
  start({ level, loadout, seed }) {
    this.level = level; this.endless = level === 0; this.rng = mulberry(seed || 1);
    this.world = this.endless ? WORLDS[0] : worldOf(level); this.diff = difficulty(level || 1);
    const a = loadout.armor || {};
    this.lo = loadout;
    const maxHp = 3 + (a.hull || 0);
    this.p = { x: W / 2, y: H - 150, hp: maxHp, maxHp, inv: 2, shield: (a.shield || 0) > 0 ? 4 + 2 * a.shield : 0,
      bombs: 1 + (a.bombs || 0), maxBombs: 1 + (a.bombs || 0), over: 0, fire: 0, sfire: 0, hole: 0, tilt: 0, trail: [] };
    this.magnet = 70 + 45 * (a.magnet || 0); this.shieldLen = 5 + 1.5 * (a.shield || 0);
    this.bullets = []; this.eb = []; this.enemies = []; this.parts = []; this.picks = []; this.texts = []; this.zaps = []; this.holes = []; this.warns = []; this.missiles = [];
    this.boss = null; this.t = 0; this.sectorT = 0; this.sectorLen = this.endless ? Infinity : 55 + 7 * level;
    this.nextWave = 1.2; this.waveN = 0; this.score = 0; this.coins = 0; this.kills = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0;
    this.hpLost = 0; this.shake = 0; this.flash = 0; this.hitStop = 0; this.state = "play"; this.doneT = 0; this.banner = null; this.revives = 0;
    this.nextBossT = 110; this.endlessBosses = 0; this.beams = []; this.bossQueued = false; this.rings = [];
    this.running = true; this.paused = false; this.menuMode = false;
    this.showBanner(this.endless ? "∞" : `${this.hooks.t("sector")} ${level}`, this.hooks.worldName(this.world), 2.2);
    playMusic(this.endless ? "w1" : "w" + this.world.id);
    this.hud(true);
  }
  stop() { this.running = false; this.menuMode = true; this.p = null; }
  setPaused(v) { this.paused = v; this.pointer = null; }
  showBanner(big, small, time) { this.banner = { big, small, t: time, max: time }; }
  revive() {
    const p = this.p; p.hp = p.maxHp; p.inv = 3; p.shield = Math.max(p.shield, 3); this.state = "play"; this.revives++;
    this.eb.length = 0; this.flash = 0.6; sfx.shield(); this.burst(p.x, p.y, "#5ff0ff", 60, 420); this.hud(true);
  }
  hud(force) { this.hooks.onHud?.(this, force); }

  /* ---------- Bucle ---------- */
  frame(t) {
    let dt = Math.max(0, Math.min(0.033, (t - this.last) / 1000)); this.last = t;
    if (this.running && !this.paused) {
      if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.15; }
      this.update(dt);
    } else if (this.menuMode) this.menuT += dt;
    this.draw(dt);
    requestAnimationFrame((tt) => this.frame(tt));
  }

  update(dt) {
    this.t += dt; const p = this.p;
    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    this.shake = Math.max(0, this.shake - dt * 30); this.flash = Math.max(0, this.flash - dt * 2);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.hud(); } }
    // jugador
    if (this.state === "play" || this.state === "clear") {
      let vx = 0, vy = 0; const k = this.keys;
      if (k.ArrowLeft || k.KeyA) vx -= 1; if (k.ArrowRight || k.KeyD) vx += 1;
      if (k.ArrowUp || k.KeyW) vy -= 1; if (k.ArrowDown || k.KeyS) vy += 1;
      const ox = p.x;
      if (vx || vy) { const l = Math.hypot(vx, vy); p.x += (vx / l) * 560 * dt; p.y += (vy / l) * 560 * dt; this.mouse = null; }
      else if (this.mouse) { p.x += (this.mouse.x - p.x) * Math.min(1, dt * 14); p.y += (this.mouse.y - p.y) * Math.min(1, dt * 14); }
      p.x = clamp(p.x, 20, W - 20); p.y = clamp(p.y, 60, H - 40);
      p.tilt += ((p.x - ox) / Math.max(dt, 1e-3) / 900 - p.tilt) * Math.min(1, dt * 10);
      p.inv = Math.max(0, p.inv - dt); p.shield = Math.max(0, p.shield - dt); p.over = Math.max(0, p.over - dt);
      p.trail.push({ x: p.x, y: p.y + 22 }); if (p.trail.length > 14) p.trail.shift();
      if (this.state === "play") this.fire(dt);
    }
    // director de oleadas
    if (this.state === "play") this.director(dt);
    if (this.boss) this.updateBoss(dt);
    this.updateEnemies(dt); this.updateBullets(dt); this.updatePicks(dt); this.updateFx(dt);
    if (this.state === "clear") {
      this.doneT -= dt;
      if (this.doneT <= 0) { this.state = "done"; this.running = false; this.hooks.onEnd?.(this.result(true)); }
    }
  }

  result(cleared) {
    const stars = !cleared ? 0 : this.hpLost === 0 ? 3 : this.hpLost <= 2 ? 2 : 1;
    return { cleared, level: this.level, score: Math.floor(this.score), coins: this.coins, kills: this.kills, stars, maxCombo: this.maxCombo, time: this.t, revives: this.revives };
  }

  /* ---------- Director ---------- */
  director(dt) {
    if (this.boss) return;
    if (this.endless) {
      this.diff = 1 + this.t / 38; const wi = Math.floor(this.t / 90) % 4;
      if (WORLDS[wi] !== this.world) { this.world = WORLDS[wi]; this.showBanner("∞", this.hooks.worldName(this.world), 2); playMusic("w" + this.world.id); }
      if (this.t > this.nextBossT && this.enemies.length < 3) { this.spawnBoss(["prism", "glacier", "magma", "void"][this.endlessBosses % 4], 0.45 + 0.35 * this.endlessBosses); this.endlessBosses++; this.nextBossT = this.t + 140; return; }
    } else {
      this.sectorT += dt;
      if (this.sectorT >= this.sectorLen) {
        if (this.enemies.length === 0 && !this.bossQueued) {
          this.bossQueued = true;
          if (isBossLevel(this.level)) this.spawnBoss(this.world.boss, 1 + (this.level - 3) * 0.08);
          else this.spawnFinale();
        }
        return;
      }
    }
    this.nextWave -= dt;
    if (this.nextWave <= 0 || (this.enemies.length === 0 && this.nextWave < 1.6)) { this.spawnWave(); }
  }
  pickWave() {
    const L = this.endless ? Math.min(12, 1 + this.t / 30) : this.level, r = this.rng();
    const pool = ["line", "vee", "weave"];
    if (L >= 1) pool.push("gunners");
    if (L >= 2) pool.push("divers", "split");
    if (L >= 3) pool.push("tank");
    if (L >= 4) pool.push("mines");
    if (this.world.id === 2 || L >= 7) pool.push("rocks");
    if (L >= 5) pool.push("divers", "gunners", "tank");
    return pool[Math.floor(r * pool.length)];
  }
  spawnWave() {
    this.waveN++; const kind = this.waveN <= 2 && !this.endless ? "line" : this.pickWave(); const R = this.rng;
    const L = this.endless ? this.diff : this.level, d = this.diff, elite = L >= 4 && R() < 0.12 + L * 0.01;
    const add = (type, x, y, o = {}) => this.addEnemy(type, x, y, { elite, ...o });
    const n = (base) => Math.round(base + Math.min(6, L * 0.5));
    let gap = 2.6;
    switch (kind) {
      case "line": { const c = n(4), sx = 60 + R() * (W - 120 - (c - 1) * 56); for (let i = 0; i < c; i++) add("dart", clamp(sx + i * 56, 30, W - 30), -30 - i * 18); gap = 2.2; break; }
      case "vee": { const c = n(5), cx = 120 + R() * (W - 240); for (let i = 0; i < c; i++) { const s = i - (c - 1) / 2; add("dart", cx + s * 44, -30 - Math.abs(s) * 46); } gap = 2.4; break; }
      case "weave": { const c = n(4), cx = 100 + R() * (W - 200); for (let i = 0; i < c; i++) add("weaver", cx, -30 - i * 60, { amp: 90 + R() * 60, ph: i * 0.6 }); gap = 3; break; }
      case "gunners": { const c = Math.min(4, 1 + Math.floor(L / 3) + (R() < 0.5 ? 1 : 0)); for (let i = 0; i < c; i++) add("gunner", (W / (c + 1)) * (i + 1), -40 - i * 30, { stopY: 140 + R() * 160 }); gap = 3.4; break; }
      case "divers": { const c = n(2); for (let i = 0; i < c; i++) add("diver", 40 + R() * (W - 80), -30, { delay: i * 0.45 }); gap = 2.6; break; }
      case "split": { const c = Math.min(4, 1 + Math.floor(L / 3)); for (let i = 0; i < c; i++) add("splitter", (W / (c + 1)) * (i + 1), -40 - i * 50); gap = 3.2; break; }
      case "tank": { add("tank", 100 + R() * (W - 200), -50); for (let i = 0; i < 2 + Math.floor(L / 4); i++) add("dart", 60 + R() * (W - 120), -80 - i * 40); gap = 4.5; break; }
      case "mines": { const c = n(3); for (let i = 0; i < c; i++) add("mine", 40 + R() * (W - 80), -30 - R() * 200); gap = 3; break; }
      case "rocks": { const c = n(3); for (let i = 0; i < c; i++) add("rock", 40 + R() * (W - 80), -40 - i * 90, { vx: rand(-40, 40) }); gap = 3.2; break; }
    }
    this.nextWave = gap / Math.min(1.9, 0.85 + d * 0.09);
  }
  spawnFinale() {
    // Evento especial de fin de sector: escuadrón élite
    this.showBanner(this.hooks.t("elite"), this.hooks.t("eliteSub"), 2.2); sfx.warn();
    const L = this.level;
    for (let i = 0; i < 3; i++) this.addEnemy("gunner", (W / 4) * (i + 1), -40 - i * 40, { elite: true, stopY: 160 + i * 50, hpMul: 2.2, finale: true });
    this.addEnemy("tank", W / 2, -140, { elite: true, hpMul: 1.6, finale: true });
    if (L >= 4) { this.addEnemy("splitter", 100, -200, { elite: true, finale: true }); this.addEnemy("splitter", W - 100, -200, { elite: true, finale: true }); }
    this.finaleLeft = this.enemies.filter((e) => e.finale).length;
  }
  addEnemy(type, x, y, o = {}) {
    const b = ENEMIES[type], d = this.diff, el = !!o.elite;
    const hp = b.hp * d * (el ? 2.2 : 1) * (o.hpMul || 1);
    const color = el ? "#ffffff" : b.color;
    const e = { type, x, y, vx: o.vx || 0, vy: b.speed * (0.85 + Math.min(0.5, d * 0.04)), hp, maxHp: hp, r: b.r * (el ? 1.15 : 1) * (o.small ? 0.65 : 1), t: 0, fire: 1 + Math.random(), color, elite: el,
      spr: enemySprite(type, el ? b.color : b.color, el), amp: o.amp || 0, ph: o.ph || 0, bx: x, stopY: o.stopY || 180, delay: o.delay || 0, state: 0, flash: 0,
      coin: Math.ceil(b.coin * (el ? 3 : 1) * (o.small ? 0.5 : 1)), score: b.score * (el ? 3 : 1), finale: !!o.finale, small: !!o.small, rot: 0 };
    this.enemies.push(e); return e;
  }

  /* ---------- Armas ---------- */
  fire(dt) {
    const p = this.p, lo = this.lo, w = lo.weapon, lv = Math.min(6, (lo.weaponLv || 1) + (p.over > 0 ? 1 : 0)), st = WEAPONS[w].stat(lv), rateMul = p.over > 0 ? 1.25 : 1;
    const col = WEAPONS[w].color;
    this.beams.length = 0;
    if (w === "laser" || w === "singularity") {
      const xs = w === "laser" ? [p.x] : [p.x - 14, p.x + 14];
      const dps = (w === "laser" ? st.dps : st.dps / 2) * rateMul;
      xs.forEach((bx) => { this.beams.push({ x: bx, y: p.y - 26, w: st.width, color: col }); this.beamDamage(bx, p.y - 26, st.width, dps * dt); });
      if (w === "singularity") { p.hole -= dt; if (p.hole <= 0) { p.hole = st.hole; this.holes.push({ x: p.x, y: p.y - 40, vy: -240, life: 2.4, dmg: st.holeDmg, r: 0 }); sfx.shoot("plasma"); } }
    } else {
      p.fire -= dt;
      if (p.fire <= 0) {
        p.fire += 1 / (st.rate * rateMul); sfx.shoot(w);
        const B = (x, y, vx, vy, dmg, o = {}) => this.bullets.push({ x, y, vx, vy, dmg, r: o.r || 5, pierce: o.pierce || 1, kind: o.kind || w, color: o.color || col, life: 1.6, hit: o.pierce > 1 ? new Set() : null, splash: o.splash || 0, len: o.len || 18 });
        if (w === "blaster") { B(p.x - 11, p.y - 16, 0, -980, st.dmg); B(p.x + 11, p.y - 16, 0, -980, st.dmg); if (lv >= 3) B(p.x, p.y - 30, 0, -1050, st.dmg * 0.9); if (lv >= 5) { B(p.x - 20, p.y - 6, -120, -940, st.dmg * 0.7); B(p.x + 20, p.y - 6, 120, -940, st.dmg * 0.7); } }
        else if (w === "spread") { const n = st.n, sp = 0.13; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * sp; B(p.x, p.y - 24, Math.cos(a) * 860, Math.sin(a) * 860, st.dmg, { r: 6 }); } }
        else if (w === "plasma") { B(p.x, p.y - 30, 0, -640, st.dmg, { r: 11, pierce: st.pierce, splash: st.splash }); if (lv >= 4) { B(p.x - 18, p.y - 20, -60, -600, st.dmg * 0.6, { r: 8, pierce: 2, splash: st.splash * 0.6 }); B(p.x + 18, p.y - 20, 60, -600, st.dmg * 0.6, { r: 8, pierce: 2, splash: st.splash * 0.6 }); } }
        else if (w === "lance") { B(p.x, p.y - 34, 0, -1400, st.dmg, { r: 5, pierce: 99, len: 46 }); if (lv >= 2) { B(p.x - 16, p.y - 20, -95, -1300, st.dmg * 0.55, { r: 4, pierce: 99, len: 34 }); B(p.x + 16, p.y - 20, 95, -1300, st.dmg * 0.55, { r: 4, pierce: 99, len: 34 }); } }
        else if (w === "storm") this.zap(st);
      }
    }
    // apoyo
    if (lo.support) {
      const s = SUPPORTS[lo.support].stat(lo.supportLv || 1);
      p.sfire -= dt;
      if (lo.support === "missiles" && p.sfire <= 0) {
        p.sfire += 1 / s.rate; const side = (this.t * 10) % 2 < 1 ? -1 : 1;
        this.missiles.push({ x: p.x + side * 18, y: p.y, vx: side * 160, vy: -140, dmg: s.dmg, life: 3, a: -Math.PI / 2 });
      }
      if (lo.support === "drones") {
        if (!p.drones) p.drones = 0; p.drones += dt * 2.6;
        if (p.sfire <= 0) { p.sfire += 1 / s.rate; for (let i = 0; i < s.n; i++) { const a = p.drones + (i / s.n) * TAU; this.bullets.push({ x: p.x + Math.cos(a) * 48, y: p.y + Math.sin(a) * 48, vx: 0, vy: -900, dmg: s.dmg, r: 4, pierce: 1, kind: "drone", color: SUPPORTS.drones.color, life: 1.4, hit: null, splash: 0, len: 12 }); } }
      }
    }
  }
  beamDamage(bx, by, w, dmg) {
    for (const e of this.enemies) if (e.y < by && e.y > -20 && Math.abs(e.x - bx) < w / 2 + e.r) this.damage(e, dmg, true);
    const b = this.boss;
    if (b && b.state !== "enter" && b.y < by && Math.abs(b.x - bx) < w / 2 + b.r) this.damageBoss(dmg, true);
  }
  zap(st) {
    const p = this.p; let from = { x: p.x, y: p.y - 24 }, hits = new Set(), range = 460;
    const targets = [...this.enemies]; if (this.boss && this.boss.state !== "enter") targets.push(this.boss);
    for (let i = 0; i < st.chain; i++) {
      let best = null, bd = range * range;
      for (const e of targets) { if (hits.has(e) || e.y < -10) continue; const d = dist2(from.x, from.y, e.x, e.y); if (d < bd && (i > 0 || e.y < p.y)) { bd = d; best = e; } }
      if (!best) break;
      hits.add(best); this.zaps.push({ x1: from.x, y1: from.y, x2: best.x, y2: best.y, t: 0.09 });
      if (best === this.boss) this.damageBoss(st.dmg); else this.damage(best, st.dmg);
      from = best; range = 210;
    }
    if (!hits.size) this.bullets.push({ x: p.x, y: p.y - 24, vx: 0, vy: -1000, dmg: st.dmg * 0.6, r: 5, pierce: 1, kind: "storm", color: WEAPONS.storm.color, life: 1.2, hit: null, splash: 0, len: 16 });
  }
  useBomb() {
    const p = this.p; if (!p || this.state !== "play" || p.bombs <= 0) return;
    p.bombs--; sfx.bomb(); this.flash = 1; this.shake = 26; this.vibrate(120);
    this.eb.forEach((b) => this.spark(b.x, b.y, b.color, 2));
    this.eb.length = 0;
    for (const e of [...this.enemies]) this.damage(e, 400 + 120 * this.diff);
    if (this.boss && this.boss.state !== "enter") this.damageBoss(this.boss.maxHp * 0.06);
    this.rings = (this.rings || []).concat([{ x: p.x, y: p.y, r: 10, life: 0.7 }]);
    this.hud(true);
  }

  /* ---------- Daño / muertes ---------- */
  damage(e, dmg, quiet) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 0.08;
    if (!quiet) { sfx.hit(); this.spark(e.x + rand(-6, 6), e.y + rand(-6, 6), e.color, 2); }
    else if (Math.random() < 0.25) this.spark(e.x + rand(-8, 8), e.y + e.r * 0.6, e.color, 1);
    if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    e.dead = true; this.enemies.splice(this.enemies.indexOf(e), 1);
    this.kills++; this.combo++; this.comboT = 2.2; this.maxCombo = Math.max(this.maxCombo, this.combo);
    const mult = this.mult(); this.score += e.score * mult;
    if (this.combo % 10 === 0) { sfx.combo(this.combo / 10); this.texts.push({ x: e.x, y: e.y - 20, s: `x${mult} COMBO`, c: "#ffd84d", t: 1, big: true }); }
    const big = e.type === "tank" || e.elite;
    sfx.explode(big); this.burst(e.x, e.y, e.color, big ? 46 : 20, big ? 380 : 260);
    if (big) { this.shake = Math.max(this.shake, 10); this.hitStop = 0.04; this.rings = (this.rings || []).concat([{ x: e.x, y: e.y, r: 8, life: 0.45, c: e.color }]); }
    for (let i = 0; i < e.coin; i++) this.picks.push({ x: e.x + rand(-8, 8), y: e.y + rand(-8, 8), vx: rand(-120, 120), vy: rand(-160, 0), kind: "coin", t: 0 });
    const r = Math.random(), P = this.p;
    if ((big && Math.random() < 0.35) || r < 0.04) this.picks.push({ x: e.x, y: e.y, vx: 0, vy: 40, kind: "power", t: 0 });
    else if (r < 0.065) this.picks.push({ x: e.x, y: e.y, vx: 0, vy: 40, kind: "shield", t: 0 });
    else if (r < 0.08 && P.hp < P.maxHp) this.picks.push({ x: e.x, y: e.y, vx: 0, vy: 40, kind: "heal", t: 0 });
    else if (r < 0.092 && P.bombs < P.maxBombs) this.picks.push({ x: e.x, y: e.y, vx: 0, vy: 40, kind: "bomb", t: 0 });
    if (e.type === "splitter" && !e.small) for (let i = -1; i <= 1; i++) { const s = this.addEnemy("dart", e.x + i * 16, e.y, { small: true }); s.vx = i * 120; s.coin = 0; }
    if (e.type === "mine") this.ring(e.x, e.y, 10, 170, "#ff5a7a");
    if (e.finale && this.enemies.filter((x) => x.finale).length === 0) this.levelClear();
    this.hud();
  }
  mult() { return Math.min(8, 1 + Math.floor(this.combo / 10)); }
  hurt() {
    const p = this.p; if (p.inv > 0 || this.state !== "play") return;
    if (p.shield > 0) { p.shield = 0; p.inv = 0.8; sfx.shield(); this.burst(p.x, p.y, "#5ff0ff", 24, 300); return; }
    p.hp--; this.hpLost++; p.inv = 1.8; p.over = 0; this.combo = 0; this.shake = 20; this.flash = 0.5; sfx.hurt(); this.vibrate(80);
    this.burst(p.x, p.y, "#ff4f8b", 30, 340); this.hud(true);
    if (p.hp <= 0) {
      this.state = "dead"; this.burst(p.x, p.y, "#ffffff", 90, 520); sfx.explode(true); this.shake = 30;
      setTimeout(() => { if (this.state === "dead") this.hooks.onDeath?.(this); }, 900);
    }
  }
  levelClear() {
    if (this.state !== "play") return;
    this.state = "clear"; this.doneT = 2.6; this.eb.length = 0; sfx.clear();
    this.picks.forEach((k) => (k.vac = true));
    this.showBanner(this.hooks.t("clear"), "", 2.4); this.hud(true);
  }
  vibrate(ms) { if (this.settings.vibrate && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* nada */ } }

  /* ---------- Enemigos ---------- */
  updateEnemies(dt) {
    const p = this.p, bs = 170 + 12 * Math.min(14, this.endless ? this.diff : this.level);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]; e.t += dt; e.flash = Math.max(0, e.flash - dt);
      switch (e.type) {
        case "dart": e.y += e.vy * dt; e.x += e.vx * dt; if (e.t > 0.4 && this.level >= 3) e.x += clamp(p.x - e.x, -1, 1) * 40 * dt; break;
        case "weaver": e.y += e.vy * 0.8 * dt; e.x = clamp(e.bx + Math.sin(e.t * 2.4 + e.ph) * e.amp, 20, W - 20);
          e.fire -= dt; if (e.fire <= 0 && e.y > 40 && e.y < H * 0.6) { e.fire = 2.6 / Math.min(2, 0.8 + this.diff * 0.1); this.aim(e, bs, 0); } break;
        case "gunner":
          if (e.state === 0) { e.y += (e.stopY - e.y) * Math.min(1, dt * 2.2); if (Math.abs(e.y - e.stopY) < 4) { e.state = 1; e.st = 0; } }
          else if (e.state === 1) { e.st += dt; e.x += Math.sin(e.t * 1.2) * 30 * dt; e.fire -= dt; if (e.fire <= 0) { e.fire = 1.5 / Math.min(2.2, 0.8 + this.diff * 0.12); const n = this.level >= 6 || e.elite ? 5 : 3; for (let k = 0; k < n; k++) this.aim(e, bs, (k - (n - 1) / 2) * 0.2); } if (e.st > (e.finale ? 999 : 5)) e.state = 2; }
          else e.y += 160 * dt; break;
        case "diver":
          if (e.delay > 0) { e.delay -= dt; break; }
          if (e.state === 0) { e.y += (90 - e.y) * Math.min(1, dt * 4); if (e.t > 0.9 + e.delay) { e.state = 1; const a = Math.atan2(p.y - e.y, p.x - e.x); e.vx = Math.cos(a) * e.vy; e.vy2 = Math.sin(a) * e.vy; } }
          else { e.x += e.vx * dt; e.y += e.vy2 * dt; if (Math.random() < 0.6) this.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.25, max: 0.25, size: 10, color: e.color }); } break;
        case "tank": e.y += (e.y < 160 ? 90 : e.vy * 0.4) * dt; e.fire -= dt; if (e.fire <= 0 && e.y > 40) { e.fire = 2.4 / Math.min(1.8, 0.8 + this.diff * 0.08); this.ring(e.x, e.y, 10 + Math.floor(this.diff), bs * 0.85, e.color, e.t); } break;
        case "splitter": e.y += e.vy * 0.7 * dt; e.x += Math.sin(e.t * 1.5) * 50 * dt; break;
        case "mine": e.y += e.vy * dt; if (e.t > 5 && e.y > 60) this.damage(e, 1e9, true); break;
        case "rock": e.y += e.vy * dt; e.x += e.vx * dt; e.rot += dt * 0.8; if (e.x < 20 || e.x > W - 20) e.vx *= -1; break;
      }
      if (e.dead) continue;
      if (e.y > H + 60 || e.y < -400 || e.x < -80 || e.x > W + 80) { this.enemies.splice(i, 1); if (e.finale) this.levelClear(); continue; }
      if (p && this.state === "play" && dist2(e.x, e.y, p.x, p.y) < (e.r + 12) * (e.r + 12)) { this.hurt(); if (e.type !== "tank" && !e.finale) this.damage(e, 1e9); }
    }
  }
  aim(e, speed, off) { const p = this.p; const a = Math.atan2(p.y - e.y, p.x - e.x) + off; this.eb.push({ x: e.x, y: e.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 6, color: e.color === "#ffffff" ? "#ff4f8b" : e.color }); }
  ring(x, y, n, speed, color, rot = 0) { for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU; this.eb.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 6, color }); } }

  /* ---------- Jefes ---------- */
  spawnBoss(kind, hpMul = 1) {
    const B = BOSSES[kind]; const hp = B.hp * hpMul;
    this.boss = { kind, x: W / 2, y: -160, hp, maxHp: hp, r: 74, t: 0, state: "enter", fire: 0, a: 0, color: B.color, c2: B.c2, flash: 0, phase: 1, sweep: 0 };
    this.showBanner(this.hooks.t("warning"), this.hooks.bossName(B), 2.6); sfx.warn(); playMusic("boss"); this.hooks.onBoss?.(this.boss);
    this.hud(true);
  }
  damageBoss(dmg, quiet) {
    const b = this.boss; if (!b || b.state !== "fight") return;
    b.hp -= dmg; b.flash = 0.06; if (!quiet) sfx.hit();
    if (Math.random() < (quiet ? 0.2 : 0.6)) this.spark(b.x + rand(-40, 40), b.y + rand(10, 60), b.color, 1);
    const ph = b.hp / b.maxHp > 0.66 ? 1 : b.hp / b.maxHp > 0.33 ? 2 : 3;
    if (ph !== b.phase) { b.phase = ph; this.shake = 14; this.flash = 0.3; sfx.explode(true); this.burst(b.x, b.y, b.c2, 50, 400); this.eb.length = 0; }
    if (b.hp <= 0) this.bossDie();
    this.hudBossDirty = true;
  }
  bossDie() {
    const b = this.boss; b.state = "dying"; b.dieT = 0; this.eb.length = 0; this.score += 20000 * this.mult() * (this.endless ? 1 : this.level / 3);
    for (let i = 0; i < 60; i++) this.picks.push({ x: b.x + rand(-60, 60), y: b.y + rand(-40, 40), vx: rand(-220, 220), vy: rand(-260, 60), kind: "coin", t: 0 });
    this.picks.push({ x: b.x, y: b.y, vx: 0, vy: 30, kind: "heal", t: 0 });
  }
  updateBoss(dt) {
    const b = this.boss, p = this.p; b.t += dt; b.flash = Math.max(0, b.flash - dt); b.a += dt;
    if (b.state === "enter") { b.y += (190 - b.y) * Math.min(1, dt * 1.2); if (b.y > 180) { b.state = "fight"; this.hud(true); } return; }
    if (b.state === "dying") {
      b.dieT += dt; this.shake = 12;
      if (Math.random() < 0.5) { sfx.explode(Math.random() < 0.3); this.burst(b.x + rand(-80, 80), b.y + rand(-60, 60), Math.random() < 0.5 ? b.color : b.c2, 16, 300); }
      if (b.dieT > 2) {
        this.burst(b.x, b.y, "#ffffff", 140, 700); this.flash = 1; this.shake = 34; this.hitStop = 0.15; this.rings = (this.rings || []).concat([{ x: b.x, y: b.y, r: 10, life: 1, c: b.color }]);
        this.boss = null; this.hud(true);
        if (this.endless) { playMusic("w" + this.world.id); p.bombs = Math.min(p.maxBombs, p.bombs + 1); }
        else this.levelClear();
      }
      return;
    }
    const bs = 200 + 10 * (this.endless ? Math.min(12, this.diff) : this.level);
    b.x = W / 2 + Math.sin(b.t * 0.55) * (W / 2 - 110); b.y = 190 + Math.sin(b.t * 0.9) * 26;
    b.fire -= dt; const ph = b.phase;
    if (b.kind === "prism") {
      if (b.fire <= 0) { b.fire = ph === 3 ? 0.07 : 0.11; const arms = ph === 1 ? 4 : 5; for (let i = 0; i < arms; i++) { const a = b.t * (ph === 3 ? 2.6 : 1.8) + (i / arms) * TAU; this.eb.push({ x: b.x, y: b.y, vx: Math.cos(a) * bs * 0.8, vy: Math.sin(a) * bs * 0.8, r: 6, color: i % 2 ? b.color : b.c2 }); } }
      if (ph >= 2 && Math.floor(b.t * 0.7) !== Math.floor((b.t - dt) * 0.7)) for (let k = -3; k <= 3; k++) this.aim(b, bs * 1.2, k * 0.13);
      if (ph === 3 && Math.floor(b.t / 4) !== Math.floor((b.t - dt) / 4)) for (let i = 0; i < 4; i++) this.addEnemy("dart", 60 + Math.random() * (W - 120), -30);
    } else if (b.kind === "glacier") {
      if (b.fire <= 0) { b.fire = 0.9 / ph; const gap = Math.random() * TAU, n = 22 + ph * 4; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; if (Math.abs(((a - gap + Math.PI) % TAU) - Math.PI) < 0.45) continue; this.eb.push({ x: b.x, y: b.y, vx: Math.cos(a) * bs * 0.75, vy: Math.sin(a) * bs * 0.75, r: 6, color: "#bff6ff" }); } }
      if (Math.random() < dt * (3 + ph * 3)) this.eb.push({ x: rand(20, W - 20), y: -10, vx: rand(-20, 20), vy: bs * 0.9, r: 7, color: "#5ff0ff", shard: true });
      if (ph === 3 && Math.floor(b.t * 1.2) !== Math.floor((b.t - dt) * 1.2)) for (let k = -2; k <= 2; k++) this.aim(b, bs * 1.25, k * 0.16);
    } else if (b.kind === "magma") {
      if (b.fire <= 0) { b.fire = 1.3 / (ph === 1 ? 1 : 1.4); for (let k = -1; k <= 1; k++) { const a = Math.atan2(p.y - b.y, p.x - b.x) + k * 0.35; this.eb.push({ x: b.x, y: b.y + 40, vx: Math.cos(a) * bs * 0.6, vy: Math.sin(a) * bs * 0.6, r: 14, color: "#ff8a3d", split: 1.1 }); } }
      b.sweep -= dt;
      if (ph >= 2 && b.sweep <= 0) { b.sweep = ph === 3 ? 1.8 : 2.8; const n = ph === 3 ? 3 : 2; for (let i = 0; i < n; i++) this.warns.push({ x: i === 0 ? p.x : rand(40, W - 40), w: 46, t: 0.95, beam: 0.6, color: "#ff5a2a" }); }
    } else if (b.kind === "void") {
      if (b.fire <= 0) { b.fire = 0.16; const n = 6 + ph; for (let i = 0; i < n; i++) { const a = Math.sin(b.t * 0.8) * 3 + (i / n) * TAU; this.eb.push({ x: b.x, y: b.y, vx: Math.cos(a) * bs * 0.7, vy: Math.sin(a) * bs * 0.7, r: 6, color: i % 2 ? b.color : b.c2 }); } }
      if (ph >= 2) { const a = Math.atan2(b.y - p.y, b.x - p.x); p.x += Math.cos(a) * 55 * dt; p.y += Math.sin(a) * 40 * dt; }
      b.sweep -= dt;
      if (ph === 3 && b.sweep <= 0) { b.sweep = 2.4; this.warns.push({ x: p.x, w: 52, t: 0.9, beam: 0.6, color: "#4dffb0" }); for (let i = 0; i < 3; i++) this.addEnemy("diver", rand(40, W - 40), -30, { delay: i * 0.3 }); }
    }
    if (p && this.state === "play" && dist2(b.x, b.y, p.x, p.y) < (b.r + 10) * (b.r + 10)) this.hurt();
  }

  /* ---------- Balas, recogibles, efectos ---------- */
  updateBullets(dt) {
    const p = this.p;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      let gone = b.life <= 0 || b.y < -40 || b.x < -30 || b.x > W + 30;
      if (!gone) {
        for (const e of this.enemies) {
          if (e.y < -20 || (b.hit && b.hit.has(e))) continue;
          if (dist2(b.x, b.y, e.x, e.y) < (e.r + b.r) * (e.r + b.r)) {
            if (b.splash) { this.explodeAt(b.x, b.y, b.splash, b.dmg * 0.5, b.color); }
            this.damage(e, b.dmg); if (b.hit) b.hit.add(e);
            if (--b.pierce <= 0) { gone = true; break; }
          }
        }
        const bo = this.boss;
        if (!gone && bo && bo.state === "fight" && !(b.hit && b.hit.has(bo)) && dist2(b.x, b.y, bo.x, bo.y) < (bo.r + b.r) * (bo.r + b.r)) {
          this.damageBoss(b.dmg); this.spark(b.x, b.y, b.color, 2); if (b.hit) b.hit.add(bo); if (--b.pierce <= 0) gone = true;
        }
      }
      if (gone) this.bullets.splice(i, 1);
    }
    // misiles
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i]; m.life -= dt;
      let tgt = null, bd = 1e12;
      for (const e of this.enemies) { if (e.y < 0) continue; const d = dist2(m.x, m.y, e.x, e.y); if (d < bd) { bd = d; tgt = e; } }
      if (this.boss && this.boss.state === "fight" && !tgt) tgt = this.boss;
      const want = tgt ? Math.atan2(tgt.y - m.y, tgt.x - m.x) : -Math.PI / 2;
      let da = ((want - m.a + Math.PI * 3) % TAU) - Math.PI; m.a += clamp(da, -6 * dt, 6 * dt);
      const sp = 520; m.vx += (Math.cos(m.a) * sp - m.vx) * Math.min(1, dt * 5); m.vy += (Math.sin(m.a) * sp - m.vy) * Math.min(1, dt * 5);
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (Math.random() < 0.8) this.parts.push({ x: m.x, y: m.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, max: 0.3, size: 8, color: "#ffa14d" });
      let hit = false;
      if (tgt && dist2(m.x, m.y, tgt.x, tgt.y) < (tgt.r + 6) * (tgt.r + 6)) { hit = true; if (tgt === this.boss) this.damageBoss(m.dmg); else this.damage(tgt, m.dmg); this.explodeAt(m.x, m.y, 40, m.dmg * 0.4, "#ffa14d"); }
      if (hit || m.life <= 0 || m.y < -50) this.missiles.splice(i, 1);
    }
    // agujeros negros
    for (let i = this.holes.length - 1; i >= 0; i--) {
      const h = this.holes[i]; h.life -= dt; h.y += h.vy * dt; h.vy *= 1 - dt * 0.9; h.r = Math.min(34, h.r + dt * 60);
      for (const e of this.enemies) { const d2 = dist2(e.x, e.y, h.x, h.y); if (d2 < 150 * 150) { const d = Math.sqrt(d2) || 1; e.x += ((h.x - e.x) / d) * 170 * dt; e.y += ((h.y - e.y) / d) * 170 * dt; if (d < 64) this.damage(e, h.dmg * dt, true); } }
      for (let k = this.eb.length - 1; k >= 0; k--) if (dist2(this.eb[k].x, this.eb[k].y, h.x, h.y) < 45 * 45) this.eb.splice(k, 1);
      if (this.boss && this.boss.state === "fight" && dist2(this.boss.x, this.boss.y, h.x, h.y) < 110 * 110) this.damageBoss(h.dmg * 0.5 * dt, true);
      if (Math.random() < 0.7) { const a = Math.random() * TAU; this.parts.push({ x: h.x + Math.cos(a) * 70, y: h.y + Math.sin(a) * 70, vx: -Math.cos(a) * 200, vy: -Math.sin(a) * 200, life: 0.35, max: 0.35, size: 7, color: "#ff5a7a" }); }
      if (h.life <= 0 || h.y < -40) { this.explodeAt(h.x, h.y, 90, h.dmg * 0.6, "#ff5a7a"); this.holes.splice(i, 1); }
    }
    // balas enemigas
    const drones = this.lo && this.lo.support === "drones" && p ? SUPPORTS.drones.stat(this.lo.supportLv || 1).n : 0;
    for (let i = this.eb.length - 1; i >= 0; i--) {
      const b = this.eb[i]; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.split) { b.split -= dt; if (b.split <= 0) { this.ring(b.x, b.y, 8, 190, "#ffd84d"); this.eb.splice(i, 1); continue; } }
      if (b.y > H + 20 || b.y < -40 || b.x < -20 || b.x > W + 20) { this.eb.splice(i, 1); continue; }
      if (p && this.state === "play") {
        if (drones) { let blocked = false; for (let k = 0; k < drones; k++) { const a = p.drones + (k / drones) * TAU; if (dist2(b.x, b.y, p.x + Math.cos(a) * 48, p.y + Math.sin(a) * 48) < 14 * 14) { blocked = true; break; } } if (blocked) { this.spark(b.x, b.y, "#62ffe0", 3); this.eb.splice(i, 1); continue; } }
        const hr = p.shield > 0 ? 30 : 7;
        if (dist2(b.x, b.y, p.x, p.y) < (b.r + hr) * (b.r + hr)) { this.eb.splice(i, 1); this.hurt(); continue; }
        if (!b.grazed && dist2(b.x, b.y, p.x, p.y) < 30 * 30) { b.grazed = true; this.score += 10 * this.mult(); }
      }
    }
    // rayos telegrafiados
    for (let i = this.warns.length - 1; i >= 0; i--) {
      const w = this.warns[i];
      if (w.t > 0) { w.t -= dt; if (w.t <= 0) { this.shake = Math.max(this.shake, 8); sfx.explode(false); } }
      else { w.beam -= dt; if (p && this.state === "play" && Math.abs(p.x - w.x) < w.w / 2 + 6) this.hurt(); if (w.beam <= 0) this.warns.splice(i, 1); }
    }
  }
  explodeAt(x, y, r, dmg, color) {
    for (const e of [...this.enemies]) if (dist2(e.x, e.y, x, y) < (r + e.r) * (r + e.r)) this.damage(e, dmg, true);
    this.rings = (this.rings || []).concat([{ x, y, r: 6, life: 0.3, c: color, max: r }]);
  }
  updatePicks(dt) {
    const p = this.p;
    for (let i = this.picks.length - 1; i >= 0; i--) {
      const k = this.picks[i]; k.t += dt;
      k.vx *= 1 - dt * 2.5; k.vy += (90 - k.vy) * dt * 2; k.x += k.vx * dt; k.y += k.vy * dt;
      if (p && this.state !== "dead") {
        const d2 = dist2(k.x, k.y, p.x, p.y), m = k.kind === "coin" ? this.magnet : 46;
        if (k.vac || d2 < m * m) { const d = Math.sqrt(d2) || 1, sp = k.vac ? 900 : 520; k.x += ((p.x - k.x) / d) * sp * dt; k.y += ((p.y - k.y) / d) * sp * dt; }
        if (d2 < 24 * 24) { this.collect(k); this.picks.splice(i, 1); continue; }
      }
      if (k.y > H + 20) this.picks.splice(i, 1);
    }
  }
  collect(k) {
    const p = this.p;
    if (k.kind === "coin") { this.coins++; this.score += 5; sfx.coin(); this.hud(); return; }
    sfx.power(); this.burst(p.x, p.y, "#ffd84d", 16, 200);
    const T = this.hooks.t;
    if (k.kind === "power") { p.over = 10; this.texts.push({ x: p.x, y: p.y - 40, s: T("overdrive"), c: "#ffd84d", t: 1.2, big: true }); }
    if (k.kind === "shield") { p.shield = this.shieldLen; this.texts.push({ x: p.x, y: p.y - 40, s: T("shieldUp"), c: "#5ff0ff", t: 1.2 }); }
    if (k.kind === "heal") { p.hp = Math.min(p.maxHp, p.hp + 1); this.texts.push({ x: p.x, y: p.y - 40, s: "+1 ♥", c: "#ff4f8b", t: 1.2 }); }
    if (k.kind === "bomb") { p.bombs = Math.min(p.maxBombs, p.bombs + 1); this.texts.push({ x: p.x, y: p.y - 40, s: "+1 ✹", c: "#ffa14d", t: 1.2 }); }
    this.hud(true);
  }
  spark(x, y, color, n) { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: rand(-220, 220), vy: rand(-220, 220), life: 0.25, max: 0.25, size: 6, color }); }
  burst(x, y, color, n, sp) {
    const q = this.settings.quality === "low" ? 0.5 : 1; n = Math.ceil(n * q);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = Math.random() * sp; this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.35, 0.9), max: 0.9, size: rand(6, 16), color: Math.random() < 0.3 ? "#ffffff" : color }); }
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
  }
  updateFx(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) { const q = this.parts[i]; q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * 2; q.vy *= 1 - dt * 2; if (q.life <= 0) this.parts.splice(i, 1); }
    for (let i = this.texts.length - 1; i >= 0; i--) { const t = this.texts[i]; t.t -= dt; t.y -= 40 * dt; if (t.t <= 0) this.texts.splice(i, 1); }
    for (let i = this.zaps.length - 1; i >= 0; i--) { this.zaps[i].t -= dt; if (this.zaps[i].t <= 0) this.zaps.splice(i, 1); }
    if (this.rings) for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.life -= dt; r.r += dt * (r.max ? r.max * 5 : 900); if (r.life <= 0) this.rings.splice(i, 1); }
  }

  /* ---------- Dibujo ---------- */
  draw(dt) {
    const g = this.g, d = this.dpr; g.setTransform(d, 0, 0, d, 0, 0);
    const world = this.world || WORLDS[Math.abs(Math.floor(this.menuT / 12)) % 4];
    const img = this.bgImgs[world.id - 1], t = this.running ? this.t : this.menuT;
    g.fillStyle = "#05030d"; g.fillRect(0, 0, this.cw, this.ch);
    if (img.complete && img.naturalWidth) {
      const s = Math.max(this.cw / img.naturalWidth, this.ch / img.naturalHeight) * 1.12;
      const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
      g.globalAlpha = 0.85; g.drawImage(img, (this.cw - iw) / 2 + Math.sin(t * 0.05) * 14, (this.ch - ih) / 2 + Math.sin(t * 0.07) * 20, iw, ih); g.globalAlpha = 1;
    }
    g.fillStyle = "rgba(4,2,14,.38)"; g.fillRect(0, 0, this.cw, this.ch);
    const sh = this.settings.shake && this.shake > 0 ? this.shake : 0;
    g.setTransform(d * this.scale, 0, 0, d * this.scale, d * (this.ox + rand(-sh, sh) * this.scale * 0.4), d * (this.oy + rand(-sh, sh) * this.scale * 0.4));
    if (this.cw / this.ch > W / H + 0.05) { // bordes del campo en pantallas anchas
      g.strokeStyle = world.accent + "55"; g.lineWidth = 2; g.strokeRect(0, 0, W, H);
    }
    g.save(); g.beginPath(); g.rect(-2, -2, W + 4, H + 4); g.clip();
    // estrellas con paralaje
    const spd = this.running ? (this.state === "clear" ? 900 : 140) : 60;
    g.globalCompositeOperation = "lighter";
    this.stars.forEach((layer, li) => {
      g.fillStyle = li === 2 ? "#ffffff" : li === 1 ? "#b8c8ff" : "#7a86b8";
      for (const s of layer) {
        s.y += dt * spd * (0.25 + li * 0.45) * (this.paused ? 0 : 1); if (s.y > H) { s.y -= H; s.x = Math.random() * W; }
        const len = this.state === "clear" ? s.s * 10 : s.s;
        g.globalAlpha = 0.4 + li * 0.25; g.fillRect(s.x, s.y, s.s * 0.9, len);
      }
    });
    g.globalAlpha = 1;
    if (!this.p) { g.restore(); g.globalCompositeOperation = "source-over"; return; }
    // advertencias de rayos
    for (const w of this.warns) {
      if (w.t > 0) { g.globalAlpha = 0.25 + 0.25 * Math.sin(this.t * 30); g.fillStyle = w.color; g.fillRect(w.x - 2, 0, 4, H); g.globalAlpha = 0.08; g.fillRect(w.x - w.w / 2, 0, w.w, H); }
      else { g.globalAlpha = 0.9; const gr = g.createLinearGradient(w.x - w.w / 2, 0, w.x + w.w / 2, 0); gr.addColorStop(0, w.color + "00"); gr.addColorStop(0.5, "#ffffff"); gr.addColorStop(1, w.color + "00"); g.fillStyle = gr; g.fillRect(w.x - w.w / 2, 0, w.w, H); }
    }
    g.globalAlpha = 1;
    // recogibles
    for (const k of this.picks) {
      if (k.kind === "coin") { const sc = 0.6 + 0.4 * Math.abs(Math.sin(k.t * 6)); g.drawImage(glow("#ffd84d", 14), k.x - 14, k.y - 14); g.fillStyle = "#fff3b0"; g.fillRect(k.x - 4 * sc, k.y - 4, 8 * sc, 8); }
      else { const c = { power: "#ffd84d", shield: "#5ff0ff", heal: "#ff4f8b", bomb: "#ffa14d" }[k.kind]; g.drawImage(glow(c, 30), k.x - 30, k.y - 30); g.globalCompositeOperation = "source-over"; g.fillStyle = "#0b0620"; g.beginPath(); g.arc(k.x, k.y, 13, 0, TAU); g.fill(); g.strokeStyle = c; g.lineWidth = 2.5; g.stroke(); g.fillStyle = "#fff"; g.font = "bold 15px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText({ power: "P", shield: "◈", heal: "♥", bomb: "✹" }[k.kind], k.x, k.y + 1); g.globalCompositeOperation = "lighter"; }
    }
    // partículas
    for (const q of this.parts) { const a = q.life / q.max, s = q.size * (0.5 + a); g.globalAlpha = Math.min(1, a * 1.4); g.drawImage(glow(q.color, 16), q.x - s, q.y - s, s * 2, s * 2); }
    g.globalAlpha = 1;
    if (this.rings) for (const r of this.rings) { g.globalAlpha = Math.max(0, r.life * 2); g.strokeStyle = r.c || "#ffffff"; g.lineWidth = 4; g.beginPath(); g.arc(r.x, r.y, r.r, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    // enemigos
    for (const e of this.enemies) {
      const s = e.spr, sc = e.small ? 0.65 : 1, w = s.width * sc;
      g.save(); g.translate(e.x, e.y); if (e.type === "rock" || e.type === "mine") g.rotate(e.rot || e.t * 2); else if (e.type === "diver" && e.state === 1) g.rotate(Math.atan2(e.vy2, e.vx) - Math.PI / 2);
      g.drawImage(s, -w / 2, -w / 2, w, w);
      if (e.flash > 0) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.8; g.drawImage(glow("#ffffff", 30), -e.r * 1.3, -e.r * 1.3, e.r * 2.6, e.r * 2.6); }
      g.restore();
      if (e.maxHp > 150 && e.hp < e.maxHp) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(e.x - 22, e.y - e.r - 12, 44, 4); g.fillStyle = e.color === "#ffffff" ? "#ffd84d" : e.color; g.fillRect(e.x - 22, e.y - e.r - 12, 44 * Math.max(0, e.hp / e.maxHp), 4); }
    }
    if (this.boss) this.drawBoss(g);
    // jugador
    const p = this.p;
    if (this.state !== "dead") {
      g.globalCompositeOperation = "lighter";
      const sk = SKINS[this.lo.skin] || SKINS.nova;
      p.trail.forEach((tp, i) => { const a = i / p.trail.length; g.globalAlpha = a * 0.5; const s = 6 + a * 12; g.drawImage(glow(sk.c2, 20), tp.x - s, tp.y - s + (p.trail.length - i) * 5, s * 2, s * 2); });
      g.globalAlpha = 0.9; const fl = 18 + Math.random() * 10; g.drawImage(glow(sk.c2, 24), p.x - 12, p.y + 14, 24, fl + 14);
      // rayos
      for (const bm of this.beams) {
        const gr = g.createLinearGradient(bm.x - bm.w, 0, bm.x + bm.w, 0); gr.addColorStop(0, bm.color + "00"); gr.addColorStop(0.5, bm.color); gr.addColorStop(1, bm.color + "00");
        g.globalAlpha = 0.75 + Math.random() * 0.25; g.fillStyle = gr; g.fillRect(bm.x - bm.w, 0, bm.w * 2, bm.y); g.fillStyle = "#ffffff"; g.globalAlpha = 0.9; g.fillRect(bm.x - bm.w * 0.15, 0, bm.w * 0.3, bm.y);
        g.drawImage(glow(bm.color, 30), bm.x - 30, bm.y - 30);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      if (p.inv <= 0 || Math.floor(this.t * 20) % 2 === 0) {
        const s = shipSprite(this.lo.skin);
        g.save(); g.translate(p.x, p.y); g.rotate(clamp(p.tilt, -0.35, 0.35)); g.drawImage(s, -55, -55); g.restore();
      }
      if (p.over > 0) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.3 + 0.2 * Math.sin(this.t * 12); g.drawImage(glow("#ffd84d", 50), p.x - 50, p.y - 50); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
      if (p.shield > 0) { g.globalAlpha = p.shield < 1.5 ? 0.3 + 0.3 * Math.sin(this.t * 25) : 0.55; g.strokeStyle = "#5ff0ff"; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 34, 0, TAU); g.stroke(); g.globalAlpha *= 0.3; g.fillStyle = "#5ff0ff"; g.fill(); g.globalAlpha = 1; }
      if (this.lo.support === "drones" && p.drones !== undefined) { const n = SUPPORTS.drones.stat(this.lo.supportLv || 1).n; for (let k = 0; k < n; k++) { const a = p.drones + (k / n) * TAU, x = p.x + Math.cos(a) * 48, y = p.y + Math.sin(a) * 48; g.globalCompositeOperation = "lighter"; g.drawImage(glow("#62ffe0", 16), x - 16, y - 16); g.globalCompositeOperation = "source-over"; g.fillStyle = "#0b0620"; g.strokeStyle = "#62ffe0"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.stroke(); } }
      // punto de impacto (hitbox)
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(p.x, p.y, 3, 0, TAU); g.fill();
    }
    // balas del jugador
    g.globalCompositeOperation = "lighter";
    for (const b of this.bullets) {
      if (b.kind === "plasma") { g.drawImage(glow(b.color, 22), b.x - 22, b.y - 22); continue; }
      g.strokeStyle = b.color; g.lineWidth = b.r * 1.2; g.lineCap = "round"; g.globalAlpha = 0.9;
      const l = Math.hypot(b.vx, b.vy) || 1; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - (b.vx / l) * b.len, b.y - (b.vy / l) * b.len); g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = b.r * 0.45; g.stroke();
    }
    g.globalAlpha = 1;
    for (const m of this.missiles) { g.drawImage(glow("#ffa14d", 14), m.x - 14, m.y - 14); }
    for (const h of this.holes) { g.drawImage(glow("#ff5a7a", 48), h.x - h.r * 2, h.y - h.r * 2, h.r * 4, h.r * 4); g.globalCompositeOperation = "source-over"; g.fillStyle = "#000"; g.beginPath(); g.arc(h.x, h.y, h.r * 0.55, 0, TAU); g.fill(); g.globalCompositeOperation = "lighter"; }
    for (const z of this.zaps) {
      g.strokeStyle = "#d9c4ff"; g.lineWidth = 3; g.globalAlpha = z.t / 0.09; g.beginPath(); g.moveTo(z.x1, z.y1);
      const n = 6; for (let i = 1; i < n; i++) g.lineTo(z.x1 + ((z.x2 - z.x1) * i) / n + rand(-10, 10), z.y1 + ((z.y2 - z.y1) * i) / n + rand(-10, 10)); g.lineTo(z.x2, z.y2); g.stroke();
      g.strokeStyle = "#b98cff"; g.lineWidth = 8; g.globalAlpha *= 0.35; g.stroke();
    }
    g.globalAlpha = 1;
    // balas enemigas (núcleo blanco + halo)
    for (const b of this.eb) { const r = b.r * 2.6; g.drawImage(glow(b.color, 20), b.x - r, b.y - r, r * 2, r * 2); }
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#ffffff"; for (const b of this.eb) { g.beginPath(); g.arc(b.x, b.y, b.r * 0.55, 0, TAU); g.fill(); }
    // textos
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const tx of this.texts) { g.globalAlpha = Math.min(1, tx.t * 2); g.font = `900 ${tx.big ? 24 : 18}px system-ui, sans-serif`; g.fillStyle = tx.c; g.shadowColor = tx.c; g.shadowBlur = 12; g.fillText(tx.s, tx.x, tx.y); g.shadowBlur = 0; }
    g.globalAlpha = 1;
    this.drawHud(g);
    g.restore();
    if (this.flash > 0) { g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = this.flash * 0.6; g.fillStyle = "#ffffff"; g.fillRect(0, 0, this.cw, this.ch); g.globalAlpha = 1; }
  }
  drawBoss(g) {
    const b = this.boss, t = b.t;
    g.save(); g.translate(b.x, b.y);
    if (b.state === "dying") g.translate(rand(-6, 6), rand(-6, 6));
    const spin = (n, r, rot, color, lw = 3, fill) => neonPath(g, poly(n, r, rot), color, fill, lw, 18);
    if (b.kind === "prism") { spin(3, 96, t * 0.6, b.color, 4, "rgba(20,8,40,.85)"); spin(3, 96, -t * 0.6 + Math.PI, b.c2, 2); spin(6, 44, t * 1.5, b.c2, 3, "rgba(30,10,60,.9)"); }
    else if (b.kind === "glacier") { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * (TAU / 6) + Math.sin(t) * 0.1); neonPath(g, [[0, -104], [14, -50], [0, -30], [-14, -50]], b.color, "rgba(8,24,40,.85)", 3, 16); g.restore(); } spin(8, 52, t * 0.8, b.c2, 3, "rgba(10,30,50,.9)"); }
    else if (b.kind === "magma") { spin(5, 100, t * 0.3, b.color, 5, "rgba(40,10,0,.9)"); spin(5, 70, -t * 0.5, b.c2, 3); for (let i = 0; i < 5; i++) { const a = t * 0.3 + (i / 5) * TAU; g.drawImage(glow("#ff5a2a", 22), Math.cos(a) * 100 - 22, Math.sin(a) * 100 - 22); } }
    else { for (let i = 0; i < 3; i++) spin(12, 60 + i * 26, t * (i % 2 ? -0.7 : 0.5) + i, i % 2 ? b.c2 : b.color, 2); g.fillStyle = "#000"; g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.fill(); }
    g.globalCompositeOperation = "lighter"; const pulse = 40 + Math.sin(t * 6) * 6; g.drawImage(glow(b.phase === 3 ? "#ff4f8b" : b.color, 60), -pulse, -pulse, pulse * 2, pulse * 2);
    if (b.flash > 0) { g.globalAlpha = 0.7; g.drawImage(glow("#ffffff", 90), -90, -90); }
    g.restore(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  }
  drawHud(g) {
    const p = this.p;
    g.textBaseline = "top"; g.shadowBlur = 0;
    // barra de sector / jefe
    if (this.boss && this.boss.state !== "enter") {
      const b = this.boss; g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(70, 66, W - 140, 10);
      const gr = g.createLinearGradient(70, 0, W - 70, 0); gr.addColorStop(0, b.color); gr.addColorStop(1, b.c2);
      g.fillStyle = gr; g.fillRect(70, 66, (W - 140) * Math.max(0, b.hp / b.maxHp), 10);
      g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1; g.strokeRect(70, 66, W - 140, 10);
      g.font = "800 12px system-ui"; g.fillStyle = "#fff"; g.textAlign = "center"; g.fillText(this.hooks.bossName(BOSSES[b.kind]), W / 2, 80);
    } else if (!this.endless) {
      const pr = Math.min(1, this.sectorT / this.sectorLen); g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(0, 0, W, 4); g.fillStyle = this.world.accent; g.fillRect(0, 0, W * pr, 4);
    }
    // vida y bombas (abajo)
    g.textAlign = "left"; g.font = "20px system-ui";
    for (let i = 0; i < p.maxHp; i++) { g.fillStyle = i < p.hp ? "#ff4f8b" : "rgba(255,255,255,.18)"; g.fillText("♥", 14 + i * 22, H - 34); }
    // combo
    if (this.combo >= 3) { g.textAlign = "left"; g.font = "900 16px system-ui"; g.fillStyle = "#ffd84d"; const cy = this.boss ? 104 : 74; g.fillText(`COMBO ${this.combo}  x${this.mult()}`, 14, cy); g.fillStyle = "rgba(255,216,77,.3)"; g.fillRect(14, cy + 20, 120, 3); g.fillStyle = "#ffd84d"; g.fillRect(14, cy + 20, 120 * Math.max(0, this.comboT / 2.2), 3); }
    if (this.banner) {
      const bn = this.banner, a = Math.min(1, bn.t * 2, (bn.max - bn.t) * 4);
      g.globalAlpha = a; g.textAlign = "center"; g.font = "900 46px system-ui"; g.fillStyle = "#fff"; g.shadowColor = this.world.accent; g.shadowBlur = 24;
      g.fillText(bn.big, W / 2, H * 0.36); g.shadowBlur = 0; g.font = "700 18px system-ui"; g.fillStyle = this.world.accent; g.fillText(bn.small || "", W / 2, H * 0.36 + 58); g.globalAlpha = 1;
    }
  }
}
