# Spec: src/figures.js, page 1 of 6: the file, the notation, the tools

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The file holds the GLSL for everything that can be shot and everyone who shoots. The text becomes part of the SCENE program in `src/shaders.js`, which pastes the string `FIGURES` in and calls one function of it, `thing(...)`. No imports, no code that runs.

The pages: 1 this one; 2 `figures-2-small.md` the shapes of the small things; 3 `figures-3-rest.md` the shapes of the gift, the rival and the seraph; 4 `figures-4-ray.md` how a ray meets a thing; 5 `figures-5-surfaces.md` how each material shines; 6 `figures-6-light.md` glows, trains and breaking apart.

## Exports, exactly two
`TYPES`: kind → `[number, reach]`. The number is the branch in the shader, the reach how far in radii its light can spread.

| drifter | volatile | warden | comet | diver | boss | perk | player | bolt |
|---|---|---|---|---|---|---|---|---|
| 0, 1.8 | 1, 1.9 | 2, 1.8 | 3, 4.8 | 4, 3.2 | 5, 2.2 | 6, 1.9 | 7, 2.3 | 8, 3.4 |

`FIGURES`: one string, the joined GLSL. In the file it is built from private constants, one template string for each part, joined in order: `TOOLS` (page 1), `MAP` (pages 2 and 3), `THING` (pages 4 to 6). No `#version`, no `main`, no uniforms of its own.

