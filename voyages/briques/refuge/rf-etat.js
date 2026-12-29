/* Le refuge vivant — rf-etat.js (après rf-outils.js, avant tous les autres)
   Le monde sérialisable (RF.monde), la sauvegarde v4 (migration de l'ancien format « nouk-lumi » v1 à v3),
   la liste des modules et leurs BOUCHONS (remplaçants minimaux pour qu'on puisse brancher sans attendre les autres).

   Racine sauvegardée (RF.etat.racine) :
     { format: 'refuge-vivant', version: 4, actif: 'foret', mondes: { desert, foret, refuge }, reglages, enfant }
   RF.monde (accesseur) = racine.mondes[racine.actif] :
     { version: 4, village: 'desert'|'foret'|'refuge', graine, temps: { t, jour (fractionnaire : 1,5 = midi du jour 1), heure (= partie décimale), vitesse }, creatures: [],
       familles: [{ id, cellule, membres: [ids] }], coutumes: [{ id, genre: 'regle'|'rite', cle, force, valeur, histoire: [] }],
       langue: {}, decouvertes: [{ id, cle, jour, par }], chronique: [{ jour, heure, type, acteurs, texte }],
       bauge: { fruits, capacite }, prochainId }
     Chaque module peut ajouter SES clés au monde (ex. monde.esprit, monde.langue) : tout ce qui est JSON est gardé,
     sauf les clés qui commencent par « _ » (transitoires) ; les tableaux typés deviennent des tableaux.
   Créature (voir RF.etat.nouvelleCreature) :
     { id, nom, x, y, z, lacet, tangage, roulis, taille, formes: Float32Array(12), contacts: [], ressort: [0,0,0],
       enduit, herisse, profil, brosses: [], age (jours), stade: 'juvenile'|'adulte'|'ancien', famille, parent, fusion,
       traits, besoins, humeur: { plaisir, eveil }, etat, dort, specialite, voyou, relations: {} }
     taille : facteur (1 = adulte ordinaire, ≈ 0,5 unité de monde) ; fusion : null ou { membres: [ids d'origine] } ;
     parent : id du fusionné qui l'a fait naître (ou null) ; profil : clés de pelage de l'ancien module (voir PROFILS).
   Modules attendus (chacun s'inscrit par une simple affectation, ex. RF.rendu = { ... }) : voir RF.MODULES.
   RF.completer() met un bouchon à la place de chaque module absent (liste dans RF.manquants).
*/
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const { clamp } = RF.M;

  RF.VERSION = 4;
  RF.CLE_STOCKAGE = 'refuge-vivant.v4';
  RF.CLE_ANCIENNE = 'nouk-lumi.branches.v3';
  RF.FORMES = ['boule', 'galette', 'colonne', 'goutte', 'coupe', 'pseudopode', 'arche', 'etoile', 'coeur', 'vague', 'tortillon', 'bourgeon'];
  RF.VILLAGES = ['desert', 'foret', 'refuge'];
  // Deux horloges. La vie (croissance, faim, naissances, savoirs, oubli) compte en « jours de vie » de 90 s (temps.vie).
  // La lumière, elle, prend son temps : 600 s de jour (aube et crépuscule compris) puis 120 s de nuit ;
  // temps.heure (0 → 1) garde son sens, elle avance seulement moins vite le jour ; temps.jour compte les jours de lumière.
  RF.JOUR_SECONDES = 90;
  RF.LUMIERE = { jour: 600, nuit: 120, leve: .2, couche: .86 };
  RF.avancerTemps = function (T, dt) {
    const L = RF.LUMIERE, etendue = L.couche - L.leve;
    if (!Number.isFinite(T.vie)) T.vie = Number.isFinite(T.jour) ? T.jour : 1;   // ancienne sauvegarde : les deux comptes partent ensemble
    T.vie += dt / RF.JOUR_SECONDES;
    let jour = Number.isFinite(T.jour) ? T.jour : 1, reste = dt;
    while (reste > 1e-9) {
      const h = ((jour % 1) + 1) % 1, de_jour = h >= L.leve - 1e-9 && h < L.couche - 1e-9;
      const vitesse = de_jour ? etendue / L.jour : (1 - etendue) / L.nuit;
      const borne = de_jour ? L.couche - h : h < L.leve ? L.leve - h : 1 + L.leve - h;   // jusqu'au prochain changement d'allure
      const t = Math.min(reste, Math.max(1e-6, borne / vitesse));
      jour += t * vitesse; reste -= t;
    }
    T.jour = jour; T.heure = ((jour % 1) + 1) % 1;
  };

  // ---------- profils de pelage hérités de l'ancien module (un nom homonyme d'une société a été remplacé par « Sirocco ») ----------
  const NOMS_FONDATEURS = ['Nouk', 'Lumi', 'Plume', 'Silex', 'Châtaigne', 'Brume', 'Pollen', 'Ondine', 'Cassis', 'Sirocco', 'Tilleul', 'Pistache'];
  const APPARENCE = [['size', .72, 1.31], ['shape', 0, 1], ['length', .24, 1.45], ['density', .36, 1], ['softness', 0, 1], ['wave', 0, 1], ['tuft', 0, 1], ['gradient', 0, 1]];
  const TRAITS_ANCIENS = ['curiosity', 'caution', 'play', 'social', 'energy', 'sensitive', 'vocal', 'voice'];
  const P = [
    ['Nouk', { size: 1.04, shape: .62, length: .92, density: .9, softness: .72, wave: .28, tuft: .55, gradient: .58, pattern: 1, root: '#67331e', mid: '#b96734', tip: '#f7bf77', curiosity: .85, caution: .23, play: .89, social: .69, energy: .78, sensitive: .55, vocal: .64, voice: .23 }],
    ['Lumi', { size: .93, shape: .34, length: 1.12, density: .91, softness: .83, wave: .21, tuft: .34, gradient: .49, pattern: 3, root: '#816b5a', mid: '#c6aa87', tip: '#fff0cd', curiosity: .57, caution: .64, play: .53, social: .83, energy: .43, sensitive: .73, vocal: .58, voice: .72 }],
    ['Suie', { size: .96, shape: .83, length: 1.15, density: .83, softness: .88, wave: .15, tuft: .62, gradient: .3, pattern: 0, root: '#07070c', mid: '#15121e', tip: '#383049', curiosity: .65, caution: .9, play: .46, social: .32, energy: .82, sensitive: .92, vocal: .31, voice: .57 }],
    ['Mousse', { size: 1.21, shape: .13, length: .65, density: .98, softness: .44, wave: .55, tuft: .27, gradient: .72, pattern: 2, root: '#3c452b', mid: '#84925e', tip: '#d6c68b', curiosity: .43, caution: .26, play: .28, social: .95, energy: .22, sensitive: .39, vocal: .34, voice: .16 }],
    ['Ronce', { size: .82, shape: .93, length: 1.26, density: .73, softness: .69, wave: .83, tuft: .94, gradient: .86, pattern: 4, root: '#492938', mid: '#9d5762', tip: '#f8c5a1', curiosity: .95, caution: .12, play: .96, social: .75, energy: .96, sensitive: .47, vocal: .85, voice: .82 }],
    ['Neige', { size: .99, shape: .32, length: 1.21, density: .94, softness: .93, wave: .28, tuft: .39, gradient: .2, pattern: 5, root: '#9699a6', mid: '#d5d9de', tip: '#fff5ed', curiosity: .73, caution: .14, play: .66, social: .91, energy: .56, sensitive: .28, vocal: .53, voice: .66 }],
    ['Biscotte', { size: .78, shape: .36, length: .56, density: .9, softness: .68, wave: .18, tuft: .38, gradient: .8, pattern: 1, root: '#5a321d', mid: '#c8864d', tip: '#ffde9a', curiosity: .97, caution: .1, play: .93, social: .63, energy: .88, sensitive: .4, vocal: .76, voice: .68 }],
    ['Galène', { size: .89, shape: .41, length: .64, density: .91, softness: .6, wave: .1, tuft: .22, gradient: .41, pattern: 2, root: '#172533', mid: '#345876', tip: '#90abc0', curiosity: .82, caution: .87, play: .55, social: .33, energy: .51, sensitive: .79, vocal: .26, voice: .36 }],
    ['Praline', { size: 1.13, shape: .25, length: .91, density: .98, softness: .71, wave: .71, tuft: .67, gradient: .62, pattern: 3, root: '#4b2e31', mid: '#a26461', tip: '#eeb39a', curiosity: .57, caution: .46, play: .68, social: .98, energy: .56, sensitive: .6, vocal: .69, voice: .49 }],
    ['Sureau', { size: .74, shape: .56, length: 1.13, density: .82, softness: .88, wave: .64, tuft: .81, gradient: .46, pattern: 0, root: '#281935', mid: '#684568', tip: '#ce96c2', curiosity: .88, caution: .34, play: .97, social: .8, energy: .98, sensitive: .54, vocal: .48, voice: .91 }],
  ];
  const PELAGES = [[1, 1, 0, '#e9d8bd', false, false], [2, 1, 0, '#f8e9da', false, false], [1, 1, 0, '#8097a4', false, false], [3, 0, 2, '#babc85', true, true], [3, 0, 3, '#ecbd9e', true, false], [2, 0, 1, '#b6c3e3', false, true], [0, 1, 2, '#fff0c1', true, false], [0, 2, 4, '#c7c1ae', true, true], [3, 2, 1, '#eccab4', true, true], [2, 3, 3, '#dbbccf', true, true]];
  P.forEach((p, i) => { const [furType, furOther, marking, otherColor, twoTone, twoTexture] = PELAGES[i]; Object.assign(p[1], { furType, furOther, marking, otherColor, twoTone, twoTexture }); });
  for (const [i, t] of [[0, 4], [2, 5], [3, 7], [5, 6], [9, 5]]) P[i][1].furType = t;
  P.push(['Tilleul', Object.assign({}, P[3][1], { size: 1.04, furType: 4, furOther: 6, marking: 1, root: '#233832', mid: '#387866', tip: '#95d8aa', otherColor: '#e9cd7c', curiosity: .73, caution: .58, social: .91, voice: .38 })]);
  P.push(['Pistache', Object.assign({}, P[4][1], { size: .89, furType: 6, furOther: 3, twoTexture: true, marking: 3, root: '#563a1d', mid: '#b09644', tip: '#fff2a1', otherColor: '#53492d', social: .79, play: .82, energy: .75, voice: .72 })]);
  RF.PROFILS = P.map(([nom, p]) => ({ nom, profil: p }));
  const ALIGNEMENT_ANCIEN = [0, 1, 8, 7, 6, 9, 3, 5, 2, 4, 10, 11];
  const ANCIEN_NOM = new RegExp(String.fromCharCode(77, 105, 115, 116, 114, 97, 108), 'g'); // l'ancien nom de « Sirocco », dans les vieilles chroniques

  // Teintes par village pour les pelages tirés au hasard (le désert plus ocre, la forêt plus brune et verte).
  const TEINTES = {
    desert: [['#6b3a1c', '#c9844a', '#f6d29a'], ['#7a4b2a', '#d6a15e', '#fbe3b4'], ['#5e3324', '#b8673f', '#f2b989'], ['#80604a', '#cdb08a', '#fff1d2'], ['#4d2c1c', '#a35a2e', '#e9a866'], ['#8a6a54', '#e0c39c', '#fff8e6']],
    // forêt : robes naturelles et franches, racine sombre (lisibles de loin) — roux, fauve, châtaigne, crème, gris souris, brun, mousse, miel, prune
    foret: [['#4a1f0e', '#a4481e', '#eb9a5c'], ['#4f3216', '#a9773c', '#e8c48a'], ['#3a1c10', '#7c3b1e', '#c97e4c'], ['#6b5236', '#cdb28a', '#fbefd6'],
      ['#2e2a28', '#6e6662', '#bdb4aa'], ['#2a1a10', '#5c3b22', '#a87c52'], ['#26301a', '#5f6e34', '#b9b56e'], ['#5a3610', '#c48a2e', '#f4d27e'], ['#2c1424', '#6a3050', '#b77a92']],
    refuge: P.map(([, p]) => [p.root, p.mid, p.tip]),
  };

  function nettoyerProfil(o, base) {
    const p = Object.assign({}, base || RF.PROFILS[0].profil);
    if (!o || typeof o !== 'object' || Array.isArray(o)) return p;
    for (const [k, lo, hi] of APPARENCE) if (Number.isFinite(o[k])) p[k] = clamp(o[k], lo, hi);
    for (const k of TRAITS_ANCIENS) if (Number.isFinite(o[k])) p[k] = clamp(o[k], 0, 1);
    for (const k of ['root', 'mid', 'tip', 'otherColor']) if (typeof o[k] === 'string' && /^#[a-f\d]{6}$/i.test(o[k])) p[k] = o[k];
    if (Number.isInteger(o.pattern)) p.pattern = clamp(o.pattern, 0, 5);
    for (const [k, lim] of [['furType', 7], ['furOther', 7], ['marking', 4]]) if (Number.isInteger(o[k])) p[k] = clamp(o[k], 0, lim);
    for (const k of ['twoTone', 'twoTexture']) if (typeof o[k] === 'boolean') p[k] = o[k];
    return p;
  }

  // ---------- noms (repli : syllabes du petit inventaire de la langue ; la langue fournit RF.langue.nom) ----------
  const CONS = ['m', 'n', 'l', 'w', 'y', 'b', 'p', 't', 'k'], VOY = ['a', 'e', 'i', 'o', 'u'];
  function nomDeRepli(g) {
    const n = 2 + (g.suivant() < .25 ? 1 : 0); let s = '';
    for (let i = 0; i < n; i++) s += g.choisir(CONS) + g.choisir(VOY);
    return s[0].toUpperCase() + s.slice(1);
  }
  function nommer(monde, g) {
    const pris = new Set(monde.creatures.map((c) => c.nom));
    for (let essai = 0; essai < 40; essai++) {
      let nom = null;
      try { if (RF.langue && typeof RF.langue.nom === 'function' && !RF.langue._bouchon) nom = RF.langue.nom(monde, g); } catch (e) { nom = null; }
      if (!nom) nom = nomDeRepli(g);
      if (!pris.has(nom)) return nom;
    }
    return nomDeRepli(g) + monde.prochainId;
  }

  // ---------- créatures ----------
  // Seuils d'âge et taille : ceux de la société (RF.societe.AGE_ADULTE, AGE_ANCIEN ; elle les recalcule à chaque pas).
  const AGE_A = () => (RF.societe && RF.societe.AGE_ADULTE) || 28, AGE_V = () => (RF.societe && RF.societe.AGE_ANCIEN) || 85;
  function stadeDe(age) { return age < AGE_A() ? 'juvenile' : age < AGE_V() ? 'adulte' : 'ancien'; }
  function tailleDe(c) {
    if (c.fusion && Number.isFinite(c.fusion.taille)) return c.fusion.taille;
    const A = AGE_A();
    const croissance = c.stade === 'juvenile' ? .5 + .42 * clamp(c.age / A) : c.stade === 'ancien' ? 1.06 : .95 + .05 * clamp((c.age - A) / 10);
    const m = c.fusion ? (c.fusion.membres || []).length : 0;
    const fus = c.fusion ? Math.cbrt(Math.max(2, m)) : 1;
    return croissance * fus * clamp((c.profil && c.profil.size) || 1, .72, 1.31);
  }

  // Ajoute les champs transitoires attendus par le rendu (formes, contacts, ressort, brosses) et répare les absents.
  function preparerCreature(c) {
    const f = new Float32Array(12);
    if (c.formes && c.formes.length) for (let i = 0; i < 12; i++) f[i] = +c.formes[i] || 0; else f[0] = 1;
    c.formes = f;
    c.contacts = Array.isArray(c.contacts) ? c.contacts : [];
    c.ressort = Array.isArray(c.ressort) && c.ressort.length === 3 ? c.ressort : [0, 0, 0];
    c.brosses = [];
    for (const k of ['x', 'y', 'z', 'lacet', 'tangage', 'roulis', 'enduit', 'herisse', 'age']) if (!Number.isFinite(c[k])) c[k] = 0;
    c.stade = c.stade || stadeDe(c.age);
    c.profil = nettoyerProfil(c.profil, c.profil);
    if (!Number.isFinite(c.taille) || c.taille <= 0) c.taille = tailleDe(c);
    c.humeur = c.humeur || { plaisir: .5, eveil: .4 };
    c.besoins = c.besoins || { nourriture: .7, repos: .7, securite: .8, affection: .6, jeu: .6, curiosite: .5, estime: .5 };
    c.traits = c.traits || {};
    c.relations = c.relations || {};
    if (c.fusion === undefined) c.fusion = null;
    if (c.parent === undefined) c.parent = null;
    c.etat = c.etat || 'repos';
    return c;
  }

  function nouvelleCreature(monde, o) {
    o = o || {};
    const g = o.alea || RF.PCG((monde.graine || 1) * 977 + monde.prochainId * 131);
    const teintes = TEINTES[monde.village] || TEINTES.foret;
    const base = o.profil ? nettoyerProfil(o.profil) : (() => {
      const modele = g.choisir(RF.PROFILS).profil;
      const t = g.choisir(teintes);
      const p = nettoyerProfil(modele);
      p.root = t[0]; p.mid = t[1]; p.tip = t[2];
      for (const [k, lo, hi] of APPARENCE) p[k] = clamp(p[k] + (g.suivant() - .5) * (hi - lo) * .25, lo, hi);
      for (const k of TRAITS_ANCIENS) p[k] = clamp(p[k] + (g.suivant() - .5) * .4);
      p.furType = g.entier(8); p.pattern = g.entier(6);
      // quelques robes tachetées en forêt (taches mêlées dans la toison, couleur crème ou brun sombre)
      if (monde.village === 'foret' && g.suivant() < .18) { p.marking = 3; p.twoTone = true; p.otherColor = g.suivant() < .5 ? '#f3e6cc' : '#2b1c12'; }
      return p;
    })();
    const age = Number.isFinite(o.age) ? o.age : AGE_A() + 2 + g.suivant() * (AGE_V() - AGE_A()) * .6;
    const c = {
      id: 'c' + monde.prochainId++,
      nom: o.nom || nommer(monde, g),
      x: o.x || 0, y: 0, z: o.z || 0, lacet: g.suivant() * Math.PI * 2, tangage: 0, roulis: 0,
      enduit: 0, herisse: 0, profil: base, age, stade: stadeDe(age),
      famille: o.famille || null, parent: o.parent || null, fusion: o.fusion || null,
      traits: {
        curiosite: base.curiosity, prudence: base.caution, jeu: base.play, sociabilite: base.social, energie: base.energy,
        sensibilite: base.sensitive, loquacite: base.vocal, voix: base.voice,
        conformite: clamp(.55 + (g.suivant() - .5) * .8), creativite: clamp(.45 + (g.suivant() - .5) * .8), tendresse: clamp(.6 + (g.suivant() - .5) * .6),
      },
      specialite: null, voyou: false, dort: false, ne: monde.temps ? Math.floor(monde.temps.jour) : 1,
    };
    if (c.stade === 'juvenile' && c.traits.conformite < .3) c.voyou = true;
    preparerCreature(c);
    c.taille = tailleDe(c);
    return c;
  }

  // ---------- mondes ----------
  const HEURE_DOREE = .4;   // « jour doré » : l'heure à l'ouverture, toujours (la nuit se demande au bouton lune)
  RF.HEURE_DOREE = HEURE_DOREE;
  function mondeVide(village, graine) {
    return {
      version: 4, village, graine: graine >>> 0,
      temps: { t: 0, jour: 1.3, heure: .3, vitesse: 1 },
      creatures: [], familles: [], coutumes: [], langue: {}, decouvertes: [], chronique: [],
      bauge: { fruits: 0, capacite: 24 }, prochainId: 1,
    };
  }

  // Peuple un village de n habitants : des familles autour d'un individu fusionné (parent) et ses petits,
  // quelques adultes seuls et quelques anciens. La société (RF.societe.peupler) peut remplacer ceci.
  function peuplerParDefaut(monde, n) {
    const g = RF.PCG(monde.graine * 31 + 7);
    let fam = 0;
    while (monde.creatures.length < n) {
      const reste = n - monde.creatures.length;
      const idF = 'f' + ++fam;
      const famille = { id: idF, cellule: fam - 1, membres: [] };
      monde.familles.push(famille);
      if (reste >= 2 && g.suivant() < .8) {
        const membres = ['ancetre-' + monde.prochainId, 'ancetre-' + (monde.prochainId + 1)];
        const parent = nouvelleCreature(monde, { famille: idF, fusion: { membres }, age: AGE_A() + 4 + g.suivant() * (AGE_V() - AGE_A()) * .7, alea: g });
        monde.creatures.push(parent); famille.membres.push(parent.id);
        const petits = Math.min(reste - 1, 1 + g.entier(3));
        for (let i = 0; i < petits; i++) {
          const p = nouvelleCreature(monde, { famille: idF, parent: parent.id, age: g.suivant() * AGE_A() * .95, alea: g });
          monde.creatures.push(p); famille.membres.push(p.id);
        }
        if (monde.creatures.length < n && g.suivant() < .3) {
          const a = nouvelleCreature(monde, { famille: idF, age: AGE_V() + 2 + g.suivant() * 20, alea: g });
          monde.creatures.push(a); famille.membres.push(a.id);
        }
      } else {
        const solo = nouvelleCreature(monde, { famille: idF, age: AGE_A() + 1 + g.suivant() * (AGE_V() - AGE_A()) * .5, alea: g });
        monde.creatures.push(solo); famille.membres.push(solo.id);
      }
    }
  }

  function coutumesParDefaut(village) {
    const ordre = village === 'desert' ? 'anciens-dabord' : 'par-famille';
    return [
      { id: 'r1', genre: 'regle', cle: 'ordre-bauge', valeur: ordre, force: .7, histoire: [{ jour: 1, valeur: ordre }] },
      { id: 'r2', genre: 'regle', cle: 'petits-dabord', valeur: true, force: .9, histoire: [{ jour: 1, valeur: true }] },
      { id: 'r3', genre: 'regle', cle: 'nuit-calme', valeur: true, force: .6, histoire: [{ jour: 1, valeur: true }] },
      { id: 'r4', genre: 'regle', cle: 'salut', valeur: true, force: .5, histoire: [{ jour: 1, valeur: true }] },
      { id: 'q1', genre: 'rite', cle: 'ouverture-festin', valeur: ['ronde', 'etoile'], force: .7, histoire: [{ jour: 1, valeur: ['ronde', 'etoile'] }] },
      { id: 'q2', genre: 'rite', cle: 'salut-du-soir', valeur: ['cercle', 'chant'], force: .6, histoire: [{ jour: 1, valeur: ['cercle', 'chant'] }] },
    ];
  }

  function nouveauMonde(village, n, graine) {
    const m = mondeVide(village, graine == null ? (Date.now() ^ (Math.random() * 1e9)) >>> 0 : graine);
    if (RF.langue && !RF.langue._bouchon && typeof RF.langue.initialiser === 'function') { try { RF.langue.initialiser(m); } catch (e) { console.error('[RF] langue.initialiser', e); } }
    if (village === 'refuge') {
      // Le refuge : Nouk et Lumi (et les créatures de l'enfant, après migration).
      const k = Math.max(1, Math.min(12, n || 1));
      for (let i = 0; i < k; i++) {
        const src = RF.PROFILS[ALIGNEMENT_ANCIEN[i]] || RF.PROFILS[i % RF.PROFILS.length];
        m.creatures.push(nouvelleCreature(m, { nom: NOMS_FONDATEURS[i] || src.nom, profil: src.profil, age: AGE_A() + 8 + i * 3 }));
      }
      m.familles.push({ id: 'f1', cellule: 0, membres: m.creatures.map((c) => c.id) });
      m.creatures.forEach((c) => (c.famille = 'f1'));
      m.ouverture = { lumi: k >= 2, caresses: 0, t: 0 };   // Nouk seule au début ; Lumi arrive après quelques minutes ou de longues caresses
      m.temps.jour = 1 + HEURE_DOREE; m.temps.heure = HEURE_DOREE; m.temps.fige = HEURE_DOREE;
    } else {
      m.coutumes = coutumesParDefaut(village);
      const peupler = RF.societe && !RF.societe._bouchon && RF.societe.peupler;
      if (peupler) { try { RF.societe.peupler(m, n); } catch (e) { console.error('[RF] societe.peupler', e); } }
      if (!m.creatures.length) peuplerParDefaut(m, clamp(n | 0, 6, 80));
    }
    return m;
  }

  // Place chaque créature sans position dans la cellule de sa famille (ou au hasard sur le graphe).
  function placer(monde, decor) {
    if (!decor) return;
    const g = RF.PCG(monde.graine + 99);
    const cellules = decor.cellules || [];
    for (const c of monde.creatures) {
      if (c._place || (c.x || c.z)) continue;
      const fam = monde.familles.find((f) => f.id === c.famille);
      const cel = cellules.length ? cellules[(fam ? fam.cellule : g.entier(cellules.length)) % cellules.length] : null;
      const pt = cel && cel.places && cel.places.length ? cel.places[g.entier(cel.places.length)] : cel && cel.entree;
      if (pt) { c.x = pt.x + (g.suivant() - .5) * .3; c.y = pt.y || 0; c.z = pt.z + (g.suivant() - .5) * .3; }
      else { c.x = (g.suivant() - .5) * 16; c.z = (g.suivant() - .5) * 6; c.y = decor.hauteur ? decor.hauteur(c.x, c.z) : 0; }
      c._place = true;
    }
  }

  // ---------- racine, sérialisation ----------
  const reglagesParDefaut = () => ({ qualite: 'auto', vitesse: 1, son: true, habitants: 24, mouvementReduit: false, realisateur: false, photoHD: false, ecranAllume: true });
  function racineVide() {
    return { format: 'refuge-vivant', version: 4, actif: null, mondes: {}, reglages: reglagesParDefaut(), enfant: { vus: {} }, cree: Date.now() };
  }
  const etat = (RF.etat = { racine: racineVide() });
  Object.defineProperty(RF, 'monde', { get: () => etat.racine.mondes[etat.racine.actif] || null, configurable: true });

  function remplaceur(cle, v) {
    if (typeof cle === 'string' && cle[0] === '_') return undefined;
    if (typeof v === 'function') return undefined;
    if (ArrayBuffer.isView(v)) return Array.from(v, (x) => Math.round(x * 1000) / 1000);
    if (typeof v === 'number' && !Number.isFinite(v)) return 0;
    return v;
  }
  // La lignée (arbre des fusions) ne grossit pas sans fin : on oublie les plus anciennes entrées dont plus personne ne descend.
  function plafonnerLignee(r) {
    for (const m of Object.values(r.mondes || {})) {
      const l = m && m.lignee; if (!l) continue;
      const cles = Object.keys(l); if (cles.length <= 300) continue;
      const vivants = new Set((m.creatures || []).map((c) => c.id));
      const cites = new Set(); for (const c of m.creatures || []) { if (c.parent) cites.add(c.parent); for (const id of (c.fusion && c.fusion.membres) || []) cites.add(id); }
      let reste = cles.length - 300;
      for (const k of cles) { if (reste <= 0) break; if (!vivants.has(k) && !cites.has(k)) { delete l[k]; reste--; } }
    }
  }
  etat.serialiser = () => { try { plafonnerLignee(etat.racine); } catch (e) { /* ignoré */ } return JSON.stringify(etat.racine, remplaceur); };

  function reparerMonde(m, village) {
    const v = mondeVide(village, m && m.graine || 1);
    const r = Object.assign(v, m || {});
    r.village = village; r.version = 4;
    r.temps = Object.assign({ t: 0, jour: 1.3, heure: .3, vitesse: 1 }, r.temps || {});
    if (Number.isInteger(r.temps.jour) && r.temps.heure) r.temps.jour += r.temps.heure; // anciennes sauvegardes à jour entier
    for (const k of ['creatures', 'familles', 'coutumes', 'decouvertes', 'chronique']) if (!Array.isArray(r[k])) r[k] = [];
    r.creatures = r.creatures.filter((c) => c && typeof c === 'object' && typeof c.id === 'string').map(preparerCreature);
    r.chronique = r.chronique.slice(-200);
    if (village === 'refuge') {
      if (!r.ouverture) {
        // ancienne sauvegarde (avant l'ouverture « Nouk seule ») : Nouk seule d'abord ; les autres attendent dans la réserve et arrivent un à un
        const nouk = r.creatures.find((c) => c.nom === 'Nouk') || r.creatures[0];
        const reste = r.creatures.filter((c) => c !== nouk);
        r.ouverture = { lumi: false, caresses: 0, t: 0, t2: 0, reserve: reste };
        if (nouk) { r.creatures = [nouk]; for (const f of r.familles) f.membres = f.membres.filter((id) => id === nouk.id); }
      } else {
        r.ouverture = Object.assign({ lumi: false, caresses: 0, t: 0, t2: 0, reserve: [] }, r.ouverture);
        if (!Array.isArray(r.ouverture.reserve)) r.ouverture.reserve = [];
        if (r.creatures.length >= 2) r.ouverture.lumi = true;
      }
    }
    r.bauge = Object.assign({ fruits: 0, capacite: 24 }, r.bauge || {});
    let max = 0; for (const c of r.creatures) max = Math.max(max, parseInt(c.id.slice(1), 10) || 0);
    r.prochainId = Math.max(r.prochainId | 0, max + 1);
    return r;
  }

  etat.charger = function (obj) {
    if (!obj || typeof obj !== 'object') throw new Error('illisible');
    if (obj.format === 'nouk-lumi') return etat.charger(migrer(obj));
    if (obj.format !== 'refuge-vivant' || obj.version !== 4) throw new Error('format inconnu');
    const r = racineVide();
    r.reglages = Object.assign(reglagesParDefaut(), obj.reglages || {});
    r.enfant = Object.assign({ vus: {} }, obj.enfant || {});
    r.migre = obj.migre === true;
    r.cree = obj.cree || Date.now();
    for (const v of RF.VILLAGES) if (obj.mondes && obj.mondes[v]) r.mondes[v] = reparerMonde(obj.mondes[v], v);
    r.actif = RF.VILLAGES.includes(obj.actif) && r.mondes[obj.actif] ? obj.actif : null;
    etat.racine = r;
    RF.emit('etat:charge', {});
    return r;
  };

  // Ancien format (« nouk-lumi » v1 à v3) → racine v4 : les créatures de l'enfant deviennent les habitants du Refuge.
  function migrer(d) {
    if (!d || d.format !== 'nouk-lumi' || ![1, 2, 3].includes(d.version) || !Array.isArray(d.profiles) || !d.profiles.length) throw new Error('ancien format illisible');
    const r = racineVide();
    r.migre = true;
    const m = mondeVide('refuge', 3041);
    const membres = d.colony && Array.isArray(d.colony.members) ? d.colony.members : [];
    const n = clamp(Number.isInteger(d.count) ? d.count : d.profiles.length, 1, 12);
    for (let i = 0; i < n && i < d.profiles.length; i++) {
      const base = (RF.PROFILS[ALIGNEMENT_ANCIEN[i]] || RF.PROFILS[0]).profil;
      const s = membres[i] || {};
      const age = AGE_A() + 4 + (Number.isFinite(s.days) ? clamp(s.days, 0, 200) : 6); // les créatures de l'enfant restent des grands
      m.creatures.push(nouvelleCreature(m, { nom: NOMS_FONDATEURS[i], profil: nettoyerProfil(d.profiles[i], base), age }));
    }
    m.familles.push({ id: 'f1', cellule: 0, membres: m.creatures.map((c) => c.id) });
    m.creatures.forEach((c) => (c.famille = 'f1'));
    if (d.colony && Array.isArray(d.colony.history)) {
      m.chronique = d.colony.history.filter((t) => typeof t === 'string').slice(-30)
        .map((t) => ({ jour: 0, type: 'souvenir', acteurs: [], texte: t.replace(ANCIEN_NOM, 'Sirocco').slice(0, 200) }));
    }
    if (Number.isFinite(d.colony && d.colony.days)) m.temps.jour = 1.3 + Math.floor(d.colony.days);
    r.mondes.refuge = m;
    r.actif = null;
    if (['fine', 'balanced', 'light'].includes(d.quality)) r.reglages.qualite = { fine: 'fine', balanced: 'equilibree', light: 'legere' }[d.quality];
    return JSON.parse(JSON.stringify(r, remplaceur));
  }
  etat.migrer = migrer;

  etat.sauver = function () {
    try { localStorage.setItem(RF.CLE_STOCKAGE, etat.serialiser()); return true; } catch (e) { return false; }
  };
  etat.restaurer = function () {
    let brut = null;
    try { brut = localStorage.getItem(RF.CLE_STOCKAGE); } catch (e) { /* stockage bloqué */ }
    if (brut) { try { etat.charger(JSON.parse(brut)); return 'v4'; } catch (e) { console.warn('[RF] sauvegarde v4 illisible', e); } }
    let ancien = null;
    try { ancien = localStorage.getItem(RF.CLE_ANCIENNE); } catch (e) { /* rien */ }
    if (ancien) { try { etat.charger(migrer(JSON.parse(ancien))); etat.sauver(); return 'migre'; } catch (e) { console.warn('[RF] ancienne sauvegarde illisible', e); } }
    return null;
  };
  etat.exporter = () => etat.serialiser();
  etat.importer = function (texte) { const o = JSON.parse(texte); etat.charger(o); etat.sauver(); return etat.racine; };
  etat.oublier = function (village) { delete etat.racine.mondes[village]; if (etat.racine.actif === village) etat.racine.actif = null; etat.sauver(); };

  // Lumi arrive au refuge : elle entre par la porte et vient vers Nouk. Appelée par l'interface (caresses ou minutes écoulées).
  etat.faireArriverLumi = function (monde, decor) {
    monde = monde || RF.monde;
    if (!monde || monde.village !== 'refuge') return null;
    const o = monde.ouverture = Object.assign({ lumi: false, caresses: 0, t: 0, t2: 0, reserve: [] }, monde.ouverture || {});
    let c = null;
    if (o.reserve.length) { c = preparerCreature(o.reserve.shift()); }
    else if (!o.lumi) {
      const src = RF.PROFILS[ALIGNEMENT_ANCIEN[1]];
      c = nouvelleCreature(monde, { nom: NOMS_FONDATEURS[1], profil: Object.assign({}, src.profil), age: AGE_A() + 11 });
    }
    if (!c) return null;
    o.lumi = true; o.t2 = 0;
    c.famille = 'f1'; c.brosses = [];
    const fam = monde.familles.find((f) => f.id === 'f1'); if (fam && !fam.membres.includes(c.id)) fam.membres.push(c.id);
    const porte = decor && decor.cellules && decor.cellules[0] && decor.cellules[0].entree;
    const b = decor && decor.bornes;
    c.x = porte ? porte.x : b ? b.x1 : 2; c.z = porte ? porte.z + .3 : b ? b.z1 : 1.5; c.y = porte && porte.y || 0; c._place = true; c._yb = null;
    monde.creatures.push(c);
    RF.emit('voyage:arrivee', { acteurs: [c.id], lieu: { x: c.x, y: c.y, z: c.z }, texte: c.nom + ' arrive au refuge.' });
    return c;
  };

  etat.ouvrir = function (village, habitants, graine) {
    if (!etat.racine.mondes[village]) etat.racine.mondes[village] = nouveauMonde(village, habitants || etat.racine.reglages.habitants, graine);
    etat.racine.actif = village;
    RF.emit('monde:ouvert', { village });
    return RF.monde;
  };

  // Recherche par id (index reconstruit au besoin).
  let indexMonde = null, indexTaille = -1, indexRef = null;
  etat.creature = function (id) {
    const m = RF.monde; if (!m) return null;
    if (indexRef !== m.creatures || indexTaille !== m.creatures.length || !indexMonde) {
      indexMonde = new Map(m.creatures.map((c) => [c.id, c])); indexTaille = m.creatures.length; indexRef = m.creatures;
    }
    const c = indexMonde.get(id);
    if (c && c.id === id) return c;
    indexMonde = null; return m.creatures.find((x) => x.id === id) || null;
  };
  etat.ajouterCreature = function (c) { const m = RF.monde; preparerCreature(c); m.creatures.push(c); return c; };
  etat.retirerCreature = function (id) { const m = RF.monde; const i = m.creatures.findIndex((c) => c.id === id); return i >= 0 ? m.creatures.splice(i, 1)[0] : null; };

  Object.assign(etat, { nouvelleCreature, preparerCreature, nouveauMonde, placer, nettoyerProfil, stadeDe, tailleDe, TEINTES, NOMS_FONDATEURS });

  // ---------- modules attendus et bouchons ----------
  // nom : [fichier, agent] ; le bouchon est utilisé si le module n'a pas été défini à la fin du chargement.
  RF.MODULES = {
    rendu: ['rf-rendu.js', 'R'], fourrure: ['rf-fourrure.js', 'R'], corps: ['rf-corps.js', 'R'],
    kit: ['rf-kit-decor.js', 'D'], 'decors.desert': ['rf-decor-desert.js', 'D'], 'decors.foret': ['rf-decor-foret.js', 'F'],
    mouvement: ['rf-mouvement.js', 'E'], esprit: ['rf-esprit.js', 'E'], societe: ['rf-societe.js', 'E'], culture: ['rf-culture.js', 'E'],
    langue: ['rf-langue.js', 'L'], voix: ['rf-voix.js', 'L'], son: ['rf-son.js', 'L'],
  };
  RF.decors = RF.decors || {};
  RF.bouchons = {};
  RF.manquants = [];
  function lire(chemin) { return chemin.split('.').reduce((o, k) => (o ? o[k] : undefined), RF); }
  function ecrire(chemin, v) { const k = chemin.split('.'); const fin = k.pop(); let o = RF; for (const x of k) o = o[x] = o[x] || {}; o[fin] = v; }
  RF.completer = function () {
    RF.manquants = [];
    for (const nom of Object.keys(RF.MODULES)) {
      if (!lire(nom) && RF.bouchons[nom]) { const b = RF.bouchons[nom](); b._bouchon = true; ecrire(nom, b); RF.manquants.push(nom); }
    }
    if (!RF.decors.refuge && RF.bouchons['decors.refuge']) { const b = RF.bouchons['decors.refuge'](); b._bouchon = true; RF.decors.refuge = b; }
    if (RF.manquants.length) console.info('[RF] bouchons en place pour : ' + RF.manquants.join(', '));
    return RF.manquants;
  };
})();

