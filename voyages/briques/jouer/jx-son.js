/* jouer · les sons : tout est synthétisé, avec la réverbération de la pièce. */
(function (r) {
  'use strict';
  const JX = r.JX = r.JX || {};
  let A = null, sec = null, hall = null, souffle = null;
  const S = JX.son = { muet: false };
  S.eveiller = () => {
    if (A) { if (A.state === 'suspended') A.resume(); return; }
    const AC = r.AudioContext || r.webkitAudioContext; if (!AC) return;
    A = new AC(); sec = A.createGain(); sec.gain.value = .8; sec.connect(A.destination);
    const n = A.sampleRate, h = A.createBuffer(2, n * 1.4 | 0, n);
    for (let c = 0; c < 2; c++) { const d = h.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    const cv = A.createConvolver(); cv.buffer = h; hall = A.createGain(); hall.gain.value = .22; hall.connect(cv); cv.connect(A.destination);
    souffle = A.createBuffer(1, n * 2, n); const d = souffle.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  S.dormir = () => { if (A && A.state === 'running') A.suspend(); };
  const env = (v, d, quand, attaque) => { const g = A.createGain(); g.gain.setValueAtTime(0, quand); g.gain.linearRampToValueAtTime(v, quand + (attaque || .002)); g.gain.exponentialRampToValueAtTime(.0004, quand + d); g.connect(sec); g.connect(hall); return g; };
  S.note = (o) => {
    if (!A || S.muet) return; const t = A.currentTime + (o.retard || 0), d = o.d || .2, s = A.createOscillator();
    s.type = o.forme || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    s.connect(env(o.v || .2, d, t, o.attaque)); s.start(t); s.stop(t + d + .02);
  };
  S.bruit = (o) => {
    if (!A || S.muet) return; const t = A.currentTime + (o.retard || 0), d = o.d || .2, s = A.createBufferSource(), f = A.createBiquadFilter();
    s.buffer = souffle; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + d); f.Q.value = o.q || 1;
    s.connect(f); f.connect(env(o.v || .2, d, t, o.attaque)); s.start(t, Math.random()); s.stop(t + d + .02);
  };
})(typeof window !== 'undefined' ? window : globalThis);
