# Event Horizon 2: design and module contracts

The look, and the contracts of the modules that make it (figures, glass, font, cards, title, end, play, light), are in [CHOIR.md](CHOIR.md). This file holds the rules and the engine.

Goal: a booth game people queue twice for. One mouse, no tutorial, a run of 90 to 130 seconds, 60 fps at 1080p on an
ordinary laptop, works offline, no dependencies, no build step, all art and sound generated in code and original.
Coordinates: hole at the origin, horizon radius 1, disc in the plane y = 0 from r = 2.3 to 8.8, player orbits at r = 13.
`src/physics.js` is the shared, tested base (camera, aimDir, stepBolt, refine, solve, lensFor, seenDir, project). `stepBolt` accepts an optional second hole `{ p, m }`; `closest`, `contact`, `refine` and `solve` accept an optional callback `u => { p, m } | null`, sampled in seconds since the shot began. Without it, the single-hole paths are unchanged.

## The game
**Controls.** Press fires at once. Keep holding (> 0.18 s) and time slows to 22 %: *focus*. Release fires a **heavy** shot: it pierces everything,
breaks shields and does 2 damage to the boss. Focus is a meter (about 1.8 s when full), refilled by kills and slowly by itself.

**Acts.** 1 *Shoot what you see* (15 s, bend 1). Pick a power-up by shooting it. 2 *Now the light lies* (28 s, bend 1.7). Pick again.
3 *You are not alone* (boss, up to 45 s, bend 1.7). If the boss dies, the eye opens into a second black hole and the two-hole dance follows (below), then the end.
The opening rose is a large emerald target; breaking it emits `first`, and an early press to leave its card emits `go { early: true }`.
The cold third act is ash, moonlit silver and black glass until the second form sets it alight; its world fields are `cold`, `fire`, `run` and `still`.
The seat stands at height .17 rad in act 1, rises to .52 in act 2 and sinks to .10 in act 3, during the act's card. `g.liftAt(i, t)` gives it at any time; shots, traces and targets all use it.
**The cathedral.** `g.lit` 0..1 is how much of it burns. Every hit raises it; it never falls in a run.

**Targets.** `drifter` mint, plain. `volatile` orange, explodes and kills neighbours within a blast radius, chains. `warden` steel blue, has a shield on the side
facing the player: normal shots from the front are blocked, shots arriving from behind or the side (they curved round the hole) kill it as a BACKSTAB, heavy shots break the shield.
`comet` white gold, fast, worth a lot, refills focus. `diver` violet, spirals into the hole over about 7 s; losing it costs the combo.
**Set pieces.** `bell`: three hits; each sends out a ring (3.6, 4.6, 6.4 wide) that shatters small targets; the third breaks it. One near the end of act 1, perhaps one late in act 2. `bead`: six on one orbit, a rosary, early in act 2; all six give 1500 times the multiplier. At their first meeting one line on screen says what to do.
**Boss** `boss` crimson eye, 8 hp. Phase 0: charges and fires curved shots at the player, hitting it interrupts. Phase 1 (hp <= 5): shielded like a warden and summons adds.
In phase 0 it may dive; `boss.dive`, `dives` and `calm` track that ride, `dive` and `lunge` mark its events, and `bossHides()` marks when it is hidden. Hitting it there earns the `ROUND` label.
The dive waits for an already-flying boss bolt to clear, holding its charge. A player shot predicted to meet the hidden eye is marked `due`; the lunge waits for it to land. While hidden, the target is `round` rather than eased, and the trace shows the assisted path that sends a shot around the hole. At dive start, living things seen within .45 rad of the hole's middle during the next 4.5 seconds are cleared without points; shots in flight at that moment do not break the row of hits. If a phase-0 comet wave would arrive within 5.2 seconds of a dive, it becomes two drifters instead.
Phase 2 (hp <= 2) is a **second form** (`form` 1) with a fresh row of 5 eyes: it swings to the near side of the hole and throws volleys of 3, then 4 burning feathers, slow enough to shoot down. Each feather shot down is worth 120 before the multiplier, burns every other feather within 3 units and takes .35 off the eye's charge; each one that strikes gives the eye a point back. Hits on the eye do not stop it charging. It cannot be hurt while the act's card stands, nor for the first 2.1 s of the second form; a target carries `from`, the seconds until it can be hurt, so the aim line and the aim help never promise a wasted shot. Such a shot emits `block` with `early: true`.

