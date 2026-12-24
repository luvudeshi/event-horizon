# Spec: src/figures.js, page 4 of 6: how a ray meets a thing

Written by Claude Code from the first version of the game. Junie writes the module from this page. Page 1 has the notation and the tools.

THING holds two GLSL functions: `eyeball` and `thing`. `thing` runs over pages 4, 5 and 6, in that order.

## vec3 eyeball(vec3 n, vec3 look, vec3 iris, float px, float wide)
a = acos(clamp(n·look, -1, 1)). s = 3px + .05.
1. c = [.9, .66, .42]·(.2 + .35·n.y + .45·max(n.z, 0)).
2. c = mix(c, back, S(.8, 1.5, a)), back = iris·.45 when iris.g > iris.r, else [.6, .05, .02].
3. c = mix(c, iris·(1.4 - 1.1·|a - .55|), S(.86 + s, .86 - s, a)).
4. c *= 1 - .9·S(.12 + s, .02, |a - .86|).
5. Return mix(c, black, S(wide + s, wide - s, a)).

## void thing(int k, vec3 m, vec3 d, float px, float ghost, inout vec3 c, inout float tr)
k: which thing. m: a point of the ray relative to the thing's centre, in radii; the ray passes nearest the centre there. d: unit direction of the ray. px: size of a pixel in radii. ghost 0..1: this is the second, squeezed image, which melts into a calm tint of the thing's own glass, a reflection and never a target. c: light gathered so far. tr: how much of what lies behind still shows.

### Setting up
- C = OC[k], A = OA[k], ty = int(A.x + .5), P = OP[k].xyz, size = OP[k].w, Q = OQ[k], L = -normalize(P) (toward the hole), col = C.rgb^1.8 by component, V = -d. body = black, add = black. fl = C.w. a = A.y. x = length(m). al = 0. halo = .6.
- gk = S(1.2, .2, x)·(fl if fl > 0, else 1)·max(tr, .4). gt = 1 - .6gk. gc = c·gt + mix(grey(col), col, .7)·.2·gk, grey(col) = all three col·(.3, .5, .2). Then gt *= tr. If ghost > .995: c = gc, tr = gt, return.
- reach = S(A.z, .6·A.z, x). vis = max(tr, .55) (the tr that came in).
- gPh = T + P·(.31, .17, .23). gA = a. gO = A.w. gB = 1 - a for kind 2; sat((C.g - .1)·2) for kind 5 (the raw C.g); otherwise 0.
- hurt = sat((C.b - .12)·1.2) for kind 5 (raw C.b), a for kind 7, otherwise 0. kin = 0 for kind 5, else gO.
- For kind 5 call joints(). light = [1, .72, .42]·(.7 + .5·Heat), a variable that is changed later.

Then a chain: **(I)** if ty < 8 and fl <= 0, the living thing: the rest of this page, page 5, and the glows of page 6. **(II)** else if ty is 8, the bolt (page 6). After the chain **(III)**, if fl > 0, the breaking apart (page 6). Last **(IV)**, the finish (page 6).

### The living thing: its frame
The local frame has columns xx, yy, zz; zz points to the player, the falling and flung ones stand along their own path.
- Kind 4: yy = -Q, xx = normalize(cross(yy, V)), zz = cross(xx, yy).
- Kind 3: zz = normalize(.62Q + .8V), xx = normalize(cross((0, 1, 0), zz)), yy = cross(zz, xx).
- Others: zz = Q, xx = normalize(cross((0, 1, 0), zz)), yy = cross(zz, xx).

M is the matrix that takes a world vector v to (xx·v, yy·v, zz·v), that is transpose(mat3(xx, yy, zz)). ro = M m, rd = M d, Lh = M L.
The radius that bounds it, Rb: kind 5 1.85, 4 1.95, 6 1.42, 7 1.75, 0 1.18, 3 1.3, others 1.5.
b = ro·rd. q = Rb² - ro·ro + b². Everything from here to the end of page 5 happens only if q > 0; the glows of page 6 happen either way.

