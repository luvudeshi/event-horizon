import test from 'node:test'; import assert from 'node:assert/strict'; import { stage, advance, aimAt, types } from './helpers.js'; import { add, camera, contact, dot, len, mouseFor, mul, nrm, project, solveRound, sub, SPEED, STEP } from '../src/physics.js'; import { Bot, Game } from '../src/game.js';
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
const startDive = (seed = 1, turn = 0) => {
  const g = arena(seed), B = g.boss;
  g.players[0].ang += turn;
  B.form = 0; B.phase = 0; B.dive = null; B.dives = 0; B.calm = 6.999;
  B.charge = 0; B.volley = 0; B.next = 0; B.safe = 0; B.guard = 0; B.shield = 0;
  g.bolts = [];
  advance(g, 1 / 120);
  assert.ok(B.dive, 'the dive starts when calm reaches seven seconds');
  g.drain();
  return g;
};
const hiddenDive = (seed = 1) => { const g = startDive(seed); advance(g, 2); return g; };
const diveAt = (t, seed = 1, turn = 0) => { const g = startDive(seed, turn); advance(g, t - g.boss.dive.t); return g; };
const bossShot = (g, heavy = false) => ({ owner: 0, heavy, vol: { live: 1, hit: false, free: false, boss: false }, bent: 0, path: [], sim: { p: g.bossAt() } });

test('the first-form dive starts on its own about seven seconds in and never exceeds two', () => {
  const g = arena(9), events = [], times = [];
  while (!g.over) {
    g.step(1 / 120);
    const ev = g.drain();
    events.push(...ev);
    for (const e of types(ev, 'dive')) times.push(45 - g.left);
  }
  const dives = types(events, 'dive');
  assert.ok(dives.length >= 1 && dives.length <= 2);
  assert.deepEqual(dives.map(e => e.n), dives.map((_, i) => i + 1));
  assert.ok(times[0] >= 6.99 && times[0] < 12, 'first dive follows the opening seven seconds');
  assert.ok(dives[0].at.every(Number.isFinite));
});

test('the hidden entry is a round target with no easing radius', () => {
  const g = hiddenDive(21), eye = g.targets(0).find(T => T.kind === 'boss');
  assert.ok(g.bossHides());
  assert.equal(eye.round, true);
  assert.equal('ease' in eye, false);
  assert.deepEqual(eye.at(0), g.bossAt(), 'the target position stays true');
  assert.ok(Math.abs(len(sub(eye.aim(0), eye.at(0))) - 1.6) < 1e-8, 'the Bot-only aim point sits beside the eye');
});

test('the assisted trace lands from every lit mouse position throughout the hidden interval', () => {
  for (const t of [1, 2, 3, 4, 4.5, 4.85]) {
    const g = diveAt(t, 22), lit = [];
    assert.ok(g.bossHides(), `dive time ${t} is hidden`);
    assert.ok(g.targets(0).every(T => T.kind === 'boss'), 'nothing else is a target');
    const target = g.targets(0).find(T => T.kind === 'boss'), from = g.posOf(0);
    const aimed = solveRound(from, g.rules.bend, target.at, 0).dir;
    const [cx, cy] = mouseFor(g.angAt(0, g.t), g.liftAt(0, g.t), g.players[0].aspect, aimed);
    for (let i = 0; i < 60; i++) {
      const mx = cx - .12 + (i % 12) * .24 / 11, my = cy - .12 + Math.floor(i / 12) * .24 / 4;
      g.aim(0, mx, my);
      if (g.trace(0).lock) lit.push([mx, my]);
    }
    assert.ok(lit.length >= 10, `dive time ${t} has ${lit.length}/60 lit positions`);
    for (const [mx, my] of lit) {
      const shot = diveAt(t, 22), B = shot.boss, hp = B.hp;
      shot.aim(0, mx, my);
      assert.ok(shot.trace(0).lock, `dive time ${t}, mouse ${mx},${my} stays lit`);
      assert.ok(shot.press(0));
      shot.release(0);
      const ev = advance(shot, 1.4);
      assert.equal(B.hp, hp - 2, `dive time ${t}, mouse ${mx},${my} hits the seraph`);
      assert.equal(types(ev, 'hit')[0]?.label, 'ROUND');
      assert.equal(types(ev, 'hurt').length, 0);
      assert.equal(types(ev, 'lunge').length, 0);
    }
  }
});

