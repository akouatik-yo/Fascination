/* Voyages — brique « echantillon » : l'objet qu'on passe d'un module à l'autre (kit du chimiste, cultures, microscopes).
   Un échantillon est un objet JSON versionné. Son évolution dans le temps est une FONCTION PURE : etat(e, tMs).
   Aucun calcul en tâche de fond : on range une culture, on la retrouve plus tard, avancée.
   Interface complète : LISEZ-MOI.md.

   ECHANTILLON.creer(partiel)               → échantillon complet (valeurs par défaut)
   ECHANTILLON.depuisEspece(cle, options?)  → lame / boîte prête (tiroir de départ), d'après ESPECES_REF
   ECHANTILLON.pretsPour(appareil)          → liste d'échantillons prêts pour cet appareil
   ECHANTILLON.valider(e)                   → { ok, erreurs[] }        ECHANTILLON.migrer(obj) → échantillon v1
   ECHANTILLON.compatible(e, appareil)      → { niveau:'ok'|'degrade'|'impossible', effets, raisons[] }
   ECHANTILLON.etat(e, tMs)                 → { etat, ageS, facteur, populations:[{espece,N,part}], evenements[], mort }
   ECHANTILLON.ranger(e) / sortir(id) / liste() / supprimer(id) / surChangement(fn)   (tiroir commun, localStorage)
   ECHANTILLON.exporter(e) → texte JSON     ECHANTILLON.importer(texte) → échantillon (ou lève une erreur claire)
   ECHANTILLON.APPAREILS, SUPPORTS, MILIEUX, VERSION
*/
(function (g) {
  'use strict';
  var VERSION = 1;
  var APPAREILS = ['stereo', 'droit', 'inverse', 'meb', 'met'];
  var SUPPORTS = ['lame', 'lame-creuse', 'boite-petri', 'flasque', 'plot-meb', 'grille-met'];
  var MONTAGES = ['frais', 'goutte-pendante', 'frottis', 'ecrasement', 'coupe', 'aucun'];
  var MILIEUX = ['eau', 'eau-salee', 'glycerine', 'methylcellulose', 'milieu-culture', 'resine', 'air'];
  var CLE = 'voyages.echantillons';
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var copie = function (o) { return JSON.parse(JSON.stringify(o)); };
  var ESP = function () { return (g.ESPECES_REF && g.ESPECES_REF.ESPECES) || {}; };
  var uid = function () { return 'e' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); };

  function creer(p) {
    p = p || {};
    var e = {
      v: VERSION, id: p.id || uid(), nom: p.nom || 'Échantillon', cree_le: p.cree_le || Date.now(),
      origine: Object.assign({ module: 'microcosmes', ref: null }, p.origine),
      sujet: Object.assign({ genre: 'vegetal', espece: null, part: null }, p.sujet),
      support: p.support || 'lame',
      preparation: Object.assign({
        montage: 'frais', epaisseur_um: 20, milieu: 'eau', fixation: null, sechage: null, metallisation: null,
        lamelle: true, huile: false, defauts: { bulles: 0, poussieres: 0, plis: 0, rayures: 0 }
      }, p.preparation),
      colorations: p.colorations ? copie(p.colorations) : [],
      vivant: p.vivant ? Object.assign({
        etat: 'vivant', depuis: Date.now(), temperature_C: 20,
        milieu: { nutriments: 1, pH: 7, O2: 1 }, populations: [], evenements: []
      }, copie(p.vivant)) : null,
      vue: Object.assign({ graine: Math.floor(Math.random() * 2147483647), zones: [] }, p.vue)
    };
    e.preparation.defauts = Object.assign({ bulles: 0, poussieres: 0, plis: 0, rayures: 0 }, e.preparation.defauts);
    return e;
  }

  /* Échantillons prêts : ce que contient le tiroir au départ (le kit du chimiste en fabriquera d'autres). */
  var PRETS = {
    stereo: ['tete-mouche', 'aile-papillon', 'etamine', 'sable', 'sel', 'plume', 'daphnie'],
    droit: ['elodee', 'oignon', 'stomates', 'spirogyre', 'sang-grenouille', 'paramecie', 'euglene', 'volvox', 'rotifere', 'tardigrade', 'vorticelle', 'amibe', 'stentor', 'nematode', 'daphnie'],
    inverse: ['fibroblastes', 'neurones', 'cardiomyocytes', 'macrophages', 'cicatrisation', 'adipocytes', 'organoide', 'mitose', 'vaisseaux', 'levures', 'yaourt'],
    meb: ['gecko', 'diatomee', 'morpho', 'lotus', 'pollen', 'requin', 'radiolaire', 'mouche', 'coccolithophore', 'bois', 'nacre'],
    met: ['chloroplaste', 'muscle', 'mitochondrie']
  };
  var GENRE = { elodee: 'vegetal', oignon: 'vegetal', stomates: 'vegetal', spirogyre: 'vegetal', 'sang-grenouille': 'cellules', yaourt: 'bacteries', levures: 'levures',
    paramecie: 'protiste', euglene: 'protiste', volvox: 'protiste', rotifere: 'animal', tardigrade: 'animal', vorticelle: 'protiste', amibe: 'protiste', stentor: 'protiste', nematode: 'animal', daphnie: 'animal',
    sable: 'mineral', sel: 'mineral', gecko: 'animal', diatomee: 'protiste', morpho: 'animal', lotus: 'vegetal', pollen: 'vegetal', requin: 'animal', radiolaire: 'protiste', mouche: 'animal',
    coccolithophore: 'protiste', bois: 'vegetal', nacre: 'materiau', chloroplaste: 'vegetal', muscle: 'cellules', mitochondrie: 'cellules', plume: 'animal', etamine: 'vegetal', 'tete-mouche': 'animal', 'aile-papillon': 'animal' };
  var NAGEURS = { paramecie: 1, euglene: 1, volvox: 1, rotifere: 1, tardigrade: 1, vorticelle: 1, amibe: 1, stentor: 1, nematode: 1, daphnie: 1, levures: 1, yaourt: 1 };

  function depuisEspece(cle, o) {
    o = o || {};
    var s = ESP()[cle]; if (!s) throw new Error('Espèce inconnue : ' + cle);
    var app = o.appareil || s.appareil;
    var cult = app === 'inverse';
    var p = { nom: s.nom, origine: { module: 'microcosmes', ref: 'pret:' + cle }, sujet: { genre: GENRE[cle] || 'cellules', espece: cle, part: null } };
    if (app === 'meb') {
      p.support = 'plot-meb';
      p.preparation = { montage: 'aucun', epaisseur_um: 0, milieu: 'air', fixation: 'glutaraldehyde', sechage: 'point-critique', metallisation: { metal: 'or', nm: 10 }, lamelle: false };
    } else if (app === 'met') {
      p.support = 'grille-met';
      p.preparation = { montage: 'coupe', epaisseur_um: 0.07, milieu: 'resine', fixation: 'glutaraldehyde', sechage: null, lamelle: false };
      p.colorations = [{ nom: 'acetate-uranyle', cible: 'tout', couleur: '#1a1a1a', intensite: 0.8 }];
    } else if (cult) {
      p.support = 'boite-petri';
      p.preparation = { montage: 'aucun', epaisseur_um: 3000, milieu: 'milieu-culture', lamelle: false };
    } else if (app === 'stereo') {
      p.support = 'lame'; p.preparation = { montage: 'aucun', epaisseur_um: 0, milieu: 'air', lamelle: false };
    } else {
      p.support = 'lame';
      p.preparation = { montage: 'frais', epaisseur_um: NAGEURS[cle] ? 150 : 12, milieu: 'eau', lamelle: true };
      if (cle === 'sang-grenouille') { p.preparation.montage = 'frottis'; p.preparation.fixation = 'ethanol'; p.preparation.milieu = 'air'; p.preparation.epaisseur_um = 5; p.colorations = [{ nom: 'giemsa', cible: 'noyaux', couleur: '#6a3d9a', intensite: 0.8 }]; }
    }
    if ((app === 'droit' || app === 'inverse') && !p.preparation.fixation && (s.vivant || s.croissance || cle === 'elodee')) {
      var cr = s.croissance;
      p.vivant = {
        etat: 'vivant', depuis: Date.now(), temperature_C: cult ? 37 : (s.vivant ? s.vivant.T_opt : 20),
        milieu: { nutriments: 1, pH: 7, O2: 1 },
        populations: [{ espece: cle, N0: cr && cr.Nmax ? Math.round(cr.Nmax / 1000) : 20, doublement_min: cr ? cr.doublement_min : 0, Nmax: cr ? cr.Nmax : 0, mobilite: s.vivant ? s.vivant.vitesse_um_s : 0 }],
        evenements: []
      };
    }
    if (app === 'meb' || app === 'met') p.vivant = null;
    return creer(Object.assign(p, o.surcharge || {}));
  }
  function pretsPour(app) { return (PRETS[app] || []).filter(function (k) { return ESP()[k]; }).map(function (k) { var e = depuisEspece(k, { appareil: app }); e.id = 'pret-' + app + '-' + k; e.cree_le = 0; return e; }); }

  function valider(e) {
    var er = [];
    if (!e || typeof e !== 'object') return { ok: false, erreurs: ['Ce n\'est pas un échantillon.'] };
    if (e.v !== VERSION) er.push('Version inconnue : ' + e.v);
    if (!e.id) er.push('Pas d\'identifiant.');
    if (!e.sujet || !e.sujet.genre) er.push('Sujet manquant.');
    if (SUPPORTS.indexOf(e.support) < 0) er.push('Support inconnu : ' + e.support);
    if (!e.preparation) er.push('Préparation manquante.');
    else if (!(e.preparation.epaisseur_um >= 0)) er.push('Épaisseur invalide.');
    if (e.vivant && ['vivant', 'dormant', 'mort', 'fixe'].indexOf(e.vivant.etat) < 0) er.push('État du vivant inconnu.');
    return { ok: !er.length, erreurs: er };
  }
  function migrer(o) {
    if (!o || typeof o !== 'object') throw new Error('Échantillon illisible.');
    var v = o.v || 0;
    if (v > VERSION) throw new Error('Cet échantillon vient d\'une version plus récente de l\'atelier.');
    return creer(o); // v1 : on complète simplement les champs manquants
  }

  /* Effets : charge (MEB, 0..1), trouble (0..1, matière trop épaisse), mort, detruit, huile_manquante, lamelle_manquante, fond_noir_possible */
  function compatible(e, app) {
    var r = [], fx = { charge: 0, trouble: 0, mort: false, detruit: false, sansLamelle: false, huileManquante: false };
    var P = e.preparation, niv = 'ok';
    var bas = function (n) { if (niv === 'ok') niv = 'degrade'; r.push(n); };
    var non = function (n) { niv = 'impossible'; r.push(n); };
    var bio = ['mineral', 'materiau'].indexOf(e.sujet.genre) < 0;
    if (app === 'droit') {
      if (e.support === 'plot-meb' || e.support === 'grille-met') non('Ce support ne va pas sous un microscope à lumière.');
      else if (e.support === 'boite-petri' || e.support === 'flasque') bas('Une boîte est trop haute pour la platine : pose plutôt une lame.');
      if (!P.lamelle && P.montage !== 'aucun') { fx.sansLamelle = true; bas('Sans lamelle, l\'image est floue à fort grossissement.'); }
      if (P.epaisseur_um > 30 && (P.montage === 'coupe' || P.montage === 'ecrasement')) { fx.trouble = clamp((P.epaisseur_um - 30) / 120, 0, 0.8); bas('C\'est trop épais : l\'image reste trouble.'); }
      if (P.huile === false && P.huile_requise) fx.huileManquante = true;
    } else if (app === 'stereo') {
      if (e.support === 'plot-meb' || e.support === 'grille-met') non('Trop petit pour la loupe.');
      if (P.lamelle) bas('Pas besoin de lamelle ici : pose l\'objet tel quel.');
    } else if (app === 'inverse') {
      if (e.support === 'plot-meb' || e.support === 'grille-met') non('Ce support ne va pas sous ce microscope.');
      else if (e.support === 'lame') bas('Une lame va, mais ce microscope aime surtout les boîtes de culture.');
      if (e.vivant && e.vivant.temperature_C < 30 && e.vivant.etat === 'vivant') bas('Il fait froid : les cellules vont ralentir.');
    } else if (app === 'meb') {
      if (e.support !== 'plot-meb') { if (e.support === 'grille-met') non('Une grille de cuivre va dans le microscope à transmission.'); else bas('Il faut coller l\'échantillon sur un plot.'); }
      if (niv !== 'impossible') {
        if (e.vivant && e.vivant.etat === 'vivant') { fx.mort = true; fx.detruit = true; bas('Le vide du microscope tuerait un être vivant : il faut le fixer et le sécher avant.'); }
        if (bio) {
          if (!P.fixation) { fx.detruit = true; bas('Sans fixation, l\'échantillon s\'effondre dans le vide.'); }
          if (!P.sechage) { fx.detruit = true; bas('Il faut le sécher, sinon il bout et se ride dans le vide.'); }
          if (!P.metallisation) { fx.charge = 0.8; bas('Sans couche d\'or, l\'échantillon se charge d\'électricité : l\'image bave et dérive.'); }
        }
      }
    } else if (app === 'met') {
      if (e.support !== 'grille-met') non('Il faut une coupe ultrafine déposée sur une grille de cuivre.');
      else if (P.montage !== 'coupe' || P.epaisseur_um > 0.2) non('Trop épais : les électrons ne le traversent pas. Il faut une coupe d\'environ 70 nanomètres.');
      else if (e.vivant && e.vivant.etat === 'vivant') { fx.mort = true; bas('Une coupe est fixée : rien n\'y bouge.'); }
    } else non('Appareil inconnu : ' + app);
    return { niveau: niv, effets: fx, raisons: r };
  }

  /* Facteur de vitesse du vivant selon la température (Q10 ≈ 2 jusqu'à l'optimum, déclin au-delà). */
  function facteurT(T, c) {
    if (!c) return 1;
    if (T <= c.T_min) return 0;
    if (T >= c.T_max) return -1; // létal
    if (T <= c.T_opt) return Math.pow(2, (T - c.T_opt) / 10) * clamp((T - c.T_min) / 4, 0, 1);
    return clamp(1 - (T - c.T_opt) / (c.T_max - c.T_opt) * 0.7, 0.3, 1);
  }
  function etat(e, tMs) {
    var v = e.vivant;
    if (!v) return { etat: 'inerte', ageS: 0, facteur: 0, populations: [], evenements: [], mort: false };
    var ageS = Math.max(0, (tMs - v.depuis) / 1000);
    if (v.etat === 'mort' || v.etat === 'fixe') return { etat: v.etat, ageS: ageS, facteur: 0, populations: v.populations.map(function (p) { return { espece: p.espece, N: p.N0, part: 1 }; }), evenements: v.evenements.filter(function (x) { return x.t <= ageS; }), mort: v.etat === 'mort' };
    var mort = false, pops = v.populations.map(function (p) {
      var s = ESP()[p.espece], c = (s && s.croissance) || { T_opt: 30, T_min: 5, T_max: 40 }, f = facteurT(v.temperature_C, c);
      var vie = s && s.vivant; if (vie && f !== -1) { var f2 = facteurT(v.temperature_C, { T_min: vie.T_min, T_opt: vie.T_opt, T_max: vie.T_mort }); if (f2 === -1) f = -1; }
      var N = p.N0;
      if (f === -1) { mort = true; N = 0; }
      else if (p.doublement_min > 0 && p.Nmax > 0 && f > 0) {
        var gens = ageS / 60 / (p.doublement_min / f) * clamp(v.milieu.nutriments, 0, 1);
        N = p.Nmax / (1 + (p.Nmax / Math.max(p.N0, 1) - 1) * Math.exp(-gens * Math.LN2)); // logistique
      }
      return { espece: p.espece, N: N, part: p.Nmax ? N / p.Nmax : 1, facteur: f };
    });
    var d = v.etat === 'dormant' ? 'dormant' : (mort ? 'mort' : 'vivant');
    var f0 = pops.length ? Math.max.apply(null, pops.map(function (p) { return p.facteur; })) : 1;
    return { etat: d, ageS: ageS, facteur: mort ? 0 : (v.etat === 'dormant' ? 0 : Math.max(f0, 0)), populations: pops, evenements: v.evenements.filter(function (x) { return x.t <= ageS; }), mort: mort };
  }

  /* Tiroir commun */
  var mem = {}, ecout = [];
  function lire() { try { var t = localStorage.getItem(CLE); if (t) return JSON.parse(t); } catch (x) { } return null; }
  function ecrire(o) { mem = o; try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (x) { } ecout.forEach(function (f) { try { f(); } catch (x) { } }); }
  function base() { var o = lire(); return o && o.items ? o : { v: 1, items: Object.keys(mem).length && mem.items ? mem.items : {} }; }
  function ranger(e) { var b = base(); e = migrer(e); b.items[e.id] = e; ecrire(b); return e.id; }
  function sortir(id) { var b = base(); return b.items[id] ? migrer(b.items[id]) : null; }
  function liste() { var b = base(); return Object.keys(b.items).map(function (k) { return b.items[k]; }).sort(function (a, c) { return c.cree_le - a.cree_le; }); }
  function supprimer(id) { var b = base(); delete b.items[id]; ecrire(b); }
  function exporter(e) { return JSON.stringify({ voyages: 'echantillon', e: e }); }
  function importer(t) {
    var o; try { o = JSON.parse(t); } catch (x) { throw new Error('Ce texte n\'est pas un échantillon.'); }
    if (!o || o.voyages !== 'echantillon' || !o.e) throw new Error('Ce texte n\'est pas un échantillon.');
    var e = migrer(o.e); e.id = uid(); var v = valider(e); if (!v.ok) throw new Error(v.erreurs[0]); return e;
  }

  var API = { VERSION: VERSION, APPAREILS: APPAREILS, SUPPORTS: SUPPORTS, MONTAGES: MONTAGES, MILIEUX: MILIEUX, creer: creer, depuisEspece: depuisEspece, pretsPour: pretsPour,
    valider: valider, migrer: migrer, compatible: compatible, etat: etat, facteurT: facteurT, ranger: ranger, sortir: sortir, liste: liste, supprimer: supprimer,
    surChangement: function (f) { ecout.push(f); }, exporter: exporter, importer: importer };
  g.ECHANTILLON = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
