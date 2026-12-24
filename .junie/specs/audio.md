# Spec: src/audio.js

Written by Claude Code from the first version of the game. Junie writes the module from this page.

All sound is synthesised with Web Audio; there are no files. The module has no imports and exactly one export, the class `Sound`. Nothing happens at import time except building tables.
The result is checked by a silent fake AudioContext that records **every node creation, property write, connection, parameter call, start and stop, in order**, with exact numbers. So the ORDER in this page is as binding as the values, and so is every call to the random generator. Do not add, merge, round, skip or reorder calls.

Signal path: music layers -> pump (kick side-chain) -> lid (focus filter) -> duckG (big moments) -> band -> master; effects -> fx -> master; master (rumble cut) -> limiter -> soft ceiling -> gate (mute) -> speakers.

## 1. Constants, helpers, tables
- `BPM` 104, `S16` = 60 / BPM / 4 (one sixteenth, seconds), `AHEAD` .16, `MAX_VOICES` 90, `CEILING` .89.
- `hz(m)` = 440 · 2^((m-69)/12). `clamp(x, a, b)` = max(a, min(b, x)). `num(x, d = 0)` = x if Number.isFinite(x), else d (no conversion of strings).

SONG: each section has `hold` (bars a chord lasts) and `ch`, a list of chords `[bass, [pad notes]]` in MIDI numbers.

| section | hold | chords |
|---|---|---|
| title | 2 | 38:53,57,60,64 / 34:53,57,62,64 / 31:50,53,58,69 / 39:55,58,62,69 |
| play | 1 | 38:53,57,60,64 / 34:53,57,62,64 / 31:50,53,58,69 / 36:52,55,57,62 / 41:57,62,64,69 / 34:53,57,62,69 / 39:55,58,62,69 / 33:52,57,62,67 |
| boss | 1 | 38:53,57,62,69 / 39:55,58,63,67 / 38:53,57,62,65 / 33:55,58,61,64 |
| quasar | 1 | 34:58,62,65,69 / 36:60,64,67,74 / 38:57,62,65,76 / 33:60,65,69,72 |
| end | 1 | 41:57,60,64,67 / 38:57,60,65,69 / 34:57,60,62,65 / 36:58,62,65,67 |

TUNE: bars of `[step, note, length in steps]`.

| tune | bar | entries |
|---|---|---|
| title | 0 | 0,81,6 · 6,74,3 · 9,76,3 · 12,77,4 |
| title | 1 | 0,84,10 · 10,81,6 |
| title | 4 | 0,82,6 · 6,74,3 · 9,77,3 · 12,79,4 |
| title | 5 | 0,81,14 |
| title | 2, 3, 6, 7 | no entry |
| quasar | 0 | 0,81,3 · 3,74,3 · 6,77,6 · 12,76,2 · 14,74,2 |
| quasar | 1 | 0,76,3 · 3,79,7 · 10,74,2 · 12,76,4 |
| quasar | 2 | 0,77,3 · 3,81,7 · 10,79,2 · 12,77,2 · 14,79,2 |
| quasar | 3 | 0,81,3 · 3,84,9 · 12,81,4 |
| boss | 0 | 0,57,3 · 3,50,3 · 6,51,7 |
| boss | 1 | 0,58,3 · 3,51,3 · 6,55,7 |
| boss | 2 | 0,57,3 · 3,50,3 · 6,53,7 |
| boss | 3 | 0,61,7 · 8,64,7 |
| end | 0 | 0,81,6 · 6,72,3 · 9,74,3 · 12,76,4 |
| end | 1 | 0,77,10 · 10,76,6 |
| end | 2 | 0,74,6 · 6,77,6 · 12,81,4 |
| end | 3 | 0,79,14 |

ARP (16 numbers): 0 2 4 1 3 5 2 6 4 1 5 3 7 4 2 5.
BOSS_BASS (step -> semitones above the root): 0:0, 2:0, 3:0, 6:1, 8:0, 10:0, 11:6, 14:5. Other steps are absent.

## 2. State and starting up
Constructor: `on` false; `c` null; `live` a Map; `held` a Set; `nodes` 0; `voices` 0; `m` = { scene 'title', heat 0, quasar 0, focus 0, act 0 }; `seed` 1. It touches no audio.

- `rnd()`: seed = (seed · 1664525 + 1013904223) as unsigned 32-bit (`>>> 0`); returns seed / 2^32 (the new seed).
- `start()`: return at once if `on` is false (never opens the device). If there is no `c`: take `globalThis.AudioContext`, else `globalThis.webkitAudioContext`; return if neither. Inside try: `boot(new AC({ latencyHint: 'interactive' }))`. On any error: call close on `this.c` if both exist, swallowing a rejection (close may return a promise), set `c` to null, return. After success: `timer` = setInterval calling `tick()` every 30 ms; then, if `globalThis.document` exists, listen for 'visibilitychange': the handler first does clearTimeout(this.nap); if document.hidden: gate.gain.setTargetAtTime(0, c.currentTime, .02) and `nap` = setTimeout of 150 ms that calls c.suspend(), swallowing a rejection; otherwise `wake()`. Finally, in every case that did not return (including when `c` already existed), `wake()`.
- `wake()`: return if a document exists and is hidden. If c.state is not 'running', call c.resume(), tolerating an undefined result and swallowing a rejection. Then gate.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, .03).
- `mute(m = this.on)`: `on` = !m. If `c` exists: gate.gain.cancelScheduledValues(0), then `wake()`. Returns `on`. (Called with nothing it toggles.)

## 3. boot(c): the desk
Set `this.c = c` first. Three local helpers:
- `st(n)`: sets n.channelCount = 2, then n.channelCountMode = 'explicit'; returns n. (Permanent nodes stay stereo: a filter that switches between mono and stereo input clicks.)
- `gain(v, ...to)`: st(createGain()), gain.value = v, connect to each of `to` in order; returns it.
- `filt(type, f, to, q = .7)`: st(createBiquadFilter()), then type, frequency.value = f, Q.value = q, connect(to); returns it.

Only names written as code (`gate`, `lim`, `master`, `hall`, `echo`, `noise`, `duckG`, `lid`, `pump`, `bus`, `fx`, `warp`) are stored on `this`; everything else (top, the convolver, l, r, pl, pr, back, damp, band, echoIn, the driven shaper and the drones) is a local constant. In particular `drive` is a read-only getter of the class (section 5), so assigning this.drive throws.

