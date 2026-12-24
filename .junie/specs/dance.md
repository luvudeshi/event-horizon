# The dance: the collision of the two holes is played

Written by Claude Code. Junie writes the source from this page. Numbers were tried in a scratch copy first and are the ones to use. Where this page and an older page differ, this page is right. Change only what is named, small functions, no reformatting, keep the style of the file. No new libraries. Never start sound, never make an AudioContext.

After the seraph dies its eye slides aside and opens as a second black hole (2.1 s of film). Then for 14 s both holes circle each other and the player shoots while BOTH bend the shots. Targets pour in, all points count double, nothing can hurt. At the end the holes spiral in and become one. What the aim line promises must happen, and every mark must sit on what is seen.

## A. src/twin.js (new; rules side: no DOM, no graphics, no clock, no random numbers)

```js
export const HOUR = { open: .85, go: 2.1, merge: 16.1, end: 18.1 };   // seconds since the seraph died
export const MASS = .62;
export function orbit(f, a0, still = false, out = { p: [0, 0, 0], m: MASS, a: 1 })
```
`orbit` gives the second hole at film time f: `p` its place, `m` its full mass, `a` 0..1 how far it has opened. It fills and returns `out` (callers that keep a result pass their own). With `s01(a, b, t)` the usual smooth step, `x = f - HOUR.open`, `D = HOUR.merge - HOUR.open`:
- `a = .22 + .78 * s01(0, 1.1, x)`.
- still: radius 6.6, height 0, angle `a0 + .22 * x`.
- else: `N = D + .4`, `left = max(1e-4, 1 - x / N)`; radius `(6.6 + 1.2 * s01(0, 2, x)) * left ** .3`; angle `a0 + .46 * N / .55 * (1 - left ** .55)`; height `.5 * (1 - s01(0, 4, x))`. `p = [cos(angle) * radius, height, sin(angle) * radius]`.
Slow at first, then ever faster, like a real merger. f below open counts as open.

**Where the eye sees a point through both holes.** `project()` and `projectFast()` know one hole only. This part finds the image numerically, following the light exactly as the TWIN shader does (same steps, same formulas), so that marks sit on the picture.

`follow(E, dx, dy, dz, Q, M, x, y, z)` (not exported): follows a light ray from E in unit direction d past hole 1 (origin, mass 1) and hole 2 (centre Q, mass M) and returns the SQUARED distance of its nearest approach to (x, y, z); a module-level Float64Array `end` receives the miss vector (target minus nearest point). No allocations. At most 150 steps, state p = E, v = d, dp = 0, best = 1e9, far = |target| + 1.5. Each step:
- q = p - Q, r1 = |p|, r2 = |q|; stop if `1 / r1 + M / r2 > 1`; stop if r1 > far, p·v > 0 and best < 1e8.
- n = r2 / M; `dt = min(stepAt(r1), n < 2.6 ? M * (.045 + .165 * clamp01((n - 1) / 1.6)) : .11 * r2 - .07 * M)`, with `stepAt(r) = r < 2.6 ? .045 + .165 * clamp01((r - 1) / 1.6) : clamp(.11 * r - .07, .2, r < 13 ? 1.5 : 3)`.
- k1 = p × v, k2 = q × v; `v -= .75 * (|k1|² p / r1⁵ + M |k2|² q / r2⁵) * (dt + dp)`; dp = dt.
- on the piece p .. p + v dt take the point nearest to the target: `k = (target - p)·v / |v|² / dt`; only if k > 0 or it is the first step; clamp k to 0..1; if its squared distance beats best, keep it and its miss vector.
- p += v dt.

`hunt(E, Q, M, x, y, z, d, warm, most)` (not exported): improves direction d (3 numbers, changed in place to the best direction found) until the squared miss is under 4e-4, and returns the best squared miss. Newton with Broyden's update in two tilts: basis A1 = normalised (-dz, 0, dx), A2 = A1 × d, `tilt(d, a, b)` = normalised d + A1 a + A2 b. A 3x2 slope matrix J (module level Float64Array(6)) = change of the miss vector per tilt; measured fresh by two extra rays with step 2e-4 (called `slope`), unless `warm`, when the J already there is used. Loop at most `most` times: least-squares step (a, b) = -(JᵀJ + λI)⁻¹ Jᵀ miss, λ = 1e-3 · trace(JᵀJ); limit its length to `big` (starts .35); follow the ray. If it is better: Broyden update of J (add (new miss - old miss - J·step) stepᵀ / |step|²), accept it, return if under 4e-4; if it was more than a quarter of the last best and J was not fresh, measure J anew. If it is not better: when J is fresh, big = min(big, |step|) * .35 and give up under 1e-4; else measure J anew.

