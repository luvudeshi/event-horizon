# Spec: src/figures.js, page 3 of 6: the shapes of the gift, the rival and the seraph

Written by Claude Code from the first version of the game. Junie writes the module from this page. Page 1 has the notation and the tools, page 2 the start of `map`. These are the further branches of the same chain, in the order 6, 7, and a last plain `else`. "Add (d, m, u, w)" is `take(h, vec4(d, m, u, w))`.

## Kind 6, perk: a small gilded window with one sign of glass standing in it
The frame:
1. D = arch(p.x, p.y + .98, .76, 2.12, 1). Add (box2(|(D, p.z)| - (.06, .12)) - .015, 1, 0, 0).
2. q = |p - (0, -1.07, 0)| - (.93, .06, .18). Add (length(max(q, 0)) + min(max(q.x, max(q.y, q.z)), 0), 1, 0, 0).
3. Add (length(p - (0, 1.27, 0)) - .1, 1, 0, 0).
4. Add (max(-D, |p.z + .1| - .012), 10, D, 0).

Then one sign, chosen by gA:

**gA < .17, split: three flames.**
q = p - (0, -.62, .08). id = clamp(floor(atan(q.x, q.y)/.85 + .5), -1, 1). xy pair by rot(-.85·id). L = 1.18 if id is 0, else .88. v = clamp((q.y - .06)/L, 0, 1). q.x += .05·sin(4T - 6q.y + 2id)·v.
Add ((length(q.x, max(|q.y - .06 - .5L| - .5L, 0), q.z) - .56·sqrt(v)·(1 - v) - .004)·.6, 11, v, min(|q.x| + .004, .9)).

**else gA < .5, blast: a heart breaking open.**
1. pu = (.5 + .5·sin(5T))³ (as pow with exponent 3). z = .06·(4·|fract(2.7·p.y) - .5| - 1) (a zigzag crack).
2. q = p - (0, -.72, .06). q.x -= sign(p.x - z)·(.03 + .05pu) (p.x, not q.x).
3. d = heart(q.xy/1.02)·1.02. Then d = length(max(d + .16, 0), q.z) - .16.
4. an = atan(q.y - .52, |q.x| - .1).
5. Add (max(d, .02 - |p.x - z|)·.85, 11, hash1(floor(1.3an) + 9·sign(q.x)), 1 + min(|fract(1.3an) - .5|·length(q.xy - (0, .52))·.75, .9)).
6. Add (length((p - (0, -.16, 0))·(1.6, .62, 3)) - .3, 9, 0, 1).
7. e = petal(p.xy - (0, -.16), 9, id). L = .72 + .16pu + .07·mod(id, 2). Add (max(|e.x| - .07·sat((L - e.y)·4), max(|p.z - .04| - .02, max(.5 - e.y, e.y - L)))·.8, 9, 1, 0).

**else gA < .84, echo: a bell inside a bell.**
1. sw = .13·sin(3T). q = p - (0, .66, .1). xy pair by rot(sw).
2. d = bell(q, .5, .88). u = -q.y/.88. rb = |fract(atan(q.z, q.x)·.955) - .5|·.5.
3. Add (d, 1 if u > .9 or p.y > .62, else 11, .1, 2 + min(|u - .5|, rb)).
4. Add (torus(q - (0, .05, 0), .07, .028), 1, 0, 0).
5. q.y += .66. q.z -= .04. xy pair by rot(-2.2sw). u = -q.y/.62. Add (bell(q, .33, .62), 1 if u > .86, else 11, .9, 2.5).
6. Add (length(q - (0, -.68, 0)) - .075, 1, 0, 0).

**else, lens: an eye-shaped jewel.**
q = p - (0, -.08, .12). d = length(q.x, |q.y| + .4) - .78. Then d = length(max(d + .2, 0), q.z) - .2. Add (d, 11, length(q.xy), 3).

## Kind 7, player: a small archer of glass, wings up, bow bent
1. q = p. q.x *= .76. xy pair by rot(.3·gA·sin(23T)).
2. v = clamp((q.y + 1.02)/1.5, 0, 1). g = .6·v^.8·sqrt(1 - v). Add ((length(q.x, max(|q.y + .27| - .75, 0), 1.1·q.z) - g - .01)·.7, 12, q.x/(g + .05), v).
3. Add (length(q - (0, .56, .08)) - .15, 1, 0, 0).
4. Add (torus(q - (0, .6, -.02), .33, .045), 9, 0, 0).
5. Add (max(torus(q - (0, .34, .36), .86, .06), q.y + .12), 1, 0, 0).
6. s = |q - (0, -.16, .5)|. Add ((((s.x + .001)^.6 + (s.y + .001)^.6)^1.667 + s.z - .3)·.35, 9, 0, 0).
7. q.x = |q.x|. w = q - (.1, .1, -.1). xy pair by rot(-.98 - .1·sin(2.6T) + .6gA). xz pair by rot(.15).
8. take(h, fan(w, 1.42, .74, 6, .115, .12, .52, 0)). take(h, fan(w - (0, 0, .055), .72, .7, 5, .105, .16, .35, 10)).