Create in exactly this order. "gain(a, X, gain(b, Y))" is an ordinary nested call: the inner gain is created and connected first.
1. `gate` = gain(on ? 1 : 0, c.destination).
2. Ceiling curve, Float32Array of 4097. x = (i / 4096 · 2 - 1) · 4; a = |x|; knee = CEILING · .7; value = sign(x) · (a if a < knee, else knee + (CEILING - knee) · tanh((a - knee) / (CEILING - knee))). `top` = st(createWaveShaper()), curve set, connected to gate. (oversample is not touched, on either shaper.)
3. `lim` = st(createDynamicsCompressor()), then .value of threshold -7, knee 3, ratio 20, attack .002, release .14, in that order. Then create gain(.25 · .92, top) and connect lim to it.
4. `master` = filt('highpass', 26, lim).
5. Hall impulse: len = round(sampleRate · 2.6); buffer = createBuffer(2, len, sampleRate). For channel 0 then 1, y starts at 0 for each channel; for each i, k = i / len: y += ((rnd()·2 - 1) - y) · (.75 - .62·k); sample = y · (1 - k)² · exp(-4k) · min(1, i / 300).
6. convolver = st(createConvolver()), its buffer set, then create gain(.9, master) and connect the convolver to it. (`normalize` is not touched.) `hall` = filt('highpass', 220, convolver).
7. Echo: l = st(createDelay(1)); r = st(createDelay(1)); pl = createStereoPanner(); pr = createStereoPanner() (no st on the panners); back = gain(.42) with no connection yet; damp = filt('lowpass', 3600, back). Then r.delayTime.value = S16·3, l.delayTime.value = S16·3 (r first), pl.pan.value = -.7, pr.pan.value = .7. Connect l->pl, l->r, r->pr, r->damp, back->l. `echo` = gain(1, l).
8. `noise` = createBuffer(1, sampleRate · 2, sampleRate), every sample rnd()·2 - 1.
9. band = gain(.68, master, gain(.2, hall)). `duckG` = gain(1, band). `lid` = filt('lowpass', 18000, duckG, .9). `pump` = gain(1, lid). echoIn = gain(.3, pump); connect pl->echoIn, pr->echoIn.
10. `bus` object: drone, pad, bass, arp, lead = gain(0, pump) each, then drum = gain(0, lid), in that order. Then arp.connect(gain(.5, echo)), lead.connect(gain(.55, echo)).
11. `fx` = gain(.72, master). bus.fx = gain(1, fx, gain(.12, hall)). bus.wet = gain(1, fx, gain(.42, hall)).
12. Drive curve, Float32Array of 1025: tanh((i/512 - 1) · 3.2) · .4. shaper (a local constant) = st(createWaveShaper()), curve set. Then connect shaper to filt('lowpass', 2600, gain(1, fx, gain(.3, hall))). bus.grit = gain(1, shaper).
13. `warp` = createConstantSource(), offset.value = 0, start() with no argument.
14. Four drones, rows [f, v, w]: [36.71, .12, .07], [73.42, .15, .11], [73.9, .11, .05], [110.13, .09, .13]. For each: o = createOscillator(); g = gain(v, bus.drone); sw = createOscillator(); sg = gain(v · .45, g.gain) (connected to the AudioParam); o.type = 'triangle' if f > 70 else 'sine'; o.frequency.value = f; sw.frequency.value = w; sw->sg; o->g; o.start(); sw.start().
15. State: `lv` {}, `dk` { until: 0, depth: 1 }, `last` {}, `n` 0, `bar` 0, `sect` null, `next` = c.currentTime + .08, `drop` 0, `chords` [], `ear` [0, 0, -1]. Last, call `mix()`.

- `now()` = c.currentTime + .005.
- `to(name, param, v, tau)`: do nothing if |v - lv[name]| < .004 · max(|v|, .1) (a name not seen before always goes through). Otherwise lv[name] = v and param.setTargetAtTime(v, c.currentTime, tau).

## 4. note(options): one enveloped sound
Options and defaults: t = now(), bus 'fx', type 'sine', f 440, f1 = f, a .003, h 0, d .2, vol .2, g = a+h+d, cut 0, cut1 = cut, cg = a+h+d, q .7, ft 'lowpass', pan 0, uni 0, det 0, vib 0, warp false, stop false, must false. (Destructured defaults: a passed `undefined` also takes the default.)
Order of work:
1. If `voices` > MAX_VOICES (> MAX_VOICES · 1.5 when must), return null. Nothing else happens, not even a random number.
2. t = max(t, now()). end = t + a + h + d + .006. `own` lists every node made here, in creation order.
3. Sources:
   - type 'noise': createBufferSource(), buffer = this.noise, loop = true, start(t, rnd() · 1.9).
   - otherwise one oscillator for each detune in [uni, -uni], or only [0] when uni is 0. For each, completely before the next: createOscillator(), type, detune.value = cents + det, frequency.setValueAtTime(max(12, f), t); if f1 !== f, frequency.exponentialRampToValueAtTime(max(12, f1), t + g); if warp, this.warp.connect(o.detune); start(t).
4. If vib: v = createOscillator(), vg = createGain(); v.frequency.value = 5.4; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(vib, t + .35); v->vg; vg-> each source's detune; v.start(t); v.stop(end).
5. Envelope gain x = createGain(). If uni, vol = vol · .6. On x.gain: setValueAtTime(0, 0); setValueAtTime(0, t); linearRamp(vol, t + a); if h, setValueAtTime(vol, t + a + h); exponentialRamp(max(1e-5, vol · .001), t + a + h + d); linearRamp(0, end).
6. If cut: b = createBiquadFilter(); type = ft; Q.value = q; frequency.setValueAtTime(cut, t); if cut1 !== cut, frequency.exponentialRampToValueAtTime(cut1, t + cg); connect each source -> b, then b -> x. If no cut, connect each source -> x.
7. If pan is not 0 (truthy): p = createStereoPanner(), pan.value = clamp(pan, -1, 1), x -> p, and p is now the output.
8. If stop: k = createGain() (its gain is not written), output -> k, and k is now the output.
9. Output -> bus[bus]. Then stop(end + .002) on each source (not on the vibrato oscillator, already stopped at `end`).
10. nodes += own.length, voices += 1. Then hold(first source, end, free), where free does: if warp, this.warp.disconnect(source.detune) for each source; disconnect() every node of own in creation order; nodes -= own.length; voices -= 1.
11. Return null unless stop. With stop return `{ cut(tau = .02) }`: T = c.currentTime (at the time cut is called); if T > end do nothing; k.gain.setTargetAtTime(0, T, tau); then stop(T + tau · 8) on each source.

- `hold(src, end, free)`: record h = { end, free } whose free removes h from `held` and runs the given free only if it was still there (so it runs once). Add h to `held`, set src.onended = h.free. ('ended' events do get lost on a busy machine; that is why voices are also swept.)
- `sweep(now)`: return if now < (swept || 0) + 1. swept = now. For every held h with h.end + .5 < now, call h.free().
- `duck(depth, hold = .1, rel = .25, t = now())`: return if t < dk.until and depth > dk.depth (a deeper duck is left alone). dk = { depth, until: t + hold + rel }. On duckG.gain: cancelScheduledValues(t), setTargetAtTime(depth, t, .012), setTargetAtTime(1, t + hold, rel).

## 5. The band
- `mood(m)`, called every frame: for heat, quasar, focus, act: this.m[k] = max(0, num(+m[k])), so a missing or non-numeric value becomes 0. scene is taken only if SONG[m.scene] is truthy (a plain lookup) or it is 'cine'. If m.cam and m.cam.S exist: ear = m.cam.S, exact = true. If `c` exists: mix(), then tick(). (Works without `c`.)
- getter `slow`: 1 if scene is 'cine', else clamp(m.focus, 0, 1).
- getter `want`: scene 'cine' -> sect or 'play'; scene 'play' with quasar > 0 -> 'quasar'; else the scene.
- getter `drive`: h = clamp(heat, 0, 1); s = sect if scene is 'cine', else the scene (the scene, not `want`). 'boss': .6 + .4h. 'play' or 'quasar': clamp(.12 + .1·min(act, 2) + .85h, 0, 1). Otherwise 0.

