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
