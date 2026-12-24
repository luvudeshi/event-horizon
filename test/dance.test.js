import test from 'node:test';
import assert from 'node:assert/strict';
import { Bot } from '../src/game.js';
import { Fall } from '../src/fall.js';
import { HOUR } from '../src/twin.js';
import { STEP, add, camera, len, sub, mul, nrm, solve, mouseFor, stepBolt } from '../src/physics.js';
import { projectFast } from '../src/lines.js';
import { stage } from './helpers.js';

const danceGame = (seed = 1, fall = HOUR.go + .2, started = true, aspect = 1.7) => {
  const g = stage(2, seed);
  g.players[0].aspect = aspect;
  g.boss = {
    hp: 1, max: 5, phase: 2, form: 1, charge: 0, flash: 0, shield: 0, open: 0, guard: 0,
    safe: 0, volley: 0, next: 0, cracks: 0, spin: .4,
    move: { kind: 0, dur: 2.6, t0: g.t, s: [1.2, 19, 5], v: [0, 0, 0], ph: 0, dir: 1, c: .6 }
  };
  g.left = 15;
  const at = g.bossAt(), b = {
    owner: 0, heavy: false, vol: { live: 1, hit: false, free: false, boss: false }, bent: 0,
    path: [at], sim: { p: at }
  };
  g.hitBoss(b, false);
  g.drain();
  g.fall = fall;
  g.left = Math.max(0, HOUR.merge - fall);
  g.danceStarted = started;
  g.stop = 0;
  g.rate = 1;
  g.rules.assist = 0;
  return g;
};

const filmGame = (seed, aspect, side) => {
  const g = stage(2, seed);
  g.players[0].aspect = aspect;
  g.boss = {
    hp: 1, max: 8, phase: 0, form: 0, charge: 0, flash: 0, shield: 0, open: 0, guard: 0,
    safe: 0, volley: 0, next: 0, cracks: 0, spin: .4, dive: null, dives: 0, calm: 0,
    move: { kind: 0, dur: 2.6, t0: g.t, s: [1.2, 19, 5], v: [0, 0, 0], ph: 0, dir: 1, c: .6 }
  };
  g.left = 15;
  g.things = [];
  const a = g.angAt(0, g.t) + side, at = [5 * Math.cos(a), 0, 5 * Math.sin(a)];
  g.bossAt = () => at;
  g.hitBoss({ owner: 0, heavy: false, vol: { live: 1, hit: false, free: false, boss: false }, bent: 0, path: [at], sim: { p: at } }, false);
  g.drain();
  return g;
};

const rand = seed => {
  let s = seed >>> 0;
  return () => (s = (s + 0x6D2B79F5) >>> 0) / 4294967296;
};

test('fired paths exactly follow the dance trace at both frame rates', () => {
  const times = [2.2, 4.1, 7.3, 11.6, 14.4];
  for (const hz of [60, 144]) for (let i = 0; i < times.length; i++) {
    const g = danceGame(i + hz, times[i]), p = g.players[0];
    g.aim(0, .61, .32);
    const trace = g.trace(0);
    assert.ok(trace.pts.length > 10);
    assert.ok(g.press(0));
    const b = g.bolts[0], points = [];
    g.collide = (shot, s) => { if (shot === b) points.push(s.p.slice()); };
    const needed = (trace.pts.length - 1) * 5 + 1;
    let frames = 0;
    while (points.length < needed && !b.dead && frames++ < 500) g.step(1 / hz);
    assert.ok(points.length >= needed, `${hz} Hz at fall ${times[i]}: ${points.length}/${needed}`);
    for (let j = 0; j < trace.pts.length; j++) {
      assert.ok(len(sub(points[j * 5], trace.pts[j])) < 1e-6, `${hz} Hz, fall ${times[i]}, point ${j}`);
    }
  }
});

