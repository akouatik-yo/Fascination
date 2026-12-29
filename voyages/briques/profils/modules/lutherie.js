/* Profils · la liste de la Lutherie */
(function () {
  'use strict';
  const P = 'voyages.lutherie.';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#2e2030"/><path d="M38 70V24l36-8v46" fill="none" stroke="#e9c46a" stroke-width="6"/><ellipse cx="28" cy="71" rx="12" ry="9" fill="#e9c46a"/><ellipse cx="64" cy="63" rx="12" ry="9" fill="#e9c46a"/></svg>');
  const INSTRUMENTS = [['arche', 'L’Arche invisible', 'Joue dans le vide'], ['galets', 'La Chorale de cailloux', 'Ils reprennent ce qu’on leur chante'], ['ombres', 'Le Chœur des ombres', 'Passe devant la lumière'], ['verres', 'Les Verres mouillés', 'Frotte le bord'], ['carillon', 'Le Carillon des vents', 'Chaque mur a son timbre'], ['grognon', 'Le Grognon', 'Il boude dans son coin'], ['manege', 'Le Manège des illusions', 'Ça monte sans jamais arriver'], ['rouleuse', 'La Rouleuse de billes', 'Des billes et des lames'], ['orage', 'La Dompteuse d’orage', 'Des méduses qui chantent'], ['boite', 'La Boîte à musique à percer', 'Un ruban de papier et une manivelle'], ['grimace', 'La Grimace', 'Ta tête est l’instrument']];
  const chaises = (lire) => ((lire(P + 'chaises') || {}).chaises || []).filter(Boolean);

  function releve(S, lire) {
    for (const [id] of INSTRUMENTS) if (lire(P + 'etat.' + id)) S.vu(id);
    const n = chaises(lire).length;
    if (n >= 1) { S.vu('chaise'); S.record('chaises', n); }
    if (n >= 2) S.vu('duo');
    if (n >= 4) { S.vu('quatuor'); S.medaille('chef'); }
    const b = lire(P + 'etat.boite');
    if (b && b.ch) S.vu('perce');
  }

  PF.module('lutherie', {
    nom: 'L’Orchestre impossible',
    decouvertes: [
      ...INSTRUMENTS.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les instruments', indice, poids: 1 })),
      { id: 'perce', nom: 'Ma propre ritournelle', groupe: 'Les instruments', indice: 'Perce le ruban de la boîte à musique', poids: 1 },
      { id: 'chaise', nom: 'Une chaise occupée', groupe: 'L’orchestre', indice: 'Enregistre ce que tu joues et assieds-le', poids: 1 },
      { id: 'duo', nom: 'À deux', groupe: 'L’orchestre', indice: 'Une deuxième chaise', poids: 1 },
      { id: 'quatuor', nom: 'La salle pleine', groupe: 'L’orchestre', indice: 'Plus une chaise de libre', poids: 1 }
    ],
    medailles: [
      { id: 'chef', nom: 'Chef des quatre chaises', texte: 'Tout l’orchestre, c’est toi. Les pauses syndicales aussi.' },
      { id: 'grognon', nom: 'Il a presque souri', texte: 'Est resté auprès du Grognon assez longtemps pour le vexer moins.' },
      { id: 'tournee', nom: 'Homme-orchestre', texte: 'Tous les instruments à cordes, à vent, à billes et à méduses.', secret: true },
      { id: 'insomnie', nom: 'Les voisins remercient', texte: 'Dix minutes de musique. Le chat a déménagé, puis est revenu.', secret: true }
    ],
    records: [{ id: 'chaises', nom: 'Le plus grand orchestre', unite: 'chaises', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      const l = [];
      if (chaises(lire).length) l.push({ cle: 'orchestre', nom: 'Mon orchestre', genre: 'son', vignette, date: 0 });
      const b = lire(P + 'etat.boite'); if (b && b.ch) l.push({ cle: 'boite', nom: 'Ma ritournelle percée', genre: 'son', vignette, date: 0 });
      const r = lire(P + 'etat.rouleuse'); if (r && r.mien) l.push({ cle: 'rouleuse', nom: 'Ma piste à billes', genre: 'objet', vignette, date: 0 });
      return l;
    },
    suivre(S) {
      const LU = window.LU; if (!LU) return;
      releve(S, lireIci);
      S.stock(P, () => releve(S, lireIci));
      let avant = '', depuis = 0;
      let demande = String(S.demande || '');
      S.chaque(1000, () => {
        const ui = LU.ui; if (!ui) return;
        const v = ui.vue;
        if (demande && v) { const d = demande; demande = ''; S.fini(); if (d === 'boite' || d === 'rouleuse') { try { ui.ouvrir(d); } catch (e) { /* à l'atelier */ } } return; }
        if (v !== avant) { avant = v; depuis = performance.now(); }
        if (!INSTRUMENTS.some((x) => x[0] === v)) return;
        /* un instant passé devant : on l'a vu */
        if (performance.now() - depuis > 3000) { S.vu(v); if (S.compter('vu-' + v, 0) === 0) { S.compter('vu-' + v); if (S.compter('instruments') >= 10) S.medaille('tournee'); } }
        if (v === 'grognon' && performance.now() - depuis > 45000) S.medaille('grognon');
        if (S.compter('secondes') >= 600) S.medaille('insomnie');
      });
    }
  });
})();
