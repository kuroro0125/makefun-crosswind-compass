// WebAudio sound effects and a slow harbour arpeggio; lazy context, mutable.
let ctx = null;
let master = null;
let muted = false;
let bgmTimer = null;
let bgmStep = 0;

function ensureCtx() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, dur = 0.18, type = 'sine', vol = 0.22, delay = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur = 0.09, vol = 0.12, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1600;
  const gain = ac.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const audio = {
  setMuted(value) {
    muted = !!value;
    if (master) master.gain.value = muted ? 0 : 0.5;
    if (muted) this.stopBgm();
  },
  isMuted() { return muted; },
  unlock() { ensureCtx(); },
  click() { tone(660, 0.07, 'triangle', 0.12); },
  place() { noiseBurst(0.08, 0.16); tone(196, 0.14, 'triangle', 0.2, 0.01); tone(294, 0.12, 'sine', 0.12, 0.03); },
  rivalPlace() { noiseBurst(0.07, 0.1); tone(147, 0.16, 'triangle', 0.14, 0.01); },
  discard() { noiseBurst(0.16, 0.14); tone(392, 0.2, 'sine', 0.1, 0, 196); },
  undo() { tone(294, 0.14, 'sine', 0.12, 0, 220); },
  lineComplete(points = 5) {
    const base = points >= 25 ? 523 : points >= 10 ? 440 : 392;
    [0, 4, 7, 12].forEach((semi, i) =>
      tone(base * Math.pow(2, semi / 12), 0.34, 'triangle', 0.16, i * 0.07));
  },
  tier() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sine', 0.14, i * 0.09)); },
  win() {
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'triangle', 0.18, i * 0.13));
    tone(131, 1.1, 'sine', 0.16, 0);
  },
  lose() {
    [392, 349, 311, 262].forEach((f, i) => tone(f, 0.5, 'triangle', 0.15, i * 0.16));
    tone(98, 1.1, 'sine', 0.14, 0);
  },
  startBgm() {
    if (muted || bgmTimer) return;
    if (!ensureCtx()) return;
    // Slow harbour arpeggio in D major pentatonic, very low volume.
    const notes = [293.7, 440, 587.3, 440, 369.99, 440, 493.9, 440];
    const tick = () => {
      if (!muted) tone(notes[bgmStep % notes.length], 1.6, 'sine', 0.045);
      if (bgmStep % 8 === 0 && !muted) tone(146.8, 3.2, 'sine', 0.05);
      bgmStep += 1;
    };
    tick();
    bgmTimer = setInterval(tick, 950);
  },
  stopBgm() {
    if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  },
};