/* ---------- Bouchons : remplaçants minimaux, conformes aux contrats, pour brancher sans attendre ----------
   Ils ne servent que si le vrai module manque. Le rendu de repli dessine une maquette 2D sur un canevas. */
(function () {
  'use strict';
  const RF = window.RF;
  const { clamp, damp, TAU } = RF.M;
  const B = RF.bouchons;

  // Décor de repli : une paroi au fond (z = -5) creusée de cellules sur trois étages, une place, une bauge au milieu.
  function decorDeRepli(village, graine) {
    const g = RF.PCG(graine || 1);
    const refuge = village === 'refuge';
    const nbCel = refuge ? 1 : 12;
    const cellules = [];
    for (let i = 0; i < nbCel; i++) {
      const etage = refuge ? 0 : i % 3, col = refuge ? 0 : Math.floor(i / 3);
      const x = refuge ? 0 : -10.5 + col * 7 + (etage === 1 ? 2.2 : 0), y = refuge ? 0 : etage * 1.7, z = refuge ? -1 : -5;
      const places = [];
      for (let k = 0; k < 6; k++) places.push({ x: x + (k - 2.5) * .45, y, z });
      cellules.push({ id: 'cel' + i, entree: { x, y, z: z + .6 }, places, centre: { x, y: y + .5, z }, rayon: 1.4 });
    }
    const points = [{ x: 0, y: 0, z: 1.5 }], aretes = [];
    cellules.forEach((c, i) => { points.push(c.entree); aretes.push([0, i + 1, c.entree.y > 0 ? 'steps' : 'walk']); });
    let fruits = 0;
    return {
      racine: null, village,
      bornes: refuge ? { x0: -4, x1: 4, z0: -2, z1: 3 } : { x0: -16, x1: 16, z0: -4.5, z1: 7 },
      nav: { points, aretes },
      cellules,
      bauge: { centre: { x: 0, y: 0, z: 2 }, rayon: 1.6, remplir(k) { fruits = k; } },
      agres: refuge ? [] : [{ id: 'a1', type: 'arche', ancres: [{ x: -6, y: 0, z: 3 }], animer() {} }, { id: 'a2', type: 'coulee', ancres: [{ x: 7, y: 0, z: 3.5 }], animer() {} }],
      sources: refuge ? [] : [{ id: 's1', type: 'arbre', pos: { x: -13, y: 0, z: 4 } }, { id: 's2', type: 'arbre', pos: { x: 13, y: 0, z: 4.5 } }],
      coupe() {}, hauteur: () => 0,
      ciel: village === 'desert' ? ['#f3c58f', '#fbe6c4'] : village === 'foret' ? ['#9cc6e0', '#e6f1e4'] : ['#3a2c2a', '#7a5e50'],
      sol: village === 'desert' ? '#d9a66a' : village === 'foret' ? '#7d9a52' : '#8a6a52',
      paroi: village === 'desert' ? '#b8693c' : village === 'foret' ? '#6a4a32' : '#5a4034',
      lumiere: null, _fruits: () => fruits, _g: g,
    };
  }
  B['decors.desert'] = () => ({ creer: (THREE, KIT, graine) => decorDeRepli('desert', graine) });
  B['decors.foret'] = () => ({ creer: (THREE, KIT, graine) => decorDeRepli('foret', graine) });
  B['decors.refuge'] = () => ({ creer: (THREE, KIT, graine) => decorDeRepli('refuge', graine) });
  B.kit = () => ({});
  B.fourrure = () => ({});
  B.corps = () => ({});

  // Rendu de repli : maquette 2D (vue de face légèrement plongeante), mêmes méthodes que le vrai moteur.
  B.rendu = () => ({
    creer(opts) {
      const cv = opts.canvas, ctx = cv.getContext('2d');
      let decor = null, w = 1, h = 1, dpr = 1;
      const cam = { x: 0, y: 1.5, z: 0, zoom: 1, cx: 0, cy: 1.5, czoom: 1, coupe: 0, ccoupe: 0 };
      let vue = 'village', cible = null;
      const echelle = () => Math.min(w / 34, h / 16) * cam.zoom;
      const proj = (p) => { const s = echelle(); return { x: w / 2 + (p.x - cam.x) * s, y: h * .62 - (p.y - cam.y) * s + (p.z || 0) * s * .35, s }; };
      function redim() { dpr = Math.min(2, window.devicePixelRatio || 1); w = cv.clientWidth || 1; h = cv.clientHeight || 1; cv.width = w * dpr; cv.height = h * dpr; }
      redim();
      return {
        nom: 'maquette 2D (bouchon)',
        chargerDecor(d) { decor = d; },
        redimensionner: redim,
        vue(nom, o) {
          vue = nom; o = o || {}; cible = o.cible || null;
          const z = { village: 1, coupe: 1.7, famille: 3.2, suivre: 3, bauge: 2.4, refuge: 2.6 }[nom] || 1;
          cam.czoom = z; cam.ccoupe = nom === 'coupe' || nom === 'famille' ? 1 : 0;
          if (o.position) { cam.cx = o.position.x; cam.cy = (o.position.y || 0) + .5; }
          else if (nom === 'village') { cam.cx = 0; cam.cy = 1.5; }
          else if (nom === 'bauge' && decor) { cam.cx = decor.bauge.centre.x; cam.cy = .6; }
        },
        deplacer(dx, dy) { const s = echelle(); cam.cx -= dx / s; cam.cy += dy / s; cible = null; },
        zoomer(r) { cam.czoom = clamp(cam.czoom / r, .7, 5); },
        choisir(x, y) {
          const m = RF.monde; if (!m) return null;
          let best = null, bd = 1e9;
          for (const c of m.creatures) {
            if (c._absent) continue;
            const p = proj(c); const r = .32 * c.taille * p.s + 10;
            const d = Math.hypot(p.x - x, p.y - (y + .25 * c.taille * p.s));
            if (d < r && d < bd) { bd = d; best = c; }
          }
          if (best) return { creature: best.id, point: { x: best.x, y: best.y + .3, z: best.z } };
          const s = echelle();
          return { sol: { x: cam.x + (x - w / 2) / s, y: 0, z: 1.5 } };
        },
        versEcran(p) { const q = proj(p); return { x: q.x, y: q.y, visible: q.x > -40 && q.x < w + 40 && q.y > -40 && q.y < h + 40 }; },
        image(dt, monde) {
          if (cible && monde) { const c = RF.etat.creature(cible); if (c) { cam.cx = c.x; cam.cy = c.y + .5; } }
          cam.x = damp(cam.x, cam.cx, 4, dt); cam.y = damp(cam.y, cam.cy, 4, dt); cam.zoom = damp(cam.zoom, cam.czoom, 4, dt);
          cam.coupe = damp(cam.coupe, cam.ccoupe, 3, dt);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const d = decor || { ciel: ['#888', '#ccc'], sol: '#777', paroi: '#555', cellules: [], bauge: { centre: { x: 0, y: 0, z: 0 }, rayon: 1 } };
          const nuit = monde ? Math.max(0, Math.cos((monde.temps.heure - .0) * TAU)) : 0;
          const gr = ctx.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, d.ciel[0]); gr.addColorStop(1, d.ciel[1]);
          ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
          const ps = proj({ x: 0, y: 0, z: -5 }), s = ps.s;
          ctx.fillStyle = d.paroi; ctx.fillRect(0, proj({ x: 0, y: 5.2, z: -5 }).y, w, ps.y - proj({ x: 0, y: 5.2, z: -5 }).y + 2);
          ctx.fillStyle = d.sol; ctx.fillRect(0, ps.y, w, h - ps.y);
          for (const c of d.cellules) {
            const p = proj(c.centre);
            ctx.fillStyle = 'rgba(30,18,10,' + (.35 + .5 * cam.coupe) + ')';
            ctx.beginPath(); ctx.ellipse(p.x, p.y, c.rayon * s, .65 * s, 0, 0, TAU); ctx.fill();
          }
          const pb = proj(d.bauge.centre);
          ctx.fillStyle = '#5a3b22'; ctx.beginPath(); ctx.ellipse(pb.x, pb.y, d.bauge.rayon * s, d.bauge.rayon * s * .3, 0, 0, TAU); ctx.fill();
          if (monde) {
            const k = monde.bauge.fruits / monde.bauge.capacite;
            ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(pb.x, pb.y - 2, d.bauge.rayon * s * .9 * k, d.bauge.rayon * s * .22 * k, 0, 0, TAU); ctx.fill();
            const liste = monde.creatures.filter((c) => !c._absent).slice().sort((a, b) => a.z - b.z);
            for (const c of liste) {
              const p = proj(c), r = .26 * c.taille * s;
              const sq = 1 + (c.formes[1] || 0) * .5 - (c.formes[2] || 0) * .35;
              ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(p.x, proj({ x: c.x, y: 0, z: c.z }).y, r * 1.1, r * .3, 0, 0, TAU); ctx.fill();
              const g2 = ctx.createRadialGradient(p.x - r * .3, p.y - r * 1.3, r * .2, p.x, p.y - r, r * 1.3);
              g2.addColorStop(0, c.profil.tip); g2.addColorStop(.6, c.profil.mid); g2.addColorStop(1, c.profil.root);
              ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(p.x, p.y - r / sq, r * sq, r / sq, 0, 0, TAU); ctx.fill();
              if (c.enduit > .05) { ctx.fillStyle = 'rgba(190,40,50,' + c.enduit * .5 + ')'; ctx.fill(); }
              if (c.fusion) { ctx.strokeStyle = 'rgba(255,240,200,.7)'; ctx.lineWidth = 2; ctx.stroke(); }
            }
          }
          if (nuit > .3) { ctx.fillStyle = 'rgba(10,15,40,' + (nuit - .3) * .7 + ')'; ctx.fillRect(0, 0, w, h); }
        },
        detruire() {},
      };
    },
  });

  // Mouvement et esprit de repli : on flâne, on dort la nuit dans sa cellule, on sautille.
  B.mouvement = () => ({
    pas(dt, monde, decor) {
      if (!decor) return;
      const bo = decor.bornes || { x0: -15, x1: 15, z0: -4, z1: 6 };
      for (const c of monde.creatures) {
        if (c._absent) continue;
        if (!c._but) c._but = { x: c.x, y: 0, z: c.z, t: 0 };
        const dx = c._but.x - c.x, dz = c._but.z - c.z, d = Math.hypot(dx, dz);
        const v = (c.stade === 'juvenile' ? 1.3 : c.stade === 'ancien' ? .6 : 1) * (c.dort ? 0 : .9);
        if (d > .05) { c.x += dx / d * Math.min(d, v * dt); c.z += dz / d * Math.min(d, v * dt); c.lacet = Math.atan2(dx, dz); }
        c._saut = (c._saut || 0) + dt * (d > .05 ? 6 : 0);
        c.y = damp(c.y, c._but.y + (d > .05 ? Math.abs(Math.sin(c._saut)) * .15 : 0), 10, dt);
        c.formes[1] = damp(c.formes[1], c.dort ? .8 : 0, 3, dt);
        c.x = clamp(c.x, bo.x0, bo.x1); c.z = clamp(c.z, bo.z0, bo.z1);
        c.enduit = Math.max(0, c.enduit - dt / 30);
      }
    },
  });
  B.esprit = () => ({
    pas(dt, monde, decor) {
      if (!decor) return;
      const nuit = monde.temps.heure > .85 || monde.temps.heure < .2;
      const bo = decor.bornes || { x0: -15, x1: 15, z0: -4, z1: 6 };
      for (const c of monde.creatures) {
        if (c._absent) continue;
        c._pense = (c._pense || Math.random() * 3) - dt;
        if (c._pense > 0) continue;
        c._pense = 2 + Math.random() * 5;
        const fam = monde.familles.find((f) => f.id === c.famille);
        const cel = decor.cellules[(fam ? fam.cellule : 0) % Math.max(1, decor.cellules.length)];
        if (nuit && cel) { const p = cel.places[Math.floor(Math.random() * cel.places.length)]; c._but = { x: p.x, y: p.y, z: p.z }; c.dort = Math.hypot(p.x - c.x, p.z - c.z) < 1; c.etat = 'dodo'; }
        else { c.dort = false; c.etat = 'balade'; c._but = { x: bo.x0 + Math.random() * (bo.x1 - bo.x0), y: 0, z: bo.z0 + 1 + Math.random() * (bo.z1 - bo.z0 - 1) }; }
      }
    },
    toucher(c, geste) {
      if (geste === 'reveil') { c.dort = false; c._pense = 0; }
      if (geste === 'caresse') c.humeur.plaisir = clamp(c.humeur.plaisir + .02);
      if (geste === 'fruit') { c.besoins.nourriture = clamp(c.besoins.nourriture + .3); c.enduit = Math.min(1, c.enduit + .4); }
    },
  });
  // Société de repli : les fruits arrivent dans la bauge ; pleine, on fait la fête ; de temps en temps une fusion puis une naissance.
  B.societe = () => {
    let tFruit = 4, tFus = 50, festin = 0;
    return {
      pas(dt, monde, decor) {
        if (monde.village === 'refuge' || !decor) return;
        const b = monde.bauge;
        if (festin > 0) {
          festin -= dt;
          if (festin <= 0) { b.fruits = 0; RF.emit('festin:fin', { lieu: decor.bauge.centre }); monde.creatures.forEach((c) => (c.enduit = 1)); }
          return;
        }
        tFruit -= dt;
        if (tFruit <= 0) {
          tFruit = 3 + Math.random() * 4;
          const c = monde.creatures[Math.floor(Math.random() * monde.creatures.length)];
          b.fruits = Math.min(b.capacite, b.fruits + 1);
          if (decor.bauge.remplir) decor.bauge.remplir(b.fruits / b.capacite);
          RF.emit('bauge:fruit', { acteurs: c ? [c.id] : [], fruits: b.fruits });
          if (b.fruits >= b.capacite) { festin = 25; RF.emit('bauge:pleine', { lieu: decor.bauge.centre }); RF.emit('festin:debut', { lieu: decor.bauge.centre, acteurs: monde.creatures.filter((c) => c.stade === 'juvenile').map((c) => c.id) }); }
        }
        tFus -= dt;
        if (tFus <= 0) {
          tFus = 80 + Math.random() * 60;
          const adultes = monde.creatures.filter((c) => c.stade === 'adulte' && !c.fusion && !c._absent);
          if (adultes.length >= 2 && monde.creatures.length < 80) {
            const [a, bb] = adultes.sort(() => Math.random() - .5);
            const f = RF.etat.nouvelleCreature(monde, { nom: a.nom.slice(0, 2) + bb.nom.slice(-2).toLowerCase(), famille: a.famille, age: Math.max(a.age, bb.age), fusion: { membres: [a.id, bb.id] }, x: (a.x + bb.x) / 2, z: (a.z + bb.z) / 2 });
            f.profil.mid = a.profil.mid; f.profil.tip = bb.profil.tip;
            RF.etat.retirerCreature(a.id); RF.etat.retirerCreature(bb.id);
            (monde.anciens = monde.anciens || []).push({ id: a.id, nom: a.nom, profil: a.profil, devenu: f.id }, { id: bb.id, nom: bb.nom, profil: bb.profil, devenu: f.id });
            RF.etat.ajouterCreature(f);
            RF.emit('fusion', { acteurs: [a.id, bb.id], resultat: f.id, noms: [a.nom, bb.nom], lieu: { x: f.x, y: 0, z: f.z } });
            setTimeout(() => {
              if (RF.monde !== monde) return;
              const p = RF.etat.nouvelleCreature(monde, { famille: f.famille, parent: f.id, age: 0, x: f.x + .4, z: f.z });
              p.profil.mid = f.profil.mid; RF.etat.ajouterCreature(p);
              RF.emit('naissance', { acteurs: [f.id], petits: [p.id], lieu: { x: p.x, y: 0, z: p.z } });
            }, 12000);
          }
        }
      },
      peupler: null,
    };
  };
  B.culture = () => ({ pas() {} });
  B.langue = () => ({
    dire(locuteur, cadre) { const n = 1 + Math.floor(Math.random() * 3); return { sons: Array.from({ length: n }, () => ({ genre: ['couinement', 'soupir', 'ronron', 'grognement'][Math.floor(Math.random() * 4)], hauteur: Math.random(), duree: .2 + Math.random() * .3 })), sens: (cadre && cadre.sens) || 'salut', geste: 'boule' }; },
    entendre() {},
  });
  B.voix = () => ({ jouer() {}, ronron() {}, ecouter() {} });
  B.son = () => ({ demarrer() {}, couper() {}, ambiance() {}, clic() {} });
})();
