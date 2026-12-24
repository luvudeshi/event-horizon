import test from 'node:test'; import assert from 'node:assert/strict';
import { Fall, OPEN, MERGE } from '../src/fall.js'; import { camera, len } from '../src/physics.js'; import { Sparks } from '../src/particles.js'; import { Board } from '../src/board.js'; import { Game, Bot } from '../src/game.js';
import { HOUR } from '../src/twin.js';
const all = x => Object.values(x).flat(9).every(v => typeof v === 'object' && v ? all(v) : typeof v !== 'number' || Number.isFinite(v));
const cam = camera(.4, .1), at = [4.6, .8, 2.1], fresh = () => ({ heat: .3, quiet: 1, vault: .5, lit: .6, blaze: 0, palette: 2 });
test('the dying eye slides aside and the second hole opens there, swings wide, then falls in ever faster', () => {
  const F = new Fall(at, cam), p = F.twin(OPEN + 1e-6).p; assert.ok(len(F.eye(0).map((x, i) => x - at[i])) < 1e-6, 'the eye starts where it died'); assert.ok(len(p.map((x, i) => x - F.eye(OPEN)[i])) < .05, 'the hole opens where the eye has slid to'); assert.ok(F.twin(OPEN + 1e-6).a < .3, 'small at first');
  for (let f = .02, q = F.eye(0); f <= OPEN; f += .02) { const e = F.eye(f); assert.ok(len(e.map((x, i) => x - q[i])) < 1.2 && len(e) > 3, 'a smooth slide, clear of the first hole'); q = e; } assert.deepEqual(new Fall(at, cam, true).eye(.5), at);
  let far = 0, d = 0; const turn = []; for (let f = OPEN; f < MERGE; f += .05) { const t = F.twin(f); d = len(t.p); far = Math.max(far, d); assert.ok(t.a >= 0 && t.a <= 1); turn.push(Math.atan2(t.p[2], t.p[0])); }
  assert.ok(far > 6.5 && d < 3.5, far + ' ' + d); const w = turn.slice(1).map((a, i) => Math.atan2(Math.sin(a - turn[i]), Math.cos(a - turn[i]))); assert.ok(w.every(x => x > 0)); assert.ok(w.at(-1) > 2 * w[20]);
  assert.equal(F.twin(OPEN - .01), null); assert.equal(F.twin(MERGE), null);
});
test('the picture never jumps in size at the merge and every number stays finite', () => {
  for (const still of [false, true]) { const F = new Fall(at, cam, still); let last = null; for (let f = 0; f < 7.5; f += 1 / 60) { const w = F.world(f, fresh()), c = F.cam(f, cam), g = F.well(f), k = F.dim(f); assert.ok(all(w) && all(c) && k >= 0 && k <= 1 && (!g || all(g)), 'at ' + f); assert.ok(!(w.twin && w.big)); assert.ok(len(c.E) > 11);
      if (last && !(still && Math.abs(f - OPEN) < .02)) assert.ok(len(c.E.map((x, i) => x - last[i])) < .45, 'the view jumps at ' + f); last = c.E; if (still) assert.ok(!w.waves?.length && !w.nova); } }
  const F = new Fall(at, cam); assert.ok(Math.abs(F.big(0) - (1 + F.twin(MERGE - .001).m)) < .02); assert.ok(Math.abs(F.big(3) - 1.12) < .01); assert.ok(new Fall(at, cam, true).dim(MERGE) < .01);
});
test('splinters near the second hole are swallowed by it, and without one nothing changes', () => {
  const F = new Fall(at, cam), s = new Sparks(400), left = () => { let n = 0; for (let i = 0; i < s.count; i++) if (s.q[i * 8 + 7] > 0) n++; return n; };
  for (let i = 0; i < 300; i++) { const t = F.twin(2.5); s.stream(t.p, t.m, F.well(2.5).v); } const born = left(); let near = 0; for (let f = 2.5; f < 3.6; f += 1 / 60) { s.step(1 / 60, F.well(f)); const W = F.twin(f); for (let i = 0; i < s.count; i++) if (s.q[i * 8 + 7] > 0) { const n = Math.hypot(s.q[i * 8] - W.p[0], s.q[i * 8 + 1] - W.p[1], s.q[i * 8 + 2] - W.p[2]); assert.ok(Number.isFinite(n)); near += n < 5; } }
  assert.equal(born, 300); assert.ok(left() < 60, 'left ' + left()); assert.ok(near > 3000, 'they follow the moving hole ' + near);
});
test('a press takes a won run to the merge, and the day remembers the win', () => {
  const m = new Map(), b = new Board({ getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }); assert.equal(b.won(), false); b.win(); assert.equal(b.won(), true); assert.deepEqual(b.top(), []); b.add('abc', 5); assert.equal(b.won(), true);
  const g = new Game({ seed: 7919 }), bot = new Bot(0, 31, .9); for (let i = 0; i < 12000 && g.fall === null; i++) { bot.step(g, 1 / 60); g.step(1 / 60); g.drain(); }
  assert.notEqual(g.fall, null); assert.ok(g.boss.fell.every(Number.isFinite)); assert.equal(g.skipFall(), false); while (g.fall < 1.2) g.step(1 / 60); assert.equal(g.skipFall(), true); assert.equal(g.fall, HOUR.merge); assert.equal(g.over, false);
});