**Power-ups** (`perk` targets left and right of the hole during a pick, up to 6 s, then a random one is taken): `split` three-way shot, `blast` every kill explodes, `echo` each shot repeats
0.18 s later, `lens` longer trace and stronger aim assist.

**Heat.** Kills add heat (0..1), it decays slowly, being hit halves it. At 1 the hole ignites into a **quasar** for 7 s: jets, double score, free focus, then heat falls to 0.35.
**Score.** (base + 3 x degrees bent) x multiplier (1 to 5 from the combo) x 2 in a quasar or the two-hole dance.
The dance uses .034 aim assist and a 2.6-radius moon. Near roses hang beside the first hole, one on either side at most; its six waves are: both roses, moon, drifter; cluster, one rose; comet, two plumes, one rose; moon, one rose, drifter; two plumes, one rose; rose, drifter, comet. On tall windows, the second orbit is rolled by `g.roll` and the camera uses `g.zoom(t)`; wide windows keep no roll and full zoom. Windows between aspect .7 and 1.6 open the view by a tenth without a roll. The tall dance omits the side windows, but keeps its words and clock. After the merge the main score keeps following the run score; the speed bonus and dance points count up together over one second.
**Duel** (two players, split screen, first to 5 hits, 75 s, bend 1.7) keeps today's rules: press fires, no focus, no perks, exact mirror seats.

**Bullet cam.** For special kills the game emits `cine` with the flown path. The game itself does not pause; the *screen* code stops stepping it while the camera rides the shot (about 1.7 s, click skips).

## Module contracts (exact names; do not change without need, and say so if you do)

### src/game.js (rules only: no DOM, no time or random sources except the seeded rng)
```js
new Game({ seed, mode })            // mode 'solo' | 'duel'
g.step(realDt)                      // applies focus and hit-stop time scaling internally, fixed ticks inside
g.aim(i, mx, my)  g.press(i)  g.release(i)  g.fire(i)   // fire = press without hold
g.drain() -> events   g.trace(i) -> { pts, lock, hit, between }   // hit = how many points come before the strike, 0 if none
    g.cam(i)  g.posOf(i, t)  g.angAt(i, t)  g.targets(i)
g.t (world time) g.rate (current time scale 0..1) g.left g.card (> 0 while an act card shows) g.act (0,1,2) g.phase 'act'|'pick'|'over'
g.rules { name, sub, len, bend, trace, assist }   g.over  g.winner
g.players[i] { mx,my,aspect,ang,lift,score,combo,mult,best,hp,shots,hits,bent,hurt(0..1),focus(0..1),charge(0..1),focusing(bool),perks:[..],kills }
g.heat 0..1   g.quasar seconds left (0 = off)
g.things: [{ id, type, rad, flash(0..1, dying), born, shield(0..1), label?, perk? }]   g.at(thing, t = g.t) -> [x,y,z]
g.liftAt(i, t)  g.lit 0..1  g.rings: [{ id, left 0..6, born, gone, pts(t) }]
g.fall: null | seconds since the boss died  g.second(t = g.t) -> null | { p, m, a }
g.roll: null | { n, k }  g.zoom(t = g.t) -> camera focal scale for tall falls
g.pullers(t0 = g.t) -> null | (u -> null | { p, m })  // u is seconds since the shot began
g.dance  g.danced
g.skipFall()  // to the merge, from 1 s on
g.boss: null | { hp, max, phase, form 0|1, charge(0..1), flash, shield }   g.bossRad()                          g.bossAt(t)
g.bolts: [{ id, owner (0|1|'boss'), p, v, t, heavy, path }]     g.paths: [{ pts, hit, owner, heavy }]  (max 160, finished shots, for the end sculpture)
```
Events (`type` plus fields): `act {act,name,sub}` `first {at}` `go {early}` `pick {options}` `perk {i,perk}` `fire {owner,heavy,at}` `focus {on}` `hit {i,pts,bend,label,at,combo,mult,kind,heavy,chain,quasar,double}`
`block {at}` `shield {at}` (broken) `blast {at,r}` `lost {at}` (diver fell in) `swallow {owner,at}` `gone {at,kind}` `merge {}` `heat {quasar:true|false}` `hurt {i}` `bosscharge` `bossphase {phase}` `bosshit {hp,at}`
`dive {at,n}` `lunge {at}` `bossform {at}` (straight after bossphase 2) `bell {at,left,r}` `rosary {at,pts,i}` `bossdown {at,bonus}` `cine {pts,at,bend,label,kind}` `timeup` `over {winner}`. `label` is one of '', 'CURVED', 'SLINGSHOT', 'BACKSTAB', 'CHAIN', 'FULL CIRCLE', 'COMET', 'ROUND', 'BETWEEN'. `BETWEEN` is paid once per shot that kills between the holes, with 600 extra base points. `trace(i)` returns `{ pts, lock, hit, between }`; `assist` and `trace` use the second-hole puller during the fall. Dance hits score double, add to `g.danced`, and do not give heat or hurt the player.
`export class Bot { constructor(i, seed, skill 0..1); step(g, dt) }` plays every part well enough for attract mode and tests.

