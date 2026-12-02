// MONSOON GARDEN — synthesized audio: WebAudio oscillators and shaped
// noise only. Rain is a looped filtered-noise wash whose gain follows the
// weather; thunder is the same noise slowed and dropped an octave in
// character. The music is a slow marimba-like pattern that stays out of
// the way of the weather.
'use strict';

const AudioSys = (() => {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let rainGain = null;
  let rainSrc = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.13;
      musicGain.connect(master);
      // The rain: white noise through a lowpass, looping forever, gain set
      // by setRain() as the weather changes.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      rainSrc = ctx.createBufferSource();
      rainSrc.buffer = buffer;
      rainSrc.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(lp);
      lp.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, when) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq, when) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const len = Math.max(1, (dur * ctx.sampleRate) | 0);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 900;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  const SCALE = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33];
  const PATTERN = [0, 2, 4, 3, 1, 2, 5, 4, 0, 2, 4, 3, 2, 1, 2, -1];
  function musicTick() {
    if (!ctx || muted) return;
    const idx = PATTERN[musicStep % PATTERN.length];
    musicStep++;
    if (idx < 0) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = SCALE[idx];
    gain.gain.setValueAtTime(0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
    osc.connect(gain);
    gain.connect(musicGain);
    osc.start(t0);
    osc.stop(t0 + 0.36);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    startMusic() { if (!ensure() || musicTimer) return; musicStep = 0; musicTimer = setInterval(musicTick, 265); },
    stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } },
    setRain(level) { if (ensure() && rainGain) rainGain.gain.setTargetAtTime(muted ? 0 : level * 0.14, ctx.currentTime, 0.6); },
    thunder() { noise(1.4, 0.5, 120); tone(55, 1.2, 'sine', 0.3, 34, 0.05); },
    plant() { tone(340, 0.09, 'triangle', 0.22, 220); noise(0.06, 0.1, 600); },
    water() { noise(0.32, 0.22, 1600); tone(820, 0.2, 'sine', 0.05, 300); },
    harvest() { tone(620, 0.08, 'triangle', 0.2, 880); tone(930, 0.12, 'triangle', 0.16, null, 0.06); },
    coin() { tone(1180, 0.07, 'square', 0.1); tone(1560, 0.14, 'square', 0.09, null, 0.06); },
    flick() { noise(0.08, 0.24, 2400); tone(900, 0.08, 'sine', 0.12, 300); },
    quack() { tone(210, 0.11, 'sawtooth', 0.13, 140); tone(190, 0.1, 'sawtooth', 0.11, 130, 0.13); },
    buy() { tone(740, 0.09, 'triangle', 0.18); tone(990, 0.14, 'triangle', 0.16, null, 0.07); },
    deny() { tone(190, 0.14, 'square', 0.1, 150); },
    dawn() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, null, i * 0.09)); },
    dusk() { [784, 659, 523, 392].forEach((f, i) => tone(f, 0.26, 'triangle', 0.13, null, i * 0.11)); },
    click() { tone(660, 0.05, 'sine', 0.13); },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() { return muted; },
  };
})();
