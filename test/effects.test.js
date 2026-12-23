import test from 'node:test'; import assert from 'node:assert/strict'; import * as P from '../src/physics.js';
import { projectFast, Lines } from '../src/lines.js'; import { Sparks } from '../src/particles.js'; import { Cine } from '../src/cine.js';
let seed = 77; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, out = [0, 0], fin = a => a.every(Number.isFinite);
const pt = (a, b) => P.mul(P.nrm([r() - .5, r() - .5, r() - .5]), a + r() * (b - a)), top = (a, q) => a.sort((x, y) => x - y)[Math.min(a.length - 1, a.length * q | 0)];

test('projectFast equals physics.project for the play cameras', () => {
  let n = 0; for (const R of [13, 16.25, 22]) for (let i = 0; i < 6000; i++) for (const im of [0, 1]) {
    const c = P.camera(r() * 6, r() - .5, r() * 2 - 1, r() * 2 - 1, 1.7, R), p = pt(1.02, 20), a = P.project(c, p, im), ok = projectFast(c, ...p, out, im);
    assert.equal(!!a, ok); if (a) { n++; assert.ok(Math.hypot(a[0] - out[0], a[1] - out[1]) < 1e-3 * (1 + Math.hypot(...a))); } }
  assert.ok(n > 5000);
});
test('any other radius is exact too: the seen direction, traced finely, arrives at the point', () => {
  const E = []; for (const R of [12.9, 5.1, 2.07, 1.4]) for (let i = 0; i < 60; i++) {
    const c = { E: [R, 0, 0], F: [0, 1, 0], S: [1, 0, 0], U: [0, 0, 1], R, focal: 1 }, psi = .1 + r() * 2.9, d = 1.3 + r() * 9; if (!projectFast(c, Math.cos(psi) * d, Math.sin(psi) * d, 0, out)) continue;
    let u = 1 / R, v = -out[0] / R; const h = psi / 4000; for (let k = 0; k < 4000 && u < 3; k++) { v += (1.5 * u * u - u) * h / 2; u += v * h; v += (1.5 * u * u - u) * h / 2; } // slope is cot(angle) / R
    if (Math.abs(out[0]) < 3) E.push(Math.abs(1 / u - d)); }
  console.log('miss distance, horizon radii: median', top(E, .5).toExponential(1), 'worst', top(E, 1).toExponential(1)); assert.ok(E.length > 80 && top(E, 1) < .1);
});
test('a new lens every frame stays cheap', () => {
  const T = []; for (let i = 0; i < 400; i++) { const c = P.camera(1, .2, 0, 0, 1.7, 1.4 + i * .0291), t = performance.now(); projectFast(c, 5, 1, 2, out); T.push(performance.now() - t); }
  console.log('table per new radius, ms: median', top(T, .5).toFixed(3), 'p99', top(T, .99).toFixed(3)); assert.ok(top(T, .5) < 1);
});
test('lines pack without a GL context, grow, and never hold a bad number', () => {
  const L = new Lines(null), c = P.camera(.4, .17); L.begin(0); const h = L.view(c, 1.7);
  for (let i = 0; i < 400; i++) L.path(Array.from({ length: 30 }, () => pt(.5, 14)), [1, 2, 3], { width: 3, fade: i % 3 - 1, dash: i % 2 === 0, near: .5 });
  L.path([], [1, 1, 1]); L.path([[1, 2, 3]], [1, 1, 1]); L.path([[4, 0, 0], [4, 0, 0]], [1, 1, 1]); L.dot([0, 0, 0], [1, 1, 1]); L.streak([3, 3, 3], [3, 3, 3], [1, 1, 1]); L.close();
  assert.ok(L.n > 4096 && h.first === 0 && h.count === L.n); assert.ok(fin([...L.data.subarray(0, L.n * 16)]));
});
test('a line passing behind the hole is never drawn across it', () => {
  const L = new Lines(null), c = P.camera(0, 0); for (let y = -.6; y < .7; y += .1) { L.begin(0); L.view(c, 1.7); L.path(Array.from({ length: 60 }, (_, i) => [-7, y, (i - 30) * .2]), [1, 1, 1]); L.close();
    for (let i = 0; i < L.n; i++) { const d = L.data, j = i * 16; assert.ok(Math.hypot((d[j] + d[j + 2]) / 2, (d[j + 1] + d[j + 3]) / 2) > .28, 'segment crosses the shadow'); } }
});
test('sparks: swirl one way, inner faster, fall in, die, stay finite and cheap', () => {
  const s = new Sparks(1600), turn = R => { s.clear(); s.burst([R, 0, 0], [1, .5, .1], 300, .5); for (let i = 0; i < 90; i++) s.step(1 / 60); let a = 0, n = 0; for (let i = 0; i < 300; i++) if (s.q[i * 8 + 7] > 0) { a += Math.atan2(s.q[i * 8 + 2], s.q[i * 8]); n++; } return a / n; };
  const a = turn(4), b = turn(8); console.log('radians swept in 1.5 s from r = 4 and r = 8:', a.toFixed(2), b.toFixed(2)); assert.ok(a > b * 1.4 && b > .2);
  s.clear(); for (let i = 0; i < 20; i++) s.burst(pt(1, 9), [1, .5, .1], 100, 8); s.shell([3, 1, 0], [1, 1, 1], 100); assert.equal(s.count, 1600);
  const L = new Lines(null), c = P.camera(.4, .17), T = []; for (let i = 0; i < 400; i++) { L.begin(0); L.view(c, 1.7); const t = performance.now(); s.step(1 / 60); s.draw(L); if (i < 60) T.push(performance.now() - t); if (i % 50 === 0) assert.ok(fin([...s.q]) && fin([...L.data.subarray(0, L.n * 16)])); }
  console.log('1600 sparks, step and draw, ms: median', top(T, .5).toFixed(2), 'worst', top(T, 1).toFixed(2)); assert.ok(top(T, .5) < 2); assert.equal(L.n, 0, 'all burnt out');
});

