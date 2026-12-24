# The Choir: the look of the whole game

The black hole is the rose window of a cathedral. Its walls are stained glass, sixteen bays of tall windows with robed figures, and the hole bends them all. Everything in the game is glass, lead, gilt, feather or candlelight.
Reference pictures, already approved by the owner: `dev/looks/choir/{title,play,boss,end}.jpg`. **The real game must look at least as good as those pictures, at every moment, not only in chosen ones.**

## Rules of the look
1. **Material.** Coloured glass in black lead, dull gilt, bone-white cut lettering, warm dust in the air. Nothing neon, no hologram, no thin sci-fi rings, no rounded pills, no system font, no emoji.
2. **Colour.** Ruby `[1,.03,.05]`, cobalt `[.05,.2,1]`, amber `[1,.56,.12]`, emerald `[.02,.8,.36]`, violet `[.42,.12,.95]`, bone `#f4e8d2`, gilt `#e9bd74`. Black is real black.
3. **Targets come first.** In a fight the player must find every target within a quarter of a second. The disc goes quiet (darker, less saturated, fewer accents) and the figures stay bright, edged in lead and
   haloed in shadow. If a thing is pretty but slows the hunt, it goes. Kinds are told apart by outline first and colour second.
4. **One loud thing at a time.** Title: the name. Play: the targets. Boss: the eye. The collision: the two holes. End: the score.
   Windows are never brighter than about a third of a target's face, and they dim close to the hole and round each target. Words on lit glass get a soft shadow behind them.
5. **Words.** All from `font.js`; small letters, sentence case, plain English a stranger understands, never under 17 px high (x-height 9 px) at 1080p. Numbers matter most: test legibility at arm's length.
6. **Motion** has a cause. With reduced motion: no shake, flash, ripple, rush or breaking glass, and nothing is lost.
7. **Speed.** 1920x1080 at render scale .8 on this M4: at most 12 ms a frame in play, 14 ms at the boss's heaviest. 60 fps comes before any detail. Measure with a forced one-pixel read.
8. **Sound stays silent in all work.** Never call `Sound.start()`, never press M, never set `event-horizon:sound`, never make a live AudioContext.
9. Rules in `game.js`, `physics.js` and the tests do not change for looks. If a look needs a new fact from the rules, say so in your report.

## Files and owners
`shaders.js` + `render.js` world · `figures.js` + `scene.js` (`objects`) figures · `play.js` + `hud.js` + `font.js` + `glass.js` fight display · `title.js` + `end.js` + `cards.js` + `index.html` + `style.css` screens ·
`light.js` + `particles.js` + `crowd.js` + `crowd.html` light and crowd · `main.js` wiring (last, one owner).

