# Spec: the fight, third round

Written by Claude Code. Junie writes the code from this page. Where this page differs from an older spec, this page wins.
Everything here is for the solo game. **A duel must stay exactly as it is, step for step and draw for draw.** Keep every change small and local; no reformatting, no renaming, no new files in src/ (another branch changes the same files at the same time).

## Part 1. The cold cathedral, the fire and the light in the ribs (src/shaders.js, src/render.js, src/main.js, src/figures.js)

What the player sees: when the last act begins the light goes out of the cathedral. Its windows turn to ash, moonlit silver blue, bone and black glass. The seraph is the only burning thing. When it breaks into its second form, fire runs outward from where it is: window after window catches and burns ruby, in about two seconds, and gold light runs along the lead and stone in front of it.

### World fields (render.js reads them; a missing field means nothing changes)
- `cold` 0..1: how cold the place is. Missing = 0.
- `fire`: null or `{ d, p, r }`. d = unit direction, as seen from the seat, where the fire began (used for windows). p = unit vector from the hole towards the seraph (used for the disc). r = how far the fire has run, in radians, 0 .. 3.4. Only matters where `cold` > 0.
- `run`: null or `{ d, r, k }`: a front of light running outward along lead and stone from direction d; r radians so far; k its strength, 0 .. 2.

### render.js
- The `burnt` texture becomes RG8 (texStorage2D gl.RG8, upload format gl.RG, `this.bytes` stays a Uint8Array of BAYS*ROWS for the level because tests read it). Keep a second Float32Array `this.warm` (all 1 when fresh) and upload from a third Uint8Array `this.pair` with level and warmth interleaved. Keep the unpack alignment calls.
- In burn(), for every window: aim = 1 if world.cold is missing or 0; else, with world.fire: 1 if acos(clamp(dot(w.d, fire.d), -1, 1)) < fire.r, else 0; without fire: 0. If `this.warm[at] < .5` and aim is 1 and world.fire exists and dt > 0 and the window is lit (`this.on.has(w)`) and `this.caught[at]` is 0: caught = 1 and `this.flare[at] = 1.2` (it catches fire). caught goes back to 0 where aim is 0. Skip the flare when `world.still` is true. warm moves towards aim with 1 - exp(-6 dt) (with world.still 1 - exp(-1.5 dt)); if fresh it is set at once. warmth byte = round(255 * warm). While cold is 0 warm is set to 1 at once only if fresh; otherwise it eases as well.
- Uniforms set for every scene program, always: `Cold` (f1 list, clamped 0..1), `Fire` vec4 = fire.p, fire.r (or 0, 1, 0, -9 without fire), `Run` vec4 = run.d, run.r (or 0, 1, 0, -9), `RunK` float = run.k or 0.
- The grade: after Tint is computed from the palette, mix it towards COLD_GRADE = [-.018, .004, .034] by ice = cold * (1 - clamp(fire.r / 2.6, 0, 1)) (fire missing: ice = cold).

### shaders.js, SETUP: `uniform float Cold, RunK; uniform vec4 Fire, Run;`

### shaders.js, choir()
- Read the Burn texel once, as rg. `on` is made from r as before. `float ice = Cold * (1.0 - texel.g);`
- The four tints are computed before tint() is first used, as now, and then moved towards the cold ones by ice (so the texel has to be read before the tints are final; reorder lines as needed, the result with Cold = 0 must be identical to today):
  tintA to vec3(0.075, 0.135, 0.25); tintB to vec3(0.02, 0.028, 0.045); tintC to vec3(0.40, 0.42, 0.44); tintW to vec3(0.62, 0.70, 0.82).
- `on *= 1.0 - 0.45 * ice;`
- The faint colour of stone vec3(1.0, 0.74, 0.5) becomes mix(that, vec3(0.5, 0.68, 1.0), ice).
- After `dark` is computed, the light in the ribs: if (RunK > 0.0) { float b = acos(clamp(dot(d, Run.xyz), -1.0, 1.0)) - Run.w; float head = exp(-b * b * 60.0); float tail = b < 0.0 ? exp(3.0 * b) : 0.0; col += RunK * (g.a * vec3(1.0, 0.62, 0.22) * (0.9 * head + 0.22 * tail) * (0.5 + n.g) + col * 1.6 * head); }

### shaders.js, disc()
- Just before the return: `float ice = Cold * (1.0 - smoothstep(-0.25, 0.25, Fire.w - acos(clamp(dot(x / a, Fire.xyz), -1.0, 1.0))));` and, if ice > 0, `c = mix(c, vec3(dot(c, vec3(0.42, 0.42, 0.3))) * vec3(0.82, 0.93, 1.16), 0.94 * ice * (1.0 - eye));`. (The open eyes in the disc stay red.)

