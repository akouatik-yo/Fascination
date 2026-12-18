/* Voyages — sortie audio commune (brique générique, Web Audio)
   La chaîne que tout module peut mettre entre ses sons et les haut-parleurs (d'après le mixage de Résonance) :
     entrée → préampli (avec réserve automatique) → renfort des basses → égaliseur 10 bandes → largeur stéréo
            → [direct + écho (retard réinjecté, adouci) + réverbération à convolution] → compresseur
            → compensation → limiteur → plafond doux (aucun échantillon au-delà de −0,3 dBFS) → destination
   La réponse de la réverbération est CALCULÉE (aucun fichier) : salle, plein air, cathédrale, studio.
   Le nivellement mesure la sonie intégrée d'un morceau (LUFS, pondération K, fenêtres de 400 ms à seuils
   absolu et relatif) et règle la compensation pour que tous les titres sonnent au même niveau.
   Interface complète : NOTES.md.

   const s = SORTIE_AUDIO.creer(contexte, { destination?, reglages? })
   s.entree (brancher ici)  s.regler({ eq, basses, pre, largeur, echo, retard, espace, salle, compresseur, ajustement, contourne })
   s.reglages()  s.mesures() → { compression, limitation } (dB de réduction)  s.niveler(buffer, cible?) → dB  s.detruire()
   SORTIE_AUDIO.PRESETS  SORTIE_AUDIO.BANDES  SORTIE_AUDIO.SALLES  SORTIE_AUDIO.DEFAUT
   SORTIE_AUDIO.sonie(buffer) → LUFS   SORTIE_AUDIO.crete(buffer) → dBFS   SORTIE_AUDIO.reponse(contexte, salle) → AudioBuffer
   SORTIE_AUDIO.retardAuTempo(bpm, fraction?) → ms
*/
(function () {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const BANDES = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const PRESETS = {
    Neutre: BANDES.map(() => 0),
    Rock: [4, 3, 2, -1, -2, 0, 2, 3, 4, 3],
    Jazz: [2, 2, 0, 1, 1, 1, 2, 1, 2, 3],
    Clarté: [-4, -3, -1, 0, 1, 3, 4, 2, 1, 0],
    Club: [5, 5, 3, 0, -2, -1, 1, 2, 3, 2],
    Velours: [1, 3, 3, 2, 1, 0, 0, -1, -3, -4],
    Acoustique: [2, 1, -1, 0, 2, 2, 1, 2, 3, 1],
  };
  // eq (dB par bande), basses (dB), pre (dB), largeur (%, 0 = mono, 100 = tel quel, 200 = élargi), echo (%),
  // retard (ms), espace (% de réverbération), salle, compresseur (0..100), ajustement (dB, le nivellement)
  const DEFAUT = { eq: PRESETS.Neutre, basses: 0, pre: 0, largeur: 100, echo: 0, retard: 345, espace: 0, salle: 'salle', compresseur: 0, ajustement: 0, contourne: false };
  const SALLES = [
    { id: 'studio', nom: 'Studio', duree: 0.55, amorti: 0.55, premieres: [[0.011, 0.5], [0.019, 0.35]] },
    { id: 'salle', nom: 'Salle de concert', duree: 1.95, amorti: 0.45, premieres: [[0.017, 0.45], [0.029, 0.33], [0.041, 0.25]] },
    { id: 'cathedrale', nom: 'Cathédrale', duree: 4.8, amorti: 0.3, premieres: [[0.045, 0.4], [0.071, 0.3], [0.103, 0.22]] },
    // en plein air : peu de diffusion, quelques échos francs (la lisière, l'autre rive) puis une traîne sourde
    { id: 'plein-air', nom: 'Plein air', duree: 2.6, amorti: 0.75, diffus: 0.35, premieres: [[0.21, 0.32], [0.36, 0.2], [0.58, 0.14], [0.83, 0.08]] },
    // sous la mer : prédélai long (le son va loin avant de revenir), aigus éteints presque tout de suite
    // (clair seulement à 0,5 dans les premières centaines de millisecondes, puis sourd), traîne sombre et lente,
    // deux rebonds très faibles (la surface, le fond)
    { id: 'sous-la-mer', nom: 'Sous la mer', duree: 5.6, amorti: 0.92, diffus: 0.9, predelai: 0.085, eclat: 0.5, chute: 0.07, premieres: [[0.3, 0.1], [0.55, 0.06]] },
  ];
  function hasardGraine(n) { let f = n >>> 0; return () => { f += 1831565813; let l = f; l = Math.imul(l ^ (l >>> 15), l | 1); l ^= l + Math.imul(l ^ (l >>> 7), l | 61); return ((l ^ (l >>> 14)) >>> 0) / 4294967296; }; }

  // Réponse impulsionnelle calculée : bruit décorrélé par canal, décroissance de 60 dB sur `duree`, aigus qui
  // s'éteignent plus vite que les graves (filtre passe-bas qui se referme), premières réflexions.
  function reponse(ctx, id) {
    const S = SALLES.find((x) => x.id === id) || SALLES[1];
    const fe = ctx.sampleRate, pre = Math.floor(fe * (S.predelai || 0)), n = Math.floor(fe * S.duree) + pre, buf = ctx.createBuffer(2, n, fe);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c), h = hasardGraine(31 + c * 17);
      let lp = 0;
      const diffus = S.diffus == null ? 1 : S.diffus;
      for (let i = pre; i < n; i++) {
        const t = (i - pre) / fe, env = Math.exp((-6.91 * t) / S.duree) * Math.min(1, t / 0.006);
        // coefficient du passe-bas : clair au début, de plus en plus sourd (d'autant plus que la salle amortit)
        const amin = 0.6 * (1 - S.amorti) + 0.05, alpha = amin + ((S.eclat || 0.9) - amin) * Math.exp(-t / (S.duree * (S.chute || 0.35)));
        lp += alpha * ((h() * 2 - 1) - lp);
        d[i] = lp * env * diffus * 1.6;
      }
      for (const [t, g] of S.premieres) {
        const i = Math.floor((t + (S.predelai || 0) + (c ? 0.0037 : 0)) * fe);
        if (i < n) { d[i] += g * (c ? 0.9 : 1); if (i + 1 < n) d[i + 1] += g * 0.4; }
      }
    }
    return buf;
  }

  // ───── mesures hors ligne ─────
  // filtre biquadratique (formules RBJ) appliqué à un tableau
  function biquad(x, fe, type, f0, q, gainDb) {
    const A = Math.pow(10, (gainDb || 0) / 40), w = (2 * Math.PI * f0) / fe, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'hautes') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else {         // étagère haute
      const r = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) + (A - 1) * cs + r); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - r);
      a0 = (A + 1) - (A - 1) * cs + r; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - r;
    }
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }
  // Sonie intégrée (LUFS) : pondération K, blocs de 400 ms (pas de 100 ms), seuil absolu −70, relatif −10.
  function sonie(buffer) {
    const fe = buffer.sampleRate, nc = Math.min(2, buffer.numberOfChannels);
    const canaux = [];
    for (let c = 0; c < nc; c++) canaux.push(biquad(biquad(buffer.getChannelData(c), fe, 'etagere', 1681.97, 0.7071, 3.999), fe, 'hautes', 38.13, 0.5));
    const bloc = Math.round(0.4 * fe), pas = Math.round(0.1 * fe), puissances = [];
    for (let d = 0; d + bloc <= buffer.length; d += pas) {
      let z = 0;
      for (const ch of canaux) { let s = 0; for (let i = d; i < d + bloc; i++) s += ch[i] * ch[i]; z += s / bloc; }
      puissances.push(z);
    }
    const L = (z) => -0.691 + 10 * Math.log10(z + 1e-15);
    const abs = puissances.filter((z) => L(z) > -70);
    if (!abs.length) return -70;
    const moy = abs.reduce((a, b) => a + b, 0) / abs.length;
    const rel = abs.filter((z) => L(z) > L(moy) - 10);
    return L(rel.reduce((a, b) => a + b, 0) / Math.max(1, rel.length));
  }
  function crete(buffer) {
    let m = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) m = v; } }
    return m > 1e-9 ? 20 * Math.log10(m) : -180;
  }
  const retardAuTempo = (bpm, fraction) => Math.round((60000 / bpm) * (fraction == null ? 0.75 : fraction));

  // courbe du plafond : linéaire jusqu'à 0,8 puis tangente hyperbolique vers 0,966 (−0,3 dBFS)
  function courbePlafond(n) {
    const c = new Float32Array(n), seuil = 0.8, plafond = 0.966;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1, ax = Math.abs(x);
      c[i] = Math.sign(x) * (ax <= seuil ? ax : seuil + (plafond - seuil) * Math.tanh((ax - seuil) / (plafond - seuil)));
    }
    return c;
  }

  function creer(ctx, options) {
    const o = options || {};
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v == null ? 1 : v; return g; };
    const entree = gain(1), pre = gain(1);
    const basses = ctx.createBiquadFilter(); basses.type = 'lowshelf'; basses.frequency.value = 95;
    entree.connect(pre).connect(basses);
    let dernier = basses;
    const eq = BANDES.map((f, i) => {
      const b = ctx.createBiquadFilter();
      b.type = i === 0 ? 'lowshelf' : i === BANDES.length - 1 ? 'highshelf' : 'peaking';
      b.frequency.value = f; b.Q.value = 1.36;
      dernier.connect(b); dernier = b;
      return b;
    });
    // largeur : matrice gauche/droite (g→g, d→g, g→d, d→d)
    const separe = ctx.createChannelSplitter(2), fusion = ctx.createChannelMerger(2);
    dernier.channelCountMode = 'explicit'; dernier.channelCount = 2; dernier.connect(separe);
    const matrice = [0, 1, 2, 3].map((k) => { const g = gain(k === 0 || k === 3 ? 1 : 0); separe.connect(g, k % 2); g.connect(fusion, 0, k >> 1); return g; });
    const bus = gain(1);
    fusion.connect(bus);
    // écho : retard réinjecté, adouci à chaque passage
    const retard = ctx.createDelay(2), reinjection = gain(0.32), douceur = ctx.createBiquadFilter(), echo = gain(0);
    douceur.type = 'lowpass'; douceur.frequency.value = 3800;
    fusion.connect(retard); retard.connect(douceur).connect(reinjection).connect(retard); retard.connect(echo).connect(bus);
    // réverbération
    const reverb = ctx.createConvolver(), espace = gain(0);
    let salle = null;
    fusion.connect(reverb).connect(espace).connect(bus);
    // dynamique
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = 0; comp.ratio.value = 3; comp.knee.value = 6; comp.attack.value = 0.01; comp.release.value = 0.2;
    const compensation = gain(1);
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    const plafond = ctx.createWaveShaper(); plafond.curve = courbePlafond(4097); plafond.oversample = 'none';   // sans suréchantillonnage : le plafond est strict
    bus.connect(comp).connect(compensation).connect(lim).connect(plafond);
    const destination = o.destination || ctx.destination;
    plafond.connect(destination);

    let r = Object.assign({}, DEFAUT, o.reglages || {});
    function appliquer() {
      const R = r.contourne ? Object.assign({}, DEFAUT, { ajustement: r.ajustement }) : r;
      const lisse = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.028);
      // réserve : on retire la moitié de la plus forte remontée d'égaliseur pour ne pas saturer
      lisse(pre.gain, Math.pow(10, (R.pre + (R.ajustement || 0) - 0.5 * Math.max(0, R.basses, ...R.eq)) / 20));
      lisse(basses.gain, R.basses);
      eq.forEach((b, i) => lisse(b.gain, R.eq[i] || 0));
      const L = clamp(R.largeur, 0, 200) / 100;
      matrice.forEach((g, k) => lisse(g.gain, (1 + (k === 0 || k === 3 ? 1 : -1) * L) / 2));
      lisse(retard.delayTime, clamp(R.retard, 10, 1990) / 1000);
      lisse(echo.gain, clamp(R.echo, 0, 100) / 100);
      lisse(espace.gain, clamp(R.espace, 0, 100) / 88);
      if (R.salle !== salle && R.espace > 0) { salle = R.salle; reverb.buffer = reponse(ctx, salle); }
      const c = clamp(R.compresseur, 0, 100);
      lisse(comp.threshold, -c * 0.3);
      lisse(comp.ratio, 1 + c * 0.05);
      lisse(compensation.gain, Math.pow(10, (c * 0.08) / 20));      // le compresseur rend un peu de ce qu'il prend
    }
    appliquer();
    return {
      entree, sortie: plafond,
      regler(p) { r = Object.assign({}, r, p || {}); if (p && p.eq) r.eq = p.eq.slice(); appliquer(); return Object.assign({}, r); },
      reglages: () => Object.assign({}, r, { eq: r.eq.slice() }),
      mesures: () => ({ compression: comp.reduction, limitation: lim.reduction }),
      niveler(buffer, cible) {
        const L = sonie(buffer), aj = clamp((cible == null ? -16 : cible) - L, -12, 12);
        this.regler({ ajustement: Math.round(aj * 10) / 10 });
        return aj;
      },
      detruire() { try { entree.disconnect(); plafond.disconnect(); } catch (e) { /* déjà débranché */ } },
      noeuds: { pre, basses, eq, comp, lim, plafond, reverb },
    };
  }

  const SORTIE_AUDIO = { creer, PRESETS, BANDES, SALLES, DEFAUT, reponse, sonie, crete, retardAuTempo };
  if (typeof window !== 'undefined') window.SORTIE_AUDIO = SORTIE_AUDIO;
})();