## Contracts
Screen units: x from -aspect to aspect, y from -1 to 1, up is positive. `hud.X(x)`, `hud.Y(y)` give canvas pixels within the current view, `hud.u` = half the view height in canvas pixels.
```js
// engine (exists)
views: [{ cam, x, y, w, h, objs, lines?, glass? }]     world: { heat, jet, wave, palette 0..2, planet, eyes, lit = 1, quiet, near, vault = 1, hush 0..1 (the pillars of a quasar thin where words stand before them) }
fx: { hurt, shock, at, dim, rush, focus, flash, cut 0..1 (the picture breaks along lead lines to black), rays = .1 }
objs (bell a = how hard it rings, open = cracks; bead; feather dir = its flight; drifter a = which of four windows; boss form 0..1, face, and dir = face x how much wider it is drawn): { type, p, r, c, f 0..1 dying, a, pp, dir?: unit vector (comet, diver: way it travels), open?: number }
  warden a = shield (its wings; 0 = torn away, body still a target)   diver a = how near its fall   perk a = kind/3 for split, blast, echo, lens (0, 1/3, 2/3, 1)   player a = hurt
  boss a = charge, open 0 closed behind its wings (this IS its shield; there is no dome) .. 1 .. 1.6 every eye awake
// glass.js
G.begin(T); const h = G.view(cam, aspect); G.window(...)/G.pane(...); G.end();  view.glass = h
// font.js  write(ctx, text, x, y, xHeightPx, { color, align, alpha, nib, extra, shade, glow, back, bevel })   measure(text, size)
// hud.js   keeps begin() view(v, fn) px at dir, adds X Y u say(text, x, y, xHeight, opts) in screen units
// play.js  playGlass(G, S, v, i)  inside G.view, before the picture     playWords(hud, S, v, i)  2D, after it.   v.tr = { pts, lock, hit } from game.trace; v.call = cards.box(asp), where scores and labels may not stand; S.home 0..1 how much of the display shows (0 on a ride); S and its g as in main.js
// light.js drawChain(L, ring, g, alpha) the rosary's links  drawTrace(L, tr, i)  drawBolts(L, bolts, own, cam)  drawRide(L, cine)  sculpture(L, paths, t, cam)  : same meaning as today's code in scene.js and main.js; scene.js re-exports nothing
// title.js new Title(): step(dt) view(aspect) -> { cam, objs, world, fx } glass(G) words(hud) choose('solo'|'duel') (plays the leave) .done -> null|'solo'|'duel' once the leave has played (<= .9 s)
// end.js   new End(S, board): same step/view/glass/words, plus lines(L, cam), type(key) for initials, .wantsInitials, .save(), .leave(), .done
// cards.js cards.act({ name, sub }) .pick() .call(text, { sub, tone, life }) .clear() .room(cam, objs) .box(asp) -> [x, y, w, h] | null .side (width kept for the side windows) .ground 0..1 (brightness behind a call) .step(dt) .words(hud) .glass(G)   the words in the middle of the picture, one message at a time; one deck per seat; a call gives way to a target behind it
```
Real HTML buttons stay under the drawn windows (transparent, exact same place, visible focus) so mouse, keyboard and screen readers all work. Text drawn on canvas is mirrored in an `aria-live` region.

## What each moment is
- **Title.** As in the picture. After 20 s alone it shows 25 s of a bot playing, name small, then returns.
- **The cathedral** starts dark. Windows light where kills are seen and stay lit; long chains and a quasar set them blazing. **Act 1** cobalt, ruby and gold, seen from low down. **Act 2** violet and emerald, seen from above. **Act 3** ash, moonlit silver and black glass until the second form sets it alight, then ruby and black, from very low. The merge brings back cobalt, ruby and gold.
- **Pick.** Two reliquaries of glass, each showing its power without words: split a trefoil of three flames, blast a bursting heart, echo two nested bells, lens a clear eye-shaped crystal.
- **Focus.** Colour drains to candle-gold and blue shadow, the trace burns brighter, targets keep full colour. **Heat** is a side window filling. **Quasar**: the window blows out, two pillars of white-gold fire, every pane alight.
- **Warden.** The rose goes dim and grey around it, so its steel-blue wings never read as petals.
- **Kill.** Its panes fly apart and fall toward the hole. **Shield break**: feathers torn loose. **Diver lost**: its light goes out as it crosses the edge.
- **Bullet ride.** The shot is a thread of molten gold; the count of degrees in large cut figures.
- **Boss.** Rises, opens, stares; charging, every eye turns; struck, an eye of its count shuts; shielded, its wings close by half and its eyes stay open; its wheel always faces the player. Its first form is crimson and gold, without cobalt. It can fold its wings and hide behind the hole, where its light becomes a burning ring. **Second form**: it sets the cold windows alight, outward from where it is; the view is drawn to it for a moment, the wheel breaks, the wings burn, the bare eye comes close.
- **The collision.** It is played: the player shoots while both holes circle. They join in a white ring, and gold light runs along the stone as the wave passes.
- **Bell**: gilt bronze, small blue windows, cracks that glow. **Rosary**: red cut jewels on a chain of gilt links that bends with the light.
- **You are hit.** The picture cracks along lead lines at the edges for a moment, ruby light, then mends.
- **Two players.** A stone mullion divides the picture; amber seat and cobalt seat; five candles each; the rival is a small winged archer in their colour.
- **End.** As in the picture: today's best five as windows, yours alight. Initials are written straight into your pane.
- **Crowd.** The rose seen from above like a cathedral floor, with the lie (dotted, what they see) and the truth (gold, where it goes).
