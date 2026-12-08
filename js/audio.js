(function () {
  'use strict';

  const GoDojo = (window.GoDojo = window.GoDojo || {});

  let audioCtx = null;
  let enabled = true;

  function getCtx() {
    if (!enabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function playStone(pitchOffset) {
    const ctx = getCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      // Short wooden clack impulse
      const baseFreq = 260 + (pitchOffset || 0) + (Math.random() * 28 - 14);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * 2.1, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.045);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(880, now);
      filter.Q.setValueAtTime(1.4, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.06);
    } catch (_) {}
  }

  function playCapture() {
    playStone(40);
    setTimeout(function () {
      playStone(-30);
    }, 55);
  }

  function playTone(freq, duration, delay, vol) {
    const ctx = getCtx();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(vol || 0.1, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch (_) {}
  }

  function playSuccess() {
    playTone(523.25, 0.16, 0, 0.1);
    playTone(659.25, 0.22, 0.09, 0.11);
    playTone(783.99, 0.28, 0.18, 0.1);
  }

  function playAlert() {
    playTone(330, 0.14, 0, 0.08);
    playTone(293.66, 0.16, 0.1, 0.07);
  }

  GoDojo.Audio = {
    setEnabled(val) {
      enabled = !!val;
    },
    isEnabled() {
      return enabled;
    },
    playStone,
    playCapture,
    playSuccess,
    playAlert
  };
})();
