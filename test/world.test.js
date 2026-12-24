// The cathedral's windows: which burn, in what order, and that they stay lit.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Renderer } from '../src/render.js';

const gl = new Proxy({}, { get: (o, k) => k in o ? o[k] : /^[A-Z0-9_]+$/.test(String(k)) ? 1 : () => {}, set: (o, k, v) => (o[k] = v, true) });
const make = () => Object.assign(Object.create(Renderer.prototype), { gl, levels: null });
const lit = r => [...r.bytes].map((b, i) => b > 90 ? i : -1).filter(i => i >= 0);
const run = (r, t, secs, world) => { for (let i = 0; i < secs * 60; i++) r.burn(t += 1 / 60, world); return t; };
const LAT = [-.16, -.16, .19, -.55, -.69, -.69, -.69, -.94, -1.25, .63, 1.16];
const OFF = [-.075, .075, 0, 0, -.1, 0, .1, 0, 0, 0, 0];
const windowDirections = Array.from({ length: 11 }, (_, row) => Array.from({ length: 16 }, (_, bay) => {
  const a = ((bay + .5) / 16 - .5) * 2 * Math.PI + OFF[row], c = Math.cos(LAT[row]);
  return [Math.cos(a) * c, Math.sin(LAT[row]), Math.sin(a) * c];
}).flat());

test('a few faint windows at first, every window at the end', () => {
  const r = make(); r.burn(0, { choir: 0 });
  const some = [...r.bytes].filter(b => b > 0);
  assert.equal(some.length, 16); assert.ok(Math.max(...some) < 40, `faint: ${Math.max(...some)}`);
  run(r, 0, 2, { choir: 1 }); assert.equal(lit(r).length, 176);
});
test('windows light in a stable order and stay lit', () => {
  const a = make(), b = make(); let t = 0;
  a.burn(0, { choir: 0 }); b.burn(0, { choir: 0 });
  let before = [];
  for (let c = .1; c <= 1; c += .1) { run(a, t, 1.5, { choir: c }); t = run(b, t, 1.5, { choir: c }); const now = lit(a); assert.deepEqual(now, lit(b)); for (const i of before) assert.ok(now.includes(i)); assert.ok(now.length > before.length); before = now; }
});
test('the next windows light where the kill was seen, and flare', () => {
  const r = make(); let t = run(r, 0, 1, { choir: .1 }); const old = new Set(lit(r)), d = [0, 0, 1];
  t = run(r, t, .2, { choir: .15, spark: { d, k: 1 } }); assert.ok(Math.max(...r.bytes) > 140, "brighter than any settled window (115)");
  run(r, t, 2, { choir: .15 }); const fresh = lit(r).filter(i => !old.has(i));
  assert.equal(fresh.length, 8); // .05 of the 160 that are not lit from the start
  // direction (0,0,1) is a quarter turn on from the seam: bay 12 of 16
  for (const i of fresh) assert.ok(Math.abs(i % 16 + .5 - 12) < 3, `bay ${i % 16}`);
});
test('early in a run kills light windows all round, never one side only', () => {
  const r = make(), d = [0, 0, 1]; let t = run(r, 0, .5, { choir: 0 }); for (let c = 0; c <= .35; c += .02) t = run(r, t, .4, { choir: c, spark: { d, k: 1 } }); run(r, t, 2, { choir: .35 }); const L = lit(r), side = L.filter(i => i % 16 >= 8 && i % 16 < 16).length;
  assert.ok(L.length > 55 && L.length < 85, 'lit ' + L.length); assert.ok(side / L.length < .8, 'share on the side of the kills ' + side / L.length); for (const k of [0, 4, 8, 12]) assert.ok(L.some(i => i % 16 >= k && i % 16 < k + 4), 'a quarter without light');
});
test('a new run starts dark again', () => { const r = make(); run(r, 0, 1, { choir: 1 }); r.burn(1.1, { choir: 0 }); assert.equal(lit(r).length, 0); });

test('cold windows warm in the expanding firefront', () => {
  const r = make(); let t = run(r, 0, 2, { choir: 1, cold: 1 });
  assert.ok(r.warm.every(x => x < .5), 'the cold cathedral loses its warmth');

  const d = [0, 0, 1];
  const order = windowDirections.map((v, at) => ({ at, angle: Math.acos(v[2]) }))
    .sort((a, b) => a.angle - b.angle);
  for (let i = 1; i <= 60; i++) {
    const rads = 3.4 * i / 120;
    t = run(r, t, 1 / 60, { choir: 1, cold: 1, fire: { d, p: [0, 1, 0], r: rads } });
  }
  assert.ok(r.warm[order[0].at] > r.warm[order.at(-1).at], 'windows near the origin warm before the opposite side');
  for (let i = 61; i <= 120; i++) {
    const rads = 3.4 * i / 120;
    t = run(r, t, 1 / 60, { choir: 1, cold: 1, fire: { d, p: [0, 1, 0], r: rads } });
  }
  t = run(r, t, .5, { choir: 1, cold: 1, fire: { d, p: [0, 1, 0], r: 3.4 } });
  assert.ok(r.warm.every(x => x > .5), 'the whole cathedral is warm after the front passes');
  assert.ok(r.bytes instanceof Uint8Array);
  assert.equal(r.bytes.length, 176);
  assert.equal(r.pair.length, r.bytes.length * 2);
  for (let i = 0; i < r.bytes.length; i++) assert.equal(r.pair[2 * i], r.bytes[i]);

  const fresh = make(); run(fresh, 0, 2, { choir: 1 });
  assert.ok(fresh.warm.every(x => x === 1), 'without cold, every window stays warm');
  assert.ok(fresh.pair.filter((_, i) => i % 2).every(b => b === 255));
});