test('fifty seeded aimed traces lock and the fired shot hits their target', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const f = HOUR.go + (seed % 12) * .9, g = danceGame(seed, f), random = rand(seed), p = g.players[0];
    let trace, point;
    for (let k = 0; k < 80 && !point; k++) {
      g.aim(0, random() * 1.6 - .8, random() * 1.6 - .8);
      trace = g.trace(0);
      for (let i = 8; i < trace.pts.length; i++) {
        const q = trace.pts[i], u = (i * 5 + 1) * STEP, two = g.pullers(g.t)(u);
        if (len(q) > 2.5 && len(q) < 14 && (!two || len(sub(q, two.p)) > 1.2)) { point = q; break; }
      }
    }
    assert.ok(point, `seed ${seed} produced no reachable trace sample`);
    const o = g.put('drifter'), at = g.at.bind(g);
    g.at = (thing, t) => thing === o ? point : at(thing, t);
    const T = g.targets(0)[0], shot = solve(g.posOf(0), g.rules.bend, T.at, random() * 6, g.pullers(g.t));
    assert.ok(shot.dist < .3, `seed ${seed} solver miss ${shot.dist}`);
    g.aim(0, ...mouseFor(g.angAt(0, g.t), g.liftAt(0), p.aspect, shot.dir));
    assert.ok(g.trace(0).lock, `seed ${seed} trace did not lock`);
    assert.ok(g.press(0));
    let hits = [];
    for (let i = 0; i < 240 && !o.flash; i++) { g.step(1 / 120); hits.push(...g.drain().filter(e => e.type === 'hit')); }
    assert.ok(o.flash, `seed ${seed} shot did not hit`);
    assert.ok(hits.some(e => e.kind === 'drifter'), `seed ${seed} had no target hit event`);
  }
});

test('a comet only locks when it survives until the shot arrives', () => {
  const traceForLife = life => {
    const g = danceGame(27, HOUR.go + 2);
    g.aim(0, .61, .32);
    const path = g.trace(0).pts, i = 20;
    assert.ok(path.length > i);
    const o = g.put('comet', { life }), point = path[i], at = g.at.bind(g);
    g.at = (thing, t) => thing === o ? point : at(thing, t);
    return g.trace(0).lock;
  };

  assert.equal(traceForLife(.01), false);
  assert.equal(traceForLife(5.2), true);
});

test('a dance target must survive at least .05 seconds before the merge', () => {
  const g = danceGame(28, HOUR.go + 2), o = {};
  g.eaten = () => false;
  const latest = HOUR.merge - g.fall - .05;
  assert.equal(g.lasts(o, latest), true);
  assert.equal(g.lasts(o, latest + .001), false);
});

test('a between-hole shot is labelled and paid once, and its trace reports the corridor', () => {
  const g = danceGame(19, HOUR.go + 3), p = g.players[0];
  let trace, aim;
  for (let mx = -.9; mx <= .9 && !trace; mx += .15) for (let my = -.9; my <= .9 && !trace; my += .15) {
    g.aim(0, mx, my);
    const candidate = g.trace(0);
    if (candidate.between) { trace = candidate; aim = [mx, my]; }
  }
  assert.ok(trace, 'a seeded aim passes through the between-hole corridor');
  g.aim(0, ...aim);
  assert.ok(g.trace(0).between);
  g.danceTick = () => {};
  p.combo = 0; p.mult = 1;
  assert.ok(g.fire(0));
  const b = g.bolts[0];
  g.collide = () => {};
  for (let i = 0; i < 400 && !b.between && !b.dead; i++) g.step(1 / 120);
  assert.ok(b.between, 'the fired shot crossed the corridor');
  const before = p.score, first = g.put('drifter');
  g.kill(b, first, false);
  const hit = g.drain().find(e => e.type === 'hit');
  assert.equal(hit.label, 'BETWEEN');
  assert.ok(hit.pts >= 1400 && p.score - before >= hit.pts);
  const next = g.put('drifter');
  g.kill(b, next, false);
  assert.equal(g.drain().find(e => e.type === 'hit').label, '');
  assert.equal(b.paid, true);
  assert.equal(trace.between, true);
});

test('dance points double, accumulate, and cannot hurt or award heat', () => {
  const g = danceGame(), p = g.players[0], before = p.score;
  g.heat = .4;
  p.combo = 0; p.mult = 1;
  const b = { owner: 0, heavy: false, bent: 0, vol: { hit: false, free: false }, path: [], sim: { p: [0, 0, 0] } };
  g.award(b, 'drifter', 100, '', [0, 0, 0]);
  const hit = g.drain().find(e => e.type === 'hit');
  assert.equal(hit.pts, 200);
  assert.equal(hit.quasar, false);
  assert.equal(hit.double, true);
  assert.equal(g.danced, 200);
  assert.equal(p.score, before + 200);
  g.hurt(0);
  assert.equal(p.score, before + 200);
  assert.equal(g.heat, .4);
  const count = g.events.filter(e => e.type === 'cine').length;
  g.cine(b, [0, 0, 0], 'drifter', '');
  assert.equal(g.events.filter(e => e.type === 'cine').length, count);
});

