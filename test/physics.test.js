import test from 'node:test'; import assert from 'node:assert/strict';
import * as P from '../src/physics.js';
const r = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const pt = (a, b) => { const v = P.nrm([r() - .5, r() - .5, r() - .5]); return P.mul(v, a + r() * (b - a)); };

test('focal length scales with aspect up to 1.25', () => {
  assert.equal(P.focalFor(.4), 1.55 * .55);
  assert.equal(P.focalFor(1), 1.55 * .8);
  assert.equal(P.focalFor(1.25), 1.55);
  assert.equal(P.focalFor(2), 1.55);
});

test('inverse lens agrees with tracing the light ray in 3D', () => {
  const err = [];
  for (let i = 0; i < 300; i++) for (const image of [0, 1]) {
    const cam = P.camera(r() * 6, r() * .8 - .4), p = pt(3, 11), d = P.seenDir(cam, p, image);
    // image 1 passes near the photon sphere, so trace finely
    const b = { p: [...cam.E], v: [...d] }; let best = 99;
    for (let n = 0; n < 9000; n++) { const R = P.len(b.p); if (R < 1 || (R > 30 && P.dot(b.p, b.v) > 0)) break;
      const dt = .008, L = P.cross(b.p, b.v), k = -1.5 * P.dot(L, L) / R ** 5 * dt; b.v = P.add(b.v, b.p, k); b.p = P.add(b.p, b.v, dt); best = Math.min(best, P.len(P.sub(b.p, p))); }
    if (!image) err.push(best);
  }
  err.sort((a, b) => a - b);
  console.log('main image error, horizon radii: median', err[150].toFixed(3), 'p95', err[285].toFixed(3), 'max', err[299].toFixed(3));
  assert.ok(err[285] < .25);
});
test('with bend 1, a shot fired at what you see arrives there', () => {
  let ok = 0; const N = 200;
  for (let i = 0; i < N; i++) { const cam = P.camera(r() * 6, .17), p = pt(4.4, 9), c = P.closest(cam.E, P.seenDir(cam, p), 1, () => p, 3); if (c.dist < .4) ok++; }
  console.log('bend 1 hits what you see:', ok, '/', N); assert.ok(ok / N > .9);
});
test('with bend 1.7, shooting what you see usually misses', () => {
  let ok = 0; const N = 200;
  for (let i = 0; i < N; i++) { const cam = P.camera(r() * 6, .17), p = pt(4.4, 9), c = P.closest(cam.E, P.seenDir(cam, p), 1.7, () => p, 3); if (c.dist < .4) ok++; }
  console.log('bend 1.7 hits what you see:', ok, '/', N); assert.ok(ok / N < .5);
});
test('solver finds a shot, including round the hole', () => {
  let ok = 0; const N = 150;
  for (let i = 0; i < N; i++) { const cam = P.camera(r() * 6, .17), p = i % 2 ? pt(4.4, 9) : P.add(P.mul(cam.E, -.8), pt(0, 2)); if (P.solve(cam.E, 1.7, () => p).dist < .7) ok++; }
  console.log('solved', ok, '/', N); assert.ok(ok / N > .95);
});
test('solver stops sampling within a ring after finding a tight shot', () => {
  let calls = 0;
  const best = P.solve([0, 0, 10], 1, () => { calls++; return [0, 2, -5]; });
  assert.ok(best.dist <= .3);
  assert.ok(calls < 10_000, `expected early stop, got ${calls} posAt calls`);
});
test('crosshair and bot aiming agree', () => {
  for (let i = 0; i < 100; i++) { const mx = r() * 1.6 - .8, my = r() * 1.6 - .8, d = P.aimDir(P.camera(1, .17, mx, my, 1.7), mx, my), [x, y] = P.mouseFor(1, .17, 1.7, d); assert.ok(Math.hypot(x - mx, y - my) < .02); }
});
test('contact agrees with closest approach', () => {
  for (let i = 0; i < 80; i++) { const cam = P.camera(r() * 6, .17), p = pt(3, 9), d = P.seenDir(cam, p), c = P.closest(cam.E, d, 1.7, () => p), k = P.contact(cam.E, d, 1.7, () => p, .8);
    assert.equal(!!k, c.dist < .8); if (k) assert.ok(P.len(P.sub(k.p, p)) < .8 && k.t <= c.t + 2 * P.STEP); }
});
test('a round-the-hole shot is found and really goes round', () => {
  let turned = 0; const N = 40;
  for (let i = 0; i < N; i++) { const a = r() * 6, from = P.camera(a + Math.PI + .5, 0, 0, 0, 1.7, 9).E, to = P.camera(a, .17).E, s = P.solveRound(from, 1.7, () => to, i), k = P.contact(from, s.dir, 1.7, () => to, 1); assert.ok(k); if (P.dot(P.nrm(k.v), s.dir) < .94) turned++; }
  console.log('boss shots bending over 20 degrees:', turned, '/', N); assert.ok(turned > N * .8);
});
