/* NEON NOVA — sonido 100 % sintetizado en el navegador (WebAudio). Sin archivos de audio de terceros.
   Efectos + música synthwave procedural (secuenciador con planificación anticipada). */
let ctx = null, master, sfxBus, musBus, comp, noiseBuf;
let sfxOn = true, musicOn = true;
const last = {};

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master = ctx.createGain(); master.gain.value = 0.8;
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 0.55 : 0;
  musBus = ctx.createGain(); musBus.gain.value = musicOn ? 0.32 : 0;
  sfxBus.connect(comp); musBus.connect(comp); comp.connect(master); master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setSfx(on) { sfxOn = on; if (sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.02); }
export function setMusic(on) { musicOn = on; if (musBus) musBus.gain.setTargetAtTime(on ? 0.32 : 0, ctx.currentTime, 0.05); }
export function suspend(yes) { if (ctx) yes ? ctx.suspend() : ctx.resume(); }

function throttle(name, ms) {
  const now = performance.now();
  if (last[name] && now - last[name] < ms) return true;
  last[name] = now; return false;
}
function tone(type, f0, f1, dur, vol, bus = sfxBus, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, fFrom, fTo, q = 1, bus = sfxBus, delay = 0, type = "lowpass") {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(fFrom, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, fTo), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

export const sfx = {
  shoot(kind) {
    if (throttle("shoot", 70)) return;
    if (kind === "spread") tone("square", 880, 440, 0.06, 0.05);
    else if (kind === "plasma") tone("sine", 520, 180, 0.12, 0.09);
    else if (kind === "lance") tone("sawtooth", 1400, 300, 0.08, 0.05);
    else if (kind === "storm") noise(0.08, 0.08, 6000, 1500, 2, sfxBus, 0, "bandpass");
    else tone("square", 1200, 600, 0.05, 0.04);
  },
  hit() { if (throttle("hit", 45)) return; tone("triangle", 300, 120, 0.05, 0.06); },
  explode(big) {
    if (throttle(big ? "boom" : "pop", big ? 60 : 35)) return;
    noise(big ? 0.9 : 0.35, big ? 0.6 : 0.3, big ? 2400 : 3200, 60, 0.8);
    tone("sine", big ? 120 : 180, 40, big ? 0.6 : 0.25, big ? 0.5 : 0.25);
  },
  coin() { if (throttle("coin", 40)) return; tone("square", 1568, 1568, 0.05, 0.035); tone("square", 2093, 2093, 0.08, 0.035, sfxBus, 0.045); },
  power() { [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, f, 0.12, 0.09, sfxBus, i * 0.06)); },
  hurt() { noise(0.4, 0.5, 1800, 100, 1); tone("sawtooth", 220, 55, 0.4, 0.2); },
  shield() { tone("sine", 300, 900, 0.3, 0.15); },
  bomb() { noise(1.6, 0.9, 5000, 40, 0.7); tone("sine", 90, 30, 1.4, 0.8); },
  warn() { for (let i = 0; i < 3; i++) { tone("sawtooth", 440, 440, 0.25, 0.12, sfxBus, i * 0.5); tone("sawtooth", 330, 330, 0.25, 0.12, sfxBus, i * 0.5 + 0.25); } },
  clear() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone("square", f, f, 0.2, 0.07, sfxBus, i * 0.09)); tone("triangle", 1568, 1568, 0.6, 0.1, sfxBus, 0.5); },
  over() { [392, 330, 262, 196].forEach((f, i) => tone("triangle", f, f * 0.98, 0.35, 0.12, sfxBus, i * 0.22)); },
  click() { tone("triangle", 900, 1200, 0.05, 0.06); },
  buy() { [784, 988, 1319].forEach((f, i) => tone("square", f, f, 0.09, 0.06, sfxBus, i * 0.07)); },
  combo(n) { if (throttle("combo", 120)) return; tone("triangle", 600 + n * 60, 900 + n * 60, 0.08, 0.05); },
  laser(on) { /* el zumbido del láser se marca con hit(); sin loop para ahorrar batería */ },
};

/* ---------------- Música ---------------- */
const SONGS = {
  // tempo, progresión (raíces MIDI), escala de arpegio (semitonos), color
  menu: { bpm: 96, prog: [45, 41, 48, 43], arp: [0, 7, 12, 15, 19, 15, 12, 7], drums: 0 },
  w1: { bpm: 118, prog: [45, 41, 48, 43], arp: [0, 12, 7, 12, 15, 12, 7, 12], drums: 1 },
  w2: { bpm: 122, prog: [40, 43, 38, 45], arp: [0, 7, 14, 7, 12, 19, 12, 7], drums: 1 },
  w3: { bpm: 132, prog: [38, 38, 41, 36], arp: [0, 12, 0, 10, 0, 12, 15, 12], drums: 2 },
  w4: { bpm: 126, prog: [42, 38, 45, 40], arp: [0, 7, 10, 14, 17, 14, 10, 7], drums: 2 },
  boss: { bpm: 140, prog: [40, 40, 41, 39], arp: [0, 12, 1, 12, 0, 12, 7, 6], drums: 3 },
};
let song = null, step = 0, nextT = 0, timer = null, songName = "";
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function note(type, midi, t, dur, vol, cutoff) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = mtof(midi);
  f.type = "lowpass"; f.frequency.value = cutoff; f.Q.value = 4;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(musBus); o.start(t); o.stop(t + dur + 0.05);
}
function kick(t, v = 0.7) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.32);
}
function hat(t, v = 0.12, len = 0.04) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7000;
  const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f); f.connect(g); g.connect(musBus); s.start(t, Math.random()); s.stop(t + len + 0.01);
}
function snare(t, v = 0.3) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.7;
  const g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  s.connect(f); f.connect(g); g.connect(musBus); s.start(t, Math.random()); s.stop(t + 0.2);
}
function schedule() {
  if (!ctx || !song) return;
  const s16 = 60 / song.bpm / 4;
  while (nextT < ctx.currentTime + 0.15) {
    const bar = Math.floor(step / 16) % song.prog.length, i = step % 16;
    const root = song.prog[bar];
    // bajo en corcheas con octava
    if (i % 2 === 0) note("sawtooth", root - 12 + (i % 4 === 2 ? 12 : 0), nextT, s16 * 1.8, 0.16, 700);
    // arpegio
    note("square", root + 12 + song.arp[i % 8], nextT, s16 * 0.9, 0.045, 2600 + 1200 * Math.sin(step / 24));
    // pad al comienzo de cada compás
    if (i === 0) [0, 3, 7, 10].forEach((x) => note("triangle", root + 12 + x, nextT, s16 * 16, 0.035, 1800));
    if (song.drums) {
      if (i % 4 === 0) kick(nextT, song.drums >= 2 ? 0.75 : 0.6);
      if (song.drums >= 3 && i % 4 === 2) kick(nextT, 0.35);
      if (i === 4 || i === 12) snare(nextT, 0.26);
      if (i % 2 === 1 || song.drums >= 2) hat(nextT, i % 2 ? 0.1 : 0.05);
    } else if (i % 8 === 4) hat(nextT, 0.05, 0.08);
    nextT += s16; step++;
  }
}
export function playMusic(name) {
  if (!ctx || name === songName) return;
  songName = name; song = SONGS[name] || SONGS.menu; step = 0; nextT = ctx.currentTime + 0.08;
  if (!timer) timer = setInterval(schedule, 40);
}
export function stopMusic() { songName = ""; song = null; }
