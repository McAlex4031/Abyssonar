import { createWorld, step, ping, throwLure, maxAir } from './world.js';
import { draw } from './render.js';
import { load, save, parseImport, clean, UPGRADES } from './storage.js';
import { sfx, unlock, setVolume } from './audio.js';

const $ = id => document.getElementById(id), canvas = $('c'), c = canvas.getContext('2d');
const NAMES = { hull: 'Coque : +1 vie', air: 'Réservoir : +20 oxygène', sonar: 'Sonar : portée accrue', lure: 'Leurres : +1 par plongée', engine: 'Moteur : plus rapide', memory: 'Mémoire : échos plus durables' };
const FINAL = 9;
let data = load(), mode = 'menu', run, world, choices = [], last = 0, joy = null, armed = false;
const keys = new Set(), today = () => +new Date().toISOString().slice(0, 10).replace(/-/g, '');
const fresh = (seed, daily) => ({ depth: 1, seed, hp: 3, daily, up: Object.fromEntries(UPGRADES.map(k => [k, 0])) });
setVolume(data.vol);
const demo = createWorld(fresh(7, false));

const btn = (a, label) => `<button data-a="${a}">${label}</button>`;
function show(html) { $('panel').innerHTML = html; $('panel').hidden = !html; $('hud').hidden = !!html; keys.clear(); joy = null; }
const screens = {
  menu: () => `<h1>Abyssonar</h1><p>Écouter, c'est voir. Mais tout ce qui vit t'entend.</p>${data.run ? btn('resume', `Continuer, profondeur ${data.run.depth}`) : ''}${btn('new', 'Nouvelle expédition')}${btn('daily', 'Plongée du jour')}${btn('help', 'Comment jouer')}${btn('stats', 'Carnet de bord')}${btn('settings', 'Réglages et sauvegarde')}<p>Record : profondeur ${data.best}</p>`,
  help: () => `<h2>Comment jouer</h2><p>Ramasse toutes les perles, puis rejoins le vortex. Le sonar éclaire la zone mais attire anguilles (rouges) et fonceurs (orange). Les méduses sont sourdes.</p><p>Avancer doucement est silencieux ; à pleine vitesse, on t'entend de près. Le leurre émet un écho ailleurs. L'oxygène baisse : les perles en rendent.</p><p>Clavier : ZQSD/WASD ou flèches, Maj pour le silence, Espace pour le sonar, E pour le leurre, Échap pour la pause. Tactile : glisse le doigt (peu = discret).</p>${btn('menu', 'Retour')}`,
  stats: () => {
    const s = data.stats, goals = [['Première perle', s.pearls >= 1], ['Oreille fine : profondeur 3', data.best >= 3], ['Abyssal : profondeur 6', data.best >= 6], ['Le Cœur : profondeur 9 franchie', s.wins >= 1], ['Cartographe : 200 échos', s.pings >= 200], ['Collectionneur : 50 perles', s.pearls >= 50]];
    return `<h2>Carnet de bord</h2><p>${s.dives} expéditions, ${s.deaths} naufrages, ${s.pearls} perles, ${s.pings} échos, ${s.wins} victoires</p><p>Plongée du jour : ${data.daily.day === today() ? data.daily.depth : 0}</p>${goals.map(([n, ok]) => `<p>${ok ? '★' : '☆'} ${n}</p>`).join('')}${btn('menu', 'Retour')}`;
  },
  settings: () => `<h2>Réglages</h2>${btn('vol', `Volume : ${Math.round(data.vol * 100)} %`)}${btn('calm', `Effets réduits : ${data.calm ? 'oui' : 'non'}`)}${btn('export', 'Exporter la sauvegarde')}<textarea id="json" aria-label="Sauvegarde JSON" placeholder="Colle ici une sauvegarde à importer"></textarea>${btn('import', 'Importer')}<p id="msg"></p>${btn('reset', 'Effacer les données')}${btn('menu', 'Retour')}`,
  pause: () => `<h2>Pause</h2>${btn('back', 'Reprendre')}${btn('quit', 'Retour au menu')}<p>La reprise après le menu repart du début de la profondeur.</p>`,
  upgrade: () => `<h2>Profondeur ${run.depth - 1} franchie</h2><p>Choisis une amélioration.</p>${choices.map(k => btn('up:' + k, NAMES[k])).join('')}`,
  over: () => `<h2>Le silence se referme</h2><p>Tu as atteint la profondeur ${run.depth}.</p>${btn(run.daily ? 'daily' : 'new', 'Replonger')}${btn('menu', 'Menu')}`,
  victory: () => `<h2>Tu as touché le Cœur des abysses</h2><p>Les profondeurs continuent, sans fond.</p>${btn('next', 'Descendre encore')}${btn('menu', 'Menu')}`
};
const go = name => { mode = name; show(screens[name]()); };

