# Event Horizon

**The only shooter where light lies to you.** A booth game played around a black hole. One mouse, about two minutes per player, no Wi-Fi needed.

Gravity bends the light, so a target is not where you see it. It bends your shots too, by a different amount.

Round the hole stands a cathedral of stained glass. It is almost dark when you start. Every hit lights more of its windows, and a good run lights the whole sky.

**Play it: https://event-horizon-seven-psi.vercel.app** (crowd screen: add `/crowd.html`)

**Built with JetBrains.** All of the game's code was written by Junie, JetBrains' coding agent, from detailed written specs ([`.junie/specs`](.junie/specs)). The project is set up for WebStorm.

## Run it

Needs [Node.js](https://nodejs.org) and a browser with WebGL 2. There is nothing to install or build.

```bash
node serve.js
```

- Game: http://localhost:8777/
- Crowd screen: http://localhost:8777/crowd.html (open it in the same browser and drag it to a second monitor, or press C in the game)

| Control | Action |
|---|---|
| Mouse, click | Aim, fire |
| Hold, release | Slow time, then fire a heavy shot that pierces and breaks shields |
| Arrow keys and Enter, or a gamepad | Player 2 in a duel |
| M, F, C, Esc | Sound, full screen, crowd screen; during the fall Escape skips to the merge, then to the end |

Left alone for 20 seconds, the title lets a bot play. Any press starts your turn.

**Sound is off until you press M.** The choice is remembered on that machine.

## How a run goes

1. **Shoot what you see** (15 s). Shots follow exactly the same curve as light, so aiming at a target's image works. This is the whole tutorial. A large green rose hangs before the hole when the run begins; its burst lights the first windows. Near the end a gilt bell comes down.
2. **Choose a power** by shooting it: split shot, echo, blast or lens.
3. **Now the light lies** (28 s). Your seat rises and you look down on the hole. Shots bend 1.7 times as hard as light. The glowing trace shows the truth. A rosary circles the hole, and later there may be a second bell.
4. Choose again, then **you are not alone** (up to 45 s): a seraph, a wheel of eyes and wings that always faces you and fires curved shots back. The cathedral goes cold and dark. Once or twice the seraph hides straight behind the hole; only a shot sent round the rim finds it. When it is nearly beaten, it sets the whole place alight: the wheel breaks, the wings burn, and the bare eye comes close and throws burning feathers. Shoot them down first, for each one that hits you heals it, then shoot the eye.
5. **Bring it down** and a second black hole opens. For fourteen seconds, shoot while both holes bend your shots and targets come in waves. Everything counts double; nothing can hurt you. A shot between the holes earns extra points. Then they become one. Escape skips to the merge and then to the end, and the win is kept.

Targets behave differently. Volatile ones explode and set off their neighbours. Wardens carry a shield that faces you, so curve a shot round the hole into their back or break it with a heavy shot. Comets are quick and valuable. Divers spiral into the hole if you ignore them.

A **bell** takes three hits, and every hit sends out a ring that shatters small targets near it. A **rosary** is six red beads on a gilt chain round the hole: break all six for a big prize.

Kills heat the hole. At full heat it ignites into a **quasar**: two pillars of fire, double score and free slow motion for seven seconds. The best shots are replayed by a **bullet cam** that rides the real curved path. At the end every shot you fired hangs in space as a sculpture you can save as a picture. Two players can also duel in split screen, first to five.

## How it works

- `src/shaders.js` traces the path of light through a Schwarzschild black hole for every pixel, every frame. Its TWIN program bends rays around both holes and draws up to 8 figures, with at most 4 figure intersections on each ray.
- `src/physics.js` holds the same equation for the bolts, plus an **inverse lens**: given a point in curved space, it finds where on screen you would see it. That is how traces, trails and markers wrap round the hole. For the two-hole view, `cam.twin` makes `src/lines.js` use the numerical ray finder in `src/twin.js` (or its rough estimate for sparks) so projected marks follow the picture. `stepBolt` accepts an optional second hole; the trajectory solvers accept an optional time-dependent second puller.
- `src/lines.js`, `src/light.js`, `src/particles.js` and `src/cine.js` draw threads of light, broken glass, feathers and the bullet cam, all through the same inverse lens.
- `src/fall.js` directs the end of a won run using `HOUR` `{ open: .85, go: 2.1, merge: 16.1, end: 18.1 }`: where the second hole is, where the camera stands, and the waves that run out through the windows. The dance renders at detail .75.
- `src/figures.js` and `src/scene.js` shape everything you can shoot, `src/glass.js` cuts panes and windows, and `src/font.js` holds the game's own letters, drawn stroke by stroke in code.
- `src/audio.js` synthesises the music and effects. Layers follow the heat, hits are tuned to the current chord, and a choir joins voice by voice as the windows light up.
- `src/game.js` is the full rule set with no graphics or browser code, so thousands of runs can be tested without a screen. `g.second(t)` describes the second hole, `g.pullers(t)` supplies its changing pull to bolts, trace, solver and aim assist, `g.dance` marks the active dance, and `g.danced` counts its points. During the dance, hits score double and cannot hurt the player.
- `src/title.js`, `src/play.js` with `src/hud.js`, `src/cards.js` and `src/end.js` are the screens and the words. `src/main.js` ties rules, picture, sound and hands together.
- `src/crowd.js` is the second screen. It shows where things really are against what the player sees.
- Scores stay on the machine, in the browser's local storage, and start fresh each day.

The black hole and the light are real physics. Two circling holes really do speed up like that before they merge, but here their pulls are simply added, which is an approximation. The meeting is compressed into 16.1 seconds, with a 14-second shooting dance before the merge. The 1.7 bend, the bolt speed and the colours are game design.

## Tests

```bash
npm test
```

The tests check the lens against directly traced light rays, every enemy, power and boss rule, that better aim earns a clearly better score, that neither duel seat is favoured, and that many runs in a row stay clean. `node tools/stats.js 24 .95,.5,0` prints a balance table from bot runs at three skill levels.

[DESIGN.md](DESIGN.md) lists the rules and the contracts between modules, [CHOIR.md](CHOIR.md) the look: the black hole is the rose window of a cathedral with no walls.

## Credits

All code, art and sound are original. Sound is synthesised in the browser. No match data, third-party assets or libraries are used.
