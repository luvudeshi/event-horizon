// Plays whole games with bots, headlessly, and collects statistics.
import { Game, Bot } from '../src/game.js';
export function run(seed, mode, skill, hz = 60) {
  const g = new Game({ seed, mode }), bots = g.players.map((_, i) => new Bot(i, seed + i * 99, skill)), s = { ev: {}, kinds: {}, labels: {}, perks: [], empty: 0, frames: 0, slow: 0, maxBolts: 0, maxThings: 0, maxCombo: 0, cineBends: [], acts: [0, 0, 0], shieldHits: 0 };
  let n = 0, bare = 0, was = 0;
  while (!g.over && n++ < 240 * hz) {
    bots.forEach(b => b.step(g, 1 / hz)); const act = Math.max(0, g.act), before = g.players[0].score; g.step(1 / hz);
    for (const e of g.drain()) {
      s.ev[e.type] = (s.ev[e.type] || 0) + 1;
      if (e.type === 'hit') { s.kinds[e.kind] = (s.kinds[e.kind] || 0) + 1; if (e.label) s.labels[e.label] = (s.labels[e.label] || 0) + 1; }
      if (e.type === 'heat' && e.quasar) s.ev.quasar = (s.ev.quasar || 0) + 1;
      if (e.type === 'perk') s.perks.push(e.perk); if (e.type === 'cine') s.cineBends.push([e.kind, e.label, e.bend]);
    }
    s.acts[act] += g.players[0].score - before; if (g.rate < .5) s.slow++;
    // time with nothing at all to shoot, in world seconds (not counted: the breath in which the boss changes)
    if (mode === 'solo' && !g.over && !g.nova && g.targets(0).length === 0 && g.phase === 'act' && !(g.boss?.form === 1 && g.boss.safe > 0)) bare += g.t - was; else bare = 0; was = g.t; s.empty = Math.max(s.empty, bare);
    s.maxBolts = Math.max(s.maxBolts, g.bolts.length); s.maxThings = Math.max(s.maxThings, g.things.length + (g.boss ? 1 : 0));
  }
  s.frames = n; return { g, secs: n / hz, world: g.t, ev: s.ev, s };
}
