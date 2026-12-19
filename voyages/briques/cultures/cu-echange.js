/* Voyages — Cultures : pont avec les microscopes (brique « echantillon ») et le kit du petit chimiste.
   CU.echange.versMicroscope(spec)   fabrique un échantillon, le range dans le tiroir commun, ouvre Microcosmes.
   CU.echange.depuisTiroir(filtre)   liste les échantillons du tiroir (préparés ailleurs : ensemencements du chimiste, lames…).
   CU.echange.ensemencement(e)       lit un échantillon vivant du tiroir et renvoie ce qu'une station de culture doit en faire.
   Voir voyages/briques/echantillon/LISEZ-MOI.md pour le format. */
(function () {
  'use strict';
  var CU = window.CU = window.CU || {};
  // clé de culture (ou de bactérie) → clé de ESPECES_REF utilisée par Microcosmes pour la reconnaître ; à défaut, on garde la clé libre.
  var VERS_ESPECES = { fibroblastes: 'fibroblastes', cicatrisation: 'cicatrisation', neurones: 'neurones', cardiomyocytes: 'cardiomyocytes', levures: 'levures', rhodotorula: 'levures',
    ecoli: 'yaourt', staph: 'yaourt', pseudomonas: 'yaourt', serratia: 'yaourt', bacillus: 'yaourt', proteus: 'yaourt', micrococcus: 'yaourt', strepto: 'yaourt', mixte: 'yaourt' };
  var DOUBLEMENT = { ecoli: 20, staph: 30, pseudomonas: 35, serratia: 45, bacillus: 30, proteus: 25, micrococcus: 90, strepto: 40, fibroblastes: 1440, cicatrisation: 1080, levures: 90, rhodotorula: 120 };
  var GENRE_SUJET = { cellules: 'cellules', bacteries: 'bacteries', levures: 'levures', champignons: 'champignon', moisissures: 'champignon' };

  function espece(cle) { var R = window.ESPECES_REF; return R && R.ESPECES ? R.ESPECES[cle] : null; }
  function versMicroscope(spec, ctx) {
    var E = window.ECHANTILLON, toast = (ctx && ctx.toast) || CU.echange._toast || function () { }; CU.echange._toast = toast;
    if (!E) { toast('Le tiroir des microscopes n\'est pas disponible dans ce fichier.'); return null; }
    var cle = VERS_ESPECES[spec.espece] || spec.espece, ageH = spec.ageH || 0, T = spec.temperature_C == null ? 37 : spec.temperature_C, ref = espece(cle) || {};
    var support = spec.support || 'boite-petri'; if (['boite-petri', 'lame', 'flasque'].indexOf(support) < 0) support = 'boite-petri';
    var N = spec.population || 1, crois = ref.croissance || {};
    var dbl = DOUBLEMENT[spec.espece] || crois.doublement_min || 0;
    var e = E.creer({
      nom: spec.nom || ref.nom || 'Culture', origine: { module: 'cultures', ref: spec.espece },
      sujet: { genre: GENRE_SUJET[spec.genre] || 'cellules', espece: cle, part: spec.espece !== cle ? spec.espece : null },
      support: support,
      preparation: { montage: 'aucun', epaisseur_um: support === 'lame' ? 20 : 3000, milieu: spec.milieu === 'gelose' ? 'milieu-culture' : (spec.milieu || 'milieu-culture'), lamelle: support === 'lame' },
      vivant: { etat: 'vivant', depuis: Date.now() - ageH * 3600e3, temperature_C: T, milieu: { nutriments: 1, pH: 7.3, O2: 1 },
        populations: [{ espece: cle, N0: Math.max(1, N), doublement_min: dbl, Nmax: Math.max(N * 4, crois.Nmax || N * 10), mobilite: 0 }],
        evenements: (spec.notes || []).map(function (n, i) { return { t: i, quoi: n }; }) },
      vue: { zones: [], cultures: spec.culture || null, culture: spec.culture || null, vignette: spec.image || null, taille_mm: spec.taille_mm || null }
    });
    E.ranger(e);
    var c = E.compatible(e, 'inverse'), msg = 'Rangé dans le tiroir des microscopes' + (c.niveau === 'degrade' ? ' (' + (c.raisons[0] || 'vue dégradée') + ')' : '') + '.';
    toast(msg);
    ouvrirMicrocosmes(e);
    return e;
  }
  function ouvrirMicrocosmes(e) {
    // l'application hôte peut fournir sa propre navigation ; sinon, lien relatif vers Microcosmes
    try {
      if (typeof window.VOYAGES_OUVRIR === 'function') { window.VOYAGES_OUVRIR('microcosmes', { echantillon: e.id, appareil: 'inverse' }); return true; }
      if (window.parent && window.parent !== window) { window.parent.postMessage({ voyages: 'ouvrir', module: 'microcosmes', echantillon: e.id, appareil: 'inverse' }, '*'); }
    } catch (x) { /* rien */ }
    if (location.protocol === 'file:' || /autonome/.test(location.pathname)) { CU.echange._toast('Ouvre Microcosmes : tu retrouveras cet échantillon dans le tiroir.'); return false; }
    var ok = false; try { var u = '../microcosmes/index.html#inverse'; var xhr = new XMLHttpRequest(); xhr.open('HEAD', u, false); xhr.send(); ok = xhr.status === 200; } catch (x) { ok = false; }
    if (ok) location.href = '../microcosmes/index.html#inverse'; else CU.echange._toast('Microcosmes n\'est pas à côté de ce fichier : l\'échantillon t\'attend dans le tiroir.');
    return ok;
  }
  function depuisTiroir(filtre) {
    var E = window.ECHANTILLON; if (!E) return []; filtre = filtre || {};
    return E.liste().filter(function (e) { return (!filtre.module || (e.origine && e.origine.module === filtre.module)) && (!filtre.vivant || (e.vivant && e.vivant.etat === 'vivant')) && (!filtre.genre || e.sujet.genre === filtre.genre); });
  }
  /* Un ensemencement préparé ailleurs (kit du chimiste) : renvoie { type:'bacteries'|'cellules', especes:[{cle, part}], ageH, T, boite } */
  function ensemencement(e) {
    if (!e || !e.vivant) return null; var E = window.ECHANTILLON, et = E ? E.etat(e, Date.now()) : null;
    return { genre: e.sujet.genre, especes: (e.vivant.populations || []).map(function (p) { return { cle: (e.sujet.part || p.espece), part: p.N0 }; }), ageH: et ? et.ageS / 3600 : 0, T: e.vivant.temperature_C, support: e.support };
  }
  CU.echange = Object.assign(CU.echange || {}, { versMicroscope: versMicroscope, depuisTiroir: depuisTiroir, ensemencement: ensemencement, VERS_ESPECES: VERS_ESPECES, _toast: function () { } });
  // la coquille peut fournir un toast à l'échange quand une station est montée
  CU.echange.brancherToast = function (f) { CU.echange._toast = f; };
})();
