let ctx, out, timer, volume = .6;
export function setVolume(v) { volume = v; if (out) out.gain.value = v; }
function tone(f, dur, type = 'sine', to = f, vol = .2, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur);
}
export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!ctx && AC) {
    ctx = new AC(); out = ctx.createGain(); out.gain.value = volume; out.connect(ctx.destination);
    const notes = [55, 65.4, 73.4, 82.4, 98];
    timer = setInterval(() => !document.hidden && tone(notes[Math.random() * 5 | 0], 3.5, 'triangle', undefined, .12), 2600);
  }
  ctx?.resume();
}
export const sfx = {
  ping: () => { tone(880, .7, 'sine', 620); tone(880, .5, 'sine', 620, .06, .25); },
  lure: () => tone(300, .5, 'square', 900, .08),
  pearl: () => [660, 880, 1320].forEach((f, i) => tone(f, .25, 'triangle', f, .2, i * .08)),
  hit: () => tone(180, .4, 'sawtooth', 40, .3),
  win: () => [440, 554, 659, 880].forEach((f, i) => tone(f, .5, 'sine', f, .2, i * .12)),
  dead: () => tone(220, 1.6, 'sawtooth', 30, .25)
};
