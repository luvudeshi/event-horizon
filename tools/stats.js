// Tuning table: node tools/stats.js [runs per skill] [skills, comma separated]. One worker per core.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { cpus } from 'node:os'; import { run } from './runs.js';
const slim = r => { const p = r.g.players[0]; return { score: p.score, acc: p.shots ? p.hits / p.shots : 0, kills: p.kills, bent: p.bent, best: p.best, secs: r.secs, world: r.world, lit: r.g.lit, won: r.g.winner === 0, hp: r.g.boss?.hp ?? 9, ev: r.ev, s: r.s }; };
if (!isMainThread) { parentPort.postMessage(workerData.map(([k, seed, skill]) => [k, slim(run(seed, 'solo', skill))])); }
else {
  const N = +process.argv[2] || 40, skills = (process.argv[3] || '.95,.5,0').split(',').map(Number), jobs = skills.flatMap((s, k) => Array.from({ length: N }, (_, i) => [k, i * 7 + 1, s])), W = Math.max(2, cpus().length - 2);
  const out = (await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const x = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % W === w) }); x.on('message', ok); x.on('error', no); })))).flat();
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), row = (name, f, d = 1) => console.log(name.padEnd(24), ...skills.map((_, k) => f(out.filter(o => o[0] === k).map(o => o[1])).toFixed?.(d).padStart(9)));
  const avg = (name, f, d) => row(name, a => mean(a.map(f)), d);
  console.log('skill'.padEnd(24), ...skills.map(s => String(s).padStart(9)));
  avg('score', r => r.score, 0); row('score p10', a => a.map(r => r.score).sort((x, y) => x - y)[Math.floor(a.length * .1)], 0); row('score p90', a => a.map(r => r.score).sort((x, y) => x - y)[Math.floor(a.length * .9)], 0);
  for (const a of [0, 1, 2]) avg('  from act ' + (a + 1), r => r.s.acts[a], 0);
  avg('accuracy', r => r.acc, 2); avg('kills', r => r.kills); avg('best combo', r => r.best); avg('best bend', r => r.bent, 0); avg('boss beaten', r => r.won ? 1 : 0, 2); avg('boss hp left', r => r.hp);
  for (const k of ['drifter', 'volatile', 'warden', 'comet', 'diver', 'boss', 'bolt', 'self']) avg('hits: ' + k, r => r.s.kinds[k] || 0);
  for (const k of ['CURVED', 'SLINGSHOT', 'BACKSTAB', 'CHAIN']) avg('label: ' + k, r => r.s.labels[k] || 0);
  for (const k of ['quasar', 'cine', 'hurt', 'block', 'shield', 'lost', 'focus', 'swallow', 'rosary', 'bell', 'bossform']) avg(k + ' events', r => r.ev[k] || 0);
  avg('cathedral lit', r => r.lit, 2); avg('slow-motion share', r => r.s.slow / r.s.frames, 2); avg('real seconds', r => r.secs, 0); row('  min', a => Math.min(...a.map(r => r.secs)), 0); row('  max', a => Math.max(...a.map(r => r.secs)), 0); avg('world seconds', r => r.world, 0);
  row('emptiest stretch, s', a => Math.max(...a.map(r => r.s.empty)), 2); row('most bolts', a => Math.max(...a.map(r => r.s.maxBolts)), 0); row('most things + boss', a => Math.max(...a.map(r => r.s.maxThings)), 0);
  const c = out.flatMap(o => o[1].s.cineBends); console.log('cines by label:', Object.entries(c.reduce((m, [k, l]) => (m[l || 'plain ' + k] = (m[l || 'plain ' + k] || 0) + 1, m), {})).map(x => x.join(' ')).join(', '));
  const perk = {}; for (const [k, r] of out) for (const q of r.s.perks) (perk[q] ??= []).push(r.score); console.log('mean score by power-up:', Object.entries(perk).map(([k, v]) => `${k} ${mean(v).toFixed(0)} (${v.length})`).join(', '));
}