```js
export const saw = { leap: false, miss: 0 };
export function rough(E, Q, M, x, y, z, d)      // changes d; the quick estimate
export function see(E, Q, M, x, y, z, d, key)   // changes d; true if found
```
Both get in `d` the unit direction in which the point is seen through the FIRST hole alone.
`rough`: thin lens for hole 2. N2 = unit(Q - E), Dl = |Q - E|, Ds = |target - E|, k = d·N2, side vector B = d - k N2, b = |B|, behind = Ds - Dl. If behind > 0, k > 0, b > 1e-6: `t = (b + sqrt(b² + 8 M behind / (Dl Ds))) / 2`; if behind > M also `t = max(t, 2.75 M / Dl)`; d = normalise(k N2 + B t / b). Otherwise d stays.
`see`: returns false when the target is nearer than 1.03 M to Q. Keeps the last answer at module level (place, direction, J, key, ok). It is `near` when the last answer is ok, has the same key object and lies less than sqrt(1.5) from the new place. Near: hunt from the last direction, warm, at most 6 rounds; the result counts only if the squared miss is under .01 and it is on the right side: `side(dir, N0, d0) > 0`, and if behind >= M and k >= 0 also `side(dir, N2, d0) > 0`, where N0 = unit(-E), d0 the direction that came in, and side(v, u, s) = dot of the parts of v and s across u. Otherwise hunt from `rough`'s answer, cold, at most 9 rounds, and `saw.leap` = it was near and the new direction differs from the last by more than sqrt(1e-3). d gets the best direction, `saw.miss` its miss. The answer is remembered as ok when the squared miss is under .01. Returns whether the squared miss is under .16. No allocations in any of these.

Tests, test/twin.test.js (node:test, short, in the style of the other tests): the orbit is slow at first and turns at least four times as fast in the last .3 s as in its first second; its radius stays over 5 until f = 12 and is under 3 at the merge; every number finite; the still orbit keeps its radius. `see`: for 400 seeded places 2.6 to 8.6 from hole 1, height within 2.5, not nearer than 1.6 M + .3 to hole 2, at f = 3, 9, 13 from `camera(0, .45)`: d from `seenDir`; at least 98 % end with a miss under .05. With hole 2 of mass 1e-4 far away `see` agrees with `seenDir` within .004.

## B. Rules (src/physics.js, src/game.js)

**physics.js.** Shots may be pulled by a second hole. Without it every result must stay bit for bit as today (duels depend on it).
- `stepBolt(b, bend, h = STEP, two = null)`: `two` is `{ p, m }`, m being its present mass. When given: n = distance to it, `dt = h * sqrt(max(.05, 1 - 1 / r - m / n))`, its pull is `-1.5 * bend * m * |k|² / n⁵ * dt` along (place - two.p), k = (place - two.p) × v, both pulls taken from the same place and speed before v changes. Returns r, or 0 when the shot (before the step) is inside, that is `1 / r + m / n > 1`.
- `closest`, `contact`, `refine`, `solve` get a last parameter `two = null`: a function of the seconds since the shot, giving `{ p, m }` or null; every step takes `two(u)` at the time the step BEGINS (u = 0 for the first). refine and solve pass it on. solveRound and solveBehind stay as they are.

