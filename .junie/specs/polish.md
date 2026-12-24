# After the judges: an honest dive, a dance that fits every window

Written by Claude Code. Junie writes the code from this page. The numbers and the code shown were tried in a scratch copy and are the ones to use. Where this page and `fight.md`, `dance.md` or `joined.md` differ, this page is right. Change only what is named; no reformatting, no renaming. A duel must stay exactly as it is, step for step and draw for draw. Never start sound, never make an AudioContext.

## 1. The dive keeps its promise (src/game.js)

Found: in the last .75 s of the hiding the aim line lit up, but the shot came too late; the player did the right thing and was struck. And a click on the middle of the flames never hit.

`DIVE` loses `ease` and gets `near: .21, far: .48, way: [.37, .395, .42]` (angles in radians from the line seat - hole).

1. **A shot that will meet it is waited for.** In `shoot()`, after `b` is made: if `owner === 0 && this.bossHides()`: `b.due = !!contact(from, dir, this.rules.bend, u => this.bossAt(this.t + u), this.bossRad() + (heavy ? HEAVY_RAD : 0))`. In `diveTick(dt)`, before `d.t += dt`: if `before + dt >= DIVE.fold + DIVE.wait && this.bossHides() && this.bolts.some(b => b.due && !b.dead)` return (its clock stands still until that shot has landed).
2. **The flames can be shot.** `targets()`: the boss's entry has `round: true` while it hides instead of `ease`; `aim` stays. New method, before `press`:
```js
  // While the seraph hides, a shot at its flames is turned out to the way round the hole that meets it.
  round(from, dir, bend, T, grow) {
    const n = nrm(mul(from, -1)), x = angle(dir, n);
    if (x < DIVE.near || x > DIVE.far) return null;
    const e = nrm(add(dir, n, -dot(dir, n)));
    for (const w of x < DIVE.way[1] ? DIVE.way : DIVE.way.slice().reverse()) {
      const d = add(mul(n, Math.cos(w)), e, Math.sin(w));
      if (contact(from, d, bend, T.at, (T.rad + grow) * .95)) return d;
    }
    return null;
  }
```
In `assist()`: `most` = the limit that is now the starting `cost`; the whole block `if (!c && T.ease) {...}` becomes: `if (T.round) { const d = c ? null : this.round(from, dir, bend, T, grow); if (d) offer(d, most * .5); continue; }`. `/ (T.ease || 1)` goes.
3. **The line shows the way the shot will take.** In `trace()`, while `bossHides()` the traced shot starts in the direction `this.assist(i, c.E, raw, heavy)` instead of the raw one (raw = aimDir as today). At all other times it is the raw aim as today. Correct the comment there.
4. **One order at a time.** In `bossTick`, where the dive begins (all conditions as today): if a shot of the boss is still flying (`this.bolts.some(b => b.owner === 'boss' && !b.dead)`), return without anything more: it waits, its charge stands still, and the dive begins as soon as that shot is gone.
5. **A clear picture.** The beginning of the dive moves into a method `startDive()` (same lines, same order, `emit('dive')` last). After the emit: every living thing `o` for which `inWay(o)` is true breaks: `o.flash = 1; emit('gone', { at: this.at(o), kind: o.type })`; no points. Then every bolt that has a `vol` gets `b.vol.saved = true` (a shot at such a thing does not break the row). `inWay(o)`: for u = 0, .5 .. 4.5: E = posOf(0, t + u), `d = seenDir({ E, R: len(E), S: [1, 0, 0] }, this.at(o, t + u))` (import seenDir); true if d exists and `angle(d, nrm(mul(E, -1))) < .45`.
6. **No comet into a dive.** New method `diveSoon()`: there is a boss in form 0 with dives < 2 and `calm > (dives ? DIVE.again : DIVE.first) - 5.2`. In spawnWave the branch `n % 4 === 2` (first form, first phase: comet and a drifter) is taken only if not `diveSoon()`; otherwise the two drifters come.

A caught dive still takes 2 eyes.

## 2. The dance fits tall windows (src/twin.js, src/fall.js, src/physics.js, src/game.js, src/main.js, src/crowd.js, src/play.js)