### mix()
S = sect or want; I = drive; s = slow; ramp(a, b) = clamp((I - a)/(b - a), 0, 1). Levels:

| S | drone | pad | bass | arp | drum | lead |
|---|---|---|---|---|---|---|
| title | .3 | .8 | 0 | .16 | 0 | .5 |
| end | .1 | .95 | .5 | .5 | 0 | .62 |
| quasar | .1 | .6 | .8 | .62 | 1 | .82 |
| boss | .3 | .55 | .95 | .3 + .3I | .95 | .8 |
| play | .28 - .14I | .72 + .1I | .5 + .25·ramp(.1,.6) | .14 + .8·ramp(.2,.75) | .55 + .4·ramp(.1,.6) | .5 |

thin: drone 1.2, pad 1, bass .55, arp .7, drum .5, lead .7. In the table's column order (drone, pad, bass, arp, drum, lead): to(name, bus[name].gain, level · (1 + (thin - 1)·s), s > .5 ? .06 : .18), where the name in `to` is the column name.
Then open = title 5200, end 7500, otherwise 5000 + 11000·I; to('lid', lid.frequency, open · (620/open)^s, .07). Then to('warp', warp.offset, s > .5 ? -1200 : 0, .11).
Then, if the scene is not 'cine' and wasCine is true: rush.cut(.04) if there is a rush, and rush = null. Finally wasCine = (scene is 'cine').

### tick()
Return without `c`. now = c.currentTime (read once). sweep(now).
If next < now - .02: k = ceil((now + .02 - next)/S16) (S16, not stepLen); next += k·S16; n += k; while n > 15: n -= 16, bar += 1. (Missed steps are skipped.)
While next < now + AHEAD: step(next); then next += stepLen (read after the step); n += 1; if n > 15: n = 0, bar += 1.
Then if `live` is not empty and now - heard > .4, bolts([]).

- getter `stepLen`: S16 · (slow > .5 ? 2 : 1).
- `grid(k = 0)`: L = stepLen, now = this.now(); returns next - floor((next - now)/L)·L + k·L.
- `chord(t = now())`: start with the first title chord; go through `chords` (entries [time, chord], oldest first) and take each whose time <= t + .03, so the last match wins. Returns the chord `[bass, [notes]]`.
- `tone(i, lo, ch = chord())`: pc = the set of pitch classes (mod 12) of bass and pad notes. Going up from m = lo while m < 128, the i-th (counting from 0) m whose class is in pc gives hz(m) (a negative i gives the first). If none, hz(96).

### step(t)
s = slow > .5; W = want.
1. If t < drop - .02: only snare(t, .12 + .3·clamp(1 - (drop - t)/.8, 0, 1)), and return.
2. If sect !== W and (n % 4 is 0, or drop is not 0): sect = W, n = 0, bar = 0, mix().
3. drop = 0.
4. S = sect or 'title'; song = SONG[S]; now read n, bar, I = drive; ch = chord number floor(bar / hold) mod count; root = its bass, v = its pad notes, P = their count; L = stepLen. Below, "N" is note with this step's t and warp: true. "bass" notes have no warp.
5. If n is 0: append [t, ch] to `chords`, and drop the oldest if there are more than 4.
6. Pad, when n is 0 and bar % hold is 0: dur = L·16·hold; C = title 1100, end 1700, boss 1500, quasar 3400, play 1100 + 1700·I. For each pad note number i: N { bus pad, sawtooth, f hz(note), uni 7 + i, a dur·.22, h dur·.62, d dur·.5, vol .15, cut C·.6, cut1 C, cg dur·.5, pan (i/(P-1) - .5)·1.3 }.
7. Bass helper bass(m, len, vol = .24, cut = 500 + 1900·I): note { t, bus bass, sawtooth, f hz(m), uni 5, a .006, h L·len·.5, d L·len·.55, vol, cut, cut1 130, cg L·len, q 3 }.
   - end: at n 0, bass(root, 14, .3, 420).
   - boss: if n is a key of BOSS_BASS and not (s and n % 4 is not 0): bass(root + BOSS_BASS[n], n % 4 ? 1.6 : 2, .25, 2100).
   - title: none.
   - play and quasar: busy = I > .45 or S is quasar. It plays when: s -> n % 8 is 0; else busy -> n % 4 is NOT 0; else n % 2 is 0. bass(root + 12 if busy and n % 8 is 7, else root; len busy ? 1 : 1.5; vol n % 4 is 2 ? .25 : .2; default cut).
8. Arpeggio: every = title 4; end 2; otherwise s ? 2 : I < .4 ? 2 : 1. When n % every is 0: i = ARP[(n/every + bar·3) mod 16]; f = tone(i, end ? 60 : 62, ch); soft = title or end. N { bus arp, type soft ? triangle : sawtooth, f, uni soft ? 0 : 6, a .003, d soft ? .9 : .2 + .12·I, vol (soft ? .26 : .36)·(n % 4 ? .75 : 1), cut soft ? 2600 : 1500 + 5000·I, cut1 650, q 2.5, pan (n % 4 - 1.5)·.28 }.
9. Tune: title -> title bar (bar % 8), if it exists; end -> bar % 8 when that is under 4, else none; quasar -> bar % 4; boss -> only when bar % 8 > 1, bar % 4; play -> none. For each entry [at, m, len] with at equal to n, dur = len·L:
   - quasar: N { lead, sawtooth, f hz(m), uni 9, a .02, h dur·.8, d .3, vol .19, cut 2200, cut1 5200, cg dur, vib 16 }, then N { lead, square, f hz(m-12), a .02, h dur·.8, d .25, vol .06, cut 1600 }.
   - boss: N { lead, sawtooth, f hz(m), uni 12, a .03, h dur·.6, d .3, vol .3, cut 500, cut1 2600, cg .18, q 1.5 }, then N { lead, sawtooth, f hz(m-12), uni 8, a .03, h dur·.6, d .3, vol .14, cut 700 }.
   - title and end: N { lead, sine, f hz(m), a .006, h dur·.2, d 1.8, vol .2 }, N { lead, sine, f hz(m)·2.005, a .004, d .7, vol .06 }, N { lead, triangle, f hz(m-12), a .05, h dur·.4, d 1, vol .08 }.
10. drums(t, n, bar, S, I, s).

### drums(t, n, bar, S, I, s), in this order
- If S is title or end: return, no drums at all, whatever s is.
- Then, for the remaining sections (play, boss, quasar), if s is true: the only drums are a heartbeat, kick(t, .6, .25) at n 0 and kick(t, .35, .25) at n 1; return in any case. Everything below happens only when s is false.
- fill = bar % 4 is 3 and n >= 12; q = quasar; b = boss.
- Kick when: b -> n is 0, 3, 6 or 10, or (I > .8 and n is 13). Not b and I < .2 -> n is 0 or 8 (this also applies to quasar). Otherwise n % 4 is 0, or (I > .65 and n is 14 and bar is odd). kick(t, n % 8 ? .8 : .9).
- Snare when: b -> n is 8; otherwise (q or I > .32) and n is 4 or 12. snare(t, .5).
- If (q or b or I > .5) and not fill: hat(t, (n%4 is 2 ? .2 : n odd ? .07 : .12)·(b ? .8 : 1), (q or I > .72) and n%4 is 2 ? .2 : .045, n odd ? .25 : -.2). Else if I > .18 and n%4 is 2: hat(t, .09, .04, .1). (The else belongs to the whole first condition, so it can also run in a fill.)
- If fill and (b or q or I > .4): tom(t, [190, 160, 130, 100][n - 12], .4, (n - 13.5)·.3).
- If q and n is 0 and bar is 0: note { t, bus drum, noise, a .002, d 1.9, vol .22, cut 5200, ft highpass }.