function dive() {
  world = createWorld(run); mode = 'play'; show('');
  if (!run.daily) data.run = structuredClone(run);
  data.best = Math.max(data.best, run.depth);
  if (run.daily) data.daily = { day: today(), depth: Math.max(run.depth, data.daily.day === today() ? data.daily.depth : 0) };
  save(data);
}
function start(daily) {
  run = fresh(daily ? today() : Date.now() % 1e9, daily);
  data.stats.dives++; dive();
}
function nextChoices() {
  choices = [...UPGRADES].sort(() => Math.random() - .5).slice(0, 3); go('upgrade');
}
function handle(e) {
  if (e === 'ping') return sfx.ping();
  sfx[e]();
  if (e === 'hit') navigator.vibrate?.(120);
  if (e === 'pearl') data.stats.pearls++;
  if (e === 'dead') { data.stats.deaths++; if (!run.daily) data.run = null; save(data); go('over'); }
  if (e === 'win') {
    run.hp = world.hp + (run.depth % 3 === 0 ? 1 : 0); run.depth++;
    if (!run.daily) data.run = structuredClone(run);
    if (run.depth === FINAL + 1) { data.stats.wins++; save(data); go('victory'); } else { save(data); nextChoices(); }
  }
}
const doPing = () => { if (mode === 'play' && ping(world)) { data.stats.pings++; sfx.ping(); } };
const doLure = () => { if (mode === 'play' && throwLure(world)) sfx.lure(); };
const pause = () => { if (mode === 'play') { save(data); go('pause'); } else if (mode === 'pause') { mode = 'play'; show(''); } };

$('panel').addEventListener('click', e => {
  const a = e.target.closest('button')?.dataset.a; if (!a) return;
  unlock();
  if (['menu', 'help', 'stats', 'settings'].includes(a)) { armed = false; go(a); }
  else if (a === 'new' || a === 'daily') start(a === 'daily');
  else if (a === 'resume') { run = structuredClone(data.run); dive(); }
  else if (a === 'back') pause();
  else if (a === 'quit') go('menu');
  else if (a === 'next') nextChoices();
  else if (a.startsWith('up:')) { const k = a.slice(3); run.up[k]++; if (k === 'hull') run.hp++; dive(); }
  else if (a === 'vol') { data.vol = data.vol >= 1 ? 0 : Math.min(1, +(data.vol + .2).toFixed(1)); setVolume(data.vol); save(data); go('settings'); sfx.pearl(); }
  else if (a === 'calm') { data.calm = !data.calm; save(data); go('settings'); }
  else if (a === 'export') {
    $('json').value = JSON.stringify(data);
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([$('json').value], { type: 'application/json' })), download: 'abyssonar-save.json' });
    link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } else if (a === 'import') {
    try { data = parseImport($('json').value); save(data); setVolume(data.vol); $('msg').textContent = 'Sauvegarde importée.'; }
    catch { $('msg').textContent = 'JSON invalide : colle le contenu complet d’une sauvegarde Abyssonar.'; }
  } else if (a === 'reset') {
    if (!armed) { armed = true; e.target.textContent = 'Confirmer l’effacement définitif'; }
    else { armed = false; data = clean(); save(data); setVolume(data.vol); go('menu'); }
  }
});
addEventListener('keydown', e => {
  if (e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Escape' || e.code === 'KeyP') return pause();
  if (mode !== 'play') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'Space' && !e.repeat) doPing();
  if (e.code === 'KeyE' && !e.repeat) doLure();
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
canvas.addEventListener('pointerdown', e => { if (!joy) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', e => { if (joy?.id === e.pointerId) { joy.dx = (e.clientX - joy.x) / 60; joy.dy = (e.clientY - joy.y) / 60; } });
['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, e => { if (joy?.id === e.pointerId) joy = null; }));
$('bP').addEventListener('pointerdown', doPing);
$('bL').addEventListener('pointerdown', doLure);
$('bM').addEventListener('click', pause);
// Activation au clavier des boutons de jeu
[['bP', doPing], ['bL', doLure]].forEach(([id, fn]) => $(id).addEventListener('click', e => { if (e.detail === 0) fn(); }));
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });

function input() {
  const has = (...k) => k.some(x => keys.has(x)) ? 1 : 0;
  let x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), y = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
  if (x || y) { const k = (has('ShiftLeft', 'ShiftRight') ? .5 : 1) / Math.hypot(x, y); return { x: x * k, y: y * k }; }
  return joy ? { x: joy.dx, y: joy.dy } : { x: 0, y: 0 };
}
function hud() {
  $('info').textContent = `Profondeur ${run.depth} · ${'♥'.repeat(Math.max(0, world.hp))} · Perles ${world.got}/${world.need}`;
  $('o2').firstChild.style.width = Math.max(0, world.o2 / maxAir(run.up) * 100) + '%';
  $('bL').textContent = `Leurre ${world.lureN}`;
  $('hint').textContent = run.depth === 1 && world.t < 14 ? (world.t < 7 ? 'Touche Sonar (ou Espace) pour voir' : 'Glisse doucement pour avancer sans bruit') : world.got >= world.need ? 'Le vortex est ouvert' : '';
}
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (mode === 'play') {
    step(world, input(), dt);
    world.events.splice(0).forEach(handle);
    if (mode === 'play') hud();
  }
  const shown = ['menu', 'help', 'stats', 'settings'].includes(mode) ? demo : world;
  if (shown === demo) { demo.t += dt; if (demo.waves.length === 0) ping(demo); demo.cd -= dt; demo.o2 = 99; demo.hp = 3; step(demo, { x: 0, y: 0 }, dt); demo.events.length = 0; demo.done = false; }
  draw(c, shown, innerWidth, innerHeight, data.calm);
  requestAnimationFrame(loop);
}
function resize() { const d = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * d; canvas.height = innerHeight * d; c.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', resize); resize(); go('menu'); requestAnimationFrame(loop);