test('round assist turns three near-hole angles in eight directions and leaves a straight shot alone', () => {
  for (let i = 0; i < 8; i++) for (const a of [.24, .28, .32]) {
    const g = diveAt(2, 30 + i, i * Math.PI / 4), T = g.targets(0).find(q => q.kind === 'boss'), from = g.posOf(0);
    const solution = solveRound(from, g.rules.bend, T.at, i * Math.PI / 4), n = nrm(mul(from, -1));
    const e = nrm(add(solution.dir, n, -dot(solution.dir, n))), raw = nrm(add(mul(n, Math.cos(a)), e, Math.sin(a)));
    const aimed = g.assist(0, from, raw, false);
    assert.notDeepEqual(aimed, raw, `angle ${a}, direction ${i} is turned`);
    assert.ok(contact(from, aimed, g.rules.bend, T.at, T.rad * .95), `angle ${a}, direction ${i} meets the boss`);
    const b = g.shoot(from, aimed, 0, false, { live: 0 }), hp = g.boss.hp, ev = advance(g, 1.4);
    assert.equal(g.boss.hp, hp - 2);
    assert.equal(b.due, true);
    assert.equal(types(ev, 'hit')[0]?.label, 'ROUND');
    assert.equal(types(ev, 'hurt').length, 0);
  }
  const g = diveAt(2, 88), T = g.targets(0).find(q => q.kind === 'boss'), from = g.posOf(0), n = nrm(mul(from, -1));
  const { s } = g.seat(g.t), raw = nrm(add(mul(n, Math.cos(.1)), s, Math.sin(.1)));
  assert.equal(g.round(from, raw, g.rules.bend, T, 0), null);
  assert.deepEqual(g.assist(0, from, raw, false), raw, 'a shot under .15 radians is not redirected');
});

test('a shot that will miss does not hold the lunge', () => {
  const g = diveAt(4.88, 89), from = g.posOf(0), n = nrm(mul(from, -1));
  const b = g.shoot(from, n, 0, false, { live: 0 });
  assert.equal(b.due, false);
  const ev = advance(g, .04);
  assert.ok(types(ev, 'lunge').length, 'the lunge starts while the miss is still in flight');
});

test('twenty Bot fights never dive through a boss bolt or leave a target in the dive path', () => {
  let dives = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = arena(seed), bot = new Bot(0, 100 + seed, .25);
    for (let i = 0; i < 12000 && !g.over; i++) {
      bot.step(g, STEP);
      g.step(STEP);
      const ev = g.drain();
      if (types(ev, 'dive').length) {
        dives += types(ev, 'dive').length;
        assert.equal(g.bolts.some(b => b.owner === 'boss' && !b.dead), false, `seed ${seed} starts clear of boss bolts`);
        assert.equal(g.live().some(o => g.inWay(o)), false, `seed ${seed} starts with a clear path`);
      }
      if (g.bossHides()) assert.equal(g.live().some(o => o.type === 'comet'), false, `seed ${seed} has no comet during the hide`);
    }
  }
  assert.ok(dives > 0, 'Bot fights exercised the first-form dive');
});

test('a fold hit leaves the dive running, a lunge hit ends it; unattended dives strike once', () => {
  const fold = startDive(40), F = fold.boss, dive = F.dive, hp = F.hp;
  fold.hitBoss(bossShot(fold), false);
  assert.equal(F.hp, hp - 1);
  assert.equal(F.dive, dive);
  assert.equal(F.move.kind, 4);
  assert.equal(types(fold.drain(), 'hurt').length, 0);

  const lunge = startDive(41);
  advance(lunge, 5.1);
  const B = lunge.boss, lungeHp = B.hp;
  assert.ok(B.dive.t >= 4.9);
  lunge.hitBoss(bossShot(lunge), false);
  const ev = lunge.drain();
  assert.equal(B.hp, lungeHp - 1);
  assert.equal(B.dive, null);
  assert.equal(B.calm, 0);
  assert.equal(types(ev, 'hurt').length, 0);

  const g = startDive(51), started = g.t;
  const events = advance(g, 6.1);
  assert.ok(g.boss.dive && g.boss.dive.t < 6.15, 'the deterministic lunge has not surfaced early');
  const rest = advance(g, .2);
  events.push(...rest);
  assert.equal(g.boss.dive, null);
  const hurts = types(events, 'hurt');
  assert.equal(hurts.length, 1);
  assert.ok(g.t - started >= 6.15 && g.t - started < 6.35);
});

