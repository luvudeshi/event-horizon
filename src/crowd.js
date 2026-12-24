import { Renderer } from './render.js';
import { Lines, projectFast } from './lines.js';
import { Sparks } from './particles.js';
import { Glass } from './glass.js';
import { write, measure } from './font.js';
import { Hud } from './hud.js';
import { Board, named } from './board.js';
import { COL, objects } from './scene.js';
import { drawBolts, drawRide, drawWay, sculpture, clearBolts } from './light.js';
import { Game, Bot } from './game.js';
import { camera, aimDir, stepBolt, focalFor, mul, nrm, add, cross, dot, clamp, len, sub, SPEED } from './physics.js';
import { HOUR } from './twin.js';

const $ = q => document.querySelector(q), chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('event-horizon') : null, hud = new Hud($('#ov')), board = new Board(), num = n => Math.round(n).toLocaleString('en-US');
let gfx, lines, G;
try { gfx = new Renderer($('#gl')); lines = new Lines(gfx.gl); G = new Glass(gfx.gl); }
catch (e) { $('#fail').textContent = 'This screen needs a browser with WebGL 2. ' + e.message; throw e; }
$('#gl').addEventListener('webglcontextrestored', () => { lines.init(gfx.gl); G.init(gfx.gl); });

const PANE = [[1, .05, .05], [.05, .2, 1], [.02, .8, .36], [.42, .12, .95]], AMBER = [1, .56, .12], COBALT = [.05, .2, 1], GILT = '#ffd38a', MOON = '#c9d4f4', FOOT = -.905, LEN = [15, 28, 45], ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'], MERGE = HOUR.merge;
const to = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), s01 = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

const still = matchMedia('(prefers-reduced-motion: reduce)');
let M = null, at = -1e9, trails = new Map(), flying = [], paths = [], pops = [], T = 0, endT = 0, shown = 0, view = null, asked = 0, was = '', said = '', since = 0, demo = null, wake = [], news = null;
const sparks = new Sparks(1200);

function wipe() {
  trails.clear(); flying = []; pops = []; paths = []; wake = []; news = null; sparks.clear(); clearBolts(lines); shown = 0;
}

function take(m) {
  if (!m || m.k === 'hello') return;
  if (m.k === 'paths') { paths = Array.isArray(m.paths) ? m.paths : []; endT = 0; return; }
  if (m.k !== 'state' || !m.players?.length) return;
  if (M && (m.t < M.t - .5 || m.mode !== M.mode)) wipe();
  if (M && m.phase === 'play') changes(M, m);
  M = m; at = performance.now();
  if (m.phase !== 'end') paths = [];
  if (m.phase !== 'play') { if (flying.length) { trails.clear(); flying = []; } return; }
  follow(m);
  if (!m.cine) for (const o of m.objs) o.r *= o.type === 'boss' ? m.boss?.form ? 1.25 : 1.5 : o.type === 'bell' ? 1.5 : 1.9;
}

function changes(a, b) {
  for (const q of b.rings || []) {
    const old = a.rings?.find(r => r.id === q.id);
    if (old?.left > 0 && q.left <= 0) {
      news = { text: 'Full rosary', sub: 'All six beads, one after the other', t: 0 };
      for (const p of q.pts) sparks.shell(p, [1, .8, .35], 16);
    }
  }
  if (b.rung && b.rung.n !== a.rung?.n) {
    const { at: p, left } = b.rung;
    if (p) sparks.shell(p, [1, .75, .3], left ? 40 : 90);
    news = { text: left ? 'The bell rings' : 'The bell breaks', sub: left ? 'Its wave shatters what is near' : 'Three hits', t: 0 };
  }
  if (a.boss && b.boss && !a.boss.form && b.boss.form) news = { text: 'It burns', sub: 'The bare eye comes for the player', t: 0 };
  if (Number.isFinite(b.fall)) news = null;
}

const falling = D => Number.isFinite(D.fall);

