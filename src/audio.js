// Procedural sound. No audio files, so nothing here carries a third-party licence.
export class AudioBus {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ambientStarted = false;
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.ambientStarted) this.startAmbient();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.03);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  startAmbient() {
    if (!this.ctx) return;
    this.ambientStarted = true;
    const ctx = this.ctx;
    const pad = ctx.createGain();
    pad.gain.value = 0.045;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    pad.connect(filter);
    filter.connect(this.master);

    const notes = [110, 164.81, 196, 246.94];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = 0.35;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.03 + i * 0.017;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.18;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      osc.connect(g);
      g.connect(pad);
      osc.start();
      lfo.start();
    });

    // Soft wind.
    const bufferSize = 2 * ctx.sampleRate;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.035;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.master);
    noise.start();
  }

  tone({ freq = 440, dur = 0.18, type = 'sine', gain = 0.12, slide = 0, delay = 0 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  pickup(combo = 0) {
    const base = 620 + combo * 40;
    this.tone({ freq: base, dur: 0.16, type: 'triangle', gain: 0.09 });
    this.tone({ freq: base * 1.5, dur: 0.22, type: 'sine', gain: 0.06, delay: 0.05 });
  }

  deposit() {
    [392, 494, 587, 784].forEach((f, i) => this.tone({ freq: f, dur: 0.35, type: 'sine', gain: 0.07, delay: i * 0.07 }));
  }

  dash() {
    this.tone({ freq: 280, dur: 0.16, type: 'sawtooth', gain: 0.035, slide: 220 });
  }

  hurt() {
    this.tone({ freq: 160, dur: 0.28, type: 'square', gain: 0.05, slide: -80 });
  }

  step() {
    this.tone({ freq: 90 + Math.random() * 30, dur: 0.05, type: 'triangle', gain: 0.018 });
  }

  win() {
    [523, 659, 784, 988, 1175].forEach((f, i) => this.tone({ freq: f, dur: 0.55, type: 'triangle', gain: 0.07, delay: i * 0.12 }));
  }

  lose() {
    [330, 262, 196].forEach((f, i) => this.tone({ freq: f, dur: 0.5, type: 'sine', gain: 0.07, delay: i * 0.18 }));
  }
}
