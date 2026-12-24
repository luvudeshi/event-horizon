// ---- part 1: imports, helpers, one visitor, changing the scene
import { Renderer } from './render.js';
import { Lines, projectFast, slopeFor, warmLenses } from './lines.js';
import { Glass } from './glass.js';
import { Sparks } from './particles.js';
import { Cine } from './cine.js';
import { Sound } from './audio.js';
import { Board } from './board.js';
import { Hud } from './hud.js';
import { Game, Bot, ACTS } from './game.js';
import { Title } from './title.js';
import { End } from './end.js';
import { Cards, cards, calm, mix, mix3, s01, soft, tell, wide as span } from './cards.js';
import { Fall, OPEN, GO, MERGE } from './fall.js';
import { playGlass, playWords } from './play.js';
import { drawTrace, drawBolts, drawRide, drawChain, clearBolts } from './light.js';
import { COL, PERKS, ENTER, objects } from './scene.js';
import { camera, mul, add, nrm, cross, dot, clamp, len, sub } from './physics.js';

function quiet() {
  try { return localStorage.getItem('event-horizon:sound') !== 'on'; }
  catch { return true; }
}
const $ = q => document.querySelector(q);
const num = n => Math.round(n).toLocaleString('en-US');

const board = new Board();
const snd = new Sound();
const hud = new Hud($('#ov'));
const decks = [cards, new Cards()];
const chan = globalThis.BroadcastChannel ? new BroadcastChannel('event-horizon') : null;
const to = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const wide = () => hud.fixed?.[0] || innerWidth;
const high = () => hud.fixed?.[1] || innerHeight;

let gfx, lines, G;
try {
  gfx = new Renderer($('#gl'));
  lines = new Lines(gfx.gl);
  G = new Glass(gfx.gl);
} catch (error) {
  $('#fail').textContent = 'Event Horizon needs a browser with WebGL 2. ' + error.message;
  throw error;
}

$('#gl').addEventListener('webglcontextrestored', () => {
  lines.init(gfx.gl);
  G.init(gfx.gl);
});

let S, cams = [camera(0, .17)];

function fresh(phase, mode = 'solo') {
  return {
    phase, mode, g: new Game({ seed: (Math.random() * 2 ** 31) | 0, mode }), scr: null, demo: false, bots: [], sparks: new Sparks(1600), cine: null, held: [], later: null, back: null, close: null, gate: null, pops: [],
    t: 0, hurry: false, rung: null, idle: 0, shown: 0, dawn: 0, dusk: 0, shake: 0, kick: 0, punch: 0, shock: 0, seat: 0, flash: 0, heat: 0, jet: 0, focus: 0, palette: 0, eyes: 0, stare: 0, bump: 0, box: 0, n: 0, fell: 0, linger: 0, lunged: -Infinity, keepCall: 0, hush: 0,
    choir: 0, base: 0, blaze: 0, vault: 1, spark: null, cold: 0, fire: null, run: null, waves: [], turn: null, fall: null, count: null, told: new Set(), feed: 0,
    at: [.5, .5], wave: 9, p2: [0, 0], keys: {}, padFire: false, home: 1, near: 1, intro: null, want: false, tapped: false
  };
}

function enter(s, name = s.phase) {
  S = s;
  for (const d of decks) {
    d.reset();
    d.low = null;
    d.side = .5;
    d.ground = 0;
  }
  clearBolts(lines);
  document.body.dataset.phase = name;
}

function attract(entry = true) {
  const s = fresh('title');
  s.scr = new Title({ board, entry });
  s.dusk = entry ? 0 : 1;
  enter(s);
}

function rehearse() {
  const s = fresh('title');
  s.base = .45;
  s.demo = true;
  s.bots = [new Bot(0, (Math.random() * 1e6) | 0, .85)];
  s.g.nextAct();
  s.g.card = 0;
  s.g.players[0].perks.push('blast');
  s.g.drain();
  s.palette = 1;
  s.dusk = 1;
  enter(s, 'demo');
}

function play(mode = 'solo') {
  if (!quiet()) snd.start();
  const s = fresh('play', mode);
  if (mode === 'duel') s.base = .5;
  if (mode === 'duel') s.palette = 1;
  if (calm()) s.dusk = 1;
  else s.dawn = 1;
  enter(s);
  setAspect();
  if (mode === 'duel') for (const d of decks) {
    const a = wide() / 2 / high();
    d.low = a < .3 ? -.2 : a < .6 ? -.3 : -.36;
    d.side = .1;
  }
}

function finish() {
  S.phase = 'end';
  S.t = S.idle = 0;
  S.gate = S.close = S.cine = S.back = null;
  S.sparks.clear();
  for (const d of decks) d.reset();
  S.art = S.g.paths.map(p => ({ ...p, pts: p.pts.filter((_, i) => i % 3 === 0 || i === p.pts.length - 1) }));
  S.scr = new End(S, board);
  document.body.dataset.phase = 'end';
  sendArt();
}

// Skip or finish the collision ride.
function hasten() {
  if (S.hurry || S.g.fall >= MERGE) { finish(); return; }
  S.hurry = true;
  S.cine?.skip();
}

function pass(then, dur = .32, light = false, idle = false) {
  if (!idle) unidle();
  if (!S.gate) S.gate = { t: 0, dur, light: light && !calm(), then, idle };
}

function unidle() {
  if (S.gate?.idle) {
    S.dusk = Math.max(S.dusk, S.gate.t / S.gate.dur);
    S.gate = null;
  }
}

function home() {
  if (S.phase === 'end') S.scr.leave();
  else pass(() => attract(!S.demo), .32);
}

function sendArt() {
  chan?.postMessage({ k: 'paths', paths: S.art });
}

chan?.addEventListener('message', ({ data }) => {
  if (data?.k === 'hello' && S.phase === 'end') sendArt();
});

function sound(on) {
  try { localStorage.setItem('event-horizon:sound', on ? 'on' : 'off'); } catch {}
  snd.mute(!on);
  if (on) snd.start();
}

function split() {
  return S.mode === 'duel' && !S.cine && !S.back && !(S.close && S.close.one);
}

function views() {
  const n = split() ? 2 : 1;
  return Array.from({ length: n }, (_, i) => ({ x: i / n, y: 0, w: 1 / n, h: 1, asp: wide() / n / high() }));
}

function setAspect() {
  const n = S.mode === 'duel' ? 2 : 1;
  for (const p of S.g.players) p.aspect = wide() / n / high();
}

// ---- part 2: cameras
function feel(cam) {
  const k = calm() ? 0 : S.shake ** 2, T = S.t * 31, a = k * .035 * Math.sin(1.3 * T), b = k * .03 * Math.sin(1.7 * T + 2), r = k * .05 * Math.sin(1.1 * T + 4), far = 1 + .55 * S.dawn ** 3;
  const F = nrm(add(add(cam.F, cam.S, a), cam.U, b));
  let s = nrm(cross(F, cam.U)), U = cross(s, F);
  s = nrm(add(s, U, r));
  U = cross(s, F);
  return { ...cam, E: mul(cam.E, far), R: cam.R * far, F, S: s, U, focal: cam.focal * (1 + S.focus * .16 - (calm() ? 0 : S.punch * .05)) };
}

function level(E, F, up, o) {
  const f = nrm(F), s = nrm(cross(f, up));
  return { ...o, E, F: f, S: s, U: cross(s, f), R: len(E) };
}

function turn(a, b, k) {
  const w = Math.acos(clamp(dot(a, b), -1, 1));
  if (w < 1e-3) return b;
  let s = sub(b, mul(a, dot(a, b)));
  if (len(s) > 1e-3) s = nrm(s);
  else {
    const v = Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
    s = nrm(cross(a, v));
  }
  return add(mul(a, Math.cos(w * k)), mul(s, Math.sin(w * k)));
}

