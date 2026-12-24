# Spec: the flow of the second version (src/fall.js new; main.js, light.js, particles.js, cards.js, play.js, title.js, end.js, board.js, shaders.js, sw.js changed)

Written by Claude Code. The numbers come from trials outside the game. Junie writes the code from this page.

`final.md` corrects some numbers on this page; where they differ, it is right.

This page CHANGES the modules described in their own pages. Everything not named here stays exactly as it is. mix, mix3, s01, soft, look, calm, tell come from cards.js. `f` is g.fall: seconds since the seraph died. Keep the short style of the files, and one plain comment line above each new function saying what it is for.

## 1. src/fall.js, new: the end of a won run, directed like a film

The seraph's eye falls in on itself, a second hole opens where it was, the two circle each other and become one. No state besides what the constructor sets; every picture follows from f. Imports: mix, mix3, s01, soft, look from cards.js; clamp, add from physics.js.

Exported constants OPEN = .85 (the second hole opens), MERGE = 4.6 (the same number as in the rules). Private: MASS .62, POW .3, WIDE 8.4, TURN = 1 - 1.5·POW. Helper polar(ang, lift, R) = [cos ang·cos lift·R, sin lift·R, sin ang·cos lift·R].

`export class Fall`:
- `constructor(at, cam, still = false)`: at = where the seraph died, cam = the seat's camera at that moment, still = reduced motion. Fields: still; at (a copy); ang = atan2(cam.E[2], cam.E[0]); lift = asin(clamp(cam.E[1]/cam.R, -1, 1)); R = cam.R; a0 = atan2(at[2], at[0]); y0 = at[1]; sep = clamp(hypot(at[0], at[2]), 3.4, 7).
- `twin(f)`: the second hole { p, m: MASS, a } or null. null if f < OPEN or f >= MERGE. Still: a fixed place, angle ang + 1.75, distance 6.4, height 0, a 1. Otherwise T = MERGE - OPEN, x = f - OPEN, go = x - .5·(1 - exp(-x/.5)) (a soft start), left = max(1e-4, 1 - go/(T - .5)); distance = mix(sep, WIDE, soft(0, 1.3, x))·left^POW; angle = a0 + 2.1·(T - .5)/TURN·(1 - left^TURN); p = [cos·distance, y0·s01(2.4, OPEN, f), sin·distance]; a = s01(OPEN, OPEN + .9, f).
- `big(t)`: mass of the merged hole t seconds after the merge. Still: 1.12. Otherwise 1.12 + (MASS - .12)·exp(-2.6t)·(.72 + .28·cos 15t) + .05·exp(-1.5t)·sin 15t.
- `well(f)`: what pulls the splinters besides the first hole: { p, v (its speed), m } or null. f >= MERGE: { p: [0,0,0], v: [0,0,0], m: big(f - MERGE) }. f < OPEN: null if still or f <= .22, else { p: at, v: [0,0,0], m: .03 + .3·s01(.22, .7, f) }: the burst is sucked back into the eye. Otherwise a = twin(f), b = twin(min(f + .02, MERGE - .001)); null if one is missing; { p: a.p, m: a.m·(.53 + .47·a.a), v: (b.p - a.p)/.02, each part clamped to -30..30 }.
- `cam(f, cam)`: the view; cam = the seat's camera now. far = mix(1, 1.65, s01(1.25, .5, cam.aspect)) (tall screens stand further back). Still: before OPEN return cam; after it look(polar(ang, .42, 17·far), [0, -1.5, 0], cam.aspect, cam.focal). Otherwise: k = soft(-.5, 2.3, f), t = f - MERGE, back = s01(.2, 3.4, f); radius = mix(R, 17.5·far, back) - 2.2·s01(3.2, 4.6, f) + 1.6·soft(0, 2, t); E = polar(ang + .1·f·k - .16·k, mix(lift, .46, back) - .12·soft(.1, 2, t), radius); goal = look(E, [0, mix(0, -1.9, back), 0], cam.aspect, cam.focal). If k >= 1 return goal. Else the way of looking turns from the seat's: look(goal.E, add(goal.E, mix3(cam.F, goal.F, k)), cam.aspect, cam.focal).
- `dim(f)`: brightness of the whole picture. 1 unless still. Still, dark joins three quiet pictures: f < OPEN: 1 - s01(OPEN - .5, OPEN, f); f < MERGE: s01(OPEN, OPEN + .7, f)·(1 - s01(MERGE - .6, MERGE, f)); else s01(MERGE, MERGE + .7, f).
- `world(f, w)`: changes the renderer's world object w and returns it. near = s01(2, MERGE, f), t = f - MERGE. w.quiet = mix(w.quiet, .35, s01(.2, 1.2, f)); w.nova = 0.
  - t < 0: heat = mix(heat, .8, near); vault = mix(vault, .6, s01(.1, 1.1, f)); lit = mix(lit, .75, s01(OPEN, 2, f)); w.twin = twin(f) if there is one. If still, return here. waves = []; if f > 2, for i = 0, 1: y = ((f - 2)/.9 + i/2) % 1, push { r: 3 + 9y, k: .3·s01(2, 4.4, f)·(1 - y)·s01(0, .12, y) }.
  - t >= 0: lit = .75; vault = mix(.6, 1, s01(0, .8, t)); big = this.big(t). If still: heat = .5, return. heat = mix(1, .45, s01(0, 2, t)); waves = [{ r: 3.2 + 9t, k: exp(-.75t) }, { r: 3.2 + 9·max(0, t - .38), k: t > .38 ? .6·exp(-.9(t - .38)) : 0 }]; blaze = max(blaze || 0, .75·s01(.05, .5, t)·exp(-.3t)); wave = t.

