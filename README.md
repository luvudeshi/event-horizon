# Event Horizon

**The only shooter where light lies to you.** A booth game played around a black hole. One mouse, about a minute and a half per player, no Wi-Fi needed.

Gravity bends the light, so a target is not where you see it. It bends your shots too, by a different amount.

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
| M, F, C, Esc | Sound on or off, full screen, crowd screen, back to the start |

Left alone for 20 seconds, the title lets a bot play. Any press starts your turn.

**Sound is off until you press M.** The choice is remembered on that machine.

## How a run goes

1. **Shoot what you see** (15 s). Shots follow exactly the same curve as light, so aiming at a target's image works. This is the whole tutorial.
2. **Choose a power** by shooting it: split shot, echo, blast or lens.
3. **Now the light lies** (28 s). Shots bend 1.7 times as hard as light. The glowing trace shows the truth.
4. Choose again, then **you are not alone** (up to 45 s): a boss with three phases that fires curved shots back at you.

Targets behave differently. Volatile ones explode and set off their neighbours. Wardens carry a shield that faces you, so curve a shot round the hole into their back or break it with a heavy shot. Comets are quick and valuable. Divers spiral into the hole if you ignore them.

Kills heat the hole. At full heat it ignites into a **quasar**: two pillars of fire, double score and free slow motion for seven seconds. The best shots are replayed by a **bullet cam** that rides the real curved path. At the end every shot you fired hangs in space as a sculpture you can save as a picture. Two players can also duel in split screen, first to five.

## How it works

- `src/shaders.js` traces the path of light through a Schwarzschild black hole for every pixel, every frame.
- `src/physics.js` holds the same equation for the bolts, plus an **inverse lens**: given a point in curved space, it finds where on screen you would see it. That is how traces, trails and markers wrap round the hole. It also has a solver that finds curved shots, used by the rival and the light aim assist.
- `src/lines.js`, `src/light.js`, `src/particles.js` and `src/cine.js` draw threads of light, broken glass, feathers and the bullet cam, all through the same inverse lens.
- `src/figures.js` and `src/scene.js` shape everything you can shoot, `src/glass.js` cuts panes and windows, and `src/font.js` holds the game's own letters, drawn stroke by stroke in code.
- `src/audio.js` synthesises the music and effects. Layers follow the heat, and hits are tuned to the current chord.
- `src/game.js` is the full rule set with no graphics or browser code, so thousands of runs can be tested without a screen.
- `src/title.js`, `src/play.js` with `src/hud.js`, `src/cards.js` and `src/end.js` are the screens and the words. `src/main.js` ties rules, picture, sound and hands together.
- `src/crowd.js` is the second screen. It shows where things really are against what the player sees.
- Scores stay on the machine, in the browser's local storage, and start fresh each day.

The black hole and the light are real physics. The 1.7 bend, the bolt speed and the colours are game design.

## Tests

```bash
npm test
```

The tests check the lens against directly traced light rays, every enemy, power and boss rule, that better aim earns a clearly better score, that neither duel seat is favoured, and that many runs in a row stay clean. `node tools/stats.js 24 .95,.5,0` prints a balance table from bot runs at three skill levels.

[DESIGN.md](DESIGN.md) lists the rules and the contracts between modules, [CHOIR.md](CHOIR.md) the look: the black hole is the rose window of a cathedral with no walls.

## Credits

All code, art and sound are original. Sound is synthesised in the browser. No match data, third-party assets or libraries are used.
