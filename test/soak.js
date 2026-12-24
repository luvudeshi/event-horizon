import assert from 'node:assert/strict'; import { Game, Bot, rng } from '../src/game.js'; import { len, sub } from '../src/physics.js';
const fine = v => Array.isArray(v) ? v.every(fine) : v && typeof v === 'object' ? Object.values(v).every(fine) : typeof v !== 'number' || Number.isFinite(v);
export function soak(base, n) {
  let maxThings = 0, maxBolts = 0, near = 99, deep = 99, cineGap = 99, events = 0, starts = 99;
  for (let i = 0; i < n; i++) {
    const g = new Game({ seed: base + i }), r = rng(base + i), mash = i % 4 === 3, b = new Bot(0, base + i, r()), seen = new Set(); let last = -99, k = 0;
    while (!g.over && k++ < 40000) {
      const dt = i % 4 === 0 ? 1 / 144 : i % 4 === 1 ? r() * .05 : 1 / 60;
      if (mash) { if (r() < .2) g.aim(0, r() * 4 - 2, r() < .02 ? NaN : r() * 4 - 2); if (r() < .3) g.press(0); if (r() < .1) g.release(0); if (r() < .01) g.step(NaN); } else b.step(g, dt);
      const t0 = g.t; g.step(dt); assert.ok(g.t >= t0 && g.rate >= .05 && g.rate <= 1);
      for (const e of g.drain()) { events++; assert.ok(fine(e), e.type); if (e.type === 'cine') { if (e.kind !== 'boss' || e.label === 'BACKSTAB' && !g.nova) cineGap = Math.min(cineGap, g.t - last); last = g.t; } }
      maxThings = Math.max(maxThings, g.things.length); maxBolts = Math.max(maxBolts, g.bolts.length); const p = g.players[0]; assert.ok(p.focus >= 0 && p.focus <= 1 && p.score >= 0 && g.heat >= 0 && g.heat <= 1 && fine(p.score));
      const me = g.posOf(0); for (const o of g.things) { const q = g.at(o); assert.ok(q.every(Number.isFinite)); assert.ok(o.flash >= 0 && o.flash <= 1); near = Math.min(near, len(sub(q, me))); if (o.type !== 'diver' && o.type !== 'plume' && !o.moon) deep = Math.min(deep, len(q)); if (!seen.has(o.id)) { seen.add(o.id); if (!o.moon) starts = Math.min(starts, len(q)); } }
      for (const x of g.bolts) assert.ok(fine(x.p) && fine(x.v));
    }
    assert.ok(g.over); assert.ok(g.paths.length <= 160 && g.paths.every(x => fine(x.pts))); assert.equal(g.bolts.length + g.things.length + g.echoes.length + g.fuses.length, 0);
    const t = g.t; g.step(.1); assert.ok(g.t > t); g.press(0); g.release(0); assert.equal(g.bolts.length, 0, 'nothing happens after the end');
  }
  const idle = new Game({ seed: base }); for (let k = 0; k < 9000; k++) idle.step(1 / 60); assert.ok(idle.over && idle.events.length <= 600, 'undrained events must not pile up');
  console.log(`runs ${n}, events ${events}, most things ${maxThings}, most bolts ${maxBolts}, closest to camera ${near.toFixed(1)}, deepest orbit ${deep.toFixed(2)}, deepest start ${starts.toFixed(2)}, closest cines ${cineGap.toFixed(1)} s`);
  assert.ok(maxThings <= 14 && maxBolts < 90 && near > 3 && deep > 2.2 && starts > 2.2 && cineGap >= 9);
}
