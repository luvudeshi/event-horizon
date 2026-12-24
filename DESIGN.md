# Event Horizon 2: design and module contracts

The look, and the contracts of the modules that make it (figures, glass, font, cards, title, end, play, light), are in [CHOIR.md](CHOIR.md). This file holds the rules and the engine.

Goal: a booth game people queue twice for. One mouse, no tutorial, a run of 90 to 130 seconds, 60 fps at 1080p on an
ordinary laptop, works offline, no dependencies, no build step, all art and sound generated in code and original.
Coordinates: hole at the origin, horizon radius 1, disc in the plane y = 0 from r = 2.3 to 8.8, player orbits at r = 13.
`src/physics.js` is the shared, tested base (camera, aimDir, stepBolt, refine, solve, lensFor, seenDir, project). Its existing exports keep working.

## The game
**Controls.** Press fires at once. Keep holding (> 0.18 s) and time slows to 22 %: *focus*. Release fires a **heavy** shot: it pierces everything,
breaks shields and does 2 damage to the boss. Focus is a meter (about 1.8 s when full), refilled by kills and slowly by itself.

**Acts.** 1 *Shoot what you see* (15 s, bend 1). Pick a power-up by shooting it. 2 *Now the light lies* (28 s, bend 1.7). Pick again.
3 *You are not alone* (boss, up to 45 s, bend 1.7). If the boss dies, two black holes meet (6.6 s, below), then the end.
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
Phase 2 (hp <= 2) is a **second form** (`form` 1) with a fresh row of 5 eyes: it swings to the near side of the hole and throws volleys of 3, then 4 burning feathers, slow enough to shoot down. Each feather shot down is worth 120 before the multiplier, burns every other feather within 3 units and takes .35 off the eye's charge; each one that strikes gives the eye a point back. Hits on the eye do not stop it charging. It cannot be hurt while the act's card stands, nor for the first 2.1 s of the second form; a target carries `from`, the seconds until it can be hurt, so the aim line and the aim help never promise a wasted shot. Such a shot emits `block` with `early: true`.

**Power-ups** (`perk` targets left and right of the hole during a pick, up to 6 s, then a random one is taken): `split` three-way shot, `blast` every kill explodes, `echo` each shot repeats
0.18 s later, `lens` longer trace and stronger aim assist.

**Heat.** Kills add heat (0..1), it decays slowly, being hit halves it. At 1 the hole ignites into a **quasar** for 7 s: jets, double score, free focus, then heat falls to 0.35.
**Score.** (base + 3 x degrees bent) x multiplier (1 to 5 from the combo) x 2 in quasar.
**Duel** (two players, split screen, first to 5 hits, 75 s, bend 1.7) keeps today's rules: press fires, no focus, no perks, exact mirror seats.

**Bullet cam.** For special kills the game emits `cine` with the flown path. The game itself does not pause; the *screen* code stops stepping it while the camera rides the shot (about 1.7 s, click skips).

## Module contracts (exact names; do not change without need, and say so if you do)

### src/game.js (rules only: no DOM, no time or random sources except the seeded rng)
```js
new Game({ seed, mode })            // mode 'solo' | 'duel'
g.step(realDt)                      // applies focus and hit-stop time scaling internally, fixed ticks inside
g.aim(i, mx, my)  g.press(i)  g.release(i)  g.fire(i)   // fire = press without hold
g.drain() -> events   g.trace(i) -> { pts, lock, hit }   // hit = how many points come before the strike, 0 if none
    g.cam(i)  g.posOf(i, t)  g.angAt(i, t)  g.targets(i)
g.t (world time) g.rate (current time scale 0..1) g.left g.card (> 0 while an act card shows) g.act (0,1,2) g.phase 'act'|'pick'|'over'
g.rules { name, sub, len, bend, trace, assist }   g.over  g.winner
g.players[i] { mx,my,aspect,ang,lift,score,combo,mult,best,hp,shots,hits,bent,hurt(0..1),focus(0..1),charge(0..1),focusing(bool),perks:[..],kills }
g.heat 0..1   g.quasar seconds left (0 = off)
g.things: [{ id, type, rad, flash(0..1, dying), born, shield(0..1), label?, perk? }]   g.at(thing, t = g.t) -> [x,y,z]
g.liftAt(i, t)  g.lit 0..1  g.rings: [{ id, left 0..6, born, gone, pts(t) }]  g.fall: null | seconds since the boss died   g.skipFall()  // to 4.6, the merge; only from 1 s on
g.boss: null | { hp, max, phase, form 0|1, charge(0..1), flash, shield }   g.bossRad()                          g.bossAt(t)
g.bolts: [{ id, owner (0|1|'boss'), p, v, t, heavy, path }]     g.paths: [{ pts, hit, owner, heavy }]  (max 160, finished shots, for the end sculpture)
```
Events (`type` plus fields): `act {act,name,sub}` `go` `pick {options}` `perk {i,perk}` `fire {owner,heavy,at}` `focus {on}` `hit {i,pts,bend,label,at,combo,mult,kind,heavy,chain,quasar}`
`block {at}` `shield {at}` (broken) `blast {at,r}` `lost {at}` (diver fell in) `swallow {owner,at}` `heat {quasar:true|false}` `hurt {i}` `bosscharge` `bossphase {phase}` `bosshit {hp,at}`
`bossform {at}` (straight after bossphase 2) `bell {at,left,r}` `rosary {at,pts,i}` `bossdown {at,bonus}` `cine {pts,at,bend,label,kind}` `timeup` `over {winner}`. `label` is one of '', 'CURVED', 'SLINGSHOT', 'BACKSTAB', 'CHAIN', 'FULL CIRCLE', 'COMET'.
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
  twin null | { p, m, a 0..1 } (a second hole; drawn by its own program, without figures),
  detail .5..1 (share of the internal resolution; .6 on the last ride, .8 on the others and with feathers in the air, .85 with the boss or in a quasar, .8 with both, .9 in a long chain and the collision, .95 in the second act and on the title and end screens; six sizes are kept, and ready() in main.js draws each once during the title) }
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
All points go through the inverse lens; polylines break where the image jumps sides.
### src/particles.js
`new Sparks(max = 1600)`; `.burst(at, color, n, speed, {swirl})` `.shell(at, color, n)` `.feathers(at, color, n)` `.stream(p, m, v)` (a splinter torn towards the second hole) `.step(dt, well)` (well: null or { p, v, m }, a second hole that pulls and swallows) `.draw(L, near)` (near 1: from a seat, splinters fade before they pass the eye) `.clear()`. Sparks feel gravity, swirl round the hole, redden and die when swallowed.
### src/fall.js
`new Fall(at, cam, still)`: the film after the boss's death. `OPEN` .85 and `MERGE` 4.6 seconds. `.twin(f)` the second hole, `.big(t)` mass after the merge, `.well(f)` what pulls the splinters, `.cam(f, seat)`, `.world(f, world)`, `.dim(f)`. Everything follows from f = g.fall.
### src/cine.js
`new Cine({pts,at,bend,label,kind}, up)`; `.step(dt)` `.done` `.skip()` `.k` (0..1) `.impact` (true once, on the frame it lands) `.cam(aspect) -> camera object like physics.camera (E,F,S,U,R,aspect,focal)` `.bolt() -> {p, trail:[..]}` `.rush` `.degrees` (counts up).

