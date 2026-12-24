/* Le refuge vivant — rf-langue.js (agent L ; après rf-outils.js et rf-etat.js, avant rf-voix.js)
   La langue des créatures. Une langue SIMPLE et VRAIE : des couinements, des soupirs, des ronronnements et des
   grognements modulés (hauteur, contour, durée, répétition), accompagnés du langage du corps (forme, teinte).
   Chaque mot a un sens stable ; chaque énoncé déclenche chez l'auditeur qui le comprend le comportement attendu.
   L'enfant ÉCOUTE seulement : rien ici n'est affiché (pas de traduction, pas de pictogramme). `sens` sert au
   débogage et à l'esprit.

   ── Sons ─────────────────────────────────────────────────────────────────────────────────────────────────────
   Une NOTE s'écrit en 5 signes : genre, hauteur, contour, durée, répétitions. Ex. « c4mb2 ».
     genre    c couinement (aigu, bref, tonal)   s soupir (souffle)   r ronronnement (grave, pulsé)   g grognement (doux, rugueux)
     hauteur  1 (grave) … 5 (aigu), relative à la voix de la créature (sa taille, son timbre)
     contour  p plat  m monte  d descend  b bosse (monte puis retombe)  u creux  o ondule
     durée    b brève  m moyenne  l longue
     répét.   1 à 3
   Un MOT = 1 à 3 notes jointes par « - ». Ex. fruit = « r4pm1-c4bb1 » (un ronron de plaisir puis un petit couinement).
   Symbolisme sonore volontaire (pour qu'un observateur patient comprenne) : ce qui fait plaisir (fruit, festin,
   nid, merci) ronronne ; ce qui prévient ou rappelle la règle grogne ; la tendresse et le calme soupirent ; le jeu,
   le salut, la découverte couinent. La question monte à la fin ; l'appel est plus haut, plus fort et se répète.

   ── Grammaire minimale ───────────────────────────────────────────────────────────────────────────────────────
   [nom de la cible (vocatif)] [objet] [lieu] [« non »] [verbe] — l'objet avant le verbe ; « non » juste avant le
   verbe ; « beaucoup » par redoublement de la première note du nom ; l'intensité allonge et répète le mot de tête ;
   l'acte se lit à la prosodie (affirmation : finale qui descend ; question : finale qui monte ; appel : plus haut,
   plus fort, mot de tête répété ; doux : plus grave, plus lent ; urgent : plus haut, plus vite, poil hérissé).

   ── Dérive ───────────────────────────────────────────────────────────────────────────────────────────────────
   Une proto-langue commune ; chaque village part avec quelques mots légèrement déplacés (hauteur, contour, durée).
   Chaque créature a son lexique (seulement ses écarts à la norme du village) ; un juvénile apprend en écoutant
   (maîtrise par mot ; il babille tant qu'il ne maîtrise pas) ; en adoptant la forme entendue il peut la déplacer
   d'un cran (mutation rare) ; la norme du village suit la majorité des adultes (RF.langue.pas). Les familles
   gardent un petit accent (souvenirs flous transmis à la naissance). Les gestes dérivent beaucoup moins : ils
   aident à se comprendre d'un village à l'autre.

   ── Contrat ──────────────────────────────────────────────────────────────────────────────────────────────────
   RF.langue.dire(locuteur, cadre) → enonce
       acte : un nom de RF.langue.ACTES (les noms de l'esprit : appeler-festin, avertir, rentrer, inviter, saluer,
              consoler, gronder, aimer, demander, donner, montrer, raconter, appeler, accueillir, chanter, indiquer…)
       cadre = { acte, cible?: créature|id, objet?: concept, lieu?: 'ici'|'labas', vers?: {x,z}, intensite?: 0..1,
                 negation?: bool, beaucoup?: bool, melodie?: [concepts] (acte 'chanter'), monde? }
       enonce = { id, locuteur, cible, acte, reaction (= acte), comportement, teinte [dr,dg,db], sens, mots: [concepts], formes: [{ mot, forme, babil? }], sons: [note…], geste: [pose…], duree (s),
                  portee (unités du monde), urgence 0..1, reaction, village, x, z, t }
         note = { t, genre, h, k, d, n, dr (durée d'une répétition, s), ecart (s entre répétitions), force 0..1.5, mot, babil? }
         pose = { t, duree, forme (une de RF.FORMES), poids 0..1, teinte, herisse?, vers?: {x,z} }
   RF.langue.entendre(auditeur, enonce, options?) → { entendu, compris, confiance, acte, reaction, objet, lieu,
       cible, pourMoi, locuteur, urgence, mots: [{ mot, reconnu }] }   (options.apprendre = false : sans apprentissage)
       L'esprit (agent E) fait réagir l'auditeur selon `reaction` (voir ACTES) quand `compris` et `pourMoi`.
   RF.langue.gesteA(enonce, t, sortie?) → { formes: Float32Array(12) (ordre RF.FORMES), teinte: [dr,dg,db], herisse, vers, fini }
   RF.langue.ACTES, MOTS, FORMES_DE, TEINTES ; nom(monde, g) ; sonDuNom(nom) ; nomCompose(noms)
   RF.langue.initialiser(monde) ; pas(monde, dt) ; naitre(enfant, parent, monde) ; fusionner(fusionne, membres, monde)
   RF.langue.arriver(creature, village, monde) (voyageur) ; forger(monde, concept, bases?) (mot pour une découverte)
   RF.langue.similarite(formeA, formeB) ; forme(creature, concept, monde) ; maitrise(creature, concept)
   Évènement émis : 'langue' { quoi: 'norme', village, concept } quand l'usage d'un village change (sans le mot).
*/
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // hasard propre au module (graine réglable pour les bancs) — mulberry32
  let graineH = 0x5eed1e;
  function hasard() { graineH = (graineH + 0x6d2b79f5) | 0; let t = graineH; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const choisir = (l, h = hasard) => l[Math.floor(h() * l.length)];
  function hacher(t) { let x = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

  // ───────────────────────── notes et formes ─────────────────────────
  const GENRES = 'csrg', CONTOURS = 'pmdbuo', DUREES = 'bml';
  // contours voisins (une mutation fait glisser vers un voisin)
  const VOISINS = { p: 'mdo', m: 'pb', d: 'pu', b: 'mo', u: 'dp', o: 'pb' };
  function lireNote(s) { return { g: s[0], h: +s[1], k: s[2], d: s[3], n: +s[4] }; }
  function ecrireNote(n) { return n.g + n.h + n.k + n.d + n.n; }
  function lire(forme) { return String(forme).split('-').filter(Boolean).map(lireNote); }
  function ecrire(notes) { return notes.map(ecrireNote).join('-'); }

  function simNote(a, b) {
    if (a.g !== b.g) return (a.g + b.g === 'sr' || a.g + b.g === 'rs') ? 0.3 : 0.12;
    let s = 1;
    s -= 0.2 * Math.abs(a.h - b.h);
    s -= a.k === b.k ? 0 : (VOISINS[a.k].includes(b.k) ? 0.22 : 0.5);
    s -= 0.2 * Math.abs(DUREES.indexOf(a.d) - DUREES.indexOf(b.d));
    s -= 0.2 * Math.abs(a.n - b.n);
    return Math.max(0, s);
  }
  // similarité de deux mots (0..1) : meilleur alignement du plus court dans le plus long
  function similarite(fa, fb) {
    const A = typeof fa === 'string' ? lire(fa) : fa, B = typeof fb === 'string' ? lire(fb) : fb;
    if (!A.length || !B.length) return 0;
    const [C, L] = A.length <= B.length ? [A, B] : [B, A];
    let mieux = 0;
    for (let o = 0; o <= L.length - C.length; o++) {
      let s = 0; for (let i = 0; i < C.length; i++) s += simNote(C[i], L[i + o]);
      mieux = Math.max(mieux, s / L.length);
    }
    return mieux;
  }
  const SEUIL = 0.62;   // reconnu au-dessus
  let TAUX_DERIVE = 0.012;   // par mot entendu et compris, chez un juvénile
  let TAUX_INNOVATION = 0.35;   // par naissance
  let TAUX_VAGUE = 0.08;   // par jour de jeu et par village

  // une mutation phonétique (d'un seul cran) : la hauteur glisse surtout ; le contour, la durée, la répétition parfois ;
  // très rarement la dernière note tombe ou le genre passe au voisin (soupir ↔ ronron).
  function muter(forme, h = hasard) {
    const N = lire(forme), i = Math.floor(h() * N.length), n = N[i], r = h();
    if (r < 0.38) n.h = clamp(n.h + (h() < 0.5 ? -1 : 1), 1, 5);
    else if (r < 0.6) n.k = choisir(VOISINS[n.k], h);
    else if (r < 0.78) n.d = DUREES[clamp(DUREES.indexOf(n.d) + (h() < 0.5 ? -1 : 1), 0, 2)];
    else if (r < 0.93) n.n = clamp(n.n + (h() < 0.5 ? -1 : 1), 1, 3);
    else if (r < 0.97 && N.length > 1) N.pop();
    else if (n.g === 's' || n.g === 'r') n.g = n.g === 's' ? 'r' : 's';
    else n.h = clamp(n.h + 1, 1, 5);
    return ecrire(N);
  }

  // ───────────────────────── lexique de la proto-langue ─────────────────────────
  // concept : [forme, forme du corps, teinte]
  const MOTS = {
    salut: ['c3bb1-c4db1', 'etoile', 'clair'],
    oui: ['r3pb1-c3db1', 'boule', 'chaud'],
    non: ['g2pb3', 'tortillon', 'froid'],
    venir: ['c3mb2', 'pseudopode', 'clair'],
    regarde: ['c4bm2', 'pseudopode', 'clair'],
    attention: ['g3db1-c5pb1', 'colonne', 'froid'],
    rentrer: ['g2db2-s2dm1', 'boule', 'sombre'],
    calme: ['s2dl1', 'galette', 'doux'],
    tendresse: ['s3bm1-r2ol2', 'coeur', 'chaud'],
    jouer: ['c4ob3', 'etoile', 'clair'],
    manger: ['r3bl1-c3mm1', 'coupe', 'chaud'],
    fruit: ['r4pm1-c4bb1', 'coupe', 'chaud'],
    bauge: ['r2um1-g2pb1', 'coupe', 'chaud'],
    nid: ['r2pm1-s3dm1', 'boule', 'chaud'],
    eau: ['s4om1', 'vague', 'froid'],
    soleil: ['c5bm1-s4dm1', 'etoile', 'clair'],
    nuit: ['s1pl1-r1pm1', 'galette', 'sombre'],
    vent: ['s3ol2', 'vague', 'froid'],
    pluie: ['c4db3', 'goutte', 'froid'],
    petit: ['c5pb2-c5mb1', 'boule', 'clair'],
    ancien: ['g2om1-s1dm1', 'colonne', 'doux'],
    ami: ['c3bm1-r2mm1', 'arche', 'chaud'],
    toi: ['c2pb1', 'pseudopode', 'clair'],
    moi: ['s3pb1', 'boule', 'doux'],
    nous: ['r3pm2', 'arche', 'chaud'],
    ici: ['g3pb1', 'galette', 'doux'],
    labas: ['c2ml1', 'pseudopode', 'clair'],
    plein: ['r4ml1', 'coupe', 'chaud'],
    dormir: ['s2dm1-r2pl1', 'galette', 'sombre'],
    creuser: ['g3om2', 'goutte', 'doux'],
    chanter: ['c3ol1', 'vague', 'clair'],
    porter: ['g3pm1-c3ml1', 'coupe', 'chaud'],
    donner: ['c3dm1-r3pb1', 'pseudopode', 'chaud'],
    aider: ['g3mb1-c4pb3', 'arche', 'chaud'],
    encore: ['r4mb2', 'etoile', 'clair'],
    merci: ['r3ol1', 'coeur', 'chaud'],
    pardon: ['s3dm1-c2mb1', 'galette', 'doux'],
    regle: ['g3dm1-g3db1', 'colonne', 'froid'],
    nouveau: ['c5um1', 'etoile', 'clair'],
    suivre: ['c3pb1-c3mb1', 'goutte', 'clair'],
    grand: ['g2pl1', 'colonne', 'doux'],
    voyage: ['c3ml1-s3dl1', 'goutte', 'clair'],
  };
  const FORMES_DE = {}, TEINTE_DE = {};
  for (const k of Object.keys(MOTS)) { FORMES_DE[k] = MOTS[k][1]; TEINTE_DE[k] = MOTS[k][2]; }
  // teintes de la toison (petit déplacement de couleur, en linéaire, à ajouter à la couleur du poil ; le rendu dose)
  const TEINTES = { chaud: [0.06, 0.025, -0.03], froid: [-0.03, 0.0, 0.05], clair: [0.05, 0.05, 0.04], sombre: [-0.05, -0.05, -0.04], doux: [0.03, 0.0, 0.03] };

  // ───────────────────────── actes de parole ─────────────────────────
  // mots : '$objet' et '$lieu' sont remplacés par le cadre ; tete : mot qui porte le sens (doit être compris) ;
  // reaction : ce que fait l'auditeur qui comprend (l'esprit traduit en comportement) ; portee : unités du monde.
  // Les noms d'actes sont ceux de l'esprit (rf-esprit.js) ; `reaction` = le nom de l'acte (l'esprit en tire le
  // comportement) ; `comportement` décrit ce que fait l'auditeur qui comprend.
  const ACTES = {
    'appeler-festin': { mots: ['bauge', 'plein', 'venir'], prosodie: 'appel', repete: 'venir', tete: 'bauge', portee: 40, urgence: 0.6, comportement: 'tous à la bauge', sens: 'La bauge est pleine, venez tous !' },
    avertir:          { mots: ['$objet', 'rentrer'], objet: 'vent', prosodie: 'urgent', tete: 'rentrer', portee: 30, urgence: 1, comportement: 'rentrer au nid', sens: 'Attention, on rentre !' },
    rentrer:          { mots: ['nid', 'venir'], prosodie: 'doux', tete: 'nid', portee: 10, comportement: 'rentrer au nid', sens: 'On rentre au nid' },
    reveiller:        { mots: ['soleil', 'venir'], prosodie: 'affirm', tete: 'soleil', portee: 8, comportement: 'se réveiller', sens: 'Debout, il fait jour' },
    inviter:          { mots: ['jouer'], vocatif: true, prosodie: 'question', tete: 'jouer', portee: 7, comportement: 'venir jouer', sens: 'On joue ?' },
    accepter:         { mots: ['oui'], prosodie: 'affirm', tete: 'oui', portee: 6, comportement: 'c\'est d\'accord', sens: 'Oui !' },
    refuser:          { mots: ['non'], prosodie: 'doux', tete: 'non', portee: 6, comportement: 'tant pis', sens: 'Non, pas maintenant' },
    saluer:           { mots: ['salut'], vocatif: true, prosodie: 'affirm', tete: 'salut', portee: 5, comportement: 'saluer en retour', sens: 'Bonjour' },
    consoler:         { mots: ['calme', 'tendresse'], prosodie: 'doux', tete: 'calme', portee: 4, comportement: 'se calmer', sens: 'Là, là, tout doux' },
    gronder:          { mots: ['non', 'regle'], vocatif: true, prosodie: 'ferme', tete: 'regle', portee: 7, comportement: 'se ranger', sens: 'Non ! Respecte la règle' },
    pardonner:        { mots: ['pardon'], prosodie: 'doux', tete: 'pardon', portee: 5, comportement: 'se réconcilier', sens: 'Pardon' },
    aimer:            { mots: ['toi', 'tendresse'], prosodie: 'doux', tete: 'tendresse', portee: 4, comportement: 'tendresse partagée', sens: 'Je t\'aime' },
    demander:         { mots: ['$objet', 'donner'], objet: 'fruit', prosodie: 'question', tete: 'donner', portee: 5, comportement: 'donner', sens: 'Tu m\'en donnes ?' },
    donner:           { mots: ['$objet', 'toi'], objet: 'fruit', prosodie: 'affirm', tete: '$objet', portee: 5, comportement: 'recevoir', sens: 'Tiens, pour toi' },
    remercier:        { mots: ['merci'], prosodie: 'affirm', tete: 'merci', portee: 5, comportement: 'content', sens: 'Merci' },
    montrer:          { mots: ['regarde', '$objet', '$objet'], objet: 'nouveau', prosodie: 'doux', tete: 'regarde', portee: 6, comportement: 'regarder et apprendre', sens: 'Regarde, écoute bien' },
    raconter:         { mots: ['nouveau', '$objet', 'regarde'], objet: 'nouveau', prosodie: 'affirm', tete: 'nouveau', portee: 9, comportement: 'écouter le conte', sens: 'J\'ai trouvé quelque chose de nouveau' },
    appeler:          { mots: ['venir'], vocatif: true, prosodie: 'appel', tete: 'venir', portee: 14, comportement: 'venir', sens: 'Viens !' },
    accueillir:       { mots: ['petit', 'nous', 'tendresse'], vocatif: true, prosodie: 'doux', tete: 'nous', portee: 12, comportement: 'accueillir', sens: 'Bienvenue parmi nous' },
    chanter:          { mots: [], prosodie: 'chant', tete: null, portee: 14, comportement: 'chanter avec', sens: 'Le chant du village' },
    indiquer:         { mots: ['$objet', '$lieu'], objet: 'fruit', lieu: 'labas', prosodie: 'affirm', tete: '$objet', portee: 8, comportement: 'aller voir là-bas', sens: 'Des fruits, là-bas !' },
    surprendre:       { mots: ['attention'], prosodie: 'urgent', tete: 'attention', portee: 4, comportement: 'sursauter puis rire', sens: 'Hop !' },
    rire:             { mots: ['jouer', 'jouer'], prosodie: 'chant', tete: 'jouer', portee: 6, comportement: 'rire aussi', sens: 'Hi hi' },
    quitter:          { mots: ['moi', 'voyage'], prosodie: 'doux', tete: 'voyage', portee: 10, comportement: 'dire au revoir', sens: 'Je pars en voyage' },
    rassembler:       { mots: ['nous', 'venir'], prosodie: 'appel', repete: 'nous', tete: 'nous', portee: 20, urgence: 0.3, comportement: 'venir en cercle', sens: 'Venez tous en cercle' },
    // actes en plus (pas encore dans l'esprit)
    'ouvrir-festin':  { mots: ['petit', 'manger'], prosodie: 'appel', tete: 'manger', portee: 14, comportement: 'les petits sautent dans la bauge', sens: 'Les petits, à vous !' },
    'tour-festin':    { mots: ['toi', 'manger'], vocatif: true, prosodie: 'affirm', tete: 'manger', portee: 12, comportement: 'mon tour à la bauge', sens: 'À ton tour de manger' },
    'appel-rite':     { mots: ['nous', 'chanter'], prosodie: 'appel', tete: 'chanter', portee: 30, urgence: 0.3, comportement: 'rejoindre le rite', sens: 'Venez, on chante' },
    'suivre-moi':     { mots: ['suivre'], prosodie: 'affirm', tete: 'suivre', portee: 5, comportement: 'suivre', sens: 'Suis-moi' },
    'demander-aide':  { mots: ['aider'], prosodie: 'question', tete: 'aider', portee: 6, comportement: 'aider', sens: 'Tu m\'aides ?' },
    creuser:          { mots: ['nous', 'creuser'], prosodie: 'question', tete: 'creuser', portee: 6, comportement: 'creuser ensemble', sens: 'On creuse ensemble ?' },
    porter:           { mots: ['$objet', 'porter'], objet: 'fruit', prosodie: 'affirm', tete: 'porter', portee: 6, comportement: 'porter', sens: 'Je porte les fruits' },
    question:         { mots: ['$objet'], objet: 'fruit', prosodie: 'question', tete: '$objet', portee: 4, comportement: 'répondre', sens: '… ?' },
    'bonne-nuit':     { mots: ['nuit', 'dormir'], prosodie: 'doux', tete: 'dormir', portee: 14, comportement: 'aller dormir', sens: 'C\'est la nuit, au nid' },
  };
  for (const k of Object.keys(ACTES)) ACTES[k].reaction = k;
  // anciens noms (premier bouchon de la langue) → noms de l'esprit
  const ALIAS_ACTES = { 'appel-festin': 'appeler-festin', 'inviter-jeu': 'inviter', 'declarer-amour': 'aimer', pardon: 'pardonner', offrir: 'donner', enseigner: 'montrer', 'partir-voyage': 'quitter', 'creuser-ensemble': 'creuser', nommer: 'accueillir' };
  // objets venus de l'esprit qui ne sont pas des mots : ce qu'on dit à la place
  const ALIAS_OBJETS = { lune: 'nuit', etoile: 'nuit', chose: 'nouveau', 'la-bas': 'labas', amour: 'tendresse', bonjour: 'salut', doux: 'calme', bien: 'merci', tous: 'nous', cercle: 'nous', partir: 'voyage', regarder: 'regarde', debout: 'soleil', chant: 'chanter', joie: 'jouer' };

  // ───────────────────────── villages, lexiques, maîtrise ─────────────────────────
  const STYLE = {   // petites tendances de prononciation par village (appliquées à la création)
    desert: (n) => { if (n.g === 's' && n.d !== 'l' && hasard() < 0.5) n.d = n.d === 'b' ? 'm' : 'l'; if (n.g === 'c' && hasard() < 0.25) n.h = clamp(n.h - 1, 1, 5); },
    foret: (n) => { if (n.g === 'c' && hasard() < 0.35) n.h = clamp(n.h + 1, 1, 5); if (n.g === 'r' && n.n < 3 && hasard() < 0.2) n.n++; },
  };
  function initialiser(monde, graine) {
    monde = monde || RF.monde; if (!monde) return null;
    const L = (monde.langue = monde.langue || {});
    if (L.version === 1 && L.villages) return L;
    graineH = (graine != null ? graine : (monde.graine || 1) * 7919 + 17) | 0;
    L.version = 1; L.jour = 0; L.villages = {}; L.extra = L.extra || {};
    const proto = {}; for (const k of Object.keys(MOTS)) proto[k] = MOTS[k][0];
    for (const v of ['desert', 'foret']) {
      const norme = {};
      for (const k of Object.keys(proto)) {
        let f = proto[k];
        const N = lire(f); for (const n of N) STYLE[v](n); f = ecrire(N);
        if (hasard() < 0.3) f = muter(f);
        // la langue reste lisible : on refuse un déplacement qui rapprocherait trop deux mots
        if (Object.keys(norme).some((j) => similarite(norme[j], f) >= 0.55)) f = proto[k];
        norme[k] = f;
      }
      L.villages[v] = { norme, historique: [], refrain: refrainDe(norme, v) };
    }
    L.villages.refuge = L.villages.foret;   // le coin intime parle comme la forêt (même objet : pas de doublon sauvegardé)
    return L;
  }
  function refrainDe(norme, v) {   // le chant du village : une suite de mots, chantée
    return v === 'desert' ? ['soleil', 'nous', 'vent', 'nous', 'nid', 'tendresse'] : ['soleil', 'nous', 'eau', 'nous', 'nid', 'tendresse'];
  }
  function villageDe(c, monde) { return (c && c.langue && c.langue.village) || (c && c.village) || (monde && monde.village) || 'foret'; }
  function langueDe(monde) { monde = monde || RF.monde; if (!monde) return null; if (!monde.langue || !monde.langue.villages) initialiser(monde); return monde.langue; }
  function normeDe(monde, v) { const L = langueDe(monde); if (!L) return null; const V = L.villages[v] || L.villages.foret; return V && V.norme; }
  function etatLangue(c, monde) {
    if (!c.langue || typeof c.langue !== 'object') c.langue = { village: villageDe(c, monde), lex: {} };
    if (!c.langue.lex) c.langue.lex = {};
    return c.langue;
  }
  function forme(c, concept, monde) {
    const l = c && c.langue;
    if (l && l.lex && l.lex[concept]) return l.lex[concept];
    const N = normeDe(monde, villageDe(c, monde));
    if (N && N[concept]) return N[concept];
    return MOTS[concept] ? MOTS[concept][0] : null;
  }
  // maîtrise d'un mot (0..1). Adulte : tout. Juvénile : ce qu'il a entendu (liste `maitrise`), et de toute façon
  // une maîtrise qui monte avec l'âge (tout est su à 6 jours, l'âge adulte) : l'écoute ne fait qu'accélérer.
  function maitrise(c, concept) {
    if (!c || c.stade !== 'juvenile') return 1;
    const m = c.langue && c.langue.maitrise;
    const adulte = (RF.societe && RF.societe.AGE_ADULTE) || 6;
    const parAge = clamp(((c.age || 0) - 0.5) / (adulte * 0.9));
    if (!m) return Math.max(parAge, 0.15);
    return Math.max(parAge, m[concept] == null ? (m._base || 0) : m[concept]);
  }

  // ───────────────────────── noms ─────────────────────────
  const SYL = {
    desert: { c: ['s', 'k', 'r', 't', 'z', 'h', 'm', 'n', 'd', 'sh'], v: ['a', 'a', 'o', 'i', 'ou', 'e'], fin: ['', '', '', 'k', 'r', 'n', 'm'] },
    foret: { c: ['l', 'm', 'n', 'p', 'b', 'f', 'v', 't', 'r', 'ch'], v: ['i', 'u', 'o', 'ou', 'a', 'é', 'e'], fin: ['', '', '', '', 'n', 'l', 'k'] },
  };
  const INTERDITS = /caca|kaka|pipi|popo|zizi|cucu|prout|pet|cul|con|nul|pue|mort|tue|bite|zob|shit|fuck/i;
  function nom(monde, g) {
    const u = g && g.suivant ? g.suivant : hasard;
    const S = SYL[(monde && monde.village) === 'desert' ? 'desert' : 'foret'];
    for (let essai = 0; essai < 12; essai++) {
      const n = u() < 0.2 ? 1 : u() < 0.9 ? 2 : 3;
      let s = '';
      for (let i = 0; i < n; i++) s += choisir(S.c, u) + choisir(S.v, u);
      if (n === 1 || u() < 0.3) s += choisir(S.fin, u);
      s = s.replace(/(.)\1\1/g, '$1$1');
      const sy = syllabes(s);
      if (s.length < 3 || s.length > 7 || INTERDITS.test(s) || /^e/.test(s) || (sy.length > 1 && sy[0] === sy[1])) continue;
      return s[0].toUpperCase() + s.slice(1);
    }
    return 'Pimou';
  }
  function syllabes(nm) {
    return String(nm).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '')
      .match(/[^aeiouy]*(ou|[aeiouy])/g) || ['mi'];
  }
  // le son d'un nom : une note par syllabe (deux ou trois au plus). La consonne donne le genre, la voyelle la hauteur.
  function sonDuNom(nm) {
    const sy = syllabes(nm).slice(0, 3), N = [];
    sy.forEach((s, i) => {
      const cons = s.replace(/(ou|[aeiouy])$/, ''), voy = s.slice(cons.length);
      const g = /^(m|n)/.test(cons) ? 'r' : /^(l|w|y|f|v|h|s|ch|sh|z)/.test(cons) ? 's' : /^(r|g|b|d)/.test(cons) ? 'g' : 'c';
      const h = { i: 5, y: 5, e: 4, a: 3, o: 2, ou: 1, u: 4 }[voy] || 3;
      const dernier = i === sy.length - 1;
      N.push({ g, h: g === 'g' ? Math.min(h, 3) : h, k: dernier ? (sy.length > 1 ? 'd' : 'b') : (i === 0 ? 'b' : 'p'), d: g === 's' || g === 'r' ? 'b' : (dernier ? 'm' : 'b'), n: 1 });
    });
    return ecrire(N);
  }
  // nom de l'individu fusionné : la première syllabe de chacun (au plus trois), ex. Nouk + Lumi → « Noulu »
  function nomCompose(noms) {
    const parts = noms.slice(0, 3).map((n) => { const s = syllabes(n); return s[0] || n.slice(0, 2).toLowerCase(); });
    let s = parts.join('');
    if (s.length < 3) s += syllabes(noms[noms.length - 1])[1] || 'mi';
    return s[0].toUpperCase() + s.slice(1);
  }

  // ───────────────────────── dire ─────────────────────────
  const DR = { c: { b: 0.085, m: 0.15, l: 0.26 }, s: { b: 0.24, m: 0.42, l: 0.7 }, r: { b: 0.3, m: 0.5, l: 0.85 }, g: { b: 0.11, m: 0.2, l: 0.36 } };
  const ECART = { c: 0.55, s: 0.2, r: 0.18, g: 0.5 };
  let compteur = 0;
  function idDe(x) { return x == null ? null : typeof x === 'object' ? x.id : x; }
  function trouver(id, monde) { monde = monde || RF.monde; if (!monde || !id) return null; return (monde.creatures || []).find((c) => c.id === id) || null; }
  // un objet ou un lieu donné par l'esprit → un mot connu (ou une découverte déjà nommée) ; sinon null
  function motDe(x, monde) {
    if (x == null) return null;
    if (typeof x === 'object') return null;   // un lieu {x, z} : le geste montre, le mot reste « là-bas »
    const k = String(x);
    if (MOTS[k]) return k;
    if (ALIAS_OBJETS[k]) return ALIAS_OBJETS[k];
    const L = monde && monde.langue;
    if (L && L.extra && L.extra[k]) return k;
    return null;
  }
  // tempo personnel stable (chaque créature a son débit)
  function tempoDe(c) { const h = hacher(c && c.id || 'x'); return [0.88, 1.1, 0.97, 1.16, 0.92, 1.03][h % 6]; }

  function dire(loc, cadre) {
    cadre = cadre || {};
    const monde = cadre.monde || RF.monde;
    const nomActe = ALIAS_ACTES[cadre.acte] || cadre.acte;
    const A = ACTES[nomActe] || ACTES.saluer, acte = ACTES[nomActe] ? nomActe : 'saluer';
    const cibleId = idDe(cadre.cible), cible = typeof cadre.cible === 'object' ? cadre.cible : trouver(cibleId, monde);
    const objet = motDe(cadre.objet, monde) || A.objet || 'fruit', lieu = motDe(cadre.lieu, monde) || A.lieu || 'labas';
    const juv = loc && loc.stade === 'juvenile';
    const fusion = loc && loc.fusion && loc.fusion.membres ? loc.fusion.membres.length : 0;
    // 1. la suite de mots
    let mots = [];
    const vocatif = A.vocatif && cible && cible.nom;
    if (acte === 'chanter') {
      // le chant du village (son refrain), où l'on glisse le mot du rite (« fruit », « nuit », « petit »…)
      const refrain = (((langueDe(monde) || {}).villages || {})[villageDe(loc, monde)] || {}).refrain || ['soleil', 'nous', 'nid', 'tendresse'];
      const ajout = (cadre.melodie || (cadre.objet ? [cadre.objet] : [])).map((m) => motDe(m, monde)).filter(Boolean);
      mots = ajout.length ? [refrain[0], ajout[0], ajout[0], refrain[refrain.length - 1]] : refrain.slice(0, 4);
    }
    else for (const m of A.mots) mots.push(m === '$objet' ? objet : m === '$lieu' ? lieu : m);
    if (cadre.negation && acte !== 'gronder' && acte !== 'refuser') mots.splice(Math.max(0, mots.length - 1), 0, 'non');
    const tete = A.tete === '$objet' ? objet : A.tete;
    // 2. formes (lexique du locuteur ; babil si le mot n'est pas maîtrisé)
    const elements = [];
    if (vocatif) elements.push({ mot: '@' + cible.nom, forme: sonDuNom(cible.nom), vocatif: true });
    for (const m of mots) {
      let f = forme(loc, m, monde) || sonDuNom(m), babil = false;
      const mt = maitrise(loc, m);
      if (mt < 0.35) { f = muter(muter(f)); babil = true; }
      else if (mt < 0.7 && hasard() < 0.5) { f = muter(f); babil = true; }
      elements.push({ mot: m, forme: f, babil });
    }
    if (A.repete) { const r = elements.find((e) => e.mot === A.repete); if (r) elements.push(Object.assign({}, r)); }
    // 3. prosodie de l'acte
    const P = { affirm: [0, 1, 1], question: [0, 1, 1], appel: [1, 1.25, 0.95], urgent: [1, 1.3, 0.85], doux: [-1, 0.78, 1.15], ferme: [-1, 1.1, 0.97], chant: [0, 0.9, 1.0] }[A.prosodie] || [0, 1, 1];
    const intens = clamp(cadre.intensite == null ? 0.5 : cadre.intensite);
    const tempo = tempoDe(loc) * P[2] * (juv ? 0.92 : 1) * (loc && loc.stade === 'ancien' ? 1.12 : 1);
    const sons = [], geste = [];
    let t = 0;
    elements.forEach((e, iw) => {
      const N = lire(e.forme), debut = t;
      if (e.mot === tete && intens > 0.72) { const last = N[N.length - 1]; last.n = Math.min(3, last.n + 1); last.d = DUREES[Math.min(2, DUREES.indexOf(last.d) + 1)]; }
      if (cadre.beaucoup && e.mot === objet) N.unshift(Object.assign({}, N[0], { n: 1, d: 'b' }));
      N.forEach((n, i) => {
        const dernier = iw === elements.length - 1 && i === N.length - 1;
        let h = clamp(n.h + P[0], 1, 5), k = n.k;
        if (dernier && A.prosodie === 'question') { k = n.k === 'u' ? 'u' : 'm'; h = clamp(h + 1, 1, 5); }
        else if (dernier && (A.prosodie === 'affirm' || A.prosodie === 'doux') && (k === 'p' || k === 'm')) k = 'd';
        if (juv) h = clamp(h + 1, 1, 5);
        const dr = DR[n.g][n.d] * tempo * (dernier && A.prosodie === 'question' ? 1.15 : 1);
        const ecart = dr * ECART[n.g];
        sons.push({ t: +t.toFixed(3), genre: n.g, h, k, d: n.d, n: n.n, dr: +dr.toFixed(3), ecart: +ecart.toFixed(3), force: +(P[1] * (0.75 + 0.5 * intens) * (e.babil ? 0.85 : 1)).toFixed(3), mot: e.mot, babil: e.babil || undefined, choeur: fusion > 1 ? Math.min(3, fusion) : undefined });
        t += n.n * dr + (n.n - 1) * ecart + 0.045 * tempo;
      });
      // geste du mot
      const fo = e.vocatif ? 'pseudopode' : (FORMES_DE[e.mot] || (langueDe(monde) && langueDe(monde).extra[e.mot] || {}).forme || 'boule');
      const te = e.vocatif ? 'clair' : (TEINTE_DE[e.mot] || (langueDe(monde) && langueDe(monde).extra[e.mot] || {}).teinte || 'doux');
      const pose = { t: +debut.toFixed(3), duree: +(t - debut).toFixed(3), forme: fo, poids: +(0.45 + 0.4 * intens).toFixed(2), teinte: te };
      if (e.vocatif && cible) pose.vers = { x: cible.x, z: cible.z };
      if (fo === 'pseudopode' && !pose.vers) { if (cadre.vers) pose.vers = cadre.vers; else if (cible) pose.vers = { x: cible.x, z: cible.z }; }
      if (A.prosodie === 'urgent') pose.herisse = 0.7;
      geste.push(pose);
      t += 0.11 * tempo;
    });
    const duree = Math.max(0.2, t - 0.11 * tempo);
    // posture de l'acte, par-dessus les mots
    const fin = { question: ['colonne', 0.35], appel: ['colonne', 0.55], urgent: ['colonne', 0.7], doux: ['galette', 0.3], ferme: ['colonne', 0.8], chant: ['vague', 0.5] }[A.prosodie];
    if (fin) geste.push({ t: +(duree * 0.6).toFixed(3), duree: +(duree * 0.4 + 0.3).toFixed(3), forme: fin[0], poids: fin[1], teinte: null, posture: true });
    const e = {
      id: 'e' + (++compteur).toString(36) + (hacher((loc && loc.id) + ':' + compteur) % 1296).toString(36),
      locuteur: loc ? loc.id : null, cible: cibleId, acte, sens: A.sens + (mots.length ? ' [' + mots.join(' ') + ']' : ''),
      mots: elements.map((x) => x.mot), formes: elements.map((x) => (x.babil ? { mot: x.mot, forme: x.forme, babil: true } : { mot: x.mot, forme: x.forme })), sons, geste, duree: +duree.toFixed(3),
      portee: A.portee * (A.prosodie === 'appel' || A.prosodie === 'urgent' ? 1 : 0.8 + 0.4 * intens) * (fusion > 1 ? 1.2 : 1),
      urgence: A.urgence || 0, reaction: A.reaction, comportement: A.comportement, teinte: TEINTES[TEINTE_DE[tete]] || null, objet: A.mots.includes('$objet') ? objet : undefined, lieu: A.mots.includes('$lieu') ? lieu : undefined,
      village: villageDe(loc, monde), x: loc ? loc.x : 0, z: loc ? loc.z : 0, t: monde && monde.temps ? monde.temps.t : 0,
    };
    if (loc) loc._parole = { id: e.id, fin: e.t + e.duree };
    if (monde) Object.defineProperty(e, '_monde', { value: monde, enumerable: false });   // le monde où l'on parle (entendre s'en sert)
    return e;
  }

  // ───────────────────────── entendre ─────────────────────────
  function prestige(c) {
    if (!c) return 1;
    let p = c.stade === 'ancien' ? 1.8 : c.stade === 'juvenile' ? 0.6 : 1;
    if (c.specialite === 'conteur' || c.specialite === 'passeur') p *= 1.5;
    if (c.fusion) p *= 1.2;
    if (c._voyageur) p *= 0.4;   // on imite peu l'accent d'un voyageur
    return p;
  }
  function entendre(aud, enonce, options) {
    const o = options || {};
    const monde = o.monde || enonce._monde || RF.monde;
    const R = { entendu: false, compris: false, confiance: 0, acte: enonce.acte, reaction: null, objet: enonce.objet, lieu: enonce.lieu, cible: enonce.cible, pourMoi: false, locuteur: enonce.locuteur, urgence: enonce.urgence || 0, mots: [] };
    if (!aud || aud.id === enonce.locuteur || !enonce.formes) return R;
    if (Number.isFinite(aud.x) && Number.isFinite(enonce.x) && !o.sansDistance) {
      const d = Math.hypot(aud.x - enonce.x, aud.z - enonce.z);
      if (d > enonce.portee * (aud.dort ? 0.4 : 1)) return R;
    }
    R.entendu = true;
    R.pourMoi = !enonce.cible || enonce.cible === aud.id;
    const A = ACTES[ALIAS_ACTES[enonce.acte] || enonce.acte] || ACTES.saluer;
    const tete = A.tete === '$objet' ? enonce.objet : A.tete;
    // l'auditeur compare la forme de chaque mot (la prosodie de l'acte, qu'il entend aussi, est mise de côté)
    let total = 0, reconnus = 0, teteOk = !tete;
    const parMot = new Map();
    for (const e of enonce.formes || []) {
      const mot = e.mot;
      let s, connu;
      if (mot[0] === '@') { connu = sonDuNom(mot.slice(1)); s = Math.max(similarite(e.forme, connu), 0.7); }   // un nom : on le reconnaît
      else { connu = forme(aud, mot, monde); s = connu ? similarite(e.forme, connu) : 0; }
      const mt = mot[0] === '@' ? 1 : maitrise(aud, mot);
      let ok = s >= SEUIL && (mt >= 0.5 || hasard() < 0.25 + mt);
      // le geste aide (les gestes dérivent peu) : surtout les juvéniles qui apprennent
      if (!ok && mot[0] !== '@') {
        const g = (enonce.geste || []).find((x) => !x.posture && x.forme === FORMES_DE[mot]);
        if (g && hasard() < (aud.stade === 'juvenile' ? 0.5 : 0.25) + (R.pourMoi && enonce.cible ? 0.3 : 0)) ok = true;   // à qui l'on s'adresse regarde le geste
      }
      const inconnu = !ok && mot[0] !== '@' && !connu;   // un mot que je n'ai jamais eu : il ne me fait pas mal comprendre la phrase
      R.mots.push({ mot, reconnu: ok, similarite: +s.toFixed(2), inconnu: inconnu || undefined });
      if (!inconnu) { total++; if (ok) reconnus++; }
      if (mot === tete) teteOk = ok;
      if (!parMot.has(mot)) parMot.set(mot, { ok, babil: !!e.babil, inconnu, forme: e.forme });
    }
    R.confiance = total ? reconnus / total : (teteOk ? 0.5 : 0);   // rien que des mots inconnus : seul le mot de tête compte
    R.compris = (teteOk && R.confiance >= 0.5) || R.confiance >= 0.75;
    if (R.compris) R.reaction = enonce.reaction;
    // apprentissage : maîtrise et adoption de la forme entendue
    if (o.apprendre !== false) apprendre(aud, enonce, parMot, R, monde);
    return R;
  }
  function apprendre(aud, enonce, parMot, R, monde) {
    const loc = trouver(enonce.locuteur, monde);
    const juv = aud.stade === 'juvenile';
    const st = etatLangue(aud, monde);
    const conf = clamp(aud.traits && aud.traits.conformite != null ? aud.traits.conformite : 0.55);
    const p = prestige(loc);
    for (const [mot, S] of parMot) {
      if (mot[0] === '@') continue;
      // une leçon ou un conte bien compris apprend le mot nouveau (celui de la découverte)
      if (S.inconnu && R.compris && !S.babil && /^(montrer|raconter|indiquer)$/.test(enonce.acte)) { poser(aud, mot, S.forme, monde); continue; }
      if (!(S.ok || R.compris)) continue;   // compris par le contexte de la phrase : on apprend aussi
      if (S.babil) continue;                // on n'apprend pas du babil
      // maîtrise
      if (st.maitrise && !juv) delete st.maitrise;
      if (st.maitrise) {
        const m = maitrise(aud, mot);
        const nm = Math.min(1, m + (juv ? 0.09 : 0.05) * p);
        if (nm >= 0.999) delete st.maitrise[mot]; else st.maitrise[mot] = +nm.toFixed(3);
        if (!Object.keys(st.maitrise).some((k) => k !== '_base') && (st.maitrise._base || 0) >= 0.99) delete st.maitrise;
      }
      // adoption de la forme du locuteur (sans la prosodie : on reprend sa forme de lexique)
      if (!loc) continue;
      const fl = forme(loc, mot, monde), fa = forme(aud, mot, monde);
      if (!fl) continue;
      if (fl === fa) {
        // en apprenant, un petit déplace parfois sa propre façon de dire le mot (source de la dérive lente)
        if (juv && hasard() < TAUX_DERIVE) { const fm = muter(fa); if (!conflit(fm, mot, aud, monde)) poser(aud, mot, fm, monde); }
        continue;
      }
      const base = juv ? 0.22 : aud._voyageur ? 0.12 : 0.015;
      if (hasard() < base * p * (0.5 + conf)) {
        let f = fl;
        if (hasard() < (juv ? 0.08 : 0.02)) { const fm = muter(fl); if (!conflit(fm, mot, aud, monde)) f = fm; }
        poser(aud, mot, f, monde);
      }
    }
  }
  // garde-fou : une forme qui ressemblerait trop à un autre mot n'est pas adoptée (la langue reste lisible)
  function conflit(f, mot, c, monde) {
    const N = normeDe(monde, villageDe(c, monde)) || {};
    for (const k of Object.keys(N)) if (k !== mot && similarite(forme(c, k, monde), f) >= 0.6) return true;
    return false;
  }
  function poser(c, mot, f, monde) {
    const st = etatLangue(c, monde), N = normeDe(monde, villageDe(c, monde)) || {};
    if (N[mot] === f) delete st.lex[mot]; else st.lex[mot] = f;
  }

  // ───────────────────────── vie de la langue ─────────────────────────
  // naissance : le petit commence sans les mots (maîtrise faible), avec quelques mots du nid déjà entendus,
  // et l'accent de son parent (une partie de ses écarts).
  function naitre(enfant, parent, monde) {
    monde = monde || RF.monde;
    const st = etatLangue(enfant, monde);
    st.village = villageDe(parent, monde) || villageDe(enfant, monde);
    st.lex = {};
    st.maitrise = { _base: 0.1, calme: 0.5, tendresse: 0.5, nid: 0.4, petit: 0.4, oui: 0.3, non: 0.3 };
    if (parent && parent.langue && parent.langue.lex) for (const [k, f] of Object.entries(parent.langue.lex)) if (hasard() < 0.75) st.lex[k] = f;
    // en grandissant, un petit sur trois se fait sa propre façon de dire un mot (source lente de la dérive,
    // indépendante du nombre de paroles) ; la famille la transmet ensuite à ses petits
    if (hasard() < TAUX_INNOVATION) {
      const mots = Object.keys(MOTS), k = mots[Math.floor(hasard() * mots.length)];
      const fm = muter(forme(enfant, k, monde));
      if (!conflit(fm, k, enfant, monde)) poser(enfant, k, fm, monde);
    }
    return st;
  }
  // fusion : l'individu fusionné garde, pour chaque mot, la forme que la majorité des membres disait
  function fusionner(fu, membres, monde) {
    monde = monde || RF.monde;
    const st = etatLangue(fu, monde);
    st.village = villageDe(membres[0], monde);
    const lex = {}, mots = new Set();
    for (const m of membres) if (m.langue && m.langue.lex) for (const k of Object.keys(m.langue.lex)) mots.add(k);
    for (const k of mots) {
      const compte = new Map();
      for (const m of membres) { const f = forme(m, k, monde); compte.set(f, (compte.get(f) || 0) + 1); }
      const N = normeDe(monde, st.village) || {};
      let mieux = null, n = -1; for (const [f, c] of compte) if (c > n || (c === n && f === N[k])) { mieux = f; n = c; }   // à égalité : la façon du village
      lex[k] = mieux;
    }
    st.lex = {}; for (const [k, f] of Object.entries(lex)) poser(fu, k, f, monde);
    delete st.maitrise;
    return st;
  }
  // un voyageur arrive dans un autre village : il garde sa façon de parler (écarts recalculés), et apprend plus vite
  function arriver(c, village, monde) {
    monde = monde || RF.monde;
    const st = etatLangue(c, monde), ancien = {};
    for (const k of Object.keys(MOTS).concat(Object.keys((langueDe(monde) || {}).extra || {}))) ancien[k] = forme(c, k, monde);
    st.village = village; st.lex = {};
    for (const [k, f] of Object.entries(ancien)) if (f) poser(c, k, f, monde);
    c._voyageur = true;
    return st;
  }
  // un mot pour une découverte : composé de deux mots connus (« fruit-soleil »), ou nouveau, toujours distinct
  function forger(monde, concept, bases, options) {
    monde = monde || RF.monde;
    if (bases && !Array.isArray(bases)) bases = null;   // (l'appelant peut passer la créature : le mot naît dans le village où l'on est)
    const L = langueDe(monde); if (!L) return null;
    const village = (options && options.village) || monde.village || 'foret';
    const V = L.villages[village] || L.villages.foret;
    if (V.norme[concept]) return V.norme[concept];
    let f = null;
    for (let essai = 0; essai < 20 && !f; essai++) {
      let cand;
      if (bases && bases.length >= 2 && essai < 10) {
        const a = lire(V.norme[bases[0]] || MOTS[bases[0]]?.[0] || 'c3pb1'), b = lire(V.norme[bases[1]] || MOTS[bases[1]]?.[0] || 'r3pb1');
        cand = ecrire([a[0], b[b.length - 1]]);
        if (essai > 0) cand = muter(cand);
      } else cand = ecrire([0, 1].map(() => ({ g: choisir(GENRES), h: 1 + Math.floor(hasard() * 5), k: choisir(CONTOURS), d: choisir(DUREES), n: 1 })));
      if (!Object.keys(V.norme).some((k) => similarite(V.norme[k], cand) >= 0.55)) f = cand;
    }
    f = f || 'c5ob1-r1um1';
    V.norme[concept] = f;
    L.extra[concept] = { forme: (bases && FORMES_DE[bases[0]]) || 'etoile', teinte: (bases && TEINTE_DE[bases[0]]) || 'clair', bases: bases || null, village };
    V.historique.push({ concept, avant: null, apres: f, jour: monde.temps ? monde.temps.jour : 0, quoi: 'nouveau' });
    return f;
  }
  // la norme de chaque village suit la majorité des adultes (examen toutes les 20 s de jeu, quelques mots à la fois)
  // La norme de chaque village suit l'usage des adultes. Le minuteur est rangé DANS le monde (monde.langue.minuteur) :
  // plusieurs mondes simulés côte à côte avancent chacun le leur. Toutes les 20 s de jeu, chaque village examine
  // tous ses mots ; au plus UN mot change par examen (pas de rafale), et seulement si la nouvelle forme est dite par
  // assez de monde (au moins 3 adultes et 30 % d'entre eux, une seule famille ne suffit pas).
  // Une « mode » des jeunes : de temps en temps (≈ 8 % par jour de jeu et par village), une façon de dire un mot
  // — celle qu'ont inventée le plus de petits, sinon un glissement d'un cran — gagne les petits et les adultes ;
  // les anciens gardent l'ancienne. La norme suit ensuite la majorité (ci-dessous). Ainsi la langue bouge même
  // dans un village très bavard où les inventions isolées sont aussitôt gommées par l'usage.
  // formes qu'un mot a déjà eues comme norme dans ce village : la langue ne revient pas en arrière
  function ancienne(V, k, f) {
    if (V.passe && V.passe[k] && V.passe[k].includes(f)) return true;
    return V.historique.some((h) => h.concept === k && h.avant === f);
  }
  function vagueDeJeunes(monde, v, V) {
    const jour = Math.floor(monde.temps ? monde.temps.jour : 0);
    if (V.jourVague == null) V.jourVague = jour;
    if (jour <= V.jourVague) return;
    V.jourVague = jour;
    if (hasard() >= TAUX_VAGUE) return;
    const gens = (monde.creatures || []).filter((c) => villageDe(c, monde) === v && !c._absent);
    const jeunes = gens.filter((c) => c.stade === 'juvenile');
    const compte = new Map();
    for (const c of jeunes) for (const [k, f] of Object.entries((c.langue && c.langue.lex) || {})) if (MOTS[k] && f !== V.norme[k]) { const cle = k + ' ' + f; compte.set(cle, (compte.get(cle) || 0) + 1); }
    let k = null, f = null, n = 0;
    for (const [cle, x] of compte) { const [k2, f2] = cle.split(' '); if (x > n && !ancienne(V, k2, f2)) { n = x; k = k2; f = f2; } }
    if (!k) {
      const mots = Object.keys(MOTS);
      for (let essai = 0; essai < 8 && !k; essai++) { const m = mots[Math.floor(hasard() * mots.length)], fm = muter(V.norme[m] || MOTS[m][0]); if (!ancienne(V, m, fm) && fm !== MOTS[m][0] && !conflit(fm, m, gens[0] || {}, monde)) { k = m; f = fm; } }
    }
    if (!k) return;
    // tous l'adoptent, sauf le quart le plus âgé (qui garde l'ancienne façon)
    const ages = gens.map((c) => c.age || 0).sort((a, b) => a - b), seuil = ages[Math.floor(ages.length * 0.75)] || Infinity;
    for (const c of gens) if ((c.age || 0) < seuil) poser(c, k, f, monde);
  }
  function pas(monde, dt) {
    monde = monde || RF.monde; if (!monde) return;
    const L = langueDe(monde); if (!L) return;
    L.minuteur = (Number.isFinite(L.minuteur) ? L.minuteur : 0) - (dt || 0);
    if (L.minuteur > 0) return;
    L.minuteur = 20;
    const parVillage = {};
    for (const c of monde.creatures || []) {
      if (c.stade === 'juvenile' || c._absent) continue;
      const v = villageDe(c, monde); (parVillage[v] = parVillage[v] || []).push(c);
    }
    const concepts = Object.keys(MOTS).concat(Object.keys(L.extra || {}));
    for (const [v, gens] of Object.entries(parVillage)) {
      const V = L.villages[v]; if (!V || gens.length < 4) continue;
      vagueDeJeunes(monde, v, V);
      let choix = null;
      const jour = monde.temps ? monde.temps.jour : 0, recents = new Set();
      const dernier = V.historique.length ? V.historique[V.historique.length - 1].jour : -99;
      if (jour - dernier < 1) continue;   // au plus un changement par jour et par village
      for (let i = V.historique.length - 1; i >= 0 && jour - V.historique[i].jour < 20; i--) recents.add(V.historique[i].concept);
      for (const k of concepts) {
        if (!V.norme[k] || recents.has(k)) continue;   // un mot qui vient de changer se repose 20 jours
        const poids = new Map(), nombre = new Map(), familles = new Map();
        for (const c of gens) {
          const f = forme(c, k, monde);
          poids.set(f, (poids.get(f) || 0) + prestige(c)); nombre.set(f, (nombre.get(f) || 0) + 1);
          if (!familles.has(f)) familles.set(f, new Set()); familles.get(f).add(c.famille || c.parent || c.id);
        }
        let mieux = null, n = 0, tot = 0; for (const [f, x] of poids) { tot += x; if (x > n && f !== V.norme[k] && !ancienne(V, k, f)) { n = x; mieux = f; } }
        if (!mieux) continue;
        const nb = nombre.get(mieux) || 0, actuel = poids.get(V.norme[k]) || 0;
        if (nb < Math.max(3, 0.3 * gens.length) || familles.get(mieux).size < 2) continue;
        const avance = n / tot - actuel / tot;   // la nouvelle forme doit dépasser l'ancienne
        if (avance > 0.12 && (!choix || avance > choix.avance)) choix = { k, f: mieux, avance };
      }
      if (choix) {
        const k = choix.k, avant = V.norme[k];
        // les écarts de chacun sont recalculés par rapport à la nouvelle norme
        const formes = (monde.creatures || []).filter((c) => villageDe(c, monde) === v).map((c) => [c, forme(c, k, monde)]);
        V.norme[k] = choix.f;
        V.passe = V.passe || {}; (V.passe[k] = V.passe[k] || []).push(avant);   // gardé même quand l'historique est taillé
        if (V.passe[k].length > 12) V.passe[k].shift();
        for (const [c, f] of formes) poser(c, k, f, monde);
        V.historique.push({ concept: k, avant, apres: choix.f, jour: monde.temps ? Math.round(monde.temps.jour * 10) / 10 : 0 });
        if (V.historique.length > 200) V.historique.splice(0, V.historique.length - 200);
        if (RF.emit) RF.emit('langue', { quoi: 'norme', village: v, concept: k });
      }
    }
  }

  // ───────────────────────── geste à un instant donné (pour l'esprit ou le rendu) ─────────────────────────
  // poids des 12 formes (ordre de RF.FORMES) et teinte à `t` secondes après le début de l'énoncé ; les poses
  // montent et descendent en douceur (sinus). `sortie` (Float32Array(12)) est remplie si donnée.
  const ORDRE_FORMES = (RF.FORMES || ['boule', 'galette', 'colonne', 'goutte', 'coupe', 'pseudopode', 'arche', 'etoile', 'coeur', 'vague', 'tortillon', 'bourgeon']);
  function gesteA(enonce, t, sortie) {
    const w = sortie || new Float32Array(12); w.fill(0);
    const teinte = [0, 0, 0]; let herisse = 0, vers = null, total = 0;
    for (const p of enonce.geste || []) {
      if (t < p.t || t > p.t + p.duree + 0.25) continue;
      const u = Math.min(1, (t - p.t) / Math.max(0.05, p.duree + 0.25)), k = Math.sin(Math.PI * u) * p.poids;
      const i = ORDRE_FORMES.indexOf(p.forme); if (i >= 0) w[i] = Math.max(w[i], k);
      if (p.teinte && TEINTES[p.teinte]) { for (let j = 0; j < 3; j++) teinte[j] += TEINTES[p.teinte][j] * k; total += k; }
      if (p.herisse) herisse = Math.max(herisse, p.herisse * k);
      if (p.vers && k > 0.2) vers = p.vers;
    }
    if (total > 1) for (let j = 0; j < 3; j++) teinte[j] /= total;
    return { formes: w, teinte, herisse, vers, fini: t > (enonce.duree || 0) + 0.4 };
  }

  RF.langue = {
    dire, entendre, gesteA, pas, initialiser, naitre, fusionner, arriver, forger,
    nom, sonDuNom, nomCompose, forme, maitrise, similarite, muter, lire, ecrire,
    ACTES, ALIAS_ACTES, ALIAS_OBJETS, MOTS, FORMES_DE, TEINTE_DE, TEINTES, SEUIL, DR,
    graine(g) { graineH = g | 0; },
    derive(x, naissance, vague) { if (Number.isFinite(x)) TAUX_DERIVE = x; if (Number.isFinite(naissance)) TAUX_INNOVATION = naissance; if (Number.isFinite(vague)) TAUX_VAGUE = vague; return { parMot: TAUX_DERIVE, parNaissance: TAUX_INNOVATION, parJour: TAUX_VAGUE }; },
  };
})();
