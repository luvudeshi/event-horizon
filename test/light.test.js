import test from 'node:test'; import assert from 'node:assert/strict'; import * as P from '../src/physics.js';
import { Lines } from '../src/lines.js'; import { Sparks } from '../src/particles.js'; import { Cine } from '../src/cine.js';
import { drawBolts, drawTrace, drawWay, drawRide, sculpture } from '../src/light.js';

const finite = a => a.every(Number.isFinite);
const lines = cam => { const L = new Lines(); L.begin(1); L.view(cam, 1.7); return L; };

test('cine camera stays square when its starting up vector leans into the ride', () => {
  const pts = Array.from({ length: 12 }, (_, i) => {
    const a = -1.45 + i / 11 * 2.9;
    return [5 * Math.cos(a), .3 * Math.sin(2 * a), 5 * Math.sin(a)];
  });
  const cine = new Cine({ pts, at: pts.at(-1), bend: 70 });
  cine.from = P.camera(Math.PI / 2, .27);
  assert.ok(Math.abs(P.dot(cine.from.U, P.nrm(P.sub(pts[1], pts[0])))) > .05);

  const check = () => {
    const m = cine.cam();
    assert.ok(finite([...m.E, ...m.F, ...m.S, ...m.U, m.R, m.aspect, m.focal]));
    for (const q of [m.F, m.S, m.U]) assert.ok(Math.abs(P.len(q) - 1) < 1e-9);
    for (const [a, b] of [[m.F, m.S], [m.F, m.U], [m.S, m.U]]) assert.ok(Math.abs(P.dot(a, b)) < 1e-9);
  };
  check();
  let frames = 0;
  while (!cine.done) { cine.step(1 / 60); check(); assert.ok(++frames < 200); }
});

test('sparks keep burst, shell, feathers, and their drawn lines finite', () => {
  const at = [5, 1, 2], colour = [1, .5, .1], sparks = new Sparks();
  sparks.burst(at, colour, 60);
  sparks.shell(at, colour);
  sparks.feathers(at, colour);
  assert.ok(finite(sparks.q) && finite(sparks.c));
  for (let i = 0; i < sparks.count; i++) {
    const j = i * 8;
    assert.ok(Math.hypot(sparks.q[j] - at[0], sparks.q[j + 1] - at[1], sparks.q[j + 2] - at[2]) <= 1);
  }

  sparks.step(.05);
  const L = lines(P.camera(0, .17));
  sparks.draw(L);
  assert.ok(L.n > 0);
  assert.ok(finite(L.data.subarray(0, L.n * 16)));
});

function flownShot() {
  const bend = 1.7;
  const b = { p: [13, 0, 0], v: P.mul(P.nrm([-1, 0, .36]), P.SPEED), path: [], owner: 0, t: 0, bent: 0, heavy: false };
  const start = P.nrm(b.v);
  b.path.push([...b.p]);
  let closest = Infinity, steps = 0;
  for (; steps < 3000; steps++) {
    const r = P.stepBolt(b, bend);
    const radius = P.len(b.p);
    closest = Math.min(closest, radius);
    if (steps % 4 === 0) b.path.push([...b.p]);
    if (closest < 3 && radius > 8) {
      if (P.len(P.sub(b.path.at(-1), b.p)) > 1e-6) b.path.push([...b.p]);
      break;
    }
    if (r < 1.01 || r > 26 && P.dot(b.p, b.v) > 0) break;
  }
  assert.ok(closest > 1 && closest < 3, 'the integrated shot passes the hole');
  assert.ok(P.len(b.p) > 8 && P.dot(b.p, b.v) > 0, 'the shot leaves the hole on its outbound leg');
  b.t = steps * P.STEP;
  b.bent = Math.acos(P.clamp(P.dot(start, P.nrm(b.v)), -1, 1)) * 180 / Math.PI;
  return b;
}

test('light paths from a real bent flight draw finite short strokes', () => {
  const cam = P.camera(0, .17), bolt = flownShot();
  const check = (name, draw) => {
    const L = lines(cam);
    draw(L);
    assert.ok(L.n > 0, `${name} should draw at least one segment`);
    const data = L.data.subarray(0, L.n * 16);
    assert.ok(finite(data), `${name} should draw only finite values`);
    for (let i = 0; i < L.n; i++) {
      const j = i * 16;
      if (data[j + 15] === 0) {
        const length = Math.hypot(data[j] - data[j + 2], data[j + 1] - data[j + 3]);
        assert.ok(length <= .1 + 1e-6, `${name} kind-0 stroke is ${length} screen units`);
      }
    }
  };
  const paths = [{ pts: bolt.path, owner: bolt.owner, hit: false, heavy: bolt.heavy }];
  check('drawBolts', L => drawBolts(L, [bolt], -1, cam));
  check('drawTrace', L => drawTrace(L, { pts: bolt.path, lock: true, hit: 0 }));
  check('drawWay', L => drawWay(L, bolt.path));
  check('drawRide', L => drawRide(L, { bolt: { p: bolt.p, trail: bolt.path }, s: 20 }));
  check('sculpture', L => sculpture(L, paths, 5, cam, { floor: null }));
});

test('sculpture and trace safely skip empty input', () => {
  const cam = P.camera(0, .17), L = lines(cam);
  for (const paths of [null, undefined, []]) {
    sculpture(L, paths, 1, cam);
    assert.equal(L.n, 0);
  }
  drawTrace(L, null);
  assert.equal(L.n, 0);
});