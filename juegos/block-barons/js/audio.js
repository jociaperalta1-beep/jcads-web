/* BLOCK BARONS — sonido 100 % sintetizado (WebAudio): efectos chiptune + música lo-fi/chip procedural. Sin archivos de terceros. */
let ctx = null, sfxBus, musBus, noiseBuf, sfxOn = true, musicOn = true;
export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 0.5 : 0;
  musBus = ctx.createGain(); musBus.gain.value = musicOn ? 0.22 : 0;
  sfxBus.connect(comp); musBus.connect(comp); comp.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setSfx(on) { sfxOn = on; if (sfxBus) sfxBus.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.02); }
export function setMusic(on) { musicOn = on; if (musBus) musBus.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, 0.05); }
export function suspend(y) { if (ctx) y ? ctx.suspend() : ctx.resume(); }
function tone(type, f0, f1, dur, vol, delay = 0, bus = sfxBus) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, f, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; fl.type = "bandpass"; fl.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
export const sfx = {
  click() { tone("square", 880, 1320, 0.04, 0.04); },
  tab() { tone("triangle", 660, 990, 0.05, 0.05); },
  buy() { [784, 988, 1319, 1568].forEach((f, i) => tone("square", f, f, 0.08, 0.05, i * 0.06)); },
  coin() { tone("square", 1568, 1568, 0.05, 0.04); tone("square", 2093, 2093, 0.09, 0.04, 0.05); },
  block() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone("square", f, f, 0.12, 0.05, i * 0.07)); noise(0.3, 0.08, 4000, 0.3); },
  place() { tone("triangle", 220, 440, 0.08, 0.09); noise(0.06, 0.08, 2500); },
  hit() { tone("square", 988, 1976, 0.07, 0.06); },
  perfect() { [1047, 1319, 1568, 2093].forEach((f, i) => tone("square", f, f, 0.07, 0.05, i * 0.04)); },
  miss() { tone("sawtooth", 220, 80, 0.25, 0.1); },
  drop() { tone("triangle", 440 + Math.random() * 60, 330, 0.08, 0.08); noise(0.05, 0.06, 1800); },
  flip() { tone("triangle", 700, 900, 0.04, 0.05); },
  match() { tone("square", 880, 880, 0.06, 0.05); tone("square", 1320, 1320, 0.1, 0.05, 0.06); },
  over() { [523, 440, 349, 262].forEach((f, i) => tone("triangle", f, f * 0.98, 0.22, 0.09, i * 0.14)); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone("square", f, f, 0.12, 0.05, i * 0.09)); },
  promo() { [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone("square", f, f, 0.14, 0.05, i * 0.08)); tone("triangle", 2093, 2093, 0.6, 0.06, 0.6); },
  tick() { tone("square", 1760, 1760, 0.02, 0.02); },
};
/* Música: secuenciador con planificación anticipada. base = chill chip; arcade = enérgica. */
const SONGS = {
  base: { bpm: 88, prog: [57, 53, 60, 55], arp: [0, 7, 12, 16, 19, 16, 12, 7], lead: [12, -1, 16, -1, 19, 17, 16, -1, 14, -1, 12, -1, 11, -1, 7, -1], drums: 1 },
  arcade: { bpm: 132, prog: [50, 50, 53, 48], arp: [0, 12, 7, 12, 15, 12, 7, 12], lead: [12, 15, 17, 19, -1, 17, 15, 12, 10, -1, 12, -1, 15, -1, 19, 22], drums: 2 },
};
let song = null, step = 0, nextT = 0, timer = null, cur = "";
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function n(type, m, t, dur, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = mtof(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musBus); o.start(t); o.stop(t + dur + 0.03);
}
function drum(kind, t) {
  if (kind === "k") { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.25); return; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf;
  f.type = kind === "h" ? "highpass" : "bandpass"; f.frequency.value = kind === "h" ? 7500 : 1700;
  const len = kind === "h" ? 0.03 : 0.14; g.gain.setValueAtTime(kind === "h" ? 0.08 : 0.2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f); f.connect(g); g.connect(musBus); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02);
}
function schedule() {
  if (!ctx || !song) return;
  const s16 = 60 / song.bpm / 4;
  while (nextT < ctx.currentTime + 0.15) {
    const bar = Math.floor(step / 16) % song.prog.length, i = step % 16, root = song.prog[bar];
    if (i % 4 === 0) n("triangle", root - 12, nextT, s16 * 3.5, 0.2);
    n("square", root + song.arp[i % 8], nextT, s16 * 0.8, 0.028);
    const L = song.lead[i]; if (L >= 0 && (Math.floor(step / 64) % 2 === 1)) n("square", root + L, nextT, s16 * 1.6, 0.035);
    if (song.drums) { if (i % 8 === 0 || (song.drums > 1 && i % 4 === 0)) drum("k", nextT); if (i === 4 || i === 12) drum("s", nextT); if (i % 2 === 0) drum("h", nextT); }
    nextT += s16; step++;
  }
}
export function playMusic(name) {
  if (!ctx || name === cur) return;
  cur = name; song = SONGS[name] || null; step = 0; nextT = ctx.currentTime + 0.08;
  if (!timer) timer = setInterval(schedule, 40);
}
export function vibrate(ms) { try { if (navigator.vibrate && localStorage.getItem("bb.vib") !== "0") navigator.vibrate(ms); } catch { /* nada */ } }