function dive(cam, k, one = false) {
  const f = nrm(mul(cam.E, -1)), q = s01(0, one ? .85 : .75, k), z = one ? clamp(2 * k - 1, 0, 1) : k, goal = Math.max(cam.focal, 1.5 * Math.hypot(cam.aspect, 1) * cam.R / 2.6);
  return level(cam.E, turn(cam.F, nrm(add(f, cam.U, .95 / cam.R)), q), mix3(cam.U, [0, 1, 0], q), { aspect: cam.aspect, focal: cam.focal * (goal / cam.focal) ** (z ** 1.8) });
}

function flyBack({ from, blind }, cam, x) {
  const k = s01(0, 1, x), a = nrm(from.E), b = nrm(cam.E), n0 = cross(a, b), w = Math.atan2(len(n0), dot(a, b)), n = len(n0) > .02 ? nrm(n0) : [0, 1, 0], t = cross(n, a), r = mix(from.R, cam.R, k) + 2.5 * Math.sin(Math.PI * k) * s01(1, 2.6, w), E = mul(add(mul(a, Math.cos(w * k)), mul(t, Math.sin(w * k))), r);
  return level(E, turn(nrm(from.F), cam.F, blind ? s01(0, .78, x) : k), mix3(from.U, cam.U, k), { aspect: cam.aspect, focal: mix(from.focal, cam.focal, k) });
}

function sight(E, p) {
  const R = len(E), r = len(p), n = mul(E, 1 / R), q = mul(p, 1 / r), c = clamp(dot(n, q), -1, 1), side = sub(q, mul(n, c)), l = len(side);
  if (l < 1e-3) return nrm(sub(p, E));
  return nrm(add(mul(n, -slopeFor(R, r, Math.acos(c)) * R), side, 1 / l));
}

function approach(cam) {
  const I = S.intro, T = I.t, p = S.g.bossAt(), way = sub(p, cam.E), D = len(way), off = I.skip < 0 ? 1 : 1 - s01(0, .34, I.skip), go = soft(.02, .84, T) * (1 - soft(1.3, 2.02, T)) * off, turned = s01(0, .6, T) * (1 - s01(1.38, 2.02, T)) * off;
  I.k = Math.max(go, turned);
  const E = add(cam.E, way, go * (1 - (5.2 - .5 * s01(.6, 1.7, T)) / D));
  return level(E, mix3(cam.F, sight(E, p), turned), mix3(cam.U, [0, 1, 0], turned), { aspect: cam.aspect, focal: cam.focal });
}

const spot = [0, 0];

function screenOf(i, p) {
  const n = cams.length, k = i < n ? i : 0;
  if (projectFast(cams[k], p[0], p[1], p[2], spot)) return [(k + .5 + spot[0] / cams[k].aspect / 2) / n, .5 + spot[1] / 2];
  return [(k + .5) / n, .5];
}

// Find the direction a world point occupies in the player's sky.
function seen(p) {
  const cam = S.g.cam(0);
  if (!projectFast(cam, p[0], p[1], p[2], spot)) return nrm(p);
  return nrm([
    cam.F[0] * cam.focal + cam.S[0] * spot[0] + cam.U[0] * spot[1],
    cam.F[1] * cam.focal + cam.S[1] * spot[0] + cam.U[1] * spot[1],
    cam.F[2] * cam.focal + cam.S[2] * spot[0] + cam.U[2] * spot[1]
  ]);
}

function lightRun(at, k, life) {
  if (calm()) return;
  S.run = { d: seen(at), t: 0, k, life };
}

// Add a bounded transient wave unless reduced motion is enabled.
function wave(k) {
  if (calm()) return;
  S.waves.push({ t: 0, k });
  if (S.waves.length > 2) S.waves.shift();
}

// ---- part 3: words that keep clear, and what the rules say has happened
function room(d, text, h, spots, secs = 2, i = 0, from = 0) {
  const g = S.g, asp = g.players[i].aspect, cam = g.cam(i), W = Math.min(asp * .8, 1.3, d.width(text) * h / 2);
  const avoid = S.mode === 'duel' ? [{ rad: .95, at: t => g.posOf(1 - i, t) }] : g.things.filter(q => !q.flash).map(q => ({ rad: q.rad, at: t => g.at(q, t) }));
  if (g.boss?.hp > 0) avoid.push({ rad: 1.9, at: t => g.bossAt(t) });
  if (g.dance) avoid.push({ rad: 1.5, at: t => g.second(t)?.p || [0, 0, 0] }, { rad: 2.2, at: () => [0, 0, 0] });
  const best = spots.map((y, n) => {
    let cost = y > 0 ? 3 + n * .1 : n * .5;
    for (const thing of avoid) for (let k = 0; k <= 5; k++) {
      const p = thing.at(g.t + from + secs * k / 5), r = 1.2 * thing.rad / Math.max(2, len(sub(p, cam.E))) * cam.focal;
      if (projectFast(cam, p[0], p[1], p[2], spot) && Math.abs(spot[0]) < W + r + .05 && spot[1] > y - .18 - r && spot[1] < y + h * 1.5 + .02 + r) cost++;
    }
    return { y, cost };
  }).reduce((a, b) => b.cost < a.cost ? b : a);
  room.full = best.cost - (best.y > 0 ? 3 : 0) > 4;
  return best.y;
}

const LABEL = { SLINGSHOT: 'Slingshot', BACKSTAB: 'From behind', 'FULL CIRCLE': 'Full circle', COMET: 'Comet', ROUND: 'Round the hole', BETWEEN: 'Between two holes' };

function say(text, o = {}, i = 0) {
  if (S.phase !== 'play') return;
  if (S.t < S.keepCall && S.g.boss?.dive) return;
  if (S.cine || S.back) { S.later = [text, o, i]; return; }
  if (S.mode !== 'duel' && S.g.card > 0) {
    if (o.keep) S.later = [text, o, i];
    return;
  }
  const d = S.mode === 'duel' ? decks[i] : decks[0], low = d.low ?? d.base(S.g.players[0].aspect);
  const aspect = S.g.players[0].aspect, dance = S.g.fall !== null, tall = aspect < .7;
  const spots = dance && tall ? [.42, .36] : [dance ? -.7 : low > 0 ? -.6 : low, dance ? .42 : tall ? .46 : .36];
  const y = o.low ?? room(d, text, .1, spots, o.life || 1.25, S.mode === 'duel' ? i : 0);
  if (S.g.dance && room.full) return;
  d.call(text, { ...o, low: y });
}

function shake(k) { S.shake = Math.max(S.shake, k); }

function ripple(k, at, i = 0) {
  S.shock = Math.max(S.shock, k);
  S.at = at ? screenOf(i, at) : [.5, .5];
  S.seat = i;
}

