# Spec: src/figures.js, page 8: the seraph's second form

Written by Claude Code. Junie writes the constant `EYE` (GLSL text, between MAP and THING) from this page. Notation of page 1. The names below are the names in the code.

Nothing is marched here: the picture is large, so everything is met in closed form. Three broken rings are flat bands in tilted planes, the eye is a true ball, the wings are leaded glass on planes behind it. Colours returned in a vec4 are already multiplied by its fourth part, the cover.

## vec3 gild(vec3 N, vec3 rd, vec3 Lh)
R0 = reflect(rd, N). dl = sat(.6·N·Lh + .4). key = sat(R0·normalize((-.35, .75, .55)))^14. hot = sat(R0·Lh)^6. env = n3(3R0 + 2). fr = 1 - sat(-N·rd).
Return [1, .43, .09]·(.03 + .3dl² + .55·env²·sat(.7·R0.y + .35) + 1.4hot) + [1, .78, .46]·(1.4key + .3fr³).

## vec4 burning(vec2 w, float th, float n, float da, float L, float drop, float code, float px, float a, inout vec3 fire)
One wing of n long feathers; th is the angle from the first one, da the angle between two.
1. r = length(w). s = th/da. i = clamp(floor(s + .5), 0, n - 1). k = i/(n - 1). x = sin(th - i·da)·r. h = hash1(7.3i + code).
2. Li = L·(1 - drop·k²)·(.82 + .18h)·(1 + .03·sin(2.1T + 1.7i + code)). v = r/Li.
3. wd = min(.075·S(-.1, .45, v) + .012, .52·da·r); wd *= sqrt(max(1 - min(v, 1)^5, 0)). e = wd - |x|. If v < .06 or v > 1.55 or e < -.13 return 0.
4. lick = 0 if v < .55, else .62·n3((8x + 3.1code + i, 3.4r - 2.7T, .8T + code)) + .38·n3((21x + i, 8r - 5.6T, code)).
5. Fire stands on the outer half and on every edge: out1 = S(.13, -.03, -e)·S(-.34, -.04, th)·S(da·(n + 1.4), da·(n - 1), th). fl = sat((lick - .3 - .75·max(v - .95, 0) - .8·S(1, .62, v))·3.2)·out1·S(1.55, 1.1, v). fire += mix(mix([.9, .04, .005], [1, .26, .03], sat(2fl)), [1, .66, .2], sat(2.2fl - 1.1))·fl·(1.1 + .8a).
6. If v > 1 or e < -px return 0. al = S(-px, px, e). au = sat(|x|/max(wd, .004)). fine = S(.03, .008, px).
7. s1 = 7v + h - .5au. ce = floor(s1). f = |fract(s1) - .5|. hs = h3((ce + .5·step(0, x), i + code, 5)). ld = S(0, .012 + px, e)·S(.5, .43, f)·S(0, .004 + px, |x| - .003).
8. g = [.7, 0, .03] if hs < .36, [.24, .01, .62] if hs < .66, else [.03, .07, 1]. g = mix(g, [.95, .02, .015], S(.62, .84, v + .16hs)). g = mix(g, [1, .26, .02], S(.9, 1.05, v + .06hs)).
9. heatV = n3((4v - 1.1T, 9x, i + code)). c = g·(.14 + .8·hs·heatV + 1.1·heatV²)·mix(.06, 1, ld)·(1 + .8a).
10. The tips are being eaten, a line of embers, then char: ch = v - .8 - .22h + .3·(n3((14x, 9v - .4T, i + code)) - .5). c *= 1 - .95·S(-.01, .05, ch). c += [1, .33, .04]·e^(-900ch²)·2.4. c += [1, .2, .02]·S(0, .05, ch)·(1 - |2lick - 1|)^9·.8.
11. An open eye in every feather: o1 = (x, (v - .6)·Li). ed = length(o1·(1.3, 1)). lid = .062 - 1.15|o1.x| - 5·o1.y². If lid > -px: ey = mix([1, .55, .12], [.9, .04, .01], S(.016, .05, ed))·1.5; ey *= S(.017, .025 + px, ed)·(1 - .9·S(.045, .062, ed)); c = mix(c, ey·(1 + a), S(-px, px, lid)); c *= 1 - .85·S(.01 + px, .002, |lid - .004|).
12. c += [1, .5, .14]·S(.006 + px, 0, |x|)·.1·fine. Return (c, 1)·al.

