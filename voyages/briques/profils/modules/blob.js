/* Profils · la liste du Blob */
(function () {
  'use strict';
  const CLE = 'voyages-blob';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  /* les buts de Saint-Flocon, dans l'ordre où ils viennent */
  const BOURG = [['flocons', 'Les premiers flocons'], ['porte', 'Sous la porte'], ['egouts', 'La visite des égouts'], ['cageots', 'Six cageots'], ['horloge', 'Il est quelle heure ?'], ['fontaine', 'La fontaine'], ['lait', 'La traversée de la Lait'], ['portes', 'Deux portes à la fois'], ['silos', 'Les silos'], ['enseigne', 'L’enseigne'], ['cinema', 'L’heure du cinéma']];

  function releve(S, lire) {
    const r = lire(CLE);
    if (r && r.couleur && r.couleur !== 'framboise') S.vu('couleur');
    if (r && r.aspect === 'vrai') S.vu('vrai');
  }

  PF.module('blob', {
    nom: 'Le Blob',
    decouvertes: [
      { id: 'nourrir', nom: 'Le blob à nourrir', groupe: 'La bête', indice: 'Une seule cellule, très bon appétit', poids: 1 },
      { id: 'objet', nom: 'Il avale n’importe quoi', groupe: 'La bête', indice: 'Propose-lui un objet', poids: 1 },
      { id: 'sel', nom: 'Une pincée de sel', groupe: 'La bête', indice: 'Ce qu’il n’aime pas', poids: 1 },
      { id: 'ciseaux', nom: 'Coupé en deux', groupe: 'La bête', indice: 'Il ne t’en voudra pas', poids: 1 },
      { id: 'vrai', nom: 'Le vrai visage', groupe: 'La bête', indice: 'Sous la gelée, il y a une autre bête', poids: 1 },
      { id: 'couleur', nom: 'Un autre parfum', groupe: 'La bête', indice: 'La framboise n’est pas obligatoire', poids: 1 },
      { id: 'labyrinthe', nom: 'Le labyrinthe', groupe: 'Les expériences', indice: 'Deux repas, un dédale', poids: 1 },
      { id: 'trouve', nom: 'Il a trouvé la sortie', groupe: 'Les expériences', indice: 'Attends qu’il fasse le ménage', poids: 1 },
      { id: 'dessine', nom: 'Mon dédale', groupe: 'Les expériences', indice: 'Dessine tes cloisons', poids: 1 },
      { id: 'rails', nom: 'Les chemins de fer', groupe: 'Les expériences', indice: 'Des villes en flocons d’avoine', poids: 1 },
      { id: 'saint-flocon', nom: 'Il est arrivé par le train', groupe: 'Saint-Flocon', indice: 'Un bourg tranquille, jusqu’ici', poids: 1 },
      ...BOURG.map(([id, nom]) => ({ id: 'b-' + id, nom, groupe: 'Saint-Flocon', indice: 'La suite de l’histoire', poids: 1 }))
    ],
    medailles: [
      { id: 'indigestion', nom: 'Rendez la cuillère', texte: 'A fait recracher au blob ce qu’il avait très bien rangé.' },
      { id: 'urbaniste', nom: 'Ni plan, ni permis', texte: 'Est resté devant ses chemins de fer jusqu’à ce qu’ils aient l’air sérieux.' },
      { id: 'prefet', nom: 'Monsieur le Préfet', texte: 'Saint-Flocon jusqu’au générique. Le maire cherche du travail.', secret: true },
      { id: 'framboise', nom: 'Toutes les confitures', texte: 'Quatre parfums essayés. Il préfère l’avoine.', secret: true }
    ],
    records: [{ id: 'volume', nom: 'Le plus gros blob', unite: 'cm³', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations() { return []; },
    suivre(S) {
      const BL = window.BL; if (!BL) return;
      releve(S, lireIci);
      S.stock(CLE, () => releve(S, lireIci));
      S.touche('[data-o="sel"]', () => S.vu('sel'));
      S.touche('[data-o="ciseaux"]', () => S.vu('ciseaux'));
      const parfums = new Set(); let but = '', partie = null, rails = 0;
      /* la bête a déjà des choses dans le ventre à l'ouverture : seul compte ce qu'on lui tend */
      S.touche('.bl-choses button', () => S.vu('objet'));
      S.touche('[aria-label="Qu’il recrache !"]', () => { const s = BL.coquille && BL.coquille.s(); if (s && s.v && s.v.objets().some((o) => o.actif && o.avale > 0.3)) S.medaille('indigestion'); });
      S.chaque(1000, () => {
        const C = BL.coquille; if (!C || !C.scene) return;
        const sc = C.scene(); if (!sc) return;
        S.vu(sc);
        const r = lireIci(CLE); if (r && r.couleur) { parfums.add(r.couleur); if (parfums.size >= 4) S.medaille('framboise'); }
        const s = C.s && C.s(), v = s && s.v;
        if (v && v.aspect && v.aspect() === 'vrai') S.vu('vrai');
        if (sc === 'labyrinthe') {
          const h = [...document.querySelectorAll('.bl-mot')].map((e) => e.textContent).join(' ');
          if (/trouvé en /.test(h)) S.vu('trouve');
          for (const b of document.querySelectorAll('button.oui')) if (/Dessine le tien/.test((b.textContent || '') + (b.getAttribute('aria-label') || '') + b.title)) S.vu('dessine');
        }
        if (sc === 'rails' && ++rails >= 120) S.medaille('urbaniste');
        const j = sc === 'saint-flocon' && BL.partie && BL.partie.j;
        if (j && j.but) {
          if (BL.partie !== partie) { partie = BL.partie; but = ''; }
          const b = j.but().id;
          /* un but qui s'efface devant le suivant est un but atteint */
          if (but && b !== but && BOURG.some((x) => x[0] === but)) S.vu('b-' + but);
          but = b;
          if (j.fini) { S.vu('b-cinema'); S.medaille('prefet'); }
          if (j.bilan) S.record('volume', j.bilan().volume);
        }
      });
    }
  });
})();
