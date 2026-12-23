# Spec: src/title.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

The opening screen: a west front with no walls. The black hole is its rose window, the name is the lintel, the two choices are its doors.
The new module must give the same numbers, in the same order of drawing calls, as the first version. Every constant, order and default below is exact.

## Imports
- `panes` from `./font.js`; `mul, add, nrm, cross, clamp` from `./physics.js`; `named` from `./board.js`.
- from `./cards.js`: `mix, mix3, s01, soft, hash, look, sun, calm, seat, warmth, tell, wide, touch, PANE, $`.

Meaning of the shared helpers (already written, only use them): `add(a, b, k = 1)` = a + k·b on vectors. `mix(a, b, k)` = a + (b - a)·k with NO limit on k. `mix3` the same per component of 3-vectors. `s01(a, b, t)` = smoothstep of t between a and b, already limited to 0..1 (argument order: from, to, value). `soft(a, b, t)` = the smoother quintic version, same argument order. `hash(n)` 0..1. `calm()` true for reduced motion. `touch()` true on telephones. `wide(text, h)` width of a line. `seat(el, x, y, w, h)` lays an HTML control. `warmth(el)` true when hovered or focused. `$` is querySelector or null.

## Exports
`class Title` and `function lozenge(hud, x, y, r, a, color)`. Nothing else.

## Constants
- NAME = panes('Event Horizon', { nib .24, extra .1, space .8, kern: { Ev: -.12, ve: -.03, nt: -.02, Ho: .02, ri: -.05, iz: .02, or: -.02 } }). It has `.width` and `.panes`; every pane has a number `n` and a quad `q` of four [x, y] corners.
  Once, at load, add to every pane p: `x` = mean of the x of corner 0 and the x of corner 2; `h1` = hash(n); `h2` = hash(n + 60).
- RED = the set of pane numbers 7, 28, 47.
- LINE = `The only shooter where light lies to you.`
- KEYS = pairs [`F`, `full screen`], [`C`, `crowd screen`], [`M`, `sound`].
- OUT = .85 (seconds of the dive). PXL = 1/540.
- Colours: LOW [1, .3, .035], MID [1.1, .7, .2], TOP [1.25, 1.02, .6], BLOOD [1.25, .06, .05], DUST [1.5, .95, .45], COOL [.7, .8, 1.5].

## plan(asp), private: where everything stands for any shape of window
tall = 1 - s01(.95, 1.45, asp). k = mix(1, .92, tall). dx = min(.3·k, asp·.5). Returns an object:
- tall
- name = mix(-.215, -.02, tall)
- line = mix(-.352, -.155, tall)
- lineH = min(.03, asp·1.75 / wide(LINE, 1))
- dip = mix(.463, .44, tall) / (1.55 · clamp(asp / 1.35, .62, 1))
- doors = two objects:
  - 0 (solo): x -dx, y mix(-.8, -.68, tall), w .144·k, h .39·k, col PANE.amber, style 3, seed 2
  - 1 (duel): x +dx, y mix(-.8, -.68, tall), w .118·k, h .32·k, col PANE.cobalt, style 2, seed 5

## Title
### constructor({ board = null, entry = true } = {})
Fields: t = 0 when entry is true and calm() is false, otherwise 6. age = 0. rise = entry. out = -1. pick = null. done = null. hot = [0, 0].
best score b = first of board.top() (board may be null): `best` = b.score.toLocaleString('en-US') or '' when there is none; `who` = named(b.name) or ''.
el = [$('#solo'), $('#duel')]; each one that exists gets `onclick` that calls this.choose('solo') or this.choose('duel'). Last, tell('', '').

### choose(mode)
Does nothing if pick is already set. Otherwise pick = mode, out = 0, early = (t < 4.2).

### step(dt)
1. age += dt, t += dt.
2. For i = 0, 1: on = when pick is set, whether i is the picked door (1 is 'duel'); else warmth(el[i]). hot[i] += ((on ? 1 : 0) - hot[i]) · (1 - e^(-11·dt)).
3. If out >= 0 and done is not set: out = min(1, out + dt / (calm() ? .4 : OUT)); if out >= 1 then done = pick.

### view(asp)
Local: t; q = 0 if out < 0 OR calm(), else out; go = soft(0, 1, q); P = this.plan = plan(asp); d = P.doors[1] if pick is 'duel', else P.doors[0] (also when nothing is picked). Set this.asp = asp.

The dive: c = [d.x, d.y + d.h·.5] is the middle of the door. s = exp(3.7 · q^1.7). to = [mix(c[0], 0, go), mix(c[1], 0, go)]. Set this.s = s, and this.z = function (x, y, k): m = s^k, returns [to[0] + (x - c[0])·m, to[1] + (y - c[1])·m].

