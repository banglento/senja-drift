// Suara: semua disintesis WebAudio, tanpa file.
// Mesin mendengung mengikuti kecepatan, ban mencicit saat drift,
// bip untuk hitung mundur, dan desing saat boost.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Derau putih untuk cicit ban, loop terus, gain 0 saat tidak drift.
      const len = ctx.sampleRate * 1;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      band.Q.value = 4;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, when = 0) {
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      const t = ctx.currentTime + when;
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Suara gagal tidak boleh mematikan game.
    }
  }

  return {
    /** Dipanggil dari gesture pertama (klik/Enter): membuka AudioContext. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    engine(speed01, drifting) {
      if (!ctx || muted) return;
      try {
        if (ctx.state === 'suspended') return;
        engineOsc.frequency.value = 55 + speed01 * 165;
        engineGain.gain.value = 0.028 + speed01 * 0.035;
        skidGain.gain.value = drifting ? 0.05 : 0;
      } catch {
        // Abaikan.
      }
    },
    count(final) {
      if (ensure()) beep(final ? 880 : 440, final ? 0.5 : 0.18);
    },
    boost() {
      if (ensure()) beep(1200, 0.35);
    },
    lap() {
      if (ensure()) {
        beep(660, 0.12);
        beep(880, 0.2, 0.12);
      }
    },
    finish() {
      if (ensure()) {
        beep(523, 0.16);
        beep(659, 0.16, 0.16);
        beep(784, 0.34, 0.32);
      }
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        skidGain.gain.value = 0;
      }
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
