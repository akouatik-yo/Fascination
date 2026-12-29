/* Profils · la liste de Badaboum & Fils */
(function () {
  'use strict';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#cfe3ef"/><path d="M26 86V22h30v64z" fill="#d8895a" stroke="#2b2630" stroke-width="4"/><path d="M34 32h6v8h-6zM46 32h6v8h-6zM34 50h6v8h-6zM46 50h6v8h-6zM34 68h6v8h-6zM46 68h6v8h-6z" fill="#fff3c4"/><circle cx="70" cy="74" r="10" fill="#d8202c" stroke="#2b2630" stroke-width="3"/></svg>');
  const CHAPITRES = [
    ['Tout doit descendre', [['mimosas', 'Les Mimosas'], ['pluvier', 'La Tour Pluvier'], ['hotel', 'Grand Hôtel Moderne'], ['acacias', 'La barre des Acacias']]],
    ['Tout ce qui dépasse', [['noix', 'La noix'], ['chateau', 'Le champignon'], ['refroidissement', 'Le grand oui'], ['silos', 'Les trois silos']]],
    ['L’un après l’autre', [['viaduc', 'Le viaduc aux chèvres'], ['ponton', 'Le ponton'], ['grue', 'Les clés'], ['concerto', 'Concerto pour pont et grue']]],
    ['Folies', [['canard', 'Le canard part'], ['maire', 'M. le Maire se montre'], ['roue', 'La roue libre'], ['rue', 'La rue des Soupirs']]]
  ];
  const CHARGES = { timide: 'La Timide', diva: 'La Diva', costaude: 'La Costaude', retardataire: 'La Retardataire', grignoteuse: 'La Grignoteuse', ronfleuse: 'La Ronfleuse', glaciale: 'La Glaciale', moelleuse: 'La Moelleuse', farceuse: 'La Farceuse', gonflable: 'La Gonflable', jumelle: 'La Jumelle', patronne: 'La Patronne' };
  const MISSIONS = [].concat(...CHAPITRES.map((c) => c[1].map((m) => m[0])));

  function releve(S, lire) {
    const et = lire('badaboum:etoiles') || {};
    let etoiles = 0;
    for (const id of MISSIONS) {
      const e = et[id];
      if (e && e.some(Boolean)) S.vu(id);
      const n = e ? e.filter(Boolean).length : 0; etoiles += n;
      if (n === 3) { S.vu('trois-etoiles'); S.medaille('notaire'); }
      if (lire('badaboum:echecs:' + id) >= 3) S.medaille('honte');
    }
    if (etoiles) S.record('etoiles', etoiles);
    for (const id of MISSIONS.concat('libre')) {
      const l = lire('badaboum:prep:' + id);
      if (!Array.isArray(l)) continue;
      for (const c of l) if (c && CHARGES[c.type]) { S.vu('charge-' + c.type); if (c.type === 'farceuse') S.medaille('confettis'); }
    }
    if (lire('badaboum:batiment')) S.vu('chantier');
  }

  const decouvertes = [];
  CHAPITRES.forEach(([chapitre, l], c) => l.forEach(([id, nom], i) => decouvertes.push({ id, nom, groupe: chapitre, indice: 'Chapitre ' + (c + 1) + ', mission ' + (i + 1), poids: 1 })));
  for (const t in CHARGES) decouvertes.push({ id: 'charge-' + t, nom: CHARGES[t], groupe: 'Les charges', indice: 'À poser sur un chantier. Elles arrivent au fil des missions.', poids: 1 });
  decouvertes.push(
    { id: 'trois-etoiles', nom: 'Un travail trois étoiles', groupe: 'La maison', indice: 'Les trois conditions, même en plusieurs fois', poids: 1 },
    { id: 'chantier', nom: 'Mon propre immeuble', groupe: 'La maison', indice: 'Au chantier libre, c’est toi le client', poids: 1 },
    { id: 'regarder', nom: 'Juste regarder', groupe: 'La maison', indice: 'Pour les jours où l’on ne veut rien poser', poids: 1 }
  );

  PF.module('badaboum', {
    nom: 'Badaboum & Fils',
    decouvertes,
    medailles: [
      { id: 'honte', nom: 'Il s’est juste assis', texte: 'Trois essais sur le même immeuble. Il a de la personnalité.' },
      { id: 'notaire', nom: 'Propre comme un devis', texte: 'Trois étoiles : même le voisin n’a rien à dire.' },
      { id: 'confettis', nom: 'Poussière de fête', texte: 'A confié une démolition à la Farceuse.', secret: true },
      { id: 'proprietaire', nom: 'Bâtir pour mieux tomber', texte: 'A construit un immeuble de ses mains, puis lui a fait ce qu’on sait.', secret: true }
    ],
    records: [{ id: 'etoiles', nom: 'Étoiles de démolisseur', unite: 'étoiles', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      const b = lire('badaboum:batiment');
      return b ? [{ cle: 'batiment', nom: b.nom || 'Mon immeuble', genre: 'objet', vignette, date: 0 }] : [];
    },
    suivre(S) {
      const BF = window.BF; if (!BF || !BF.jeu) return;
      releve(S, lireIci);
      S.stock('badaboum:', () => releve(S, lireIci));
      S.espionner(BF.jeu, 'regarder', () => S.vu('regarder'));
      /* au départ du tir sur le chantier libre (l'écran de tir peut durer moins d'une seconde : un relevé périodique le manquait) */
      S.espionner(BF.jeu, 'aller', (r, a) => { if (a[0] === 'tir' && a[1] && a[1].libre && lireIci('badaboum:batiment')) S.medaille('proprietaire'); });
      if (S.demande === 'batiment') {
        const aller = () => { if (!BF.jeu.ecran || !BF.jeu.ecran()) return setTimeout(aller, 700); try { BF.jeu.aller('constructeur', {}); } catch (e) { /* on reste à l'écran titre */ } S.fini(); };
        aller();
      }
    }
  });
})();