function chain(q, objs, a) {
  if (q.pts.length < 3 || a < .02) return;
  const P = q.pts, closed = [...P, P[0]];
  lines.path(closed, [0, 0, 0], { width: 9, alpha: .55 * a, halo: 0 });
  lines.path(closed, [1, .62, .2], { width: 2.4, alpha: .8 * a, halo: .5 });
  P.forEach((p, i) => {
    const whole = q.on ? q.on[i] : objs.some(o => o.type === 'bead' && !(o.f > 0) && len(sub(o.p, p)) < 1);
    lines.dot(p, whole ? [2.4, 1.5, .5] : [.35, .2, .08], whole ? 8 : 5, a);
  });
}

function spiral(p) {
  if (p && (!wake.length || len(sub(wake[wake.length - 1], p)) >= .12)) {
    wake.push([...p]);
    if (wake.length > 220) wake.shift();
  }
  if (wake.length < 3) return;
  const back = p ? wake.filter(q => len(sub(q, p)) > 1.5) : wake;
  if (back.length > 2) lines.path(back, [1.6, .95, .35], { width: 3, alpha: .8, fade: -1 });
}

function dusk(x, y, w, h, a) {
  if (a < .01) return;
  const c = hud.x;
  c.save(); c.translate(hud.X(x), hud.Y(y)); c.scale(w * hud.u, h * hud.u);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(4,2,3,${a})`); g.addColorStop(.55, `rgba(4,2,3,${.72 * a})`); g.addColorStop(1, 'rgba(4,2,3,0)');
  c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
}

function follow(m) {
  for (const p of m.pops) {
    sparks.burst(p.at, COL[p.kind] || COL.drifter, 90, 5);
    sparks.shell(p.at, [1, .85, .6], 24);
    if (p.pts) pops.push({ ...p, t: 0 });
  }
  if (pops.length > 3) pops = pops.slice(-3);
  const live = new Set();
  for (const b of m.bolts) {
    live.add(b.id);
    let t = trails.get(b.id);
    if (!t || len(sub(t.p, b.p)) > 7) trails.set(b.id, t = { owner: b.owner, heavy: b.heavy, path: [b.p], p: b.p, t: 0, bent: 90 });
    t.t += 1 / 30; t.p = b.p;
    if (len(sub(t.path[t.path.length - 1], b.p)) > .35) {
      t.path.push(b.p);
      if (t.path.length > 90) t.path.shift();
    }
  }
  for (const id of trails.keys()) if (!live.has(id)) trails.delete(id);
  flying = [...trails.values()];
}

chan?.addEventListener('message', e => take(e.data));
function ask() { asked = performance.now(); chan?.postMessage({ k: 'hello' }); }
ask();

function rehearse(dt) {
  if (!demo || demo.g.over || demo.g.act > 1 || demo.g.phase === 'pick') {
    demo = { g: new Game({ seed: Math.random() * 2 ** 31 | 0 }), bot: new Bot(0, Math.random() * 1e6 | 0, .8) };
    demo.g.nextAct(); demo.g.card = 0; trails.clear();
  }
  const { g, bot } = demo, p = g.players[0];
  p.focus = 0; bot.step(g, dt); g.step(dt);
  const hits = g.drain().filter(e => e.type === 'hit');
  follow({ pops: hits.map(({ at, kind }) => ({ at, kind, pts: 0 })), bolts: g.bolts });
  const obs = objects(g, -1);
  for (const o of obs) o.r *= 1.9;
  return { mode: 'solo', bend: g.rules.bend, objs: obs, players: [{ E: g.posOf(0), ang: g.angAt(0, g.t), lift: p.lift, mx: p.mx, my: p.my, aspect: p.aspect }], t: g.t, rings: g.rings?.map(q => ({ id: q.id, left: q.left, pts: q.pts(g.t) })), lit: g.lit };
}

function ray(p, bend, twin = null) {
  const c = camera(p.ang, p.lift, p.mx, p.my, p.aspect);
  c.focal *= p.zoom || 1;
  const b = { p: [...c.E], v: mul(aimDir(c, p.mx, p.my), SPEED) }, out = [[...b.p]];
  const two = twin ? { p: twin.p, m: twin.m * (twin.a ?? 1) } : null;
  for (let n = 1; n <= 419; n++) {
    const r = stepBolt(b, bend, undefined, two);
    if (r < 1 || r > 17 && dot(b.p, b.v) > 0) break;
    if (n % 7 === 0) out.push([...b.p]);
  }
  return out;
}

function over(ang, lift, R, rise, asp) {
  const E = [Math.cos(ang) * Math.cos(lift) * R, Math.sin(lift) * R, Math.sin(ang) * Math.cos(lift) * R], f = nrm(mul(E, -1)), s = nrm(cross(f, [0, 1, 0])), u = cross(s, f), focal = focalFor(asp), F = nrm(add(f, u, -rise / focal)), S = nrm(cross(F, [0, 1, 0]));
  return { E, F, S, U: cross(S, F), R, aspect: asp, focal };
}

if (!hud.say) {
  hud.X = x => innerWidth / 2 + x * innerHeight / 2;
  hud.Y = y => innerHeight / 2 - y * innerHeight / 2;
  Object.defineProperty(hud, 'u', { configurable: true, get: () => innerHeight / 2 });
  hud.say = (t, x, y, h, o) => write(hud.x, t, hud.X(x), hud.Y(y), h * hud.u, o);
}

function say(t, x, y, h, o = {}) {
  if (t === '' || t === null || t === undefined || o.alpha < .01) return;
  hud.say(String(t), x, y, h, { align: 'center', ...o });
}

function eye(x, y, s, open) {
  const c = hud.x; c.save(); c.translate(hud.X(x), hud.Y(y)); c.scale(s * hud.u, s * hud.u);
  const h = open ? .75 : .07;
  c.beginPath(); c.moveTo(-1.2, 0); c.quadraticCurveTo(0, -1.7 * h, 1.2, 0); c.quadraticCurveTo(0, 1.7 * h, -1.2, 0); c.closePath();
  c.fillStyle = open ? '#ff3b24' : '#2a1410'; c.fill(); c.lineWidth = .16; c.strokeStyle = open ? '#f0c27a' : '#7a5a38'; c.stroke();
  if (open) { c.fillStyle = '#120205'; c.beginPath(); c.arc(0, 0, .38, 0, 7); c.fill(); }
  c.restore();
}

function row(top, live) {
  let all = top.map((e, i) => {
    const me = !!(live && M.saved && e.id === M.saved.id);
    return { name: named(e.name, me), score: e.score, at: i + 1, me };
  });
  const s = live && M.phase === 'end' && M.mode !== 'duel' ? Math.round(M.players[0].score) : 0;
  if (s > 0 && !M.saved) {
    const n = all.filter(e => e.score >= s).length;
    if (n < 10) {
      all.splice(n, 0, { name: 'You', score: s, me: true });
      all = all.slice(0, 10);
      all.forEach((e, i) => { e.at = i + 1; });
    }
  }
  const five = all.slice(0, 5), mine = all.find(e => e.me);
  if (mine && !five.includes(mine)) five.push(mine);
  five.mine = mine;
  return five;
}

function stand(row, asp) {
  const n = row.length, six = n > 5 ? .16 : 0, w = Math.min(n > 5 ? .15 : .172, asp * (n > 5 ? .086 : .1)), gap = 2.42 * w;
  return { w, z: w / .172, x: i => (i - (n - 1 + six) / 2 + (i > 4 ? six : 0)) * gap };
}

function windows(row, k, asp) {
  const { w, z, x } = stand(row, asp); let h = 0;
  row.forEach((e, i) => {
    const color = e.me ? AMBER : PANE[h++ % 4];
    G.window(x(i), FOOT, w, (.465 - .013 * i) * z, color, { light: k * (e.me ? 1.05 + .07 * Math.sin(1.6 * T) : row.mine ? .3 : .42), warm: e.me ? .9 : .12, style: 4, seed: 11 + i });
  });
}

function names(row, k, asp) {
  const { z, x } = stand(row, asp);
  row.forEach((e, i) => {
    const ink = e.me ? { color: '#1a0d05', back: 0, bevel: false, shade: 0 } : { color: '#fbf1dd', bevel: false, shade: .06 };
    say(e.name, x(i), FOOT + .15 * z, Math.min(.066 * z, .27 * z / measure(e.name, 1)), { alpha: k, nib: .21, ...ink });
    say(num(e.score), x(i), FOOT + .012 + .038 * z, .047 * z, { alpha: k, extra: .1, ...ink });
  });
}

function legend(x, y, S, k) {
  const c = hud.x, u = hud.u, h = .046 * S, w = .16 * S;
  c.save(); c.globalAlpha *= k; c.shadowColor = '#000'; c.shadowBlur = u * .02; c.fillStyle = '#f1efff';
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.arc(hud.X(x + w * i / 4), hud.Y(y + .5 * h), u * .0085 * S, 0, 7); c.fill(); }
  c.lineWidth = u * .011 * S; c.strokeStyle = '#ffce78'; c.beginPath(); c.moveTo(hud.X(x), hud.Y(y - .11 * S + .5 * h)); c.lineTo(hud.X(x + w), hud.Y(y - .11 * S + .5 * h)); c.stroke(); c.restore();
  say('What they see', x + w + .05 * S, y, h, { align: 'left', alpha: k });
  say('Where the shot goes', x + w + .05 * S, y - .11 * S, h, { align: 'left', alpha: k, color: GILT });
}

function tell(mode, D, duel) {
  if (mode === 'idle') return 'Event Horizon. Light lies to you here. Come and play.';
  if (mode === 'end') return duel ? M.winner < 0 ? 'A draw' : `Player ${M.winner + 1} wins` : `Final score ${num(M.players[0].score)}`;
  if (mode === 'play' && !duel && D.dance) return 'Two holes. Double score';
  if (mode === 'play' && !duel && falling(D)) return D.fall < MERGE ? 'The seraph is gone. Two black holes are falling together.' : 'The two black holes are one.';
  return duel ? `${5 - D.players[1].hp} to ${5 - D.players[0].hp}` : D.name;
}

function apart(cam, o, asp, any) {
  const z = Math.min(.18, .125 * asp), y = -.2 + (any ? 0 : -.16), r = o.r * (o.type === 'comet' ? 3.4 : 1.1) / Math.max(2, len(sub(o.p, cam.E))) * cam.focal, q = [0, 0];
  if (!projectFast(cam, o.p[0], o.p[1], o.p[2], q)) return 1;
  return s01(0, .16, Math.max(Math.abs(q[0]) - 6.2 * z, q[1] - y - 1.62 * z, y - 1.5 * z - q[1]) - r);
}

function seat(p, i, cam) {
  const c = camera(p.ang, p.lift, p.mx, p.my, p.aspect);
  c.focal *= p.zoom || 1;
  const d = aimDir(c, p.mx, p.my), e = add(p.E, d, 1.2), q = [0, 0], q2 = [0, 0];
  if (!projectFast(cam, p.E[0], p.E[1], p.E[2], q) || !projectFast(cam, e[0], e[1], e[2], q2)) return;
  const x = q2[0] - q[0], y = q2[1] - q[1], l = Math.hypot(x, y) || 1, a = x / l, b = y / l, s = .085, C = i ? [.12, .4, 2.6] : [2.2, 1.05, .2];
  lines.push(q[0], q[1], q[0], q[1], .055, .055, 0, 0, [0, 0, 0], 0, .8, .8, 0, 1);
  for (const [t, z, w] of [[.75, .75, .3], [-.75, .75, .3], [0, 1.25, .3]]) {
    const X = a * Math.cos(t) - b * Math.sin(t), Y = a * Math.sin(t) + b * Math.cos(t);
    lines.push(q[0] - .3 * X * s, q[1] - .3 * Y * s, q[0] + X * s * z, q[1] + Y * s * z, s * w, s * w, 0, 0, C, .5, 1, 1, 0, 2);
  }
}

function sides(D, asp, wide, duel, k, fall) {
  if (duel) {
    for (let i = 0; i < 2; i++) G.window((i ? 1 : -1) * (asp - .16), wide ? -.62 : -.5, wide ? .085 : .06, wide ? .95 : .7, i ? COBALT : AMBER, { fill: D.players[i].hp / 5, light: .75 * k, warm: .3, style: 0, seed: 3 + 5 * i });
  } else if (wide && !fall) {
    if (Number.isFinite(D.lit)) G.window(-asp + .16, -.46, .06, .74, PANE[[1, 3, 0][D.act] ?? 1], { fill: clamp(D.lit, 0, 1), light: k * (.45 + .5 * clamp(D.lit, 0, 1)), warm: .2, style: 0, seed: 21 });
    G.window(asp - .16, -.62, .06, .9, AMBER, { fill: clamp(D.left / (LEN[D.act] || 45), 0, 1), light: k * (D.left < 10 ? .9 : .5), warm: .2, style: 0, seed: 8 });
  }
}

export function frame(dt) {
  T += dt; endT += dt;
  const asp = innerWidth / innerHeight, live = !!M && performance.now() - at < 4000, mode = !live || M.phase === 'title' ? 'idle' : M.phase === 'end' ? 'end' : M.cine ? 'ride' : 'play', wide = asp > 1.15;
  if (mode !== was) {
    if (mode === 'idle' || was === 'idle') { wipe(); demo = null; }
    since = 0; was = mode;
  }
  since += dt;
  if (mode === 'end' && !paths.length && performance.now() - asked > 2000) ask();
  const D = mode === 'idle' ? rehearse(dt) : M, duel = D.mode === 'duel', p0 = D.players[0];
  sparks.step(dt * (mode === 'ride' ? .3 : 1));
  for (const p of pops) p.t += dt;
  if (pops.length) pops = pops.filter(p => p.t < 1.5);
  if (news) { news.t += dt; if (news.t > 2.2) news = null; }
  const fall = mode === 'play' && !duel && falling(D);
  if (!fall) wake = [];
  let twin = fall ? D.world?.twin : null;
  shown = p0.score === undefined ? 0 : Math.abs(p0.score - shown) < 2 ? p0.score : to(shown, p0.score, 9, dt);
  const top = live && M.board?.length ? M.board : board.top();
  const want = fall ? { ang: p0.ang, lift: 1.12, R: 24, rise: .2 } : mode === 'end' ? { ang: p0.ang + .4 + .03 * T, lift: .82, R: 22, rise: .38 } : { ang: p0.ang + (mode === 'idle' ? 1.75 : duel && wide ? -Math.PI / 2 : 0), lift: mode === 'idle' ? .85 : 1.02, R: mode === 'idle' ? 29 : D.boss && !duel ? 25 : 23.5, rise: mode === 'idle' ? .5 : duel ? -.05 : D.boss ? .1 : .19 };
  if (!view || mode === 'ride') view = want;
  else {
    let d = (want.ang - view.ang) % (2 * Math.PI);
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    const k = 1 - Math.exp(-3 * dt);
    view = { ang: view.ang + d * k, lift: view.lift + (want.lift - view.lift) * k, R: view.R + (want.R - view.R) * k, rise: view.rise + (want.rise - view.rise) * k };
  }
  const cam = mode === 'ride' ? { ...M.cine.cam, aspect: asp, focal: M.cine.cam.focal * focalFor(asp) / focalFor(M.cine.cam.aspect || asp) } : over(view.ang, view.lift, Math.round(view.R * 4) / 4, view.rise, asp);
  if (twin) cam.twin = twin;
  let objs = mode === 'end' ? [] : mode === 'ride' ? D.objs : D.objs.filter(o => o.type !== 'player');
  if (mode === 'idle') objs = objs.map(o => { const a = apart(cam, o, asp, top.length > 0); return a > .98 ? o : { ...o, r: o.r * a }; }).filter(o => o.r > .06);
  const v = { x: 0, y: 0, w: 1, h: 1, cam, objs };
  lines.begin(T); v.lines = lines.view(cam, asp);
  if (mode === 'end') sculpture(lines, paths, endT, cam);
  else if (mode === 'ride') drawRide(lines, M.cine);
  else {
    const dim = mode === 'idle' ? .8 : 1;
    if (fall) {
      if (D.dance) {
        for (let i = 0; i < D.players.length; i++) drawWay(lines, ray(D.players[i], D.bend, twin), i, false, dim);
        drawBolts(lines, flying, -1, cam);
        for (let i = 0; i < D.players.length; i++) seat(D.players[i], i, cam);
      }
      if (twin && !still.matches) spiral(twin.p);
    } else {
      for (const q of D.rings || []) chain(q, D.objs, dim * (q.left > 0 ? 1 : .5));
      for (let i = 0; i < D.players.length; i++) {
        const p = D.players[i];
        drawWay(lines, ray(p, D.bend), i, false, dim);
        drawWay(lines, ray(p, 1), i, true, dim);
      }
      drawBolts(lines, flying, -1, cam);
      for (let i = 0; i < D.players.length; i++) seat(D.players[i], i, cam);
    }
  }
  sparks.draw(lines); lines.end();
  const best = row(top, live), k = s01(.2, 1.1, since), low = mode === 'idle' || mode === 'end' && !duel;
  G.begin(T); v.glass = G.view(cam, asp);
  if (low) windows(best, k, asp);
  if (mode === 'play') sides(D, asp, wide, duel, k, fall);
  G.end();
  const W = live ? M.world : {}, calm = mode === 'play' || mode === 'idle';
  const FX = { shock: 0, rays: .1 };
  if (live && mode !== 'end' && !still.matches) Object.assign(FX, { shock: M.fx.shock || 0, at: mode === 'ride' ? M.fx.at : [.5, .5 + view.rise / 2], rush: M.fx.rush || 0, flash: (M.fx.flash || 0) * .5 });
  FX.dim = 1;
  const WORLD = { heat: .34, jet: 0, wave: 9, palette: 0, ...W, hush: 0, planet: null, near: 0, lit: mode === 'ride' ? .7 : mode === 'idle' ? .85 : calm ? .62 : .5, quiet: calm ? 1 : .45, vault: calm ? .8 : 1 };
  if (twin) WORLD.twin = twin;
  if (mode === 'idle' && Number.isFinite(D.lit)) WORLD.choir = D.lit;
  if (fall) { WORLD.quiet = .15; WORLD.lit = .85; WORLD.vault = 1; }
  if (still.matches) {
    if (WORLD.waves?.length) WORLD.waves = [];
  }
  gfx.draw([v], 40 + T, FX, WORLD);
  hud.begin(); hud.view(v, () => text(mode, D, cam, asp, wide, duel, top, best, k));
  const line = tell(mode, D, duel);
  if (line !== said) { said = line; $('#said').textContent = line; }
}

function today(top, asp, wide, k) {
  if (wide && asp > 1.5) {
    const x = asp - .34;
    if (top.length) say('Today', x, .82, .056, { align: 'right', alpha: k, color: GILT });
    top.slice(0, 5).forEach((e, i) => { say(named(e.name), x - .42, .7 - .105 * i, .048, { align: 'left', alpha: .95 * k }); say(num(e.score), x, .7 - .105 * i, .048, { align: 'right', alpha: .95 * k, extra: .1 }); });
  }
}

function text(mode, D, cam, asp, wide, duel, top, best, k) {
  const edge = asp - .09, S = wide ? 1 : clamp(asp / .95, .5, 1), glow = hud.u * .02;
  if (mode === 'ride') {
    const n = Math.round(M.cine.deg);
    if (n >= 10) { say(n, -edge, -.74, .21 * S, { align: 'left', extra: .1, color: '#fff0d2', nib: .22, glow }); say('degrees of bend', -edge, -.88, .056 * S, { align: 'left', color: GILT }); }
    return;
  }
  if (mode === 'idle') {
    const z = Math.min(.18, .125 * asp), any = top.length > 0, y = any ? 0 : -.16;
    say('Event Horizon', 0, -.2 + y, z, { alpha: k, color: GILT, nib: .22, glow });
    say('Light lies to you here. Come and play.', 0, -.2 + y - .92 * z, .33 * z, { alpha: k });
    names(best, k, asp); legend(-edge, .9, S, k); return;
  }
  if (mode === 'end') {
    const n = M.players;
    if (duel) {
      say(M.winner < 0 ? 'A draw' : `Player ${M.winner + 1} wins`, 0, -.5, .15 * S, { alpha: k, color: M.winner === 1 ? MOON : GILT, nib: .22, glow });
      say(`${5 - n[1].hp} to ${5 - n[0].hp}`, 0, -.68, .085 * S, { alpha: k, extra: .1 });
      say('Every shot of the fight, still in the air', 0, -.85, .046 * S, { alpha: k });
    } else {
      const mine = best.mine, z = Math.min(.17, .13 * asp), LINE = mine ? M.saved ? `${mine.name} ${mine.name === 'You' ? 'are' : 'is'} ${ORDER[mine.at - 1]} today` : `Number ${mine.at} today` : top.length ? 'Today' : 'Every shot, still in the air';
      say(num(n[0].score), 0, -.225, z, { alpha: k, extra: .06, nib: .23, color: '#fff0d2', glow });
      say(LINE, 0, -.38, .05 * S, { alpha: k, color: GILT }); names(best, k, asp);
    }
    return;
  }
  if (wide && !duel) {
    const lights = Math.max(D.lit || 0, D.world?.choir || 0);
    if (lights > 0) {
      const q = .8 * k * Math.min(1, 2 * lights);
      dusk(-edge + .3, .76, .8, .34, q);
      if (asp > 1.5 && top.length) dusk(asp - .5, .55, .62, .55, q);
      if (!falling(D)) {
        dusk(-edge + .36, -.72, .85, .32, q); dusk(-asp + .16, .37, .3, .16, q); dusk(asp - .16, .4, .3, .18, q); dusk(asp - .16, -.72, .3, .16, q);
      }
    }
  }
  const set = [];
  for (const p of pops) {
    const a = p.pts && hud.at(p.at);
    if (!a) continue;
    const x = clamp((a[0] - hud.X(0)) / hud.u, -asp + .3, asp - .3), y0 = (hud.Y(0) - a[1]) / hud.u + .08 + .07 * p.t, w = .058 * num(p.pts).length;
    let y = y0;
    const taken = () => set.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < .115);
    for (let i = 0; i < 3 && taken(); i++) y += .06;
    if (taken()) continue;
    set.push([x, y, w]);
    say(num(p.pts), x, y, .06, { alpha: (1 - s01(.9, 1.5, p.t)) * s01(0, .12, p.t), color: '#ffe3ad' });
  }
  if (!falling(D) && !(news && !D.boss)) {
    for (let i = 0; i < D.players.length; i++) {
      const p = D.players[i], at = hud.at(p.E);
      if (!at) continue;
      const x = (at[0] - hud.X(0)) / hud.u, y = (hud.Y(0) - at[1]) / hud.u, side = duel && asp > 1.55, stack = duel && wide && !side;
      say(duel ? `Player ${i + 1}` : 'The player', stack ? clamp(x, -asp + .4, asp - .4) : x + (side ? Math.sign(x) * .11 : .13), stack ? y + .1 : y - .03, .046, { align: stack ? 'center' : side && x < 0 ? 'right' : 'left', alpha: k, color: i ? MOON : GILT });
    }
  }
  if (duel) {
    const [a, b] = D.players;
    say(`${5 - b.hp} to ${5 - a.hp}`, 0, .73, .15 * S, { alpha: k, extra: .1 });
    say('First to five hits', 0, .59, .046 * S, { alpha: k, color: GILT });
    if (wide) {
      for (let i = 0; i < D.players.length; i++) say(D.players[i].hp, (i ? 1 : -1) * (asp - .16), .4, .07, { alpha: k, color: i ? MOON : GILT });
      for (const e of [-1, 1]) say('Lives', e * (asp - .16), -.72, .046, { alpha: k });
    }
    legend(-edge, wide ? -.855 : -.8, S, k); return;
  }
  const p = D.players[0], z = wide ? .13 : .1 * S, ring = D.rings?.find(q => q.left >= 1 && q.left <= 5), STATE = D.dance ? 'Two holes. Double score' : falling(D) ? 'The seraph is gone' : D.quasar > 0 ? 'Quasar. Double score' : ring ? `Rosary, ${6 - ring.left} of 6` : p.combo > 1 ? `${p.combo} hits in a row` : D.objs.some(o => o.type === 'perk') ? 'Choosing a power' : D.name;
  say(num(shown), -edge, .74, z, { align: 'left', alpha: k, extra: .1, nib: .22 });
  say(STATE, -edge, .74 - z * (wide ? .85 : 1.1), .048 * S, { align: 'left', alpha: k, color: GILT });
  if (falling(D)) {
    const gone = D.fall >= MERGE, a = gone ? s01(MERGE + .5, MERGE + 1.1, D.fall) : s01(.8, 1.5, D.fall) * (1 - s01(3.4, 4.2, D.fall));
    dusk(0, -.77, 1.15 * S, .3 * S, .8 * a);
    say(gone ? 'Now they are one' : 'Two black holes', 0, -.72, .15 * S, { alpha: a, color: GILT, nib: .22, glow });
    say(gone ? 'Every window felt it' : 'Falling round each other, faster and faster', 0, -.86, .052 * S, { alpha: a });
    today(top, asp, wide, k); return;
  }
  if (news) {
    const a = s01(0, .2, news.t) * (1 - s01(1.7, 2.2, news.t)), y = !wide ? -.5 : D.boss ? .75 : -.77;
    dusk(0, y - .04 * S, .95 * S, .26 * S, .8 * a * k);
    say(news.text, 0, y, .13 * S, { alpha: a * k, color: GILT, nib: .22, glow });
    say(news.sub, 0, y - .1 * S, .046 * S, { alpha: a * k });
  }
  if (wide && Number.isFinite(D.lit)) {
    say(`${Math.round(100 * clamp(D.lit, 0, 1))}%`, -asp + .16, .36, .06, { alpha: k, extra: .06 });
    say('Windows lit', -asp + .09, -.57, .046, { align: 'left', alpha: k });
  }
  const secs = Math.ceil(Math.max(0, D.left));
  if (wide) {
    say(secs, asp - .16, .36, .08, { alpha: k, extra: .1, color: secs < 10 ? GILT : undefined });
    say('Time', asp - .16, -.75, .046, { alpha: k });
  } else say(secs, edge, .74, z, { align: 'right', alpha: k, extra: .1 });
  if (D.boss) for (let i = 0; i < D.boss.max; i++) eye((i - (D.boss.max - 1) / 2) * .1 * S, wide ? -.95 : .52, .034 * S, i < D.boss.hp);
  today(top, asp, wide, k);
  legend(-edge, -.74, S, k);
}

gfx.top = gfx.scale = .55;
let last = performance.now(), sum = 0, odd = false;
function loop(now) {
  const raw = now - last; last = now; sum += raw;
  if (CR.hold) { requestAnimationFrame(loop); return; }
  gfx.pace(raw); odd = !odd;
  if (odd) { try { frame(Math.min(.05, sum / 1000)); } catch (e) { console.error(e); } sum = 0; }
  requestAnimationFrame(loop);
}
window.addEventListener('keydown', e => {
  if (e.key !== 'f' && e.key !== 'F') return;
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.();
});
const CR = { frame, take, gfx, lines, G, hud, hold: false };
globalThis.CR = CR;
requestAnimationFrame(loop);