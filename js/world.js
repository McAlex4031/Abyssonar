export function rng(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const maxAir = up => 75 + up.air * 20;
export const memory = up => 2.5 + up.memory;

export function createWorld(run) {
  const r = rng(run.seed + run.depth * 7919), size = 1100 + Math.min(run.depth, 10) * 70;
  const spot = m => ({ x: m + r() * (size - 2 * m), y: m + r() * (size - 2 * m), seen: 0 });
  const p = { x: 90, y: size / 2, a: 0 }, exit = { x: size - 90, y: 90 + r() * (size - 180), seen: 0 };
  const pearls = [], rocks = [], hunters = [];
  while (pearls.length < 3 + Math.floor(run.depth / 3)) { const s = spot(80); if (dist(s, p) > 300) pearls.push(s); }
  // Écart minimal entre rochers et bords : la carte reste toujours franchissable.
  for (let i = 0; i < 600 && rocks.length < 24 + run.depth * 3; i++) {
    const rad = 30 + r() * 55, s = { ...spot(rad + 40), r: rad };
    if ([p, exit, ...pearls].every(o => dist(s, o) > rad + 50) && rocks.every(o => dist(s, o) > rad + o.r + 40)) rocks.push(s);
  }
  const n = Math.min(1 + run.depth, 11);
  while (hunters.length < n) {
    const s = spot(60), i = hunters.length;
    if (dist(s, p) < 450) continue;
    const type = run.depth >= 3 && i % 3 === 2 ? 'charger' : run.depth >= 2 && i % 3 === 1 ? 'jelly' : 'eel';
    hunters.push({ ...s, type, a: r() * 6.28, alert: 0, tx: 0, ty: 0 });
  }
  return { run, size, p, exit, pearls, rocks, hunters, waves: [], lures: [], events: [],
    need: pearls.length, got: 0, o2: maxAir(run.up), hp: run.hp, lureN: 2 + run.up.lure, inv: 0, cd: 0, t: 0, done: false };
}
function collide(w, o, rad) {
  for (const k of w.rocks) {
    const d = dist(o, k), min = k.r + rad;
    if (d < min && d > 0) { o.x = k.x + (o.x - k.x) / d * min; o.y = k.y + (o.y - k.y) / d * min; }
  }
  o.x = Math.min(w.size - rad, Math.max(rad, o.x)); o.y = Math.min(w.size - rad, Math.max(rad, o.y));
}
const wave = (w, x, y) => w.waves.push({ x, y, r: 0, max: 300 + w.run.up.sonar * 70 });
export function ping(w) {
  if (w.cd > 0) return false;
  w.cd = 1.2; w.o2 -= 1; wave(w, w.p.x, w.p.y); return true;
}
export function throwLure(w) {
  if (!w.lureN) return false;
  w.lureN--; w.lures.push({ x: w.p.x, y: w.p.y, a: w.p.a, t: .8 }); return true;
}
function hurt(w) { w.hp--; w.inv = 2; w.events.push('hit'); }

export function step(w, input, dt) {
  if (w.done) return;
  const { p, run } = w, mag = Math.min(1, Math.hypot(input.x, input.y)), loud = mag > .85;
  w.t += dt; w.cd -= dt; w.inv -= dt;
  if (mag > .1) {
    p.a = Math.atan2(input.y, input.x);
    const v = (115 + run.up.engine * 18) * mag * dt;
    p.x += Math.cos(p.a) * v; p.y += Math.sin(p.a) * v; collide(w, p, 13);
  }
  w.o2 -= dt * (loud ? 1.3 : 1);
  if (w.o2 <= 0) { w.o2 = 15; hurt(w); }
  const all = [w.exit, ...w.rocks, ...w.pearls, ...w.hunters];
  all.forEach(o => o.seen = Math.max(0, o.seen - dt));
  for (const v of w.waves) {
    const before = v.r; v.r += 420 * dt;
    for (const o of all) {
      const d = dist(o, v) - (o.r || 0);
      if (d <= v.r && (d > before || before === 0)) {
        o.seen = memory(run.up);
        if (o.type && o.type !== 'jelly') { o.tx = v.x; o.ty = v.y; o.alert = 5; }
      }
    }
  }
  w.waves = w.waves.filter(v => v.r < v.max);
  for (const l of w.lures) {
    l.t -= dt; l.x += Math.cos(l.a) * 260 * dt; l.y += Math.sin(l.a) * 260 * dt; collide(w, l, 5);
    if (l.t <= 0) { wave(w, l.x, l.y); w.events.push('ping'); }
  }
  w.lures = w.lures.filter(l => l.t > 0);
  for (const h of w.hunters) {
    let speed = 30;
    if (h.type === 'jelly') { h.a += dt * .5; speed = 22; }
    else {
      if (dist(h, p) < (loud ? 170 : 65)) { h.tx = p.x; h.ty = p.y; h.alert = 2; }
      if (h.alert > 0) {
        h.alert -= dt; h.a = Math.atan2(h.ty - h.y, h.tx - h.x);
        speed = Math.hypot(h.tx - h.x, h.ty - h.y) < 8 ? 0 : (h.type === 'charger' ? 135 : 80) + Math.min(run.depth, 10) * 3;
      } else h.a += Math.sin(w.t + h.tx) * dt;
    }
    h.x += Math.cos(h.a) * speed * dt; h.y += Math.sin(h.a) * speed * dt; collide(w, h, 14);
    if (w.inv <= 0 && dist(h, p) < 27) hurt(w);
  }
  w.pearls = w.pearls.filter(o => {
    if (dist(o, p) > 26) return true;
    w.got++; w.o2 = Math.min(maxAir(run.up), w.o2 + 18); w.events.push('pearl'); return false;
  });
  if (w.hp <= 0) { w.done = true; w.events.push('dead'); }
  else if (w.got >= w.need && dist(p, w.exit) < 36) { w.done = true; w.events.push('win'); }
}
