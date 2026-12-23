// Shared by the tests; contains none itself.
import assert from 'node:assert/strict'; import { run } from '../tools/runs.js'; import { Game } from '../src/game.js'; import { solve, solveBehind, mouseFor } from '../src/physics.js';
export function fairDuels(base, n) {
  const w = [0, 0, 0]; let secs = 0; for (let i = 0; i < n; i++) { const r = run(base + i, 'duel', .7); assert.ok(r.g.over && r.secs < 80); w[r.g.winner + 1]++; secs += r.secs; }
  console.log('draws, seat 1, seat 2:', w, 'mean seconds', (secs / n).toFixed(0)); assert.ok(Math.abs(w[1] - w[2]) < 3 * Math.sqrt(n), 'seat bias beyond three sigma');
}
/** A solo game past its first card with an empty sky and no spawning, for staging single situations. */
export function stage(act = 0, seed = 1) {
  const g = new Game({ seed }); g.act = act; g.setRules(); g.left = g.rules.len; g.card = 0; g.things = []; g.spawnTick = () => {}; g.drain(); return g;
}
export const advance = (g, secs, hz = 120, each) => { const ev = []; for (let i = 0; i < secs * hz; i++) { each?.(g); g.step(1 / hz); ev.push(...g.drain()); } return ev; };
/** Point player 0 at a target so that a shot fired now arrives. */
export function aimAt(g, k = 0, behind = false) {
  const q = g.targets(0)[k], from = g.posOf(0), s = behind ? solveBehind(from, g.rules.bend, q.at, q.rad, u => g.posOf(0, g.t + u)) : solve(from, g.rules.bend, q.at);
  const p = g.players[0]; g.aim(0, ...mouseFor(g.angAt(0, g.t), p.lift, p.aspect, s.dir)); return s;
}
export const orbit = (g, r = 6, a = 1.1) => ({ r, a: g.players[0].ang + a, w: 0, inc: 0, node: 0 });
export const types = (ev, t) => ev.filter(e => e.type === t);
