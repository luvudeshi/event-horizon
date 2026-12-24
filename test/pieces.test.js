import test from 'node:test'; import assert from 'node:assert/strict'; import { Game } from '../src/game.js'; import { camera, len, project, sub } from '../src/physics.js'; import { stage, advance, aimAt, orbit, types } from './helpers.js'; import { sight } from '../tools/sight.js'; import * as M from '../src/game.js';
const ringing = (g, o, heavy = false) => { g.shoot(g.at(o), [0, 1, 0], 0, heavy, { live: 0 }); return advance(g, .1); };

test('the seat rises in the second card, sinks in the third, smoothly, and every prediction knows it', () => {
  const g = new Game({ seed: 5 }), seen = []; let last = g.posOf(0), top = 0, act = 0, k = 0;
  while (g.act < 2 || g.card > 0) {
    if (g.act !== act) { act = g.act; const from = g.liftAt(0, g.t), to = g.liftAt(0, g.t + 2.1); seen.push([from, to].map(x => +x.toFixed(6))); const later = g.t + 1, want = g.posOf(0, later), axes = g.seat(later); while (g.t < later - 1e-9) g.step(Math.min(1 / 120, later - g.t)); assert.ok(len(sub(want, g.posOf(0))) < 1e-9); assert.ok(len(sub(axes.u, g.seat(g.t).u)) < 1e-9); last = g.posOf(0); continue; }
    g.step(1 / 60); const p = g.posOf(0); top = Math.max(top, len(sub(p, last)) * 60); last = p; assert.equal(g.players[0].lift, g.liftAt(0)); if (g.card === 0 && g.phase === 'act') assert.ok(Math.abs(g.players[0].lift - [.17, .52, .1][g.act]) < 1e-9); assert.ok(k++ < 9000);
  }
  assert.deepEqual(seen, [[.17, .52], [.52, .1]]); assert.ok(top < 6, 'no jump: ' + top.toFixed(1) + ' units a second');
});
test('a duel keeps its seats', () => { const g = new Game({ seed: 5, mode: 'duel' }); for (let k = 0; k < 600; k++) g.step(1 / 60); assert.deepEqual(g.players.map(p => p.lift), [.15, -.15]); assert.equal(g.liftAt(1, 99), -.15); assert.equal(g.lit, 0); assert.equal(g.fall, null); });
test('the rosary: six beads on one chain, a bonus only for all six', () => {
  const g = stage(1); g.rosary(); const R = g.rings[0]; assert.equal(R.left, 6); assert.equal(R.id, g.things[0].ring); advance(g, 1);
  g.things.forEach(o => assert.ok(len(sub(g.at(o), R.pts(g.t)[o.k])) < 1e-9, 'the chain runs through the beads')); g.players[0].focus = 0; let score = 0;
  for (let k = 0; k < 6; k++) { const o = g.live().find(o => o.k === k); score = g.players[0].score; g.shoot(g.at(o), [0, 1, 0], 0, false, { live: 0 }); const ev = advance(g, .1); assert.equal(types(ev, 'hit')[0].kind, 'bead'); assert.equal(R.left, 5 - k); assert.equal(types(ev, 'rosary').length, +(k === 5)); if (k === 5) { const e = types(ev, 'rosary')[0]; assert.ok(e.pts >= 1500 && e.i === 0 && e.at.length === 3); assert.equal(g.players[0].score, score + e.pts + types(ev, 'hit')[0].pts); assert.equal(g.players[0].focus, 1); } }
  assert.equal(R.pts(g.t).length, 6, 'the chain still knows broken beads'); advance(g, 1.3); assert.equal(g.rings.length, 0);
});
test('the bell: three hits, wider waves that break small things and spare wardens', () => {
  const g = stage(1); g.bell(); const o = g.things[0], near = g.live().filter(q => q.type === 'drifter'); assert.equal(near.length, 3); advance(g, 1); near.forEach(q => assert.ok(len(sub(g.at(q), g.at(o))) < 2.6));
  g.put('warden', { r: 3, off: .5, sway: 0, w: 1, spin: 0, a: 0 }); const at = g.at.bind(g); g.at = (q, t) => q.type === 'warden' ? at(o, t).map(x => x + .8) : at(q, t);
  let ev = ringing(g, o); const e = types(ev, 'bell')[0]; assert.equal(e.left, 2); assert.ok(o.rung < .2); ev.push(...advance(g, .4)); assert.equal(types(ev, 'hit').filter(h => h.label === 'CHAIN').length, 3); assert.ok(g.live().some(q => q.type === 'warden')); assert.ok(o.rung > .3);
  const a = types(ringing(g, o), 'bell')[0]; assert.equal(a.left, 1); assert.ok(a.r > e.r); g.shoot(g.at(o), [0, 1, 0], 0, false, { live: 0 }); assert.equal(types(advance(g, .05), 'bell').length, 0, 'one volley rings it once'); advance(g, .3);
  const c = types(ringing(g, o), 'bell')[0]; assert.equal(c.left, 0); assert.ok(c.r > a.r); assert.ok(o.flash > 0);
  const h = stage(1); h.bell(); advance(h, 1); ev = ringing(h, h.things[0], true); assert.equal(types(ev, 'bell').length, 1, 'a heavy shot rings once'); assert.equal(types(ev, 'bell')[0].left, 1, 'but counts twice');
});
test('a real shot reaches a bell and a bead from the raised seat, and the trace says so', () => {
  for (const what of ['bell', 'rosary']) { const g = stage(1); g.rise = { from: .52, to: .52, t0: 0, dur: 1 }; g[what](); advance(g, 1); const n = g.targets(0).findIndex(T => T.kind === (what === 'bell' ? 'bell' : 'bead')); aimAt(g, n); assert.ok(g.trace(0).lock); g.press(0); g.release(0); assert.ok(types(advance(g, 1.8), 'hit').some(e => e.kind === (what === 'bell' ? 'bell' : 'bead'))); }
});
test('the cathedral only ever gets lighter', () => {
  const g = stage(); let last = 0; for (let k = 0; k < 40; k++) { g.put('drifter', orbit(g)); g.shoot(g.at(g.things.at(-1)), [0, 1, 0], 0, false, { live: 0 }); advance(g, .1); assert.ok(g.lit > last && g.lit <= .4 + 1e-9); last = g.lit; } g.hurt(0); advance(g, 3); assert.equal(g.lit, last);
});
test('from the raised and the low seat every target can be seen and shot', () => {
  const { out, form } = sight(M, 6, .5); let looks = 0, bad = 0, shut = 0, asked = 0;
  for (const [k, o] of Object.entries(out)) { looks += o.n; shut += o.shut; asked += o.asked; const share = f => o[f] / o.n; if (!k.includes('comet')) assert.ok(share('edge') < .03, k + ' off the picture ' + share('edge')); assert.ok(share('words') < .07 && share('far') < .04 && share('eye') < .05, k + JSON.stringify(o)); bad += o.words + o.far + o.eye; }
  const secs = form.map(f => f.secs).sort((a, b) => a - b); console.log(`looks ${looks}, hidden ${(100 * bad / looks).toFixed(1)} %, no shot ${shut}/${asked}, second form seconds ${secs.map(x => x.toFixed(0)).join(' ')}`); assert.ok(shut <= asked * .005); assert.ok(bad < looks * .02);
});