### The march
1. q = sqrt(q). t = max(-b - q, (M(E - P)/size - ro)·rd + .02) (never behind the camera). Order of rounding: first M times (E - P), then that divided by size, then minus ro. tm = q - b. best = 1000. bt = t. hb = (1000, 0, 0, 0). h is a vec4.
2. e, how near counts as touching: kind 5: px + .004 + .005gA; others .4px + .002.
3. n, the most steps, an int: kind 5: 25 if gO < 1, else 20 if gA > .02, else 19. Others: int(mix(36, 18, S(.012, .045, px))).
4. If kind 5 and gO >= 1 and |rd.z| > .2: t = max(t, (.5 + .45gA - ro.z)/rd.z), and if also rd.z < 0: tm = min(tm, (-.62 - ro.z)/rd.z).
5. seraph = (ty is 5). t2 = 1 - S(.214, 1, gO). up = .36 + .5t2. wide = .24gA + .1t2.
6. If seraph and gO >= 1, straight at the great eye there is nothing in the way: r2 = ro + (0, 0, .02), b2 = r2·rd, g = b2² - r2·r2 + .09; if g > .03 and -b2 - sqrt(g) > t: n = 1 and t = -b2 - sqrt(g).
7. For i = 0 .. n-1:
   - If seraph: z = ro + rd·t, f = z.z - up - wide·(z.x² + z.y²), the bracket written as the GLSL `dot(z.xy, z.xy)` so it rounds alike. If f > .06: t += .8f; if t > tm break; continue. (This uses up a step without calling map.)
   - h = map(ty, ro + rd·t).
   - If h.x < best and h.y > 0: best = h.x, bt = t, hb = h.
   - If (h.x < e and h.y > 0) or t > tm: break.
   - t += max(h.x·factor, e). Factor: .72 for every kind but 5. For kind 5: .85 if gO < 1; else mix(1.05, near, min(2gA, 1)) with near = 1 if length(ro.xy + rd.xy·t) < .95 (the t before this step), else .74.
8. al = 1 - S(e, e + 1.1px, best).

### The surface, only if al > .003
p = ro + rd·bt, h = hb.
- ee = .004 + .35px. n1 = normalize(cross(rd, (0, 1, .02))), n2 = cross(n1, rd).
- The normal N: for material 7 (h.y between 6.5 and 7.5) normalize(p + (0, 0, .02)). Otherwise a visible surface faces the ray and its distance has slope 1, so two slopes give the whole normal: gg = clamp((map(ty, p + n1·ee).x - h.x, map(ty, p + n2·ee).x - h.x)/ee, -1, 1); N = normalize(n1·gg.x + n2·gg.y - rd·sqrt(max(1 - gg·gg, .0004))).
- nv = sat(-N·rd). fr = (1 - nv)³. dl = sat(.6·N·Lh + .4). thru = .5 + .5·rd·Lh. R0 = reflect(rd, N). mt = int(h.y + .5).
- key = sat(R0·normalize((-.35, .75, .55)))^14. hot = sat(R0·Lh)^9. env = n3(3R0 + 2).
- Kind 0 only: light *= 1.9.
- gilt = [1, .47, .1]·(.015 + .3·dl²·light + .55·env²·sat(.7·R0.y + .35) + 1.9·hot·light) + [1, .8, .5]·(1.5key + .3fr). (light is a colour, so the bracket is one too.)
- Kind 0 only, far off its gilt takes the colour of its glass: rin = (mt is 1 and length(p) < .86). far = .95·S(.014, .026, px) if rin, else .62·S(.022, .045, px). gilt = gilt·(1 - far)·(1 - .5far) + ((col·(.8 if rin, else 1.5) + .03)·(.3 + .9dl) + [1, .8, .5]·key·.5)·far.

Page 5 now sets body from the material.

### After the material (still only if al > .003)
1. Kind 4: body *= .97·S(1, .93, a) + .03.
2. body = body·(1 + hurt) + [1, (.24 for kind 5, else .05), .03]·hurt·(.1 + (.15 for kind 5, else 1.6)·fr).
3. Kind 5 with gO < 1, light showing through the folded glass: in1 = e^(-15·(p.x² + p.y²))·(1 - gO)·(.3 + 1.6a)·(.5 + .5thru); body += (3.2·body + [1, .42, .1]·(body·[1, .6, .4])·1.6)·in1.
4. If kin > 0, lit from the middle outward: fr1 = .3 + 1.5(1 - kin), q1 = length(p) - fr1; body = body·S(.12, -.18, q1) + [1, .6, .2]·1.7·e^(-110·q1²)·kin.

### The lead line (outside the al > .003 test, still inside q > 0)
If al < 1: ol = S((.045 for kind 5, else .13) + 2px, .01, best)·(1 - al)·(.25 for kind 3, else .8). c *= 1 - ol·vis. tr *= 1 - .9ol.
