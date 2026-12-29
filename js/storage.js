const KEY = 'abyssonar';
export const UPGRADES = ['hull', 'air', 'sonar', 'lure', 'engine', 'memory'];
const num = (v, d, max = 1e9) => Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : d;

// Toute donnée chargée ou importée est reconstruite champ par champ.
export function clean(d = {}) {
  const s = d?.stats || {}, r = d?.run;
  return {
    v: 1, vol: num(d?.vol, .6, 1), calm: !!d?.calm, best: num(d?.best, 0),
    daily: { day: num(d?.daily?.day, 0), depth: num(d?.daily?.depth, 0) },
    stats: Object.fromEntries(['dives', 'deaths', 'pearls', 'pings', 'wins'].map(k => [k, num(s[k], 0)])),
    run: r && r.hp > 0 ? {
      depth: Math.max(1, Math.floor(num(r.depth, 1, 999))), seed: num(r.seed, 1), hp: num(r.hp, 3, 20), daily: false,
      up: Object.fromEntries(UPGRADES.map(k => [k, Math.floor(num(r.up?.[k], 0, 10))]))
    } : null
  };
}
export function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY)) || {}); } catch { return clean(); }
}
export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* stockage indisponible */ }
}
export function parseImport(text) {
  const d = JSON.parse(text);
  if (d?.v !== 1 || !d.stats) throw new Error('format');
  return clean(d);
}