**game.js.**
- MERGE and FALL come from HOUR (merge, end). New rules set `DANCE = { name: 'Two holes', sub: 'Shoot between them.', len: 14, bend: 1.7, trace: 1.05, assist: .014 }`; `setRules()` uses it when `this.fall !== null`.
- constructor: `this.still = false` (set from outside: reduced motion), `this.gentle = false`, `this.a2 = 0`, `this.danced = 0` (points won in the dance), `this.passed = false`.
- When the seraph dies (hitBoss, hp <= 0), after `B.fell` is set: `gentle = still`; `a2` = angAt(0) + 1.2 * side, side = -1 if the angle of `at` minus angAt(0), wrapped to -PI..PI, is negative, else 1; the seat rises to lift .45: `rise = { from: the present lift, to: .45, t0: t + .5, dur: 1.5 }`, or with gentle `t0: t + HOUR.open - .01, dur: .01`. `setRules()`; the speed bonus is worked out before all this.
- `second(t = this.t)`: null unless fall is not null and f = fall + t - this.t is within open <= f < merge; else a NEW `{ p, m, a }` from orbit(f, a2, gentle). `pullers(t0)`: null if the game is not in its fall, else a function u -> `{ p, m: m * a }` or null, remembered per step index Math.round(u / STEP) in an array so one volley's many trials work it out only once.
- getter `dance`: fall !== null and HOUR.go <= fall < HOUR.merge and not over.
- press, fire, pace (`playing`) allow the dance. `assist` and `trace` pass the pullers for the present time to every contact, refine and stepBolt; trace's step n uses `two(n * STEP)`. Shots carry `t0` = game time when made and each step of boltTick uses the second hole at `b.t0 + b.n * STEP` (b.n before it is counted up), so that the flight equals the trace exactly. Echoes too.
- **Between the holes.** In boltTick, for a player's shot while there is a second hole: with a = its place, w = p·a / a·a, l = |p - w a|: if .1 < w < .9 and l < 1.1 the shot is marked `b.between = true`. A kill by such a shot (direct or by chain, once per shot: `b.paid`) has label 'BETWEEN' and 600 extra base points. trace() returns also `between`: whether its line passes there before the strike (or before its end).
- `award`: points double in a quasar or in the dance; the hit event's `quasar` field stays as it is, a new field `double` says either. Points won in the dance are added to `danced`. No heat is won in the fall. `cine()` does nothing in the fall.
- **Targets of the dance**, new method `danceTick(dt)`, called from tick while `dance` holds; `left` = merge - fall every tick. At most 7 living things and never more than 8 in `things`. The first call puts the opening wave at once. Then a new wave when: none lives, .2 s after the last; under 3, .7 s; under 5, 1.6 s. No new ones in the last 1.6 s. Waves in turn: 0: two moons and two drifters; 1: a cluster of 3; 2: a comet and two plumes; 3: a moon and two drifters; 4: three plumes; 5: a cluster of 2 and a comet. Each only while there is room.
  - **moon**: a drifter circling the second hole: `moon: true, r: 2.3, a, w: 1.3 (either sign), inc: within .5, node`; `at()` = orbPos of it by age, added to the second hole's place at that time (after the merge its last place).
  - **plume** (new KIND: rad .72, pts 150): a feather of the dead seraph falling in: moves like a diver (`life` 6.5, starting radius 7 to 8); at the end of its life it just goes (no `lost`, the row of hits stays).
  - drifters and clusters come from `orbit(4.6, 7.8)` / as now. `fault()` gets the time as another optional argument and in the fall also refuses a place nearer than 2.2 to the second hole, or behind it as seen from the seat (farther than it, and within 2.9 * m of the line from the seat to it). `orbit()` passes the times; its search may look at 40 tries in the fall.
  - a living thing (no moon) that comes nearer than 1.1 * m to the second hole is swallowed: `flash = -1` and event `swallow { owner: -1, at }`.
- **The merge**: at the first tick with fall >= merge: event `merge {}`; shots in flight end (they do not break the row); then the white ring (radius 3.2 + 9 * seconds since the merge) breaks every living thing it reaches: `flash = 1` and event `gone { at, kind }`, no points.
- `skipFall()` works as now with the new MERGE.
- Bot: plays the dance (it returns only when over, card > 0, or fall !== null and not dance). choose, track, swap give the pullers for the time of the shot to solve and refine. In the dance no `behind`.
- targets(): kinds as before; `plume` is an ordinary target.