## 2. src/particles.js

- burst(): one more option, `from = .3`: the distance from `at` at which pieces start (it was the fixed .3).
- New `stream(p, m, w = [0, 0, 0])`: one splinter torn from the disc, already on its way round the second hole, whose own speed is w. In this order: a = rnd()·TAU, r = m·(2.8 + 3·rnd()), v = 9·sqrt(m/r), gold = rnd(). add() at p + (cos a·r, .25·(rnd() - .5), sin a·r), speed w + (-sin a·v, 0, cos a·v), life 1.1 + .8·rnd(), colour gold < .5: [1, .55, .16], < .8: [1, .16, .06], else WHITE, size 1 + 1.1·rnd(), swirl 1.2 (an ember).
- `step(dt, well = null)`: first sets this.well = well (also when dt is 0); the constructor sets it to null. well is { p, v, m }.
- tick(): with W = this.well, after fx, fy, fz, grip and the three `air` lines and before the pull towards the flow: X, Y, Z = place - W.p, M = W.m, n = sqrt(X² + Y² + Z²)/M. n < 1.08: the piece is swallowed (life 0, next piece). e = min(1, 200/n³), D = sqrt(X² + Z²) + .03, V = 9/sqrt(n), I = -(1.6 + 9/n). The wanted flow is mixed by e towards the second hole's own whirl: x: W.v[0]/slow - Z/D·V + X/(nM)·I; y: W.v[1]/slow + Y/(nM)·I - 1.5·Y; z: W.v[2]/slow + X/D·V + Z/(nM)·I. (`slow` is the slowing of time that `move` uses; without the division the pieces fall behind the moving hole.) The grip becomes max(grip, min(1, 22·e·h)). Without a well nothing changes, to the last bit, and nothing is allocated per piece.
- draw(): with W, nothing lies on the black. Once, before the loop: w = unit vector from the eye E to W.p, w0 = unit vector from E to the origin. For each piece, after the test r < 1.03: rel = place - W.p, along = rel·w, side = |rel|² - along²; skip if along > -4M and side < 6.8M²; out = place·w0; skip if out > -4 and r² - out² < 6.2. The tail of an ember nearer to the second hole than 7M shows its way round that hole: for the tail its speed is taken minus W.v (else minus nothing).

## 3. src/light.js: `export function drawChain(L, ring, g, alpha = 1)`

The gilt chain of a rosary, put after the ride and before or after the sculpture as its own numbered part.
- gone = ring.gone == null ? 0 : clamp((g.t - ring.gone)/1.2, 0, 1); al = alpha·s01(0, .7, g.t - ring.born)·(1 - gone)²; return if al < .01.
- P = ring.pts(g.t). full = ring.left < 1. hot = full ? 1 + 2.5·(1 - gone) : 1. alive[k] = a live bead (type bead, ring = ring.id, k, flash 0) is in g.things. GILT = [1.15, .66, .2]·hot, SHINE = [2.2, 1.55, .75]·hot.
- Between bead k and the next one (k + 1) % 6: nine links, n = 0..8. strength: full or both beads alive 1, one alive .55, none .3; A = al·strength. mid = .13 + .74·(n + .5)/9, half = .74/9·.62. A place t on the way from a to b: mix(a, b, t) scaled to the length mix(|a|, |b|, t) + .22·sin(πt) + gone·(.6 + .5·sin(3n + k)).
- Both ends of a link (mid - half and mid + half) go through projectFast(L.cam, ...); leave the link out if one is not seen, or if its length d on screen is > .35 or < 1e-4. size = L.cam.focal/max(3, distance from the eye to its first end), wide = .095·size, w = max(.7·PX, .021·size), u = the way of the link on screen.
- Odd n, seen from its edge: three strokes with L.push(..., dash 0, kind 0), s0 = s1 = 0: DARK from end to end, half width 2.6w, halo 0, alpha .75A; GILT the same, 1.35w, halo .15, alpha A; SHINE from .25 to .6 of the way, .55w, halo .1, alpha A.
- Even n, seen flat: an ellipse round the middle with half length R = d/2 + w along u and half width `wide` across it, in 10 strokes, drawn twice: first DARK, half width 2.1w, halo 0, alpha .7A; then half width w, halo .15, alpha A, colour SHINE where the start of the stroke, measured up the screen from the middle, is above .35·wide, else GILT.