## vec4 arcs(vec2 u, vec3 N, vec3 tr3, vec3 rd, vec3 Lh, float R, float w, float n, float gap, float code, float px, float a)
One broken ring, radius R, half width w, n arcs. u is the place in its plane, N its normal, tr3 the direction outward.
1. r = length(u). e0 = w - |r - R|. If e0 < -px return 0.
2. an = atan(u.y, u.x)/TAU·n. id = floor(an). f = fract(an). h = hash1(id + code). Every arc has lost a different share, and its ends are torn: cut = min(f, 1 - f)·TAU/n·R - gap·(.05 + .3h) - .035·|2·fract(17r + h) - 1|·min(8gap, 1). e = min(e0, cut). If e < -px return 0. al = S(-px, px, e).
3. cells = floor(TAU·R/(2.1w)). p = atan(u.y, u.x)/TAU·cells. ci = floor(p). x = (fract(p) - .5)·TAU/cells·r. y = r - R. hc = hash1(ci + 3code).
4. rim = S(0, .004 + px, .3w - e). post = S(.012 + px, .006, ||x| - .5·TAU/cells·r|). bev = (|r - R|/w - .82)·5. g = gild(normalize(N + tr3·sign(y)·clamp(bev, -.8, .8)·.8), rd, Lh).
5. gl = [.9, .01, .02] if hc < .3, [.2, .01, .5] if hc < .55, else [.35, 0, .03]. c = gl·(.15 + n3((14x + ci, 14y, code + .6T)))·(.5 + .6a).
6. Plain cells carry a lozenge of lead with a hot heart: loz = 1 - |x|/(.9w) - |y|/(.62w). c = c·mix(.35, 1.5, S(0, .3, loz))·S(0, .05 + px/w, |loz|) + [1, .3, .04]·.5·S(.72, .95, loz).
7. Eyes stand in the others: hx = x/(.98w). el = .66w·(1 - hx²) - |y|. ed = length(x, y). ey = mix([1, .6, .16], [1, .05, .01], S(.18w, .5w, ed))·(1.2 + a). ey *= S(.17w, .17w + .006 + px, ed)·(1 - .95·S(.46w, .56w, ed)). ey += [1, .5, .25]·.16·S(.56w, .7w, ed). op = step(.3, hc). c = mix(c, ey, op·S(-px, px, el)). c = mix(c, min(g, .9), op·S(.009 + px, .004, |el + .006|)).
8. c = mix(c, [.006, .006, .006], post·(1 - rim)). c = mix(c, g, rim). Torn ends glow: c += [1, .2, .02]·e^(-38·max(cut, 0))·1.7·min(6gap, 1). Return (c, 1)·al.

## vec4 ball(vec3 ro, vec3 rd, float t, float Re, vec3 Lh, float px, float a, float hurt, float eat)
The bare eye: ruby glass in lead under a clear dome; its pupil is a small black hole. t is where the ray meets it. eat 0..1: how much of it the pupil has eaten.
1. p = ro + rd·t. N = p/Re. It looks at the player and never quite holds still: tk = floor(1.7T), jit = ((hash1(tk), hash1(tk + 9)) - .5)·.09·(1 - a), look = normalize((jit, 1)). ct = N·look.
2. The iris lies deep, so it slides as the eye turns: in1 = refract(rd, N, .72). ti = (.5Re - p·look)/min(in1·look, -.05). q = p + in1·max(ti, 0). ex = normalize(cross((0, 1, 0), look)). w = (q·ex, q·cross(look, ex))/(.7Re). r = length(w). an = atan(w.y, w.x). pp = 1.3px/Re.
3. pu = .32 + .1a + .012·sin(2.3T) + .95eat. z = sat((r - pu)/max(1 - pu, .02)).
4. Three rows of panes that lean like a whirlpool: row = 0 if z < .2, 1 if z < .55, else 2. cnt = 18, 24, 36. sw = an/TAU·cnt + (row - 1)·.5 + 1.1z·(1 if row < 1.5, else -.4) + (.1 if row < .5, else -.05)·T. ci = floor(sw). fx = |fract(sw) - .5|. hc = hash1(mod(ci, cnt) + 40row). edge = min((.5 - fx)·TAU/cnt·r, min(min(|z - .2|, |z - .55|), 1 - z)·(1 - pu)). ld = S(.008, .016 + pp, edge).
5. flow = n3((5·cos an, 5·sin an, 3z - T·(.7 + 1.8a))). fil = n3((24·cos(an + .3z), 24·sin(an + .3z), 2.5z + .3T)).
6. g = mix([1, .5, .1], [1, .2, .02], hc) in row 0; mix([1, .015, .02], [1, .09, .015], hc²) in row 1; mix([.55, 0, .04], [.95, .01, .02], hc) in row 2.
7. lit = .07 + 2.1·flow³·(1.6 - .8z) + 1.5·fil³ + 1.2·e^(-8z). hd = hash1(ci + 7). tilt = .55 + .9·sat(.5 + 5·(hd - .5)·(fract(sw) - .5) + .5·(hc - .5)). c = g·lit·tilt·(.45 + .8hc)·mix(.04, 1, ld)·(1 + 1.5a)·S(1.08, .72, r). c *= S(1.02, .95, r).
8. Around it black glass with veins of fire: ve = |2·n3(7N + 1.3·n3(5N + 3)) - 1|. dark = [.02, .002, .004] + [1, .1, .012]·(1 - min(1, 1.9ve))^5·(1.1 + 1.5a)·(.3 + 1.2flow). c = mix(c, dark·sat(.4 + ct), S(1, 1.03, r)). A gilt ring: c += gild(normalize(N + .6·normalize((w, 0) + 1e-4)·clamp(14(r - 1.02), -1, 1)), rd, Lh)·S(.045, .03, |r - 1.02|).
9. The pupil: c *= S(pu - .5pp, pu + .02 + pp, r). pr = (r - pu - .012)/(.011 + .6pp). c += [1, .82, .5]·e^(-pr²)·(1.9 + 2a).
10. The clear dome shows one church window: R0 = reflect(rd, N). fr = (1 - sat(-N·rd))^4. win = (R0.x + .42, R0.y - .58). W = arch(win.x, win.y + .2, .13, .42, .2). c += [1, .82, .62]·S(0, .03, W)·S(.006, .016, |win.x|)·S(.006, .016, |win.y|)·.5·step(0, R0.z + .3). c += [1, .3, .08]·.7fr. c = c·(1 + hurt) + [1, .55, .35]·hurt·(.12 + .8fr). Return (c, 1).

