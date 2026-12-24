import test from 'node:test'; import assert from 'node:assert/strict'; import { stage, advance, aimAt, types } from './helpers.js'; import { camera, len, project, sub, SPEED } from '../src/physics.js'; import { Game } from '../src/game.js';
const arena = (seed = 1) => { const g = stage(1, seed); g.act = 1; g.nextAct(); g.things = []; advance(g, 2.8); g.things = []; g.drain(); return g; };
/** Drop a bolt right onto the boss, from the front or the back. */
const wound = (g, heavy = false, back = false) => { const q = g.bossAt(), e = g.posOf(0), d = sub(q, e).map(x => x / len(sub(q, e)) * (back ? -1 : 1)); g.boss.safe = 0; g.shoot(q.map((x, i) => x - d[i] * .5), d, 0, heavy, { live: 0 }); return advance(g, .1); };

test('the boss charges, warns, and its curved shot hits', () => {
  const g = arena(); const ev = advance(g, 8); assert.ok(types(ev, 'bosscharge').length >= 1); const f = ev.findIndex(e => e.type === 'fire' && e.owner === 'boss'), w = ev.findIndex(e => e.type === 'bosscharge'); assert.ok(w >= 0 && f > w, 'warned first'); assert.ok(types(ev, 'hurt').length >= 1);
});
test('phases: hits interrupt, shield at 5, volleys at 2, supernova at 0', () => {
  const g = arena(), B = g.boss; g.boss.charge = .8; let ev = wound(g); assert.equal(B.hp, 7); assert.ok(B.charge < .1); wound(g, true); assert.equal(B.hp, 5); assert.equal(B.phase, 1);
  advance(g, 1); g.boss.shield = 1; g.boss.open = 0; ev = wound(g); assert.equal(B.hp, 5); assert.equal(types(ev, 'block').length, 1); ev = wound(g, false, true); assert.equal(B.hp, 4); assert.equal(types(ev, 'hit')[0].label, 'BACKSTAB');
  B.shield = 1; ev = wound(g, true); assert.equal(types(ev, 'bosshit')[0].hp, 2); assert.equal(types(ev, 'shield').length, 1); assert.deepEqual(types(ev, 'bossphase').map(e => e.phase), [2]);
  assert.equal(types(ev, 'bossform').length, 1); assert.equal(B.form, 1); assert.equal(B.hp, B.max); assert.ok(B.hp >= 4, 'a new row of eyes');
});
/** The second form, just begun. */
const second = seed => { const g = arena(seed); g.boss.hp = 3; g.boss.phase = 1; wound(g); return g; };
test('second form: comes round to the near side, close and huge, never through the hole or the player', () => {
  for (let seed = 1; seed < 9; seed++) {
    const g = second(seed), B = g.boss; assert.equal(B.form, 1); assert.ok(g.left >= 15); let k = 0;
    while (k++ < 1200) { g.left = 30; g.step(1 / 120); const q = g.bossAt(), e = g.posOf(0), d = len(sub(q, e)); assert.ok(len(q) > 3 && d > 6); if (k > 240) { const s = project(camera(g.angAt(0, g.t), g.liftAt(0)), q); assert.ok(d < 9.5, 'near'); assert.ok(Math.abs(s[0]) < .8 && s[1] > -.5 && s[1] < .6, 'in the middle of the picture'); } }
    B.hp = 1; B.safe = 0; assert.equal(B.phase, 2);
  }
});
test('second form: hits do not stop its feathers, but a shot brings one down; missed ones strike', () => {
  const g = second(1), B = g.boss; let ev = advance(g, 2.3); B.charge = .9; B.safe = 0; const q = g.bossAt(), hp = B.hp; g.shoot(q, [0, 1, 0], 0, false, { live: 0 }); ev = advance(g, .1); assert.equal(B.hp, hp - 1); assert.ok(B.charge > .9 || B.volley > 0);
  ev = advance(g, .95); const f = g.bolts.filter(b => b.feather); assert.equal(types(ev, 'fire').filter(e => e.feather).length, 3); assert.equal(f.length, 3);
  assert.equal(g.targets(0).filter(T => T.kind === 'feather').length, 3); const T = g.targets(0).find(T => T.thing === f[0]), at = T.at(.2); g.bolts.filter(b => b !== f[0]).forEach(b => g.end(b));
  const c = f[0]; advance(g, .2); assert.ok(len(sub(c.p, at)) < 1e-6, 'its way is known in advance'); g.shoot(c.p, [0, 1, 0], 0, false, { live: 0 }); ev = advance(g, .05); assert.equal(types(ev, 'hit')[0].kind, 'bolt'); assert.ok(c.dead);
  B.charge = .999; ev = advance(g, 2.6); assert.ok(types(ev, 'hurt').length >= 1);
});
test('nothing hurts the seraph while its card shows', () => {
  const g = stage(1); g.nextAct(); let ev = []; for (let k = 0; k < 15; k++) { const q = g.bossAt(); g.shoot(q, [0, 1, 0], 0, true, { live: 0 }); assert.ok(!g.targets(0).some(T => T.kind === 'boss')); ev.push(...advance(g, .1)); } assert.ok(g.card > 0); assert.equal(g.boss.hp, 8); assert.equal(types(ev, 'bosshit').length, 0);
  advance(g, 1.2); assert.equal(g.card, 0); assert.ok(g.targets(0).some(T => T.kind === 'boss' && T.rad === g.bossRad()));
});
const dead = () => { const g = second(1); g.boss.hp = 1; g.boss.safe = 0; g.press(0); advance(g, .6); assert.ok(g.players[0].focusing); g.quasar = 5; g.heat = 1; const ev = wound(g); return [g, ev]; };
test('the fall: no shots until the dance, 18.1 seconds in all, then the end', () => {
  const [g, ev] = dead(); assert.equal(types(ev, 'bossdown').length, 1); assert.equal(types(ev, 'cine')[0].kind, 'boss'); assert.ok(!g.over && g.fall > 0 && !g.players[0].focusing); assert.equal(g.quasar, 0);
  const at = g.bossAt(), shots = g.players[0].shots; assert.deepEqual(at, types(ev, 'bossdown')[0].at); let real = 0, last = g.fall; while (!g.over) { if (!g.dance) { assert.equal(g.press(0), false); assert.equal(g.release(0), false); } g.step(1 / 60); real += 1 / 60; assert.ok(g.fall >= last && real < 19); last = g.fall; assert.deepEqual(g.bossAt(), at); if (!g.over) assert.ok(g.nova > 0); }
  assert.ok(g.fall >= 18.1 && g.fall < 18.2 && real > 17.7); assert.equal(g.players[0].shots, shots); assert.equal(g.winner, 0);
});
test('the fall can be skipped to the merge, once it has begun', () => {
  const [g] = dead(); assert.equal(g.skipFall(), false); while (g.fall < 1) g.step(1 / 60); assert.equal(g.skipFall(), true); assert.equal(g.fall, 16.1); assert.equal(g.skipFall(), false); assert.ok(!g.over); advance(g, 2.2); assert.ok(g.over); assert.equal(g.skipFall(), false);
  const h = new Game({ seed: 3 }); assert.equal(h.fall, null); assert.equal(h.skipFall(), false);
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
