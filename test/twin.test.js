import test from 'node:test';
import assert from 'node:assert/strict';
import { camera, dot, seenDir } from '../src/physics.js';
import { HOUR, MASS, orbit, saw, see } from '../src/twin.js';
import { projectFast } from '../src/lines.js';

let state = 17;
const random = () => (state = state * 16807 % 2147483647) / 2147483647;
const target = () => {
  const r = 2.6 + random() * 6, y = random() * 5 - 2.5, a = random() * Math.PI * 2;
  const flat = Math.sqrt(r * r - y * y);
  return [flat * Math.cos(a), y, flat * Math.sin(a)];
};
const radius = p => Math.hypot(p[0], p[2]);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

test('orbit accelerates into the merge and remains finite', () => {
  const a = orbit(HOUR.open, 0), b = orbit(HOUR.open + 1, 0);
  const c = orbit(HOUR.merge - .3, 0), d = orbit(HOUR.merge, 0);
  const first = turn(Math.atan2(a.p[2], a.p[0]), Math.atan2(b.p[2], b.p[0]));
  const last = turn(Math.atan2(c.p[2], c.p[0]), Math.atan2(d.p[2], d.p[0]));
  assert.ok(last / .3 >= first * 4, `${last / .3} should be at least four times ${first}`);
  for (let f = 0; f <= HOUR.end; f += .13) {
    const o = orbit(f, .7);
    assert.ok([...o.p, o.m, o.a].every(Number.isFinite));
    if (f <= 12) assert.ok(radius(o.p) > 5, `radius at ${f}: ${radius(o.p)}`);
  }
  assert.ok(radius(d.p) < 3);
  assert.deepEqual(orbit(-1, .4).p, orbit(HOUR.open, .4).p);
  for (const f of [0, 3, 9, 13, HOUR.merge, HOUR.end]) assert.ok(Math.abs(radius(orbit(f, .2, true).p) - 6.6) < 1e-10);
});

test('two-hole sighting follows the rendered ray for seeded targets', () => {
  const cam = camera(0, .45);
  let good = 0;
  for (let i = 0; i < 400; i++) {
    const f = [3, 9, 13][i % 3], q = orbit(f, .8).p;
    let p = target();
    while (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1.6 * MASS + .3) p = target();
    const d = seenDir(cam, p);
    assert.ok(d);
    see(cam.E, q, MASS, p[0], p[1], p[2], d, {});
    if (saw.miss < .05) good++;
  }
  assert.ok(good >= 392, `only ${good}/400 rays missed by less than .05`);
});

test('projectFast agrees with two-hole sighting in screen coordinates', () => {
  const cam = camera(0, .45), out = [0, 0];
  let count = 0, tries = 0;
  while (count < 200 && tries < 1000) {
    const f = [3, 9, 13][tries++ % 3], q = orbit(f, .8);
    const p = target(), initial = seenDir(cam, p);
    if (!initial) continue;
    cam.twin = q;
    const d = [...initial];
    if (!see(cam.E, q.p, q.m * q.a, p[0], p[1], p[2], d, cam)) continue;
    const z = dot(d, cam.F);
    if (z < .08 || !projectFast(cam, p[0], p[1], p[2], out)) continue;
    const expected = [dot(d, cam.S) / z * cam.focal, dot(d, cam.U) / z * cam.focal];
    const error = Math.hypot(out[0] - expected[0], out[1] - expected[1]);
    assert.ok(error < .004, `screen projection error ${error}`);
    count++;
  }
  assert.equal(count, 200);
});

test('a negligible distant second hole preserves the single-hole sightline', () => {
  const cam = camera(0, .45), q = [10000, 3000, -8000];
  for (let i = 0; i < 40; i++) {
    const p = target(), expected = seenDir(cam, p), d = [...expected];
    see(cam.E, q, 1e-4, p[0], p[1], p[2], d, {});
    assert.ok(Math.hypot(d[0] - expected[0], d[1] - expected[1], d[2] - expected[2]) < .004,
      `direction error ${Math.hypot(d[0] - expected[0], d[1] - expected[1], d[2] - expected[2])}`);
  }
});