## Every other number (5, boss): the seraph, ring upon ring of wings and eyes closed over one central eye
It uses the joints of page 1. Each part is measured only near where it can be; elsewhere a safe lower bound is kept in gb. The bounds shape how the ray steps, so they are part of the picture. Before step 1 copy the three globals into local floats, `float o = jo, oc = joc, oR = joR;`, and use only the locals in this branch (jo, joc and joR below mean them).

1. Add (length(p - (0, 0, -.02)) - .3, 7, 0, 0). R3 = length(p). gb = 1000.
2. **The inner ring.** If R3 < .5: q = p; yz pair = jIt·pair; then xy pair = jI·pair; add (band(q, .36, .022, .05), 1, 0, 0); e = petal(q.xy, 12, id); add (length(e.x, e.y - .365, q.z - .01) - .062, 3, .6, id). Otherwise gb = R3 - .43.
3. **The crown of small feathers.** If R3 > .23 and R3 < .98: q = p; xy pair = jC·pair; e = petal(q.xy, 18, id); w = (e.x, e.y - .31, q.z - .08); yz pair of w by rot(-A) with A = mix(2.75, .42 + .1·sin(1.3T + 1.9id) - .45gA, joc) (the minus is outside the whole mix); take(h, blade(w, (.42 + .1·mod(id, 2))·mix(.72, 1, joc), .052, .35, 100 + id)). Otherwise gb = min(gb, .3 - R3 if R3 < .3, else R3 - .92).
4. **The outer ring**, which widens like an iris. Rr = mix(.3, .8, joR). es = mix(.03, .088, joR). If R3 > Rr - .18 and R3 < Rr + .2: q = p; xy pair = jR·pair; s = mix(.4, 1, joR); add (band(q, Rr, .03s, .05s), 1, 0, 0); e = petal(q.xy, 20, id); add (length(e.x, e.y - Rr - .005, q.z - .01) - es, 3, .6, id + 30). Otherwise gb = min(gb, Rr - .09 - R3 if R3 < Rr, else R3 - Rr - .1).
5. **The six great wings.** If R3 < .22: gb = min(gb, .29 - R3). Otherwise q = p, q.x = |q.x|, q.z += .12, pa = atan(q.x, q.y), and the wedge i0 = 2 if pa > 1.95, 1 if pa > .93, else 0. For i = 0, 1, 2 (f = float(i)):
   - When jo >= 1 and i is not i0, `continue` if either |i - i0| > 1 or |pa - edge| > .22, where edge = 1.95 if the larger of i and i0 is 2, else .93. Write this as a single `if (all of it joined with && and ||) continue;`, comparing the ints as ints, with edge as a `? :` inside the condition, not as nested ifs.
   - oi = wO[i], t = 1 - oi, sp = wS[i]. w = q - wP[i]; xy pair = wA[i]·pair; then xz pair = wZ[i]·pair.
   - ww = w·w. dr = mix(-.34 if i is 2 else .42, .4, oi). bw = mix(.14, .05, oi) - .3gA. oa = atan(w.x, w.y); then oa = max(-oa, oa - sp).
   - lb = max(first, second): first = length(w.xy)·sin(min(oa, 1.57)) - .12 if oa > 0, else -1; second = (|w.z + bw·w.y²| - .17)·.7.
   - If lb > .07: gb = min(gb, lb) and `continue`.
   - If ww > .3 or t > 0: take(h, fan(w, mix(1.12 if i is 2 else 1.5, 1.62 / 1.5 / 1.3 for i = 1 / 0 / 2, oi), sp, 9, .088, bw, dr, 200 + 20f)).
   - If ww < .95: take(h, fan(w - (0, 0, .06), .8, .95sp, 7, .085, bw + .05, .3·sign(dr), 210 + 20f)).
6. gb = max(gb, .06). If gb < h.x: h = (gb, 0, 0, 0). Material 0 marks a bound.