### Drum sounds (all on bus drum)
- `kick(t, v, pump = .42)`: { f 155, f1 47, g .075, a .002, h .05, d .26, vol v·.5 }; { noise, a .001, d .02, vol v·.28, cut 3200 }; then pump.gain (this.pump) setTargetAtTime(pump, t, .008) and setTargetAtTime(1, t + .07, .075).
- `snare(t, v)`: { noise, a .001, h .02, d .2, vol v·.85, cut 2200, ft bandpass, q .5 }; { triangle, f 240, f1 170, g .05, a .001, d .13, vol v·.42 }.
- `hat(t, v, d, pan)`: { noise, a .001, d, vol v·1.7, cut 7600, ft highpass, pan }.
- `tom(t, f, v, pan, bus = 'drum')`: { bus, f f·1.7, f1 f, g .07, a .002, h .03, d .32, vol v, pan }; { bus, noise, a .001, d .05, vol v·.2, cut 900, pan }.

## 6. Effect helpers
- `side(e)`: who = e.owner ?? e.i. If this.duel and who is 0 or 1: return .45 for 1, -.45 for 0. If no e.at: 0. Otherwise clamp(num(dot(e.at, ear)) / 9, -.8, .8).
- `gap(key, s)`: t = c.currentTime; if t - (last[key] ?? -9) < s return false (last unchanged); else last[key] = t, return true.
- `boom(t, size, pan = 0)`: { bus fx, f 130 + 30·size, f1 30, g .22 + .7·size, a .003, h .03 + .15·size, d .35 + 2·size, vol .42 + .16·size, must } (no pan); { bus wet, noise, a .002, h .04·size, d .4 + 2.1·size, vol .34 + .12·size, cut 1700 + 3600·size, cut1 90, q .5, pan, must }; { bus fx, noise, a .001, d .05, vol .3, cut 2600, ft highpass, pan } (no must).
- `braam(t, notes, dur, vol = .3)`: for each m: { bus grit, sawtooth, f hz(m), uni 11, a .025, h dur·.3, d dur·.7, vol, cut 1500, cut1 160, cg dur, must }.
- `strum(t, count, lo, gapS, o = {})`: for i under count: { t t + i·gapS, bus wet, triangle, f tone(i, lo), a .004, d .9, vol .14, pan (i/max(1, count-1) - .5)·.9 }, then every field of o laid over it.
- `play(e)`: return without `c`, without e, or if FX[e.type] (a plain lookup) is falsy. Then in order: type 'act' with a falsy e.act (act 0): duel = false, exact = false. If e.owner is 1: duel = true. If type is 'fire', owner is 0, e.at exists and `exact` is falsy: from at = [x, , z], l = hypot(x, z) or 1, ear = [z/l, 0, -x/l]. Then call the event's function with `this` = the Sound and arguments (e, now(), side(e)).

### bolts(list): a hum for each shot in flight
Return without `c`. t = c.currentTime; seen = new Set; heard = t. For each b:
1. n = live.get(b.id). If none and live.size >= 6, skip b entirely. Otherwise add b.id to seen. boss = owner is 'boss' or 'rival'.
2. If none: o = createOscillator(), g = createGain(), p = createStereoPanner(); o.type = boss ? 'sawtooth' : 'triangle'; g.gain.value = 0; n = { o, g, p, f: boss ? hz(50) : tone(b.id % 3, b.heavy ? 57 : 69) }; connect o->g, g->p, p->bus.wet; o.start(); store in live; nodes += 3.
3. r = max(.01, |b.p|). If r is not finite, go on to the next b.
4. o.frequency.setTargetAtTime(n.f · sqrt(max(.03, 1 - 1/r)) · (1 - .35·slow), t, .02); g.gain.setTargetAtTime((boss ? .045 : heavy ? .06 : .035) · min(1, 6/r), t, .03); p.pan.setTargetAtTime(side({ at: b.p, owner: b.owner }), t, .03).
Afterwards every live entry not in seen: g.gain.setTargetAtTime(0, t, .03); o.stop(t + .3); delete it from live; hold(o, t + .3, free), free = disconnect o, g, p and nodes -= 3.

### static async render(seconds, script = [], opt = {})
rate 44100; c = new OfflineAudioContext(2, ceil(seconds·rate), rate); s = new Sound(); s.seed = opt.seed || 1; s.boot(c) (`on` is left false). opt.only 'music': s.fx.gain.value = 0. opt.only 'fx': s.lid.disconnect().
todo = a copy of script sorted by time (entries [time, x]). run(t): while the first entry's time <= t + 1e-6, take it: x.mood -> s.mood({ ...s.m, ...x.mood }); else x.bolts -> s.bolts(x.bolts); else x.call -> x.call(s); else s.play(x). Then s.tick(), then opt.watch(s, t) if given.
run(0). Then for t = .04; t < seconds - .01; t += .04: call c.suspend(t).then(callback); that single callback runs `run(t)` in a try block and calls c.resume() in its finally block (synchronously right after run, not in a chained promise .finally). buf = await c.startRendering(); buf.sound = s; return buf.

## 7. Events
A module-level table `FX`, one function (e, t, pan) per event type, `this` = the Sound; it is not exported. Every row `{ ... }` is one `this.note` call with t = the event's t unless a t is written; fields not listed keep note's defaults (so bus fx and type sine unless said). "pan" alone means the event's pan is passed. If a row says nothing about pan, or about must, do not pass it. Random numbers are drawn in the order the fields are written here, before note draws its own.

**fire**, owner 'boss' or 'rival': return unless gap('bossfire', .05). charge?.cut(.02), charge = null. { bus grit, sawtooth, f 330, f1 58, g .3, uni 14, a .003, d .42, vol .34, cut 2400, cut1 200, pan }; { noise, bus wet, a .002, d .22, vol .2, cut 1400, cut1 300, ft bandpass, pan }. Return.
**fire**, others: return unless gap(key, .045), where key is 'fire', the owner and 'true' or 'false' for heavy joined with nothing between them, e.g. 'fire0false'. det = (rnd() - .5)·24.
- Heavy: duck(.45, .12, .22); boom(t, .12, pan); f = tone(0, 45). For k of 1, 1.5, 2: { bus wet, sawtooth, f f·k·2, f1 f·k, g .07, uni 8, det, a .003, h .04, d .5, vol .2, cut 4200, cut1 260, q 2, pan }. Then { noise, bus wet, a .004, d .4, vol .16, cut 5200, cut1 700, ft bandpass, q 1.4, pan }. Return.
- Light: this.shot = ((shot || 0) + 1) % 8. f = tone([0, 2, 1, 3, 2, 4, 1, 3][shot], owner 1 ? 57 : 64). k = .88 + rnd()·.24. { triangle, f f·3.6, f1 f, g .035, det, a .002, d .16, vol .34k, pan }; { sawtooth, f f·2, f1 f, g .05, det, a .002, d .1, vol .15k, cut 3600, cut1 700, pan }; { f 170, f1 70, g .05, a .002, d .08, vol .2k, pan }; { noise, a .001, d .04, vol .3k, cut 2700 + rnd()·1100, ft bandpass, q 1, pan }.

