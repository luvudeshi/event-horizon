import { HOUR } from './twin.js';

const BPM = 104;
const S16 = 60 / BPM / 4;
const AHEAD = .16;
const MAX_VOICES = 90;
const CEILING = .89;
const VOICE = .8;
const MERGE = HOUR.merge;

const hz = m => 440 * 2 ** ((m - 69) / 12);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const num = (x, d = 0) => Number.isFinite(x) ? x : d;

const SONG = {
  title: {
    hold: 2,
    ch: [
      [38, [53, 57, 60, 64]],
      [34, [53, 57, 62, 64]],
      [31, [50, 53, 58, 69]],
      [39, [55, 58, 62, 69]],
    ],
  },
  play: {
    hold: 1,
    ch: [
      [38, [53, 57, 60, 64]],
      [34, [53, 57, 62, 64]],
      [31, [50, 53, 58, 69]],
      [36, [52, 55, 57, 62]],
      [41, [57, 62, 64, 69]],
      [34, [53, 57, 62, 69]],
      [39, [55, 58, 62, 69]],
      [33, [52, 57, 62, 67]],
    ],
  },
  boss: {
    hold: 1,
    ch: [
      [38, [53, 57, 62, 69]],
      [39, [55, 58, 63, 67]],
      [38, [53, 57, 62, 65]],
      [33, [55, 58, 61, 64]],
    ],
  },
  quasar: {
    hold: 1,
    ch: [
      [34, [58, 62, 65, 69]],
      [36, [60, 64, 67, 74]],
      [38, [57, 62, 65, 76]],
      [33, [60, 65, 69, 72]],
    ],
  },
  end: {
    hold: 1,
    ch: [
      [41, [57, 60, 64, 67]],
      [38, [57, 60, 65, 69]],
      [34, [57, 60, 62, 65]],
      [36, [58, 62, 65, 67]],
    ],
  },
  seraph: {
    hold: 1,
    ch: [
      [38, [57, 62, 65, 69]],
      [34, [58, 62, 65, 70]],
      [31, [58, 62, 67, 70]],
      [33, [57, 61, 64, 69]],
      [41, [57, 62, 65, 69]],
      [39, [58, 63, 67, 70]],
      [34, [58, 62, 67, 70]],
      [33, [57, 61, 64, 67]],
    ],
  },
  fall: {
    hold: 1,
    ch: [[38, [57, 62, 66, 69]]],
  },
};

const TUNE = {
  title: {
    0: [[0, 81, 6], [6, 74, 3], [9, 76, 3], [12, 77, 4]],
    1: [[0, 84, 10], [10, 81, 6]],
    4: [[0, 82, 6], [6, 74, 3], [9, 77, 3], [12, 79, 4]],
    5: [[0, 81, 14]],
  },
  quasar: {
    0: [[0, 81, 3], [3, 74, 3], [6, 77, 6], [12, 76, 2], [14, 74, 2]],
    1: [[0, 76, 3], [3, 79, 7], [10, 74, 2], [12, 76, 4]],
    2: [[0, 77, 3], [3, 81, 7], [10, 79, 2], [12, 77, 2], [14, 79, 2]],
    3: [[0, 81, 3], [3, 84, 9], [12, 81, 4]],
  },
  boss: {
    0: [[0, 57, 3], [3, 50, 3], [6, 51, 7]],
    1: [[0, 58, 3], [3, 51, 3], [6, 55, 7]],
    2: [[0, 57, 3], [3, 50, 3], [6, 53, 7]],
    3: [[0, 61, 7], [8, 64, 7]],
  },
  end: {
    0: [[0, 81, 6], [6, 72, 3], [9, 74, 3], [12, 76, 4]],
    1: [[0, 77, 10], [10, 76, 6]],
    2: [[0, 74, 6], [6, 77, 6], [12, 81, 4]],
    3: [[0, 79, 14]],
  },
  seraph: {
    0: [[0, 74, 3], [3, 76, 3], [6, 77, 2], [8, 81, 8]],
    1: [[0, 82, 6], [6, 81, 2], [8, 77, 8]],
    2: [[0, 79, 6], [6, 77, 2], [8, 74, 4], [12, 79, 4]],
    3: [[0, 76, 8], [8, 73, 8]],
    4: [[0, 74, 3], [3, 76, 3], [6, 77, 2], [8, 81, 4], [12, 84, 4]],
    5: [[0, 82, 6], [6, 79, 2], [8, 75, 8]],
    6: [[0, 82, 3], [3, 81, 3], [6, 79, 2], [8, 77, 4], [12, 74, 4]],
    7: [[0, 73, 4], [4, 76, 4], [8, 81, 8]],
  },
};

const ARP = [0, 2, 4, 1, 3, 5, 2, 6, 4, 1, 5, 3, 7, 4, 2, 5];
const BOSS_BASS = { 0: 0, 2: 0, 3: 0, 6: 1, 8: 0, 10: 0, 11: 6, 14: 5 };
const CHANT = {
  play: {
    0: [[0, 69, 12], [12, 72, 4]],
    1: [[0, 74, 16]],
    2: [[0, 70, 8], [8, 74, 8]],
    3: [[0, 76, 12], [12, 74, 4]],
    4: [[0, 77, 16]],
    5: [[0, 74, 8], [8, 77, 8]],
    6: [[0, 79, 12], [12, 77, 4]],
    7: [[0, 76, 16]],
  },
  boss: {
    0: [[0, 74, 6], [6, 75, 10]],
    1: [[0, 79, 6], [6, 75, 10]],
  },
};
const HALO = [81, 81, 82, 79, 81, 81, 82, 81];
const SERAPH_BASS = { 0: 0, 2: 0, 3: 12, 4: 0, 6: 0, 8: 0, 10: 0, 11: 12, 12: 0, 14: 7 };
const BELL = [[.5, .22, 5.5], [1, .28, 4.8], [1.2, .22, 4.2], [1.5, .1, 3], [2.005, .28, 3.6], [2.52, .07, 1.9], [3.01, .12, 2.1], [4.17, .08, 1.3], [5.43, .05, .8], [6.8, .035, .5]];

export class Sound {
  constructor() {
    this.on = false;
    this.c = null;
    this.live = new Map();
    this.held = new Set();
    this.nodes = 0;
    this.voices = 0;
    this.m = { scene: 'title', heat: 0, quasar: 0, focus: 0, act: 0, dance: false };
    this.seed = 1;
  }