function apply(e) {
  const live = S.phase === 'play', k = S.sparks, duel = S.mode === 'duel';
  if (live) snd.play(e);
  switch (e.type) {
    case 'act':
      if (!live) break;
      if (duel) {
        for (let i = 0; i < decks.length; i++) decks[i].act({ name: 'Duel', act: 4 + i, sub: 'First to five hits. ' + (i === 1 ? 'Use the arrow keys and Enter, or a gamepad.' : 'Use the mouse.') });
        tell('Duel', 'First to five hits. Player 1 uses the mouse. Player 2 uses the arrow keys and Enter, or a gamepad.');
      } else {
        const last = e.act === 2, tall = S.g.players[0].aspect < .7;
        if (last && !calm()) S.intro = { t: 0, k: 0, skip: -1 };
        cards.act({ ...e, sub: last && tall ? 'Hit the eye before it fires.' : e.sub, wait: last ? (calm() ? .5 : 1.7) : 0 });
        const spots = tall ? [-.36, e.act === 0 ? .53 : .46] : last ? [-.52, S.g.players[0].combo > 1 ? .36 : .46] : [-.6, -.7, ...(S.g.players[0].aspect > 1.4 ? [-.78] : []), .36, ...(e.act === 0 ? [.5] : [])];
        const from = last ? (calm() ? .5 : 1.5) : 0;
        cards.low = room(cards, e.name, .15, spots, 2, 0, from);
      }
      break;
    case 'pick':
      if (live) {
        cards.low = S.g.players[0].aspect < .7 ? -.5 : null;
        cards.pick();
      }
      break;
    case 'go':
      if (e.early) S.linger = .8;
      else if (S.phase === 'play' && !duel && S.g.act === 2 && !calm()) S.linger = 1.3;
      else for (const d of decks) d.clear();
      if (!duel) cards.next = S.g.act === 2 && S.g.players[0].aspect >= .7 ? -.52 : null;
      break;
    case 'first':
      S.blaze = 1;
      S.flash = Math.max(S.flash, .22);
      shake(1.2);
      ripple(1, e.at);
      wave(.5);
      lightRun(mul(S.g.seat().n, -6), 1.6, 1.9);
      k.burst(e.at, COL.drifter, 170, 8, { swirl: 1 });
      k.shell(e.at, [1, .85, .5], 90);
      break;
    case 'perk':
      S.flash = Math.max(S.flash, .12);
      break;
    case 'fire':
      if (e.owner !== 'boss') {
        S.kick = Math.max(S.kick, e.heavy ? 1 : .35);
        if (e.heavy) shake(.5);
      }
      break;
    case 'hit': {
      const big = e.heavy || e.chain > 1 || e.label === 'BACKSTAB' || e.label === 'SLINGSHOT', rival = e.kind === 'player';
      const c = rival ? COL['player' + (1 - e.i)] : e.kind === 'bolt' ? COL.bossbolt : COL[e.kind] || COL.bolt0;
      const i = duel ? e.i : 0;
      if (!duel) {
        S.spark = { d: seen(e.at), k: 1 };
        if (e.chain > 2) S.blaze = Math.max(S.blaze, Math.min(1, .3 * e.chain - .3));
      }
      S.pops.push({ ...e, t: 0 });
      S.bump = 1;
      S.wave = 0;
      k.burst(e.at, c, rival ? 44 : e.kind === 'bolt' ? 18 : Math.max(26, (big ? 130 : 80) / Math.max(1, e.chain || 1)), big ? 6 : 4.4, { swirl: 1 });
      if (rival) k.feathers(e.at, c, 14);
      k.shell(e.at, [1, .95, .85], e.kind === 'bolt' ? 14 : big ? 46 : 26);
      shake(big ? .75 : .42);
      ripple(big ? .9 : .5, e.at, i);
      const dance = S.g.fall !== null;
      if (e.label && e.label !== 'CURVED' && !(e.label === 'CHAIN' && e.chain < (dance ? 4 : 2)) && !(dance && e.label === 'SLINGSHOT') && !S.cine) say(e.label === 'CHAIN' ? 'Chain of ' + e.chain : LABEL[e.label] || e.label, { sub: e.bend >= 20 ? Math.round(e.bend) + '° of bend' : '', bold: e.label === 'BETWEEN' }, i);
      break;
    }
    case 'blast':
      k.shell(e.at, [1, .5, .12], 70);
      k.burst(e.at, [1, .4, .08], 40, 7, { swirl: .6 });
      shake(.8);
      ripple(1, e.at);
      break;
    case 'block':
      k.burst(e.at, [.5, .75, 1], 26, 3, { swirl: 0 });
      k.feathers(e.at, [.3, .55, 1], 5);
      if (live && !e.early && !S.toldBlock) {
        S.toldBlock = 1;
        say('Shielded', { tone: 'cobalt', sub: 'Curve in from behind, or hold and release a heavy shot', life: 2.4, keep: true });
      }
      break;
    case 'shield':
      k.feathers(e.at, [.3, .55, 1], 18);
      ripple(.7, e.at);
      break;
    case 'lost':
      k.burst(e.at, COL.diver, 40, 2, { swirl: 1 });
      say('Lost to the dark', { tone: 'violet', life: .9 });
      break;
    case 'gone': {
      const color = COL[e.kind] || COL.drifter;
      k.burst(e.at, color, 26, 5, { swirl: 1 });
      k.shell(e.at, color, 18);
      break;
    }
    case 'swallow':
      if (e.owner === -1) k.burst(e.at, COL.boss, 20, 2, { swirl: 1 });
      break;
    case 'heat':
      if (e.quasar) {
        S.flash = .25;
        shake(1);
        ripple(1);
        say('Quasar', { sub: 'Double score. Time is yours.', life: 1.9, keep: true });
      }
      break;
    case 'hurt':
      shake(1.1);
      if (!S.cine) {
        ripple(1, null, e.i);
        S.at = duel ? [(e.i + .5) / 2, .5] : [.5, .5];
      }
      if (!duel) say('You were hit', { sub: S.g.boss?.form === 1 ? 'Its eye heals. Shoot the feathers down.' : S.g.boss?.form === 0 && S.g.t - S.lunged < 1.6 ? 'Minus 250. Shoot it while it hides.' : 'Minus 250. Shoot its shots down.', tone: 'ruby', life: 1.4 });
      break;
    case 'bossphase':
      if (e.phase === 1) {
        shake(1);
        ripple(1);
        say('It shields itself', { sub: 'Heavy shots break through', tone: 'ruby', life: 1.8 });
      }
      break;
    case 'dive':
      shake(.5);
      say('Shoot round the hole', { life: e.n > 1 ? 1.9 : 3, keep: true, bold: true, low: S.g.players[0].aspect >= .7 ? -.745 : undefined });
      S.keepCall = S.t + 2;
      break;
    case 'lunge':
      shake(.7);
      S.lunged = S.g.t;
      break;
    case 'bosshit':
      shake(.9);
      k.shell(e.at, COL.boss, 60);
      k.feathers(e.at, [1, .3, .08], S.g.boss?.form === 1 ? 5 : 12);
      break;
    case 'bossform':
      S.turn = { t: 0 };
      shake(1.5);
      ripple(1, e.at);
      wave(.5);
      if (!duel) {
        S.fire = { d: seen(e.at), p: nrm(e.at), t: 0 };
        lightRun(e.at, 1.6, 2.1);
        S.vault = .45;
        if (!calm()) S.blaze = Math.max(S.blaze, .5);
      } else S.vault = .1;
      k.burst(e.at, [1, .3, .05], 240, 9, { swirl: 1 });
      k.shell(e.at, [1, .7, .4], 110);
      k.feathers(e.at, [1, .35, .08], 8);
      say('It burns', { sub: 'Shoot its feathers down, then the eye', tone: 'ruby', life: 2.1, bold: true });
      break;
    case 'bell':
      S.rung = { at: e.at, left: e.left, n: (S.rung?.n || 0) + 1 };
      k.shell(e.at, [1, .7, .28], 90);
      shake(.7);
      wave(e.left ? .3 : .5);
      if (!e.left) {
        S.blaze = 1;
        k.burst(e.at, COL.bell, 160, 7, { swirl: 1 });
        say('The bell breaks', { sub: 'Every window hears it', life: 1.8, keep: true, bold: true });
      }
      break;
    case 'rosary':
      S.blaze = 1;
      S.flash = Math.max(S.flash, .2);
      wave(.4);
      for (const ring of S.g.rings) if (ring.left < 1) for (const p of ring.pts(S.g.t)) k.burst(p, [1, .62, .2], 26, 4, { swirl: 1 });
      say('Full rosary', { sub: '+' + num(e.pts), life: 2, keep: true, bold: true });
      break;
    case 'bossdown':
      if (live && !duel) board.win();
      S.flash = Math.max(S.flash, .25);
      shake(1.5);
      ripple(1, e.at);
      k.burst(e.at, [1, .42, .16], 420, 8, { swirl: 1 });
      k.shell(e.at, [1, .9, .75], 120);
      k.feathers(e.at, [1, .45, .1], 60);
      S.count = { bonus: e.bonus };
      for (const d of decks) d.clear();
      break;
  }
}

