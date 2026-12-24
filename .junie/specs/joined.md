# The seams: the fight and the played collision in one run

Written by Claude Code. Junie writes the code from this page. The numbers were tried in a scratch copy and are the ones to use. Where this page and `fight.md` or `dance.md` differ, this page is right. Change only what is named; no reformatting, no renaming.

What the player sees: ash and moonlight, then fire, then the two holes in ruby. When the holes join, the picture goes white, and out of the white the cathedral stands again in the cobalt, ruby and gold it had at the start, with gold light running along its stone. The end screen has the same colours, so nothing jumps.

## src/main.js
1. In fight(), the line of `S.palette`: from the merge on it is 0 at once: `S.palette = g.fall >= MERGE ? 0 : to(S.palette, ... as today)`. The change is hidden by the white flash (with reduced motion by the dark between the two pictures).
2. In film(), where `S.fall.merge` is set: `for (const d of decks) d.hush();` instead of `d.clear()` (clear() only takes away an act's name; a call such as 'Chain of 2' hung over the white ring), and after it `lightRun([0, 0, 0], 1.6, 1.9);`.
3. In film(), the opening call comes during the film, while the lower part of the picture is empty, and is gone when the shooting begins: replace the block `if (f >= GO && !S.fall.go)` by `if (f >= .8 && f < MERGE && !S.fall.go) { S.fall.go = true; say('Two holes', { sub: 'Shoot between them.', life: 1.5, bold: true }); }`. The second sentence and the extra tell() go (call() tells it already). The words 'Double score' stand at the left window all the time.
4. In say(): `dance` is `S.g.fall !== null` (it was S.g.dance); the spots of a wide window in the fall are `[-.7, .42]`; everywhere else as today.
5. In room(): while g.dance both holes are things to keep clear of: `avoid.push({ rad: 1.5, at: t => g.second(t)?.p || [0, 0, 0] }, { rad: 2.2, at: () => [0, 0, 0] });` after the line for the boss.
6. In ready(): remove 'Everything counts double.' from the small sentences. Remove imports that nothing uses any more (GO is still used).

## src/play.js
At the blow that kills the seraph the left window turned into 'Two holes, Double score' for the moment in which the display fades. The three places that ask `g.fall !== null` for that window and its words (two in the glass, one in the words) ask `g.fall >= 1` instead (null >= 1 is false). The line that leaves out the eyes of the boss (`g.fall === null`) stays.

## sw.js
CACHE is 'event-horizon-8', and 'src/twin.js' is added to FILES after 'src/fall.js' (without it the game does not start offline).

## Papers
- CHOIR.md, "What each moment is": The cathedral: after "then ruby and black, from very low" add that the merge brings back cobalt, ruby and gold. The collision: it is played; the player shoots while both holes circle; they join in a white ring, and gold light runs along the stone as the wave passes. Boss: the first form can fold its wings and hide behind the hole, where its light becomes a burning ring; the second form sets the cold windows alight, outward from where it is (it does not say "the windows go out" any more).
- DESIGN.md: say once, in the paragraph on the collision, that the palette is 0 from the merge on, that `lightRun` runs from the hole there, and that the call 'Two holes' stands from .8 s to about 2.5 s. Correct the list of labels (ROUND is missing) and the list of events if one is missing (first, dive, lunge, go {early}).
- README.md, "How a run goes": 1: one large green rose hangs before the hole when the run begins; its burst lights the first windows. 4: the cathedral goes cold and dark; once or twice the seraph hides straight behind the hole and only a shot sent round the rim finds it; when it is nearly beaten it sets the whole place alight. 5 in words for a visitor, without the times in seconds and without code names: a second black hole opens, for fourteen seconds you shoot while both bend your shots, everything counts double, nothing can hurt you, a shot that goes between the holes pays extra, then they become one; Escape skips to the merge and then to the end, and the win is kept. **Do not touch the line that begins with "Built with JetBrains".**
- `.junie/specs/dance.md`: no change. `.junie/specs/fight.md`: no change.
Plain short sentences, same tone and length as the text around them, no history of what was before.

## Speed of the dance (measured: about a tenth less time per frame, no visible loss)
1. src/main.js: `world.detail` while dancing is .75 (was .8). In ready() the twin picture made ahead at .8 is made at .75 instead; the one at .9 stays.
2. src/render.js, resize(): seven sizes are kept instead of six (`this.sets.size > 6`), because .75 is one more.
3. DESIGN.md (the list of `detail` values and 'six sizes are kept') and README.md ('The dance renders at detail .8') say the same as the code.
