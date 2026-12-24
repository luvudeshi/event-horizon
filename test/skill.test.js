import test from 'node:test'; import assert from 'node:assert/strict'; import { run } from '../tools/runs.js';
test('better aim clearly scores higher, and runs last as long as they should', () => {
  const names = ['sharp', 'average', 'sloppy'], N = 40, R = [.95, .5, 0].map(k => Array.from({ length: N }, (_, i) => run(500 + i, 'solo', k))), mean = (a, f) => a.reduce((x, r) => x + f(r), 0) / a.length, S = R.map(a => mean(a, r => r.g.players[0].score));
  R.forEach((a, k) => console.log(names[k], 'score', S[k].toFixed(0), 'accuracy', mean(a, r => r.g.players[0].hits / r.g.players[0].shots).toFixed(2), 'boss beaten', a.filter(r => r.g.winner === 0).length + '/' + N, 'seconds', mean(a, r => r.secs).toFixed(0)));
  assert.ok(S[0] > S[1] * 1.2 && S[1] > S[2] * 1.2);
  for (const r of R.flat()) { assert.ok(r.g.over && r.secs > 60 && r.secs < 130, 'seconds ' + r.secs); assert.ok(r.s.empty < 1, 'empty sky for ' + r.s.empty); assert.ok(r.g.players[0].hits <= r.g.players[0].shots); }
  assert.ok(R[1].filter(r => r.g.winner === 0).length >= N * .7, 'an average player must usually beat the boss');
});