function events() {
  const ev = S.g.drain(), c = ev.find(e => e.type === 'cine'), end = ev.some(e => e.type === 'over');
  if (c && c.pts?.length > 3 && !calm()) {
    const seen = cams[c.i] || cams[0];
    S.cine = new Cine(c, seen.U);
    S.cine.from = { ...seen, aspect: wide() / high() };
    S.fell = 0;
    S.cineOf = c;
    S.held = ev.filter(e => e !== c && e.type !== 'over');
    S.pending = end;
    if (S.phase === 'play') snd.play(c);
    const w = decks[0].word;
    if (w?.text === 'Quasar' && w.t < 1.2) S.later = ['Quasar', { sub: w.sub, life: 1.6, keep: true }, 0];
    for (const d of decks) d.hush();
    return;
  }
  for (const e of ev) if (e.type !== 'over') apply(e);
  if (end) over();
}

// Let the camera follow the seraph during its second-form turn.
function stare(cam, t) {
  const k = s01(0, .4, t) * (1 - s01(.75, 1.4, t));
  return level(cam.E, turn(cam.F, sight(cam.E, S.g.bossAt()), .55 * k), cam.U, { aspect: cam.aspect, focal: cam.focal * (1 + .3 * k) });
}

// Start and mark the one-shot beats of the victory film.
function film() {
  const g = S.g;
  if (g.fall === null || g.over && !S.fall) return;
  if (!S.fall) S.fall = new Fall(g.boss.fell, g.cam(0), g.gentle, g.a2, g.roll);
  const f = g.fall;
  if (S.hurry && g.skipFall()) S.hurry = false;
  if (f >= MERGE - 3.2 && !S.fall.start) {
    S.fall.start = true;
    if (S.phase === 'play') snd.play({ type: 'collide', k: 'start' });
  }
  if (f >= OPEN && !S.fall.open) {
    S.fall.open = true;
    if (S.phase === 'play') snd.play({ type: 'collide', k: 'open' });
    if (f < MERGE) shake(1);
    if (calm()) S.sparks.clear();
  }
  if (f >= .8 && f < MERGE && !S.fall.go) {
    S.fall.go = true;
    say('Two holes', { sub: 'Shoot between them.', life: 1.5, bold: true });
  }
  if (f >= MERGE && !S.fall.merge) {
    S.fall.merge = true;
    for (const d of decks) { d.hush(); d.word = null; }
    lightRun([0, 0, 0], 1.6, 1.9);
    if (S.phase === 'play') snd.play({ type: 'collide', k: 'merge' });
    S.flash = Math.max(S.flash, .85);
    shake(1.6);
    S.shock = 1;
    S.at = [.5, .5];
    if (!calm()) {
      S.sparks.burst([0, 0, 0], [1, .62, .24], 420, 26, { swirl: .5, from: 3 });
      S.sparks.shell([0, 0, 0], [1, .9, .7], 160);
    }
  }
  if (f >= MERGE + .45 && !S.fall.words) {
    S.fall.words = true;
    cards.call(wide() / high() < .9 ? 'The sky fell' : 'You brought down the sky', { life: 3, low: -.55, bold: true });
    tell('You brought down the sky', 'Your score is ' + num(g.players[0].score));
  }
}

function over(from = null, i = 0) {
  if (S.demo) { pass(() => attract(false), .5, false, true); return; }
  snd.play({ type: 'over', winner: S.g.winner });
  if (!S.close) S.close = { k: 0, from, one: !!from, i };
}

// ---- part 4: the second player's hands, and a frame
function input(dt) {
  if (S.phase !== 'play' || S.mode !== 'duel') return;
  const g = S.g, k = S.keys, p = [...(navigator.getGamepads?.() || [])].find(Boolean), dead = v => Math.abs(v || 0) < .14 ? 0 : v;
  const x = (k.ArrowRight ? 1 : 0) - (k.ArrowLeft ? 1 : 0) + dead(p?.axes[0]), y = (k.ArrowUp ? 1 : 0) - (k.ArrowDown ? 1 : 0) - dead(p?.axes[1]), f = !!(p?.buttons?.[0]?.pressed || p?.buttons?.[7]?.pressed);
  S.p2 = [clamp(S.p2[0] + x * dt * 1.2, -1, 1), clamp(S.p2[1] + y * dt * 1.2, -1, 1)];
  g.aim(1, S.p2[0], S.p2[1]);
  if (f && !S.padFire) {
    if (S.cine) S.cine.skip();
    else g.press(1);
  }
  if (!f && S.padFire) g.release(1);
  S.padFire = f;
  if (x || y || f) S.idle = 0;
}

export function frame(dt, raw = 16) {
  const was = S;
  S.t += dt;
  S.idle += dt;
  if (S.phase !== 'end') gfx.pace(raw);
  setAspect();
  input(dt);
  if (S.phase === 'title') ready();
  if (S.gate?.idle && S.scr?.out >= 0) unidle();
  if (S.gate) {
    S.gate.t += dt;
    if (S.gate.t >= S.gate.dur) {
      S.gate.then();
      if (S !== was) return;
    }
  }
  if (S.close) {
    S.close.k += dt / (calm() ? .4 : S.close.one ? 1.15 : .75);
    if (S.close.k >= 1) { finish(); return; }
  }
  if (S.scr) screen(dt);
  else fight(dt);
  if (S !== was) return;
  const gate = S.gate, veil = (1 - s01(0, .3, S.dawn)) * (gate ? 1 - s01(0, .8, gate.t / gate.dur) : 1) * (S.close ? 1 - s01(0, .4, S.close.k) : 1) * (S.dusk > 0 ? 1 - S.dusk : 1), opacity = veil > .995 ? '' : veil.toFixed(3);
  if (opacity !== S.veil) {
    S.veil = opacity;
    $('#ov').style.opacity = opacity;
  }
  if (S.phase === 'title' && !S.demo && S.scr.out < 0 && S.idle > 20 && S.t > 20) pass(rehearse, .5, false, true);
  else if (S.demo && S.t > 25) pass(() => attract(false), .5, false, true);
  else if (S.phase === 'end' && (S.idle > 28 || S.t > 90)) S.scr.leave();
  else if (S.phase === 'play' && S.idle > 30 && !S.close) home();
}

function shade(fx, dt) {
  S.dawn = Math.max(0, S.dawn - dt / .9);
  S.dusk = Math.max(0, S.dusk - dt / .4);
  const g = S.gate, k = g ? s01(0, 1, g.t / g.dur) : 0;
  if (S.dawn > 0) {
    fx.flash = Math.max(fx.flash || 0, s01(.58, 1.02, S.dawn));
    fx.rush = Math.max(fx.rush || 0, .5 * S.dawn ** 2);
  }
  if (g?.light) {
    fx.flash = Math.max(fx.flash || 0, k);
    fx.rush = .4 * k;
  }
  fx.dim = (fx.dim ?? 1) * (1 - s01(0, 1, S.dusk)) * (g && !g.light ? 1 - k : 1);
  if (S.close) fx.dim *= 1 - s01(calm() ? 0 : .72, 1, S.close.k);
  return fx;
}

function screen(dt) {
  const scr = S.scr;
  scr.step(dt);
  if (scr.done) {
    if (scr.done === 'again') attract();
    else play(scr.done);
    return;
  }
  const asp = wide() / high(), v = scr.view(asp);
  v.world.detail = .95;
  const V = { cam: v.cam, x: 0, y: 0, w: 1, h: 1, objs: v.objs };
  lines.begin(v.T);
  V.lines = lines.view(v.cam, asp);
  scr.lines(lines);
  lines.end();
  G.begin(v.T);
  V.glass = G.view(v.cam, asp);
  scr.glass(G);
  G.end();
  shade(v.fx, dt);
  cams = [v.cam];
  gfx.draw([V], v.T, v.fx, v.world);
  hud.begin();
  scr.words(hud);
  snd.mood({ scene: S.phase, heat: 0, quasar: 0, focus: 0, act: S.g.act, cam: v.cam });
  snd.bolts([]);
  if (chan && ++S.n % 2 === 0) chan.postMessage(snapshot(V, v.world, v.fx));
}