Found: at 390x844 the second hole was outside the picture a quarter of the time.

1. twin.js: `orbit(f, a0, still, out, roll = null)`; at the end, if roll, `turn(out.p, roll, 1)`. New export `turn(p, { n, k }, share = 1)`: turns p in place about the unit axis n by the angle k * share (Rodrigues; no allocation) and returns p. Also `a = .04 + .96 * s01(0, 1.1, x)` (was .22 + .78): the bending of the picture grows from almost nothing.
2. game.js: constant `TALL = { wide: .17, mid: .1, roll: 1.2 }`. Constructor `this.roll = null`. When the seraph dies, before `this.rise` is set: if `this.players[0].aspect < .7`: `a = base + .05 * 9`, `this.roll = { n: [-cos(a) cos(.45), -sin(.45), -sin(a) cos(.45)], k: TALL.roll }` (n: the line of sight in the middle of the dance). Every call of `secondOrbit` passes `undefined, this.roll` as its last two arguments. So on tall windows the holes circle above and below each other.
3. game.js `zoom(t = this.t)`: 1 if fall is null or the aspect is 1.6 or more; else with f = fall + t - this.t: `1 - (aspect < .7 ? TALL.wide : TALL.mid) * smooth((f - .3) / 1.7) * (1 - smooth((f - HOUR.merge) / 1.5))`. `cam(i, t)`: the camera's `focal` is multiplied by `zoom(t)`. physics.js `mouseFor(ang, lift, aspect, d, zoom = 1)`: focal times zoom; `Bot.point` passes `g.zoom(t)`.
4. fall.js: `new Fall(at, cam, still, a0, roll = null)` keeps it; `twin(f)` passes it to orbit; `eye(f)` returns its place through `turn(p, this.roll, k)` if there is a roll (k as there). main.js passes `g.roll`.
5. main.js snapshot: each player also has `zoom: g.zoom()`; crowd.js: where it makes a camera from a player (`camera(p.ang, ...)`, two places) the focal is multiplied by `p.zoom || 1`.
6. `orbit()` in game.js: in the fall its cameras are made with the player's real aspect (`camera(ang, lift, 0, 0, aspect)`) and focal times zoom(t). `fault()`: the limit across is 1.4 as today, in the fall `Math.min(1.4, cam.aspect * .94 - .05)`.
7. danceComet on tall windows (aspect < .7) flies from top to bottom. With `{ n, s, u } = seat(t)` and `tall`: `m: add(mul(n, Math.cos(up)), tall ? s : u, tall ? .3 * Math.sin(up) : Math.sin(up))`, `s: tall ? u : s`. On other windows it is exactly as before.
8. play.js `playGlass`: when `g.fall >= 1` and the window is tall (aspect < .7) no side windows are drawn (after `brim`, return). The words and the seconds stay.

## 3. The dance is easier to read and kinder to a weak hand (src/game.js, src/shaders.js, src/main.js)

1. DANCE.assist .034 (was .014; act 1 has the same).
2. `fault()`: nearer than 2.8 to the second hole is refused (was 2.2). Moons circle at 2.6 (was 2.3).
3. **Near roses.** A drifter may carry `near` (-1 or 1) and `up`. `at()`, right after the case `first`: `{ n, s, u } = seat(t)`, wide = 1.9 if aspect < .7 else 2.7; place = `n * -6.8 + s * (near * wide + .3 * sin(age * .8)) + u * (up + .3 * sin(age * 1.1))`. It hangs on the player's side, beside the holes, where light and shot hardly part. New method `danceNear(side)`: nothing if a living thing has that `near`; else `dancePut('drifter', { near: side, up: (this.rand() - .5) * 1.6 })`.
4. The waves of the dance (danceWave draws `side = this.rand() < .5 ? -1 : 1` first, every time): 0: near 1, near -1, moon, one drifter; 1: cluster of 3, near side; 2: comet, two plumes, near side; 3: moon, near side, one drifter; 4: two plumes, near side; 5: near side, one drifter, comet.
5. shaders.js, the disc round two holes (the TWIN code that calls `disc(place, way, f / M)` and `disc(place, way, f)`): right after each call one new line `g.rgb *= 0.82;` is added (the line `g.rgb *= 1.5;` after the first call stays), so that targets stand out from the orange.
6. main.js, calls in the fall (`S.g.fall !== null`): no 'Slingshot', and a chain is called from 4 on (elsewhere from 2 as today). `room()` also sets `room.full` = whether the best place costs more than 4 beyond its own starting cost (that is `best.cost - (best.y > 0 ? 3 : 0) > 4`); in `say()`, during `g.dance`, a call for which both places are full is dropped: `const y = o.low ?? room(...)` as today, then `if (S.g.dance && room.full) return;`, then `d.call(text, { ...o, low: y })` (room() runs once, not once per place).

