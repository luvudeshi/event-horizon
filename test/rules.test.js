import test from 'node:test'; import assert from 'node:assert/strict'; import { Game, rng } from '../src/game.js'; import { stage, advance, aimAt, orbit, types } from './helpers.js';
import { len, project, sub } from '../src/physics.js';
const heavyShot = (g, hold = .4) => { g.press(0); const a = advance(g, hold), n = g.targets(0).length; return { a, n }; };

test('the first rose is hit from an unmoved aim throughout the opening', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const g = new Game({ seed }), first = g.things.find(o => o.first), fireAt = .6 + (seed - 1) * 4.3 / 29;
    assert.ok(first, `seed ${seed} has an opening rose`);
    assert.equal(g.things.length, 1);
    assert.equal(g.wave, 0);
    assert.equal(first.rad, 1.15);
    while (g.t < fireAt) g.step(1 / 60);
    const center = project(g.cam(0), g.at(first));
    assert.ok(center && Math.hypot(center[0], center[1]) < .25, 'the rose stays near the center of the image');
    g.drain();
    assert.ok(g.press(0), `seed ${seed} fires at ${fireAt.toFixed(2)} s`);
    const press = g.drain();
    if (fireAt < 1.6) assert.ok(types(press, 'go').some(e => e.early), 'an early press clears the card');
    g.release(0);
    let ev = [];
    for (let i = 0; i < 20 && !types(ev, 'first').length; i++) ev.push(...advance(g, .1));
    assert.equal(types(ev, 'first').length, 1, `seed ${seed} hits the rose`);
    assert.ok(types(ev, 'hit').some(e => e.kind === 'drifter'));
  }
});

test('the first wave follows an early or later rose hit by .7 to 1.2 seconds', () => {
  for (const fireAt of [.6, 2.4]) {
    const g = new Game({ seed: 1 });
    while (g.t < fireAt) g.step(1 / 120);
    g.drain();
    assert.ok(g.press(0));
    const press = g.drain();
    assert.equal(types(press, 'go').some(e => e.early), fireAt < 1.6);
    g.release(0);
    let hitAt = null;
    for (let i = 0; i < 1200 && hitAt === null; i++) {
      g.step(1 / 120);
      if (types(g.drain(), 'first').length) hitAt = g.t;
    }
    assert.ok(hitAt !== null, `the rose is hit after a ${fireAt} s press`);
    for (let i = 0; i < 180 && !g.things.some(o => o.type === 'drifter' && !o.first && o.flash === 0); i++) {
      g.step(1 / 120);
      g.drain();
    }
    const delay = g.t - hitAt;
    assert.ok(g.things.some(o => o.type === 'drifter' && !o.first && o.flash === 0));
    assert.ok(delay >= .7 && delay <= 1.2, `the next wave follows ${delay.toFixed(2)} s after the rose`);
  }
});

test('the opening rose holds normal spawns for 3.5 seconds and duel draws stay unchanged', () => {
  const g = new Game({ seed: 17 });
  const solo = new Game({ seed: 19 }), soloRng = rng(19);
  assert.equal(solo.rand(), soloRng(), 'the opening rose consumes no discarded-wave draws');
  while (g.card > 0) g.step(1 / 60);
  advance(g, 3.45);
  assert.equal(g.wave, 0);
  assert.equal(g.things.filter(o => !o.first && o.flash === 0).length, 0);

  const seed = 19, duel = new Game({ seed, mode: 'duel' }), expected = rng(seed);
  assert.equal(duel.first, null);
  assert.equal(duel.things.length, 0);
  assert.equal(duel.rand(), expected());
});