## void under(inout vec4 s, vec4 b)
s += b·(1 - s.a).

## vec4 eyeForm(vec3 ro, vec3 rd, vec3 Lh, float px, float a, float form, float hurt, inout vec3 add)
form 0..1: how far it has broken out of its wheel. s = 0, a vec4 filled from front to back.
1. o = S(0, 1, form). Re = mix(.3, .5, o). If |rd.z| < .12: rd.z = -.12 if rd.z < 0, else .12. b = ro·rd. dd = ro·ro - b². g = Re² - dd. te = -b - sqrt(g) if g > 0, else 1000.
2. The rings, i = 0, 1, 2 (f = float(i)), each kept with its t in arrays `float tq[3]; vec4 cq[3];`: R = mix(.62, .66, o), mix(.76, .85, o), mix(.88, 1.06, o). w = .058, .085, .072. al = 2.1f + (-.31 if i is 1, else .23)·T. ti = (.62, .42, .3)·o·(1 + .12·sin(.7T + 2f)). N = (sin ti·cos al, sin ti·sin al, cos ti). dn = rd·N. t = -(ro·N)/(-.05 if |dn| < .05, else dn). p = ro + rd·t. tq = t, cq = 0. If |length(p) - R| > w + px `continue`. ax = normalize(cross(N, (.2, 1, .1))). ay = cross(N, ax). turn = (-.38 if i is 1, else .27 + .05f)·T·(1 + .6a). u = rot(turn)·(p·ax, p·ay). cq = arcs(u, N, normalize(p), rd, Lh, R, w, (2, 3, 5), o, 11f + 1, px/max(|dn|, .3), a). cq.rgb *= mix(1, .55, S(.1, -.6, p.z)).
3. under(s, cq[i]) for every i with tq[i] < te. If s.a > .98 return s.
4. If g > 0: under(s, ball(ro, rd, te, Re, Lh, px, a, hurt, 0)·S(0, 3px, sqrt(g))); if s.a > .98 return s.
5. under(s, cq[i]) for every i with tq[i] >= te. fire = [0, 0, 0].
6. A crown of short flames of glass between eye and rings: p = ro + rd·((-.12 - ro.z)/rd.z), r = length(p.xy). If .3 < r < 1.05: e = petal(rot(-.06T)·p.xy, 24, id). L = (.72 + .16·mod(id, 2) + .05·sin(3T + 2id))·mix(.75, 1, o). v = (e.y - .4)/(L - .4). w = .055·sqrt(sat(1 - v))·S(-.3, .4, v). ed = w - |e.x + .015·sin(9v - 5T + id)|. c = mix([1, .42, .06], [.8, .01, .02], sat(1.3v))·(.1 + n3((5·e.x, 6v - 2T, id)))·S(0, .014 + px, ed)·(1 + a). under(s, (c + .02, 1)·S(-px, px, ed)·step(v, 1)).
7. If dd > 4.41 return s.
8. The six wings. open = .25 + .75o. For row = 0, 1 (short feathers in front, long behind): if s.a > .98 break. p = ro + rd·(((-.2 if row is 0, else -.32) - ro.z)/rd.z). q = (|p.x|, p.y). If length(q) < .35 continue. For i = 0, 1, 2: flap = .07·sin(1.3T + .8f) - .16a·(f - 1). st = (.08, 1.12, 2.12)·open + flap. n = 9 if i is 1, else 7. da = (.105 if i is 1, else .1)·open. w = rot(-st)·(q - .16·(sin(st + .3), cos(st + .3))). th = atan(w.x, w.y) + .16·w·w - .1. If th < -.36 or th > (n + 2)·da continue. L = (1.12, 1.95, 1.45)·mix(.8, 1, o). Row 0: under(s, burning(w, th, n - 2, 1.25da, .62L, .2, 40 + 13f, px, a, fire)). Row 1: under(s, burning(w, th, n, da, L, .34, 3 + 13f, px, a, fire)).
9. x = sqrt(max(dd, 0)). n1 = n3((2.2·(ro.xy - rd.xy·b) + (0, -1.3T), .5T)). add += fire·(1 - .8·s.a) + [1, .09, .015]·e^(-2.2·max(x - .5, 0))·(.025 + .3·n1²)·(1 + 1.2a + 3hurt)·(1 - s.a). The moment it breaks out: add += [1, .56, .2]·e^(-9form - 4.2·max(x - .5, 0))·1.5. Return s.