**hit**: hits in the same instant spread into a run. T = min(t + .5, max(t, (last.hit ?? -9) + .065)). If T >= t + .5 return (last.hit unchanged). last.hit = T, and from here t = T.
step = clamp(num(e.combo, 1) - 1, 0, 11); lo = e.quasar ? 74 : 69; f = tone(step, lo); big = e.heavy or e.mult >= 4. duck(e.quasar ? .4 : big ? .45 : .55, .12, .16, t).
{ noise, a .001, d .04, vol .55, cut 2600, ft bandpass, q .7, pan, must }; { f 260, f1 85, g .05, a .002, d .13, vol big ? .46 : .32, pan, must }; { bus wet, triangle, f, a .002, h .05, d .45, vol .46, pan, must }; { bus wet, f f·2, a .002, h .03, d .55, vol .25, pan, must }; { bus wet, f f·4.02, a .002, d .14, vol .13, pan } (no must).
If e.quasar: { t t + .03, bus wet, f f·3, a .004, d .5, vol .07, pan -pan }. If e.kind is 'boss' or 'player': boom(t, .1, pan).
at(k) = max(t + .05, grid(k)). up(n, v): for i under n: { t at(i + 1), bus wet, triangle, f tone(step + 1 + i, lo), a .003, d .4, vol v, pan pan·(1 - i/n) }.
By e.label (one branch only, tested in this order):
- 'CURVED' or 'CHAIN': up(2, .15).
- 'SLINGSHOT': up(4, .17), then { bus wet, noise, a .1, d .3, vol .12, cut 700, cut1 5000, ft bandpass, q 2, pan -pan }.
- 'BACKSTAB': { bus wet, noise, a .012, d .4, vol .3, cut 3200, cut1 8800, cg .12, ft bandpass, q 7, pan }; for k of 2.76, 5.4: { bus wet, f 1150·k, a .003, d .7, vol .05, pan }; braam(t, [b, b + 7], .6, .22) with b = chord(t)[0]; up(2, .15).
- 'FULL CIRCLE': boom(t, .35) with no pan; up(8, .17).
- 'COMET', or e.kind 'comet' with any other label: for i under 9: { t t + .02 + i·.034, bus wet, f tone(14 - i, 74), a .002, d .34, vol .085, pan i odd ? .6 : -.6 }.

**blast**: T = max(t, (last.blastT ?? -9) + .08); return if T > t + .5; last.blastT = T; duck(.4, .12, .25, T); boom(T, .22, pan); 4 times: { t T + .05 + rnd()·.3, noise, a .001, d .02 + rnd()·.03, vol .1, cut 1500 + rnd()·3000, ft bandpass, q 3, pan pan + rnd() - .5 }.

**block**: return unless gap('block', .05). For [k, v, d] of [1, .3, .24], [1.48, .22, .18], [2.13, .19, .14], [2.77, .13, .1], [4.2, .08, .07]: { k < 2 ? triangle : sine, f 215·k·(1 + (rnd() - .5)·.02), a .001, d, vol v, pan }. Then { noise, a .001, d .05, vol .5, cut 1100, ft bandpass, q 1.5, pan }.

**shield**: duck(.6, .1, .2); { noise, bus wet, a .001, d .22, vol .32, cut 3400, ft highpass, pan }; { f 320, f1 90, g .06, a .002, d .16, vol .3, pan }. For i under 13: w = 0 if i < 4 (no random number), else rnd()·.42; { t t + w, bus wet, f 1900 + rnd()·4600, a .001, d .12 + rnd()·.3, vol .07·(1 - w), pan pan + (rnd() - .5)·1.1 }. Then strum(t + .03, 3, 81, .05, { d .5, vol .08 }).

**lost**: { bus wet, triangle, f tone(3, 69), f1 tone(0, 38), g 1, uni 10, a .02, h .3, d .8, vol .24, cut 2600, cut1 240, vib 45, pan }; { t t + .55, f 100, f1 30, a .02, d .7, vol .4, pan }.

**swallow**: return unless gap('swallow', .07). v = .6 if owner is 'boss', else 1. { bus wet, f 230, f1 38, g .4, a .008, h .05, d .45, vol .36v, pan }; { bus wet, noise, a .02, d .4, vol .2v, cut 900, cut1 90, q 3, pan }; { t t + .2, f 62, f1 118, g .1, a .02, d .16, vol .26v, pan }.

**pick**: strum(grid(0), 3, 69, S16, { d .7, vol .14 }); { bus wet, noise, a .3, d .5, vol .06, cut 1200, cut1 6000, ft bandpass, q 1.5 }.

**perk**: duck(.5, .3, .4); strum(t, 7, 57, .045, { d 1.3, vol .17 }); strum(t + .32, 5, 81, .06, { type sine, d .7, vol .08 }); { f 65, f1 98, g .3, a .01, h .1, d .5, vol .36 }; { bus wet, noise, a .15, d .7, vol .1, cut 1500, cut1 9000, ft bandpass }.

**focus**: return unless gap(key, .1), where key is 'focustrue' when e.on is truthy, else 'focusfalse'. f = tone(0, 57).
- e.on: { bus wet, sawtooth, f f·2, f1 f/2, g .4, uni 9, a .01, h .05, d .5, vol .12, cut 3200, cut1 160 }; { bus wet, noise, a .01, d .5, vol .13, cut 3800, cut1 180, ft bandpass, q 1.5 }; { f 84, f1 42, a .02, d .55, vol .3 }.
- else: { bus wet, sawtooth, f f/2, f1 f·2, g .2, uni 9, a .06, h .1, d .2, vol .26, cut 400, cut1 4600, cg .2 }; { bus wet, noise, a .13, d .18, vol .3, cut 300, cut1 5200, ft bandpass, q 1.5 }.

**heat** without e.quasar: { bus wet, sawtooth, f tone(2, 57), f1 tone(0, 33), g 1.1, uni 12, a .02, h .2, d 1.1, vol .16, cut 3400, cut1 120 }; { bus wet, noise, a .02, d 1.2, vol .14, cut 5000, cut1 200, ft bandpass }. Return.
**heat** with e.quasar: L = stepLen. T = next + ((4 - n % 4) % 4)·L. While T - t < .34, T += 4·L. Then, if T - t > 1, T = next + max(0, ceil((.4 - (next - t))/L))·L. drop = T. up = T - t. { noise, bus wet, a .001, d .15, vol .26, cut 2200, ft highpass }; { bus wet, noise, a up·.97, d .06, vol .34, cut 400, cut1 7500, cg up, ft bandpass, q 1.6, must }; { bus wet, sawtooth, f hz(46), f1 hz(70), g up, uni 16, a up·.95, d .06, vol .2, cut 500, cut1 5000, cg up, must }; duck(.25, up, .3); boom(T, .75); braam(T, [34, 41, 46, 50], 1.6, .2).