### src/audio.js
```js
const s = new Sound(); s.start() (from a click) s.mute() s.play(event)  s.bolts(g.bolts)
s.mood({ scene:'title'|'play'|'boss'|'cine'|'end', heat, quasar, focus (0..1), act, choir 0..1, fall })   // every frame; the last two only in a solo run. play({ type: 'collide', k: 'start' | 'merge' })
Sound.render(seconds, script) -> Promise<AudioBuffer>   // offline render for tests; script: [[time, event | {mood}]]
```

## The flow (src/main.js)
One visitor is one object `S`, replaced whole on every reset. `S.phase`: `title` (`S.scr` a `Title`; after 20 s alone `S.demo` = 25 s of bots, then the title again without its entry), `play`, `end` (`S.scr` an `End`).
Nothing cuts. Door light turns into play (`S.dawn`); a ride flies back to the seat (`S.back`); the last act opens with the view flying to the seraph and back while its card stands (`S.intro`, any press skips it); `S.home` 0..1 fades the fight's display out and in round both; when the rules are over the view falls into the hole (`S.close`), which is where the end begins; the end breaks to black, where the title
begins. `pass(then)` is every other way out, by dark or by light. No way out takes longer than .9 s from the press (the fall after a duel's last ride, which nobody pressed for, takes 1.15 s while whoever was struck flies apart). A ride begins from the live view (`S.cine.from`), not from where the shot was fired. Events that arrive with a `cine` are held until its impact. A call never wipes an act's name: `say(..., { keep: true })` waits for the card, any other is dropped.
**The collision** (`film()` and `src/fall.js`). The last ride lands, the burst is sucked back into the eye, at .85 s a second hole opens there, swings wide while the view draws back and rises, and falls in along the curve of a real merger. At 4.6 s they are one: a white ring, two waves through the windows, the hole rings and settles, one line of words, the score counts up. At 6.6 s the view falls in as after every run. A press after 1 s goes to the merge. The windows are half dark during the dance and burst into light at the merge.
With reduced motion there is no ride, shake, flash, ripple or wave; the collision is three quiet pictures joined by dark: the eye, two holes at rest, one hole.
The title's cathedral is a third lit, half once there is a score today, and almost full once somebody has brought the seraph down (`board.win()`, `board.won()`). The end screen's is as lit as the run made it.

While the title stands, `ready()` does one slow first-time job a frame. `globalThis.EH` is for checks.
Crowd screen (src/crowd.js): main posts `{ k: 'state', ... }` (with lit, fall, rings, bell and the boss's form) every second frame and `{ k: 'paths' }` at the end; the crowd sends `{ k: 'hello' }` when it opens late.

**The way past the collision.** Presses do nothing until the hands have rested: from 2 s into the fall, and .8 s after the last press, `Click to skip` (or `Tap to skip`) appears, and only then a press jumps to the merge (`S.rest`, `S.skip`, `offer()` in main.js). Escape goes to the merge first and to the end screen the second time (`hasten()`); it never throws a won run away. The win is stored as `event-horizon:<day>:won` at the moment the seraph dies.

`Fall.eye(f)` says where the dying eye is while it slides to the place where the second hole opens, 1.2 rad beside the first one.
