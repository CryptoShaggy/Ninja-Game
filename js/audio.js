'use strict';
// Alle Töne und die Musik werden live mit WebAudio erzeugt – keine Sounddateien nötig.
const Sound = (() => {
  let ctx = null, master = null, sfxGain = null, musicGain = null, noiseBuf = null;
  let muted = false, theme = 'normal', musicTimer = null, nextTime = 0, step = 0;
  const last = {};

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.2; musicGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nextTime = ctx.currentTime + 0.1;
    musicTimer = setInterval(schedule, 40);
  }

  function tone(freq, dur, o = {}) {
    if (!ctx) return;
    const t = o.at != null ? o.at : ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * o.slide), t + dur);
    const vol = o.vol != null ? o.vol : 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(o.dest || sfxGain);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function noise(dur, o = {}) {
    if (!ctx) return;
    const t = o.at != null ? o.at : ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(o.dest || sfxGain);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  const SFX = {
    throw()  { noise(0.25, { filter: 'bandpass', freq: 700, freqEnd: 3200, q: 2, vol: 0.28 }); },
    hit()    { tone(1100, 0.07, { type: 'square', vol: 0.07, slide: 0.5 }); noise(0.06, { filter: 'highpass', freq: 3000, vol: 0.12 }); },
    wood()   { noise(0.2, { freq: 900, freqEnd: 300, vol: 0.4 }); tone(190, 0.14, { type: 'triangle', vol: 0.22, slide: 0.6 }); },
    ice()    { [0, 0.04, 0.09].forEach((d, i) => tone(1900 + i * 450, 0.28, { vol: 0.08, delay: d })); noise(0.15, { filter: 'highpass', freq: 4000, vol: 0.18 }); },
    stone()  { tone(300, 0.14, { type: 'square', vol: 0.1, slide: 0.7 }); noise(0.12, { freq: 1500, vol: 0.2 }); },
    clank()  { tone(1400, 0.12, { type: 'triangle', vol: 0.12, slide: 0.8 }); tone(2100, 0.08, { vol: 0.06 }); },
    explode(){ noise(0.8, { freq: 1500, freqEnd: 60, vol: 0.7 }); tone(110, 0.55, { vol: 0.55, slide: 0.35 }); },
    poof()   { noise(0.35, { filter: 'bandpass', freq: 700, freqEnd: 180, vol: 0.35 }); tone(420, 0.22, { type: 'triangle', vol: 0.12, slide: 2.2 }); },
    clonk()  { tone(700, 0.18, { type: 'square', vol: 0.1, slide: 0.6 }); tone(1050, 0.12, { type: 'triangle', vol: 0.1 }); },
    thud()   { tone(90, 0.15, { vol: 0.25, slide: 0.6 }); noise(0.1, { freq: 400, vol: 0.15 }); },
    boss()   { tone(150, 0.35, { type: 'sawtooth', vol: 0.16, slide: 0.55 }); noise(0.2, { freq: 800, vol: 0.2 }); },
    jump()   { tone(160, 0.4, { type: 'triangle', vol: 0.2, slide: 2.5 }); },
    select() { tone(660, 0.06, { type: 'square', vol: 0.06 }); },
    move()   { tone(520, 0.04, { type: 'triangle', vol: 0.08 }); },
    split()  { tone(900, 0.16, { type: 'triangle', vol: 0.12, slide: 1.8 }); tone(1350, 0.12, { vol: 0.06, delay: 0.03 }); },
    dash()   { tone(260, 0.35, { type: 'sawtooth', vol: 0.12, slide: 7 }); noise(0.3, { filter: 'highpass', freq: 2000, vol: 0.2 }); },
    refill() { [784, 988, 1175].forEach((f, i) => tone(f, 0.15, { type: 'triangle', vol: 0.12, delay: i * 0.07 })); },
    win()    { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i === 4 ? 0.6 : 0.22, { type: 'triangle', vol: 0.2, delay: i * 0.11 })); },
    lose()   { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.18, delay: i * 0.2 })); },
    taunt()  { tone(500, 0.1, { type: 'square', vol: 0.05, slide: 1.3 }); tone(650, 0.1, { type: 'square', vol: 0.05, delay: 0.12, slide: 0.8 }); },
  };

  function play(name) {
    if (!ctx || muted || !SFX[name]) return;
    const now = ctx.currentTime;
    if (last[name] && now - last[name] < 0.045) return;
    last[name] = now;
    SFX[name]();
  }

  // ---------- Musik ----------
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const MEL = [69, 0, 72, 0, 74, 0, 76, 74, 72, 0, 69, 0, 67, 0, 69, 0,
               76, 0, 79, 0, 76, 74, 72, 0, 74, 0, 72, 69, 67, 0, 69, 0];
  const BOSS = [57, 0, 60, 57, 63, 0, 62, 60, 57, 0, 55, 0, 57, 0, 0, 0,
                57, 0, 60, 57, 63, 0, 65, 63, 62, 0, 60, 0, 62, 63, 62, 0];
  const BASS = [45, 41, 48, 43];

  function schedule() {
    if (!ctx) return;
    if (nextTime < ctx.currentTime - 0.2) nextTime = ctx.currentTime + 0.05;
    const dur = theme === 'boss' ? 0.16 : 0.22;
    while (nextTime < ctx.currentTime + 0.15) {
      const t = nextTime, mel = theme === 'boss' ? BOSS : MEL;
      const m = mel[step];
      if (m) tone(mtof(m), dur * 1.6, { type: 'triangle', vol: 0.35, at: t, dest: musicGain, attack: 0.01 });
      if (step % 8 === 0) {
        const b = BASS[(step / 8) | 0] - (theme === 'boss' ? 12 : 0);
        tone(mtof(b), dur * 7, { type: 'sine', vol: 0.5, at: t, dest: musicGain, attack: 0.02 });
      }
      if (step % 4 === 0) tone(theme === 'boss' ? 70 : 95, 0.18, { vol: theme === 'boss' ? 0.7 : 0.45, slide: 0.5, at: t, dest: musicGain });
      if (step % 2 === 1) noise(0.04, { filter: 'highpass', freq: 6000, vol: 0.08, at: t, dest: musicGain });
      nextTime += dur;
      step = (step + 1) % 32;
    }
  }

  function setTheme(t) { if (t !== theme) { theme = t; step = 0; } }
  function toggleMute() {
    muted = !muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
    return muted;
  }

  return { init, play, setTheme, toggleMute, isMuted: () => muted };
})();
