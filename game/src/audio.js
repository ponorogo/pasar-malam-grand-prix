// All sound is synthesised live with WebAudio oscillators — no audio files.
// A soft gamelan-flavoured pentatonic loop, a puttering cart engine whose pitch
// follows your speed, and one-shot stingers for items, hits and the finish.
import { clamp } from './config.js';

export class FairAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  /** Must be called from a user gesture; safe to call again. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned sawtooths through a lowpass, pitch set per frame.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    this.engineOsc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** speedRatio 0..1 (boost pushes past 1); racing=false fades the engine out. */
  updateEngine(speedRatio, racing, dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const pitch = 55 + clamp(speedRatio, 0, 1.3) * 165;
    this.engineOsc.frequency.setTargetAtTime(pitch, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(pitch * 0.5 + 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.028 + clamp(speedRatio, 0, 1) * 0.03 : 0, t, 0.12);
    if (racing) this.updateMusic(dt);
  }

  // Original pentatonic loop (slendro-flavoured): plucked sine + a soft gong each bar.
  updateMusic(dt) {
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.34;
    const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3];
    const melody = [4, 5, 4, 2, 3, 4, 1, 2, 4, 5, 6, 5, 4, 3, 2, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 4, 3, 2, 1, 2, 0, -1];
    const step = melody[this.noteIndex % melody.length];
    if (this.noteIndex % 16 === 0) this.tone(130.8, 1.6, 'sine', 0.05); // gong
    if (step >= 0) {
      this.tone(scale[step], 0.5, 'sine', 0.045);
      this.tone(scale[step] * 2, 0.22, 'triangle', 0.014);
    }
    this.noteIndex += 1;
  }

  tone(freq, seconds, type = 'sine', volume = 0.08, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  countdownBeep(final) {
    this.tone(final ? 880 : 440, final ? 0.55 : 0.18, 'square', 0.06);
  }

  pickup() {
    this.tone(660, 0.12, 'triangle', 0.07);
    this.tone(880, 0.12, 'triangle', 0.07, null, 0.07);
    this.tone(1320, 0.2, 'triangle', 0.07, null, 0.14);
  }

  boost() { this.tone(300, 0.55, 'sawtooth', 0.05, 980); }
  launch() { this.tone(900, 0.4, 'sawtooth', 0.045, 240); }
  drop() { this.tone(500, 0.18, 'sine', 0.06, 180); }
  shieldUp() { this.tone(520, 0.35, 'sine', 0.06, 1040); }
  shieldBreak() { this.tone(1400, 0.25, 'square', 0.05, 500); }
  spinHit() {
    this.tone(700, 0.5, 'square', 0.055, 140);
    this.tone(180, 0.3, 'sine', 0.09, 60);
  }
  explosion() {
    this.tone(160, 0.6, 'sawtooth', 0.1, 40);
    this.tone(90, 0.7, 'sine', 0.12, 35);
  }
  driftReady() { this.tone(1180, 0.14, 'triangle', 0.05); }
  lapBell(finalLap) {
    this.tone(finalLap ? 1568 : 1046, 0.5, 'sine', 0.07);
    this.tone(finalLap ? 2093 : 1568, 0.6, 'sine', 0.05, null, 0.12);
  }
  bump() { this.tone(120, 0.12, 'sine', 0.07, 70); }
  finishFanfare() {
    const notes = [523.3, 659.3, 784.0, 1046.5, 784.0, 1046.5];
    notes.forEach((freq, i) => this.tone(freq, 0.42, 'triangle', 0.08, null, i * 0.14));
  }
}