### src/shaders.js + src/render.js
```js
const r = new Renderer(canvas)      // throws if no WebGL 2; handles context loss
r.pace(rawMs)                       // adaptive resolution
r.draw(views, T, fx, world)
views: [{ cam, x, y, w, h, objs, lines?, glass?, fx? }]   // fractions of the window, y from the top; cam from physics.camera or cine; fx here overrides the shared one for this view
objs: from scene.objects(g, viewer, skip): { type, p, r, c, f 0..1 dying, a, open, pp, dir? }, up to 12; meaning per kind in CHOIR.md
types: 'drifter','volatile','warden','comet','diver','boss','perk','player','bolt','bell','bead','feather'
world: { heat 0..1, jet 0..1, wave (seconds since last kill), palette 0..2 (per act, any fraction), eyes 0..1, lit = 1, quiet 0..1 (1 in every fight), vault = 1, hush 0..1 (thins the jets behind words), bars 0..1 (share of the picture under each black bar of a ride: nothing is traced there),
  choir 0..1 (windows that burn; missing = almost none), spark null | { d: unit direction as seen from the seat, k 1 -> 0 } (the newest windows light up there), blaze 0..1 (all of them flare, with coloured beams),
  big = 1 (mass of the hole), waves [{ r, k }] (up to 2 rings running out; they bend and light the windows; from k .3 on with a white front),
  twin null | { p, m, a 0..1 } (a second hole; the TWIN program draws up to 8 figures, with up to 4 figure intersections on each light ray),
  detail .5..1 (share of the internal resolution; .6 on the last ride, .8 on the other rides, with feathers in the air, .75 during the two-hole dance, .85 with the boss or in a quasar, .9 in a long chain and in the rest of the collision film, .95 in the second act and on the title and end screens; seven sizes are kept, and ready() in main.js draws each once during the title) }
fx: { hurt, shock 0..1, at:[x,y] (centre of the ripple, whole picture 0..1, y up), from?:[x,y] (where rays start; the hole if absent), rays, dim, rush 0..1, focus 0..1, flash 0..1, cut 0..1 }
```
The camera can be anywhere outside r = 1.15 (bullet cam), and `cam.focal` changes.

### src/lines.js
```js
const L = new Lines(gl)             // owns its program and dynamic buffer; survives re-init via L.init(gl)
L.begin()                           // once per frame
L.view(cam, aspect)                 // start a view; returns a handle {first,count} filled in by L.end(); assign to view.lines
L.path(pts, [r,g,b], { width (px at 1080p), alpha, fade (1 fades towards the end, -1 towards the start, 0 none), dash, image })   // colours may exceed 1 (HDR)
L.dot(p, [r,g,b], size, alpha)      L.streak(p, q, [r,g,b], width, alpha)
L.end()                             // upload
L.draw(handle)                      // called by Renderer with the HDR target and viewport bound, additive blend
projectFast(cam, x, y, z, out) -> bool   // allocation-free inverse-lens projection, same result as physics.project
```
All points go through the inverse lens; polylines break where the image jumps sides. With `cam.twin`, `projectFast` uses the finder in `src/twin.js` (or its `rough` estimate for sparks) to correct the image through both holes.
### src/particles.js
`new Sparks(max = 1600)`; `.burst(at, color, n, speed, {swirl})` `.shell(at, color, n)` `.feathers(at, color, n)` `.stream(p, m, v)` (a splinter torn towards the second hole) `.step(dt, well)` (well: null or { p, v, m }, a second hole that pulls and swallows) `.draw(L, near)` (near 1: from a seat, splinters fade before they pass the eye) `.clear()`. Sparks feel gravity, swirl round the hole, redden and die when swallowed.
### src/fall.js
`HOUR` is `{ open: .85, go: 2.1, merge: 16.1, end: 18.1 }` seconds after the boss dies. `new Fall(at, cam, still, a0, roll = null)`: the film after the boss's death. `.twin(f)` the second hole, `.big(t)` mass after the merge, `.well(f)` what pulls the splinters, `.cam(f, seat)`, `.world(f, world)`, `.dim(f)`. Everything follows from f = g.fall; a tall-screen roll is shared by the game's second orbit and the film.
### src/cine.js
`new Cine({pts,at,bend,label,kind}, up)`; `.step(dt)` `.done` `.skip()` `.k` (0..1) `.impact` (true once, on the frame it lands) `.cam(aspect) -> camera object like physics.camera (E,F,S,U,R,aspect,focal)` `.bolt() -> {p, trail:[..]}` `.rush` `.degrees` (counts up).

