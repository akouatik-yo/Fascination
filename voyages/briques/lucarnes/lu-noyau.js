/* Lucarnes · noyau : la globale LU, hasard à graine, sauvegarde (les « traces »), sons de vieille machine.
   La sauvegarde passe par localStorage (clés « lucarnes:* ») : les profils échangent ces clés tout seuls. */
(function (g) {
  'use strict';
  const LU = (g.LU = g.LU || {});
  LU.L = 640; LU.H = 480;
  LU.apps = {};

  LU.alea = function (graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  LU.hasard = () => (Math.random() * 4294967296) >>> 0;
  LU.melanger = function (t, r) { for (let i = t.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0, x = t[i]; t[i] = t[j]; t[j] = x; } return t; };
  LU.borne = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ── traces ── */
  const memoire = {};
  LU.traces = {
    lire(cle, defaut) {
      try { const s = g.localStorage.getItem('lucarnes:' + cle); if (s != null) return JSON.parse(s); } catch (e) { if (cle in memoire) return memoire[cle]; }
      return defaut;
    },
    ecrire(cle, v) {
      memoire[cle] = v;
      try { g.localStorage.setItem('lucarnes:' + cle, JSON.stringify(v)); } catch (e) { /* mémoire seule */ }
    },
    effacer(cle) { delete memoire[cle]; try { g.localStorage.removeItem('lucarnes:' + cle); } catch (e) { /* rien */ } },
    record(id, valeur, sens) {
      const r = this.lire('records', {});
      const mieux = r[id] == null || (sens === 'moins' ? valeur < r[id] : valeur > r[id]);
      if (mieux) { r[id] = valeur; this.ecrire('records', r); }
      return mieux;
    },
  };

  /* ── sons : ondes carrées et triangles, très discrets ── */
  let ctx = null, sortie = null;
  LU.son = {
    muet: false,
    reveiller(c) {
      if (typeof g.AudioContext !== 'function' && typeof g.webkitAudioContext !== 'function') return;
      try {
        if (!ctx) {
          ctx = c || new (g.AudioContext || g.webkitAudioContext)();
          const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200;
          sortie = ctx.createGain(); sortie.gain.value = 0.5; sortie.connect(f); f.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
      } catch (e) { ctx = null; }
    },
    note(f, duree, o) {
      if (!ctx || this.muet) return;
      o = o || {};
      const t = ctx.currentTime + (o.dans || 0), osc = ctx.createOscillator(), v = ctx.createGain();
      osc.type = o.onde || 'square';
      osc.frequency.setValueAtTime(f, t);
      if (o.vers) osc.frequency.exponentialRampToValueAtTime(o.vers, t + duree);
      v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(o.fort || 0.06, t + 0.008);
      v.gain.exponentialRampToValueAtTime(0.0001, t + duree);
      osc.connect(v); v.connect(sortie); osc.start(t); osc.stop(t + duree + 0.03);
    },
    souffle(duree, o) {
      if (!ctx || this.muet) return;
      o = o || {};
      const n = (ctx.sampleRate * duree) | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      const s = ctx.createBufferSource(), v = ctx.createGain(), f = ctx.createBiquadFilter();
      s.buffer = b; f.type = o.type || 'lowpass'; f.frequency.value = o.freq || 900; v.gain.value = o.fort || 0.2;
      s.connect(f); f.connect(v); v.connect(sortie); s.start(ctx.currentTime + (o.dans || 0));
    },
    jouer(nom) {
      const N = (f, d, o) => this.note(f, d, o);
      switch (nom) {
        case 'clic': N(1250, 0.025, { fort: 0.025 }); break;
        case 'carte': this.souffle(0.05, { type: 'highpass', freq: 2500, fort: 0.12 }); break;
        case 'pose': N(520, 0.05, { onde: 'triangle', fort: 0.09 }); break;
        case 'non': N(180, 0.16, { vers: 120, fort: 0.04 }); break;
        case 'range': N(880, 0.07, { onde: 'triangle' }); N(1320, 0.1, { onde: 'triangle', dans: 0.05 }); break;
        case 'demarrage': [392, 523, 659, 784].forEach((f, i) => N(f, 0.5, { onde: 'triangle', dans: i * 0.14, fort: 0.07 })); break;
        case 'gagne': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => N(f, 0.22, { dans: i * 0.12, fort: 0.045 })); break;
        case 'soupir': this.souffle(0.9, { freq: 500, fort: 0.14 }); N(300, 0.8, { vers: 190, onde: 'sine', fort: 0.05 }); break;
        case 'dialogue': N(660, 0.12, { onde: 'triangle' }); N(495, 0.18, { onde: 'triangle', dans: 0.12 }); break;
        case 'boum': this.souffle(0.35, { freq: 380, fort: 0.5 }); N(110, 0.25, { vers: 45, onde: 'sine', fort: 0.12 }); break;
        case 'bulle': N(500 + Math.random() * 300, 0.09, { vers: 1300, onde: 'sine', fort: 0.04 }); break;
        case 'or': N(1500 + Math.random() * 1400, 0.16, { onde: 'sine', fort: 0.022 }); break;
        case 'rebond': N(240 + Math.random() * 120, 0.07, { onde: 'triangle', vers: 110, fort: 0.06 }); break;
      }
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