Tests, test/dance.test.js: use the helper `stage(2)` and set the fall up the way the game does (hit the boss to death through hitBoss or a played run). (1) A shot fired with assist set to 0 passes within 1e-6 of every point of the trace taken at the moment of firing, at five times of the dance, with a time step of 1/60 and 1/144 alike. (2) When the trace locks on a target, a shot fired then hits that target (50 seeded aims with solve at least; every one). (3) A shot between the holes that hits is called BETWEEN and pays more. (4) Points are double, `danced` adds up, nothing can hurt. (5) There is always something to shoot within .9 s from go to 1.6 s before the merge in 6 bot runs. (6) At most 8 things. (7) Everything ends: over at fall = end. (8) Same seed, same result. Update test/fall.test.js to the new times. Duel tests must pass unchanged.

**The aim line never promises what cannot happen.** Of 496 aims on which the line locked 8 missed: the target's life had ended before the shot came, or the merge came first. New method `lasts(o, u)`, used only in the fall: true if the thing o is still there u seconds from now: its age then is under its `life` (if it has one), the merge has not come, and at no time from now to then in steps of .1 s it has been swallowed (`eaten(o, t)`: no moon and nearer than 1.1 * m to the second hole, or no plume and nearer than 1.2 to the first; danceTick uses the same `eaten`, so moons too are swallowed by the first hole). In the fall trace() locks, and assist() takes a meeting, only when `lasts` says yes at the time of the meeting; worked out only when a meeting is found.

## C. The picture (src/shaders.js, src/render.js)

The TWIN program now draws figures. `scene()`: for TWIN the string is HEAD, SETUP, DISC, SKY, LAMP, FIGURES, RIPPLE, TWIN. render.js: `this.objects(q, v)` is called for every program.

shaders.js, TWIN main(). At most 8 figures, at most 4 along one ray. A ray meets a figure where it passes its nearest point; in the march this is only written down, `thing()` runs after the loop (its cost lies in the registers of the loop).
- Before the loop: `int nh = 0`, `float dark = 1.0`, vec4 h0..h3 (name them so that they do not hide the function h3), d0..d3, c0..c3; the places of the figures turned into six vec4 (x, y, z of figures 0-3 and 4-7: xa ya za, xb yb zb) and `la = xa * v0.x + ya * v0.y + za * v0.z - dot(p, v0)`, lb alike.
- In the loop after the disc part and before `p = z`: `w = v * dt`; `na = xa * w.x + ya * w.y + za * w.z - dot(z, w)`, nb alike; `ha = lessThan(max(na, -la), vec4(0.0))`, hb alike (ahead of the ray before this step, behind it after); la = na, lb = nb. If any: for k < min(NO, 8) with its flag set: `h = sat(dot(O - p, w) / dot(w, w))`, `m = p + w * h - O`; skip if |m| is over `OP[k].w * OA[k].z`; else, while nh < 4, write down hit = vec4(m, k + 0.5), run = vec4(normalize(v), s + dt * h) and vec4(c, tr) into slot nh by plain ifs (no arrays), nh++, and start a new layer: c = vec3(0), tr = 1.
- After the loop, before `float r = length(p)`: if nh > 0 the layers are put together from the front: rest = vec4(c, tr); c = 0, tr = 1; for each slot: `c += tr * layer.rgb; tr *= layer.a;` then with k = int(hit.w), `m = (hit.xyz - run.xyz * dot(hit.xyz, run.xyz)) / OP[k].w`, `hold = OC[k].w > 0.0 ? smoothstep(0.0, 0.7, OC[k].w) : 1.0`, `dark = min(dark, 1.0 - hold * 0.86 * (1.0 - smoothstep(1.0, OA[k].z, length(m))))`, `thing(k, m, run.xyz, min(0.35, pxa * run.w / OP[k].w * 0.9), 0.0, c, tr)`. At the end `c += tr * rest.rgb; tr *= rest.a`.
- `front` (how much of the light rings shows) must count the figures before them, or a ring shines through a figure: where the loop set `front = tr` it now sets `nf = nh; ft = tr` (int nf = 0, float ft = 1.0). While the layers are put together keep the value of tr just after the figure of slot nf - 1 (1.0 if nf is 0) as `t0`; then `front = t0 * ft`.
- The sky is multiplied by `dark` too.

## D. Marks on the picture (src/lines.js, src/light.js, src/particles.js)

