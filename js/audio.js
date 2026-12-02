// Geluid: gesynthetiseerde effecten + een paar opgenomen stemmen
let ctx = null, master = null, muted = localStorage.getItem('tienen_mute') === '1';
const buffers = {};
const SAMPLES = ['juich', 'oeh', 'b1', 'b2', 'b3', 'b4', 'b5', 'au'];

export function isMuted() { return muted; }
export function setMuted(m) { muted = m; localStorage.setItem('tienen_mute', m ? '1' : '0'); if (master) master.gain.value = m ? 0 : 0.9; }

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
    for (const s of SAMPLES) {
      fetch('snd/' + s + '.mp3').then(r => r.arrayBuffer()).then(a => new Promise((res, rej) => ctx.decodeAudioData(a, res, rej))).then(b => buffers[s] = b).catch(() => {});
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function noiseBuf(dur) {
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
let _noise = null;
function noise() { if (!_noise) _noise = noiseBuf(1.5); return _noise; }

function env(g, t, a, peak, dcy) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); }

export function play(name, vol = 1) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  if (buffers[name]) {
    const s = ctx.createBufferSource(); s.buffer = buffers[name];
    const g = ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start(t); return;
  }
  switch (name) {
    case 'kick': case 'kickHard': {
      const hard = name === 'kickHard';
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(hard ? 170 : 140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      env(g, t, 0.004, 0.9 * vol, 0.16); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.25);
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g2 = ctx.createGain();
      n.buffer = noise(); f.type = 'bandpass'; f.frequency.value = hard ? 1600 : 1100; f.Q.value = 0.9;
      env(g2, t, 0.002, (hard ? 0.7 : 0.45) * vol, 0.07); n.connect(f); f.connect(g2); g2.connect(master); n.start(t); n.stop(t + 0.12);
      break;
    }
    case 'touch': {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.08);
      env(g, t, 0.003, 0.55 * vol, 0.09); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.15);
      break;
    }
    case 'bounce': {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.1);
      env(g, t, 0.003, 0.5 * vol, 0.12); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g2 = ctx.createGain();
      n.buffer = noise(); f.type = 'lowpass'; f.frequency.value = 900;
      env(g2, t, 0.002, 0.25 * vol, 0.05); n.connect(f); f.connect(g2); g2.connect(master); n.start(t); n.stop(t + 0.1);
      break;
    }
    case 'door': { // garagedeur rammelt
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = noise(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < 7; i++) { g.gain.exponentialRampToValueAtTime((0.9 - i * 0.12) * vol, t + i * 0.06 + 0.01); g.gain.exponentialRampToValueAtTime(0.02, t + i * 0.06 + 0.05); }
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.7);
      const o = ctx.createOscillator(), g2 = ctx.createGain(); o.type = 'square'; o.frequency.value = 73;
      env(g2, t, 0.005, 0.18 * vol, 0.35); o.connect(g2); g2.connect(master); o.start(t); o.stop(t + 0.45);
      break;
    }
    case 'whistle': {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 2900; lfo.frequency.value = 28; lg.gain.value = 160;
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * vol, t + 0.02); g.gain.setValueAtTime(0.25 * vol, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 0.45); lfo.stop(t + 0.45);
      break;
    }
    case 'perfect': case 'good': case 'meh': case 'miss': {
      const notes = { perfect: [784, 1175], good: [659, 880], meh: [440], miss: [220, 165] }[name];
      notes.forEach((fq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = name === 'miss' ? 'sawtooth' : 'triangle';
        o.frequency.value = fq; const tt = t + i * 0.07; env(g, tt, 0.005, 0.18 * vol, 0.14);
        o.connect(g); g.connect(master); o.start(tt); o.stop(tt + 0.2);
      });
      break;
    }
    case 'whoosh': {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = noise(); f.type = 'bandpass'; f.Q.value = 1.5;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2500, t + 0.35);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * vol, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.55);
      break;
    }
    case 'save': {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = noise(); f.type = 'lowpass'; f.frequency.value = 700;
      env(g, t, 0.003, 0.8 * vol, 0.12); n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.2);
      break;
    }
    case 'boing': {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.12); o.frequency.exponentialRampToValueAtTime(260, t + 0.4);
      env(g, t, 0.005, 0.4 * vol, 0.45); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.5);
      break;
    }
    case 'click': {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 900;
      env(g, t, 0.002, 0.08 * vol, 0.04); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06);
      break;
    }
  }
}