// ---- part 5: the fight, the bots' run, the rides
function fight(dt) {
  const g = S.g, was = S, live = S.phase === 'play', duel = S.mode === 'duel', still = calm();
  if (g.fall === null) g.still = still;
  if (duel && (S.hitDone || S.close?.one)) S.fell += dt;
  const broken = o => o.type === 'player' && S.fell > 0 ? { ...o, a: 0, f: Math.max(.001, 1 - S.fell / 1.25) } : o;
  if (S.cine) {
    const c = S.cine;
    c.step(dt);
    if (c.impact) {
      S.flash = Math.max(S.flash, .3);
      if (live) snd.play({ type: 'impact', at: S.cineOf.at });
      S.held.forEach(apply);
      S.held = [];
      S.hitDone = true;
    }
    if (c.done) {
      S.held.forEach(apply);
      S.held = [];
      const from = c.cam(wide() / high());
      S.cine = null;
      S.hitDone = false;
      if (S.pending) {
        S.pending = false;
        over(from, S.cineOf.i || 0);
        if (S !== was) return;
      } else {
        const blind = -(dot(nrm(from.F), nrm(from.E))) < .5;
        S.back = { k: 0, from, blind, c, e: S.cineOf, dur: S.cineOf.kind === 'boss' ? .75 : .6 };
      }
    }
  } else if (S.back) {
    S.back.k += dt / S.back.dur;
    if (S.back.k >= 1) S.back = null;
  } else {
    for (const bot of S.bots) bot.step(g, dt);
    g.step(dt);
    events();
    if (S !== was) return;
    film();
  }
  if (S.want && !S.back && !S.cine) {
    if (g.over || g.card > 0) S.want = false;
    else if (g.players[0].cool <= 0) {
      S.want = false;
      g.press(0);
      if (S.tapped) g.release(0);
    }
  }
  if (S.intro) {
    const I = S.intro;
    I.t = ENTER - g.card;
    if (I.skip >= 0) I.skip += dt;
    if (g.card <= 0 || g.act !== 2 || I.skip > .34) S.intro = null;
    else if (!I.seen && I.t > .8 && I.skip < 0) {
      I.seen = true;
      ripple(.55, g.bossAt());
      shake(.45);
    }
  }
  if (live && !duel && g.act < 2 && g.card <= 0 && !S.cine && !S.back) {
    const ring = g.rings.find(q => q.left > 0), bell = g.live().find(q => q.type === 'bell');
    const type = ring ? 'rosary' : bell ? 'bell' : null;
    if (type && !S.told.has(type) && !decks[0].busy) {
      S.told.add(type);
      if (type === 'rosary') say('A rosary', { sub: 'Break all six red beads for a big prize', life: 2.6, bold: true });
      else say('A bell', { sub: 'Hit it three times. Its ring shatters what is near', life: 2.6, bold: true });
    }
  }
  if (S.linger > 0) {
    S.linger -= dt;
    if (S.linger <= 0) cards.clear();
  }
  if (S.later && !S.cine && !S.back && !(S.linger > 0) && (duel || g.card <= 0)) {
    const [text, o, i] = S.later;
    S.later = null;
    if (text !== 'Quasar' || g.quasar > 0) say(text, o, i);
  }

  const c = S.cine, slow = c || S.back ? .3 : g.over ? 1 : g.rate ?? 1, B = g.boss?.hp > 0 ? g.boss : null, p0 = g.players[0], quasar = g.quasar > 0, dancing = g.dance && !c && !S.back;
  const filmShows = !!S.fall && !c && !S.back;
  const well = filmShows ? S.fall.well(g.fall) : null;
  S.sparks.step(dt * slow, well);
  if (filmShows && !still) {
    const twin = S.fall.twin(g.fall);
    if (twin && twin.a >= .3) {
      S.feed += dt * slow * (dancing ? 60 : 170);
      const n = Math.floor(S.feed);
      S.feed -= n;
      for (let i = 0; i < n; i++) S.sparks.stream(twin.p, twin.m, well?.v);
    }
  }
  for (const p of S.pops) p.t += dt * (c ? .4 : 1);
  S.pops = S.pops.filter(p => p.t < 1.15);
  for (const d of decks) d.step(dt);
  S.shown = Math.abs(p0.score - S.shown) < 1 ? p0.score : to(S.shown, c && !S.hitDone ? S.shown : p0.score, 12, dt);
  S.focus = to(S.focus, live && !duel && p0.focusing && !c ? 1 : 0, 11, dt);
  S.shake = Math.max(0, S.shake - 2.1 * dt);
  S.punch = to(S.punch, S.kick, 24, dt);
  S.kick = to(S.kick, 0, 13, dt);
  S.shock = Math.max(0, S.shock - 1.5 * dt);
  S.flash = to(S.flash, 0, 7, dt);
  S.wave += dt * slow;
  S.bump = to(S.bump, 0, 10, dt);
  if (!(c && !S.hitDone)) S.choir = Math.max(S.choir, S.base + (1 - S.base) * g.lit);
  if (S.spark) {
    S.spark.k = Math.max(0, S.spark.k - 1.1 * dt);
    if (!S.spark.k) S.spark = null;
  }
  S.blaze = to(S.blaze, quasar ? .3 : 0, S.blaze > .3 || !quasar ? 1.1 : 3, dt);
  S.vault = to(S.vault, g.bossHides() ? .55 : g.boss?.form === 1 ? duel ? .42 : .72 : 1, 1.6, dt);
  if (S.fire) S.fire.t += dt;
  if (S.run) {
    S.run.t += dt;
    if (S.run.t > S.run.life) S.run = null;
  }
  for (const q of S.waves) q.t += dt;
  S.waves = S.waves.filter(q => q.t < 2.2);
  if (S.turn) {
    S.turn.t += dt;
    if (S.turn.t >= 1.4) S.turn = null;
  }
  S.heat = to(S.heat, g.boss ? quasar ? .5 : .2 + .2 * g.heat : quasar ? .75 : .8 * g.heat, 2.5, dt);
  S.jet = to(S.jet, quasar && (!g.boss || B) ? 1 : 0, quasar ? 3 : 5, dt);
  if (S.jet < .004 && !quasar) S.jet = 0;
  S.palette = g.fall >= MERGE ? 0 : to(S.palette, duel ? 1 : Math.min(2, Math.max(0, g.act)), .9, dt);
  S.cold = to(S.cold, !duel && g.act === 2 ? 1 : 0, 1.6, dt);
  const slain = g.boss?.hp <= 0, away = c || S.back || slain && !dancing || g.over || (S.intro && S.intro.k > .06);
  S.near = duel && c ? 0 : clamp(S.near + (away ? -dt / .14 : dt / .24), 0, 1);
  S.home = s01(0, 1, S.near);
  const up = decks.some(d => d.word?.t > 0 || d.leaf?.t > 0 && d.leaf.out < 0);
  S.hush = to(S.hush, S.jet > .01 && live && !c && !S.back ? up ? 1 : .5 : 0, 9, dt);
  for (const d of decks) d.ground = Math.max(S.jet, S.fall && g.fall >= MERGE ? .8 : 0);

  const V = views();
  const bolts = g.bolts.filter(q => !q.feather), feathers = g.bolts.filter(q => q.feather && !q.dead).length;
  const fire = !duel && S.fire ? { d: S.fire.d, p: S.fire.p, r: still ? 3.4 : 3.4 * Math.min(1, S.fire.t / 2) ** 1.3 } : null;
  const run = !duel && S.run ? { d: S.run.d, r: .8 + 2.6 * (S.run.t / S.run.life) ** .9, k: S.run.k * (1 - S.run.t / S.run.life) ** .6 } : null;
  const world = { heat: S.heat, jet: S.jet, wave: S.wave, palette: S.palette, lit: .6, quiet: S.intro ? 1 - S.intro.k : 1, vault: S.vault, choir: S.choir, spark: S.spark, blaze: S.blaze, waves: S.waves.map(q => ({ r: 2.4 + 10 * q.t, k: q.k * Math.exp(-1.1 * q.t) })), hush: S.hush, cold: S.cold, still, fire, run };
  const fx = { hurt: 0, shock: still ? 0 : S.shock, at: S.at, dim: 1, rush: 0, focus: S.focus, flash: still ? 0 : S.flash, rays: .1 };
  if (filmShows) S.fall.world(g.fall, world);
  const calmed = S.close ? 1 - s01(0, .35, S.close.k) : 1;
  lines.begin(g.t);
  G.begin(S.t);
  if (c) {
    const v = V[0], e = S.cineOf;
    const near = q => len(sub(g.at(q), e.at)) < q.rad + .6;
    const dead = g.things.find(q => q.flash > 0 && near(q));
    v.cam = c.cam(v.asp);
    fx.rush = c.rush;
    S.dive = null;
    v.objs = objects(g, e.i || 0, S.hitDone ? null : dead).map(o => S.hitDone ? broken(o) : o.type === 'boss' ? { ...o, f: 0 } : o.type === 'player' ? { ...o, a: 0 } : o);
    if (!S.hitDone && e.kind !== 'boss' && e.kind !== 'player') {
      v.objs.unshift({ type: COL[e.kind] ? e.kind : 'drifter', p: e.at, r: .7, c: COL[e.kind] || COL.drifter, f: 0, a: 0, pp: g.posOf(0), dir: nrm(sub(e.at, c.on(c.P, c.L - 2))) });
    }
    v.objs = v.objs.slice(0, 12);
    v.lines = lines.view(v.cam, v.asp);
    drawRide(lines, c, e.i || 0);
    S.sparks.draw(lines);
    if (live && S.home > .01 && !duel) {
      v.glass = G.view(v.cam, v.asp);
      playGlass(G, S, v, 0);
      decks[0].glass(G, v.asp);
    }
  } else {
    for (let i = 0; i < V.length; i++) {
      const v = V[i];
      v.objs = objects(g, S.close?.one ? S.close.i : i);
      if (S.fall) {
        if (g.fall < OPEN) v.objs = v.objs.filter(o => o.type === 'boss').map(o => ({ ...o, p: S.fall.eye(g.fall), f: Math.max(.001, 1 - g.fall / OPEN) }));
        else {
          v.objs = v.objs.filter(o => o.type !== 'boss');
          if (g.fall < GO) v.objs = [];
        }
      }
      if (S.close?.one) v.objs = v.objs.map(broken);
      if (S.close?.one) v.cam = dive(S.close.from, still ? 0 : S.close.k, true);
      else {
        v.cam = feel(S.fall ? S.fall.cam(g.fall, g.cam(0)) : g.cam(i));
        if (S.turn && !still && !S.intro) v.cam = stare(v.cam, S.turn.t);
        if (S.intro) {
          v.cam = approach(v.cam);
          v.objs = v.objs.map(o => o.type === 'boss' ? o : { ...o, r: o.r * Math.max(.001, s01(2.5, 6, len(sub(o.p, v.cam.E)))) });
        }
        if (S.back) v.cam = flyBack(S.back, v.cam, S.back.k);
        if (S.close && !still) v.cam = dive(v.cam, S.close.k);
      }
      if (filmShows && world.twin) v.cam.twin = world.twin;
      for (const o of v.objs) if (o.type === 'feather') o.r = Math.min(o.r, .15 * len(sub(o.p, v.cam.E)));
      if (!duel && live && g.card > 0 && g.act < 2) {
        const b = decks[0].box(v.asp), grown = Math.max(.001, s01(.45, 0, g.card));
        if (b) for (const o of v.objs) {
          if (projectFast(v.cam, o.p[0], o.p[1], o.p[2], spot)) {
            const r = 1.2 * o.r / Math.max(2, len(sub(o.p, v.cam.E))) * v.cam.focal, out = Math.max(Math.abs(spot[0] - b[0]) - b[2] / 2, Math.abs(spot[1] - b[1]) - b[3] / 2) - r;
            o.r *= mix(grown, 1, s01(-.06, .04, out));
          }
        }
      }
      v.lines = lines.view(v.cam, v.asp);
      if (filmShows && g.fall >= MERGE) {
        const k = .75 * s01(MERGE + .4, MERGE + .9, g.fall);
        lines.push(-v.asp - 1, -.8, v.asp + 1, -.8, .3, .3, 0, 0, [0, 0, 0], 0, k, k, 0, 0);
      }
      if (!duel && S.home > .01) for (const ring of g.rings) drawChain(lines, ring, g, S.home);
      if ((live || S.demo) && !g.over && S.home > .01) {
        v.tr = g.trace(i);
        drawTrace(lines, v.tr, i, { focus: S.focus, alpha: S.home });
      }
      const alpha = S.back || slain && !dancing ? 0 : S.intro ? 1 : S.home;
      drawBolts(lines, slain && !dancing ? [] : bolts, S.back ? -1 : i, v.cam, alpha);
      S.sparks.draw(lines, S.close?.one ? 0 : S.back ? s01(.5, 1, S.back.k) : 1);
      if (duel) v.fx = { hurt: still || S.close?.one ? 0 : g.players[i].hurt * .7 * calmed, focus: 0, shock: S.seat === i ? fx.shock : 0 };
      if (!S.back && !S.close?.one) {
        v.glass = G.view(v.cam, v.asp);
        if (S.home > .01) playGlass(G, S, v, i);
        if (!S.close) {
          decks[i].room(v.cam, v.objs);
          decks[i].glass(G, v.asp);
        }
      }
    }
  }
  if (S.back?.blind) fx.dim = 1 - .8 * s01(.1, .3, S.back.k) * (1 - s01(.42, .66, S.back.k));
  if (filmShows) fx.dim *= S.fall.dim(g.fall);
  if (!duel && !c) fx.hurt = g.fall !== null ? 0 : still ? 0 : p0.hurt * calmed;
  const b = V[0].objs.find(o => o.type === 'boss' && !(o.f > 0));
  S.eyes = to(S.eyes, b && B ? clamp(b.open ?? 1, 0, 1) : 0, S.intro ? 5 : 1.6, dt);
  S.stare = to(S.stare, b && B ? b.a : 0, S.intro ? 14 : 6, dt);
  world.eyes = S.eyes * (.42 + .58 * S.stare);
  fx.rays += .16 * S.stare;
  if (S.eyes > .01 && g.boss) {
    const p = g.bossAt();
    if (projectFast(V[0].cam, p[0], p[1], p[2], spot)) {
      const q = [.5 + spot[0] / V[0].cam.aspect / 2, .5 + spot[1] / 2], m = cams[0], z = Math.max(.1, -dot(m.E, m.F)), h = [clamp(.5 - dot(m.E, m.S) / z * m.focal / m.aspect / 2, -1, 2), clamp(.5 - dot(m.E, m.U) / z * m.focal / 2, -1, 2)], w = Math.max(s01(0, 1, S.eyes), s01(0, .4, S.intro?.k || 0));
      fx.from = [mix(h[0], q[0], w), mix(h[1], q[1], w)];
    }
  }
  world.bars = S.box * .11;
  const riding = c || S.back;
  world.detail = g.boss?.dive ? .8 : filmShows ? dancing ? .75 : .9 : g.boss?.form === 1 && !riding ? feathers >= 2 ? .8 : .85 : S.intro || B && !riding ? S.jet > 0 ? .8 : .85 : c ? S.cineOf.kind === 'boss' ? .6 : .8 : g.boss && S.back ? .85 : S.jet > 0 ? .85 : g.things.filter(q => q.flash > 0).length > 2 ? .9 : (S.mode !== 'duel' && g.act === 1 ? .95 : 1);
  lines.end();
  G.end();
  cams = V.map(v => v.cam);
  shade(fx, dt);
  gfx.draw(V, g.t, fx, world);

  hud.begin();
  S.box = to(S.box, c ? 1 : 0, 10, dt);
  if (S.box > .01) hud.letterbox(S.box);
  if (!S.back && !S.close?.one && !(c && duel)) {
    for (let i = 0; i < V.length; i++) {
      const v = V[i];
      if (S.home > .01) {
        v.call = decks[i].box(v.asp);
        playWords(hud, S, v, i);
      }
      hud.view(v, () => decks[i].words(hud));
    }
  }
  if (c) ride(c, S.cineOf);
  else if (S.back) ride(S.back.c, S.back.e, 1 - s01(0, .3, S.back.k));
  if (S.count && g.fall >= MERGE) tally();
  if (S.demo && !c) sign();
  snd.mood({ scene: c ? 'cine' : S.demo ? 'title' : g.boss ? 'boss' : 'play', heat: g.heat, quasar: g.quasar, dance: g.dance, focus: S.focus, act: g.act, cam: cams[0], ...(live && !duel ? { choir: S.choir, fall: g.fall } : {}) });
  snd.bolts(live && !c ? g.bolts : []);
  if (chan && ++S.n % 2 === 0) chan.postMessage(snapshot(V[0], world, { ...fx, from: undefined }));
}

