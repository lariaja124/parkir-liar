let ctx, sfx, mus;
export const settings = Object.assign({ sound: true, music: true, vibe: true }, JSON.parse(localStorage.getItem('parkirliar_settings') || '{}'));
export function saveSettings() {
  localStorage.setItem('parkirliar_settings', JSON.stringify(settings));
  if (ctx) { sfx.gain.value = settings.sound ? 1 : 0; mus.gain.value = settings.music ? 0.32 : 0; }
}
export function unlockAudio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sfx = ctx.createGain(); mus = ctx.createGain();
    sfx.connect(ctx.destination); mus.connect(ctx.destination);
    saveSettings();
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function vibrate(ms) { if (settings.vibe && navigator.vibrate) navigator.vibrate(ms); }
function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
}

// peluit tukang parkir: nada tinggi + vibrato cepat, dua tiupan pendek
export function whistle() {
  if (!ctx) return;
  const t0 = ctx.currentTime;
  [0, 0.16].forEach((off, i) => {
    const t = t0 + off, dur = i ? 0.28 : 0.12;
    const o = ctx.createOscillator(), g = ctx.createGain();
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 2900;
    lfo.frequency.value = 38; lg.gain.value = 140;
    lfo.connect(lg).connect(o.frequency);
    o.connect(g).connect(sfx);
    env(g, t, 0.01, 0.22, dur);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  });
}

// klakson: dua osilator square agak sumbang
export function honk(type) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const base = type === 'motor' ? 520 : type === 'truk' ? 190 : type === 'angkot' ? 300 : type === 'becak' || type === 'gerobak' ? 900 : 400;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
  const g = ctx.createGain(); f.connect(g).connect(sfx);
  for (const m of [1, 1.26]) {
    const o = ctx.createOscillator(); o.type = type === 'becak' || type === 'gerobak' ? 'triangle' : 'square';
    o.frequency.value = base * m; o.connect(f); o.start(t); o.stop(t + 0.45);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
  g.gain.setValueAtTime(0.12, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.2);
  g.gain.setValueAtTime(0.12, t + 0.36);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
}

// macet: klakson bertumpuk
export function crash() {
  if (!ctx) return;
  ['mobil', 'angkot', 'motor'].forEach((k, i) => setTimeout(() => honk(k), i * 120));
}

// koin: ting dua nada
export function coin() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [[1320, 0], [1980, 0.07]].forEach(([f, d]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f; o.connect(g).connect(sfx);
    env(g, t + d, 0.005, 0.18, d + 0.25); o.start(t + d); o.stop(t + d + 0.3);
  });
}

// ---------- musik koplo prosedural ----------
let musicTimer = null, step = 0, nextT = 0;
const BPM = 128, S16 = 60 / BPM / 4;
const scale = [0, 2, 3, 5, 7, 8, 11, 12]; // nuansa melayu (harmonic minor)
const root = 220;
const melody = [0, -1, 2, -1, 4, 3, 2, -1, 4, -1, 5, 4, 3, 2, 1, -1, 0, -1, 2, -1, 4, 5, 6, -1, 7, -1, 6, 5, 4, 2, 0, -1];
const bassLine = [0, 0, 4, 4, 5, 5, 4, 4];
function tone(t, f, dur, type, vol, dest = mus) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; o.connect(g).connect(dest);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.02);
}
function kendang(t, low) { // "dut" (pitch turun) / "tak"
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(low ? 160 : 420, t);
  o.frequency.exponentialRampToValueAtTime(low ? 70 : 260, t + (low ? 0.22 : 0.06));
  o.connect(g).connect(mus);
  g.gain.setValueAtTime(low ? 0.9 : 0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? 0.28 : 0.08));
  o.start(t); o.stop(t + 0.3);
}
function hat(t) {
  const b = ctx.createBuffer(1, 2205, 44100), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'highpass'; f.frequency.value = 7000; g.gain.value = 0.12;
  s.buffer = b; s.connect(f).connect(g).connect(mus); s.start(t);
}
function schedule() {
  while (nextT < ctx.currentTime + 0.15) {
    const s = step % 32, t = nextT;
    // pola koplo: dut .. tak dut tak
    if ([0, 6, 10, 16, 22, 26].includes(s % 32)) kendang(t, true);
    if ([4, 12, 14, 20, 28, 30].includes(s % 32)) kendang(t, false);
    if (s % 2 === 0) hat(t);
    if (s % 4 === 0) { const b = scale[bassLine[(s / 4) | 0]]; tone(t, (root / 2) * 2 ** (b / 12), S16 * 3.5, 'triangle', 0.35); }
    const m = melody[s];
    if (m >= 0 && step % 64 >= 32) tone(t, root * 2 * 2 ** (scale[m] / 12), S16 * 1.8, 'square', 0.05);
    if (m >= 0 && step % 64 < 32 && s % 4 === 2) tone(t, root * 2 ** (scale[(m + 2) % 8] / 12) * 2, S16, 'sawtooth', 0.03);
    nextT += S16; step++;
  }
}
export function startMusic() {
  if (!ctx || musicTimer) return;
  nextT = ctx.currentTime + 0.05; step = 0;
  musicTimer = setInterval(schedule, 50);
}
export function stopMusic() { clearInterval(musicTimer); musicTimer = null; }
// peluit panjang (ditahan) untuk mode FPP
let wOsc = null, wGain = null, wLfo = null;
export function whistleStart() {
  if (!ctx || wOsc) return;
  const t = ctx.currentTime;
  wOsc = ctx.createOscillator(); wGain = ctx.createGain(); wLfo = ctx.createOscillator();
  const lg = ctx.createGain();
  wOsc.type = 'sine'; wOsc.frequency.value = 2750;
  wLfo.frequency.value = 32; lg.gain.value = 160;
  wLfo.connect(lg).connect(wOsc.frequency);
  wOsc.connect(wGain).connect(sfx);
  wGain.gain.setValueAtTime(0.0001, t); wGain.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
  wOsc.start(t); wLfo.start(t);
}
export function whistleStop() {
  if (!wOsc) return;
  const t = ctx.currentTime, o = wOsc, l = wLfo;
  wGain.gain.setValueAtTime(wGain.gain.value, t); wGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  o.stop(t + 0.08); l.stop(t + 0.08);
  wOsc = wGain = wLfo = null;
}