  rnd() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 2 ** 32;
  }

  start() {
    if (!this.on) return;
    if (!this.c) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      try {
        this.boot(new AC({ latencyHint: 'interactive' }));
      } catch {
        try {
          if (this.c && this.c.close) {
            const closing = this.c.close();
            if (closing && closing.catch) closing.catch(() => {});
          }
        } catch {}
        this.c = null;
        return;
      }
      this.timer = setInterval(() => this.tick(), 30);
      if (globalThis.document) {
        const doc = globalThis.document;
        doc.addEventListener('visibilitychange', () => {
          clearTimeout(this.nap);
          if (doc.hidden) {
            this.gate.gain.setTargetAtTime(0, this.c.currentTime, .02);
            this.nap = setTimeout(() => {
              const suspended = this.c.suspend();
              if (suspended && suspended.catch) suspended.catch(() => {});
            }, 150);
          } else {
            this.wake();
          }
        });
      }
    }
    this.wake();
  }

  wake() {
    if (globalThis.document && globalThis.document.hidden) return;
    if (this.c.state !== 'running') {
      const resumed = this.c.resume();
      if (resumed && resumed.catch) resumed.catch(() => {});
    }
    this.gate.gain.setTargetAtTime(this.on ? 1 : 0, this.c.currentTime, .03);
  }

  mute(m = this.on) {
    this.on = !m;
    if (this.c) {
      this.gate.gain.cancelScheduledValues(0);
      this.wake();
    }
    return this.on;
  }

  boot(c) {
    this.c = c;
    const st = n => {
      n.channelCount = 2;
      n.channelCountMode = 'explicit';
      return n;
    };
    const gain = (v, ...to) => {
      const n = st(c.createGain());
      n.gain.value = v;
      for (const dest of to) n.connect(dest);
      return n;
    };
    const filt = (type, f, to, q = .7) => {
      const n = st(c.createBiquadFilter());
      n.type = type;
      n.frequency.value = f;
      n.Q.value = q;
      n.connect(to);
      return n;
    };

    this.gate = gain(this.on ? 1 : 0, c.destination);

    const curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 4096 * 2 - 1) * 4;
      const a = Math.abs(x);
      const knee = CEILING * .7;
      curve[i] = Math.sign(x) * (a < knee ? a : knee + (CEILING - knee) * Math.tanh((a - knee) / (CEILING - knee)));
    }
    const top = st(c.createWaveShaper());
    top.curve = curve;
    top.connect(this.gate);

    this.lim = st(c.createDynamicsCompressor());
    this.lim.threshold.value = -7;
    this.lim.knee.value = 3;
    this.lim.ratio.value = 20;
    this.lim.attack.value = .002;
    this.lim.release.value = .14;
    const limitGain = gain(.25 * .92, top);
    this.lim.connect(limitGain);

    this.master = filt('highpass', 26, this.lim);

    const len = Math.round(c.sampleRate * 2.6);
    const impulse = c.createBuffer(2, len, c.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      let y = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        y += ((this.rnd() * 2 - 1) - y) * (.75 - .62 * k);
        data[i] = y * (1 - k) ** 2 * Math.exp(-4 * k) * Math.min(1, i / 300);
      }
    }
    const convolver = st(c.createConvolver());
    convolver.buffer = impulse;
    const hallOut = gain(.9, this.master);
    convolver.connect(hallOut);
    this.hall = filt('highpass', 220, convolver);

    const l = st(c.createDelay(1));
    const r = st(c.createDelay(1));
    const pl = c.createStereoPanner();
    const pr = c.createStereoPanner();
    const back = gain(.42);
    const damp = filt('lowpass', 3600, back);
    r.delayTime.value = S16 * 3;
    l.delayTime.value = S16 * 3;
    pl.pan.value = -.7;
    pr.pan.value = .7;
    l.connect(pl);
    l.connect(r);
    r.connect(pr);
    r.connect(damp);
    back.connect(l);
    this.echo = gain(1, l);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const noise = this.noise.getChannelData(0);
    for (let i = 0; i < noise.length; i++) noise[i] = this.rnd() * 2 - 1;

    const band = gain(.68, this.master, gain(.2, this.hall));
    this.duckG = gain(1, band);
    this.lid = filt('lowpass', 18000, this.duckG, .9);
    this.pump = gain(1, this.lid);
    const echoIn = gain(.3, this.pump);
    pl.connect(echoIn);
    pr.connect(echoIn);

    this.bus = {};
    for (const name of ['drone', 'pad', 'bass', 'arp', 'lead']) this.bus[name] = gain(0, this.pump);
    this.bus.drum = gain(0, this.lid);
    this.bus.arp.connect(gain(.5, this.echo));
    this.bus.lead.connect(gain(.55, this.echo));

    this.fx = gain(.72, this.master);
    this.bus.fx = gain(1, this.fx, gain(.12, this.hall));
    this.bus.wet = gain(1, this.fx, gain(.42, this.hall));

    const driveCurve = new Float32Array(1025);
    for (let i = 0; i < driveCurve.length; i++) driveCurve[i] = Math.tanh((i / 512 - 1) * 3.2) * .4;
    const drive = st(c.createWaveShaper());
    drive.curve = driveCurve;
    drive.connect(filt('lowpass', 2600, gain(1, this.fx, gain(.3, this.hall))));
    this.bus.grit = gain(1, drive);

    this.warp = c.createConstantSource();
    this.warp.offset.value = 0;
    this.warp.start();

    for (const [f, v, w] of [[36.71, .12, .07], [73.42, .15, .11], [73.9, .11, .05], [110.13, .09, .13]]) {
      const o = c.createOscillator();
      const g = gain(v, this.bus.drone);
      const sw = c.createOscillator();
      const sg = gain(v * .45, g.gain);
      o.type = f > 70 ? 'triangle' : 'sine';
      o.frequency.value = f;
      sw.frequency.value = w;
      sw.connect(sg);
      o.connect(g);
      o.start();
      sw.start();
    }

    this.lv = {};
    this.dk = { until: 0, depth: 1 };
    this.last = {};
    this.n = 0;
    this.bar = 0;
    this.sect = null;
    this.next = c.currentTime + .08;
    this.drop = 0;
    this.chords = [];
    this.ear = [0, 0, -1];
    this.mix();
  }

  stalls() {
    if (this.bus.choir) return;
    const st = n => {
      n.channelCount = 2;
      n.channelCountMode = 'explicit';
      return n;
    };
    const gain = (v, ...to) => {
      const n = st(this.c.createGain());
      n.gain.value = v;
      for (const x of to) n.connect(x);
      return n;
    };
    const mouth = gain(1, this.lid, gain(.5, this.hall));
    this.bus.choir = gain(0);
    this.vowel = [];
    for (const [type, frequency, q, v] of [['lowpass', 420, .7, .34], ['bandpass', 320, 4, 1], ['bandpass', 800, 6, .75], ['bandpass', 2400, 8, .42]]) {
      const b = st(this.c.createBiquadFilter());
      b.type = type;
      b.frequency.value = frequency;
      b.Q.value = q;
      this.bus.choir.connect(b);
      b.connect(gain(v * VOICE, mouth));
      this.vowel.push(b);
    }
    this.breath = [];
    for (const [frequency, cents] of [[4.9, 13], [5.6, 10]]) {
      const o = this.c.createOscillator();
      o.type = 'sine';
      o.frequency.value = frequency;
      const g = gain(cents);
      o.connect(g);
      o.start();
      this.breath.push(g);
    }
  }

  now() {
    return this.c.currentTime + .005;
  }

  to(name, param, v, tau) {
    if (Math.abs(v - this.lv[name]) < .004 * Math.max(Math.abs(v), .1)) return;
    this.lv[name] = v;
    param.setTargetAtTime(v, this.c.currentTime, tau);
  }

  note({ t = this.now(), bus = 'fx', type = 'sine', f = 440, f1 = f, a = .003, h = 0, d = .2, vol = .2, g = a + h + d, cut = 0, cut1 = cut, cg = a + h + d, q = .7, ft = 'lowpass', pan = 0, uni = 0, det = 0, vib = 0, warp = false, stop = false, must = false, sing = 0 } = {}) {
    if (this.voices > MAX_VOICES * (must ? 1.5 : 1)) return null;
    t = Math.max(t, this.now());
    const end = t + a + h + d + .006;
    const own = [];
    const sources = [];
    if (type === 'noise') {
      const source = this.c.createBufferSource();
      own.push(source);
      source.buffer = this.noise;
      source.loop = true;
      source.start(t, this.rnd() * 1.9);
      sources.push(source);
    } else {
      for (const cents of (uni ? [uni, -uni] : [0])) {
        const source = this.c.createOscillator();
        own.push(source);
        source.type = type;
        source.detune.value = cents + det;
        source.frequency.setValueAtTime(Math.max(12, f), t);
        if (f1 !== f) source.frequency.exponentialRampToValueAtTime(Math.max(12, f1), t + g);
        if (warp) this.warp.connect(source.detune);
        if (sing) this.breath[sing - 1].connect(source.detune);
        source.start(t);
        sources.push(source);
      }
    }

    if (vib) {
      const v = this.c.createOscillator();
      own.push(v);
      const vg = this.c.createGain();
      own.push(vg);
      v.frequency.value = 5.4;
      vg.gain.setValueAtTime(0, t);
      vg.gain.linearRampToValueAtTime(vib, t + .35);
      v.connect(vg);
      for (const source of sources) vg.connect(source.detune);
      v.start(t);
      v.stop(end);
    }

    const x = this.c.createGain();
    own.push(x);
    if (uni) vol *= .6;
    x.gain.setValueAtTime(0, 0);
    x.gain.setValueAtTime(0, t);
    x.gain.linearRampToValueAtTime(vol, t + a);
    if (h) x.gain.setValueAtTime(vol, t + a + h);
    x.gain.exponentialRampToValueAtTime(Math.max(1e-5, vol * .001), t + a + h + d);
    x.gain.linearRampToValueAtTime(0, end);

    let output = x;
    if (cut) {
      const b = this.c.createBiquadFilter();
      own.push(b);
      b.type = ft;
      b.Q.value = q;
      b.frequency.setValueAtTime(cut, t);
      if (cut1 !== cut) b.frequency.exponentialRampToValueAtTime(cut1, t + cg);
      for (const source of sources) source.connect(b);
      b.connect(x);
    } else {
      for (const source of sources) source.connect(x);
    }

    if (pan) {
      const p = this.c.createStereoPanner();
      own.push(p);
      p.pan.value = clamp(pan, -1, 1);
      x.connect(p);
      output = p;
    }

    let k;
    if (stop) {
      k = this.c.createGain();
      own.push(k);
      output.connect(k);
      output = k;
    }
    output.connect(this.bus[bus]);
    for (const source of sources) source.stop(end + .002);

    this.nodes += own.length;
    this.voices += 1;
    this.hold(sources[0], end, () => {
      if (warp) for (const source of sources) this.warp.disconnect(source.detune);
      if (sing && type !== 'noise') for (const source of sources) this.breath[sing - 1].disconnect(source.detune);
      for (const node of own) node.disconnect();
      this.nodes -= own.length;
      this.voices -= 1;
    });
    if (!stop) return null;
    return {
      cut: (tau = .02) => {
        const T = this.c.currentTime;
        if (T > end) return;
        k.gain.setTargetAtTime(0, T, tau);
        for (const source of sources) source.stop(T + tau * 8);
      },
    };
  }

  hold(src, end, free) {
    const h = {
      end,
      free: () => {
        if (!this.held.delete(h)) return;
        free();
      },
    };
    this.held.add(h);
    src.onended = h.free;
  }

  sweep(now) {
    if (now < (this.swept || 0) + 1) return;
    this.swept = now;
    for (const h of this.held) if (h.end + .5 < now) h.free();
  }

  duck(depth, hold = .1, rel = .25, t = this.now()) {
    if (t < this.dk.until && depth > this.dk.depth) return;
    this.dk = { depth, until: t + hold + rel };
    this.duckG.gain.cancelScheduledValues(t);
    this.duckG.gain.setTargetAtTime(depth, t, .012);
    this.duckG.gain.setTargetAtTime(1, t + hold, rel);
  }

  mood(m) {
    for (const k of ['heat', 'quasar', 'focus', 'act']) this.m[k] = Math.max(0, num(+m[k]));
    this.m.choir = clamp(num(+m.choir), 0, 1);
    this.m.dance = m.dance === true;
    this.m.fall = m.fall === undefined ? undefined : Number.isFinite(m.fall) ? m.fall : null;
    if (SONG[m.scene] || m.scene === 'cine') this.m.scene = m.scene;
    if (this.m.scene !== 'boss' && this.m.scene !== 'cine') {
      this.form = 0;
      if (this.m.scene !== 'play') this.fell = false;
    }
    if (m.cam && m.cam.S) {
      this.ear = m.cam.S;
      this.exact = true;
    }
    if (this.c) {
      if (this.m.choir > 0 || this.m.dance) this.stalls();
      this.mix();
      this.tick();
    }
  }

  get slow() {
    if (this.falling || this.dancing) return 0;
    return this.m.scene === 'cine' ? 1 : clamp(this.m.focus, 0, 1);
  }

  get dancing() {
    return this.m.dance === true && !this.fell;
  }

  get falling() {
    return this.fell === true || Number.isFinite(this.m.fall) && !this.dancing;
  }

  get want() {
    if (this.dancing) return 'quasar';
    if (this.falling) return 'fall';
    if (this.m.scene === 'cine') return this.sect || 'play';
    if (this.m.scene === 'boss' && this.form) return 'seraph';
    if (this.m.scene === 'play' && this.m.quasar > 0) return 'quasar';
    return this.m.scene;
  }

  get drive() {
    const h = clamp(this.m.heat, 0, 1);
    const s = this.m.scene === 'cine' ? this.sect : this.m.scene;
    if (s === 'boss' || s === 'seraph') return .6 + .4 * h;
    if (s === 'play' || s === 'quasar') return clamp(.12 + .1 * Math.min(this.m.act, 2) + .85 * h, 0, 1);
    return 0;
  }

  mix() {
    const S = this.falling ? 'fall' : this.dancing ? 'quasar' : this.sect || this.want;
    const I = this.drive;
    const s = this.slow;
    const ramp = (a, b) => clamp((I - a) / (b - a), 0, 1);
    let levels;
    if (S === 'fall') levels = [0, 0, 0, 0, 0, 0];
    else if (S === 'title') levels = [.3, .8, 0, .16, 0, .5];
    else if (S === 'end') levels = [.1, .95, .5, .5, 0, .62];
    else if (S === 'quasar') levels = [.1, .6, .8, .62, 1, .82];
    else if (S === 'boss' || S === 'seraph') levels = [.3, .55, .95, .3 + .3 * I, .95, .8];
    else levels = [.28 - .14 * I, .72 + .1 * I, .5 + .25 * ramp(.1, .6), .14 + .8 * ramp(.2, .75), .55 + .4 * ramp(.1, .6), .5];
    const names = ['drone', 'pad', 'bass', 'arp', 'drum', 'lead'];
    const thin = [1.2, 1, .55, .7, .5, .7];
    const shares = [.4, .4, .05, .15, .05, .12];
    for (let i = 0; i < names.length; i++) {
      const name = names[i];
      const choir = this.bus.choir && S !== 'fall' ? this.dancing || S === 'seraph' ? 1 : num(this.m.choir) : 0;
      this.to(name, this.bus[name].gain, levels[i] * (1 - shares[i] * choir) * (S === 'seraph' ? .86 : 1) * (1 + (thin[i] - 1) * s), s > .5 ? .06 : .18);
    }
    const open = this.dancing ? 18000 : S === 'title' ? 5200 : S === 'end' ? 7500 : 5000 + 11000 * I;
    this.to('lid', this.lid.frequency, open * (620 / open) ** s, .07);
    if (this.bus.choir) {
      const choir = this.dancing || S === 'seraph' || S === 'fall' ? 1 : num(this.m.choir);
      const wide = choir ** 2 * (3 - 2 * choir);
      this.to('choir', this.bus.choir.gain, .85 + .15 * choir, .3);
      for (const [i, a, b] of [[1, 330, 720], [2, 780, 1180], [3, 2350, 2800]]) this.to(`vowel${i}`, this.vowel[i].frequency, a + (b - a) * wide, .4);
    }
    this.to('warp', this.warp.offset, s > .5 ? -1200 : 0, .11);
    if (this.m.scene !== 'cine' && this.wasCine) {
      if (this.rush) this.rush.cut(.04);
      this.rush = null;
    }
    this.wasCine = this.m.scene === 'cine';
  }

  tick() {
    if (!this.c) return;
    const now = this.c.currentTime;
    this.sweep(now);
    if (this.next < now - .02) {
      const k = Math.ceil((now + .02 - this.next) / S16);
      this.next += k * S16;
      this.n += k;
      while (this.n > 15) {
        this.n -= 16;
        this.bar += 1;
      }
    }
    while (this.next < now + AHEAD) {
      this.step(this.next);
      this.next += this.stepLen;
      this.n += 1;
      if (this.n > 15) {
        this.n = 0;
        this.bar += 1;
      }
    }
    if (this.live.size && now - this.heard > .4) this.bolts([]);
  }

  get stepLen() {
    return S16 * (this.slow > .5 ? 2 : 1);
  }

  grid(k = 0) {
    const L = this.stepLen;
    const now = this.now();
    return this.next - Math.floor((this.next - now) / L) * L + k * L;
  }

  chord(t = this.now()) {
    let ch = SONG.title.ch[0];
    for (const entry of this.chords) if (entry[0] <= t + .03) ch = entry[1];
    return ch;
  }

  tone(i, lo, ch = this.chord()) {
    const pc = new Set([ch[0], ...ch[1]].map(m => ((m % 12) + 12) % 12));
    const target = Math.max(0, i);
    let found = 0;
    for (let m = lo; m < 128; m++) {
      if (pc.has(((m % 12) + 12) % 12)) {
        if (found === target) return hz(m);
        found++;
      }
    }
    return hz(96);
  }

  major(ch = this.chord()) {
    return ch[1].some(m => ((m - ch[0] + 12) % 12) === 4);
  }

  climb(last, ch = this.chord()) {
    const pc = new Set([ch[0], ...ch[1]].map(m => ((m % 12) + 12) % 12));
    for (let m = last + 1; m < 128; m++) if (pc.has(((m % 12) + 12) % 12)) return m;
    return last;
  }

  toll(t, m, { size = 1, major = false, pan = 0, vol = 1, crack = 0, stop = false } = {}) {
    const sounds = [];
    for (const [i, [k, v, d]] of BELL.entries()) {
      if (i > 5 && this.voices > 36) break;
      const share = i === 2 && major ? 1.25 : k;
      sounds.push(this.note({ t, bus: 'wet', f: hz(m) * share, uni: i === 4 ? 2 + 26 * crack : 0, det: crack * (i % 2 ? 38 : -31), a: .002 + .004 / k, d: d * size * (1 - .55 * crack), vol: v * vol, pan: pan + (i % 2 - .5) * .3, stop, must: i < 5 }));
    }
    sounds.push(this.note({ t, bus: 'wet', type: 'noise', a: .001, d: .07, vol: .4 * vol, cut: 2600, ft: 'bandpass', q: .8, pan, must: true }));
    sounds.push(this.note({ t, f: 150, f1: 62, g: .06, a: .002, d: .22, vol: .34 * vol, must: true }));
    return sounds;
  }

  chirp(t, T) {
    const end = t + T + .02;
    const K = 30;
    const at = k => T * (1 - (1 - k / K) ** 2.6);
    const pitch = x => (T / Math.max(.012, T - x)) ** .375;
    const top = pitch(T);
    const own = [];
    const sources = [];
    const envelopes = [];
    for (const side of [-1, 1]) {
      const g = this.c.createGain();
      own.push(g);
      const p = this.c.createStereoPanner();
      own.push(p);
      envelopes.push(g);
      g.gain.setValueAtTime(0, 0);
      g.gain.setValueAtTime(0, t);
      for (let k = 1; k <= K; k++) g.gain.linearRampToValueAtTime(.5 * (pitch(at(k)) / top) ** .8 * Math.min(1, at(k) / .5), t + at(k));
      g.gain.linearRampToValueAtTime(0, end);
      p.pan.setValueAtTime(0, 0);
      const J = Math.round(6 * T);
      for (let j = 0; j <= J; j++) p.pan.linearRampToValueAtTime(side * (j % 2 ? .85 : -.85), t + T * (1 - (1 - j / J) ** 1.6));
      const voices = side < 0 ? [['triangle', 52, 1], ['sine', 104, .7]] : [['triangle', 52.7, 1], ['sine', 156.6, .45]];
      for (const [type, f, v] of voices) {
        const o = this.c.createOscillator();
        own.push(o);
        const vg = this.c.createGain();
        own.push(vg);
        o.type = type;
        vg.gain.value = v;
        o.frequency.setValueAtTime(f, t);
        for (let k = 1; k <= K; k++) o.frequency.exponentialRampToValueAtTime(f * pitch(at(k)), t + at(k));
        o.connect(vg);
        vg.connect(g);
        o.start(t);
        o.stop(end + .002);
        sources.push(o);
      }
      g.connect(p);
      p.connect(this.bus.fx);
    }
    this.nodes += own.length;
    this.voices += 2;
    this.hold(sources[0], end, () => {
      for (const node of own) node.disconnect();
      this.nodes -= own.length;
      this.voices -= 2;
    });
    return {
      cut: (tau = .02) => {
        const T0 = this.c.currentTime;
        if (T0 > end) return;
        for (const g of envelopes) {
          g.gain.cancelScheduledValues(T0);
          g.gain.setTargetAtTime(0, T0, tau);
        }
        for (const source of sources) source.stop(T0 + 8 * tau);
      },
    };
  }

  step(t) {
    const s = this.slow > .5;
    const W = this.want;
    if (t < this.drop - .02) {
      this.snare(t, .12 + .3 * clamp(1 - (this.drop - t) / .8, 0, 1));
      return;
    }
    if (this.sect !== W && (this.n % 4 === 0 || this.drop !== 0)) {
      this.sect = W;
      this.n = 0;
      this.bar = 0;
      this.mix();
    }
    this.drop = 0;
    const S = this.falling ? 'fall' : this.dancing ? 'quasar' : this.sect || 'title';
    if (S === 'fall') return;
    const C0 = !this.bus.choir ? 0 : this.dancing ? 1 : S === 'seraph' ? Math.max(.9, num(this.m.choir)) : num(this.m.choir);
    const song = SONG[S];
    const n = this.n;
    const bar = this.bar;
    const I = this.drive;
    const ch = song.ch[Math.floor(bar / song.hold) % song.ch.length];
    const root = ch[0];
    const v = ch[1];
    const P = v.length;
    const L = this.stepLen;
    if (n === 0) {
      this.chords.push([t, ch]);
      if (this.chords.length > 4) this.chords.shift();
    }
    if (n === 0 && bar % song.hold === 0) {
      const dur = L * 16 * song.hold;
      const C = S === 'title' ? 1100 : S === 'end' ? 1700 : S === 'boss' || S === 'seraph' ? 1500 : S === 'quasar' ? 3400 : 1100 + 1700 * I;
      for (let i = 0; i < P; i++) {
        if (C0 >= .35 && i !== 0 && i !== P - 1) continue;
        this.note({ t, bus: 'pad', type: 'sawtooth', f: hz(v[i]), uni: 7 + i, a: dur * .22, h: dur * .62, d: dur * .5, vol: .15, cut: C * .6, cut1: C, cg: dur * .5, pan: (i / (P - 1) - .5) * 1.3, warp: true });
      }
    }
    if (C0 > .03) this.choir(t, n, bar, S, ch, C0, L);
    const bass = (m, len, vol = .24, cut = 500 + 1900 * I) => this.note({ t, bus: 'bass', type: 'sawtooth', f: hz(m), uni: 5, a: .006, h: L * len * .5, d: L * len * .55, vol, cut, cut1: 130, cg: L * len, q: 3 });
    if (S === 'end') {
      if (n === 0) bass(root, 14, .3, 420);
    } else if (S === 'boss') {
      if (BOSS_BASS[n] !== undefined && !(s && n % 4 !== 0)) bass(root + BOSS_BASS[n], n % 4 ? 1.6 : 2, .25, 2100);
    } else if (S === 'seraph') {
      if (SERAPH_BASS[n] !== undefined && !(s && n % 4 !== 0)) bass(root + SERAPH_BASS[n], n % 4 ? 1.3 : 1.8, .23, 2300);
    } else if (S === 'play' || S === 'quasar') {
      const busy = I > .45 || S === 'quasar';
      const plays = s ? n % 8 === 0 : busy ? n % 4 !== 0 : n % 2 === 0;
      if (plays) bass(root + (busy && n % 8 === 7 ? 12 : 0), busy ? 1 : 1.5, n % 4 === 2 ? .25 : .2);
    }
    const every = S === 'title' ? 4 : S === 'end' ? 2 : s ? 2 : I < .4 ? 2 : 1;
    if (n % every === 0) {
      const i = ARP[(n / every + bar * 3) % 16];
      const f = this.tone(i, S === 'end' ? 60 : 62, ch);
      const soft = S === 'title' || S === 'end';
      this.note({ t, bus: 'arp', type: soft ? 'triangle' : 'sawtooth', f, uni: soft ? 0 : 6, a: .003, d: soft ? .9 : .2 + .12 * I, vol: (soft ? .26 : .36) * (n % 4 ? .75 : 1), cut: soft ? 2600 : 1500 + 5000 * I, cut1: 650, q: 2.5, pan: (n % 4 - 1.5) * .28, warp: true });
    }

    let tuneBar;
    if (S === 'title') tuneBar = bar % 8;
    else if (S === 'end') tuneBar = bar % 8 < 4 ? bar % 8 : -1;
    else if (S === 'quasar') tuneBar = bar % 4;
    else if (S === 'boss') tuneBar = bar % 8 > 1 ? bar % 4 : -1;
    else if (S === 'seraph') tuneBar = bar % 8;
    const entries = tuneBar < 0 ? null : TUNE[S] && TUNE[S][tuneBar];
    if (entries) {
      for (const [at, m, len] of entries) {
        if (at !== n) continue;
        const dur = len * L;
        if (S === 'seraph') {
          this.note({ t, bus: 'lead', type: 'sawtooth', f: hz(m - 12), uni: 12, a: .015, h: dur * .75, d: .25, vol: .24, cut: 900, cut1: 3400, cg: .16, q: 1.4, warp: true });
          this.note({ t, bus: 'lead', type: 'square', f: hz(m - 24), a: .02, h: dur * .7, d: .22, vol: .09, cut: 900, warp: true });
          this.note({ t, bus: 'choir', type: 'sawtooth', f: hz(m), uni: 9, a: .05, h: dur * .85, d: .3, vol: .34, sing: 1, warp: true });
        } else if (S === 'quasar') {
          this.note({ t, bus: 'lead', type: 'sawtooth', f: hz(m), uni: 9, a: .02, h: dur * .8, d: .3, vol: .19, cut: 2200, cut1: 5200, cg: dur, vib: 16, warp: true });
          this.note({ t, bus: 'lead', type: 'square', f: hz(m - 12), a: .02, h: dur * .8, d: .25, vol: .06, cut: 1600, warp: true });
        } else if (S === 'boss') {
          this.note({ t, bus: 'lead', type: 'sawtooth', f: hz(m), uni: 12, a: .03, h: dur * .6, d: .3, vol: .3, cut: 500, cut1: 2600, cg: .18, q: 1.5, warp: true });
          this.note({ t, bus: 'lead', type: 'sawtooth', f: hz(m - 12), uni: 8, a: .03, h: dur * .6, d: .3, vol: .14, cut: 700, warp: true });
        } else {
          this.note({ t, bus: 'lead', type: 'sine', f: hz(m), a: .006, h: dur * .2, d: 1.8, vol: .2, warp: true });
          this.note({ t, bus: 'lead', type: 'sine', f: hz(m) * 2.005, a: .004, d: .7, vol: .06, warp: true });
          this.note({ t, bus: 'lead', type: 'triangle', f: hz(m - 12), a: .05, h: dur * .4, d: 1, vol: .08, warp: true });
        }
      }
    }
    this.drums(t, n, bar, S === 'seraph' ? 'boss' : S, I, s);
  }

  choir(t, n, bar, S, ch, c, L) {
    const [root, v] = ch;
    const long = SONG[S].hold * 16 * L;
    const sing = (m, len, vol, pan, breath, a = .3) => this.note({ t, bus: 'choir', type: 'sawtooth', f: hz(m), uni: 7 + 2 * breath, a: Math.min(a, .3 * len), h: Math.max(.01, .92 * len - a), d: .5, vol, pan, sing: breath, warp: true });
    const enter = (a, b) => clamp((c - a) / (b - a), 0, 1);
    if (n === 0 && bar % SONG[S].hold === 0) {
      sing(root + 12, long, .3 + .12 * enter(0, .3), -.35, 1);
      if (c > .15) sing(root + 19, long, .16 + .12 * enter(.15, .4), .35, 2);
      if (c >= .35 && this.voices < 60) {
        sing(v[1], long, .14 + .12 * enter(.35, .6), -.6, 2);
        sing(v[2], long, .14 + .12 * enter(.35, .6), .6, 1);
      }
      if (c > .8 && this.voices < 50 && (S === 'play' || S === 'end')) sing(S === 'play' ? HALO[bar % 8] : v[3] + 12, long, .13 * enter(.7, 1), .15, 2, .7);
    }
    if (c > .5) {
      const tune = S === 'quasar' || S === 'end' || S === 'title' ? TUNE[S] : CHANT[S];
      const tuneBar = S === 'quasar' ? bar % 4 : bar % 8;
      const entries = tune && tune[tuneBar];
      if (entries) for (const [at, m, len] of entries) {
        if (at === n) sing(m, len * L, .2 + .16 * enter(.5, .8), -.1, 1, .12);
      }
    }
  }

  drums(t, n, bar, S, I, s) {
    if (S === 'title' || S === 'end') return;
    if (s) {
      if (n === 0) this.kick(t, .6, .25);
      if (n === 1) this.kick(t, .35, .25);
      return;
    }
    const fill = bar % 4 === 3 && n >= 12;
    const q = S === 'quasar';
    const b = S === 'boss';
    if (b ? n === 0 || n === 3 || n === 6 || n === 10 || I > .8 && n === 13 : I < .2 ? n === 0 || n === 8 : n % 4 === 0 || I > .65 && n === 14 && bar % 2 === 1) this.kick(t, n % 8 ? .8 : .9);
    if (b ? n === 8 : (q || I > .32) && (n === 4 || n === 12)) this.snare(t, .5);
    if ((q || b || I > .5) && !fill) this.hat(t, (n % 4 === 2 ? .2 : n % 2 ? .07 : .12) * (b ? .8 : 1), (q || I > .72) && n % 4 === 2 ? .2 : .045, n % 2 ? .25 : -.2);
    else if (I > .18 && n % 4 === 2) this.hat(t, .09, .04, .1);
    if (fill && (b || q || I > .4)) this.tom(t, [190, 160, 130, 100][n - 12], .4, (n - 13.5) * .3);
    if (q && n === 0 && bar === 0) this.note({ t, bus: 'drum', type: 'noise', a: .002, d: 1.9, vol: .22, cut: 5200, ft: 'highpass' });
  }

  kick(t, v, pump = .42) {
    this.note({ t, bus: 'drum', f: 155, f1: 47, g: .075, a: .002, h: .05, d: .26, vol: v * .5 });
    this.note({ t, bus: 'drum', type: 'noise', a: .001, d: .02, vol: v * .28, cut: 3200 });
    this.pump.gain.setTargetAtTime(pump, t, .008);
    this.pump.gain.setTargetAtTime(1, t + .07, .075);
  }

  snare(t, v) {
    this.note({ t, bus: 'drum', type: 'noise', a: .001, h: .02, d: .2, vol: v * .85, cut: 2200, ft: 'bandpass', q: .5 });
    this.note({ t, bus: 'drum', type: 'triangle', f: 240, f1: 170, g: .05, a: .001, d: .13, vol: v * .42 });
  }

  hat(t, v, d, pan) {
    this.note({ t, bus: 'drum', type: 'noise', a: .001, d, vol: v * 1.7, cut: 7600, ft: 'highpass', pan });
  }

  tom(t, f, v, pan, bus = 'drum') {
    this.note({ t, bus, f: f * 1.7, f1: f, g: .07, a: .002, h: .03, d: .32, vol: v, pan });
    this.note({ t, bus, type: 'noise', a: .001, d: .05, vol: v * .2, cut: 900, pan });
  }

  side(e) {
    const who = e.owner ?? e.i;
    if (this.duel && (who === 0 || who === 1)) return who === 1 ? .45 : -.45;
    if (!e.at) return 0;
    return clamp(num(e.at[0] * this.ear[0] + e.at[1] * this.ear[1] + e.at[2] * this.ear[2]) / 9, -.8, .8);
  }

  gap(key, s) {
    const t = this.c.currentTime;
    if (t - (this.last[key] ?? -9) < s) return false;
    this.last[key] = t;
    return true;
  }

  boom(t, size, pan = 0) {
    this.note({ t, bus: 'fx', f: 130 + 30 * size, f1: 30, g: .22 + .7 * size, a: .003, h: .03 + .15 * size, d: .35 + 2 * size, vol: .42 + .16 * size, must: true });
    this.note({ t, bus: 'wet', type: 'noise', a: .002, h: .04 * size, d: .4 + 2.1 * size, vol: .34 + .12 * size, cut: 1700 + 3600 * size, cut1: 90, q: .5, pan, must: true });
    this.note({ t, bus: 'fx', type: 'noise', a: .001, d: .05, vol: .3, cut: 2600, ft: 'highpass', pan });
  }

  braam(t, notes, dur, vol = .3) {
    for (const m of notes) this.note({ t, bus: 'grit', type: 'sawtooth', f: hz(m), uni: 11, a: .025, h: dur * .3, d: dur * .7, vol, cut: 1500, cut1: 160, cg: dur, must: true });
  }

  strum(t, count, lo, gapS, o = {}) {
    for (let i = 0; i < count; i++) {
      this.note({ t: t + i * gapS, bus: 'wet', type: 'triangle', f: this.tone(i, lo), a: .004, d: .9, vol: .14, pan: (i / Math.max(1, count - 1) - .5) * .9, ...o });
    }
  }

  play(e) {
    if (!this.c || !e) return;
    const fx = FX[e.type];
    if (!fx) return;
    if (e.type === 'act' && !e.act) {
      this.duel = false;
      this.exact = false;
      this.form = 0;
      this.fell = false;
      this.bead = 0;
    }
    if (e.owner === 1) this.duel = true;
    if (e.type === 'fire' && e.owner === 0 && e.at && !this.exact) {
      const [x, , z] = e.at;
      const l = Math.hypot(x, z) || 1;
      this.ear = [z / l, 0, -x / l];
    }
    return fx.call(this, e, this.now(), this.side(e));
  }

  bolts(list) {
    if (!this.c) return;
    const t = this.c.currentTime;
    const seen = new Set();
    this.heard = t;
    for (const b of list) {
      let n = this.live.get(b.id);
      if (!n && this.live.size >= 6) continue;
      seen.add(b.id);
      const boss = b.owner === 'boss' || b.owner === 'rival';
      if (!n) {
        const o = this.c.createOscillator();
        const g = this.c.createGain();
        const p = this.c.createStereoPanner();
        o.type = boss ? 'sawtooth' : 'triangle';
        g.gain.value = 0;
        n = { o, g, p, f: boss ? hz(50) : this.tone(b.id % 3, b.heavy ? 57 : 69) };
        o.connect(g);
        g.connect(p);
        p.connect(this.bus.wet);
        o.start();
        this.live.set(b.id, n);
        this.nodes += 3;
      }
      const r = Math.max(.01, Math.hypot(...b.p));
      if (!Number.isFinite(r)) continue;
      n.o.frequency.setTargetAtTime(n.f * Math.sqrt(Math.max(.03, 1 - 1 / r)) * (1 - .35 * this.slow), t, .02);
      n.g.gain.setTargetAtTime((boss ? .045 : b.heavy ? .06 : .035) * Math.min(1, 6 / r), t, .03);
      n.p.pan.setTargetAtTime(this.side({ at: b.p, owner: b.owner }), t, .03);
    }
    for (const [id, n] of this.live) {
      if (seen.has(id)) continue;
      n.g.gain.setTargetAtTime(0, t, .03);
      n.o.stop(t + .3);
      this.live.delete(id);
      this.hold(n.o, t + .3, () => {
        n.o.disconnect();
        n.g.disconnect();
        n.p.disconnect();
        this.nodes -= 3;
      });
    }
  }

  static async render(seconds, script = [], opt = {}) {
    const rate = 44100;
    const c = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate);
    const s = new Sound();
    s.seed = opt.seed || 1;
    s.boot(c);
    if (opt.only === 'music') s.fx.gain.value = 0;
    if (opt.only === 'fx') s.lid.disconnect();
    const todo = [...script].sort((a, b) => a[0] - b[0]);
    const run = t => {
      while (todo.length && todo[0][0] <= t + 1e-6) {
        const [, x] = todo.shift();
        if (x.mood) s.mood({ ...s.m, ...x.mood });
        else if (x.bolts) s.bolts(x.bolts);
        else if (x.call) x.call(s);
        else s.play(x);
      }
      s.tick();
      if (opt.watch) opt.watch(s, t);
    };
    run(0);
    for (let t = .04; t < seconds - .01; t += .04) {
      c.suspend(t).then(() => {
        try {
          run(t);
        } finally {
          c.resume();
        }
      });
    }
    const buf = await c.startRendering();
    buf.sound = s;
    return buf;
  }
}