// ---- part 6: words over a ride, first-time work, the crowd's message, the picture, the hands, the loop
function ride(c, e, a = 1) {
  const chain = e.label === 'CHAIN' ? 'Chain of 4' : '', bent = e.bend >= 40, k = s01(.2, .45, c.t) * a;
  if (k < .01) return;
  const text = bent ? Math.round(c.degrees) + '°' : chain || LABEL[e.label] || (e.kind === 'boss' ? 'The last shot' : e.kind === 'player' ? 'The last hit' : 'Direct hit');
  const size = bent ? .15 : Math.min(.1, (2 * hud.a - .24) / span(text, 1));
  hud.say(text, -hud.a + .14, bent ? -.62 : -.68, size, { align: 'left', alpha: k, even: bent, extra: .08, color: '#fff0d2', glow: hud.u * .02 });
  if (bent) hud.say(chain ? 'degrees of bend, chain of 4' : 'degrees of bend', -hud.a + .145, -.725, .04, { align: 'left', alpha: k, color: '#ffd38a' });
}

function sign() {
  const k = s01(.2, 1, S.t), a = hud.a;
  hud.say('Event Horizon', 0, .8, Math.min(.085, .1 * a), { align: 'center', alpha: k, color: '#ffe0a0', extra: .1, nib: .22 });
  hud.say('Light lies to you here', 0, .69, Math.min(.036, .05 * a), { align: 'center', alpha: k });
  hud.say('Click to play', 0, -.86, Math.min(.056, .07 * a), { align: 'center', alpha: k * (calm() ? 1 : .8 + .2 * Math.sin(3 * S.t)), color: '#ffd38a' });
}

