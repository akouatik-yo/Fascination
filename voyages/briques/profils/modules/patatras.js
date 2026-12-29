/* Profils · la liste de La Maison Patatras */
(function () {
  'use strict';
  const P = 'voyages.patatras.';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#f6e7c1"/><path d="M10 26l52 22" stroke="#8a5a34" stroke-width="7"/><circle cx="24" cy="21" r="9" fill="#3f6f9c" stroke="#2b2630" stroke-width="3"/><path d="M62 80V60h8v20zM74 80V60h8v20z" fill="#fff" stroke="#2b2630" stroke-width="3"/></svg>');
  /* [id, nom, pièce] */
  const MACHINES = [['cuisine', 'La Tartine', 'Dans la cuisine'], ['bonne-nuit', 'Bonne nuit', 'Près de la porte d’entrée'], ['placard', 'Derrière la porte', 'Près de la porte d’entrée'], ['presque', 'Presque', 'Au salon'], ['chapitre-deux', 'Chapitre deux', 'Dans la bibliothèque'], ['bulle', 'Une bulle', 'Dans la salle de bains'], ['debout', 'Debout !', 'Dans la chambre'], ['promenade', 'La Promenade', 'Au grenier'], ['clair-de-lune', 'Clair de lune', 'À l’observatoire'], ['marguerite', 'La Marguerite', 'Dans la serre'], ['chaussette', 'La Chaussette', 'À la cave'], ['souris', 'La Souris', 'Dans la cabane']];

  function releve(S, lire) {
    const vues = lire(P + 'vues') || {}, faites = lire(P + 'faites') || {}, lecons = lire(P + 'lecons') || {}, miennes = lire(P + 'machines') || [];
    for (const [id] of MACHINES) if (vues[id] || faites[id]) S.vu(id);
    for (const id of ['ding', 'ficelle', 'patience']) if (lecons[id]) S.vu('lecon-' + id);
    if (['ding', 'ficelle', 'patience'].every((id) => lecons[id])) S.medaille('diplome');
    if (miennes.length) {
      S.vu('gardee');
      S.record('pieces', Math.max(...miennes.map((m) => ((m.doc && m.doc.pieces) || []).length)));
    }
    for (const [id] of MACHINES) { const r = lire(P + 'reparer-' + id); if (r && r.pieces && r.pieces.length) S.vu('atelier-reparer'); }
  }

  PF.module('patatras', {
    nom: 'La Maison Patatras',
    decouvertes: [
      ...MACHINES.map(([id, nom, ou]) => ({ id, nom, groupe: 'Les machines', indice: ou, poids: 1 })),
      { id: 'sonnette', nom: 'Le Coup de sonnette', groupe: 'Les machines', indice: 'La porte d’entrée attend qu’on en ait vu quelques-unes', poids: 1 },
      { id: 'lecon-ding', nom: 'Leçon : Ding !', groupe: 'L’atelier', indice: 'La première des trois petites leçons', poids: 1 },
      { id: 'lecon-ficelle', nom: 'Leçon : la ficelle', groupe: 'L’atelier', indice: 'La deuxième leçon', poids: 1 },
      { id: 'lecon-patience', nom: 'Leçon : Patience', groupe: 'L’atelier', indice: 'La troisième leçon', poids: 1 },
      { id: 'gardee', nom: 'Une machine à moi', groupe: 'L’atelier', indice: 'Construis, essaie, puis « Garder »', poids: 1 },
      { id: 'atelier-reparer', nom: 'Le réparateur', groupe: 'L’atelier', indice: 'Sur la fiche d’une machine, il y a un marteau', poids: 1 },
      { id: 'sabotage', nom: 'Le saboteur', groupe: 'L’atelier', indice: 'Sur la fiche d’une machine, il y a une main', poids: 1 },
      { id: 'oie', nom: 'L’oie à la fenêtre', groupe: 'La maison', indice: 'Elle n’est jamais deux fois à la même fenêtre', poids: 1 }
    ],
    medailles: [
      { id: 'diplome', nom: 'Diplômé de l’oie', texte: 'Trois leçons. L’oie signe le diplôme à contrecœur.' },
      { id: 'coup-de-pouce', nom: 'Coup de pouce', texte: 'A aidé la machine d’une pichenette. Elle s’en souvient.' },
      { id: 'vexant', nom: 'Ça marche encore. Vexant.', texte: 'A saboté une machine qui a réussi quand même.', secret: true },
      { id: 'honk', nom: 'Honk', texte: 'A dérangé l’oie à sa fenêtre.', secret: true }
    ],
    records: [{ id: 'pieces', nom: 'La plus grande machine gardée', unite: 'pièces', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      return (lire(P + 'machines') || []).map((m) => ({ cle: 'machine:' + m.cle, nom: m.nom || 'Ma machine', genre: 'objet', vignette, date: m.date || 0 }));
    },
    suivre(S) {
      const MP = window.MP; if (!MP || !MP.jeu) return;
      releve(S, lireIci);
      S.stock(P, () => releve(S, lireIci));
      S.touche('.mp-fenetre, .mp-oie0', () => { S.vu('oie'); S.medaille('honk'); });
      let grande = false;
      S.chaque(800, () => {
        const ecran = MP.jeu.nom, t = (s) => (document.querySelector(s) || {}).textContent || '';
        if (ecran === 'maison' && MP.grandes && MP.grandes[0] && t('.mp-fiche h2') === MP.grandes[0].nom) grande = true;
        if (ecran === 'spectacle') {
          const h = t('.mp-fin h2');
          if (grande && h === 'ET VOILÀ !') S.vu('sonnette');
          if (/pichenette/.test(t('.mp-fin small'))) S.medaille('coup-de-pouce');
        } else if (ecran !== 'maison') grande = false;
        if (ecran === 'atelier') {
          const h = t('.mp-verdict h2');
          if (h === 'RATÉ !' || h === 'CATASTROPHE !') S.vu('sabotage');
          if (h === 'RATÉ !') S.medaille('vexant');
          if (/La salle remarche/.test(t('.mp-verdict p'))) S.vu('atelier-reparer');
        }
      });
      const d = String(S.demande || '');
      if (d.indexOf('machine:') === 0) {
        const e = (lireIci(P + 'machines') || []).find((m) => 'machine:' + m.cle === d);
        const aller = () => {
          if (!MP.jeu.ecran) return setTimeout(aller, 700);
          try { const doc = MP.copie(e.doc); if (e.base) doc.base = MP.machines.find((m) => m.id === e.base) || null; MP.jeu.aller('atelier', { mode: 'libre', doc }); } catch (x) { /* on reste à la maison */ }
          S.fini();
        };
        if (e) aller(); else S.fini();
      }
    }
  });
})();
