import { memory } from './world.js';
const TAU = Math.PI * 2;

export function draw(c, w, W, H, calm) {
  const hue = 190 + Math.floor((w.run.depth - 1) / 3) * 45, s = Math.max(.6, Math.min(W, H) / 520), { p, t } = w;
  c.fillStyle = `hsl(${hue} 70% 5%)`; c.fillRect(0, 0, W, H);
  c.save(); c.translate(W / 2, H / 2); c.scale(s, s); c.translate(-p.x, -p.y);
  c.strokeStyle = '#5ef2d633'; c.lineWidth = 3; c.strokeRect(0, 0, w.size, w.size);
  if (!calm) { // plancton
    c.fillStyle = '#9fe8ff30';
    for (let i = 0; i < 180; i++) c.fillRect((i * 263) % w.size, (i * 641 + t * 8) % w.size, 2, 2);
  }
  const vis = o => Math.max(o.seen / memory(w.run.up), 1 - (Math.hypot(o.x - p.x, o.y - p.y) - (o.r || 0)) / 90, 0);
  const circle = (x, y, r, fill, stroke) => {
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.stroke(); }
  };
  const item = (o, fn) => { const a = Math.min(1, vis(o)); if (a > 0) { c.save(); c.globalAlpha = a; c.translate(o.x, o.y); fn(o); c.restore(); } };
  w.rocks.forEach(k => item(k, () => {
    circle(0, 0, k.r, `hsl(${hue} 50% 14%)`, `hsl(${hue} 90% 65%)`);
    c.lineWidth = 1; circle(k.r * .1, k.r * .1, k.r * .6, null, `hsl(${hue} 70% 40%)`);
  }));
  w.pearls.forEach(o => item(o, () => { c.shadowColor = '#ffc857'; c.shadowBlur = 20; circle(0, 0, 8 + Math.sin(t * 4), '#ffc857'); circle(-2, -3, 2, '#fff'); }));
  item(w.exit, () => {
    const col = w.got >= w.need ? '#5ef2d6' : '#777';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 12 + i * 10, t * (i + 1), t * (i + 1) + 4.5); c.strokeStyle = col; c.stroke(); }
  });
  w.hunters.forEach(h => {
    item(h, () => {
      if (h.type === 'jelly') {
        c.fillStyle = '#c38bff'; c.beginPath(); c.arc(0, 0, 15, Math.PI, 0); c.fill(); c.strokeStyle = '#c38bff';
        for (let i = -10; i <= 10; i += 5) { c.beginPath(); c.moveTo(i, 0); c.quadraticCurveTo(i + Math.sin(t * 3 + i) * 7, 12, i, 24); c.stroke(); }
      } else {
        c.rotate(h.a); const col = h.type === 'eel' ? '#ff5d73' : '#ff9d42';
        for (let i = 6; i >= 0; i--) circle(-i * 7, Math.sin(t * 8 - i) * i * .9, 13 - i * 1.5, col);
        circle(6, -4, 3, '#fff'); circle(7, -4, 1.5, '#000');
      }
    });
    if (h.alert > 0) { circle(h.x - 4, h.y - 3, 2, '#ff5d73'); circle(h.x + 4, h.y - 3, 2, '#ff5d73'); }
  });
  w.waves.forEach(v => { c.lineWidth = 3; circle(v.x, v.y, v.r, null, `rgba(94,242,214,${1 - v.r / v.max})`); });
  w.lures.forEach(l => circle(l.x, l.y, 5, '#fff'));
  if (w.got >= w.need) { const a = Math.atan2(w.exit.y - p.y, w.exit.x - p.x); circle(p.x + Math.cos(a) * 42, p.y + Math.sin(a) * 42, 4, '#5ef2d6'); }
  c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha = w.inv > 0 && Math.sin(t * 25) > 0 ? .3 : 1;
  const g = c.createRadialGradient(0, 0, 5, 0, 0, 90); g.addColorStop(0, '#ffc85740'); g.addColorStop(1, '#ffc85700'); circle(0, 0, 90, g);
  c.fillStyle = '#ffc857'; c.beginPath(); c.ellipse(0, 0, 17, 11, 0, 0, TAU); c.fill();
  c.fillRect(-23, -7, 7, 14); circle(6, 0, 5, '#06243a', '#fff');
  c.restore();
}