## 4. src/cards.js, src/play.js, src/title.js, src/end.js, src/board.js, src/shaders.js, sw.js

- cards.js: call() takes one more option `bold = false` and keeps it on this.word. In room(): this.want = b.bold ? .92 : ruby ? .75 : .4.
- play.js, drawSolo: the soft shade behind the score is now drawn always, not only in a quasar. The score is written with back .85 always; `Times ...` and `... in a row` get back: .8.
- board.js: `win()` stores '1' under key() + ':won' (ignore errors); `won()` returns whether it is there (false on error). They mean: somebody brought the seraph down today. add() and top() stay.
- title.js: constructor: this.choir = board?.won?.() ? .92 : there is a best score today ? .5 : .34. view(): world gets choir: this.choir·s01(.6, 6.5, t) and blaze: .16·s01(3, 7, t). lines(): directly after its first early return, shadow behind the words so that they stay readable on lit glass: night = k0·(.35 + .65·s01(.3, .9, this.choir)); for [y, w, k] of [plan.name + .11, .13, .5], [plan.line, .1, .55], [-.95, .3, .85]: L.push(-a - 1, y, a + 1, y, w, w, 0, 0, [0, 0, 0], 0, k·night, k·night, 0, 0).
- end.js: constructor: this.choir = S.choir ?? 0. view(): world gets choir: this.choir. lines(): after this.turn is counted on and BEFORE L.push is replaced: night = s01(.6, 1.8, this.t)·(1 - max(0, this.out)); strokes like those of the title from -asp - 1 to asp + 1: y -1, half width .5, alpha night; y -.74, .22, .62·night; only if plan.tall: y -.45, .24, .7·night; and one behind the score from x = -.5·min(1, asp) to the mirror of it at y = plan.scoreY, .16, .6·night.
- shaders.js, MARCH, the loop that fills the slots o0..o5: a ray keeps the first six figures near its plane; with a rosary there are more. The condition becomes `if (abs(off) < z && length(c) + z > rmin && (bb < 3.1 || c.y > -z))`: a ray that does not go round the hole need not keep figures on the other side of its plane.
- sw.js: CACHE is `event-horizon-6`; 'src/fall.js' stands after 'src/cine.js' in the list.

## 5. src/main.js

Imports: Fall, OPEN, MERGE from fall.js (after cards.js); drawChain from light.js; also `wide as span` from cards.js.

**fresh()** gets these fields: choir 0, base 0, blaze 0, vault 1, spark null, waves [], turn null, fall null, count null, told new Set(). rehearse() sets base = .45, a duel in play() base = .5. S.nova and all that used it goes: the old burst is replaced by the film.

**finish()**: first, not in a duel and with g.boss?.hp <= 0: board.win().

**The cathedral.** New function `seen(p)`: the direction in which p is seen from the seat: cam = S.g.cam(0); if projectFast fails nrm(p); else nrm(F·focal + S·x + U·y) of that camera. New function `wave(k)`: nothing with reduced motion; push { t: 0, k } on S.waves and keep the last two.
In fight(), each frame, where the other eased values are: unless a ride is on and has not struck yet, S.choir = max(S.choir, S.base + (1 - S.base)·g.lit). S.spark.k falls by 1.1·dt and at 0 the spark is null. S.blaze eases toward (quasar ? .3 : 0) at rate 1.1 if S.blaze > .3 or no quasar, else 3. S.vault eases toward (g.boss?.form === 1 ? .42 : 1) at 1.6. Every wave's t grows by dt and it goes at 2.2. S.turn.t grows by dt and it goes after 1.4.
The world object: nova 0, vault S.vault, choir, spark, blaze from S, waves = S.waves as { r: 2.4 + 10t, k: k·exp(-1.1t) }.

