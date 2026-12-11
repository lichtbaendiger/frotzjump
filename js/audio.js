'use strict';
// Chiptune-Sound per WebAudio: Soundeffekte und eine kleine Musik-Schleife pro Level.

const Sound = (() => {
  let ac = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('frotz_muted') === '1'; } catch (e) { /* ignore */ }

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0.5; musicGain.connect(master);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(type, f0, f1, dur, vol = 0.25, when = 0, dest = sfxGain) {
    if (!ac) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.3, when = 0, hp = 800) {
    if (!ac) return;
    const t = ac.currentTime + when;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxGain);
    s.start(t); s.stop(t + dur);
  }

  const seq = (notes, step, type = 'square', vol = 0.2) => {
    notes.forEach((n, i) => { if (n) tone(type, midi(n), midi(n), step * 1.1, vol, i * step); });
  };

  const SFX = {
    jump: () => tone('square', 260, 640, 0.16, 0.16),
    coin: () => { tone('square', midi(83), midi(83), 0.07, 0.16); tone('square', midi(88), midi(88), 0.3, 0.16, 0.07); },
    stomp: () => { tone('triangle', 320, 90, 0.14, 0.4); noise(0.06, 0.15, 0, 1500); },
    bump: () => tone('square', 140, 90, 0.09, 0.22),
    brk: () => { noise(0.22, 0.35, 0, 400); tone('square', 180, 60, 0.15, 0.15); },
    sprout: () => seq([60, 64, 67, 72, 76, 79], 0.05, 'square', 0.13),
    power: () => seq([72, 76, 79, 84, 79, 84, 88], 0.06, 'square', 0.15),
    hurt: () => tone('square', 520, 110, 0.35, 0.2),
    die: () => { if (Music) Music.stop(); seq([71, 0, 77, 77, 76, 74, 72, 64, 0, 60], 0.12, 'square', 0.18); },
    flag: () => seq([55, 60, 64, 67, 72, 76, 79, 0, 76, 79, 84], 0.08, 'square', 0.16),
    oneup: () => seq([76, 79, 88, 84, 86, 91], 0.08, 'square', 0.16),
    tick: () => tone('square', 1320, 1320, 0.03, 0.07),
    select: () => tone('square', 660, 990, 0.1, 0.15),
    checkpoint: () => seq([67, 72, 76, 79], 0.07, 'triangle', 0.3),
    gameover: () => { if (Music) Music.stop(); seq([72, 0, 67, 0, 64, 0, 69, 71, 69, 68, 70, 68, 67], 0.14, 'triangle', 0.35); },
    win: () => seq([72, 72, 72, 72, 68, 70, 72, 0, 70, 72, 0, 0, 79, 84], 0.11, 'square', 0.15)
  };

  function play(name) {
    if (!ac || muted) return;
    const f = SFX[name]; if (f) f();
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem('frotz_muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.value = m ? 0 : 0.6;
  }

  return {
    init, play, midi, tone,
    get ctx() { return ac; }, get musicOut() { return musicGain; },
    get muted() { return muted; }, setMuted
  };
})();

// Eigene kleine Melodien (Achtelnoten, 0 = Pause).
const SONGS = {
  beach: {
    bpm: 150,
    lead: [76, 0, 79, 0, 84, 83, 81, 79, 77, 0, 81, 0, 79, 0, 76, 0, 74, 0, 77, 0, 81, 79, 77, 76, 74, 76, 77, 74, 72, 0, 0, 0,
      76, 0, 79, 0, 84, 0, 86, 84, 81, 0, 84, 0, 79, 0, 76, 0, 77, 79, 81, 77, 79, 76, 74, 72, 74, 0, 71, 0, 72, 0, 0, 0],
    bass: [48, 55, 53, 60, 50, 57, 55, 50, 48, 55, 57, 52, 53, 48, 55, 50]
  },
  cave: {
    bpm: 112,
    lead: [69, 0, 72, 0, 76, 0, 74, 72, 71, 0, 0, 67, 69, 0, 0, 0, 65, 0, 69, 0, 72, 0, 71, 69, 68, 0, 71, 0, 76, 0, 0, 0,
      81, 0, 79, 0, 77, 0, 76, 74, 72, 0, 74, 0, 76, 0, 0, 0, 77, 76, 74, 72, 71, 72, 74, 71, 69, 0, 0, 0, 0, 0, 0, 0],
    bass: [45, 52, 45, 52, 41, 48, 40, 47, 45, 52, 43, 50, 41, 48, 40, 47]
  },
  sunset: {
    bpm: 140,
    lead: [74, 0, 79, 78, 76, 0, 74, 0, 72, 0, 76, 74, 72, 0, 71, 0, 69, 71, 72, 74, 76, 0, 72, 0, 74, 0, 0, 0, 67, 69, 71, 0,
      74, 0, 79, 78, 76, 0, 79, 0, 81, 0, 79, 76, 74, 0, 72, 0, 71, 72, 74, 76, 72, 0, 69, 0, 67, 0, 0, 0, 0, 0, 0, 0],
    bass: [43, 50, 48, 55, 50, 57, 43, 50, 43, 50, 48, 55, 50, 45, 43, 38]
  },
  title: {
    bpm: 128,
    lead: [72, 0, 76, 79, 0, 76, 79, 84, 0, 83, 81, 0, 79, 0, 0, 0, 77, 0, 81, 84, 0, 81, 79, 77, 76, 0, 74, 0, 72, 0, 0, 0],
    bass: [48, 55, 52, 55, 53, 60, 55, 50]
  }
};

const Music = (() => {
  let timer = null, song = null, step = 0, nextTime = 0;
  function schedule() {
    const ac = Sound.ctx; if (!ac || !song) return;
    const eighth = 60 / song.bpm / 2;
    while (nextTime < ac.currentTime + 0.15) {
      const n = song.lead[step % song.lead.length];
      if (n && !Sound.muted) note('square', n, eighth * 0.85, 0.09, nextTime);
      if (step % 2 === 0 && !Sound.muted) {
        const b = song.bass[(step / 2) % song.bass.length];
        if (b) note('triangle', b, eighth * 1.7, 0.22, nextTime);
      }
      if (step % 4 === 2 && !Sound.muted && song !== SONGS.title) hat(nextTime);
      step++; nextTime += eighth;
    }
  }
  function note(type, n, dur, vol, t) {
    const ac = Sound.ctx;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = Sound.midi(n);
    g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(Sound.musicOut); o.start(t); o.stop(t + dur + 0.02);
  }
  function hat(t) {
    const ac = Sound.ctx;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 8000;
    g.gain.setValueAtTime(0.012, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03);
    o.connect(g); g.connect(Sound.musicOut); o.start(t); o.stop(t + 0.04);
  }
  return {
    play(name) {
      const s = SONGS[name]; if (!s || !Sound.ctx) return;
      if (song === s && timer) return;
      this.stop(); song = s; step = 0; nextTime = Sound.ctx.currentTime + 0.05;
      timer = setInterval(schedule, 30);
    },
    stop() { if (timer) clearInterval(timer); timer = null; song = null; }
  };
})();