test('a tap fires at once and never slows time', () => {
  const g = stage(); assert.ok(g.press(0)); assert.equal(g.bolts.length, 1); advance(g, .1); g.release(0); advance(g, .3); assert.equal(g.rate, 1); assert.equal(g.players[0].shots, 1); assert.equal(g.players[0].focus, 1);
});
test('holding slows time to 22 %, letting go sends a heavy shot', () => {
  const g = stage(), p = g.players[0]; g.press(0); let ev = advance(g, .15); assert.ok(!p.focusing); ev = advance(g, .6); assert.ok(p.focusing); assert.deepEqual(types(ev, 'focus').map(e => e.on), [true]);
  assert.ok(Math.abs(g.rate - .22) < .01); const t = g.t; advance(g, .5); assert.ok(Math.abs(g.t - t - .11) < .01); assert.ok(p.focus < .5 && p.charge === 1); assert.equal(p.shots, 0, 'the opening shot is forgiven');
  assert.ok(g.release(0)); assert.ok(g.bolts.at(-1).heavy); assert.equal(p.shots, 1); ev = advance(g, .5); assert.ok(g.rate > .99);
});
test('an empty focus meter lets go by itself, then refills slowly', () => {
  const g = stage(), p = g.players[0]; g.press(0); const ev = advance(g, 2.4); assert.ok(!p.focusing); assert.equal(types(ev, 'fire').filter(e => e.heavy).length, 1);
  const f = p.focus; advance(g, 1); assert.ok(p.focus > f && p.focus < .3); assert.ok(!p.focusing, 'still holding must not restart it'); g.release(0); assert.equal(g.bolts.filter(b => b.heavy).length <= 1, true);
});
test('a snap heavy shot still costs its share of the meter', () => { const g = stage(); g.press(0); advance(g, .25); g.release(0); assert.ok(g.players[0].focus <= .56); });
test('normal shot kills one drifter; heavy pierces a line of them', () => {
  for (const heavy of [false, true]) {
    const g = stage(), n = [0, 1, 2].map(k => g.put('drifter', orbit(g, 7 - k * 2, .25 * (k + 1)))); aimAt(g, 0);
    const s = []; { const from = g.posOf(0), q = g.at(n[0]); for (let k = 1; k < 3; k++) { const f = .55 + k * .2; n[k].type = 'drifter'; s.push(from.map((x, i) => x + (q[i] - x) * f)); } }
    const at = g.at.bind(g); g.at = (o, t) => o === n[1] ? s[0] : o === n[2] ? s[1] : at(o, t);
    const b = g.shoot(g.posOf(0), aimAt(g, 0).dir, 0, heavy, { live: 0 }); advance(g, 1.4); assert.equal(!!b.dead, !heavy); assert.equal(g.players[0].kills, heavy ? 3 : 1);
  }
});
test('shield: blocked from the front, open from behind, broken by a heavy shot', () => {
  const mk = () => { const g = stage(1), o = g.put('warden', { r: 3.4, off: .5, sway: 0, w: 1, spin: 0, a: .4 }); return [g, o]; };
  { const [g] = mk(); g.players[0].combo = 3; const s = aimAt(g); g.shoot(g.posOf(0), s.dir, 0, false, { live: 0 }); const ev = advance(g, 1.5); assert.equal(types(ev, 'block').length, 1); assert.equal(g.players[0].kills, 0); assert.equal(g.players[0].combo, 3); }
  { const [g] = mk(); aimAt(g, 0, true); assert.ok(g.trace(0).lock, 'the trace shows the back shot'); g.press(0); g.release(0); const ev = advance(g, 1.8), h = types(ev, 'hit')[0]; assert.equal(h?.label, 'BACKSTAB'); assert.equal(h.kind, 'warden'); assert.equal(types(ev, 'cine').length, 1); }
  { const [g] = mk(); const s = aimAt(g); g.shoot(g.posOf(0), s.dir, 0, true, { live: 0 }); const ev = advance(g, 1.5); assert.equal(types(ev, 'shield').length, 1); assert.equal(g.players[0].kills, 1); assert.notEqual(types(ev, 'hit')[0].label, 'BACKSTAB'); }
});
test('the trace does not promise a hit that a shield would stop', () => { const g = stage(1); g.put('warden', { r: 3.4, off: .5, sway: 0, w: 1, spin: 0, a: .4 }); aimAt(g); assert.ok(!g.trace(0).lock); g.players[0].focusing = true; g.players[0].spent = 0; assert.ok(g.trace(0).lock); });
test('a volatile sets off its neighbours in turn, and four make a cine', () => {
  const g = stage(), o = orbit(g, 6); g.put('volatile', o); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.put('drifter', { ...o, a: o.a + x * 1.5 / 6, r: 6 + y * 1.5 }); const far = g.put('drifter', orbit(g, 7, -1.2));
  const s = aimAt(g, 0), at = g.at.bind(g); g.shoot(g.at(g.things[0]), s.dir, 0, false, { live: 0 }); assert.ok(at); const ev = advance(g, 1.2), h = types(ev, 'hit');
  assert.equal(h.length, 5); assert.deepEqual(h.map(e => e.chain), [1, 2, 3, 4, 5]); assert.equal(h.filter(e => e.label === 'CHAIN').length, 4); assert.equal(types(ev, 'blast').length, 1); assert.equal(far.flash, 0);
  const c = types(ev, 'cine'); assert.equal(c.length, 1); assert.equal(c[0].label, 'CHAIN'); assert.ok(c[0].pts.length >= 2 && c[0].pts.flat().every(Number.isFinite));
});
test('heat ignites the quasar for 7 s: double points, free focus, then .35', () => {
  const g = stage(), p = g.players[0]; g.heat = .99; g.put('drifter', orbit(g)); aimAt(g); g.press(0); g.release(0); let ev = advance(g, 1.2); assert.deepEqual(types(ev, 'heat').map(e => e.quasar), [true]); assert.ok(g.quasar > 6 && g.heat === 1);
  g.put('drifter', orbit(g)); p.combo = 0; aimAt(g); g.press(0); g.release(0); ev = advance(g, 1.2); const h = types(ev, 'hit')[0]; assert.ok(h.quasar); assert.equal(h.pts, Math.round((100 + 3 * h.bend) * 2));
  g.press(0); advance(g, 1); assert.ok(p.focusing && p.focus === 1); g.release(0); g.left = 99; ev = advance(g, 7); assert.equal(g.quasar, 0); assert.ok(g.heat <= .35 && g.heat > .25); assert.deepEqual(types(ev, 'heat').map(e => e.quasar), [false]);
});
test('a pick offers two power-ups, a shot takes one, waiting takes one at random', () => {
  const g = new Game({ seed: 9 }); let ev = []; while (g.phase !== 'pick') { g.step(1 / 60); ev.push(...g.drain()); } const { options } = types(ev, 'pick')[0]; assert.equal(new Set(options).size, 2); assert.equal(g.things.filter(o => o.perk && !o.flash).length, 2);
  advance(g, .6); const [a, b] = g.targets(0).map(q => q.at(0)); assert.ok(len(sub(a, b)) > 8); aimAt(g, 1); g.press(0); g.release(0); ev = advance(g, 1.5); assert.deepEqual(types(ev, 'perk').map(e => e.perk), [options[1]]); assert.equal(g.act, 1); assert.equal(g.players[0].shots, 0);
  while (g.phase !== 'pick') g.step(1 / 60); const second = types(g.drain(), 'pick')[0].options; assert.ok(!second.includes(options[1])); ev = advance(g, 6.1); assert.equal(types(ev, 'perk').length, 1); assert.equal(g.act, 2); assert.equal(g.players[0].perks.length, 2);
});
test('split, echo, blast and lens do what they say', () => {
  let g = stage(); g.players[0].perks = ['split']; g.press(0); g.release(0); assert.equal(g.bolts.length, 3); assert.equal(g.players[0].shots, 1);
  g = stage(); g.players[0].perks = ['echo']; g.press(0); g.release(0); advance(g, .15); assert.equal(g.bolts.length, 1); advance(g, .05); assert.equal(g.bolts.length, 2); g.players[0].combo = 2; advance(g, 3.5); assert.equal(g.players[0].combo, 0, 'the whole volley missed');
  g = stage(); g.players[0].perks = ['blast']; const o = orbit(g); g.put('drifter', o); g.put('drifter', { ...o, r: 7.5 }); g.shoot(g.at(g.things[0]), [0, 1, 0], 0, false, { live: 0 }); advance(g, .4); assert.equal(g.players[0].kills, 2);
  g = stage(1); const t = g.rules.trace; g.players[0].perks = ['lens']; g.setRules(); assert.ok(g.rules.trace > t && g.rules.assist > .02);
});
test('a diver that falls in costs the combo; a comet refills focus and leaves quietly', () => {
  let g = stage(1); g.put('diver', { ...orbit(g, 7.5), w: 1, life: 7 }); g.players[0].combo = 6; let ev = advance(g, 7.2); assert.equal(types(ev, 'lost').length, 1); assert.equal(g.players[0].combo, 0); assert.ok(types(ev, 'lost')[0].at.every(Number.isFinite));
  g = stage(1); g.comet(); advance(g, 1.8); g.players[0].focus = 0; aimAt(g); g.press(0); g.release(0); ev = advance(g, 1.8); assert.equal(types(ev, 'hit')[0]?.label, 'COMET'); assert.ok(g.players[0].focus > .99); g.comet(); ev = advance(g, 5.4); assert.equal(g.things.length, 0); assert.equal(types(ev, 'lost').length, 0);
});
test('hit-stop freezes for about 50 ms and always lets go', () => {
  const g = stage(); g.put('drifter', orbit(g)); aimAt(g); g.press(0); g.release(0); let slow = 0, low = 1; for (let i = 0; i < 480; i++) { g.step(1 / 240); if (g.rate < .5) slow++; low = Math.min(low, g.rate); }
  assert.ok(low < .07); assert.ok(slow / 240 > .04 && slow / 240 < .15); assert.equal(g.rate, 1);
});
test('cines keep their distance', () => { const g = stage(), b = { path: [[1, 2, 3]], sim: { p: [1, 2, 3] }, bent: 90 }; g.lastCine = -99; g.cine(b, [0, 0, 0], 'drifter', ''); g.t += 5; g.cine(b, [0, 0, 0], 'drifter', ''); g.t += 4; g.cine(b, [0, 0, 0], 'drifter', ''); assert.equal(types(g.drain(), 'cine').length, 1); g.cine(b, [0, 0, 0], 'boss', '', true); assert.equal(types(g.drain(), 'cine').length, 1); });
