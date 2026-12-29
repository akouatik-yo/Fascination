/* Le refuge vivant — rf-societe.js (agent E) : la micro-société d'un village.
   Familles, cycle de vie (juvénile 0-6 jours, adulte 6-30, ancien ensuite ; jamais de mort), spécialités nées de la
   pratique, règles du village (coutumier), cueillette et festin de la bauge, voyous farceurs, conseil des anciens,
   veillée du soir, amours, fusion et naissance, météo douce, voyageurs entre les deux villages, chronique.

   Fusion (décision du commanditaire) : N amoureux (2 ou 3) fusionnent tendrement et DEVIENNENT un individu fusionné
   permanent (fusion.membres = leurs ids, pelage mêlé, souvenirs et liens réunis, nom composé). Plus tard, cet individu
   donne naissance par mitose à N − 1 petits et les élève. La population reste constante : le village se renouvelle.
   Les voyageurs s'échangent un pour un avec l'autre village (s'il existe), pour les échanges de mots et de coutumes.

   RF.societe.peupler(monde, n | { nombre })    habitants de départ (appelé par RF.etat.nouveauMonde)
   RF.societe.preparer(monde, decor)            état de la société, sources, bauge (fait tout seul au premier pas)
   RF.societe.pas(dt, monde, decor)             temps, âges, projets de groupe ; RF.esprit/culture/mouvement.pas font le reste
   RF.societe.chaud(monde, decor, jours)        quelques jours simulés d'un coup (village qui s'ouvre déjà vivant)
   RF.societe.action(monde, decor, type, info)  l'enfant : 'fruit-bauge' | 'secouer' ({ source }) | 'pluie' | 'lucioles'
   RF.societe.relations(monde, c) → [{ id, nom, etiquettes: ['parent'|'petit'|'frere-soeur'|'ami'|'amour'|'copain-de-jeu'|'maitre'|'eleve'|'rival-de-jeu'], force }]
   RF.societe.etiquettes(monde, a, b) → [...]
   RF.societe.generation(monde) → génération dominante (0 = fondateurs)

   Monde (clés ajoutées ici) : monde.societe (état, statistiques), monde.meteo { type: 'beau'|'pluie'|'vent', force,
   annonce?, prochain? }, monde.lignee { id: { nom, couleurs, ne, generation, parent, fusion, devenu, origine } } (arbre),
   monde.bauge { fruits, capacite, phase: 'remplit'|'appel'|'rassemblement'|'rite'|'rebonds'|'roulade'|'adultes'|'fin',
   ecrase 0..1 (fruits écrasés), teinte '#rrggbb' (couleur de la purée) }.
   Créature : c.fusionEnCours { progres 0..1, centre, avec: [ids] } pendant la fusion (N → 1) ; c.mitose { progres, k }
   pendant la naissance (1 → 1 + k) ; c.porte { fruit, n } ; c.enduit 0..1 et c.enduitTeinte ; c.guette ; c.dans.
   Évènements (RF.emit) : bauge:fruit, bauge:pleine, festin:appel, festin:debut, festin:rebonds, festin:adultes, festin:fin,
   ecrase, fusion, fusionne, mitose, naissance, voyage:depart, voyage:arrivee, meteo, alerte, conseil, regle, gronde,
   farce, decouverte, coutume, specialite, amour, grandit, parole, chronique. */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const E = () => RF.esprit, MV = () => RF.mouvement, C = () => RF.culture;
  const JOUR = () => RF.JOUR_SECONDES || 90;
  const NOM_VILLAGE = { desert: 'le village des grès', foret: 'le village des terriers', refuge: 'le refuge' };
  const AUTRE = { desert: 'foret', foret: 'desert' };

  // ---------- chronique ----------
  // Un évènement raconté : émis sur le bus avec son texte (le carnet l'écrit dans monde.chronique) ; si personne
  // n'écoute pour ce monde (banc sans tête, village pas affiché, jours simulés d'un coup), on l'écrit nous-mêmes.
  function noter(monde, type, acteurs, texte, importance, extra) {
    const e = Object.assign({ acteurs: acteurs || [], texte, importance: importance || 1 }, extra || {});
    const direct = !RF.carnet || monde._muet || monde !== RF.monde;
    if (direct) {
      monde.chronique.push({ jour: Math.floor(monde.temps.jour), heure: Math.round(((monde.temps.heure ?? monde.temps.jour % 1)) * 100) / 100, type, acteurs: e.acteurs, texte });
      if (monde.chronique.length > 200) monde.chronique.splice(0, monde.chronique.length - 200);
    }
    if (!monde._muet && (monde === RF.monde || !RF.etat || !RF.etat.racine || !RF.etat.racine.actif)) emettre(type, e);
    return e;
  }
  function emettre(type, evt) { try { if (RF.emit) RF.emit(type, evt); } catch (e) { /* rien */ } }
  const ou = (c) => ({ x: c.x, y: c.y, z: c.z });

  // ---------- génétique et noms ----------
  function hexVers(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function versHex(r) { return '#' + r.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''); }
  function melangeCouleurs(liste, g, mut = 0) { const s = [0, 0, 0]; const w = liste.map(() => .5 + g.suivant()); const W = w.reduce((a, b) => a + b, 0); liste.forEach((h, i) => { const c = hexVers(h); for (let k = 0; k < 3; k++) s[k] += c[k] * w[i] / W; }); return versHex(s.map((v) => v + (g.suivant() - .5) * mut)); }
  function melangerProfils(profils, g, mutation) {
    const p = Object.assign({}, profils[g.entier(profils.length)]);
    for (const k of ['size', 'shape', 'length', 'density', 'softness', 'wave', 'tuft', 'gradient']) {
      const v = profils[g.entier(profils.length)][k]; if (Number.isFinite(v)) p[k] = v + (g.suivant() - .5) * mutation * .3;
    }
    for (const k of ['root', 'mid', 'tip', 'otherColor']) { const l = profils.map((q) => q[k]).filter((h) => /^#[0-9a-f]{6}$/i.test(h || '')); if (l.length) p[k] = melangeCouleurs(l, g, mutation * 40); }
    for (const k of ['pattern', 'furType', 'furOther', 'marking', 'twoTone', 'twoTexture']) p[k] = profils[g.entier(profils.length)][k];
    if (RF.etat && RF.etat.nettoyerProfil) return RF.etat.nettoyerProfil(p, p);
    return p;
  }
  function melangerTraits(liste, g, mutation) {
    const t = {};
    for (const k of Object.keys(liste[0] || {})) { const v = liste[g.entier(liste.length)][k]; t[k] = clamp((Number.isFinite(v) ? v : .5) + (g.suivant() - .5) * mutation); }
    return t;
  }
  function syllabe(nom) { const m = String(nom).replace(/-.*/, '').match(/^[^aeiouyàâéèêëîïôöûüœ]*[aeiouyàâéèêëîïôöûüœ]+[^aeiouyàâéèêëîïôöûüœ]?/i); return m ? m[0] : String(nom).slice(0, 3); }
  function nomCompose(noms) {
    try { if (RF.langue && typeof RF.langue.nomCompose === 'function' && !RF.langue._bouchon) { const n = RF.langue.nomCompose(noms); if (n) return n; } } catch (e) { /* repli */ }
    if (noms.length === 2 && noms.every((n) => !n.includes('-') && n.length <= 7)) return noms[0] + '-' + noms[1];
    const s = noms.map(syllabe);
    const t = s.map((x, i) => (i ? x.toLowerCase() : x[0].toUpperCase() + x.slice(1).toLowerCase())).join('');
    return t;
  }

  // ---------- création d'une créature (s'appuie sur RF.etat.nouvelleCreature si présent) ----------
  function creer(monde, o, g) {
    let c;
    if (RF.etat && RF.etat.nouvelleCreature) c = RF.etat.nouvelleCreature(monde, Object.assign({ alea: g }, o));
    else {
      c = { id: 'c' + (monde.prochainId = (monde.prochainId || 1) + 1), nom: o.nom || 'Mipa' + monde.prochainId, x: o.x || 0, y: 0, z: o.z || 0, lacet: 0, tangage: 0, roulis: 0, taille: 1, formes: new Float32Array(12), contacts: [], ressort: [0, 0, 0], enduit: 0, herisse: 0, brosses: [], profil: o.profil || {}, age: o.age || 0, famille: o.famille || null, parent: o.parent || null, fusion: o.fusion || null, traits: { curiosite: .5, prudence: .5, jeu: .5, sociabilite: .5, energie: .5, sensibilite: .5, loquacite: .5, voix: .5, conformite: .5, creativite: .5, tendresse: .5 }, besoins: null, humeur: { plaisir: .5, eveil: .4 }, relations: {}, specialite: null, voyou: false, dort: false };
      c.formes[0] = 1;
    }
    if (o.traits) c.traits = Object.assign(c.traits, o.traits);
    completer(monde, c);
    return c;
  }
  // En jours (1 jour = 90 s) : juvénile 42 min, adulte 85 min. Avec une fusion toutes les 3 à 4 minutes de jeu
  // (2 ou 3 amoureux → 1 ou 2 petits), un habitant sur trois environ est un petit en régime établi.
  const AGE_ADULTE = 28, AGE_ANCIEN = 85;
  function stadeDe(age) { return age < AGE_ADULTE ? 'juvenile' : age < AGE_ANCIEN ? 'adulte' : 'ancien'; }
  function tailleDe(c) {
    const croissance = c.stade === 'juvenile' ? .5 + .42 * clamp(c.age / AGE_ADULTE) : c.stade === 'ancien' ? 1.06 : .95 + .05 * clamp((c.age - AGE_ADULTE) / 10);
    // fusionné : volume conservé (taille = ∛Σ taille³ des membres, fixée à la fusion ; RF.corps.tailleFusion)
    if (c.fusion && Number.isFinite(c.fusion.taille)) return c.fusion.taille;
    const fus = c.fusion ? Math.cbrt(Math.max(2, (c.fusion.membres || []).length)) : 1;
    return croissance * fus * clamp((c.profil && c.profil.size) || 1, .72, 1.31);
  }
  // Champs de l'esprit et de la société sur une créature (réparés si absents : ancienne sauvegarde, voyageur…).
  function completer(monde, c) {
    c.besoins = Object.assign({ nourriture: .7, repos: .7, securite: .8, affection: .6, jeu: .6, curiosite: .5, estime: .5 }, c.besoins || {});
    c.humeur = Object.assign({ plaisir: .5, eveil: .4 }, c.humeur || {});
    c.traits = Object.assign({ curiosite: .5, prudence: .5, jeu: .5, sociabilite: .5, energie: .5, sensibilite: .5, loquacite: .5, voix: .5, conformite: .5, creativite: .5, tendresse: .5 }, c.traits || {});
    c.relations = c.relations || {};
    c.competences = c.competences || {};
    c.memoire = c.memoire || { episodes: [], sources: {} };
    c.memoire.sources = c.memoire.sources || {};
    c.savoirs = c.savoirs || {};
    c.rites = c.rites || {};
    if (!Number.isFinite(c.generation)) c.generation = 0;
    if (!Number.isFinite(c.age)) c.age = 0;
    c.stade = stadeDe(c.age);
    c.taille = tailleDe(c);
    if (c.fusion === undefined) c.fusion = null;
    if (c.parent === undefined) c.parent = null;
    monde.lignee = monde.lignee || {};
    if (!monde.lignee[c.id]) monde.lignee[c.id] = { nom: c.nom, couleurs: [c.profil.root, c.profil.mid, c.profil.tip], ne: Math.round((c.ne ?? monde.temps.jour) * 10) / 10, generation: c.generation, parent: c.parent, fusion: c.fusion ? c.fusion.membres.slice() : null, devenu: null };
    return c;
  }

  // ---------- peupler ----------
  const REGLES_DEPART = {
    desert: { 'ordre-bauge': 'anciens-dabord', 'qui-cueille': 'tous' },
    foret: { 'ordre-bauge': 'par-famille', 'qui-cueille': 'tous' },
  };
  function coutumes(village) {
    const r = REGLES_DEPART[village] || REGLES_DEPART.foret;
    const q = (id, cle, valeur, force) => ({ id, genre: 'regle', cle, valeur, force, histoire: [{ jour: 1, generation: 0, valeur, texte: texteRegle(cle, valeur) }] });
    const l = [q('r1', 'ordre-bauge', r['ordre-bauge'], .7), q('r2', 'petits-dabord', true, .9), q('r3', 'nuit-calme', true, .6), q('r4', 'salut', true, .5), q('r5', 'qui-cueille', r['qui-cueille'], .5)];
    for (const cle of ['ouverture-festin', 'salut-du-soir', 'naissance']) {
      const v = C() ? C().PROTO[cle].map((p) => Object.assign({}, p)) : [];
      l.push({ id: 'rite-' + cle, genre: 'rite', cle, nom: C() ? C().NOMS_RITES[cle] : cle, valeur: v, force: .7, histoire: [{ jour: 1, generation: 0, valeur: v, texte: 'Génération 1 : ' + (C() ? C().decrire(v) : '') + '.' }] });
    }
    return l;
  }
  const ORDRES = {
    'anciens-dabord': 'les anciens passent d\u2019abord à la bauge', 'par-famille': 'les familles passent à la bauge à tour de rôle',
    'apport': 'ceux qui ont rapporté le plus de fruits passent d\u2019abord', 'couples': 'les amoureux passent ensemble à la bauge',
    'petits-adultes': 'les plus jeunes des grands passent d\u2019abord', 'tous-ensemble': 'tout le monde plonge ensemble après le rite',
  };
  function texteRegle(cle, v) {
    if (cle === 'ordre-bauge') return 'Au festin, ' + (ORDRES[v] || v) + '.';
    if (cle === 'petits-dabord') return v ? 'Les petits écrasent les fruits en premier.' : 'Les petits attendent avec les grands.';
    if (cle === 'nuit-calme') return v ? 'La nuit, on reste au nid sans faire de bruit.' : 'La nuit, on peut jouer doucement.';
    if (cle === 'salut') return v ? 'Quand on se croise, on se salue.' : 'On ne se salue plus en se croisant.';
    if (cle === 'qui-cueille') return v === 'les-cueilleurs' ? 'Ce sont surtout les cueilleurs qui rapportent les fruits.' : 'Tout le monde aide à rapporter les fruits.';
    return cle + ' : ' + v;
  }

  function peupler(monde, opts) {
    const n = clamp(typeof opts === 'number' ? opts : (opts && opts.nombre) || 24, 6, 80) | 0;
    const g = RF.PCG ? RF.PCG((monde.graine || 1) * 31 + 11) : null;
    if (!g) return;
    monde.creatures = []; monde.familles = [];
    monde.coutumes = coutumes(monde.village);
    monde.lignee = {};
    let fam = 0;
    const ancetres = (k) => Array.from({ length: k }, (_, i) => 'ancetre-' + fam + '-' + i);
    while (monde.creatures.length < n) {
      const reste = n - monde.creatures.length;
      const idF = 'f' + ++fam;
      const famille = { id: idF, cellule: fam - 1, membres: [] };
      monde.familles.push(famille);
      const ajouter = (c) => { monde.creatures.push(c); famille.membres.push(c.id); return c; };
      if (reste >= 2 && g.suivant() < .78) {
        // une famille : un fusionné (fondateur, génération 0) et ses petits ou grands enfants (génération 1)
        const parent = ajouter(creer(monde, { famille: idF, fusion: { membres: ancetres(2 + (g.suivant() < .15 ? 1 : 0)) }, age: 25 + g.suivant() * 45 }, g));
        parent.generation = 0;
        const k = Math.min(reste - 1, 1 + g.entier(3));
        for (let i = 0; i < k; i++) {
          const p = ajouter(creer(monde, { famille: idF, parent: parent.id, age: g.suivant() < .6 ? g.suivant() * AGE_ADULTE * .8 : AGE_ADULTE + g.suivant() * 14 }, g));
          p.generation = 1; p.taille = tailleDe(p); p.portee = idF;
          E().renforcer(p, parent, 'fam', .8); E().renforcer(p, parent, 'ami', .5); E().renforcer(p, parent, 'conf', .6);
          monde.lignee[p.id].parent = parent.id; monde.lignee[p.id].generation = 1;
        }
        for (const a of famille.membres) for (const b of famille.membres) if (a !== b) { const ca = monde.creatures.find((c) => c.id === a), cb = monde.creatures.find((c) => c.id === b); E().lien(ca, cb).fam = Math.max(E().lien(ca, cb).fam, .7); }
      } else {
        ajouter(creer(monde, { famille: idF, age: AGE_ADULTE + g.suivant() * 40 }, g));
      }
    }
    // voyous : quelques jeunes adultes peu conformes ; amitiés et premiers amours
    const adultes = monde.creatures.filter((c) => c.stade !== 'juvenile');
    for (const c of monde.creatures) {
      if (c.stade === 'adulte' && c.age < AGE_ADULTE + 10 && g.suivant() < .3) c.traits.conformite = clamp(c.traits.conformite * .4);
      c.voyou = c.stade === 'adulte' && c.age < AGE_ADULTE + 12 && c.traits.conformite < .3;
      const k = 2 + g.entier(3);
      for (let i = 0; i < k; i++) { const o = g.choisir(monde.creatures); if (o !== c) E().renforcer(c, o, 'ami', .2 + g.suivant() * .4, .8); }
    }
    for (let i = 0; i < Math.max(1, Math.floor(adultes.length / 5)); i++) {
      const a = g.choisir(adultes), b = g.choisir(adultes);
      if (a !== b && E().peutAimer(a, b)) { E().renforcer(a, b, 'ami', .6); E().renforcer(a, b, 'amour', .35 + g.suivant() * .2, 1); }
    }
    // connaissances de départ : les adultes connaissent quelques arbres (fixé au premier pas, quand le décor est là)
    for (const c of monde.creatures) c._connaitArbres = c.stade !== 'juvenile';
    monde.bauge = Object.assign(monde.bauge || {}, { fruits: Math.round(n * .25), phase: 'remplit', ecrase: 0 });
    noter(monde, 'debut', [], 'Bienvenue dans ' + (NOM_VILLAGE[monde.village] || 'le village') + ' : ' + n + ' habitants, ' + monde.familles.length + ' familles.', 2);
  }

  // ---------- état de la société ----------
  function preparer(monde, decor) {
    if (!monde.societe) {
      monde.societe = {
        alea: null, sources: {}, agres: {}, cellules: {}, apport: {}, festin: null, veillee: null, conseil: null, projets: [], mitoses: [], reconciliations: [],
        cueilleurs: 0, enRoute: 0, guetteurs: 0, nFestins: 0, dernierFestin: monde.temps.t, dernierConseil: -1e9, derniereFusion: monde.temps.t, derniereVeillee: -1,
        prochainVoyage: monde.temps.t + JOUR() * 8, meteoProchaine: monde.temps.t + JOUR() * 1.5, joursSec: 0, dernierePluie: Number.isFinite(monde.temps.vie) ? monde.temps.vie : monde.temps.jour,
        stats: { paroles: {}, festins: [], alertes: [], fusions: 0, naissances: 0, voyages: 0, infractions: 0, conseils: 0, changementsRegle: 0, rites: 0, decouvertes: 0, apprentissages: 0, festinArrivees: [] },
      };
    }
    const S = monde.societe;
    S.cueilleurs = 0; S.enRoute = 0; S.guetteurs = 0;
    for (const c of monde.creatures) { completer(monde, c); c._a = null; c._p = null; }
    if (!monde.meteo) monde.meteo = { type: 'beau', force: 0 };
    if (!monde.lignee) monde.lignee = {};
    // si la société n'a pas peuplé ce monde (ancien ou bouchon), on met les règles et rites qu'il faut
    if (!(monde.coutumes || []).some((q) => q.genre === 'rite' && Array.isArray(q.valeur) && typeof q.valeur[0] === 'object')) {
      const nouv = coutumes(monde.village);
      monde.coutumes = (monde.coutumes || []).filter((q) => q.genre === 'regle').concat(nouv.filter((q) => q.genre === 'rite' || !(monde.coutumes || []).some((x) => x.cle === q.cle)));
    }
    if (decor) {
      const sources = E().sourcesFruit(decor);
      const cap = capacite(monde, decor);
      monde.bauge = Object.assign({ fruits: 0, capacite: cap, phase: 'remplit', ecrase: 0 }, monde.bauge || {});
      monde.bauge.capacite = cap;
      if (!monde.bauge.phase || S.festin == null) monde.bauge.phase = 'remplit';
      for (const s of sources) if (!S.sources[s.id]) S.sources[s.id] = { fruits: 2 + Math.floor(E().alea(monde).suivant() * 2), max: Math.ceil(cap / Math.max(1, sources.length)) + 2 };
      for (const c of monde.creatures) if (c._connaitArbres) { for (const s of sources) if (E().alea(monde).suivant() < .7) c.memoire.sources[s.id] = .6; delete c._connaitArbres; }
      try { if (decor.bauge && decor.bauge.remplir) decor.bauge.remplir(clamp(monde.bauge.fruits / monde.bauge.capacite)); } catch (e) { /* rien */ }
      S._decorOk = decor;
    }
  }
  // Le festin se fait de jour (il dure une minute) : une bauge remplie le soir attend le matin.
  function festinPossible(monde) { const h = E().moment(monde).h; return h > .2 && h < .5; }   // fini avant le soir
  // Fruits qu'il faut pour remplir la bauge : selon le nombre de grands qui cueillent et l'éloignement des arbres
  // (un grand village aux arbres lointains se contente d'une bauge plus petite : le festin garde son rythme).
  function capacite(monde, decor) {
    const grands = monde.creatures.filter((c) => !c._absent && c.stade !== 'juvenile').length;
    let k = 1;
    decor = decor || (monde.societe && monde.societe._decorOk);
    if (decor && decor.bauge) {
      const b = MV().P3(decor.bauge.centre), l = E().sourcesFruit(decor).map((s) => D(b, MV().P3((s.cueillette && s.cueillette[0]) || s.pos)));
      if (l.length) { const moy = l.reduce((a, x) => a + x, 0) / l.length; k = clamp(9 / Math.max(6, moy), .4, 1.2); }
    }
    return clamp(Math.round((grands * .55 + 2) * k), 6, 28);
  }

  // ---------- temps ----------
  function avancerTemps(monde, dt) {
    const T = monde.temps || (monde.temps = { t: 0, jour: 1, heure: .3, vitesse: 1 });
    const S = monde.societe;
    // si personne d'autre n'a avancé l'horloge depuis le dernier pas, c'est nous qui l'avançons
    if (S._tVu === undefined || T.t === S._tVu) {
      T.t = (T.t || 0) + dt;
      RF.avancerTemps(T, dt);
    }
    S._tVu = T.t;
  }

  // ---------- âges, stades, voyous, spécialités ----------
  const SPECIALITES = { cueillir: 'cueilleur', guetter: 'guetteur', creuser: 'creuseur', soigner: 'soigneur', conter: 'conteur', eclairer: 'eclaireur', enseigner: 'passeur', danser: 'danseur' };
  const TXT_SPEC = {
    cueilleur: (n) => n + ' rapporte tant de fruits que tout le village compte sur ses cueillettes.',
    guetteur: (n) => n + ' guette maintenant le ciel pour tout le village.',
    creuseur: (n) => n + ' creuse les nids du village mieux que personne.',
    soigneur: (n) => n + ' console et chouchoute tout le monde : quand ça ne va pas, on vient vers ' + n + '.',
    conteur: (n) => n + ' raconte maintenant les histoires du soir.',
    eclaireur: (n) => n + ' connaît tous les coins du village et trouve les nouveaux arbres.',
    passeur: (n) => n + ' montre aux petits tout ce qu\u2019il faut savoir.',
    danseur: (n) => n + ' mène maintenant les rites du village.',
  };
  function vieillir(monde, dt) {
    const j = dt / JOUR();
    for (const c of monde.creatures) {
      if (c._absent) continue;
      c.age += j;
      const s = stadeDe(c.age);
      if (s !== c.stade) {
        c.stade = s;
        if (s === 'adulte') noter(monde, 'grandit', [c.id], c.nom + ' a grandi et rejoint les adultes du village.', 1, { stade: s, lieu: ou(c) });
        if (s === 'ancien') noter(monde, 'grandit', [c.id], c.nom + ' rejoint les anciens du village : son poil s\u2019éclaircit.', 1, { stade: s, lieu: ou(c) });
      }
      c.taille = tailleDe(c);
      // voyous : de jeunes adultes peu conformes ; on se range en grandissant, avec de l'affection et un mentor
      const v = c.stade === 'adulte' && c.age < AGE_ADULTE + 12 && c.traits.conformite < .3;
      if (v !== !!c.voyou) {
        c.voyou = v;
        if (!v && c.stade !== 'juvenile') noter(monde, 'range', [c.id], c.nom + ' ne fait presque plus de farces : ' + c.nom + ' aide maintenant le village.', 1);
      }
      if (c.voyou) c.traits.conformite = clamp(c.traits.conformite + j * .004 * (c.besoins.affection > .6 ? 2 : 1));
    }
  }
  function specialiser(monde) {
    for (const c of monde.creatures) {
      if (c._absent || c.stade === 'juvenile') continue;
      const l = Object.entries(c.competences || {}).sort((a, b) => b[1] - a[1]);
      const [k, v] = l[0] || [null, 0];
      const second = l[1] ? l[1][1] : 0;
      const spec = k && v > .3 && v > second + .05 ? SPECIALITES[k] : (c.specialite && (c.competences[Object.keys(SPECIALITES).find((x) => SPECIALITES[x] === c.specialite)] || 0) > .2 ? c.specialite : null);
      if (spec !== c.specialite) {
        c.specialite = spec;
        if (spec) noter(monde, 'specialite', [c.id], TXT_SPEC[spec](c.nom), 1, { specialite: spec, lieu: ou(c) });
      }
    }
  }

  // ---------- la bauge ----------
  function deposer(monde, decor, c, n, fruit) {
    const b = monde.bauge, S = monde.societe;
    if (!n) return;
    b.fruits = Math.min(b.capacite + 4, b.fruits + n);
    if (c) S.apport[c.id] = (S.apport[c.id] || 0) + n;
    if (fruit && E().FRUITS[fruit]) b.teinte = b.teinte ? melangeCouleurs([b.teinte, b.teinte, E().FRUITS[fruit]], E().alea(monde)) : E().FRUITS[fruit];
    try { if (decor && decor.bauge && decor.bauge.remplir) decor.bauge.remplir(clamp(b.fruits / b.capacite)); } catch (e) { /* rien */ }
    emettre('bauge:fruit', { acteurs: c ? [c.id] : [], fruits: b.fruits, capacite: b.capacite, fruit, lieu: decor && decor.bauge ? decor.bauge.centre : null });
    if (b.fruits >= b.capacite && !S.festin && festinPossible(monde)) commencerFestin(monde, decor, c);
  }
  function regenerer(monde, decor, dt) {
    const S = monde.societe, sources = E().sourcesFruit(decor);
    if (!sources.length) return;
    // les fruits mûrissent jour et nuit : de quoi remplir la bauge en deux minutes environ
    const parSec = monde.bauge.capacite / (JOUR() * .85) / sources.length;
    for (const s of sources) { const st = S.sources[s.id] || (S.sources[s.id] = { fruits: 1, max: 6 }); st.max = Math.max(st.max, Math.ceil(monde.bauge.capacite / sources.length) + 2); st.fruits = Math.min(st.max, st.fruits + parSec * dt); }
  }

  // ---------- projets : outils ----------
  function guider(c, type, S) { if (E().A[c._a && c._a.type] && E().A[c._a.type].fin) { try { E().A[c._a.type].fin(c, { monde: S._monde, decor: S._decor, S, g: E().alea(S._monde), m: E().moment(S._monde) }, c._a); } catch (e) { /* rien */ } } c._a = null; c._p = { type }; c.etat = type; c.dort = false; c._blotti = false; }
  function liberer(c, type) { if (type && c._p && ![].concat(type).includes(c._p.type)) return; c._p = null; c._formeP = null; c._blotti = false; c._fp = null; if (MV()) MV().arreter(c); c.etat = 'errer'; }
  const centreBauge = (decor) => (decor && decor.bauge ? MV().P3(decor.bauge.centre) : { x: 0, y: 0, z: 0 });
  const rayonBauge = (decor) => (decor && decor.bauge && decor.bauge.rayon) || 1.5;

  function meneurRite(liste, monde) {
    let best = null, bs = -1;
    for (const c of liste) {
      if (c.stade === 'juvenile' || c.voyou) continue;
      let resp = 0, n = 0; for (const o of liste) { if (o !== c && o.relations && o.relations[c.id]) { resp += o.relations[c.id].resp; n++; } }
      const s = (c.competences.danser || 0) * 2 + (c.specialite === 'danseur' ? 1 : 0) + (n ? resp / n : 0) + (c.stade === 'ancien' ? .3 : 0) + E().alea(monde).suivant() * .3;
      if (s > bs) { bs = s; best = c; }
    }
    return best || liste.find((c) => c.stade !== 'juvenile') || liste[0];
  }

  // ---------- le festin ----------
  function commencerFestin(monde, decor, declencheur) {
    const S = monde.societe;
    const vivants = monde.creatures.filter((c) => !c._absent && !c.mitose && !c.fusionEnCours);
    // qui lance l'appel : le conteur, sinon un ancien éveillé, sinon celui qui a rempli la bauge
    const appelant = vivants.find((c) => c.specialite === 'conteur' && !c.dort) || vivants.filter((c) => c.stade === 'ancien' && !c.dort).sort((a, b) => D(a, centreBauge(decor)) - D(b, centreBauge(decor)))[0] || declencheur || vivants[0];
    S.festin = { phase: 'appel', t: 0, participants: [], appelant: appelant ? appelant.id : null, relais: 0, infractions: [], groupes: [], g: 0, debut: monde.temps.t, entendus: {} };
    monde.bauge.phase = 'appel';
    noter(monde, 'bauge:pleine', appelant ? [appelant.id] : [], 'La bauge est pleine ! ' + (appelant ? appelant.nom + ' appelle' : 'On appelle') + ' tout le village au festin.', 2, { lieu: centreBauge(decor) });
    if (appelant) {
      rejoindre(monde, decor, appelant, 'festin', 'appel');
      E().parler(monde, decor, appelant, 'appeler-festin', { lieu: centreBauge(decor), intensite: 1 });
      emettre('festin:appel', { acteurs: [appelant.id], lieu: centreBauge(decor) });
    }
  }
  function rejoindre(monde, decor, c, type, comment) {
    const S = monde.societe;
    if (c._absent || c.mitose || c.fusionEnCours) return false;
    if ((type === 'festin' || !type) && S.festin && ['appel', 'rassemblement'].includes(S.festin.phase)) {
      const F = S.festin;
      if (F.participants.includes(c.id)) return false;
      if (c._p && !['toilette', 'lecon'].includes(c._p.type)) return false;   // déjà pris par un autre moment de groupe
      guider(c, 'festin', S);
      F.participants.push(c.id);
      c._fp = { comment, t0: monde.temps.t, arrive: false };
      const juv = c.stade === 'juvenile';
      const cb = centreBauge(decor), rb = rayonBauge(decor);
      const k = F.participants.length;
      const ang = k * 2.399963;   // angle d'or : places bien réparties
      const r = rb + (juv && regle(monde, 'petits-dabord') ? .55 : 1.3 + (k % 3) * .55);
      c._fp.place = { x: cb.x + Math.cos(ang) * r, z: cb.z + Math.sin(ang) * r * .8 };
      MV().aller(c, c._fp.place, { proche: .3, vitesse: 1.15 }, decor);
      // relais : un adulte qui a compris et qui est loin du premier appel le répète plus loin
      if (comment === 'mot' && c.stade !== 'juvenile' && F.relais < 3 && D(c, cb) > 12 && E().alea(monde).suivant() < .5) { F.relais++; E().parler(monde, decor, c, 'appeler-festin', { lieu: cb, intensite: .9 }); }
      return true;
    }
    const V = S.veillee || S.conseil;
    if (!type && V && V.phase === 'rassemblement' && !V.participants.includes(c.id) && (V === S.veillee || c.stade === 'ancien')) {
      guider(c, V === S.veillee ? 'veillee' : 'conseil', S);
      V.participants.push(c.id);
      MV().aller(c, { x: V.centre.x + (E().alea(monde).suivant() - .5) * 3, z: V.centre.z + (E().alea(monde).suivant() - .5) * 2 }, { proche: .6 }, decor);
      return true;
    }
    return false;
  }
  function regle(monde, cle) { const q = (monde.coutumes || []).find((x) => x.genre === 'regle' && x.cle === cle); return q ? q.valeur : null; }
  function regleObj(monde, cle) { return (monde.coutumes || []).find((x) => x.genre === 'regle' && x.cle === cle) || null; }

  // L'ordre de passage des adultes, selon la règle du village.
  function groupesAdultes(monde, adultes) {
    const ordre = regle(monde, 'ordre-bauge');
    const S = monde.societe;
    const taille = Math.max(3, Math.ceil(adultes.length / 3));
    const coupe = (l) => { const g = []; for (let i = 0; i < l.length; i += taille) g.push(l.slice(i, i + taille)); return g; };
    switch (ordre) {
      case 'anciens-dabord': return coupe(adultes.slice().sort((a, b) => b.age - a.age));
      case 'apport': return coupe(adultes.slice().sort((a, b) => (S.apport[b.id] || 0) - (S.apport[a.id] || 0)));
      case 'petits-adultes': return coupe(adultes.slice().sort((a, b) => a.age - b.age));
      case 'tous-ensemble': return [adultes.slice()];
      case 'couples': {
        const pris = new Set(), g = [];
        for (const a of adultes) {
          if (pris.has(a.id)) continue;
          let b = null, bs = .35;
          for (const o of adultes) if (o !== a && !pris.has(o.id) && E().lien(a, o).amour > bs) { bs = E().lien(a, o).amour; b = o; }
          pris.add(a.id); if (b) { pris.add(b.id); g.push([a, b]); }
        }
        const seuls = adultes.filter((a) => !g.some((x) => x.includes(a)));
        const out = []; let cur = [];
        for (const p of g) { cur.push(...p); if (cur.length >= taille) { out.push(cur); cur = []; } }
        for (const s of seuls) { cur.push(s); if (cur.length >= taille) { out.push(cur); cur = []; } }
        if (cur.length) out.push(cur);
        return out;
      }
      case 'par-famille': default: {
        const fams = new Map();
        for (const a of adultes) { const k = a.famille || a.id; if (!fams.has(k)) fams.set(k, []); fams.get(k).push(a); }
        const l = Array.from(fams.values());
        const rot = S.nFestins % Math.max(1, l.length);
        const tour = l.slice(rot).concat(l.slice(0, rot));
        const out = []; let cur = [];
        for (const f of tour) { cur.push(...f); if (cur.length >= taille) { out.push(cur); cur = []; } }
        if (cur.length) out.push(cur);
        return out;
      }
    }
  }

  function pasFestin(monde, decor, dt) {
    const S = monde.societe, F = S.festin; if (!F) return;
    F.t += dt;
    const cb = centreBauge(decor), rb = rayonBauge(decor);
    F.participants = F.participants.filter((id) => { const c = E().trouver(monde, id); return c && !c._absent && c._p && c._p.type === 'festin' && c._fp; });
    const parts = F.participants.map((id) => E().trouver(monde, id));
    const g = E().alea(monde);
    const b = monde.bauge;
    b.phase = F.phase;
    // arrivées
    for (const c of parts) if (c._fp && !c._fp.arrive && (MV().arrive(c) || D(c, c._fp.place) < .5)) {
      c._fp.arrive = true; MV().tenir(c, { x: c.x, y: c.y, z: c.z }, Math.atan2(-(cb.z - c.z), cb.x - c.x));
      S.stats.festinArrivees.push({ comment: c._fp.comment, duree: Math.round((monde.temps.t - c._fp.t0) * 10) / 10, distance: 0 });
      if (S.stats.festinArrivees.length > 2000) S.stats.festinArrivees.shift();
    }
    if (F.phase === 'appel' || F.phase === 'rassemblement') {
      if (F.phase === 'appel' && F.t > 3) F.phase = 'rassemblement';
      // ceux qui n'ont pas compris finissent par suivre à vue, quand beaucoup de monde passe près d'eux
      if ((F._vue = (F._vue || 0) - dt) <= 0) {
        F._vue = 1;
        for (const c of monde.creatures) {
          if (c._absent || c._p || c.dort || c.mitose || c.fusionEnCours) continue;
          let n = 0; for (const o of parts) if (!o._fp.arrive && D(o, c) < 5) n++;
          if (n >= 2 && g.suivant() < .25) rejoindre(monde, decor, c, 'festin', 'vue');
        }
      }
      const eveilles = monde.creatures.filter((c) => !c._absent && !c.mitose && !c.fusionEnCours && !(c._p && ['fusion', 'mitose', 'voyage'].includes(c._p.type))).length;
      const arrives = parts.filter((c) => c._fp.arrive).length;
      if (F.t > 13 || (F.t > 6 && arrives >= parts.length * .85 && parts.length >= eveilles * .75) || (F.t > 9 && arrives >= parts.length * .7)) {
        // les retardataires prennent leur place directement ; le rite commence
        F.phase = 'rite'; F.t = 0;
        const meneur = meneurRite(parts, monde);
        F.rite = C().rite(monde, decor, 'ouverture-festin', meneur, parts, cb);
        F.meneur = meneur.id;
        emettre('festin:debut', { acteurs: parts.map((c) => c.id), meneur: meneur.id, lieu: cb, fort: true });
      }
      return;
    }
    if (F.phase === 'rite') {
      if (F.rite.pas(dt)) {
        F.phase = 'rebonds'; F.t = 0;
        const petitsDabord = regle(monde, 'petits-dabord') !== false;
        F.juveniles = parts.filter((c) => c.stade === 'juvenile' && petitsDabord).map((c) => c.id);
        const adultes = parts.filter((c) => !(c.stade === 'juvenile' && petitsDabord));
        F.groupes = groupesAdultes(monde, adultes).map((l) => l.map((c) => c.id));
        F.ordre = regle(monde, 'ordre-bauge');
        if (!F.juveniles.length) { F.phase = 'adultes'; F.t = 0; F.g = 0; }
        for (const c of parts) { c._formeP = null; c._fp.go = null; const p = c._fp.place; MV().tenir(c, { x: p.x, y: MV().sol(decor, p.x, p.z), z: p.z }, Math.atan2(-(cb.z - p.z), cb.x - p.x)); }
        // le meneur ouvre le festin en mots : les petits qui comprennent sautent tout de suite, les autres suivent à vue
        const m = E().trouver(monde, F.meneur);
        if (m && F.juveniles.length) E().parler(monde, decor, m, 'ouvrir-festin', { intensite: .9 });
        emettre('festin:rebonds', { acteurs: F.juveniles, lieu: cb });
      }
      return;
    }
    const dansLaBauge = (c, k) => { const a = (k * 2.4 + (c._bp || 0)) % 6.283, r = rb * .55 * Math.sqrt(((k * 0.618) % 1) + .1); return { x: cb.x + Math.cos(a) * r, y: cb.y, z: cb.z + Math.sin(a) * r * .8 }; };
    if (F.phase === 'rebonds' || F.phase === 'roulade') {
      const juv = F.juveniles.map((id) => E().trouver(monde, id)).filter(Boolean);
      juv.forEach((c, k) => {
        const p = dansLaBauge(c, k);
        if (!c._fp || !c._p || c._p.type !== 'festin') return;
        if (!c._fp.go && F.t > 2.2 + (k % 5) * .35) partir(monde, c, 'vue');
        if (!c._fp.go) return;
        if (F.phase === 'rebonds') {
          MV().tenir(c, p);
          if (!MV().enVol(c) && g.suivant() < dt * 1.6) { MV().arreter(c); MV().sauter(c, .45 + c.traits.energie * .35, { x: p.x + (g.suivant() - .5) * .5, z: p.z + (g.suivant() - .5) * .4 }); }
          if (c._atterri) {
            b.ecrase = clamp((b.ecrase || 0) + .045 * c._atterri * 3); emettre('ecrase', { acteurs: [c.id], lieu: ou(c), force: c._atterri });
            E().sonner(monde, 'choc', 'ecrase', c.x, c.z, c._atterri, c.taille);
            try { if (decor.bauge && decor.bauge.eclabousser) decor.bauge.eclabousser(c.x, c.z, c._atterri); } catch (e) { /* rien */ }
            c._atterri = 0;
          }
          c._formeP = { boule: .5, etoile: .3 };
        } else {
          c._bp = (c._bp || 0) + dt * .8;
          MV().tenir(c, p, c.lacet + dt * 4);
          c._formeP = { galette: .45, tortillon: .4 }; c._frotte = 1;
          c.roulis = Math.sin(F.t * 5 + k) * .5;
          c.enduit = Math.min(1, (c.enduit || 0) + dt * .22); c.enduitTeinte = b.teinte || '#a0402e';
        }
      });
      try { if (decor.bauge && decor.bauge.ecraser) decor.bauge.ecraser(b.ecrase || 0); } catch (e) { /* rien */ }
      if (F.phase === 'rebonds' && (F.t > 12 || (b.ecrase || 0) >= 1)) { b.ecrase = 1; F.phase = 'roulade'; F.t = 0; for (const c of juv) if (!c._fp.go) partir(monde, c, 'vue'); }
      else if (F.phase === 'roulade' && F.t > 4.5) {
        for (const c of juv) { c.enduit = 1; c.besoins.nourriture = 1; c.humeur.plaisir = clamp(c.humeur.plaisir + .2); c._formeP = null; const p = c._fp.place; MV().tenir(c, { x: p.x, y: MV().sol(decor, p.x, p.z), z: p.z }); }
        F.phase = 'adultes'; F.t = 0; F.g = 0;
        emettre('festin:adultes', { acteurs: F.groupes.flat(), ordre: F.ordre, lieu: cb });
      }
      return;
    }
    if (F.phase === 'adultes') {
      if (!b.ecrase) b.ecrase = 1;
      const groupe = (F.groupes[F.g] || []).map((id) => E().trouver(monde, id)).filter(Boolean);
      // voyous : passer avant son tour (une fois par festin, s'ils n'ont pas encore mangé)
      if (F.t > .5 && F.t < 1.5 && !F._resquille) {
        F._resquille = true;
        for (let k = F.g + 1; k < F.groupes.length; k++) for (const id of F.groupes[k]) {
          const v = E().trouver(monde, id);
          if (v && v.voyou && !v._resquille && g.suivant() < .45) { v._resquille = true; F.groupes[k] = F.groupes[k].filter((x) => x !== id); F.groupes[F.g].push(id); resquiller(monde, decor, v, parts, F); }
        }
      }
      // à chaque groupe, le meneur dit « à ton tour » : ceux du groupe qui comprennent y vont, les autres suivent à vue
      if (!F._tour) { F._tour = true; const m = E().trouver(monde, F.meneur) || groupe[0]; if (m && groupe.length) E().parler(monde, decor, m, 'tour-festin', { cible: groupe[0] === m ? groupe[1] || m : groupe[0], intensite: .7 }); }
      groupe.forEach((c, k) => {
        if (c._renvoye || !c._p || c._p.type !== 'festin') return;
        if (!c._fp) c._fp = { place: ou(c) };
        if (!c._fp.go && F.t > 2 + (k % 4) * .3) partir(monde, c, c._resquille ? 'resquille' : 'vue');
        if (!c._fp.go) return;
        const p = dansLaBauge(c, k);
        c._bp = (c._bp || 0) + dt * .6;
        MV().tenir(c, p, c.lacet + dt * 3);
        c._formeP = { galette: .4, tortillon: .3 }; c._frotte = 1;
        c.roulis = Math.sin(F.t * 4 + k) * .4;
        c.enduit = Math.min(1, (c.enduit || 0) + dt * .25); c.enduitTeinte = b.teinte || '#a0402e';
      });
      if (F.t > 4.8) {
        for (const c of groupe) { if (c._renvoye) continue; c.enduit = 1; c.besoins.nourriture = 1; c.besoins.estime = clamp(c.besoins.estime + .05); c._formeP = null; const p = c._fp ? c._fp.place : ou(c); MV().tenir(c, { x: p.x, y: MV().sol(decor, p.x, p.z), z: p.z }); }
        F.g++; F.t = 0; F._resquille = false; F._tour = false;
        if (F.g >= F.groupes.length) { F.phase = 'fin'; F.t = 0; }
      }
      return;
    }
    if (F.phase === 'fin') {
      for (const c of parts) { c._blotti = true; c._formeP = { galette: .3, coeur: .2 }; }
      if (!F._chant && F.meneur) { F._chant = true; const m = E().trouver(monde, F.meneur); if (m) E().parler(monde, decor, m, 'chanter', { objet: 'nous', intensite: .6 }); }
      if (F.t > 4) terminerFestin(monde, decor, parts);
    }
  }
  // Un signal du festin compris en mots (« les petits, à vous », « à ton tour ») : on y va tout de suite.
  function partir(monde, c, comment) {
    const S = monde.societe, F = S.festin;
    if (!c._fp || c._fp.go) return;
    c._fp.go = comment; c._fp.tgo = monde.temps.t;
    const st = S.stats.signaux || (S.stats.signaux = {});
    const k = (c.stade === 'juvenile' ? 'petits-' : 'grands-') + comment;
    const e = st[k] || (st[k] = { n: 0, attente: 0 });
    e.n++; e.attente += F ? F.t : 0;
  }
  function signal(monde, c, sens) {
    const F = monde.societe && monde.societe.festin;
    if (!F || !c._fp || !F.participants.includes(c.id)) return;
    if (sens === 'ouvrir-festin' && F.phase === 'rebonds' && (F.juveniles || []).includes(c.id)) partir(monde, c, 'mot');
    if (sens === 'tour-festin' && F.phase === 'adultes' && (F.groupes[F.g] || []).includes(c.id)) partir(monde, c, 'mot');
  }
  function resquiller(monde, decor, v, parts, F) {
    const S = monde.societe;
    F.infractions.push(v.id); S.stats.infractions++;
    // un ancien (ou un adulte très conforme) le voit et dit la règle
    const gardien = parts.filter((c) => c !== v && c.stade !== 'juvenile' && !c.voyou && c.traits.conformite > .45).sort((a, b) => (b.stade === 'ancien') - (a.stade === 'ancien') || b.traits.conformite - a.traits.conformite)[0];
    if (gardien) {
      gardien._formeP = { colonne: .9 };
      E().parler(monde, decor, gardien, 'gronder', { cible: v, objet: 'ordre-bauge', intensite: .8 });
      v._grondePar = gardien.id;
      noter(monde, 'gronde', [v.id, gardien.id], v.nom + ' passe avant son tour dans la bauge. ' + gardien.nom + ' se dresse et lui rappelle la règle.', 1, { lieu: ou(v) });
      S.reconciliations.push({ a: gardien.id, b: v.id, quand: monde.temps.t + 25 });
      // s'il n'a pas compris le mot, le langage du corps suffit au bout d'un moment
      v._renvoiA = monde.temps.t + 2.5;
    }
  }
  // Le voyou grondé (qui a compris) se fait galette et retourne en fin de file.
  function gronde(monde, decor, v, par) {
    const S = monde.societe, F = S.festin;
    S.stats.grondesCompris = (S.stats.grondesCompris || 0) + 1;
    if (F && F.phase === 'adultes') renvoyer(monde, decor, v, F);
    else if (v._p == null && (v.etat === 'jouer' || v.etat === 'farce' || v.etat === 'inviter')) { E().changer(v, { monde, decor, S, g: E().alea(monde), m: E().moment(monde) }, 'dormir'); }
  }
  function renvoyer(monde, decor, v, F) {
    if (v._renvoye) return;
    v._renvoye = true; v._renvoiA = 0;
    for (const l of F.groupes) { const i = l.indexOf(v.id); if (i >= 0) l.splice(i, 1); }
    if (!F.groupes.length) F.groupes.push([]);
    F.groupes[F.groupes.length - 1].push(v.id);
    v._formeP = { galette: .9 };
    const p = v._fp ? v._fp.place : ou(v);
    MV().tenir(v, { x: p.x, y: MV().sol(decor, p.x, p.z), z: p.z });
    setTimeout0(v);
  }
  function setTimeout0(v) { v._renvoyeFin = 4; }
  function terminerFestin(monde, decor, parts) {
    const S = monde.societe, F = S.festin, b = monde.bauge;
    const duree = monde.temps.t - F.debut;
    S.stats.festins.push({ jour: Math.round(monde.temps.jour * 10) / 10, t: Math.round(monde.temps.t), intervalle: Math.round(monde.temps.t - S.dernierFestin), duree: Math.round(duree), participants: parts.length, population: monde.creatures.length, ordre: F.ordre, infractions: F.infractions.length, joie: F.rite && F.rite.joie });
    S.dernierFestin = monde.temps.t; S.nFestins++;
    for (const c of parts) { liberer(c, 'festin'); c._resquille = false; c._renvoye = false; c._grondePar = null; c._bp = 0; }
    b.fruits = 0; b.phase = 'remplit'; b.ecrase = 0; b.teinte = null;
    S.apport = {};
    try { if (decor.bauge && decor.bauge.remplir) decor.bauge.remplir(0); if (decor.bauge && decor.bauge.ecraser) decor.bauge.ecraser(0); } catch (e) { /* rien */ }
    noter(monde, 'festin:fin', parts.map((c) => c.id).slice(0, 6), 'Festin terminé : ' + parts.length + ' créatures ont mangé, ' + (ORDRES[F.ordre] || '').replace(/ à la bauge/, '') + '. Tout le monde brille de purée de fruits.', 1, { lieu: centreBauge(decor), tous: parts.map((c) => c.id) });
    S.festin = null;
    // conseil des anciens si la règle a été souvent contournée (ou de temps en temps)
    if ((F.infractions.length >= 2 || E().alea(monde).suivant() < .12) && monde.temps.t - S.dernierConseil > JOUR() * 4) S.conseilDemande = { raison: F.infractions.length >= 2 ? 'infractions' : 'habitude', n: F.infractions.length };
  }

  // ---------- conseil des anciens ----------
  function preference(c) {
    const t = c.traits;
    const p = { 'anciens-dabord': t.conformite * 1.1 + (c.stade === 'ancien' ? .2 : 0), 'par-famille': .5 + t.prudence * .3, 'apport': (c.specialite === 'cueilleur' ? .6 : .2) + t.energie * .3, 'couples': t.tendresse * .9, 'petits-adultes': t.jeu * .6, 'tous-ensemble': t.sociabilite * .7 + t.creativite * .3 };
    return p;
  }
  function pasConseil(monde, decor, dt) {
    const S = monde.societe;
    if (!S.conseil && S.conseilDemande && !S.festin && !S.veillee && !E().moment(monde).nuit) {
      const anciens = monde.creatures.filter((c) => !c._absent && !c._p && !c.dort && c.stade === 'ancien');
      const sages = anciens.length >= 2 ? anciens : monde.creatures.filter((c) => !c._absent && !c._p && !c.dort && c.stade !== 'juvenile' && !c.voyou).sort((a, b) => b.age - a.age).slice(0, 3);
      if (sages.length >= 2) {
        const cb = centreBauge(decor);
        const salle = MV().navigation(decor) && MV().navigation(decor).commune;
        const centre = salle ? { x: salle.centre.x, y: salle.sol, z: salle.centre.z } : { x: cb.x + 3, z: cb.z - 1 };
        S.conseil = { phase: 'rassemblement', t: 0, participants: [], centre, salle: salle ? salle.id : null, raison: S.conseilDemande.raison };
        S.conseilDemande = null;
        sages.slice(0, 6).forEach((c, i) => { guider(c, 'conseil', S); S.conseil.participants.push(c.id); MV().aller(c, salle ? { cellule: salle.id, place: i } : { x: centre.x + (E().alea(monde).suivant() - .5) * 2, z: centre.z + (E().alea(monde).suivant() - .5) * 1.5 }, { proche: .5 }, decor); });
        E().parler(monde, decor, sages[0], 'rassembler', { intensite: .7 });
      } else S.conseilDemande = null;
    }
    const K = S.conseil; if (!K) return;
    K.t += dt;
    const parts = K.participants.map((id) => E().trouver(monde, id)).filter((c) => c && !c._absent);
    if (K.phase === 'rassemblement' && (K.t > 14 || parts.every((c) => MV().arrive(c)))) {
      K.phase = 'cercle'; K.t = 0;
      if (!K.salle) parts.forEach((c, i) => { const a = i / parts.length * 6.283; MV().tenir(c, { x: K.centre.x + Math.cos(a) * 1, y: MV().sol(decor, K.centre.x, K.centre.z), z: K.centre.z + Math.sin(a) * .8 }, a + Math.PI); });
      emettre('conseil', { acteurs: parts.map((c) => c.id), lieu: { x: K.centre.x, y: 0, z: K.centre.z } });
    }
    if (K.phase === 'cercle') {
      parts.forEach((c, i) => { c._formeP = i === Math.floor(K.t / 2) % parts.length ? { colonne: .7 } : { vague: .3 }; });
      if (K.t > 10) { decider(monde, parts, K); for (const c of parts) liberer(c, 'conseil'); S.conseil = null; S.dernierConseil = monde.temps.t; S.stats.conseils++; }
    }
  }
  function decider(monde, anciens, K) {
    const S = monde.societe, g = E().alea(monde);
    const q = regleObj(monde, 'ordre-bauge');
    const votes = {};
    for (const c of anciens) { const p = preference(c); for (const k in p) votes[k] = (votes[k] || 0) + p[k] + g.suivant() * .25; }
    if (K.raison === 'infractions') { votes['tous-ensemble'] = (votes['tous-ensemble'] || 0) + .4 * anciens.length * .5; votes['par-famille'] = (votes['par-famille'] || 0) + .2 * anciens.length; }
    for (const k in votes) votes[k] += g.suivant() * .5 * anciens.length;
    const choix = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
    const noms = anciens.slice(0, 3).map((c) => c.nom).join(', ');
    if (q && choix !== q.valeur && g.suivant() < .85) {
      q.valeur = choix; q.force = .6;
      q.histoire.push({ jour: Math.round(monde.temps.jour * 10) / 10, generation: generation(monde), valeur: choix, texte: texteRegle('ordre-bauge', choix) });
      S.stats.changementsRegle++;
      const avant = q.histoire.length > 1 ? q.histoire[q.histoire.length - 2].valeur : null;
      noter(monde, 'coutume:change', anciens.map((c) => c.id), 'Les anciens (' + noms + ') tiennent conseil. ' + ({ desert: 'Au village des grès', foret: 'Au village des terriers' }[monde.village] || 'Au village') + ', désormais, ' + (ORDRES[choix] || choix) + '.', 3, { cle: 'ordre-bauge', valeur: choix, avant, genre: 'regle', lieu: { x: K.centre.x, y: 0, z: K.centre.z }, fort: true });
    } else if (q) {
      q.force = clamp(q.force + .1);
      // parfois une autre règle bouge : le salut, la cueillette
      if (g.suivant() < .35) {
        const r = g.suivant() < .5 ? regleObj(monde, 'qui-cueille') : regleObj(monde, 'salut');
        if (r) {
          r.valeur = r.cle === 'salut' ? !r.valeur : r.valeur === 'tous' ? 'les-cueilleurs' : 'tous';
          r.histoire.push({ jour: Math.round(monde.temps.jour * 10) / 10, generation: generation(monde), valeur: r.valeur, texte: texteRegle(r.cle, r.valeur) });
          S.stats.changementsRegle++;
          noter(monde, 'coutume:change', anciens.map((c) => c.id), 'Les anciens tiennent conseil et changent une coutume : ' + texteRegle(r.cle, r.valeur).replace(/^./, (x) => x.toLowerCase()), 2, { cle: r.cle, valeur: r.valeur, genre: 'regle', lieu: { x: K.centre.x, y: 0, z: K.centre.z } });
        }
      } else noter(monde, 'conseil', anciens.map((c) => c.id), 'Les anciens (' + noms + ') tiennent conseil et gardent la règle : ' + texteRegle('ordre-bauge', q.valeur).replace(/^Au festin, /, '').replace(/\.$/, '') + '.', 1, { lieu: { x: K.centre.x, y: 0, z: K.centre.z } });
    }
  }

  // ---------- veillée du soir (salut du soir, conte, puis tout le monde au nid) ----------
  function pasVeillee(monde, decor, dt) {
    const S = monde.societe, m = E().moment(monde);
    const jourN = Math.floor(monde.temps.jour);
    if (!S.veillee && m.soir && S.derniereVeillee !== jourN && !S.festin && !S.conseil) {
      S.derniereVeillee = jourN;
      const libres = monde.creatures.filter((c) => !c._absent && !c._p && !c.dort && !c.mitose && !c.fusionEnCours);
      if (libres.length >= 3) {
        const cb = centreBauge(decor);
        S.veillee = { phase: 'rassemblement', t: 0, participants: [], centre: { x: cb.x, z: cb.z + rayonBauge(decor) + 1.8 }, lune: jourN % 7 === 0 };
        const meneur = meneurRite(libres, monde);
        E().parler(monde, decor, meneur, 'rassembler', { intensite: .7 });
        rejoindre(monde, decor, meneur, null, 'mot');
      }
    }
    const V = S.veillee; if (!V) return;
    V.t += dt;
    const parts = V.participants.map((id) => E().trouver(monde, id)).filter((c) => c && !c._absent);
    if (V.phase === 'rassemblement' && (V.t > 9 || (V.t > 4 && parts.every((c) => MV().arrive(c))))) {
      if (parts.length < 3) { for (const c of parts) liberer(c, 'veillee'); S.veillee = null; return; }
      V.phase = 'rite'; V.t = 0;
      const meneur = meneurRite(parts, monde);
      V.rite = C().rite(monde, decor, V.lune ? 'lune' : 'salut-du-soir', meneur, parts, { x: V.centre.x, y: 0, z: V.centre.z });
      emettre('veillee', { acteurs: parts.map((c) => c.id), lune: V.lune, lieu: { x: V.centre.x, y: 0, z: V.centre.z } });
      if (V.lune) noter(monde, 'rite', [meneur.id], 'Pleine lune : ' + meneur.nom + ' mène la danse de la lune.', 1, { cle: 'pleine-lune', lieu: { x: V.centre.x, y: 0, z: V.centre.z } });
    } else if (V.phase === 'rite') {
      if (V.rite.pas(dt)) {
        V.phase = 'conte'; V.t = 0;
        // un ancien (le conteur s'il y en a un) raconte une découverte que peu de monde connaît
        const conteurs = parts.filter((c) => c.stade !== 'juvenile' && Object.keys(c.savoirs || {}).length);
        const conteur = conteurs.find((c) => c.specialite === 'conteur') || conteurs.sort((a, b) => (b.competences.conter || 0) + (b.stade === 'ancien') - (a.competences.conter || 0) - (a.stade === 'ancien'))[0];
        if (conteur) {
          const cles = Object.keys(conteur.savoirs).sort((a, b) => C().connaissent(monde, a) - C().connaissent(monde, b));
          V.conteur = conteur.id;
          conteur._formeP = { colonne: .5, pseudopode: .4 };
          E().parler(monde, decor, conteur, 'raconter', { objet: cles[0], intensite: .6 });
          C().pratiquer(monde, conteur, cles[0]);
          E().pratiquer(conteur, 'conter', .06);
        }
      }
    } else if (V.phase === 'conte' && V.t > 3) {
      const conteur = E().trouver(monde, V.conteur) || parts[0];
      if (conteur) E().parler(monde, decor, conteur, 'rentrer', { intensite: .6 });
      for (const c of parts) liberer(c, 'veillee');
      S.veillee = null;
    }
  }

  // ---------- amours, fusion, naissance ----------
  function pasFusion(monde, decor, dt) {
    const S = monde.societe, g = E().alea(monde);
    // nouvelles fusions : rares (au moins 4 jours entre deux), amoureux réciproques, bien nourris, au calme
    if ((S._fusT = (S._fusT || 0) - dt) <= 0) {
      S._fusT = 4;
      const occupe = S.festin || S.conseil || monde.creatures.some((c) => c.fusionEnCours || c.mitose) || S.projets.some((p) => p.type === 'fusion');
      if (!occupe && monde.temps.t - S.derniereFusion > JOUR() * 1.7 * clamp(30 / Math.max(10, monde.creatures.length), .6, 1.5) && g.suivant() < .2) {
        const cands = [];
        for (const a of monde.creatures) {
          if (a._absent || a.stade === 'juvenile' || a._p) continue;
          for (const id in a.relations) {
            const b = E().trouver(monde, id);
            if (!b || b._absent || b === a || b.stade === 'juvenile' || b._p) continue;
            const ra = a.relations[id].amour, rb = E().lien(b, a).amour;
            if (ra > .45 && rb > .45 && a.id < b.id && E().peutAimer(a, b) && !E().auRepos(monde, a) && !E().auRepos(monde, b)) cands.push({ a, b, s: ra + rb });
          }
        }
        if (cands.length) {
          cands.sort((x, y) => y.s - x.s);
          const { a, b } = cands[0];
          const membres = [a, b];
          // parfois à trois, si un troisième les aime tous les deux
          for (const id in a.relations) { const c = E().trouver(monde, id); if (c && c !== b && !c._p && c.stade !== 'juvenile' && a.relations[id].amour > .45 && E().lien(b, c).amour + E().lien(b, c).ami > .7 && E().lien(c, a).amour > .35 && E().peutAimer(c, b) && !E().auRepos(monde, c) && g.suivant() < .75) { membres.push(c); break; } }
          commencerFusion(monde, decor, membres);
        }
      }
    }
    for (let i = 0; i < S.projets.length; i++) { const p = S.projets[i]; if (pasProjet(monde, decor, p, dt)) S.projets.splice(i--, 1); }
    // naissances en attente
    for (let i = 0; i < S.mitoses.length; i++) {
      const m = S.mitoses[i];
      if (monde.temps.t < m.quand) continue;
      const f = E().trouver(monde, m.id);
      if (!f) { S.mitoses.splice(i--, 1); continue; }
      if (f._p || f.dort || S.festin) continue;
      S.mitoses.splice(i--, 1);
      S.projets.push({ type: 'mitose', id: f.id, k: m.k, t: 0, phase: 'nid' });
      guider(f, 'mitose', S);
      const cel = E().maCellule(monde, decor, f);
      if (cel) MV().aller(f, { cellule: cel.id }, { vitesse: .7 }, decor);
    }
  }
  function commencerFusion(monde, decor, membres) {
    const S = monde.societe;
    const cel = E().maCellule(monde, decor, membres[0]);
    const nav = MV().navigation(decor);
    const lieu = cel ? cel.centre : ou(membres[0]);
    for (const c of membres) { guider(c, 'fusion', S); if (cel) MV().aller(c, { cellule: cel.id }, { vitesse: .8 }, decor); else MV().aller(c, lieu, { proche: .4 }, decor); }
    S.projets.push({ type: 'fusion', ids: membres.map((c) => c.id), t: 0, phase: 'parade', lieu: { x: lieu.x, y: lieu.y, z: lieu.z }, cel: cel ? cel.id : null });
    S.derniereFusion = monde.temps.t;
    void nav;
  }
  function pasProjet(monde, decor, p, dt) {
    const S = monde.societe, g = E().alea(monde);
    p.t += dt;
    if (p.type === 'fusion') {
      const l = p.ids.map((id) => E().trouver(monde, id));
      if (p.phase !== 'respire' && l.some((c) => !c || c._absent)) { for (const c of l) if (c) { c.fusionEnCours = null; c.morph = null; liberer(c, 'fusion'); } return true; }
      if (p.phase === 'parade') {
        for (const c of l) c._formeP = { coeur: .9 };
        if (!p.dit && p.t > 1) { p.dit = true; E().parler(monde, decor, l[0], 'aimer', { cible: l[1], intensite: .8 }); }
        if (l.every((c) => MV().arrive(c)) || p.t > 30) {
          p.phase = 'fusion'; p.t = 0;
          p.lieu = { x: l.reduce((s, c) => s + c.x, 0) / l.length, y: l.reduce((s, c) => s + c.y, 0) / l.length, z: l.reduce((s, c) => s + c.z, 0) / l.length };
          p.evt = S.nEvt = (S.nEvt || 0) + 1;
          for (const c of l) { c.fusionEnCours = { progres: 0, centre: p.lieu, avec: p.ids.slice() }; c.morph = { evt: p.evt, type: 'fusion', phase: 0 }; }
          emettre('fusion:debut', { acteurs: p.ids.slice(), noms: l.map((c) => c.nom), lieu: p.lieu, duree: 9, fort: true });
          E().sonner(monde, 'evenement', 'fusion', p.lieu.x, p.lieu.z, { membres: l.length, duree: 9 });
        }
        return false;
      }
      if (p.phase === 'fusion') {
        const u = clamp(p.t / 9);
        l.forEach((c, i) => {
          const a = i / l.length * 6.283;
          const r = .35 * (1 - u) * c.taille;
          MV().tenir(c, { x: p.lieu.x + Math.cos(a) * r, y: p.lieu.y, z: p.lieu.z + Math.sin(a) * r });
          c.fusionEnCours.progres = u; c.morph = { evt: p.evt, type: 'fusion', phase: u }; c._formeP = { coeur: .5 * (1 - u), boule: u }; c._blotti = true;
        });
        if (u >= 1) { const f = fusionner(monde, decor, l, p); p.phase = 'respire'; p.t = 0; p.fid = f.id; }
        return false;
      }
      if (p.phase === 'respire') {
        const f = E().trouver(monde, p.fid);
        if (!f) return true;
        f._formeP = { boule: 1 }; f.humeur.eveil = .2;
        if (p.t > 8) { liberer(f, 'fusion'); return true; }
        return false;
      }
    }
    if (p.type === 'mitose') {
      const f = E().trouver(monde, p.id);
      const bebesP = () => (p.bebes || []).map((id) => E().trouver(monde, id)).filter(Boolean);
      if (!f) { for (const b of bebesP()) { b.morph = null; b._p = null; } return true; }
      if (p.phase === 'nid') {
        if (MV().arrive(f) || p.t > 30) {
          // les petits sont créés AU DÉBUT, à leur place finale, cachés dans le parent ; le rendu les fait bourgeonner
          p.phase = 'bourgeon'; p.t = 0;
          const bebes = naitre(monde, decor, f, p.k);
          p.bebes = bebes.map((b) => b.id);
          p.evt = S.nEvt = (S.nEvt || 0) + 1;
          f.mitose = { progres: 0, k: p.k, profils: bebes.map((b) => b.profil), petits: p.bebes.slice() };
          for (const c of [f, ...bebes]) c.morph = { evt: p.evt, type: 'mitose', phase: 0 };
          emettre('mitose', { acteurs: [f.id], petits: p.bebes.slice(), k: p.k, lieu: ou(f), duree: 10 });
          E().sonner(monde, 'evenement', 'mitose', f.x, f.z, { petits: p.k });
        }
        return false;
      }
      if (p.phase === 'bourgeon') {
        const u = clamp(p.t / 10);
        f.mitose.progres = u;
        f._formeP = { bourgeon: u };
        const bebes = bebesP();
        for (const c of [f, ...bebes]) c.morph = { evt: p.evt, type: 'mitose', phase: u };
        for (const b of bebes) if (b._place) MV().tenir(b, b._place);
        if (p.t >= 10) {
          for (const c of [f, ...bebes]) c.morph = null;
          f.mitose = null; p.phase = 'accueil'; p.t = 0;
          for (const b of bebes) { b._p = { type: 'bebe', t: 0 }; b._place = null; E().cri(monde, b, 'premier-cri', .6); }
          naissance(monde, f, bebes);
        }
        return false;
      }
      if (p.phase === 'accueil') {
        if (!p.dit) { p.dit = true; E().parler(monde, decor, f, 'accueillir', { intensite: .7 }); }
        if (p.t > 3 && !p.rite) {
          // chant de naissance : la famille et ceux qui sont venus
          const autour = monde.creatures.filter((c) => !c._absent && !c._p && !c.dort && D(c, f) < 6).slice(0, 10);
          const bebes = (p.bebes || []).map((id) => E().trouver(monde, id)).filter(Boolean);
          const parts = [f, ...bebes, ...autour.filter((c) => c !== f && !bebes.includes(c))];
          for (const c of parts) if (c !== f) guider(c, 'naissance', S);
          p.parts = parts.map((c) => c.id);
          p.rite = C().rite(monde, decor, 'naissance', f, parts, ou(f));
        }
        if (p.rite && p.rite.pas(dt)) { for (const id of p.parts) { const c = E().trouver(monde, id); if (c) liberer(c, ['naissance', 'mitose']); } return true; }
        return false;
      }
    }
    if (p.type === 'voyage') return pasVoyage(monde, decor, p, dt);
    if (p.type === 'fete') { if (p.rite.pas(dt)) { for (const id of p.parts) { const c = E().trouver(monde, id); if (c) liberer(c, 'rite'); } return true; } return false; }
    void g;
    return true;
  }

  // N → 1 : l'individu fusionné reçoit le pelage mêlé, les souvenirs, les savoirs et les liens de tous.
  function fusionner(monde, decor, l, p) {
    const S = monde.societe, g = E().alea(monde);
    const origines = [];
    for (const c of l) { if (c.fusion) origines.push(...(c.fusion.origines || c.fusion.membres)); else origines.push(c.id); }
    const dominant = l.slice().sort((a, b) => b.age - a.age)[0];
    const f = creer(monde, {
      nom: nomCompose(l.map((c) => c.nom)), profil: melangerProfils(l.map((c) => c.profil), g, .15), age: Math.max(...l.map((c) => c.age)),
      famille: dominant.famille, fusion: { membres: l.map((c) => c.id), origines }, x: p.lieu.x, z: p.lieu.z,
    }, g);
    f.y = p.lieu.y;
    const tf = RF.corps && typeof RF.corps.tailleFusion === 'function' ? RF.corps.tailleFusion(l.map((c) => c.taille || 1)) : Math.cbrt(l.reduce((s2, c) => s2 + Math.pow(c.taille || 1, 3), 0));
    f.fusion.taille = Math.min(1.9, tf);
    f.fusion.pelages = l.map((c) => Object.assign({}, c.profil));
    f.taille = f.fusion.taille;
    f.traits = melangerTraits(l.map((c) => c.traits), g, .05);
    for (const k in f.traits) f.traits[k] = l.reduce((s, c) => s + (c.traits[k] ?? .5), 0) / l.length;
    f.generation = Math.max(...l.map((c) => c.generation || 0));
    f.parent = null;
    // souvenirs, savoirs, compétences, rites, arbres connus
    f.memoire = { episodes: l.flatMap((c) => (c.memoire && c.memoire.episodes) || []).sort((a, b) => a.j - b.j).slice(-32), sources: {} };
    for (const c of l) for (const k in (c.memoire && c.memoire.sources) || {}) f.memoire.sources[k] = Math.max(f.memoire.sources[k] || 0, c.memoire.sources[k]);
    for (const c of l) for (const k in c.savoirs || {}) f.savoirs[k] = Math.max(f.savoirs[k] || 0, c.savoirs[k]);
    for (const c of l) for (const k in c.competences || {}) f.competences[k] = Math.max(f.competences[k] || 0, c.competences[k]);
    f.rites = JSON.parse(JSON.stringify(dominant.rites || {}));
    f.besoins = Object.assign({}, dominant.besoins, { affection: 1, nourriture: Math.max(...l.map((c) => c.besoins.nourriture)) });
    f.specialite = dominant.specialite;
    // tout ce que les autres modules ont mis sur la créature (lexique…) : celui du plus âgé, puis la langue fusionne si elle sait
    const connus = new Set(Object.keys(f));
    const pasCopier = new Set(['fusionEnCours', 'mitose', 'porte', 'dans', 'guette', 'lueur', 'ronron', 'frotte', 'enduitTeinte', 'origine', 'voyou']);
    for (const k of Object.keys(dominant)) if (!connus.has(k) && !pasCopier.has(k) && k[0] !== '_' && f[k] === undefined) { try { f[k] = JSON.parse(JSON.stringify(dominant[k])); } catch (e) { /* rien */ } }
    try { if (RF.langue && RF.langue.fusionner && !RF.langue._bouchon) RF.langue.fusionner(f, l, monde); } catch (e) { /* rien */ }
    // liens réunis (le plus fort de chacun), et les autres retournent vers le fusionné
    const ids = new Set(l.map((c) => c.id));
    f.relations = {};
    for (const c of l) for (const id in c.relations) { if (ids.has(id)) continue; const r = c.relations[id], q = f.relations[id] || (f.relations[id] = { fam: 0, ami: 0, amour: 0, conf: .3, resp: .3, jeu: 0, lecon: 0 }); for (const k in r) q[k] = Math.max(q[k] || 0, r[k]); q.amour = 0; }
    for (const o of monde.creatures) {
      if (!o.relations || ids.has(o.id)) continue;
      let q = null;
      for (const id of ids) if (o.relations[id]) { const r = o.relations[id]; q = q || { fam: 0, ami: 0, amour: 0, conf: .3, resp: .3, jeu: 0, lecon: 0 }; for (const k in r) q[k] = Math.max(q[k] || 0, r[k]); delete o.relations[id]; }
      if (q) { q.amour = 0; o.relations[f.id] = q; }
      if (ids.has(o.parent)) o.parent = f.id;
    }
    // familles : le nouveau couple s'installe dans une chambre libre s'il en reste une (sinon chez le plus âgé) ;
    // ses petits encore juvéniles le suivent ; les grands enfants gardent leur propre famille et leur chambre.
    for (const fx of monde.familles) fx.membres = fx.membres.filter((id) => !ids.has(id));
    const nav = MV().navigation(decor);
    const prises = new Set(monde.familles.filter((fx) => fx.membres.length).map((fx) => fx.cellule));
    let libre = -1;
    if (nav) for (let k = 0; k < nav.cellules.length; k++) if (!prises.has(k)) { libre = k; break; }
    let fam = null;
    if (libre >= 0) {
      fam = { id: 'f' + (monde.prochainFamille = (monde.prochainFamille || monde.familles.length + 100) + 1), cellule: libre, membres: [] };
      monde.familles.push(fam); f.famille = fam.id;
    } else fam = monde.familles.find((x) => x.id === f.famille) || null;
    if (fam) {
      fam.membres.push(f.id);
      for (const o of monde.creatures) if (o.parent === f.id && o.stade === 'juvenile' && o.famille !== fam.id) {
        const fo = monde.familles.find((x) => x.id === o.famille); if (fo) fo.membres = fo.membres.filter((id) => id !== o.id);
        o.famille = fam.id; fam.membres.push(o.id);
      }
    }
    monde.familles = monde.familles.filter((x) => x.membres.length);
    // registre (arbre des fusions)
    for (const c of l) { const r = monde.lignee[c.id]; if (r) r.devenu = f.id; }
    monde.anciens = monde.anciens || [];
    for (const c of l) monde.anciens.push({ id: c.id, nom: c.nom, profil: c.profil, devenu: f.id, generation: c.generation || 0 });
    if (monde.anciens.length > 60) monde.anciens.splice(0, monde.anciens.length - 60);
    monde.lignee[f.id].fusion = l.map((c) => c.id); monde.lignee[f.id].generation = f.generation;
    // remplacement dans la liste (le rendu voit N créatures disparaître et une plus grosse apparaître à leur centre)
    for (const c of l) { c.fusionEnCours = null; c._p = null; c._absent = true; }
    monde.creatures = monde.creatures.filter((c) => !ids.has(c.id));
    monde.creatures.push(f);
    f._p = { type: 'fusion' }; f.etat = 'fusion';
    if (MV()) MV().tenir(f, p.lieu);
    if (f._m) f._m.dans = p.cel; else { f.dans = p.cel; }
    const k = l.length - 1;
    S.mitoses.push({ id: f.id, k, quand: monde.temps.t + JOUR() * (.45 + g.suivant() * .4) });
    S.stats.fusions++;
    noter(monde, 'fusion', Array.from(ids), l.map((c) => c.nom).join(l.length > 2 ? ', ' : ' et ').replace(/, ([^,]*)$/, ' et $1') + ' fusionnent tendrement : voici ' + f.nom + '.', 3, { resultat: f.id, noms: l.map((c) => c.nom), lieu: p.lieu, fort: true });
    return f;
  }

  // 1 → 1 + k : le fusionné donne naissance à k petits qui mêlent les pelages et les traits de tous ses membres d'origine.
  function naitre(monde, decor, f, k) {
    const S = monde.societe, g = E().alea(monde);
    const origine = (f.fusion && (f.fusion.membres || [])).map((id) => monde.lignee[id]).filter(Boolean);
    const profils = origine.map((r) => Object.assign({}, f.profil, { root: r.couleurs[0], mid: r.couleurs[1], tip: r.couleurs[2] }));
    if (!profils.length) profils.push(f.profil);
    const bebes = [];
    for (let i = 0; i < k; i++) {
      const a = (i / Math.max(1, k)) * 6.283 + g.suivant();
      const rr = .25 * (f.taille || 1.3) + .14;   // juste contre le parent (le rendu les fait glisser depuis lui)
      const b = creer(monde, { famille: f.famille, parent: f.id, age: 0, profil: melangerProfils(profils, g, .3), x: f.x + Math.cos(a) * rr, z: f.z + Math.sin(a) * rr * .8 }, g);
      b.y = f.y;
      b.traits = melangerTraits([f.traits, f.traits, ...origine.map(() => f.traits)], g, .35);
      if (g.suivant() < .25) b.traits.conformite = clamp(b.traits.conformite - .25);
      if (g.suivant() < .25) b.traits.creativite = clamp(b.traits.creativite + .2);
      b.generation = (f.generation || 0) + 1;
      b.portee = 'p' + f.id + '-' + Math.round(monde.temps.t);
      b.besoins.nourriture = .9; b.besoins.affection = 1;
      b.rites = {};
      for (const cle in f.rites || {}) b.rites[cle] = g.suivant() < .1 ? C().muter(f.rites[cle], b, g) : f.rites[cle].map((p) => Object.assign({}, p));
      // quelques souvenirs flous du parent : un arbre, le chemin du nid
      for (const s in (f.memoire && f.memoire.sources) || {}) if (g.suivant() < .3) b.memoire.sources[s] = .3;
      E().renforcer(b, f, 'fam', 1); E().renforcer(b, f, 'conf', .9); E().renforcer(b, f, 'ami', .6);
      for (const o of bebes) { E().renforcer(b, o, 'fam', .9); E().renforcer(b, o, 'ami', .4); }
      monde.lignee[b.id].parent = f.id; monde.lignee[b.id].generation = b.generation;
      try { if (RF.langue && RF.langue.naitre && !RF.langue._bouchon) RF.langue.naitre(b, f, monde); } catch (e) { /* rien */ }
      const fam = monde.familles.find((x) => x.id === f.famille); if (fam) fam.membres.push(b.id);
      b._place = { x: b.x, y: f.y, z: b.z };
      b._m = null; MV().tenir(b, b._place); if (b._m) b._m.dans = f._m ? f._m.dans : f.dans;
      b._p = { type: 'naissant' };
      monde.creatures.push(b); bebes.push(b);
    }
    if (f.fusion) { const v = Math.pow(f.fusion.taille || f.taille || 1, 3) - bebes.reduce((s, b) => s + Math.pow(b.taille || .5, 3), 0); f.fusion.taille = Math.max(1, Math.cbrt(v)); f.taille = f.fusion.taille; }
    return bebes;
  }
  function naissance(monde, f, bebes) {
    const S = monde.societe, k = bebes.length;
    f.derniereNaissance = Math.round((Number.isFinite(monde.temps.vie) ? monde.temps.vie : monde.temps.jour) * 10) / 10;
    S.stats.naissances += k;
    noter(monde, 'naissance', [f.id], f.nom + ' se partage en petits : ' + (k === 1 ? bebes[0].nom + ' voit le jour.' : bebes.map((b) => b.nom).join(' et ') + ' voient le jour.'), 3, { petits: bebes.map((b) => b.id), lieu: ou(f), fort: true });
  }

  // ---------- voyageurs (échange un pour un avec l'autre village) ----------
  function autreMonde(monde) {
    if (monde._autre) return monde._autre;
    const v = AUTRE[monde.village]; if (!v) return null;
    const r = RF.etat && RF.etat.racine && RF.etat.racine.mondes;
    return r && r[v] && r[v] !== monde ? r[v] : null;
  }
  function voyageurPossible(c) { return !c._absent && !c._p && !c.dort && c.stade === 'adulte' && c.age < AGE_ADULTE + 14 && !c.fusion && !c.specialite && !Object.values(c.relations || {}).some((r) => r.amour > .3) && !c.mitose && !c.fusionEnCours; }
  function pasVoyages(monde, decor) {
    const S = monde.societe;
    if (monde.temps.t < S.prochainVoyage || S.festin || S.projets.some((p) => p.type === 'voyage')) return;
    const g = E().alea(monde);
    S.prochainVoyage = monde.temps.t + JOUR() * (14 + g.suivant() * 10);
    const autre = autreMonde(monde);
    if (!autre || !autre.creatures || !autre.creatures.length) return;
    const ici = monde.creatures.filter(voyageurPossible).sort((a, b) => b.traits.curiosite - a.traits.curiosite)[0];
    const la = autre.creatures.filter(voyageurPossible).sort((a, b) => b.traits.curiosite - a.traits.curiosite)[0];
    if (!ici || !la) return;
    const b = decor.bornes || { x0: -15, x1: 15, z0: -4, z1: 6 };
    const navV = MV().navigation(decor);
    const bord = navV && navV.voyage != null ? Object.assign({}, navV.points[navV.voyage]) : { x: g.suivant() < .5 ? b.x0 + .5 : b.x1 - .5, z: mix(b.z0, b.z1, .6) };
    guider(ici, 'voyage', S);
    E().parler(monde, decor, ici, 'quitter', { intensite: .7 });
    MV().aller(ici, bord, { proche: .5 }, decor);
    S.projets.push({ type: 'voyage', id: ici.id, autreId: la.id, t: 0, bord });
  }
  function pasVoyage(monde, decor, p, dt) {
    const c = E().trouver(monde, p.id); if (!c) return true;
    if (!(MV().arrive(c) || p.t > 40)) return false;
    const autre = autreMonde(monde);
    const la = autre && autre.creatures.find((x) => x.id === p.autreId && voyageurPossible(x)) || (autre && autre.creatures.filter(voyageurPossible)[0]);
    if (!autre || !la) { liberer(c, 'voyage'); return true; }
    const S = monde.societe;
    // départ d'ici, arrivée là-bas, et inversement (les mondes gardent chacun leurs ids)
    const ici = monde.creatures.indexOf(c), labas = autre.creatures.indexOf(la);
    monde.creatures.splice(ici, 1); autre.creatures.splice(labas, 1);
    E().invalider(monde); E().invalider(autre);
    const famIci = c.famille, famLa = la.famille;
    const vient = accueillir(monde, decor, la, famIci, p.bord, autre);
    const va = accueillir(autre, autre._decor || null, c, famLa, null, monde);
    for (const f of monde.familles) f.membres = f.membres.filter((id) => id !== c.id);
    for (const f of autre.familles) f.membres = f.membres.filter((id) => id !== la.id);
    const fi = monde.familles.find((f) => f.id === famIci); if (fi) fi.membres.push(vient.id); else monde.familles.push({ id: famIci || 'fv' + vient.id, cellule: monde.familles.length, membres: [vient.id] });
    const fl = autre.familles.find((f) => f.id === famLa); if (fl) fl.membres.push(va.id); else autre.familles.push({ id: famLa || 'fv' + va.id, cellule: autre.familles.length, membres: [va.id] });
    if (monde.lignee[c.id]) monde.lignee[c.id].parti = NOM_VILLAGE[autre.village];
    S.stats.voyages++;
    if (autre.societe) autre.societe.stats.voyages++;
    emettre('voyage:depart', { acteurs: [c.id], vers: autre.village });
    noter(monde, 'voyage:arrivee', [vient.id], c.nom + ' part en voyage vers ' + (NOM_VILLAGE[autre.village] || 'l\u2019autre village') + '. ' + vient.nom + ' arrive de là-bas : tout le monde vient dire bonjour.', 2, { depuis: autre.village, lieu: ou(vient) });
    if (autre.chronique) noter(autre, 'voyage:arrivee', [va.id], la.nom + ' part en voyage vers ' + (NOM_VILLAGE[monde.village] || 'l\u2019autre village') + '. ' + va.nom + ' arrive de là-bas : tout le monde vient dire bonjour.', 2, { depuis: monde.village });
    E().parler(monde, decor, vient, 'saluer', { intensite: .8 });
    return true;
  }
  // Une créature d'un autre monde entre dans celui-ci : nouvel id, place dans une famille, champs réparés.
  function accueillir(monde, decor, c, famille, lieu, depuis) {
    const ancien = c.id;
    for (const k of Object.keys(c)) if (k[0] === '_') delete c[k];
    c.id = 'c' + (monde.prochainId = (monde.prochainId || 1) + 0); monde.prochainId++;
    c.origine = { village: depuis.village, id: ancien };
    c.famille = famille; c.parent = null; c.relations = {}; c.dans = null;
    c.besoins = Object.assign(c.besoins || {}, { securite: .5, affection: .4 });
    if (lieu) { c.x = lieu.x; c.z = lieu.z; c.y = MV().sol(decor, lieu.x, lieu.z); }
    else { const b = (decor && decor.bornes) || { x0: -14, x1: 14, z0: -3, z1: 5 }; c.x = b.x1 - .5; c.z = mix(b.z0, b.z1, .6); c.y = 0; }
    if (RF.etat && RF.etat.preparerCreature) RF.etat.preparerCreature(c);
    completer(monde, c);
    try { if (RF.langue && RF.langue.arriver && !RF.langue._bouchon) RF.langue.arriver(c, monde.village, monde); } catch (e) { /* rien */ }
    monde.lignee[c.id] = Object.assign(monde.lignee[c.id] || {}, { origine: depuis.village });
    monde.creatures.push(c);
    E().invalider(monde);
    return c;
  }

  // ---------- météo douce ----------
  function pasMeteo(monde, decor, dt) {
    const S = monde.societe, met = monde.meteo, g = E().alea(monde), t = monde.temps.t;
    if (met.type === 'beau' && !met.annonce && t >= S.meteoProchaine) {
      const pluie = monde.village === 'foret' ? g.suivant() < .75 : g.suivant() < .3;
      met.prochain = pluie ? 'pluie' : 'vent';
      met.annonce = t + 36;   // le temps change dans 36 s ; un guetteur attentif le sent venir
      met.averti = null;
      S._alerte = { debut: met.annonce, dehors: null };
    }
    // le temps va changer et personne ne guette : celui qui guette le mieux part surveiller le ciel
    if (met.annonce && !met.averti && !S._guetEnvoye && !monde.creatures.some((c) => c._a && c._a.type === 'guetter')) {
      S._guetEnvoye = true;
      const g2 = monde.creatures.filter((c) => !c._absent && !c._p && !c.dort && c.stade !== 'juvenile').sort((a, b) => ((b.competences.guetter || 0) + b.traits.prudence * .3) - ((a.competences.guetter || 0) + a.traits.prudence * .3))[0];
      if (g2) E().changer(g2, { monde, decor, S, g, m: E().moment(monde), sources: E().sourcesFruit(decor), agres: decor.agres || [], jeux: decor.agres || [], bauge: { x: 0, y: 0, z: 0, r: 1.5 }, regle: () => null }, 'guetter');
    }
    if (!met.annonce) S._guetEnvoye = false;
    if (met.annonce && S._alerte && !S._alerte.dehors && met.averti && (S._alerte.tAverti = S._alerte.tAverti || t) && t - S._alerte.tAverti > 1.5) {
      // qui était dehors au moment de l'avertissement, et qui l'a compris
      S._alerte.dehors = monde.creatures.filter((c) => !c._absent && (c.dans == null || (c._averti != null && t - c._averti < 3))).map((c) => ({ id: c.id, compris: c._averti != null && t - c._averti < 3 }));
      S._alerte.averti = true;
    }
    if (met.annonce && t >= met.annonce) {
      const type = met.prochain;
      monde.meteo = { type, force: .7 + g.suivant() * .3, debut: t, fin: t + 28 + g.suivant() * 18 };
      const m2 = monde.meteo;
      // bilan de l'alerte : qui est à l'abri au moment où ça commence ?
      const A = S._alerte || {};
      const dehors = A.dehors || [];
      const abri = (id) => { const c = E().trouver(monde, id); return c && c.dans != null; };
      const comp = dehors.filter((x) => x.compris), non = dehors.filter((x) => !x.compris);
      S.stats.alertes.push({ jour: Math.round(monde.temps.jour * 10) / 10, type, averti: !!A.averti, compris: comp.length, comprisAbrites: comp.filter((x) => abri(x.id)).length, autres: non.length, autresAbrites: non.filter((x) => abri(x.id)).length });
      noter(monde, 'meteo', A.averti && met.averti ? [met.averti] : [], (type === 'pluie' ? 'La pluie arrive' : 'Le vent se lève') + (A.averti && met.averti ? ' : ' + (E().trouver(monde, met.averti) || { nom: 'le guetteur' }).nom + ' l\u2019a senti venir et a prévenu tout le monde.' : '. Tout le monde file au nid.'), 1, { genre: type, force: m2.force });
      // ceux qui sont dehors rentrent (sans avertissement, ils s'en aperçoivent un peu tard)
      const x = { monde, decor, S, g, m: E().moment(monde) };
      for (const c of monde.creatures) if (!c._absent && !c._p && c.dans == null && c.etat !== 'abri' && !c.dort && g.suivant() < .9) { E().changer(c, x, 'abri'); }
      S._alerte = null;
      if (type === 'pluie') { monde.bauge.ecrase = 0; }
    }
    if (met.type !== 'beau' && met.fin && t >= met.fin) {
      const pluie = met.type === 'pluie';
      monde.meteo = { type: 'beau', force: 0 };
      S.meteoProchaine = t + JOUR() * (2 + g.suivant() * 2.5);
      emettre('meteo', { genre: 'soleil' });
      // au désert, la première pluie depuis longtemps se fête
      if (pluie && monde.village === 'desert' && monde.temps.vie - S.dernierePluie > 6) S.fetePluie = true;
      if (pluie) S.dernierePluie = monde.temps.vie;

    }
    if (S.fetePluie && !S.festin && !S.veillee && !E().moment(monde).nuit) {
      S.fetePluie = false;
      const parts = monde.creatures.filter((c) => !c._absent && !c._p && !c.dort).slice(0, 30);
      if (parts.length >= 4) {
        const meneur = meneurRite(parts, monde);
        for (const c of parts) guider(c, 'rite', S);
        const cb = centreBauge(decor);
        S.projets.push({ type: 'fete', t: 0, parts: parts.map((c) => c.id), rite: C().rite(monde, decor, 'pluie', meneur, parts, { x: cb.x, y: 0, z: cb.z + 2.5 }) });
        noter(monde, 'rite', [meneur.id], 'Première pluie depuis longtemps ! ' + meneur.nom + ' mène la fête de la pluie.', 2, { cle: 'premiere-pluie', lieu: { x: cb.x, y: 0, z: cb.z + 2.5 } });
        emettre('meteo', { genre: 'arcenciel' });
      }
    }
  }

  // ---------- règles de la nuit, réconciliations, petits projets ----------
  function pasRegles(monde, decor, dt) {
    const S = monde.societe, g = E().alea(monde), m = E().moment(monde);
    if ((S._regT = (S._regT || 0) - dt) > 0) return;
    S._regT = 2;
    const calme = regleObj(monde, 'nuit-calme');
    if (m.nuit && calme && calme.valeur) {
      for (const v of monde.creatures) {
        if (v._absent || v.dort || v._p || !(v.voyou || v.stade === 'juvenile') || !['jouer', 'farce', 'inviter', 'jouerAvec'].includes(v.etat)) continue;
        if (g.suivant() > .3) continue;
        const gardien = monde.creatures.filter((o) => !o._absent && !o.voyou && o.stade !== 'juvenile' && D(o, v) < 9 && o.traits.conformite > .5 && (!o.dort || g.suivant() < o.traits.prudence * .5)).sort((a, b) => D(a, v) - D(b, v))[0];
        if (!gardien) continue;
        gardien.dort = false;
        S.stats.infractions++;
        E().parler(monde, decor, gardien, 'gronder', { cible: v, objet: 'nuit-calme', intensite: .6 });
        if (v.voyou && g.suivant() < .4) noter(monde, 'gronde', [v.id, gardien.id], v.nom + ' joue en pleine nuit. ' + gardien.nom + ' se réveille et lui rappelle que la nuit, on reste au nid.', 1);
      }
    }
    // réconciliation après une gronderie : on se dit pardon et on se serre
    for (let i = 0; i < S.reconciliations.length; i++) {
      const r = S.reconciliations[i];
      if (monde.temps.t < r.quand) continue;
      const a = E().trouver(monde, r.a), b = E().trouver(monde, r.b);
      if (!a || !b) { S.reconciliations.splice(i--, 1); continue; }
      if (a._p || b._p || a.dort || b.dort || S.festin) { if (monde.temps.t - r.quand > JOUR()) S.reconciliations.splice(i--, 1); continue; }
      S.reconciliations.splice(i--, 1);
      guider(a, 'rite', S); guider(b, 'rite', S);
      E().parler(monde, decor, a, 'pardonner', { cible: b });
      S.projets.push({ type: 'fete', t: 0, parts: [a.id, b.id], rite: C().rite(monde, decor, 'reconciliation', a, [a, b], { x: (a.x + b.x) / 2, y: 0, z: (a.z + b.z) / 2 }) });
      E().renforcer(a, b, 'ami', .08);
      emettre('reconciliation', { acteurs: [a.id, b.id], lieu: ou(a) });
    }
  }
  // Filet : un moment de groupe qui n'existe plus ne doit retenir personne (sauvegarde rechargée, cas imprévu).
  function orphelin(monde, c) {
    const S = monde.societe, p = c._p, id = c.id;
    const dans = (P) => P && (P.participants || []).includes(id);
    switch (p.type) {
      case 'festin': return !dans(S.festin);
      case 'veillee': return !dans(S.veillee);
      case 'conseil': return !dans(S.conseil);
      case 'rite': case 'naissance': case 'mitose': case 'fusion': case 'voyage':
        return !S.projets.some((q) => (q.parts || q.ids || []).includes(id) || q.id === id || q.fid === id);
      default: return false;
    }
  }
  function pasPetitsProjets(monde, decor, dt) {
    const S = monde.societe;
    if ((S._orphT = (S._orphT || 0) - dt) <= 0) {
      S._orphT = 5;
      for (const c of monde.creatures) if (c._p && !c.fusionEnCours && !c.mitose && orphelin(monde, c)) { c._orph = (c._orph || 0) + 1; if (c._orph >= 2) { c._orph = 0; liberer(c); } } else c._orph = 0;
    }
    for (const c of monde.creatures) {
      const p = c._p; if (!p) continue;
      if (['toilette', 'lecon', 'bebe'].includes(p.type)) { p.t = (p.t || 0) + dt; if (p.t > (p.type === 'bebe' ? 6 : 14)) { c._p = null; c._formeP = null; if (MV()) MV().arreter(c); } }
      if (c._renvoiA && monde.temps.t >= c._renvoiA && monde.societe.festin) { renvoyer(monde, decor, c, monde.societe.festin); }
      if (c._renvoyeFin > 0) { c._renvoyeFin -= dt; if (c._renvoyeFin <= 0) c._formeP = null; }
    }
  }

  // ---------- génération, relations, actions de l'enfant ----------
  function generation(monde) {
    const l = monde.creatures.filter((c) => !c._absent);
    if (!l.length) return 0;
    const s = l.map((c) => c.generation || 0).sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
  }
  function etiquettes(monde, a, b) {
    const t = [];
    if (a.parent === b.id) t.push('parent');
    if (b.parent === a.id) t.push('petit');
    if (a.parent && a.parent === b.parent) t.push('frere-soeur');
    const r = a.relations && a.relations[b.id];
    if (r) {
      if (r.amour > .45) t.push('amour');
      if (r.ami > .55) t.push('ami');
      if (r.jeu > .4) t.push('copain-de-jeu');
      if (r.lecon > .3) t.push('eleve');
      const s = b.relations && b.relations[a.id];
      if (s && s.lecon > .3) t.push('maitre');
      if (r.jeu > .3 && r.resp > .55 && r.ami < .5) t.push('rival-de-jeu');
    }
    return t;
  }
  function relations(monde, c) {
    const out = [];
    for (const o of monde.creatures) {
      if (o === c || o._absent) continue;
      const t = etiquettes(monde, c, o);
      const r = c.relations[o.id];
      const force = r ? Math.max(r.amour * 1.2, r.ami, r.fam * .8, r.jeu * .6) : 0;
      if (t.length || force > .25) out.push({ id: o.id, nom: o.nom, etiquettes: t, force: Math.round(force * 100) / 100 });
    }
    return out.sort((a, b) => b.etiquettes.length - a.etiquettes.length || b.force - a.force);
  }
  function action(monde, decor, type, info) {
    if (!monde || !monde.societe) return;
    const S = monde.societe;
    if (type === 'fruit-bauge') deposer(monde, decor, null, 1, 'pomme');
    else if (type === 'secouer' && info && info.source) {
      const st = S.sources[info.source]; if (st) st.fruits = Math.min(st.max + 3, st.fruits + 3);
      const s = (decor.sources || []).find((x) => x.id === info.source);
      if (s) for (const c of monde.creatures) if (!c._absent && D(c, MV().P3(s.pos)) < 12 && c.stade !== 'juvenile') { c.memoire.sources[s.id] = Math.max(c.memoire.sources[s.id] || 0, .6); }
      emettre('secoue', { source: info.source });
    } else if (type === 'pluie') { monde.meteo.prochain = 'pluie'; monde.meteo.annonce = monde.temps.t + 8; monde.meteo.averti = null; S._alerte = { debut: monde.meteo.annonce, dehors: null }; }
    else if (type === 'lucioles') { for (const c of monde.creatures) if (!c._absent && !c.dort) { c.humeur.plaisir = clamp(c.humeur.plaisir + .1); c.herisse = .3; } emettre('lucioles', info || {}); }
  }

  // ---------- le pas ----------
  function pas(dt, monde, decor) {
    if (!monde || !monde.creatures || monde.village === 'refuge' && !monde.societe && !decor) return;
    if (!monde.societe || monde.societe._decorOk !== decor) preparer(monde, decor);
    const S = monde.societe;
    S._monde = undefined;
    Object.defineProperty(S, '_monde', { value: monde, enumerable: false, configurable: true, writable: true });
    Object.defineProperty(S, '_decor', { value: decor, enumerable: false, configurable: true, writable: true });
    avancerTemps(monde, dt);
    vieillir(monde, dt);
    if ((S._specT = (S._specT || 0) - dt) <= 0) { S._specT = JOUR() * .5; specialiser(monde); monde.bauge.capacite = capacite(monde); }
    if (!decor) return;
    if (monde.village === 'refuge') return;   // le refuge : coin intime, sans société de village
    regenerer(monde, decor, dt);
    pasFestin(monde, decor, dt);
    pasConseil(monde, decor, dt);
    pasVeillee(monde, decor, dt);
    pasFusion(monde, decor, dt);
    pasMeteo(monde, decor, dt);
    pasRegles(monde, decor, dt);
    pasPetitsProjets(monde, decor, dt);
    pasVoyages(monde, decor);
    // filet : la bauge pleine sans festin (après un chargement)
    const m0 = E().moment(monde);
    if (!S.festin && monde.bauge.fruits >= monde.bauge.capacite && festinPossible(monde) && !S.veillee) commencerFestin(monde, decor, null);
  }

  // Quelques jours simulés d'un coup, sans son ni évènements visibles (le village s'ouvre déjà vivant).
  // Générateur : entre deux tranches, le bus et le monde actif sont rendus à la scène qui vit encore à l'écran.
  function* chaudG(monde, decor, jours) {
    const muet = monde._muet, R = RF.etat && RF.etat.racine, v = monde.village; let emit, actif, dedans = false, fin0 = 0; const reg = MV().reglages;   // pas internes plus longs : on ne regarde pas
    const entrer = () => { emit = RF.emit; RF.emit = () => ({}); if (R) { actif = R.actif; if (R.mondes[v] === monde) R.actif = v; } fin0 = reg.pas; reg.pas = .1; dedans = true; };
    const sortir = () => { RF.emit = emit; if (R) R.actif = actif; reg.pas = fin0; dedans = false; };
    Object.defineProperty(monde, '_muet', { value: true, enumerable: false, configurable: true, writable: true });
    entrer();
    try {
      const fin = monde.temps.t + jours * JOUR();
      const h = .2;
      while (monde.temps.t < fin) {
        pas(h, monde, decor); E().pas(h, monde, decor); C().pas(h, monde, decor);
        if (RF.langue && RF.langue.pas && !RF.langue._bouchon) RF.langue.pas(monde, h);
        MV().pas(h, monde, decor);
        sortir(); yield; entrer();
      }
    } finally { if (dedans) sortir(); monde._muet = muet; }
  }
  const chaud = (monde, decor, jours) => { const g = chaudG(monde, decor, jours); while (!g.next().done); };

  RF.societe = { AGE_ADULTE, AGE_ANCIEN, signal, peupler, preparer, pas, chaud, chaudG, deposer, rejoindre, grondé: gronde, gronde, noter, generation, etiquettes, relations, action, completer, nomCompose, regle, texteRegle, ORDRES, NOM_VILLAGE, autreMonde, accueillir };
})();
