# Spec: src/scene.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

Turns the objects of the rules (`src/game.js`) into the list of things the renderer draws. It is used by the game, the crowd screen and the test benches.
Imports: `mul, add, sub, nrm, len, clamp` as needed from `./physics.js`, and `calm` (a function; true when the person prefers reduced motion) from `./cards.js`. Results must equal the first version to 1e-9.
`add(a, b, k)` is a + k·b. Exports, exactly these four names: `COL`, `PERKS`, `ENTER`, `objects`.

## Data
`COL`, linear red, green, blue:

| key | value | key | value |
|---|---|---|---|
| drifter | .05, .95, .5 | volatile | 1, .36, .06 |
| warden | .16, .4, 1 | comet | 1, .84, .5 |
| diver | .72, .2, 1 | boss | 1, .1, .12 |
| perk | 1, .8, .35 | split | 1, .56, .12 |
| blast | 1, .06, .08 | echo | .16, .36, 1 |
| lens | .9, .95, 1 | player0 | 1, .56, .12 |
| player1 | .2, .48, 1 | bolt0 | 1, .66, .26 |
| bolt1 | .26, .5, 1 | heavy | 1, .84, .56 |
| bossbolt | 1, .05, .07 | light | 1, .8, .5 |
| miss | 1, .3, .08 | | |

The keys are in this order when read across each row, left then right.

`PERKS` is an object keyed by the power's name (split, blast, echo, lens; not an array), in this order, each value `[name, explanation]`: split `Split shot`, `Three at once`; blast `Blast`, `Every kill explodes`; echo `Echo`, `Every shot repeats`; lens `Lens`, `See further, aim easier`.

`ENTER` = 2.1, the seconds the boss's entrance takes.

Private tables: drawn size by kind: drifter .7, volatile .8, warden .84, comet .8, diver .82, perk 1, boss 1.95, player 1.15. The sign shown by a perk: split 0, blast 1/3, echo 2/3, lens 1. Hot colour of the burning boss: 1, .6, .06.

## Small functions (private)
- ramp(x): x limited to 0..1, then x²(3 - 2x).
- ease(a, b, dt, k): a + (b - a)·(1 - e^(-dt·k)).
- cardAge(g): when g.act is exactly 2 and g.card > 0, it is ENTER - g.card; otherwise 9.
- unfold(t): calm: ramp((t - .6)/1.4); otherwise ramp((t - .5)/.75).
- stare(t): calm: 0; otherwise .6 · ramp((t - .85)/.35) · (1 - ramp((t - 1.5)/.55)).
- calm() is asked at each call, never remembered.

## mood(g): the boss's body follows the rules softly
One remembered record per game object, in a WeakMap keyed by g. B = g.boss.
1. want = .16 · B.charge if B.shield > .02, else 1.
2. If there is no record, or its boss is not the same object as B, or g.t < record.t, make a new one: boss B, t = g.t, open 0, wake = B.charge, burn = 1 if B.phase is 2 else 0, wound 0, hp = B.hp, cracks = B.cracks. Continue with it.
3. dt = the smaller of g.t - record.t and .25. If dt <= 0 return the record at once, unchanged (so a new record is returned with open 0, even during the entrance).
4. record.t = g.t.
5. If B.hp < record.hp: wound = 1 and record.hp = B.hp. (A rise of hp changes nothing.)
6. If B.cracks differs from record.cracks: when B.cracks is truthy, wound = the larger of wound and .45; then in every such case record.cracks = B.cracks.
7. wound = max(0, wound - dt·1.5).
8. open = ease(open, want·(1 - .5·wound), dt, k), using the new wound; k = 8 when want (the bare want, not reduced by the wound) < the old open, else 4.2.
9. wake = ease(wake, B.charge, dt, 7).
10. burn = ease(burn, 1 if B.phase is 2 else 0, dt, 1.6).
11. If cardAge(g) < ENTER, open = unfold(cardAge(g)), replacing step 8's value. Return the record.

## going(g, q): unit direction of travel
h = .02. a = g.at(q, g.t - h), b = g.at(q, g.t + h). If |b - a| > 1e-5: unit(b - a). Otherwise unit(a - g.at(q, g.t - 3h)). Only in that second case is the third position asked for.

## objects(g, viewer = 0, skip = null)
`viewer` is the player who looks; -1 is the crowd, who see every player. `skip` is one entry of g.things to leave out.

seat = g.posOf(0 when viewer < 0, else viewer). pp (the place the things face) = seat for a player; for the crowd `[seat.x·2, 42, seat.z·2]`. Every entry pushed below carries this same pp array, except as said for players.

The list is built in this order.

**1. The boss**, first, so a crowded moment never drops it. Present when g.boss exists, unless its hp <= 0 and its flash is falsy. Steps:
- m = mood(g).
- k = the larger of ramp(m.wake) and stare(cardAge(g)).
- w = 1 if m.open > .995, else m.open.
- c = COL.boss mixed toward the hot colour by m.burn, each channel x + (hot - x)·burn. Then blue = max(blue, .12) + .88·m.wound.
- Push `{ type: 'boss', p: g.bossAt(), r: 1.95, c, f, a: k, open, pp }` where open = w + .6·k·ramp((w - .35)/.6). While hp > 0: c is the mixed colour and f is 0. When hp <= 0: c is COL.boss itself and f is boss.flash.