**bosscharge**: charge?.cut() (default tau). charge = { bus wet, sawtooth, f hz(38), f1 hz(63), g 1.8, uni 22, a 1.5, h .3, d .3, vol .24, cut 260, cut1 3200, cg 1.8, q 4, stop, must }. For i under 9: { t t + 1.75·(1 - (1 - i/9)^1.7), square, f hz(i odd ? 75 : 69), a .003, d .05, vol .06 + i·.006, cut 2400 }.

**bosshit**: charge?.cut(.015), charge = null; duck(.35, .16, .3); boom(t, .3, pan); up = clamp(8 - num(e.hp, 4), 0, 8). { bus grit, sawtooth, f 190 + up·14, f1 62, g .35, uni 25, a .003, h .04, d .5, vol .4, cut 1900, cut1 260, pan }; for k of 1, 2.41, 3.86: { bus wet, f 440·k·1.03^up, a .001, d .5/k + .1, vol .13/sqrt(k), pan }.

**bossphase**: duck(.3, .5, .5); boom(t, .45); braam(t, [38, 45, 51], 1.5, .26); T = grid(2); for i under 6: tom(T + i·S16, 100 + i·14, .3 + i·.04, (i % 2 - .5)·.8, 'fx').

**bossdown**: charge?.cut(.01), charge = null; duck(.08, 2, .9); boom(t, 1); { bus grit, sawtooth, f 420, f1 36, g 1.1, uni 30, a .003, h .1, d 1.2, vol .4, cut 3800, cut1 120, must }; boom(t + .42, .8); braam(t + .42, [26, 38, 45, 50], 2.6, .24). For m number i of 50, 57, 62, 66, 69, 74: { t t + .55 + i·.05, bus wet, sawtooth, f hz(m), uni 10, a .5, h .7, d 2.2, vol .11, cut 500, cut1 4200, cg 1.3, pan (i/5 - .5)·1.4, must }. For i under 16: { t t + .7 + i·.11, bus wet, f hz(of [74, 78, 81, 86, 90, 93] the one at floor(rnd()·6)), a .003, d .6, vol .055, pan rnd()·1.6 - .8 }.

**hurt**: duck(.22, .25, .5); { bus grit, square, f 150, f1 38, g .4, uni 30, a .002, h .05, d .5, vol .5, cut 1500, cut1 150, pan }; boom(t, .3, pan); { noise, a .001, h .03, d .12, vol .28, cut 1300, ft bandpass, q .8, pan }; { f 58, f1 34, a .01, d .9, vol .3 }.

**act**: a = clamp(num(e.act), 0, 2) (acts are whole numbers); r = [38, 34, 38][a]. duck(.35, .7, .7); boom(t, .4 + a·.1); braam(t, a is 2 ? [26, 38, 44, 50] : [r - 12, r, r + 7], 1.9, .26). T = grid(3). Notes by act: 0: 69, 62, 64, 65, 72. 1: 70, 62, 65, 67, 74. 2: 69, 62, 63, 68, 74. For note x number i: { t T + [0, 3, 5, 6, 8][i]·S16, bus wet, triangle, f hz(x), uni 5, a .01, h .08, d i is 4 ? 1.3 : .5, vol .22 }.

**go**: tom(t, 70, .6, 0, 'fx'); strum(t, 3, 74, .02, { d .5, vol .13 }).

**timeup**: duck(.4, .3, .4); boom(t, .25); { bus wet, triangle, f 440, f1 110, g .7, a .01, h .1, d .8, vol .16 }.

**cine**: rush?.cut() (default tau); duck(.55, .3, .6); { bus wet, noise, a .03, d .5, vol .26, cut 5000, cut1 240, ft bandpass, q 1.2, pan }. A = { t t + .1, bus wet, noise, a 1.45, h .3, d .25, vol .3, cut 260, cut1 3800, cg 1.6, ft bandpass, q 1.8, stop, must }; B = { t t + .1, bus wet, sawtooth, f tone(0, 38), f1 tone(0, 62), g 1.6, uni 12, a 1.4, h .3, d .25, vol .13, cut 300, cut1 2400, cg 1.6, stop } (no must). rush = an object whose cut(x) calls A?.cut(x) then B?.cut(x) (either may be null; x may be undefined, giving the default).

**impact**: rush?.cut(.012), rush = null; duck(.25, .3, .5); boom(t, .5, pan); strum(t, 6, 57, .012, { type sawtooth, d 1.1, vol .1, cut 3800, cut1 400 }); strum(grid(1), 5, 76, S16, { d .6, vol .12 }).

**over**: charge?.cut(), rush?.cut() (default tau), both = null; duck(.25, 1.2, 1.2); boom(t, .4). For m number i of 41, 53, 57, 60, 64, 67, 72, 76: { t t + i·.07, bus wet, i < 2 ? sawtooth : triangle, f hz(m), uni 4, a .01, h .3, d 2.4, vol .15, cut i < 2 ? 700 : 5000, pan (i % 2 - .5)·.7 }. If e.winner is 0 or 1, for m number i of 72, 77, 81, 84: { t t + .5 + i·S16·1.5, bus wet, sawtooth, f hz(m), uni 8, a .01, h .1, d i is 3 ? 1.4 : .3, vol .16, cut 3600, cut1 900, pan winner 1 ? .3 : -.3 }.

Two more names point at existing functions: `charge` = bosscharge, `rivaldown` = bossdown.


# Part 2: the choir, the second form, the rosary, the bell and the collision

Written by Claude Code for the second version. Everything above stays true: with a `mood` that has no `choir` and no `fall`, and without the new events, the recorded calls must be EXACTLY the same as before, call by call. So nothing new is made in `boot`, and no existing call moves.
Only src/audio.js changes. No new exports. Values below are binding.

## 8. New tables
- `VOICE` .8 (loudness of the choir) and `MERGE` 4.6 (second of the fall at which the two holes meet).
- SONG gets two sections. `seraph`, hold 1: 38:57,62,65,69 / 34:58,62,65,70 / 31:58,62,67,70 / 33:57,61,64,69 / 41:57,62,65,69 / 39:58,63,67,70 / 34:58,62,67,70 / 33:57,61,64,67. `fall`, hold 1: 38:57,62,66,69.
- TUNE.seraph, the theme of the second form (step,note,length):
  0: 0,74,3 · 3,76,3 · 6,77,2 · 8,81,8 | 1: 0,82,6 · 6,81,2 · 8,77,8 | 2: 0,79,6 · 6,77,2 · 8,74,4 · 12,79,4 | 3: 0,76,8 · 8,73,8 | 4: 0,74,3 · 3,76,3 · 6,77,2 · 8,81,4 · 12,84,4 | 5: 0,82,6 · 6,79,2 · 8,75,8 | 6: 0,82,3 · 3,81,3 · 6,79,2 · 8,77,4 · 12,74,4 | 7: 0,73,4 · 4,76,4 · 8,81,8