### figures.js, only for ty == 5 in its first form
- The long feathers (code >= 200, row 0): their root is crimson and their tip hot gold instead of cobalt: g = mix(vec3(.62, .0, .02), vec3(.34, .0, .03), hs), and in g2 the row-0 colour is vec3(1., .42, .06). The short feathers stay.

### main.js
- New fields in fresh(): cold: 0, fire: null, run: null.
- In fight(), beside S.palette: S.cold = to(S.cold, !duel && g.act === 2 ? 1 : 0, 1.6, dt).
- A small function `lightRun(at, k, life)`: unless calm(): S.run = { d: seen(at), t: 0, k, life }.
- In fight(): if S.run: t += dt; when t > life it becomes null. If S.fire: t += dt.
- world gets: cold: S.cold; still; fire: S.fire && { d: S.fire.d, p: S.fire.p, r: still ? 3.4 : 3.4 * Math.min(1, S.fire.t / 2) ** 1.3 }; run: S.run && { d: S.run.d, r: 3.4 * (S.run.t / S.run.life) ** .9, k: S.run.k * (1 - S.run.t / S.run.life) ** .6 }.
- apply(), case 'bossform': S.fire = { d: seen(e.at), p: nrm(e.at), t: 0 }; lightRun(e.at, 1.6, 2.1); S.vault = .45 instead of .1; S.blaze = Math.max(S.blaze, .5) unless calm(). In fight(), the vault's goal with the second form is .72 instead of .42.
- ready(): nothing new is needed (the same programs are used).

A test in test/world.test.js: with { cold: 1, choir: 1 } every warmth is 0 after two seconds; then with a fire whose r grows from 0 to 3.4 in two seconds, windows near d are warm before those opposite to it, and all are warm half a second later; without `cold` every warmth is 1.

## Part 2. The first five seconds (src/game.js; pictures in main.js and scene.js)

The first picture holds one large emerald rose, floating alone in front of the black hole, exactly where a player aims without moving. Whoever clicks hits it. When it breaks, light runs out along every rib and the windows around it burst alight; only then do the ordinary targets come.

