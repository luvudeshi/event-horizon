import test from 'node:test'; import assert from 'node:assert/strict'; import { stage, advance, aimAt, types } from './helpers.js'; import { len, sub, SPEED } from '../src/physics.js'; import { Game } from '../src/game.js';
const arena = (seed = 1) => { const g = stage(1, seed); g.act = 1; g.nextAct(); g.things = []; advance(g, 2.8); g.things = []; g.drain(); return g; };
/** Drop a bolt right onto the boss, from the front or the back. */
const wound = (g, heavy = false, back = false) => { const q = g.bossAt(), e = g.posOf(0), d = sub(q, e).map(x => x / len(sub(q, e)) * (back ? -1 : 1)); g.boss.safe = 0; g.shoot(q.map((x, i) => x - d[i] * .5), d, 0, heavy, { live: 0 }); return advance(g, .1); };

test('the boss charges, warns, and its curved shot hits', () => {
  const g = arena(); const ev = advance(g, 8); assert.ok(types(ev, 'bosscharge').length >= 1); const f = ev.findIndex(e => e.type === 'fire' && e.owner === 'boss'), w = ev.findIndex(e => e.type === 'bosscharge'); assert.ok(w >= 0 && f > w, 'warned first'); assert.ok(types(ev, 'hurt').length >= 1);
});
test('phases: hits interrupt, shield at 5, volleys at 2, supernova at 0', () => {
  const g = arena(), B = g.boss; g.boss.charge = .8; let ev = wound(g); assert.equal(B.hp, 7); assert.ok(B.charge < .1); wound(g, true); assert.equal(B.hp, 5); assert.equal(B.phase, 1);
  advance(g, 1); g.boss.shield = 1; g.boss.open = 0; ev = wound(g); assert.equal(B.hp, 5); assert.equal(types(ev, 'block').length, 1); ev = wound(g, false, true); assert.equal(B.hp, 4); assert.equal(types(ev, 'hit')[0].label, 'BACKSTAB');
  B.shield = 1; ev = wound(g, true); assert.equal(B.hp, 2); assert.equal(types(ev, 'shield').length, 1); assert.deepEqual(types(ev, 'bossphase').map(e => e.phase), [2]);
  ev = advance(g, 5.5); assert.ok(types(ev, 'fire').filter(e => e.owner === 'boss').length >= 3, 'a volley of three');
  B.guard = 0; B.shield = 0; ev = wound(g, true); assert.equal(B.hp, 0); assert.equal(types(ev, 'bossdown').length, 1); assert.equal(types(ev, 'cine').length, 1); assert.equal(types(ev, 'cine')[0].kind, 'boss'); assert.ok(!g.over);
  let t = g.t; while (!g.over) { g.step(1 / 120); assert.ok(g.t - t < 2); } assert.ok(g.t - t > 1.2, 'time for the supernova'); assert.equal(g.winner, 0);
});
test('the boss never jumps, and stays out of the hole and off the camera', () => {
  let top = 0; for (let s = 1; s <= 12; s++) { const g = arena(s); let last = g.bossAt(), t = g.t, k = 0; while (!g.over && k++ < 4000) { if (k % 300 === 0) wound(g, k % 600 === 0); g.step(1 / 120); if (!g.boss || g.over) break; const q = g.bossAt(); if (g.t > t) top = Math.max(top, len(sub(q, last)) / (g.t - t)); last = q; t = g.t; assert.ok(len(q) > 1.8, 'too near the hole ' + len(q)); assert.ok(len(sub(q, g.posOf(0))) > 3); } }
  console.log('fastest boss, units per second:', top.toFixed(1)); assert.ok(top < SPEED * 1.6);
});
test('three blocked shots crack the phase 1 shield for a player who never found the heavy shot', () => {
  const g = arena(), B = g.boss; wound(g, true); wound(g); assert.equal(B.phase, 1); advance(g, 1); let ev = []; for (let k = 0; k < 3; k++) { B.shield = 1; B.open = 0; ev.push(...wound(g)); } assert.equal(B.hp, 5); assert.equal(types(ev, 'shield').length, 1); advance(g, .3); assert.ok(B.shield < .5); wound(g); assert.equal(B.hp, 4);
});
test('a boss bolt can be shot down', () => { const g = arena(), at = g.posOf(0).map(x => x * .6); g.shoot(at, at.map(x => x / len(at)), 'boss'); g.shoot(at, at.map(x => -x / len(at)), 0, false, { live: 0 }); const ev = advance(g, .1); assert.equal(types(ev, 'hit')[0].kind, 'bolt'); assert.equal(g.bolts.length, 0); });
test('an unbeaten boss still lets the game end', () => { const g = new Game({ seed: 3 }); let n = 0; while (!g.over && n++ < 9000) g.step(1 / 60); assert.ok(g.over); assert.equal(g.players[0].score, 0); assert.equal(g.winner, -1); assert.ok(g.t < 110); console.log('idle player: world seconds', g.t.toFixed(0)); });

test('an accurate shot at a reeling boss is wasted but never costs the combo', () => {
  const g = arena(), B = g.boss; B.safe = 2; g.players[0].combo = 3; const vol = { owner: 0 }; g.hitBoss({ owner: 0, vol, p: g.bossAt(), v: [0, 0, 1], path: [] }, 0); assert.equal(vol.saved, true); assert.equal(B.hp, 8);
});
test('one volley can wound the boss only once, even after it has recovered', () => {
  const g = arena(), B = g.boss, vol = { owner: 0, live: 2 }, b = () => ({ owner: 0, vol, heavy: false, bent: 0, path: [], sim: { p: g.bossAt() } }); B.safe = 0; g.hitBoss(b(), 0); assert.equal(B.hp, 7); B.safe = 0; g.hitBoss(b(), 0); assert.equal(B.hp, 7);
});
