/* Voyages — nappe d'ambiance (brique générique, Web Audio, aucune dépendance)
   Le lit sonore d'un lieu qu'on traverse (tiré de l'hydrophone d'Abysses) : un bruit brun filtré qui suit la profondeur
   (eau), un souffle en bande balayée très lentement, une pression de trois sinus sur une note (graves audibles même sans
   basses : harmoniques 2 et 3), et un grondement de poussée (bande de bruit + battement grave) qui suit la vitesse et le
   virage, avec panoramique. Tout est paramétré par quelques nombres qu'on règle à chaque image.

   const n = NAPPE.creer(contexte, { destination })     // destination : nœud (la sortie commune, un gain maître…)
   n.regler({ profondeur: 0..1, poussee: 0..1.3, virage: -1..1, note: 55, creux: 0..1, eau: 1, niveau: 1, grave: 1 }, lissage?)
       profondeur  0 = surface (eau claire, souffle plein), 1 = fosse (eau sourde, pression pleine)
       poussee     la force de propulsion (vitesse) ; virage : panoramique du grondement
       note        fondamentale de la pression, en Hz (40 à 110 convient) ; elle glisse en 2,4 s
       creux       0..1 : baisse temporaire (les phares s'éteignent, un silence se fait) ; eau, niveau, grave : multiplicateurs d'un lieu
   n.noeuds  { bruit, eau, souffle, pression, grondement }   n.detruire()
   NAPPE.PARAMETRES : les valeurs par défaut et les courbes (voir le haut du fichier)
   Le son n'a pas été écouté : voir NOTES.md (mesures hors ligne).
*/
(function () {
  'use strict';
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const P = {
    filtreSurface: 400, filtreFosse: 170,      // coupure du passe-bas de l'eau (Hz) en surface / en fosse
    niveauEau: [0.34, 0.23],                   // gain de l'eau, surface → fosse
    niveauSouffle: [0.07, 0.04],
    pression: [0.004, 0.04],                   // gain de la pression, surface → fosse
    rangs: [1, 2.002, 3], poidsRangs: [0.7, 0.32, 0.17],
  };

  function creer(ctx, options) {
    const o = options || {}, sr = ctx.sampleRate | 0, destination = o.destination || ctx.destination;
    // bruit brun de six secondes, raccordé en boucle
    const len = sr * 6, buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let l = 0;
    for (let i = 0; i < len; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2; }
    for (let i = 0; i < sr; i++) { const k = i / sr; d[i] = d[i] * k + d[len - sr + i] * (1 - k); }
    const sortie = ctx.createGain(); sortie.connect(destination);
    const bruit = ctx.createBufferSource(); bruit.buffer = buf; bruit.loop = true; bruit.loopEnd = (len - sr) / sr;
    // eau
    const eauLp = ctx.createBiquadFilter(); eauLp.type = 'lowpass'; eauLp.frequency.value = 800;
    const eauG = ctx.createGain(); eauG.gain.value = 0.31; bruit.connect(eauLp); eauLp.connect(eauG); eauG.connect(sortie);
    // souffle du courant : bruit en bande, balayée très lentement, panoramique qui se promène
    const s2 = ctx.createBufferSource(); s2.buffer = buf; s2.loop = true; s2.loopEnd = 5; s2.playbackRate.value = 0.87;
    const souffleBp = ctx.createBiquadFilter(); souffleBp.type = 'bandpass'; souffleBp.frequency.value = 340; souffleBp.Q.value = 1.6;
    const souffleG = ctx.createGain(); souffleG.gain.value = 0.1; const souffleP = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    s2.connect(souffleBp); souffleBp.connect(souffleG);
    if (souffleP) { souffleG.connect(souffleP); souffleP.connect(sortie); } else souffleG.connect(sortie);
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.041; lfoG.gain.value = 130; lfo.connect(lfoG); lfoG.connect(souffleBp.frequency);
    const lfp = ctx.createOscillator(), lfpG = ctx.createGain(); lfp.frequency.value = 0.063; lfpG.gain.value = 0.55;
    if (souffleP) { lfp.connect(lfpG); lfpG.connect(souffleP.pan); lfp.start(); }
    lfo.start(); s2.start(0, 1.3);
    // pression : trois sinus sur la note
    const pressionG = ctx.createGain(); pressionG.gain.value = 0.003;
    const osc = P.rangs.map((r, i) => { const x = ctx.createOscillator(), g = ctx.createGain(); x.frequency.value = 55 * r; g.gain.value = P.poidsRangs[i]; x.connect(g); g.connect(pressionG); x.start(); return x; });
    pressionG.connect(sortie);
    // grondement de poussée : même eau en bande étroite, et un battement grave modulé
    const gronde = ctx.createGain(), grondeBp = ctx.createBiquadFilter(); grondeBp.type = 'bandpass'; grondeBp.frequency.value = 92; grondeBp.Q.value = 0.49;
    bruit.connect(grondeBp); grondeBp.connect(gronde); gronde.gain.value = 0.01;
    const grondeP = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (grondeP) { gronde.connect(grondeP); grondeP.connect(sortie); } else gronde.connect(sortie);
    const tonG = ctx.createGain(), ton = ctx.createOscillator(), batt = ctx.createOscillator(), battG = ctx.createGain();
    ton.frequency.value = 38; batt.frequency.value = 2; tonG.gain.value = 0.001; ton.connect(tonG); tonG.connect(sortie);
    battG.gain.value = 0.47; batt.connect(battG); battG.connect(ton.frequency); ton.start(); batt.start(); bruit.start();

    const lerp = (a, b, t) => a[0] + (a[1] - a[0]) * t;
    function regler(r, lissage) {
      const t = ctx.currentTime, k = lissage == null ? 1 : lissage;
      const prof = clamp(r.profondeur == null ? 0 : r.profondeur, 0, 1), creux = clamp(r.creux || 0, 0, 1);
      const force = clamp(r.poussee || 0, 0, 1.3), eau = r.eau == null ? 1 : r.eau, niv = r.niveau == null ? 1 : r.niveau, grave = r.grave == null ? 1 : r.grave;
      const lent = (p, v, tc) => p.setTargetAtTime(v, t, tc * k);
      // poussée (constantes de temps de l'hydrophone d'Abysses)
      lent(ton.frequency, 36 + 28 * force, 0.33); lent(batt.frequency, 2 + 4 * force, 0.45);
      lent(tonG.gain, 0.013 + 0.047 * force, 0.3); lent(gronde.gain, 0.03 + 0.39 * force, 0.32); lent(grondeBp.frequency, 77 + 285 * force, 0.49);
      if (grondeP) lent(grondeP.pan, clamp(-(r.virage || 0), -1, 1), 0.39);
      // lit d'eau, souffle, pression
      lent(eauLp.frequency, (P.filtreSurface - (P.filtreSurface - P.filtreFosse) * Math.pow(prof, 0.6)) * eau * (1 - 0.35 * creux), 0.9);
      lent(eauG.gain, lerp(P.niveauEau, 0, prof) * niv * (1 - 0.5 * creux), 0.8);
      lent(souffleG.gain, lerp(P.niveauSouffle, 0, prof) * niv * (1 - 0.7 * creux), 1.1);
      lent(pressionG.gain, (P.pression[0] + (P.pression[1] - P.pression[0]) * Math.pow(prof, 0.8)) * grave, 1.5);
      if (r.note) osc.forEach((x, i) => lent(x.frequency, r.note * P.rangs[i], 2.4));
    }
    function detruire() {
      for (const n of [bruit, s2, lfo, lfp, ton, batt, ...osc]) { try { n.stop(); } catch (e) { /* déjà arrêté */ } }
      try { sortie.disconnect(); } catch (e) { /* déjà débranché */ }
    }
    return { regler, detruire, sortie, noeuds: { bruit, eau: eauG, souffle: souffleG, pression: pressionG, grondement: gronde } };
  }

  const NAPPE = { creer, PARAMETRES: P };
  if (typeof window !== 'undefined') window.NAPPE = NAPPE;
})();
