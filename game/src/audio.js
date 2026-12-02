// All sound is synthesized with WebAudio: an engine hum that follows the
// speed, and short blips for coins, crashes, nitro and lap fanfares. No
// audio files, no network. The context starts on the first key or click,
// so the game is silent (and error-free) in a headless screenshot run.
export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 400;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(freqA, freqB, duration, type, volume) {
    if (!context || muted) return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqA, context.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), context.currentTime + duration);
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + duration);
    } catch {
      // Audio is decoration: a failure never stops the race.
    }
  }

  function noise(duration, volume, filterFreq) {
    if (!context || muted || !noiseBuffer) return;
    try {
      const source = context.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      source.start();
      source.stop(context.currentTime + duration);
    } catch {
      // Audio is decoration: a failure never stops the race.
    }
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** The engine note follows speed; call every frame while racing. */
    engine(speed, racing) {
      if (!context || muted) return;
      try {
        const target = racing ? 0.05 + Math.min(0.1, speed / 9000) : 0;
        engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(55 + speed * 0.22, context.currentTime, 0.08);
        engineFilter.frequency.setTargetAtTime(320 + speed * 1.4, context.currentTime, 0.08);
      } catch {
        // Ignore.
      }
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    coin() { blip(880, 1320, 0.12, 'sine', 0.16); },
    crash() { noise(0.25, 0.3, 300); blip(160, 50, 0.25, 'square', 0.12); },
    nitro() { noise(0.5, 0.2, 2400); },
    oil() { blip(300, 90, 0.4, 'sine', 0.14); },
    lap() { blip(523, 523, 0.1, 'triangle', 0.18); setTimeout(() => blip(659, 659, 0.1, 'triangle', 0.18), 110); setTimeout(() => blip(784, 784, 0.18, 'triangle', 0.2), 220); },
    count(final) { blip(final ? 880 : 440, final ? 880 : 440, final ? 0.3 : 0.12, 'square', 0.12); },
    finish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.22, 'triangle', 0.2), i * 140)); },
  };
}
