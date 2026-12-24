/* Voyages — Laboratoire : échanges avec Microcosmes (lames préparées) et Cultures (boîtes ensemencées), par la brique « echantillon ».
   Lame : une goutte d'échantillon (pipette), une coloration (bleu de méthylène, lugol, éosine), la lamelle → « Voir au microscope ».
   Boîte de Petri : on y dépose un échantillon vivant → « Envoyer aux Cultures ». */
(function () {
  'use strict';
  var LB = window.LB, S = LB.scene, T = LB.TYPES, G = LB.gestes, E = LB.echange = {};
  // échantillons de départ : propres à ce module (ils n'entrent pas dans la chimie)
  var ECH = {
    ech_mare: { nom: 'Eau de mare', etat: 'liquide', couleur: '#b9c9a0', opacite: 0.35, danger: 0, espece: 'paramecie', genre: 'protistes', germe: 'mixte', note: 'Une goutte d\'eau de mare grouille de vie.' },
    ech_levures: { nom: 'Levures en suspension', etat: 'liquide', couleur: '#e9dcc0', opacite: 0.7, danger: 0, espece: 'levures', genre: 'levures', germe: 'levures', note: 'Levure de boulanger délayée dans de l\'eau sucrée tiède.' },
    ech_yaourt: { nom: 'Yaourt dilué', etat: 'liquide', couleur: '#f2f0e6', opacite: 0.85, danger: 0, espece: 'yaourt', genre: 'bacteries', germe: 'strepto', note: 'Les bactéries du yaourt, délayées dans un peu d\'eau.' },
    ech_oignon: { nom: 'Pelure d\'oignon (eau)', etat: 'liquide', couleur: '#e9d7d0', opacite: 0.2, danger: 0, espece: 'oignon', genre: 'cellules', note: 'Une fine peau d\'oignon flottant dans l\'eau.' }
  };
  // La chimie ne garde que ce qu'elle connaît : sans cette fiche inerte, elle vidait le pot d'échantillon au bout d'un quart de seconde et la pipette n'aspirait rien.
  Object.keys(ECH).forEach(function (k) {
    var f = LB.REACTIFS_SECOURS[k] = Object.assign({ id: k, formule: '' }, ECH[k]), C = window.LBCHIMIE;
    if (C && C.REACTIFS && !C.REACTIFS[k]) C.REACTIFS[k] = Object.assign({ trouble: f.opacite * 0.45, teinte: 0.1, dens: 1, densite: 1, d: [0], produit: true, maison: 0 }, f);
  });
  var COLOR = { bleu_methylene: { nom: 'bleu-methylene', cible: 'noyaux', couleur: '#1a46c8', intensite: 0.8, aff: 'Bleu de méthylène' }, lugol: { nom: 'lugol', cible: 'amidon', couleur: '#3a2a60', intensite: 0.8, aff: 'Lugol' }, eosine: { nom: 'eosine', cible: 'cytoplasme', couleur: '#e0305a', intensite: 0.7, aff: 'Éosine' } };
  var T0 = LB.TYPES; T0.lame = { id: 'lame', nom: 'Lame de microscope', famille: 'echange', img: 'materiel/lame', hCm: 1.6, vol: 0, verre: true, ouvert: true, bouchon: false, pose: 'sfm', lame: true };
  LB.DESSIN.lame = function () { var W = 300, H = 64, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.naturalWidth = W; cv.naturalHeight = H; cv.complete = true; var g = cv.getContext('2d'); g.fillStyle = 'rgba(205,230,240,.55)'; g.strokeStyle = 'rgba(40,64,76,.8)'; g.lineWidth = 2; g.fillRect(2, 8, W - 4, H - 16); g.strokeRect(2, 8, W - 4, H - 16); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(8, 12, W - 16, 4); g.fillStyle = 'rgba(240,240,240,.85)'; g.fillRect(2, 8, 60, H - 16); g.strokeRect(2, 8, 60, H - 16); return cv; };
  LB.PROFILS = LB.PROFILS || {};

  E.catalogue = function () {
    var l = [{ nom: 'Lame', sous: 'microscope', type: 'lame', fond: 'none' }, { nom: 'Boîte de Petri', sous: 'à ensemencer', type: 'boite-petri', fond: 'none' }];
    Object.keys(ECH).forEach(function (k) { l.push({ nom: ECH[k].nom, sous: 'pot', ech: k, fond: 'radial-gradient(circle,' + ECH[k].couleur + ' 0 38%,transparent 40%)' }); });
    return l;
  };
  E.poser = function (e) {
    LB.annul.noter(); if (e.type) { var o = S.ajouter(e.type); if (o && e.type === 'boite-petri') o.gelose = true; return o; }
    var R = LB.REACTIFS_SECOURS[e.ech], o2 = S.ajouter(LB.flaconPour(R), { reactif: e.ech, quantite: 60 }); if (o2) { o2.bouche = false; } return o2;
  };
  E.accepte = function (o) { return !!(o && (T[o.type].lame)); };
  E.recevoir = function (o, id, vol) {
    o.colo = o.colo || []; o.prel = o.prel || [];
    if (COLOR[id]) { if (o.colo.indexOf(id) < 0) o.colo.push(id); } else { var e = o.prel.filter(function (x) { return x.id === id; })[0]; if (e) e.vol += vol; else o.prel.push({ id: id, vol: vol }); }
    S.dirty = true; if (S.sel === o) S.majBarre();
  };
  var ah = G.actionsEn; G.actionsEn = function (o, l) {
    ah(o, l); var t = T[o.type];
    if (t.lame) { l.splice(0, l.length); l.push({ id: 'lamelle', txt: o.lamelle ? 'Retirer la lamelle' : 'Poser la lamelle' }); l.push({ id: 'micro', txt: 'Voir au microscope', fort: true }); l.push({ id: 'viderlame', txt: 'Essuyer' }); l.push({ id: 'ranger', txt: 'Ranger' }); }
    else if (t.boite && germeBoite(o)) l.push({ id: 'cultures', txt: 'Envoyer aux Cultures', fort: true });
    return l;
  };
  E.action = function (o, id) {
    if (id === 'lamelle') { o.lamelle = !o.lamelle; LB.son.jouer('tink', .5); S.majBarre(); return true; }
    if (id === 'viderlame') { LB.annul.noter(); o.prel = []; o.colo = []; o.lamelle = false; LB.son.jouer('tic'); S.majBarre(); return true; }
    if (id === 'micro') { envoyerLame(o); return true; } if (id === 'cultures') { envoyerBoite(o); return true; }
    return false;
  };
  function espOf(ids) { for (var i = 0; i < ids.length; i++) { var R = LB.REACTIFS_SECOURS[ids[i]]; if (R && R.espece) return R; if (ids[i] === 'levure') return ECH.ech_levures; } return null; }
  E.especeBoite = function (o) { return espOf(o.contenu.liquides.map(function (l) { return l.id; }).concat(o.contenu.solides.map(function (s) { return s.id; }))); };
  // ce qui pousse vraiment sur la gélose : l'eau de mare y laisse ses bactéries (pas ses paramécies), la pelure d'oignon rien du tout
  function germeBoite(o) { var R = E.especeBoite(o); return R && R.germe ? R : null; }
  function pret(e) { var E0 = window.ECHANTILLON; if (!E0) { LB.toast('Le tiroir des microscopes n\'est pas disponible dans ce fichier.'); return false; } return true; }
  /* Passage vers un autre module : la boutique (page parente) écoute { voyages: 'ouvrir' } et répond { voyages: 'ouvre' } quand elle prend la main.
     Sans réponse (fichier autonome, boutique ancienne), l'échantillon attend dans le tiroir et on le dit. La paillasse est gardée pour le retour (#reprise). */
  var CLE = 'voyages-laboratoire-reprise', attente = 0;
  function ouvrirModule(mod, e, appareil) {
    var dire = function () { LB.toast('Rangé dans le tiroir : retrouve-le dans ' + (mod === 'cultures' ? 'Cultures' : 'Microcosmes') + '.', 4200); };
    try { sessionStorage.setItem(CLE, JSON.stringify({ mode: LB.mode, w: S.L.w, h: S.L.h, etat: S.exporter() })); } catch (x) { /* mémoire refusée : on revient à l'accueil */ }
    try {
      if (typeof window.VOYAGES_OUVRIR === 'function') { window.VOYAGES_OUVRIR(mod, { echantillon: e.id, appareil: appareil }); return; }
      if (window.parent && window.parent !== window) { clearTimeout(attente); attente = setTimeout(dire, 900); window.parent.postMessage({ voyages: 'ouvrir', module: mod, echantillon: e.id, appareil: appareil }, '*'); return; }
    } catch (x) { /* rien */ }
    dire();
  }
  window.addEventListener('message', function (m) { if (m.source === window.parent && m.data && m.data.voyages === 'ouvre') clearTimeout(attente); });
  E.reprendre = function () {
    var d = null; try { d = JSON.parse(sessionStorage.getItem(CLE)); sessionStorage.removeItem(CLE); } catch (x) { d = null; }
    if (!d || !d.etat || !LB.decors[d.mode]) return false;
    LB.ouvrir(d.mode, null, true); S.importer(d.etat);
    var kx = S.L.w / d.w; S.objs.forEach(function (o) { o.x *= kx; if (o.sur == null && o.dans == null) o.y = S.bancY(o.prof || 0); });   // l'écran a pu tourner entre-temps
    S.dirty = true; LB.toast('Ta paillasse t\'attendait.'); return true;
  };
  function envoyerLame(o) {
    if (!pret()) return; var R = espOf((o.prel || []).map(function (x) { return x.id; }));
    if (!R) { LB.toast('Dépose d\'abord une goutte d\'échantillon sur la lame (pipette).'); return; }
    var Ec = window.ECHANTILLON, nom = 'Lame : ' + R.nom.toLowerCase(), cols = (o.colo || []).map(function (id) { var c = COLOR[id]; return { nom: c.nom, cible: c.cible, couleur: c.couleur, intensite: c.intensite }; });
    var e = Ec.creer({ nom: nom, origine: { module: 'laboratoire', ref: R.espece }, sujet: { genre: R.genre, espece: R.espece, part: null }, support: 'lame', preparation: { montage: 'goutte', epaisseur_um: o.lamelle ? 20 : 60, milieu: 'eau', fixation: 'aucune', lamelle: !!o.lamelle, defauts: { bulles: o.lamelle ? 0 : 0.2, poussieres: 0.05, plis: 0, rayures: 0 } }, colorations: cols, vivant: R.espece === 'oignon' ? null : { etat: 'vivant', depuis: Date.now(), temperature_C: 20, milieu: { nutriments: 1, pH: 7, O2: 1 }, populations: [{ espece: R.espece, N0: 50, doublement_min: 0, Nmax: 200, mobilite: 1 }], evenements: [] }, vue: { zones: [] } });
    Ec.ranger(e); LB.son.jouer('tink', .6); LB.toast(nom + ' : prête.' + (o.lamelle ? '' : ' (sans lamelle, l\'image sera un peu floue)') + (cols.length ? ' Colorée.' : ''), 3600); ouvrirModule('microcosmes', e, 'droit');
  }
  function envoyerBoite(o) {
    if (!pret()) return; var R = germeBoite(o); if (!R) return; var Ec = window.ECHANTILLON, lev = R.germe === 'levures', ref = lev ? 'levures' : 'yaourt';
    // même convention que Cultures : `espece` est la fiche que connaissent les microscopes, `part` le germe précis
    var e = Ec.creer({ nom: 'Boîte ensemencée : ' + R.nom.toLowerCase(), origine: { module: 'laboratoire', ref: R.germe }, sujet: { genre: lev ? 'levures' : 'bacteries', espece: ref, part: lev ? null : R.germe }, support: 'boite-petri', preparation: { montage: 'aucun', epaisseur_um: 3000, milieu: 'milieu-culture', lamelle: false }, colorations: [], vivant: { etat: 'vivant', depuis: Date.now(), temperature_C: 25, milieu: { nutriments: 1, pH: 7, O2: 1 }, populations: [{ espece: ref, N0: 20, doublement_min: lev ? 90 : 40, Nmax: 1e6, mobilite: 0 }], evenements: [] }, vue: { zones: [] } });
    Ec.ranger(e); LB.son.jouer('tink', .6); LB.toast('Boîte ensemencée : elle se met à pousser dans Cultures.', 3600); ouvrirModule('cultures', e);
  }
  /* dessin de la goutte et des colorants sur la lame */
  var sc0 = S.surcouche; S.surcouche = function (g, dt) {
    if (sc0) sc0(g, dt);
    S.objs.forEach(function (o) {
      if (!T[o.type].lame || !((o.prel && o.prel.length) || (o.colo && o.colo.length))) return; var gm = S.geom(o), x = gm.x + gm.w * 0.14, y = gm.y0 + gm.h * 0.5;
      g.save(); g.translate(o.x, o.y); g.rotate(o.angle || 0); g.translate(-o.x, -o.y);
      var c = 'rgba(190,210,220,.6)'; if (o.colo && o.colo.length) c = COLOR[o.colo[o.colo.length - 1]].couleur + 'cc'; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, gm.h * 0.32, gm.h * 0.2, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,64,76,.6)'; g.stroke();
      if (o.lamelle) { g.fillStyle = 'rgba(220,240,250,.5)'; g.fillRect(x - gm.h * 0.5, gm.y0 + gm.h * 0.2, gm.h, gm.h * 0.6); g.strokeRect(x - gm.h * 0.5, gm.y0 + gm.h * 0.2, gm.h, gm.h * 0.6); }
      g.restore();
    });
  };
})();