### game.js
- Constructor field `first` = null (after `fall`). nextAct() sets it to null, before spawning. In act 0, solo, instead of spawnWave(): this.first = this.put('drifter', { first: true, rad: 1.15 }); this.hold = 3.5. (`hold` = 0 is a constructor field as well.) wave stays 0, so the first real wave is case 0.
- at(): a drifter with `first`: { n, s, u } = seat(t); place = n * -6 + s * (.32 * sin(age * .8)) + u * (.22 * sin(age * 1.1)). (seat's n points from the player to the hole, so this is 7 in front of the player.)
- spawnTick(dt): first of all: if this.first and this.first.flash === 0 and this.hold > 0: this.hold -= dt; return.
- kill(): if o.first: this.first = null; this.gap = 9; this.glow(5); emit first {at}, after everything else in kill().
- press(i): the card of the first act does not make an eager player wait. At the top, after the fall test: if solo and act is 0 and card > 0 and card < CARD - .5: this.card = 0; emit go {early: true}. Then as usual (so the shot flies at once).
- `stage()` in test/helpers.js and every other test must go on working. Tests: the rose is hit by a shot fired without moving the mouse, at any moment of the first five seconds, and never by luck of the seed (try 30 seeds); its image is within .25 of the middle of the picture; nothing else spawns while it stands, up to 3.5 s after the card, and something does within .5 s after it is shot; a press during the card fires; the rules of a duel are untouched.

### scene.js
- objects(): for q.first: entry.r is multiplied by 1.3.

### main.js
- apply(), case 'go': if (e.early) S.linger = 1.1 and do not clear the cards (the words stand on for a moment). Otherwise as now.
- apply(), new case 'first': S.blaze = 1; S.flash = Math.max(S.flash, .22); shake(1.2); ripple(1, e.at); wave(.5); lightRun(e.at, 2, 1.5); S.sparks.burst(e.at, COL.drifter, 170, 8, { swirl: 1 }); S.sparks.shell(e.at, [1, .85, .5], 90); S.sparks.feathers is not used.
- lightRun for this case uses d = the direction from the seat to the hole.

## Part 3. The dive: "Shoot round the hole" (src/game.js; pictures in main.js, scene.js, play.js)

Once or twice a fight the seraph, still in its first form, folds its wings and slides exactly behind the hole. There the light of its wings is bent into a burning ring all round the hole. No straight shot can reach it. A shot sent past the rim falls round and meets it, from any side: the trace shows it. Whoever hits it there is paid well. Whoever does not is struck: it comes round the hole with open wings, straight at the player.

### Numbers (one private constant)
DIVE = { first: 7, again: 12, fold: 1.1, wait: 3.8, lunge: 1.25, r: 4.6, pts: 1500, ease: 2 }

### State on the boss
`dive`: null or { t (seconds since it began), dir (-1 or 1), struck: false }, `dives` 0, `calm` 0 (seconds of fight since the card or since the last dive ended). Added at the end of the boss object. The dive uses no extra random draws.

### bossTick (first form only)
- At the very start, after flash and safe have been updated: if form is 0 and dive is not null: calm = 0; this.diveTick(dt); return.
- Else if form is 0: calm += dt; if dives < 2, volley is 0, safe is 0, charge < .45, left > 9 and calm >= (dives ? DIVE.again : DIVE.first): begin the dive: dives + 1; dir = side it stands on (Math.sign of bossParams(t)[0], or 1); dive = { t: 0, dir, struck: false }; charge = 0; guard = 0; shield falls to 0 during the fold; bossMove(4, DIVE.fold); emit dive {at, n: dives}; return.
- bossParams: kind 4: q = [.07 * Math.sin(k * 1.3), DIVE.r, -DIVE.r * Math.tan(liftAt(0, t)) + .22 * Math.sin(k * 1.7)]. kind 5: q = [m.dir * (Math.PI - .4), 7.6, 1.1]. In bossMove kinds 4 and 5 must make NO random draws: give it an optional third argument `dir`; when it is given, ph is 0, dir is that argument and c is 0. All other calls are as today.
- diveTick(dt): d = B.dive; before = d.t; d.t += dt; shield = clamp(shield - 5 * dt, 0, 1); hit = fold + wait. While d.t < hit: charge = clamp((d.t - fold) / wait, 0, 1). When d.t passes hit: bossMove(5, DIVE.lunge, d.dir), emit bosscharge and lunge {at}. When d.t passes hit + lunge: this.hurt(0); then this.surface().
- surface(): B.dive = null; B.charge = 0; B.calm = 0; bossMove(B.phase, 1.7).
- `bossHides()`: true if there is a boss, form 0, a dive, and DIVE.fold * .7 < dive.t < fold + wait.
- spawnTick(): while the boss has a dive, return at the start (nothing new comes; what is there stays).
- targets(): the boss entry gets `ease: DIVE.ease` while bossHides(). assist(): the angle that is compared is divided by (T.ease || 1), also for the offers (offer(dir, a / ease)). trace(): N is multiplied by 1.35 while bossHides().

### hitBoss
- caught = this.bossHides() before anything changes. In the fold before that, and in the lunge, a hit is an ordinary hit and also ends the dive (surface(), which then replaces the bossMove of an ordinary hit; charge is 0).
- When caught: 2 hit points whatever the shot; award(b, 'boss', DIVE.pts, 'ROUND', at) instead of the 500; B.dive = null, B.calm = 0; p.focus = 1; glow(3); this.cine(b, at, 'boss', 'ROUND', true) after bosshit, only if the boss is still in form 0 or has just changed form, not when hp reached 0 (that cannot happen); safe = .6, guard = 0, open = 3.6: it is dazed and its shield is down. Then bossMove(phase, 1.7) as with an ordinary hit; a change of phase goes on as always.
- If the phase becomes 2 (second form) while a dive runs: dive = null.
- Three blocked shots etc.: unchanged.

### Bot
- choose(): the boss while bossHides(): weight 5. heavy is not wanted then. A bot of skill s looks at it only from (1 - s) * 1.2 seconds after it is hidden (weight .2 before).

### Tests (test/boss.test.js)
The dive begins by itself about 7 s after the card and never more than twice; the image of the seraph behind the hole: straight behind it (angle between bossAt and the line from the seat through the hole below .15); while it hides, shots aimed .30 and .33 rad beside... replace this by: for 8 directions round the hole there is an aim angle between .33 and .47 rad that hits it, and a straight shot at the hole never does; hitting it there costs 2, emits hit with label ROUND and a cine, and no hurt; leaving it alone hurts exactly once, about fold + wait + lunge after the start; a hit in the lunge ends it without hurt; it never jumps (the existing test covers speed: at most SPEED * 1.6; make the lunge slower rather than change the test); it stays more than 3 from the player and more than 1.8 from the hole.

### main.js, scene.js, play.js, cards
- LABEL.ROUND = 'Round the hole'. In ride(): nothing (LABEL is used).
- apply(), case 'dive': shake(.5); S.dived = true; say('Shoot round the hole', { tone: 'ruby', life: e.n > 1 ? 1.9 : 3, keep: true, bold: true }). NAMES() gets this text and 'Round the hole'.
- apply(), case 'lunge': shake(.7).
- case 'hurt' in solo: if the boss is in form 0 and the last lunge was less than 1.6 s ago (remember S.lunged = g.t in case 'lunge'): sub 'Minus 250. Shoot it while it hides.'.
- S.vault's goal while bossHides(): .55. world.detail while the boss has a dive: .8.
- scene.js mood(): while the boss has a dive: want = .2 during the fold (t < 1), 1 afterwards. wake is as now (it follows charge).
- play.js drawMarks(): while the boss has a dive with t < 4.9 no mark on the boss; in the lunge mark it with 'Shoot it' instead of 'Charging'.

## Corrections after the first look (these win over the text above)
1. targets(): the boss's `at` is ALWAYS its true place, also while it hides; trace(), assist() and the collision must agree, or the aim line lies. The solver has trouble with a target exactly behind the hole, so the target may carry a second function `aim` (the place 1.6 beside the true one) while bossHides(); only Bot (choose, track, swap: use `(q.aim || q.at)` for solving) reads it.
2. assist() for a target with `ease`: when the raw direction has no contact, do not use refine; instead try, in this order, the directions turned towards and away from the hole by k * rules.assist * ease * .5 for k = 1, -1, 2, -2 (turned in the plane of the direction and the hole, as the shield loop does with its e), and offer the first that has contact(…, T.at, T.rad * .95) at the cost Math.abs(k) * rules.assist * .45. Nothing else changes for other targets.
3. A hit during the fold (before bossHides()) counts as an ordinary hit but does NOT end or move the dive: the dive goes on (unless the second form begins). A hit in the lunge ends it, as before.
4. A hit that starts the second form keeps FORM_SAFE: safe = .6 and open = 3.6 apply only if the boss is still in form 0. If the second form begins from behind the hole, bossMove(2, 1.9) is called exactly once.
5. nextAct(), act 0: remove the three thrown-away drifters (no dummy draws, no reset of ids). If a test relied on a seed, choose another seed or loosen that test honestly; never the duel tests.
6. main.js: the call 'Shoot round the hole' may not be wiped by another call for 2 s (remember S.keepCall = S.t + 2 in case 'dive'; say() drops any other call while S.t < S.keepCall and the boss has a dive; 'You were hit' cannot fall in that time).
7. boss.dive.struck may stay. Update the tests: the trace locks exactly when the raw shot really hits (sample 40 mouse positions while it hides: trace(0).lock equals whether contact() with bossAt within bossRad() happens before the trace ends); a hit in the fold leaves the dive running; after a hit that starts the second form safe is at least 2.

## Second corrections: the light in the ribs (tried out in a scratch copy, these numbers won)
1. shaders.js choir(), RunK block: head = exp(-b * b * 90.0); tail = b < 0.0 ? exp(2.2 * b) : 0.0; col += RunK * (g.a * g.a * vec3(1.0, 0.5, 0.13) * (0.8 * head + 0.6 * tail) * (0.4 + n.g) + col * 0.5 * head); (the old numbers turned whole pillars cream-white for a moment and hid the targets).
2. main.js, case 'first': lightRun(..., 1.6, 1.9). world.run.r = .8 + 2.6 * (S.run.t / S.run.life) ** .9 (it started too late to be seen as one event with the hit).

## Third corrections
1. A hit in the fold must not leave the seraph untouchable while it hides: after such a hit (also when it changes phase 0 to 1) safe is at most .3 and guard is 0. Test: a normal hit, a heavy hit and a hit that begins phase 1, each in the fold: when bossHides() begins safe is at most .3, and targets(0) contains the boss from then until the lunge.
2. test/skill.test.js must use its old seeds again, 500 + i, with no picked exceptions, and pass because of point 1. If it still does not pass, leave it failing and say so; never choose seeds to hide a failure. test/feather.test.js: go back to the old seeds as well if it then passes; if not, say exactly which assertion fails and why the change is honest.
3. Remove S.dived (nothing reads it).

## Fourth corrections
1. main.js say(): an option `low` that is given in o wins over the place room() finds. 'Shoot round the hole' uses low: -.64 on wide screens (aspect >= .7), so that it stands under the burning ring and not on it; on narrow screens as now.
2. game.js kill() of the first rose: gap = -.6 instead of 9 (the next wave comes .9 s after the hit, when the burst has been seen). main.js 'go' with early: linger .8, so the words are gone before the next targets stand there. Test: after the rose is shot, by an early press or later, the next things come between .7 and 1.2 s after it.
3. DESIGN.md: in the paragraphs on the game and on the boss, add in plain short sentences: the opening rose; the cold third act and the fire (world fields cold, fire, run, still); the dive (boss.dive, dives, calm, events dive, lunge, first, go {early}, label ROUND, bossHides()). CHOIR.md: Act 3 is now "ash, moonlit silver and black glass until the second form sets it alight, then ruby and black", and the first form of the seraph is crimson and gold, without cobalt.