A camera may carry `cam.twin = { p, m, a, rough? }`. lines.js `projectFast`: after the direction (dx, dy, dz) through the first hole is known, and before it is turned into screen coordinates: if `cam.twin` and image is 0, with M = m * a: `rough` (when `cam.twin.rough`) or `see` from twin.js corrects it (key = cam; if `see` returns false, projectFast returns false); `sweep` is set to 0 then. lines.js exports `leapt()`: `saw.leap` for a camera with twin that is not rough, else false. A changed picture side must not be joined by a false line: in `Lines.path` and in light.js `dab()` a leap cuts the line like the other breaks (`dab` only cuts by the old "far side" test when the camera has no twin).
particles.js: Sparks.draw sets `cam.twin.rough = true` while it draws, and puts it back.
Without `cam.twin` everything stays as it is.

## E. The film round the dance and the screen (src/fall.js, src/main.js, src/play.js, src/scene.js)

**fall.js.** `OPEN` and `MERGE` come from HOUR in twin.js (still exported), new export `GO` = HOUR.go. `new Fall(at, cam, still, a0)`: a0 = the rules' `g.a2`; `sep` 6.6, `y0` .5 (0 when still) as the orbit starts. `eye(f)` slides as now, its end being the orbit's place at OPEN (angle from that of `at` to a0 the short way). `twin(f)`: null outside OPEN..MERGE, else `orbit(f, a0, still)` as a new object (still: a = 1). The old orbit constants go.
- `cam(f, cam)`: before MERGE it returns the camera it is given: the rules lift the seat, and the player aims with it. From MERGE on (t = f - MERGE) it flies from that seat to the wide picture as now: radius `17.5 * far + 1.6 * soft(0, 2, t)`, lift `.46 - .12 * soft(.1, 2, t)`, looking at [0, -1.9, 0], at the seat's own polar angle; the way there is `k = soft(0, 1.5, t)` for place (radius, lift) and view direction. Still: the wide picture as now, only from MERGE on.
- `dim(f)`: still: as now with the new times. `well(f)`: as now, from the new orbit.
- `world(f, w)`: `near = s01(MERGE - 3, MERGE, f)`; the ripples before the merge run only in the last 3 s with strength `.3 * s01(MERGE - 3, MERGE - .2, f)`; quiet goes to .6 (was .35) until MERGE, then .35; all else as now with the new times.

**scene.js.** `COL.plume` = the feather's colour; a thing of type `plume` gives an entry of type `feather` with r .95 (grown in like the others), `dir` = its way of going. In the fall `objects` returns at most 8, living ones first.

**main.js.**
- `fight()`: `g.still = calm()` while g.fall is null. `new Fall(g.boss.fell, g.cam(0), g.gentle, g.a2)`; the lines that switch `S.fall.still` in the middle go.
- In `film()`: at GO, once: `say('Two holes', { sub: 'Shoot between them. Everything counts double.', life: 2.4, bold: true })` and `tell` the same. The sound event `collide start` moves to `MERGE - 3.2`; at OPEN, once, `collide` with k 'open'. NAMES gets 'Two holes' and 'Between two holes', and the small sentences are warmed.
- LABEL gets `BETWEEN: 'Between two holes'`; the call for it is bold.
- `dancing = g.dance && !S.cine && !S.back`. `slain` stays, but the fight's display (S.near / away), the trace, the bolts and playGlass / playWords are shown while dancing as in a fight. After the merge bolts are not drawn.
- Figures: from OPEN on `v.objs` is no longer emptied; the dead boss is left out from OPEN on. Before GO there are none.
- While the film shows and world.twin exists every view's camera gets `v.cam.twin = world.twin` before anything is projected with it.
- detail: .9 in the film, .85 in the dance.
- The stream of splinters: 170 a second as now, but 60 while dancing.
- `S.shown` follows the score until MERGE; the closing count then runs from the score before the seraph's last blow to the final score as now. Its small line: '+960 for speed' and, if g.danced > 0, ', +12,400 between the holes'.
- events: `gone`: a burst (26, speed 5) and shell (18) in the kind's colour; `swallow` with owner -1: burst of 20, speed 2.
- `Click to skip` is gone: remove `offer()`, S.skip, S.rest and what only served them. A press in the fall outside the dance does nothing; in the dance it shoots. Escape works as now (`hasten`).
- snapshot: bolts are sent when g.fall is null or g.dance; `dance: g.dance` is added.
- ready(): the twin picture made ahead also has figures (it does, once render.js draws them) and is shown at .9 and .85.

