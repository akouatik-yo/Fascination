/* Le Graveur à deux mains · réglages calculés (données pour GV.cine) : douze accords de pendules, douze compositions de roues,
   quatre montages du petit train, quatre montages de cordes. Choisis à l'œil sur planche : rien ici n'est dessiné à la main.
   Global GV.reglages. Voir CONTRAT.md §4. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const R = (GV.reglages = {});
  const Q = Math.PI / 2, ar = (v) => +v.toFixed(5);
  const ENCRE = { nuit: '#1d2a5a', grenat: '#6a1f3a', sapin: '#1f5a4a', sepia: '#5a3414', violet: '#3a2a6a', noir: '#1c1a18' };
  const F_MIN = 0.55; // fréquence la plus lente que la course des poids permet

  /* ───────── les intervalles et le léger désaccord ───────── */
  R.intervalles = [
    { id: 'unisson', nom: 'Unisson', p: 1, q: 1 }, { id: 'octave', nom: 'Octave', p: 1, q: 2 }, { id: 'quinte', nom: 'Quinte', p: 2, q: 3 },
    { id: 'quarte', nom: 'Quarte', p: 3, q: 4 }, { id: 'tierce', nom: 'Tierce', p: 4, q: 5 }, { id: 'sixte', nom: 'Sixte', p: 3, q: 5 },
    { id: 'douzieme', nom: 'Douzième', p: 1, q: 3 },
  ];
  R.DESACCORD_MAX = 1.5; // en %
  /* lit l'accord d'un jeu de paramètres : l'intervalle le plus proche (dans un sens ou dans l'autre) et l'écart en % */
  R.lireAccord = function (p) {
    const rapport = Math.max(p.f[0], p.f[1]) / Math.min(p.f[0], p.f[1]);
    let v = R.intervalles[0], e = 1e9;
    for (const i of R.intervalles) { const x = Math.abs(Math.log((rapport * i.p) / i.q)); if (x < e) { e = x; v = i; } }
    return { id: v.id, desaccord: ((rapport * v.p) / v.q - 1) * 100, inverse: p.f[0] > p.f[1] };
  };
  /* rend des paramètres neufs accordés sur l'intervalle, désaccordés de `desaccord` % (le pendule le plus rapide bouge) */
  R.accorder = function (p, id, desaccord) {
    const i = R.intervalles.find((x) => x.id === id) || R.intervalles[0], a = R.lireAccord(p);
    let bas = Math.min(p.f[0], p.f[1]);
    bas = Math.max(F_MIN, Math.min(bas, (1.72 * i.p) / i.q));
    const haut = ((bas * i.q) / i.p) * (1 + (desaccord == null ? a.desaccord : desaccord) / 100);
    const f = p.f.slice(); f[0] = ar(a.inverse ? haut : bas); f[1] = ar(a.inverse ? bas : haut);
    return Object.assign({}, p, { f });
  };

  /* ───────── les pendules ───────── */
  /* (fx, fy) ; amplitudes au sommet ; phases ; amortissements ; durée ; plateau : [f, amplitude, phase, amortissement] */
  function pendules(fx, fy, ax, ay, px, py, dx, dy, duree, pl) {
    const k = Math.max(1, F_MIN / Math.min(fx, fy, pl ? pl[0] : 9)); // tout est accéléré d'un même facteur : même dessin
    return {
      f: [fx * k, fy * k, (pl ? pl[0] : 0.56) * k].map(ar), a: [ax, ay, pl ? pl[1] : 0], p: [px, py, pl ? pl[2] : 0].map(ar),
      d: [dx * k, dy * k, (pl ? pl[3] : 0.006) * k].map(ar), plateau: !!pl, lie: 'bielles', gestes: [], duree: Math.round(duree / k),
    };
  }
  const P = (id, nom, phrase, parametres, encre, rendu) => ({ id, nom, phrase, parametres, outil: { largeur: 0.32, couleur: encre || ENCRE.nuit }, rendu: rendu || 'ivoire' });
  R.pendules = [
    P('couronne', 'La couronne', 'Une quinte presque juste : trois boucles contre deux, qui dérivent doucement.', pendules(0.9, 0.6025, 88, 88, 0, 0, 0.012, 0.01, 150)),
    P('orbe', 'L’orbe', 'Unisson : les deux pendules battent presque ensemble, l’ellipse tourne sur elle-même.', pendules(0.7, 0.7045, 92, 92, 0, Q, 0.012, 0.012, 170)),
    P('losanges', 'Les losanges', 'Unisson un peu plus désaccordé : les ellipses s’emboîtent.', pendules(0.7, 0.709, 90, 90, 0, 0.2, 0.009, 0.009, 170), ENCRE.grenat),
    P('voile', 'La voile', 'Une octave prise de côté : une voile gonflée.', pendules(1.0, 0.5015, 88, 88, 0, Q / 2, 0.008, 0.01, 160), ENCRE.sapin),
    P('papillon', 'Le papillon', 'Octave : un axe s’éteint plus vite que l’autre.', pendules(0.5, 1.003, 92, 70, 0, 0, 0.008, 0.014, 170), ENCRE.violet),
    P('poisson', 'Le poisson', 'Quinte : la pointe file, revient et se croise.', pendules(0.6, 0.9022, 88, 88, Math.PI, 0, 0.009, 0.013, 160), ENCRE.sepia),
    P('lanterne', 'La lanterne', 'Quarte : quatre contre trois.', pendules(0.6, 0.803, 88, 88, 0, Math.PI, 0.011, 0.011, 150)),
    P('panier', 'Le panier', 'Tierce : un tressage serré, cinq contre quatre.', pendules(0.64, 0.8025, 88, 88, 0, Math.PI, 0.01, 0.012, 150), ENCRE.sepia),
    P('harpe', 'La harpe', 'Douzième : un pendule fait trois allers quand l’autre en fait un.', pendules(0.4, 1.2035, 88, 76, 0, Math.PI, 0.01, 0.012, 170), ENCRE.grenat),
    P('ailes', 'Les ailes', 'Le troisième pendule balance la feuille : la quinte se dédouble.', pendules(0.6, 0.9, 74, 74, 0, Math.PI, 0.009, 0.009, 170, [0.3012, 50, 0, 0.006])),
    P('coiffe', 'La coiffe', 'Quarte sur une feuille qui balance lentement.', pendules(0.6, 0.8, 75, 75, 0, 0, 0.009, 0.009, 170, [0.2008, 84, 0, 0.005]), ENCRE.sapin),
    P('lys', 'Le lys', 'Octave et feuille mouvante : la fleur se referme.', pendules(0.6, 1.201, 75, 45, 0, Math.PI, 0.0065, 0.0065, 200, [0.3004, 80, Q * 2, 0.004]), ENCRE.violet),
    P('fuseau', 'Le fuseau de nuit', 'Unisson : un fuseau de lumière qui se tord.', pendules(0.8, 0.8048, 85, 85, 0, Math.PI, 0.012, 0.008, 170), '#ffd9a0', 'noir'),
    P('anneau', 'L’anneau penché', 'Unisson, et un pendule qui s’épuise deux fois plus vite.', pendules(0.7, 0.7052, 92, 60, 0, Q, 0.006, 0.013, 190), ENCRE.sepia),
    P('phalene', 'La phalène', 'Une octave un peu basse, en fils de cuivre.', pendules(0.6, 1.196, 90, 60, Q, 0, 0.007, 0.012, 170), '#d8955a', 'filigrane'),
    P('tissage', 'Le tissage', 'Six contre cinq : la trame et la chaîne.', pendules(0.6, 0.7205, 90, 90, 0, Q, 0.011, 0.011, 150), ENCRE.sapin),
    P('chevrons', 'Les chevrons', 'Quatre contre trois, les deux poids lâchés ensemble.', pendules(0.75, 1.002, 88, 88, 0, 0, 0.01, 0.01, 160), ENCRE.sepia),
    P('croix', 'La croix d’eau', 'Cinq contre quatre, lâchés ensemble : quatre pointes.', pendules(0.75, 0.6, 88, 88, 0, 0, 0.009, 0.009, 170), '#a0d8c8', 'noir'),
    P('harpe-verte', 'La grande harpe', 'Trois allers d’un côté pour un seul de l’autre.', pendules(0.6, 1.803, 85, 70, 0, Q, 0.01, 0.012, 160), ENCRE.sapin),
    P('buee', 'La buée', 'Unisson presque juste : un pendule dure, l’autre s’éteint ; en aquarelle.', pendules(0.9, 0.901, 80, 80, 0, Q, 0.02, 0.004, 190), '#1d5575', 'aquarelle'),
    P('ruban', 'Le ruban', 'La feuille balance et noue la quinte.', pendules(0.6, 0.9, 70, 70, 0, 0, 0.009, 0.009, 170, [0.9022, 45, Q, 0.006]), ENCRE.grenat),
    P('lanterne-cuivre', 'La lanterne de cuivre', 'Quarte sur une feuille qui balance vite.', pendules(0.6, 0.8, 70, 70, Q, 0, 0.009, 0.009, 170, [1.0, 40, 0, 0.005]), '#f0c080', 'filigrane'),
    P('rose-vents', 'La rose des vents', 'La feuille oscille très lentement sous la figure.', pendules(0.6, 0.902, 75, 75, Q, Q, 0.008, 0.008, 180, [0.15, 70, 0, 0.002]), '#ffb0c0', 'noir'),
    P('houle', 'La houle', 'Unisson sur une feuille qui balance au tiers de la cadence.', pendules(0.7, 0.701, 88, 88, 0, Q, 0.008, 0.008, 170, [0.233, 84, 0, 0.003]), '#1d5575'),
  ];
  /* à l'ouverture : ce dessin, déjà bien avancé */
  R.ouverture = { banc: 'pendules', id: 'couronne', part: 0.3 };

  /* ───────── les roues ───────── */
  const MODULE = 1.35; // mm par dent : le coffret est d'un seul pas
  /* passes : [trou, couleur, { r : autre roue, dents : posée n dents plus loin }] */
  function roues(R_, r, dehors, passes, train) {
    const p = { R: R_, r, dehors: !!dehors, trou: passes[0][0], angleTrou: 0, depart: 0, module: MODULE, train: train || null, vitesse: 0.25 };
    if (passes.length > 1) p.passes = passes.map(([trou, couleur, o]) => Object.assign({ trou, couleur }, o && o.r ? { r: o.r } : {}, o && o.dents ? { depart: ar(o.dents / R_) } : {}));
    return p;
  }
  const C = (id, nom, phrase, parametres, rendu, encre) => ({ id, nom, phrase, parametres, rendu: rendu || 'ivoire', outil: { largeur: 0.3, couleur: encre || (parametres.passes && parametres.passes[0].couleur) || ENCRE.nuit } });
  const OR = ['#f0c080', '#d8955a', '#b87048', '#f0d0a0'], FROID = ['#9fd8ff', '#c8b0ff', '#7fe0c8'];
  R.compas = [
    C('soleil', 'Le soleil de cuivre', 'Cinquante branches de cuivre sur fond sombre.', roues(150, 63, false, [[0.98, OR[0]], [0.82, OR[1]], [0.66, OR[2]], [0.5, OR[3]]]), 'filigrane'),
    C('anneaux', 'La grande roue', 'Trois roues différentes dans le même anneau.', roues(150, 32, false, [[0.9, ENCRE.sepia], [0.95, '#8a5a12', { r: 80 }], [0.5, ENCRE.grenat, { r: 75 }]])),
    C('verre', 'L’étoile de verre', 'Cent cinquante dents, une roue de quatre-vingt-seize : des pétales de lumière.', roues(150, 96, false, [[0.95, FROID[0]], [0.75, FROID[2]], [0.55, FROID[1]]]), 'noir'),
    C('dentelle', 'La grande dentelle', '150 et 73 n’ont aucun diviseur commun : la roue fait 73 tours avant de se refermer.', roues(150, 73, false, [[0.55, ENCRE.nuit]])),
    C('trois-roues', 'Les trois roues', 'Trois roues, le même trou : trois étoiles emboîtées.', roues(144, 63, false, [[0.9, ENCRE.nuit], [0.9, ENCRE.grenat, { r: 45 }], [0.9, '#8a5a12', { r: 27 }]])),
    C('nuit', 'Les festons de nuit', 'La roue tourne autour de l’anneau : des festons, cinq fois.', roues(96, 28, true, [[0.95, '#ffd9a0'], [0.75, '#ffb070'], [0.55, '#e88a6a'], [0.35, '#c86a7a'], [0.15, '#9a5a8a']]), 'noir'),
    C('nebuleuse', 'La nébuleuse', 'Cinquante-deux dents dans cent cinquante : un anneau de lumière.', roues(150, 52, false, [[0.6, FROID[0]], [0.85, FROID[1]]]), 'noir'),
    C('moulin', 'Le moulin', 'Une roue de cent dents dans cent quarante-quatre : de grandes ailes.', roues(144, 100, false, [[0.9, ENCRE.nuit], [0.9, ENCRE.violet, { dents: 2 }]])),
    C('noeuds', 'Les nœuds', 'Anneau 150, roue 84 : de longues boucles qui se serrent au centre.', roues(150, 84, false, [[0.95, ENCRE.sapin], [0.7, '#7a4a12']])),
    C('gravee', 'La rosace gravée', 'Une roue presque aussi grande que les deux tiers de l’anneau.', roues(150, 104, false, [[0.85, ENCRE.noir], [0.55, ENCRE.sepia, { r: 52 }]]), 'gravure'),
    C('ajour', 'L’ajour', 'La feuille tourne sous la roue : deux engrenages de plus.', roues(144, 54, false, [[0.9, ENCRE.grenat]], { a: 24, b: 84 }), 'ivoire', ENCRE.grenat),
    C('entrelacs', 'Les entrelacs', 'La feuille entraînée : des anneaux qui se croisent.', roues(150, 60, false, [[0.7, ENCRE.sapin], [0.45, '#8a5a12']], { a: 28, b: 72 })),
    C('fleur-nuit', 'La fleur de nuit', 'La feuille tourne lentement sous une petite roue.', roues(120, 48, false, [[0.95, FROID[0]]], { a: 40, b: 64 }), 'noir', FROID[0]),
    C('couronne-nuit', 'La couronne de givre', 'Trois trous d’une petite roue, à l’extérieur.', roues(96, 27, true, [[0.9, FROID[0]], [0.6, FROID[1]], [0.3, FROID[2]]]), 'noir'),
    C('diademe', 'Le diadème', 'Trois poses d’une roue de vingt-quatre autour de l’anneau.', roues(105, 24, true, [[0.95, OR[0]], [0.95, OR[1], { dents: 0.5 * 3 }], [0.6, OR[2]]]), 'filigrane'),
    C('filet', 'Le filet', 'Deux poses à une dent d’écart : la trame d’une étoffe.', roues(144, 70, false, [[0.8, ENCRE.noir], [0.8, '#5a3414', { dents: 1 }]]), 'gravure'),
    C('corolle', 'La corolle', 'Une petite roue dehors, deux poses décalées.', roues(96, 28, true, [[0.9, '#1d5575'], [0.9, '#8a2a52', { dents: 6 }]]), 'aquarelle'),
    C('tresse', 'La tresse', 'Deux trous de la même roue : onze pétales tressés.', roues(150, 70, false, [[0.85, ENCRE.nuit], [0.6, '#7a4a12']])),
    C('bouquet', 'Le bouquet', 'Trois roues, trois encres : un bouquet d’étoiles.', roues(150, 45, false, [[0.98, ENCRE.nuit], [0.98, ENCRE.grenat, { r: 54 }], [0.55, '#8a5a12', { r: 40 }]])),
    C('braise', 'La braise', 'Quatre trous d’une roue de soixante-trois : un foyer.', roues(96, 63, false, [[0.98, ENCRE.grenat], [0.82, ENCRE.sepia], [0.66, '#8a5a12'], [0.5, ENCRE.nuit]])),
    C('pervenche', 'La pervenche', 'Deux roues très différentes qui se répondent.', roues(144, 56, false, [[0.95, ENCRE.violet], [0.6, ENCRE.grenat, { r: 84 }]])),
    C('fuseaux', 'Les fuseaux', 'Une roue de quatre-vingts : neuf grands fuseaux.', roues(144, 80, false, [[0.99, OR[0]], [0.8, OR[1]]]), 'filigrane'),
    C('givre', 'Le givre', 'Trois petites roues emboîtées.', roues(96, 52, false, [[0.9, FROID[0]], [0.7, FROID[1], { r: 36 }], [0.5, FROID[2], { r: 28 }]]), 'noir'),
    C('lierre', 'Le lierre', 'Trois trous autour de l’anneau : un liseré de feuilles.', roues(96, 30, true, [[0.95, ENCRE.nuit], [0.7, ENCRE.sapin], [0.45, '#8a5a12']])),
  ];

  /* ───────── le petit train ───────── */
  function train(a, b, c, ea, eb, L) {
    const m = 1.6, D = ((a + b) * m) / 2;
    return { a, b, c, module: m, ea, eb, pa: 0, pb: 1.1, la: L, lb: L, centre: [0, +(-Math.sqrt(L * L - (D * D) / 4)).toFixed(1)], vitesse: 0.4 };
  }
  const T = (id, nom, phrase, parametres, encre, rendu) => ({ id, nom, phrase, parametres, rendu: rendu || 'ivoire', outil: { largeur: 0.3, couleur: encre || ENCRE.nuit } });
  R.train = [
    T('train-trefle', 'Le trèfle', 'Quarante-sept dents contre soixante, la feuille entraînée : quarante-sept tours.', train(60, 47, 90, 31, 26, 105)),
    T('train-voile', 'Le filet de voile', 'La feuille immobile : une voile tendue entre deux manivelles.', train(60, 47, 0, 36, 31, 105), ENCRE.sepia),
    T('train-conques', 'La feuille entraînée', 'Une troisième roue fait tourner la feuille.', train(60, 47, 120, 31, 26, 105), ENCRE.sapin),
    T('train-pelote', 'La pelote', 'Roue de plateau presque égale à la première : les boucles s’enroulent.', train(60, 56, 64, 26, 38, 110), ENCRE.grenat),
    T('train-dahlia', 'La fleur du train', 'Un excentrique court, un long : des pétales en couronne.', Object.assign(train(45, 64, 80, 28, 28, 100), { pb: 3 }), '#1d5575'),
    T('train-buisson', 'Le buisson d’or', 'Soixante-douze dents contre quarante-cinq.', train(72, 45, 84, 26, 34, 115), '#8a5a12'),
    T('train-givre', 'Le train de nuit', 'Deux roues presque pareilles, la figure tourne à peine.', Object.assign(train(63, 60, 70, 22, 40, 112), { pb: 1.6 }), '#9fd8ff', 'noir'),
    T('train-dentelle', 'La dentelle du train', 'Une roue de soixante fait danser une roue de cinquante-six.', Object.assign(train(60, 56, 72, 34, 30, 112), { pb: 0.4 }), ENCRE.nuit),
  ];

  /* ───────── les cordes ───────── */
  /* chaque montage porte un geste de démonstration : deux manivelles (voir GV.noyau.manivelles) */
  const mains = (duree, a1, a2, f1, f2, p1, p2, retrait, harm) => ({ duree, amp: [a1, a2], f: [f1, f2], phase: [p1, p2], retrait, harm });
  const LARGE = [[-170, 178], [170, 178]], PENCHE = [[-190, 140], [120, 215]];
  const M = (id, nom, phrase, G, manivelles, encre, rendu, rapport) => ({ id, nom, phrase, rendu: rendu || 'ivoire', outil: { largeur: 0.65, couleur: encre || ENCRE.nuit }, demo: manivelles,
    parametres: { G, tambour: 14, rapport: rapport || [1, 1], depart: [0, 0], gestes: [], boucle: null } });
  R.fils = [
    M('large', 'Les deux manivelles', 'Deux mains tournent, l’une trois fois quand l’autre deux : le filet se noue.', LARGE, mains(110, 62, 62, 0.6, 0.9012, 0, 1.57, 0.75)),
    M('voile', 'La voile à deux', 'Une main va deux fois plus vite que l’autre.', LARGE, mains(120, 70, 55, 0.5, 1.003, 0, 0.3, 0.7), ENCRE.sapin),
    M('fleur', 'La fleur à deux mains', 'Chaque main tremble en rythme pendant qu’elle tourne.', LARGE, mains(130, 50, 50, 0.6, 0.9, 0, 1.57, 0.7, [{ amp: 18, f: 2.404, phase: 0 }, { amp: 18, f: 2.4, phase: 1.57 }]), ENCRE.grenat),
    M('etoile', 'L’étoile de cuivre', 'Deux mouvements en un dans chaque main.', LARGE, mains(120, 45, 45, 0.4, 0.601, 0, 1.57, 0.6, [{ amp: 22, f: 1.604, phase: 0 }, { amp: 22, f: 1.6, phase: 1.57 }]), '#f0c080', 'filigrane'),
    M('verre', 'Le verre soufflé', 'Guides de travers : la lumière se tord.', PENCHE, mains(120, 55, 55, 0.5, 0.7515, 0, 1.57, 0.8), '#9fd8ff', 'noir'),
    M('boussole', 'La boussole', 'Cinq tours contre quatre.', LARGE, mains(120, 60, 60, 0.55, 0.6896, 0, 3.14, 0.75), ENCRE.sapin),
    M('coquille', 'La coquille', 'Un grand geste lent sous un petit geste vif.', LARGE, mains(120, 40, 40, 0.9, 0.902, 0, 1.57, 0.6, [{ amp: 35, f: 0.3, phase: 0 }, { amp: 35, f: 0.3, phase: 1.57 }])),
    M('oeil', 'L’œil', 'Deux mains presque à la même cadence.', LARGE, mains(120, 70, 70, 0.7, 0.7045, 0, 1.57, 0.8), ENCRE.grenat),
  ];
  for (const m of R.fils) Object.defineProperty(m, 'exemple', { get() {
    const p = Object.assign({}, m.parametres, { manivelles: m.demo });
    return Object.assign(p, { gestes: GV.noyau.manivelles(p) });
  } });

  R.trouver = (machine, id) => (R[machine] || []).find((x) => x.id === id) || null;
  /* l'œuvre complète d'un réglage (pour les vignettes, le carnet d'exemple, le spectacle) */
  R.oeuvre = function (machine, r) {
    return GV.noyau.oeuvre({ id: machine + '-' + r.id, machine, nom: r.nom, parametres: GV.noyau.copie(machine === 'fils' ? r.exemple : r.parametres), outil: Object.assign({}, r.outil), support: { rendu: r.rendu } });
  };
})();
