// All sound is synthesized with WebAudio — no audio files, no network.
// The synth starts on the first user gesture (browser autoplay policy).
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.32;
      master.connect(ctx.destination);
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  // A minor-pentatonic bass pulse + sparkle arpeggio, one step per call.
  const BASS = [55, 0, 55, 0, 65.41, 0, 49, 0, 55, 0, 82.41, 0, 73.42, 65.41, 49, 0];
  const ARP = [440, 523.25, 659.25, 880, 659.25, 523.25];
  function musicTick(dt) {
    if (!ctx || muted) return;
    musicTimer -= dt;
    if (musicTimer > 0) return;
    musicTimer = 0.21;
    const b = BASS[musicStep % BASS.length];
    if (b) tone(b, 0.2, 'triangle', 0.16);
    if (musicStep % 2 === 0) tone(ARP[(musicStep / 2 | 0) % ARP.length], 0.16, 'sine', 0.05);
    musicStep++;
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get isMuted() { return muted; },
    shoot() { tone(720 + Math.random() * 120, 0.09, 'square', 0.08, 240); },
    boom(big) { noise(big ? 0.5 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1400); tone(90, 0.3, 'sine', 0.25, 40); },
    pickup() { tone(880, 0.08, 'sine', 0.12, 1320); },
    hurt() { tone(160, 0.35, 'sawtooth', 0.3, 55); noise(0.2, 0.25, 700); },
    relic() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'sine', 0.14), i * 55)); },
    bossWarn() { tone(110, 0.6, 'sawtooth', 0.22, 55); tone(165, 0.6, 'sawtooth', 0.14, 82); },
    waveClear() { [392, 523.25, 659.25].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.16), i * 80)); },
    musicTick,
  };
}
