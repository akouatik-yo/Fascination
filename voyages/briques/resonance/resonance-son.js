// Résonance — le son par les briques communes (briques/son) : musiques de l'appareil (MUSIQUES), analyse d'un morceau
// (ANALYSE_SON, rendue sous la forme qu'emploient les visions et la partition), MFCC et hauteur en direct pour le moteur.
// Remplace les anciennes copies (analyse, musiques, Meyda, fft.js, Pitchy) : un seul exemplaire de chaque calcul.
(function (R) {
  "use strict";
  const M = window.MUSIQUES, A = window.ANALYSE_SON;

  // ----- musiques de l'appareil : Orbites, les cinq démos, et les six spectacles de Lumière -----
  // « Orbites » est composée ici (ci-dessous), plus longue que celle de la brique
  const ORBITES = { sous: "Voyage · 2 min 32", duree: 152, description: "Une aube, un envol, une marche, un grand large et un clair de lune : sept paysages pour les visions." };
  const CATALOGUE_DEMOS = [
    ...M.DEMOS.map((d) => (d.id === "orbites" ? { ...d, ...ORBITES } : d)).map((d) => ({ id: d.id, name: d.nom, subtitle: d.sous, description: d.description, duration: d.duree, kind: d.genre })),
    ...M.SPECTACLES.map((s) => ({
      id: s.id,
      name: s.nom,
      subtitle: s.sous,
      description: "Musique d'un spectacle de Lumière, calculée dans le navigateur.",
      duration: s.boucle,
      kind: "Spectacle",
    })),
  ];
  const ficheDemo = (id) => CATALOGUE_DEMOS.find((d) => d.id === id) ?? CATALOGUE_DEMOS[0];
  // Orbites se calcule échantillon par échantillon (huit millions) : même calcul que la brique, dans un travailleur, sinon
  // l'image reste à dix par seconde pendant tout le calcul. Sans travailleur, il se fait dans la page, par tranches.
  function hasardGraine(i) {
    let f = i >>> 0;
    return () => {
      f += 1831565813;
      let l = f;
      return (
        (l = Math.imul(l ^ (l >>> 15), l | 1)),
        (l ^= l + Math.imul(l ^ (l >>> 7), l | 61)),
        ((l ^ (l >>> 14)) >>> 0) / 4294967296
      );
    };
  }
  // « Orbites », la musique de démonstration : 76 mesures de 2 s (2 min 32), 120 à la noire, ré mineur. Sept paysages qui se
  // suivent (aube, envol, marche, suspension, grand large, clair de lune, retour) : de quoi faire changer les visions.
  // Autonome (le travailleur n'en reçoit que le texte) ; note par note dans le tampon, une pause toutes les 8 ms.
  function* calculOrbites(fe, voies) {
    const n = voies[0].length, TAU = 2 * Math.PI, G = voies[0], D = voies[1], envoi = new Float32Array(n), MES = 2, T = MES / 8;
    let tranche = performance.now();
    const h = hasardGraine(152), hz = (m) => 440 * 2 ** ((m - 69) / 12);
    const bruit = new Float32Array(65536); for (let i = 0; i < 65536; i++) bruit[i] = h() * 2 - 1;
    // timbres : des harmoniques qui décroissent vite (rien d'agressif)
    const table = (p) => { const t = new Float32Array(4097); for (let i = 0; i <= 4096; i++) for (let k = 0; k < p.length; k++) t[i] += p[k] * Math.sin((TAU * (k + 1) * i) / 4096); return t; };
    const VELOURS = table([1, 0.42, 0.22, 0.12, 0.07, 0.045, 0.025]), CHANT = table([1, 0.3, 0.16, 0.05, 0.03]), ROND = table([1, 0.25, 0.04]);
    const kicks = [];                                    // instants des grosses caisses : la nappe s'efface un instant dessous
    // une note tenue : attaque, tenue, retombée ; deux voix désaccordées, une par oreille
    function note(t0, duree, m, gain, onde, o) {
      const i0 = Math.round(t0 * fe), att = (o.att || 0.01) * fe, fin = duree * fe, rel = (o.rel || 0.2) * fe, tot = Math.min(n - i0, Math.round(fin + rel));
      if (tot <= 0) return;
      const f = hz(m), des = o.des || 0, pan = o.pan || 0, gg = gain * Math.min(1, 1 - pan), gd = gain * Math.min(1, 1 + pan), rev = o.rev || 0, chute = o.chute ? Math.exp(-1 / (o.chute * fe)) : 1, vib = o.vib || 0;
      const p1 = (f * (1 - des)) / fe * 4096, p2 = (f * (1 + des)) / fe * 4096, duck = o.duck || 0;
      let a = h() * 4096, b = h() * 4096, e = 1, bas = 0, bas2 = 0, k = 0;
      const c0 = o.coupe || 0;                           // filtre doux qui se referme (cordes pincées)
      for (let i = 0; i < tot; i++) {
        let env = i < att ? i / att : 1; if (i > fin) env *= Math.max(0, 1 - (i - fin) / rel);
        env *= e; e *= chute;
        const v = vib && i > 0.25 * fe ? 1 + vib * Math.sin((TAU * 5.2 * i) / fe) : 1;
        a += p1 * v; b += p2 * v; if (a >= 4096) a -= 4096; if (b >= 4096) b -= 4096;
        let x = onde[a | 0], y = onde[b | 0];
        if (c0) { const c = 0.04 + c0 * e * e; bas += (x - bas) * c; bas2 += (y - bas2) * c; x = bas; y = bas2; }
        if (duck) {
          const t = (i0 + i) / fe; while (k < kicks.length && kicks[k] <= t) k++;
          if (k) env *= 1 - duck * Math.exp(-(t - kicks[k - 1]) * 9);
        }
        G[i0 + i] += x * env * gg; D[i0 + i] += y * env * gd;
        if (rev) envoi[i0 + i] += (x + y) * env * gain * rev;
      }
    }
    // cloche : trois partiels de métal, chacun avec sa durée
    function cloche(t0, m, gain, pan) {
      const i0 = Math.round(t0 * fe), f = hz(m);
      for (const [r, a, tau] of [[1, 1, 1.3], [2.76, 0.28, 0.45], [5.4, 0.09, 0.18]]) {
        if (f * r > 9000) continue;
        const tot = Math.min(n - i0, Math.round(tau * 4 * fe)), w = (TAU * f * r) / fe, q = Math.exp(-1 / (tau * fe)), c = 2 * Math.cos(w);
        let y1 = 0, y2 = -Math.sin(w), e = gain * a;
        for (let i = 0; i < tot; i++) {
          const y = c * y1 - y2; y2 = y1; y1 = y; const x = y * e * Math.min(1, i / (0.004 * fe)); e *= q;
          G[i0 + i] += x * (1 - pan) * 0.7; D[i0 + i] += x * (1 + pan) * 0.7; envoi[i0 + i] += x * 0.55;
        }
      }
    }
    function caisse(t0, gain) {                          // grosse caisse ronde
      kicks.push(t0);
      const i0 = Math.round(t0 * fe), tot = Math.min(n - i0, Math.round(0.45 * fe)); let ph = 0;
      for (let i = 0; i < tot; i++) { const t = i / fe; ph += (TAU * (46 + 95 * Math.exp(-t * 32))) / fe; const x = Math.sin(ph) * Math.exp(-t * 9) * Math.min(1, i / 60, (tot - i) / 500) * gain; G[i0 + i] += x; D[i0 + i] += x; }
    }
    // souffle : bruit passé dans une bande (caisse claire balayée, charleston, montée, cymbale)
    function souffle(t0, duree, f0, f1, q, gain, pan, rev, monte) {
      const i0 = Math.round(t0 * fe), tot = Math.min(n - i0, Math.round(duree * fe)); let lp = 0, bp = 0, j = (h() * 65536) | 0;
      for (let i = 0; i < tot; i++) {
        const u = i / tot, f = 2 * Math.sin((Math.PI * Math.min(fe / 7, f0 + (f1 - f0) * u)) / fe);
        lp += f * bp; bp += f * (bruit[(j + i) & 65535] - lp - bp / q);
        const x = (bp / q) * gain * (monte ? u * u * Math.min(1, (tot - i) / 900) : Math.exp(-5 * u) * Math.min(1, i / 90, (tot - i) / 200));
        G[i0 + i] += x * (1 - pan); D[i0 + i] += x * (1 + pan); if (rev) envoi[i0 + i] += x * rev;
      }
    }
    // harmonie : basse, puis les voix de la nappe
    const Dm9 = [38, 53, 57, 60, 64], Sib = [34, 53, 57, 58, 62], Fa = [41, 52, 55, 57, 60], Do = [36, 52, 55, 62, 64];
    const Solm = [43, 53, 55, 58, 62], Mib = [39, 50, 55, 58, 62], La4 = [33, 52, 55, 57, 62], Rem = [38, 53, 57, 62, 65];
    const A = [Dm9, Sib, Fa, Do], B = [Sib, Do, Dm9, Rem], Cc = [Solm, Mib, Sib, La4];
    //  paysages : [mesure de début, mesures, accords, {ce qui joue}]
    const PLAN = [
      [0, 8, A, { nappe: 0.8, cloches: 1 }],
      [8, 12, A, { nappe: 0.9, perles: 0.7, basse: 1, cloches: 1 }],
      [20, 16, A, { nappe: 0.8, perles: 1, basse: 2, rythme: 1, chant: 1 }],
      [36, 8, B, { nappe: 1.1, cloches: 2, montee: 1 }],
      [44, 16, B, { nappe: 1, perles: 1.1, basse: 2, rythme: 2, chant: 2, contre: 1 }],
      [60, 8, Cc, { nappe: 1.15, basse: 1, cloches: 2, chant: 3 }],
      [68, 8, A, { nappe: 0.9, perles: 0.6, basse: 1, cloches: 1 }],
    ];
    // thèmes : [mesure relative, huitième, note, longueur en huitièmes]
    const THEME = [[0, 0, 69, 3], [0, 3, 72, 1], [0, 4, 76, 4], [1, 2, 74, 2], [1, 4, 72, 4], [2, 0, 74, 3], [2, 3, 77, 1], [2, 4, 74, 4], [3, 2, 72, 2], [3, 4, 69, 4],
      [4, 0, 72, 3], [4, 3, 76, 1], [4, 4, 81, 4], [5, 2, 79, 2], [5, 4, 76, 4], [6, 0, 76, 3], [6, 3, 74, 1], [6, 4, 72, 4], [7, 0, 74, 6]];
    const HYMNE = [[0, 0, 77, 4], [0, 4, 74, 4], [1, 0, 79, 6], [1, 6, 77, 2], [2, 0, 76, 4], [2, 4, 81, 4], [3, 0, 77, 8],
      [4, 0, 82, 4], [4, 4, 81, 2], [4, 6, 77, 2], [5, 0, 79, 6], [5, 6, 76, 2], [6, 0, 81, 4], [6, 4, 76, 4], [7, 0, 74, 8]];
    const SOIR = [[0, 0, 70, 8], [1, 0, 74, 8], [2, 0, 75, 8], [3, 0, 79, 8], [4, 0, 77, 8], [5, 0, 74, 8], [6, 0, 73, 8], [7, 0, 76, 8]];
    for (const [d0, nb, prog, q] of PLAN) {
      // les temps forts d'abord : la nappe doit les connaître pour s'effacer dessous
      for (let m = d0; m < d0 + nb; m++) {
        const t = m * MES, r = q.rythme;
        if (r) {
          for (const c of r > 1 ? [0, 2, 4, 6] : [0, 4]) caisse(t + c * T, 0.22);
          for (const c of [2, 6]) { souffle(t + c * T, 0.24, 1900, 1500, 1.2, 0.2, 0.05, 0.5); }
          for (let c = 1; c < 8; c += r > 1 ? 1 : 2) souffle(t + c * T + (c & 1 ? 0.008 : 0), c === 7 ? 0.16 : 0.055, 8200, 7600, 1.6, c & 1 ? 0.075 : 0.04, c & 1 ? 0.35 : -0.35, 0.05);
          if (m === d0 + nb - 1) for (let c = 0; c < 6; c++) note(t + MES - (6 - c) * T / 2, 0.02, 50 - c * 2, 0.11 + c * 0.012, ROND, { rel: 0.25, chute: 0.09, pan: c / 3 - 1, rev: 0.3 });
        }
        yield;
      }
      if (ouvre(q)) souffle(d0 * MES, 3.2, 5200, 3800, 0.9, 0.09, 0, 0.8);         // cymbale d'ouverture
      for (let m = d0; m < d0 + nb; m++) {
        const t = m * MES, rang = m - d0, acc = prog[(rang >> 1) % 4];
        if (performance.now() - tranche > 8) { yield; tranche = performance.now(); }
        if (!(rang & 1)) for (let k = 1; k < 5; k++) {
          note(t, 2 * MES - 0.15, acc[k], 0.055 * q.nappe, VELOURS, { att: 0.7, rel: 1.3, des: 0.0035, pan: (k - 2.5) * 0.28, rev: 0.34, duck: q.rythme ? 0.45 : 0, coupe: 0.14 + 0.05 * q.nappe });
          if (q.rythme === 2 || m >= 60 && m < 68) note(t, 2 * MES - 0.3, acc[k] + 12, 0.019, CHANT, { att: 1.4, rel: 1.2, des: 0.006, pan: (2.5 - k) * 0.3, rev: 0.6 });
        }
        if (q.basse === 1 && !(rang & 1)) note(t, 2 * MES - 0.2, acc[0] + (acc[0] < 36 ? 12 : 0), 0.085, ROND, { att: 0.15, rel: 0.5 });
        if (q.basse === 2) for (const [c, l, o] of [[0, 1.6, 0], [3, 0.8, 0], [4, 0.8, 12], [6, 1.4, 0]]) note(t + c * T, l * T, acc[0] + (acc[0] < 36 ? 12 : 0) + o, o ? 0.06 : 0.095, ROND, { att: 0.008, rel: 0.09, duck: 0.3 });
        if (q.perles) for (let c = 0; c < 8; c++) {
          const motif = [1, 2, 3, 4, 3, 2, 4, 3], k = motif[(c + (rang & 2 ? 2 : 0)) % 8], m2 = acc[k] + 12 + (c === 6 && rang % 4 === 3 ? 12 : 0), g = 0.095 * q.perles * (c % 2 ? 0.7 : 1), pan = Math.sin((rang * 8 + c) * 0.55) * 0.55;
          note(t + c * T, 0.05, m2, g, VELOURS, { rel: 0.7, chute: 0.2, des: 0.002, pan, coupe: 0.55, rev: 0.22 });
          note(t + c * T + 3 * T, 0.05, m2, g * 0.32, VELOURS, { rel: 0.6, chute: 0.18, pan: -pan, coupe: 0.3, rev: 0.3 });          // écho
        }
        if (q.contre) for (let c = 1; c < 16; c += 2) note(t + (c * T) / 2, 0.03, acc[1 + ((c >> 1) % 4)] + 24, 0.016, CHANT, { rel: 0.25, chute: 0.07, pan: c % 4 === 1 ? -0.7 : 0.7, rev: 0.4 });
        if (q.cloches) for (let c = 0; c < q.cloches * 2; c++) { const x = h(); cloche(t + (q.cloches > 1 ? c * 2 : 1 + c * 4) * T, acc[1 + ((x * 4) | 0)] + 24, 0.07 + 0.03 * h(), h() * 1.6 - 0.8); }
      }
      if (q.chant) {
        const theme = q.chant === 1 ? THEME : q.chant === 2 ? HYMNE : SOIR;
        for (let rep = 0; rep < nb; rep += 8) for (const [m, c, nm, l] of theme) {
          if (performance.now() - tranche > 8) { yield; tranche = performance.now(); }
          const t = (d0 + rep + m) * MES + c * T, doux = q.chant === 3;
          note(t, l * T * 0.95, nm, doux ? 0.09 : 0.13, CHANT, { att: doux ? 0.5 : 0.035, rel: doux ? 1 : 0.35, des: 0.0022, vib: 0.0045, rev: 0.45, pan: 0.08 });
          if (q.chant === 2 && rep) note(t, l * T * 0.95, nm - 12, 0.055, VELOURS, { att: 0.06, rel: 0.35, des: 0.003, pan: -0.25, rev: 0.3, coupe: 0.3 });
        }
      }
      if (q.montee) { souffle((d0 + nb - 3) * MES, 3 * MES, 300, 6000, 2.2, 0.16, 0, 0.6, true); for (let c = 0; c < 16; c++) souffle((d0 + nb - 1) * MES + (c * MES) / 16, 0.1, 2200, 2000, 1.3, 0.02 + c * 0.008, 0, 0.4); }
      kicks.length = 0;
    }
    function ouvre(q) { return q.rythme === 2 || q.nappe === 1.15; }
    for (let c = 1; c < 5; c++) cloche(152 - 5 + c * 0.22, [62, 69, 74, 81][c - 1], 0.07, (c - 2.5) / 2);
    // la salle : quatre échos bouclés et deux diffuseurs par oreille, puis le tout adouci sans jamais saturer
    const sorties = [G, D];
    for (let v = 0; v < 2; v++) {
      const s = sorties[v], k = fe / 44100;
      const peignes = [1116, 1277, 1422, 1617].map((l) => ({ t: new Float32Array(Math.round((l + v * 31) * k)), i: 0, b: 0 }));
      const passe = [556, 225].map((l) => ({ t: new Float32Array(Math.round((l + v * 23) * k)), i: 0 }));
      let dc = 0;
      for (let i = 0; i < n; i++) {
        if (!(i & 4095) && performance.now() - tranche > 8) { yield; tranche = performance.now(); }
        const e = envoi[i] * 0.22; let y = 0;
        for (let p = 0; p < 4; p++) { const c = peignes[p], x = c.t[c.i]; c.b = x + (c.b - x) * 0.32; c.t[c.i] = e + c.b * 0.83; if (++c.i === c.t.length) c.i = 0; y += x; }
        for (let p = 0; p < 2; p++) { const c = passe[p], x = c.t[c.i]; c.t[c.i] = y + x * 0.5; y = x - y; if (++c.i === c.t.length) c.i = 0; }
        let x = s[i] + y * 0.55; dc += (x - dc) * 0.004; x -= dc;                   // pas de grondement sous 30 Hz
        const t = i / fe, fondu = Math.min(1, t * 0.8, Math.max(0, (152 - t) / 3.5));
        s[i] = Math.tanh(x * 1.35) * 0.86 * fondu;
      }
    }
  }
  function orbitesAilleurs(fe, n) {
    return new Promise((ok, non) => {
      const texte = hasardGraine + ";" + calculOrbites + ";onmessage=(e)=>{const [fe,n]=e.data,v=[new Float32Array(n),new Float32Array(n)];for(const _ of calculOrbites(fe,v));postMessage(v,[v[0].buffer,v[1].buffer])}";
      const url = URL.createObjectURL(new Blob([texte], { type: "text/javascript" }));
      let w;
      const fin = () => { w?.terminate(); URL.revokeObjectURL(url); };
      try { w = new Worker(url); } catch (e) { fin(); non(e); return; }
      w.onmessage = (e) => { fin(); ok(e.data); };
      w.onerror = (e) => { e.preventDefault(); fin(); non(e); };
      w.postMessage([fe, n]);
    });
  }
  async function orbites(frequence) {
    const fe = frequence || 44100, n = Math.round(152 * fe);
    const buf = new AudioBuffer({ length: n, sampleRate: fe, numberOfChannels: 2 });
    try {
      const v = await orbitesAilleurs(fe, n);
      v.forEach((voie, c) => buf.copyToChannel(voie, c));
    } catch (e) {
      for (const _ of calculOrbites(fe, [buf.getChannelData(0), buf.getChannelData(1)])) await new Promise((ok) => setTimeout(ok, 0));
    }
    return buf;
  }
  let orbitesPrete = null;
  const genererDemo = (id) => (id === "orbites" ? (orbitesPrete ||= orbites()) : M.demo(id));

  // ----- analyse d'un morceau (hors ligne), dans un travailleur -----
  /* Sur le fil principal, les tranches de l'analyse commune durent jusqu'à une demi-seconde sur une tablette : autant de trous dans
     l'image pendant la première écoute. Le même code, repris de son bloc <script> dans la page assemblée, tourne à côté (résultat
     identique) ; sinon (sources séparées, travailleur refusé), comme avant, sur le fil principal. */
  function analyseAilleurs(tampon, progression, signal) {
    const marque = "window.ANALYSE_SON = " + "ANALYSE_SON";
    const source = Array.from(document.scripts, (s) => s.textContent).find((t) => t.includes(marque));
    if (!source) return Promise.reject(new Error("code de l'analyse absent"));
    return new Promise((ok, non) => {
      const texte = "self.window=self;\n" + source + "\n;onmessage=async(e)=>{const {voies,fe}=e.data,n=voies[0].length,"
        + "t={sampleRate:fe,length:n,duration:n/fe,numberOfChannels:voies.length,getChannelData:(c)=>voies[c]};"
        + "try{postMessage({a:await ANALYSE_SON.analyser(t,{progression:(p)=>postMessage({p})})})}catch(x){postMessage({x:String(x)})}}";
      const url = URL.createObjectURL(new Blob([texte], { type: "text/javascript" }));
      let w;
      const fin = () => { w?.terminate(); URL.revokeObjectURL(url); signal?.removeEventListener("abort", stop); };
      const stop = () => { fin(); non(new Error("analyse interrompue")); };
      try {
        w = new Worker(url);
        w.onmessage = (e) => {
          if (e.data.a) { fin(); ok(e.data.a); }
          else if (e.data.x) { fin(); non(new Error(e.data.x)); }
          else progression?.(e.data.p);
        };
        w.onerror = (e) => { e.preventDefault(); fin(); non(new Error("travailleur d'analyse refusé")); };
        signal?.addEventListener("abort", stop);
        const voies = [];
        for (let c = 0; c < Math.min(2, tampon.numberOfChannels); c++) voies.push(new Float32Array(tampon.getChannelData(c)));
        w.postMessage({ voies, fe: tampon.sampleRate }, voies.map((v) => v.buffer));
      } catch (e) {
        fin();
        non(e);
      }
    });
  }
  function analyserMorceau(tampon, progression, signal) {
    return analyseAilleurs(tampon, progression, signal)
      .catch((e) => {
        if (signal?.aborted) throw e;
        return A.analyser(tampon, { progression, signal });
      })
      .then((a) => A.versSillage(a));
  }

  // trame d'analyse la plus proche de l'instant t (s)
  function imageDepuisTemps(analyse, t) {
    const T = analyse.frameTime;
    if (T && T.length) {
      let a = 0, b = T.length - 1;
      while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m; }
      return Math.abs(T[b] - t) < Math.abs(T[a] - t) ? b : a;
    }
    return Math.max(0, Math.min(analyse.frameCount - 1, Math.round(t * analyse.fps)));
  }
  const COULEURS_CHAPITRES = ["#7d857c", "#ffb27b", "#a8eacd", "#d9c7a3", "#8ab8c8", "#c9df91", "#ff866d", "#c6a6e8", "#f2d59f", "#6fc2b0", "#e8a0b8"];

  // ----- MFCC et hauteur en direct : mêmes calculs que l'analyse (comme Meyda et Pitchy, sans les bibliothèques) -----
  const mfccs = new Map();
  const Meyda = {
    bufferSize: 1024, sampleRate: 48000, numberOfMFCCCoefficients: 13,
    extract(_genre, signal) {
      const cle = this.bufferSize + ":" + this.sampleRate;
      let f = mfccs.get(cle);
      if (!f) mfccs.set(cle, (f = A.creerMfcc(this.bufferSize, this.sampleRate, 26, this.numberOfMFCCCoefficients)));
      return f(signal);
    },
  };
  const DetecteurHauteur = {
    forFloat32Array(n) {
      const f = A.creerHauteur(n);
      return { findPitch: (x, fe) => f(x, fe) };
    },
  };

  Object.assign(R, { CATALOGUE_DEMOS, ficheDemo, genererDemo, analyserMorceau, imageDepuisTemps, COULEURS_CHAPITRES, Meyda, DetecteurHauteur });
})(window.Resonance);