The camera:
- R = mix(22, 21.2, s01(0, 7, t)) + .4137·sin(.13·t) - 2·go
- ang = .35 + .012·t; lift = mix(.26, .29, s01(0, 8, t)) + .018·sin(.09·t)
- E = (cos ang · cos lift, sin lift, sin ang · cos lift) · (R + .0071)
- f0 = nrm(-E); s0 = nrm(cross(f0, [0,1,0])); u0 = cross(s0, f0)
- the point looked at = E + f0 + u0 · (-P.dip - 1.35·soft(0, .8, q))
- cam = this.cam = look(E, that point, asp, 1.55 · clamp(asp / 1.35, .62, 1) · s^.1)

Set this.R = R (without the .0071), this.f0 = f0, this.up = (rise ? s01(0, .5, age) : 1), this.ready = max(s01(3.9, 5, t), s01(0, .3, this.out)) (here the real this.out, also in calm).

Returns an object with
- cam; T = 40 + t; objs = [] (empty)
- world = { heat: .34 + .03·sin(.31·t) + .5·go, lit: s01(-.3, 1.6, t), vault: s01(0, 2.5, t) }
- fx = {
  - flash: soft(.64, 1, q)^1.4
  - from: when q > .45 the pair [.5 + to[0]/asp/2, .5 + to[1]/2], otherwise undefined (the key is present either way)
  - dim: this.up · (calm() and this.out > 0 ? 1 - this.out : 1)
  - rush: go·.5
  - at: sun(cam)
  - rays: s01(0, 2, t) · (.2 + .02·sin(.47·t)) · (1 - s01(.1, .4, max(0, this.out))) }

### lines(L): dust in the light of the doors, drawn after view()
k0 = ready · (1 - s01(0, .5, this.out)); a = this.asp. Return if k0 <= 0. For i = 0 .. 53:
- life = 9 + 8·hash(i); ph = t/life + hash(i + 200); n = floor(ph); f = ph - n; h = 7·i + 131·n
- x = (2·hash(h) - 1)·a + .06·sin(.3·t + i) + .05·f
- y = mix(-.95, .1, hash(h + 1)) + .13·f
- near = exp(-(((|x| - .3)/.5)²))
- al = sin(π·f) · (.1 + .5·near) · (.55 + .45·sin(1.7·t + 5·i)) · k0
- w = PXL · (.7 + 1.1·hash(i + 9))
- L.push(x, y, x, y, w, w, 0, 0, colour, 1, al, al, 0, 1), colour = DUST when x < .06, else COOL.

### glass(G)
Locals: t; cam, f0, R, z, asp from this; P = this.plan; q = 0 if this.out < 0, else this.out (NOT zero in calm here).
- born = s01(0, .7, t); k = soft(.5, 4.1, t); low = soft(.9, 3.4, t)
- size = min(2.26, asp·1.7) (width of the name on screen)
- dep = mix(R + 15, 8.4, k)
- sc = mix(2.4, size / NAME.width · 8.4 / cam.focal, k)
- c = cam.E + cam.F·dep
- mid = mix3( first, second, low ): first = f0·(dep - R) + [0, .001, 0]; second = c + cam.U · (P.name · 8.4 / cam.focal)
- W = NAME.width / 2; lifted = mix(.75, 0, low); fs = dep / cam.focal

`place`, the function (x, y) in letter space → world point:
- when this.out > 0 and not this.early and not calm(): p = z((x - W)·size/NAME.width, P.name + y·size/NAME.width, .5); the point is c + S·(p[0]·fs) + U·(p[1]·fs)
- otherwise: a = (x - W)·sc, b = (y - lifted)·sc; the point is mid + S·a + U·b. (S, U are cam.S, cam.U.)