**apply(e)**, with g = S.g:
- hit: not in a duel S.spark = { d: seen(e.at), k: 1 }. If e.chain > 2: S.blaze = max(S.blaze, min(1, .3·chain - .3)).
- bossphase: only phase 1 says and shakes anything; phase 2 does nothing (bossform follows).
- bosshit: 5 feathers instead of 12 in the second form.
- bossform: S.turn = { t: 0 }; shake(1.5); ripple(1, e.at); wave(.5); S.vault = .1 (every window goes out); k.burst(e.at, [1, .3, .05], 240, 9, { swirl: 1 }); k.shell(e.at, [1, .7, .4], 110); k.feathers(e.at, [1, .35, .08], 8); say('It burns', { sub: 'Shoot its feathers down, then the eye', tone: 'ruby', life: 2.1, bold: true }).
- bell: k.shell(e.at, [1, .7, .28], 90); shake(.7); wave(e.left ? .3 : .5). With none left: S.blaze = 1; k.burst(e.at, COL.bell, 160, 7, { swirl: 1 }); say('The bell breaks', { sub: 'Every window hears it', life: 1.8, keep: true, bold: true }).
- rosary: S.blaze = 1; S.flash = max(S.flash, .2); wave(.4); at each of the six places of every ring with left < 1 k.burst(p, [1, .62, .2], 26, 4, { swirl: 1 }); say('Full rosary', { sub: '+' + num(e.pts), life: 2, keep: true, bold: true }).
- bossdown: no word and no nova any more: S.flash = max(S.flash, .25); shake(1.5); ripple(1, e.at); k.burst(e.at, [1, .42, .16], 420, 8, { swirl: 1 }); k.shell(e.at, [1, .9, .75], 120); k.feathers(e.at, [1, .45, .1], 60); S.count = { from: max(0, score of player 0 - e.bonus), bonus: e.bonus }; clear() every deck.

**First meetings.** In fight(), before the block of S.linger: if live, no duel, g.act < 2, g.card <= 0, no ride and no S.back: a ring with left > 0 is 'rosary', else a live bell is 'bell'. If S.told does not have it and decks[0] is not busy: remember it and say('A rosary', { sub: 'Break all six red beads for a big prize', life: 2.6, bold: true }) or say('A bell', { sub: 'Hit it three times. Its ring shatters what is near', life: 2.6, bold: true }).

**The turn into the second form.** New function `stare(cam, t)`: k = s01(0, .4, t)·(1 - s01(.75, 1.4, t)); level(cam.E, turn(cam.F, sight(cam.E, S.g.bossAt()), .55k), cam.U, { aspect, focal: cam.focal·(1 + .3k) }). Used on a seat's view while S.turn is set, without reduced motion and without S.intro. The game goes on meanwhile.

