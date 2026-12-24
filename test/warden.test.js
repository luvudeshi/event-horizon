import test from 'node:test'; import assert from 'node:assert/strict'; import { wardens } from '../tools/wardens.js';
test('every warden has a findable curved shot into its back, from the raised seat too', () => {
  for (const lift of [.52, .17]) { const r = wardens(100, lift), w = r.widths; console.log(`back shot exists ${r.back}/${r.n}, window median ${w[w.length >> 1].toFixed(0)} mrad, smallest ${w[0].toFixed(0)} mrad`);
  assert.ok(r.back / r.n > .95); assert.ok(w[w.length >> 1] > 20); assert.ok(r.plain / r.n > .97, 'the heavy shot must be the easy answer'); assert.ok(r.close > 2.3); assert.ok((r.naive || 0) < r.n * .1); }
});