Then:
- ghost = 1 - s01(1.6, 2.6, t)
- gone = this.early ? 1 - s01(0, .4, q) : 1 - s01(.45, .8, q)
- warm = mix3([1.5, .95, .42], [1, .66, .2], k)
- held = s01(4.5, 6, t)
- pass = (((t - 5.2)/13) % 1) · 13 / 2.6 · (NAME.width + 3) - 1.5 (JavaScript's %, which keeps the sign of a negative left side)

For every pane p of NAME.panes, in order:
- w = s01(0, .5, born·1.6 - p.h1·.5)
- red = k if p.n is in RED, else 0
- tw = 0 if calm(), else max(0, sin(t·(.21 + .17·p.h2) + 40·p.h1) - .965) · 28
- lamp = mix(1.6, 1.12, k) · (1 + held · (.9·exp(-(((p.x - pass)/.55)²)) + .55·tw + .04·sin(.8·t + 9·p.h1))) · (1 + 1.2·q)
- glow: when k < .001 the plain colour warm·lamp (an array). Otherwise a function (x, y) → colour: v = clamp(y/1.5, 0, 1); a = v < .55 ? s01(0, .55, v) : 1; b = v > .5 ? s01(.5, 1, v) : 0; for each channel i: base = mix(mix(LOW[i], MID[i], a), TOP[i], b); then mix(warm[i], base, k); then mix(that, BLOOD[i], red); then times lamp.
- if ghost > .01: G.pane(p, place, warm·1.5, w·ghost, { image: 1, cut: 5 }) first
- then always G.pane(p, place, glow, w·gone, { cut: mix(5, 1.2, k) })

The doors, only if this.ready > .01. The chosen door is drawn last, over the other: the order is 0 then 1 when pick is 'duel', otherwise 1 then 0 (also when nothing is picked). For each i:
- d = P.doors[i]; mine = this.out > 0 and i is the picked door (when pick is not 'duel' that is 0)
- m = calm() ? 1 : this.s; p = calm() ? [d.x, d.y] : z(d.x, d.y, 1)
- breath = door 1: .66 + .06·sin(.9·t + 1); door 0: 1 + .13·sin(1.15·t) + .05·sin(2.7·t)
- h = hot[i]
- G.window(p[0], p[1], d.w·m·(1 + .03·h), d.h·m·(1 + .03·h), d.col, options):
  - light = ready · (breath + h·(door 1: .75, door 0: .5) + (mine ? .35·q : -.5·max(0, q))) · (mine ? 1 : 1 - .7·q)
  - warm = (door 1: .2, door 0: 1.1) + .8·h + (mine ? 1.2·q^1.5 : 0)
  - style = d.style, seed = d.seed

### words(hud)
k = ready · up · (1 - s01(0, .18, this.out)); P = this.plan; asp = this.asp; t.
For each door d, i in order 0, 1:
1. Always: seat(el[i], d.x, d.y - .24, max(d.w·1.5, .2), d.h + .27).
2. h = hot[i]; s = `Play` for door 0, `Two players` for door 1.
3. size = min(door 1: .046, door 0: .056; and 2 · min(asp - |d.x| - .03, |d.x| + (door 1: .06, door 0: 0)) / wide(s, 1)).
4. w = wide(s, size)/2 + .045; y = d.y - (door 1: .148, door 0: .155).
5. If k <= 0, nothing more for this door.
6. hud.say(s, d.x, y, size, { align: 'center', alpha: k · (door 1: .88 + .12·h, door 0: 1), color: door 1 '#d3ddfb', door 0 '#ffe3ad' }).
7. If h > .02: for e = -1 then 1: lozenge(hud, d.x + e·(w + .012·(1 - h)), y + size·.5, .013, k·h, door 1 '#a9bfff', door 0 '#ffc766').

After both doors, return if k <= 0. Then
hud.say(LINE, 0, P.line, P.lineH, { align: 'center', alpha: s01(4.3, 5.4, t)·k }).

The small words: f = .75 · s01(5, 6.2, t + (calm() ? 1 : 0)) · k; x = asp - .06; h = .0235; gold = '#ffd38a'.
- If P.tall < .5 (wide window):
  - unless touch(): for KEYS entry i (letter, meaning): y = -.94 + (2 - i)·.058; hud.say(letter, -x, y, h, { alpha: f, color: gold }); hud.say(meaning, -x + .052, y, h, { alpha: f }).
  - if best is not '': hud.say('Best today', x, -.882, h, { align: 'right', alpha: f }); then hud.say(who + two spaces + best, x, -.94, h, { align: 'right', alpha: f, color: gold }).
- Otherwise (tall window):
  - unless touch(): the line `F full screen     C crowd screen     M sound` (five spaces between the parts) at (0, -.95), height min(h·.95, asp·1.8 / wide(that line, 1)), { align: 'center', alpha: f }.
  - if best is not '': hud.say('Best today' + two spaces + who + two spaces + best, 0, .93, h, { align: 'center', alpha: f, color: gold }).

## lozenge(hud, x, y, r, a, color)
The small gilt diamond beside whatever is chosen. c = hud.x (the 2D context); X = hud.X(x), Y = hud.Y(y), u = hud.u·r.
Calls in order: save; globalAlpha multiplied by a; beginPath; moveTo(X, Y - 1.4u); lineTo(X + .8u, Y); lineTo(X, Y + 1.4u); lineTo(X - .8u, Y); closePath; lineWidth = .7u; strokeStyle = 'rgba(3,2,8,.7)'; stroke; fillStyle = color; fill; restore.

## Speed
glass() runs every frame over about sixty panes: do not allocate more than the description needs.
