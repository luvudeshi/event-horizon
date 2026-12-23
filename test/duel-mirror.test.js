import test from 'node:test'; import assert from 'node:assert/strict'; import { Game, Bot, rng } from '../src/game.js'; import { mouseFor, solve } from '../src/physics.js';
test('duels never spawn waves and a player hit consumes one bolt and one hit point', () => {
  const g = new Game({ seed: 2, mode: 'duel' });
  assert.deepEqual(g.things, []);
  for (let i = 0; i < 300; i++) g.step(1 / 60);
  assert.deepEqual(g.things, []);
  const hp = g.players[1].hp;
  assert.ok(g.fire(0));
  const b = g.bolts[0];
  g.collide(b, { p: g.posOf(1), v: b.sim.v }, g.t);
  assert.equal(g.players[1].hp, hp - 1);
  assert.ok(b.dead);
  g.tick(1 / 120);
  assert.ok(!g.bolts.includes(b));
});

test('the seats are exact mirror images: mirrored hands give mirrored games', () => {
  let hits = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Game({ seed, mode: 'duel' }), r = rng(seed); let mx = 0, my = 0, n = 0;
    while (!g.over && n++ < 9000) {
      if (n % 45 === 1) { const s = solve(g.posOf(0), 1.7, u => g.posOf(1, g.t + u), r() * 6); [mx, my] = mouseFor(g.angAt(0, g.t), g.players[0].lift, 1.7, s.dir); mx += (r() - .5) * .3; my += (r() - .5) * .3; }
      g.aim(0, mx, my); g.aim(1, -mx, -my); if (n % 45 === 2) { assert.equal(g.fire(0), g.fire(1)); } g.step(1 / 60);
      const [a, b] = g.players; assert.equal(a.hp, b.hp); assert.equal(a.hits, b.hits);
      const A = g.bolts.filter(x => x.owner === 0), B = g.bolts.filter(x => x.owner === 1); assert.equal(A.length, B.length);
      A.forEach((x, k) => { const y = B[k]; assert.ok(Math.hypot(x.p[0] + y.p[0], x.p[1] + y.p[1], x.p[2] - y.p[2]) < 1e-6); });
    }
    assert.ok(g.over); assert.equal(g.winner, -1, 'equal play is a draw, even when the last hits land together'); hits += g.players[0].hits;
  }
  console.log('mirrored hits per seat', hits); assert.ok(hits > 10);
});
test('the duel has no focus, no slow motion, no heavy shot and no bullet cam', () => {
  const g = new Game({ seed: 4, mode: 'duel' }); for (let i = 0; i < 150; i++) g.step(1 / 60); assert.equal(g.card, 0);
  assert.ok(g.press(0)); const t = g.t; for (let i = 0; i < 60; i++) g.step(1 / 60); assert.ok(Math.abs(g.t - t - 1) < 1e-6); assert.equal(g.rate, 1); assert.ok(!g.players[0].focusing); assert.equal(g.release(0), false);
  assert.ok(g.paths.length + g.bolts.length === 1 && !g.drain().some(e => ['focus', 'cine', 'heat', 'pick'].includes(e.type)));
});
test('only the winning hit of a duel gets a bullet cam, from the winner, together with the end', () => {
  for (let seed = 1; seed < 9; seed++) {
    const g = new Game({ seed, mode: 'duel' }), b = [new Bot(0, seed, .6), new Bot(1, seed + 50, .6)]; let c = [], k = 0;
    while (!g.over && k++ < 6000) { b.forEach(x => x.step(g, 1 / 60)); g.step(1 / 60); const ev = g.drain(), here = ev.filter(e => e.type === 'cine'); c.push(...here); if (here.length) assert.ok(ev.some(e => e.type === 'over')); }
    if (g.winner >= 0 && g.players[1 - g.winner].hp <= 0) { assert.equal(c.length, 1); assert.equal(c[0].i, g.winner); assert.ok(c[0].pts.length > 3); }
  }
});
test('a quasar lasts seven real seconds even when slow motion is held all the way', () => {
  const g = new Game({ seed: 3 }); while (g.card > 0) g.step(1 / 60); g.heat = 1; g.quasar = 7; g.left = 99; g.players[0].focus = 1; g.press(0); let s = 0; while (g.quasar > 0 && s < 40) { g.step(1 / 60); s += 1 / 60; } assert.ok(s > 6.5 && s < 7.6, String(s));
});
