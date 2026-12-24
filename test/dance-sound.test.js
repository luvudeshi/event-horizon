import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from '../src/audio.js';
import { HOUR } from '../src/twin.js';

class RecordingParam {
  constructor(value = 0) { this.value = value; }
  setValueAtTime(value) { this.value = value; }
  linearRampToValueAtTime(value) { this.value = value; }
  exponentialRampToValueAtTime(value) { this.value = value; }
  setTargetAtTime(value) { this.value = value; }
  cancelScheduledValues() {}
  connect() {}
  disconnect() {}
}

class RecordingNode {
  constructor(context, kind) {
    this.context = context;
    this.kind = kind;
    this.gain = new RecordingParam();
    this.frequency = new RecordingParam();
    this.detune = new RecordingParam();
    this.Q = new RecordingParam();
    this.delayTime = new RecordingParam();
    this.pan = new RecordingParam();
    this.offset = new RecordingParam();
    this.threshold = new RecordingParam();
    this.knee = new RecordingParam();
    this.ratio = new RecordingParam();
    this.attack = new RecordingParam();
    this.release = new RecordingParam();
  }
  connect() {}
  disconnect() {}
  start(at = 0) { this.context.started.push({ kind: this.kind, type: this.type, at, frequency: this.frequency.value }); }
  stop(at) { this.context.stopped.push({ kind: this.kind, at }); }
}

class RecordingContext {
  constructor() {
    this.currentTime = 0;
    this.sampleRate = 8000;
    this.destination = new RecordingNode(this, 'destination');
    this.started = [];
    this.stopped = [];
  }
  node(kind) { return new RecordingNode(this, kind); }
  createGain() { return this.node('gain'); }
  createBiquadFilter() { return this.node('filter'); }
  createWaveShaper() { return this.node('waveshaper'); }
  createDynamicsCompressor() { return this.node('compressor'); }
  createConvolver() { return this.node('convolver'); }
  createDelay() { return this.node('delay'); }
  createStereoPanner() { return this.node('panner'); }
  createOscillator() { return this.node('oscillator'); }
  createConstantSource() { return this.node('constant'); }
  createBufferSource() { return this.node('buffer-source'); }
  createBuffer(channels, length) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { getChannelData: channel => data[channel] };
  }
}

function recordingSound() {
  const sound = new Sound(), context = new RecordingContext(), notes = [], music = [];
  sound.boot(context);
  sound.seed = 17;
  const note = sound.note.bind(sound), step = sound.step.bind(sound);
  let inMusic = false;
  sound.note = options => {
    notes.push(options);
    if (inMusic) music.push(options);
    return note(options);
  };
  sound.step = t => {
    inMusic = true;
    try { return step(t); }
    finally { inMusic = false; }
  };
  return { sound, context, notes, music };
}

const mood = (fall, dance) => ({ scene: 'play', heat: .8, quasar: 0, focus: 0, act: 1, choir: 0, fall, dance });

test('dance music plays as quasar, then only the merge ring follows the falling silence', () => {
  const prelude = recordingSound();
  prelude.sound.mood(mood(0, false));
  assert.equal(prelude.music.length, 0);

  const { sound, context, notes, music } = recordingSound();
  sound.mood(mood(2.1, true));
  assert.equal(sound.want, 'quasar');
  assert.equal(sound.falling, false);
  assert.ok(music.some(note => note.bus === 'lead'), 'quasar lead is scheduled during the dance');
  assert.ok(music.filter(note => note.bus === 'choir').length >= 3, 'full choir is scheduled during the dance');
  assert.equal(sound.lid.frequency.value, 18000, 'the dance has no lid');

  context.currentTime = .5;
  sound.mood(mood(12.9, true));
  sound.play({ type: 'collide', k: 'start' });
  assert.ok(Math.abs(sound.pairEnd - (context.currentTime + .005 + HOUR.merge - 12.9 - .36)) < 1e-9);
  const afterStart = music.length;
  context.currentTime = 1.2;
  sound.tick();
  assert.equal(music.length, afterStart);

  sound.mood(mood(16.1, false));
  const beforeMerge = notes.length;
  sound.play({ type: 'collide', k: 'merge' });
  assert.ok(notes.length > beforeMerge, 'merge schedules its ring');
  assert.ok(sound.ring);
  context.currentTime = 2.5;
  sound.tick();
  assert.equal(music.length, afterStart);
});

test('opening and BETWEEN cues play, and fall events are safe', () => {
  const { sound, context, notes } = recordingSound();
  sound.mood(mood(2.1, true));
  const fell = sound.fell;
  const tolls = [], toll = sound.toll.bind(sound);
  sound.toll = (t, pitch, options) => { tolls.push([pitch, options]); return toll(t, pitch, options); };
  sound.play({ type: 'collide', k: 'open' });
  assert.equal(sound.fell, fell, 'opening does not mark the seraph as fallen');
  assert.deepEqual(tolls, [[38, { size: 1.2 }]]);
  assert.ok(notes.some(note => note.type === 'noise' && note.a === 1.05 && note.cg === 1.1), 'opening schedules a rising breath');

  const before = notes.length;
  sound.play({ type: 'hit', label: 'BETWEEN', combo: 1, kind: 'drifter' });
  const pair = notes.slice(before).filter(note => note.g === .35 && (note.pan === -1 || note.pan === 1));
  assert.equal(pair.length, 2);
  assert.equal(pair[1].f / pair[0].f, 1.5);
  assert.equal(pair[0].f1, pair[1].f1);

  assert.doesNotThrow(() => sound.play({ type: 'swallow', owner: -1, at: [0, 0, 0] }));
  assert.doesNotThrow(() => sound.play({ type: 'gone', kind: 'plume', at: [0, 0, 0] }));
  assert.ok(context.started.length > 0);
});