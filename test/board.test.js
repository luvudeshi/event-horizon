import test from 'node:test'; import assert from 'node:assert/strict'; import { Board } from '../src/board.js';
test('leaderboard sorts, trims and survives bad data', () => {
  const m = new Map(), b = new Board({ getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
  for (let i = 0; i < 15; i++) b.add('a<b' + i, i * 10); const t = b.top(); assert.equal(t.length, 10); assert.equal(t[0].score, 140); assert.match(t[0].name, /^[A-Z0-9-]{3}$/);
  assert.equal(b.rank(145), 1); m.set(b.key(), '{broken'); assert.deepEqual(b.top(), []); new Board({ getItem() { throw 1; }, setItem() { throw 1; } }).add('x', 1);
});
