// How findable is the curved shot into a warden's back? node tools/wardens.js [count]
import { Game } from '../src/game.js'; import { contact, headOn, solveBehind, solve, nrm, sub, len } from '../src/physics.js'; import { pathToFileURL } from 'node:url';
export function wardens(count, lift = .17) {
  const out = { n: 0, back: 0, widths: [], plain: 0, close: 99 };
  for (let k = 0; k < count; k++) {
    const g = new Game({ seed: k * 13 + 5 }); g.act = 1; g.setRules(); g.rise = { from: lift, to: lift, t0: 0, dur: 1 }; g.things = []; g.t = (k % 9) * 3; g.warden(); const o = g.things[0], t = g.t + (k * 1.7) % 12, from = g.posOf(0, t), at = u => g.at(o, t + u), to = u => g.posOf(0, t + u);
    const s = solveBehind(from, 1.7, at, o.rad, to, .342, .004), h = solve(from, 1.7, at, k); out.n++;
    out.close = Math.min(out.close, len(at(0))); if (s) { out.back++; out.widths.push(s.width * 1000); } if (h.dist < o.rad) out.plain++;
    const c = contact(from, nrm(sub(at(.8), from)), 1.7, at, o.rad); if (c && headOn(c.v, at(c.t), to(c.t)) <= .342) out.naive = (out.naive || 0) + 1;
  }
  out.widths.sort((a, b) => a - b); return out;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const r = wardens(+process.argv[2] || 200), w = r.widths, q = f => w[Math.floor(w.length * f)]?.toFixed(0), px = x => (x * 1.55 * .54).toFixed(0);
  console.log(`wardens ${r.n}: back shot exists ${(r.back / r.n * 100).toFixed(1)}%, window p10 ${q(.1)} median ${q(.5)} p90 ${q(.9)} mrad (median ${px(q(.5))} px at 1080p), any shot reaches ${(r.plain / r.n * 100).toFixed(1)}%, straight aim lands in the back ${r.naive || 0}, nearest to the hole ${r.close.toFixed(2)}`);
}