// Show the counted score after the merged holes have formed.
function tally() {
  const f = S.g.fall, k = s01(MERGE + .5, MERGE + .8, f), a = hud.a, h = Math.min(.13, .16 * a);
  const size = h * (calm() ? 1 : 1 + .06 * Math.sin(Math.PI * s01(MERGE + 1.5, MERGE + 1.9, f)));
  hud.say(num(S.shown), 0, -.83, size, { align: 'center', even: true, alpha: k, extra: .06, color: '#fff0d2', glow: hud.u * .02, back: .8 });
  if (S.count.bonus > 0 || S.g.danced > 0) {
    const count = s01(MERGE + .6, MERGE + 1.6, f);
    const line = '+' + num(S.count.bonus * count) + ' for speed' + (S.g.danced > 0 ? ', +' + num(S.g.danced * count) + ' between the holes' : '');
    hud.say(line, 0, -.945, Math.min(.034, (2 * a - .24) / span(line, 1)), { align: 'center', alpha: k, color: '#ffd38a', back: .7 });
  }
}

function NAMES() {
  return [...ACTS.map(a => a.name), 'Choose one', 'Duel', 'Quasar', 'Two holes', 'Between two holes', 'Shielded', 'From behind', 'Slingshot', 'Full circle', 'Comet', 'Round the hole', 'Shoot round the hole', 'You were hit', 'Lost to the dark', 'It shields itself', 'It burns', 'You brought down the sky', 'The sky fell', 'A rosary', 'A bell', 'Full rosary', 'The bell breaks', 'Chain of 2', 'Chain of 3', 'Chain of 4', 'Chain of 5', 'Chain of 6'];
}

let chores = null;
function ready() {
  if (chores === null) {
    const g = new Game({ seed: 3 });
    g.act = 1;
    g.nextAct();
    g.t += 3;
    g.card = 0;
    const asp = wide() / high(), cam = camera(.4, .17, 0, 0, asp);
    const dress = [...Object.keys(PERKS), 'boss'].map((k, i) => ({ type: k === 'boss' ? 'boss' : 'perk', p: k === 'boss' ? [-6, 0, -3] : [0, i, 6], r: 1, c: COL[k], a: i / 3, open: 1, f: 0, pp: cam.E }));
    const show = world => () => {
      cam.twin = world.twin || null;
      lines.begin(0);
      const v = { cam, x: 0, y: 0, w: 1, h: 1, objs: [...dress, ...['drifter', 'volatile', 'warden', 'comet', 'diver', 'player'].map((type, i) => ({ type, p: [2 * i - 5, 2, 4], r: .8, c: COL[type] || COL.player0, a: 1, open: 0, f: i % 2 ? .5 : 0, pp: cam.E, dir: [1, 0, 0] }))], lines: lines.view(cam, asp) };
      drawTrace(lines, g.trace(0), 0);
      lines.end();
      G.begin(0);
      v.glass = G.view(cam, asp);
      for (const style of [0, 2, 3, 4, 5]) G.window(style / 4 - .5, -.5, .05, .4, [1, 1, 1], { style });
      G.end();
      gfx.draw([v], 0, { dim: 0 }, world);
    };
    const words = f => () => { hud.begin(); f(); };
    const small = s => words(() => { for (const h of [.031, .036, .038]) hud.say(s, 0, 0, h, { align: 'center' }); });
    chores = [warmLenses, show({ palette: 2, eyes: 1, detail: .85 }), show({ palette: 2, eyes: 1, detail: .8 }), show({ palette: 2, eyes: 1, detail: .6 }), show({ jet: .5, detail: .85 }), show({ detail: 1 }), show({ detail: .95 }), show({ twin: { p: [5, 0, 0], m: .6, a: 1 }, detail: .9 }), show({ twin: { p: [5, 0, 0], m: .6, a: 1 }, detail: .75 })];
    for (const name of NAMES()) chores.push(() => Cards.warm(name));
    for (const act of ACTS) for (const sentence of act.sub.match(/[^.]+\./g)) chores.push(small(sentence));
    for (const [k, [a, b]] of Object.entries(PERKS)) {
      chores.push(small(a), small(b), words(() => hud.sign(k, 50, 50, Math.max(13, .036 * hud.u))));
    }
    for (const s of ['Double score. Time is yours.', 'Shoot between them.', 'Minus 250. Shoot its shots down.', 'Minus 250. Shoot it while it hides.', 'Heavy shots break through', 'Curve in from behind, or hold and release a heavy shot', 'Charging', 'Shoot it', 'Shoot it down', 'Here', 'in a row', 'degrees of bend', 'Double score', '+0123456789 for speed, +0123456789 between the holes']) chores.push(small(s));
    for (const h of [.084, .0745, .07, .05, .056, .053, .046, .15]) chores.push(words(() => hud.say('0123456789,', 0, 0, h, { align: 'center', even: h === .084 || h === .0745 || h === .056 || h === .15, bevel: h > .054 || h === .05 })));
    for (const [text, scale] of [['0123456789,', 1], ['+', 1.06]]) chores.push(words(() => {
      const tallySize = Math.min(.13, .16 * hud.a), tallyOptions = { align: 'center', even: true, alpha: 1, extra: .06, color: '#fff0d2', glow: hud.u * .02, back: .8 };
      hud.say(text, 0, 0, tallySize * scale, tallyOptions);
    }));
    chores.push(words(() => hud.say('+0123456789, for speed', 0, 0, Math.min(.034, .05 * hud.a), { align: 'center', alpha: 1, color: '#ffd38a', back: .7 })));
    chores.push(words(() => { hud.eye(50, 50, .0275 * hud.u, 1); hud.eye(50, 50, .0275 * hud.u, 0); }));
  }
  chores.shift()?.();
}