test('fold hits keep the boss target available through the hidden interval', () => {
  const cases = [
    { name: 'normal', heavy: false, hp: 8, phase: 0 },
    { name: 'heavy', heavy: true, hp: 8, phase: 0 },
    { name: 'phase change', heavy: false, hp: 6, phase: 1 }
  ];
  for (const [i, c] of cases.entries()) {
    const g = startDive(42 + i), B = g.boss, dive = B.dive;
    B.hp = c.hp;
    g.hitBoss(bossShot(g, c.heavy), c.heavy);
    assert.equal(B.phase, c.phase, c.name);
    assert.equal(B.dive, dive, c.name);
    assert.ok(B.safe <= .3, `${c.name} fold hit safe ${B.safe}`);
    assert.equal(B.guard, 0, c.name);
    while (!g.bossHides()) g.step(STEP);
    assert.ok(B.safe <= .3, `${c.name} safe when hiding begins`);
    while (B.dive && B.dive.t < 4.9) {
      assert.ok(g.targets(0).some(T => T.kind === 'boss'), `${c.name} boss target remains while hidden`);
      g.step(STEP);
    }
  }
});

test('a caught hit dazes the eye and carries its phase change through the dive', () => {
  const g = hiddenDive(70), B = g.boss;
  g.hitBoss(bossShot(g), false);
  let ev = g.drain();
  assert.equal(B.hp, 6);
  assert.equal(B.dive, null);
  assert.equal(B.calm, 0);
  assert.equal(B.safe, .6);
  assert.equal(B.guard, 0);
  assert.equal(B.open, 3.6);
  assert.equal(B.shield, 0);
  assert.equal(g.players[0].focus, 1);
  assert.ok(ev.findIndex(e => e.type === 'bosshit') < ev.findIndex(e => e.type === 'cine'));

  const h = hiddenDive(71), C = h.boss;
  C.hp = 3;
  const moves = [], bossMove = h.bossMove.bind(h);
  h.bossMove = (...args) => { moves.push(args); bossMove(...args); };
  h.hitBoss(bossShot(h), false);
  ev = h.drain();
  assert.equal(C.phase, 2);
  assert.equal(C.form, 1);
  assert.equal(C.hp, C.max);
  assert.equal(C.dive, null);
  assert.ok(C.safe >= 2);
  assert.deepEqual(moves, [[2, 1.9]]);
  assert.deepEqual(types(ev, 'bossphase').map(e => e.phase), [2]);
  assert.equal(types(ev, 'bossform').length, 1);
  assert.ok(ev.findIndex(e => e.type === 'bosshit') < ev.findIndex(e => e.type === 'cine'));
});

test('dive and lunge movement consume no game RNG draws', () => {
  const g = startDive(61);
  g.rand = () => { throw new Error('dive movement consumed a random draw'); };
  advance(g, 6.1);
  assert.ok(g.boss.dive.t >= 6);
  assert.equal(g.boss.move.kind, 5);
});

test('the bot delays preference for the hidden seraph and never charges a heavy shot at it', () => {
  const at = () => [0, 0, 7], g = {
    mode: 'solo', t: 0, fall: null, rules: { bend: 0 }, players: [{ focus: 1, aspect: 1.7 }], zoom: () => 1,
    boss: { form: 0, shield: 0, charge: 0, dive: { t: 1 } },
    posOf: () => [0, 0, 13], angAt: () => 0, liftAt: () => 0,
    bossHides() { return this.boss.dive.t > .77 && this.boss.dive.t < 4.9; },
    targets() { return [{ kind: 'drifter', rad: 1, at }, { kind: 'boss', rad: 1.9, shield: 0, at }]; }
  };
  const bot = new Bot(0, 8, .5);
  bot.rand = () => 0;
  assert.equal(bot.choose(g)?.q.kind, 'drifter');
  g.boss.dive.t = 1.5;
  const plan = bot.choose(g);
  assert.equal(plan?.q.kind, 'boss');
  assert.equal(plan.heavy, false);

  const aim = () => [1.6, 0, 7];
  g.targets = () => [{ kind: 'boss', rad: 1.9, shield: 0, at, aim }];
  const expected = solveRound(g.posOf(0), 0, aim, 0).dir;
  assert.deepEqual(bot.choose(g)?.dir, expected, 'Bot solving uses the aim callback');
});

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
