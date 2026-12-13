// Synthesized sound for Lanternfall — no audio files, everything is WebAudio.
// A soft night pad and crickets underfoot, footsteps, shard chimes, a warm
// fanfare at the gate. Sound starts on the first user gesture (browser rule)
// and M mutes it.

export class NightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.9;
    return this.muted;
  }

  tone({ freq, end, type = 'sine', dur = 0.25, gain = 0.15, delay = 0 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end) osc.frequency.exponentialRampToValueAtTime(end, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noiseBurst({ dur = 0.08, gain = 0.06, freq = 900 }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  startAmbience() {
    // Slow two-chord pad (Am9 -> Fmaj7) breathing under the whole game.
    const chords = [[220, 261.63, 329.63, 493.88], [174.61, 220, 261.63, 329.63]];
    let step = 0;
    const playChord = () => {
      if (!this.ctx) return;
      for (const freq of chords[step % chords.length]) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const t0 = this.ctx.currentTime;
        osc.type = 'triangle'; osc.frequency.value = freq;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.022, t0 + 2.2);
        g.gain.linearRampToValueAtTime(0, t0 + 6.5);
        osc.connect(g).connect(this.master);
        osc.start(t0); osc.stop(t0 + 6.6);
      }
      step++;
      this.padTimer = setTimeout(playChord, 5800);
    };
    playChord();
    // Sparse crickets: tiny high pulses at random intervals.
    const chirp = () => {
      if (!this.ctx) return;
      const base = 4200 + Math.random() * 700;
      for (let i = 0; i < 3; i++) {
        this.tone({ freq: base, type: 'sine', dur: 0.05, gain: 0.012, delay: i * 0.09 });
      }
      this.cricketTimer = setTimeout(chirp, 1400 + Math.random() * 3200);
    };
    chirp();
  }

  footstep() { this.noiseBurst({ dur: 0.06, gain: 0.035, freq: 700 }); }
  bump() { this.tone({ freq: 110, end: 70, type: 'triangle', dur: 0.12, gain: 0.1 }); }
  click() { this.tone({ freq: 660, type: 'triangle', dur: 0.08, gain: 0.08 }); }
  shard() {
    [1318.5, 1568, 2093].forEach((f, i) =>
      this.tone({ freq: f, type: 'sine', dur: 0.5, gain: 0.11, delay: i * 0.07 }));
  }
  goldenKey() { // bright unlock arpeggio
    [880, 1108.7, 1318.5, 1760].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.55, gain: 0.13, delay: i * 0.08 }));
  }
  portalHop() { this.tone({ freq: 320, end: 1280, type: 'sine', dur: 0.42, gain: 0.13 }); }
  lockedGate() { this.tone({ freq: 196, end: 147, type: 'square', dur: 0.22, gain: 0.07 }); }
  oilFlask() { this.tone({ freq: 523.25, end: 783.99, type: 'sine', dur: 0.35, gain: 0.11 }); }
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.tone({ freq: f, type: 'triangle', dur: 0.85, gain: 0.14, delay: i * 0.13 }));
    this.tone({ freq: 261.63, type: 'sine', dur: 1.6, gain: 0.1, delay: 0.1 });
  }
}