- CHANT, what the high voices sing. play: 0: 0,69,12 · 12,72,4 | 1: 0,74,16 | 2: 0,70,8 · 8,74,8 | 3: 0,76,12 · 12,74,4 | 4: 0,77,16 | 5: 0,74,8 · 8,77,8 | 6: 0,79,12 · 12,77,4 | 7: 0,76,16. boss: 0: 0,74,6 · 6,75,10 | 1: 0,79,6 · 6,75,10.
- HALO: 81 81 82 79 81 81 82 81. SERAPH_BASS (step -> semitones): 0:0, 2:0, 3:12, 4:0, 6:0, 8:0, 10:0, 11:12, 12:0, 14:7.
- BELL, a cast bell, rows [share of the strike note, loudness, seconds]: [.5, .22, 5.5] [1, .28, 4.8] [1.2, .22, 4.2] [1.5, .1, 3] [2.005, .28, 3.6] [2.52, .07, 1.9] [3.01, .12, 2.1] [4.17, .08, 1.3] [5.43, .05, .8] [6.8, .035, .5].

## 9. The choir's desk
- `note` gets one more option, `sing` = 0 (0, 1 or 2). When it is not 0, for each oscillator `this.breath[sing - 1].connect(source.detune)` right after the place where `warp` connects; when the note is freed, `this.breath[sing - 1].disconnect(source.detune)` for each source right after the place where `warp` disconnects (before the nodes disconnect). Only oscillator notes sing.
- `stalls()`: returns at once if `bus.choir` exists. Otherwise it makes the desk, with local helpers st and gain that work like those in `boot`:
  mouth = gain(1, lid, gain(.5, hall)). bus.choir = gain(0), not connected yet. `vowel` = [] and for each row [type, frequency, Q, v] of ['lowpass', 420, .7, .34], ['bandpass', 320, 4, 1], ['bandpass', 800, 6, .75], ['bandpass', 2400, 8, .42]: b = st(createBiquadFilter()) with type, frequency.value, Q.value; bus.choir -> b; b -> gain(v · VOICE, mouth); push b on `vowel`.
  `breath` = two gains, for [4.9 Hz, 13] and [5.6 Hz, 10]: an oscillator of that frequency (sine) -> gain(that many cents), oscillator started; the gain is what is kept.

## 10. Mood, sections, mix
- `mood(m)`: right after the loop over heat, quasar, focus, act: m.choir -> this.m.choir = clamp(num(+m.choir), 0, 1) (missing is 0); this.m.fall = undefined if m.fall is undefined, else m.fall when it is a finite number, else null. After the scene is taken: if this.m.scene is neither 'boss' nor 'cine': `form` = 0, and if it is not 'play' either, `fell` = false. Then, if `c` exists and this.m.choir > 0, stalls() before mix().
- getter `falling`: `fell` is true, or this.m.fall is a finite number.
- `slow` is 0 while falling. `want` is 'fall' while falling (tested first, before 'cine'); and 'seraph' when the scene is 'boss' and `form` is set. `drive` treats section 'seraph' like 'boss'.
- mix(): S = 'fall' while falling, else as before. Levels for 'fall': all six 0. For 'seraph': the same as 'boss'. Then, if bus.choir exists and S is not 'fall': c = 1 for 'seraph', else this.m.choir; each level is multiplied by (1 - share · c), shares .4, .4, .05, .15, .05, .12 in the usual order (drone, pad, bass, arp, drum, lead), and for 'seraph' also by .86: the band makes room for the voices, so the whole gets no louder.
  Just before the 'warp' line, if bus.choir exists: c = 1 for 'seraph' and 'fall', else this.m.choir; wide = c²(3 - 2c); to('choir', bus.choir.gain, .85 + .15c, .3); then for [i, a, b] of [1, 330, 720], [2, 780, 1180], [3, 2350, 2800]: to(`vowel${i}`, vowel[i].frequency, a + (b - a)·wide, .4). (The mouth opens from "oo" to "ah" as the cathedral lights.)
- step(t): S is 'fall' while falling (whatever the section still says), else as before; return at once if S is 'fall' (the band is silent; the collision has its own sounds). C0 = 0 without bus.choir; for 'seraph' max(.9, this.m.choir); else this.m.choir.
  - Pad: in 'seraph' C is 1500 as for the boss. In EVERY section (play, boss, quasar, end, title, seraph), when C0 >= .35 only the first and the last pad note are played; the choir sings the middle ones.
  - After the pad and before the bass, if C0 > .03: `choir(t, n, bar, S, ch, C0, L)`.
  - Bass in 'seraph': if n is a key of SERAPH_BASS and not (s and n % 4 is not 0): bass(root + SERAPH_BASS[n], n % 4 ? 1.3 : 1.8, .23, 2300).
  - Tune in 'seraph': bar % 8, always. Each entry, dur = len·L, plays three N notes: { lead, sawtooth, f hz(m - 12), uni 12, a .015, h dur·.75, d .25, vol .24, cut 900, cut1 3400, cg .16, q 1.4 }, { lead, square, f hz(m - 24), a .02, h dur·.7, d .22, vol .09, cut 900 }, { choir, sawtooth, f hz(m), uni 9, a .05, h dur·.85, d .3, vol .34, sing 1 } (all with warp, as every N).
  - drums get 'boss' instead of 'seraph'.
- `choir(t, n, bar, S, ch, c, L)`: [root, v] = ch; long = SONG[S].hold·16·L. sing(m, len, vol, pan, breath, a = .3) = note { t, bus choir, sawtooth, f hz(m), uni 7 + 2·breath, a min(a, .3·len), h max(.01, .92·len - a), d .5, vol, pan, sing breath, warp true }. enter(a, b) = clamp((c - a)/(b - a), 0, 1).
  When n is 0 and bar % hold is 0: sing(root + 12, long, .3 + .12·enter(0, .3), -.35, 1); if c > .15, sing(root + 19, long, .16 + .12·enter(.15, .4), .35, 2); if c >= .35 and this.voices < 60, sing(v[1], long, .14 + .12·enter(.35, .6), -.6, 2) and sing(v[2], long, .14 + .12·enter(.35, .6), .6, 1); if c > .8 and this.voices < 50 and S is 'play' or 'end', sing(play: HALO[bar % 8], end: v[3] + 12, long, .13·enter(.7, 1), .15, 2, .7).
  Then, only if c > .5: the tune is TUNE[S] for quasar, end and title, else CHANT[S]; its bar is bar % 4 for quasar, else bar % 8; for every entry [at, m, len] with at = n: sing(m, len·L, .2 + .16·enter(.5, .8), -.1, 1, .12). A section or bar without entries is silent here.