function snapshot(v, world, fx) {
  const g = S.g, c = S.cine;
  const bell = g.live().find(o => o.type === 'bell');
  return {
    k: 'state', phase: S.phase, mode: S.mode, act: g.act, name: g.rules.name, bend: g.rules.bend, card: g.card, left: g.left, t: g.t, world, fx: { ...fx, hurt: 0, focus: 0 },
    objs: S.scr ? [] : c ? v.objs : objects(g, -1), boss: g.boss && { hp: g.boss.hp, max: g.boss.max, form: g.boss.form }, quasar: g.quasar,
    cine: c ? { cam: v.cam, bolt: S.hitDone ? null : c.bolt(), deg: c.degrees } : null,
    players: g.players.map((p, i) => ({ E: g.posOf(i), ang: g.angAt(i, g.t), lift: p.lift, mx: p.mx, my: p.my, aspect: p.aspect, zoom: g.zoom(), score: p.score, hp: p.hp, combo: p.combo })),
    bolts: (g.fall === null || g.dance ? g.bolts : []).map(({ id, owner, heavy, p }) => ({ id, owner, heavy, p })),
    dance: g.dance,
    lit: S.mode === 'duel' ? undefined : g.lit,
    fall: g.fall,
    rings: g.rings.map(r => ({
      id: r.id, left: r.left, pts: r.pts(g.t),
      on: Array.from({ length: 6 }, (_, k) => g.things.some(o => o.type === 'bead' && o.ring === r.id && o.k === k && o.flash === 0))
    })),
    bell: bell ? { p: g.at(bell, g.t), left: bell.hits } : null,
    rung: S.rung,
    pops: S.pops.filter(p => !p.sent).map(p => { p.sent = true; return { at: p.at, kind: p.kind, pts: p.pts }; }),
    winner: g.winner, board: board.top(), saved: S.scr?.saved || null
  };
}

async function picture() {
  const e = S.scr;
  if (S.phase !== 'end' || e.out >= 0) return null;
  e.shot = true;
  let p;
  try {
    frame(0);
    p = e.capture($('#gl'), $('#ov'));
  } finally {
    e.shot = false;
  }
  const b = await p;
  if (!b) return null;
  const url = URL.createObjectURL(b), a = document.createElement('a');
  a.href = url;
  a.download = 'event-horizon.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return b;
}

let last = [NaN, NaN];
function early() { return S.phase === 'end' && S.t < .8; }

function aimAt(e) {
  if (e.type === 'pointermove' && e.clientX === last[0] && e.clientY === last[1]) return;
  if (e.type === 'pointermove') last = [e.clientX, e.clientY];
  S.idle = 0;
  if (S.phase !== 'play') return;
  if (e.type === 'pointermove' && e.pointerType === 'mouse' && !e.buttons && S.g.players[0].down) S.g.release(0);
  S.g.aim(0, e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
}

function start() {
  if (S.demo) pass(() => play('solo'), .3, true);
  else S.scr?.choose?.('solo');
}

function down() {
  if (S.phase === 'title') { start(); return; }
  if (S.cine) { if (S.cine.k > .15) S.cine.skip(); return; }
  if (S.phase !== 'play') return;
  if (S.back) { S.want = true; S.tapped = false; return; }
  if (S.g.fall !== null) { if (S.g.dance) S.g.press(0); return; }
  if (S.intro && S.intro.skip < 0 && S.intro.t < 1.7) { S.intro.skip = 0; return; }
  S.g.press(0);
}

function up() {
  if (S.phase !== 'play') return;
  if (S.want) S.tapped = true;
  S.g.release(0);
}

$('#end').addEventListener('mousedown', e => { if (early()) e.preventDefault(); });
$('#end').addEventListener('click', e => { if (early()) { e.preventDefault(); e.stopPropagation(); } }, true);
window.addEventListener('pointermove', aimAt);
window.addEventListener('pointerdown', e => {
  if (!quiet()) snd.start();
  aimAt(e);
  if (!e.target.closest('button,form') && e.button === 0) down();
});
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);
window.addEventListener('blur', () => { up(); S.keys = {}; });
$('#pic').onclick = e => {
  if (e.detail !== 0) e.currentTarget.blur();
  picture().catch(console.error);
};
window.addEventListener('keydown', e => {
  S.idle = 0;
  if (e.key === 'Escape') {
    if (S.phase === 'play' && S.g.fall !== null) {
      if (!S.gate) hasten();
      return;
    }
    if (S.phase !== 'title' || S.demo) home();
    return;
  }
  if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return;
  const button = e.target.closest?.('button');
  if (S.phase === 'end' && S.scr.wantsInitials && !(button && (e.key === ' ' || e.key === 'Enter'))) {
    if (S.t > .8 && !(e.repeat && e.key === 'Enter') && S.scr.type(e.key)) e.preventDefault();
    return;
  }
  const k = e.key.toLowerCase();
  if (e.repeat && 'mfc'.includes(k)) return;
  if (k === 'm') { sound(quiet()); return; }
  if (k === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
    return;
  }
  if (k === 'c') { open('crowd.html', 'crowd', 'popup,width=1280,height=720'); return; }
  if (!e.repeat && !button && (k === 'enter' || k === ' ')) {
    if (S.phase === 'title') { start(); return; }
    if (S.phase === 'end' && !early()) { S.scr.leave(); return; }
  } else if (S.demo && !e.repeat && k.length === 1) { start(); return; }
  if (S.phase === 'play' && S.mode === 'duel') {
    S.keys[e.key] = true;
    if (e.key === 'Enter' && !e.repeat) {
      if (S.cine) S.cine.skip();
      else S.g.press(1);
    }
    if (e.key.startsWith('Arrow')) e.preventDefault();
  }
});
window.addEventListener('keyup', e => {
  delete S.keys[e.key];
  if (e.key === 'Enter' && S.mode === 'duel') S.g.release(1);
});
window.addEventListener('contextmenu', e => e.preventDefault());

snd.mute(quiet());
attract();
let then = performance.now(), bad = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - then;
  then = now;
  if (EH.hold) return;
  try {
    frame(Math.min(.05, raw / 1000), raw);
    bad = Math.max(0, bad - .01);
  } catch (error) {
    console.error(error);
    bad++;
    if (bad > 5) { bad = 0; attract(); }
  }
}
const EH = globalThis.EH = {
  hold: false,
  get S() { return S; },
  get title() { return S.phase === 'title' && !S.demo ? S.scr : null; },
  get end() { return S.phase === 'end' ? S.scr : null; },
  gfx, lines, G, snd, hud, decks, board, Bot, frame, play, attract, rehearse, finish, over, picture,
  get chores() { return chores ? chores.length : -1; }
};
requestAnimationFrame(loop);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});