## What shaders.js already supplies (use, never declare again)
Uniforms: `float T` (seconds), `Heat`; `vec3 E` (the camera's place); arrays per thing k: `vec4 OP[k]` (place xyz, size w), `vec4 OC[k]` (colour xyz, dying w), `vec4 OA[k]` (kind number x, parameter a y, reach z, openness w), `vec3 OQ[k]` (unit direction towards the player, or the way of travel for comet and diver).
Functions: `float sat(float)` limits to 0..1; `float arch(float x, float y, float w, float h, float t)` distance inside a pointed arch; `float h3(vec3)` a hash 0..1; `vec3 h33(vec3)` three hashes; `float n3(vec3)` smooth noise 0..1. Constant: `TAU` (float).

## Notation on all pages
Mathematics stands for GLSL ES 3.00 highp floats. `S(e0, e1, x)` is `smoothstep` with the edges in exactly that order; often e0 > e1, which makes a falling step: keep the order. `mix(a, b, t)` does not limit t. `sat`, `clamp`, `step`, `fract`, `floor`, `mod`, `pow`, `length`, `normalize`, `cross`, `dot`, `reflect`, and `atan(y, x)` with TWO arguments in the order given, are the GLSL functions. `|x|` is abs. A bracketed triple is a colour or vector. When something is applied "to the xz pair of q", the pair is (q.x, q.z), first and second in that order. Steps happen in the order written; a variable that is changed keeps its new value for later steps. Write loops, `continue` and `break` exactly where told: they decide the picture as well as the speed.
GLSL names at the top level must not clash with those the program already has: R Off T Foc Heat Jet Hush Wave Nova Pal Eyes Quiet Near Lit Vault Drain Far E F U S NO OP OC OA OQ PL Gas Sky h3 h33 n3 IN OUT sat erf pal3 glow TAU aN arch disk clear GOLD RUBY COBALT EMERALD VIOLET gEdge drain gas disc rib vault starLayer sky HOOP lampBody lampRing shell foot stepAt main, macros PX FILL NMAX, and no reserved words. In particular `S` is a uniform (a vec3): the S(...) of these pages is only notation, so write `smoothstep(...)` in the GLSL and declare no helper for it.

## Where the form of the code matters
The graphics compiler works on the whole SCENE program at once, so a branch written differently here can change how it rounds the disc and the sky, far from any figure. Six places are therefore fixed in form as well as in value, and are marked where they occur: the burnt share in `fan` is a choice `? :`; the seraph's branch of `map` starts by copying the joints into local floats; the skipping of a great wing is one `if` with one joined condition; the glass of the great wings uses `? :` for each of g and g2; the factor X of a broken piece is written inside the product, not in a variable; and a broken piece declares au before e.

## The space of a thing
Each thing is marched through a signed distance field in its own small flat space. p is in radii; z points at the player, y is up. The function `map(int ty, vec3 p)` returns a `vec4 h`: h.x distance, h.y material number, h.z and h.w two surface coordinates.
Materials: 0 only a bound, never a surface; 1 gilt; 2 feather of leaded glass; 3 an eye; 4 black iron (unused); 5 coals; 6 leaded wheel; 7 the great eye; 8 ember heart; 9 bright halo; 10 dark pane; 11 jewel; 12 the rival's glass body.
Meaning of the parameter a: warden its shield, diver how near its fall, boss its charge, perk which power / 3, player hurt. Openness: the boss 0 folded, 1 open, up to 1.6 every eye awake; for all others newness, 1 just lit to 0 fully there. The boss's colour carries state: green above .1 is how far its feathers burn, blue above .12 is a fresh wound.

## TOOLS
Global floats: `gA` (a), `gO` (openness), `gPh` (its own clock), `gB` (burnt or bared share).

**The seraph's joints**, the same for every step of a ray, so worked out once a ray by `void joints()` into globals. Globals: `mat2 jI, jIt, jC, jR, wA[3], wZ[3]`; `vec3 wP[3]`; `float jo, joc, joR, wS[3], wO[3]`.
Below, turn(x) is the matrix that `rot(x)` returns (defined next; `joints` may call `rot` if it is declared first).
- jo = min(gO, 1). joc = S(.25, .95, jo). joR = S(.2, .95, jo).
- jIt = turn((1 - joc)·.4). jI = turn(.22T). jC = turn(-.05T). jR = turn((1 - joR)·1.6 - .13T).
- For i = 0, 1, 2 with f = float(i):
  - oi = S(.107f, .107f + .786, jo); t = 1 - oi; fl = .06·sin(1.15T + .9f)·oi + .012·sin(2.1T + f)·t.
  - a = base + fl + gA·g1 + gB·g2·sin(3.1T + 2f), where for i = 0, 1, 2: base = mix(.02, .1, oi), mix(.05, 1.0, oi), mix(2.66, 2.08, oi); g1 = .22, .2, .12; g2 = -.05, .1, -.05.
  - z = mix(-.24, .12, oi).
  - wO[i] = oi. wS[i] = mix(start, end, oi)·(1 - .35gA) with start .46, .52, .46 and end .78, .8, .78 for i = 0, 1, 2.
  - wP[i] = mix(closed, (.3·sin(a + .3), .3·cos(a + .3), -.06f + (.12 if i is 1, else 0)), oi) with closed = (0, -.62, .72), (.03, -.4, .52), (0, .56, .62) for i = 0, 1, 2.
  - wA[i] = turn(-a). wZ[i] = turn(z).

**Functions**, all with these names:
- `mat2 rot(float a)`: the matrix that sends (x, y) to (x·cos a + y·sin a, y·cos a - x·sin a). In GLSL that is `mat2(c, -s, s, c)`.
- `float hash1(float x)`: fract(sin(12.989x)·43758.5453).
- `float cover(float h, float px)`: S(-px, px, h).
- `void take(inout vec4 h, vec4 b)`: replace h by b only if b.x < h.x.
- Box distance, wanted several times: box2(q) for a vec2 q = length(max(q, 0)) + min(max(q.x, q.y), 0). Make it a function.
- `float torus(vec3 p, float R, float r)`: length(length(p.xy) - R, p.z) - r.
- `float band(vec3 p, float R, float w, float t)`: box2(|(length(p.xy) - R, p.z)| - (w, t)) - .012.
- `float cap(vec3 p, vec3 a, vec3 b, float r)`: distance to the segment from a to b, less r: with P = p - a, B = b - a: length(P - B·sat(P·B / B·B)) - r.
- `vec4 blade(vec3 p, float L, float W, float bow, float code)`, one long feather along y from the origin, bowed in z:
  p.z += bow·p.y². v = clamp(p.y/L, 0, .99). w = W·(.3 + .7·S(0, .3, v))·sqrt(max(1 - v⁷, 0)), where v⁷ is computed as v3·v3·v with v3 = v·v·v (this order of products, never pow: near the tip the square root magnifies the rounding). d = box2(|p.x| - w, max(p.y - L, -p.y)). Then distance = box2(d, |p.z| - .012 - .016(1 - v)). Return (distance, 2, p.x / max(w, .01), code + v).
- `vec4 fan(vec3 p, float L, float spread, float n, float W, float bow, float drop, float code)`, a wing of n feathers:
  p.y += .16. da = spread/(n - 1). i = clamp(floor(atan(p.x, p.y)/da + .5), 0, n - 1) (x first, so 0 is straight up). k = i/(n - 1). The xy pair = rot(-i·da)·pair. p.y -= .16. p.z += .05k + .012·mod(i, 2). Length = L·(1 - drop·k² - .05·mod(3i, 2)), and times (gB > 0 ? 1 - .7·gB·hash1(7.3i + code) : 1), written as a choice `? :`, not an if. Return blade(p, that length, W, bow, code + i).
- `vec2 petal(vec2 p, float n, out float id)`: a = atan(p.x, p.y)/TAU·n + .5 (x first); id = floor(a) (it may be negative; keep it so); a = (fract(a) - .5)·TAU/n; return length(p)·(sin a, cos a).
- `float bell(vec3 p, float R, float H)`: u = clamp(-p.y/H, 0, 1); k = 1 - min(3.6u, 1); r = R·(.6·sqrt(1 - k²) + .4u⁴); return max(|length(p.xz) - r| - .035, max(p.y, -p.y - H))·.62.
- `float heart(vec2 p)`: p.x = |p.x|. If p.x + p.y > 1 return length(p - (.25, .75)) - .3536. Otherwise a = p - (0, 1), b = p - .5·max(p.x + p.y, 0) (the scalar taken from both parts); return sqrt(min(a·a, b·b))·sign(p.x - p.y).
