// The last corrections: feathers that matter, honest aim at an eye that cannot be hurt yet, no endless slow time, bells and echoes.
import test from 'node:test'; import assert from 'node:assert/strict';
import { stage, advance, aimAt, types } from './helpers.js'; import { len, sub } from '../src/physics.js'; import { Game } from '../src/game.js';
const second = (seed = 1) => { const g = stage(1, seed); g.nextAct(); advance(g, 2.8); g.things = []; const B = g.boss; B.hp = 3; B.phase = 1; B.safe = 0; const q = g.bossAt(), e = g.posOf(0), d = sub(q, e).map(x => x / len(sub(q, e))); g.shoot(q.map((x, i) => x - d[i] * .5), d, 0, false, { live: 0 }); advance(g, .1); g.drain(); assert.equal(B.form, 1); return g; };
/** Three feathers in the air, far from the player. */
const flock = g => { advance(g, 2.3); g.boss.safe = 0; g.boss.charge = 1; let n = 0; while (g.bolts.filter(b => b.feather).length < 3 && n++ < 200) g.step(1 / 120); g.drain(); return g.bolts.filter(b => b.feather); };

test('one feather shot down burns its neighbours and sets the eye back', () => {
  const g = second(2), f = flock(g); assert.equal(f.length, 3); const near = f.slice(1).filter(b => len(sub(b.p, f[0].p)) < 3).length; assert.ok(near >= 1, 'they fly close enough to burn each other');
  g.boss.charge = .8; const shot = g.shoot(f[0].p.slice(), [0, 1, 0], 0, false, { live: 0 }), before = g.players[0].score; const ev = []; g.step(1 / 240); ev.push(...g.drain());
  const hits = types(ev, 'hit').filter(e => e.kind === 'bolt'); assert.equal(hits.length, 1 + near); assert.ok(f[0].dead && shot.dead); assert.ok(g.players[0].score - before >= 240); assert.ok(g.boss.charge < .5 && g.boss.charge > .4, 'charge ' + g.boss.charge); assert.equal(types(ev, 'hurt').length, 0);
});
test('every feather that strikes gives the eye one point back, never more than it had', () => {
  for (const [hp, end] of [[1, 4], [4, 5]]) { const g = second(); const f = flock(g).length, B = g.boss; assert.equal(f, 3); assert.equal(B.max, 5); B.hp = hp; const ev = advance(g, 2.1, 120, () => { B.charge = 0; }); assert.ok(types(ev, 'hurt').length >= 1); assert.equal(B.hp, end); }
});
test('the aim line stops at an eye that cannot be hurt yet, and locks when the shot will arrive late enough', () => {
  const g = second(); advance(g, 2.3); g.boss.safe = 0; g.bolts = []; aimAt(g, g.targets(0).findIndex(T => T.kind === 'boss')); const T = g.targets(0).find(q => q.kind === 'boss'), open = g.trace(0); assert.ok(open.lock); const due = open.hit * 5 / 240;
  for (const [from, lock] of [[due + .1, false], [due - .15, true], [0, true]]) { g.targets = () => [{ ...T, from }]; assert.equal(g.trace(0).lock, lock, 'safe for ' + from + ', arrives after ' + due); }
  delete g.targets; g.boss.safe = .3; assert.equal(g.targets(0).find(q => q.kind === 'boss').from, .3); g.boss.safe = 1; assert.ok(!g.targets(0).some(q => q.kind === 'boss'));
});
test('a shot that comes too early sparks and costs nothing', () => {
  const g = second(), B = g.boss; B.safe = 1; g.players[0].combo = 4; const vol = { owner: 0, live: 1 }; g.hitBoss({ owner: 0, vol, p: g.bossAt(), v: [0, 0, 1], path: [] }, false); const ev = types(g.drain(), 'block'); assert.equal(ev.length, 1); assert.equal(ev[0].early, true); assert.equal(vol.saved, true); assert.equal(g.players[0].combo, 4);
});
test('a button held through a quasar and a break cannot stretch time', () => {
  const g = new Game({ seed: 4 }); g.card = 0; g.left = .3; g.players[0].focus = 1; g.quasar = 7; g.heat = 1; g.press(0); let n = 0; while (n++ < 3600 && !(g.act === 1 && g.phase === 'act' && g.card <= 0)) { g.step(1 / 60); g.drain(); } assert.ok(n / 60 < 11.5, 'seconds ' + n / 60);
});
test('an echo rings a bell a second time, a split shot only once', () => {
  for (const [perk, left] of [[null, 2], ['split', 2], ['echo', 1]]) {
    const g = stage(1, 9); if (perk) g.players[0].perks = [perk]; const bell = g.put('bell', { hits: 3, rung: 9, side: 1 }); advance(g, 1.5); aimAt(g, 0); g.press(0); g.release(0); advance(g, 2.5); assert.equal(bell.hits, left, 'perk ' + perk);
  }
});
