/* Les maladroits · les menus communs (../menu) et la manette des deux ateliers (../manette). La coquille et les vues gardent leurs
   commandes (actions()) ; ici on les range. Tableau « ancien → nouveau » : NOTES.md. */
(function (g) {
'use strict';
const ML = g.ML, MENU = g.MENU, d = document;
if (!ML || !MENU || !ML.coquille) return;
const C = ML.coquille;
const vue = () => C.vue();
const ici = () => { const i = C.instance(vue()); return i && i.vue; };
const liste = () => C.actions();
const action = (id) => liste().find((a) => a.id === id);
const lancer = (id) => { const a = action(id); if (a && !a.gris) { C.titre.classList.add('parti'); C.son.ui(); a.faire(); C.surActions(); } };
const mem = C.memoire;

const ic = MENU.icone;
ic('ml-miroir', 'M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z');
ic('ml-lacher', 'M12 3v10M7 9l5 5 5-5M3 20h18');
ic('ml-encore', 'M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5');
ic('ml-pensionnaires', '<circle cx="9" cy="9" r="4"/><circle cx="17" cy="11" r="3"/><path d="M6 13l-2 8M12 13l2 8M16 14l-1 7M19 14l1 7"/>');
ic('ml-famille', '<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><circle cx="12" cy="16" r="3.500"/><path d="M7 11l3 3M17 11l-3 3"/>');
ic('ml-ajoute', 'M4 14h16v6H4zM12 3v8M8 7h8');
ic('ml-prix', 'M5 21V3M5 4h13l-3 4.500 3 4.500H5');
ic('ml-ecole', 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6');
ic('ml-ranger', '<path d="M3 11h4v4h10v-4h4v8H3zM6 11V6h12v5M5 19v2M19 19v2"/>');
ic('ml-arbre', 'M12 21V13M12 13C7 13 5 10 5 6M12 13c5 0 7-3 7-7M5 6V3M19 6V3M12 13V3');

const DESSINS = { annuler: 'annuler', annule: 'annuler', miroir: 'ml-miroir', retirer: 'corbeille', ote: 'corbeille', vider: 'corbeille', lacher: 'ml-lacher', retoucher: 'atelier', encore: 'ml-encore', apprendre: 'ml-ecole',
  fratrie: 'ml-famille', qui: 'ml-pensionnaires', stop: 'fermer', suite: 'suivant', dix: 'avancer', ajoute: 'ml-ajoute', neuf: 'recommencer', garde: 'emporter', pret: 'lecture', prix: 'ml-prix', ecole: 'ml-ecole', range: 'ml-ranger',
  retour: 'reprendre', fin: 'fermer', vue: 'camera', double: 'plus', tourne: 'ml-miroir', debut: 'recommencer', separer: 'deux', revoir: 'recommencer', 'choisir-depart': 'surprise', celebres: 'spectacle', adapter: 'avancer',
  parquet: 'reprendre', generation: 'avancer', generations: 'avancer', mode: 'main', arbre: 'ml-arbre', cabinet: 'fiches', revenir: 'annuler', tapis: 'lieux' };
/* ce qui règle le temps va dans la rangée du haut */
const TEMPS = ['pause', 'vite', 'ralenti', 'arriere', 'avant', 'suivant'];

const bas = () => liste().filter((a) => !TEMPS.includes(a.id)).map((a) => ({ id: a.id, nom: () => (action(a.id) || a).nom, icone: DESSINS[a.id] || 'coude', type: 'action',
  faire: () => lancer(a.id), inactif: () => !!(action(a.id) || {}).gris, actif: () => !!(action(a.id) || {}).actif }));

const rapide = () => (vue() === 'table' ? 4 : 2);
const vite = () => { const v = ici(); if (vue() === 'salon') return v.etat.vite; if (vue() === 'table') return (action('vite') || {}).actif ? 4 : 1; const r = action('ralenti'); return r && r.actif ? 0.35 : 1; };

const gauche = () => [
  { id: 'atelier', nom: () => (vue() === 'atelier' ? 'La table' : 'L’atelier'), icone: () => (vue() === 'atelier' ? 'lieux' : 'atelier'), type: 'action', faire: () => C.aller(vue() === 'atelier' ? 'table' : 'atelier') }
];

/* « Garder » : les créatures et les salons, puis le fichier */
const salons = () => mem.parcours || (mem.parcours = []);
const sauver = {
  liste: () => (mem.creatures || []).map((c, i) => ({ id: 'c' + i, nom: (c.plan || c).nom || 'Ta créature', date: 0 })).concat(salons().map((p, i) => ({ id: 's' + i, nom: p.nom, date: 0 }))).reverse(),
  enregistrer() {
    if (vue() === 'salon') { const p = C.reglages.salon && C.reglages.salon.parcours; if (!p) return N.toast('Range d’abord le salon à ta façon.'); const q = ML.copie(p); q.nom = 'Salon ' + (salons().length + 1); salons().push(q); while (salons().length > 12) salons().shift(); }
    else { const b = C.reglages.atelierBrouillon; if (!b || !b.pieces.length) return N.toast('Fabrique d’abord une créature à l’atelier.'); const q = ML.copie(b), l = mem.creatures || (mem.creatures = []), i = l.findIndex((c) => (c.plan || c).id === q.id); if (i >= 0) l.splice(i, 1); l.push(q); while (l.length > 24) l.shift(); }
    mem.sauver();
  },
  ouvrir(id) { const i = +id.slice(1); N.fermerFeuille(); if (id[0] === 's') C.aller('salon', { parcours: ML.copie(salons()[i]) }); else { const c = mem.creatures[i]; C.aller('atelier', { plan: c.plan || c }); } },
  supprimer(id) { (id[0] === 's' ? salons() : mem.creatures).splice(+id.slice(1), 1); mem.sauver(); },
  elements: [
    { id: 'exporter', nom: 'Garder mes familles dans un fichier', icone: 'emporter', type: 'action', faire: () => mem.telecharger() },
    { id: 'reprendre-fichier', nom: 'Reprendre un fichier gardé', icone: 'recommencer', type: 'action', faire: () => mem.choisirFichier().then(() => { C.message('Tes familles sont revenues.'); setTimeout(() => location.reload(), 900); }, (e) => { if (e.message !== 'rien') C.message('Ce fichier ne ressemble pas à une sauvegarde.'); }) }
  ]
};

const N = MENU.creer({
  module: 'maladroits', nom: 'Les maladroits', icone: 'ml-famille',
  peau: { matiere: 'bois', accent: '#ffd98f', fond: '#2a160b', trait: '#f6e8d2' },
  vue: { photo: () => C.photo() },
  son: { muet: { lire: () => !C.sonVoulu(), ecrire: (v) => C.sonner(!v) } },
  temps: {
    pause: { lire: () => (vue() === 'cinema' || action('pause') ? (action('pause') || {}).nom === 'Reprendre' : C.pause.lire()), ecrire: (v) => { const a = action('pause'); if (a) { if ((a.nom === 'Reprendre') !== !!v) lancer('pause'); } else C.pause.ecrire(v); }, visible: () => vue() !== 'atelier' },
    vitesse: { choix: () => (vue() === 'cousines' ? [0.35, 1] : [1, rapide()]), lire: vite, ecrire: (v) => { const id = vue() === 'cousines' ? 'ralenti' : 'vite'; if (vite() !== v) lancer(id); }, visible: () => !!(action('vite') || action('ralenti')) },
    reculer: { faire: () => lancer('arriere'), visible: () => !!action('arriere') },
    avancer: { faire: () => lancer('avant'), visible: () => !!action('avant') },
    suivant: { faire: () => lancer('suivant'), visible: () => !!action('suivant'), nom: 'Numéro suivant' }
  },
  reglages: [{ id: 'varier', nom: 'Les petits naissent différents', icone: 'surprise', type: 'bascule', lire: () => !!C.reglages.varier, ecrire: (v) => { C.reglages.varier = !!v; mem.sauver(); C.message(v ? 'Les prochains petits auront des pattes un peu différentes.' : 'Les prochains petits auront tous les mêmes pattes : seule la façon de bouger change.'); } }],
  sauver, gauche, bas,
  scene: vue,
  aller: (id) => { N.fermerFeuille(); if (vue() !== id) C.aller(id); }
});
C.surActions = () => N.rafraichir();
N.rafraichir();

/* la manette des ateliers */
if (g.MANETTE && g.MANETTE.atelier) {
  const atelier = (id, nom, plus) => {
    const m = () => (vue() === id && ici() ? ici().manette : null), a = { id: 'maladroits-' + id, nom, actif: () => !!m() && m().actif(), choisie: () => m().choisie() };
    for (const k of ['bouger', 'projeter', 'valider', 'annuler', 'copier', 'jeter', 'voisine']) a[k] = (...x) => m()[k](...x);
    g.MANETTE.atelier(Object.assign(a, plus, plus.plus ? plus.plus(m) : {}));
  };
  atelier('atelier', 'L’atelier des maladroits', { axes: { gd: true, hb: true, rot: 'z', taille: [0.4, 1.8] }, pas: { move: 0.25, fin: 0.05, rot: 15, taille: 0.08 }, vitesse: 4, eviter: ['.ml-at-tiroir'] });
  atelier('salon', 'Le salon', { axes: { gd: true }, pas: { move: 2, fin: 0.4 }, vitesse: 25, eviter: ['.ml-fil'], plus: (m) => ({ voisins: () => m().voisins(), cadrer: () => m().cadrer() }) });
}
})(window);