test('six deterministic bots always have targets, and the dance respects its object caps', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const g = danceGame(seed, HOUR.go, false), bot = new Bot(0, seed + 100, .8);
    let next = HOUR.go, ticks = 0;
    while (g.fall < HOUR.merge - 1.6) {
      if (ticks % 2 === 0) bot.step(g, 1 / 60);
      g.tick(1 / 120);
      assert.ok(g.live().length <= 7 && g.things.length <= 8, `seed ${seed} exceeded dance capacity`);
      if (g.fall + 1e-9 >= next) {
        assert.ok(g.live().length > 0, `seed ${seed} had no target at ${g.fall.toFixed(2)}`);
        next += .9;
      }
      ticks++;
    }
  }
});

test('merge ends shots, expands its no-score ring, and the run ends at HOUR.end', () => {
  const g = danceGame(7, HOUR.merge - 1 / 120), o = g.put('drifter', { r: 5, a: 0, w: 0, inc: 0, node: 0 });
  const at = g.at.bind(g);
  g.at = (thing, t) => thing === o ? [0, 0, 0] : at(thing, t);
  const score = g.players[0].score, b = g.shoot(g.posOf(0), [1, 0, 0], 0, false, { live: 0 });
  g.drain();
  g.tick(1 / 120);
  let ev = g.drain();
  assert.equal(g.merged, true);
  assert.equal(b.dead, true);
  assert.ok(b.vol.saved);
  assert.equal(ev.filter(e => e.type === 'merge').length, 1);
  assert.equal(ev.find(e => e.type === 'gone')?.kind, 'drifter');
  assert.equal(g.players[0].score, score, 'the merge ring awards no points');
  g.fall = HOUR.end - .02;
  g.step(1 / 30);
  ev = g.drain();
  assert.equal(g.over, true);
  assert.equal(g.fall, HOUR.end);
  assert.ok(ev.some(e => e.type === 'over'));
});

test('gentle merge removes every living thing without ring events', () => {
  const g = danceGame(8, HOUR.merge - 1 / 120), things = [g.put('drifter'), g.put('comet')], at = g.at.bind(g);
  g.gentle = true;
  g.at = (thing, t) => things.includes(thing) ? [20, 0, 0] : at(thing, t);
  g.tick(1 / 120);
  assert.ok(things.every(o => o.flash === -1));
  assert.equal(g.drain().some(e => e.type === 'gone'), false);
});

test('equal seeds produce identical dance waves and end states', () => {
  const run = seed => {
    const g = danceGame(seed, HOUR.go, false), states = [];
    for (let i = 0; i < 720; i++) {
      g.tick(1 / 120);
      if (i % 120 === 0) states.push({ fall: g.fall, things: g.things.map(o => [o.type, o.id, o.r, o.a, o.w, o.flash]), events: g.drain() });
    }
    return states;
  };
  assert.deepEqual(run(371), run(371));
});

test('the film keeps the second hole and living targets in view on both sides', () => {
  const outside = (cam, p) => {
    const q = [0, 0];
    return !projectFast(cam, p[0], p[1], p[2], q) || Math.abs(q[0]) > cam.aspect || Math.abs(q[1]) > 1;
  };
  for (const aspect of [.46, 1.33]) {
    let holeOutside = 0, holes = 0, targetOutside = 0, targets = 0;
    for (const side of [-1, 1]) for (let seed = 1; seed <= 10; seed++) {
      const g = filmGame(seed, aspect, side), initialLift = g.liftAt(0);
      assert.equal(g.fall, 0, 'the seraph death starts the film');
      for (let frame = 0; frame < Math.ceil(HOUR.end / STEP) + 2; frame++) {
        g.tick(STEP);
        if (frame % 24 === 0 && g.dance) {
          const cam = g.cam(0), second = g.second();
          if (outside(cam, second.p)) holeOutside++;
          holes++;
          for (const o of g.live()) {
            if (outside(cam, g.at(o))) targetOutside++;
            targets++;
          }
        }
        g.drain();
      }
      assert.ok(g.over, `aspect ${aspect}, side ${side}, seed ${seed} did not finish the film`);
      assert.ok(g.liftAt(0) > initialLift, `aspect ${aspect}, side ${side}, seed ${seed} did not rise during the film`);
    }
    assert.ok(holeOutside / holes < .08 && targetOutside / targets < .08,
      `aspect ${aspect}: ${holeOutside}/${holes} second-hole positions and ${targetOutside}/${targets} living targets were outside`);
  }
});

