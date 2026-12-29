/* Profils · La Fourmilière : regarde FOU.IF (lieu, vue, outil) et les panneaux ouverts. */
(function () {
  'use strict';
  const LIEUX = [['jardin', 'Le jardin', 'Une goutte de sucre'], ['prairie', 'La prairie', 'Un dôme d’herbe'], ['canopee', 'La canopée', 'Des feuilles en voiles'], ['bivouac', 'Le bivouac', 'Un nid fait de fourmis'], ['pont', 'Le double pont', 'Deux chemins'], ['frontiere', 'La frontière', 'Deux voisins'], ['europe', 'La pelouse d’Europe', 'Un grand terrain tempéré'], ['tropiques', 'Les tropiques', 'Un grand terrain chaud'], ['rencontres', 'Les rencontres', 'Des voisins improbables']];
  const image = (n) => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#5a3a1c"/><g fill="#1c120a"><circle cx="20" cy="36" r="8"/><circle cx="32" cy="34" r="5"/><circle cx="44" cy="30" r="7"/></g></svg>');
  PF.module('fourmiliere', {
    nom: 'La Fourmilière',
    decouvertes: LIEUX.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les lieux', indice })).concat([
      { id: 'coupe', nom: 'Sous la terre', groupe: 'Regarder', indice: 'Une vue qui tranche le sol' },
      { id: 'ma-fourmi', nom: 'Faire connaissance', groupe: 'Regarder', indice: 'Choisis une seule fourmi' },
      { id: 'atlas', nom: 'L’atlas', groupe: 'Regarder', indice: 'Les fiches des espèces' },
      { id: 'sucre', nom: 'Le goûter', groupe: 'Faire', indice: 'Pose quelque chose de bon' },
      { id: 'pluie', nom: 'L’averse', groupe: 'Faire', indice: 'Le ciel est aussi un outil' },
      { id: 'experience', nom: 'Une expérience menée au bout', groupe: 'Faire', indice: 'Suis les étapes jusqu’à « Terminer »' },
      { id: 'neon', nom: 'Les odeurs en lumière', groupe: 'Regarder', indice: 'Une autre ambiance' }
    ]),
    medailles: [
      { id: 'geant', nom: 'Géant maladroit', texte: 'A mis le doigt au milieu de la file.', secret: true },
      { id: 'deluge', nom: 'Désolé pour la toiture', texte: 'A fait pleuvoir sur des gens qui travaillaient.' },
      { id: 'pont', nom: 'Le plus court chemin', texte: 'A attendu que les fourmis choisissent, sans souffler la réponse.' },
      { id: 'tour', nom: 'Elle s’appelle Josette', texte: 'A suivi la même fourmi une minute entière.', secret: true }
    ],
    records: [{ id: 'colonie', nom: 'La plus grande colonie regardée', unite: 'ouvrières', sens: 'plus' }],
    deja(S, lire) { for (const [id] of LIEUX) if (lire('fourmiliere:colonie:' + id)) S.vu(id); },
    suivre(S) {
      let haut = 0, quand = 0;
      /* le fil des annonces est court : un record au plus toutes les 15 s */
      const record = (id, v) => { if (v > haut && Date.now() - quand > 15000) { haut = v; quand = Date.now(); S.record(id, v); } };
      const q = (s) => document.querySelector(s);
      let suivie = 0, qui = '';
      document.addEventListener('fourmiliere:scene', (e) => S.vu(e.detail.id));
      document.addEventListener('click', (e) => {
        const b = e.target && e.target.closest && e.target.closest('#fo-tiroir .fo-pas button');
        if (b && /Terminer/.test(b.textContent)) {
          S.vu('experience');
          if (/pont|branche|raccourci/i.test(q('#fo-tiroir').textContent)) S.medaille('pont');
        }
      }, true);
      /* le bouton « Fiche » ouvre la feuille de l'espèce : son titre est le nom de la fourmi, pas « fiche » */
      S.touche('#fo-dock button', (b) => { if (/Fiche/.test(b.textContent)) S.vu('atlas'); });
      if (S.demande) { const IF = window.FOU && window.FOU.IF; if (IF) IF.ouvrirScene(S.demande); S.fini(); }
      S.chaque(900, () => {
        const IF = window.FOU && window.FOU.IF;
        if (!IF) return;
        const accueil = q('#fo-accueil'), dehors = !accueil || accueil.classList.contains('ferme');
        const feuille = q('#fo-feuille.ouverte #fo-feuille-titre');
        if (feuille && /atlas|fiche/i.test(feuille.textContent)) S.vu('atlas');
        const inst = IF.inst, scene = IF.scene;
        if (!inst || !scene) return;
        if (dehors) S.vu(scene.id);
        const vue = inst.vue && inst.vue();
        if (dehors && (vue === 'coupe' || (vue === 'duo' && !IF.voyage))) S.vu('coupe');
        const outil = inst.outil && inst.outil();
        if (outil === 'sucre' || outil === 'miel' || outil === 'graines') S.vu('sucre');
        if (outil === 'pluie') { S.vu('pluie'); S.medaille('deluge'); }
        if (outil === 'doigt') S.medaille('geant');
        if (IF.reglages && IF.reglages.ambiance === 'neon') S.vu('neon');
        const f = q('#fo-fourmi:not(.fo-cache) b');
        if (f) { S.vu('ma-fourmi'); suivie = f.textContent === qui ? suivie + 1 : 0; qui = f.textContent; if (suivie >= 66) S.medaille('tour'); } else suivie = 0;
        const h = /(\d+) ouvrières/.exec((q('#fo-horloge') || {}).textContent || '');
        if (dehors && h && +h[1] > 0) record('colonie', +h[1]);
      });
    },
    async creations(lire) {
      return LIEUX.filter(([id]) => lire('fourmiliere:colonie:' + id)).map(([id, nom]) => ({ cle: id, nom: 'Ma colonie · ' + nom, genre: 'objet', vignette: image(), date: null }));
    }
  });
})();