## 11. New helpers
- `toll(t, m, { size = 1, major = false, pan = 0, vol = 1, crack = 0, stop = false } = {})`: one stroke of a bell on note m. For each row i of BELL, [k, v, d]: when i > 5 and this.voices > 36, stop the loop there (a busy moment does without the smallest partials); share = 1.25 when i is 2 and major, else k; note { t, bus wet, f hz(m)·share, uni (i is 4) ? 2 + 26·crack : 0, det crack·(i odd ? 38 : -31), a .002 + .004/k, d d·size·(1 - .55·crack), vol v·vol, pan pan + (i % 2 - .5)·.3, stop, must i < 5 }, results collected in a list. Then { t, bus wet, noise, a .001, d .07, vol .4·vol, cut 2600, bandpass, q .8, pan, must }, { t, f 150, f1 62, g .06, a .002, d .22, vol .34·vol, must }. Returns the list.
- `major(ch = chord())`: some pad note is 4 semitones above the bass, mod 12.
- `climb(last, ch = chord())`: the lowest MIDI note above `last` whose class (mod 12) is in the chord (bass or pad notes).
- `chirp(t, T)`: two holes circling. end = t + T + .02; K = 30; at(k) = T·(1 - (1 - k/K)^2.6); pitch(x) = (T / max(.012, T - x))^.375 (the three eighths law of a real merger); top = pitch(T).
  For side -1, then 1: g = createGain(), p = createStereoPanner(). g.gain: setValueAtTime(0, 0), setValueAtTime(0, t), for k = 1..K linearRamp(.5·(pitch(at(k))/top)^.8·min(1, at(k)/.5), t + at(k)), linearRamp(0, end). p.pan: setValueAtTime(0, 0); J = round(6T); for j = 0..J linearRamp(side·(j odd ? .85 : -.85), t + T·(1 - (1 - j/J)^1.6)).
  Its two oscillators [type, f, v]: side -1: [triangle, 52, 1], [sine, 104, .7]; side 1: [triangle, 52.7, 1], [sine, 156.6, .45]. Each -> its own gain of v -> g; frequency setValueAtTime(f, t) and for k = 1..K exponentialRamp(f·pitch(at(k)), t + at(k)); start(t); stop(end + .002). Then g -> p -> bus.fx.
  Count every node in `nodes`, 2 in `voices`, and `hold` the first oscillator until `end`, giving all of it back as `note` does. Returns { cut(tau = .02) }: nothing after `end`; else on both g.gain: cancelScheduledValues(T0), setTargetAtTime(0, T0, tau) with T0 = c.currentTime, and stop(T0 + 8·tau) on the four oscillators.

## 12. Events
- `play(e)`, for an act event with a falsy e.act, also sets form = 0, fell = false, bead = 0.
- **hit** with kind 'bead', the six rising notes of the rosary: right after f is worked out: bead = (bead || 0) % 6 + 1; rung = climb(bead is 1 ? 66 : rung, chord(t)); f = hz(rung) (used by the whole hit from here); stalls(); mix(); { t, bus wet, f f·2.005, a .002, d 1.5, vol .16, pan }, { t, bus wet, f f·5.43, a .001, d .3, vol .05, pan }, { t, bus choir, sawtooth, f, uni 9, a .06, h .3, d .6, vol .3, pan, sing 1 }.
- **rosary**: bead = 0; stalls(); mix(); duck(.5, .5, .5); ch = chord(t). m = 61; nine times i: m = climb(m, ch); { t t + .05 + i·.055, bus wet, triangle, f hz(m), a .003, d 1, vol .16, pan pan·.5 + (i/8 - .5) }. Then the voices: x number i of [bass + 24, then the pad notes except the first, each + 12]: { t t + .1, bus choir, sawtooth, f hz(x), uni 9, a .18, h .9, d 1.1, vol .3, pan (i/3 - .5)·1.2, sing 1 + i % 2, must }. Then toll(t + .55, 60 + (bass + 24) % 12, { size .55, major: major(ch), pan, vol .55 }).
- **bell** { left }: return unless gap('bell', .05). ch = chord(t); left = clamp(num(e.left), 0, 2). duck(left ? .4 : .28, .3, .6). toll(t, 48 + bass % 12, { major: major(ch), pan, vol left ? 1 : 1.1, crack left ? 0 : 1 }). { t t + .02, bus wet, noise, a .08, d .55, vol .14, cut 500, cut1 5200, bandpass, q 1.4, pan -pan }. If left is not 0, return. The third stroke breaks it: boom(t, .4, pan); six times i: { t t + .03 + .5·(i/6)^1.6, bus wet, square, f 310 + 47·(i % 3), a .001, d .05, vol .1·(1 - i/7), cut 2400, bandpass, q 3, pan }; strum(t + .1, 4, 74, .06, { d .7, vol .11 }).
- **bossphase** first of all notes `last.phase = t` (no sound of its own).
- **bossform**: stalls(); form = 1; charge?.cut(.02), charge = null; duck(.2, .5, .35); boom(t, .6, pan) only if t - (last.phase ?? -9) > .3 (a phase change in the same moment has its own); braam(t, [38, 45, 50, 53], 1.3, .2); ten times i: { t t + .02 + i·.035, bus wet, f 5200·.86^i, a .001, d .22, vol .07, pan pan + (i % 2 - .5) }; the choir cries out: m number i of 62, 69, 74, 77: { t t + .04, bus choir, sawtooth, f hz(m - 2), f1 hz(m), g .16, uni 14, a .03, h .35, d .8, vol .34, pan (i/3 - .5)·1.2, sing 1 + i % 2, must }.
- **bossdown**: when e.type is 'bossdown' (not 'rivaldown') and this.m.fall is not undefined, then after the charge is cut, this shorter version, because the collision follows: duck(.08, .9, .4); boom(t, 1); the same grit note 420 -> 36 as before; the eye falls in on itself: { t t + .1, bus wet, triangle, f hz(86), f1 hz(26), g 1.3, uni 14, a .05, h .5, d .8, vol .24, vib 40, pan, must }; m number i of 93, 89, 86, 84, 81, 77, 74, 72, 69, 65, 62, 57: { t t + .15 + i·.09, bus wet, f hz(m), a .003, d .5, vol .06, pan (i % 2 - .5)·1.4 }. Return. Otherwise exactly as before.
- **collide** { k }: stalls() first.
  - k 'start': charge?.cut(.02), rush?.cut(.02), both null; pair?.cut(); fell = true; mix(); dk = { until 0, depth 1 }, duckG.gain.cancelScheduledValues(t), duckG.gain.setTargetAtTime(1, t, .3). T = max(.5, MERGE - clamp(num(this.m.fall), 0, MERGE) - .36), so that all of it ends a third of a second before the holes meet. parts = [chirp(t, T)], then the long rising chord: m number i of 38, 45, 50, 53, 57, 62 climbs to 57, 61, 64, 69, 70, 73: { t t + .02, bus choir, sawtooth, f hz(m), f1 hz(goal), g T, uni 9 + i, a .93T, h .05T, d .05, vol .62, pan (i/5 - .5)·1.3, sing 1 + i % 2, stop, must }, then { t t + .02, bus fx, noise, a .96T, d .05, vol .2, cut 160, cut1 5200, cg T, bandpass, q 1.2, stop, must }. pairEnd = t + T; pair = { cut(x): cut(x) on every part that is not null }.
  - k 'merge' (any other k does nothing): fell = true; mix(). early = there is a pair and c.currentTime < pairEnd + .1. pair?.cut(.012), pair = null. T = t + (early ? .16 : 0): when the player skips, a breath of silence comes first. boom(T, .8). ring = toll(T, 50, { size 1.9, major true, vol 1, stop true }); push { t T, bus wet, f hz(26), a .01, d 7, vol .3, stop, must }; push the choir in D major: m number i of 50, 57, 62, 66, 69, 74, 78: { t T + .1 + i·.03, bus choir, sawtooth, f hz(m), uni 8 + i, a .4, h 1.1, d 2.2, vol .5, pan (i/6 - .5)·1.4, sing 1 + i % 2, stop, must }. this.ring = { cut(x): cut(x) on every one that is not null }.
- **over**: after charge and rush are cut and cleared: pair?.cut(); ring?.cut(.35); both null.
