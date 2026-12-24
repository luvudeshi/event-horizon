# Spec: src/cards.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The words in the middle of the picture: act names, the choice, and short calls, one message at a time. An act name is cut from glass and unfolds like the leaf of a book. Also the small helpers every screen shares.
Imports: `panes, measure` from './font.js'; `projectFast` from './lines.js'; `nrm, sub, dot, cross, len, clamp` from './physics.js'.
Exports: `mix, mix3, s01, soft, hash, look, sun, PANE, calm, touch, $, wide, fold, seat, tell, warmth, TONE, Cards, cards`.
Must import cleanly in Node, where `document`, `matchMedia` and `innerWidth` do not exist. Numbers to 1e-9; the calls to G.pane and hud.say in exactly the order and with exactly the arguments given.

## 1. Shared helpers
- `mix(a, b, k)` = a + (b − a)·k. `mix3(a, b, k)`: the same for three-element arrays.
- `s01(a, b, t)`: t' = clamp((t − a)/(b − a), 0, 1), result t'²(3 − 2t'). It is also called with a > b, which must simply work through the same formula. `soft(a, b, t)`: same t', result t'³·(t'·(t'·6 − 15) + 10).
- `hash(n)`: x = sin(n·127.1 + 11.7)·43758.5453; x − floor(x).
- `look(E, at, asp, focal)`: F = nrm(at − E), S = nrm(F × [0,1,0]), U = S × F; returns `{ E, F, S, U, R: len(E), aspect: asp, focal }`.
- `sun(cam, p = [0,0,0])`: d = nrm(p − cam.E), z = max(.1, d·F); returns [.5 + d·S / z·focal / aspect / 2, .5 + d·U / z·focal / 2].
- `PANE`: ruby [1,.05,.05], cobalt [.05,.2,1], amber [1,.56,.12], emerald [.02,.8,.36], violet [.42,.12,.95].
- `calm(v)`: at import ask `globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')` once and keep the object; a module variable `forced` starts null. When v is not undefined, forced = v. Return forced if it is neither null nor undefined, else whether the kept object now `matches` (false when there is none).
- `touch()`: at import ask matchMedia for '(hover: none) and (pointer: coarse)' the same way; true when it matches now, else false.
- `$(q)`: `globalThis.document?.querySelector(q)`, or null.
- `wide(s, h)`: the width of s at x-height h: measure(s, 1) · h. measure(s, 1) is remembered per s in a Map; when the Map holds more than 300 entries it is cleared before adding.
- `fold(s, h, max)`: break a line into as few lines as fit. Results are remembered under s + '|' + round(max/h) and the remembered array itself is returned; clear when more than 200 are held, before adding.
  n = ceil(wide(s, h)/max); aim = wide(s, h)/n; r = [], cur = ''. For each word of s.split(' '): next = cur + ' ' + word if cur is not empty, else word. If cur is not empty and (wide(next, h) > max, or (r.length < n − 1 and wide(next, h) > aim·1.06)): push cur to r, cur = word. Otherwise cur = next. At the end push cur, remember, return r.
- `seat(el, x, y, w, h)`: lay a real, transparent HTML control exactly under something drawn, in screen units of the whole window (x its middle, y its bottom, w half its width, h its height). Nothing if el is missing. H = innerHeight/2. k = [innerWidth/2 + (x − w)·H, H − (y + h)·H, w·2·H, h·H], each rounded. s = k joined with commas. If el._seat === s return; else el._seat = s and set el.style.left, top, width, height to these numbers + 'px'.
- `tell(head, sub = '')`: words for people who listen. The elements `#card h2` and `#card p` (found with $ each time, in that order): set textContent to head and sub, each only if the element exists and its text differs.
- `warmth(el)`: true when el exists and matches ':hover' or ':focus-visible'; false on any error.

## 2. Tables
- `TONE` (exported): gold '#ffe3ad', bone '#f4e8d2', ruby '#ffa898', cobalt '#c4d3ff', violet '#dcc0ff'.
- GLASS, pairs of colours [c0, c1] by tint: 0 [1.15,.74,.26],[.12,.3,1.5]; 1 [.2,1.05,.5],[.62,.22,1.5]; 2 [1.3,.07,.06],[1.2,.5,.12]; 3 (the choice) [1.15,.74,.26],[.12,.3,1.5]; 4 [1.25,.72,.2],[1.2,1,.6]; 5 [.2,.42,1.5],[.7,.85,1.5]. (4 and 5: the two seats of a duel.)
- HUE, foot colour and head colour of a call: gold [1.2,.62,.16, 1.3,1.05,.62]; bone [1.05,.9,.7, 1.2,1.1,.95]; ruby [1.3,.06,.05, 1.4,.5,.3]; cobalt [.16,.36,1.5, .7,.85,1.5]; violet [.6,.2,1.5, 1,.7,1.5].
- OPEN .55, SHUT .28 (seconds), M 32 strips, X1 and Z1: two module-level Float32Array(M + 1). Keep them Float32Array, their rounding shows. LEAD = [0,0,0], one shared array.

## 3. Cut words
- glassy(s): remembered per s in a Map (never cleared). P = panes(s, { nib: .23, extra: .1, space: .8 }). For every pane p of P.panes add: p.mid = the middle between corners 0 and 2; p.lead = a copy of p's fields as they are then (so with mid) with q grown by .085. Returns P.
- Growing a quad q by e: for each corner i, a = unit vector from it to corner (i + 1) % 4, b = unit vector from it to corner (i + 3) % 4 (divide by 1 where the length is 0); the new corner = corner − (a + b)·e.
- spread(p, e): a copy of p's fields with q grown by e, remembered on the pane per e, so it is built once.

## 4. class Cards
`constructor()`: leaf null, word null, count 0, low null, veil 1, want 1, side .5, ground 0. (`next` is not set here.)
low: another baseline than the usual one. side: room kept for the side windows, set by others. ground 0..1: how bright it is behind a call, set by others.

- `put(o)`: word = null; leaf = `{ t: 0, out: -1, tint: 0, ...o }`; tell(o.name, o.sub || '').
- `act({ name, sub = '', act, wait = 0 })`: put({ name, sub, tint: act if it is neither null nor undefined, else count % 3 with count then raised by 1, t: −wait }). count is raised only when act is not given.
- `pick(name = 'Choose one', sub = 'Shoot the power you want.')`: put({ name, sub, tint: 3, small: 1 }).
- `call(text, { sub = '', tone = 'gold', life = 1.25, low } = {})`: if leaf and leaf.out < 0, this.clear(). word = `{ text, sub, tone, life, low, t: this.leaf ? -.12 : 0 }`. tell(text, sub). (clear does not remove the leaf, so t is −.12 whenever any leaf is still there.)
- `hush()`: this.clear(); if word: word.life = min(word.life, max(0, word.t) + .2).
- `clear()`: if leaf and leaf.out < 0, leaf.out = 0.
- `reset()`: leaf = word = null; count = 0; next = undefined; tell('', ''). low, veil, want, side, ground stay.
- `base(asp, o = null)`: the baseline: o.low if it is neither null nor undefined; else this.low if likewise; else −.6 when asp > 1.2, −.56 when asp > .7, −.36 otherwise.
- `span(asp, o)`: asp·2 − (.1 if this.base(asp, o) > .4, else this.side).
- `size(asp)`: for the leaf: W = glassy(leaf.name).width; min(.105 if leaf.small else .15, min(asp·1.72, asp·2 − side·.72, 2.6)/W).
- CALL size used below, for a text of width W: callSize = min(.1, min(asp·1.6, asp·2 − side·.8)/W).
- `width(s)`: glassy(s).width. `static warm(s)`: glassy(s), returns nothing. getter `busy`: true when there is a leaf or a word.
- `bright(asp, o)`: max(this.ground, .9 if this.base(asp, o) > 0, else 0).
- `room(cam, objs)`: b = word; want = 1; return if there is no word. asp = cam.aspect; W = callSize·width/2; y = base(asp, b). For each o of objs (or none): skip if o.f > 0 or projectFast(cam, o.p[0], o.p[1], o.p[2], at) is false (at: a module-level scratch pair). r = .8·o.r / max(2, len(o.p − cam.E))·cam.focal. If |at[0]| < W + r and at[1] > y − .16 − r and at[1] < y + .13 + r: want = .75 if b.tone is 'ruby', else .4.
- `box(asp)`: where the words stand now, [x, y, width, height]: o = word, else the leaf if leaf.out < 0, else return null. name = o.text || o.name; W = glassy(name).width; h = callSize if o.text, else this.size(asp); y = base(asp, o); top = y + h·1.5; foot = y − .17 if o.sub, else y − .04. Return [0, (top + foot)/2, max(W·h, o.sub ? min(this.span(asp, o), wide(o.sub, .036)) : 0) + .03, top − foot].
- `step(dt)`:
  1. veil += (want − veil)·(1 − e^(−14·dt)).
  2. Take a = leaf and b = word. If a: a.t += dt; if a.out >= 0: a.out += dt/SHUT, and if it is now >= 1: leaf = null, and if this.next is not undefined: low = next, next = undefined.
  3. If b: b.t += dt; if b.t > b.life, word = null.

### strike(G, b, asp): a call, the same cut glass, struck once and gone
P = glassy(b.text), W its width, q = calm(). i = s01(0, .13, b.t). vis = i·(1 − s01(b.life − .2, b.life, b.t))·veil. h = callSize·(1 if q, else 1 + .2·(1 − i)²). y0 = base(asp, b) − .02. c = HUE[b.tone], or HUE.gold if unknown. hit = 0 if q, else 1.3·e^(−b.t·7). place(x, y) = [(x − W/2)·h, y0 + y·h].
1. dark = vis·(.1 + .16·bright(asp, b)). For e of .9, .62, .4, .22, for every pane p: G.pane(spread(p, e), place, LEAD, dark, { flat: true }).
2. For every pane: G.pane(p.lead, place, LEAD, vis·.85, { flat: true }).
3. For every pane: v = clamp(p.mid[1]/1.5, 0, 1); l = 1.5 + hit + .06·sin(b.t·5 + p.n); G.pane(p, place, [mix(c[0], c[3], v)·l, mix(c[1], c[4], v)·l, mix(c[2], c[5], v)·l], vis, { flat: true }).

### glass(G, asp = G.aspect)
1. If word and word.t > 0: this.strike(G, word, asp).
2. a = leaf; return if there is none or a.t < 0. P = glassy(a.name), h = size(asp), W = P.width, quiet = calm(), t = a.t, out = max(0, a.out), [c0, c1] = GLASS[a.tint], or GLASS[0] if unknown.
3. vis = quiet ? s01(0, .2, t)·(1 − out) : 1 − s01(.55, 1, out).
4. The leaf is M strips laid end to end from the spine, each at its own angle. X1[0] = Z1[0] = 0. For i 0..M−1: u = (i + .5)/M; open = 1 if quiet, else s01(u·.42, .58 + u·.42, t/OPEN); shut = 0 if quiet, else s01((1 − u)·.4, .6 + (1 − u)·.4, out); q = (1 − open)·1.5 + shut·1.65; X1[i+1] = X1[i] + cos(q)/M; Z1[i+1] = Z1[i] + sin(q)/M (reading the already rounded Float32 values).
5. at(u): f = clamp(u, 0, .9999)·M, i = whole part of f; [mix(X1[i], X1[i+1], f − i), mix(Z1[i], Z1[i+1], f − i)].
6. y0 = base(asp), with no second argument. place(x, y): [X, Z] = at(x/W); k = 1/(1 − Z·.32); returns [(−W/2 + X·W·k)·h + (x < 0 ? x·h : 0) + (x > W ? (x − W)·h : 0), y0 + (y − .6)·h·k + .6·h].
7. gleam = t/OPEN·1.5 − .25.
8. If y0 > 0: for e of .9, .62, .4, .22, for every pane: G.pane(spread(p, e), place, LEAD, vis·.24, { flat: true }).
9. For every pane: G.pane(p.lead, place, LEAD, vis·.8, { flat: true }).
10. For every pane: [cx, cy] = p.mid; v = clamp(cy/1.5, 0, 1); glow = e^(−((cx/W − gleam)/.12)²)·(0 if quiet, else 1.6); c = c1 if p.n % 9 is 4, else mix3(c0, [1.2, 1.02, .72], v·.5); l = 1.3 + glow + .1·sin(t·2.2 + p.n) (this sine stays when quiet); G.pane(p, place, [c[0]·l, c[1]·l, c[2]·l], vis, { flat: true }).

### words(hud): the small lines under the names, asp = hud.a
1. If leaf a: k = s01(.22, .5, a.t)·(1 − s01(0, .6, max(0, a.out))); h = .038 if a.small, else .036; y = base(asp) − .125. If a.sub: for each line of fold(a.sub, h, min(asp·1.8, span(asp, a), 2.5)): hud.say(line, 0, y, h, { align: 'center', alpha: k, back: .85 if base(asp) > 0, else .55 }), then y −= .08.
2. If word b has a sub and b.t > 0: k = s01(.06, .2, b.t)·(1 − s01(b.life − .22, b.life, b.t))·veil; for each line, number i from 0, of fold(b.sub, .036, min(asp·1.8, span(asp, b))): hud.say(line, 0, base(asp, b) − .125 − i·.075, .036, { align: 'center', alpha: k, back: .85 if bright(asp, b) > .3, else .55 }).

`cards` (exported): one shared new Cards().
