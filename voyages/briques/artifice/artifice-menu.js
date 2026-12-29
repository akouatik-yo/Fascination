/* Voyages — briques/artifice · les menus communs, la manette du bac et « Tirer » à la vraie manette. Tableau « ancien → nouveau » : NOTES.md. */
window.ARTIFICE_MENU = function (x) {
  'use strict';
  const MN = window.MENU, G = window.MANETTE, B = x.AB.bac;
  for (const [k, d] of Object.entries(x.icones)) MN.icone('ar-' + k, d);
  MN.icone('ar-poser', '<path d="M3 20h18"/><path d="M9 20v-7h6v7"/><path d="M12 3v7M9 7.5l3 3 3-3"/>');
  MN.icone('ar-etoile', '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.6 2.6M15.8 15.8l2.6 2.6M5.6 18.4l2.6-2.6M15.8 8.2l2.6-2.6"/><circle cx="12" cy="12" r="2"/>');
  MN.icone('ar-magasin', '<path d="M4 9h16l-1.2 10.2a1 1 0 0 1-1 .8H6.2a1 1 0 0 1-1-.8z"/><path d="M8.5 9V7.5a3.5 3.5 0 0 1 7 0V9"/>');
  MN.icone('ar-bac', '<path d="M3 19.5h18"/><path d="M5 19.5c1-3 3-4.5 7-4.5s6 1.5 7 4.5"/><path d="M14.5 15V5.5l3-2"/><path d="M9 15l-1.5-4h3z"/>');
  MN.icone('ar-compo', '<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="8" cy="7" r="1.6"/><circle cx="14" cy="12" r="1.6"/><circle cx="11" cy="17" r="1.6"/>');
  MN.icone('ar-regie', '<rect x="3.5" y="5" width="7" height="6" rx="1.5"/><rect x="13.5" y="5" width="7" height="6" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="6" rx="1.5"/>');

  const lieu = (id, nom, icone) => ({ id: 'lieu-' + id, nom, icone, type: 'action', actif: () => x.espace() === id, faire: () => x.allerA(id) });
  const action = (id, nom, icone, faire, o) => Object.assign({ id, nom, icone, type: 'action', faire }, o || {});
  const feu = () => MN.reussir && MN.reussir('bac');
  function allumer() {
    if (B.sel.size) { B.allumer(); x.bulle('La mèche brûle…'); }
    else if (B.ordre.length) { B.allumerOrdre(x.intervalle()); x.bulle('Mise à feu : ' + B.ordre.length + ' pièces, dans l’ordre'); }
    else if (B.objets.length) B.allumer(B.objets.map((o) => o.id), { intervalle: 0.6 });
    else { x.bulle('Pose d’abord une pièce sur la plage'); return; }
    feu();
  }
  function outil(id, nom) {
    return { id: 'outil-' + id, nom, icone: 'ar-' + id, type: 'outil', lire: () => B.outilCour === id,
      ecrire: () => { if (id === 'poser' && B.outilCour === 'poser') x.choisirAPoser(); else x.outil(id); } };
  }
  function bas() {
    const e = x.espace();
    if (e === 'spectacle') return [
      action('piece', x.piece(), 'ar-magasin', () => x.allerA('magasin')),
      action('tirer', 'Tirer', 'ar-etoile', () => x.tirer()),
      action('final', 'Bouquet final', 'spectacle', x.final),
      action('autre', 'Autre programme', 'hasard', x.autre)];
    if (e !== 'bac') return [];
    const n = B.sel.size, plus = [];
    if (n) {
      plus.push(action('dupliquer', 'Dupliquer', 'plus', () => B.dupliquer()));
      if (n > 1) plus.push(action('tas', 'En tas', 'outils', () => { B.empiler(); x.bulle('Un tas : allumes-en une, le reste suivra peut-être'); }));
      plus.push(action('miroir', 'Miroir', 'deux', () => { const nv = B.miroir(); if (nv.length) x.bulle('Une copie en miroir : ' + nv.length + ' pièce' + (nv.length > 1 ? 's' : '')); }),
        action('palette', 'Palette', 'ar-etoile', x.palette), action('pivoter', 'Pivoter', 'recommencer', () => B.pivoter(30)), action('incliner', 'Incliner', 'outils', x.incliner),
        action('supprimer', 'Supprimer', 'fermer', () => B.supprimer()), action('aucune', 'Aucune', 'fermer', () => B.rien()));
    } else {
      if (B.objets.length) plus.push(action('tout-choisir', 'Tout choisir', 'plus', () => B.tout()), action('peter', 'Tout faire péter', 'ar-etoile', () => { B.allumerTout({ souffle: 3 }); x.bulle('Tout part !'); feu(); }));
      if (B.aRemettre()) plus.push(action('remettre', 'Remettre en place', 'recommencer', x.remettre));
    }
    if (B.peutRefaire()) plus.push(action('refaire', 'Refaire', 'refaire', () => B.refaire()));
    plus.push(action('forme', 'Forme : ' + x.forme(), 'ar-forme', () => { x.outil('forme'); }));
    plus.push(action('plus', 'Exemples, mèches, vider', 'outils', x.plus));
    return [outil('choisir', 'Choisir'), outil('poser', 'Poser'), outil('meche', 'Mèche'), outil('briquet', 'Briquet'), outil('ordre', 'Ordre'),
      action('allumer', n ? 'Allumer' : B.ordre.length ? 'Dans l’ordre' : 'Tout allumer', 'ar-briquet', allumer),
      action('annuler', 'Annuler', 'annuler', () => { B.annuler(); x.M.sim.vider(); }, { inactif: () => !B.peutAnnuler() }),
      { id: 'actions', nom: 'Actions', icone: 'reglages', type: 'groupe', elements: plus }];
  }
  const curseur = (cle, nom, min, max, pas, texte) => ({ id: cle, nom, icone: 'reglages', type: 'curseur', min, max, pas, texte, lire: () => x.M.reglages()[cle], ecrire: (v) => x.regler(cle, v) });

  /* le bac : la manette virtuelle (et la vraie) pour les pièces posées */
  const choisies = () => B.objets.filter((o) => B.sel.has(o.id));
  let dernier = 0;
  if (G && G.atelier) G.atelier({
    id: 'artifice', nom: 'Le bac à sable',
    actif: () => x.espace() === 'bac',
    choisie: () => {
      const l = choisies(); if (!l.length) return null;
      const m = (k) => l.reduce((s, o) => s + o[k], 0) / l.length;
      return { id: l.map((o) => o.id).join(), nom: l.length > 1 ? l.length + ' pièces' : x.nom(l[0]), x: m('x'), y: m('y'), z: m('z'), sol: 0 };
    },
    axes: { gd: true, prof: true, hb: false, rot: ['y', 'x'] },
    pas: { move: 0.5, fin: 0.1, rot: 15 }, vitesse: 4,
    bouger: ({ dx, dz, dry, drx }) => {
      const t = Date.now(), memo = t - dernier > 700; dernier = t;
      return B.deplacer({ dx: dx || 0, dz: dz || 0, lacet: dry || 0, incl: drx || 0 }, memo);
    },
    repere: () => ({ droite: [1, 0], fond: [0, 1] }),
    projeter: (px, py, pz) => { const p = x.AB.projeter ? x.AB.projeter(px, py, pz) : null; return p ? [p.x, p.y] : [0, 0]; },
    valider: () => B.rien(), annuler: () => { B.annuler(); x.M.sim.vider(); }, copier: () => B.dupliquer(), jeter: () => B.supprimer(),
    voisine: (sens) => { const l = [...B.objets].sort((a, b) => a.x - b.x || a.z - b.z); if (!l.length) return; const i = l.findIndex((o) => B.sel.has(o.id)); B.selection([l[(i + sens + l.length) % l.length].id]); }
  });

  const N = MN.creer({
    module: 'artifice', nom: 'Les feux d’artifice', icone: 'ar-etoile',
    peau: { matiere: 'verre', accent: '#ffc46b', fond: '#090c16', trait: '#f3eee6' },
    hote: document.body,
    vue: { zoom: { faire: (f) => x.AB.zoom(f > 1 ? 0.8 : 1.25), visible: () => x.espace() === 'bac' }, photo: x.photo },
    son: { muet: { lire: () => !x.son(), ecrire: (v) => x.sonner(!v) }, volume: { lire: x.volume, ecrire: x.volumer } },
    temps: { pause: { visible: () => ['spectacle', 'magasin', 'bac'].includes(x.espace()), lire: () => !!x.M.reglages().pause, ecrire: (v) => x.M.regler({ pause: v }) } },
    reglages: [
      { id: 'auto', nom: 'Spectacle automatique', icone: 'spectacle', type: 'bascule', lire: x.auto.lire, ecrire: x.auto.ecrire },
      { id: 'decor', nom: 'Décor', icone: 'lieux', type: 'choix', choix: [{ id: 'etang', nom: 'L’étang' }, { id: 'baie', nom: 'La baie' }], lire: x.decor.lire, ecrire: x.decor.ecrire },
      { id: 'lune', nom: 'La Lune et les planètes', icone: 'reglages', type: 'choix', choix: [{ id: 'reelle', nom: 'Réelle' }, { id: 'origine', nom: 'D’origine' }], lire: () => x.M.reglages().lune, ecrire: x.lune },
      action('ciel', 'Le ciel en ce moment', 'aide', x.ciel),
      curseur('nuit', 'Nuit', 0.2, 0.9, 0.02, (v) => (v < 0.32 ? 'profonde' : v < 0.55 ? 'nuit' : 'claire')),
      curseur('trainee', 'Traînées', 0.4, 2, 0.05, (v) => (v < 0.75 ? 'brèves' : v < 1.3 ? 'naturelles' : 'longues')),
      curseur('halo', 'Halo', 0, 2, 0.05, (v) => (v < 0.05 ? 'sans' : v < 0.7 ? 'léger' : v < 1.4 ? 'normal' : 'fort')),
      curseur('fumee', 'Fumée', 0, 1.6, 0.05, (v) => (v < 0.05 ? 'sans' : v < 0.7 ? 'légère' : v < 1.3 ? 'normale' : 'épaisse')),
      action('apropos', 'À propos, crédits', 'aide', x.apropos)],
    sauver: {
      liste: () => B.sauvegardes().slice().reverse().map((nom) => ({ id: nom, nom })),
      enregistrer: () => { const l = B.sauvegardes(); let i = l.length + 1; while (l.includes('Bac ' + i)) i++; B.sauver('Bac ' + i); x.bulle('Sauvé : Bac ' + i); },
      ouvrir: (nom) => { x.allerA('bac'); B.charger(nom); x.M.sim.vider(); x.bulle('Ouvert : ' + nom); },
      supprimer: (nom) => B.oublier(nom)
    },
    gauche: () => [
      Object.assign(lieu('spectacle', 'L’étang', 'spectacle'), { visible: () => x.espace() !== 'spectacle' }),
      lieu('magasin', 'Magasin', 'ar-magasin'), lieu('bac', 'Bac à sable', 'ar-bac'), lieu('compositeur', 'Composer', 'ar-compo'), lieu('regie', 'Régie', 'ar-regie')],
    bas,
    scene: x.espace, aller: x.allerA,
    manette: () => (x.espace() === 'spectacle' ? { RT: { nom: 'Tirer', faire: () => x.tirer(Math.random() * 1.4 - 0.7) } } : {})
  });
  MN.sur('general', x.qualite);
  x.qualite();
  return N;
};
