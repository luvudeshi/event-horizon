# Coding agent guide

## Project

Event Horizon is an original, offline-capable WebGL 2 booth shooter around a black hole: gravity bends the light and shots bend by a different amount. A solo run lasts about 90–130 seconds; there is also a mirrored two-player duel and a crowd display.

## Standing rules — do not break these

- Never play audio, in tests or otherwise: do not call `Sound.start()`, press M, or create/use a live `AudioContext`. Do not add tests that create audio.
- No runtime dependencies and no build step. Use native browser and Node APIs.
- Never commit GRID match data.
- No Riot Games names, artwork, or assets.
- Any rules change in `src/game.js` needs a test.

## Architecture and boundaries

- `src/game.js` is the authoritative rules model: seeded randomness, solo/duel state, targets, shots, scoring, events, and `Bot`. It has no DOM, graphics, audio, or browser code and can run headlessly.
- `src/physics.js` is shared curved-space math used by the rules and presentation. It has no browser code; preserve its existing exports and behavior.
- Presentation modules consume game state; keep rules out of them. `src/figures.js`, `src/shaders.js`, and `src/render.js` draw the world. `src/lines.js`, `src/light.js`, `src/glass.js`, `src/particles.js`, and `src/cine.js` draw paths, effects, and rides. `src/scene.js` adapts game entities for drawing. `src/font.js`, `src/hud.js`, `src/cards.js`, `src/play.js`, `src/title.js`, and `src/end.js` present text and screens. `src/main.js` wires rules, input, rendering, sound, and screen transitions; `src/crowd.js` presents the second screen. `src/board.js` stores the daily leaderboard locally.
- `src/audio.js` synthesizes sound, but the standing no-audio rule takes precedence: never start or exercise it.

## Contracts to preserve

- Keep `Game({ seed, mode })`, `step(realDt)`, `aim`, `press`, `release`, `fire`, `drain`, and `trace` usable as documented in `DESIGN.md`. `step` applies time scaling and fixed ticks; `trace` returns `{ pts, lock, hit }`. Preserve event names/fields and game state consumed by the screens, `scene.js`, and tests.
- Preserve physics exports and the agreement between `physics.project` and `lines.projectFast`; tests compare them and trace the lens. Duel seats must remain exact mirrors. Keep the renderer's view/object contracts and the 12-object draw limit; finished shot paths are capped at 160.
- Screen space is x = `-aspect..aspect`, y = `-1..1`, with up positive. Keep real HTML controls usable and accessible beneath drawn controls, and keep canvas words mirrored for assistive technology.
- Follow `CHOIR.md`: original leaded-glass/cathedral look, targets readable before decoration, readable words, and reduced-motion behavior. Rules and physics are not changed just to achieve a visual effect.

## Style and commands

- Use native ES modules and match the existing compact JavaScript: two-space indentation, semicolons, predominantly single-quoted strings, `const` by default, and small focused helpers. Tests use Node's built-in `node:test` and strict assertions; favor seeded, repeatable cases and existing helpers in `test/helpers.js`.
- Run the app with `node serve.js` (serves at `http://localhost:8777/`); view it in a WebGL 2 browser. Run the tests with `node --test`. There is nothing to install or build.

## Performance and checking changes

- The design target is 60 fps at 1080p on an ordinary laptop. On the specified M4, at 1920×1080 and render scale 0.8, play should take at most 12 ms/frame and the heaviest boss scene at most 14 ms/frame. Prefer 60 fps over detail; measure graphics with a forced one-pixel read as `DESIGN.md` specifies.
- For a rules change, add or update a focused regression test, then run `node --test`; the suite also checks seeded runs, duel fairness, long soaks, lens accuracy, and performance guardrails. Do not use audio during checks.
- For presentation changes, run `node serve.js` and inspect the relevant screen in a WebGL 2 browser without enabling or playing audio; check target legibility, controls/accessibility, reduced motion, and the frame-time target when applicable. Recheck the relevant contracts in `DESIGN.md` and `CHOIR.md` before changing module interfaces.