## 4. Words and score (src/main.js, src/play.js)

1. 'Shoot round the hole' is gold (no `tone`), and stands at low -.745 on wide windows (was -.64): under the ring, above the row of eyes.
2. play.js drawMarks: while `g.bossHides()` a small gilt mark stands on the flames at the side it went in: `{ n, s, u: up } = g.seat(g.t)`, `way = s * (.88 * dive.dir) + up * .47`, direction `n * cos(.27) + way * sin(.27)` (the radius at which the hidden eye is seen); `mark(hud.dir(direction), 30, INK.gold, 'Here', '', { room })`, its alpha times `s01(.77, 1.3, dive.t)` (save and restore). play.js has to import `add` and `mul` from physics.js. In the lunge 'Shoot it' as today.
3. **The score never runs backwards.** `S.shown` always follows the score as it does during a run; only the special case from MERGE + .4 on goes (`S.shown = Math.abs(p0.score - S.shown) < 1 ? p0.score : to(S.shown, c && !S.hitDone ? S.shown : p0.score, 12, dt);` stays word for word, and so does the dark band under the closing words, the `lines.push(-v.asp - 1, -.8, ...)` in fight() with its k), and `S.count` is only `{ bonus }`. In `tally()` the two numbers of the small line count up instead: both times `s01(MERGE + .6, MERGE + 1.6, f)`.
4. At the merge a call vanishes at once under the white flash: for each deck `hush()` and then `d.word = null`.
5. On tall windows the opening words of act 0 stand at .53 (was .46), clear of the hole.
6. ready(): 'Here' joins the small sentences.

## 5. Tests
- test/boss.test.js: the entry has `round` and no `ease`. The two tests on the raw contact and on the ordered ease offsets are replaced by: (a) for 60 mouse positions at each of dive.t = 1, 2, 3, 4, 4.5, 4.85: where `trace(0).lock` is true and nothing else is there, a press at that moment hits the seraph (label ROUND, no hurt, no lunge event); at least 10 lit positions at each time; (b) shots aimed at .24, .28 and .32 rad from the hole in 8 directions are turned out and hit, a shot at less than .15 rad is not turned; (c) a shot that will miss does not hold the lunge; (d) the dive never begins while a shot of the boss flies (20 bot fights), and at its beginning no living thing is `inWay`; (e) no comet lives while it hides.
- test/dance.test.js or test/twin.test.js: with aspect .46, in games that run from the seraph's death through the film (never by setting `fall` ahead: the seat rises during the film), the seraph dying on either side, the second hole's centre is outside the picture (projectFast with g.cam) in under 8 % of the dance over 10 seeds, and outside for under 8 % of the living targets; at 1.33 under 8 % as well; with aspect 1.7 roll is null and zoom is 1; the picture's orbit (Fall.twin) equals g.second at the same time with and without roll; `cam()` before the fall is what `camera()` gives.
- Other tests that name the old numbers (moon radius, waves, assist) follow the new ones. Never the duel tests. No picked seeds to hide a failure; if something fails, leave it failing and say so.

## 6. Papers
DESIGN.md: correct what no longer holds (aim line during the dive, `due`, `round`, `inWay`, waves of the dance, near roses, `g.roll`, `g.zoom`, the closing count, tall windows without side windows). Same plain tone and length, no history. README.md only if a sentence is no longer true; do not touch the line that begins with "Built with JetBrains". sw.js: CACHE is 'event-horizon-9'.