### src/audio.js
```js
const s = new Sound(); s.start() (from a click) s.mute() s.play(event)  s.bolts(g.bolts)
s.mood({ scene:'title'|'play'|'boss'|'cine'|'end', heat, quasar, focus (0..1), act, choir 0..1, dance, fall })   // every frame; choir, dance and fall are supplied in a solo run. play({ type: 'collide', k: 'open' | 'start' | 'merge' })
Sound.render(seconds, script) -> Promise<AudioBuffer>   // offline render for tests; script: [[time, event | {mood}]]
```

## The flow (src/main.js)
One visitor is one object `S`, replaced whole on every reset. `S.phase`: `title` (`S.scr` a `Title`; after 20 s alone `S.demo` = 25 s of bots, then the title again without its entry), `play`, `end` (`S.scr` an `End`).
Nothing cuts. Door light turns into play (`S.dawn`); a ride flies back to the seat (`S.back`); the last act opens with the view flying to the seraph and back while its card stands (`S.intro`, any press skips it); `S.home` 0..1 fades the fight's display out and in round both; when the rules are over the view falls into the hole (`S.close`), which is where the end begins; the end breaks to black, where the title
begins. `pass(then)` is every other way out, by dark or by light. No way out takes longer than .9 s from the press (the fall after a duel's last ride, which nobody pressed for, takes 1.15 s while whoever was struck flies apart). A ride begins from the live view (`S.cine.from`), not from where the shot was fired. Events that arrive with a `cine` are held until its impact. A call never wipes an act's name: `say(..., { keep: true })` waits for the card, any other is dropped.
**The collision** (`film()` and `src/fall.js`). The last ride lands and the eye slides to the place where the second hole opens at .85 s. The 'Two holes' call stands from .8 s to about 2.5 s. At 2.1 s the 14-second dance begins: the player can shoot, both holes bend the shots, targets arrive in waves, points count double, and nothing can hurt the player. A kill between the holes can be labelled BETWEEN and earns 600 extra base points once per shot. At 16.1 s the holes merge; from the merge on, the palette is 0 and `lightRun` runs from the hole. With normal motion, the white ring and waves run through the windows and the score follows the run total while the speed bonus and dance points count up. The fall ends at 18.1 s. The TWIN program draws the figures too: at most 8 are in view, and each light ray can meet at most 4.
With reduced motion the second hole stays level, the camera does not ride, and there is no shake, flash, ripple, merge ring or wave.
The title's cathedral is a third lit, half once there is a score today, and almost full once somebody has brought the seraph down (`board.win()`, `board.won()`). The end screen's is as lit as the run made it.

While the title stands, `ready()` does one slow first-time job a frame. `globalThis.EH` is for checks.
Crowd screen (src/crowd.js): main posts `{ k: 'state', ... }` (with lit, fall, rings, bell and the boss's form) every second frame and `{ k: 'paths' }` at the end; the crowd sends `{ k: 'hello' }` when it opens late.

**The way past the collision.** Mouse presses in the fall do nothing before the dance or after the merge; during the dance they shoot. There is no skip hint. Escape first jumps to the merge, then a second press goes to the end screen; neither press throws away the win. `g.skipFall()` moves the rules to the merge from 1 s into the fall. The win is stored as `event-horizon:<day>:won` at the moment the seraph dies.

`Fall.eye(f)` says where the dying eye is while it slides to the place where the second hole opens, 1.2 rad beside the first one.