**2. Each q in g.things**, in order, except skip:
- age = g.t - q.born; k = age/.42 limited to 0..1.
- type = q.type if COL has a truthy entry under that name, else 'drifter'. p = g.at(q) (called with one argument).
- The entry: `type`, `p`,
  `r` = drawn size of type × (1 if q.flash is truthy, else .35 + .65·(1 - (1 - k)³)),
  `c` = COL[q.perk] if that exists, else COL[type],
  `f` = q.flash or 0, `a` = q.shield or 0,
  `open` = 0 if q.flash is truthy, else (1 - k)^2.5, and `pp`.
- Then, by q.type (not type): 'perk': a = the sign of q.perk, 0 when unknown (nullish test, so 0 stays 0). 'comet': add dir = going(g, q). 'diver': a = age/q.life limited to 0..1, and dir = unit(going(g, q) + unit(p)·(-.35 - .4·a)) with that new a. Other kinds have no `dir` key at all.

**3. Players**, when g.mode is 'duel' or viewer < 0: for each player i of g.players other than viewer push `{ type: 'player', p: g.posOf(i), r: 1.15, c: COL.player1 when i is not 0 else COL.player0, f: 0, a: player.hurt, pp }`, no `open` key. Here pp is the crowd's pp when viewer < 0, else a fresh g.posOf(viewer).

Return the first 12 entries.

# The second version

Written by Claude Code. **Where this part differs from the part above, it wins.** The module now has two more exports, `facing` and `squeeze`, and also imports `cross`, `dot`, `mul`, `seenDir`.

**Tables.** COL gets, after boss: bell [1, .52, .14], bead [1, .08, .2], feather [.2, .3, 1]. Drawn sizes: boss 2.3 (was 1.95), `bare` 2.75 (the boss's second form), bell 1.3, bead .7, feather .95.

**facing(E, p)**: the unit vector a thing at p must look along so that its light, bent on the way, reaches the eye at E face-on. It is the reverse of the way the light ray travels when it arrives at p.
1. R = |E|, r = |p|, straight = unit(E - p). Return straight if r < 1.05 or R < 1.05.
2. d = seenDir({ E, R, S: [1, 0, 0] }, p); none: straight. n = E/R. away = d·n. side = d - n·away, l = |side|; l < 1e-5: straight. e = side/l.
3. The ray stays in the plane of n and e. goal = atan2(p·e, p·n). h2 = (R·l)². x = R, y = 0, vx = away, vy = l. Up to 600 steps, and none if goal <= 0: q = |(x, y)|; h = q·.02 limited to .01 … .3; k = -.75·h2/q⁵·h; v += (x, y)·k; (x, y) += v·h; w = |(x, y)|; k2 = -.75·h2/w⁵·h; v += (x, y)·k2. psi = atan2(y, x). If w < 1 or w > 60 return straight. Stop when psi >= goal or psi < -.01.
4. Return unit(n·(-vx) + e·(-vy)).

**squeeze(E, p, face)**: how much narrower than tall the hole makes a thing look there; 1 = not at all, 1.7 at most. away = -p/|p|; side = away - face·(away·face); |side| < .05: return 1. a = unit(side), b = cross(face, a). size(v) = the length of seenDir(eye, p + .5v) - seenDir(eye, p - .5v) with the same eye object as above, 0 if either is missing. x = size(a), y = size(b). If both > 1e-4: .92·y/x limited to 1..1.7, else 1.

**mood(g)**: seat = g.posOf(0), p = g.bossAt(). A record also has form (1 if B.form, else 0), face = facing(seat, p), wide = squeeze(seat, p, face). In step 5 record.hp = B.hp always, also when it rose (the second form has new hit points); wound = 1 only when it fell. Before step 9: face = facing(seat, p) now; record.face = unit(record.face + (face - record.face)·(1 - e^(-9dt))); record.wide = ease(record.wide, squeeze(seat, p, face), dt, 6). After step 10: record.form goes to 1 at the rate dt/1.5 while B.form is truthy, else down at the rate dt, limited to 0..1.

**objects: the boss.** p = g.bossAt(), age = cardAge(g). While the view flies to it, it looks back along the line of flight: near = 0 when calm() or age >= ENTER, else ramp(age/.6)·(1 - ramp((age - 1.38)/.64)). line = unit(pp - p). For the crowd (viewer < 0) face = line and wide = 1; else face = unit(m.face·(1 - near) + line·near) and wide = 1 + (m.wide - 1)·(1 - near). size = 2.3·(.8 + .2·ramp((|p| - 3.9)/3)). The entry: type 'boss', p, r = (size + (2.75 - size)·ramp(m.form))·wide, c and f and a as before, open = 3 + m.form if m.form > 0, else 1.1w + .5·k·ramp((w - .35)/.6); then form = m.form, face, wide, dir = face·wide (the shader reads the width from its length), pp.

**Feathers**, after the boss and before the things: every b of g.bolts (which may be missing) with b.feather and not b.dead: { type 'feather', p: b.p, r: .95, c: COL.feather, f: 0, a: 0, open: 0, dir: unit(b.v), pp }.

**Things.** When the type drawn is 'drifter': a = ((q.id or 0) mod 4)/3, which window it has. Else 'bell': a = 1 if q.flash, else e^(-1.7·(q.rung ?? 9)); open = 1 - (q.hits ?? 3)/3 limited to 0..1. A 'bead' needs nothing more. The others as before.

**At most twelve.** If there are more than 12 entries, those with f = 0 come first, then the others, each group in its old order; then the first 12.
