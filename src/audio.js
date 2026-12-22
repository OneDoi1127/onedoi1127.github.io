/* ==========================================================================
 *  日长 · 环境声（纯 WebAudio 合成，无音频文件）
 *  雨 = 带通噪声 + 高频沙沙；风 = 低频噪声 + 慢 LFO；晴/暮 = 暖垫音；
 *  雾/夜 = 更轻的噪声与低音长音。只在用户点击后启动。
 * ========================================================================== */

export class Ambience {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseGain = null;
    this.filter = null;
    this.padGain = null;
    this.on = false;
    this.mood = 'sunny';
    this.nodes = [];
  }

  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // gently filtered noise loop (2s buffer)
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2 + white * 0.25;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 700;
    this.filter.Q.value = 0.4;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0.25;
    src.connect(this.filter); this.filter.connect(this.noiseGain); this.noiseGain.connect(this.master);
    src.start();

    // slow LFO on noise level (wind breathing)
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.11;
    lfo.connect(lfoGain); lfoGain.connect(this.noiseGain.gain);
    lfo.start();

    // warm pad: two detuned sines
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.05;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass'; padFilter.frequency.value = 480;
    this.padGain.connect(padFilter); padFilter.connect(this.master);
    [110, 164.81, 220].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 1 ? 'triangle' : 'sine';
      osc.frequency.value = f * (i === 1 ? 1.003 : 1);
      const g = ctx.createGain();
      g.gain.value = [0.4, 0.22, 0.18][i];
      osc.connect(g); g.connect(this.padGain);
      osc.start();
      this.nodes.push(osc);
    });
    this.nodes.push(src, lfo);
    return true;
  }

  setMood(moodKey) {
    this.mood = moodKey;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const cfg = {
      sunny: { type: 'lowpass', freq: 900, noise: 0.22, pad: 0.055 },
      mist: { type: 'lowpass', freq: 520, noise: 0.18, pad: 0.045 },
      rain: { type: 'bandpass', freq: 1500, noise: 0.42, pad: 0.03 },
      wind: { type: 'lowpass', freq: 380, noise: 0.48, pad: 0.03 },
      dusk: { type: 'lowpass', freq: 760, noise: 0.2, pad: 0.06 },
      night: { type: 'lowpass', freq: 320, noise: 0.16, pad: 0.07 },
    }[moodKey] || { type: 'lowpass', freq: 700, noise: 0.22, pad: 0.05 };
    this.filter.type = cfg.type;
    this.filter.frequency.setTargetAtTime(cfg.freq, t, 0.6);
    this.filter.Q.setTargetAtTime(cfg.type === 'bandpass' ? 0.7 : 0.3, t, 0.4);
    this.noiseGain.gain.setTargetAtTime(cfg.noise, t, 0.8);
    this.padGain.gain.setTargetAtTime(cfg.pad, t, 0.8);
  }

  async toggle(moodKey) {
    if (!this.ctx && !this.init()) return false;
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.on = !this.on;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(this.on ? 0.9 : 0, t + (this.on ? 1.4 : 0.5));
    if (this.on) this.setMood(moodKey || this.mood);
    return this.on;
  }
}
