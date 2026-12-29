/* Profils · la liste de Paillasse & Compagnie */
(function () {
  'use strict';
  const BOITES = 'paillasse.etuve.boites';
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#e4ead6"/><circle cx="48" cy="48" r="38" fill="#e8d59a" stroke="#7a8a86" stroke-width="5"/><g fill="#5d8a55"><circle cx="36" cy="38" r="11"/><circle cx="60" cy="56" r="14"/><circle cx="36" cy="66" r="6"/></g><circle cx="62" cy="30" r="7" fill="#c96a4a"/></svg>');
  const LIEUX = [['paillasse', 'La paillasse', 'Le grand plan de travail'], ['microscopes', 'Le coin des microscopes', 'Pour voir très petit'], ['console', 'La console', 'Des boutons et un siège qui tourne'], ['etuve', 'L’étuve', 'Il y fait bon'], ['hotte', 'La hotte', 'Pour ce qui sent fort'], ['cuisine', 'La cuisine', 'Derrière un battant'], ['bibliotheque', 'La bibliothèque', 'Un livre n’est pas comme les autres'], ['galerie', 'La galerie', 'Lève la tête'], ['repaire', 'Le repaire', 'Derrière la bibliothèque']];
  const EXP = [
    ['La grande paillasse', [['pluie_or', 'La pluie d’or'], ['sang_pharaon', 'Le sang de pharaon'], ['arbre_argent', 'L’arbre d’argent'], ['indicateurs_ph', 'L’arc-en-ciel'], ['bleu_bouteille', 'La bouteille bleue'], ['horloge_iode', 'L’horloge à iode'], ['reaction_oscillante', 'La réaction qui hésite'], ['tests_flamme', 'Les flammes de couleur'], ['luminol', 'La lumière froide'], ['cuivre_ammoniac', 'Le bleu de la hotte'], ['fluorescence', 'Sous la lampe noire']]],
    ['La cuisine', [['tour_densite', 'La tour des liquides'], ['chou_rouge', 'Le chou rouge'], ['lait_magique', 'Le lait magique'], ['volcan_maison', 'Le volcan de cuisine'], ['raisins_danse', 'Les raisins qui dansent'], ['lampe_lave', 'La lampe à lave'], ['ballon_levure', 'Le ballon qui lève'], ['oeuf_vinaigre', 'L’œuf tout nu'], ['fluide_maizena', 'La pâte têtue']]],
    ['Le repaire', [['dentifrice_geant', 'Le dentifrice géant'], ['serpent_carbone', 'Le serpent noir'], ['sodium_torpille', 'La torpille'], ['volcan_cendres', 'Le volcan de cendres'], ['thermite', 'La thermite'], ['ours_hurleur', 'L’ours qui hurle'], ['eclair_magnesium', 'L’éclair'], ['fantome_blanc', 'Le fantôme blanc'], ['bobine_tesla', 'La bobine à éclairs']]]
  ];
  const TOUTES = [].concat(...EXP.map((g) => g[1].map((e) => e[0])));

  function releve(S, lire) {
    const n = Object.keys(lire(BOITES) || {}).length;
    if (n) S.vu('boite');
    if (n >= 3) S.medaille('jardinier');
  }

  const decouvertes = LIEUX.map(([id, nom, indice]) => ({ id: 'lieu-' + id, nom, groupe: 'Les coins', indice, poids: 1 }));
  EXP.forEach(([groupe, l]) => l.forEach(([id, nom]) => decouvertes.push({ id, nom, groupe, indice: groupe === 'Le repaire' ? 'Une fiole sur une étagère, là où l’on ne va pas' : groupe === 'La cuisine' ? 'Quelque chose à toucher dans la cuisine' : 'Une verrerie qui attend qu’on la touche', poids: 1 })));
  decouvertes.push(
    { id: 'microscope', nom: 'De tout près', groupe: 'Les appareils', indice: 'Glisse un échantillon dans un appareil', poids: 1 },
    { id: 'boite', nom: 'Ma boîte de culture', groupe: 'Les appareils', indice: 'Coton, boîte, puis l’étuve. Et patience.', poids: 1 },
    { id: 'gags', nom: 'Cinq petites bêtises', groupe: 'Les coins', indice: 'Touche ce qui n’a rien de scientifique', poids: 1 }
  );

  PF.module('paillasse', {
    nom: 'Paillasse & Compagnie',
    decouvertes,
    medailles: [
      { id: 'jardinier', nom: 'La main verte, et un peu bleue', texte: 'Trois boîtes à son nom. Ça pousse, c’est bon signe. Ou pas.' },
      { id: 'touche-a-tout', nom: 'Ne touche à rien', texte: 'Cinq choses du décor touchées. C’était pourtant écrit nulle part.', secret: true },
      { id: 'oeuf', nom: 'Sans coquille', texte: 'A déshabillé un œuf au vinaigre. Il est très gêné.' },
      { id: 'sismographe', nom: 'Sourcils en option', texte: 'Cinq expériences du repaire. La blouse en parle encore.', secret: true }
    ],
    records: [],
    deja(S, lire) { releve(S, lire); },
    async creations(lire) {
      return Object.values(lire(BOITES) || {}).map((b, i) => ({ cle: 'boite:' + b.id, nom: 'Boîte de culture ' + (i + 1), genre: 'objet', vignette, date: 0 }));
    },
    suivre(S) {
      const PC = window.PC; if (!PC || !PC.bus) return;
      releve(S, lireIci);
      S.stock(BOITES, () => releve(S, lireIci));
      const repaire = new Set(), dansRepaire = EXP[2][1].map((e) => e[0]);
      const noter = (id) => {
        const [genre, nom] = String(id || '').split(':');
        if (genre === 'lieu' && LIEUX.some((l) => l[0] === nom)) S.vu('lieu-' + nom);
        else if (genre === 'exp' && TOUTES.includes(nom)) {
          S.vu(nom);
          if (nom === 'oeuf_vinaigre') S.medaille('oeuf');
          if (dansRepaire.includes(nom) && !repaire.has(nom)) { repaire.add(nom); if (repaire.size >= 5) S.medaille('sismographe'); }
        } else if (genre === 'suj') S.vu('microscope');
        /* gardées d'une visite à l'autre : dix d'un seul coup n'étaient pas à la portée d'une promenade ordinaire (plusieurs sont hors de l'écran) */
        else if (genre === 'gag') { if (!S.compter('gag-' + nom, 0)) { S.compter('gag-' + nom); S.compter('gags'); } if (S.compter('gags', 0) >= 5) { S.vu('gags'); S.medaille('touche-a-tout'); } }
      };
      PC.bus.ecouter('vu', (d) => noter(d && d.id));
      PC.bus.ecouter('gag', (d) => noter(d && d.id));
      S.chaque(1200, () => { if (PC.lieu) noter('lieu:' + PC.lieu); });
      const d = String(S.demande || '');
      if (d) {
        const aller = () => { if (!PC.coquille || !PC.coquille.pret || !PC.lieux) return setTimeout(aller, 900); S.fini(); try { PC.lieux.aller('etuve'); } catch (e) { /* à la porte */ } };
        aller();
      }
    }
  });
})();
