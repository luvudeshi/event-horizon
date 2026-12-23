// What the look depends on and a picture can miss: single bad numbers and names shown to the wrong person.
import test from 'node:test'; import assert from 'node:assert/strict';
import { End } from '../src/end.js'; import { named } from '../src/board.js'; import { Renderer } from '../src/render.js';

test('the ends of the light paths are always finite, however the number of strokes grows', () => {
  const me = Object.assign(Object.create(End.prototype), { hx: 0, hy: .45, rh: .2 });
  for (let n = 1; n < 400; n++) { const data = new Float32Array(n * 16); for (let i = 0; i < n; i++) data.set([i * .01, 0, i * .01 + .01, 0, .01, .01, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0], i * 16); me.taper({ data, n }, 0, .5); assert.ok(data.every(Number.isFinite), `${n} strokes`); }
});
test('whoever left without signing is You only to themselves', () => { assert.equal(named('YOU'), 'Guest'); assert.equal(named('YOU', true), 'You'); assert.equal(named('AB-'), 'Ab'); assert.equal(named(null), ''); });
test('slow screens keep the full picture, slow chips give it up', () => {
  const run = (ms, secs = 60) => { const r = Object.assign(Object.create(Renderer.prototype), { top: .8, scale: .8, slow: 0, good: 0, wait: 180, limit: 21, avg: 16, tried: false }); for (let t = 0, i = 0; t < secs * 1000; i++) { const d = ms(r.scale, i); r.pace(d); t += d; } return r.scale; };
  for (const hz of [24, 25, 30, 40, 60, 120]) assert.ok(run(() => 1000 / hz) > .79, `${hz} Hz`);
  const chip = k => s => Math.max(16.7, k * s * s); for (const k of [60, 90, 150]) { const s = run(chip(k)); assert.ok(s < .7, `chip ${k} ends at ${s}`); }
});
