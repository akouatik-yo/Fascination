/* La Cathédrale de poche · sauvegarde : reprise automatique et « Mes compositions » (brique coffre). */
(function () {
  'use strict';
  const KC = window.KC;
  const GARDES = ['montage', 'charge', 'palette', 'nombre', 'perte', 'promenade', 'heure', 'graine', 'angle'];
  const K = window.COFFRE ? window.COFFRE.creer({ cle: 'kaleidoscope', version: 1 }) : null;
  const appel = (m, f) => (KC[m] && KC[m][f] ? KC[m][f]() : null);
  const essai = () => /[?&]nue\b/.test(location.search);

  const donnees = () => {
    const e = {};
    for (const k of GARDES) e[k] = KC.etat[k];
    return { etat: e, pieces: appel('pieces', 'exporter'), vitrail: appel('vitrail', 'exporter') };
  };
  const valide = (k, v) => {
    if (k === 'montage') return KC.MONTAGES.some((m) => m.id === v);
    if (k === 'charge') return KC.CHARGES.includes(v);
    if (k === 'palette') return Object.prototype.hasOwnProperty.call(KC.PALETTES, v);
    return typeof v === typeof KC.etat[k] && (typeof v !== 'number' || Number.isFinite(v));
  };
  function appliquerEtat(d) {
    const o = {};
    if (d && d.etat) for (const k of GARDES) if (k in d.etat && valide(k, d.etat[k])) o[k] = d.etat[k];
    if ('nombre' in o) o.nombre = Math.max(8, Math.min(70, Math.round(o.nombre)));
    KC.regler(o); // l'ouverture reste : noir, tube, lunette
  }
  function appliquerScene(d) {
    if (!d) return;
    try {
      if (d.pieces && KC.pieces && KC.pieces.importer) KC.pieces.importer(d.pieces);
      if (d.vitrail && KC.vitrail && KC.vitrail.importer) KC.vitrail.importer(d.vitrail);
    } catch (e) { console.error(e); }
  }

  KC.sauvegarde = {
    donnees, appliquerEtat, appliquerScene,
    lire: async () => { if (!K || essai()) return null; const c = await K.lire('auto'); return c ? c.donnees : null; },
    init() { if (K && !this.arret && !essai()) this.arret = K.auto(donnees, 30); },
    garder(vignette) {
      if (!K) return Promise.resolve(null);
      const quand = new Date().toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      return K.sauver(null, donnees(), { nom: KC.montage().court + ', ' + quand, vignette });
    },
    liste: async () => (K ? (await K.liste()).filter((c) => c.id !== 'auto') : []),
    charger: async (id) => { const c = K && (await K.lire(id)); if (c) { appliquerEtat(c.donnees); appliquerScene(c.donnees); } return !!c; },
    supprimer: (id) => (K ? K.supprimer(id) : Promise.resolve()),
    exporter: () => (K ? K.exporter() : Promise.resolve(false)),
    importer: (fichier) => (K ? K.importer(fichier) : Promise.reject(new Error('Sauvegarde indisponible.')))
  };
})();