**play.js.** In the dance the left window burns like in a quasar, full, with the words 'Double score' under 'Two holes' and no number and no start burst; the Time window and number run down `g.left` as in an act. The eyes of the boss are not drawn once g.fall is not null.

## F. Sound (src/audio.js; checked in Node only, with a recording fake)

`mood` gets `dance` (true while it is played; main.js sends it). Silence (`falling`) as now after the last blow and from the merge on; while `dance` is true and `collide start` has not come, the music plays: section 'quasar' (the brightest), choir full, no lid. `collide open`: one deep bell stroke (`toll`, 38, size 1.2) and a rising breath of noise of 1.1 s; it must not touch `fell`. `collide start` comes 3.2 s before the merge and works as now over what is left, but now the music is ducked away under it. Shots, hits and calls sound in the dance as in a fight. The label BETWEEN has its own sound in `hit`: two notes a fifth apart, one far left, one far right, that slide together into one within .35 s, over the hit. `swallow` and `gone` need no more than the sounds there are. Test: extend the sound test there is, or a small test/dance-sound.test.js with a fake context: music notes are scheduled in the dance and none between the merge and the end but the ring; no exception for the new events. Never a live AudioContext.

## G. Crowd screen (src/crowd.js)

In the fall it shows the figures and, in the dance, the bolts and the player's seat with the solid way of the shot bent by both holes: `ray()` takes the second hole of the message (at rest at its present place) in stepBolt; the dotted way is left out. The second hole is drawn at the place in the message, also with reduced motion. `cam.twin` is set on its camera as in main.js, before anything is projected. The line under the score reads 'Two holes. Double score' in the dance; times come from HOUR through fall.js as now.

## H. After looking at it (main.js, play.js, game.js)

1. The score on screen fell back to its old value for a moment at the merge. `S.shown` follows the score until MERGE + .4 (the display is gone by then); from there the closing count runs as before (its s01 from MERGE + .5).
2. At the merge every deck is cleared (`d.clear()`), so that no call hangs over the white ring.
3. play.js: the left window and its words stay those of the dance while `g.fall !== null`, so that 'Heat' does not flash up while the display fades.
4. With reduced motion (`gentle`) there is no ring: in mergeDance every living thing just goes (`flash = -1`), without `gone`.
5. In the dance calls stand lower, clear of the holes: in `say()` low is -.7 while g.dance (the other place offered stays .36).
6. crowd.js: the big words 'Two black holes' lie over the way of the shot; they fade out from 3.4 to 4.2 s of the fall and leave the picture free.
7. game.js `lasts`: the merge must be at least .05 s later than the meeting.
8. shaders.js TWIN: the line `if (nh == 4) break;` at the end of the march goes: it stopped the light ray itself behind the fourth figure and left a hole in the picture. Only the search among the figures ends when four are written down.
9. main.js: the dance is drawn at detail .8 (was .85), also in ready(), where the twin picture at .9 stays. (Packing the four slots into half floats and giving the places as ready-made uniforms was tried: 2 to 4 % faster, not worth it.)
10. main.js, tall windows (aspect < .7): in the dance calls stand above the holes, spots [.42, .36], not at -.7, where they run into 'Two holes / Double score'; the opening call's second line is only 'Shoot between them.' there.

## I. The papers (DESIGN.md, README.md)

Read src/game.js, src/twin.js, src/fall.js, src/lines.js (cam.twin), src/main.js, src/audio.js and put right every sentence in DESIGN.md and README.md that no longer holds: the fall of 6.6 s, the merge at 4.6, "drawn without figures", "Click to skip" and the rest of the way past the collision, "Rest your hands". State the contracts plainly: `HOUR` { open .85, go 2.1, merge 16.1, end 18.1 }, `g.second(t)`, `g.pullers(t)`, `g.dance`, `g.danced`, the optional second puller in stepBolt / trace / solve / assist, the finder behind `cam.twin`, up to 8 figures and 4 per light ray in TWIN, the label BETWEEN, detail .8, Escape (first press to the merge, second to the end, the win stays). Same plain tone and length as the text around it. No code changes, no history of what was before.
