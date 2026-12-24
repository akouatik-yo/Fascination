/* Voyages — briques/artifice · le son du feu d'artifice (tout fabriqué sur l'appareil, d'avance)
   ARTIFICE_SON.creer() → { allumer(on), actif(), volume(v), decor(nom), evenement(type, x, y, z, p, camH), fermer() }
   - chaque bruit part au moment de l'éclair, mais arrive après distance / 343 m/s (≈ 1,7 s pour un éclat
     à 580 m) ; il s'affaiblit avec la distance, perd ses aigus (un bus par tranche de distance), se place à
     gauche ou à droite ;
   - éclat : claquement (bruit blanc bref), coup grave (sinus qui glisse de 70 à 28 Hz) doublé d'un corps à 170 Hz pour
     les petits haut-parleurs, roulement (bruit brun) ; marron : plus fort, plus long ; départ : le « poum » du mortier et
     le souffle ; sifflet : glissando vibré ; crépitement : rafale de claquements de 2 à 6 ms ; fontaines, roue, cascade,
     bengale : boucles de chuintement ; abeilles : bourdon ; poissons : frisson ;
   - l'écho du lieu : le lac (retour de la rive et des arbres), la plage du bac à sable (plus sèche, plus courte) ;
   - depuis la v7 : les sons sont des tampons en plusieurs variantes, joués par le moteur commun (son/moteur-son.js) : vingt-quatre
     voix au plus, un limiteur, une surveillance. La musique du compositeur passe par le même limiteur
     (sortieCommune() → { contexte, destination }). */
