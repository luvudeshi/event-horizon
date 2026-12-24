// Can the player see and shoot what is there? node tools/sight.js [runs] [skill] [path of another game.js to compare]
// For every live target, five times a second: where its light arrives in the picture (looking straight ahead), and what is wrong with that.
import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path'; import { project, camera, dot, len, seenDir, solve, sub } from '../src/physics.js';
export function sight({ Game, Bot }, runs, skill = .5, hz = 60) {
  const out = {}, form = [];
  const note = (act, kind, why) => { const k = act + ' ' + kind, o = out[k] ??= { n: 0, edge: 0, words: 0, far: 0, eye: 0, shut: 0, asked: 0 }; for (const w of why) o[w]++; };
  for (let s = 0; s < runs; s++) {
    const g = new Game({ seed: 900 + s }), b = new Bot(0, 900 + s, skill); let k = 0, f = null, real = 0;
    while (!g.over && k++ < 14000) {
      b.step(g, 1 / hz); g.step(1 / hz); real += 1 / hz;
      for (const e of g.drain()) { if (e.type === 'bossform') f = { t: real, thrown: 0, shot: 0, hurt: 0, hits: 0, won: false }; if (!f) continue; if (e.type === 'fire' && e.feather) f.thrown++; if (e.type === 'hit' && e.kind === 'bolt') f.shot++; if (e.type === 'hurt') f.hurt++; if (e.type === 'hit' && e.kind === 'boss') f.hits++; if (e.type === 'bossdown') { f.won = true; f.secs = real - f.t; form.push(f); f = null; } }
      if (k % 12 || g.card > 0 || g.over || g.nova > 0) continue;
      const lift = g.liftAt ? g.liftAt(0, g.t) : g.players[0].lift, cam = camera(g.angAt(0, g.t), lift), B = g.boss && g.boss.form === 1 ? project(cam, g.bossAt()) : null;
      for (const T of g.targets(0)) {
        const p = T.at(0), q = project(cam, p), why = ['n'];
        if (!q || Math.abs(q[0]) > 1.62 || Math.abs(q[1]) > .93) why.push('edge');
        else if (q[1] > .6 && Math.abs(q[0]) < .3 || B === null && g.act === 2 && q[1] < -.8 && Math.abs(q[0]) < .4) why.push('words');
        if (!(T.kind === 'boss' && g.bossHides()) && dot(p, cam.E) < -.97 * len(p) * cam.R) why.push('far');
        if (B && q && T.kind !== 'boss' && T.kind !== 'feather' && Math.hypot(q[0] - B[0], q[1] - B[1]) < .3 && len(sub(p, cam.E)) > len(sub(g.bossAt(), cam.E))) why.push('eye');
        if (k % 120 === 0) { why.push('asked'); if (solve(g.posOf(0), g.rules.bend, T.at, k).dist > T.rad) why.push('shut'); }
        note(g.act + 1, T.kind, why);
      }
    }
    if (f) { f.secs = real - f.t; form.push(f); }
  }
  return { out, form };
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const M = await import(pathToFileURL(resolve(process.argv[4] || new URL('../src/game.js', import.meta.url).pathname)).href), { out, form } = sight(M, +process.argv[2] || 20, +(process.argv[3] || .5)), pc = (a, b) => (100 * a / (b || 1)).toFixed(1).padStart(8);
  console.log('act kind'.padEnd(14), '   looks    edge%  words%  behind%    eye%  no shot%');
  for (const k of Object.keys(out).sort()) { const o = out[k]; console.log(k.padEnd(14), String(o.n).padStart(8), pc(o.edge, o.n), pc(o.words, o.n), pc(o.far, o.n), pc(o.eye, o.n), pc(o.shut, o.asked)); }
  if (form.length) { const mean = f => (form.reduce((a, x) => a + f(x), 0) / form.length).toFixed(1), secs = form.map(f => f.secs).sort((a, b) => a - b); console.log(`second form ${form.length} times: beaten ${form.filter(f => f.won).length}, seconds median ${secs[secs.length >> 1].toFixed(1)} (${secs[0].toFixed(1)} to ${secs.at(-1).toFixed(1)}), hits on it ${mean(f => f.hits)}, feathers thrown ${mean(f => f.thrown)}, shot down ${mean(f => f.shot)}, player struck ${mean(f => f.hurt)}`); }
}