const FX = {
  fire(e, t, pan) {
    if (e.owner === 'boss' || e.owner === 'rival') {
      if (!this.gap('bossfire', .05)) return;
      this.charge?.cut(.02);
      this.charge = null;
      this.note({ t, bus: 'grit', type: 'sawtooth', f: 330, f1: 58, g: .3, uni: 14, a: .003, d: .42, vol: .34, cut: 2400, cut1: 200, pan });
      this.note({ t, type: 'noise', bus: 'wet', a: .002, d: .22, vol: .2, cut: 1400, cut1: 300, ft: 'bandpass', pan });
      return;
    }
    if (!this.gap(`fire${e.owner}${!!e.heavy}`, .045)) return;
    const det = (this.rnd() - .5) * 24;
    if (e.heavy) {
      this.duck(.45, .12, .22);
      this.boom(t, .12, pan);
      const f = this.tone(0, 45);
      for (const k of [1, 1.5, 2]) this.note({ t, bus: 'wet', type: 'sawtooth', f: f * k * 2, f1: f * k, g: .07, uni: 8, det, a: .003, h: .04, d: .5, vol: .2, cut: 4200, cut1: 260, q: 2, pan });
      this.note({ t, type: 'noise', bus: 'wet', a: .004, d: .4, vol: .16, cut: 5200, cut1: 700, ft: 'bandpass', q: 1.4, pan });
      return;
    }
    this.shot = ((this.shot || 0) + 1) % 8;
    const f = this.tone([0, 2, 1, 3, 2, 4, 1, 3][this.shot], e.owner === 1 ? 57 : 64);
    const k = .88 + this.rnd() * .24;
    this.note({ t, type: 'triangle', f: f * 3.6, f1: f, g: .035, det, a: .002, d: .16, vol: .34 * k, pan });
    this.note({ t, type: 'sawtooth', f: f * 2, f1: f, g: .05, det, a: .002, d: .1, vol: .15 * k, cut: 3600, cut1: 700, pan });
    this.note({ t, f: 170, f1: 70, g: .05, a: .002, d: .08, vol: .2 * k, pan });
    this.note({ t, type: 'noise', a: .001, d: .04, vol: .3 * k, cut: 2700 + this.rnd() * 1100, ft: 'bandpass', q: 1, pan });
  },

  hit(e, t, pan) {
    const T = Math.min(t + .5, Math.max(t, (this.last.hit ?? -9) + .065));
    if (T >= t + .5) return;
    this.last.hit = T;
    t = T;
    const step = clamp(num(e.combo, 1) - 1, 0, 11);
    const lo = e.quasar ? 74 : 69;
    let f = this.tone(step, lo);
    if (e.kind === 'bead') {
      this.bead = (this.bead || 0) % 6 + 1;
      this.rung = this.climb(this.bead === 1 ? 66 : this.rung, this.chord(t));
      f = hz(this.rung);
      this.stalls();
      this.mix();
      this.note({ t, bus: 'wet', f: f * 2.005, a: .002, d: 1.5, vol: .16, pan });
      this.note({ t, bus: 'wet', f: f * 5.43, a: .001, d: .3, vol: .05, pan });
      this.note({ t, bus: 'choir', type: 'sawtooth', f, uni: 9, a: .06, h: .3, d: .6, vol: .3, pan, sing: 1 });
    }
    const big = e.heavy || e.mult >= 4;
    this.duck(e.quasar ? .4 : big ? .45 : .55, .12, .16, t);
    this.note({ t, type: 'noise', a: .001, d: .04, vol: .55, cut: 2600, ft: 'bandpass', q: .7, pan, must: true });
    this.note({ t, f: 260, f1: 85, g: .05, a: .002, d: .13, vol: big ? .46 : .32, pan, must: true });
    this.note({ t, bus: 'wet', type: 'triangle', f, a: .002, h: .05, d: .45, vol: .46, pan, must: true });
    this.note({ t, bus: 'wet', f: f * 2, a: .002, h: .03, d: .55, vol: .25, pan, must: true });
    this.note({ t, bus: 'wet', f: f * 4.02, a: .002, d: .14, vol: .13, pan });
    if (e.quasar) this.note({ t: t + .03, bus: 'wet', f: f * 3, a: .004, d: .5, vol: .07, pan: -pan });
    if (e.label === 'BETWEEN') {
      const together = f * Math.sqrt(1.5);
      this.note({ t, bus: 'wet', type: 'sine', f, f1: together, g: .35, a: .004, d: .35, vol: .16, pan: -1 });
      this.note({ t, bus: 'wet', type: 'sine', f: f * 1.5, f1: together, g: .35, a: .004, d: .35, vol: .16, pan: 1 });
    }
    if (e.kind === 'boss' || e.kind === 'player') this.boom(t, .1, pan);
    const at = k => Math.max(t + .05, this.grid(k));
    const up = (n, v) => {
      for (let i = 0; i < n; i++) this.note({ t: at(i + 1), bus: 'wet', type: 'triangle', f: this.tone(step + 1 + i, lo), a: .003, d: .4, vol: v, pan: pan * (1 - i / n) });
    };
    if (e.label === 'CURVED' || e.label === 'CHAIN') up(2, .15);
    else if (e.label === 'SLINGSHOT') {
      up(4, .17);
      this.note({ t, bus: 'wet', type: 'noise', a: .1, d: .3, vol: .12, cut: 700, cut1: 5000, ft: 'bandpass', q: 2, pan: -pan });
    } else if (e.label === 'BACKSTAB') {
      this.note({ t, bus: 'wet', type: 'noise', a: .012, d: .4, vol: .3, cut: 3200, cut1: 8800, cg: .12, ft: 'bandpass', q: 7, pan });
      for (const k of [2.76, 5.4]) this.note({ t, bus: 'wet', f: 1150 * k, a: .003, d: .7, vol: .05, pan });
      const b = this.chord(t)[0];
      this.braam(t, [b, b + 7], .6, .22);
      up(2, .15);
    } else if (e.label === 'FULL CIRCLE') {
      this.boom(t, .35);
      up(8, .17);
    } else if (e.label === 'COMET' || e.kind === 'comet') {
      for (let i = 0; i < 9; i++) this.note({ t: t + .02 + i * .034, bus: 'wet', f: this.tone(14 - i, 74), a: .002, d: .34, vol: .085, pan: i % 2 ? .6 : -.6 });
    }
  },

  blast(e, t, pan) {
    const T = Math.max(t, (this.last.blastT ?? -9) + .08);
    if (T > t + .5) return;
    this.last.blastT = T;
    this.duck(.4, .12, .25, T);
    this.boom(T, .22, pan);
    for (let i = 0; i < 4; i++) this.note({ t: T + .05 + this.rnd() * .3, type: 'noise', a: .001, d: .02 + this.rnd() * .03, vol: .1, cut: 1500 + this.rnd() * 3000, ft: 'bandpass', q: 3, pan: pan + this.rnd() - .5 });
  },

  block(e, t, pan) {
    if (!this.gap('block', .05)) return;
    for (const [k, v, d] of [[1, .3, .24], [1.48, .22, .18], [2.13, .19, .14], [2.77, .13, .1], [4.2, .08, .07]]) this.note({ t, type: k < 2 ? 'triangle' : 'sine', f: 215 * k * (1 + (this.rnd() - .5) * .02), a: .001, d, vol: v, pan });
    this.note({ t, type: 'noise', a: .001, d: .05, vol: .5, cut: 1100, ft: 'bandpass', q: 1.5, pan });
  },

  shield(e, t, pan) {
    this.duck(.6, .1, .2);
    this.note({ t, type: 'noise', bus: 'wet', a: .001, d: .22, vol: .32, cut: 3400, ft: 'highpass', pan });
    this.note({ t, f: 320, f1: 90, g: .06, a: .002, d: .16, vol: .3, pan });
    for (let i = 0; i < 13; i++) {
      const w = i < 4 ? 0 : this.rnd() * .42;
      this.note({ t: t + w, bus: 'wet', f: 1900 + this.rnd() * 4600, a: .001, d: .12 + this.rnd() * .3, vol: .07 * (1 - w), pan: pan + (this.rnd() - .5) * 1.1 });
    }
    this.strum(t + .03, 3, 81, .05, { d: .5, vol: .08 });
  },

  lost(e, t, pan) {
    this.note({ t, bus: 'wet', type: 'triangle', f: this.tone(3, 69), f1: this.tone(0, 38), g: 1, uni: 10, a: .02, h: .3, d: .8, vol: .24, cut: 2600, cut1: 240, vib: 45, pan });
    this.note({ t: t + .55, f: 100, f1: 30, a: .02, d: .7, vol: .4, pan });
  },

  swallow(e, t, pan) {
    if (!this.gap('swallow', .07)) return;
    const v = e.owner === 'boss' ? .6 : 1;
    this.note({ t, bus: 'wet', f: 230, f1: 38, g: .4, a: .008, h: .05, d: .45, vol: .36 * v, pan });
    this.note({ t, bus: 'wet', type: 'noise', a: .02, d: .4, vol: .2 * v, cut: 900, cut1: 90, q: 3, pan });
    this.note({ t: t + .2, f: 62, f1: 118, g: .1, a: .02, d: .16, vol: .26 * v, pan });
  },

  pick(e, t) {
    this.strum(this.grid(0), 3, 69, S16, { d: .7, vol: .14 });
    this.note({ t, bus: 'wet', type: 'noise', a: .3, d: .5, vol: .06, cut: 1200, cut1: 6000, ft: 'bandpass', q: 1.5 });
  },

  perk(e, t) {
    this.duck(.5, .3, .4);
    this.strum(t, 7, 57, .045, { d: 1.3, vol: .17 });
    this.strum(t + .32, 5, 81, .06, { type: 'sine', d: .7, vol: .08 });
    this.note({ t, f: 65, f1: 98, g: .3, a: .01, h: .1, d: .5, vol: .36 });
    this.note({ t, bus: 'wet', type: 'noise', a: .15, d: .7, vol: .1, cut: 1500, cut1: 9000, ft: 'bandpass' });
  },

  focus(e, t) {
    if (!this.gap(`focus${!!e.on}`, .1)) return;
    const f = this.tone(0, 57);
    if (e.on) {
      this.note({ t, bus: 'wet', type: 'sawtooth', f: f * 2, f1: f / 2, g: .4, uni: 9, a: .01, h: .05, d: .5, vol: .12, cut: 3200, cut1: 160 });
      this.note({ t, bus: 'wet', type: 'noise', a: .01, d: .5, vol: .13, cut: 3800, cut1: 180, ft: 'bandpass', q: 1.5 });
      this.note({ t, f: 84, f1: 42, a: .02, d: .55, vol: .3 });
    } else {
      this.note({ t, bus: 'wet', type: 'sawtooth', f: f / 2, f1: f * 2, g: .2, uni: 9, a: .06, h: .1, d: .2, vol: .26, cut: 400, cut1: 4600, cg: .2 });
      this.note({ t, bus: 'wet', type: 'noise', a: .13, d: .18, vol: .3, cut: 300, cut1: 5200, ft: 'bandpass', q: 1.5 });
    }
  },

  heat(e, t) {
    if (!e.quasar) {
      this.note({ t, bus: 'wet', type: 'sawtooth', f: this.tone(2, 57), f1: this.tone(0, 33), g: 1.1, uni: 12, a: .02, h: .2, d: 1.1, vol: .16, cut: 3400, cut1: 120 });
      this.note({ t, bus: 'wet', type: 'noise', a: .02, d: 1.2, vol: .14, cut: 5000, cut1: 200, ft: 'bandpass' });
      return;
    }
    const L = this.stepLen;
    let T = this.next + ((4 - this.n % 4) % 4) * L;
    while (T - t < .34) T += 4 * L;
    if (T - t > 1) T = this.next + Math.max(0, Math.ceil((.4 - (this.next - t)) / L)) * L;
    this.drop = T;
    const up = T - t;
    this.note({ t, type: 'noise', bus: 'wet', a: .001, d: .15, vol: .26, cut: 2200, ft: 'highpass' });
    this.note({ t, bus: 'wet', type: 'noise', a: up * .97, d: .06, vol: .34, cut: 400, cut1: 7500, cg: up, ft: 'bandpass', q: 1.6, must: true });
    this.note({ t, bus: 'wet', type: 'sawtooth', f: hz(46), f1: hz(70), g: up, uni: 16, a: up * .95, d: .06, vol: .2, cut: 500, cut1: 5000, cg: up, must: true });
    this.duck(.25, up, .3);
    this.boom(T, .75);
    this.braam(T, [34, 41, 46, 50], 1.6, .2);
  },

  bosscharge(e, t) {
    this.charge?.cut();
    this.charge = this.note({ t, bus: 'wet', type: 'sawtooth', f: hz(38), f1: hz(63), g: 1.8, uni: 22, a: 1.5, h: .3, d: .3, vol: .24, cut: 260, cut1: 3200, cg: 1.8, q: 4, stop: true, must: true });
    for (let i = 0; i < 9; i++) this.note({ t: t + 1.75 * (1 - (1 - i / 9) ** 1.7), type: 'square', f: hz(i % 2 ? 75 : 69), a: .003, d: .05, vol: .06 + i * .006, cut: 2400 });
  },

  bosshit(e, t, pan) {
    if (!this.form || e.hp <= 0) {
      this.charge?.cut(.015);
      this.charge = null;
    }
    this.duck(.35, .16, .3);
    this.boom(t, .3, pan);
    const up = clamp(8 - num(e.hp, 4), 0, 8);
    this.note({ t, bus: 'grit', type: 'sawtooth', f: 190 + up * 14, f1: 62, g: .35, uni: 25, a: .003, h: .04, d: .5, vol: .4, cut: 1900, cut1: 260, pan });
    for (const k of [1, 2.41, 3.86]) this.note({ t, bus: 'wet', f: 440 * k * 1.03 ** up, a: .001, d: .5 / k + .1, vol: .13 / Math.sqrt(k), pan });
  },

  bossphase(e, t) {
    this.last.phase = t;
    this.duck(.3, .5, .5);
    this.boom(t, .45);
    this.braam(t, [38, 45, 51], 1.5, .26);
    const T = this.grid(2);
    for (let i = 0; i < 6; i++) this.tom(T + i * S16, 100 + i * 14, .3 + i * .04, (i % 2 - .5) * .8, 'fx');
  },

  bossdown(e, t, pan) {
    this.charge?.cut(.01);
    this.charge = null;
    if (e.type === 'bossdown' && this.m.fall !== undefined) {
      this.duck(.08, .9, .4);
      this.boom(t, 1);
      this.note({ t, bus: 'grit', type: 'sawtooth', f: 420, f1: 36, g: 1.1, uni: 30, a: .003, h: .1, d: 1.2, vol: .4, cut: 3800, cut1: 120, must: true });
      this.note({ t: t + .1, bus: 'wet', type: 'triangle', f: hz(86), f1: hz(26), g: 1.3, uni: 14, a: .05, h: .5, d: .8, vol: .24, vib: 40, pan, must: true });
      for (const [i, m] of [93, 89, 86, 84, 81, 77, 74, 72, 69, 65, 62, 57].entries()) this.note({ t: t + .15 + i * .09, bus: 'wet', f: hz(m), a: .003, d: .5, vol: .06, pan: (i % 2 - .5) * 1.4 });
      return;
    }
    this.duck(.08, 2, .9);
    this.boom(t, 1);
    this.note({ t, bus: 'grit', type: 'sawtooth', f: 420, f1: 36, g: 1.1, uni: 30, a: .003, h: .1, d: 1.2, vol: .4, cut: 3800, cut1: 120, must: true });
    this.boom(t + .42, .8);
    this.braam(t + .42, [26, 38, 45, 50], 2.6, .24);
    for (const [i, m] of [50, 57, 62, 66, 69, 74].entries()) this.note({ t: t + .55 + i * .05, bus: 'wet', type: 'sawtooth', f: hz(m), uni: 10, a: .5, h: .7, d: 2.2, vol: .11, cut: 500, cut1: 4200, cg: 1.3, pan: (i / 5 - .5) * 1.4, must: true });
    for (let i = 0; i < 16; i++) this.note({ t: t + .7 + i * .11, bus: 'wet', f: hz([74, 78, 81, 86, 90, 93][Math.floor(this.rnd() * 6)]), a: .003, d: .6, vol: .055, pan: this.rnd() * 1.6 - .8 });
  },

  hurt(e, t, pan) {
    this.duck(.22, .25, .5);
    this.note({ t, bus: 'grit', type: 'square', f: 150, f1: 38, g: .4, uni: 30, a: .002, h: .05, d: .5, vol: .5, cut: 1500, cut1: 150, pan });
    this.boom(t, .3, pan);
    this.note({ t, type: 'noise', a: .001, h: .03, d: .12, vol: .28, cut: 1300, ft: 'bandpass', q: .8, pan });
    this.note({ t, f: 58, f1: 34, a: .01, d: .9, vol: .3 });
  },

  act(e, t) {
    const a = clamp(num(e.act), 0, 2);
    const r = [38, 34, 38][a];
    this.duck(.35, .7, .7);
    this.boom(t, .4 + a * .1);
    this.braam(t, a === 2 ? [26, 38, 44, 50] : [r - 12, r, r + 7], 1.9, .26);
    const T = this.grid(3);
    const notes = [[69, 62, 64, 65, 72], [70, 62, 65, 67, 74], [69, 62, 63, 68, 74]][a];
    for (const [i, x] of notes.entries()) this.note({ t: T + [0, 3, 5, 6, 8][i] * S16, bus: 'wet', type: 'triangle', f: hz(x), uni: 5, a: .01, h: .08, d: i === 4 ? 1.3 : .5, vol: .22 });
  },

  go(e, t) {
    this.tom(t, 70, .6, 0, 'fx');
    this.strum(t, 3, 74, .02, { d: .5, vol: .13 });
  },

  timeup(e, t) {
    this.duck(.4, .3, .4);
    this.boom(t, .25);
    this.note({ t, bus: 'wet', type: 'triangle', f: 440, f1: 110, g: .7, a: .01, h: .1, d: .8, vol: .16 });
  },

  cine(e, t, pan) {
    this.rush?.cut();
    this.duck(.55, .3, .6);
    this.note({ t, bus: 'wet', type: 'noise', a: .03, d: .5, vol: .26, cut: 5000, cut1: 240, ft: 'bandpass', q: 1.2, pan });
    const A = this.note({ t: t + .1, bus: 'wet', type: 'noise', a: 1.45, h: .3, d: .25, vol: .3, cut: 260, cut1: 3800, cg: 1.6, ft: 'bandpass', q: 1.8, stop: true, must: true });
    const B = this.note({ t: t + .1, bus: 'wet', type: 'sawtooth', f: this.tone(0, 38), f1: this.tone(0, 62), g: 1.6, uni: 12, a: 1.4, h: .3, d: .25, vol: .13, cut: 300, cut1: 2400, cg: 1.6, stop: true });
    this.rush = { cut: x => { A?.cut(x); B?.cut(x); } };
  },

  rosary(e, t, pan) {
    this.bead = 0;
    this.stalls();
    this.mix();
    this.duck(.5, .5, .5);
    const ch = this.chord(t);
    const [bass, pad] = ch;
    let m = 61;
    for (let i = 0; i < 9; i++) {
      m = this.climb(m, ch);
      this.note({ t: t + .05 + i * .055, bus: 'wet', type: 'triangle', f: hz(m), a: .003, d: 1, vol: .16, pan: pan * .5 + (i / 8 - .5) });
    }
    const notes = [bass + 24, ...pad.slice(1).map(x => x + 12)];
    for (const [i, x] of notes.entries()) this.note({ t: t + .1, bus: 'choir', type: 'sawtooth', f: hz(x), uni: 9, a: .18, h: .9, d: 1.1, vol: .3, pan: (i / 3 - .5) * 1.2, sing: 1 + i % 2, must: true });
    this.toll(t + .55, 60 + (bass + 24) % 12, { size: .55, major: this.major(ch), pan, vol: .55 });
  },

  bell(e, t, pan) {
    if (!this.gap('bell', .05)) return;
    const ch = this.chord(t);
    const [bass] = ch;
    const left = clamp(num(e.left), 0, 2);
    this.duck(left ? .4 : .28, .3, .6);
    this.toll(t, 48 + bass % 12, { major: this.major(ch), pan, vol: left ? 1 : 1.1, crack: left ? 0 : 1 });
    this.note({ t: t + .02, bus: 'wet', type: 'noise', a: .08, d: .55, vol: .14, cut: 500, cut1: 5200, ft: 'bandpass', q: 1.4, pan: -pan });
    if (left !== 0) return;
    this.boom(t, .4, pan);
    for (let i = 0; i < 6; i++) this.note({ t: t + .03 + .5 * (i / 6) ** 1.6, bus: 'wet', type: 'square', f: 310 + 47 * (i % 3), a: .001, d: .05, vol: .1 * (1 - i / 7), cut: 2400, ft: 'bandpass', q: 3, pan });
    this.strum(t + .1, 4, 74, .06, { d: .7, vol: .11 });
  },

  bossform(e, t, pan) {
    this.stalls();
    this.form = 1;
    this.charge?.cut(.02);
    this.charge = null;
    this.duck(.2, .5, .35);
    if (t - (this.last.phase ?? -9) > .3) this.boom(t, .6, pan);
    this.braam(t, [38, 45, 50, 53], 1.3, .2);
    for (let i = 0; i < 10; i++) this.note({ t: t + .02 + i * .035, bus: 'wet', f: 5200 * .86 ** i, a: .001, d: .22, vol: .07, pan: pan + (i % 2 - .5) });
    for (const [i, m] of [62, 69, 74, 77].entries()) this.note({ t: t + .04, bus: 'choir', type: 'sawtooth', f: hz(m - 2), f1: hz(m), g: .16, uni: 14, a: .03, h: .35, d: .8, vol: .34, pan: (i / 3 - .5) * 1.2, sing: 1 + i % 2, must: true });
  },

  collide(e, t) {
    this.stalls();
    if (e.k === 'open') {
      this.toll(t, 38, { size: 1.2 });
      this.note({ t: t + .02, bus: 'wet', type: 'noise', a: 1.05, d: .05, vol: .2, cut: 180, cut1: 5600, cg: 1.1, ft: 'bandpass', q: 1.2, must: true });
    } else if (e.k === 'start') {
      this.charge?.cut(.02);
      this.rush?.cut(.02);
      this.charge = this.rush = null;
      this.pair?.cut();
      this.fell = true;
      this.mix();
      this.dk = { until: 0, depth: 1 };
      this.duckG.gain.cancelScheduledValues(t);
      this.duckG.gain.setTargetAtTime(0, t, .08);
      const T = Math.max(.5, MERGE - clamp(num(this.m.fall), 0, MERGE) - .36);
      const parts = [this.chirp(t, T)];
      for (const [i, [m, goal]] of [[38, 57], [45, 61], [50, 64], [53, 69], [57, 70], [62, 73]].entries()) parts.push(this.note({ t: t + .02, bus: 'choir', type: 'sawtooth', f: hz(m), f1: hz(goal), g: T, uni: 9 + i, a: .93 * T, h: .05 * T, d: .05, vol: .62, pan: (i / 5 - .5) * 1.3, sing: 1 + i % 2, stop: true, must: true }));
      parts.push(this.note({ t: t + .02, bus: 'fx', type: 'noise', a: .96 * T, d: .05, vol: .2, cut: 160, cut1: 5200, cg: T, ft: 'bandpass', q: 1.2, stop: true, must: true }));
      this.pairEnd = t + T;
      this.pair = { cut: x => { for (const part of parts) part?.cut(x); } };
    } else if (e.k === 'merge') {
      this.fell = true;
      this.mix();
      this.duckG.gain.setTargetAtTime(1, t + .6, .4);
      const early = !!this.pair && this.c.currentTime < this.pairEnd + .1;
      this.pair?.cut(.012);
      this.pair = null;
      const T = t + (early ? .16 : 0);
      this.boom(T, .8);
      const ring = this.toll(T, 50, { size: 1.9, major: true, vol: 1, stop: true });
      ring.push(this.note({ t: T, bus: 'wet', f: hz(26), a: .01, d: 7, vol: .3, stop: true, must: true }));
      for (const [i, m] of [50, 57, 62, 66, 69, 74, 78].entries()) ring.push(this.note({ t: T + .1 + i * .03, bus: 'choir', type: 'sawtooth', f: hz(m), uni: 8 + i, a: .4, h: 1.1, d: 2.2, vol: .5, pan: (i / 6 - .5) * 1.4, sing: 1 + i % 2, stop: true, must: true }));
      this.ring = { cut: x => { for (const part of ring) part?.cut(x); } };
    }
  },

  impact(e, t, pan) {
    this.rush?.cut(.012);
    this.rush = null;
    this.duck(.25, .3, .5);
    this.boom(t, .5, pan);
    this.strum(t, 6, 57, .012, { type: 'sawtooth', d: 1.1, vol: .1, cut: 3800, cut1: 400 });
    this.strum(this.grid(1), 5, 76, S16, { d: .6, vol: .12 });
  },

  over(e, t) {
    this.charge?.cut();
    this.rush?.cut();
    this.charge = this.rush = null;
    this.pair?.cut();
    this.ring?.cut(.35);
    this.pair = this.ring = null;
    this.duck(.25, 1.2, 1.2);
    this.boom(t, .4);
    for (const [i, m] of [41, 53, 57, 60, 64, 67, 72, 76].entries()) this.note({ t: t + i * .07, bus: 'wet', type: i < 2 ? 'sawtooth' : 'triangle', f: hz(m), uni: 4, a: .01, h: .3, d: 2.4, vol: .15, cut: i < 2 ? 700 : 5000, pan: (i % 2 - .5) * .7 });
    if (e.winner === 0 || e.winner === 1) {
      for (const [i, m] of [72, 77, 81, 84].entries()) this.note({ t: t + .5 + i * S16 * 1.5, bus: 'wet', type: 'sawtooth', f: hz(m), uni: 8, a: .01, h: .1, d: i === 3 ? 1.4 : .3, vol: .16, cut: 3600, cut1: 900, pan: e.winner === 1 ? .3 : -.3 });
    }
  },
};

FX.charge = FX.bosscharge;
FX.rivaldown = FX.bossdown;