/** Real shots, recorded like the game records them. */
const shots = []; while (shots.length < 400) {
  const c = P.camera(r() * 6.28, .17 + r() * .1), bend = r() < .2 ? 1 : 1.7, p = r() < .4 ? P.add(P.mul(P.nrm(c.E), -3 - r() * 7), pt(0, 1.5)) : P.mul(P.nrm([r() - .5, (r() - .5) * .8, r() - .5]), 2.6 + r() * 8), s = P.solve(c.E, bend, () => p, r() * 6), b = { p: [...c.E], v: P.mul(s.dir, P.SPEED) }, pts = [[...b.p]]; let deg = 0;
  for (let k = 1; k < 900; k++) { if (P.stepBolt(b, bend) < 1) break; deg = Math.max(deg, Math.acos(P.clamp(P.dot(s.dir, P.nrm(b.v)), -1, 1)) * 57.3); if (k % 6 === 0) pts.push([...b.p]); if (P.len(P.sub(b.p, p)) < .78) { shots.push({ pts: [...pts, [...b.p]], at: p, bend: Math.round(deg), kind: r() < .2 ? 'boss' : 'drifter', up: c.U }); break; } }
}
const seen = (m, p) => projectFast(m, ...p, out) && Math.abs(out[0]) < m.aspect && Math.abs(out[1]) < 1;
test('bullet camera over 400 real shots', () => {
  const V = { turn: [], jerk: [], accel: [], minR: [], share: [], bolt: [], make: [], frame: [], end: [] };
  for (const s of shots) {
    let t = performance.now(); const c = new Cine(s, s.up), asp = 1.78; V.make.push(performance.now() - t); let n = 0, late = 0, inside = 0, hits = 0, bolt = 0, deg = -1, near = 99; const f = [c.cam(asp)];
    assert.ok(P.len(P.sub(f[0].E, s.pts[0])) < 1e-6, 'starts at the eye');
    while (!c.done) { assert.ok(n++ < 200); t = performance.now(); c.step(1 / 60); const m = c.cam(asp), b = c.bolt(); V.frame.push(performance.now() - t); hits += c.impact;
      assert.ok(fin([...m.E, ...m.F, ...m.S, ...m.U, m.focal, ...b.p, ...b.trail.flat(), c.rush, c.degrees])); assert.ok(Math.abs(P.dot(m.F, m.U)) + Math.abs(P.dot(m.F, m.S)) + Math.abs(P.len(m.U) - 1) + Math.abs(P.len(m.E) - m.R) < 1e-6);
      near = Math.min(near, m.R); assert.ok(c.degrees >= deg - 1e-6); deg = c.degrees; if (c.k >= .6) { late++; inside += seen(m, s.at); } if (!c.landed) f.push(m); bolt += seen(m, b.p); }
    assert.equal(hits, 1); assert.ok(Math.abs(deg - s.bend) < 1e-6); assert.ok(Math.abs(n / 60 - (s.kind === 'boss' ? 2.4 : 1.7)) < .05); assert.ok(near >= 1.35);
    V.minR.push(near); V.share.push(-inside / late); V.bolt.push(-bolt / n); V.end.push(P.len(P.sub(f.at(-1).E, s.at)));
    for (let i = 2; i < f.length; i++) { const a = P.sub(f[i].F, f[i - 1].F), b = P.sub(f[i - 1].F, f[i - 2].F); V.turn.push(P.len(a) * 57.3); V.jerk.push(P.len(P.sub(a, b)) * 57.3); V.accel.push(P.len(P.add(P.sub(P.add(f[i].E, f[i - 2].E), f[i - 1].E), f[i - 1].E, -1))); }
  }
  const all = V.share.filter(x => x === -1).length, say = (k, s) => console.log(' ', s, 'median', top(V[k], .5).toFixed(3), 'p99', top(V[k], .99).toFixed(3), 'worst', top(V[k], 1).toFixed(3));
  console.log(`  target in frame for all of the last 40 %: ${all}/400, worst share ${(-top(V.share, 1)).toFixed(2)}; bolt in frame, worst share ${(-top(V.bolt, 1)).toFixed(2)}; closest to the hole ${top(V.minR, 0).toFixed(2)}`);
  say('turn', 'turn per frame, degrees'); say('jerk', 'change of turn per frame, degrees'); say('accel', 'camera acceleration, units per frame^2'); say('end', 'distance to target at impact'); say('make', 'construction, ms'); say('frame', 'step + cam + bolt, ms');
  assert.ok(all >= 398); assert.ok(top(V.jerk, .99) < .6);
});
test('odd paths, odd times and skipping', () => {
  const line = (n, d) => Array.from({ length: n }, (_, i) => P.add([13, 0, 0], [-d, 0, 0], i / Math.max(1, n - 1))), bad = [
    {}, { pts: [], at: [4, 1, 0] }, { pts: [[13, 0, 0]], at: [13, 0, 0] }, { pts: [[5, 5, 5], [5, 5, 5], [5, 5, 5]], at: [5, 5, 5] }, { pts: line(2, .3), at: [12.7, 0, 0] }, { pts: line(40, 11.9), at: [1.1, 0, 0], bend: 0 }, { pts: line(40, 26), at: [-13, 0, 0] },
    { pts: [[NaN, 0, 0], [9, 0, 0], null, [5, 2, 0]], at: [5, 2, 0], bend: NaN }, { pts: [[0, 13, 0], [0, 8, 0], [0, 3, 0]], at: [0, 3, 0] }, { pts: line(5, 5), at: [0, 0, 0] }];
  for (const b of bad) for (const up of [[0, 1, 0], [1, 0, 0], [0, 0, 0], undefined]) for (const dt of [1 / 60, .4, 1 / 500]) { const c = new Cine(b, up); let n = 0, hit = 0; while (!c.done && n++ < 2000) { c.step(dt); hit += c.impact; const m = c.cam(.5 + n % 3); assert.ok(fin([...m.E, ...m.F, ...m.U, ...m.S, m.focal, ...c.bolt().p, c.rush, c.degrees])); assert.ok(m.R >= 1.35); } assert.equal(hit, 1); }
  const c = new Cine(shots[0], shots[0].up); c.step(.2); c.skip(); assert.ok(c.done && !c.impact); c.step(1 / 60); assert.ok(c.impact); c.step(1 / 60); assert.ok(!c.impact && c.k === 1);
});