test('fall orbit matches game state and zoom covers tall, middle, and wide windows', () => {
  for (const aspect of [.46, 1.33, 1.7]) {
    const g = danceGame(25, HOUR.go, true, aspect), F = new Fall(g.boss.fell, g.cam(0), g.gentle, g.a2, g.roll);
    if (aspect < .7) {
      assert.ok(g.roll);
      g.fall = HOUR.go + 4;
      assert.equal(g.zoom(), .83);
    } else if (aspect < 1.6) {
      assert.equal(g.roll, null);
      g.fall = HOUR.go + 4;
      assert.equal(g.zoom(), .9);
    } else {
      assert.equal(g.roll, null);
      g.fall = HOUR.go + 4;
      assert.equal(g.zoom(), 1);
    }
    for (const f of [HOUR.open + .01, 3, 9, HOUR.merge - .3]) {
      g.fall = f;
      const a = F.twin(f), b = g.second();
      assert.deepEqual(a.p, b.p, `aspect ${aspect}, fall ${f}`);
      assert.equal(a.m, b.m);
      assert.equal(a.a, b.a);
    }
  }
  const g = stage(2), p = g.players[0];
  p.aspect = .46; p.mx = .37; p.my = -.42;
  assert.deepEqual(g.cam(0), camera(g.angAt(0, g.t), g.liftAt(0, g.t), p.mx, p.my, p.aspect));
});

test('dance comets use the right tall and wide axes; near roses and wave order stay exact', () => {
  for (const aspect of [.46, 1.7]) {
    const g = danceGame(61, HOUR.go, true, aspect), tall = aspect < .7, seat = g.seat(g.t);
    g.rand = () => 0;
    g.danceComet();
    const comet = g.live().find(o => o.type === 'comet');
    assert.deepEqual(comet.m, add(mul(seat.n, Math.cos(.7)), tall ? seat.s : seat.u, tall ? .3 * Math.sin(.7) : Math.sin(.7)));
    assert.deepEqual(comet.s, tall ? seat.u : seat.s);
  }

  const g = danceGame(62, HOUR.go, true, .46), seat = g.seat(g.t);
  g.things = [];
  g.setRules();
  assert.equal(g.rules.assist, .034);
  g.rand = () => 0;
  g.danceNear(1); g.danceNear(1); g.danceNear(-1);
  const near = g.live().filter(o => o.near);
  assert.deepEqual(near.map(o => o.near), [1, -1]);
  for (const o of near) assert.deepEqual(g.at(o), add(add(mul(seat.n, -6.8), seat.s, o.near * 1.9), seat.u, -.8));
  g.danceMoon();
  assert.equal(g.live().find(o => o.moon).r, 2.6);

  const waves = [], names = ['danceNear', 'danceMoon', 'danceDrifters', 'danceCluster', 'danceComet', 'dancePlume'];
  for (const name of names) g[name] = (...args) => waves.push([name, ...args]);
  let draws = 0;
  g.rand = () => { draws++; return 0; };
  for (let i = 0; i < 6; i++) g.danceWave();
  assert.equal(draws, 6, 'each wave draws its side before making its pattern');
  assert.deepEqual(waves, [
    ['danceNear', 1], ['danceNear', -1], ['danceMoon'], ['danceDrifters', 1],
    ['danceCluster', 3], ['danceNear', -1],
    ['danceComet'], ['dancePlume'], ['dancePlume'], ['danceNear', -1],
    ['danceMoon'], ['danceNear', -1], ['danceDrifters', 1],
    ['dancePlume'], ['dancePlume'], ['danceNear', -1],
    ['danceNear', -1], ['danceDrifters', 1], ['danceComet']
  ]);
});

test('the optional second pull changes a shot, while no second pull stays identical', () => {
  const a = { p: [0, 0, 9], v: [1, .2, -15] }, b = { p: a.p.slice(), v: a.v.slice() };
  stepBolt(a, 1.7);
  stepBolt(b, 1.7, STEP, null);
  assert.deepEqual(a, b);
  const c = { p: [0, 0, 9], v: [1, .2, -15] }, d = { p: c.p.slice(), v: c.v.slice() };
  stepBolt(c, 1.7, STEP, { p: [4, 1, 1], m: .5 });
  stepBolt(d, 1.7);
  assert.notDeepEqual(c, d);
  const inside = { p: [0, 0, 1.2], v: [1, 0, 0] };
  const before = structuredClone(inside);
  assert.equal(stepBolt(inside, 1.7, STEP, { p: [0, 0, 2], m: .62 }), 0);
  assert.deepEqual(inside, before);
});