(function () {
  'use strict';
  const C_SON = 343, ENTREE = 2.6;      // gain d'ensemble, calé sur la sonie d'avant

  // une rafale de claquements brefs, en grappes, de hauteurs variées
  function rafale(c, o, duree) {
    const sr = c.sampleRate, b = c.createBuffer(1, Math.round(sr * duree), sr), d = b.getChannelData(0); let t = 0;
    while (t < d.length) {
      const L = Math.round(sr * o.ra(0.002, 0.007)), a = o.ra(0.4, 1), f = o.ra(0.2, 0.8); let y = 0;
      for (let k = 0; k < L && t + k < d.length; k++) { y = y * f + o.ra(-1, 1) * (1 - f); d[t + k] += y * a * Math.exp(-k / (L * 0.3)) * 2.2; }
      t += Math.round(sr * o.ra(0.004, 0.034) * (o.alea() < 0.2 ? 3 : 1));
    }
    return b;
  }
  // le bas inaudible (moins de 38 Hz) ne ferait que pomper le limiteur
  const coupeBas = (c, sortie) => { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 38; f.Q.value = 0.7; f.connect(sortie); return f; };
  const eclat = (e) => (c, sortie, i, o) => {      // e : étirement du temps
    const s = coupeBas(c, sortie);
    o.bruit(o.blanc, 0, e > 1.2 ? 0.32 : 0.18, 'highpass', 600, 0, 0.5, 0.9, 0.002, s);
    o.bruit(o.blanc, 0, 0.5 * e, 'lowpass', o.ra(3300, 4300), 300, 0.6, 0.5, 0.004, s);
    o.ton(0, 0.75 * e, 'sine', o.ra(72, 86), 28, 0.8, 0.006, s);
    o.ton(0, 0.3 * e, 'triangle', o.ra(155, 190), 62, 0.32, 0.004, s);
    o.bruit(o.brun, 0, (e > 1.2 ? 2.6 : 1.6) * e, 'lowpass', o.ra(380, 460), 90, 0.6, 0.55, 0.05, s);
  };
  const chuint = (type, f, q, buf, a) => (c, sortie, i, o) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = o[buf]; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = a; s.connect(fl).connect(g).connect(sortie); s.start(0, i); return g; };

  const SONS = {
    depart: { duree: 0.52, variantes: 3, faire(c, s, i, o) { o.ton(0, 0.22, 'sine', o.ra(110, 130), 45, 0.7, 0.004); o.bruit(o.blanc, 0, 0.5, 'bandpass', o.ra(800, 1000), 400, 0.8, 0.35, 0.01); } },
    eclat: { duree: 1.65, variantes: 4, faire: eclat(1) },
    petit: { duree: 1.12, variantes: 4, faire: eclat(0.67) },
    marron: { duree: 3.3, variantes: 3, faire: eclat(1.265) },
    pop: { duree: 0.36, variantes: 5, faire(c, s, i, o) { o.bruit(rafale(c, o, 0.4), 0, 0.35, 'highpass', 1500, 0, 0.5, 1, 0.002); } },
    crepite: { duree: 2.35, variantes: 3, faire(c, s, i, o) { o.bruit(rafale(c, o, 2.4), 0, 2.3, 'highpass', 1200, 0, 0.5, 1, 0.03); } },
    salve: { duree: 0.37, variantes: 3, faire(c, s, i, o) { o.ton(0, 0.22, 'sine', o.ra(110, 135), 45, 0.7, 0.004); o.bruit(o.blanc, 0, 0.35, 'bandpass', o.ra(800, 1100), 400, 0.8, 0.35, 0.01); } },
    sifflet: { duree: 2.4, variantes: 3, faire(c, s, i, o) { const t = o.ton(0, 2.38, 'sawtooth', o.ra(1150, 1350), o.ra(2700, 3100), 0.06, 0.2); o.lfo(t.source.frequency, o.ra(9, 14), 60, 0, 2.38); o.bruit(o.blanc, 0, 2.38, 'bandpass', 2600, 4200, 6, 0.05, 0.2); } },
    fontaine: { duree: 2.6, boucle: 0.4, faire: chuint('bandpass', 3400, 0.6, 'blanc', 0.28) },
    'fontaine-forte': { duree: 2.6, boucle: 0.4, faire: chuint('bandpass', 2200, 0.6, 'blanc', 0.4) },
    rideau: { duree: 2.6, boucle: 0.4, faire: chuint('bandpass', 1800, 0.6, 'rose', 0.45) },
    bengale: { duree: 2.6, boucle: 0.4, faire: chuint('lowpass', 500, 0.6, 'rose', 0.28) },
    roue: { duree: 2, boucle: 0.5, faire(c, s, i, o) { const g = chuint('bandpass', 3400, 0.6, 'blanc', 0.28)(c, s, i, o); o.lfo(g.gain, 6, 0.17, 0, 2.5); } },      // 6 battements par seconde ; la vitesse de lecture fait accélérer la roue
    petard: { duree: 0.24, variantes: 3, faire(c, s, i, o) { o.bruit(o.blanc, 0, 0.09, 'highpass', 1400, 0, 0.6, 1.1, 0.001); o.bruit(o.blanc, 0, 0.22, 'bandpass', o.ra(2100, 2700), 700, 0.9, 0.45, 0.002); o.ton(0, 0.12, 'sine', 160, 60, 0.5, 0.002); } },
    meche: { duree: 1.6, boucle: 0.3, faire: chuint('bandpass', 3700, 1.6, 'blanc', 0.13) },
    bourdon: { duree: 2.3, variantes: 2, faire(c, s, i, o) { for (let k = 0; k < 3; k++) { const t = o.ton(k * 0.1, 2, 'sawtooth', 180 + k * 70, 320 + k * 90, 0.045, 0.2); o.lfo(t.source.frequency, 7 + k * 3, 40, k * 0.1, 2); } } },
    frisson: { duree: 2.05, variantes: 2, faire(c, s, i, o) { o.bruit(o.blanc, 0, 2, 'bandpass', 5200, 7000, 2, 0.18, 0.1); } },
    // l'ambiance, très bas : l'eau qui clapote (l'étang), le ressac et le vent (la plage)
    etang: { duree: 9.52, boucle: 1, taux: 16000, faire(c, s, i, o) { const g = chuint('lowpass', 260, 0.7, 'brun', 0.05)(c, s, 0, o); o.lfo(g.gain, 0.21, 0.02, 0, 10.52); } },
    plage: { duree: 9.52, boucle: 1, taux: 16000, faire(c, s, i, o) { const g = chuint('bandpass', 320, 0.7, 'rose', 0.04)(c, s, 0, o); o.lfo(g.gain, 0.21, 0.02, 0, 10.52); } },
  };
  // l'écho de chaque lieu : [retard (s), force]
  const LIEUX = {
    lac: { niveau: 0.9, duree: 0.5, clarte: 0.25, echos: [[0.62, 0.55], [1.35, 0.38], [2.3, 0.2]], echoClarte: 1500 },
    plage: { niveau: 0.8, duree: 0.35, clarte: 0.4, echos: [[0.11, 0.5], [0.23, 0.35], [0.41, 0.2]], echoClarte: 2600 },
  };

  function creer() {
    let lieu = 'lac', ambiance = null, dernierPop = -1, m = null, fait = null;
    const cle = (nom) => (nom === 'plage' ? 'plage' : 'lac');
    function moteur() { if (!m && window.MOTEUR_SON) m = window.MOTEUR_SON.page({ latence: 0.12, voix: 24, reverb: LIEUX[lieu], volume: 0.8 }); return m; }
    function preparer() { if (!fait && moteur()) { fait = m.fabriquer(SONS); ambiance = m.boucle(lieu === 'plage' ? 'plage' : 'etang', { gain: ENTREE }); } return fait; }
    const attente = setTimeout(preparer, 700);      // laisse d'abord s'ouvrir la scène

    function evenement(type, x, y, z, p, camH) {
      if (!m || !m.actif()) return;
      p = p || {};
      if (type === 'depart' || type === 'salve') y = 1;
      const d = Math.hypot(x, y - camH, z), base = ENTREE / (1 + d / 220);
      const lieuDe = { pan: borne((x / Math.max(80, d)) * 1.6, 0.9), bus: d < 130 ? 'pres' : d < 380 ? 'moyen' : 'loin', delai: d / C_SON };
      const va = (nom, gain, o) => m.jouer(nom, Object.assign({ gain: gain * base }, lieuDe, o));
      const varie = 0.94 + Math.random() * 0.12, n = p.n || 1, dur = p.duree;
      const longue = (nom, defaut, o) => { const D = Math.max(0.5, dur || defaut); va(nom, 0.5, Object.assign({ boucle: true, duree: D, attaque: Math.min(0.5, D / 3), chute: Math.min(1, D / 3), groupe: 0.08 }, o)); };
      if (type === 'eclat') va('eclat', 0.95 * Math.min(1.6, p.force || 1), { vitesse: varie });
      else if (type === 'petit') va('petit', 0.43, { vitesse: varie });
      else if (type === 'marron') va('marron', 1.4, { vitesse: varie, priorite: 1.5 });
      else if (type === 'depart' || type === 'salve') {
        va(type, p.discret ? 0.35 : 0.6, { vitesse: varie, groupe: 0.05 });
        if (p.siffle) va('sifflet', 0.6, { delai: lieuDe.delai + 0.05, vitesse: Math.max(0.7, Math.min(1.7, 2.4 / (p.siffle * 0.95))) });
      } else if (type === 'pop') {
        const t = m.maintenant(); if (t - dernierPop < 0.05) return; dernierPop = t;
        va('pop', 0.55 * Math.min(1.2, 0.35 + Math.sqrt(n) * 0.2), { duree: Math.min(0.35, 0.05 + n * 0.02), vitesse: varie, groupe: 0.05 });
      } else if (type === 'crepite') va('crepite', 0.55 * Math.min(1.1, 0.3 + Math.sqrt(n) * 0.06), { delai: lieuDe.delai + (p.t0 || 1) * 0.85, duree: Math.max(0.3, (p.t1 || 2) - (p.t0 || 1)) + 0.4, vitesse: varie, chute: 0.2, groupe: 0.06 });
      else if (type === 'fontaine') longue(p.roue ? 'roue' : p.bengale ? 'bengale' : p.rideau ? 'rideau' : p.fort ? 'fontaine-forte' : 'fontaine', 8, p.roue ? { vitesse: 0.5, vitesseFin: 1.8 } : null);
      else if (type === 'petard') va('petard', 0.9 * Math.min(1.6, p.force || 1), { vitesse: varie });
      else if (type === 'meche') longue('meche', 2, { gain: 0.35 * base });
      else if (type === 'bourdon' || type === 'frisson') va(type, 0.4, { duree: Math.min(2, dur || 2), vitesse: varie, chute: 0.2 });
    }
    const borne = (v, a) => Math.max(-a, Math.min(a, v));
    return {
      allumer(v) { if (v) preparer(); return !!m && m.allumer(v); },
      actif: () => !!m && m.actif(),
      volume(v) { if (moteur()) m.volume(v); },
      decor(nom) {
        if (cle(nom) === lieu) return; lieu = cle(nom); if (!m) return;
        m.reverb(LIEUX[lieu]); if (ambiance) { ambiance.arreter(0.4); ambiance = m.boucle(lieu === 'plage' ? 'plage' : 'etang', { gain: ENTREE }); }
      },
      evenement, preparer,
      voix: () => (m ? m.voix() : 0),
      contexte: () => moteur() && m.contexte(),
      sortieCommune: () => (moteur() && m.contexte() ? { contexte: m.contexte(), destination: m.musique, moteur: m } : null),
      mesures: () => (m ? m.mesures() : null),
      fermer() { clearTimeout(attente); if (m) m.fermer(); m = null; },
    };
  }
  window.ARTIFICE_SON = { creer, SONS };
})();