**The film.** New function `film()`, called in fight() right after events() (and its test for a changed S). Nothing if g.fall is null, or if the round is over and there is no S.fall. The first time S.fall = new Fall(g.boss.fell, g.cam(0), calm()). Then, each once (keep flags on the Fall object): f >= .45: sound { type: 'collide', k: 'start' } if live. f >= OPEN: S.flash = max(S.flash, .3), shake(1) if f < MERGE, S.sparks.clear() with reduced motion. f >= MERGE: sound { type: 'collide', k: 'merge' } if live, S.flash = max(S.flash, .85), shake(1.6), S.shock = 1, S.at = [.5, .5], and without reduced motion S.sparks.burst([0,0,0], [1, .62, .24], 420, 26, { swirl: .5, from: 3 }) and S.sparks.shell([0,0,0], [1, .9, .7], 160). f >= MERGE + .45: cards.call(wide()/high() < .9 ? 'The sky fell' : 'You brought down the sky', { life: 3, low: -.55, bold: true }), then tell('You brought down the sky', 'Your score is ' + num(score)).
"The film shows" means below: S.fall is set and there is neither a ride nor S.back.
- Sparks: S.sparks.step(dt·slow, the film shows ? S.fall.well(g.fall) : null). While the film shows without reduced motion, and twin(f) is there with a >= .3, 170 splinters a second are made by S.sparks.stream(p, m, S.fall.well(g.fall).v) (carry the fraction over from frame to frame in S.feed).
- S.shown: with S.count it is mix(S.count.from, score, s01(MERGE + .5, MERGE + 1.7, g.fall || 0)), else as before. A deck's ground is max(S.jet, .8 once merged).
- World: S.fall.world(g.fall, world) when the film shows. fx.dim is multiplied by S.fall.dim(g.fall) when it shows, before shade(). fx.hurt is 0 whenever g.fall is not null.
- Camera in the loop over the views: with S.fall it is feel(S.fall.cam(g.fall, g.cam(0))) in place of feel(g.cam(i)). S.back flies from the last ride to it, S.close dives from it.
- Figures with S.fall: before OPEN as usual but the boss gets f = max(.001, 1 - g.fall/OPEN), so the eye is gone when the hole opens; from OPEN on none.
- A feather that is about to strike must not fill the picture: outside a ride every figure of type 'feather' gets r = min(r, .15·distance to the eye), so near the player it stops growing.
- Lines, after lines.view: once merged a shadow under the words, k = .75·s01(MERGE + .4, MERGE + .9, g.fall): lines.push(-asp - 1, -.8, asp + 1, -.8, .3, .3, 0, 0, [0,0,0], 0, k, k, 0, 0).
- drawBolts gets the bolts without the feathers (scene.js draws those as figures). Before the trace, not in a duel and with S.home > .01: drawChain(lines, ring, g, S.home) for every ring.
- New function `tally()`, called before sign() when there is S.count and the holes have merged: k = s01(MERGE + .5, MERGE + .8, f), a = hud.a, h = min(.13, .16a), a small swell without reduced motion: size·(1 + .06·sin(π·s01(MERGE + 1.5, MERGE + 1.9, f))). hud.say(num(S.shown), 0, -.83, size, { align center, even, alpha k, extra .06, color '#fff0d2', glow hud.u·.02, back .8 }); if there is a bonus '+N for speed' at y -.945, height min(.034, .05a), color '#ffd38a', back .7.
- down(): after the test for a ride and the phase and S.back: if g.fall is not null, g.skipFall() and return.

**Detail** of the picture, first that fits: the film shows .9; form 1 and no ride: .8 with two or more feathers in the air, else .85; S.intro, or a live boss and no ride, .9; then as before (without S.nova).

**Sound**: snd.mood gets { choir: S.choir, fall: g.fall } more, only when live and no duel.

**ride()**: the words must fit a narrow screen: without a bend the height is min(.1, (2·hud.a - .24)/span(text, 1)).

**NAMES()**: 'It is falling' and 'Destroyed' go; 'It burns', 'You brought down the sky', 'The sky fell', 'A rosary', 'A bell', 'Full rosary', 'The bell breaks' come. In ready() the last of the six pictures is show({ twin: { p: [5, 0, 0], m: .6, a: 1 }, detail: .9 }) in place of the one with nova.

**snapshot()**: boss also carries form. New fields: lit (undefined in a duel, else g.lit), fall (g.fall), rings = g.rings as { id, left, pts: pts(g.t), on: for k 0..5 whether bead k of that ring is still whole }, bell = null or { p, left: hits } of the live bell.

## 9. Speed and the crowd, after measuring

- The share of the full picture (world.detail): outside a ride the living boss's first form and its entrance .85 (was .9); the quasar .85 (was .9); three or more dying targets stay .9. The title and the end screen .95. In ready() the picture with the quasar is prepared at .85.
- The snapshot for the crowd screen sends no bolts once g.fall is not null: the seraph is gone and an old shot must not hang over the two holes.

## 10. The end screen on a low, wide screen (a phone on its side)

Letters are never smaller than the smallest size of hud.js, so on a low screen they are larger than the plan expects: the statistics and the two button labels ran into each other. Only for the wide plan (not tall):
- plan(asp) reads low = max(1, 1.02·LEAST/(.024·u)) with u = half the height of the window in CSS pixels (take 540 when there is no window), capped at 2.6; low is part of what the cached plan is checked against. LEAST is exported by hud.js.
- With low = 1 nothing changes. Otherwise g = min(1, (low - 1)/1.3):
  - stats: x = -asp + .07 - .02·g; distance between lines max(.058, .045·low); first line at max(-.68, -.93 + 3·distance); the second column stands wide('Sharpest bend', .024·low) + .05 to the right of the first, never less than .315. plan returns this fourth number in stats, words() uses it; the tall and thin plans give .315.
  - doors: the first at asp - .54 - .17·g, the second at asp - .165 - .075·g. Heights and sizes stay.
  - if low > 1 and x + second column + wide('139 degrees', .024·low) is more than xs[0] - 1.3·w (the left edge of the first window's sill) - .02, there is no room beside the windows: stats is null and words() draws none. The page's hidden list for screen readers stays.
